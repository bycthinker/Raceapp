// Server-side XP ledger. A race can award XP only once per account.
const thresholds=[[1,0,'Rookie'],[5,1000,'Amateur'],[10,3500,'Challenger'],[20,10000,'Pro Driver'],[35,25000,'Elite'],[50,50000,'Master'],[75,100000,'Champion'],[100,200000,'Legend']];
export function levelInfo(xp){
 let level=1,title='Rookie',floor=0,next=0;
 for(let i=0;i<thresholds.length-1;i++){
   const [a,x,t]=thresholds[i],[b,y]=thresholds[i+1];
   if(xp<x)break;title=t;
   if(xp>=y)continue;
   level=a+Math.floor((xp-x)*(b-a)/(y-x));
   floor=Math.ceil(x+(level-a)*(y-x)/(b-a));next=Math.ceil(x+(level+1-a)*(y-x)/(b-a));
   return {xp,level,title,floor,next};
 }
 return {xp,level:100,title:'Legend',floor:200000,next:null};
}
export function points(mode,result,details={}){
 const full=racePoints(mode,result,details);
 return details.moveHelp===true?Math.floor(full/3):full;
}
function racePoints(mode,result,details){
 if(!['Gagnée','Perdue','Égalité'].includes(result)||details.disqualified===true)return 0;
 if(details.byForfeit===true)return details.halfComplete===true?({'En direct':120,'En différé':120,'Même écran':60,'Relais':60,'Contre l’IA':30,'Solo':20}[mode]??0):0;
 const win=result==='Gagnée',draw=result==='Égalité';
 const base={'Solo':20,'Contre l’IA':30,'Même écran':60,'Relais':60,'En direct':120,'En différé':120}[mode]??0;
 const bonus=mode==='Contre l’IA'?({easy:10,normal:25,hard:50,expert:100}[details.difficulty]??25):({'Même écran':90,'Relais':90,'En direct':180,'En différé':180}[mode]??0);
 return base+(win?bonus:draw?Math.floor(bonus/2):0)+(details.clean===true?20:0);
}
export async function progression(db){
 await db.exec(`CREATE TABLE IF NOT EXISTS xp_events(owner TEXT NOT NULL REFERENCES accounts(id),race TEXT NOT NULL,points INTEGER NOT NULL,PRIMARY KEY(owner,race))`);
 return {
   async award(tx,owner,race,mode,result,details){
     const xp=points(mode,result,details);
     if(xp)await tx.run('INSERT INTO xp_events(owner,race,points) VALUES($1,$2,$3) ON CONFLICT(owner,race) DO NOTHING',owner,race,xp);
   },
   async receipt(owner,race){const row=await db.get('SELECT h.result,COALESCE(e.points,0) AS earned,(SELECT COALESCE(SUM(x.points),0) FROM xp_events x WHERE x.owner=h.owner) AS total FROM history h LEFT JOIN xp_events e ON e.owner=h.owner AND e.race=h.race WHERE h.owner=$1 AND h.race=$2',owner,race);if(!row||row.result==='En cours')return null;const earned=Number(row.earned),total=Number(row.total);return {earned,before:levelInfo(Math.max(0,total-earned)),after:levelInfo(total)};},
   async get(owner){const row=await db.get('SELECT COALESCE(SUM(points),0) AS xp FROM xp_events WHERE owner=$1',owner);return levelInfo(Number(row?.xp??0));}
 };
}
