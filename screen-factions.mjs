export async function mount(scope){
 const {document,signal,setInterval}=scope,el=id=>document.getElementById(id);
 await RaceProfile.ready;if(signal.aborted)return;
 let data,busy=false,searching=null;
 const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 async function act(body){if(busy)return;busy=true;try{const next=await RaceProfile.request('/api/factions',body);if(signal.aborted)return;data=next;
 if(body.action==='join'&&data.me&&new URLSearchParams(location.search).has('choix')){
   const target=new URL(new URLSearchParams(location.search).get('retour')||'/',location.origin);
   if(target.origin===location.origin){RaceView.navigate(target.href,true);return;}
 }
 searching=data.searching;el('faction-status').textContent='';render();}catch(e){if(!signal.aborted)el('faction-status').textContent=e.message;}finally{busy=false;}}
 function render(){
  if(!data.me&&new URLSearchParams(location.search).has('choix'))el('faction-status').textContent='Choisis ton écurie pour prendre le départ.';
  const cards=el('faction-cards');cards.replaceChildren();
  for(const f of data.factions){const card=node('article',undefined,'faction-card');card.style.setProperty('--faction',f.color);const badge=node('div',f.symbol,'faction-badge');card.append(badge,node('strong',f.name),node('small',f.members+' membre'+(f.members===1?'':'s')));const b=node('button',data.me===f.id?'✓ Mon écurie':data.me?'Changer':'Rejoindre');b.type='button';b.disabled=!RaceProfile.user||data.me===f.id||Boolean(data.me&&Date.now()<data.changeAt);b.onclick=()=>{if(!data.me||confirm('Changer d’écurie pour au moins sept jours ?'))void act({action:'join',faction:f.id});};card.append(b);cards.append(card);}
  el('faction-search').hidden=!data.me;
  if(!RaceProfile.user){el('faction-status').textContent='Connecte-toi pour rejoindre une écurie.';return;}
  if(data.me&&Date.now()<data.changeAt)el('faction-status').textContent='Changement d’écurie possible le '+new Date(data.changeAt).toLocaleDateString(globalThis.RaceLang?.formatLocale??'fr-BE')+'.';
  const b=el('team-search-toggle');b.textContent=searching?'Arrêter la recherche':'Me rendre disponible';b.onclick=()=>void act(searching?{action:'stop'}:{action:'search',mode:el('team-search-mode').value});
  if(searching)el('team-search-mode').value=searching;
  const list=el('faction-members');list.replaceChildren();
  if(!data.members.length)list.append(node('p','Aucun autre membre disponible pour le moment.','social-muted'));
  for(const p of data.members){const row=node('div',undefined,'presence-row');const dot=node('span',undefined,'presence-dot '+p.status);const info=node('div');const f=data.factions.find(f=>f.id===p.faction);info.append(node('strong',p.name),node('small',(f?.name??'')+' · '+p.elo+' Elo · '+(p.status==='online'?'Disponible':p.status==='racing'?'En course':'Hors ligne')+(p.looking?' · Recherche '+(p.looking==='async'?'différé':'direct'):'')));row.append(dot,info);if(p.status==='online'||p.looking==='async'){const link=node('a','Inviter');link.href='online.html?team=team&inviter='+encodeURIComponent(p.name)+((p.looking||el('team-search-mode').value)==='async'?'&mode=async':'');row.append(link);}list.append(row);}
 }
 async function refresh(){if(busy||signal.aborted||document.hidden)return;try{data=await RaceProfile.request('/api/factions',searching?{action:'search',mode:searching}:undefined);if(signal.aborted)return;searching=data.searching;render();}catch(e){if(!signal.aborted)el('faction-status').textContent=e.message;}}
 await refresh();setInterval(refresh,20000);
}