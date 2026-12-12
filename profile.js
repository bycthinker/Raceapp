// La session est portée par le cookie du serveur. Le jeu local fonctionne aussi hors ligne.
globalThis.RaceProfile = (() => {
  const profile={user:null,available:false};
  async function request(path,body,extra={}) {
    const response=await fetch(path,{method:body===undefined?'GET':'POST',
      credentials:'same-origin',cache:'no-store',
      ...(body===undefined?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),
      signal:AbortSignal.timeout(7000),...extra});
    const data=await response.json();
    if (!response.ok) throw new Error(data.error || 'Connexion au serveur impossible.');
    return data;
  }
  profile.refresh=async()=>{
    if (location.protocol==='file:') return;
    try {
      const data=await request('/api/account');
      profile.user=data.user;profile.progress=data.progress;profile.available=true;
    } catch {}
  };
  profile.ready=profile.refresh();
  // Une page restaurée peut appartenir à un compte qui vient d’être déconnecté.
  window.addEventListener('pageshow',async event=>{
    if(!event.persisted || !profile.available)return;
    try {
      const data=await request('/api/account');
      if((data.user?.id || null)!==(profile.user?.id || null))location.reload();
    }catch{}
  });
  profile.request=request;
  profile.accountLink=()=>{
    const target=new URL('compte.html',location.href);
    const here=new URL(window.RaceView?RaceView.publicURL(location.href):location.href);
    target.searchParams.set('retour',here.pathname+here.search);
    return target.href;
  };
  profile.render=async(root=document)=>{
    await profile.ready;
    if(profile.user&&profile.progress){
      const p=profile.progress;
      for(const panel of root.querySelectorAll('[data-progression]')){
        panel.hidden=false;
        const title=document.createElement('strong');title.textContent='Niveau '+p.level+' · '+p.title;
        const label=document.createElement('span');label.textContent=p.xp.toLocaleString(globalThis.RaceLang?.formatLocale??'fr-BE')+' XP'+(p.next?' / '+p.next.toLocaleString(globalThis.RaceLang?.formatLocale??'fr-BE')+' XP':'');
        const bar=document.createElement('progress');bar.max=p.next?p.next-p.floor:1;bar.value=p.next?p.xp-p.floor:1;
        panel.replaceChildren(title,label,bar);
      }
    }
    for (const link of root.querySelectorAll('[data-profile]')) {
      link.textContent=profile.user ? profile.user.name+' · Mon compte' : 'Invité · Se connecter';
      link.href=profile.accountLink();
    }
  };
  document.addEventListener('DOMContentLoaded',()=>profile.render());
  return profile;
})();
