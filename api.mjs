import {teamModes,assignTeam} from './team-rules.mjs';
import {randomInt} from 'node:crypto';
import {capacity,newSeries,seriesStarter,settleSeries,concedeSeries} from './series.mjs';
import './garage-assets.js';
import './palette.js';
import { racer, play, courseFor,seasonCourses, advanceTurn, forfeitRace, initRelay } from './game.mjs';

class GameError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const headers = { 'Cache-Control':'no-store' };
const json = (value, status) => Response.json(value,{status,headers});
const codeAlphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function playerName(value) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 24) {
    throw new GameError('Entre un pseudo de 1 à 24 caractères.');
  }
  return value.trim();
}

function hostSeat(room) {
  return room.accountHost ? room.players.findIndex(p=>p.accountId && !p.forfeit) : 0;
}
function view(room, token) {
  const you = room.players.findIndex(player => player.token === token);
  return { ...room, you, host:hostSeat(room), players:room.players.map(({token,accountId,...player}) => ({...player,member:Boolean(accountId)})) };
}
function appearance(shape,color,players=[]){
 const used=new Set(players.map(p=>String(p.color).toLowerCase()));
 const allowed=RacePalette.map(([hex])=>hex);
 const requested=String(color).toLowerCase();
 return {shape:['circle','cross','square','triangle'].includes(shape)?shape:'circle',color:allowed.includes(requested)&&!used.has(requested)?requested:allowed.find(hex=>!used.has(hex))};
}
function uniqueColors(room){
 const used=[];
 for(const p of room.players){Object.assign(p,appearance(p.shape,p.color,used));used.push(p);}
}
function resetDriver(driver,index,room) {
  return {...racer(driver.name,driver.token,index,courseFor(room)),moveHelp:driver.moveHelp===true,accountId:driver.accountId,faction:driver.faction,team:driver.team,equipment:driver.equipment??null,...appearance(driver.shape,driver.color)};
}

function randomStart(room){
  const first=randomInt(room.players.length);
  if(room.series)room.series.firstStarter=first;
  room.turn=first;room.roundStart=first;
}
async function selectEquipment(store,user,vehicle){if(!user)return null;const data=await store.garage(user.id);if(vehicle&& !RaceGarage.available('vehicle',vehicle,data.progress.level,data.unlocks))throw new GameError('Véhicule verrouillé ou inconnu.',403);return {...data.equipment,...(vehicle?{vehicle}:{})};}
const turnMs=room=>room.deferred?room.turnHours*3600000:25000;
function expireDeferred(room,now){
 let changed=false;
 for(let i=0;i<16&&room.state==='racing'&&now>=room.deadline;i++){
   const p=room.players[room.turn];p.missedTurns=(p.missedTurns||0)+1;
   if(p.missedTurns>=3)forfeitRace(room,room.turn);else advanceTurn(room);
   room.deadline+=turnMs(room);changed=true;
 }
 return changed;
}
async function settle(room,store){
 if(room.deferred&&expireDeferred(room,Date.now())){
   room.revision++;
   if(!await store.update(room))return await store.get(room.code);
 }
 return room;
}
export async function api(request, store, user=null) {
  try {
    const url=new URL(request.url),path=url.pathname;
    if(path==='/api/rooms/mine'&&request.method==='GET'){
      if(!user)throw new GameError('Connecte-toi pour retrouver tes courses.',401);
      const rooms=[];
      for(let r of await store.listMine(user.id)){
        r=await settle(r,store);if(!r)continue;
        const you=r.players.findIndex(p=>p.accountId===user.id);if(you<0||r.state==='closed')continue;
        rooms.push({code:r.code,ranked:r.ranked===true,teamMode:r.teamMode??null,circuit:r.design?.name||courseFor(r).name,state:r.state,players:r.players.length,round:r.round,lapGoal:r.lapGoal,turnHours:r.turnHours,deadline:r.deadline,yourTurn:r.state==='racing'&&r.turn===you&&!r.players[you].forfeit,forfeit:Boolean(r.players[you].forfeit),activeName:r.players[r.turn]?.name});
      }
      return json({rooms});
    }
    const match = /^\/api\/rooms(?:\/([A-Z2-9]{6})(?:\/(join|start|move|restart|rematch-decline|leave))?)?$/.exec(path);
    if (!match) throw new GameError('Adresse inconnue.',404);
    const [,code,action] = match;
    if(request.method==='GET'&&!code){const deferred=url.searchParams.get('mode')==='async';if(deferred&&!user)throw new GameError('Compte nécessaire.',401);return json({rooms:await store.listPublic(deferred)});}
    const token = request.headers.get('Authorization')?.replace(/^Bearer /,'');
    if (request.method === 'POST' && !code) {
      if (!user) throw new GameError('Connecte-toi pour créer un salon.',401);
      const { lapGoal,course="r10",shape,color,publicRoom,deferred,turnHours,bestOf,moveHelp,vehicle,ranked,rankedSize,teamMode } = await request.json();
      const team=teamModes.includes(teamMode)?teamMode:null;
      if(team&&ranked===true)throw new GameError('Les modes équipe sont amicals pour cette version.',409);
      const rated=ranked===true;
      const size=deferred!==true&&bestOf===3?2:[2,3,4].includes(rankedSize)?rankedSize:2;
      if(rated&&(publicRoom!==true||typeof course!=='string'||!(course==='r10'||course.startsWith('officiel-'))))throw new GameError('Les courses classées exigent un salon public et un circuit officiel.',400);
      const rotation=await store.rotation();
      if(!rotation.active.includes(course))throw new GameError('Ce circuit ne fait plus partie de la rotation. Choisis un circuit disponible.',409);
      let design=null;
      if (typeof course==='string' && course.startsWith('officiel-')) {
        design=await store.official(course);
        if (!design) throw new GameError('Circuit officiel inconnu.');
      }
      let selected;
      if(typeof course==='string' && /^(?:perso|officiel)-[a-z0-9-]{1,64}$/i.test(course) && design?.id===course){
        try{selected=courseFor({design})}catch(e){throw new GameError(e.message)}
      }else if(Object.hasOwn(seasonCourses,course)&&!design)selected=seasonCourses[course];
      else throw new GameError('Circuit inconnu.');
      const faction=(await store.faction(user.id))?.faction??null;
      if(user&&!faction)throw new GameError('Choisis ton écurie avant la course.',409);
      const newToken = crypto.randomUUID();
      const player = {...racer(user.name,newToken,0,selected),moveHelp:moveHelp===true,accountId:user.id,faction,...(team?{team:0}:{}),equipment:await selectEquipment(store,user,vehicle),...appearance(shape,color)};
      for (let attempt = 0; attempt < 8; attempt++) {
        const roomCode = Array.from(crypto.getRandomValues(new Uint8Array(6)),
          byte => codeAlphabet[byte % codeAlphabet.length]).join('');
        const room = { code:roomCode,deferred:deferred===true,turnHours:[1,12,24,48,72].includes(turnHours)?turnHours:24,public:publicRoom===true,ranked:rated,...(team?{teamMode:team}:{}),...(rated?{rankedSize:size}:{}),...(!team&&deferred!==true&&bestOf===3?{series:newSeries()}:{}),accountHost:true,course,...(design?{design}:{}),lapGoal:team==='relay'?2:lapGoal===2?2:1, revision:0, state:'lobby', turn:0, round:1, players:[player], winners:[] };
        if (await store.insert(room)) return json({ room:view(room,newToken), token:newToken },201);
      }
      throw new GameError('Création impossible. Réessaie.',503);
    }
    let room = code && await store.get(code);
    if (!room) throw new GameError('Salle introuvable.',404);
    if((room.deferred||room.ranked||room.teamMode)&&!user)throw new GameError(room.ranked?'Un compte est nécessaire pour jouer classé.':room.teamMode?'Un compte est nécessaire pour jouer en équipe.':'Un compte est nécessaire pour jouer en différé.',401);
    if(room.deferred){room=await settle(room,store);if(!room)throw new GameError('Salle introuvable.',404);}
    if (!room.deferred && room.state === 'racing' && Date.now() >= room.deadline) {
      for(let i=0;i<128&&room.state==='racing'&&Date.now()>=room.deadline;i++){
        if(room.ranked||room.teamMode){const p=room.players[room.turn];p.missedTurns=(p.missedTurns||0)+1;if(p.missedTurns>=3)forfeitRace(room,room.turn);else advanceTurn(room);}else advanceTurn(room);
        room.deadline+=turnMs(room);
      }
      room.revision++;
      if (!await store.update(room)) throw new GameError('La salle a changé. Réessaie.',409);
    }
    let you = room.players.findIndex(player => player.token === token);
    if(user)you=room.players.findIndex(p=>p.accountId===user.id);
    if (you>=0 && room.players[you].accountId && room.players[you].accountId!==user?.id) you=-1;
    if (request.method === 'GET' && !action) {
      if (you < 0) throw new GameError('Rejoins la salle pour voir la course.',403);
      if(room.state==='lobby'&&you===hostSeat(room))await store.touchLobby(room);
      return json({room:view(room,room.players[you].token),...(user?{token:room.players[you].token}:{})});
    }
    if (request.method !== 'POST' || !action) throw new GameError('Action inconnue.',405);
    let newToken = you>=0?room.players[you].token:token;
    if (action === 'join') {
      const memberSeat=user && room.players.find(p=>p.accountId===user.id);
      if (memberSeat) return json({room:view(room,memberSeat.token),token:memberSeat.token});
      if (you >= 0) return json({ room:view(room,newToken),token:newToken });
      if (room.state !== 'lobby' || room.players.length >= capacity(room)) throw new GameError('La salle est pleine ou la course a déjà commencé.',409);
      const { name,shape,color,vehicle,moveHelp,rankedConsent } = await request.json();
      if(room.ranked&&rankedConsent!==true)throw new GameError('Ce salon est classé. Coche l’accord Elo avant de rejoindre.',409);
      const faction=user?(await store.faction(user.id))?.faction??null:null;
      if(user&&!faction)throw new GameError('Choisis ton écurie avant la course.',409);
      let team;if(room.teamMode){team=await store.invitedTeam(room,user.id);if(team!==undefined&&room.players.filter(p=>p.team===team).length>=2)throw new GameError('L’équipe qui t’a invité est déjà complète.',409);team??=assignTeam(room.players,faction);}
      newToken = crypto.randomUUID();
      room.players.push({...racer(user?.name ?? playerName(name),newToken,room.players.length,courseFor(room)),moveHelp:moveHelp===true,accountId:user?.id,faction,...(room.teamMode?{team}:{}),equipment:await selectEquipment(store,user,vehicle),...appearance(shape,color,room.players)});
    } else {
      if (you < 0) throw new GameError('Rejoins la salle pour jouer.',403);
      const body = await request.json();
      if (body.revision !== room.revision) throw new GameError('La salle a changé. Réessaie.',409);
      const keepDeadline=action==='leave' && room.turn!==you;
      if(action==='leave'){
        if(room.state==='lobby'){
          room.players.splice(you,1);
          room.players=room.players.map((p,i)=>resetDriver(p,i,room));
          if(room.teamMode&&room.players.filter(p=>p.team===0).length===0){room.players.forEach(p=>p.team=1-p.team);}
          if(!room.players.length || hostSeat(room)<0)room.state='closed';
        }else if(room.state==='racing'){forfeitRace(room,you);}else if(room.state==='finished'&&room.series&&!room.series.complete){concedeSeries(room,you);}
      }else if (action === 'start') {
        if (you !== hostSeat(room) || room.state !== 'lobby' || room.players.length < 2) {
          throw new GameError('L’hôte peut lancer la course dès que deux joueurs sont prêts.',409);
        }
        if(room.teamMode&&(room.players.length!==4||[0,1].some(t=>room.players.filter(p=>p.team===t).length!==2)))throw new GameError('Quatre pilotes sont nécessaires, deux par équipe.',409);
        uniqueColors(room);
        room.state = 'racing';room.raceId=crypto.randomUUID();room.started=Date.now();
        randomStart(room);
        if(room.teamMode==='relay')initRelay(room,randomInt(2));
        if(room.ranked){if(room.players.length!==capacity(room)||room.players.some(p=>!p.accountId))throw new GameError('Attends les '+capacity(room)+' pilotes du salon classé.',409);room.ratingMatch=room.raceId;room.ratingResult=null;}
      } else if (action === 'restart'||action==='rematch-decline') {
        settleSeries(room);
        if(room.state!=='finished'||(!room.byForfeit&&room.players[you].forfeit))throw new GameError('Revanche indisponible.',409);
        const eligible=room.players.flatMap((p,i)=>p.forfeit&&!room.byForfeit?[]:[i]);
        if((room.ranked&&!room.series||room.teamMode)&&eligible.length!==capacity(room))throw new GameError('Crée un nouveau salon classé après un forfait.',409);
        if(eligible.length<2)throw new GameError('Crée une nouvelle salle pour la revanche.',409);
        if(room.series&&!room.series.complete){
          if(action==='rematch-decline'){concedeSeries(room,you);}
          else{const series=room.series;if(!series.ready.includes(you))series.ready.push(you);
            if(eligible.every(i=>series.ready.includes(i))){room.players=room.players.map((driver,index)=>resetDriver(driver,index,room));uniqueColors(room);series.ready=[];Object.assign(room,{raceId:crypto.randomUUID(),started:Date.now(),byForfeit:false,forfeitProgress:null,state:'racing',turn:seriesStarter(series),roundStart:seriesStarter(series),round:1,winners:[],replay:[],lastLap:null,rematch:null});}
          }
        }else if(action==='rematch-decline'){
          if(!room.rematch||room.rematch.declined!==undefined)throw new GameError('Aucune proposition active.',409);
          room.rematch.declined=you;
        }else{
          if(!(await store.rotation()).active.includes(room.course))throw new GameError('Ce circuit est sorti de la rotation. Crée un nouveau salon.',409);
          if(room.rematch?.declined!==undefined)throw new GameError('La revanche a été refusée. Crée un autre salon.',409);
          if(!room.rematch)room.rematch={proposer:you,accepted:[]};
          if(!room.rematch.accepted.includes(you))room.rematch.accepted.push(you);
          if(eligible.every(i=>room.rematch.accepted.includes(i))){
            room.players=eligible.map((i,index)=>resetDriver(room.players[i],index,room));
            uniqueColors(room);
            if(room.series)room.series=newSeries();
            Object.assign(room,{raceId:crypto.randomUUID(),started:Date.now(),byForfeit:false,forfeitProgress:null,state:'racing',turn:0,roundStart:0,round:1,winners:[],replay:[],lastLap:null,rematch:null});
            randomStart(room);
            if(room.teamMode){room.teamResult=null;if(room.teamMode==='relay')initRelay(room,randomInt(2));}
            if(room.ranked){room.ratingMatch=room.raceId;room.ratingResult=null;}
          }
        }
      } else {
        if (room.state !== 'racing' || room.turn !== you) throw new GameError('Attends ton tour.',409);
        const driver=room.players[you];
        if (!play(room,body.x,body.y)) throw new GameError('Ce déplacement est interdit.',409);
        if(room.deferred||room.ranked||room.teamMode)driver.missedTurns=0;
      }
      if(room.state === 'racing' && !keepDeadline) room.deadline=Date.now()+turnMs(room);
    }
    settleSeries(room);
    room.revision += 1;
    if (!await store.update(room)) throw new GameError('La salle a changé. Réessaie.',409);
    return json({room:view(room,newToken), ...(action === 'join' ? {token:newToken} : {})});
  } catch (error) {
    if (error instanceof GameError || error.status===409) return json({error:error.message},error.status);
    if (error instanceof SyntaxError || error instanceof TypeError && error.message.includes('JSON')) {
      return json({error:'Requête invalide.'},400);
    }
    console.error(error);
    return json({error:'Le serveur n’a pas pu répondre.'},500);
  }
}
