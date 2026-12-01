export async function setupPresence(db){
 await db.exec('CREATE TABLE IF NOT EXISTS pilot_presence(owner TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,seen BIGINT NOT NULL,status TEXT NOT NULL)');
 return {async route(request,user){
  const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
  if(!user)return json({error:'Connexion nécessaire.'},401);
  if(request.method!=='POST')return json({error:'Action inconnue.'},405);
  let body;try{body=await request.json();}catch{return json({error:'Requête invalide.'},400);}
  let status='online';
  if(body?.playing===true&&typeof body.code==='string'&&/^[A-Z2-9]{6}$/.test(body.code)){
   const row=await db.get('SELECT data FROM rooms WHERE code=$1',body.code),room=row&&JSON.parse(row.data);
   if(room?.state==='racing'&&room.players.some(p=>p.accountId===user.id&&!p.forfeit))status='racing';
  }else if(body?.local===true)status='racing';
  await db.run('INSERT INTO pilot_presence(owner,seen,status) VALUES($1,$2,$3) ON CONFLICT(owner) DO UPDATE SET seen=excluded.seen,status=excluded.status',user.id,Date.now(),status);
  return json({ok:true});
 }};
}
export const presenceStatus=(seen,status,now=Date.now())=>Number(seen)>now-90000?(status==='racing'?'racing':'online'):'offline';
