import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { openDatabase } from './database.mjs';
import { Readable } from 'node:stream';
import { api } from './api.mjs';
import { accounts } from './accounts.mjs';
import { catalogue, loadBundledCircuits } from './catalogue.mjs';
import { courseFor } from './game.mjs';

const db=await openDatabase();
await db.exec('CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY, revision INTEGER NOT NULL, data TEXT NOT NULL)');
await db.exec('CREATE TABLE IF NOT EXISTS public_lobbies(code TEXT PRIMARY KEY REFERENCES rooms(code) ON DELETE CASCADE, seen BIGINT NOT NULL)');
const profiles=await accounts(db);
const circuits=await catalogue(db);
await loadBundledCircuits(db,circuits);
console.log('Raceapp storage: '+db.kind);
const store={
  insert:room=>db.transaction(async tx=>{
    const created=(await tx.run('INSERT INTO rooms(code,revision,data) VALUES($1,$2,$3) ON CONFLICT(code) DO NOTHING',room.code,room.revision,JSON.stringify(room))).changes===1;
    if(created&&room.public)await tx.run('INSERT INTO public_lobbies(code,seen) VALUES($1,$2)',room.code,Date.now());
    return created;
  }),
  async listPublic(){
    const rows=await db.all('SELECT r.data FROM public_lobbies l JOIN rooms r ON r.code=l.code WHERE l.seen>$1 ORDER BY l.seen DESC LIMIT 100',Date.now()-120000);
    return rows.flatMap(row=>{
      const r=JSON.parse(row.data);
      if(!r.public||r.state!=='lobby'||r.players.length>=4)return [];
      return [{code:r.code,host:r.players[0]?.name||'Pilote',circuit:r.design?.name||courseFor(r).name,lapGoal:r.lapGoal,players:r.players.length,capacity:4}];
    });
  },
  async touchLobby(room){
    if(room.public&&room.state==='lobby')await db.run('UPDATE public_lobbies SET seen=$1 WHERE code=$2 AND seen<$3',Date.now(),room.code,Date.now()-20000);
  },
  get:async code=>JSON.parse((await db.get('SELECT data FROM rooms WHERE code=$1',code))?.data??'null'),
  official:id=>circuits.get(id),
  update:room=>db.transaction(async tx=>{
    const changed=(await tx.run('UPDATE rooms SET revision=$1,data=$2 WHERE code=$3 AND revision=$4',room.revision,JSON.stringify(room),room.code,room.revision-1)).changes===1;
    if(changed&&room.state!=='lobby')await tx.run('DELETE FROM public_lobbies WHERE code=$1',room.code);
    if(changed&&room.raceId&&room.started){
      const name=room.design?.name||courseFor(room).name||'Hightland';
      for(const [i,p] of room.players.entries()){
        if(!p.accountId)continue;
        const result=p.forfeit?'Forfait':room.state!=='finished'?'En cours':!room.winners.includes(i)?'Perdue':room.winners.length>1?'Égalité':'Gagnée';
        await profiles.history(p.accountId,'direct-'+room.raceId,'En direct',name,result,room.started,tx,{clean:room.state==='finished'&&!p.hadExit});
      }
    }
    return changed;
  })
};
const files = new Map([
  ['/',['index.html','text/html; charset=utf-8']],
  ['/tutorial',['tutorial.html','text/html; charset=utf-8']],
  ['/stats',['stats.html','text/html; charset=utf-8']],
  ['/manette.js',['manette.js','text/javascript']],
  ['/music.js',['music.js','text/javascript']],
  ['/palette.js',['palette.js','text/javascript']],
  ['/reward.js',['reward.js','text/javascript']],
  ['/router.js',['router.js','text/javascript']],
  ['/screen-scope.js',['screen-scope.js','text/javascript']],
  ['/screen-local.mjs',['screen-local.mjs','text/javascript']],
  ['/screen-online.mjs',['screen-online.mjs','text/javascript']],
  ['/screen-atelier.mjs',['screen-atelier.mjs','text/javascript']],
  ['/screen-tutorial.mjs',['screen-tutorial.mjs','text/javascript']],
  ['/screen-compte.mjs',['screen-compte.mjs','text/javascript']],
  ['/screen-pad.mjs',['screen-pad.mjs','text/javascript']],
  ['/manette.css',['manette.css','text/css']],
  ['/profile.js',['profile.js','text/javascript']],
  ['/Raceapp-Createur-de-circuits.html',['Raceapp-Createur-de-circuits.html','text/html; charset=utf-8']],
  ['/compte',['compte.html','text/html; charset=utf-8']],
  ['/compte.js',['compte.js','text/javascript']],
  ['/ui.css',['ui.css','text/css']],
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
        const chunks = [];
        let size = 0;
        for await (const chunk of incoming) {
          size += chunk.length;
          if (size > 24576) break;
          chunks.push(chunk);
        }
        if (size > 24576) {
          outgoing.writeHead(413).end();
          return;
        }
        init.body = Buffer.concat(chunks);
      }
      const request=new Request(url,init);
      const user=await profiles.getUser(request);
      if (url.pathname==='/api/circuits' && request.method==='GET') {
        response=Response.json({circuits:await circuits.list()},{headers:{'Cache-Control':'no-store'}});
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
      if(screen&&!isView){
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
