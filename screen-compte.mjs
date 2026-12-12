
export async function mount(scope){
const {document,window,signal,setTimeout,clearTimeout,setInterval,clearInterval,requestAnimationFrame,cancelAnimationFrame}=scope;
await (async()=>{
  const el=id=>document.getElementById(id);
  const profile=RaceProfile;
  const fallback=new URL('index.html',location.href);
  let back=fallback;
  try {
    const input=new URLSearchParams(location.search).get('retour');
    const target=new URL(input||fallback,location.href);
    if (target.origin===location.origin && ['http:','https:'].includes(target.protocol)
        && ['/','/index.html','/online','/online.html','/stats','/stats.html','/local.html'].includes(target.pathname)) back=target;
  } catch {}
  el('return').href=back.href;
  await profile.ready;if(signal.aborted)return;
  const user=profile.user;
  el('access').hidden=Boolean(user) || !profile.available;
  el('my-history').hidden=!user;
  el('guest').textContent=user?'Se déconnecter et jouer en invité':'Continuer en invité';
  if(user){
    const name=document.createElement('span');name.translate=false;name.textContent=user.name;
    el('session').replaceChildren('Connecté en tant que ',name,'.');
  }else el('session').textContent=
    profile.available?'Retrouve ton pilote et tes courses.':'Le compte pilote nécessite le serveur Raceapp. Le jeu local reste accessible.';
  const meta=await profile.request('/api/account').catch(()=>({}));if(signal.aborted)return;
  el('privacy-owner').textContent=meta.privacy?.controller&&meta.privacy?.contact?'Responsable : '+meta.privacy.controller+' · Contact : '+meta.privacy.contact:'Responsable et contact à configurer avant ouverture publique.';
  el('email-settings').hidden=!user;el('push-settings').hidden=!user;
  el('friends-settings').hidden=!user;el('game-invitations').hidden=!user;
  if(user){
    let busy=false,invBusy=false;
    void profile.request('/api/factions').then(data=>{if(signal.aborted)return;const f=data.factions.find(f=>f.id===data.me);el('profile-faction').textContent=f?f.symbol+' '+f.name:'Aucune écurie sélectionnée.';}).catch(()=>{});
    void profile.request('/api/achievements').then(data=>{if(signal.aborted)return;const target=el('profile-trophies');target.replaceChildren();for(const a of data.items.filter(a=>data.favorites.includes(a.id))){const medal=document.createElement('span');medal.className='favorite-medal '+a.tier;medal.textContent='🏆 '+a.name;target.append(medal);}if(!data.favorites.length)target.textContent='Aucun trophée favori.';}).catch(()=>{});
    async function refreshInvites(){if(invBusy||signal.aborted)return;invBusy=true;try{const data=await profile.request('/api/invitations');if(signal.aborted)return;const list=el('game-invite-list');list.replaceChildren();if(!data.invites.length){list.textContent='Aucune invitation active.';return;}for(const i of data.invites){const row=document.createElement('div');row.className='friend-row';const label=document.createElement('strong');label.textContent=i.from+' · '+i.circuit+' · '+(i.teamMode==='relay'?'Relais · ':i.teamMode==='team'?'2 contre 2 · ':'')+(i.deferred?'Différé':'Direct');row.append(label);for(const [action,title] of [['accept','Rejoindre'],['decline','Refuser']]){const btn=document.createElement('button');btn.type='button';btn.className='secondary';btn.textContent=title;btn.onclick=async()=>{if(invBusy)return;invBusy=true;try{const result=await profile.request('/api/invitations',{action,id:i.id});if(signal.aborted)return;if(result.url){if(window.RaceView)RaceView.navigate(result.url);else location.href=result.url;}else el('game-invite-status').textContent=result.message;}catch(e){if(!signal.aborted)el('game-invite-status').textContent=e.message;}finally{invBusy=false;void refreshInvites();}};row.append(btn);}list.append(row);}}catch(e){if(!signal.aborted)el('game-invite-status').textContent=e.message;}finally{invBusy=false;}}
    el('game-invite-refresh').onclick=refreshInvites;void refreshInvites();setInterval(refreshInvites,20000);
    const message=t=>el('friends-feedback').textContent=t;
    function renderFriends(data){
      el('friends-count').textContent='('+data.incoming.length+')';
      for(const [id,names,actions] of [['friends-incoming',data.incoming,[['accept','Accepter'],['decline','Refuser']]],['friends-list',data.friends,[['remove','Retirer']]],['friends-outgoing',data.outgoing,[['cancel','Annuler']]]]){
        const target=el(id);target.replaceChildren();
        if(!names.length){const empty=document.createElement('p');empty.className='form-help';empty.textContent='Aucun pilote.';target.append(empty);}
        for(const name of names){const row=document.createElement('div');row.className='friend-row';const label=document.createElement('strong');label.translate=false;label.textContent=name;if(id==='friends-list'){const presence=data.presence?.find(p=>p.name===name)?.status??'offline';const dot=document.createElement('span');dot.className='presence-dot '+presence;dot.title=presence==='online'?'Disponible':presence==='racing'?'En course':'Hors ligne';label.prepend(dot);const state=document.createElement('small');state.textContent=' · '+dot.title;label.append(state);}row.append(label);
          if(id==='friends-list'){for(const [mode,title] of [['','Inviter en direct'],['async','Inviter en différé']]){const link=document.createElement('a');link.textContent=title;link.href='/online.html?'+(mode?'mode=async&':'')+'inviter='+encodeURIComponent(name);row.append(link);}}
          for(const [action,title] of actions){const btn=document.createElement('button');btn.type='button';btn.className='secondary';btn.textContent=title;btn.onclick=()=>{if(action==='remove'&&!confirm('Retirer '+name+' de tes amis ?'))return;void change(action,name);};row.append(btn);}target.append(row);}
      }
    }
    async function refresh(){if(busy||signal.aborted)return;busy=true;try{const data=await profile.request('/api/friends');if(!signal.aborted)renderFriends(data);}catch(e){if(!signal.aborted)message(e.message);}finally{busy=false;}}
    async function change(action,name){if(busy||signal.aborted)return;busy=true;try{const data=await profile.request('/api/friends',{action,name});if(!signal.aborted){renderFriends(data);message(data.message);}}catch(e){if(!signal.aborted)message(e.message);}finally{busy=false;}}
    el('friend-form').onsubmit=e=>{e.preventDefault();void change('send',el('friend-name').value.trim());};
    el('friends-refresh').onclick=refresh;void refresh();setInterval(refresh,20000);
  }
  el('email-status').textContent=user?.emailVerified?'Adresse vérifiée : '+user.email:'Ajoute et vérifie ton adresse pour récupérer ton compte.';
  const feedback=msg=>el('feedback').textContent=msg;
  const perform=async fn=>{try{await fn();}catch(e){feedback(e.message);}};
  el('link-email').onsubmit=e=>{e.preventDefault();void perform(async()=>{await profile.request('/api/account/email',{email:el('new-email').value,password:el('email-password').value,notice:el('email-notice').checked});el('email-password').value='';feedback('Vérifie ta boîte e-mail.');});};
  el('forgot').onclick=()=>perform(async()=>{await profile.request('/api/account/forgot',{email:el('handle').value});feedback('Si cette adresse est associée à un compte vérifié, un lien sera envoyé.');});
  el('push-on').onclick=()=>perform(async()=>{await RacePush.enable();feedback('Notifications activées sur cet appareil.');});
  el('push-off').onclick=()=>perform(async()=>{await RacePush.disable();feedback('Notifications désactivées sur cet appareil.');});
  const link=new URLSearchParams(location.hash.slice(1));
  if(link.has('verify')){await perform(async()=>{await profile.request('/api/account/verify',{token:link.get('verify')});history.replaceState(null,'',location.pathname+location.search);feedback('Adresse vérifiée. Connecte-toi avec ton e-mail.');});}
  if(link.has('reset')){el('reset-settings').hidden=false;el('access').hidden=true;el('reset-form').onsubmit=e=>{e.preventDefault();void perform(async()=>{await profile.request('/api/account/reset',{token:link.get('reset'),password:el('reset-password').value});history.replaceState(null,'',location.pathname+location.search);el('reset-settings').hidden=true;el('access').hidden=false;feedback('Mot de passe modifié. Reconnecte-toi.');});};}
  let action='login';
  function select(next) {
    action=next;
    const register=next==='register';
    el('login').setAttribute('aria-pressed',String(!register));
    el('register').setAttribute('aria-pressed',String(register));
    el('handle-label').textContent=register?'Pseudo public':'Adresse e-mail ou ancien pseudo';el('register-email').hidden=!register;el('email').required=register;el('notice-label').hidden=!register;el('notice').required=register;
    el('password').autocomplete=register?'new-password':'current-password';
    el('password').minLength=register?10:1;
    el('password-help').hidden=!register;
    el('submit').textContent=register?'Créer mon compte':'Se connecter';
    el('feedback').textContent='';
  }
  el('login').onclick=()=>select('login');el('register').onclick=()=>select('register');
  el('auth').onsubmit=async event=>{
    event.preventDefault();el('submit').disabled=true;
    try {
      await profile.request('/api/account/'+action,{locale:RaceLang.locale,name:el('handle').value,password:el('password').value,email:action==='register'?el('email').value:undefined,notice:el('notice').checked});
      (window.RaceView?RaceView.navigate(back.href,true):location.replace(back.href));
    } catch(error) {el('feedback').textContent=error.message;}
    finally {el('submit').disabled=false;}
  };
  el('guest').onclick=async()=>{
    el('guest').disabled=true;
    try { if (user){await RacePush.disable().catch(()=>{});await profile.request('/api/account/logout',{});}(window.RaceView?RaceView.navigate(back.href,true):location.replace(back.href)); }
    catch(error){el('feedback').textContent=error.message;el('guest').disabled=false;}
  };
})();

}
