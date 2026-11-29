(()=>{
if(window.parent===window)return;
let router;try{router=parent.RaceRouter;}catch{}if(!router)return;
const toPublic=value=>router.publicURL(new URL(value,location.href).href);
window.RaceView={
 navigate(value,replace=false){const url=toPublic(value);if(url)return router.navigate(url,{replace});location.href=value;},
 publicURL:value=>toPublic(value)||new URL(value,location.href).href,
 canLeave:()=>true
};
document.addEventListener('click',e=>{
 if(e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
 const a=e.target.closest?.('a[href]');if(!a||a.download||a.target&&a.target!=='_self'||a.getAttribute('href').startsWith('#'))return;
 const url=toPublic(a.href);if(url){e.preventDefault();router.navigate(url);}
});
document.addEventListener('submit',e=>{
 if(e.defaultPrevented)return;
 const form=e.target;if(!form.hasAttribute('action')||form.method.toLowerCase()!=='get')return;
 const url=toPublic(form.action);if(url){e.preventDefault();router.navigate(url);}
});
for(const method of ['replaceState','pushState']){
 const original=history[method].bind(history);
 history[method]=function(state,title,url){
   original(state,title,url);
   router.sync(location.href,method==='replaceState');
 };
}
window.addEventListener('hashchange',()=>router.sync(location.href));
})();
