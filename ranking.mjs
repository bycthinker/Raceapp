// Elo is server-authoritative, shared between direct and deferred ranked duels.
export const INITIAL_ELO=1000,K=32,PAIR_LIMIT=3,DAY=86400000;
export function eloChange(a,b,score){
 const expected=1/(1+10**((b-a)/400));
 const delta=Math.max(-a,Math.min(b,Math.round(K*(score-expected))));
 return [{before:a,after:a+delta,delta},{before:b,after:b-delta,delta:-delta}];
}
export function rankedOutcome(room){
 if(!room.ranked||room.state!=='finished'||!room.ratingMatch)return undefined;
 if(room.series&&!room.series.complete)return undefined;
 if(room.players.length!==2)return undefined;
 // A driver cannot gain a rated victory after disqualification.
 const winner=room.series?room.series.winner:room.winners?.length===1?room.winners[0]:null;
 const eligible=winner===0||winner===1;
 return eligible&&!room.players[winner].forfeit&&(room.players[winner].exits??0)<3?winner:null;
}
export async function setupRanking(db){
 await db.exec(`CREATE TABLE IF NOT EXISTS elo_ratings(owner TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,rating INTEGER NOT NULL,played INTEGER NOT NULL,wins INTEGER NOT NULL,draws INTEGER NOT NULL,losses INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS elo_matches(id TEXT PRIMARY KEY,low_id TEXT NOT NULL REFERENCES accounts(id),high_id TEXT NOT NULL REFERENCES accounts(id),started BIGINT NOT NULL,mode TEXT NOT NULL,format INTEGER NOT NULL,finished BIGINT,result TEXT);
 CREATE INDEX IF NOT EXISTS elo_matches_pair ON elo_matches(low_id,high_id,started);
 CREATE TABLE IF NOT EXISTS elo_events(match_id TEXT NOT NULL REFERENCES elo_matches(id),owner TEXT NOT NULL REFERENCES accounts(id),before_rating INTEGER NOT NULL,after_rating INTEGER NOT NULL,delta INTEGER NOT NULL,outcome TEXT NOT NULL,created BIGINT NOT NULL,PRIMARY KEY(match_id,owner));
 CREATE INDEX IF NOT EXISTS elo_events_owner ON elo_events(owner,created);
 CREATE INDEX IF NOT EXISTS elo_rating_order ON elo_ratings(rating DESC,played DESC);`);
 const conflict=message=>Object.assign(new Error(message),{status:409});
 const defaults={rating:INITIAL_ELO,played:0,wins:0,draws:0,losses:0};
 async function rating(tx,owner){const row=await tx.get('SELECT rating,played,wins,draws,losses FROM elo_ratings WHERE owner=$1',owner);return row?Object.fromEntries(Object.entries(row).map(([k,v])=>[k,Number(v)])):{...defaults};}
 async function lock(tx,ids){for(const id of [...ids].sort())await tx.run('UPDATE accounts SET name=name WHERE id=$1',id);}
 async function transition(tx,room,prior){
  if(!room.ranked)return;
  const ids=room.players.map(p=>p.accountId);
  if(room.state==='racing'&&(!room.ratingMatch||room.ratingMatch!==prior?.ratingMatch)){
   if(ids.length!==2||ids.some(id=>!id)||ids[0]===ids[1]||!room.public)throw conflict('Un duel classé nécessite deux comptes dans un salon public.');
   const [low,high]=[...ids].sort();await lock(tx,ids);
   const count=await tx.get('SELECT COUNT(*) AS n FROM elo_matches WHERE low_id=$1 AND high_id=$2 AND started>$3',low,high,Date.now()-DAY);
   if(Number(count.n)>=PAIR_LIMIT)throw conflict('Limite classée : 3 matchs avec le même adversaire sur 24 heures. Joue une amicale ou change d’adversaire.');
   await tx.run('INSERT INTO elo_matches(id,low_id,high_id,started,mode,format) VALUES($1,$2,$3,$4,$5,$6)',room.ratingMatch,low,high,Date.now(),room.deferred?'async':'direct',room.series?3:1);
   room.ratingResult=null;
  }
  const winner=rankedOutcome(room);
  if(winner===undefined||room.ratingResult||ids.length!==2||ids.some(id=>!id))return;
  await lock(tx,ids);
  const match=await tx.get('SELECT finished,low_id,high_id FROM elo_matches WHERE id=$1',room.ratingMatch);
  if(!match||match.finished!=null)return;
  if(!ids.includes(match.low_id)||!ids.includes(match.high_id))throw conflict('Participants du match classé incohérents.');
  const ratings=await Promise.all(ids.map(id=>rating(tx,id)));
  const changes=eloChange(ratings[0].rating,ratings[1].rating,winner===null?.5:winner===0?1:0);
  const now=Date.now();
  for(let i=0;i<2;i++){
   const id=ids[i],old=ratings[i],change=changes[i],outcome=winner===null?'draw':winner===i?'win':'loss';
   await tx.run('INSERT INTO elo_events(match_id,owner,before_rating,after_rating,delta,outcome,created) VALUES($1,$2,$3,$4,$5,$6,$7)',room.ratingMatch,id,change.before,change.after,change.delta,outcome,now);
   await tx.run('INSERT INTO elo_ratings(owner,rating,played,wins,draws,losses) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(owner) DO UPDATE SET rating=excluded.rating,played=excluded.played,wins=excluded.wins,draws=excluded.draws,losses=excluded.losses',id,change.after,old.played+1,old.wins+Number(outcome==='win'),old.draws+Number(outcome==='draw'),old.losses+Number(outcome==='loss'));
  }
  await tx.run('UPDATE elo_matches SET finished=$1,result=$2 WHERE id=$3',now,JSON.stringify({winner}),room.ratingMatch);
  room.ratingResult={winner,changes};
 }
 return {transition,async route(request,user){
  const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
  if(request.method!=='GET')return json({error:'Action inconnue.'},405);
  const rows=await db.all('SELECT a.name,e.rating,e.played,e.wins,e.draws,e.losses FROM elo_ratings e JOIN accounts a ON a.id=e.owner WHERE e.played>0 ORDER BY e.rating DESC,e.played DESC,lower(a.name),a.id LIMIT 100');
  const board=rows.map((row,i)=>({name:row.name,rank:i+1,...Object.fromEntries(['rating','played','wins','draws','losses'].map(k=>[k,Number(row[k])]))}));
  let me=null,recent=[];
  if(user){
   me=await rating(db,user.id);
   if(me.played){
    const rank=await db.get('SELECT COUNT(*) AS n FROM elo_ratings e JOIN accounts a ON a.id=e.owner WHERE e.played>0 AND (e.rating>$1 OR (e.rating=$2 AND e.played>$3) OR (e.rating=$4 AND e.played=$5 AND (lower(a.name)<lower($6) OR (lower(a.name)=lower($7) AND a.id<$8))))',me.rating,me.rating,me.played,me.rating,me.played,user.name,user.name,user.id);
    me.rank=Number(rank.n)+1;
   }else me.rank=null;
   recent=(await db.all('SELECT e.before_rating,e.after_rating,e.delta,e.outcome,e.created,m.mode,m.format FROM elo_events e JOIN elo_matches m ON m.id=e.match_id WHERE e.owner=$1 ORDER BY e.created DESC,e.match_id LIMIT 20',user.id)).map(row=>({...row,created:Number(row.created)}));
  }
  return json({board,me,recent,initial:INITIAL_ELO,k:K});
 }};
}
