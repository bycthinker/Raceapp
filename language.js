globalThis.RaceLang=(()=>{
  const names={fr:'Français',en:'English','pt-BR':'Português (Brasil)'};
  const key='tacticlap.language', messages=globalThis.RaceMessages;
  let locale=new URLSearchParams(location.search).get('lang');
  if(!Object.hasOwn(names,locale))try{locale=localStorage.getItem(key)}catch{}
  if(!Object.hasOwn(names,locale))locale='fr';
  const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const phrases=Object.keys(messages).filter(s=>s.length>=3&&/\p{L}/u.test(s)).sort((a,b)=>b.length-a.length);
  const fragments=new RegExp('(?<![\\p{L}\\p{N}])('+phrases.map(escape).join('|')+')(?![\\p{L}\\p{N}])','gu');
  function t(value){
    if(locale==='fr'||typeof value!=='string'||!/[a-zÀ-ÿ]/i.test(value))return value;
    const source=value.trim(), normalized=source.replace(/\s+/g,' '),i=locale==='en'?0:1;
    const translated=messages[normalized]?.[i]??source.replace(fragments,s=>messages[s][i])
      .replace(/\b([1-4])(?:er|e)\b/g,(_,n)=>n+(i?'º':['','st','nd','rd','th'][n]));
    return value.replace(source,()=>translated);
  }
  const originals=new WeakMap(),attrs=['title','aria-label','placeholder','alt','label','aria-valuetext'];
  function update(node,attr){
    const value=attr?node.getAttribute(attr):node.data;
    if(!value)return;
    const saved=originals.get(node)??{};
    const source=saved[attr]?.output===value?saved[attr].source:value;
    const output=t(source);
    if(output===value)return;
    saved[attr]={source,output};originals.set(node,saved);
    if(attr)node.setAttribute(attr,output);
    else{
      const p=node.parentElement;
      if(p?.tagName==='OPTION'&&!p.hasAttribute('value'))p.value=p.value;
      node.data=output;
    }
  }
  const skip='script,style,textarea,[translate="no"],[contenteditable],#rotation-preview figcaption,#track option,.player-name,#circuit-title,#cinema-track-name,#home-friends strong';
  function scan(node){
    if(!node)return;
    if(node.nodeType===3){
      if(node.parentElement?.matches('.pilot-name')&&!/^Joueur [1-4]$|^Amateur$/.test(originals.get(node)?.['']?.source??node.data))return;
      if(!node.parentElement?.closest(skip))update(node,'');
      return;
    }
    if(node.nodeType!==1||node.closest(skip)||node.matches('path,circle,rect,line,polygon,use,polyline'))return;
    if(node.hasAttributes())for(const a of attrs)if(node.hasAttribute(a))update(node,a);
    for(const child of node.childNodes)scan(child);
  }
  const observer=new MutationObserver(records=>{
    for(const r of records){
      if(r.type==='childList'){for(const n of r.addedNodes)if(n.isConnected)scan(n)}
      else if(r.target.isConnected)scan(r.target);
    }
  });
  function refresh(){
    document.documentElement.lang=locale;
    document.querySelectorAll('[data-language]').forEach(s=>s.value=locale);
    scan(document.body);scan(document.querySelector('title'));
  }
  function apply(next){
    locale=next;
    try{localStorage.setItem(key,next)}catch{}
    refresh();
  }
  function mount(root,user){
    if(Object.hasOwn(names,user?.locale))apply(user.locale);
    const anchor=root.querySelector('.home-settings summary,.profile-page h1')??(root===document?root.querySelector('header h1'):null);
    if(anchor&&!root.querySelector('[data-language]')){
      const label=document.createElement('label'),select=document.createElement('select');
      label.className='language-setting'; label.append('Langue',select);
      select.dataset.language='';select.translate=false;
      for(const [code,name] of Object.entries(names))select.add(new Option(name,code));
      select.value=locale;
      select.onchange=async()=>{
        const next=select.value;
        if(user){
          select.disabled=true;
          try{
            await RaceProfile.request('/api/account/language',{owner:user.id,locale:next});
            user.locale=next;
            if(RaceProfile.user?.id!==user.id)return;
            RaceProfile.user.locale=next;
          }catch{
            select.value=locale;alert('Impossible d’enregistrer la langue. Réessaie.');return;
          }finally{select.disabled=false}
        }
        apply(next);
      };
      anchor.after(label);
    }
    refresh();
  }
  for(const name of ['alert','confirm','prompt']){
    const fn=window[name].bind(window);
    window[name]=(message,...rest)=>fn(t(message),...rest);
  }
  document.documentElement.lang=locale;
  observer.observe(document.documentElement,{subtree:true,characterData:true,childList:true,attributes:true,attributeFilter:attrs});
  document.addEventListener('DOMContentLoaded',()=>{
    if(!document.getElementById('shell-status')&&document.querySelector('#pen'))mount(document,null);
    else refresh();
  },{once:true});
  return {mount,refresh,t,get locale(){return locale},get formatLocale(){return locale==='fr'?'fr-BE':locale==='en'?'en-US':locale}};
})();
