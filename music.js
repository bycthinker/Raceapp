(()=>{
let audio,timer,gain,next=0,step=0,starting=false,phase=0,anchor=0;
const button=document.getElementById('service-music-toggle')||document.getElementById('music-toggle'),volume=document.getElementById('service-music-volume')||document.getElementById('music-volume');
if(!button||!volume)return;
let shared;try{if(parent!==window)shared=parent.RaceAudio;}catch{}
if(shared?.bindControls){globalThis.RaceAudio=shared;shared.bindControls(button,volume,document);return;}
const notes=[60,64,67,72,67,64,62,67,65,69,72,77,72,69,67,62,57,60,64,69,64,60,62,64,55,59,62,67,62,59,57,59];
const beat=.28,loop=notes.length*beat;
let wanted=true,resultPlayingUntil=0;
try{wanted=localStorage.getItem('raceapp:music')!=='off';volume.value=localStorage.getItem('raceapp:music-volume')||'20';phase=Number(sessionStorage.getItem('raceapp:music-phase'))||0;}catch{}
const update=()=>{button.textContent=wanted?'Couper la musique':'Activer la musique';button.setAttribute('aria-pressed',String(wanted));};
function tone(note,t,length,level,type){const osc=audio.createOscillator(),env=audio.createGain();osc.type=type;osc.frequency.value=440*2**((note-69)/12);env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(level,t+.015);env.gain.exponentialRampToValueAtTime(.0001,t+length);osc.connect(env).connect(gain);osc.start(t);osc.stop(t+length+.02);}
function tick(){
 if(!audio||audio.state!=='running')return;
 while(next<audio.currentTime+.18){
   if(next<audio.currentTime){const missed=Math.ceil((audio.currentTime-next)/beat);step+=missed;next+=missed*beat;}
   const n=notes[step%notes.length],duck=next<resultPlayingUntil?.23:1;
   tone(n,next,.24,.13*duck,'triangle');if(step%4===0)tone([48,53,45,43][Math.floor(step/8)%4],next,.55,.09*duck,'sine');step++;next+=beat;
 }
}
function save(){
 if(timer&&audio)phase=((audio.currentTime-anchor)%loop+loop)%loop;
 try{sessionStorage.setItem('raceapp:music-phase',String(phase));}catch{}
}
async function start(){
 if(!wanted||document.hidden||starting||timer)return;
 starting=true;
 try{
   if(!audio){const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;audio=new Audio();gain=audio.createGain();gain.gain.value=Number(volume.value)/100;gain.connect(audio.destination);}
   // Do not await a potentially blocked resume forever: a later trusted gesture retries.
   const resume=audio.resume();resume.catch(()=>{});
   await Promise.race([resume,new Promise(resolve=>setTimeout(resolve,200))]);
   if(audio.state!=='running'||!wanted||document.hidden||timer)return;
   anchor=audio.currentTime-phase;step=Math.ceil(phase/beat);next=anchor+step*beat;
   timer=setInterval(tick,70);tick();
 }catch{}finally{starting=false;}
}
function stop(){save();clearInterval(timer);timer=null;if(audio?.state==='running')audio.suspend().catch(()=>{});}
globalThis.RaceAudio={
 bindControls(b,v,doc,signal){
   const refresh=()=>{b.textContent=wanted?'Couper la musique':'Activer la musique';b.setAttribute('aria-pressed',String(wanted));v.value=volume.value;};
   refresh();
   b.addEventListener('click',()=>{button.click();refresh();});
   v.addEventListener('input',()=>{volume.value=v.value;volume.dispatchEvent(new Event('input'));});
   const activate=e=>{if(e.target!==b&&wanted)start();};
   if(!signal){for(const event of ['pointerdown','pointerup','touchend','keydown','click'])doc.addEventListener(event,activate,{capture:true,passive:true});}
   doc.defaultView.addEventListener('pageshow',refresh,{signal});
   doc.defaultView.addEventListener('storage',refresh,{signal});
   start();
 },
 result(kind){
 if(!wanted||!audio||audio.state!=='running'||document.hidden)return;
 const now=audio.currentTime+.025;if(now<resultPlayingUntil)return;
 const sequence=kind==='win'?[67,72,76,79,84]:kind==='loss'?[67,65,62,57]:[60,65,67,72];
 resultPlayingUntil=now+1.25;
 sequence.forEach((note,i)=>tone(note,now+i*.14,i===sequence.length-1?.46:.18,.30,'triangle'));
 if(kind==='win'){tone(60,now,.55,.13,'sine');tone(72,now+.56,.45,.12,'sine');}else if(kind==='loss')tone(45,now+.42,.45,.12,'sine');
}};
button.addEventListener('click',()=>{wanted=!wanted;try{localStorage.setItem('raceapp:music',wanted?'on':'off');}catch{}update();wanted?start():stop();});
volume.addEventListener('input',()=>{if(gain)gain.gain.value=Number(volume.value)/100;try{localStorage.setItem('raceapp:music-volume',volume.value);}catch{}});
function gesture(e){if(e.target===button||!wanted||document.hidden)return;if(starting&&audio?.state!=='running')audio?.resume().catch(()=>{});else start();}
for(const event of ['pointerdown','pointerup','touchend','keydown','click'])document.addEventListener(event,gesture,{capture:true,passive:true});
document.addEventListener('visibilitychange',()=>document.hidden?stop():start());
window.addEventListener('pagehide',stop);
window.addEventListener('pageshow',()=>{try{wanted=localStorage.getItem('raceapp:music')!=='off';volume.value=localStorage.getItem('raceapp:music-volume')||'20';phase=Number(sessionStorage.getItem('raceapp:music-phase'))||0;}catch{}if(gain)gain.gain.value=Number(volume.value)/100;update();wanted?start():stop();});
window.addEventListener('storage',e=>{if(e.key==='raceapp:music'){wanted=e.newValue!=='off';update();wanted?start():stop();}if(e.key==='raceapp:music-volume'){volume.value=e.newValue||'20';if(gain)gain.gain.value=Number(volume.value)/100;}});
update();start();
})();
