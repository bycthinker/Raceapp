// Elo is server-authoritative, shared between direct and deferred ranked races.
import {standings,disqualified} from './game.mjs';
export const INITIAL_ELO=1000,K=32,PAIR_LIMIT=3,DAY=86400000;
export function seriesK(series){
 if(!series)return K;
 if(series.reason==='forfeit'||series.reason==='conceded')return 48;
 return series.score?.includes(2)&&series.score?.includes(0)?48:40;
}
// All pairwise comparisons share the same K budget. Rounding preserves the total Elo.
export function multiplayerChanges(ratings,places,k=K,faults=ratings.map(()=>false)){
 const n=ratings.length;if(n<2||n>4)throw Error('Nombre de pilotes invalide.');
 const raw=ratings.map(()=>0);
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
  const expected=1/(1+10**((ratings[j]-ratings[i])/400));
  const score=places[i]===places[j]?.5:places[i]<places[j]?1:0;
  const delta=Math.max(-ratings[i]/(n-1),Math.min(ratings[j]/(n-1),k*(score-expected)/(n-1)));
  raw[i]+=delta;raw[j]-=delta;
 }
 // A disqualified or forfeiting driver cannot earn Elo. Reallocate any positive
 // change to eligible finishers, preserving a zero-sum rating pool.
 const eligible=faults.flatMap((f,i)=>f?[]:[i]);
 if(!eligible.length)raw.fill(0);
 else for(let i=0;i<n;i++)if(faults[i]&&raw[i]>0){const surplus=raw[i];raw[i]=0;for(const j of eligible)raw[j]+=surplus/eligible.length;}
 const rounded=raw.map(x=>Math.floor(x+1e-9));
 let remainder=-rounded.reduce((a,b)=>a+b,0);
 const order=raw.map((x,i)=>({i,fraction:x-rounded[i]})).sort((a,b)=>b.fraction-a.fraction||a.i-b.i);
 for(const {i} of order)if(remainder>0&&!(faults[i]&&rounded[i]>=0)){rounded[i]++;remainder--;}
 if(remainder!==0)throw Error('Arrondi Elo incohérent.');
 return ratings.map((before,i)=>({before,after:before+rounded[i],delta:rounded[i],place:places[i]}));
}
export function eloChange(a,b,score){return multiplayerChanges([a,b],score===.5?[1,1]:score===1?[1,2]:[2,1]);}
export function rankedOutcome(room){
 if(!room.ranked||room.state!=='finished'||!room.ratingMatch)return undefined;
 if(room.series&&!room.series.complete)return undefined;
 if(room.players.length<2||room.players.length>4)return undefined;
 if(room.series){
  const winner=room.series.winner;
  return {places:room.players.map((_,i)=>winner==null?1:winner===i?1:2),faults:room.players.map((p,i)=>Boolean(p.forfeit)||room.series.reason==='conceded'&&i!==winner||room.series.reason==='forfeit'&&disqualified(p)),winner:winner??null,k:seriesK(room.series)};
 }
 const faults=room.players.map(p=>Boolean(p.forfeit)||disqualified(p));
 const winners=(room.winners??[]).filter(i=>!faults[i]);
 const places=Array(room.players.length).fill(room.players.length);
 if(!faults.every(Boolean)){
  const ordered=standings(room).sort((a,b)=>Number(winners.includes(b.index))-Number(winners.includes(a.index))||a.rank-b.rank);
  let previous=null,place=1;
  for(let i=0;i<ordered.length;i++){
   const item=ordered[i],p=item.player;
   if(previous&&!(p.forfeit&&previous.player.forfeit)&&!(winners.includes(item.index)&&winners.includes(previous.index))&&(item.rank!==previous.rank||winners.includes(previous.index)!==winners.includes(item.index)))place=i+1;
   places[item.index]=place;previous=item;
  }
 }else places.fill(1);
 return {places,faults,winner:winners.length===1?winners[0]:null,k:K};
}
export async function setupRanking(db){
 await db.exec(`CREATE TABLE IF NOT EXISTS elo_ratings(owner TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,rating INTEGER NOT NULL,played INTEGER NOT NULL,wins INTEGER NOT NULL,draws INTEGER NOT NULL,losses INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS elo_matches(id TEXT PRIMARY KEY,low_id TEXT NOT NULL REFERENCES accounts(id),high_id TEXT NOT NULL REFERENCES accounts(id),started BIGINT NOT NULL,mode TEXT NOT NULL,format INTEGER NOT NULL,finished BIGINT,result TEXT);
 CREATE INDEX IF NOT EXISTS elo_matches_pair ON elo_matches(low_id,high_id,started);
 CREATE TABLE IF NOT EXISTS elo_match_players(match_id TEXT NOT NULL REFERENCES elo_matches(id),owner TEXT NOT NULL REFERENCES accounts(id),place INTEGER,PRIMARY KEY(match_id,owner));
 CREATE TABLE IF NOT EXISTS elo_match_pairs(match_id TEXT NOT NULL REFERENCES elo_matches(id),low_id TEXT NOT NULL REFERENCES accounts(id),high_id TEXT NOT NULL REFERENCES accounts(id),started BIGINT NOT NULL,PRIMARY KEY(match_id,low_id,high_id));
 CREATE INDEX IF NOT EXISTS elo_pair_window ON elo_match_pairs(low_id,high_id,started);
 CREATE TABLE IF NOT EXISTS elo_events(match_id TEXT NOT NULL REFERENCES elo_matches(id),owner TEXT NOT NULL REFERENCES accounts(id),before_rating INTEGER NOT NULL,after_rating INTEGER NOT NULL,delta INTEGER NOT NULL,outcome TEXT NOT NULL,created BIGINT NOT NULL,PRIMARY KEY(match_id,owner));
 CREATE INDEX IF NOT EXISTS elo_events_owner ON elo_events(owner,created);
 CREATE INDEX IF NOT EXISTS elo_rating_order ON elo_ratings(rating DESC,played DESC);`);
 // Backfill the legacy two-player schema without changing existing rating totals.
 await db.exec(`INSERT INTO elo_match_players(match_id,owner) SELECT id,low_id FROM elo_matches WHERE 1=1 ON CONFLICT(match_id,owner) DO NOTHING;
 INSERT INTO elo_match_players(match_id,owner) SELECT id,high_id FROM elo_matches WHERE 1=1 ON CONFLICT(match_id,owner) DO NOTHING;
 INSERT INTO elo_match_pairs(match_id,low_id,high_id,started) SELECT id,low_id,high_id,started FROM elo_matches WHERE 1=1 ON CONFLICT(match_id,low_id,high_id) DO NOTHING;`);
 const conflict=message=>Object.assign(new Error(message),{status:409});
 const defaults={rating:INITIAL_ELO,played:0,wins:0,draws:0,losses:0};
 async function rating(tx,owner){const row=await tx.get('SELECT rating,played,wins,draws,losses FROM elo_ratings WHERE owner=$1',owner);return row?Object.fromEntries(Object.entries(row).map(([k,v])=>[k,Number(v)])):{...defaults};}
 async function lock(tx,ids){for(const id of [...ids].sort())await tx.run('UPDATE accounts SET name=name WHERE id=$1',id);}
 async function transition(tx,room,prior){
  if(!room.ranked)return;
  const ids=room.players.map(p=>p.accountId);
  if(room.state==='racing'&&(!room.ratingMatch||room.ratingMatch!==prior?.ratingMatch)){
   const required=room.series?2:(room.rankedSize??2);
   if(ids.length!==required||ids.length<2||ids.length>4||ids.some(id=>!id)||new Set(ids).size!==ids.length||!room.public)throw conflict('La course classée exige '+required+' comptes distincts dans un salon public.');
   const sorted=[...ids].sort();await lock(tx,ids);
   const started=Date.now(),pairs=[];
   for(let i=0;i<sorted.length;i++)for(let j=i+1;j<sorted.length;j++){
    const low=sorted[i],high=sorted[j];
    const count=await tx.get('SELECT COUNT(*) AS n FROM elo_match_pairs WHERE low_id=$1 AND high_id=$2 AND started>$3',low,high,started-DAY);
    if(Number(count.n)>=PAIR_LIMIT)throw conflict('Limite classée : 3 matchs avec un même adversaire sur 24 heures. Joue une amicale ou change d’adversaire.');
    pairs.push([low,high]);
   }
   await tx.run('INSERT INTO elo_matches(id,low_id,high_id,started,mode,format) VALUES($1,$2,$3,$4,$5,$6)',room.ratingMatch,sorted[0],sorted[1],started,room.deferred?'async':'direct',room.series?3:1);
   for(const id of ids)await tx.run('INSERT INTO elo_match_players(match_id,owner) VALUES($1,$2)',room.ratingMatch,id);
   for(const [low,high] of pairs)await tx.run('INSERT INTO elo_match_pairs(match_id,low_id,high_id,started) VALUES($1,$2,$3,$4)',room.ratingMatch,low,high,started);
   room.ratingResult=null;
  }
  const result=rankedOutcome(room);
  if(result===undefined||room.ratingResult||ids.some(id=>!id))return;
  await lock(tx,ids);
  const match=await tx.get('SELECT finished FROM elo_matches WHERE id=$1',room.ratingMatch);
  if(!match||match.finished!=null)return;
  const participants=await tx.all('SELECT owner FROM elo_match_players WHERE match_id=$1',room.ratingMatch);
  if(participants.length!==ids.length||participants.some(p=>!ids.includes(p.owner)))throw conflict('Participants du match classé incohérents.');
  const ratings=await Promise.all(ids.map(id=>rating(tx,id)));
  const {winner,places,faults,k}=result;
  const changes=multiplayerChanges(ratings.map(r=>r.rating),places,k,faults);
  const now=Date.now();
  for(let i=0;i<ids.length;i++){
   const id=ids[i],old=ratings[i],change=changes[i],outcome=faults[i]?'loss':places[i]===1?(winner===i?'win':'draw'):'loss';
   await tx.run('UPDATE elo_match_players SET place=$1 WHERE match_id=$2 AND owner=$3',places[i],room.ratingMatch,id);
   await tx.run('INSERT INTO elo_events(match_id,owner,before_rating,after_rating,delta,outcome,created) VALUES($1,$2,$3,$4,$5,$6,$7)',room.ratingMatch,id,change.before,change.after,change.delta,outcome,now);
   await tx.run('INSERT INTO elo_ratings(owner,rating,played,wins,draws,losses) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(owner) DO UPDATE SET rating=excluded.rating,played=excluded.played,wins=excluded.wins,draws=excluded.draws,losses=excluded.losses',id,change.after,old.played+1,old.wins+Number(outcome==='win'),old.draws+Number(outcome==='draw'),old.losses+Number(outcome==='loss'));
  }
  await tx.run('UPDATE elo_matches SET finished=$1,result=$2 WHERE id=$3',now,JSON.stringify({winner,places,k}),room.ratingMatch);
  room.ratingResult={winner,changes,places,k};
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
   recent=(await db.all('SELECT e.before_rating,e.after_rating,e.delta,e.outcome,e.created,m.mode,m.format,p.place,(SELECT COUNT(*) FROM elo_match_players q WHERE q.match_id=m.id) AS players FROM elo_events e JOIN elo_matches m ON m.id=e.match_id LEFT JOIN elo_match_players p ON p.match_id=e.match_id AND p.owner=e.owner WHERE e.owner=$1 ORDER BY e.created DESC,e.match_id LIMIT 20',user.id)).map(row=>({...row,created:Number(row.created)}));
  }
  return json({board,me,recent,initial:INITIAL_ELO,k:K});
 }};
}
