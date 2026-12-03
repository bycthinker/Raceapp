import assert from 'node:assert/strict';
import test from 'node:test';
import {createRaceAI} from '../race-ai.mjs';
import {makePlanner} from '../cinema-core.mjs';
import {options} from '../game.mjs';

const course={
  nodes:[[0,0],[40,0],[40,30],[0,30]],
  boundaries:[[[-10,-5],[45,-5],[45,35],[-10,35]]],
  finish:{axis:'x',at:0,min:-5,max:5,direction:1}, barriers:[],finishBarriers:[]
};
test('cinema takes a different normal opening when a rival just used its preferred cell',()=>{
  const pilot={x:2,y:0,vx:2,vy:0,trail:[[0,0],[2,0]]};
  const rival={x:10,y:0,vx:2,vy:0,trail:[[10,0]]};
  const room={players:[pilot,rival],turn:0,lapGoal:1};
  const normal=createRaceAI(course).choose(room,'normal');
  assert.deepEqual(makePlanner(course).choose(room),normal);
  rival.trail=[[normal.x,normal.y],[8,0],[10,0]];
  const choice=makePlanner(course).choose(room);
  assert.notDeepEqual([choice.x,choice.y],[normal.x,normal.y]);
  assert.ok(options(room,course).some(m=>m.x===choice.x&&m.y===choice.y&&!m.blocked&&!m.offTrack));
});
