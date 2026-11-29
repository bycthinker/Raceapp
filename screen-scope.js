export function createScope(root){
 const controller=new AbortController(), signal=controller.signal;
 const timeouts=new Set(), intervals=new Set(), frames=new Set(), ready=[];
 const guard=fn=>typeof fn==='function'?function(...args){if(!signal.aborted)return fn.apply(this,args);}:fn;
 function listener(target,type,fn,opts){
   if(type==='DOMContentLoaded'){ready.push(guard(fn));return;}
   target.addEventListener(type,guard(fn),{...(typeof opts==='boolean'?{capture:opts}:opts),signal});
 }
 const doc=new Proxy(document,{get(target,key){
   if(key==='body')return root;
   if(key==='getElementById')return id=>root.querySelector('#'+CSS.escape(id));
   if(key==='querySelector'||key==='querySelectorAll')return root[key].bind(root);
   if(key==='addEventListener')return (...args)=>listener(document,...args);
   const v=Reflect.get(target,key,target);return typeof v==='function'?v.bind(target):v;
 }});
 const win=new Proxy(window,{get(target,key){
   if(key==='document')return doc;
   if(key==='addEventListener')return (...args)=>listener(window,...args);
   const v=Reflect.get(target,key,target);return typeof v==='function'?v.bind(target):v;
 }});
 const scope={document:doc,window:win,signal,ready,
 setTimeout(fn,ms,...args){if(signal.aborted)return 0;const id=window.setTimeout(()=>{timeouts.delete(id);guard(fn)(...args);},ms);timeouts.add(id);return id;},
 clearTimeout(id){timeouts.delete(id);window.clearTimeout(id);},
 setInterval(fn,ms,...args){if(signal.aborted)return 0;const id=window.setInterval(guard(fn),ms,...args);intervals.add(id);return id;},
 clearInterval(id){intervals.delete(id);window.clearInterval(id);},
 requestAnimationFrame(fn){if(signal.aborted)return 0;const id=window.requestAnimationFrame(t=>{frames.delete(id);guard(fn)(t);});frames.add(id);return id;},
 cancelAnimationFrame(id){frames.delete(id);window.cancelAnimationFrame(id);},
 async flush(){for(const fn of ready)await fn(new Event('DOMContentLoaded'));},
 dispose(){controller.abort();for(const id of timeouts)window.clearTimeout(id);for(const id of intervals)window.clearInterval(id);for(const id of frames)window.cancelAnimationFrame(id);root.remove();}
 };
 return scope;
}
