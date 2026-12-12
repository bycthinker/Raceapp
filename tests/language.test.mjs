import test from 'node:test';
import assert from 'node:assert/strict';
import {openDatabase} from '../database.mjs';
import {accounts} from '../accounts.mjs';
import '../translations.js';

test('registration, security mail and language changes respect account ownership',async t=>{
  process.env.RACE_DATABASE=':memory:';
  delete process.env.DATABASE_URL;
  Object.assign(process.env,{RESEND_API_KEY:'fake',MAIL_FROM:'test@example.com',APP_ORIGIN:'https://example.com',PRIVACY_CONTACT:'test@example.com',PRIVACY_CONTROLLER:'Test'});
  const db=await openDatabase();
  const {route}=await accounts(db);
  await db.exec('CREATE TABLE faction_members(owner TEXT, faction TEXT)');
  const mail=t.mock.method(globalThis,'fetch',async()=>new Response('ok'));
  const api=(path,user,data)=>route(new Request('https://example.com/api/account'+path,data?{method:'POST',body:JSON.stringify(data)}:{}),user,{address:'local',secure:true});
  const result=await api('/register',null,{name:'Teste',email:'teste@example.com',password:'abcdefghijk',notice:true,locale:'pt-BR'});
  assert.equal(result.status,201);
  const {user}=await result.json();
  assert.match(JSON.parse(mail.mock.calls[0].arguments[1].body).text,/Confirme seu e-mail.*\n\n.*lang=pt-BR/);
  const read=async()=> (await (await api('',user)).json()).user.locale;
  assert.equal(await read(),'pt-BR');
  for(const [owner,locale] of [['other','en'],[user.id,'xx']])
    assert.equal((await api('/language',user,{owner,locale})).status,400);
  assert.equal(await read(),'pt-BR');
  for(const locale of ['en','fr']){
    assert.equal((await api('/language',user,{owner:user.id,locale})).status,200);
    assert.equal(await read(),locale);
  }
});
test('translations provide both languages',()=>{
  for(const [key,pair] of Object.entries(globalThis.RaceMessages)){
    assert.equal(pair.length,2);
    assert.ok(pair.every(s=>typeof s==='string'&&s.trim()),key);
  }
});
