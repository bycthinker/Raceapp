// Loaded once, before the SPA mounts. The browser's install event may arrive
// before the home screen exists, so retain it across navigation.
globalThis.RaceInstall=(()=>{
 const standalone=()=>Boolean(navigator.standalone===true||window.matchMedia('(display-mode: standalone)').matches||window.matchMedia('(display-mode: window-controls-overlay)').matches);
 let promptEvent=null,installedThisSession=false;
 const listeners=new Set();
 const emit=()=>{for(const fn of listeners)try{fn();}catch{}};
 window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();promptEvent=event;emit();});
 window.addEventListener('appinstalled',()=>{installedThisSession=true;promptEvent=null;emit();});
 for(const mode of ['standalone','window-controls-overlay'])window.matchMedia('(display-mode: '+mode+')').addEventListener?.('change',emit);
 if('serviceWorker' in navigator&&window.isSecureContext)navigator.serviceWorker.register('/sw.js',{scope:'/'}).catch(error=>console.warn('TacticLap PWA:',error.message));
 function platform(ua=navigator.userAgent,device=navigator.platform,touches=navigator.maxTouchPoints){
  if(/iPhone|iPad|iPod/i.test(ua)||/Mac/i.test(device||'')&&touches>1)return 'ios';
  if(/Android/i.test(ua))return 'android';
  if(/Macintosh|Mac OS X/i.test(ua))return 'mac';
  return 'pc';
 }
 function guidance(kind=platform(),ua=navigator.userAgent){
  if(kind==='ios')return ['Ouvre TacticLap dans Safari.','Appuie sur le bouton Partager (ou le menu … puis Partager).','Choisis « Sur l’écran d’accueil » / « Ajouter à l’écran d’accueil ».','Si l’option apparaît, active « Ouvrir comme app web », puis appuie sur Ajouter.'];
  if(kind==='android')return ['Ouvre TacticLap dans Chrome.','Appuie sur le menu ⋮ en haut du navigateur.','Choisis « Ajouter à l’écran d’accueil », puis « Installer » si proposé.','Confirme. TacticLap apparaît dans tes applications ou sur ton écran d’accueil.'];
  if(kind==='mac'&&/Safari/i.test(ua)&&!/Chrome|Chromium|Edg|OPR/i.test(ua))return ['Ouvre TacticLap dans Safari (macOS Sonoma ou version ultérieure).','Choisis Fichier → Ajouter au Dock, ou le bouton Partager → Ajouter au Dock.','Confirme pour ouvrir TacticLap comme une application.'];
  if(/Edg\//i.test(ua))return ['Ouvre le menu … de Microsoft Edge.','Choisis Applications → Installer ce site en tant qu’application (le libellé peut varier).','Confirme et ouvre TacticLap depuis le menu Démarrer ou la barre des tâches.'];
  return ['Ouvre TacticLap dans Chrome ou Microsoft Edge.','Clique sur l’icône d’installation dans la barre d’adresse, si elle apparaît.','Dans Chrome, cherche aussi « Installer la page en tant qu’application » dans le menu ⋮ ; dans Edge, cherche Applications.','Confirme pour retrouver TacticLap dans tes applications.'];
 }
 async function install(){
  if(standalone()||installedThisSession)return 'installed';
  const event=promptEvent;if(!event)return 'manual';
  promptEvent=null;emit();
  try{await event.prompt();const choice=await event.userChoice;if(choice.outcome==='accepted')return 'accepted';return 'dismissed';}catch{return 'manual';}finally{emit();}
 }
 function subscribe(fn,signal){listeners.add(fn);signal?.addEventListener('abort',()=>listeners.delete(fn),{once:true});fn();return ()=>listeners.delete(fn);}
 return {platform,guidance,install,subscribe,state:()=>({installed:standalone()||installedThisSession,canPrompt:!!promptEvent})};
})();
