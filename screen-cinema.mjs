import {createCinema} from './cinema-core.mjs?v=09177';
export async function mount(scope){
 const {document,window,signal,requestAnimationFrame,cancelAnimationFrame}=scope,el=id=>document.getElementById(id);
 await RaceProfile.ready;if(signal.aborted)return;
 const status=el('cinema-status'),stage=el('cinema-stage'),board=el('cinema-board'),settings=el('cinema-settings');
 let designs;try{const data=await RaceProfile.request('/api/master/cinema');if(signal.aborted)return;designs=data.circuits;}catch(e){if(!signal.aborted)status.textContent=e.message;return;}
 const trackPicker=el('cinema-track'),vehicleFields=[];
 trackPicker.append(new Option('Hightland','r10'),...designs.map(d=>new Option(d.name,d.id)));
 for(let i=0;i<4;i++){const label=document.createElement('label');label.textContent='Voiture '+(i+1);const select=document.createElement('select');for(const [id,name] of RaceGarage.catalogue.vehicle)if(!RaceGarage.isShape(id))select.append(new Option(name,id));select.value=['team-gt','relay-formula','prototype','retro'][i];label.append(select);el('cinema-vehicles').append(label);vehicleFields.push(select);}
 const svg=(tag,attrs,parent=board)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));parent.append(n);return n;};
 let sim=null,frame=0,last=null,elapsed=0,event=null,paused=false,mode='idle',replayTime=0,hold=0,wide=null,view=null,visuals=[],poses=[],trails=[],replayLength=0,leader=0;
 function settingsCount(){vehicleFields.forEach((f,i)=>f.parentElement.hidden=i>=Number(el('cinema-count').value));}
 el('cinema-count').onchange=settingsCount;settingsCount();
 function renderResolution(){el('cinema-resolution').textContent='Fenêtre '+innerWidth+' × '+innerHeight+' CSS px · écran physique estimé '+Math.round(screen.width*devicePixelRatio)+' × '+Math.round(screen.height*devicePixelRatio)+' px. Capture réglée dans OBS.';}
 renderResolution();window.addEventListener('resize',renderResolution);
 function fullscreen(){if(document.fullscreenElement)void document.exitFullscreen().catch(()=>{});else if(stage.requestFullscreen)void stage.requestFullscreen().catch(e=>status.textContent=e.message);stage.tabIndex=-1;stage.focus({preventScroll:true});}
 const hideButton=el('cinema-hide'),restoreButton=el('cinema-restore');
 function toggleControls(event){
  const hidden=stage.classList.toggle('clean-capture');
  stage.tabIndex=-1;
  const focusTarget=hidden || event.type==='keydown'?stage:hideButton;
  focusTarget.focus({preventScroll:true});
 }
 function overlays(){const show=el('cinema-overlay').checked&&!!sim;el('cinema-title').hidden=!show;el('cinema-hud').hidden=!show;}
 function scene(){
  board.replaceChildren();const t=sim.track;
  const points=t.boundaries.flat(),minX=Math.min(...points.map(p=>p[0]))-4,minY=Math.min(...points.map(p=>p[1]))-4,maxX=Math.max(...points.map(p=>p[0]))+4,maxY=Math.max(...points.map(p=>p[1]))+4;
  wide={x:minX,y:minY,w:maxX-minX,h:maxY-minY};view={...wide};
  const defs=svg('defs',{}),pattern=svg('pattern',{id:'cinema-grid',width:1,height:1,patternUnits:'userSpaceOnUse'},defs);svg('path',{d:'M0 1V0H1',fill:'none',stroke:'var(--tl-turquoise)','stroke-width':.045,opacity:.27},pattern);
  const road=t.boundaries.map(p=>'M'+p.map(v=>v.join(',')).join('L')+'Z').join(' ');
  svg('rect',{x:minX-200,y:minY-200,width:wide.w+400,height:wide.h+400,fill:'var(--tl-carbon)'});
  svg('path',{d:road,fill:'var(--tl-border)','fill-rule':'evenodd',stroke:'var(--tl-muted)','stroke-width':.15});
  svg('rect',{x:minX-200,y:minY-200,width:wide.w+400,height:wide.h+400,fill:'url(#cinema-grid)'});
  const gate=RaceAtelier.gateView(t.finish);
  svg('line',{...gate.stripe(),stroke:'var(--tl-carbon)','stroke-width':.52});
  for(const side of [-1,1])svg('line',{...gate.stripe(side*.13),stroke:'var(--tl-white)','stroke-width':.26,'stroke-dasharray':'.26 .26','stroke-dashoffset':side<0?0:.26});
  for(const [a,b] of RaceAtelier.allBarriers(t)){svg('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke:'#ecede5','stroke-width':.36});svg('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke:'var(--tl-red)','stroke-width':.36,'stroke-dasharray':'.5 .5'});}
  trails=sim.room.players.map(p=>{const group=svg('g',{});RaceGarage.trail(group,'',p.color,el('cinema-trail').value,.19);return group;});
  visuals=sim.room.players.map(p=>RaceGarage.car(board,p.equipment.vehicle,p.color));
  poses=sim.room.players.map(p=>({x:p.x,y:p.y,angle:RaceAtelier.gateView(t.start).angle}));
  el('cinema-track-name').textContent=t.name;overlays();paint(0);
 }
 function updateHud(){const rows=sim.standings();leader=rows[0]?.index??0;const hud=el('cinema-hud');hud.replaceChildren();const heading=document.createElement('strong');heading.textContent=mode==='replay'?'REPLAY':sim.room.state==='finished'?'ARRIVÉE':'MANCHE '+sim.room.round;hud.append(heading);for(const row of rows){const d=document.createElement('div');d.style.color=row.player.color;d.textContent=row.rank+'. '+row.player.name+' · '+row.player.laps+'/'+sim.room.lapGoal;hud.append(d);}}
 function paint(dt){
  for(let i=0;i<poses.length;i++){const p=poses[i];visuals[i].setAttribute('transform','translate('+p.x+' '+p.y+') rotate('+p.angle+') scale(.6)');}
  const camera=el('cinema-camera').value,lead=leader,p=poses[lead]??poses[0];
  const follow=camera==='follow'||camera==='auto'&&((mode==='replay'?replayTime:sim.moves*.25)%12)>5;
  let target=wide;if(follow){const w=Math.min(wide.w,28),h=Math.min(wide.h,18);target={x:p.x-w/2,y:p.y-h/2,w,h};}
  const ease=dt?1-Math.exp(-dt/430):1;for(const k of ['x','y','w','h'])view[k]+=(target[k]-view[k])*ease;
  board.setAttribute('viewBox',[view.x,view.y,view.w,view.h].join(' '));
 }
 function setTrail(i,points){const str=points.map(p=>p.join(',')).join(' ');for(const p of trails[i].querySelectorAll('polyline'))p.setAttribute('points',str);}
 function pose(i,a,b,t){const p=poses[i];p.x=a[0]+(b[0]-a[0])*t;p.y=a[1]+(b[1]-a[1])*t;if(a[0]!==b[0]||a[1]!==b[1]){const angle=Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI;p.angle+=((angle-p.angle+540)%360-180)*.22;}}
 // Calculate the next normal AI turn while the current move is animating.
 let worker=null,plannedMove;
 function stopWorker(){
  worker?.terminate();
  worker=null;plannedMove=undefined;
 }
 function requestMove(track){
  if(!worker || sim.room.state!=='racing' || sim.moves>=1200)return;
  const {turn,lapGoal,players}=sim.room;
  const nearbyPlayers=players.map(p=>({x:p.x,y:p.y,vx:p.vx,vy:p.vy,recovery:p.recovery,trail:p.trail.slice(-5)}));
  worker.postMessage({track,room:{turn,lapGoal,players:nearbyPlayers}});
 }
 function startWorker(){
  try{
   const current=new Worker(new URL('./cinema-worker.mjs?v=09177',import.meta.url),{type:'module'});
   worker=current;
   current.onmessage=({data})=>{if(worker===current)plannedMove=data;};
   current.onerror=()=>{if(worker===current)stopWorker();};
   requestMove(sim.track);
  }catch{stopWorker();}
 }
 function start(){
  stopWorker();
  if(frame)cancelAnimationFrame(frame);frame=0;last=null;elapsed=0;hold=0;event=null;paused=false;mode='live';replayTime=0;
  try{sim=createCinema({course:trackPicker.value,design:designs.find(d=>d.id===trackPicker.value),count:Number(el('cinema-count').value),vehicles:vehicleFields.map(f=>f.value),laps:Number(el('cinema-laps').value)});scene();updateHud();startWorker();status.textContent='Course IA en cours · Amateur (Normal).';el('cinema-pause').disabled=false;el('cinema-pause').textContent='Pause';el('cinema-replay').disabled=true;frame=requestAnimationFrame(tick);}catch(e){status.textContent=e.message;mode='idle';}
 }
 function replay(){
  if(!sim||sim.room.state!=='finished')return;
  if(frame)cancelAnimationFrame(frame);last=null;replayTime=0;hold=0;paused=false;mode='replay';replayLength=Math.max(...sim.room.players.map(p=>p.trail.length-1));scene();for(let i=0;i<poses.length;i++){const p=sim.room.players[i].trail[0];poses[i].x=p[0];poses[i].y=p[1];setTrail(i,[p]);}updateHud();status.textContent='Replay de la course simulée.';el('cinema-pause').textContent='Pause';frame=requestAnimationFrame(tick);
 }
 function tick(ts){
  frame=0;if(signal.aborted||!sim)return;
  const dt=last===null?0:Math.min(50,ts-last);last=ts;
  if(!paused){
   const speed=Number(el('cinema-speed').value),duration=240;
   if(mode==='live'){
    if(!event && (!worker || plannedMove!==undefined || sim.room.state==='finished' || sim.moves>=1200)){
     event=sim.step(plannedMove);plannedMove=undefined;elapsed=0;
     if(event)requestMove();
     else{stopWorker();if(sim.room.state==='finished'){mode='hold';hold=0;el('cinema-replay').disabled=false;updateHud();}else{mode='idle';status.textContent='Simulation arrêtée après 1 200 coups. Choisis un autre circuit ou relance.';return;}}}
    if(event){elapsed+=dt*speed;const t=Math.min(1,elapsed/duration);pose(event.i,event.from,event.to,t);const trail=sim.room.players[event.i].trail;setTrail(event.i,[...trail.slice(0,-1),[poses[event.i].x,poses[event.i].y]]);if(t>=1){setTrail(event.i,trail);event=null;updateHud();}}
   }else if(mode==='hold'){hold+=dt;if(hold>1600){replay();return;}}
   else if(mode==='replay'){
    replayTime+=dt*speed/320;for(let i=0;i<poses.length;i++){const path=sim.room.players[i].trail,at=Math.min(path.length-1,replayTime),j=Math.floor(at),a=path[j],b=path[Math.min(j+1,path.length-1)];pose(i,a,b,at-j);setTrail(i,[...path.slice(0,j+1),[poses[i].x,poses[i].y]]);}
    if(replayTime>replayLength+4){if(el('cinema-loop').checked){replay();return;}mode='idle';status.textContent='Replay terminé.';return;}
   }
   paint(dt);
  }
  frame=requestAnimationFrame(tick);
 }
 function pause(){if(!sim||mode==='idle')return;paused=!paused;el('cinema-pause').textContent=paused?'Reprendre':'Pause';}
 el('cinema-start').onclick=start;el('cinema-pause').onclick=pause;el('cinema-replay').onclick=replay;el('cinema-fullscreen').onclick=fullscreen;hideButton.onclick=toggleControls;restoreButton.onclick=toggleControls;el('cinema-overlay').onchange=overlays;
 el('cinema-trail').onchange=()=>{if(sim){for(let i=0;i<trails.length;i++){trails[i].replaceChildren();RaceGarage.trail(trails[i],sim.room.players[i].trail.map(p=>p.join(',')).join(' '),sim.room.players[i].color,el('cinema-trail').value,.19);}}};
 window.addEventListener('keydown',e=>{
  if(e.repeat||e.ctrlKey||e.altKey||e.metaKey)return;
  const key=e.key.toLowerCase();
  const control=e.target?.closest?.('input,select,textarea,button,a');
  if(control && !(key==='h' && (control===hideButton || control===restoreButton)))return;
  if(!['h','f',' '].includes(key))return;
  e.preventDefault();
  if(key==='h')toggleControls(e);
  else if(key==='f')fullscreen();
  else pause();
 });
 signal.addEventListener('abort',()=>{stopWorker();if(document.fullscreenElement===stage)void document.exitFullscreen().catch(()=>{});},{once:true});
 settings.hidden=false;status.textContent='Prêt. Tous les pilotes roulent en difficulté normale (Amateur).';
}