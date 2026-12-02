export const capacity=room=>room.teamMode?4:room.series?.format===3?2:room.ranked?([2,3,4].includes(room.rankedSize)?room.rankedSize:2):4;
export function seriesStarter(series){return ((series.firstStarter??0)+series.played)%2;}
export function newSeries(){return {format:3,score:[0,0],played:0,lastRace:null,complete:false,winner:null,ready:[]};}
export function settleSeries(room){
 const s=room.series;if(!s||s.complete||room.state!=='finished'||!room.raceId||s.lastRace===room.raceId)return;
 s.lastRace=room.raceId;s.played++;s.ready=[];
 const winner=room.winners?.length===1?room.winners[0]:null;
 if(s.played===1)s.firstWinner=winner;
 if(winner!==null)s.score[winner]++;
 const survivor=room.players.findIndex(p=>!p.forfeit);
 if(room.players.some(p=>p.forfeit)){s.complete=true;s.winner=survivor<0||!room.winners?.includes(survivor)?null:survivor;s.reason='forfeit';return;}
 if(s.score.some(n=>n>=2)||s.played>=3){s.complete=true;s.winner=s.score[0]===s.score[1]?null:s.score[0]>s.score[1]?0:1;}
}
export function concedeSeries(room,index){const s=room.series;if(!s||s.complete||room.state!=='finished')return false;s.complete=true;s.winner=1-index;s.reason='conceded';return true;}
