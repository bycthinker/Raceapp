import {courseFor,racer,options,play,standings,inside,staysInside} from './game.mjs';
export const cinemaColors=['#64e2c3','#f5bf63','#ff829e','#b5a4ff'];
// A real legal-move planner, isolated from account, history and multiplayer APIs.
export function makePlanner(course){
 const segments=[];let total=0;
 const nodes=course.nodes;
 for(let i=0;i<nodes.length;i++){const [x,y]=nodes[i],[nx,ny]=nodes[(i+1)%nodes.length],dx=nx-x,dy=ny-y,len=Math.hypot(dx,dy);if(len<1e-8)continue;segments.push({x,y,dx,dy,len,start:total});total+=len;}
 function project(x,y,previous){
  let best=null;
  for(const s of segments){const t=Math.max(0,Math.min(1,((x-s.x)*s.dx+(y-s.y)*s.dy)/(s.len*s.len))),raw=s.start+t*s.len,position=raw+Math.round((previous-raw)/total)*total,error=Math.hypot(x-s.x-t*s.dx,y-s.y-t*s.dy);if(Math.abs(position-previous)>12)continue;if(!best||error<best.error-1e-6||Math.abs(error-best.error)<1e-6&&position>best.position)best={position,error};}
  return best??{position:previous,error:20};
 }
 const progress=[],brakes=new Map();
 function canBrake(m){const key=[m.x,m.y,m.vx,m.vy].join(',');if(brakes.has(key))return brakes.get(key);let {x,y,vx,vy}=m,ok=true;while(Math.max(Math.abs(vx),Math.abs(vy))>1){vx-=Math.sign(vx);vy-=Math.sign(vy);const dest=RaceAtelier.limitMove(course,{x,y},x+vx,y+vy);if(dest.wall||!staysInside(x,y,x+vx,y+vy,course)){ok=false;break;}x+=vx;y+=vy;}if(brakes.size>5000)brakes.clear();brakes.set(key,ok);return ok;}
 function choose(room){
  const i=room.turn,p=room.players[i],legal=options(room).filter(m=>!m.blocked);
  if(!legal.length)return null;
  const start=project(p.x,p.y,progress[i]??0);progress[i]=start.position;
  function score(m,previous){const pos=project(m.x,m.y,previous);return {pos:pos.position,value:pos.position-previous-.26*pos.error-(m.offTrack?12:0)-(m.wall?15:0)};}
  let best=null,bestValue=-Infinity;
  const safe=legal.filter(m=>!m.offTrack&&!m.wall),brakeable=safe.filter(canBrake),candidates=brakeable.length?brakeable:safe.length?safe:legal;
  for(const m of candidates){
   const first=score(m,start.position);
   const v={...p,...m,recovery:m.wall?2:m.offTrack?2:Math.max(0,(p.recovery||0)-1)};
   const mock={...room,players:[v],turn:0};
   const next=options(mock).filter(n=>!n.blocked&&!n.offTrack&&!n.wall&&canBrake(n)).map(n=>score(n,first.pos).value);
   const future=next.length?Math.max(...next):-15;
   const visit=p.trail.slice(-10).filter(([x,y])=>x===m.x&&y===m.y).length;
   const value=first.value+.75*future-visit*2+(i%2?.07:-.07)*m.speed;
   if(value>bestValue){bestValue=value;best=m;}
  }
  return best;
 }
 return {choose};
}
export function createCinema({design,course='r10',count=4,vehicles=[],laps=1}={}){
 const room={course,...(design?{design}:{}),state:'racing',round:1,turn:0,lapGoal:laps===2?2:1,players:[],winners:[],replay:[]};
 const track=courseFor(room);
 if(![2,3,4].includes(count)||track.grid.length<count)throw Error('Grille de départ insuffisante.');
 room.players=Array.from({length:count},(_,i)=>({...racer(['Apex','Inferno','Vortex','Phantom'][i],null,i,track),color:cinemaColors[i],equipment:{vehicle:vehicles[i]||'formula'}}));
 const planner=makePlanner(track);
 let moves=0;
 return {room,track,step(){
  if(room.state!=='racing'||moves>=1200)return false;
  const i=room.turn,p=room.players[i],from=[p.x,p.y],m=planner.choose(room);
  if(!play(room,m?.x??null,m?.y??null))throw Error('Le moteur a refusé un déplacement.');
  moves++;
  return {i,from,to:[p.x,p.y],vx:p.vx,vy:p.vy,speed:m?.speed??0,offTrack:!!m?.offTrack,finished:room.state==='finished'};
 },get moves(){return moves;},standings:()=>standings(room)};
}
