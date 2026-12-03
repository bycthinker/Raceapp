import {createRaceAI} from './race-ai.mjs?v=09177';
import {courseFor,racer,play,standings} from './game.mjs';
export const cinemaColors=['#64e2c3','#f5bf63','#ff829e','#b5a4ff'];
// A crossing at a single point is fine. Following the same stretch in the
// same direction, or landing on a recently visited cell, puts cars in line.
function usesPassage(p, move, trail) {
  const dx=move.x-p.x, dy=move.y-p.y;
  for(let n=Math.max(1,trail.length-4); n<trail.length; n++){
    const [ax,ay]=trail[n-1], [bx,by]=trail[n];
    if((move.x===bx && move.y===by) || (move.x===ax && move.y===ay))return true;
    const rx=bx-ax, ry=by-ay;
    if(dx*ry!==dy*rx || dx*(ay-p.y)!==dy*(ax-p.x) || dx*rx+dy*ry<=0)continue;
    const start=(ax-p.x)*dx+(ay-p.y)*dy, end=(bx-p.x)*dx+(by-p.y)*dy;
    if(Math.max(0,start)<Math.min(dx*dx+dy*dy,end))return true;
  }
  return false;
}

export function makePlanner(course){
  const ai=createRaceAI(course);
  const followed=[];
  function choose(room){
    const i=room.turn, pilot=room.players[i];
    const rivals=room.players.filter((p,index)=>index!==i&&!p.forfeit);
    const follows=move=>rivals.some(rival=>usesPassage(pilot,move,rival.trail));
    // The normal planner ranks on-track openings with a continuation.
    // After following, take even a slower forward alternative. On other
    // turns, prefer a different line when its projected progress is close.
    const move=ai.choose(room,'normal',ranked=>{
      const best=ranked[0];
      if(!follows(best.move))return best.move;
      const alternative=ranked.find(r=>r.advance>0 && !follows(r.move)
        && (followed[i] || r.value>=best.value-2));
      return (alternative??best).move;
    });
    if(move)followed[i]=follows(move);
    return move;
  }
  return {choose};
}
export function createCinema({design,course='r10',count=4,vehicles=[],laps=1}={}){
 const room={course,difficulty:'normal',...(design?{design}:{}),state:'racing',round:1,turn:0,lapGoal:laps===2?2:1,players:[],winners:[],replay:[]};
 const track=courseFor(room);
 if(![2,3,4].includes(count)||track.grid.length<count)throw Error('Grille de départ insuffisante.');
 room.players=Array.from({length:count},(_,i)=>({...racer(['Apex','Inferno','Vortex','Phantom'][i],null,i,track),color:cinemaColors[i],equipment:{vehicle:vehicles[i]||'formula'}}));
 let planner;
 let moves=0;
 return {room,track,step(plannedMove){
  if(room.state!=='racing'||moves>=1200)return false;
  const i=room.turn,p=room.players[i],from=[p.x,p.y];
  const m=plannedMove===undefined?(planner??=makePlanner(track)).choose(room):plannedMove;
  if(!play(room,m?.x??null,m?.y??null,track))throw Error('Le moteur a refusé un déplacement.');
  moves++;
  return {i,from,to:[p.x,p.y],vx:p.vx,vy:p.vy,speed:m?.speed??0,offTrack:!!m?.offTrack,finished:room.state==='finished'};
 },get moves(){return moves;},standings:()=>standings(room)};
}
