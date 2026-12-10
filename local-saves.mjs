const lifetime = 3 * 60 * 60 * 1000;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const reply = (data,status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});

export async function localSaves(db,history) {
  await db.exec(`CREATE TABLE IF NOT EXISTS local_saves (
    owner TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, race TEXT NOT NULL,
    revision INTEGER NOT NULL, operation TEXT NOT NULL, expires BIGINT NOT NULL,
    state TEXT NOT NULL, circuit TEXT, PRIMARY KEY(owner,race));
    CREATE INDEX IF NOT EXISTS local_saves_expiry ON local_saves(expires)`);
  const purge = () => db.run('DELETE FROM local_saves WHERE expires <= $1',Date.now());
  await purge();
  setInterval(()=>purge().catch(e=>console.error('Nettoyage des sauvegardes',e.message)),15*60*1000).unref();

  return async function route(request,user) {
    if(!user)return reply({error:'Connecte-toi pour reprendre cette course.'},401);
    const race=new URL(request.url).searchParams.get('race');
    if(!uuid.test(race||''))return reply({error:'Course inconnue.'},400);
    if(request.method==='GET'){
      const row=await db.get('SELECT revision,state,circuit,expires FROM local_saves WHERE owner=$1 AND race=$2 AND expires>$3',user.id,race,Date.now());
      return row?reply({revision:row.revision,state:JSON.parse(row.state),circuit:JSON.parse(row.circuit)}):reply({error:'Cette course est terminée ou sa sauvegarde a expiré.'},410);
    }
    if(request.method!=='POST')return reply({error:'Méthode inconnue.'},405);
    const {state:s,circuit,revision,operation}=await request.json();
    if(!Number.isSafeInteger(revision)||revision<0||!uuid.test(operation)||s?.raceId!==race||s.owner!==user.id||
      typeof s.course!=='string'||typeof s.circuitName!=='string'||s.circuitName.length>40||
      !Number.isSafeInteger(s.started)||!['finished','racing'].includes(s.state)||!Array.isArray(s.winners)||
      !Array.isArray(s.players)||s.players.length!==(s.difficulty?2:1)||!s.players.every(p=>p&&Array.isArray(p.trail))||
      (s.difficulty&&!['easy','normal','hard','expert'].includes(s.difficulty)))return reply({error:'Sauvegarde invalide.'},400);
    const mode=s.difficulty?'Contre l’IA':'Solo', key='local-'+race;
    return db.transaction(async tx=>{
      // Serialize the history transition and the checkpoint across devices.
      if(db.kind==='postgres')await tx.get('SELECT id FROM accounts WHERE id=$1 FOR UPDATE',user.id);
      const old=await tx.get('SELECT revision,operation,expires FROM local_saves WHERE owner=$1 AND race=$2',user.id,race);
      const result=await tx.get('SELECT result FROM history WHERE owner=$1 AND race=$2',user.id,key);
      const now=Date.now(),expires=now+lifetime;
      if(old&&Number(old.expires)<=now)return reply({error:'La sauvegarde a expiré après trois heures.'},410);
      if(old?.operation===operation)return reply({revision:old.revision});
      if(!old&&revision>0&&!result)return reply({error:'Sauvegarde introuvable ou expirée.'},410);
      if(!old&&revision>0&&result?.result==='En cours')return reply({error:'La sauvegarde a expiré après trois heures.'},410);
      if(!old&&result?.result && s.state==='finished' && result.result!=='En cours')return reply({finished:true});
      if((old?Number(old.revision)!==revision:revision!==0||result))return reply({error:'Une autre version existe. Rouvre la course depuis ton historique.'},409);
      const p=s.players[0];
      if(s.state==='finished'){
        const outcome=p.forfeit?'Forfait':!s.winners.includes(0)?'Perdue':s.winners.length>1?'Égalité':'Gagnée';
        await history(user.id,key,mode,s.circuitName,outcome,s.started,tx,{moveHelp:p.moveHelp===true,difficulty:s.difficulty,clean:!p.hadExit,disqualified:(p.exits??0)>=3,byForfeit:s.byForfeit===true,halfComplete:(s.forfeitProgress??0)>=.5});
        await tx.run('DELETE FROM local_saves WHERE owner=$1 AND race=$2',user.id,race);
        return reply({finished:true});
      }
      if(old){
        await tx.run('UPDATE local_saves SET revision=$1,operation=$2,expires=$3,state=$4 WHERE owner=$5 AND race=$6',revision+1,operation,expires,JSON.stringify(s),user.id,race);
      }else{
        if(s.course!=='r10'&&circuit?.id!==s.course)return reply({error:'Tracé manquant.'},400);
        await history(user.id,key,mode,s.circuitName,'En cours',s.started,tx);
        await tx.run('INSERT INTO local_saves(owner,race,revision,operation,expires,state,circuit) VALUES($1,$2,1,$3,$4,$5,$6)',user.id,race,operation,expires,JSON.stringify(s),JSON.stringify(circuit??null));
      }
      return reply({revision:revision+1});
    });
  };
}
