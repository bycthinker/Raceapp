export async function mount(scope){
 const {document,signal}=scope,el=id=>document.getElementById(id),status=el('master-status');
 await RaceProfile.ready;if(signal.aborted)return;
 const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 if(!RaceProfile.user){status.textContent='Connecte-toi avec ton compte Master. ';const a=node('a','Se connecter');a.href=RaceProfile.accountLink();status.append(a);return;}
 let busy=false;
 async function action(body){if(busy)return;busy=true;status.textContent='Enregistrement…';try{await RaceProfile.request('/api/master',body);if(!signal.aborted)await refresh();}catch(e){if(!signal.aborted)status.textContent=e.message;}finally{busy=false;}}
 async function refresh(){
  try{
   const data=await RaceProfile.request('/api/master');if(signal.aborted)return;el('master-content').hidden=false;status.textContent='Accès Master autorisé.';
   const metrics=el('master-metrics');metrics.replaceChildren();const st=data.stats;
   for(const [label,value] of [['Comptes',st.accounts],['Connectés (90 s)',st.online],['Actifs aujourd’hui (UTC)',st.daily],['Actifs sur 7 jours',st.weekly],['Résultats pilotes',st.results],['Forfaits',st.forfeits],['Retours ouverts',st.openFeedback]]){const box=node('div',undefined,'beta-metric');box.append(node('strong',String(value)),node('small',label));metrics.append(box);}
   el('master-activity').textContent='Activité UTC : '+st.activity.map(x=>x.day+' : '+x.n).join(' · ')+(st.returnToday?' | Actifs hier déjà revenus aujourd’hui : '+st.returnToday.returned+'/'+st.returnToday.cohort:'')+' | Résultats par mode : '+st.modes.map(x=>x.mode+' '+x.n).join(' · ');
   el('master-mail').textContent=st.mailReady?'Configuration e-mail présente (livraison à tester).':'E-mail non configuré : inscription publique bloquée.';
   const list=el('master-feedback');list.replaceChildren();if(!data.feedback.length)list.textContent='Aucun retour.';
   for(const f of data.feedback){const card=node('article',undefined,'beta-item'),select=node('select'),reply=node('textarea'),btn=node('button','Enregistrer la réponse');for(const [v,t] of [['new','Reçu'],['review','En cours'],['resolved','Traité']]){const opt=node('option',t);opt.value=v;select.append(opt);}select.value=f.status;reply.value=f.reply;reply.maxLength=2000;reply.rows=3;reply.placeholder='Réponse visible par le joueur';btn.type='button';btn.onclick=()=>void action({action:'feedback',id:f.id,status:select.value,reply:reply.value});card.append(node('strong',f.name+' · '+f.kind),node('p',f.message),node('small',f.context),select,reply,btn);list.append(card);}
   el('master-pilots').replaceChildren(...data.pilots.map(p=>node('p',p.name+' · '+p.elo+' Elo · '+(p.faction||'Sans écurie')+' · '+(Number(p.seen)>Date.now()-90000?p.status:'Hors ligne'))));
   el('master-rotation').textContent=data.rotation.catalogue.map(x=>x.name+(data.rotation.active.includes(x.id)?' (actif)':'')).join(' · ');
   const announcements=el('master-announcements');announcements.replaceChildren();for(const a of data.announcements){const card=node('article',undefined,'beta-item');card.append(node('strong',a.title),node('p',a.message),node('small',a.published?'Publié':'Retiré'));if(a.published){const btn=node('button','Retirer');btn.type='button';btn.onclick=()=>void action({action:'unpublish',id:a.id});card.append(btn);}announcements.append(card);}
  }catch(e){if(!signal.aborted){el('master-content').hidden=true;status.textContent=e.message+' Identifiant de ton compte (pour la configuration Render) : '+RaceProfile.user.id;}}
 }
 el('master-refresh').onclick=refresh;
 el('master-announce').onsubmit=e=>{e.preventDefault();void action({action:'announce',title:el('master-title').value,message:el('master-message').value});};
 el('master-import').onsubmit=async e=>{e.preventDefault();try{const file=el('master-file').files[0];if(!file||file.size>60000)throw Error('Fichier trop volumineux.');await action({action:'import',file:JSON.parse(await file.text())});}catch(e){status.textContent=e.message;}};
 await refresh();
}