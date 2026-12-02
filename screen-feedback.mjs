export async function mount(scope){
 const {document,signal}=scope,el=id=>document.getElementById(id);
 await RaceProfile.ready;if(signal.aborted)return;
 const status=el('feedback-status'),form=el('feedback-form'),params=new URLSearchParams(location.search);
 const screen=(params.get('from')||location.pathname).slice(0,80);
 try{const info=await RaceProfile.request('/api/beta');if(!signal.aborted)el('beta-contact').textContent=info.contact?'Contact : '+info.contact+(info.controller?' · Responsable : '+info.controller:''):'Contact de confidentialité à configurer avant ouverture publique.';}catch{}
 if(!RaceProfile.user){status.textContent='Connecte-toi pour envoyer et suivre tes retours. ';const a=document.createElement('a');a.href=RaceProfile.accountLink();a.textContent='Se connecter';status.append(a);return;}
 form.hidden=false;el('feedback-mine').hidden=false;
 const labels={bug:'Bug',suggestion:'Suggestion',privacy:'Données personnelles',other:'Autre',new:'Reçu',review:'En cours',resolved:'Traité'};
 async function refresh(){const data=await RaceProfile.request('/api/feedback');if(signal.aborted)return;const list=el('feedback-list');list.replaceChildren();if(!data.items.length)list.textContent='Aucun retour envoyé.';for(const item of data.items){const box=document.createElement('article');box.className='beta-item';const h=document.createElement('strong');h.textContent=labels[item.kind]+' · '+labels[item.status];const p=document.createElement('p');p.textContent=item.message;box.append(h,p);if(item.reply){const reply=document.createElement('p');reply.textContent='Raceapp : '+item.reply;box.append(reply);}list.append(box);}}
 form.onsubmit=async e=>{e.preventDefault();const button=form.querySelector('button');if(button.disabled)return;button.disabled=true;status.textContent='Envoi…';try{await RaceProfile.request('/api/feedback',{kind:el('feedback-kind').value,message:el('feedback-text').value,screen,platform:navigator.userAgent.slice(0,100),viewport:innerWidth+'×'+innerHeight});if(signal.aborted)return;el('feedback-text').value='';status.textContent='Merci, ton retour a été envoyé.';await refresh();}catch(e){if(!signal.aborted)status.textContent=e.message;}finally{button.disabled=false;}};
 try{await refresh();}catch(e){status.textContent=e.message;}
}