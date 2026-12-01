// One shared UTC schedule, 72 hours per window, one circuit enters at each change.
export const ROTATION_START=Date.parse('2026-12-01T00:00:00+01:00');
export const ROTATION_PERIOD=3*24*60*60*1000;
export const ROTATION_ORDER=["r10","officiel-2a284f1f-c0bb-499e-849a-cfa86a5be6cc","officiel-3a97457b-1ea9-4fc7-8f54-9dd6d7931fe4","officiel-293bb787-cbdf-4233-87f6-8cfe9ed9c991","officiel-e371f711-c316-4bac-8e08-d63cde9a27a6","officiel-0bcee05e-c071-4f16-a836-687c0214763d","officiel-f1c3f36b-145a-4fd5-a692-f1c2766ef147"];
export function circuitRotation(designs,now=Date.now()){
 const official=designs.filter(d=>typeof d?.id==='string'&&d.id.startsWith('officiel-'));
 const known=new Map([['r10',{id:'r10',name:'Hightland'}],...official.map(d=>[d.id,d])]);
 const ids=[...ROTATION_ORDER.filter(id=>known.has(id)),...official.map(d=>d.id).filter(id=>!ROTATION_ORDER.includes(id)).sort()];
 const step=Math.max(0,Math.floor((now-ROTATION_START)/ROTATION_PERIOD));
 const active=ids.length===1?ids:ids.length?[ids[step%ids.length],ids[(step+1)%ids.length]]:[];
 return {active,nextChange:ROTATION_START+(step+1)*ROTATION_PERIOD,serverTime:now,total:ids.length,catalogue:ids.map(id=>({id,name:known.get(id).name})),circuits:active.filter(id=>id!=='r10').map(id=>known.get(id))};
}
