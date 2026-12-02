export const teamModes=['team','relay'];
export function assignTeam(players,faction){
 const groups=[0,1].map(t=>players.filter(p=>p.team===t));
 const open=[0,1].filter(t=>groups[t].length<2);
 return open.sort((a,b)=>Number(groups[b].some(p=>faction&&p.faction===faction))-Number(groups[a].some(p=>faction&&p.faction===faction))||groups[a].length-groups[b].length||a-b)[0];
}
export function teamLabel(team){return team===0?'Équipe A':'Équipe B';}
export function teamScores(ordered,disqualified){
 const scores=[0,0];
 for(const row of ordered){
  if(row.player.forfeit||disqualified(row.player))continue;
  const tied=ordered.filter(x=>x.rank===row.rank&&!x.player.forfeit&&!disqualified(x.player)).length;
  scores[row.player.team]+=Math.max(0,5-row.rank-(tied-1)/2);
 }
 return scores;
}
export function settleTeam(room,ordered,disqualified){
 if(room.teamMode!=='team'||room.state!=='finished'||room.teamResult)return;
 const score=teamScores(ordered,disqualified);
 const winner=score[0]===score[1]?null:score[0]>score[1]?0:1;
 room.teamResult={score,winner,draw:winner===null&&score[0]>0};
 room.winners=room.players.flatMap((p,i)=>!p.forfeit&&!disqualified(p)&&(winner===p.team||room.teamResult.draw)?[i]:[]);
}
