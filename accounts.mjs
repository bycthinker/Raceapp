import {progression} from './progression.mjs';
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const month = 30 * 86400;
const hash = value => createHash('sha256').update(value).digest('hex');
const dummySalt = randomBytes(16).toString('hex');
const response = (value,status=200,headers={}) => Response.json(value,{status, headers:{'Cache-Control':'no-store',...headers}});
const fail = (error,status) => response({error},status);
const attempts = new Map();
let jobs = 0;

function allow(key, maximum) {
  const now = Date.now();
  const window = attempts.get(key);
  if (window?.until > now) return ++window.count <= maximum;
  for (const [k,v] of attempts) if (v.until <= now) attempts.delete(k);
  if (attempts.size >= 20000) return false;
  attempts.set(key, {count:1, until:now + 15*60000});
  return true;
}
function cookieToken(request) {
  return /(?:^|;\s*)race_session=([a-f0-9]{64})(?:;|$)/.exec(request.headers.get('cookie') || '')?.[1];
}
function cookie(value,seconds,secure) {
  return 'race_session='+value+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+seconds+(secure?'; Secure':'');
}
export async function accounts(db) {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY, handle TEXT UNIQUE NOT NULL, name TEXT NOT NULL, salt TEXT NOT NULL, verifier TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions(digest TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES accounts(id), expiry BIGINT NOT NULL);
    CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expiry);
    CREATE TABLE IF NOT EXISTS history(owner TEXT NOT NULL REFERENCES accounts(id), race TEXT NOT NULL, mode TEXT NOT NULL, circuit TEXT NOT NULL, result TEXT NOT NULL, started BIGINT NOT NULL, PRIMARY KEY(owner,race));
    CREATE INDEX IF NOT EXISTS history_by_date ON history(owner,started DESC);
  `);
  const xp=await progression(db);
  await db.exec('CREATE TABLE IF NOT EXISTS seat_sessions(digest TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES accounts(id), expiry BIGINT NOT NULL)');
  const getUser = async request => {
    const token=cookieToken(request);
    return token ? (await db.get('SELECT a.id,a.name FROM sessions s JOIN accounts a ON a.id=s.owner WHERE s.digest=$1 AND s.expiry>$2',hash(token),Date.now())) || null : null;
  };
  const history = async (owner,race,mode,circuit,result,started,tx=db,details={}) => {
    const saved=await tx.run(`INSERT INTO history(owner,race,mode,circuit,result,started) VALUES($1,$2,$3,$4,$5,$6)
    ON CONFLICT(owner,race) DO UPDATE SET result=excluded.result
    WHERE history.result='En cours' AND history.result!=excluded.result`,owner,race,mode,circuit,result,started);
    if(saved.changes)await xp.award(tx,owner,race,mode,result,details);
    return saved;
  };
  async function route(request,user,{address,secure}) {
    const path = new URL(request.url).pathname;
    if (path==='/api/account' && request.method==='GET') return response({user,progress:user?await xp.get(user.id):null});
    if(path==='/api/account/reward'&&request.method==='GET'){
      let owner=user?.id;
      const seat=request.headers.get('X-Race-Seat');
      if(seat){if(!/^[a-f0-9]{64}$/.test(seat))return fail('Session invalide.',403);owner=(await db.get('SELECT owner FROM seat_sessions WHERE digest=$1 AND expiry>$2',hash(seat),Date.now()))?.owner;}
      if(!owner)return fail('Connexion nécessaire.',401);
      const race=new URL(request.url).searchParams.get('race');
      if(!/^(local|direct|async)-[a-f0-9-]{36}$/.test(race||'')||(seat&&!race.startsWith('local-')))return fail('Course invalide.',400);
      return response({reward:await xp.receipt(owner,race)});
    }
    if (path==='/api/history') {
      if (request.method==='GET' && !user) return fail('Connecte-toi pour retrouver tes courses.',401);
      if (request.method==='GET') return response({races:(await db.all('SELECT race,mode,circuit,result,started FROM history WHERE owner=$1 ORDER BY started DESC,race',user.id)).map(r=>({...r,started:Number(r.started)}))});
      if (request.method==='POST') {
        const v=await request.json();
        let owner=user?.id;
        const seat=request.headers.get('X-Race-Seat');
        if(seat){
          if(!/^[a-f0-9]{64}$/.test(seat))return fail('Session pilote invalide.',403);
          owner=(await db.get('SELECT owner FROM seat_sessions WHERE digest=$1 AND expiry>$2',hash(seat),Date.now()))?.owner;
          if(!['Même écran','Relais'].includes(v?.mode))return fail('Mode pilote secondaire invalide.',403);
        }
        if(!owner||!v||v.owner!==owner)return fail('Le profil actif a changé.',403);
        if (typeof v.race!=='string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v.race) ||
            !['Solo','Contre l’IA','Même écran','Relais'].includes(v.mode) || !['En cours','Gagnée','Perdue','Égalité','Forfait'].includes(v.result) ||
            typeof v.circuit!=='string' || !v.circuit.trim() || v.circuit.length>40 || !Number.isSafeInteger(v.started) || v.started<=0)
          return fail('Résultat de course invalide.',400);
        await db.transaction(tx=>history(owner,'local-'+v.race,v.mode,v.circuit.trim(),v.result,Math.min(Date.now(),v.started),tx,{difficulty:v.difficulty,clean:v.clean===true}));
        return response({ok:true,progress:await xp.get(owner)});
      }
    }
    if (request.method!=='POST') return fail('Adresse inconnue.',404);
    const token = cookieToken(request);
    if (path==='/api/account/logout') {
      if (token) await db.run('DELETE FROM sessions WHERE digest=$1',hash(token));
      return response({user:null},200,{'Set-Cookie':cookie('',0,secure)});
    }
    if (!['/api/account/register','/api/account/login','/api/account/seat'].includes(path)) return fail('Adresse inconnue.',404);
    const data = await request.json();
    if (typeof data?.name!=='string' || typeof data?.password!=='string') return fail('Entre ton pseudo et ton mot de passe.',400);
    const name=data.name.normalize('NFKC').trim(), handle=name.toLocaleLowerCase('fr');
    const register=path.endsWith('/register');
    if (!/^[\p{L}\p{N}][\p{L}\p{N} ._’-]{1,23}$/u.test(name) || data.password.length>128 || !data.password || (register && data.password.length<10))
      return fail(register ? 'Utilise un pseudo de 2 à 24 caractères et un mot de passe de 10 à 128 caractères.' : 'Pseudo ou mot de passe incorrect.',400);
    if (jobs>=4 || !allow('ip:'+address,60) || !allow((register?'new:':'login:')+handle,12)) return fail('Trop de tentatives. Réessaie dans quelques minutes.',429);
    jobs++;
    try {
      const existing=await db.get('SELECT * FROM accounts WHERE handle=$1',handle);
      const salt=register ? randomBytes(16).toString('hex') : existing?.salt || dummySalt;
      const verifier=await derive(data.password,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024});
      let id=existing?.id;
      if (register) {
        id=randomUUID();
        if (!(await db.run('INSERT INTO accounts(id,handle,name,salt,verifier) VALUES($1,$2,$3,$4,$5) ON CONFLICT(handle) DO NOTHING',id,handle,name,salt,verifier.toString('hex'))).changes)
          return fail('Ce pseudo est déjà utilisé.',409);
      } else if (!timingSafeEqual(verifier,existing ? Buffer.from(existing.verifier,'hex') : Buffer.alloc(64)) || !existing) {
        return fail('Pseudo ou mot de passe incorrect.',401);
      }
      const secret=randomBytes(32).toString('hex');
      if(path==='/api/account/seat'){
        await db.transaction(async tx=>{
          await tx.run('DELETE FROM seat_sessions WHERE expiry<=$1',Date.now());
          await tx.run('INSERT INTO seat_sessions(digest,owner,expiry) VALUES($1,$2,$3)',hash(secret),id,Date.now()+12*3600000);
        });
        return response({user:{id,name:existing.name},seat:secret});
      }
      await db.transaction(async tx=>{
        await tx.run('DELETE FROM sessions WHERE expiry<=$1 OR digest=$2',Date.now(),token ? hash(token) : '');
        await tx.run('INSERT INTO sessions(digest,owner,expiry) VALUES($1,$2,$3)',hash(secret),id,Date.now()+month*1000);
      });
      return response({user:{id,name:register ? name : existing.name}},register?201:200,{'Set-Cookie':cookie(secret,month,secure)});
    } finally { jobs--; }
  }
  return {getUser,route,history};
}
