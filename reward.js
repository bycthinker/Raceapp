globalThis.RaceReward={
 visibleAnimation(element,duration,valid,draw){
   return new Promise(resolve=>{
     let elapsed=0,last=null;
     function tick(now){
       if(!valid()||!element.isConnected){resolve(false);return;}
       const r=element.getBoundingClientRect();
       const covered=document.getElementById('shell-status');
       const visible=!document.hidden&&(!covered||covered.hidden)&&r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight;
       if(visible){if(last!==null)elapsed+=Math.min(50,Math.max(0,now-last));last=now;}
       else last=null;
       const t=Math.min(1,elapsed/duration);
       draw(t);
       if(t>=1)resolve(true);else requestAnimationFrame(tick);
     }
     requestAnimationFrame(tick);
   });
 },
 flag(container,valid){
   // Draw a real moving checkerboard using a canvas; avoid SMIL/browser timing differences.
   container.replaceChildren();
   const canvas=document.createElement('canvas');canvas.className='finish-flag-canvas';canvas.width=640;canvas.height=440;canvas.setAttribute('aria-hidden','true');
   const h=document.createElement('h2');h.textContent='FIN DE COURSE';container.append(canvas,h);
   const ctx=canvas.getContext('2d');
   if(!ctx)return this.visibleAnimation(container,2200,valid,()=>{});
   const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
   function paint(t){
     ctx.clearRect(0,0,640,440);
     ctx.strokeStyle='#e2e8e4';ctx.lineWidth=12;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(100,35);ctx.lineTo(100,410);ctx.stroke();
     const wave=(x,y)=>y+(reduced?0:20*Math.sin(x/72-t*Math.PI*6)*x/420);
     for(let row=0;row<5;row++)for(let col=0;col<8;col++){
       const x=col*52,y=50+row*52;
       ctx.fillStyle=(row+col)%2?'#171b1b':'#f7f7f3';
       ctx.beginPath();ctx.moveTo(110+x,wave(x,y));ctx.lineTo(110+x+52,wave(x+52,y));ctx.lineTo(110+x+52,wave(x+52,y+52));ctx.lineTo(110+x,wave(x,y+52));ctx.closePath();ctx.fill();
     }
   }
   paint(0);return this.visibleAnimation(canvas,2200,valid,paint);
 },
 recap(container,race,ordered,perspective){
   const winners=race.winners||[], tied=winners.length>1;
   const ranking=[...ordered].sort((a,b)=>Number(winners.includes(b.index))-Number(winners.includes(a.index))||Number(Boolean(a.player.forfeit))-Number(Boolean(b.player.forfeit))||a.rank-b.rank);
   const colors=['#f5bf63','#cbd5e1','#d69a65','#8ca9df'];
   let previous=null,rank=1;
   const positions=ranking.map((p,i)=>{
     if(i&&!(winners.includes(p.index)&&winners.includes(previous.index))&&!(p.rank===previous.rank&&!winners.includes(p.index)&&!winners.includes(previous.index)&&!p.player.forfeit&&!previous.player.forfeit))rank=i+1;
     previous=p;return {...p,rank};
   });
   const own=positions.find(p=>p.index===perspective);
   const winner=perspective===null?winners.length===1:!tied&&winners.includes(perspective);
   container.replaceChildren();
   if(winner){
     const trophy=document.createElement('div');trophy.innerHTML='<svg viewBox="0 0 160 110" aria-hidden="true"><path d="M45 12H115V40Q115 75 80 75Q45 75 45 40Z" fill="#f5bf63"/><path d="M45 22H25V35Q25 58 49 58M115 22H135V35Q135 58 111 58" fill="none" stroke="#f5bf63" stroke-width="7"/><path d="M80 73V96M57 99H103" stroke="#f5bf63" stroke-width="9" stroke-linecap="round"/></svg>';container.append(trophy);
   }else if(own&&!own.player.forfeit){
     const badge=document.createElement('div');badge.className='finish-rank';badge.style.color=colors[own.rank-1]||colors[3];badge.textContent=own.rank===1?'1er':own.rank+'e';container.append(badge);
   }
   const h=document.createElement('h2');h.textContent=own?.player.forfeit?'FORFAIT':winner?'VICTOIRE !':own&&winners.includes(own.index)&&tied?'ÉGALITÉ':own?'COURSE TERMINÉE':tied?'ÉGALITÉ':'CLASSEMENT FINAL';container.append(h);
   const list=document.createElement('div');list.className='finish-ranking';
   for(const p of positions){
     const row=document.createElement('div');row.className='finish-ranking-row';if(p.index===perspective)row.classList.add('own');
     const badge=document.createElement('strong');badge.style.color=colors[p.rank-1]||colors[3];badge.textContent=p.player.forfeit?'—':p.rank===1?'1er':p.rank+'e';
     const name=document.createElement('span');name.textContent=p.player.name+(p.index===perspective?' · Toi':'');
     const result=document.createElement('small');result.textContent=p.player.forfeit?'Forfait':winners.includes(p.index)?tied?'Égalité':'Vainqueur':'';
     row.append(badge,name,result);list.append(row);
   }
   container.append(list);
 },
 async show(container,race,online,valid,{tutorial=false}={}){
   if(tutorial)return false;
   const pilots=online?(race.players[race.you]?.member?[{name:race.players[race.you].name}]:[]):(race.participants||[]).filter(p=>p.account?.user).map(p=>({name:p.name,seat:p.account.seat,owner:p.account.user.id}));
   const section=document.createElement('section');section.className='finish-xp';container.prepend(section);container.scrollTop=0;
   const heading=document.createElement('h3');heading.textContent='EXPÉRIENCE GAGNÉE';section.append(heading);
   if(!pilots.length){const msg=document.createElement('p');msg.textContent='Mode invité · Connecte-toi pour gagner des XP.';section.append(msg);return true;}
   const blocks=pilots.map(p=>{const el=document.createElement('div');el.className='reward-row';el.textContent=p.name+' · Synchronisation…';section.append(el);return el;});
   const start=Date.now();
   await Promise.all(pilots.map(async(p,i)=>{
     let reward;
     while(valid()&&Date.now()-start<10000){
       try{
         if(!online)void RaceHistory.sync();
         const data=await RaceProfile.request('/api/account/reward?race='+encodeURIComponent((online?(race.deferred?'async-':'direct-'):'local-')+race.raceId),undefined,{headers:p.seat?{'X-Race-Seat':p.seat}:{},signal:AbortSignal.timeout(2500)});
         reward=data.reward;if(reward)break;
       }catch{}
       await new Promise(r=>setTimeout(r,500));
     }
     if(!valid())return;
     const el=blocks[i];el.replaceChildren();
     const title=document.createElement('strong');title.textContent=p.name+(reward?' · +'+reward.earned+' XP':' · XP en attente de synchronisation');el.append(title);
     if(!reward)return;
     const {before,after}=reward;
     const label=document.createElement('small');label.textContent='Niveau '+before.level+' · '+before.title;
     const bar=document.createElement('div');bar.className='reward-track reward-track-split';const old=document.createElement('div');old.className='reward-old';const fill=document.createElement('div');fill.className='reward-gain';bar.append(old,fill);
     const amount=document.createElement('small');amount.textContent=before.xp+' XP';el.append(label,bar,amount);
     const fraction=p=>p.next?Math.max(0,Math.min(1,(p.xp-p.floor)/(p.next-p.floor))):1;
     old.style.width=(fraction(before)*100)+'%';fill.style.left=(fraction(before)*100)+'%';fill.style.width='0%';
     const legend=document.createElement('small');legend.className='reward-legend';legend.innerHTML='<span class="reward-key-old">XP acquis</span><span class="reward-key-new">XP de cette course</span>';el.append(legend);
     const duration=3600;
     const thresholds=[[1,0,'Rookie'],[5,1000,'Amateur'],[10,3500,'Challenger'],[20,10000,'Pro Driver'],[35,25000,'Elite'],[50,50000,'Master'],[75,100000,'Champion'],[100,200000,'Legend']];
     function at(xp){for(let j=0;j<thresholds.length-1;j++){const [a,x,title]=thresholds[j],[b,y]=thresholds[j+1];if(xp>=y)continue;const level=a+Math.floor((xp-x)*(b-a)/(y-x));return {xp,level,title,floor:Math.ceil(x+(level-a)*(y-x)/(b-a)),next:Math.ceil(x+(level+1-a)*(y-x)/(b-a))};}return {xp,level:100,title:'Legend',floor:200000,next:null};}
     // Ensure the bar is in the visible area before starting. On a small screen
     // place the XP section first so the animation is not below the fold.
     await this.visibleAnimation(section,duration+650,valid,progress=>{
       const t=Math.max(0,Math.min(1,(progress*(duration+650)-650)/duration));
       const value=at(Math.round(before.xp+(after.xp-before.xp)*t));
       amount.textContent=value.xp.toLocaleString('fr-BE')+' / '+(value.next?.toLocaleString('fr-BE')??'MAX')+' XP';
       label.textContent=(value.level>before.level?'NIVEAU SUPÉRIEUR ! · ':'')+'Niveau '+value.level+' · '+value.title;
       const base=value.level===before.level?fraction(before):0,total=fraction(value);
       old.style.width=(base*100)+'%';fill.style.left=(base*100)+'%';fill.style.width=(Math.max(0,total-base)*100)+'%';
     });
     if(!p.seat&&RaceProfile.user)RaceProfile.progress=after;
   }));
   return true;
 }
};