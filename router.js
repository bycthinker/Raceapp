(()=>{
const frame=document.getElementById('race-view'),status=document.getElementById('shell-status');
const routes=new Set(['/','/index.html','/local.html','/online','/online.html','/atelier','/atelier.html','/tutorial','/tutorial.html','/stats','/stats.html','/compte','/compte.html']);
function publicURL(value){
 const url=new URL(value,location.origin);
 if(url.origin!==location.origin)return null;
 if(url.pathname.startsWith('/_view/'))url.pathname=url.pathname.slice(6);
 if(!routes.has(url.pathname))return null;
 return url;
}
function viewURL(url){const v=new URL(url.href);v.pathname='/_view'+v.pathname;return v.href;}
let current=publicURL(location.href),pending=null;
function navigate(value,{replace=false}={}){
 const url=publicURL(value);if(!url)return false;
 const href=url.pathname+url.search+url.hash;
 if(location.pathname+location.search+location.hash!==href)history[replace?'replaceState':'pushState']({raceapp:true},'',href);
 current=url;pending=url.href;status.hidden=false;
 // Replace rather than append a nested history entry; the shell owns navigation.
 try{frame.contentWindow.location.replace(viewURL(url));}catch{frame.src=viewURL(url);}
 return true;
}
function sync(value,replace=true){
 const url=publicURL(value);if(!url)return;
 current=url;const href=url.pathname+url.search+url.hash;
 if(location.pathname+location.search+location.hash!==href)history[replace?'replaceState':'pushState']({raceapp:true},'',href);
}
window.RaceRouter={navigate,sync,publicURL:value=>publicURL(value)?.href};
frame.addEventListener('load',()=>{
 try{
  const w=frame.contentWindow,url=publicURL(w.location.href);
  if(!url)return;
  if(pending&&url.href!==pending)return;
  pending=null;sync(url.href);document.title=w.document.title||'Raceapp';status.hidden=true;
  w.focus();
 }catch{status.hidden=true;}
});
window.addEventListener('popstate',()=>{
 const url=publicURL(location.href);if(!url)return;
 // Use the existing screen's exit confirmation for an active game when possible.
 try{const w=frame.contentWindow;if(w.RaceView?.canLeave&&!w.RaceView.canLeave()){history.pushState({raceapp:true},'',current.href);return;}}catch{}
 navigate(url.href,{replace:true});
});
history.replaceState({raceapp:true},'',location.href);
navigate(current?.href||location.origin+'/',{replace:true});
})();
