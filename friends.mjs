import {presenceStatus} from './presence.mjs';
export async function setupFriends(db){
 await db.exec(`CREATE TABLE IF NOT EXISTS friendships(
 low_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 high_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 sender TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 state TEXT NOT NULL CHECK(state IN ('pending','accepted','declined')),
 updated BIGINT NOT NULL, PRIMARY KEY(low_id,high_id));
 CREATE INDEX IF NOT EXISTS friendships_high ON friendships(high_id);`);
 const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
 const fail=(error,status=400)=>json({error},status);
 const limits=new Map();
 function allow(id){const now=Date.now();if(limits.size>10000)for(const [k,v] of limits)if(v.until<=now)limits.delete(k);let v=limits.get(id);if(!v||v.until<=now){v={count:0,until:now+60000};limits.set(id,v);}return ++v.count<=30;}
 async function list(owner){
  const rows=await db.all("SELECT f.sender,f.state,a.name AS name,p.seen,p.status AS presence FROM friendships f JOIN accounts a ON a.id=CASE WHEN f.low_id=$1 THEN f.high_id ELSE f.low_id END LEFT JOIN pilot_presence p ON p.owner=a.id WHERE (f.low_id=$2 OR f.high_id=$3) AND f.state<>'declined' ORDER BY lower(a.name) LIMIT 500",owner,owner,owner);
  return {presence:rows.filter(r=>r.state==='accepted').map(r=>({name:r.name,status:presenceStatus(r.seen,r.presence)})),friends:rows.filter(r=>r.state==='accepted').map(r=>r.name),incoming:rows.filter(r=>r.state==='pending'&&r.sender!==owner).map(r=>r.name),outgoing:rows.filter(r=>r.state==='pending'&&r.sender===owner).map(r=>r.name)};
 }
 return {async route(request,user){
  if(!user)return fail('Connecte-toi pour gérer tes amis.',401);
  if(!allow(user.id))return fail('Trop de demandes. Réessaie dans une minute.',429);
  if(request.method==='GET')return json(await list(user.id));
  if(request.method!=='POST')return fail('Action inconnue.',405);
  let body;try{body=await request.json();}catch{return fail('Requête invalide.');}
  const action=body?.action,name=typeof body?.name==='string'?body.name.normalize('NFKC').trim():'';
  if(!['send','accept','decline','cancel','remove'].includes(action)||!name||name.length>24)return fail('Indique le pseudo exact du pilote.');
  const other=await db.get('SELECT id,name FROM accounts WHERE handle=$1',name.toLocaleLowerCase('fr'));
  if(!other)return fail('Pseudo introuvable.',404);
  if(other.id===user.id)return fail('Tu ne peux pas t’ajouter toi-même.');
  const [low,high]=[user.id,other.id].sort(),now=Date.now();
  const result=await db.transaction(async tx=>{
    await tx.run('UPDATE accounts SET name=name WHERE id=$1',low);
    await tx.run('UPDATE accounts SET name=name WHERE id=$1',high);
    const row=await tx.get('SELECT sender,state,updated FROM friendships WHERE low_id=$1 AND high_id=$2',low,high);
    if(action==='send'){
      if(row?.state==='accepted')return 'Déjà ami.';
      if(row?.state==='pending')return row.sender===user.id?'Demande déjà envoyée.':'Ce pilote t’a déjà envoyé une demande. Accepte-la dans ton compte.';
      if(row?.state==='declined'&&now-Number(row.updated)<86400000)return 'Demande indisponible. Réessaie demain.';
      for(const id of [user.id,other.id]){
        const count=await tx.get("SELECT COUNT(*) AS n FROM friendships WHERE (low_id=$1 OR high_id=$2) AND state IN ('pending','accepted')",id,id);
        if(Number(count.n)>=200)return 'Limite de 200 amis et demandes atteinte.';
      }
      await tx.run("INSERT INTO friendships(low_id,high_id,sender,state,updated) VALUES($1,$2,$3,'pending',$4) ON CONFLICT(low_id,high_id) DO UPDATE SET sender=excluded.sender,state=excluded.state,updated=excluded.updated",low,high,user.id,now);
      return 'Demande envoyée.';
    }
    if(!row)return 'Aucune demande ou relation à modifier.';
    if((action==='accept'||action==='decline')&&(row.state!=='pending'||row.sender===user.id))return 'Aucune demande reçue de ce pilote.';
    if(action==='cancel'&&(row.state!=='pending'||row.sender!==user.id))return 'Aucune demande envoyée à ce pilote.';
    if(action==='remove'&&row.state!=='accepted')return 'Ce pilote ne fait pas partie de tes amis.';
    if(action==='accept')await tx.run("UPDATE friendships SET state='accepted',updated=$1 WHERE low_id=$2 AND high_id=$3",now,low,high);
    else if(action==='decline')await tx.run("UPDATE friendships SET state='declined',updated=$1 WHERE low_id=$2 AND high_id=$3",now,low,high);
    else await tx.run('DELETE FROM friendships WHERE low_id=$1 AND high_id=$2',low,high);
    return {accept:'Ami ajouté.',decline:'Demande refusée.',cancel:'Demande annulée.',remove:'Ami retiré.'}[action];
  });
  return json({message:result,...await list(user.id)});
 }};
}
