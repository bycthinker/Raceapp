import {mailReady} from './mail.mjs';
export const isMaster=user=>Boolean(user&&process.env.RACEAPP_MASTER_ACCOUNT_ID&&user.id===process.env.RACEAPP_MASTER_ACCOUNT_ID.trim());
export const VERSION='0.9.17.15';
const day=()=>new Date().toISOString().slice(0,10);
const kinds=['bug','suggestion','privacy','other'];
const states=['new','review','resolved'];
export async function setupEarlyAccess(db,circuits){
 await db.exec(`CREATE TABLE IF NOT EXISTS beta_feedback(id TEXT PRIMARY KEY,owner TEXT NOT NULL REFERENCES accounts(id),kind TEXT NOT NULL,message TEXT NOT NULL,context TEXT NOT NULL,status TEXT NOT NULL,created BIGINT NOT NULL,updated BIGINT NOT NULL,reply TEXT NOT NULL DEFAULT '');
 CREATE INDEX IF NOT EXISTS beta_feedback_owner ON beta_feedback(owner,created);
 CREATE TABLE IF NOT EXISTS beta_activity(owner TEXT NOT NULL REFERENCES accounts(id),day TEXT NOT NULL,PRIMARY KEY(owner,day));
 CREATE INDEX IF NOT EXISTS beta_activity_day ON beta_activity(day);
 CREATE TABLE IF NOT EXISTS beta_announcements(id TEXT PRIMARY KEY,title TEXT NOT NULL,message TEXT NOT NULL,created BIGINT NOT NULL,published INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS beta_admin_audit(id TEXT PRIMARY KEY,owner TEXT NOT NULL REFERENCES accounts(id),action TEXT NOT NULL,target TEXT NOT NULL,created BIGINT NOT NULL);`);
 const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
 const error=(message,status=400)=>json({error:message},status);

 const audit=(tx,user,action,target)=>tx.run('INSERT INTO beta_admin_audit(id,owner,action,target,created) VALUES($1,$2,$3,$4,$5)',crypto.randomUUID(),user.id,action,target,Date.now());
 let lastCleanup=0;
 async function activity(user){
  if(!user)return;
  await db.run('INSERT INTO beta_activity(owner,day) VALUES($1,$2) ON CONFLICT(owner,day) DO NOTHING',user.id,day());
  if(Date.now()-lastCleanup>86400000){lastCleanup=Date.now();await db.run('DELETE FROM beta_activity WHERE day<$1',new Date(Date.now()-90*86400000).toISOString().slice(0,10));}
 }
 async function announcements(){return db.all('SELECT id,title,message,created FROM beta_announcements WHERE published=1 ORDER BY created DESC LIMIT 5');}
 async function mine(user){return user?db.all('SELECT id,kind,message,status,created,updated,reply FROM beta_feedback WHERE owner=$1 ORDER BY created DESC LIMIT 50',user.id):[];}
 async function stats(){
  const count=async(sql,...p)=>Number((await db.get(sql,...p))?.n??0);
  const today=day(),week=new Date(Date.now()-6*86400000).toISOString().slice(0,10),yesterday=new Date(Date.now()-86400000).toISOString().slice(0,10);
  const activity=await db.all('SELECT day,COUNT(*) AS n FROM beta_activity WHERE day>=$1 GROUP BY day ORDER BY day',week);
  const cohort=await count('SELECT COUNT(*) AS n FROM beta_activity WHERE day=$1',yesterday);
  const returned=await count('SELECT COUNT(*) AS n FROM beta_activity a JOIN beta_activity b ON a.owner=b.owner WHERE a.day=$1 AND b.day=$2',yesterday,today);
  return {accounts:await count('SELECT COUNT(*) AS n FROM accounts'),online:await count('SELECT COUNT(*) AS n FROM pilot_presence WHERE seen>$1',Date.now()-90000),daily:await count('SELECT COUNT(*) AS n FROM beta_activity WHERE day=$1',today),weekly:await count('SELECT COUNT(DISTINCT owner) AS n FROM beta_activity WHERE day>=$1',week),results:await count("SELECT COUNT(*) AS n FROM history WHERE result IN ('Gagnée','Perdue','Égalité','Forfait')"),forfeits:await count("SELECT COUNT(*) AS n FROM history WHERE result='Forfait'"),openFeedback:await count("SELECT COUNT(*) AS n FROM beta_feedback WHERE status<>'resolved'"),activity:activity.map(x=>({day:x.day,n:Number(x.n)})),returnToday:cohort?{returned,cohort}:null,modes:(await db.all("SELECT mode,COUNT(*) AS n FROM history WHERE result<>'En cours' GROUP BY mode ORDER BY mode")).map(x=>({mode:x.mode,n:Number(x.n)})),mailReady:mailReady()};
 }
 return {activity,isMaster,async route(request,user,path){
  if(path==='/api/beta'&&request.method==='GET')return json({version:VERSION,master:isMaster(user),announcements:await announcements(),contact:process.env.PRIVACY_CONTACT||null,controller:process.env.PRIVACY_CONTROLLER||null});
  if(path==='/api/feedback'){
   if(!user)return error('Connecte-toi pour envoyer un retour.',401);
   if(request.method==='GET')return json({items:await mine(user)});
   if(request.method!=='POST')return error('Action inconnue.',405);
   let b;try{b=await request.json();}catch{return error('Requête invalide.');}
   const message=typeof b?.message==='string'?b.message.trim():'';
   if(!kinds.includes(b?.kind)||message.length<10||message.length>2000)return error('Décris ton retour en 10 à 2 000 caractères.');
   const context={version:VERSION,screen:typeof b.screen==='string'?b.screen.slice(0,80):'',platform:typeof b.platform==='string'?b.platform.slice(0,100):'',viewport:typeof b.viewport==='string'?b.viewport.slice(0,30):''};
   return db.transaction(async tx=>{
    await tx.run('UPDATE accounts SET name=name WHERE id=$1',user.id);
    const count=await tx.get('SELECT COUNT(*) AS n FROM beta_feedback WHERE owner=$1 AND created>$2',user.id,Date.now()-3600000);
    if(Number(count.n)>=5)return error('Maximum 5 retours par heure.',429);
    const now=Date.now(),id=crypto.randomUUID();
    await tx.run("INSERT INTO beta_feedback(id,owner,kind,message,context,status,created,updated) VALUES($1,$2,$3,$4,$5,'new',$6,$7)",id,user.id,b.kind,message,JSON.stringify(context),now,now);
    return json({id,message:'Retour envoyé.'},201);
   });
  }
  if(!isMaster(user))return error('Accès Master non autorisé.',403);
  if(path==='/api/master/cinema'&&request.method==='GET')return json({circuits:await circuits.list()});
  if(path!=='/api/master')return error('Adresse inconnue.',404);
  if(request.method==='GET'){
   const feedback=await db.all('SELECT f.id,a.name,f.kind,f.message,f.context,f.status,f.created,f.updated,f.reply FROM beta_feedback f JOIN accounts a ON a.id=f.owner ORDER BY CASE WHEN f.status=\'resolved\' THEN 1 ELSE 0 END,f.created DESC LIMIT 100');
   const pilots=await db.all('SELECT a.name,COALESCE(e.rating,1000) AS elo,p.seen,p.status,f.faction FROM accounts a LEFT JOIN elo_ratings e ON e.owner=a.id LEFT JOIN pilot_presence p ON p.owner=a.id LEFT JOIN faction_members f ON f.owner=a.id ORDER BY p.seen DESC LIMIT 100');
   return json({stats:await stats(),feedback,pilots,rotation:await circuits.rotation(),announcements:await db.all('SELECT id,title,message,created,published FROM beta_announcements ORDER BY created DESC LIMIT 20')});
  }
  if(request.method!=='POST')return error('Action inconnue.',405);
  let b;try{b=await request.json();}catch{return error('Requête invalide.');}
  if(b.action==='feedback'){
   if(!states.includes(b.status)||typeof b.id!=='string'||typeof b.reply!=='string'||b.reply.length>2000)return error('Retour invalide.');
   return db.transaction(async tx=>{const result=await tx.run('UPDATE beta_feedback SET status=$1,reply=$2,updated=$3 WHERE id=$4',b.status,b.reply.trim(),Date.now(),b.id);if(!result.changes)return error('Retour introuvable.',404);await audit(tx,user,'feedback',b.id);return json({ok:true});});
  }
  if(b.action==='announce'){
   const title=typeof b.title==='string'?b.title.trim():'',message=typeof b.message==='string'?b.message.trim():'';
   if(!title||title.length>100||!message||message.length>1500)return error('Annonce invalide.');
   return db.transaction(async tx=>{const id=crypto.randomUUID();await tx.run('INSERT INTO beta_announcements(id,title,message,created,published) VALUES($1,$2,$3,$4,1)',id,title,message,Date.now());await audit(tx,user,'announce',id);return json({ok:true});});
  }
  if(b.action==='unpublish'){
   if(typeof b.id!=='string')return error('Annonce invalide.');
   return db.transaction(async tx=>{await tx.run('UPDATE beta_announcements SET published=0 WHERE id=$1',b.id);await audit(tx,user,'unpublish',b.id);return json({ok:true});});
  }
  if(b.action==='import'){
   if(!b.file||JSON.stringify(b.file).length>60000)return error('Fichier invalide.');
   try{const parsed=RaceAtelier.fromFile(b.file);const course=RaceAtelier.build(parsed);if(course.grid.length<4)throw Error('Quatre places de départ nécessaires.');}catch(e){return error(e.message);}
   return db.transaction(async tx=>{const parsed=RaceAtelier.fromFile(b.file);const id='officiel-'+parsed.id.slice('perso-'.length);if(await tx.get('SELECT id FROM circuits WHERE id=$1',id))return error('Circuit déjà publié. Crée un nouveau fichier avec un nouvel identifiant.',409);const design=await circuits.importFile(b.file,tx);await audit(tx,user,'import',design.id);return json({ok:true,name:design.name});});
  }
  return error('Action inconnue.');
 }};
}
