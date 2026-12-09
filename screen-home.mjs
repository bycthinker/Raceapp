function setupCircuitPreview(scope){
 const figure=scope.document.getElementById('rotation-preview');
 let due=0, pending=false, timer;
 async function refresh(){
   if(pending || scope.signal.aborted || Date.now()<due)return;
   pending=true;
   figure.hidden=true;
   scope.clearTimeout(timer);
   try{
     const response=await fetch('/api/circuits',{cache:'no-store',signal:scope.signal});
     if(!response.ok)throw Error();
     const data=await response.json();
     if(scope.signal.aborted)return;
     const id=data.active[0];
     const course=id==='r10'?RaceAtelier.hightland():RaceAtelier.build(data.circuits.find(c=>c.id===id));
     const rings=course.boundaries, points=rings.flat();
     const xs=points.map(p=>p[0]), ys=points.map(p=>p[1]);
     const left=Math.min(...xs)-2, top=Math.min(...ys)-2;
     const svg=figure.querySelector('svg');
     svg.setAttribute('viewBox',[left,top,Math.max(...xs)-left+2,Math.max(...ys)-top+2].join(' '));
     svg.querySelector('path').setAttribute('d',rings.map(r=>'M'+r.map(p=>p.join(',')).join('L')+'Z').join(''));
     figure.querySelector('figcaption').textContent=course.name;
     figure.hidden=false;
     due=Date.now()+Math.max(1000,data.nextChange-data.serverTime);
   }catch{due=Date.now()+15000;}
   finally{
     pending=false;
     if(!scope.signal.aborted)timer=scope.setTimeout(refresh,Math.max(1,due-Date.now()));
   }
 }
 scope.document.addEventListener('visibilitychange',()=>{if(!scope.document.hidden)refresh();});
 refresh();
}

export async function mount(scope){
 const {document,signal,setInterval}=scope;
 setupCircuitPreview(scope);
 setupDistribution(document,signal);
 await RaceProfile.ready;if(signal.aborted)return;
 try{const beta=await RaceProfile.request('/api/beta');if(signal.aborted)return;document.getElementById('master-link').hidden=!beta.master;document.getElementById('create-track').hidden=!beta.master;const list=document.getElementById('beta-announcements');for(const a of beta.announcements){const p=document.createElement('p');p.textContent=a.title+' — '+a.message;list.append(p);}}catch{}
 const badge=document.querySelector('.pilot-badge');
 const level=RaceProfile.progress?.level;
 badge.querySelector('b').textContent=level??'Compte';
 badge.setAttribute('aria-label',level?'Mon compte · Niveau '+level:'Compte pilote');
 const symbol=badge.querySelector('svg');
 RaceGarage.emblem(symbol,'helmet','currentColor');
 if(!RaceProfile.user)return;
 Promise.all([RaceProfile.request('/api/garage'),RaceProfile.request('/api/factions')]).then(([gear,teams])=>{
   if(signal.aborted)return;
   symbol.replaceChildren();RaceGarage.emblem(symbol,gear.equipment.emblem,gear.color||'currentColor');
   const team=teams.factions.find(f=>f.id===teams.me);
   if(team)badge.style.borderColor=team.color;
 }).catch(()=>{});
 const panel=document.getElementById('home-friends'),list=document.getElementById('home-friend-list'),heading=document.getElementById('home-friend-count');
 panel.hidden=false;
 let pending=false;
 async function refresh(){
  if(pending||signal.aborted||document.hidden)return;pending=true;
  try{
   const data=await RaceProfile.request('/api/friends');if(signal.aborted)return;
   document.getElementById('friends-total').textContent=data.friends.length;
   document.getElementById('friends-plus').hidden=!data.incoming.length;
   panel.querySelector('summary').setAttribute('aria-label',data.friends.length+' amis · '+data.incoming.length+' demandes');
   const active=(data.presence??[]).filter(p=>p.status!=='offline').sort((a,b)=>Number(a.status==='racing')-Number(b.status==='racing')||a.name.localeCompare(b.name));
   heading.textContent=active.length+' ami'+(active.length===1?'':'s')+' connecté'+(active.length===1?'':'s');
   list.replaceChildren();
   if(!active.length){const p=document.createElement('p');p.className='social-muted';p.textContent='Aucun ami connecté pour le moment.';list.append(p);}
   for(const p of active.slice(0,6)){
    const row=document.createElement('div');row.className='presence-row';
    const dot=document.createElement('span');dot.className='presence-dot '+p.status;dot.setAttribute('aria-hidden','true');
    const info=document.createElement('div');const name=document.createElement('strong');name.textContent=p.name;const state=document.createElement('small');state.textContent=p.status==='racing'?'En course':'Disponible';info.append(name,state);row.append(dot,info);
    if(p.status==='online'){const link=document.createElement('a');link.textContent='Inviter';link.href='/online.html?inviter='+encodeURIComponent(p.name);row.append(link);}
    list.append(row);
   }
   if(active.length>6){const p=document.createElement('small');p.textContent='+'+(active.length-6)+' autres amis connectés';list.append(p);}
   const requests=document.getElementById('home-friend-requests');requests.hidden=!data.incoming.length;requests.textContent=data.incoming.length+' demande'+(data.incoming.length===1?'':'s')+' d’amitié →';
  }catch{if(!signal.aborted)heading.textContent='Présence indisponible';}finally{pending=false;}
 }
 void refresh();setInterval(refresh,20000);
}
function setupDistribution(document,signal){
 const el=id=>document.getElementById(id),status=el('pwa-status'),shareBtn=el('share-app'),installBtn=el('install-app');
 const sharePanel=el('share-options'),installPanel=el('install-options');
 const data=RaceShare.info(),links=RaceShare.links(data);
 el('share-whatsapp').href=links.whatsapp;el('share-email').href=links.email;el('share-url').value=data.url;
 function panel(name,open){
  const btn=name==='share'?shareBtn:installBtn,p=name==='share'?sharePanel:installPanel;
  p.hidden=!open;btn.setAttribute('aria-expanded',String(open));
 }
 function steps(parent,items){parent.replaceChildren();for(const t of items){const li=document.createElement('li');li.textContent=t;parent.append(li);}}
 const other=el('install-other-platforms');
 for(const [kind,title,ua] of [['ios','iPhone / iPad',''],['android','Android',''],['pc','Windows / PC','Chrome'],['mac','Mac · Safari','Safari']]){
  const h=document.createElement('strong');h.textContent=title;const ol=document.createElement('ol');steps(ol,RaceInstall.guidance(kind,ua));other.append(h,ol);
 }
 function update(){
  const state=RaceInstall.state();
  installBtn.hidden=state.installed;
  if(state.installed){panel('install',false);return;}
  el('install-description').textContent='Suis les étapes adaptées à ton appareil :';
  steps(el('install-steps'),RaceInstall.guidance());
 }
 RaceInstall.subscribe(update,signal);
 shareBtn.onclick=async()=>{
  status.textContent='';panel('install',false);el('share-url').hidden=true;
  if(!sharePanel.hidden){panel('share',false);return;}
  shareBtn.disabled=true;
  try{
   const result=await RaceShare.share(data);if(signal.aborted)return;
   // Native share already supplies the system menu. Cancelling leaves the home unchanged.
   panel('share',result==='manual');
  }finally{if(!signal.aborted)shareBtn.disabled=false;}
 };
 el('share-copy').onclick=async()=>{
  const copied=await RaceShare.copy(data);if(signal.aborted)return;
  if(copied){panel('share',false);shareBtn.focus();status.textContent='Lien copié !';}
  else{el('share-url').hidden=false;el('share-url').focus();el('share-url').select();status.textContent='Copie le lien manuellement.';}
 };
 installBtn.onclick=async()=>{
  status.textContent='';panel('share',false);el('share-url').hidden=true;
  if(!installPanel.hidden){panel('install',false);return;}
  const result=await RaceInstall.install();if(signal.aborted)return;
  if(result==='accepted'||result==='installed'){update();panel('install',false);}
  else if(result==='manual'){update();if(!installBtn.hidden)panel('install',true);}
  else status.textContent='Installation annulée.';
 };
}
