import {settleTeam} from './team-rules.mjs';

import './atelier-core.js';
const straightTrack = [
  [6, 38], [6, 29], [5, 25], [3, 21], [3, 17], [5, 13],
  [9, 10], [9, 2], [21, 2], [21, 10], [20, 13], [16, 17],
  [15, 20], [17, 24], [18, 29], [18, 38],
];
const straightCourse = {
  width:24, height:39, boundaries:[straightTrack],
  start:{ axis:'y',at:34,min:6,max:18,direction:-1 },
  finish:{ axis:'y',at:7,min:9,max:21,direction:-1 },
  grid:[[9,34],[11,34],[13,34],[15,34]], checkpoints:[],
};
const startFinish = { axis:'x',at:32,min:35.9,max:41,direction:-1 };
const paperCourse = {
  width:102, height:46,
  boundaries:[
    [[3,33],[3,9],[3.4,5.6],[4.5,4.1],[6,3.6],[13,3.3],[24,3.7],
      [32,2.9],[44,2.8],[55,3],[63,2.6],[74,2.9],[86,2.5],[96.8,2.6],
      [97.4,3.5],[97.3,6.3],[96.8,9],[97,14.8],[90,15],[79,14.4],
      [70,14],[65.2,14],[65.7,15.5],[69,17.5],[74,19.8],[78,23],
      [83,27.5],[87,30.8],[88.9,33.6],[88.8,35.8],[86,38],[81,39.5],
      [73,40.5],[64,41.6],[56,42.4],[48,42.4],[40,41.4],[32,40.9],
      [24,40.5],[17,39.9],[11,39.9],[5.4,39.1],[4.7,38],[4.1,36],[3,34.2]],
    [[8.9,34.3],[8.5,30],[7.9,26],[7.7,19],[7.6,13],[8,8],[9,6.5],
      [11,6],[22,6.5],[29,6.6],[40,7.4],[48,7],[59,6.9],[70,7.3],
      [82,7.8],[93,7.8],[93,10.5],[88,10.9],[74,10.6],[62,10.5],
      [59,11.1],[58,12.4],[58.2,14.4],[59.3,16.3],[62,18.5],[67,21.1],
      [72,24.1],[77,27.3],[80,30],[81.6,33.8],[81.7,35.1],[79.5,36.6],
      [77,37],[69,36.7],[56,36.8],[45,37],[37,36.6],[32,35.9],[23,35.8],
      [16,35.6],[11,34.9]],
  ],
  start:startFinish, finish:startFinish, grid:[[32,37],[32,38],[32,39],[32,40]],
  checkpoints:[
    {axis:'y',at:23,min:3,max:8,direction:-1},
    {axis:'x',at:52,min:2.8,max:7.2,direction:1},
    {axis:'x',at:75,min:10.5,max:14.5,direction:-1},
    {axis:'x',at:55,min:36.7,max:42.5,direction:-1},
  ],
};
// Centre du ruban dans le sens de la course. Chaque portion rectiligne
// est raccourcie aux deux extrémités par les raccords des virages.
const spaSectors = [
  [[13,42],[7,42],[5,40],[6,37],[14,34],[18,30],[23,30],[25,26]],
  [[25,26],[37,20],[41,19],[43,15],[48,15],[52,12],[54,7],[51,5],[46,7]],
  [[46,7],[40,10],[37,8],[32,9],[26,14],[18,16],[15,20],[17,23],[13,26]],
  [[13,26],[10,25],[7,26],[3,30],[1,36],[2,43],[5,48],[10,50],[20,50],[25,47],[25,42],[22,39],[19,39],[18,42],[13,42]],
];
const spaNodes = spaSectors.flatMap(sector => sector.slice(0,-1));
function spaEdges() {
  const left=[], right=[];
  spaNodes.forEach(([x,y],i) => {
    const n=spaNodes.length;
    const [px,py]=spaNodes[(i+n-1)%n], [nx,ny]=spaNodes[(i+1)%n];
    const before=Math.hypot(x-px,y-py), after=Math.hypot(nx-x,ny-y);
    const trim=Math.min(2.8,before*.45,after*.45);
    const ax=x+(px-x)*trim/before, ay=y+(py-y)*trim/before;
    const bx=x+(nx-x)*trim/after, by=y+(ny-y)*trim/after;
    for(let j=0;j<=6;j++){
      const t=j/6,u=1-t;
      const cx=u*u*ax+2*u*t*x+t*t*bx, cy=u*u*ay+2*u*t*y+t*t*by;
      const dx=u*(x-ax)+t*(bx-x),dy=u*(y-ay)+t*(by-y);
      const halfWidth = Math.abs(cy-42)<.01 && cx>=7 && cx<=18 ? 2.1 : 1.7;
      const scale=halfWidth/Math.hypot(dx,dy);
      left.push([cx-dy*scale,cy+dx*scale]);
      right.push([cx+dy*scale,cy-dx*scale]);
    }
  });
  const area=ring=>Math.abs(ring.reduce((sum,[x,y],i)=>{const [a,b]=ring[(i+1)%ring.length];return sum+x*b-y*a},0));
  return [left,right].sort((a,b)=>area(b)-area(a));
}
const spaLine={axis:'x',at:13,min:39.9,max:44.1,direction:-1};
const spaCourse={
  name:"Mainland",
  width:62,height:54,boundaries:spaEdges(),start:spaLine,finish:spaLine,
  lapMarkers:[[14,46],[27,19],[47,11]],
  grid:[[13,40],[13,41],[13,42],[13,43]],
  checkpoints:[
    {axis:'x',at:25,min:23,max:30,direction:1},
    {axis:'x',at:46,min:4,max:10,direction:-1},
    {axis:'x',at:13,min:23,max:28,direction:-1},
  ],
  kerbs:[[[12,26],[68,85],[111,123],[167,180]],[[23,35],[82,95],[133,145],[235,248]]],
};
const seasonDefinitions = [
  {id:"r10", name:"Mainland", scale:0.61,
   points:[[13,42],[7,42],[5,40],[6,37],[14,34],[18,30],[23,30],[25,26],[37,20],[41,19],[43,15],[48,15],[52,12],[54,7],[51,5],[46,7],[40,10],[37,8],[32,9],[26,14],[18,16],[15,20],[17,23],[13,26],[10,25],[7,26],[3,30],[1,36],[2,43],[5,48],[10,50],[20,50],[25,47],[25,42],[22,39],[19,39],[18,42]]}
];
function buildSeasonCourse(definition){
  const {id,name,points,scale}=definition;
  const [ox,oy]=points[0],sx=Math.round(ox*scale),sy=Math.round(oy*scale);
  const nodes=points.map(([x,y])=>[sx+(x-ox)*scale,sy+(y-oy)*scale]);
  const boundaries=seasonEdges(nodes,sx,sy);
  const finish={axis:'x',at:sx,min:sy-2.02,max:sy+2.02,direction:-1};
  const checkpoints=[],sectors=[];
  let startIndex=0;
  for(let k=1;k<=3;k++){
    const i=Math.floor(nodes.length*k/4);
    const [x,y]=nodes[i],[a,b]=nodes[i+1];
    const horizontal=Math.abs(a-x)>Math.abs(b-y);
    const mid=[(x+a)/2,(y+b)/2];
    const [at,across]=horizontal?mid:[mid[1],mid[0]];
    checkpoints.push({axis:horizontal?'x':'y',at,min:across-3.2,max:across+3.2,direction:Math.sign(horizontal?a-x:b-y)});
    sectors.push([...(k>1?[sectors.at(-1).at(-1)]:[]),...nodes.slice(startIndex,i+1),mid]);
    startIndex=i+1;
  }
  sectors.push([sectors.at(-1).at(-1),...nodes.slice(startIndex),nodes[0]]);
  // Le marqueur est à l’intérieur de l’îlot, du côté intérieur de la ligne.
  const signed=nodes.reduce((v,[x,y],i)=>{const [a,b]=nodes[(i+1)%nodes.length];return v+x*b-y*a},0);
  const winding=Math.sign(signed);
  return {id,name,nodes,sectors,boundaries,checkpoints,winding,lapMarkers:id==="r10"?[[14,46],[27,19],[47,11]].map(([x,y])=>[sx+(x-ox)*scale,sy+(y-oy)*scale]):[[sx,sy-3*winding]],
    width:Math.ceil(Math.max(...nodes.map(p=>p[0])))+5,height:Math.ceil(Math.max(...nodes.map(p=>p[1])))+5,
    start:finish,finish,grid:[-1,0,1,2].map(offset=>[sx,sy+offset]),
    kerbs:[0,1].map(side=>nodes.flatMap((_,i)=>i%3===side?[[i*7,i*7+7]]:[]))};
}
function seasonEdges(nodes,sx,sy){
  const sides=[[],[]];
  nodes.forEach(([x,y],i)=>{
    const [px,py]=nodes[(i+nodes.length-1)%nodes.length],[nx,ny]=nodes[(i+1)%nodes.length];
    const before=Math.hypot(px-x,py-y),after=Math.hypot(nx-x,ny-y);
    const trim=Math.min(2.6,before*.41,after*.41);
    const ax=x+(px-x)*trim/before,ay=y+(py-y)*trim/before;
    const bx=x+(nx-x)*trim/after,by=y+(ny-y)*trim/after;
    for(let j=0;j<=6;j++){
      const t=j/6,u=1-t,cx=u*u*ax+2*u*t*x+t*t*bx,cy=u*u*ay+2*u*t*y+t*t*by;
      const dx=u*(x-ax)+t*(bx-x),dy=u*(y-ay)+t*(by-ay);
      const half=1.45+.58*Math.max(0,1-Math.abs(cx-sx)/4)*(Math.abs(cy-sy)<.02?1:0);
      const normal=half/Math.hypot(dx,dy);
      for(const [idx,k] of [[0,1],[1,-1]])sides[idx].push([cx-k*dy*normal,cy+k*dx*normal]);
    }
  });
  function area(ring){return Math.abs(ring.reduce((sum,[x,y],i)=>{const [a,b]=ring[(i+1)%ring.length];return sum+x*b-y*a},0))}
  return sides.sort((a,b)=>area(b)-area(a));
}
const seasonCourses={r10:RaceAtelier.hightland()};
function fillCoursePicker(picker,{testDraft=false}={}){
  return RaceAtelier.addOfficial(picker,seasonCourses,{testDraft});
}
const customCache=new Map();
function customCourse(d){
  const key=JSON.stringify(d);
  if(!customCache.has(key)){
    const c=RaceAtelier.build(d);
    if(customCache.size>=32)customCache.delete(customCache.keys().next().value);
    customCache.set(key,c);
  }
  return customCache.get(key);
}
const courseFor = room => room?.design ? customCourse(room.design) : Object.hasOwn(seasonCourses,room?.course) ? seasonCourses[room.course] : ({paper:paperCourse,spa:spaCourse})[room?.course] ?? straightCourse;
const paperSectors = [
  [[32,38],[15,38],[7,37],[5,32],[5,23]],
  [[5,23],[5,8],[7,5],[20,5],[52,5]],
  [[52,5],[84,5],[94,5],[95,10],[95,12],[75,12]],
  [[75,12],[64,13],[62,14],[66,18],[78,25],[85,33],[85,36],[76,39],[55,40]],
  [[55,40],[40,39],[32,38]],
];
function sectorProgress(player, points) {
  let travelled = 0;
  let best = 0;
  let closest = Infinity;
  for (let i = 1; i < points.length; i++) {
    const [x,y] = points[i-1];
    const [nx,ny] = points[i];
    const dx = nx-x, dy = ny-y;
    const length = Math.hypot(dx,dy);
    const t = Math.max(0,Math.min(1,((player.x-x)*dx+(player.y-y)*dy)/(length*length)));
    const distance = Math.hypot(player.x-x-t*dx,player.y-y-t*dy);
    if (distance < closest) {
      closest = distance;
      best = travelled+t*length;
    }
    travelled += length;
  }
  return best/travelled;
}

function exitsOf(p){return p.exits??(p.hadExit?1:0);}
function disqualified(p){return exitsOf(p)>=3;}
function raceProgress(room,p){
  const course=courseFor(room),sectors=course.sectors??{paper:paperSectors,spa:spaSectors}[room.course];
  const laps=p.laps??0,goal=room.lapGoal??1;
  if(laps>=goal)return 1;
  const checkpoint=p.checkpoint??0;
  if(!sectors?.length)return Math.max(0,Math.min(1,(laps+checkpoint/Math.max(1,course.checkpoints.length+1))/goal));
  const lengths=sectors.map(points=>points.slice(1).reduce((sum,point,i)=>sum+Math.hypot(point[0]-points[i][0],point[1]-points[i][1]),0));
  const total=lengths.reduce((a,b)=>a+b,0);
  const sector=Math.min(checkpoint,sectors.length-1);
  const part=sectorProgress(p,sectors[sector]);
  const distance=lengths.slice(0,sector).reduce((a,b)=>a+b,0)+(Number.isFinite(part)?part:0)*lengths[sector];
  return Math.max(0,Math.min(1,(laps+(total>0?distance/total:0))/goal));
}
function finishWinners(room){
  const eligible=room.players.filter(p=>!p.forfeit&&!disqualified(p));
  if(!eligible.length){
    if(room.players.some(p=>!p.forfeit&&p.finish!==null&&p.finish!==undefined)){room.state='finished';room.winners=[];return true;}
    return false;
  }
  const best=Math.max(...eligible.map(p=>p.finish??-1));
  if(best<0)return false;
  room.state='finished';
  room.winners=room.players.flatMap((p,i)=>!p.forfeit&&!disqualified(p)&&p.finish===best?[i]:[]);
  return true;
}
function standings(room) {
  if(room.teamMode==='relay'&&room.relayCars){const engine=relayEngine(room),rows=standings(engine);return rows.flatMap(row=>room.players.flatMap((p,i)=>p.team===row.index?[{...row,player:p,index:i}]:[]));}
  const sectors = courseFor(room).sectors ?? {paper:paperSectors,spa:spaSectors}[room.course];
  const order = room.players.map((player,index) => {
    const sector = player.checkpoint ?? 0;
    const progress = raceProgress(room,player);
    return {player,index,progress,finish:player.finish ?? -1};
  }).sort((a,b) => Number(Boolean(a.player.forfeit))-Number(Boolean(b.player.forfeit)) || Number(disqualified(a.player))-Number(disqualified(b.player)) || (disqualified(a.player)&&disqualified(b.player)?exitsOf(a.player)-exitsOf(b.player)||b.progress-a.progress:b.finish-a.finish||b.progress-a.progress));
  let rank = 1;
  return order.map((item,index) => {
    const previous = order[index-1];
    if(previous&&(Boolean(item.player.forfeit)!==Boolean(previous.player.forfeit)||disqualified(item.player)!==disqualified(previous.player)||(disqualified(item.player)?exitsOf(item.player)!==exitsOf(previous.player)||Math.abs(item.progress-previous.progress)>1e-6:item.finish!==previous.finish||item.finish<0&&Math.abs(item.progress-previous.progress)>1e-6)))rank=index+1;
    return {...item,rank};
  });
}
const colors = ['#f5bf63', '#64e2c3', '#ff829e', '#b5a4ff'];
const steps = [-1, 0, 1].flatMap(y => [-1, 0, 1].map(x => [x,y]));
const cross = (ax, ay, bx, by) => ax * by - ay * bx;
const speedOf = (x, y) => Math.max(Math.abs(x), Math.abs(y));

function onSegment(x, y, ax, ay, bx, by) {
  return Math.abs(cross(x-ax, y-ay, bx-ax, by-ay)) < 1e-8 &&
    x >= Math.min(ax,bx)-1e-8 && x <= Math.max(ax,bx)+1e-8 &&
    y >= Math.min(ay,by)-1e-8 && y <= Math.max(ay,by)+1e-8;
}

function insideBoundary(x, y, track) {
  let hit = false;
  for (let i = 0, j = track.length-1; i < track.length; j = i++) {
    const [ax, ay] = track[j], [bx, by] = track[i];
    if (onSegment(x,y,ax,ay,bx,by)) return 0;
    if ((ay > y) !== (by > y) && x < ax+(bx-ax)*(y-ay)/(by-ay)) hit = !hit;
  }
  return hit ? 1 : -1;
}

function inside(x, y, course = straightCourse) {
  const [outer,...holes] = course.boundaries;
  return insideBoundary(x,y,outer) >= 0 && holes.every(hole => insideBoundary(x,y,hole) <= 0);
}

function staysInside(ax, ay, bx, by, course) {
  if (!inside(ax,ay,course) || !inside(bx,by,course)) return false;
  if (ax === bx && ay === by) return true;
  const dx = bx-ax, dy = by-ay;
  const cuts = [0, 1];
  for (const track of course.boundaries) for (let i = 0; i < track.length; i++) {
    const [x,y] = track[i], [nx,ny] = track[(i+1)%track.length];
    const ex = nx-x, ey = ny-y;
    const denominator = cross(dx,dy,ex,ey);
    if (!denominator) {
      for (const [px,py] of [[x,y],[nx,ny]]) {
        if (onSegment(px,py,ax,ay,bx,by)) cuts.push(dx ? (px-ax)/dx : (py-ay)/dy);
      }
      continue;
    }
    const t = cross(x-ax,y-ay,ex,ey)/denominator;
    const u = cross(x-ax,y-ay,dx,dy)/denominator;
    if (t > 0 && t < 1 && u >= 0 && u <= 1) cuts.push(t);
  }
  cuts.sort((a,b) => a-b);
  return cuts.slice(1).every((t,i) => {
    const mid = (cuts[i]+t)/2;
    return inside(ax+mid*dx,ay+mid*dy,course);
  });
}

function racer(name, token, index, course = straightCourse) {
  const [x, y] = course.grid[index];
  return { name, token, x, y, vx:0, vy:0, recovery:0, exits:0, trail:[[x,y]], finish:null, laps:0, checkpoint:0 };
}

function options(room, practiceCourse) {
  if(room.teamMode==='relay'&&room.relayCars)return options(relayEngine(room));
  const player = room.players[room.turn];
  const course = practiceCourse ?? courseFor(room);
  const recovering = player.recovery > 0 || !inside(player.x,player.y,course);
  const candidates = steps.flatMap(([dx,dy]) => {
    const vx = recovering ? dx : player.vx+dx;
    const vy = recovering ? dy : player.vy+dy;
    const speed = speedOf(vx,vy);
    const destination=RaceAtelier.limitMove(course,player,player.x+vx,player.y+vy);
    const {x,y,wall}=destination;
    if (speed < 1 || speed > 6) return [];
    const blocked = room.players.some(other => !other.forfeit && other !== player &&
      RaceAtelier.carBlocksMove(other,player,x,y,room.carBlocking));
    return [{ x,y,vx:wall?0:vx,vy:wall?0:vy,speed,blocked,wall, center:!dx&&!dy,
      offTrack: wall||(recovering ? !inside(x,y,course) : !staysInside(player.x,player.y,x,y,course)) }];
  });
  const exits = candidates.filter(move => move.offTrack && !move.blocked);
  const slowestExit = Math.min(...exits.map(move => move.speed));
  const unique=new Map();for(const m of candidates.filter(move=>!move.offTrack||move.speed===slowestExit)){const key=m.x+','+m.y;const old=unique.get(key);if(!old||old.offTrack&&!m.offTrack||old.blocked&&!m.blocked)unique.set(key,m);}return [...unique.values()];
}

function crossing(player, move, gate) {
  if(gate.ends)return RaceAtelier.crossGate(player,move,gate);
  const {axis,at,min,max,direction} = gate;
  const from = (player[axis]-at)*direction;
  const to = (move[axis]-at)*direction;
  if (from > 0 || to <= 0) return null;
  const across = axis === 'x' ? 'y' : 'x';
  const intersection = player[across] + (move[across]-player[across])*(-from)/(to-from);
  if (intersection < min || intersection > max) return null;
  const point = axis === 'x' ? [at,intersection] : [intersection,at];
  return {distance:to,point};
}

// Fermer le trajet sur la ligne permet de compter les tours même après
// une sortie de piste ou un passage juste à côté d’un repère de classement.
function completedCircuit(player, finishPoint, markers, direction=-1) {
  const path = player.trail.slice(player.lapTrailStart ?? 0);
  if (player.lapOrigin) path.unshift(player.lapOrigin);
  path.push(finishPoint);
  return markers.every(([mx,my]) => {
    let winding = 0;
    for (let i=0; i<path.length; i++) {
      const [x,y] = path[i], [nx,ny] = path[(i+1)%path.length];
      const side = (nx-x)*(my-y)-(ny-y)*(mx-x);
      if (y <= my && ny > my && side > 0) winding++;
      if (y > my && ny <= my && side < 0) winding--;
    }
    return winding*direction>0;
  });
}

function countProgress(room, player, move, course) {
  if(move.wall)return;
  let next=player.checkpoint??0;
  while(next<course.checkpoints.length&&crossing(player,move,course.checkpoints[next]))player.checkpoint=++next;
  const crossingLine = crossing(player,move,course.finish);
  if (!crossingLine) return;
  const complete=course.lapMarkers?completedCircuit(player,crossingLine.point,course.lapMarkers,course.winding):(player.checkpoint??0)>=course.checkpoints.length;
  if (complete) {
    player.checkpoint = 0;
    player.laps = (player.laps ?? 0)+1;
    if (player.laps >= (room.lapGoal ?? 1)) {
      player.finish = crossingLine.distance;
    } else {
      player.lapTrailStart = player.trail.length;
      player.lapOrigin = crossingLine.point;
      room.lastLap = {index:room.turn,laps:player.laps};
    }
  }
}

function play(room, x, y, practiceCourse, freePractice=false) {
  if(room.teamMode==='relay'&&room.relayCars){const engine=relayEngine(room);if(!play(engine,x,y))return false;syncRelay(room,engine);return true;}
  const player = room.players[room.turn];
  const choices = options(room,practiceCourse).filter(move => !move.blocked);
  const move = choices.find(choice => choice.x === x && choice.y === y);
  if (!move && (choices.length || x !== null || y !== null)) return false;
  if (move) {
    const course = practiceCourse ?? courseFor(room);
    const recovering = player.recovery > 0 || !inside(player.x,player.y,course);
    if(!freePractice)countProgress(room,player,move,course);
    if(move.offTrack){if(inside(player.x,player.y,course)&&!player.exitEpisode)player.exits=exitsOf(player)+1;player.hadExit=true;player.exitEpisode=true;}
    if(inside(move.x,move.y,course))player.exitEpisode=false;
    player.recovery = move.wall?2:recovering ? Math.max(0,player.recovery-1) : move.offTrack ? 2 : 0;
    Object.assign(player,{ x:move.x, y:move.y, vx:move.vx, vy:move.vy });
    player.trail.push([move.x,move.y]);
    (room.replay ??= []).push(room.turn);
  }
  if(freePractice)room.round++;else advanceTurn(room);
  return true;
}

function forfeitRace(room,index){
  if(room.teamMode==='relay'&&room.relayCars){const p=room.players[index];if(!p||p.forfeit||room.relayCars[p.team].forfeit||room.state!=='racing')return false;p.forfeit=true;const engine=relayEngine(room);forfeitRace(engine,p.team);syncRelay(room,engine);return true;}
  const driver=room.players[index];
  if(room.state!=='racing'||!driver||driver.forfeit)return false;
  driver.forfeit=true;
  driver.finish=null;
  const remaining=room.players.flatMap((p,i)=>p.forfeit?[]:[i]);
  if(remaining.length<=1){
    room.state='finished';room.winners=remaining.filter(i=>!disqualified(room.players[i]));room.byForfeit=true;
    room.forfeitProgress=remaining.length?raceProgress(room,room.players[remaining[0]]):0;
  }else if(room.turn===index) advanceTurn(room);
  if(room.teamMode==='team'&&room.state==='finished')settleTeam(room,standings(room),disqualified);
  return true;
}
function advanceTurn(room){
  if(room.teamMode==='relay'&&room.relayCars){const engine=relayEngine(room);advanceTurn(engine);syncRelay(room,engine);return;}
  do{
    room.turn=(room.turn+1)%room.players.length;
    if(room.turn===(room.roundStart??0)){
      if(finishWinners(room)){if(room.teamMode==='team')settleTeam(room,standings(room),disqualified);return;}
      room.round++;
    }
  }while(room.players[room.turn].forfeit);
}




// The relay uses the unchanged two-car physics engine; account seats stay separate.
function relayEngine(room){
 return {...room,teamMode:null,players:room.relayCars,turn:room.players[room.turn]?.team??0,roundStart:room.relayRoundStart??0,replay:room.replay??[],lastLap:null,winners:[]};
}
function syncRelay(room,engine){
 for(const k of ['state','round','replay','byForfeit','forfeitProgress'])room[k]=engine[k];
 room.relayCars=engine.players;
 if(engine.lastLap)room.lastLap={index:room.relayDrivers[engine.lastLap.index],laps:engine.lastLap.laps};
 for(let t=0;t<2;t++){
  const car=engine.players[t],seats=room.players.flatMap((p,i)=>p.team===t?[i]:[]);
  room.relayDrivers[t]=seats[car.laps>=1?1:0];
  for(const i of seats){const p=room.players[i];for(const k of ['x','y','vx','vy','recovery','exits','trail','finish','laps','checkpoint','lapTrailStart','lapOrigin','hadExit','exitEpisode'])p[k]=car[k];p.relayInactive=i!==room.relayDrivers[t];p.relayDone=car.laps>=1&&i===seats[0];p.teamEliminated=Boolean(car.forfeit);}
 }
 room.turn=room.relayDrivers[engine.turn];
 if(engine.state==='finished'){
  const winner=engine.winners.length===1?engine.winners[0]:null;
  room.teamResult={winner,draw:engine.winners.length===2,score:null};
  room.winners=room.players.flatMap((p,i)=>!p.forfeit&&!p.teamEliminated&&(room.teamResult.draw||p.team===winner)?[i]:[]);
 }
}
function initRelay(room,firstTeam=0){
 room.relayDrivers=[0,1].map(t=>room.players.findIndex(p=>p.team===t));
 room.relayCars=room.relayDrivers.map((i,t)=>({...racer('Équipe '+(t===0?'A':'B'),null,t,courseFor(room)),color:room.players[i].color,equipment:room.players[i].equipment,shape:room.players[i].shape}));
 room.relayRoundStart=firstTeam;room.turn=room.relayDrivers[firstTeam];room.roundStart=room.turn;room.replay=[];room.lastLap=null;room.teamResult=null;
 syncRelay(room,{...relayEngine(room),turn:firstTeam,state:'racing',lastLap:null});
}
export {steps,speedOf,onSegment,crossing,initRelay,raceProgress,exitsOf,disqualified,seasonCourses,fillCoursePicker,forfeitRace,spaCourse, courseFor, racer, play, advanceTurn, options, inside, staysInside, standings, colors};
