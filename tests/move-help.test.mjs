import test from 'node:test';
import assert from 'node:assert/strict';
import {options,inside} from '../game.mjs';
import {points} from '../progression.mjs';
const course={nodes:[[0,0],[40,0],[40,30],[0,30]],boundaries:[[[-10,-5],[45,-5],[45,35],[-10,35]]],barriers:[],finishBarriers:[]};
test('preview uses next velocity, filters occupied cells and leaves the race untouched',()=>{
 const room={players:[{x:0,y:0,vx:3,vy:0,recovery:0},{x:6,y:0}],turn:0};
 const snapshot=structuredClone(room);
 const moves=[];
 const svg=(tag,attrs)=>{if(tag==='circle')moves.push([attrs.cx,attrs.cy]);return {};};
 const choice=options(room,course).find(m=>m.x===3&&m.y===0);
 RaceAtelier.drawNextMoves(svg,room,choice,options,inside,course);
 assert.equal(moves.length,8);
 assert.ok(moves.every(([x,y])=>x>=5&&x<=7&&Math.abs(y)<=1&&(x!==6||y!==0)));
 assert.deepEqual(room,snapshot);
});
test('assistance reduces only the assisted reward including forfeit awards',()=>{
 for(const details of [{clean:true},{byForfeit:true,halfComplete:true},{byForfeit:true}]){
  const full=points('En direct','Gagnée',details);
  assert.equal(points('En direct','Gagnée',{...details,moveHelp:true}),Math.floor(full/3));
 }
 assert.equal(points('Solo','Gagnée',{moveHelp:true}),6);
});
