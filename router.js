import {createScope} from '/screen-scope.js';
const routes=new Map([['/','index'],['/index.html','index'],['/local.html','local'],['/online','online'],['/online.html','online'],['/atelier','atelier'],['/atelier.html','atelier'],['/tutorial','tutorial'],['/tutorial.html','tutorial'],['/stats','stats'],['/stats.html','stats'],['/compte','compte'],['/compte.html','compte'],['/garage','garage'],['/garage.html','garage'],['/achievements.html','achievements'],['/ranking.html','ranking'],['/factions.html','factions'],['/feedback.html','feedback'],['/master.html','master'],['/cinema.html','cinema']]);
const modules={feedback:()=>import('/screen-feedback.mjs?v=09174'),master:()=>import('/screen-master.mjs?v=09174'),cinema:()=>import('/screen-cinema.mjs?v=09177'),factions:()=>import('/screen-factions.mjs?v=09174'),ranking:()=>import('/screen-ranking.mjs?v=09174'),index:()=>import('/screen-home.mjs?v=09179'),achievements:()=>import('/screen-achievements.mjs?v=09174'),garage:()=>import('/screen-garage.mjs?v=09174'),local:()=>import('/screen-local.mjs?v=09177'),online:()=>import('/screen-online.mjs?v=09174'),atelier:()=>import('/screen-atelier.mjs?v=09174'),tutorial:()=>import('/screen-tutorial.mjs?v=09176'),compte:()=>import('/screen-compte.mjs?v=09174')};
const status=document.getElementById('shell-status');
let active=null,sequence=0,styles=[],current=new URL(location.href),loading=false;
function publicURL(value){const url=new URL(value,location.href);if(url.origin!==location.origin)return null;if(url.pathname.startsWith('/_view/'))url.pathname=url.pathname.slice(6);return routes.has(url.pathname)?url:null;}
const href=u=>u.pathname+u.search+u.hash;
async function navigate(value,{replace=false,pop=false}={}){
 const url=publicURL(value);if(!url)return false;
 const id=++sequence;loading=true;status.hidden=false;status.textContent='TacticLap · Chargement…';
 try{
   const key=url.pathname==='/'&&url.searchParams.has('salle')?'online':routes.get(url.pathname);
   const response=await fetch('/_view/'+key+'.html',{cache:'no-store'});
   if(!response.ok)throw Error('Écran indisponible');
   const parsed=new DOMParser().parseFromString(await response.text(),'text/html');
   const screenModule=modules[key]?await modules[key]():null;
   const pad=await import('/screen-pad.mjs?v=09174');
   if(id!==sequence)return false;
   active?.dispose();active=null;
   for(const style of styles)style.remove();styles=[];
   const waits=[];
   for(const node of parsed.querySelectorAll('style,link[rel="stylesheet"]')){
     const style=document.importNode(node,true);
     if(style.tagName==='LINK'){const cssURL=new URL(node.getAttribute('href'),location.origin+'/');cssURL.searchParams.set('v','09175');style.href=cssURL.href;waits.push(new Promise(resolve=>{style.onload=style.onerror=resolve;setTimeout(resolve,2000);}));}
     document.head.append(style);styles.push(style);
   }
   if(!pop&&href(url)!==href(new URL(location.href)))history[replace?'replaceState':'pushState']({raceapp:true},'',href(url));
   current=url;
   document.title=parsed.title||'TacticLap';
   document.body.className=parsed.body.className;document.body.style.cssText=parsed.body.style.cssText;
   document.documentElement.className=parsed.documentElement.className;
   const root=document.createElement('div');root.id='race-screen';
   for(const node of [...parsed.body.childNodes])if(node.nodeName!=='SCRIPT')root.append(document.importNode(node,true));
   for(const script of root.querySelectorAll('script,style,link[rel="stylesheet"]'))script.remove();
   document.body.append(root);
   const scope=createScope(root);active=scope;
   RaceView.canLeave=()=>true;
   // Refresh account after login/logout and keep the service object stable between screens.
   RaceProfile.ready=RaceProfile.refresh();
   await Promise.all(waits);
   if(id!==sequence||scope.signal.aborted)return false;
   await RaceProfile.ready;
   if(id!==sequence||scope.signal.aborted)return false;
   if(['local','online','tutorial'].includes(key)&&RaceProfile.user&&RaceProfile.user.faction===null){
     return navigate('factions.html?choix=1&retour='+encodeURIComponent(href(url)),{replace:true});
   }
   RaceLang.mount(root,RaceProfile.user);
   await pad.mount(scope);
   if(screenModule)await screenModule.mount(scope);
   if(id!==sequence||scope.signal.aborted)return false;
   await scope.flush();
   await RaceProfile.render(root);
   if(key==='stats')await RaceHistory.display(root);
   const b=root.querySelector('#music-toggle'),v=root.querySelector('#music-volume');
   if(b&&v)RaceAudio.bindControls(b,v,document,scope.signal);
   if(id!==sequence||scope.signal.aborted)return false;
   RaceLang.refresh();
   status.hidden=true;window.scrollTo(0,0);void RacePresence.ping(true);return true;
 }catch(error){if(id===sequence){console.error(error);status.textContent='Impossible de charger cet écran. ';const retry=document.createElement('button');retry.textContent='Réessayer';retry.onclick=()=>navigate(url.href,{replace:true});status.append(retry);}return false;}
 finally{if(id===sequence)loading=false;}
}
window.RaceRouter={navigate,publicURL:v=>publicURL(v)?.href};
window.RaceView={navigate:(v,replace=false)=>navigate(v,{replace}),publicURL:v=>publicURL(v)?.href||new URL(v,location.href).href,canLeave:()=>true};
document.addEventListener('click',e=>{
 if(e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
 const a=e.target.closest?.('a[href]');if(!a||a.download||a.target&&a.target!=='_self'||a.getAttribute('href').startsWith('#'))return;
 const url=publicURL(a.href);if(url){e.preventDefault();if(RaceView.canLeave())navigate(url.href);}
});
document.addEventListener('submit',e=>{
 if(e.defaultPrevented)return;
 const form=e.target;if(!form.hasAttribute('action')||form.method.toLowerCase()!=='get')return;
 const url=publicURL(form.action);if(url){e.preventDefault();if(RaceView.canLeave())navigate(url.href);}
});
window.addEventListener('popstate',()=>{if(!loading&&!RaceView.canLeave()){history.pushState({raceapp:true},'',href(current));return;}navigate(location.href,{pop:true});});
history.replaceState({raceapp:true},'',location.href);
navigate(location.href,{replace:true});
