import assert from 'node:assert/strict';
import test from 'node:test';
import {options,play} from '../game.mjs';
import {createRaceAI} from '../race-ai.mjs';

const course={
  nodes:[[0,0],[40,0],[40,30],[0,30]],
  boundaries:[[[-10,-5],[45,-5],[45,35],[-10,35]]],
  finish:{axis:'x',at:0,min:-5,max:5,direction:1}, barriers:[],finishBarriers:[]
};
function car(x,y,vx=0){
  return {x,y,vx,vy:0,recovery:0,trail:[[x,y]]};
}
function race(){
  const players=[car(0,0,3),car(1,0)];
  // Leave one free destination beyond the rival, with every alternative occupied.
  for(const x of [2,3,4])for(const y of [-1,0,1]){
    if(x!==3||y!==0)players.push(car(x,y));
  }
  return {players,turn:0,round:1,state:'racing',lapGoal:1};
}
for(const level of ['easy','normal','hard','expert']){
  test(level+' can overtake when that is the only legal move',()=>{
    const room=race();
    const move=createRaceAI(course).choose(room,level);
    assert.deepEqual([move.x,move.y],[3,0]);
    assert.equal(play(room,2,0,course,true),false);
    assert.equal(play(room,3,0,course,true),true);
  });
}
test('legacy variant blocks the crossing and the regular rule allows it',()=>{
  const room=race();
  room.carBlocking='segment';
  assert.ok(options(room,course).every(move=>move.blocked));
  delete room.carBlocking;
  assert.equal(options(room,course).filter(move=>!move.blocked).length,1);
});
