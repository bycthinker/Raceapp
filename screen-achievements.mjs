export async function mount(scope){
 const {document,signal}=scope,el=id=>document.getElementById(id);
 await RaceProfile.ready;if(signal.aborted)return;
 if(!RaceProfile.user){el('achievement-summary').textContent='Connecte-toi pour retrouver tes trophées.';const link=document.createElement('a');link.href=RaceProfile.accountLink();link.textContent='Se connecter';el('achievement-list').append(link);return;}
 let data,filter='all',busy=false;
 const categories={all:'Tous',career:'Carrière',online:'En ligne',skill:'Précision',series:'Séries',local:'Local',creation:'Création / amis'};
 const medals={bronze:'Bronze',silver:'Argent',gold:'Or',platinum:'Platine'};
 function render(){
  const earned=data.items.filter(a=>a.earned);
  el('achievement-summary').textContent=earned.length+' / '+data.items.length+' succès débloqués';el('achievement-total').max=data.items.length;el('achievement-total').value=earned.length;
  const favorites=el('favorite-items');favorites.replaceChildren();
  for(const a of earned.filter(a=>data.favorites.includes(a.id))){const span=document.createElement('span');span.className='favorite-medal '+a.tier;span.textContent='🏆 '+a.name;favorites.append(span);}
  if(!data.favorites.length)favorites.textContent='Aucun trophée sélectionné.';
  const filters=el('achievement-filters');filters.replaceChildren();
  for(const [k,label] of Object.entries(categories)){const b=document.createElement('button');b.type='button';b.textContent=label;b.setAttribute('aria-pressed',String(filter===k));b.onclick=()=>{filter=k;render();};filters.append(b);}
  const list=el('achievement-list');list.replaceChildren();
  for(const a of data.items.filter(a=>filter==='all'||a.category===filter)){
   const card=document.createElement('article');card.className='achievement-card '+a.tier+(a.earned?' earned':' locked');
   const icon=document.createElement('span');icon.className='achievement-medal';icon.textContent=a.earned?'🏆':'🔒';
   const label=document.createElement('strong');label.textContent=a.name;
   const detail=document.createElement('p');detail.textContent=a.description;
   const tier=document.createElement('small');tier.textContent=medals[a.tier]+(a.reward?' · Récompense garage':'');
   const bar=document.createElement('progress');bar.max=a.target;bar.value=a.earned?a.target:a.current;
   const count=document.createElement('small');count.textContent=a.earned?'Débloqué':a.current+' / '+a.target;
   card.append(icon,label,tier,detail,bar,count);
   if(a.earned){const b=document.createElement('button');b.type='button';b.disabled=busy;b.textContent=data.favorites.includes(a.id)?'★ Favori':'☆ Ajouter au profil';b.onclick=async()=>{if(busy)return;const items=data.favorites.includes(a.id)?data.favorites.filter(id=>id!==a.id):[...data.favorites,a.id];if(items.length>3){el('achievement-status').textContent='Retire un favori avant d’en ajouter un autre.';return;}busy=true;render();try{const result=await RaceProfile.request('/api/achievements',{action:'favorites',items});if(!signal.aborted){data.favorites=result.favorites;el('achievement-status').textContent='Favoris enregistrés.';}}catch(e){if(!signal.aborted)el('achievement-status').textContent=e.message;}finally{busy=false;if(!signal.aborted)render();}};card.append(b);}
   list.append(card);
  }
 }
 try{data=await RaceProfile.request('/api/achievements');if(!signal.aborted)render();}catch(e){if(!signal.aborted)el('achievement-summary').textContent=e.message;}
}