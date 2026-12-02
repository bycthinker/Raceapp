// Cosmetic catalogue and replaceable vector placeholders. No gameplay state.
globalThis.RaceGarage=(()=>{
 const shapes=[['circle','● Boule',1],['cross','✚ Croix',1],['square','■ Carré',1],['triangle','▲ Triangle',1]];
 const isShape=id=>shapes.some(x=>x[0]===id);
 const catalogue={
 vehicle:[...shapes,['formula','Formule',1],['gt','GT',5],['kart','Kart',10],['rally','Rallye',15],['prototype','Prototype',20],['retro','Rétro',30],['champion-gt','GT Champion',1,'sweep'],['team-gt','GT Écurie',1,'team10'],['relay-formula','Formule Relais',1,'relayonline5']],
 emblem:[['star','Étoile',1],['bolt','Éclair',3],['flag','Drapeau',5],['helmet','Casque',10],['flame','Flamme',15],['wheel','Volant',20],['trophy','Coupe',30],['crown','Couronne',50],['legend-star','Étoile Légende',1,'online100']],
 trail:[['classic','Classique',1],['dotted','Pointillée',5],['neon','Néon',10],['pulse','Néon animé',20],['clean-glow','Halo précision',1,'clean10']]
 };
 const defaults={vehicle:'formula',emblem:'star',trail:'classic'};
 const available=(key,id,level,unlocks=[])=>Boolean(catalogue[key]?.some(x=>x[0]===id&&x[2]<=level&&(!x[3]||unlocks.includes(x[3]))));
 const clean=(value={},level=1,unlocks=[])=>Object.fromEntries(Object.keys(defaults).map(k=>[k,available(k,value?.[k],level,unlocks)?value[k]:defaults[k]]));
 const symbols={star:'M0 -10 L3 -3 10 -3 5 2 7 9 0 5 -7 9 -5 2 -10 -3 -3 -3Z',bolt:'M2 -11 L-8 2 H-1 L-3 11 9 -3 H2Z',flag:'M-8 11V-10 H9 L5 -4 9 2 H-5V11Z',helmet:'M-10 2 A10 10 0 0 1 10 2 V5 H2 L-2 10H-9Z',flame:'M0 -11 C9 -5 12 3 6 9 Q0 13 -7 8 Q-12 1 -4 -6 Q-5 3 0 1Z',wheel:'M0 -10 A10 10 0 1 1 0 10 A10 10 0 1 1 0 -10 M0 -6 A6 6 0 1 0 0 6 A6 6 0 1 0 0 -6 M-7 -1H7V2H2V8H-2V2H-7Z',trophy:'M-6 -10H6V-7H11V0L5 4 2 5V8H6V11H-6V8H-2V5L-5 4 -11 0V-7H-6Z',crown:'M-11 -7L-6 -1 0 -10 6 -1 11 -7 8 8H-8Z'};
 const element=(parent,tag,attrs={})=>{const el=parent.ownerDocument.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);parent.append(el);return el;};
 function fillVehicleSelect(select,level=1,value='circle',guest=false,unlocks=[]){
  select.replaceChildren();
  for(const [label,items] of [['Formes classiques',shapes],['Voitures du garage',catalogue.vehicle.filter(x=>!isShape(x[0]))]]){
   if(guest&&label==='Voitures du garage')continue;
   const group=select.ownerDocument.createElement('optgroup');group.label=label;
   for(const [id,title,needed,achievement] of items){const option=select.ownerDocument.createElement('option');option.value=id;option.textContent=title+(achievement&&!unlocks.includes(achievement)?' · 🔒 Succès':needed>level?' · 🔒 Niv. '+needed:'');option.disabled=!available('vehicle',id,level,unlocks);group.append(option);}
   select.append(group);
  }
  select.value=available('vehicle',value,level,unlocks)&&(!guest||isShape(value))?value:'circle';
 }
 // Size in grid units; identical geometry of movement regardless of cosmetics.
 function raceScale(id){return id==='kart'?.44:.39;}
 function uniquePilotColors(requested,palette){const used=new Set();return requested.map(color=>{const next=palette.includes(color)&&!used.has(color)?color:palette.find(v=>!used.has(v));used.add(next);return next;});}
 function guestColor(){try{const color=localStorage.getItem('raceapp:guest-color');return RacePalette.some(([v])=>v===color)?color:null;}catch{return null;}}
 function saveGuestColor(color){try{if(RacePalette.some(([v])=>v===color))localStorage.setItem('raceapp:guest-color',color);}catch{}}
 function preview(target,id,color){
  target.replaceChildren();const node=element(target,'svg',{viewBox:'-1.45 -.85 2.9 1.7','aria-hidden':'true'});car(node,id,color);return node;
 }
 function car(parent,id,color='#d1f895'){
  const g=element(parent,'g'),rect=(x,y,w,h,fill,rx=.10)=>element(g,'rect',{x,y,width:w,height:h,rx,fill,stroke:'#101b18','stroke-width':.05}),path=(d,fill)=>element(g,'path',{d,fill,stroke:'#111c1b','stroke-width':.055,'stroke-linejoin':'round'});
  if(isShape(id)){
   const a={fill:color,stroke:'#101b18','stroke-width':.065};
   if(id==='circle')element(g,'circle',{...a,cx:0,cy:0,r:.57});
   else if(id==='square')element(g,'rect',{...a,x:-.54,y:-.54,width:1.08,height:1.08});
   else if(id==='triangle')element(g,'path',{...a,d:'M0 -.63 L.6 .54 H-.6 Z'});
   else element(g,'path',{...a,d:'M-.19 -.59 H.19 V-.19 H.59 V.19 H.19 V.59 H-.19 V.19 H-.59 V-.19 H-.19 Z'});
   return g;
  }
  const wheels=(x1,x2,y,w,h)=>{for(const x of [x1,x2])for(const side of [-1,1])rect(x,side*y-h/2,w,h,'#10181b',.08);};
  if(id==='kart'){wheels(-.81,.42,.55,.42,.33);rect(-.8,-.43,1.62,.86,color,.16);rect(-.22,-.31,.61,.62,'#243b36',.18);rect(.65,-.61,.24,1.22,color,.05);}
  else if(id==='gt'||id==='champion-gt'){wheels(-.9,.53,.49,.39,.25);path('M-1.1 -.32 L-.87 -.58 H.78 L1.15 -.32V.32L.78 .58H-.87L-1.1 .32Z',color);path('M-.42 -.43 H.24 L.55 -.28V.28L.24 .43H-.42Z','#263e39');rect(-.99,-.61,.16,1.22,color,.03);if(id==='champion-gt'){rect(-.88,-.09,1.76,.18,'#f5bf63',.02);rect(-.99,-.61,.16,1.22,'#f5bf63',.03);}}
  else if(id==='team-gt'){wheels(-.91,.56,.52,.45,.28);path('M-1.18 -.42H-.86L-.45 -.64H.62L1.18 -.34V.34L.62 .64H-.45L-.86 .42H-1.18Z',color);rect(-.25,-.36,.63,.72,'#17262b',.06);}
  else if(id==='relay-formula'){wheels(-1.03,.82,.59,.35,.32);path('M-1.19 -.34L-.8 -.13H-.45L-.13 -.36H.35L.72 -.13H.99V-.55H1.2V.55H.99V.13H.72L.35 .36H-.13L-.45 .13H-.8L-1.19 .34Z',color);rect(-.22,-.23,.47,.46,'#17262b',.05);}
  else if(id==='rally'){wheels(-.92,.47,.52,.45,.28);rect(-1.04,-.58,2.1,1.16,color,.16);rect(-.24,-.43,.67,.86,'#263e39');rect(-.91,-.44,.38,.88,'#d7e3dd');rect(.82,-.47,.12,.94,'#f8eab9');}
  else if(id==='prototype'){wheels(-.9,.52,.52,.45,.25);path('M-1.17 -.62H-.56L-.23 -.31 .17 -.31 .57 -.59H1.05L1.23 -.35V.35L1.05 .59H.57L.17 .31H-.23L-.56 .62H-1.17Z',color);path('M-.5 -.18 Q.22 -.31 .58 0 Q.22 .31 -.5 .18Z','#203936');rect(-1.19,-.67,.17,1.34,color,.04);}
  else if(id==='retro'){wheels(-.89,.48,.47,.42,.25);path('M-1.1 -.48H-.53L-.3 -.55H.72Q1.22 -.55 1.22 0T.72 .55H-.3L-.53 .48H-1.1Z',color);path('M-.4 -.35 H.13L.32 -.25V.25L.13 .35H-.4Z','#203936');for(const y of [-.32,.32])element(g,'circle',{cx:1.04,cy:y,r:.13,fill:'#fff2bd'});}
  else{wheels(-.92,.47,.51,.47,.30);path('M-1.18 -.62H-.91V-.26H-.52L-.4 -.4H.42L.54 -.17H.98V-.62H1.2V.62H.98V.17H.54L.42 .4H-.4L-.52 .26H-.91V.62H-1.18Z',color);element(g,'ellipse',{cx:-.12,cy:0,rx:.26,ry:.16,fill:'#152027'});}
  return g;
 }
 function emblem(parent,id,color='#d1f895'){return element(parent,'path',{d:symbols[id]||symbols.star,fill:id==='legend-star'?'#f5bf63':color,'fill-rule':'evenodd'});}
 function icon(target,id){const el=target.ownerDocument.createElementNS('http://www.w3.org/2000/svg','svg');el.setAttribute('viewBox','-12 -12 24 24');el.setAttribute('class','garage-emblem');el.setAttribute('aria-label',catalogue.emblem.find(x=>x[0]===id)?.[1]||'Emblème');el.setAttribute('role','img');emblem(el,id);target.prepend(el);return el;}
 function trail(parent,points,color,id='classic',width=.14){
  const attrs={points,fill:'none',stroke:color,'stroke-linejoin':'round','stroke-linecap':'round','pointer-events':'none'};
  if(id==='neon'||id==='pulse'||id==='clean-glow'){element(parent,'polyline',{...attrs,'stroke-width':width*3.4,opacity:.18});element(parent,'polyline',{...attrs,'stroke-width':width*1.9,opacity:.43});}
  const core=element(parent,'polyline',{...attrs,'stroke-width':width,opacity:id==='classic'?.74:1,...(id==='dotted'?{'stroke-dasharray':'.18 .30'}:{})});
  if(id==='clean-glow')element(parent,'polyline',{...attrs,stroke:'#fff','stroke-width':width*.36,opacity:.8});
  if(id==='pulse')element(parent,'polyline',{...attrs,stroke:'#fff','stroke-width':width*.56,'stroke-dasharray':'.55 1.65',class:'garage-neon-flow',opacity:.83});
  return core;
 }
 return {catalogue,defaults,available,clean,isShape,fillVehicleSelect,raceScale,uniquePilotColors,guestColor,saveGuestColor,preview,car,emblem,icon,trail,element};
})();
