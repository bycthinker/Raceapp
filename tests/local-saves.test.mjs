import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {openDatabase} from '../database.mjs';
import {localSaves} from '../local-saves.mjs';

test('Une sauvegarde appartient au pilote, résiste aux doubles envois et expire après trois heures', async()=>{
  process.env.RACE_DATABASE=':memory:';
  delete process.env.DATABASE_URL;
  const db=await openDatabase();
  await db.exec("CREATE TABLE accounts(id TEXT PRIMARY KEY); INSERT INTO accounts VALUES ('pilote'),('autre'); CREATE TABLE history(owner TEXT,race TEXT,result TEXT,PRIMARY KEY(owner,race));");
  const history=(owner,race,mode,circuit,result,started,tx)=>tx.run('INSERT INTO history VALUES($1,$2,$3) ON CONFLICT(owner,race) DO UPDATE SET result=excluded.result',owner,race,result);
  const route=await localSaves(db,history),race=randomUUID(),url='http://localhost/api/account/local-save?race='+race;
  const state={owner:'pilote',raceId:race,course:'r10',circuitName:'Hightland',started:Date.now(),state:'racing',players:[{trail:[[0,0]]}],winners:[]};
  const get=owner=>route(new Request(url),{id:owner});
  const put=(revision,operation)=>route(new Request(url,{method:'POST',body:JSON.stringify({revision,operation,state})}),{id:'pilote'});
  const operation=randomUUID();
  assert.equal((await (await put(0,operation)).json()).revision,1);
  assert.equal((await (await put(0,operation)).json()).revision,1);
  assert.equal((await get('autre')).status,410);
  assert.deepEqual((await (await get('pilote')).json()).state,state);
  assert.equal((await put(1,randomUUID())).status,200);
  assert.equal((await put(1,randomUUID())).status,409);
  const {expires}=await db.get('SELECT expires FROM local_saves WHERE race=$1',race);
  assert.ok(Math.abs(expires-Date.now()-3*3600000)<5000);
  await db.run('UPDATE local_saves SET expires=0 WHERE race=$1',race);
  assert.equal((await get('pilote')).status,410);
  assert.equal((await put(2,randomUUID())).status,410);
});
