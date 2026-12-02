export async function mount(scope){
 const {document,signal,setInterval}=scope;
 await RaceProfile.ready;if(signal.aborted)return;
 try{const beta=await RaceProfile.request('/api/beta');if(signal.aborted)return;document.getElementById('master-link').hidden=!beta.master;const list=document.getElementById('beta-announcements');for(const a of beta.announcements){const p=document.createElement('p');p.textContent=a.title+' — '+a.message;list.append(p);}}catch{}
 if(!RaceProfile.user)return;
 const panel=document.getElementById('home-friends'),list=document.getElementById('home-friend-list'),heading=document.getElementById('home-friend-count');
 panel.hidden=false;
 let pending=false;
 async function refresh(){
  if(pending||signal.aborted||document.hidden)return;pending=true;
  try{
   const data=await RaceProfile.request('/api/friends');if(signal.aborted)return;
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