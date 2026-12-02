import './atelier-core.js';
const definitions=[
 ['start','Premier départ','Terminer une course','career','finished',1,'bronze'],
 ['ten','Habitué du paddock','Terminer 10 courses','career','finished',10,'bronze'],
 ['twentyfive','Pilote confirmé','Terminer 25 courses','career','finished',25,'silver'],
 ['endurance','Endurance','Terminer 100 courses','career','finished',100,'gold'],
 ['veteran','Vétéran','Terminer 250 courses','career','finished',250,'platinum'],
 ['online1','Première victoire','Gagner une course en ligne sans forfait adverse','online','wins',1,'bronze'],
 ['online5','En forme','Gagner 5 courses en ligne','online','wins',5,'bronze'],
 ['online10','Compétiteur','Gagner 10 courses en ligne','online','wins',10,'silver'],
 ['online25','As du volant','Gagner 25 courses en ligne','online','wins',25,'silver'],
 ['online50','Maître de la piste','Gagner 50 courses en ligne','online','wins',50,'gold'],
 ['online100','Légende','Gagner 100 courses en ligne','online','wins',100,'platinum','emblem:legend-star'],
 ['live10','Pilote du direct','Terminer 10 courses en direct','online','live',10,'silver'],
 ['live50','Régulier','Terminer 50 courses en direct','online','live',50,'gold'],
 ['async5','Patience','Terminer 5 courses en différé','online','async',5,'bronze'],
 ['async25','Stratège','Terminer 25 courses en différé','online','async',25,'gold'],
 ['clean1','Sans faute','Terminer une course en ligne sans sortie','skill','clean',1,'bronze'],
 ['clean10','Pilote exemplaire','Terminer 10 courses en ligne sans sortie','skill','clean',10,'silver','trail:clean-glow'],
 ['clean50','Précision absolue','Terminer 50 courses en ligne sans sortie','skill','clean',50,'gold'],
 ['streak3','Sur une lancée','3 victoires en ligne consécutives','skill','streak',3,'silver'],
 ['streak5','Invincible','5 victoires en ligne consécutives','skill','streak',5,'gold'],
 ['streak10','Intouchable','10 victoires en ligne consécutives','skill','streak',10,'platinum'],
 ['series1','Duelliste','Remporter une série au meilleur des 3','series','seriesWins',1,'bronze'],
 ['sweep','Domination','Remporter une série 2-0','series','sweeps',1,'gold','vehicle:champion-gt'],
 ['comeback','Remontada','Remporter une série après avoir perdu la première course','series','comebacks',1,'gold'],
 ['series10','Champion des duels','Remporter 10 séries','series','seriesWins',10,'platinum'],
 ['ai1','Premier défi IA','Battre une IA en local (déclaratif)','local','aiWins',1,'bronze'],
 ['expert','Maître de l’IA','Battre l’IA Expert en local (déclaratif)','local','expert',1,'gold'],
 ['solo10','Entraînement','Terminer 10 courses solo','local','solo',10,'silver'],
 ['local10','À plusieurs','Terminer 10 courses sur le même écran','local','local',10,'silver'],
 ['relay5','Esprit d’équipe','Terminer 5 relais locaux','local','relay',5,'silver'],
 ['architect','Architecte','Enregistrer un circuit valide dans l’atelier','creation','designs',1,'bronze'],
 ['team10','Coéquipier fidèle','Terminer 10 courses 2 contre 2 en ligne','online','teamRaces',10,'silver','vehicle:team-gt'],
 ['relayonline5','Passage de témoin','Terminer 5 relais en ligne','online','relayRaces',5,'gold','vehicle:relay-formula'],
 ['social5','Le paddock','Avoir 5 amis acceptés','creation','friends',5,'silver']
];
export const achievementCatalogue=definitions.map(([id,name,description,category,metric,target,tier,reward])=>({id,name,description,category,metric,target,tier,reward:reward??null}));
export async function setupAchievements(db){
 await db.exec(`CREATE TABLE IF NOT EXISTS achievement_events(owner TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,event TEXT NOT NULL,kind TEXT NOT NULL,details TEXT NOT NULL,created BIGINT NOT NULL,PRIMARY KEY(owner,event,kind));
 CREATE INDEX IF NOT EXISTS achievement_events_kind ON achievement_events(owner,kind,created);
 CREATE TABLE IF NOT EXISTS achievement_awards(owner TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,achievement TEXT NOT NULL,earned BIGINT NOT NULL,source TEXT NOT NULL,PRIMARY KEY(owner,achievement));
 CREATE TABLE IF NOT EXISTS achievement_favorites(owner TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,items TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS achievement_claims(owner TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,achievement TEXT NOT NULL,claimed BIGINT NOT NULL,PRIMARY KEY(owner,achievement));`);
 return {route:async(request,user)=>{
  const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
  if(!user)return json({error:'Connecte-toi pour retrouver tes succès.'},401);
  if(request.method==='GET')return json(await db.transaction(tx=>evaluateAchievements(tx,user.id,'reconcile')));
  if(request.method!=='POST')return json({error:'Action inconnue.'},405);
  let body;try{body=await request.json();}catch{return json({error:'Requête invalide.'},400);}
  if(body?.action==='claim'){
   if(!Array.isArray(body.items)||!body.items.length||body.items.length>achievementCatalogue.length||new Set(body.items).size!==body.items.length)return json({error:'Sélection de trophées invalide.'},400);
   return db.transaction(async tx=>{
    const awards=await unlockedAchievements(tx,user.id);
    if(body.items.some(id=>!awards.includes(id)))return json({error:'Trophée non débloqué.'},403);
    for(const id of body.items)await tx.run('INSERT INTO achievement_claims(owner,achievement,claimed) VALUES($1,$2,$3) ON CONFLICT(owner,achievement) DO NOTHING',user.id,id,Date.now());
    return json(await evaluateAchievements(tx,user.id,'reconcile'));
   });
  }
  if(body?.action==='favorites'){
   if(!Array.isArray(body.items)||body.items.length>3||new Set(body.items).size!==body.items.length)return json({error:'Choisis trois trophées maximum.'},400);
   const awards=await unlockedAchievements(db,user.id);
   if(body.items.some(id=>!awards.includes(id)))return json({error:'Trophée non débloqué.'},403);
   await db.run('INSERT INTO achievement_favorites(owner,items) VALUES($1,$2) ON CONFLICT(owner) DO UPDATE SET items=excluded.items',user.id,JSON.stringify(body.items));
   return json({favorites:body.items});
  }
  if(body?.action==='design'){
   let d;try{if(JSON.stringify(body.design).length>30000)throw Error();d=RaceAtelier.fromFile(body.design);}catch{return json({error:'Circuit invalide.'},400);}
   return db.transaction(async tx=>{await addEvent(tx,user.id,'design:'+d.id,'design',{});return json(await evaluateAchievements(tx,user.id,'design:'+d.id));});
  }
  return json({error:'Action inconnue.'},400);
 }};
}
export async function unlockedAchievements(db,owner){return (await db.all('SELECT achievement FROM achievement_awards WHERE owner=$1',owner)).map(r=>r.achievement);}
export async function addEvent(tx,owner,event,kind,details){await tx.run('INSERT INTO achievement_events(owner,event,kind,details,created) VALUES($1,$2,$3,$4,$5) ON CONFLICT(owner,event,kind) DO NOTHING',owner,event,kind,JSON.stringify(details),Date.now());}
export async function recordAchievementRace(tx,owner,race,mode,result,details){
 if(!['Gagnée','Perdue','Égalité','Forfait'].includes(result))return;
 await addEvent(tx,owner,race,'race',{mode,result,clean:details.clean===true,disqualified:details.disqualified===true,byForfeit:details.byForfeit===true,difficulty:details.difficulty??null});
 await evaluateAchievements(tx,owner,race);
}
export function achievementMetrics(history,events,friends){
 const m={finished:0,wins:0,live:0,async:0,clean:0,streak:0,seriesWins:0,sweeps:0,comebacks:0,aiWins:0,expert:0,solo:0,local:0,relay:0,designs:0,teamRaces:0,relayRaces:0,friends};
 for(const h of history){if(!['Gagnée','Perdue','Égalité'].includes(h.result))continue;m.finished++;
  if(h.mode==='Solo')m.solo++;if(h.mode==='Même écran')m.local++;if(h.mode==='Relais')m.relay++;
  if(h.mode==='En direct')m.live++;if(h.mode==='En différé')m.async++;
  if(h.mode==='Contre l’IA'&&h.result==='Gagnée')m.aiWins++;
 }
 let streak=0;
 for(const e of events){
  const d=JSON.parse(e.details);
  if(e.kind==='team'){if(d.mode==='team')m.teamRaces++;if(d.mode==='relay')m.relayRaces++;continue;}
  if(e.kind==='design'){m.designs++;continue;}
  if(e.kind==='series'){if(d.won&&!d.reason){m.seriesWins++;if(d.score===2&&d.other===0)m.sweeps++;if(d.firstLost)m.comebacks++;}continue;}
  if(e.kind!=='race')continue;
  if(e.event.startsWith('local-')&&d.mode==='Contre l’IA'&&d.result==='Gagnée'&&d.difficulty==='expert'&&!d.disqualified)m.expert++;
  if(!/^(direct|async)-/.test(e.event))continue;
  const eligible=!d.byForfeit&&!d.disqualified&&d.result!=='Forfait';
  const win=eligible&&d.result==='Gagnée';
  if(win){m.wins++;streak++;m.streak=Math.max(m.streak,streak);}else streak=0;
  if(eligible&&d.clean)m.clean++;
 }
 return m;
}
export async function evaluateAchievements(tx,owner,source){
 const history=await tx.all('SELECT mode,result FROM history WHERE owner=$1',owner);
 const events=await tx.all('SELECT event,kind,details FROM achievement_events WHERE owner=$1 ORDER BY created,event',owner);
 const row=await tx.get("SELECT COUNT(*) AS n FROM friendships WHERE (low_id=$1 OR high_id=$2) AND state='accepted'",owner,owner);
 const metrics=achievementMetrics(history,events,Number(row?.n??0));
 const old=await tx.all('SELECT achievement,earned FROM achievement_awards WHERE owner=$1',owner),unlocked=new Map(old.map(r=>[r.achievement,Number(r.earned)]));
 for(const a of achievementCatalogue)if(!unlocked.has(a.id)&&metrics[a.metric]>=a.target){const now=Date.now();await tx.run('INSERT INTO achievement_awards(owner,achievement,earned,source) VALUES($1,$2,$3,$4) ON CONFLICT(owner,achievement) DO NOTHING',owner,a.id,now,source);unlocked.set(a.id,now);}
 const fav=await tx.get('SELECT items FROM achievement_favorites WHERE owner=$1',owner);
 const claims=new Set((await tx.all('SELECT achievement FROM achievement_claims WHERE owner=$1',owner)).map(r=>r.achievement));
 return {items:achievementCatalogue.map(a=>({...a,current:Math.min(a.target,metrics[a.metric]),earned:unlocked.get(a.id)??null,claimed:claims.has(a.id)})),favorites:fav?JSON.parse(fav.items).filter(id=>unlocked.has(id)):[]};
}
export async function achievementReceipt(db,owner,race){const rows=await db.all('SELECT achievement FROM achievement_awards WHERE owner=$1 AND source=$2',owner,race);return rows.flatMap(r=>achievementCatalogue.filter(a=>a.id===r.achievement).map(({id,name,tier,reward})=>({id,name,tier,reward})));}
