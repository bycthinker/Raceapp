export async function mount(scope){
 const {document,signal}=scope,el=id=>document.getElementById(id);
 await RaceProfile.ready;if(signal.aborted)return;
 const user=RaceProfile.user;
 let equipment={...RaceGarage.defaults},level=1,unlocks=[],category='vehicle',busy=false,ready=!user;
 let color=(!user&&RaceGarage.guestColor())||RacePalette[0][0];const colorSelect=el('garage-color');for(const [hex,label] of RacePalette)colorSelect.add(new Option('● '+label,hex));colorSelect.value=color;
 colorSelect.onchange=()=>{color=colorSelect.value;render();};el('garage-save-color').onclick=async()=>{try{if(!user){RaceGarage.saveGuestColor(color);message('Couleur enregistrée sur cet appareil.');render();return;}const data=await RaceProfile.request('/api/garage',{action:'color',color});color=data.color;message('Couleur préférée enregistrée.');render();}catch(e){message(e.message);}};
 const categories={vehicle:'Véhicules / formes',emblem:'Emblèmes',trail:'Traces'};
 const message=t=>el('garage-status').textContent=t;
 function svg(parent,viewBox){const node=parent.ownerDocument.createElementNS('http://www.w3.org/2000/svg','svg');node.setAttribute('viewBox',viewBox);node.setAttribute('aria-hidden','true');parent.append(node);return node;}
 function preview(parent,key,id){
   const node=svg(parent,key==='vehicle'?'-1.45 -.85 2.9 1.7':key==='emblem'?'-14 -14 28 28':'0 0 12 3');
   if(key==='vehicle')RaceGarage.car(node,id,color);
   else if(key==='emblem')RaceGarage.emblem(node,id);
   else RaceGarage.trail(node,'0.5,2.5 3.5,0.5 7,0.5 11.5,2.5','#d1f895',id,.14);
 }
 function render(){
   const car=el('garage-car');car.replaceChildren();preview(car,'vehicle',equipment.vehicle);
   const name=el('garage-name');name.translate=!user;name.textContent=user?.name||'Pilote invité';RaceGarage.icon(name,equipment.emblem);
   el('garage-equipped').textContent=Object.entries(equipment).map(([k,v])=>RaceGarage.catalogue[k].find(i=>i[0]===v)?.[1]).join(' · ');
   const t=el('garage-trail-preview');t.replaceChildren();RaceGarage.trail(t,'0.5,2.5 3.5,0.5 7,0.5 11.5,2.5','#d1f895',equipment.trail,.14);
   const tabs=el('garage-tabs');tabs.replaceChildren();
   for(const [k,label] of Object.entries(categories)){const b=document.createElement('button');b.type='button';b.textContent=label;b.setAttribute('aria-pressed',String(category===k));b.onclick=()=>{category=k;render();};tabs.append(b);}
   const items=el('garage-items');items.replaceChildren();
   for(const [id,label,needed,achievement] of RaceGarage.catalogue[category]){const k=category,b=document.createElement('button');b.type='button';b.className='garage-item';b.disabled=busy||!ready||!RaceGarage.available(k,id,level,unlocks)||!user;b.setAttribute('aria-pressed',String(equipment[k]===id));preview(b,k,id);const n=document.createElement('strong');n.textContent=label;const info=document.createElement('small');info.textContent=achievement&&!unlocks.includes(achievement)?'🔒 Succès exclusif':needed>level?'🔒 Niveau '+needed:equipment[k]===id?'✓ Équipé':'Disponible';b.append(n,info);b.onclick=async()=>{if(busy)return;busy=true;render();try{const data=await RaceProfile.request('/api/garage',{...equipment,[k]:id});if(signal.aborted)return;equipment=data.equipment;level=data.progress.level;unlocks=data.unlocks??[];message(label+' équipé.');}catch(e){if(!signal.aborted)message(e.message);}finally{busy=false;if(!signal.aborted)render();}};items.append(b);}
 }
 el('garage-login').hidden=Boolean(user);
 el('garage-level').textContent=user?'Chargement de ta collection…':'Découvre la collection · mode invité';
 render();
 if(user){try{const data=await RaceProfile.request('/api/garage');if(signal.aborted)return;equipment=data.equipment;level=data.progress.level;unlocks=data.unlocks??[];color=data.color||color;colorSelect.value=color;ready=true;el('garage-level').textContent='Niveau '+level+' · '+data.progress.title+' · '+data.progress.xp+' XP';render();}catch(e){if(!signal.aborted)message(e.message);}}
}
