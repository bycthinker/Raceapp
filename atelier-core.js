// Moteur commun à l'éditeur, au navigateur de course et au serveur.
globalThis.RaceAtelier=(()=>{
  const key='raceapp:atelier:v2',dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  const area=r=>r.reduce((v,p,i)=>{const q=r[(i+1)%r.length];return v+p[0]*q[1]-p[1]*q[0]},0);
  const fail=msg=>{throw new Error(msg)};
  function shape(d){
    if(!d||!Number.isFinite(d.width)||d.width<3||d.width>6||!Array.isArray(d.points)||d.points.length<3||d.points.length>180)fail('Trace une boucle avec au moins trois virages.');
    for(const p of d.points)if(!Array.isArray(p)||p.length!==3||p.some(v=>!Number.isFinite(v))||p[0]<0||p[0]>96||p[1]<0||p[1]>64||p[2]<0||p[2]>1)fail('Point de tracé invalide.');
    if(d.widths!==undefined && (!Array.isArray(d.widths)||d.widths.length!==d.points.length||d.widths.some(w=>!Number.isFinite(w)||w<3||w>6)))fail('La largeur de chaque segment doit être comprise entre 3 et 6 carreaux.');
    const r=[],n=d.points.length;
    for(let i=0;i<n;i++){
      const p=d.points[i],a=d.points[(i+n-1)%n],b=d.points[(i+1)%n];
      const da=dist(p,a),db=dist(p,b);
      if(Math.min(da,db)<.15)fail('Écarte les deux points de réglage trop proches.');
      const incoming=d.widths?.[(i+n-1)%n]??d.width;
      const outgoing=d.widths?.[i]??d.width;
      const t=Math.min(da,db)*.48*p[2];
      if(t<.05){
        if(incoming!==outgoing){
          const transition=Math.min(1,da*.2,db*.2);
          r.push([...mix(p,a,transition/da),incoming], [p[0],p[1],(incoming+outgoing)/2], [...mix(p,b,transition/db),outgoing]);
        }else r.push([p[0],p[1],incoming]);
        continue;
      }
      const u=mix(p,a,t/da),v=mix(p,b,t/db);
      for(let j=0;j<=4;j++){const f=j/4;r.push([...mix(mix(u,p,f),mix(p,v,f),f),incoming+(outgoing-incoming)*f])}
    }
    return r;
  }
  function intersections(r,x){
    const ys=[];
    r.forEach((p,i)=>{const q=r[(i+1)%r.length];if((p[0]>x)!==(q[0]>x))ys.push(p[1]+(q[1]-p[1])*(x-p[0])/(q[0]-p[0]))});
    return ys.sort((a,b)=>a-b);
  }
  function crossing(a,b,c,d){
    const ux=b[0]-a[0],uy=b[1]-a[1],vx=d[0]-c[0],vy=d[1]-c[1],den=ux*vy-uy*vx;
    if(Math.abs(den)<1e-9)return;
    const dx=c[0]-a[0],dy=c[1]-a[1],t=(dx*vy-dy*vx)/den,s=(dx*uy-dy*ux)/den;
    if(t>=0&&t<=1&&s>=0&&s<=1)return mix(a,b,t);
  }
  function stripLoops(r,bank){
    for(let attempt=0;attempt<180;attempt++){
      let changed=false;
      outer:for(let i=0;i<r.length-2;i++)for(let j=i+2;j<r.length;j++){
        if(i===0&&j===r.length-1)continue;
        const p=crossing(r[i],r[i+1],r[j],r[(j+1)%r.length]);if(!p)continue;
        if(!bank)fail('Le trait se croise. Déplace un point du virage pour séparer les passages.');
        const a=[p,...r.slice(i+1,j+1)],b=[p,...r.slice(j+1),...r.slice(0,i+1)];
        const areaA=Math.abs(area(a)),areaB=Math.abs(area(b)),trimA=areaA<=areaB;
        // Chaque bord conserve son segment d’origine, y compris à la fermeture de la boucle.
        const first=bank.source.get(r[trimA?i:j]),last=bank.source.get(r[trimA?j:i]);
        if(Math.min(areaA,areaB)>4 && !bank.localFold(first,last,p))
          fail('Deux portions de piste se recouvrent. Écarte-les ou réduis la largeur.');
        bank.source.set(p,last);
        r=trimA?b:a;changed=true;break outer;
      }
      if(!changed)return r;
    }
    fail('Espace davantage les virages.');
  }
  function offset(r,w){
    const outline=r.map((p,i)=>{
      const a=r[(i+r.length-1)%r.length],b=r[(i+1)%r.length],u=dist(p,a),v=dist(b,p);
      const ux=(p[0]-a[0])/u,uy=(p[1]-a[1])/u,vx=(b[0]-p[0])/v,vy=(b[1]-p[1])/v;
      const factor=w*p[2]/2/Math.max(.18,1+ux*vx+uy*vy);
      return [p[0]-(uy+vy)*factor,p[1]+(ux+vx)*factor];
    });
    const source=new Map(outline.map((p,i)=>[p,i]));
    function fractionOnEdge(i,hit){
      const a=outline[i],edge=sub(outline[(i+1)%r.length],a),length2=dot(edge,edge);
      return length2?Math.max(0,Math.min(1,dot(sub(hit,a),edge)/length2)):0;
    }
    function localFold(first,last,hit){
      // Quand le rayon du virage est inférieur à la demi-largeur, le bord intérieur
      // repart en arrière. On raccorde ce pli sur une courte portion du tracé.
      const from=fractionOnEdge(first,hit),to=fractionOnEdge(last,hit);
      const limit=2.5*Math.min(r[first][2],r[last][2]);
      let length=0,reversed=false;
      for(let count=0;count<r.length;count++){
        const i=(first+count)%r.length,next=(i+1)%r.length;
        const portion=(i===last?to:1)-(i===first?from:0);
        length+=portion*dist(r[i],r[next]);
        if(length>limit)return false;
        if(portion>0 && dot(sub(outline[next],outline[i]),sub(r[next],r[i]))<0)reversed=true;
        if(i===last)return reversed;
      }
      return false;
    }
    return stripLoops(outline,{source,localFold});
  }
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
  const along=(p,v,t)=>[p[0]+v[0]*t,p[1]+v[1]*t];
  function insideRing(ring,p){return intersections(ring,p[0]).filter(y=>y>p[1]).length%2===1}
  function interiorMarker(hole){
    // Un intervalle ouvert entre deux intersections est dans l'îlot, même à l'épingle.
    let best=0,marker;
    const xs=hole.map(p=>p[0]),left=Math.min(...xs),right=Math.max(...xs);
    for(let i=0;i<25;i++){
      const x=left+(i+.5)*(right-left)/25,ys=intersections(hole,x);
      for(let j=0;j+1<ys.length;j+=2){
        const span=ys[j+1]-ys[j];if(span>best){best=span;marker=[x,(ys[j]+ys[j+1])/2]}
      }
    }
    if(!marker)fail('Élargis l’espace au centre de la boucle.');
    return marker;
  }
  function bankHits(rings,anchor,tangent,normal){
    const hits=[];
    rings.forEach((ring,bank)=>ring.forEach((p,i)=>{
      const q=ring[(i+1)%ring.length],a=dot(sub(p,anchor),tangent),b=dot(sub(q,anchor),tangent);
      if((a>0)===(b>0))return;
      const point=mix(p,q,a/(a-b));
      hits.push({bank,i,point,t:dot(sub(point,anchor),normal)});
    }));
    hits.sort((a,b)=>a.t-b.t);
    const front=hits.findIndex(h=>h.t>0);
    return front>0?[hits[front-1],hits[front]]:[];
  }
  function alignBank(ring,hit,tangent){
    // Deux petits raccords encadrent un bord droit exactement orthogonal au damier.
    let ordered=[hit.point,...ring.slice(hit.i+1),...ring.slice(0,hit.i+1),hit.point];
    let length=0;const vertices=[];
    for(let i=1;i<ordered.length;i++){length+=dist(ordered[i-1],ordered[i]);vertices.push({p:ordered[i],s:length})}
    const trim=.6;
    const remaining=vertices.filter(v=>v.s>trim && v.s<length-trim).map(v=>v.p);
    if(remaining.length<2)return ring;
    const near=ordered.find(p=>dist(p,hit.point)>.001);
    const sign=dot(sub(near,hit.point),tangent)>=0?1:-1;
    return [along(hit.point,tangent,.35*sign),...remaining,along(hit.point,tangent,-.35*sign)];
  }
  function startSection(r,boundaries,target){
    const projections=r.map((p,i)=>{
      const q=r[(i+1)%r.length],v=sub(q,p),length=dist(p,q);
      const f=target?Math.max(0,Math.min(1,dot(sub(target,p),v)/(length*length))):.5;
      const center=mix(p,q,f);
      return {i,center,length,unit:v.map(a=>a/length),score:target?dist(target,center):-length};
    }).sort((a,b)=>a.score-b.score);
    if(target && projections[0].score>4.5)fail('Touche la chaussée à l’endroit du départ.');
    const inside=p=>insideRing(boundaries[0],p)&&!insideRing(boundaries[1],p);
    for(const part of projections){
      if(target && part.score>projections[0].score+3)break;
      const [cx,cy]=part.center,candidates=[];
      for(let x=Math.round(cx)-2;x<=Math.round(cx)+2;x++)for(let y=Math.round(cy)-2;y<=Math.round(cy)+2;y++){
        const anchor=[x,y];if(!inside(anchor))continue;
        for(const [dx,dy] of [[1,0],[0,1],[1,1],[1,-1],[2,1],[2,-1],[1,2],[1,-2],[3,1],[3,-1],[1,3],[1,-3],[3,2],[3,-2],[2,3],[2,-3]]){
          const step=Math.hypot(dx,dy),normal=[dx/step,dy/step];
          const error=Math.abs(dot(normal,part.unit));if(error>.44)continue;
          let tangent=[normal[1],-normal[0]];
          if(dot(tangent,part.unit)<0)tangent=tangent.map(v=>-v);
          candidates.push({anchor,normal,tangent,step,score:dist(anchor,part.center)+error*5});
        }
      }
      candidates.sort((a,b)=>a.score-b.score);
      for(const {anchor,normal,tangent,step} of candidates){
        const hits=bankHits(boundaries,anchor,tangent,normal);
        if(hits.length!==2||hits[0].bank===hits[1].bank)continue;
        if(Math.max(-hits[0].t,hits[1].t)+1e-7<step)continue;
        const banks=boundaries.slice();
        for(const h of hits)banks[h.bank]=alignBank(banks[h.bank],h,tangent);
        const grid=[];
        for(let x=anchor[0]-7;x<=anchor[0]+7;x++)for(let y=anchor[1]-7;y<=anchor[1]+7;y++){
          const v=sub([x,y],anchor),depth=-dot(v,tangent),side=dot(v,normal);
          if(depth<-.000001||depth>4||side<hits[0].t-1e-7||side>hits[1].t+1e-7)continue;
          if(insideRing(banks[0],[x,y])&&!insideRing(banks[1],[x,y]))grid.push({p:[x,y],depth,side:Math.abs(side)});
        }
        grid.sort((a,b)=>Math.round(a.depth*1e6)-Math.round(b.depth*1e6)||a.side-b.side);
        if(grid.length<4)continue;
        const gridPoints=[];
        for(let k=Math.ceil((hits[0].t-1e-7)/step);k<=Math.floor((hits[1].t+1e-7)/step);k++){
          gridPoints.push(along(anchor,normal,k*step).map(Math.round));
        }
        const finish={anchor,forward:tangent,ends:hits.map(h=>h.point),gridPoints};
        // Partir du croisement réel avec le milieu de la piste.
        let nearest;
        r.forEach((p,i)=>{
          const q=r[(i+1)%r.length],a=dot(sub(p,anchor),tangent),b=dot(sub(q,anchor),tangent);
          if(a>0||b<=0)return;
          const point=mix(p,q,a/(a-b)),gap=dist(point,anchor);
          if(!nearest||gap<nearest.gap)nearest={i,point,gap};
        });
        if(!nearest||nearest.gap>4)continue;
        const nodes=[nearest.point,...r.slice(nearest.i+1),...r.slice(0,nearest.i+1)].map(p=>p.slice(0,2)).filter((p,i,a)=>!i||dist(p,a[i-1])>.02);
        if(dist(nodes[0],nodes.at(-1))<.02)nodes.pop();
        return {finish,grid:grid.slice(0,4).map(v=>v.p),nodes,boundaries:banks};
      }
    }
    fail('Écarte légèrement les deux portions de piste près du départ.');
  }
  function gateView(gate){
    let ends=gate.ends,forward=gate.forward;
    if(!ends){
      const {axis,at,min,max,direction}=gate;
      ends=axis==='x'?[[at,min],[at,max]]:[[min,at],[max,at]];
      forward=axis==='x'?[direction,0]:[0,direction];
    }
    const [a,b]=ends;
    function stripe(offset=0){
      const [x1,y1]=along(a,forward,offset),[x2,y2]=along(b,forward,offset);
      return {x1,y1,x2,y2};
    }
    return {stripe,mid:mix(a,b,.5),angle:Math.atan2(forward[1],forward[0])*180/Math.PI};
  }
  function crossGate(p,m,g){
    const a=dot(sub([p.x,p.y],g.anchor),g.forward),b=dot(sub([m.x,m.y],g.anchor),g.forward);
    if(a>1e-8||b<=1e-8)return null;
    const point=mix([p.x,p.y],[m.x,m.y],Math.max(0,-a)/(b-a));
    const span=sub(g.ends[1],g.ends[0]),k=dot(sub(point,g.ends[0]),span)/dot(span,span);
    return k>=-1e-8&&k<=1+1e-8?{point,distance:Math.round(b*1e8)/1e8}:null;
  }

  function drawNextMoves(svg,room,selected,options,inside,course){
    const cars=room.relayCars??room.players;
    const turn=room.relayCars?room.players[room.turn].team:room.turn;
    const p=cars[turn], recovering=p.recovery>0||!inside(p.x,p.y,course);
    const recovery=selected.wall?2:recovering?Math.max(0,p.recovery-1):selected.offTrack?2:0;
    const players=cars.slice();
    players[turn]={...p,...selected,recovery};
    const group=svg('g',{opacity:.45,'pointer-events':'none','aria-hidden':'true'});
    for(const m of options({...room,players,turn,teamMode:null},course)){
      if(m.blocked||m.offTrack)continue;
      svg('circle',{cx:m.x,cy:m.y,r:.32,fill:'none',stroke:'#c4f6ff','stroke-width':.08,'stroke-dasharray':'.13 .07'},group);
      svg('text',{x:m.x,y:m.y+.14,'text-anchor':'middle',fill:'#c4f6ff','font-size':.42},group).textContent=m.speed;
    }
  }
  function carBlocksMove(car, from, x, y, rule) {
    if (rule === 'segment') {
      return pointSegment([car.x,car.y], [from.x,from.y], [x,y]) < 1e-8;
    }
    return car.x === x && car.y === y;
  }
  function pointSegment(p,a,b){
    const dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy;
    const t=l?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l)):0;
    return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);
  }
  function roadDistance(course,p){
    const [outer,...holes]=course.boundaries;
    if(insideRing(outer,p)&&!holes.some(h=>insideRing(h,p)))return 0;
    let best=Infinity;
    for(const ring of course.boundaries)for(let i=0;i<ring.length;i++)best=Math.min(best,pointSegment(p,ring[i],ring[(i+1)%ring.length]));
    return best;
  }
  function wallHit(a,b,c,d){
    const cross=(u,v)=>u[0]*v[1]-u[1]*v[0],r=sub(b,a),s=sub(d,c),q=sub(c,a),den=cross(r,s);
    if(Math.abs(den)<1e-9)return pointSegment(a,c,d)<1e-8||pointSegment(b,c,d)<1e-8||pointSegment(c,a,b)<1e-8||pointSegment(d,a,b)<1e-8;
    const t=cross(q,s)/den,u=cross(q,r)/den;
    return t>=-1e-8&&t<=1+1e-8&&u>=-1e-8&&u<=1+1e-8;
  }
  // Extend the start/finish line from each road bank into the runoff only.
  // Stop at the first return to asphalt, or the end of the accessible runoff.
  function finishBarriers(course){
    if(course.finishWalls===false||course.start!==course.finish)return [];
    const {x1,y1,x2,y2}=gateView(course.finish).stripe();
    const a=[x1,y1],b=[x2,y2],len=dist(a,b);if(len<1e-8)return [];
    const unit=sub(b,a).map(v=>v/len);
    const result=[];
    for(const [origin,sign] of [[a,-1],[b,1]]){
      const outward=unit.map(v=>v*sign);
      let end=origin;
      for(let i=1;i<=200;i++){
        const q=along(origin,outward,i/20),d=roadDistance(course,q);
        if(d>2+1e-7){end=q;break;}
        if(d<1e-6)break;
        end=q;
      }
      if(dist(origin,end)>.01)result.push([origin,end]);
    }
    return result;
  }
  function allBarriers(course){return [...(course.barriers||[]),...(course.finishBarriers||[])];}
  function limitMove(course,p,x,y){
    const a=[p.x,p.y],b=[x,y],dx=x-p.x,dy=y-p.y;
    const n=Math.max(Math.abs(dx),Math.abs(dy))*12;
    if(!n)return {x,y,wall:false};
    const initial=roadDistance(course,a);
    let last=a;
    for(let i=1;i<=n;i++){
      const q=mix(a,b,i/n);
      if(roadDistance(course,q)>Math.max(2,initial)+1e-7||allBarriers(course).some(([c,d])=>wallHit(last,q,c,d)&&pointSegment(last,c,d)>1e-8)){
        // Stop at a grid intersection on the actual trajectory, never beyond the obstacle.
        let safe=a;
        const gcd=(a,b)=>b?gcd(b,a%b):a;
        const steps=gcd(Math.abs(dx),Math.abs(dy));
        for(let k=1;k<=steps;k++){
          const t=k/steps;if(t>=(i/n)-1e-9)break;
          const v=mix(a,b,t);safe=[Math.round(v[0]),Math.round(v[1])];
        }
        return {x:safe[0],y:safe[1],wall:true};
      }
      last=q;
    }
    return {x,y,wall:false};
  }
  function makeCheckpoints(nodes,boundaries){
    const closed=[...nodes,nodes[0]],lengths=closed.slice(1).map((p,i)=>dist(p,closed[i])),total=lengths.reduce((a,b)=>a+b,0);
    const count=Math.max(3,Math.min(15,Math.floor(total/10)));
    const checkpoints=[],sectors=[];let sector=[closed[0]],walked=0,k=1;
    for(let i=0;i<lengths.length;i++){
      const a=closed[i],b=closed[i+1],len=lengths[i];if(len<1e-8)continue;
      while(k<=count&&total*k/(count+1)<=walked+len){
        const anchor=mix(a,b,(total*k/(count+1)-walked)/len),forward=sub(b,a).map(v=>v/len),normal=[-forward[1],forward[0]];
        const hits=bankHits(boundaries,anchor,forward,normal);
        // Keep gates within the road; if the banks cannot be resolved use a short cross-section.
        const ends=hits.length===2?hits.map(h=>along(anchor,normal,h.t)):[along(anchor,normal,-1.5),along(anchor,normal,1.5)];
        checkpoints.push({anchor,forward,ends});sector.push(anchor);sectors.push(sector);sector=[anchor];k++;
      }
      sector.push(b);walked+=len;
    }
    sectors.push(sector);return {checkpoints,sectors};
  }
  function build(d,preview=false){
    if(typeof d?.name!=='string'||!d.name.trim()||d.name.length>40)fail('Donne un nom au circuit (40 caractères maximum).');
    const r=stripLoops(d.reverse?shape(d).reverse():shape(d),false);
    if(Math.abs(area(r))<65)fail('Agrandis la boucle pour laisser un espace au milieu.');
    const boundaries=[offset(r,1),offset(r,-1)].sort((a,b)=>Math.abs(area(b))-Math.abs(area(a)));
    const [outer,hole]=boundaries;
    for(let i=0;i<outer.length;i++)for(let j=0;j<hole.length;j++)if(crossing(outer[i],outer[(i+1)%outer.length],hole[j],hole[(j+1)%hole.length]))fail('Deux bords se touchent. Écarte les virages ou affine le trait.');
    if(d.finishPoint && (!Array.isArray(d.finishPoint)||d.finishPoint.length!==2||d.finishPoint.some(v=>!Number.isFinite(v))))fail('Position de la ligne invalide.');
    let section;
    try{section=startSection(r,boundaries,d.finishPoint)}catch(e){if(preview)return {boundaries};throw e}
    const {finish,nodes}=section;
    const barriers=d.barriers??[];
    if(!Array.isArray(barriers)||barriers.length>40||barriers.some(b=>!Array.isArray(b)||b.length!==2||b.some(p=>!Array.isArray(p)||p.length!==2||p.some(v=>!Number.isFinite(v)||Math.abs(v)>200))||dist(b[0],b[1])<.25))fail('Barrière invalide (40 maximum).');
    if(d.finishWalls!==undefined&&typeof d.finishWalls!=='boolean')fail('Option de protection de départ invalide.');
    const gates=makeCheckpoints(nodes,section.boundaries);
    const course={...section,barriers,finishWalls:d.finishWalls!==false,...gates,id:d.id,name:d.name.trim(),start:finish,width:Math.ceil(Math.max(...outer.map(p=>p[0])))+2,height:Math.ceil(Math.max(...outer.map(p=>p[1])))+2,kerbs:[[],[]],lapMarkers:[interiorMarker(hole)],winding:Math.sign(area(r))};
    course.finishBarriers=finishBarriers(course);return course;
  }
  // Sur iPad les contacts natifs restent associés au document, même quand la
  // grille SVG remplace ses éléments ou que Safari annule un PointerEvent.
  function bindTouchPair(surface,enabled,begin,move,finish){
    const ids=new Set();
    let active=false,signature='';
    function handle(event){
      if(event.type==='touchstart' && enabled()){
        const box=surface.getBoundingClientRect();
        for(const t of event.changedTouches){
          if(surface.contains(t.target) || (t.clientX>=box.left&&t.clientX<=box.right&&t.clientY>=box.top&&t.clientY<=box.bottom&&surface.contains(document.elementFromPoint(t.clientX,t.clientY))))ids.add(t.identifier);
        }
      }
      const points=Array.from(event.touches).filter(t=>ids.has(t.identifier)).sort((a,b)=>a.identifier-b.identifier);
      const current=new Set(points.map(t=>t.identifier));
      for(const id of ids)if(!current.has(id))ids.delete(id);
      if(points.length<2 && !active)return;
      if(event.cancelable)event.preventDefault();
      if(points.length>=2 && enabled()){
        const [a,b]=points;
        const pair={x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2,
          distance:Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))};
        const next=a.identifier+'-'+b.identifier;
        if(!active||signature!==next){active=true;signature=next;begin(pair)}
        else if(event.type==='touchmove')move(pair);
      }else if(!points.length || !enabled()){
        active=false;signature='';finish();
      }else signature='';
    }
    for(const type of ['touchstart','touchmove','touchend','touchcancel'])
      document.addEventListener(type,handle,{capture:true,passive:false});
    surface.addEventListener('gesturestart',e=>{if(enabled())e.preventDefault()},{passive:false});
    surface.addEventListener('gesturechange',e=>{if(enabled())e.preventDefault()},{passive:false});
    return ()=>active;
  }

  const prefix='raceapp:atelier:trace:v2:';
  const week=7*24*60*60*1000;
  const personalId=id=>typeof id==='string' && /^perso-[a-z0-9-]{1,64}$/i.test(id);
  function migrate() {
    const old=localStorage.getItem(key);
    if(!old)return;
    const rows=JSON.parse(old);
    if (!Array.isArray(rows))return;
    const now=Date.now();
    for(const d of rows) {
      if (!personalId(d?.id) || localStorage.getItem(prefix+d.id))continue;
      localStorage.setItem(prefix+d.id,JSON.stringify({...d,expiresAt:now+week}));
    }
    localStorage.removeItem(key);
  }
  function list() {
    const rows=[];
    try {
      migrate();
      const now=Date.now();
      for(const k of Object.keys(localStorage).filter(k=>k.startsWith(prefix))){
        let d;
        try {d=JSON.parse(localStorage.getItem(k));} catch {continue;}
        if(!d || !Number.isFinite(d.expiresAt))continue;
        if(d.expiresAt<=now){localStorage.removeItem(k);continue;}
        rows.push(d);
      }
    } catch {}
    return rows.sort((a,b)=>b.expiresAt-a.expiresAt);
  }
  function clean(d) {
    if (!personalId(d?.id) || d.closed!==true)fail('Ferme la boucle avant d’exporter le circuit.');
    if(d.reverse!==undefined && typeof d.reverse!=='boolean')fail('Sens de course invalide.');
    const design={id:d.id,name:d.name,width:d.width,points:d.points,closed:true};
    for(const k of ['widths','finishPoint','reverse','barriers','finishWalls'])if(d[k]!==undefined)design[k]=d[k];
    build(design);
    return design;
  }
  function save(d) {
    const saved={...clean(d),expiresAt:Date.now()+week};
    localStorage.setItem(prefix+saved.id,JSON.stringify(saved));
    return saved.expiresAt;
  }
  function restorePreview(d) {
    const now=Date.now(),expiresAt=Math.min(d?.expiresAt ?? now+week,now+week);
    if(!Number.isFinite(expiresAt) || expiresAt<=now)return;
    const existing=list().find(item=>item.id===d.id);
    if(!existing || existing.expiresAt<expiresAt)
      localStorage.setItem(prefix+d.id,JSON.stringify({...clean(d),expiresAt}));
  }
  function toFile(d){return {format:'raceapp-circuit',version:1,circuit:clean(d)};}
  function fromFile(file){
    if(file?.format!=='raceapp-circuit'||file.version!==1)fail('Choisis un fichier de circuit Raceapp au format JSON version 1.');
    return clean(file.circuit);
  }
  // A personal draft is selectable only via the editor's test link.
  async function addOfficial(picker,courses,{testDraft=false,practice=false}={}){
    const previous=picker.value;
    const requested=new URLSearchParams(location.search).get('circuit');
    if(testDraft&&requested?.startsWith('perso-')){
      const draft=list().find(d=>d.id===requested);
      if(draft){const course=build(draft);courses[draft.id]=course;picker.replaceChildren(new Option(course.name,draft.id));picker.value=draft.id;return {active:[draft.id],nextChange:null,test:true};}
    }
    const note=picker.parentNode.querySelector('[data-rotation-note]')||picker.ownerDocument.createElement('small');
    note.dataset.rotationNote='true';note.style.display='block';note.style.margin='0 0 8px';note.style.opacity='.85';
    if(!note.isConnected)picker.after(note);
    if(location.protocol==='file:'){picker.replaceChildren(new Option('Hightland','r10'));return {active:['r10'],nextChange:null};}
    try {
      const response=await fetch(practice?'/api/circuits?practice=1':'/api/circuits',{cache:'no-store',signal:AbortSignal.timeout(8000)});
      if(!response.ok)throw Error('Catalogue indisponible');
      const data=await response.json();
      const group=picker.ownerDocument.createElement('optgroup');group.label='Circuits officiels';
      for(const d of data.circuits){if(d.id.startsWith('officiel-'))courses[d.id]=build(d);}
      for(const id of data.active){const course=courses[id];if(course)group.append(new Option(course.name,id));}
      if(!group.children.length)throw Error('Aucun circuit disponible');
      picker.replaceChildren(group);
      picker.value=data.active.includes(previous)?previous:data.active.includes(requested)?requested:group.children[0].value;
      note.textContent=data.masterPractice?'Essais Master · Tous les circuits': '2 circuits en rotation · Prochain changement : '+new Date(data.nextChange).toLocaleString(globalThis.RaceLang?.formatLocale??'fr-BE',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
      return data;
    } catch {
      picker.replaceChildren(new Option('Catalogue indisponible',''));
      note.textContent='Connexion nécessaire pour charger les circuits. Réessaie.';
      return {active:[],nextChange:null};
    }
  }
  function hightland(){return build({"id":"r10","name":"Hightland","width":6,"points":[[43.3,58.2,0.65],[31.15,53.35,0.65],[24.6,48.45,0.65],[21.25,44.8,0.65],[17.5,37.45,0.65],[15.1,29.25,0.65],[14.95,22,0.65],[17.15,15.5,0.65],[19.75,12.7,0.65],[25,10.7,0.65],[31.35,10.55,0.65],[34.75,11.65,0.65],[37.25,14.45,0.65],[38.45,17.45,0.65],[37.6,21.3,0.65],[35.6,25.25,0.65],[35.6,28.5,0.65],[38.7,32.65,0.65],[42.95,32.75,0.65],[44.5,32,0.65],[46.65,29.35,0.65],[47.75,23.45,0.65],[47.85,14.75,0.65],[50.8,8.9,0.65],[77.8,7.05,0.65],[84.3,20.7,0.65],[85.6,26.6,0.65],[81.5,28.9,0.65],[72.15,30.95,0.65],[71.9,32,0.65],[73.6,35.65,0.65],[82.95,44.3,0.65],[84.2,50.5,0.65],[83,56.4,0.65],[80.65,58.05,0.65],[76,59.5,0.65],[66.8,61,0.65],[62.5,60.95,0.65],[59.2,59.65,0.65],[58.4,58.3,0.65],[59.25,50.25,0.65],[58.7,47.85,0.65],[50.9,47.25,0.65],[50.3,50.5,0.65]],"closed":true});}
  return {drawNextMoves,carBlocksMove,finishBarriers,allBarriers,limitMove,roadDistance,wallHit,shape,build,list,save,restorePreview,toFile,fromFile,addOfficial,gateView,crossGate,bindTouchPair,hightland};
})();
