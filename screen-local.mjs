
export async function mount(scope){
const {document,window,signal,setTimeout,clearTimeout,setInterval,clearInterval,requestAnimationFrame,cancelAnimationFrame}=scope;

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
function ovalBoundary(radius) {
  return [11,23].flatMap((center,index) => Array.from({length:13},(_,step) => {
    const angle = (90+180*index+step*15)*Math.PI/180;
    return [center+radius*Math.cos(angle),11+radius*Math.sin(angle)];
  }));
}
const ovalLine = {axis:'x',at:17,min:15,max:20,direction:-1};
const ovalCourse = {
  width:34,height:22,boundaries:[ovalBoundary(9),ovalBoundary(4)],
  start:ovalLine,finish:ovalLine,grid:[[17,16],[17,17],[17,18],[17,19]],
  checkpoints:[
    {axis:'y',at:11,min:2,max:7,direction:-1},
    {axis:'x',at:17,min:2,max:7,direction:1},
    {axis:'y',at:11,min:27,max:32,direction:1},
  ],
  kerbs:[[[1,12],[13,24]],[[1,12],[13,24]]],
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
const courseFor = room => Object.hasOwn(seasonCourses,room?.course) ? seasonCourses[room.course] : ({paper:paperCourse,spa:spaCourse,oval:ovalCourse})[room?.course] ?? straightCourse;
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

function options(room) {
  const player = room.players[room.turn];
  const course = courseFor(room);
  const recovering = player.recovery > 0 || !inside(player.x,player.y,course);
  const candidates = steps.flatMap(([dx,dy]) => {
    const vx = recovering ? dx : player.vx+dx;
    const vy = recovering ? dy : player.vy+dy;
    const speed = speedOf(vx,vy);
    const destination=RaceAtelier.limitMove(course,player,player.x+vx,player.y+vy);
    const {x,y,wall}=destination;
    if (speed < 1 || speed > 6) return [];
    const blocked = room.players.some(other => !other.forfeit && other !== player &&
      onSegment(other.x,other.y,player.x,player.y,x,y));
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

function play(room, x, y) {
  const player = room.players[room.turn];
  const choices = options(room).filter(move => !move.blocked);
  const move = choices.find(choice => choice.x === x && choice.y === y);
  if (!move && (choices.length || x !== null || y !== null)) return false;
  if (move) {
    const course = courseFor(room);
    const recovering = player.recovery > 0 || !inside(player.x,player.y,course);
    countProgress(room,player,move,course);
    if(move.offTrack){if(inside(player.x,player.y,course)&&!player.exitEpisode)player.exits=exitsOf(player)+1;player.hadExit=true;player.exitEpisode=true;}
    if(inside(move.x,move.y,course))player.exitEpisode=false;
    player.recovery = move.wall?2:recovering ? Math.max(0,player.recovery-1) : move.offTrack ? 2 : 0;
    Object.assign(player,{ x:move.x, y:move.y, vx:move.vx, vy:move.vy });
    player.trail.push([move.x,move.y]);
    (room.replay ??= []).push(room.turn);
  }
  advanceTurn(room);
  return true;
}

function forfeitRace(room,index){
  const driver=room.players[index];
  if(room.state!=='racing'||!driver||driver.forfeit)return false;
  driver.forfeit=true;
  driver.finish=null;
  const remaining=room.players.flatMap((p,i)=>p.forfeit?[]:[i]);
  if(remaining.length<=1){
    room.state='finished';room.winners=remaining.filter(i=>!disqualified(room.players[i]));room.byForfeit=true;
    room.forfeitProgress=remaining.length?raceProgress(room,room.players[remaining[0]]):0;
  }else if(room.turn===index) advanceTurn(room);
  return true;
}
function advanceTurn(room){
  do{
    room.turn=(room.turn+1)%room.players.length;
    if(room.turn===(room.roundStart??0)){
      if(finishWinners(room))return;
      room.round++;
    }
  }while(room.players[room.turn].forfeit);
}




const byId = id => document.getElementById(id);
const board = byId('board');
const entry = byId('entry');
const game = byId('game');
const primary = byId('primary');
const count = byId('driver-count');
if(location.protocol==='file:' && location.hash.startsWith('#dessin=')){
  try{const d=JSON.parse(decodeURIComponent(location.hash.slice(8)));RaceAtelier.restorePreview(d)}catch{}
}
const trackPicker=byId('track');const editorTest=new URLSearchParams(location.search).get('from')==='atelier';
let rotation=await fillCoursePicker(trackPicker,{testDraft:editorTest});if(signal.aborted)return;
trackPicker.addEventListener('change',()=>render());
let room = null;
let selected = null;
let zoom = 0;
const pending = false;
let primaryAction = null;
const names = ['Joueur 1','Joueur 2','Joueur 3','Joueur 4'];
const pilotStyles=colors.map(color=>({color,shape:'circle'}));
const aiNames={easy:'Rookie',normal:'Amateur',hard:'Pro',expert:'Expert'};
const aiColors={easy:'#a4e65b',normal:'#57a5ff',hard:'#ff963f',expert:'#b5a4ff'};

const launch = new URLSearchParams(location.search);
const mode = launch.get('mode');
const tutorial=mode==='tuto';
const solo = tutorial||mode==='solo', ai = mode==='ia', relay=mode==='relay';
if(relay){count.value='4';count.hidden=true;document.querySelector('label[for="driver-count"]').hidden=true;byId('lap-goal').value='2';byId('lap-goal').disabled=true;entry.querySelector('h2').textContent='Relais · 2 équipes de 2';entry.querySelector('p').textContent='Chaque équipe partage une voiture. Le second pilote prend le relais au passage de la ligne, avec la vitesse conservée.';}
if(solo || ai){
  count.replaceChildren(new Option(solo?'1':'2',solo?'1':'2'));
  count.hidden=true;
  document.querySelector('label[for="driver-count"]').hidden=true;
  entry.querySelector('h2').textContent=solo?'Course solo':'Course contre l’IA';
  document.querySelector('.mast p').textContent=(solo?'Solo':'Contre l’IA');
  entry.querySelector('p').textContent=solo?'Termine la course en un minimum de manches.':'Le pilote automatique joue après toi.';
  if(ai){
    names[1]='Raceapp IA';
    const label=document.createElement('label');label.htmlFor='ai-level';label.textContent='Difficulté de l’IA';
    const level=document.createElement('select');level.id='ai-level';
    for(const [value,title] of [['easy','Rookie · Facile'],['normal','Amateur · Normal'],['hard','Pro · Difficile'],['expert','Expert']])level.add(new Option(title,value));
    try{level.value=localStorage.getItem('raceapp:ai-level')||'normal';}catch{level.value='normal';}
    if(!level.value)level.value='normal';
    level.addEventListener('change',()=>{try{localStorage.setItem('raceapp:ai-level',level.value);}catch{}refreshNames();});
    const namesField=byId('names');namesField.after(label,level);
  }
}
let road=[],roadLength=0;
function prepareRoad(nodes){
road = nodes.map(([x,y],i) => {
  const [nx,ny]=nodes[(i+1)%nodes.length];
  return {x,y,dx:nx-x,dy:ny-y,len:Math.hypot(nx-x,ny-y)};
});
roadLength=0;
for(const segment of road){segment.start=roadLength;roadLength+=segment.len;}
}
function roadPosition(x,y,previous){
  let best=null;
  for(const s of road){
    const t=Math.max(0,Math.min(1,((x-s.x)*s.dx+(y-s.y)*s.dy)/(s.len*s.len)));
    const raw=s.start+t*s.len;
    const position=raw+Math.round((previous-raw)/roadLength)*roadLength;
    if(Math.abs(position-previous)>13) continue;
    const error=Math.hypot(x-s.x-t*s.dx,y-s.y-t*s.dy);
    if(!best || error<best.error) best={position,error};
  }
  return best;
}
let aiProgress=0;
const safeSegments=new Map();
function safeSegment(p,m){
  const key=[p.x,p.y,m.x,m.y].join(',');
  if(!safeSegments.has(key))safeSegments.set(key,staysInside(p.x,p.y,m.x,m.y,courseFor(room)));
  return safeSegments.get(key);
}
function canBrake(m){
  let {x,y,vx,vy}=m;
  while(Math.max(Math.abs(vx),Math.abs(vy))>1){
    vx-=Math.sign(vx);vy-=Math.sign(vy);
    if(!safeSegment({x,y},{x:x+vx,y:y+vy}))return false;
    x+=vx;y+=vy;
  }
  return true;
}
// Normal preserves the original conservative search. Hard/Expert compare
// each legal opening independently and model the opponent's next moves.
function pickOriginalAiMove(state){
  const p=state.players[state.turn];
  const legal=options(state).filter(m=>!m.blocked);
  aiProgress=roadPosition(p.x,p.y,aiProgress)?.position??aiProgress;
  let beam=[{...p,position:aiProgress,score:0}], best;
  for(let depth=0;depth<5;depth++){
    const next=new Map();
    for(const b of beam){
      const moves=depth===0?legal:steps.map(([dx,dy])=>{
        const vx=b.vx+dx,vy=b.vy+dy;
        return {vx,vy,x:b.x+vx,y:b.y+vy,speed:speedOf(vx,vy)};
      });
      for(const m of moves){
        if(m.speed<1 || m.speed>6 || m.offTrack || (depth && !safeSegment(b,m)))continue;
        if(!canBrake(m))continue;
        const loc=roadPosition(m.x,m.y,b.position);
        if(!loc)continue;
        const score=loc.position-.38*loc.error+.15*b.score;
        const key=[m.x,m.y,m.vx,m.vy].join(',');
        if(!next.has(key)||next.get(key).score<score)
          next.set(key,{...m,position:loc.position,score,first:b.first??m});
      }
    }
    beam=[...next.values()].sort((a,b)=>b.score-a.score).slice(0,12);
    if(!beam.length)break;
    best=beam[0].first;
  }
  const recoveryScore=m=>{
    const loc=roadPosition(m.x,m.y,aiProgress);
    return (m.offTrack?100:0)+(loc?.error??100)*3+m.speed-.1*(loc?.position??aiProgress);
  };
  return best??legal.sort((a,b)=>recoveryScore(a)-recoveryScore(b))[0];
}

function pickAiMove(state){
  if(byId('ai-level')?.value==='expert')return pickOriginalAiMove(state);
  const p=state.players[state.turn], legal=options(state).filter(m=>!m.blocked);
  if(!legal.length)return undefined;
  aiProgress=roadPosition(p.x,p.y,aiProgress)?.position??aiProgress;
  const selectedLevel=byId('ai-level')?.value || 'normal';
  // Swap the complete normal/hard calculation, not the selected difficulty or XP.
  const level=selectedLevel==='normal'?'hard':selectedLevel==='hard'?'normal':selectedLevel;
  const tactical=level==='hard'||level==='expert';
  const depthLimit=level==='easy'?2:level==='normal'?5:level==='hard'?6:8;
  const width=level==='easy'?5:level==='normal'?12:level==='hard'?8:12;
  const course=courseFor(state), projectionCache=new Map(), brakeCache=new Map();
  function project(m,previous){
    const key=[m.x,m.y,Math.round(previous/roadLength)].join(',');
    let hit=projectionCache.get(key);
    if(!hit){hit=roadPosition(m.x,m.y,previous);if(hit)projectionCache.set(key,hit);}
    if(hit&&Math.abs(hit.position-previous)<=13)return hit;
    return roadPosition(m.x,m.y,previous);
  }
  function brake(m){
    const key=[m.x,m.y,m.vx,m.vy].join(',');
    if(!brakeCache.has(key))brakeCache.set(key,canBrake(m));
    return brakeCache.get(key);
  }
  function futureMoves(b){
    return steps.flatMap(([dx,dy])=>{
      const vx=b.vx+dx,vy=b.vy+dy,speed=speedOf(vx,vy);
      if(speed<1||speed>6)return [];
      const m={x:b.x+vx,y:b.y+vy,vx,vy,speed};
      return safeSegment(b,m)?[m]:[];
    });
  }
  const recoveryScore=m=>{
    const loc=project(m,aiProgress);
    return (m.offTrack?100:0)+(loc?.error??100)*3+m.speed-.1*(loc?.position??aiProgress);
  };
  if(!tactical){
    let beam=[{...p,position:aiProgress,score:0}],best;
    for(let depth=0;depth<depthLimit;depth++){
      const next=new Map();
      for(const b of beam)for(const m of depth===0?legal:futureMoves(b)){
        if(m.offTrack||!brake(m))continue;
        const loc=project(m,b.position);if(!loc)continue;
        const score=loc.position-(level==='easy'?.55:.38)*loc.error+.15*b.score;
        const key=[m.x,m.y,m.vx,m.vy].join(',');
        if(!next.has(key)||next.get(key).score<score)next.set(key,{...m,position:loc.position,score,first:b.first??m});
      }
      beam=[...next.values()].sort((a,b)=>b.score-a.score).slice(0,width);
      if(!beam.length)break;best=beam[0].first;
    }
    return best??legal.sort((a,b)=>recoveryScore(a)-recoveryScore(b))[0];
  }
  const rivals=state.players.filter(q=>q!==p&&!q.forfeit);
  // Predict several plausible legal rival moves, not a single fixed racing line.
  const forecast=rivals.map(q=>{
    let beam=[{...q,position:project(q,aiProgress)?.position??aiProgress,score:0,weight:1}];
    const layers=[];
    for(let d=0;d<3;d++){
      const candidates=[];
      for(const b of beam){
        let moves;
        if(!d){
          const fake={...state,turn:state.players.indexOf(q)};
          moves=options(fake).filter(m=>!m.blocked&&!m.offTrack);
        }else moves=futureMoves(b);
        for(const m of moves){
          const loc=project(m,b.position);if(!loc)continue;
          candidates.push({...m,position:loc.position,score:loc.position-.25*loc.error+(brake(m)?0:-1.5)});
        }
      }
      const unique=new Map();
      for(const m of candidates.sort((a,b)=>b.score-a.score)){
        const key=[m.x,m.y,m.vx,m.vy].join(',');
        if(!unique.has(key))unique.set(key,m);
        if(unique.size>=6)break;
      }
      beam=[...unique.values()];
      if(!beam.length)beam=[{...q,position:project(q,aiProgress)?.position??aiProgress,score:0}];
      layers.push(beam.map((m,i)=>({...m,weight:1/(i+1)})));
    }
    return layers;
  });
  function traffic(b,m,depth){
    if(depth===0)return 0;
    let risk=0;
    for(const layers of forecast){
      const samples=layers[Math.min(depth-1,layers.length-1)];
      if(!samples?.length||depth>3)continue;
      let total=0,penalty=0;
      for(const q of samples){
        total+=q.weight;
        const gap=Math.hypot(m.x-q.x,m.y-q.y);
        const ahead=q.position-m.position;
        // A predicted occupied intersection blocks the simulated segment.
        if(onSegment(q.x,q.y,b.x,b.y,m.x,m.y))penalty+=q.weight*10;
        else if(ahead>=-.5&&ahead<=5&&gap<3.2)penalty+=q.weight*(3.2-gap)*.85;
      }
      risk+=penalty/(total||1);
    }
    return risk;
  }
  // Score immediate lateral escape from a slower/nearby car ahead.
  function openingTraffic(m,loc){
    let cost=0;
    for(const q of rivals){
      const qp=project(q,aiProgress);if(!qp)continue;
      const gap=qp.position-aiProgress;
      if(gap<-.5||gap>8)continue;
      const dx=m.x-q.x,dy=m.y-q.y,qlen=Math.hypot(q.vx,q.vy);
      const lateral=qlen?Math.abs(dx*q.vy-dy*q.vx)/qlen:Math.hypot(dx,dy);
      const distance=Math.hypot(dx,dy);
      if(loc.position<=qp.position+1&&distance<5)cost+=Math.max(0,2.1-lateral)*.9;
    }
    return cost;
  }
  function finishBonus(m,b){
    if(m.position<roadLength*(state.lapGoal??1)-10)return 0;
    const gate=crossing(b,m,course.finish);
    if(!gate)return 0;
    return m.position>=roadLength*(state.lapGoal??1)-3?25+gate.distance:0;
  }
  let roots=legal.filter(m=>!m.offTrack).flatMap(m=>{
    const loc=project(m,aiProgress);if(!loc)return [];
    const cost=openingTraffic(m,loc);
    const node={...m,position:loc.position,cost,score:0,first:m};
    node.score=loc.position-.12*loc.error+.12*m.speed-cost+(brake(m)?0:-2)+finishBonus(node,p);
    return [{move:m,beam:[node],value:node.score}];
  });
  if(!roots.length)return legal.sort((a,b)=>recoveryScore(a)-recoveryScore(b))[0];
  let best=roots.slice().sort((a,b)=>b.value-a.value)[0].move;
  const start=performance.now(), budget=level==='expert'?500:280;
  // Complete an entire depth for every opening before changing the decision.
  for(let depth=1;depth<depthLimit;depth++){
    const layer=[];
    for(const root of roots){
      const next=new Map();
      for(const b of root.beam)for(const m of futureMoves(b)){
        const loc=project(m,b.position);if(!loc||loc.position<b.position-2)continue;
        const node={...m,position:loc.position,cost:b.cost*.82,first:root.move};
        node.cost+=traffic(b,node,depth);
        node.score=node.position-.12*loc.error+.12*m.speed-node.cost+(brake(m)?0:-2.5)+finishBonus(node,b);
        const key=[m.x,m.y,m.vx,m.vy].join(',');
        if(!next.has(key)||next.get(key).score<node.score)next.set(key,node);
      }
      const beam=[...next.values()].sort((a,b)=>b.score-a.score).slice(0,width);
      if(beam.length)layer.push({move:root.move,beam,value:beam[0].score});
    }
    if(!layer.length)break;
    roots=layer;best=roots.slice().sort((a,b)=>b.value-a.value)[0].move;
    if(performance.now()-start>budget)break;
  }
  return best;
}

const seatProfiles=new Map();
let primaryEquipment=null,primaryPrefs=null;
let preferencesLoaded=false,starting=false;
let seatBusy=false;
function updateColorChoices(){
 const total=Number(count.value);
 if(ai){const level=byId('ai-level').value;pilotStyles[1].color=aiColors[level]||aiColors.normal;const f=byId('driver-1');if(f)f.value=aiNames[level]||aiNames.normal;}
 const resolved=RaceGarage.uniquePilotColors(pilotStyles.slice(0,total).map(p=>p.color),RacePalette.map(([hex])=>hex));
 for(let i=0;i<total;i++)pilotStyles[i].color=resolved[i];
 for(const field of document.querySelectorAll('select[data-pilot-color]')){
  const index=Number(field.dataset.pilotColor),used=new Set(resolved.filter((_,i)=>i!==index));field.value=resolved[index];field.style.color=field.value;for(const opt of field.options)opt.disabled=used.has(opt.value);
 }
 for(const target of document.querySelectorAll('[data-pilot-preview]')){
  const i=Number(target.dataset.pilotPreview),prefs=i===0?primaryPrefs:seatProfiles.get(i);
  RaceGarage.preview(target,ai&&i===1?'formula':prefs?.equipment?.vehicle||pilotStyles[i].shape,pilotStyles[i].color);
 }
}
function refreshNames() {
  const fields = byId('names');
  for (const field of fields.querySelectorAll('input[data-index]')) names[Number(field.dataset.index)] = field.value;
  fields.replaceChildren();
  for (let index=0; index<Number(count.value); index++) {
    const label = document.createElement('label');
    const field = document.createElement('input');
    label.htmlFor = field.id = 'driver-'+index;
    label.textContent = relay ? 'Équipe '+(index<2?'A':'B')+' · Pilote '+(index%2+1) : 'Joueur '+(index+1);
    field.dataset.index = index;
    field.value = names[index];
    field.maxLength = 24;
    if(ai && index===1){field.value=aiNames[byId('ai-level').value]||'Amateur';field.readOnly=true;field.hidden=true;fields.append(field);continue;}
    const account=index===0?RaceProfile.user:seatProfiles.get(index)?.user;
    if(account){field.value=account.name;field.readOnly=true;}
    field.required = true;
    const style=pilotStyles[index];
    const color=document.createElement('select');color.dataset.pilotColor=index;color.setAttribute('aria-label','Couleur joueur '+(index+1));
    for(const [hex,name] of RacePalette){const opt=new Option('● '+name,hex);opt.style.color=hex;color.add(opt);}
    color.value=style.color;color.style.color=style.color;
    color.addEventListener('change',()=>{style.color=color.value;color.style.color=color.value;updateColorChoices();});
    const shape=document.createElement('select');shape.setAttribute('aria-label','Véhicule ou marqueur joueur '+(index+1));
    for(const [value,title] of [['circle','● Boule'],['cross','✚ Croix'],['square','■ Carré'],['triangle','▲ Triangle']])shape.add(new Option(title,value));
    const prefs=index===0?primaryPrefs:seatProfiles.get(index);if(account&&prefs&&!tutorial){RaceGarage.fillVehicleSelect(shape,prefs.progress?.level??prefs.level??1,style.vehicle||prefs.equipment?.vehicle||'circle',false,prefs.unlocks??[]);shape.addEventListener('change',()=>{style.vehicle=shape.value;if(RaceGarage.isShape(shape.value))style.shape=shape.value;});}else{RaceGarage.fillVehicleSelect(shape,1,style.shape,true);shape.addEventListener('change',()=>style.shape=shape.value);}
    const compact=Boolean(account)||solo||ai;
    if(compact){field.hidden=true;fields.append(field);}else fields.append(label,field);
    if(!tutorial){const summary=document.createElement('div');summary.className='launch-pilot';const preview=document.createElement('div');preview.className='launch-vehicle';preview.dataset.pilotPreview=index;const info=document.createElement('div');info.className='launch-pilot-info';const title=document.createElement('strong');title.textContent=account?'Ton véhicule':(solo||ai?'Ton véhicule':label.textContent);const sub=document.createElement('small');sub.textContent=account?RaceGarage.catalogue.vehicle.find(v=>v[0]===(prefs?.equipment?.vehicle||'formula'))?.[1]||'Véhicule équipé':'Marqueur classique';info.append(title,sub);summary.append(preview,info);if(account&&index===0){const link=document.createElement('a');link.href='garage.html';link.textContent='Garage';summary.append(link);}fields.append(summary);}
    if(!solo&&!ai&&(index>0||!RaceProfile.user)){
      const seatBox=document.createElement('div');seatBox.className='seat-account';
      const status=document.createElement('small');status.textContent=account?'Compte connecté · statistiques synchronisées':'Invité · statistiques locales';
      seatBox.append(status);
      if(index===0){const link=document.createElement('a');link.href=RaceProfile.accountLink();link.textContent='Se connecter';seatBox.append(link);}
      else{
        const toggle=document.createElement('button');toggle.type='button';toggle.textContent=account?'Rester invité':'Identifier ce pilote';
        seatBox.append(toggle);
        if(account)toggle.onclick=()=>{seatProfiles.delete(index);delete pilotStyles[index].vehicle;names[index]='Joueur '+(index+1);field.value=names[index];refreshNames();};
        else {
          const login=document.createElement('div');login.hidden=true;
          const name=document.createElement('input');name.placeholder='Pseudo du pilote';name.autocomplete='off';name.maxLength=254;
          const password=document.createElement('input');password.type='password';password.placeholder='Mot de passe';password.autocomplete='off';
          const submit=document.createElement('button');submit.type='button';submit.textContent='Connexion';
          const message=document.createElement('small');message.setAttribute('role','status');
          login.append(name,password,submit,message);seatBox.append(login);toggle.onclick=()=>{login.hidden=!login.hidden;if(!login.hidden)name.focus();};
          submit.onclick=async()=>{
            if(seatBusy)return;seatBusy=true;submit.disabled=true;
            try{
              const data=await RaceProfile.request('/api/account/seat',{name:name.value,password:password.value});
              if(data.user.id===RaceProfile.user?.id||[...seatProfiles.values()].some(p=>p.user.id===data.user.id))throw Error('Ce compte occupe déjà une place.');
              seatProfiles.set(index,data);if(data.color&&RacePalette.some(([hex])=>hex===data.color))pilotStyles[index].color=data.color;delete pilotStyles[index].vehicle;password.value='';refreshNames();
            }catch(e){message.textContent=e.message;}finally{password.value='';seatBusy=false;submit.disabled=false;}
          };
        }
      }
      fields.append(seatBox);
    }
    if(!tutorial&&(!relay||index%2===0)){
      const firstColor=index===0&&preferencesLoaded&&(account?primaryPrefs&&!primaryPrefs.colorConfigured:!RaceGarage.guestColor());
      if(firstColor){const intro=document.createElement('label');intro.textContent='Choisis ta couleur pour commencer';fields.append(intro,color);}
      if(!account&&!solo&&!ai){const settings=document.createElement('details');settings.className='launch-options';const title=document.createElement('summary');title.textContent='Personnaliser ce pilote invité';settings.append(title);if(!firstColor)settings.append(color);settings.append(shape);shape.addEventListener('change',updateColorChoices);fields.append(settings);}
    }
  }
  updateColorChoices();
}

function startRace() {
  aiProgress=0;safeSegments.clear();
  if (!tutorial && trackPicker.value.startsWith('perso-') && !RaceAtelier.list().some(d=>d.id===trackPicker.value)) {
    alert('Ce circuit personnel a expiré. Choisis un autre tracé.');
    RaceView.navigate(location.href,true);return;
  }
  const selectedCourse=tutorial?ovalCourse:seasonCourses[trackPicker.value];
  if(!selectedCourse){alert('Charge le catalogue des circuits avant de jouer.');return;}
  if(ai)prepareRoad(selectedCourse.nodes);
  stopReplay();
  let players = Array.from(byId('names').querySelectorAll('input[data-index]'),(field,index) =>
    ({...racer(field.value.trim() || 'Joueur '+(index+1),null,index,tutorial?ovalCourse:selectedCourse),...pilotStyles[index]}));
  if(!tutorial)players.forEach((p,i)=>{const equipment=i===0?primaryEquipment:seatProfiles.get(i)?.equipment??null;p.equipment=ai&&i===1?{vehicle:'formula',trail:'classic'}:equipment?{...equipment}:null;});
  if(relay){const drivers=players;players=[0,2].map((i,team)=>({...racer('Équipe '+(team?'B':'A'),null,team,selectedCourse),...pilotStyles[i],equipment:drivers[i].equipment??null,pilots:[drivers[i].name,drivers[i+1].name]}));}
  const lapGoal = byId('lap-goal').value === '2' ? 2 : 1;
  const participants=Array.from(byId('names').querySelectorAll('input[data-index]'),(field,i)=>({name:field.value,playerIndex:relay?Math.floor(i/2):i,account:i===0?(RaceProfile.user?{user:RaceProfile.user}:null):seatProfiles.get(i)})).filter((_,i)=>!ai||i===0);
  const first=tutorial?0:Math.floor(Math.random()*players.length);
  room = {raceId:crypto.randomUUID(),started:Date.now(),owner:RaceProfile.user?.id,circuitName:selectedCourse.name,course:tutorial?'oval':selectedCourse.id,lapGoal:tutorial?1:lapGoal,relay,participants,difficulty:ai?byId('ai-level').value:null,players,turn:first,roundStart:first,you:ai?0:first,round:1,state:'racing',winners:[],
    doubleConfirm:byId('double-confirm').checked };
  selected = null;
  camera = null;
  pinchSize = null;
  zoom = 3;
  render();
  scheduleAiTurn();
}

function svg(tag, attrs, parent = board) {
  const node = document.createElementNS('http://www.w3.org/2000/svg',tag);
  for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
  parent.append(node);
  return node;
}

const zoomSizes = [null,[30,24],[20,18],[14,16],[10,10]];
let camera = null;
let pinchSize = null;

function bindZoom() {
  let previous = 3;
  function changeZoom(level) {
    if (zoom > 0) previous = zoom;
    pinchSize = null;
    zoom = level;
    render();
  }
  byId('zoom-out').addEventListener('click',() => changeZoom(Math.max(0,zoom-1)));
  byId('zoom-in').addEventListener('click',() => changeZoom(Math.min(zoomSizes.length-1,zoom+1)));
  byId('toggle-zoom').addEventListener('click',() => changeZoom(zoom ? 0 : previous));
  byId('recenter-board').addEventListener('click',() => { camera = null; render(); });
}

function fieldBounds(course) {
  // Reserve space for a maximum-speed move and the entire circular hit target.
  const margin = 7;
  let left = -margin, top = -margin;
  let right = course.width+margin, bottom = course.height+margin;
  for (const driver of room?.players ?? []) {
    for (const [x,y] of driver.trail) {
      left = Math.min(left,x-margin);
      right = Math.max(right,x+margin);
      top = Math.min(top,y-margin);
      bottom = Math.max(bottom,y+margin);
    }
  }
  return {x:left,y:top,width:right-left,height:bottom-top};
}

function fullView(target, field) {
  target.setAttribute('viewBox',[field.x,field.y,field.width,field.height].join(' '));
}

function setViewport(course, width, height, center) {
  const field = fieldBounds(course);
  const x = Math.max(field.x,Math.min(field.x+field.width-width,center.x-width/2));
  const y = Math.max(field.y,Math.min(field.y+field.height-height,center.y-height/2));
  board.setAttribute('viewBox',[x,y,width,height].join(' '));
  syncMapFrame();
  return {x:x+width/2,y:y+height/2};
}

function bindPan() {
  let gesture = null;
  let suppressClick = false;
  const canPan = () => zoom && room?.state === 'racing';

  const touches = new Map();
  let navigating = false;
  let pinch = null;

  function pair() {
    const [a,b] = touches.values();
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};
  }
  function anchor(center=pair()) {
    const matrix = board.getScreenCTM();
    if (!matrix) return;
    pinch = {race:room.raceId,center:new DOMPoint(center.x,center.y).matrixTransform(matrix.inverse()),
      distance:center.distance,scale:matrix.a};
  }
  function navigate(center=pair()) {
    if (!pinch || room?.state !== 'racing' || room.raceId !== pinch.race) return;
    const rect = board.getBoundingClientRect();
    const course = courseFor(room), field = fieldBounds(course);
    const fit = Math.min(rect.width/field.width,rect.height/field.height);
    const limit = Math.max(fit,Math.min(rect.width,rect.height)/8);
    const scale = Math.max(fit,Math.min(limit,pinch.scale*center.distance/pinch.distance));
    const width = Math.min(field.width,rect.width/scale), height = Math.min(field.height,rect.height/scale);
    const target = {x:pinch.center.x+(rect.left+rect.width/2-center.x)/scale,
      y:pinch.center.y+(rect.top+rect.height/2-center.y)/scale};
    pinchSize = [width,height];
    // Les boutons reprennent au palier le plus proche du zoom libre.
    zoom = 0;
    if (scale > fit*1.00001) {
      zoom = 1;
      const error = i => Math.abs(Math.log(Math.min(rect.width/zoomSizes[i][0],rect.height/zoomSizes[i][1])/scale));
      for (let i=2;i<zoomSizes.length;i++) if (error(i)<error(zoom)) zoom=i;
    }
    camera = setViewport(course,width,height,target);
    if (!zoom) {camera=null;pinchSize=null;}
    board.setAttribute('data-overview',String(!zoom));
    byId('zoom-in').disabled = zoom===zoomSizes.length-1;
    byId('zoom-out').disabled = !zoom;
    byId('toggle-zoom').textContent = zoom?'Vue entière':'Recentrer';
    byId('recenter-board').hidden = !zoom;
  }

  const nativeNavigation=RaceAtelier.bindTouchPair(board,()=>room?.state==='racing',
    center=>{gesture=lastChoicePress=null;suppressClick=true;anchor(center)},
    navigate,()=>{pinch=null;touches.clear();navigating=false;board.removeAttribute('data-dragging')});
  function pan(dx,dy) {
    const {x,y,width,height} = board.viewBox.baseVal;
    camera = setViewport(courseFor(room),width,height,{x:x+width/2+dx,y:y+height/2+dy});
    byId('recenter-board').hidden = false;
  }
  board.addEventListener('pointerdown',event => {
    if (room?.state !== 'racing' || event.button !== 0) return;
    if(nativeNavigation())return;
    if (event.pointerType === 'touch' && !('ontouchstart' in window)) {
      touches.set(event.pointerId,{x:event.clientX,y:event.clientY});
      if (touches.size >= 2) {
        navigating = suppressClick = true;
        gesture = lastChoicePress = null;
        for (const id of touches.keys()) board.setPointerCapture(id);
        board.setAttribute('data-dragging','');
        anchor();
        return;
      }
      if (navigating) return;
    }
    if (!event.isPrimary || navigating) return;
    suppressClick = false;
    if (canPan()) gesture = {id:event.pointerId,x:event.clientX,y:event.clientY,dragging:false};
  });
  board.addEventListener('pointermove',event => {
    if(nativeNavigation())return;
    if (touches.has(event.pointerId)) {
      touches.set(event.pointerId,{x:event.clientX,y:event.clientY});
      if (navigating) {if (touches.size>=2) navigate(); return;}
    }
    if (gesture?.id !== event.pointerId || !canPan()) return;
    const dx = event.clientX-gesture.x;
    const dy = event.clientY-gesture.y;
    if (!gesture.dragging && Math.hypot(dx,dy) < 6) return;
    const transform = board.getScreenCTM();
    if (!transform) return;
    if (!gesture.dragging) {
      gesture.dragging = true;
      suppressClick = true;
      lastChoicePress = null;
      board.setPointerCapture(event.pointerId);
      board.setAttribute('data-dragging','');
    }
    pan(-dx/transform.a,-dy/transform.d);
    gesture.x = event.clientX;
    gesture.y = event.clientY;
  });
  function end(event) {
    if (event.type==='lostpointercapture' && event.target!==board && board.hasPointerCapture(event.pointerId)) return;
    if (touches.delete(event.pointerId) && navigating) {
      if (touches.size>=2) anchor();
      if (!touches.size) {navigating=false;pinch=null;board.removeAttribute('data-dragging');}
      return;
    }
    if (gesture?.id !== event.pointerId) return;
    gesture = null;
    board.removeAttribute('data-dragging');
  }
  for (const type of ['pointerup','pointercancel','lostpointercapture']) board.addEventListener(type,end);
  board.addEventListener('click',event => {
    if (!suppressClick) return;
    event.preventDefault();
    event.stopPropagation();
  },true);
  board.addEventListener('keydown',event => {
    if (event.target !== board || !canPan()) return;
    const offset = {ArrowLeft:[-2,0],ArrowRight:[2,0],ArrowUp:[0,-2],ArrowDown:[0,2]}[event.key];
    if (!offset) return;
    event.preventDefault();
    pan(...offset);
  });
}

function trackPath(points) {
  return 'M '+points.map(point => point.join(',')).join(' L ');
}

function drawSurface(course, target = board) {
  const {boundaries} = course;
  const field = fieldBounds(course);
  const prefix = target.id === 'replay-board' ? 'replay-' : '';
  const defs = svg('defs',{},target);
  const grid = svg('pattern',{id:prefix+'grid',width:1,height:1,patternUnits:'userSpaceOnUse'},defs);
  svg('path',{d:'M 0 1 V 0 H 1',fill:'none',stroke:'#b2c7ce','stroke-width':.065,opacity:.35},grid);
  const grass = svg('pattern',{id:prefix+'grass',width:4,height:4,patternUnits:'userSpaceOnUse',patternTransform:'rotate(35)'},defs);
  svg('rect',{width:4,height:4,fill:'#192a25'},grass);
  svg('rect',{width:2,height:4,fill:'#22342b'},grass);
  const outline = boundaries.map(points => trackPath(points)+' Z').join(' ');
  const clip = svg('clipPath',{id:prefix+'asphalt-clip'},defs);
  svg('path',{d:outline,'clip-rule':'evenodd'},clip);
  svg('rect',{...field,fill:`url(#${prefix}grass)`},target);
  const rail = {d:outline,fill:'none','stroke-linejoin':'round'};
  svg('path',{...rail,stroke:'#101918','stroke-width':.9},target);
  svg('path',{...rail,stroke:'#65737a','stroke-width':.58},target);
  svg('path',{...rail,stroke:'#a3aeb0','stroke-width':.37},target);
  svg('path',{...rail,stroke:'#344448','stroke-width':.61,'stroke-dasharray':'.11 1.35'},target);
  svg('path',{d:outline,fill:'#303940','fill-rule':'evenodd'},target);
  svg('rect',{...field,fill:`url(#${prefix}grid)`},target);
  svg('path',{...rail,stroke:'#c2ccc9','stroke-width':.10},target);
  for(const [a,b] of RaceAtelier.allBarriers(course)){(svg('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke:'#17201f','stroke-width':.62,'stroke-linecap':'round'},target),svg('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke:'#f8f6ef','stroke-width':.44,'stroke-linecap':'butt'},target),svg('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke:'#d72c39','stroke-width':.44,'stroke-dasharray':'.48 .48','stroke-linecap':'butt'},target));}
  if (boundaries.length !== 2) return;

  const kerbs = svg('g',{'clip-path':`url(#${prefix}asphalt-clip)`},target);
  const corners = course.kerbs ?? [[[1,5],[16,21],[24,29],[29,34],[42,48]],[[4,8],[13,17],[19,24],[29,35]]];
  boundaries.forEach((points,index) => {
    for (const [from,to] of corners[index]) {
      const corner = {d:trackPath(points.slice(from,to)),fill:'none','stroke-width':.65,'stroke-linejoin':'round'};
      svg('path',{...corner,stroke:'#ddd9ca'},kerbs);
      svg('path',{...corner,stroke:'#ba463c','stroke-dasharray':'.65 .65'},kerbs);
    }
  });
}

function pilotColor(index){return room?.players?.[index]?.color || colors[index];}
function pilotMarker(driver,index,active){
  const r=driver === active ? .37 : .29;
  const attrs={fill:pilotColor(index),stroke:'#102029','stroke-width':.09};
  const g=svg('g',{transform:'translate('+driver.x+' '+driver.y+')'});
  if(driver.equipment?.vehicle&&!RaceGarage.isShape(driver.equipment.vehicle)){const angle=driver.vx||driver.vy?Math.atan2(driver.vy,driver.vx)*180/Math.PI:RaceAtelier.gateView(courseFor(room).start).angle;const car=RaceGarage.car(g,driver.equipment.vehicle,pilotColor(index));car.setAttribute('transform','rotate('+angle+') scale('+RaceGarage.raceScale(driver.equipment.vehicle)+')');svg('circle',{cx:0,cy:0,r:.06,fill:'#fff','pointer-events':'none'},g);return;}
  switch(RaceGarage.isShape(driver.equipment?.vehicle)?driver.equipment.vehicle:driver.shape){
    case 'cross': svg('path',{...attrs,d:'M '+(-r/3)+' '+(-r)+' H '+r/3+' V '+(-r/3)+' H '+r+' V '+r/3+' H '+r/3+' V '+r+' H '+(-r/3)+' V '+r/3+' H '+(-r)+' V '+(-r/3)+' H '+(-r/3)+' Z'},g);break;
    case 'square': svg('rect',{...attrs,x:-r,y:-r,width:2*r,height:2*r},g);break;
    case 'triangle': svg('path',{...attrs,d:'M 0 '+(-r)+' L '+r+' '+r+' H '+(-r)+' Z'},g);break;
    default: svg('circle',{...attrs,cx:0,cy:0,r},g);
  }
}
function directionPosition(view,endpoints){
  if(!(room?.replay?.length || room?.round>1 || room?.players?.some(p=>p.trail.length>1)))return view.mid;
  const dx=endpoints.x2-endpoints.x1,dy=endpoints.y2-endpoints.y1,len=Math.hypot(dx,dy)||1;
  return [endpoints.x2+dx/len*1.1,endpoints.y2+dy/len*1.1];
}
function draw(active, choices) {
  board.replaceChildren();
  const course=room?courseFor(room):(seasonCourses[trackPicker.value]??seasonCourses.r10);
  byId('circuit-title').textContent=course.name??(tutorial?'Petit ovale':'Hightland');
  const {width,height,start,finish,grid:startingPositions} = course;
  if (zoom && active) {
    const [zoomWidth,zoomHeight] = pinchSize ?? zoomSizes[zoom];
    const viewWidth = pinchSize ? zoomWidth : Math.min(width+1.2,zoomWidth);
    const viewHeight = pinchSize ? zoomHeight : Math.min(height+1.2,zoomHeight);
    const recovering = active.recovery || !inside(active.x,active.y,course);
    const center = {x:active.x+(recovering ? 0 : active.vx/2),y:active.y+(recovering ? 0 : active.vy/2)};
    setViewport(course,viewWidth,viewHeight,camera ?? center);
  } else {
    fullView(board,fieldBounds(course));
  }
  board.setAttribute('data-overview',String(!(zoom && active)));
  drawSurface(course);
  const gates = start === finish ? [[finish,'#f5bf63']] : [[start,'#a6f2d7'],[finish,'#f5bf63']];
  for (const [line,color] of gates) {
    const view=RaceAtelier.gateView(line),endpoints=view.stripe();
    if (start === finish) {
      svg('line',{...endpoints,stroke:'#121a1e','stroke-width':.54});
      for (const side of [-1,1]) {
        svg('line',{...view.stripe(side*.13),stroke:'#f2eee2','stroke-width':.26,
          'stroke-dasharray':'.26 .26','stroke-dashoffset':side < 0 ? 0 : .26});
      }
      const translate=directionPosition(view,endpoints),angle=view.angle;
      svg('path',{d:'M .7 0 H 2.7 m -.65 -.5 .65 .5 -.65 .5',transform:`translate(${translate.join(' ')}) rotate(${angle})`,
        fill:'none',stroke:color,'stroke-width':.24,'stroke-linecap':'round','stroke-linejoin':'round'});
    } else {
      svg('line',{...endpoints,stroke:color,'stroke-dasharray':'.54 .24','stroke-width':.25});
    }
  }
  const checkpoint = !course.lapMarkers && active && course.checkpoints[active.checkpoint ?? 0];
  if (checkpoint) {
    const {axis,at,min,max} = checkpoint;
    const endpoints=checkpoint.ends?RaceAtelier.gateView(checkpoint).stripe():axis==='x'?{x1:at,x2:at,y1:min,y2:max}:{x1:min,x2:max,y1:at,y2:at};
    svg('line',{...endpoints,stroke:'#a6f2d7','stroke-opacity':.78,'stroke-dasharray':'.18 .21','stroke-width':.12});
  }
  const drivers = room?.players ?? [];
  if (room?.state === 'lobby' || !room) {
    startingPositions.forEach(([cx,cy],i) => svg('circle',{cx,cy,r:.25,fill:colors[i],opacity:.6}));
  }
  drivers.forEach((driver,index) => {
    const trail = driver.trail.slice(driver.lapTrailStart ?? 0);
    const visibleLine = driver.lapOrigin ? [driver.lapOrigin,...trail] : trail;
    RaceGarage.trail(board,visibleLine.map(point=>point.join(',')).join(' '),pilotColor(index),driver.equipment?.trail??'classic');
    for (const [x,y] of trail.slice(0,-1)) {
      svg('path',{ d:`M ${x-.12} ${y-.12} l .24 .24 m -.24 0 l .24 -.24`, stroke:pilotColor(index),'stroke-width':.07 });
    }
  });
  drivers.forEach((driver,index) => {
    if(driver.forfeit)return;
    pilotMarker(driver,index,active);
  });
  if (active && selected && choices.some(m=>!m.blocked && m.x===selected.x && m.y===selected.y)) {
    svg('line',{class:'pad-line',x1:active.x,y1:active.y,x2:selected.x,y2:selected.y,
      stroke:'#e0ff99','stroke-width':.13,'stroke-dasharray':'.25 .16'});
  }
  for (const choice of choices) {
    const attributes = { transform:`translate(${choice.x} ${choice.y})` };
    const color = choice.blocked ? '#a6b2b7' : pilotColor(room.turn);
    const chosen = choice.x === selected?.x && choice.y === selected?.y;
    if (!choice.blocked) Object.assign(attributes,{
      class:'choice',role:'button',tabindex:0,'aria-label':`Case ${choice.x}, ${choice.y}, vitesse ${choice.speed}${choice.offTrack ? ', hors piste' : ''}`,
      'aria-pressed':chosen,
    });
    const marker = svg('g',attributes);
    svg('rect',{x:-.49,y:-.49,width:.98,height:.98,fill:'transparent'},marker);
    svg('circle',{class:'choice-ring',r:choice.center ? .42 : .34,fill:'#101d22','fill-opacity':.28,
      stroke:color,'stroke-opacity':chosen ? 1 : .75,
      ...(choice.offTrack && !choice.blocked ? {'stroke-dasharray':'.16 .10'} : {}),
      'stroke-width':chosen ? .16 : choice.center ? .13 : .08},marker);
    const label = svg('text',{y:.15,'text-anchor':'middle',fill:color,'fill-opacity':chosen ? 1 : .68,
      'font-size':.46,'font-weight':750,'pointer-events':'none'},marker);
    label.textContent = choice.blocked ? '×' : choice.speed;
    if (choice.blocked) continue;
    const choose = (pressTime = null) => {
      if (pending) return;
      const previous = lastChoicePress;
      const isDoublePress = room.doubleConfirm && pressTime !== null && previous?.room === room &&
        previous.turn === room.turn && previous.round === room.round &&
        previous.x === choice.x && previous.y === choice.y &&
        pressTime >= previous.time && pressTime-previous.time <= 450;
      lastChoicePress = pressTime === null ? null :
        {room,turn:room.turn,round:room.round,x:choice.x,y:choice.y,time:pressTime};
      selected = choice;
      if (isDoublePress) {
        confirmMove();
        return;
      }
      render();
      if (pressTime === null) board.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
    };
    marker.addEventListener('click',event => choose(event.timeStamp));
    marker.addEventListener('keydown',event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        choose();
      }
    });
  }
}

function syncMapFrame() {
  const frame = byId('map-frame');
  if (!frame) return;
  const viewport = replayRun ? byId('replay-board') : board;
  const {x,y,width,height} = viewport.viewBox.baseVal;
  for (const [name,value] of Object.entries({x,y,width,height})) frame.setAttribute(name,value);
}

function drawMinimap(course) {
  const map = byId('minimap');
  map.replaceChildren();
  fullView(map,fieldBounds(course));
  map.setAttribute('data-can-pan',String(room.state === 'racing'));
  const outline = course.boundaries.map(points => trackPath(points)+' Z').join(' ');
  svg('path',{d:outline,fill:'#627473','fill-rule':'evenodd',stroke:'#92a09c','stroke-width':.28},map);
  svg('rect',{id:'map-frame',fill:'#e7f5ef','fill-opacity':.10,stroke:'#e7f5ef','stroke-width':.45},map);
  room.players.forEach((player,index) => {
    svg('circle',{id:'map-car-'+index,cx:player.x,cy:player.y,r:index === room.turn ? 1.05 : .77,
      fill:pilotColor(index),stroke:'#152729','stroke-width':.24},map);
  });
  syncMapFrame();
}

function bindMinimap() {
  const map = byId('minimap');
  map.addEventListener('click',event => {
    if (room?.state !== 'racing') return;
    const transform = map.getScreenCTM();
    if (!transform) return;
    camera = new DOMPoint(event.clientX,event.clientY).matrixTransform(transform.inverse());
    if (!zoom) zoom = 3;
    render();
  });
}

function drawFormulaCar(parent, color) {
  const car = svg('g',{},parent);
  for (const x of [-.92,.47]) {
    for (const y of [-.66,.36]) {
      svg('rect',{x,y,width:.47,height:.30,rx:.08,fill:'#11181d',stroke:'#727e83','stroke-width':.05},car);
    }
  }
  svg('path',{d:'M -1.18 -.62 H -.91 V -.26 H -.52 L -.40 -.40 H .42 L .54 -.17 H .98 V -.62 H 1.2 V .62 H .98 V .17 H .54 L .42 .40 H -.40 L -.52 .26 H -.91 V .62 H -1.18 Z',
    fill:color,stroke:'#182227','stroke-width':.06,'stroke-linejoin':'round'},car);
  svg('ellipse',{cx:-.12,cy:0,rx:.26,ry:.16,fill:'#152027'},car);
  return car;
}

let replayRun = null;
function replayAvailable() {
  return room?.state === 'finished' && room.replay?.length > 0 &&
    room.replay.length === room.players.reduce((total,player) => total+player.trail.length-1,0);
}

function updateReplayControls() {
  const running = replayRun !== null;
  document.querySelector('.shell').classList.toggle('replaying',running);
  board.toggleAttribute('hidden',running);
  byId('replay-board').toggleAttribute('hidden',!running);
  byId('replay-controls').hidden = !replayAvailable();
  byId('replay-toggle').textContent = running ? 'Quitter le replay' : 'Voir le replay';
  byId('replay-pause').hidden = !running;
  byId('replay-pause').textContent = replayRun?.paused ? 'Reprendre' : 'Pause';
  syncMapFrame();
}

function stopReplay() {
  cancelFinishSequence();
  if (!replayRun) return;
  cancelAnimationFrame(replayRun.frame);
  replayRun = null;
  updateReplayControls();
  if (room && room.state !== 'lobby') drawMinimap(courseFor(room));
}

let finishSequence = null;
let announcedRace = null;
function cancelFinishSequence() {
  if (!finishSequence) return;
  clearTimeout(finishSequence.timer);
  finishSequence.overlay.remove();
  finishSequence = null;
}
function finishCelebration(overlay,reduced){
  const canvas=document.createElement('canvas');
  canvas.className='finish-particle-canvas';canvas.setAttribute('aria-hidden','true');
  overlay.append(canvas);
  const ctx=canvas.getContext('2d');if(!ctx)return;
  const start=performance.now(),palette=['#f5bf63','#a6f2d7','#f2eee2','#d1f895'];
  function draw(t){
    if(!canvas.isConnected)return;
    const w=overlay.clientWidth,h=overlay.clientHeight,d=Math.min(devicePixelRatio||1,2);
    if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);}
    ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
    const elapsed=(t-start)/1000,content=overlay.querySelector('.finish-content').getBoundingClientRect(),bounds=overlay.getBoundingClientRect();
    const cx=content.left+content.width/2-bounds.left,cy=content.top+content.height*.34-bounds.top;
    const offset=Math.min(w*.26,190);
    for(let b=0;b<3;b++){
      const p=(elapsed-b*.16)/.95;if(p<0||p>1)continue;
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6+b*.24,r=(55+i%4*19)*(reduced?.65:1)*(1-Math.pow(1-p,2));
        ctx.save();ctx.translate(cx+[-offset,offset,0][b]+Math.cos(a)*r,cy+[0,0,-55][b]+Math.sin(a)*r);
        ctx.rotate(p*2+i);ctx.globalAlpha=Math.min(p*7,1)*(1-p);
        ctx.fillStyle=palette[(i+b)%4];ctx.fillRect(-3,-3,i%3===0?3:6,i%3===0?11:6);ctx.restore();
      }
    }
    if(elapsed<1.5)requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}
function playFinishedReplay() {
  if (!room || room.state !== 'finished' || announcedRace === (room.raceId ?? room.code)) return;
  announcedRace = room.raceId ?? room.code;
  const race = room;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const overlay = document.createElement('div');
  overlay.className = 'finish-overlay';
  overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label','Résultats de la course');
  overlay.addEventListener('keydown',e=>{if(e.key==='Tab'){e.preventDefault();overlay.querySelector('.finish-continue:not(:disabled)')?.focus();}});
  const content = document.createElement('div');
  content.className = 'finish-content';
  overlay.append(content);
  document.body.append(overlay);
  const seq={overlay,timer:0};
  finishSequence=seq;
  const valid=()=>overlay.isConnected&&finishSequence===seq&&room?.state==='finished'&&(room.raceId??room.code)===(race.raceId??race.code);
  RaceReward.flag(content,valid).then(()=>{
    if (!valid()) {if(finishSequence===seq)cancelFinishSequence();return;}
    const winners=race.winners||[];
    const perspective=(solo||ai)?0:null;
    const tied=winners.length>1;
    const outcome=!winners.length?'draw':perspective===null?(tied?'draw':'win'):!winners.includes(perspective)?'loss':tied?'draw':'win';
    globalThis.RaceAudio?.result(outcome);
    overlay.dataset.outcome=outcome;
    RaceReward.recap(content,race,standings(race),perspective);
    if(outcome==='win')finishCelebration(overlay,reduced);
    seq.timer=setTimeout(()=>{
      if(!valid())return;
      const finish=()=>{if(!valid())return;cancelFinishSequence();if(replayAvailable())startReplay();};
      const next=document.createElement('button');next.type='button';next.className='finish-continue';next.textContent=replayAvailable()?'Continuer vers le replay':'Fermer le résumé';next.onclick=finish;next.disabled=true;content.append(next);
      RaceReward.show(content,race,false,valid,{tutorial}).then(shown=>{
        if(!valid())return;
        content.append(next);next.disabled=false;next.focus({preventScroll:true});
      }).catch(error=>{
        if(!valid())return;
        console.error('Récompense:',error);
        const msg=document.createElement('p');msg.textContent='XP en attente de synchronisation.';content.append(msg,next);next.disabled=false;next.focus({preventScroll:true});
      });
    },1800);
  }).catch(error=>{console.error('Drapeau:',error);if(valid())cancelFinishSequence();});
}

function makeReplayPath(trail) {
  const anchors = trail.filter(([x,y],index) => !index || x !== trail[index-1][0] || y !== trail[index-1][1]);
  const samples = [{x:anchors[0][0],y:anchors[0][1],distance:0}];
  const waypoints = [0];
  function add(x,y) {
    const previous = samples.at(-1);
    const length = Math.hypot(x-previous.x,y-previous.y);
    if (length > 1e-8) samples.push({x,y,distance:previous.distance+length});
    return samples.at(-1).distance;
  }
  for (let index = 1; index < anchors.length-1; index++) {
    const [x,y] = anchors[index];
    const [px,py] = anchors[index-1];
    const [nx,ny] = anchors[index+1];
    const incoming = Math.hypot(px-x,py-y);
    const outgoing = Math.hypot(nx-x,ny-y);
    const radius = Math.min(.85,incoming*.32,outgoing*.32);
    const ax = x+(px-x)*radius/incoming, ay = y+(py-y)*radius/incoming;
    const bx = x+(nx-x)*radius/outgoing, by = y+(ny-y)*radius/outgoing;
    add(ax,ay);
    for (let step = 1; step <= 8; step++) {
      const t = step/8, u = 1-t;
      const distance = add(u*u*ax+2*u*t*x+t*t*bx,u*u*ay+2*u*t*y+t*t*by);
      if (step === 4) waypoints.push(distance);
    }
  }
  if (anchors.length > 1) waypoints.push(add(...anchors.at(-1)));
  const length = samples.at(-1).distance;

  function locate(distance) {
    if (distance <= 0) return samples[0];
    if (distance >= length) return samples.at(-1);
    let lo = 0, hi = samples.length-1;
    while (hi-lo > 1) {
      const mid = Math.floor((lo+hi)/2);
      if (samples[mid].distance <= distance) lo = mid;
      else hi = mid;
    }
    const a = samples[lo], b = samples[hi];
    const t = (distance-a.distance)/(b.distance-a.distance);
    return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
  }
  return {
    moves:waypoints.length-1,
    pose(time, heading) {
      const move = Math.floor(time);
      const from = waypoints[move] ?? length;
      const to = waypoints[move+1] ?? length;
      const distance = from+(to-from)*(time-move);
      const {x,y} = locate(distance);
      const before = locate(distance-.14);
      const after = locate(distance+.14);
      const dx = after.x-before.x, dy = after.y-before.y;
      return {x,y,heading:Math.hypot(dx,dy) > 1e-6 ? Math.atan2(dy,dx)*180/Math.PI : heading};
    },
  };
}

function startReplay() {
  if (!replayAvailable() || replayRun || finishSequence) return;
  cancelFinishSequence();
  const scene = byId('replay-board');
  const {width,height,finish} = courseFor(room);
  scene.replaceChildren();
  fullView(scene,fieldBounds(courseFor(room)));
  drawSurface(courseFor(room),scene);
  const finishLine=RaceAtelier.gateView(finish).stripe();
  svg('line',{...finishLine,stroke:'#f2eee2','stroke-width':.38,'stroke-dasharray':'.30 .23'},scene);
  const players = room.players;
  const cars = players.map((player,index) => player.equipment?.vehicle&&!RaceGarage.isShape(player.equipment.vehicle)?RaceGarage.car(scene,player.equipment.vehicle,pilotColor(index)):drawFormulaCar(scene,pilotColor(index)));
  const paths = players.map(player => makeReplayPath(player.trail));
  const moves = Math.max(...paths.map(path => path.moves));
  const duration = Math.max(1400,Math.min(16000,moves*235));
  const start = courseFor(room).start;
  const headings = players.map(() => RaceAtelier.gateView(start).angle);
  const run = {frame:0,paused:false,last:null,elapsed:0,tick:null};
  replayRun = run;

  function positionCar(path,index,time) {
    const {x,y,heading} = path.pose(time,headings[index]);
    headings[index] = heading;
    cars[index].setAttribute('transform',`translate(${x} ${y}) rotate(${heading}) scale(1.55)`);
    const dot = byId('map-car-'+index);
    dot?.setAttribute('cx',x);
    dot?.setAttribute('cy',y);
  }
  paths.forEach((path,index) => positionCar(path,index,0));
  run.tick = timestamp => {
    if (replayRun !== run || run.paused) return;
    if (run.last !== null) run.elapsed += Math.min(timestamp-run.last,100);
    run.last = timestamp;
    const progress = Math.min(1,run.elapsed/duration);
    paths.forEach((path,index) => positionCar(path,index,progress*path.moves));
    if (run.elapsed >= duration+1300) {
      stopReplay();
    } else {
      run.frame = requestAnimationFrame(run.tick);
    }
  };
  updateReplayControls();
  run.frame = requestAnimationFrame(timestamp => {
    if(replayRun!==run)return;
    try{scene.scrollIntoView({block:'center',behavior:'auto'});}catch{scene.scrollIntoView();}
    run.tick(timestamp);
  });
}

function bindReplay() {
  byId('replay-toggle').addEventListener('click',() => {
    if (replayRun) stopReplay();
    else startReplay();
  });
  byId('replay-pause').addEventListener('click',() => {
    if (!replayRun) return;
    replayRun.paused = !replayRun.paused;
    if (replayRun.paused) cancelAnimationFrame(replayRun.frame);
    else {
      replayRun.last = null;
      replayRun.frame = requestAnimationFrame(replayRun.tick);
    }
    updateReplayControls();
  });
}

function layoutRaceControls(racing) {
  byId('race-hud').hidden = !racing;
  byId('race-dock').hidden = !racing;
  for (const [node,inRace,outsideRace] of [
    ['players','race-positions','result-positions'],
    ['minimap-panel','race-map','result-map'],
    ['turn-controls','race-dock','result-turn'],
    ['message','race-dock','control-panel'],
  ]) {
    const element = byId(node);
    const destination = byId(racing ? inRace : outsideRace);
    if (element.parentNode !== destination) destination.append(element);
  }
}

function activePilot(p){return p.pilots?.[Math.min(p.laps??0,1)] ?? p.name;}
function render(){
  byId('forfeit').hidden=room?.state!=='racing'||solo;
  if(room)recordRace(room,tutorial?'Tutoriel':relay?'Relais':ai?'Contre l’IA':solo?'Solo':'Même écran',ai?[0]:room.players.map((_,i)=>i));
  entry.hidden = Boolean(room);
  game.hidden = !room;
  const racing = room?.state === 'racing';
  document.querySelector('.shell').classList.toggle('playing',racing);
  layoutRaceControls(racing);
  for (const button of entry.querySelectorAll('button')) button.disabled = pending;
  const active = room?.state === 'racing' ? room.players[room.turn] : null;
  const course = courseFor(room);
  const myTurn = active && room.you === room.turn;
  const choices = myTurn ? options(room) : [];
  byId('zoom-controls').hidden = !active;
  byId('zoom-out').disabled = zoom === 0;
  byId('zoom-in').disabled = zoom === zoomSizes.length-1;
  byId('toggle-zoom').textContent = zoom ? 'Vue entière' : 'Recentrer';
  byId('recenter-board').hidden = !active || !zoom || camera === null;
  draw(active,choices);
  updateReplayControls();
  if (!room) return;
  const lobby = byId('lobby-heading');
  if (lobby) lobby.hidden = room.state !== 'lobby';
  byId('leave').hidden = room.state === 'racing';
  byId('minimap-panel').hidden = room.state === 'lobby';
  if (room.state !== 'lobby') drawMinimap(course);
  const list = byId('players');
  list.replaceChildren();
  const ordered = room.state === 'lobby' ? room.players.map((player,index) => ({player,index})) : standings(room);
  ordered.forEach(({player,index,rank}) => {
    const row = document.createElement('li');
    row.classList.toggle('active',player===active);
    const marker = document.createElement('i');
    marker.style.backgroundColor = pilotColor(index);
    const name = document.createElement('span');
    name.className='pilot-name';
    name.textContent = player.name+(room.relay?' · '+activePilot(player):'')+(player.forfeit?' · Forfait':(player.exits??(player.hadExit?1:0))>=3?' · Déclassé':'');
    name.title=name.textContent;
    const speed = document.createElement('span');
    speed.textContent = room.state === 'lobby' ? (index === 0 ? 'Hôte' : 'Prêt') :
      'Vitesse '+(player.recovery ? 1 : Math.max(Math.abs(player.vx),Math.abs(player.vy)));
    if (room.lapGoal) speed.textContent = `${player.laps}/${room.lapGoal} tours · ${speed.textContent}`;
    if(room.state!=='lobby'){const n=player.exits??(player.hadExit?1:0);speed.textContent+=' · '+n+' sortie'+(n===1?'':'s');if(n>=2)row.classList.add(n>=3?'driver-disqualified':'driver-warning');}
    if (rank) {
      const position = document.createElement('strong');
      position.className = 'position';
      position.textContent = rank === 1 ? '1er' : rank+'e';
      row.append(position);
    }
    if(player.equipment?.emblem)RaceGarage.icon(name,player.equipment.emblem);
    row.append(marker,name,speed);
    list.append(row);
  });
  const status = byId('status');
  const roundCount = byId('round-count');
  const lapNotice = byId('lap-notice');
  const lastLap = room.state === 'racing' ? room.lastLap : null;
  lapNotice.hidden = !lastLap;
  lapNotice.textContent = lastLap ?
    room.relay ? `${room.players[lastLap.index].name} : relais transmis à ${activePilot(room.players[lastLap.index])} !` : `${room.players[lastLap.index].name} boucle le tour ${lastLap.laps}/${room.lapGoal}.` : '';
  const completedRounds = room.state === 'finished' ? room.round : room.round-1;
  roundCount.hidden = room.state === 'lobby';
  roundCount.textContent = `Manches terminées · ${completedRounds}`;
  if (active) {
    const total = room.lapGoal ?? 1;
    byId('race-round').textContent = completedRounds;
    byId('race-lap').textContent = `${Math.min((active.laps ?? 0)+1,total)}/${total}`;
  }
  const hint = byId('hint');
  primary.hidden = true;
  primaryAction = null;
  const showButton = (label,action,disabled = false) => {
    primary.hidden = false;
    primary.textContent = label;
    primary.disabled = pending || disabled;
    primaryAction = action;
  };
  if (room.state === 'lobby') {
    status.textContent = room.players.length+' joueur'+(room.players.length === 1 ? '' : 's')+' sur 4';
    hint.textContent = room.you === 0 ? 'Envoie le lien à tes adversaires. Dès qu’une personne a rejoint, tu peux lancer la course.' : 'En attente du départ.';
    if (room.you === 0) showButton('Lancer la course','start',room.players.length < 2);
  } else if (room.state === 'finished') {
    const names = room.winners.map(index => room.players[index].name).join(' et ');
    status.textContent = solo ? 'Course terminée en '+room.round+' manches' : room.winners.length > 1 ? 'Égalité · '+names : names+' remporte la course';
    const distance = Math.round((room.players[room.winners[0]]?.finish??0)*100)/100;
    if(!room.winners.length)status.textContent='Course terminée · Aucun vainqueur classé';
    hint.textContent = !room.winners.length?'Tous les pilotes restants sont déclassés.':room.byForfeit?'Victoire par forfait · '+(Math.round((room.forfeitProgress??0)*100))+' % parcourus.':`Manche ${room.round} · ${distance} ${distance === 1 ? 'case' : 'cases'} après la ligne.`;
    if (!room.players.some(p=>p.forfeit)) showButton('Rejouer','restart');
  } else {
    status.textContent = 'Au tour de '+activePilot(active)+(room.relay?' · '+active.name:'');
    const canMove = choices.some(choice => !choice.blocked);
    hint.textContent = '';
    if (myTurn) {
      hint.textContent = !canMove ? 'Toutes les destinations sont bloquées.' :
        selected?.wall ? 'Mur : arrêt à la dernière intersection autorisée.' : selected?.offTrack ? 'Ce point termine hors piste ou le trait franchit le bord.' :
        active.recovery ? `Retour en première · ${active.recovery} déplacement(s) d’une case.` :
        !inside(active.x,active.y,course) ? 'Reviens sur la piste à vitesse 1.' : 'Choisis une intersection sur la grille.';
      const exits=active.exits??(active.hadExit?1:0);if(exits>=2)hint.textContent=(exits>=3?'Déclassé · Tu peux continuer. ':'Attention : prochaine sortie = déclassement. ')+hint.textContent;
      if (room.players.some(player => player.finish !== null)) {
        hint.textContent = 'Arrivée franchie. Finissez la manche. '+hint.textContent;
      }
      if (selected && room.doubleConfirm && !document.documentElement.classList.contains('pad-active') && !document.documentElement.classList.contains('keyboard-active')) hint.textContent += ' Deux pressions rapides sur la même case valident le coup.';
      if(document.documentElement.classList.contains('keyboard-active'))hint.textContent+=' · Entrée ou Espace pour valider.';
      showButton(canMove ? 'Valider le déplacement' : 'Passer le tour','move',canMove&&!selected);
    }
  }
}



entry.addEventListener('submit',async event => {
  event.preventDefault();
  if(starting||room||seatBusy)return;starting=true;
  const launchButton=entry.querySelector('button[type="submit"]');launchButton.disabled=true;
  try{
   await prefsReady;
    if(!tutorial&&!editorTest){
      const chosen=trackPicker.value;rotation=await fillCoursePicker(trackPicker);
      if(!rotation.active.includes(chosen)){render();alert(rotation.active.length?'La rotation a changé. Choisis ton circuit.':'Catalogue indisponible. Réessaie.');return;}
    }
   if(room||seatBusy||signal.aborted)return;
   if(!tutorial&&RaceProfile.user&&primaryPrefs&&!primaryPrefs.colorConfigured){
    primaryPrefs=await RaceProfile.request('/api/garage',{action:'color',color:pilotStyles[0].color});
   }else if(!tutorial&&!RaceProfile.user&&!RaceGarage.guestColor())RaceGarage.saveGuestColor(pilotStyles[0].color);
   primaryEquipment=primaryPrefs?.equipment??null;
   refreshNames();startRace();
  }catch(e){if(!signal.aborted)alert(e.message||'Impossible de sauvegarder ta couleur.');}finally{starting=false;launchButton.disabled=false;}
});
count.addEventListener('change',refreshNames);
let lastChoicePress = null;
function scheduleAiTurn(){
  if(!ai||room?.turn!==1||room.state!=='racing')return;
  const state=room;
  setTimeout(()=>{
    if(room!==state||room.turn!==1||room.state!=='racing')return;
    const move=pickAiMove(room);
    play(room,move?.x??null,move?.y??null);
    camera=null;
    render();
    if(room.state==='finished')playFinishedReplay();
  },550);
}
function confirmMove() {
  if (primaryAction !== 'move' || !play(room,selected?.x ?? null,selected?.y ?? null)) return;
  lastChoicePress = null;
  room.you = ai ? 0 : room.turn;
  scheduleAiTurn();
  selected = null;
  camera = null;
  render();
  if (room.state === 'finished') playFinishedReplay();
}
primary.addEventListener('click',() => {
  if (primaryAction === 'restart') {
    startRace();
  } else {
    confirmMove();
  }
});
RacePad.bindRace({
  room:()=>room, selected:()=>selected, busy:()=>pending, options,
  origin(current){
    const p=current.players[current.turn];
    const recovering=p.recovery>0 || !inside(p.x,p.y,courseFor(current));
    return {x:p.x+(recovering?0:p.vx),y:p.y+(recovering?0:p.vy)};
  },
  select(next){
    lastChoicePress=null;selected=next;
    if(next && zoom){
      const view=board.viewBox.baseVal;
      if(next.x-.5<view.x || next.y-.5<view.y || next.x+.5>view.x+view.width || next.y+.5>view.y+view.height)
        camera={x:next.x,y:next.y};
    }
    render();
  },
  canConfirm:()=>primaryAction==='move' && !primary.hidden && !primary.disabled,
  confirm:confirmMove
});
bindZoom();
bindPan();
bindMinimap();
bindReplay();
byId('forfeit').onclick=()=>{
  const i=ai?0:room.turn;
  if(!confirm(room.players[i].name+' déclare forfait ?'))return;
  forfeitRace(room,i);room.you=ai?0:room.turn;selected=null;camera=null;render();
  if(room.state==='finished') playFinishedReplay();
};
function goScreen(url){if(window.RaceView)RaceView.navigate(url);else location.href=url;}
if(window.RaceView)RaceView.canLeave=()=>room?.state!=='racing'||confirm('Quitter la course en cours ?');
function exitLocal(e){e.preventDefault();
  if(room?.state==='racing'){
    if(!confirm(solo?'Quitter cette course ?':'Quitter la partie sur cet écran et enregistrer le forfait ?'))return;
    if(!tutorial){
      forfeitRace(room,ai||solo?0:room.turn);
      // Quitter arrête la course sur cet appareil pour tous les sièges.
      if(room.owner && room.state==='racing')room.players[0].forfeit=true;
      recordRace(room,relay?'Relais':ai?'Contre l’IA':solo?'Solo':'Même écran',ai?[0]:room.players.map((_,i)=>i));
    }
  }
  if (e.currentTarget === byId('home')) {
    if (tutorial) { goScreen('tutorial.html#ovale'); return; }
    if (launch.get('from') === 'atelier') {
      goScreen('atelier.html?circuit=' + encodeURIComponent(launch.get('circuit') || ''));
      return;
    }
    if (launch.get('from') === 'online') { goScreen('online.html'); return; }
  }
  goScreen('index.html');
}
byId('home').onclick=exitLocal;document.querySelector('.mast a').onclick=exitLocal;
byId('leave').onclick=exitLocal;
refreshNames();
const prefsReady=RaceProfile.ready.then(async()=>{if(!tutorial){if(RaceProfile.user){primaryPrefs=await RaceProfile.request('/api/garage').catch(()=>null);if(primaryPrefs?.color)pilotStyles[0].color=primaryPrefs.color;}else if(RaceGarage.guestColor())pilotStyles[0].color=RaceGarage.guestColor();}preferencesLoaded=true;if(!signal.aborted&&!room)refreshNames()});
if(tutorial){document.querySelector('.mast p').textContent='Tutoriel · Un tour';byId('circuit-title').textContent='Petit ovale';startRace();}else{render();if(!editorTest)setInterval(async()=>{if(room||starting||signal.aborted||rotation.nextChange&&Date.now()<rotation.nextChange)return;rotation=await fillCoursePicker(trackPicker);if(!signal.aborted&&!room)render();},30000);}


}
