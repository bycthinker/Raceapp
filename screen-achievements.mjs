export async function mount(scope){
 const {document,signal}=scope,el=id=>document.getElementById(id);
 await RaceProfile.ready;if(signal.aborted)return;
 if(!RaceProfile.user){el('achievement-summary').textContent='Connecte-toi pour retrouver tes trophées.';const link=document.createElement('a');link.href=RaceProfile.accountLink();link.textContent='Se connecter';el('achievement-list').append(link);return;}
 let data,filter='all',busy=false;
 const opened=new Set(),messages=new Map();
 const categories={all:'Tous',unclaimed:'À récupérer',career:'Carrière',online:'En ligne',skill:'Précision',series:'Séries',local:'Local',creation:'Création / amis'};
 const medals={bronze:'Bronze',silver:'Argent',gold:'Or',platinum:'Platine'};
 function node(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
 async function action(body,id){
  if(busy)return;busy=true;messages.delete(id);
  const target=id==='all'?el('claim-feedback'):document.querySelector('[data-achievement-feedback="'+id+'"]');
  if(target)target.textContent='Enregistrement…';
  for(const b of document.querySelectorAll('[data-achievement-action]'))b.disabled=true;
  try{
   const result=await RaceProfile.request('/api/achievements',body);
   if(signal.aborted)return;
   if(body.action==='claim'){data=result;messages.set(id,id==='all'?'Tous les trophées sélectionnés sont récupérés.':'Trophée récupéré !');}
   else{data.favorites=result.favorites;messages.set(id,'Profil mis à jour.');}
  }catch(e){if(!signal.aborted)messages.set(id,e.message||'Impossible de sauvegarder. Réessaie.');}
  finally{busy=false;if(!signal.aborted)render();}
 }
 function render(){
  const earned=data.items.filter(a=>a.earned),pending=earned.filter(a=>!a.claimed);
  el('achievement-summary').textContent=earned.length+' / '+data.items.length+' succès débloqués';el('achievement-total').max=data.items.length;el('achievement-total').value=earned.length;
  el('achievement-inbox').hidden=!pending.length&&!messages.has('all');
  el('achievement-unclaimed').textContent=pending.length?pending.length+' trophée'+(pending.length>1?'s':'')+' à récupérer':'Toutes tes récompenses sont récupérées.';
  el('claim-all').hidden=!pending.length;el('claim-all').disabled=busy;el('claim-all').dataset.achievementAction='true';el('claim-all').onclick=()=>action({action:'claim',items:pending.map(a=>a.id)},'all');
  el('claim-feedback').textContent=messages.get('all')||'';
  const favorites=el('favorite-items');favorites.replaceChildren();
  for(const id of data.favorites){const a=earned.find(x=>x.id===id);if(!a)continue;const span=node('span','🏆 '+a.name,'favorite-medal '+a.tier);const b=node('button','×','remove-favorite');b.type='button';b.setAttribute('aria-label','Retirer '+a.name+' des favoris');b.dataset.achievementAction='true';b.disabled=busy;b.onclick=()=>action({action:'favorites',items:data.favorites.filter(x=>x!==id)},id);span.append(b);favorites.append(span);}
  if(!data.favorites.length)favorites.textContent='Aucun trophée sélectionné.';
  const filters=el('achievement-filters');filters.replaceChildren();
  for(const [k,label] of Object.entries(categories)){const b=node('button',label+(k==='unclaimed'?' ('+pending.length+')':''));b.type='button';b.setAttribute('aria-pressed',String(filter===k));b.onclick=()=>{filter=k;render();};filters.append(b);}
  const list=el('achievement-list');list.replaceChildren();
  const items=data.items.filter(a=>filter==='all'||filter==='unclaimed'&&a.earned&&!a.claimed||a.category===filter);
  if(!items.length)list.append(node('p','Aucun trophée à récupérer.','social-muted'));
  for(const a of items){
   const card=node('article',undefined,'achievement-card '+a.tier+(a.earned?' earned':' locked'));
   const details=node('details',undefined,'achievement-details');details.open=opened.has(a.id);details.ontoggle=()=>{if(details.open)opened.add(a.id);else opened.delete(a.id);};
   const summary=node('summary');summary.append(node('span',a.earned?'🏆':'🔒','achievement-medal'),node('strong',a.name),node('small',medals[a.tier]+(a.reward?' · Récompense garage':'')),node('span','Voir le détail','achievement-open-label'));details.append(summary);
   details.append(node('p',a.description));
   if(a.earned)details.append(node('small','Obtenu le '+new Date(a.earned).toLocaleDateString(globalThis.RaceLang?.formatLocale??'fr-BE')));
   if(a.reward){const [key,id]=a.reward.split(':');const name=RaceGarage.catalogue[key]?.find(x=>x[0]===id)?.[1]||id;details.append(node('p','Récompense : '+name));if(a.earned){const link=node('a','Voir dans le garage →');link.href='garage.html';details.append(link);}}
   else details.append(node('small','Récompense : trophée de collection. Aucun objet supplémentaire.'));
   card.append(details);
   const bar=node('progress');bar.max=a.target;bar.value=a.earned?a.target:a.current;card.append(bar,node('small',a.earned?(a.claimed?'✓ Récupéré':'Débloqué · à récupérer'):a.current+' / '+a.target));
   if(a.earned&&!a.claimed){const b=node('button','Récupérer','claim-trophy');b.type='button';b.disabled=busy;b.dataset.achievementAction='true';b.onclick=()=>{opened.add(a.id);void action({action:'claim',items:[a.id]},a.id);};card.append(b);}
   if(a.earned&&a.claimed){
    const favorite=data.favorites.includes(a.id);
    const b=node('button',favorite?'★ Retirer du profil':'☆ Ajouter au profil');b.type='button';b.disabled=busy;b.dataset.achievementAction='true';
    b.onclick=()=>{if(!favorite&&data.favorites.length>=3){opened.add(a.id);messages.set(a.id,'Trois favoris maximum. Retire un favori ci-dessus pour en ajouter un autre.');render();return;}void action({action:'favorites',items:favorite?data.favorites.filter(id=>id!==a.id):[...data.favorites,a.id]},a.id);};card.append(b);
   }
   const feedback=node('small',messages.get(a.id)||'','achievement-feedback');feedback.dataset.achievementFeedback=a.id;feedback.setAttribute('role','status');card.append(feedback);list.append(card);
  }
 }
 try{data=await RaceProfile.request('/api/achievements');if(!signal.aborted)render();}catch(e){if(!signal.aborted)el('achievement-summary').textContent=e.message;}
}