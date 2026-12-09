import {lessons,createPractice,trainingCourse,practiceOptions,practiceMove,practiceProgress,speed,turningStep} from './tutorial-core.mjs?v=09176';
import {inside} from './game.mjs';
export async function mount(scope){
 const {document,signal}=scope,el=id=>document.getElementById(id);
 let stage=0,practice=null,selected=null,explaining=true;
 // Progress is local; no account, rewards, XP or Elo requests are made.
 const svg=(parent,tag,attrs={},text)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=text;parent.append(n);return n;};
 function grid(board,id,box){
  board.replaceChildren();board.setAttribute('viewBox',box.join(' '));const defs=svg(board,'defs'),pat=svg(defs,'pattern',{id,width:1,height:1,patternUnits:'userSpaceOnUse'});svg(pat,'path',{d:'M0 1V0H1',stroke:'var(--tl-turquoise)','stroke-width':.025,fill:'none'});
  svg(board,'rect',{x:box[0],y:box[1],width:box[2],height:box[3],fill:'var(--tl-surface)'});
  return 'url(#'+id+')';
 }
 function arrow(board,x,y,dx,dy,color='var(--tl-turquoise)'){
  const len=Math.hypot(dx,dy)||1,ux=dx/len,uy=dy/len;
  svg(board,'path',{d:'M'+x+' '+y+'l'+dx+' '+dy+'m'+(-ux*.35-uy*.25)+' '+(-uy*.35+ux*.25)+'l'+(ux*.35+uy*.25)+' '+(uy*.35-ux*.25)+'l'+(-ux*.35+uy*.25)+' '+(-uy*.35-ux*.25),stroke:color,'stroke-width':.12,fill:'none','stroke-linecap':'round','stroke-linejoin':'round'});
 }
 function road(board,course,box,strip){
  if(strip){svg(board,'rect',{x:box[0],y:-2,width:box[2],height:4,fill:'var(--tl-border)',stroke:'var(--tl-muted)','stroke-width':.08});}
  else {const d=course.boundaries.map(r=>'M'+r.map(p=>p.join(',')).join('L')+'Z').join(' ');svg(board,'path',{d,fill:'var(--tl-border)','fill-rule':'evenodd',stroke:'var(--tl-muted)','stroke-width':.08});}
 }
 function checkered(board){
  for(let i=0;i<10;i++)for(let j=0;j<2;j++)svg(board,'rect',{x:16.5+j*.5,y:15+i*.5,width:.5,height:.5,fill:(i+j)%2?'var(--tl-carbon)':'var(--tl-white)'});
 }
 function diagram(){
  const b=el('diagram'),box=stage===3?[-3,-4,7,5]:[-2,-4,18,8],fill=grid(b,'tuto-demo-grid',box);
  if(stage===6){const t=trainingCourse(6,{x:0,y:0});b.setAttribute('viewBox','0 0 34 22');road(b,t,[0,0,34,22],false);checkered(b);arrow(b,15,17,-4,0);arrow(b,5,13,0,-4);arrow(b,17,5,4,0);arrow(b,29,9,0,4);return;}
  if(stage>=4)road(b,null,box,true);
  svg(b,'rect',{x:box[0],y:box[1],width:box[2],height:box[3],fill});
  if(stage===3){
   arrow(b,-2,0,1.8,0,'#64e2c3');
   svg(b,'circle',{cx:0,cy:0,r:.14,fill:'#64e2c3'});
   arrow(b,0,0,1,-1);arrow(b,1,-1,0,-1);arrow(b,1,-2,0,-1);
   return;
  }
  const p={x:2,y:stage===5?2:0},v=stage===0?0:stage===1?2:stage===2?6:1;
  svg(b,'circle',{cx:p.x,cy:p.y,r:.27,fill:'#64e2c3'});
  if(v)arrow(b,p.x+.4,p.y,v-.4,0,'var(--tl-turquoise)');
  const choices=stage===0?[[1,0,1],[1,-1,1],[1,1,1]]:stage===1?[[v-1,0,v-1],[v,0,v],[v+1,0,v+1]]:stage===2?[[5,0,5],[6,0,6]]:stage===5?[[1,1,1],[1,0,1],[1,-1,1]]:[[1,0,1],[2,0,2],[2,-1,2]];
  choices.forEach(([dx,dy,n],i)=>{const color=stage===5&&i===0?'#ffad65':i===0?'var(--tl-turquoise)':'var(--tl-muted)';svg(b,'circle',{cx:p.x+dx,cy:p.y+dy,r:.32,fill:'var(--tl-carbon)',stroke:color,'stroke-width':.1});svg(b,'text',{x:p.x+dx,y:p.y+dy+.12,'font-size':.38,'text-anchor':'middle',fill:color},n);});
 }
 function explain(){
  explaining=true;el('step').textContent='Étape '+(stage+1)+' / '+lessons.length;el('tuto-progress').value=stage;
  el('title').textContent=lessons[stage].title;el('body').textContent=lessons[stage].explanation;el('tuto-explain').hidden=false;el('tuto-practice').hidden=true;el('back').disabled=stage===0;el('tuto-finish').hidden=true;diagram();
 }
 function draw(){
  const p=practice.room.players[0],course=trainingCourse(stage,p),b=el('board');
  const step=turningStep(practice);
  const box=step?[p.x-3,p.y-4,7,7]:stage===6?[0,0,34,22]:[p.x-8,(stage>=4?0:p.y)-6,22,12];
  const fill=grid(b,'tuto-live-grid',box);
  if(stage>=4)road(b,course,box,stage!==6);
  svg(b,'rect',{x:box[0],y:box[1],width:box[2],height:box[3],fill});
  if(stage===6){checkered(b);arrow(b,15,17,-3,0);arrow(b,5,13,0,-3);arrow(b,17,5,3,0);arrow(b,29,9,0,3);}
  const trail=p.trail.slice(-150);svg(b,'polyline',{points:trail.map(t=>t.join(',')).join(' '),fill:'none',stroke:'#64e2c3','stroke-width':.13,'stroke-linejoin':'round'});
  const recovering=p.recovery>0||!inside(p.x,p.y,course);
  if(!recovering&&(p.vx||p.vy)){svg(b,'line',{x1:p.x,y1:p.y,x2:p.x+p.vx,y2:p.y+p.vy,stroke:'var(--tl-turquoise)','stroke-width':.08,'stroke-dasharray':'.2 .2'});svg(b,'circle',{cx:p.x+p.vx,cy:p.y+p.vy,r:.22,stroke:'var(--tl-turquoise)','stroke-width':.05,fill:'none'});}
  if(practice.room.state==='racing')for(const m of practiceOptions(practice)){
   const target=step&&m.vx===step.vx&&m.vy===step.vy;
   const chosen=selected?.x===m.x&&selected?.y===m.y,color=m.offTrack?'#ffad65':step&&!target?'var(--tl-muted)':'var(--tl-turquoise)';
   const g=svg(b,'g',{class:'tuto-choice',role:'button',tabindex:'0','aria-pressed':chosen,'aria-label':'Vitesse '+m.speed+(m.offTrack?' hors piste':'')+(target?' · case à viser':'')});
   svg(g,'circle',{cx:m.x,cy:m.y,r:step ? .49 : .43,fill:'transparent'});
   if(target)svg(g,'circle',{cx:m.x,cy:m.y,r:.45,fill:'none',stroke:'#fff','stroke-width':.06});
   svg(g,'circle',{cx:m.x,cy:m.y,r:.33,fill:chosen?color:'var(--tl-carbon)',stroke:color,'stroke-width':chosen?.12:.07});
   svg(g,'text',{x:m.x,y:m.y+.14,'font-size':.43,'text-anchor':'middle','font-weight':'bold',fill:chosen?'var(--tl-carbon)':color},m.speed);
   const choose=()=>{selected=m;draw();b.focus({preventScroll:true});};g.onclick=choose;g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();choose();}};
  }
  const car=RaceGarage.car(b,'formula','#64e2c3');car.setAttribute('transform','translate('+p.x+' '+p.y+') rotate('+((p.vx||p.vy)?Math.atan2(p.vy,p.vx)*180/Math.PI:stage===6?180:0)+') scale(.34)');car.setAttribute('pointer-events','none');
  el('tuto-speed').textContent=speed(p);el('tuto-progress-text').textContent=practiceProgress(practice);
  el('tuto-target').textContent=step?.instruction||lessons[stage].task;
  if(stage===3&&practice.done)el('tuto-message').textContent='Virage terminé. Tu peux maintenant rouler librement.';
  else if(step&&selected?.vx===step.vx&&selected?.vy===step.vy)el('tuto-message').textContent='Valide le déplacement pour avancer.';
  else el('tuto-message').textContent=practice.message||lessons[stage].hint;
  el('primary').disabled=!selected||practice.room.state!=='racing';
  el('tuto-success').hidden=!practice.done;el('tuto-progress').value=stage+(practice.done?1:0);
  el('tuto-success-text').textContent=stage===6?'🏁 Tutoriel terminé !':'✓ Exercice réussi !';el('tuto-success-note').textContent=stage===6?'Tu es prêt pour ta première vraie course.':'Tu peux continuer à pratiquer ou passer à l’étape suivante.';
  el('next').textContent=stage===6?'Jouer contre l’IA →':'Étape suivante →';el('tuto-finish').hidden=!(stage===6&&practice.done);
 }
 function start(reset=false){
  if(reset||!practice||practice.stage!==stage)practice=createPractice(stage);
  selected=null;explaining=false;el('tuto-explain').hidden=true;el('tuto-practice').hidden=false;draw();el('board').focus({preventScroll:true});
 }
 function confirmMove(){
  if(!selected||!practice||explaining)return;const was=practice.done;
  practiceMove(practice,selected.x,selected.y);
  selected=null;draw();
  if(practice.done&&!was)el('next').focus({preventScroll:true});else el('board').focus({preventScroll:true});
 }
 el('try').onclick=()=>start();el('tuto-reset').onclick=()=>start(true);el('tuto-help').onclick=explain;el('primary').onclick=confirmMove;
 el('next').onclick=()=>{if(!practice?.done)return;if(stage===6){RaceView.navigate('local.html?mode=ia');return;}stage++;practice=null;selected=null;explain();el('try').focus({preventScroll:true});};
 el('back').onclick=()=>{if(stage){stage--;practice=null;selected=null;explain();}};
 RacePad.bindRace({room:()=>explaining||!practice||practice.done?null:practice.room,busy:()=>false,options:()=>practiceOptions(practice),selected:()=>selected,origin:()=>{const p=practice.room.players[0];return {x:p.x+(p.recovery?0:p.vx),y:p.y+(p.recovery?0:p.vy)};},select:m=>{selected=m;draw();},canConfirm:()=>!!selected,confirm:confirmMove});
 // After success the pad navigates the menu; mouse/touch can keep practicing.
 explain();
}
