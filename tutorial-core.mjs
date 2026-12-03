import {options,play,inside} from './game.mjs';
function ovalBoundary(radius) {
  return [11,23].flatMap((center,index) => Array.from({length:13},(_,step) => {
    const angle = (90+180*index+step*15)*Math.PI/180;
    return [center+radius*Math.cos(angle),11+radius*Math.sin(angle)];
  }));
}
const ovalLine = {axis:'x',at:17,min:15,max:20,direction:-1};
const ovalCourse = {
  width:34,height:22,boundaries:[ovalBoundary(9),ovalBoundary(4)],
  start:ovalLine,finish:ovalLine,grid:[[17,16],[17,17],[17,18],[17,19]],
  checkpoints:[
    {axis:'y',at:11,min:2,max:7,direction:-1},
    {axis:'x',at:17,min:2,max:7,direction:1},
    {axis:'y',at:11,min:27,max:32,direction:1},
  ],
  kerbs:[[[1,12],[13,24]],[[1,12],[13,24]]],
};

export const lessons=[
 {title:'Démarrer en première',explanation:'Au départ, ta voiture est immobile. Chaque cercle représente une intersection du quadrillage. Ton premier déplacement est toujours à vitesse 1 : une case, même en diagonale.',task:'Avance trois fois vers la droite en vitesse 1.',hint:'Choisis le cercle 1 devant la voiture, puis valide.'},
 {title:'Accélérer de 1 à 6',explanation:'Le centre des choix prolonge exactement ton dernier déplacement. Sur une ligne droite, la case située juste devant ce centre augmente ta vitesse de 1. La vitesse maximale est 6.',task:'Accélère jusqu’à 6, puis conserve la vitesse 6 pendant un coup.',hint:'Cherche le chiffre suivant : 2, 3, 4, 5, puis 6.'},
 {title:'Freiner de 6 à 1',explanation:'Tu ne peux pas passer directement de 6 à 1. Pour freiner sur une ligne droite, choisis la case juste avant le centre du mouvement prévu : elle réduit la vitesse de 1 par coup.',task:'Reviens progressivement de 6 à 1.',hint:'Choisis 5, puis 4, 3, 2 et 1.'},
 {title:'Tourner progressivement',explanation:'Ta voiture roule vers la droite. Pour prendre le virage en première, avance d’une case en diagonale vers le haut et la droite. Au coup suivant, monte tout droit. Monte encore une fois pour garder cette direction. Les trois cercles à choisir portent le chiffre 1, car ta vitesse reste la même.',task:'Prends le virage en trois coups à vitesse 1.',hint:'Touche le 1 à double cercle, puis valide le déplacement.'},
 {title:'Tout cela sur un circuit',explanation:'Les mêmes déplacements s’appliquent sur la piste. La partie grise représente la route. Le tracé entier du déplacement doit rester sur la route, pas seulement la case d’arrivée.',task:'Effectue trois déplacements vers la droite sans quitter la route.',hint:'Reste dans la bande grise : ralentis si nécessaire.'},
 {title:'Sortir puis revenir en piste',explanation:'Une sortie impose deux coups de récupération à vitesse 1 ; reste en première tant que tu es dehors. Seules les sorties les plus lentes sont proposées, et tu ne peux pas dépasser de plus de deux cases le bord de piste. Trois sorties déclassent un pilote dans une vraie course.',task:'Franchis volontairement le bord inférieur, puis rentre sur la route et termine les deux coups de récupération.',hint:'Choisis un cercle orange en dehors de la route. Reviens ensuite en première.'},
 {title:'Ton premier tour',explanation:'Tu sais maintenant démarrer, accélérer, freiner et tourner. Sur ce petit ovale, suis le sens des flèches et franchis le damier après un tour complet. En multijoueur, chacun termine la manche : le plus loin après la ligne gagne, avec égalité si les distances sont identiques.',task:'Termine un tour complet de l’ovale.',hint:'Pars vers la gauche, ralentis dans les virages et suis le sens du circuit.'}
];
export const speed=p=>Math.max(Math.abs(p.vx),Math.abs(p.vy));
const turningSteps=[
 {vx:1,vy:-1,instruction:'↗ Vise une case à droite et une case au-dessus de ta voiture.'},
 {vx:0,vy:-1,instruction:'↑ Vise la case juste au-dessus de ta voiture, dans la même colonne.'},
 {vx:0,vy:-1,instruction:'↑ Monte encore d’une case dans la même colonne.'}
];
export function turningStep(s){return s.stage===3&&!s.done?turningSteps[s.count]:undefined;}
export function trainingCourse(stage,p){
 if(stage===6)return ovalCourse;
 const left=p.x-100,right=p.x+100,strip=stage>=4,top=strip?-2:p.y-100,bottom=strip?2:p.y+100;
 return {boundaries:[[[left,top],[right,top],[right,bottom],[left,bottom]]],barriers:[],finishBarriers:[]};
}
export function createPractice(stage){
 const [x,y,vx,vy]=stage===6?[17,18,0,0]:stage===5?[0,2,1,0]:[0,0,stage===0?0:stage===2?6:1,0];
 const p={name:'Toi',x,y,vx,vy,recovery:0,exits:0,trail:[[x,y]],finish:null,laps:0,checkpoint:0};
 return {stage,room:{raceId:'tutorial-'+stage,players:[p],round:1,turn:0,you:0,state:'racing',lapGoal:1,winners:[],replay:[]},count:0,phase:0,done:false,message:''};
}
export function practiceOptions(s){const p=s.room.players[0];return options(s.room,trainingCourse(s.stage,p)).filter(m=>!m.blocked);}
export function practiceMove(s,x,y){
 const p=s.room.players[0],course=trainingCourse(s.stage,p),old={...p},m=practiceOptions(s).find(m=>m.x===x&&m.y===y);
 if(!m||s.room.state!=='racing')return false;
 const step=turningStep(s);
 if(step&&(m.vx!==step.vx||m.vy!==step.vy)){
  s.message='Ta voiture reste en place. '+step.instruction;
  return false;
 }
 if(!play(s.room,x,y,course,s.stage!==6))return false;
 const v=speed(p);s.message='';
 if(s.done)return true;
 switch(s.stage){
 case 0:
  if(p.vx===1&&p.vy===0)s.count++;else{s.count=0;s.message='Reviens à un déplacement horizontal de vitesse 1 vers la droite.';}
  s.done=s.count>=3;break;
 case 1:
  if(v===6&&speed(old)===6&&p.vx>0&&p.vy===0)s.done=true;
  else if(v===6&&p.vx>0&&p.vy===0)s.message='Vitesse 6 atteinte ! Garde-la encore un coup.';
  else if(v>speed(old)&&p.vx>0&&p.vy===0)s.message='Bien, tu accélères.';
  else s.message='Cherche un déplacement horizontal vers la droite et augmente progressivement la vitesse.';
  break;
 case 2:
  if(v===1&&p.vx>0&&p.vy===0)s.done=true;
  else s.message=v<speed(old)?'Bon freinage. Continue jusqu’à 1.':'Choisis le chiffre inférieur pour freiner.';
  break;
 case 3:
  s.count++;
  s.done=s.count===turningSteps.length;
  break;
 case 4:
  if(!m.offTrack&&p.x>old.x)s.count++;else{s.count=0;s.message='Reste dans la bande grise et avance vers la droite.';}
  s.done=s.count>=3;break;
 case 5:
  if(s.phase===0){
   if(m.offTrack&&!inside(p.x,p.y,course)){s.phase=1;s.message='Sortie ! Deux déplacements à vitesse 1. Rentre sur la route.';}
   else s.message='Pour cet exercice, choisis volontairement une destination hors piste (orange).';
  }else{
   if(!inside(p.x,p.y,course))s.message='Tu es encore hors piste : reste en première et rentre sur la route.';
   else if(p.recovery>0)s.message='Tu es revenu sur la route. Encore '+p.recovery+' coup à vitesse 1.';
   else{s.done=true;s.message='Tu peux à nouveau accélérer.';}
  }break;
 case 6:s.done=p.laps>=1;break;
 }
 return true;
}
export function practiceProgress(s){
 const p=s.room.players[0];
 return s.stage===0||s.stage===3||s.stage===4?Math.min(s.count,3)+' / 3 coups réussis':s.stage===1?'Vitesse '+speed(p)+' / 6':s.stage===2?'Vitesse '+speed(p)+' → 1':s.stage===5?(s.phase?'Récupération : '+p.recovery+' coup(s) restant(s)':'Sortie volontaire à effectuer'):'Tour '+p.laps+' / 1 · Repères '+p.checkpoint+' / 3';
}
