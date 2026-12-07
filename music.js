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
let noiseBuffer;
function percussion(time,length,level,cutoff){
 if(!noiseBuffer){
   noiseBuffer=audio.createBuffer(1,Math.ceil(audio.sampleRate*.2),audio.sampleRate);
   const samples=noiseBuffer.getChannelData(0);
   for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
 }
 const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),env=audio.createGain();
 source.buffer=noiseBuffer;filter.type='highpass';filter.frequency.value=cutoff;
 env.gain.setValueAtTime(level,time);env.gain.exponentialRampToValueAtTime(.0001,time+length);
 source.connect(filter).connect(env).connect(gain);source.start(time);source.stop(time+length);
}
function raceBeat(i,t,duck){
 const bar=Math.floor(i/8)%4,root=[40,36,43,38][bar],n=i%8;
 tone(root+(n===5||n===7?12:0),t,.17,.13*duck,'sawtooth');
 if(n%2===0){tone(32,t,.16,.29*duck,'sine');tone(45,t,.045,.12*duck,'triangle');}
 percussion(t,n===7?.1:.045,.085*duck,7200);
 if(n===2||n===6)percussion(t,.13,.19*duck,1250);
 if([0,3,4,6,7].includes(n))tone(root+24+[0,0,0,7,12,0,10,7][n],t,.15,.13*duck,'triangle');
}
function tick(){
 if(!audio||audio.state!=='running')return;
 const racing=Boolean(document.querySelector('.shell.playing')),interval=racing?60/144/2:beat;
 while(next<audio.currentTime+.18){
   if(next<audio.currentTime){const missed=Math.ceil((audio.currentTime-next)/interval);step+=missed;next+=missed*interval;}
   const n=notes[step%notes.length],duck=next<resultPlayingUntil?.23:1;
   if(racing){raceBeat(step,next,duck);step++;next+=interval;continue;}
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
