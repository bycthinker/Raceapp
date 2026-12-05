import {steps,speedOf,crossing,options,staysInside} from './game.mjs';

export function createRaceAI(course){
  const road = course.nodes.map(([x,y],i,nodes) => {
    const [nx,ny]=nodes[(i+1)%nodes.length];
    return {x,y,dx:nx-x,dy:ny-y,len:Math.hypot(nx-x,ny-y)};
  });
  let roadLength=0;
  for(const segment of road){segment.start=roadLength;roadLength+=segment.len;}
  // Only segments within 13 units of the previous lap position can match.
  // Cache that short list per integer arc position, preserving circuit order.
  const nearby=new Map();
  function roadPosition(x,y,previous){
    const wrapped=((previous%roadLength)+roadLength)%roadLength;
    const bucket=Math.floor(wrapped);
    if(!nearby.has(bucket)){
      nearby.set(bucket,road.filter(s=>{
        if(!s.len)return false;
        const lap=Math.round((bucket-s.start-s.len/2)/roadLength);
        const start=s.start+lap*roadLength;
        return start<=bucket+14 && start+s.len>=bucket-13;
      }));
    }
    let best=null;
    for(const s of nearby.get(bucket)){
      const t=Math.max(0,Math.min(1,((x-s.x)*s.dx+(y-s.y)*s.dy)/(s.len*s.len)));
      const raw=s.start+t*s.len;
      const position=raw+Math.round((previous-raw)/roadLength)*roadLength;
      if(Math.abs(position-previous)>13) continue;
      const error=Math.hypot(x-s.x-t*s.dx,y-s.y-t*s.dy);
      if(!best || error<best.error) best={position,error};
    }
    return best;
  }
  const progressByPilot=new Map();
  const safeSegments=new Map();
  function safeSegment(p,m){
    const key=[p.x,p.y,m.x,m.y].join(',');
    if(!safeSegments.has(key))safeSegments.set(key,staysInside(p.x,p.y,m.x,m.y,course));
    return safeSegments.get(key);
  }
  function canBrake(m){
    let {x,y,vx,vy}=m;
    while(Math.max(Math.abs(vx),Math.abs(vy))>1){
      vx-=Math.sign(vx);vy-=Math.sign(vy);
      if(!safeSegment({x,y},{x:x+vx,y:y+vy}))return false;
      x+=vx;y+=vy;
    }
    return true;
  }
  // Expert retains the original conservative search.
  function pickOriginalAiMove(state,aiProgress){
    const p=state.players[state.turn];
    const legal=options(state,course).filter(m=>!m.blocked);
    let beam=[{...p,position:aiProgress,score:0}], best;
    for(let depth=0;depth<5;depth++){
      const next=new Map();
      for(const b of beam){
        const moves=depth===0?legal:steps.map(([dx,dy])=>{
          const vx=b.vx+dx,vy=b.vy+dy;
          return {vx,vy,x:b.x+vx,y:b.y+vy,speed:speedOf(vx,vy)};
        });
        for(const m of moves){
          if(m.speed<1 || m.speed>6 || m.offTrack || (depth && !safeSegment(b,m)))continue;
          if(!canBrake(m))continue;
          const loc=roadPosition(m.x,m.y,b.position);
          if(!loc)continue;
          const score=loc.position-.38*loc.error+.15*b.score;
          const key=[m.x,m.y,m.vx,m.vy].join(',');
          if(!next.has(key)||next.get(key).score<score)
            next.set(key,{...m,position:loc.position,score,first:b.first??m});
        }
      }
      beam=[...next.values()].sort((a,b)=>b.score-a.score).slice(0,12);
      if(!beam.length)break;
      best=beam[0].first;
    }
    const recoveryScore=m=>{
      const loc=roadPosition(m.x,m.y,aiProgress);
      return (m.offTrack?100:0)+(loc?.error??100)*3+m.speed-.1*(loc?.position??aiProgress);
    };
    return best??legal.sort((a,b)=>recoveryScore(a)-recoveryScore(b))[0];
  }

  function choose(state,selectedLevel='normal',selectOpening){
    const p=state.players[state.turn];
    let previous=progressByPilot.get(state.turn);
    if(previous===undefined){
      previous=0;
      // A replacement planner may join a cinema race already in progress.
      for(const [x,y] of p.trail.slice(0,-1)){
        previous=roadPosition(x,y,previous)?.position??previous;
      }
    }
    const aiProgress=roadPosition(p.x,p.y,previous)?.position??previous;
    progressByPilot.set(state.turn,aiProgress);
    if(selectedLevel==='expert')return pickOriginalAiMove(state,aiProgress);
    const legal=options(state,course).filter(m=>!m.blocked);
    if(!legal.length)return undefined;
    // Swap the complete normal/hard calculation, not the selected difficulty or XP.
    const level=selectedLevel==='normal'?'hard':selectedLevel==='hard'?'normal':selectedLevel;
    const tactical=level==='hard'||level==='expert';
    const depthLimit=level==='easy'?2:level==='normal'?5:level==='hard'?6:8;
    const width=level==='easy'?5:level==='normal'?12:level==='hard'?8:12;
    const projectionCache=new Map(), brakeCache=new Map();
    function project(m,previous){
      const key=[m.x,m.y,Math.round(previous/roadLength)].join(',');
      let hit=projectionCache.get(key);
      if(!hit){hit=roadPosition(m.x,m.y,previous);if(hit)projectionCache.set(key,hit);}
      if(hit&&Math.abs(hit.position-previous)<=13)return hit;
      return roadPosition(m.x,m.y,previous);
    }
    function brake(m){
      const key=[m.x,m.y,m.vx,m.vy].join(',');
      if(!brakeCache.has(key))brakeCache.set(key,canBrake(m));
      return brakeCache.get(key);
    }
    function futureMoves(b){
      return steps.flatMap(([dx,dy])=>{
        const vx=b.vx+dx,vy=b.vy+dy,speed=speedOf(vx,vy);
        if(speed<1||speed>6)return [];
        const m={x:b.x+vx,y:b.y+vy,vx,vy,speed};
        return safeSegment(b,m)?[m]:[];
      });
    }
    const recoveryScore=m=>{
      const loc=project(m,aiProgress);
      return (m.offTrack?100:0)+(loc?.error??100)*3+m.speed-.1*(loc?.position??aiProgress);
    };
    if(!tactical){
      let beam=[{...p,position:aiProgress,score:0}],best;
      for(let depth=0;depth<depthLimit;depth++){
        const next=new Map();
        for(const b of beam)for(const m of depth===0?legal:futureMoves(b)){
          if(m.offTrack||!brake(m))continue;
          const loc=project(m,b.position);if(!loc)continue;
          const score=loc.position-(level==='easy'?.55:.38)*loc.error+.15*b.score;
          const key=[m.x,m.y,m.vx,m.vy].join(',');
          if(!next.has(key)||next.get(key).score<score)next.set(key,{...m,position:loc.position,score,first:b.first??m});
        }
        beam=[...next.values()].sort((a,b)=>b.score-a.score).slice(0,width);
        if(!beam.length)break;best=beam[0].first;
      }
      return best??legal.sort((a,b)=>recoveryScore(a)-recoveryScore(b))[0];
    }
    const rivals=state.players.filter(q=>q!==p&&!q.forfeit);
    // Predict several plausible legal rival moves, not a single fixed racing line.
    const forecast=rivals.map(q=>{
      let beam=[{...q,position:project(q,aiProgress)?.position??aiProgress,score:0,weight:1}];
      const layers=[];
      for(let d=0;d<3;d++){
        const candidates=[];
        for(const b of beam){
          let moves;
          if(!d){
            const fake={...state,turn:state.players.indexOf(q)};
            moves=options(fake,course).filter(m=>!m.blocked&&!m.offTrack);
          }else moves=futureMoves(b);
          for(const m of moves){
            const loc=project(m,b.position);if(!loc)continue;
            candidates.push({...m,position:loc.position,score:loc.position-.25*loc.error+(brake(m)?0:-1.5)});
          }
        }
        const unique=new Map();
        for(const m of candidates.sort((a,b)=>b.score-a.score)){
          const key=[m.x,m.y,m.vx,m.vy].join(',');
          if(!unique.has(key))unique.set(key,m);
          if(unique.size>=6)break;
        }
        beam=[...unique.values()];
        if(!beam.length)beam=[{...q,position:project(q,aiProgress)?.position??aiProgress,score:0}];
        layers.push(beam.map((m,i)=>({...m,weight:1/(i+1)})));
      }
      return layers;
    });
    function traffic(b,m,depth){
      if(depth===0)return 0;
      let risk=0;
      for(const layers of forecast){
        const samples=layers[Math.min(depth-1,layers.length-1)];
        if(!samples?.length||depth>3)continue;
        let total=0,penalty=0;
        for(const q of samples){
          total+=q.weight;
          const gap=Math.hypot(m.x-q.x,m.y-q.y);
          const ahead=q.position-m.position;
          // Apply the same occupancy rule to forecast positions.
          if(RaceAtelier.carBlocksMove(q,b,m.x,m.y,state.carBlocking))penalty+=q.weight*10;
          else if(ahead>=-.5&&ahead<=5&&gap<3.2)penalty+=q.weight*(3.2-gap)*.85;
        }
        risk+=penalty/(total||1);
      }
      return risk;
    }
    // Score immediate lateral escape from a slower/nearby car ahead.
    function openingTraffic(m,loc){
      let cost=0;
      for(const q of rivals){
        const qp=project(q,aiProgress);if(!qp)continue;
        const gap=qp.position-aiProgress;
        if(gap<-.5||gap>8)continue;
        const dx=m.x-q.x,dy=m.y-q.y,qlen=Math.hypot(q.vx,q.vy);
        const lateral=qlen?Math.abs(dx*q.vy-dy*q.vx)/qlen:Math.hypot(dx,dy);
        const distance=Math.hypot(dx,dy);
        if(loc.position<=qp.position+1&&distance<5)cost+=Math.max(0,2.1-lateral)*.9;
      }
      return cost;
    }
    function finishBonus(m,b){
      if(m.position<roadLength*(state.lapGoal??1)-10)return 0;
      const gate=crossing(b,m,course.finish);
      if(!gate)return 0;
      return m.position>=roadLength*(state.lapGoal??1)-3?25+gate.distance:0;
    }
    let roots=legal.filter(m=>!m.offTrack).flatMap(m=>{
      const loc=project(m,aiProgress);if(!loc)return [];
      const cost=openingTraffic(m,loc);
      const node={...m,position:loc.position,cost,score:0,first:m};
      node.score=loc.position-.12*loc.error+.12*m.speed-cost+(brake(m)?0:-2)+finishBonus(node,p);
      return [{move:m,beam:[node],value:node.score,advance:loc.position-aiProgress}];
    });
    if(!roots.length)return legal.sort((a,b)=>recoveryScore(a)-recoveryScore(b))[0];
    const start=performance.now(), budget=level==='expert'?500:280;
    // Complete an entire depth for every opening before changing the decision.
    for(let depth=1;depth<depthLimit;depth++){
      const layer=[];
      for(const root of roots){
        const next=new Map();
        for(const b of root.beam)for(const m of futureMoves(b)){
          const loc=project(m,b.position);if(!loc||loc.position<b.position-2)continue;
          const node={...m,position:loc.position,cost:b.cost*.82,first:root.move};
          node.cost+=traffic(b,node,depth);
          node.score=node.position-.12*loc.error+.12*m.speed-node.cost+(brake(m)?0:-2.5)+finishBonus(node,b);
          const key=[m.x,m.y,m.vx,m.vy].join(',');
          if(!next.has(key)||next.get(key).score<node.score)next.set(key,node);
        }
        const beam=[...next.values()].sort((a,b)=>b.score-a.score).slice(0,width);
        if(beam.length)layer.push({...root,beam,value:beam[0].score});
      }
      if(!layer.length)break;
      roots=layer;
      if(performance.now()-start>budget)break;
    }
    roots.sort((a,b)=>b.value-a.value);
    return selectOpening ? selectOpening(roots) : roots[0].move;
  }
  return {choose};
}
