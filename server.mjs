import {setupEarlyAccess,isMaster} from './early-access.mjs';
import {setupFactions} from './factions.mjs';
import {setupRanking} from './ranking.mjs';
import {setupAchievements,addEvent,evaluateAchievements} from './achievements.mjs';
import {setupPresence} from './presence.mjs';
import {capacity,settleSeries} from './series.mjs';
import {setupPush} from './push.mjs';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { openDatabase } from './database.mjs';
import { Readable } from 'node:stream';
import { api } from './api.mjs';
import { accounts } from './accounts.mjs';
import { setupFriends } from './friends.mjs';
import { setupInvitations } from './invitations.mjs';
import { setupGarage } from './garage.mjs';
import { catalogue, loadBundledCircuits } from './catalogue.mjs';
import { courseFor } from './game.mjs';

const db=await openDatabase();
await db.exec('CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY, revision INTEGER NOT NULL, data TEXT NOT NULL)');
await db.exec('CREATE TABLE IF NOT EXISTS public_lobbies(code TEXT PRIMARY KEY REFERENCES rooms(code) ON DELETE CASCADE, seen BIGINT NOT NULL)');
const profiles=await accounts(db);
const ranking=await setupRanking(db);
const garage=await setupGarage(db);
const friends=await setupFriends(db);
const achievements=await setupAchievements(db);
const presence=await setupPresence(db);
const factions=await setupFactions(db);
const push=await setupPush(db);
const invitations=await setupInvitations(db);
await db.exec('CREATE TABLE IF NOT EXISTS async_members(owner TEXT NOT NULL REFERENCES accounts(id),code TEXT NOT NULL REFERENCES rooms(code),active INTEGER NOT NULL,updated BIGINT NOT NULL,PRIMARY KEY(owner,code))');
await db.exec('CREATE INDEX IF NOT EXISTS async_members_by_code ON async_members(code)');
await db.exec('CREATE INDEX IF NOT EXISTS async_members_by_owner ON async_members(owner,active,updated)');
const circuits=await catalogue(db);
await loadBundledCircuits(db,circuits);
const earlyAccess=await setupEarlyAccess(db,circuits);
console.log('Raceapp storage: '+db.kind);
async function updateMembership(tx,room){
 if(!room.deferred)return;
 const ids=room.players.filter(p=>p.accountId).map(p=>p.accountId).sort();
 for(const owner of ids){
   const active=['lobby','racing'].includes(room.state)&&!room.players.find(p=>p.accountId===owner).forfeit?1:0;
   const old=await tx.get('SELECT active FROM async_members WHERE owner=$1 AND code=$2',owner,room.code);
   if(active&&!old?.active){
     await tx.run('UPDATE accounts SET name=name WHERE id=$1',owner);
     const n=await tx.get('SELECT COUNT(*) AS n FROM async_members WHERE owner=$1 AND active=1',owner);
     if(Number(n.n)>=10){const error=new Error('Maximum de 10 parties en différé actives.');error.status=409;throw error;}
   }
   await tx.run('INSERT INTO async_members(owner,code,active,updated) VALUES($1,$2,$3,$4) ON CONFLICT(owner,code) DO UPDATE SET active=excluded.active,updated=excluded.updated',owner,room.code,active,Date.now());
 }
 const former=await tx.all('SELECT owner FROM async_members WHERE code=$1 AND active=1',room.code);
 for(const p of former)if(!ids.includes(p.owner))await tx.run('DELETE FROM async_members WHERE owner=$1 AND code=$2',p.owner,room.code);
}
const store={
  faction:owner=>factions.get(owner),
  async invitedTeam(room,owner){const rows=await db.all("SELECT sender FROM game_invites WHERE recipient=$1 AND code=$2 AND state='accepted' AND expires>$3 ORDER BY created DESC",owner,room.code,Date.now());return rows.map(row=>room.players.find(p=>p.accountId===row.sender)?.team).find(t=>t===0||t===1);},
  equipment:async owner=>(await garage.get(owner))?.equipment??null,
  garage:owner=>garage.get(owner),
  insert:room=>db.transaction(async tx=>{
    const created=(await tx.run('INSERT INTO rooms(code,revision,data) VALUES($1,$2,$3) ON CONFLICT(code) DO NOTHING',room.code,room.revision,JSON.stringify(room))).changes===1;
    if(created&&room.public)await tx.run('INSERT INTO public_lobbies(code,seen) VALUES($1,$2)',room.code,Date.now());
    if(created)await updateMembership(tx,room);
    return created;
  }),
  async listPublic(deferred=false){
    const rows=await db.all('SELECT r.data,l.seen FROM public_lobbies l JOIN rooms r ON r.code=l.code WHERE l.seen>$1 ORDER BY l.seen DESC LIMIT 500',deferred?0:Date.now()-120000);
    return rows.flatMap(row=>{
      const r=JSON.parse(row.data);
      if(!r.public||Boolean(r.deferred)!==deferred||r.state!=='lobby'||r.players.length>=capacity(r))return [];
      return [{code:r.code,ranked:r.ranked===true,teamMode:r.teamMode??null,host:r.players[0]?.name||'Pilote',circuit:r.design?.name||courseFor(r).name,lapGoal:r.lapGoal,players:r.players.length,capacity:capacity(r),bestOf:r.series?.format??1,turnHours:r.turnHours}];
    });
  },
  async listMine(owner){return (await db.all('SELECT r.data FROM async_members m JOIN rooms r ON r.code=m.code WHERE m.owner=$1 ORDER BY m.active DESC,m.updated DESC LIMIT 100',owner)).map(r=>JSON.parse(r.data));},
  async touchLobby(room){
    if(!room.deferred&&room.public&&room.state==='lobby')await db.run('UPDATE public_lobbies SET seen=$1 WHERE code=$2 AND seen<$3',Date.now(),room.code,Date.now()-20000);
  },
  get:async code=>JSON.parse((await db.get('SELECT data FROM rooms WHERE code=$1',code))?.data??'null'),
  official:id=>circuits.get(id),
  rotation:()=>circuits.rotation(),
  update:room=>db.transaction(async tx=>{
    settleSeries(room);
    const prior=JSON.parse((await tx.get('SELECT data FROM rooms WHERE code=$1',room.code))?.data??'null');
    const changed=(await tx.run('UPDATE rooms SET revision=$1,data=$2 WHERE code=$3 AND revision=$4',room.revision,JSON.stringify(room),room.code,room.revision-1)).changes===1;
    if(changed){
      if(room.ranked){await ranking.transition(tx,room,prior);await tx.run('UPDATE rooms SET data=$1 WHERE code=$2 AND revision=$3',JSON.stringify(room),room.code,room.revision);}
      await updateMembership(tx,room);await push.enqueue(tx,room,prior);
    }
    if(changed&&room.state!=='lobby')await tx.run('DELETE FROM public_lobbies WHERE code=$1',room.code);
    if(changed&&room.raceId&&room.started){
      const name=room.design?.name||courseFor(room).name||'Hightland';
      for(const [i,p] of room.players.entries()){
        if(!p.accountId)continue;
        const result=p.forfeit?'Forfait':room.state!=='finished'?'En cours':!room.winners.includes(i)?'Perdue':(room.teamMode?room.teamResult?.draw:room.winners.length>1)?'Égalité':'Gagnée';
        await profiles.history(p.accountId,(room.deferred?'async-':'direct-')+room.raceId,room.deferred?'En différé':'En direct',name,result,room.started,tx,{moveHelp:p.moveHelp===true,clean:room.state==='finished'&&!p.hadExit,disqualified:(p.exits??0)>=3,byForfeit:room.byForfeit===true,halfComplete:(room.forfeitProgress??0)>=0.5});
      }
    }
    if(changed&&room.teamMode&&room.state==='finished'&&prior?.state!=='finished'){
      for(const p of room.players){if(!p.accountId||p.forfeit||p.teamEliminated||(p.exits??0)>=3||room.byForfeit)continue;const source=(room.deferred?'async-':'direct-')+room.raceId;await addEvent(tx,p.accountId,source,'team',{mode:room.teamMode});await evaluateAchievements(tx,p.accountId,source);}
    }
    if(changed&&room.series?.complete&&!prior?.series?.complete&&room.raceId){
      for(const [i,p] of room.players.entries()){if(!p.accountId)continue;
        const series=room.series,source='direct-'+room.raceId;
        await addEvent(tx,p.accountId,source,'series',{won:series.winner===i,score:series.score[i],other:series.score[1-i],firstLost:series.firstWinner===1-i,reason:series.reason??null});
        await evaluateAchievements(tx,p.accountId,source);
      }
    }
    return changed;
  })
};
const files = new Map([
  ['/pwa-client.js',['pwa-client.js','text/javascript']],
  ['/share-client.js',['share-client.js','text/javascript']],
  ['/app-icon-180.png',['app-icon-180.png','image/png']],
  ['/app-icon-192.png',['app-icon-192.png','image/png']],
  ['/app-icon-512.png',['app-icon-512.png','image/png']],
  ['/feedback.html',['feedback.html','text/html; charset=utf-8']],
  ['/master.html',['master.html','text/html; charset=utf-8']],
  ['/cinema.html',['cinema.html','text/html; charset=utf-8']],
  ['/screen-feedback.mjs',['screen-feedback.mjs','text/javascript']],
  ['/screen-master.mjs',['screen-master.mjs','text/javascript']],
  ['/screen-cinema.mjs',['screen-cinema.mjs','text/javascript']],
  ['/race-ai.mjs',['race-ai.mjs','text/javascript']],
  ['/cinema-worker.mjs',['cinema-worker.mjs','text/javascript']],
  ['/cinema-core.mjs',['cinema-core.mjs','text/javascript']],
  ['/beta.css',['beta.css','text/css']],
  ['/cinema.css',['cinema.css','text/css']],
  ['/factions.html',['factions.html','text/html; charset=utf-8']],
  ['/screen-factions.mjs',['screen-factions.mjs','text/javascript']],
  ['/team-rules.mjs',['team-rules.mjs','text/javascript']],
  ['/ranking.html',['ranking.html','text/html; charset=utf-8']],
  ['/screen-ranking.mjs',['screen-ranking.mjs','text/javascript']],
  ['/achievements.html',['achievements.html','text/html; charset=utf-8']],
  ['/screen-achievements.mjs',['screen-achievements.mjs','text/javascript']],
  ['/screen-home.mjs',['screen-home.mjs','text/javascript']],
  ['/social.css',['social.css','text/css']],
  ['/presence-client.js',['presence-client.js','text/javascript']],
  ['/garage',['garage.html','text/html; charset=utf-8']],
  ['/garage.html',['garage.html','text/html; charset=utf-8']],
  ['/garage.css',['garage.css','text/css']],
  ['/garage-assets.js',['garage-assets.js','text/javascript']],
  ['/screen-garage.mjs',['screen-garage.mjs','text/javascript']],
  ['/',['index.html','text/html; charset=utf-8']],
  ['/tutorial',['tutorial.html','text/html; charset=utf-8']],
  ['/stats',['stats.html','text/html; charset=utf-8']],
  ['/manette.js',['manette.js','text/javascript']],
  ['/music.js',['music.js','text/javascript']],
  ['/palette.js',['palette.js','text/javascript']],
  ['/reward.js',['reward.js','text/javascript']],
  ['/sw.js',['sw.js','text/javascript']],
  ['/push-client.js',['push-client.js','text/javascript']],
  ['/manifest.webmanifest',['manifest.webmanifest','application/manifest+json']],
  ['/app-icon.svg',['app-icon.svg','image/svg+xml']],
  ['/router.js',['router.js','text/javascript']],
  ['/race-layout.mjs',['race-layout.mjs','text/javascript']],
  ['/screen-scope.js',['screen-scope.js','text/javascript']],
  ['/screen-local.mjs',['screen-local.mjs','text/javascript']],
  ['/screen-online.mjs',['screen-online.mjs','text/javascript']],
  ['/screen-atelier.mjs',['screen-atelier.mjs','text/javascript']],
  ['/screen-tutorial.mjs',['screen-tutorial.mjs','text/javascript']],
  ['/tutorial-core.mjs',['tutorial-core.mjs','text/javascript']],
  ['/tutorial.css',['tutorial.css','text/css']],
  ['/screen-compte.mjs',['screen-compte.mjs','text/javascript']],
  ['/screen-pad.mjs',['screen-pad.mjs','text/javascript']],
  ['/manette.css',['manette.css','text/css']],
  ['/profile.js',['profile.js','text/javascript']],
  ['/Raceapp-Createur-de-circuits.html',['Raceapp-Createur-de-circuits.html','text/html; charset=utf-8']],
  ['/compte',['compte.html','text/html; charset=utf-8']],
  ['/compte.js',['compte.js','text/javascript']],
  ['/ui.css',['ui.css','text/css']],
  ['/logo-wordmark-dark.svg',['logo-wordmark-dark.svg','image/svg+xml']],
  ['/tacticlap-brand.css',['tacticlap-brand.css','text/css']],
  ['/translations.js',['translations.js','text/javascript']],
  ['/language.js',['language.js','text/javascript']],
  ['/home.css',['home.css','text/css']],
  ['/mainland.svg',['mainland.svg','image/svg+xml']],
  ['/hightland.svg',['hightland.svg','image/svg+xml']],
  ['/guide.css',['guide.css','text/css']],
  ['/stats.js',['stats.js','text/javascript']],
  ['/atelier',['atelier.html','text/html; charset=utf-8']],
  ['/atelier.js',['atelier.js','text/javascript']],
  ['/atelier-core.js',['atelier-core.js','text/javascript']],
  ['/online',['online.html','text/html; charset=utf-8']],
  ['/local.html',['local.html','text/html; charset=utf-8']],
  ['/app.mjs',['app.mjs','text/javascript; charset=utf-8']],
  ['/game.mjs',['game.mjs','text/javascript; charset=utf-8']],
]);

// Les liens du menu fonctionnent aussi avec les noms de fichiers du ZIP.
for (const name of [
  'barlow-condensed-LICENSE.txt',
  'barlow-condensed-latin-600-normal.woff2',
  'barlow-condensed-latin-700-italic.woff2',
  'barlow-condensed-latin-700-normal.woff2',
  'barlow-condensed-latin-800-normal.woff2',
  'exo-2-LICENSE.txt',
  'exo-2-latin-wght-italic.woff2',
  'exo-2-latin-wght-normal.woff2',
  'inter-LICENSE.txt',
  'inter-latin-wght-normal.woff2'
]) {
  const path = 'fonts/' + name;
  files.set('/' + path, [path, name.endsWith('.woff2') ? 'font/woff2' : 'text/plain']);
}
// Keep the downloadable editor usable offline, including its typefaces and licences.
async function standaloneEditor() {
  const localFile = name => readFile(new URL('./' + name, import.meta.url));
  const template = (await localFile('Raceapp-Createur-de-circuits.html')).toString();
  let theme = (await localFile('tacticlap-brand.css')).toString();
  for (const match of [...theme.matchAll(/url\('\/(fonts\/[\w.-]+\.woff2)'\)/g)]) {
    const bytes = await localFile(match[1]);
    theme = theme.replace(match[0], "url('data:font/woff2;base64," + bytes.toString('base64') + "')");
  }
  for (const family of ['inter', 'exo-2', 'barlow-condensed']) {
    theme += '\n/* ' + (await localFile('fonts/' + family + '-LICENSE.txt')).toString() + ' */';
  }
  const scripts=await Promise.all(['translations.js','language.js'].map(async name=>'<script>'+(await localFile(name)).toString()+'</script>'));
  return template.replace('</title>',()=>'</title>'+scripts.join('')).replace('<link rel="stylesheet" href="/tacticlap-brand.css">', () => '<style>' + theme + '</style>');
}
for (const [filename, type] of [...files.values()]) {
  if (filename.endsWith('.html')) files.set('/'+filename,[filename,type]);
}

createServer(async (incoming,outgoing) => {
  try {
    const url = new URL(incoming.url,'http://localhost');
    let response;
    if (url.pathname.startsWith('/api/')) {
      const init = { method:incoming.method, headers:incoming.headers };
      if (incoming.method === 'POST') {
        const origin=incoming.headers.origin;
        if (origin && !(URL.canParse(origin) && new URL(origin).host===incoming.headers.host)) {
          outgoing.writeHead(403).end(); return;
        }
        if (incoming.headers['content-type']?.split(';')[0].trim()!=='application/json') {
          outgoing.writeHead(415).end(); return;
        }
        const limit=url.pathname==='/api/account/local-save'?512*1024:24576;
        const chunks = [];
        let size = 0;
        for await (const chunk of incoming) {
          size += chunk.length;
          if (size > limit) break;
          chunks.push(chunk);
        }
        if (size > limit) {
          outgoing.writeHead(413).end();
          return;
        }
        init.body = Buffer.concat(chunks);
      }
      const request=new Request(url,init);
      const user=await profiles.getUser(request);
      if(['/api/beta','/api/feedback','/api/master','/api/master/cinema'].includes(url.pathname))response=await earlyAccess.route(request,user,url.pathname);
      else if(url.pathname==='/api/factions')response=await factions.route(request,user);
      else if(url.pathname==='/api/ranking')response=await ranking.route(request,user);
      else if(url.pathname==='/api/achievements')response=await achievements.route(request,user);
      else if(url.pathname==='/api/presence'){response=await presence.route(request,user);if(response.ok&&user)try{await earlyAccess.activity(user);}catch(e){console.error('Beta activity:',e.message);}}
      else if(url.pathname==='/api/garage')response=await garage.route(request,user);
      else if(url.pathname==='/api/invitations')response=await invitations.route(request,user);
      else if(url.pathname==='/api/friends')response=await friends.route(request,user);
      else if(url.pathname==='/api/push')response=await push.route(request,user);
      else if (url.pathname==='/api/circuits' && request.method==='GET') {
        const data=await circuits.rotation();
        if(url.searchParams.get('practice')==='1'&&isMaster(user)){
          data.circuits=await circuits.list();
          data.active=data.catalogue.map(course=>course.id);
          data.masterPractice=true;
        }
        response=Response.json(data,{headers:{'Cache-Control':'no-store'}});
      } else if (url.pathname.startsWith('/api/account') || url.pathname==='/api/history') {
        const secure=incoming.socket.encrypted || process.env.NODE_ENV==='production' || process.env.RENDER==='true';
        try { response=await profiles.route(request,user,{address:incoming.socket.remoteAddress,secure}); }
        catch(error) {
          if (!(error instanceof SyntaxError)) throw error;
          response=Response.json({error:'Requête invalide.'},{status:400});
        }
      } else response=await api(request,store,user);
    } else if (files.has(url.pathname) || (url.pathname.startsWith('/_view/')&&files.has(url.pathname.slice(6)))) {
      const isView=url.pathname.startsWith('/_view/');
      const path=isView?url.pathname.slice(6):url.pathname;
      const [name,type]=files.get(path==='/'&&url.searchParams.has('salle')?'/online':path);
      const screen=type.startsWith('text/html')&&name!=='Raceapp-Createur-de-circuits.html';
      if(['atelier.html','Raceapp-Createur-de-circuits.html'].includes(name)&&!isMaster(await profiles.getUser(new Request(url,{headers:incoming.headers})))){
        response=new Response('Atelier réservé aux créateurs.',{status:403,headers:{'Cache-Control':'no-store'}});
      }else if(name==='Raceapp-Createur-de-circuits.html'){
        response=new Response(await standaloneEditor(),{headers:{'Content-Type':type,'Cache-Control':'no-cache'}});
      }else if(screen&&!isView){
        response=new Response(await readFile(new URL('./shell.html',import.meta.url)),{headers:{'Content-Type':type,'Cache-Control':'no-store'}});
      }else if(screen){
        let content=await readFile(new URL('./'+name,import.meta.url),'utf8');
        // Screen templates are parsed by the single-document router; scripts are mounted separately.
        response=new Response(content,{headers:{'Content-Type':type,'Cache-Control':'no-store'}});
      }else{
        response=new Response(await readFile(new URL('./'+name,import.meta.url)),{headers:{'Content-Type':type,'Cache-Control':'no-cache'}});
      }
    } else {
      response = new Response('Page introuvable.',{status:404});
    }
    outgoing.writeHead(response.status,Object.fromEntries(response.headers));
    if (response.body) Readable.fromWeb(response.body).pipe(outgoing);
    else outgoing.end();
  } catch (error) {
    console.error(error);
    if (!outgoing.headersSent) outgoing.writeHead(500);
    outgoing.end();
  }
}).listen(Number(process.env.PORT || 3000),process.env.HOST || '0.0.0.0',function () {
  const {address,port} = this.address();
  console.log('Course sur Quadrillage disponible sur http://'+address+':'+port);
});
