import webpush from 'web-push';
const enabled=()=>Boolean(process.env.VAPID_PUBLIC_KEY&&process.env.VAPID_PRIVATE_KEY&&process.env.VAPID_SUBJECT);
const allowed=endpoint=>{try{const u=new URL(endpoint);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com','notify.windows.com'].some(h=>u.hostname===h||u.hostname.endsWith('.'+h));}catch{return false;}};
export async function setupPush(db){
 await db.exec(`CREATE TABLE IF NOT EXISTS push_subscriptions(endpoint TEXT PRIMARY KEY,owner TEXT NOT NULL REFERENCES accounts(id),payload TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS push_outbox(id TEXT PRIMARY KEY,owner TEXT NOT NULL REFERENCES accounts(id),payload TEXT NOT NULL,created BIGINT NOT NULL);`);
 if(enabled())webpush.setVapidDetails(process.env.VAPID_SUBJECT,process.env.VAPID_PUBLIC_KEY,process.env.VAPID_PRIVATE_KEY);
 async function route(request,user){
   if(request.method==='GET')return Response.json({enabled:enabled(),key:enabled()?process.env.VAPID_PUBLIC_KEY:null});
   if(!user)return Response.json({error:'Connexion nécessaire.'},{status:401});
   const data=await request.json();
   if(request.method!=='POST'||!allowed(data.endpoint))return Response.json({error:'Abonnement invalide.'},{status:400});
   if(data.remove===true){await db.run('DELETE FROM push_subscriptions WHERE endpoint=$1 AND owner=$2',data.endpoint,user.id);return Response.json({ok:true});}
   if(!enabled()||!data.keys||!['p256dh','auth'].every(k=>typeof data.keys[k]==='string'&&/^[A-Za-z0-9_-]{10,150}$/.test(data.keys[k])))return Response.json({error:'Notifications indisponibles.'},{status:400});
   await db.run('INSERT INTO push_subscriptions(endpoint,owner,payload) VALUES($1,$2,$3) ON CONFLICT(endpoint) DO UPDATE SET owner=excluded.owner,payload=excluded.payload',data.endpoint,user.id,JSON.stringify({endpoint:data.endpoint,keys:data.keys}));
   return Response.json({ok:true});
 }
 async function enqueue(tx,room,prior){
   if(!enabled())return;
   const path='/online.html?'+(room.deferred?'mode=async&':'')+'salle='+room.code;
   async function add(owner,kind,title,body){if(owner)await tx.run('INSERT INTO push_outbox(id,owner,payload,created) VALUES($1,$2,$3,$4) ON CONFLICT(id) DO NOTHING',room.code+':'+room.revision+':'+kind+':'+owner,owner,JSON.stringify({title,body,url:path}),Date.now());}
   if(room.state==='finished'&&room.rematch&&!prior?.rematch&&room.rematch.declined===undefined){
     for(const [i,p] of room.players.entries())if(i!==room.rematch.proposer&&!p.forfeit)await add(p.accountId,'rematch','Raceapp — Revanche proposée',room.players[room.rematch.proposer].name+' propose une revanche.');
   }
   if(!room.deferred)return;
   if(room.state==='racing'&&(prior?.state!=='racing'||prior.turn!==room.turn||prior.round!==room.round))await add(room.players[room.turn]?.accountId,'turn','Raceapp — À ton tour !','Ton déplacement t’attend.');
   if(room.state==='finished'&&prior?.state!=='finished')for(const p of room.players)await add(p.accountId,'finish','Raceapp — Course terminée','Consulte le classement et tes XP.');
   if(room.state==='lobby'&&prior?.players.length<room.players.length)await add(room.players[0]?.accountId,'join','Raceapp — Nouveau pilote','Un joueur a rejoint ton salon.');
 }
 let running=false;
 async function drain(){
   if(running||!enabled())return;running=true;
   try{
     await db.run('DELETE FROM push_outbox WHERE created<$1',Date.now()-86400000);
     for(const event of await db.all('SELECT id,owner,payload FROM push_outbox ORDER BY created LIMIT 40')){
       let retry=false;
       const locale=(await db.get('SELECT locale FROM account_languages WHERE owner=$1',event.owner))?.locale;
       const payload=JSON.parse(event.payload);
       payload.title=payload.title.replace('Raceapp','TacticLap');
       if(locale==='en'||locale==='pt-BR'){
         const en=locale==='en';
         const labels=[
           ['À ton tour !','Your turn!','Sua vez!','Make your next move.','Faça sua próxima jogada.'],
           ['Course terminée','Race finished','Fim da corrida','Check your results and XP.','Confira o resultado e seu XP.'],
           ['Nouveau pilote','New driver','Novo piloto','A driver joined your room.','Um piloto entrou na sua sala.'],
           ['Revanche proposée','Rematch request','Pedido de revanche'],
           ['Invitation','Race invitation','Convite para correr']
         ];
         const label=labels.find(([key])=>payload.title.includes(key));
         if(label){
           payload.title='TacticLap — '+label[en?1:2];
           payload.body=label[en?3:4]??payload.body.replace(/ propose une revanche\.$/,en?' wants a rematch.':' quer uma revanche.').replace(/ t’invite à une course en (direct|différé)\.$/,(_,mode)=>en?' invited you to a '+(mode==='direct'?'live':'turn-based')+' race.':' convidou você para uma corrida '+(mode==='direct'?'ao vivo':'assíncrona')+'.');
         }
       }
       for(const sub of await db.all('SELECT endpoint,payload FROM push_subscriptions WHERE owner=$1',event.owner)){
         try{await webpush.sendNotification(JSON.parse(sub.payload),JSON.stringify(payload),{TTL:3600,timeout:6000});}
         catch(e){if([404,410].includes(e.statusCode))await db.run('DELETE FROM push_subscriptions WHERE endpoint=$1',sub.endpoint);else retry=true;}
       }
       if(!retry)await db.run('DELETE FROM push_outbox WHERE id=$1',event.id);
     }
   }catch(e){console.error('Push delivery failed:',e.message);}finally{running=false;}
 }
 setInterval(drain,15000).unref();
 return {route,enqueue,drain};
}