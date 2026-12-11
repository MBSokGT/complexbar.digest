/* Local CC0 model, rendered with Google's model-viewer. Message data stays on this site. */
(() => {
  'use strict';
  window.DigestTreeView={mount({scene,ornaments}){
    if(!scene||!ornaments)return null;
    const viewer=document.createElement('model-viewer');viewer.className='tree-model';viewer.alt='Объёмная новогодняя ёлка';
    const attrs={src:'assets/issue6/models/christmas-tree.glb','camera-controls':'','touch-action':'pan-y','disable-zoom':'','disable-pan':'','camera-orbit':'-12deg 84deg 105%','min-camera-orbit':'auto 70deg auto','max-camera-orbit':'auto 100deg auto','shadow-intensity':'.25','shadow-softness':'1',exposure:'1.1','interaction-prompt':'none'};
    Object.entries(attrs).forEach(([key,value])=>viewer.setAttribute(key,value));scene.append(viewer);
    const left=document.getElementById('thanks-turn-left'),right=document.getElementById('thanks-turn-right'),hint=document.getElementById('thanks-turn-hint');
    document.getElementById('thanks-view-tools').hidden=false;hint.hidden=false;hint.textContent='Загружаем объёмную ёлку…';left.disabled=right.disabled=true;
    let ready=false,suppressClick=false,drag=null;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const star=document.createElement('span');star.slot='hotspot-star';star.className='tree-model-star';star.dataset.position='0m .97m 0m';star.dataset.normal='0 1 0';star.setAttribute('aria-hidden','true');star.innerHTML='<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><path d="M50 3 62 34 95 36 69 57 78 90 50 71 22 90 31 57 5 36 38 34Z" fill="#d9a441"/><path d="M50 3 50 50 5 36 38 34ZM50 50 78 90 50 71ZM50 50 95 36 69 57Z" fill="#f6d98c"/></svg>';
    function turn(theta){if(!ready)return;const orbit=viewer.getCameraOrbit();viewer.cameraOrbit=`${theta}rad ${orbit.phi}rad ${orbit.radius}m`;if(reduced.matches)viewer.jumpCameraToGoal();}
    left.addEventListener('click',()=>{if(ready)turn(viewer.getCameraOrbit().theta-.55);});
    right.addEventListener('click',()=>{if(ready)turn(viewer.getCameraOrbit().theta+.55);});
    function refresh(newId){
      if(!ready)return;
      const buttons=[...viewer.querySelectorAll('.thanks-ornament')];let index=0;
      const rings=[{n:1,y:.59,r:.17},{n:2,y:.32,r:.27},{n:3,y:.05,r:.38},{n:4,y:-.25,r:.49},{n:5,y:-.58,r:.60}];
      rings.forEach((ring,row)=>{for(let j=0;j<ring.n;j++){
        const button=buttons[index++];if(!button)continue;const angle=(j*360/ring.n+row*23)*Math.PI/180;
        button.slot='hotspot-message-'+button.dataset.ornamentId;button.dataset.position=`${Math.sin(angle)*ring.r}m ${ring.y}m ${Math.cos(angle)*ring.r}m`;
        button.dataset.normal=`${Math.sin(angle)} 0 ${Math.cos(angle)}`;button.dataset.visibilityAttribute='visible';
        if(!button.dataset.treeVisibilityListener){button.dataset.treeVisibilityListener='true';button.addEventListener('hotspot-visibility',event=>{button.tabIndex=event.detail.visible?0:-1;});}
        if(String(newId)===button.dataset.ornamentId)turn(angle);
      }});viewer.append(star);
    }
    viewer.addEventListener('load',()=>{ready=true;viewer.append(...ornaments.children);scene.classList.add('is-3d');left.disabled=right.disabled=false;hint.textContent='Поворачивайте мышкой или пальцем';refresh();},{once:true});
    const unavailable=()=>{hint.textContent='Объёмный просмотр пока недоступен. Послания можно открыть на ёлке.';};viewer.addEventListener('error',unavailable);
    viewer.addEventListener('pointerdown',event=>{drag={x:event.clientX,y:event.clientY};suppressClick=false;},true);
    viewer.addEventListener('pointermove',event=>{if(drag&&Math.hypot(event.clientX-drag.x,event.clientY-drag.y)>8)suppressClick=true;},true);
    viewer.addEventListener('pointerup',()=>{drag=null;},true);viewer.addEventListener('pointercancel',()=>{drag=null;},true);
    viewer.addEventListener('click',event=>{if(suppressClick){event.preventDefault();event.stopImmediatePropagation();suppressClick=false;}},true);
    const observer=new IntersectionObserver(entries=>{if(!entries.some(entry=>entry.isIntersecting))return;observer.disconnect();import('./vendor/model-viewer.min.js').catch(unavailable);},{rootMargin:'500px'});observer.observe(scene);
    const dialog=document.getElementById('thanks-tree-dialog'),expand=document.getElementById('thanks-expand-tree'),treeWrap=scene.closest('.thanks-tree-wrap');let placeholder=null,previousOverflow='';
    expand.addEventListener('click',()=>{
      if(dialog.open)return;placeholder=document.createElement('div');placeholder.style.height=treeWrap.getBoundingClientRect().height+'px';placeholder.style.width='100%';
      treeWrap.before(placeholder);document.getElementById('thanks-tree-fullscreen').append(treeWrap);previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';dialog.showModal();
    });
    document.getElementById('thanks-close-tree').addEventListener('click',()=>dialog.close());
    dialog.addEventListener('click',event=>{if(event.target===dialog||event.target.id==='thanks-tree-fullscreen')dialog.close();});
    dialog.addEventListener('close',()=>{if(placeholder){placeholder.replaceWith(treeWrap);placeholder=null;}document.body.style.overflow=previousOverflow;expand.focus({preventScroll:true});});
    return {get container(){return ready?viewer:ornaments;},refresh,capacity:15};
  }};
})();
