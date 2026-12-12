import {raceLayout} from './race-layout.mjs';
import {seasonCourses,fillCoursePicker,courseFor,standings,colors,inside,options} from './game.mjs';
export async function mount(scope){
const {document,window,signal,setTimeout,clearTimeout,setInterval,clearInterval,requestAnimationFrame,cancelAnimationFrame}=scope;

await RaceProfile.ready;if(signal.aborted)return;
const member=RaceProfile.user;
let pilotPrefs=member?await RaceProfile.request('/api/garage').catch(()=>null):null;if(signal.aborted)return;
const identityKey = key => member ? key+':'+member.id : key;
const byId = id => document.getElementById(id);
const board = byId('board');
const entry = byId('entry');
const game = byId('game');
const message = byId('message');
const primary = byId('primary');
const params=new URL(location.href).searchParams;
const inviteCode=params.get('salle')??'';
const inviteFriend=params.get('inviter')??'';
let deferred=params.get('mode')==='async';
const backURL=()=>deferred?'online.html?mode=async':'index.html';
const goScreen=url=>window.RaceView?RaceView.navigate(url):location.href=url;
if(window.RaceView)RaceView.canLeave=()=>deferred||room?.state!=='racing'||confirm('Quitter la course en cours ?');
const roomInput = byId('room-code');
const colorPicker=byId('pilot-color');for(const [hex,name] of RacePalette){const option=new Option('● '+name,hex);option.style.color=hex;colorPicker.add(option);}colorPicker.style.color=colorPicker.value;colorPicker.onchange=()=>{colorPicker.style.color=colorPicker.value;drawVehiclePreview();};
if(pilotPrefs?.color)colorPicker.value=pilotPrefs.color;else if(!member&&RaceGarage.guestColor())colorPicker.value=RaceGarage.guestColor();colorPicker.style.color=colorPicker.value;
const vehiclePicker=byId('pilot-shape');
RaceGarage.fillVehicleSelect(vehiclePicker,pilotPrefs?.progress.level??1,pilotPrefs?.equipment.vehicle??'circle',!member,pilotPrefs?.unlocks??[]);
function drawVehiclePreview(){RaceGarage.preview(byId('entry-vehicle-preview'),vehiclePicker.value,colorPicker.value);byId('entry-vehicle-name').textContent=RaceGarage.catalogue.vehicle.find(v=>v[0]===vehiclePicker.value)?.[1]||'Marqueur classique';}
vehiclePicker.onchange=drawVehiclePreview;drawVehiclePreview();
const firstColor=()=>member?Boolean(pilotPrefs&&!pilotPrefs.colorConfigured):!RaceGarage.guestColor();
function setupPilotUI(){
 byId('pilot-name-setting').hidden=Boolean(member);
 byId('pilot-color-setting').hidden=!firstColor();
 byId('pilot-shape-setting').hidden=true;
 byId('save-pilot').hidden=true;
 byId('entry-pilot').open=!member&&!localStorage.getItem('cq-name');
 byId('entry-vehicle-name').textContent=RaceGarage.catalogue.vehicle.find(v=>v[0]===vehiclePicker.value)?.[1]||'Marqueur classique';
}
setupPilotUI();
const trackPicker=byId('track');let rotation=await fillCoursePicker(trackPicker);if(signal.aborted)return;
trackPicker.addEventListener('change',()=>render());
const rankedPicker=byId('ranked-mode'),rankedFilter=byId('ranked-filter'),rankedConsent=byId('ranked-consent'),teamPicker=byId('team-mode');
if(['team','relay'].includes(params.get('team')))teamPicker.value=params.get('team');
let previousPublic=byId('public-room').checked;
function updateRankedSettings(){
 const team=teamPicker.value!=='individual';
 rankedPicker.disabled=team;if(team)rankedPicker.value='casual';
 byId('team-mode-help').hidden=!team;byId('team-mode-help').textContent=teamPicker.value==='relay'?'Deux voitures, quatre pilotes. Passage du volant après le premier tour.':'Quatre voitures, deux équipes. Classement cumulé 4 / 3 / 2 / 1 points.';
 byId('lap-goal').disabled=teamPicker.value==='relay';if(teamPicker.value==='relay')byId('lap-goal').value='2';
 byId('series-setting').hidden=deferred||team;if(team)byId('best-of').value='1';
 const ranked=rankedPicker.value==='ranked';
 byId('ranked-help').hidden=!ranked;
 const series=!deferred&&byId('best-of').value==='3';const size=byId('ranked-size');byId('ranked-size-setting').hidden=!ranked||series;size.disabled=series;
 if(ranked&&!byId('public-room').disabled)previousPublic=byId('public-room').checked;
 byId('public-room').disabled=ranked;
 byId('public-room').checked=ranked||previousPublic;
 for(const opt of trackPicker.options){const allowed=opt.value==='r10'||opt.value.startsWith('officiel-');opt.disabled=ranked&&!allowed;}
 if(ranked&&trackPicker.selectedOptions[0]?.disabled){const option=[...trackPicker.options].find(o=>!o.disabled);if(option)trackPicker.value=option.value;}
}
if(params.get('ranked')==='1'&&member){rankedPicker.value='ranked';rankedFilter.value='ranked';}
rankedPicker.onchange=()=>{updateRankedSettings();render();};teamPicker.onchange=()=>{updateRankedSettings();render();};
byId('best-of').addEventListener('change',updateRankedSettings);
byId('public-room').onchange=()=>{previousPublic=byId('public-room').checked;};
rankedFilter.onchange=()=>void listRooms();
byId('ranked-consent-label').hidden=!member;
updateRankedSettings();
roomInput.value = inviteCode.toUpperCase();
byId('name').value = member?.name || localStorage.getItem('cq-name') || '';
byId('name').readOnly=Boolean(member);
byId('account-link').href=RaceProfile.accountLink();
byId('account-link').textContent=member?'Mon compte':'Se connecter ou créer un compte';
byId('online-profile').textContent=member?'Pilote connecté · '+member.name:'Mode invité · Choisis une partie publique ou entre un code.';
entry.querySelector('[value="create"]').hidden=!member;
if (!member) {
  for (const selector of ['#track','#lap-goal','label[for="track"]','label[for="lap-goal"]']) entry.querySelector(selector).hidden=true;
  byId('public-setting').hidden=true;
  roomInput.required=false;byId('tab-create').hidden=true;byId('tab-mine').hidden=true;byId('entry-pilot').open=!byId('name').value;
}

let entryTab=inviteCode||!member?'join':'create';
function switchEntry(tab){entryTab=tab;for(const k of ['create','join','mine']){byId('entry-'+k).hidden=k!==tab;byId('tab-'+k).setAttribute('aria-pressed',String(k===tab));}document.querySelector('.circuit').hidden=tab!=='create';if(tab==='join')void listRooms();if(tab==='mine')void listMine();}
for(const tab of ['create','join','mine'])byId('tab-'+tab).onclick=()=>switchEntry(tab);
function modeUI(){
 byId('online-title').textContent=deferred?'Course en différé':'Course en ligne';
 byId('async-settings').hidden=!deferred||!member;
 byId('my-async').hidden=!deferred||!member;byId('my-direct').hidden=deferred||!member;byId('series-setting').hidden=deferred||teamPicker.value!=='individual';
 byId('online-rule').textContent=deferred?'2 à 4 pilotes · Chaque coup est sauvegardé.':'2 à 4 joueurs · 25 secondes par déplacement';
 if(deferred&&!member){byId('online-profile').textContent='Connecte-toi pour jouer en différé.';entry.querySelector('[value="join"]').hidden=true;byId('public-browser').hidden=true;}
 else {entry.querySelector('[value="join"]').hidden=false;byId('public-browser').hidden=false;}
}
modeUI();
let room = null;
let token = null;
let selected = null;
let zoom = 0;
let pending = false;
let polling = false;
let primaryAction = null;

function notice(text = '') {
  message.textContent = text;
  message.hidden = !text;
}

async function request(path,body,authorization = token) {
  const headers = authorization ? { Authorization:'Bearer '+authorization } : {};
  if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch('/api/rooms'+path,{
    method:body ? 'POST' : 'GET',headers,body:body ? JSON.stringify(body) : undefined,
    signal:globalThis.AbortSignal?.timeout?.(8000),
  });
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data.error);
    error.status = response.status;
    throw error;
  }
  return data;
}

function setRoom(next) {
  if(signal.aborted)return;
  if (next.state==='closed') {
    stopReplay(); announcedRace = null;
    room=null; token=null;
    localStorage.removeItem(identityKey('cq-last'));
    localStorage.removeItem(identityKey('cq-token-'+next.code));
    history.replaceState(null,'',location.pathname);
    render();notice('Le salon a été fermé. Tu peux rejoindre un autre salon.');return;
  }
  if (room?.code === next.code && room.revision > next.revision) return;
  const justFinished = next.state === 'finished' && (room?.state !== 'finished' || room?.raceId !== next.raceId);
  if (next.state !== 'finished') {stopReplay(); announcedRace = null;}
  if (room?.revision !== next.revision) selected = null;
  if (room?.state !== next.state || room?.turn !== next.turn || room?.round !== next.round) camera = null;
  if (room?.state !== 'racing' && next.state === 'racing') {pinchSize=null;zoom=matchMedia('(max-width: 680px)').matches ? 3 : 0;}
  if(room?.code!==next.code)inviteLoaded=false;
  room = next;
  deferred=Boolean(next.deferred);modeUI();
  lastChoicePress = null;
  room.doubleConfirm = byId('double-confirm').checked;
  render();
  if (justFinished) playFinishedReplay();
}

function remember(data) {
  if(signal.aborted)return;
  token = data.token;
  const code = data.room.code;
  if(!data.room.deferred)localStorage.setItem(identityKey('cq-last'),code);
  localStorage.setItem(identityKey('cq-token-'+code),token);
  const url = new URL(location.href);
  url.searchParams.set('salle',code);if(data.room.deferred)url.searchParams.set('mode','async');
  history.replaceState(null,'',url);
  setRoom(data.room);
  const assigned=data.room.players[data.room.you]?.color;if(assigned&&assigned!==colorPicker.value){colorPicker.value=assigned;colorPicker.style.color=assigned;notice('Couleur déjà prise : couleur disponible attribuée automatiquement.');}
}

async function refresh() {
  if (!room || pending || polling || document.hidden) return;
  const code = room.code;
  const activeToken = token;
  polling = true;
  try {
    const result = await request('/'+code,undefined,activeToken);
    if (room?.code === code && token === activeToken && result.room.revision > room.revision) setRoom(result.room);
    if (message.dataset.connection) {
      delete message.dataset.connection;
      notice();
    }
  } catch (error) {
    if (room?.code === code && token === activeToken && !message.dataset.connection) {
      message.dataset.connection = 'true';
      notice('Synchronisation interrompue. Nouvelle tentative en cours.');
    }
  } finally {
    polling = false;
  }
}

async function busy(operation) {
  if (pending) return;
  pending = true;
  notice();
  render();
  try {
    await operation();
  } catch (error) {
    notice(error.status ? error.message : 'Connexion impossible. Réessaie dans un instant.');
  } finally {
    pending = false;
    if(!signal.aborted)render();
  }
}

let browsing=false;
async function listRooms(){
  if(room||browsing||document.hidden||(deferred&&!member))return;
  browsing=true;
  const list=byId('public-rooms'),status=byId('public-status');
  try{
    const data=await request(deferred?'?mode=async':'',undefined,null);
    if(room||signal.aborted)return;
    const existing=new Map([...list.children].map(node=>[node.dataset.code,node]));
    for(const r of data.rooms.filter(r=>(member||!r.ranked&&!r.teamMode)&&(rankedFilter.value==='all'||(rankedFilter.value==='ranked')===Boolean(r.ranked)))){
      let row=existing.get(r.code);
      if(!row){
        row=document.createElement('div');row.className='public-room-row';row.dataset.code=r.code;
        const info=document.createElement('div'),title=document.createElement('strong'),meta=document.createElement('small'),join=document.createElement('button');
        info.append(title,meta);join.type='button';join.textContent='Rejoindre';row.append(info,join);
        join.onclick=()=>{if(r.ranked&&!confirm('Rejoindre cette course classée ? Ton Elo peut augmenter ou diminuer.'))return;rankedConsent.checked=Boolean(r.ranked);roomInput.value=r.code;entry.requestSubmit(entry.querySelector('[value="join"]'));};
        list.append(row);
      }
      existing.delete(r.code);
      row.querySelector('strong').textContent=r.circuit+' · '+r.host;
      row.querySelector('small').textContent=(r.teamMode==='relay'?'Relais · ':r.teamMode==='team'?'2 contre 2 · ':'')+(r.ranked?'Classée · ':'Amicale · ')+r.players+'/'+r.capacity+' pilotes · '+(r.bestOf===3?'Meilleur des 3 · ':'')+r.lapGoal+' tour'+(r.lapGoal>1?'s':'')+(deferred?' · '+r.turnHours+' h/coup':'');
      row.querySelector('button').disabled=pending;
    }
    for(const node of existing.values())node.remove();
    status.textContent=data.rooms.length?'Choisis un salon pour rejoindre la course.':'Aucune partie ouverte pour le moment.';
  }catch{status.textContent='Liste indisponible. Réessaie.';}finally{browsing=false;}
}
byId('refresh-rooms').onclick=()=>{void listRooms();void listMine();};
setInterval(listRooms,5000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)listRooms();});
let mineBusy=false;
async function listMine(){
 if(!deferred||!member||room||mineBusy||document.hidden)return;
 mineBusy=true;const list=byId('my-async-list'),status=byId('my-async-status');
 try{
   const data=await request('/mine',undefined,null);if(signal.aborted||room)return;
   list.replaceChildren();
   const sorted=data.rooms.sort((a,b)=>Number(b.yourTurn)-Number(a.yourTurn));
   for(const r of sorted){
     const row=document.createElement('div');row.className='public-room-row'+(r.yourTurn?' async-your-turn':'');
     const info=document.createElement('div'),title=document.createElement('strong'),meta=document.createElement('small'),open=document.createElement('button');
     title.textContent=r.circuit+' · '+(r.teamMode==='relay'?'Relais · ':r.teamMode==='team'?'2 contre 2 · ':'')+(r.ranked?'Classée · ':'Amicale · ')+r.code;
     const state=r.forfeit?'Forfait':r.state==='finished'?'Terminée':r.state==='lobby'?'En attente de joueurs':r.yourTurn?'À TON TOUR':'Au tour de '+r.activeName;
     meta.textContent=state+' · '+r.players+' pilotes · '+(r.state==='racing'?'Manche '+r.round+' · '+new Date(r.deadline).toLocaleString(globalThis.RaceLang?.formatLocale??'fr-BE') :r.turnHours+' h/coup');
     open.type='button';open.textContent=r.yourTurn?'Jouer mon coup':'Ouvrir';
     open.onclick=()=>busy(async()=>{const data=await request('/'+r.code,undefined,null);remember(data);});
     info.append(title,meta);row.append(info,open);list.append(row);
   }
   status.textContent=sorted.length?'Retrouve tes parties sur tous tes appareils.':'Aucune partie en différé.';
 }catch{status.textContent='Impossible de charger tes courses.';}finally{mineBusy=false;}
}
byId('my-async-refresh').onclick=listMine;
setInterval(listMine,15000);
let lastChoicePress=null;
function svg(tag, attrs, parent = board) {
  const node = document.createElementNS('http://www.w3.org/2000/svg',tag);
  for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
  parent.append(node);
  return node;
}

const zoomSizes = [null,[30,24],[20,18],[14,16],[10,10]];
let camera = null;
let pinchSize = null;

const setRaceLayout=raceLayout(scope,board,render);
byId('double-confirm').addEventListener('change',()=>{if(room)room.doubleConfirm=byId('double-confirm').checked;});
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
  const x = width>=field.width?field.x+(field.width-width)/2:Math.max(field.x,Math.min(field.x+field.width-width,center.x-width/2));
  const y = height>=field.height?field.y+(field.height-height)/2:Math.max(field.y,Math.min(field.y+field.height-height,center.y-height/2));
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
    pinchSize = scale;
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
  svg('path',{d:'M 0 1 V 0 H 1',fill:'none',stroke:'var(--tl-turquoise)','stroke-width':.065,opacity:.35},grid);
  const grass = svg('pattern',{id:prefix+'grass',width:4,height:4,patternUnits:'userSpaceOnUse',patternTransform:'rotate(35)'},defs);
  svg('rect',{width:4,height:4,fill:'var(--tl-carbon)'},grass);
  svg('rect',{width:2,height:4,fill:'var(--tl-surface)'},grass);
  const outline = boundaries.map(points => trackPath(points)+' Z').join(' ');
  const clip = svg('clipPath',{id:prefix+'asphalt-clip'},defs);
  svg('path',{d:outline,'clip-rule':'evenodd'},clip);
  svg('rect',{...field,fill:`url(#${prefix}grass)`},target);
  const rail = {d:outline,fill:'none','stroke-linejoin':'round'};
  svg('path',{...rail,stroke:'var(--tl-carbon)','stroke-width':.9},target);
  svg('path',{...rail,stroke:'#65737a','stroke-width':.58},target);
  svg('path',{...rail,stroke:'var(--tl-muted)','stroke-width':.37},target);
  svg('path',{...rail,stroke:'var(--tl-border)','stroke-width':.61,'stroke-dasharray':'.11 1.35'},target);
  svg('path',{d:outline,fill:'var(--tl-border)','fill-rule':'evenodd'},target);
  svg('rect',{...field,fill:`url(#${prefix}grid)`},target);
  svg('path',{...rail,stroke:'var(--tl-muted)','stroke-width':.10},target);
  for(const [a,b] of RaceAtelier.allBarriers(course)){(svg('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke:'var(--tl-carbon)','stroke-width':.62,'stroke-linecap':'round'},target),svg('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke:'var(--tl-white)','stroke-width':.44,'stroke-linecap':'butt'},target),svg('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke:'var(--tl-red)','stroke-width':.44,'stroke-dasharray':'.48 .48','stroke-linecap':'butt'},target));}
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

function pilotColor(index){const p=room?.players?.[index];return room?.teamMode==='relay'&&room.relayCars?room.relayCars[p?.team]?.color||p?.color||colors[index]:p?.color||colors[index];}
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
  byId('circuit-title').textContent=course.name ?? 'Hightland';
  const {width,height,start,finish,grid:startingPositions} = course;
  if (zoom && active) {
    const bounds=board.getBoundingClientRect();
    const scale=pinchSize || Math.max(1,Math.min(window.innerWidth,window.innerHeight)/zoomSizes[zoom][0]);
    const viewWidth=Math.max(1,bounds.width/scale), viewHeight=Math.max(1,bounds.height/scale);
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
        svg('line',{...view.stripe(side*.13),stroke:'var(--tl-white)','stroke-width':.26,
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
    if(driver.relayInactive)return;
    const trail = driver.trail.slice(driver.lapTrailStart ?? 0);
    const visibleLine = driver.lapOrigin ? [driver.lapOrigin,...trail] : trail;
    RaceGarage.trail(board,visibleLine.map(point=>point.join(',')).join(' '),pilotColor(index),driver.equipment?.trail??'classic');
    for (const [x,y] of trail.slice(0,-1)) {
      svg('path',{ d:`M ${x-.12} ${y-.12} l .24 .24 m -.24 0 l .24 -.24`, stroke:pilotColor(index),'stroke-width':.07 });
    }
  });
  drivers.forEach((driver,index) => {
    if(driver.forfeit||driver.relayInactive||driver.teamEliminated)return;
    pilotMarker(room?.relayCars?{...driver,equipment:room.relayCars[driver.team].equipment,shape:room.relayCars[driver.team].shape}:driver,index,active);
  });
  if (active && selected && choices.some(m=>!m.blocked && m.x===selected.x && m.y===selected.y)) {
    if(room.you===room.turn && room.players[room.you]?.moveHelp)RaceAtelier.drawNextMoves(svg,room,selected,options,inside,courseFor(room));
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
    svg('circle',{class:'choice-ring',r:choice.center ? .42 : .34,fill:'var(--tl-carbon)','fill-opacity':.28,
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
    if(player.relayInactive||player.teamEliminated)return;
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
    room.replay.length === room.players.filter(p=>!p.relayInactive).reduce((total,player) => total+player.trail.length-1,0);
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
  replayRun.controls?.forEach(node=>node.remove());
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
  const start=performance.now(),palette=['#f5bf63','#a6f2d7','var(--tl-white)','var(--tl-turquoise)'];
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
  if(race.byForfeit){
    const retry=document.createElement('button');retry.type='button';retry.className='finish-continue';
    retry.textContent='Rejouer maintenant';
    retry.onclick=()=>{stopReplay();rematchVote('restart');byId('rematch-panel').scrollIntoView({block:'center'});};
    overlay.append(retry);
  }
  const valid=()=>overlay.isConnected&&finishSequence===seq&&room?.state==='finished'&&(room.raceId??room.code)===(race.raceId??race.code);
  const zeroForfeit=Boolean((race.byForfeit && (race.forfeitProgress??0)<.5) || (race.players[race.you]?.forfeit));
  (zeroForfeit?Promise.resolve():RaceReward.flag(content,valid)).then(()=>{
    if (!valid()) {if(finishSequence===seq)cancelFinishSequence();return;}
    const winners=race.winners||[];
    const perspective=race.you;
    const tied=race.teamMode?Boolean(race.teamResult?.draw):winners.length>1;
    const outcome=!winners.length?'draw':perspective===null?(tied?'draw':'win'):!winners.includes(perspective)?'loss':tied?'draw':'win';
    globalThis.RaceAudio?.result(outcome);
    overlay.dataset.outcome=outcome;
    RaceReward.recap(content,race,standings(race),perspective);
    if(race.teamMode){const line=document.createElement('p');line.className='elo-finish';const result=race.teamResult;line.textContent=(result?.winner==null?(result?.draw?'Égalité des équipes':'Aucun vainqueur'):'Équipe '+(result.winner===0?'A':'B')+' victorieuse')+(result?.score?' · '+result.score.join(' — '):'');content.append(line);}
    if(race.ranked){const line=document.createElement('p');line.className='elo-finish';const change=race.ratingResult?.changes[race.you];if(change){line.textContent=(race.players.length>2&&change.place?'Place '+change.place+'/'+race.players.length+' · ':'')+'ELO · '+change.before+' → '+change.after+' ('+(change.delta>0?'+':'')+change.delta+')';line.classList.add(change.delta>0?'elo-positive':change.delta<0?'elo-negative':'elo-neutral');}else line.textContent=race.series&&!race.series.complete?'Match classé · Elo attribué à la fin de la série':'Match classé · Résultat Elo indisponible';content.append(line);}
    if(race.series){const score=document.createElement('p');score.className='series-score';score.textContent=(race.series.complete?'Série terminée':'Meilleur des 3')+' · '+race.players.map((p,i)=>p.name+' '+race.series.score[i]).join(' — ');content.append(score);}
    if(outcome==='win')finishCelebration(overlay,reduced);
    seq.timer=setTimeout(()=>{
      if(!valid())return;
      const finish=()=>{if(!valid())return;cancelFinishSequence();if(replayAvailable())startReplay();};
      const next=document.createElement('button');next.type='button';next.className='finish-continue';next.textContent=replayAvailable()?'Continuer vers le replay':'Fermer le résumé';next.onclick=finish;content.append(next);
      overlay.addEventListener('click',event=>{if(!event.target.closest('button,a,input'))finish();});
      if(zeroForfeit){const xp=document.createElement('p');xp.textContent='+0 XP';content.prepend(xp);seq.timer=setTimeout(finish,1000);return;}
      RaceReward.show(content,race,true,valid,{}).then(shown=>{
        if(!valid())return;
        if(shown==='zero'){seq.timer=setTimeout(finish,1000);return;}
        content.append(next);next.disabled=false;next.focus({preventScroll:true});
        if(room?.players.filter(p=>!p.forfeit).length>=2&&!room.players[room.you]?.forfeit){const social=document.createElement('button');social.type='button';social.className='secondary';social.textContent=room?.series&&!room.series.complete?'Préparer la prochaine course':'Voir les options de revanche';social.onclick=()=>{cancelFinishSequence();byId('rematch-panel').scrollIntoView({block:'center'});};content.append(social);}
      }).catch(error=>{
        if(!valid())return;
        console.error('Récompense:',error);
        const msg=document.createElement('p');msg.textContent='XP en attente de synchronisation.';content.append(msg,next);next.disabled=false;next.focus({preventScroll:true});
      });
    },zeroForfeit?0:1800);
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
  svg('line',{...finishLine,stroke:'var(--tl-white)','stroke-width':.38,'stroke-dasharray':'.30 .23'},scene);
  const indexes=room.players.flatMap((p,i)=>p.relayInactive?[]:[i]);
  const players=indexes.map(i=>room.relayCars?.[room.players[i].team]??room.players[i]);
  const cars = players.map((player,index) => player.equipment?.vehicle&&!RaceGarage.isShape(player.equipment.vehicle)?RaceGarage.car(scene,player.equipment.vehicle,pilotColor(indexes[index])):drawFormulaCar(scene,pilotColor(indexes[index])));
  const paths = players.map(player => makeReplayPath(player.trail));
  const moves = Math.max(...paths.map(path => path.moves));
  const duration = Math.max(1400,Math.min(16000,moves*235));
  const start = courseFor(room).start;
  const headings = players.map(() => RaceAtelier.gateView(start).angle);
  const run = {frame:0,paused:false,last:null,elapsed:0,tick:null};
  replayRun = run;
  const cockpit=document.createElement('section');cockpit.className='replay-summary';
  const heading=document.createElement('strong');heading.textContent=byId('status').textContent;
  const buttons=document.createElement('div');
  function action(label,fn){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;buttons.append(b);}
  action('Rejouer',()=>{stopReplay();byId('rematch-panel').hidden?goScreen(deferred?'online.html?mode=async':'online.html'):rematchVote('restart');});
  action('Revoir le replay',()=>{stopReplay();startReplay();});
  action('Fermer',stopReplay);
  const order=document.createElement('p');
  order.textContent=standings(room).map(row=>row.rank+'. '+row.player.name+(row.player.forfeit?' (forfait)':'')).join(' · ');
  action('Pause',()=>{if(run.elapsed<duration+1300){byId('replay-pause').click();buttons.lastChild.textContent=run.paused?'Reprendre':'Pause';}});
  cockpit.append(heading,order,buttons);scene.parentNode.append(cockpit);
  const reveal=document.createElement('button');reveal.type='button';reveal.className='replay-reveal';reveal.textContent='Résumé';scene.parentNode.append(reveal);
  cockpit.hidden=true;reveal.onclick=()=>{cockpit.hidden=!cockpit.hidden;};
  run.controls=[cockpit,reveal];

  function positionCar(path,index,time) {
    const {x,y,heading} = path.pose(time,headings[index]);
    headings[index] = heading;
    cars[index].setAttribute('transform',`translate(${x} ${y}) rotate(${heading}) scale(1.55)`);
    const dot = byId('map-car-'+indexes[index]);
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
      cockpit.hidden=false;
    } else {
      run.frame = requestAnimationFrame(run.tick);
    }
  };
  updateReplayControls();
  run.frame = requestAnimationFrame(timestamp => {
    if(replayRun!==run)return;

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

function render() {
  byId('forfeit').hidden=room?.state!=='racing'||room.players[room.you]?.forfeit||room.players[room.you]?.teamEliminated;
  if(room&&!room.deferred)recordRace(room,'En direct',[room.you]);
  entry.hidden = Boolean(room);
  document.querySelector('.circuit').hidden=!room&&entryTab!=='create';
  game.hidden = !room;
  const racing = room?.state === 'racing';
  document.querySelector('.shell').classList.toggle('playing',racing);
  setRaceLayout(racing);
  layoutRaceControls(racing);
  for (const button of entry.querySelectorAll('button')) button.disabled = pending;
  byId('resume-direct').disabled=pending||!localStorage.getItem(identityKey('cq-last'));
  byId('save-pilot').disabled=pending||!pilotPrefs;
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
  updateClock();
  if (!room){byId('team-room-status').hidden=true;byId('series-score').hidden=true;byId('ranked-room-status').hidden=true;return;}
  byId('display-code').textContent = room.code;
  const teamStatus=byId('team-room-status');teamStatus.hidden=!room.teamMode;teamStatus.textContent=room.teamMode?(room.teamMode==='relay'?'Relais':'2 contre 2')+' · Équipe '+(room.players[room.you]?.team===0?'A':'B')+(room.teamResult?.score?' · '+room.teamResult.score.join(' — '):''):'';
  const ratedStatus=byId('ranked-room-status');ratedStatus.hidden=false;ratedStatus.textContent=room.ranked?'◆ Course classée · Elo': 'Partie amicale · sans Elo';if(room.ranked&&room.ratingResult){const delta=room.ratingResult.changes[room.you]?.delta??0;ratedStatus.textContent+=' · '+(delta>0?'+':'')+delta+' Elo';}
  const inv=byId('invite-friends');
  inv.hidden=!(member&&!room.ranked&&room.state==='lobby'&&room.players.length<(room.series?2:4)&&(!room.teamMode||room.players.filter(p=>p.team===room.players[room.you]?.team).length<2));
  if(!inv.hidden)void loadInviteFriends();
  renderRematch();
  const score=byId('series-score');score.hidden=!room.series;if(room.series){const series=room.series;score.textContent=(series.complete?(series.winner===null?'Série nulle':room.players[series.winner]?.name+' remporte la série'):'Course '+Math.min(3,series.played+(room.state==='finished'?0:1))+'/3')+' · '+room.players.map((p,i)=>p.name+' '+series.score[i]).join(' — ');}
  const lobby = byId('lobby-heading');
  if (lobby) lobby.hidden = room.state !== 'lobby';
  byId('async-leave-lobby').hidden=!deferred||room.state!=='lobby';
  byId('leave').hidden = room.state === 'racing'&&!deferred;
  byId('leave').textContent=deferred?'Mes courses en différé':'Retour au menu';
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
    name.textContent = (room.teamMode?'['+(player.team===0?'A':'B')+'] ':'')+player.name+(player.faction&&room.state!=='racing'?' · '+({apex:'Apex',inferno:'Inferno',vortex:'Vortex',phantom:'Phantom'}[player.faction]||''):'')+(player.relayInactive&&room.state==='racing'?(player.relayDone?' · Relais transmis':' · Relais en attente'):'')+(player.forfeit?' · Forfait':(player.exits??(player.hadExit?1:0))>=3?' · Déclassé':'');
    name.title=name.textContent;
    const speed = document.createElement('span');
    speed.textContent = room.state === 'lobby' ? (index === room.host ? 'Hôte' : player.member?'Pilote':'Invité') :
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
    `${room.players[lastLap.index].name} boucle le tour ${lastLap.laps}/${room.lapGoal}.` : '';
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
    status.textContent = room.players.length+' joueur'+(room.players.length === 1 ? '' : 's')+' sur '+(room.teamMode?4:room.series?2:room.ranked?(room.rankedSize??2):4);
    hint.textContent = room.teamMode?'Deux pilotes par équipe · départ à quatre.':room.you === room.host ? 'Envoie le lien à tes adversaires. Dès qu’une personne a rejoint, tu peux lancer la course.' : 'En attente du départ.';
    if (room.you === room.host) showButton('Lancer la course','start',room.players.length < (room.teamMode?4:room.ranked?(room.series?2:room.rankedSize??2):2));
  } else if (room.state === 'finished') {
    const names = room.winners.map(index => room.players[index].name).join(' et ');
    status.textContent = room.teamMode?(room.teamResult?.winner==null?'Égalité des équipes':'Équipe '+(room.teamResult.winner===0?'A':'B')+' remporte la course') : room.winners.length > 1 ? 'Égalité · '+names : names+' remporte la course';
    const distance = Math.round((room.players[room.winners[0]]?.finish??0)*100)/100;
    if(!room.winners.length)status.textContent='Course terminée · Aucun vainqueur classé';
    hint.textContent = !room.winners.length?'Tous les pilotes restants sont déclassés.':room.byForfeit?'Victoire par forfait · '+(Math.round((room.forfeitProgress??0)*100))+' % parcourus.':`Manche ${room.round} · ${distance} ${distance === 1 ? 'case' : 'cases'} après la ligne.`;
    // La revanche se décide dans le panneau dédié, pas via un redémarrage forcé.
  } else {
    status.textContent = 'Au tour de '+active.name;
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



entry.addEventListener('submit',event => {
  event.preventDefault();
  const name = byId('name').value.trim();
  if(deferred&&!member){notice('Connecte-toi pour jouer en différé.');return;}
  if (!name) { byId('entry-pilot').open=true;byId('name').focus();notice('Entre ton pseudo.'); return; }
  const joining = !member || event.submitter?.value === 'join' || entryTab==='join';
  const code = roomInput.value.trim().toUpperCase();
  if (joining && !/^[A-Z2-9]{6}$/.test(code)) { notice('Entre le code à 6 caractères.'); return; }
  busy(async () => {
    if(!joining){const chosen=trackPicker.value;rotation=await fillCoursePicker(trackPicker);updateRankedSettings();render();if(!rotation.active.includes(chosen))throw Error(rotation.active.length?'La rotation a changé. Choisis ton circuit.':'Catalogue indisponible. Réessaie.');}
    if(member&&firstColor()){pilotPrefs=await RaceProfile.request('/api/garage',{action:'color',color:colorPicker.value});byId('pilot-color-setting').hidden=true;}
    else if(!member&&firstColor()){RaceGarage.saveGuestColor(colorPicker.value);byId('pilot-color-setting').hidden=true;}
    const key = joining ? localStorage.getItem(identityKey('cq-token-'+code)) : null;
    const data = await request(joining ? '/'+code+'/join' : '',{name,moveHelp:byId('move-help').checked,course:trackPicker.value,design:RaceAtelier.list().find(d=>d.id===trackPicker.value),lapGoal:Number(byId('lap-goal').value),publicRoom:byId('public-room').checked,deferred,turnHours:Number(byId('turn-hours').value),shape:RaceGarage.isShape(vehiclePicker.value)?vehiclePicker.value:'circle',...(member?{vehicle:vehiclePicker.value}:{}),color:colorPicker.value,bestOf:Number(byId('best-of').value),teamMode:teamPicker.value,ranked:rankedPicker.value==='ranked',rankedSize:Number(byId('ranked-size').value),rankedConsent:rankedConsent.checked},key);
    if(!member)localStorage.setItem('cq-name',name);
    remember(data);
  });
});

let inviteLoaded=false,inviteLoading=false;
async function loadInviteFriends(){
  if(inviteLoaded||inviteLoading||!member)return;
  inviteLoading=true;
  try{const data=await RaceProfile.request('/api/friends');if(signal.aborted)return;
    const select=byId('invite-friend');const names=new Set(data.friends);if(room?.teamMode){const f=await RaceProfile.request('/api/factions');for(const p of f.members)if(p.faction===f.me||p.looking===(room.deferred?'async':'direct'))names.add(p.name);}if(signal.aborted)return;select.replaceChildren(new Option('Choisir un pilote',''),...[...names].map(n=>new Option(n,n)));
    if(names.has(inviteFriend))select.value=inviteFriend;
    inviteLoaded=true;
  }catch(e){if(!signal.aborted)byId('invite-feedback').textContent=e.message;}finally{inviteLoading=false;}
}
byId('invite-send').onclick=async()=>{
  const name=byId('invite-friend').value,code=room?.code;if(!name||!code)return;
  const btn=byId('invite-send');btn.disabled=true;
  try{const data=await RaceProfile.request('/api/invitations',{action:'send',name,code});if(!signal.aborted)byId('invite-feedback').textContent=data.message;}catch(e){if(!signal.aborted)byId('invite-feedback').textContent=e.message;}finally{btn.disabled=false;}
};
function renderRematch(){
 const panel=byId('rematch-panel'),yes=byId('rematch-yes'),no=byId('rematch-no'),status=byId('rematch-status');
 panel.hidden=!(room?.state==='finished'&&(room.byForfeit||(!room.players[room.you]?.forfeit&&room.players.filter(p=>!p.forfeit).length>=2)));
 if(!room?.byForfeit&&(room?.ranked&&!room.series||room?.teamMode)&&room.players.some(p=>p.forfeit))panel.hidden=true;
 if(panel.hidden)return;
 if(room.series&&!room.series.complete){const series=room.series;status.textContent='Série en cours · '+series.ready.length+'/2 pilotes prêts';yes.textContent='Prêt pour la prochaine course';yes.disabled=pending||series.ready.includes(room.you);no.hidden=false;no.textContent='Abandonner la série';no.disabled=pending;return;}
 no.textContent='Refuser';
 const proposal=room.rematch,accepted=proposal?.accepted||[],total=room.byForfeit?room.players.length:room.players.filter(p=>!p.forfeit).length;
 status.textContent=proposal?.declined!==undefined?'Revanche refusée par '+room.players[proposal.declined]?.name+'.':proposal?room.players[proposal.proposer]?.name+' propose une revanche · '+accepted.length+'/'+total+' prêts.':'Même circuit, mêmes réglages. Tous les pilotes doivent accepter.';
 yes.textContent=proposal?'Accepter la revanche':'Proposer une revanche';
 yes.disabled=pending||accepted.includes(room.you)||proposal?.declined!==undefined;
 no.hidden=!proposal||proposal.declined!==undefined||accepted.includes(room.you);
 no.disabled=pending;
}
function rematchVote(action){
 if(room?.state!=='finished')return;
 busy(async()=>{const result=await request('/'+room.code+'/'+action,{revision:room.revision});setRoom(result.room);});
}
byId('rematch-yes').onclick=()=>rematchVote('restart');
byId('rematch-no').onclick=()=>{if(room?.series&&!room.series.complete&&!confirm('Abandonner la série ?'))return;rematchVote('rematch-decline');};
function submitAction() {
  if (!room || !primaryAction) return;
  const action = primaryAction;
  const move = selected;
  busy(async () => {
    const result = await request('/'+room.code+'/'+action,{revision:room.revision,
      ...(action==='move' ? {x:move?.x ?? null,y:move?.y ?? null} : {})});
    setRoom(result.room);
  });
}
primary.addEventListener('click',submitAction);
function confirmMove() { if(primaryAction === 'move') submitAction(); }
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
byId('invite').addEventListener('click',async () => {
  const url = new URL(location.href);
  url.searchParams.set('salle',room.code);
  try {
    await navigator.clipboard.writeText(window.RaceView?RaceView.publicURL(url.href):url.href);
    notice('Lien d’invitation copié.');
  } catch {
    notice('Lien d’invitation · '+(window.RaceView?RaceView.publicURL(url.href):url.href));
  }
});
async function exitRoom(event){
  const explicitForfeit=event?.currentTarget?.id==='forfeit';
  event?.preventDefault();
  if(!room){goScreen('index.html');return;}
  if(pending)return;
  if(deferred&&event?.currentTarget?.id!=='forfeit'&&event?.currentTarget?.id!=='async-leave-lobby'){stopReplay();goScreen(backURL());return;}
  if(room.state==='racing' && !confirm('Quitter cette course et déclarer forfait ?'))return;
  if(room.state==='finished'&&room.series&&!room.series.complete&&!confirm('Quitter et abandonner la série ?'))return;
  if(room.state==='racing'||room.state==='lobby'||room.state==='finished'&&room.series&&!room.series.complete){
    pending=true;try{const data=await request('/'+room.code+'/leave',{revision:room.revision});if(room.state==='racing'&&!deferred)recordRace(data.room,'En direct',[room.you]);
      if(explicitForfeit && data.room.state==='finished'){setRoom(data.room);return;}}catch(error){notice(error.message);return;}finally{pending=false;render();}
  }
  if (pending) return;
  stopReplay();
  roomInput.value = room.code;
  room = null;
  token = null;
  selected = null;
  camera = null;
  zoom = 0;
  localStorage.removeItem(identityKey('cq-last'));
  history.replaceState(null,'',location.pathname);
  notice();
  goScreen(explicitForfeit?(deferred?'online.html?mode=async':'online.html'):backURL());
}
for(const id of ['leave','forfeit','home','async-leave-lobby'])byId(id).onclick=exitRoom;
document.querySelector('.mast a').onclick=exitRoom;

setInterval(async()=>{if(room||pending||signal.aborted||rotation.nextChange&&Date.now()<rotation.nextChange)return;rotation=await fillCoursePicker(trackPicker);if(!signal.aborted&&!room){updateRankedSettings();render();}},30000);
render();
switchEntry(entryTab);
const lastDirect=localStorage.getItem(identityKey('cq-last'));
byId('resume-direct').disabled=!lastDirect;byId('resume-direct').onclick=()=>{if(lastDirect)goScreen('online.html?salle='+encodeURIComponent(lastDirect));};
const resumeCode = inviteCode;
const resumeToken = resumeCode && localStorage.getItem(identityKey('cq-token-'+resumeCode));
if (resumeToken||(resumeCode&&member)) busy(async () => {
  try{const data = await request('/'+resumeCode,undefined,resumeToken);remember({...data,token:data.token||resumeToken});}catch(error){if(error.status===403){switchEntry('join');notice('Rejoins ce salon avec son code.');return;}throw error;}
});
setInterval(refresh,1400);
listRooms();listMine();
document.addEventListener('visibilitychange',() => { if (!document.hidden) refresh(); });

function updateClock() {
  const clock=byId('clock');
  clock.hidden=room?.state!=='racing';
  if(!clock.hidden){const seconds=Math.max(0,Math.ceil((room.deadline-Date.now())/1000));clock.textContent=room.deferred?Math.floor(seconds/3600)+' h '+Math.floor(seconds%3600/60)+' min '+seconds%60+' s':seconds+' s';}
}
setInterval(updateClock,250);

}

