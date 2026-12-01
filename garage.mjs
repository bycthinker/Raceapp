import {unlockedAchievements} from './achievements.mjs';
import './palette.js';
import './garage-assets.js';
import {levelInfo} from './progression.mjs';
export async function setupGarage(db){
 await db.exec('CREATE TABLE IF NOT EXISTS garage_equipment(owner TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE, vehicle TEXT NOT NULL, emblem TEXT NOT NULL, trail TEXT NOT NULL)');
 await db.exec('CREATE TABLE IF NOT EXISTS pilot_preferences(owner TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE, color TEXT NOT NULL)');
 const colors=RacePalette.map(([hex])=>hex);
 async function level(owner){const row=await db.get('SELECT COALESCE(SUM(points),0) AS xp FROM xp_events WHERE owner=$1',owner);return levelInfo(Number(row?.xp??0));}
 async function get(owner){if(!owner)return null;const p=await level(owner);const row=await db.get('SELECT vehicle,emblem,trail FROM garage_equipment WHERE owner=$1',owner);const pref=await db.get('SELECT color FROM pilot_preferences WHERE owner=$1',owner);const unlocks=await unlockedAchievements(db,owner);return {equipment:RaceGarage.clean(row,p.level,unlocks),unlocks,progress:p,colorConfigured:colors.includes(pref?.color),color:colors.includes(pref?.color)?pref.color:colors[0]};}
 const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
 return {get,async route(request,user){
   if(!user)return json({error:'Connecte-toi pour équiper ton garage.'},401);
   if(request.method==='GET')return json(await get(user.id));
   if(request.method!=='POST')return json({error:'Action inconnue.'},405);
   let body;try{body=await request.json();}catch{return json({error:'Requête invalide.'},400);}
   if(body?.action==='color'){if(!colors.includes(body.color))return json({error:'Couleur inconnue.'},400);await db.run('INSERT INTO pilot_preferences(owner,color) VALUES($1,$2) ON CONFLICT(owner) DO UPDATE SET color=excluded.color',user.id,body.color);return json(await get(user.id));}
   const p=await level(user.id),unlocks=await unlockedAchievements(db,user.id),keys=Object.keys(RaceGarage.defaults);
   if(!body||keys.some(k=>!RaceGarage.available(k,body[k],p.level,unlocks)))return json({error:'Cet objet est verrouillé ou inconnu.'},403);
   await db.run('INSERT INTO garage_equipment(owner,vehicle,emblem,trail) VALUES($1,$2,$3,$4) ON CONFLICT(owner) DO UPDATE SET vehicle=excluded.vehicle,emblem=excluded.emblem,trail=excluded.trail',user.id,body.vehicle,body.emblem,body.trail);
   return json(await get(user.id));
 }};
}
