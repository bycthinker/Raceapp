globalThis.RaceReward={
 async show(container,race,online,valid){
   const pilots=online?(race.players[race.you]?.member?[{name:race.players[race.you].name}]:[]):(race.participants||[]).filter(p=>p.account?.user).map(p=>({name:p.name,seat:p.account.seat}));
   if(!pilots.length)return false;
   container.replaceChildren();const heading=document.createElement('h2');heading.textContent='EXPÉRIENCE GAGNÉE';container.append(heading);
   const blocks=pilots.map(p=>{const el=document.createElement('div');el.className='reward-row';el.textContent=p.name+' · Synchronisation…';container.append(el);return el;});
   const start=Date.now();
   await Promise.all(pilots.map(async(p,i)=>{
     let reward;
     while(valid()&&Date.now()-start<5500){
       try{const response=await fetch('/api/account/reward?race='+encodeURIComponent((online?'direct-':'local-')+race.raceId),{cache:'no-store',credentials:'same-origin',headers:p.seat?{'X-Race-Seat':p.seat}:{},signal:AbortSignal.timeout(1800)});if(response.ok)reward=(await response.json()).reward;if(reward)break;}catch{}
       await new Promise(r=>setTimeout(r,350));
     }
     if(!valid())return;
     const el=blocks[i];el.replaceChildren();
     const title=document.createElement('strong');title.textContent=p.name+(reward?' · +'+reward.earned+' XP':' · XP en attente de synchronisation');el.append(title);
     if(!reward)return;
     const {before,after}=reward;
     const label=document.createElement('small');label.textContent=(after.level>before.level?'NIVEAU '+before.level+' → '+after.level+' !':'Niveau '+after.level)+' · '+after.title;
     const bar=document.createElement('div');bar.className='reward-track';const fill=document.createElement('div');fill.className='reward-fill';bar.append(fill);
     const amount=document.createElement('small');amount.textContent=before.xp+' XP';el.append(label,bar,amount);
     const fraction=p=>p.next?Math.max(0,Math.min(1,(p.xp-p.floor)/(p.next-p.floor))):1;
     fill.style.width=(fraction(before)*100)+'%';
     const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?0:1000,t0=performance.now();
     function animate(now){
       if(!valid())return;
       const t=duration?Math.min(1,(now-t0)/duration):1;
       amount.textContent=Math.round(before.xp+(after.xp-before.xp)*t).toLocaleString('fr-BE')+' / '+(after.next?.toLocaleString('fr-BE')??'MAX')+' XP';
       if(before.level===after.level)fill.style.width=(100*(fraction(before)+(fraction(after)-fraction(before))*t))+'%';
       else fill.style.width=(100*(t<.5?fraction(before)+(1-fraction(before))*t*2:fraction(after)*(t-.5)*2))+'%';
       if(t<1)requestAnimationFrame(animate);
     }
     requestAnimationFrame(animate);
   }));
   return true;
 }
};