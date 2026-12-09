export function raceLayout(scope, board, redraw){
 const doc=scope.document, nav=doc.querySelector('.race-nav');
 const menu=doc.createElement('details'), toggle=doc.createElement('summary'), panel=doc.createElement('div');
 menu.className='track-menu';toggle.textContent='☰';toggle.setAttribute('aria-label','Menu de course');
 menu.append(toggle,panel);nav.append(menu);
 const actions=[...nav.children].filter(node=>node!==menu);
 const zoom=doc.getElementById('zoom-controls'), zoomHome=zoom.parentElement;
 const back=doc.getElementById('home'),backText=back.textContent;
 const full=doc.createElement('button');full.type='button';full.textContent='Plein écran du navigateur';
 full.hidden=!document.fullscreenEnabled;
 const root=doc.body;
 const enter=()=>root.requestFullscreen?.().catch(()=>{});
 const leave=()=>{if(document.fullscreenElement===root)document.exitFullscreen().catch(()=>{});};
 full.onclick=enter;
 const confirmation=doc.getElementById('double-confirm').closest('label'), confirmHome=confirmation.parentNode;
 let playing=false;
 const observer=new ResizeObserver(()=>{if(playing)redraw();});observer.observe(board);
 scope.signal.addEventListener('abort',()=>{observer.disconnect();leave();});
 doc.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.open){menu.open=false;toggle.focus();}});
 doc.addEventListener('pointerdown',e=>{if(menu.open&&!menu.contains(e.target))menu.open=false;});
 return active=>{
   if(playing===active)return;
   playing=active;menu.open=false;
   if(active){
     back.textContent='Quitter la course';panel.append(zoom,confirmation,...actions,full);
     if(navigator.userActivation?.isActive&&document.fullscreenEnabled)enter();
   }else{
     back.textContent=backText;leave();confirmHome.append(confirmation);zoomHome.append(zoom);nav.prepend(...actions);
   }
 };
}
