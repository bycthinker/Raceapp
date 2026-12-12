globalThis.RaceShare=(()=>{
 function info(origin=location.origin){
  // Always share the public home page, never a room code, account or token.
  const url=new URL('/',origin).href;
  const t=globalThis.RaceLang?.t??(s=>s);return {title:t('TacticLap — Early Access'),text:t('Viens jouer à TacticLap ! Un jeu de course stratégique gratuit, en ligne et sur papier quadrillé numérique. 🏁'),url};
 }
 function links(data=info()){
  const full=data.text+'\n'+data.url;
  return {whatsapp:'https://wa.me/?text='+encodeURIComponent(full),email:'mailto:?subject='+encodeURIComponent(data.title)+'&body='+encodeURIComponent(full)};
 }
 async function share(data=info()){
  if(typeof navigator.share!=='function')return 'manual';
  try{if(typeof navigator.canShare==='function'&&!navigator.canShare(data))return 'manual';await navigator.share(data);return 'shared';}catch(e){return e?.name==='AbortError'?'cancelled':'manual';}
 }
 async function copy(data=info()){
  try{if(!navigator.clipboard?.writeText)return false;await navigator.clipboard.writeText(data.url);return true;}catch{return false;}
 }
 return {info,links,share,copy};
})();
