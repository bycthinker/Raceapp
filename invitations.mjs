import {courseFor} from './game.mjs';
export async function setupInvitations(db){
 await db.exec(`CREATE TABLE IF NOT EXISTS game_invites(id TEXT PRIMARY KEY,sender TEXT NOT NULL REFERENCES accounts(id),recipient TEXT NOT NULL REFERENCES accounts(id),code TEXT NOT NULL REFERENCES rooms(code),state TEXT NOT NULL,created BIGINT NOT NULL,expires BIGINT NOT NULL,UNIQUE(sender,recipient,code));
 CREATE INDEX IF NOT EXISTS game_invites_recipient ON game_invites(recipient,expires);`);
 const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
 const fail=(error,status=400)=>json({error},status);
 const link=r=>'/online.html?'+(r.deferred?'mode=async&':'')+'salle='+r.code;
 const enabled=()=>Boolean(process.env.VAPID_PUBLIC_KEY&&process.env.VAPID_PRIVATE_KEY&&process.env.VAPID_SUBJECT);
 const limits=new Map();
 function limited(id){const now=Date.now();if(limits.size>1000)for(const [k,v] of limits)if(v.until<now)limits.delete(k);let v=limits.get(id);if(!v||v.until<now){v={n:0,until:now+60000};limits.set(id,v);}return ++v.n>25;}
 function validRoom(r,sender,recipient){return r&&!r.ranked&&r.state==='lobby'&&r.players.length<(r.series?.format===3?2:4)&&r.players.some(p=>p.accountId===sender)&&(!r.teamMode||r.players.filter(p=>p.team===r.players.find(q=>q.accountId===sender)?.team).length<2)&&!r.players.some(p=>p.accountId===recipient);}
 async function teammateAllowed(tx,room,sender,recipient){
 if(!room?.teamMode)return false;
 const a=await tx.get('SELECT faction FROM faction_members WHERE owner=$1',sender),b=await tx.get('SELECT faction FROM faction_members WHERE owner=$1',recipient);
 if(a&&b&&a.faction===b.faction)return true;
 const q=await tx.get('SELECT seen,mode FROM teammate_search WHERE owner=$1',recipient);
 return Boolean(a&&b&&q&&Number(q.seen)>Date.now()-90000&&q.mode===(room.deferred?'async':'direct'));
 }
 async function list(owner){
  const rows=await db.all("SELECT i.id,i.state,i.expires,i.sender,i.recipient,a.name,r.data FROM game_invites i JOIN accounts a ON a.id=i.sender JOIN rooms r ON r.code=i.code WHERE i.recipient=$1 AND i.expires>$2 AND i.state<>'declined' ORDER BY i.created DESC LIMIT 100",owner,Date.now());
  return rows.flatMap(i=>{const room=JSON.parse(i.data);return validRoom(room,i.sender,i.recipient)?[{id:i.id,from:i.name,state:i.state,expires:Number(i.expires),deferred:Boolean(room.deferred),teamMode:room.teamMode??null,circuit:room.design?.name||courseFor(room).name||'Raceapp',lapGoal:room.lapGoal}]:[];});
 }
 return {async route(request,user){
  if(!user)return fail('Connecte-toi pour utiliser les invitations.',401);
  if(limited(user.id))return fail('Trop de demandes. Réessaie dans une minute.',429);
  if(request.method==='GET')return json({invites:await list(user.id)});
  if(request.method!=='POST')return fail('Action inconnue.',405);
  let body;try{body=await request.json();}catch{return fail('Requête invalide.');}
  if(body?.action==='send'){
   const name=typeof body.name==='string'?body.name.normalize('NFKC').trim():'',code=body.code;
   if(!name||name.length>24||typeof code!=='string'||!/^[A-Z2-9]{6}$/.test(code))return fail('Invitation invalide.');
   const target=await db.get('SELECT id FROM accounts WHERE handle=$1',name.toLocaleLowerCase('fr'));
   if(!target||target.id===user.id)return fail('Ami introuvable.',404);
   const [low,high]=[user.id,target.id].sort(),now=Date.now();
   return db.transaction(async tx=>{
    await tx.run('UPDATE accounts SET name=name WHERE id=$1',low);
    await tx.run('UPDATE accounts SET name=name WHERE id=$1',high);
    const relation=await tx.get("SELECT state FROM friendships WHERE low_id=$1 AND high_id=$2",low,high);
    const row=await tx.get('SELECT data FROM rooms WHERE code=$1',code),room=row&&JSON.parse(row.data);
    if(relation?.state!=='accepted'&&!await teammateAllowed(tx,room,user.id,target.id))return fail('Vous devez être amis ou rechercher un coéquipier.',403);
    if(!validRoom(room,user.id,target.id))return fail('Ce salon ne peut plus recevoir ce pilote.',409);
    const old=await tx.get('SELECT state,expires FROM game_invites WHERE sender=$1 AND recipient=$2 AND code=$3',user.id,target.id,code);
    if(old&&Number(old.expires)>now)return json({message:old.state==='declined'?'Invitation déjà refusée.':'Invitation déjà envoyée.'});
    const recent=await tx.get('SELECT COUNT(*) AS n FROM game_invites WHERE sender=$1 AND created>$2',user.id,now-3600000);
    if(Number(recent.n)>=20)return fail('Maximum 20 invitations par heure.',429);
    const id=crypto.randomUUID(),expires=now+(room.deferred?86400000:1800000);
    await tx.run("INSERT INTO game_invites(id,sender,recipient,code,state,created,expires) VALUES($1,$2,$3,$4,'pending',$5,$6) ON CONFLICT(sender,recipient,code) DO UPDATE SET id=excluded.id,state=excluded.state,created=excluded.created,expires=excluded.expires",id,user.id,target.id,code,now,expires);
    if(enabled())await tx.run('INSERT INTO push_outbox(id,owner,payload,created) VALUES($1,$2,$3,$4) ON CONFLICT(id) DO NOTHING','invite:'+id,target.id,JSON.stringify({title:'Raceapp — Invitation à jouer',body:user.name+' t’invite à une course '+(room.deferred?'en différé.':'en direct.'),url:'/compte.html#invitations'}),now);
    return json({message:'Invitation envoyée.'});
   });
  }
  if(!['accept','decline'].includes(body?.action)||typeof body.id!=='string'||body.id.length>64)return fail('Invitation invalide.');
  return db.transaction(async tx=>{
    const row=await tx.get('SELECT i.*,r.data FROM game_invites i JOIN rooms r ON r.code=i.code WHERE i.id=$1 AND i.recipient=$2',body.id,user.id);
    if(!row||row.state==='declined'||Number(row.expires)<=Date.now())return fail('Invitation expirée ou indisponible.',409);
    const room=JSON.parse(row.data);
    if(body.action==='decline'){await tx.run("UPDATE game_invites SET state='declined' WHERE id=$1 AND recipient=$2",row.id,user.id);return json({message:'Invitation refusée.'});}
    if(!validRoom(room,row.sender,user.id))return fail('Le salon n’est plus disponible.',409);
    const [low,high]=[row.sender,user.id].sort();
    const rel=await tx.get('SELECT state FROM friendships WHERE low_id=$1 AND high_id=$2',low,high);
    if(rel?.state!=='accepted'&&!room.teamMode)return fail('Invitation indisponible.',403);
    await tx.run("UPDATE game_invites SET state='accepted' WHERE id=$1 AND recipient=$2 AND state<>'declined'",row.id,user.id);
    return json({url:link(room)});
  });
 }};
}
