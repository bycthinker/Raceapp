import {presenceStatus} from './presence.mjs';
export const factions=[
 {id:'apex',name:'Apex Racing',color:'#5099ed',symbol:'⚡'},
 {id:'inferno',name:'Inferno Motorsport',color:'#e56252',symbol:'🔥'},
 {id:'vortex',name:'Vortex Racing',color:'#67bb86',symbol:'🌀'},
 {id:'phantom',name:'Phantom Racing',color:'#b191ef',symbol:'👻'}
];
const cooldown=7*86400000;
export async function setupFactions(db){
 await db.exec(`CREATE TABLE IF NOT EXISTS faction_members(owner TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,faction TEXT NOT NULL,changed BIGINT NOT NULL);
 CREATE INDEX IF NOT EXISTS faction_members_group ON faction_members(faction);
 CREATE TABLE IF NOT EXISTS teammate_search(owner TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,seen BIGINT NOT NULL,mode TEXT NOT NULL);`);
 const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
 const get=async owner=>owner?(await db.get('SELECT faction,changed FROM faction_members WHERE owner=$1',owner))??null:null;
 async function snapshot(user){
  const me=await get(user?.id),now=Date.now();
  const counts=await db.all('SELECT f.faction,COUNT(*) AS n FROM faction_members f GROUP BY f.faction');
  let members=[],searching=null;
  if(user){
   const queue=await db.get('SELECT seen,mode FROM teammate_search WHERE owner=$1',user.id);
   searching=queue&&Number(queue.seen)>now-90000?queue.mode:null;
   const rows=await db.all('SELECT a.name,a.id,f.faction,p.seen,p.status,q.seen AS searching,q.mode,e.rating FROM faction_members f JOIN accounts a ON a.id=f.owner LEFT JOIN pilot_presence p ON p.owner=f.owner LEFT JOIN teammate_search q ON q.owner=f.owner LEFT JOIN elo_ratings e ON e.owner=f.owner WHERE f.owner<>$1 ORDER BY p.seen DESC LIMIT 200',user.id);
   const ownElo=Number((await db.get('SELECT rating FROM elo_ratings WHERE owner=$1',user.id))?.rating??1000);
   members=rows.map(row=>({name:row.name,faction:row.faction,status:presenceStatus(row.seen,row.status,now),elo:Number(row.rating??1000),looking:Number(row.searching)>now-90000?row.mode:null})).filter(p=>p.faction===me?.faction||p.looking&&p.status==='online').sort((a,b)=>Number(b.faction===me?.faction)-Number(a.faction===me?.faction)||Number(b.status==='online')-Number(a.status==='online')||Number(Boolean(b.looking))-Number(Boolean(a.looking))||Math.abs(a.elo-ownElo)-Math.abs(b.elo-ownElo));
  }
  return {factions:factions.map(f=>({...f,members:Number(counts.find(x=>x.faction===f.id)?.n??0)})),me:me?.faction??null,changeAt:me?Number(me.changed)+cooldown:null,members,searching};
 }
 return {get,async route(request,user){
  if(request.method==='GET')return json(await snapshot(user));
  if(!user)return json({error:'Connecte-toi pour rejoindre une écurie.'},401);
  if(request.method!=='POST')return json({error:'Action inconnue.'},405);
  let body;try{body=await request.json();}catch{return json({error:'Requête invalide.'},400);}
  if(body.action==='join'){
   if(!factions.some(f=>f.id===body.faction))return json({error:'Écurie inconnue.'},400);
   const result=await db.transaction(async tx=>{
    await tx.run('UPDATE accounts SET name=name WHERE id=$1',user.id);
    const old=await tx.get('SELECT faction,changed FROM faction_members WHERE owner=$1',user.id);
    if(old?.faction===body.faction)return true;
    if(old&&Date.now()<Number(old.changed)+cooldown)return false;
    await tx.run('INSERT INTO faction_members(owner,faction,changed) VALUES($1,$2,$3) ON CONFLICT(owner) DO UPDATE SET faction=excluded.faction,changed=excluded.changed',user.id,body.faction,Date.now());
    return true;
   });
   if(!result)return json({error:'Tu peux changer d’écurie tous les sept jours.'},409);
  }else if(body.action==='search'){
   if(!['direct','async'].includes(body.mode)||!await get(user.id))return json({error:'Rejoins une écurie avant de chercher un coéquipier.'},409);
   await db.run('INSERT INTO teammate_search(owner,seen,mode) VALUES($1,$2,$3) ON CONFLICT(owner) DO UPDATE SET seen=excluded.seen,mode=excluded.mode',user.id,Date.now(),body.mode);
  }else if(body.action==='stop')await db.run('DELETE FROM teammate_search WHERE owner=$1',user.id);
  else return json({error:'Action inconnue.'},400);
  return json(await snapshot(user));
 }};
}
