import test from 'node:test';
import assert from 'node:assert/strict';
import {api} from '../api.mjs';
import {courseFor,racer} from '../game.mjs';

for(const deferred of [false,true])test('replay after forfeit with consent, deferred='+deferred,async()=>{
 const room={code:'ABCDEF',state:'racing',raceId:'first',course:'r10',turn:0,round:1,revision:0,lapGoal:1,deferred,turnHours:1,deadline:Date.now()+60000,winners:[]};
 room.players=['Alice','Bob'].map((name,i)=>({...racer(name,name,i,courseFor(room)),accountId:name}));
 const store={get:async()=>room,update:async()=>true,rotation:async()=>({active:['r10']})};
 async function act(name,action){
  const res=await api(new Request('https://test/api/rooms/ABCDEF/'+action,{method:'POST',body:JSON.stringify({revision:room.revision})}),store,{id:name});
  assert.equal(res.status,200);return (await res.json()).room;
 }
 assert.equal((await act('Alice','leave')).state,'finished');
 assert.equal((await act('Alice','restart')).state,'finished');
 const next=await act('Bob','restart');
 assert.equal(next.state,'racing');assert.notEqual(next.raceId,'first');
 assert.ok(next.players.every(p=>!p.forfeit));assert.equal(next.players.length,2);
});
