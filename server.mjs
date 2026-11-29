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
const profiles=await accounts(db);
const circuits=await catalogue(db);
await loadBundledCircuits(db,circuits);
console.log('Raceapp storage: '+db.kind);
const store={
  insert:async room=>(await db.run('INSERT INTO rooms(code,revision,data) VALUES($1,$2,$3) ON CONFLICT(code) DO NOTHING',room.code,room.revision,JSON.stringify(room))).changes===1,
  get:async code=>JSON.parse((await db.get('SELECT data FROM rooms WHERE code=$1',code))?.data??'null'),
  official:id=>circuits.get(id),
  update:room=>db.transaction(async tx=>{
    const changed=(await tx.run('UPDATE rooms SET revision=$1,data=$2 WHERE code=$3 AND revision=$4',room.revision,JSON.stringify(room),room.code,room.revision-1)).changes===1;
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
    } else if (files.has(url.pathname)) {
      const [name,type] = files.get(url.pathname==='/' && url.searchParams.has('salle') ? '/online' : url.pathname);
      const content = await readFile(new URL('./'+name,import.meta.url));
      response = new Response(content,{headers:{'Content-Type':type}});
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
