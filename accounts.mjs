import {localSaves} from './local-saves.mjs';
import {recordAchievementRace,achievementReceipt,unlockedAchievements} from './achievements.mjs';
import './garage-assets.js';
import {mailReady,sendSecurityEmail} from './mail.mjs';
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
    CREATE TABLE IF NOT EXISTS account_languages(owner TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,locale TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expiry);
    CREATE TABLE IF NOT EXISTS history(owner TEXT NOT NULL REFERENCES accounts(id), race TEXT NOT NULL, mode TEXT NOT NULL, circuit TEXT NOT NULL, result TEXT NOT NULL, started BIGINT NOT NULL, PRIMARY KEY(owner,race));
    CREATE INDEX IF NOT EXISTS history_by_date ON history(owner,started DESC);
  `);
  await db.exec(`CREATE TABLE IF NOT EXISTS email_identities(owner TEXT PRIMARY KEY REFERENCES accounts(id),email TEXT UNIQUE NOT NULL,verified INTEGER NOT NULL,notice TEXT NOT NULL,accepted BIGINT NOT NULL);
  CREATE TABLE IF NOT EXISTS email_challenges(digest TEXT PRIMARY KEY,owner TEXT NOT NULL REFERENCES accounts(id),email TEXT NOT NULL,kind TEXT NOT NULL,expiry BIGINT NOT NULL);`);
  const normalizeEmail=v=>typeof v==='string'&&v.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())?v.trim().toLowerCase():null;
  const supported=['fr','en','pt-BR'];
  const language=async owner=>(await db.get('SELECT locale FROM account_languages WHERE owner=$1',owner))?.locale;
  async function challenge(owner,email,kind){
    const secret=randomBytes(32).toString('hex');
    await db.transaction(async tx=>{await tx.run('DELETE FROM email_challenges WHERE expiry<$1',Date.now());await tx.run('DELETE FROM email_challenges WHERE owner=$1 AND kind=$2',owner,kind);await tx.run('INSERT INTO email_challenges(digest,owner,email,kind,expiry) VALUES($1,$2,$3,$4,$5)',hash(secret),owner,email,kind,Date.now()+1800000);});
    await sendSecurityEmail(email,kind,secret,await language(owner));
  }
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
    if(saved.changes){await xp.award(tx,owner,race,mode,result,details);await recordAchievementRace(tx,owner,race,mode,result,details);}
    return saved;
  };
  const saveRoute=await localSaves(db,history);
  async function route(request,user,{address,secure}) {
    const path = new URL(request.url).pathname;
    if(path==='/api/account/language'&&request.method==='POST'){
      const {locale,owner}=(await request.json().catch(()=>null))??{};
      if(!user||owner!==user.id||!supported.includes(locale))return fail('Requête invalide.',400);
      await db.run('INSERT INTO account_languages(owner,locale) VALUES($1,$2) ON CONFLICT(owner) DO UPDATE SET locale=excluded.locale',user.id,locale);
      return response({locale});
    }
    if(path==='/api/account/local-save')return saveRoute(request,user);
    if(path==='/api/account'&&request.method==='GET'){
      const identity=user?await db.get('SELECT email,verified FROM email_identities WHERE owner=$1',user.id):null;
      return response({user:user?{...user,locale:await language(user.id),faction:(await db.get('SELECT faction FROM faction_members WHERE owner=$1',user.id))?.faction??null,email:identity?.email||null,emailVerified:Boolean(identity?.verified)}:null,progress:user?await xp.get(user.id):null,mailReady:mailReady(),privacy:{controller:process.env.PRIVACY_CONTROLLER||null,contact:process.env.PRIVACY_CONTACT||null}});
    }
    if(request.method==='POST'&&['/api/account/email','/api/account/forgot','/api/account/verify','/api/account/reset'].includes(path)){
      if(!mailReady())return fail('Service e-mail non configuré.',503);
      if(!allow('mail:'+address,12))return fail('Réessaie plus tard.',429);
      const data=await request.json(),email=normalizeEmail(data.email);
      if(path.endsWith('/forgot')){
        if(email){const row=await db.get('SELECT owner FROM email_identities WHERE email=$1 AND verified=1',email);
          if(row)try{await challenge(row.owner,email,'reset');}catch{}}
        return response({ok:true});
      }
      if(path.endsWith('/email')){
        if(!user||!email||data.notice!==true||typeof data.password!=='string'||data.password.length>128)return fail('Adresse, mot de passe et information de confidentialité requis.',400);
        const account=await db.get('SELECT salt,verifier FROM accounts WHERE id=$1',user.id);
        const verifier=await derive(data.password,account.salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024});
        if(!timingSafeEqual(verifier,Buffer.from(account.verifier,'hex')))return fail('Mot de passe incorrect.',401);
        const occupied=await db.get('SELECT owner FROM email_identities WHERE email=$1',email);
        if(occupied&&occupied.owner!==user.id)return fail('Adresse indisponible.',409);
        await challenge(user.id,email,'verify');return response({ok:true});
      }
      const kind=path.endsWith('/reset')?'reset':'verify';
      if(typeof data.token!=='string'||!/^[a-f0-9]{64}$/.test(data.token))return fail('Lien invalide.',400);
      let salt,verifier;
      if(kind==='reset'){
        if(typeof data.password!=='string'||data.password.length<10||data.password.length>128)return fail('Mot de passe de 10 à 128 caractères requis.',400);
        salt=randomBytes(16).toString('hex');verifier=(await derive(data.password,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024})).toString('hex');
      }
      try{
        const ok=await db.transaction(async tx=>{
          const row=await tx.get('SELECT owner,email FROM email_challenges WHERE digest=$1 AND kind=$2 AND expiry>$3',hash(data.token),kind,Date.now());
          if(!row)return false;
          if(!(await tx.run('DELETE FROM email_challenges WHERE digest=$1',hash(data.token))).changes)return false;
          if(kind==='verify'){
            await tx.run('INSERT INTO email_identities(owner,email,verified,notice,accepted) VALUES($1,$2,1,$3,$4) ON CONFLICT(owner) DO UPDATE SET email=excluded.email,verified=1,notice=excluded.notice,accepted=excluded.accepted',row.owner,row.email,'2026-11-v1',Date.now());
            await tx.run('DELETE FROM email_challenges WHERE owner=$1',row.owner);
          }else{
            const identity=await tx.get('SELECT owner FROM email_identities WHERE owner=$1 AND email=$2 AND verified=1',row.owner,row.email);if(!identity)return false;
            await tx.run('UPDATE accounts SET salt=$1,verifier=$2 WHERE id=$3',salt,verifier,row.owner);
            await tx.run('DELETE FROM sessions WHERE owner=$1',row.owner);await tx.run('DELETE FROM seat_sessions WHERE owner=$1',row.owner);await tx.run('DELETE FROM email_challenges WHERE owner=$1',row.owner);
          }
          return true;
        });return ok?response({ok:true}):fail('Lien invalide ou expiré.',400);
      }catch{return fail('Adresse indisponible ou lien invalide.',409);}
    }
    if(path==='/api/account/reward'&&request.method==='GET'){
      let owner=user?.id;
      const seat=request.headers.get('X-Race-Seat');
      if(seat){if(!/^[a-f0-9]{64}$/.test(seat))return fail('Session invalide.',403);owner=(await db.get('SELECT owner FROM seat_sessions WHERE digest=$1 AND expiry>$2',hash(seat),Date.now()))?.owner;}
      if(!owner)return fail('Connexion nécessaire.',401);
      const race=new URL(request.url).searchParams.get('race');
      if(!/^(local|direct|async)-[a-f0-9-]{36}$/.test(race||'')||(seat&&!race.startsWith('local-')))return fail('Course invalide.',400);
      return response({reward:await xp.receipt(owner,race),achievements:await achievementReceipt(db,owner,race)});
    }
    if (path==='/api/history') {
      if (request.method==='GET' && !user) return fail('Connecte-toi pour retrouver tes courses.',401);
      if (request.method==='GET') return response({races:(await db.all("SELECT h.race,h.mode,h.circuit,h.result,h.started,s.expires FROM history h LEFT JOIN local_saves s ON s.owner=h.owner AND h.race=('local-' || s.race) AND s.expires>$1 WHERE h.owner=$2 ORDER BY h.started DESC,h.race",Date.now(),user.id)).map(r=>({...r,started:Number(r.started)}))});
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
        await db.transaction(tx=>history(owner,'local-'+v.race,v.mode,v.circuit.trim(),v.result,Math.min(Date.now(),v.started),tx,{moveHelp:v.moveHelp===true,difficulty:v.difficulty,clean:v.clean===true,disqualified:v.disqualified===true,byForfeit:v.byForfeit===true,halfComplete:v.halfComplete===true}));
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
    const name=data.name.normalize('NFKC').trim(), handle=name.toLocaleLowerCase('fr'), email=normalizeEmail(data.email||name);
    const register=path.endsWith('/register');
    if ((!email||register)&&!/^[\p{L}\p{N}][\p{L}\p{N} ._’-]{1,23}$/u.test(name) || data.password.length>128 || !data.password || (register && data.password.length<10))
      return fail(register ? 'Utilise un pseudo de 2 à 24 caractères et un mot de passe de 10 à 128 caractères.' : 'Pseudo ou mot de passe incorrect.',400);
    if(register&&(!email||data.notice!==true||!mailReady()))return fail('Adresse e-mail et information de confidentialité requises; service e-mail disponible nécessaire.',400);
    if (jobs>=4 || !allow('ip:'+address,60) || !allow((register?'new:':'login:')+handle,12)) return fail('Trop de tentatives. Réessaie dans quelques minutes.',429);
    jobs++;
    try {
      const existing=register||!email?await db.get('SELECT * FROM accounts WHERE handle=$1',handle):await db.get('SELECT a.* FROM accounts a JOIN email_identities e ON e.owner=a.id WHERE e.email=$1 AND e.verified=1',email);
      const salt=register ? randomBytes(16).toString('hex') : existing?.salt || dummySalt;
      const verifier=await derive(data.password,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024});
      let id=existing?.id;
      if (register) {
        id=randomUUID();
        try{await db.transaction(async tx=>{await tx.run('INSERT INTO accounts(id,handle,name,salt,verifier) VALUES($1,$2,$3,$4,$5)',id,handle,name,salt,verifier.toString('hex'));await tx.run('INSERT INTO email_identities(owner,email,verified,notice,accepted) VALUES($1,$2,0,$3,$4)',id,email,'2026-11-v1',Date.now());await tx.run('INSERT INTO account_languages(owner,locale) VALUES($1,$2)',id,supported.includes(data.locale)?data.locale:'fr');});}catch{return fail('Pseudo ou adresse indisponible.',409);}
        try{await challenge(id,email,'verify');}catch{}
      } else if (!timingSafeEqual(verifier,existing ? Buffer.from(existing.verifier,'hex') : Buffer.alloc(64)) || !existing) {
        return fail('Pseudo ou mot de passe incorrect.',401);
      }
      if(!register&&!email){const linked=await db.get('SELECT verified FROM email_identities WHERE owner=$1',id);if(linked?.verified)return fail('Utilise ton adresse e-mail pour te connecter.',401);}
      const secret=randomBytes(32).toString('hex');
      if(path==='/api/account/seat'){
        await db.transaction(async tx=>{
          await tx.run('DELETE FROM seat_sessions WHERE expiry<=$1',Date.now());
          await tx.run('INSERT INTO seat_sessions(digest,owner,expiry) VALUES($1,$2,$3)',hash(secret),id,Date.now()+12*3600000);
        });
        const p=await xp.get(id);const equipped=await db.get('SELECT vehicle,emblem,trail FROM garage_equipment WHERE owner=$1',id);
        const pref=await db.get('SELECT color FROM pilot_preferences WHERE owner=$1',id);
        const unlocks=await unlockedAchievements(db,id);
        return response({user:{id,name:existing.name},seat:secret,equipment:RaceGarage.clean(equipped,p.level,unlocks),unlocks,level:p.level,color:pref?.color??null});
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
