(()=>{let audio, timer, gain, next=0, step=0;
const button=document.getElementById('music-toggle'), volume=document.getElementById('music-volume');if(!button||!volume)return;
const notes=[60,64,67,72,67,64,62,67,65,69,72,77,72,69,67,62,57,60,64,69,64,60,62,64,55,59,62,67,62,59,57,59];
let wanted=true;try{wanted=localStorage.getItem('raceapp:music')!=='off';volume.value=localStorage.getItem('raceapp:music-volume')||'20';}catch{}
const update=()=>{button.textContent=wanted?'Couper la musique':'Activer la musique';button.setAttribute('aria-pressed',String(wanted));};
function tone(note,t,length,level,type){const osc=audio.createOscillator(),env=audio.createGain();osc.type=type;osc.frequency.value=440*2**((note-69)/12);env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(level,t+.015);env.gain.exponentialRampToValueAtTime(.0001,t+length);osc.connect(env).connect(gain);osc.start(t);osc.stop(t+length+.02);}
function tick(){if(!audio||audio.state!=='running')return;while(next<audio.currentTime+.18){if(next<audio.currentTime)next=audio.currentTime+.02;const n=notes[step%notes.length];const duck=next<resultPlayingUntil?.23:1;tone(n,next,.24,.13*duck,'triangle');if(step%4===0)tone([48,53,45,43][Math.floor(step/8)%4],next,.55,.09*duck,'sine');step++;next+=.28;}}
async function start(){if(!wanted||document.hidden)return;try{if(!audio){const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;audio=new Audio();gain=audio.createGain();gain.gain.value=Number(volume.value)/100;gain.connect(audio.destination);}await audio.resume();if(!wanted||document.hidden)return;if(!timer){next=audio.currentTime+.03;timer=setInterval(tick,70);tick();}}catch{}}
// Original synthesized cues; no external samples or recordings.
let resultPlayingUntil=0;
globalThis.RaceAudio={result(kind){
  if(!wanted || !audio || audio.state!=='running' || document.hidden)return;
  const now=audio.currentTime+.025;
  if(now<resultPlayingUntil)return;
  const sequence=kind==='win'?[67,72,76,79,84]:kind==='loss'?[67,65,62,57]:[60,65,67,72];
  resultPlayingUntil=now+1.25;
  sequence.forEach((note,i)=>tone(note,now+i*.14,i===sequence.length-1?.46:.18,.30,'triangle'));
  if(kind==='win'){tone(60,now,.55,.13,'sine');tone(72,now+.56,.45,.12,'sine');}
  else if(kind==='loss')tone(45,now+.42,.45,.12,'sine');
}};
function stop(){clearInterval(timer);timer=null;audio?.suspend().catch(()=>{});}
button.addEventListener('click',()=>{wanted=!wanted;try{localStorage.setItem('raceapp:music',wanted?'on':'off');}catch{}update();wanted?start():stop();});
volume.addEventListener('input',()=>{if(gain)gain.gain.value=Number(volume.value)/100;try{localStorage.setItem('raceapp:music-volume',volume.value);}catch{}});
document.addEventListener('pointerdown',e=>{if(e.target!==button)start();});document.addEventListener('keydown',e=>{if(e.target!==button)start();});document.addEventListener('click',e=>{if(e.target!==button)start();});document.addEventListener('visibilitychange',()=>document.hidden?stop():start());window.addEventListener('pagehide',stop);window.addEventListener('pageshow',start);update();start();
})();