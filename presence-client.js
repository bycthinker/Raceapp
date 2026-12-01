globalThis.RacePresence=(()=>{
 let sending=false,last=0;
 async function ping(force=false){
  if(document.hidden||!RaceProfile.user||sending||(!force&&Date.now()-last<25000))return;
  sending=true;
  const path=location.pathname,playing=Boolean(document.querySelector('#race-screen .shell.playing')),local=playing&&path==='/local.html';
  const code=new URLSearchParams(location.search).get('salle');
  try{await RaceProfile.request('/api/presence',{playing,local,code});last=Date.now();}catch{}finally{sending=false;}
 }
 setInterval(()=>ping(),30000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)void ping(true);});
 return {ping};
})();