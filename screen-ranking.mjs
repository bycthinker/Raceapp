export async function mount(scope){
 const {document,signal}=scope,el=id=>document.getElementById(id);
 await RaceProfile.ready;if(signal.aborted)return;
 const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 try{
  const data=await RaceProfile.request('/api/ranking');if(signal.aborted)return;
  el('elo-status').textContent='';
  if(data.me){const m=data.me;el('elo-personal').hidden=false;el('elo-value').textContent=m.rating;el('elo-rank').textContent=m.rank?'Rang mondial #'+m.rank:'Non classé · Premier duel à jouer';el('elo-stats').textContent=m.played+' matchs · '+m.wins+' V / '+m.draws+' N / '+m.losses+' D';}
  const board=el('elo-board');
  if(!data.board.length)board.append(node('p','Aucun pilote classé pour le moment. Sois le premier !','social-muted'));
  else{
   const table=node('table',undefined,'elo-table'),head=node('thead'),header=node('tr');
   for(const name of ['#','Pilote','Elo','Matchs'])header.append(node('th',name));head.append(header);table.append(head);
   const body=node('tbody');
   for(const p of data.board){const row=node('tr');if(p.name===RaceProfile.user?.name)row.className='elo-own';for(const value of [p.rank,p.name,p.rating,p.played])row.append(node('td',String(value)));body.append(row);}table.append(body);board.append(table);
  }
  if(data.me){el('elo-recent-section').hidden=false;const recent=el('elo-recent');if(!data.recent.length)recent.append(node('p','Aucun résultat classé.','social-muted'));
   for(const match of data.recent){const row=node('div',undefined,'elo-recent-row'),info=node('div');info.append(node('strong',Number(match.players)>2&&match.place?'Place '+match.place+'/'+match.players:match.outcome==='win'?'Victoire':match.outcome==='loss'?'Défaite':'Égalité'),node('small',(match.mode==='async'?'Différé':'Direct')+(Number(match.format)===3?' · Meilleur des 3':'')+' · '+new Date(match.created).toLocaleDateString(globalThis.RaceLang?.formatLocale??'fr-BE')));const delta=Number(match.delta);row.append(info,node('span',(delta>0?'+':'')+delta+' Elo',delta>0?'elo-positive':delta<0?'elo-negative':'elo-neutral'));recent.append(row);}
  }
 }catch(e){if(!signal.aborted)el('elo-status').textContent=e.message;}
}