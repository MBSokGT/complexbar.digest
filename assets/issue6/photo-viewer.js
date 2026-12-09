(() => {
  'use strict';
  const dialog=document.getElementById('photoViewer');
  if(!dialog)return;
  const image=document.getElementById('photoViewerImage'),stage=document.getElementById('photoViewerStage');
  const caption=document.getElementById('photoViewerCaption'),counter=document.getElementById('photoViewerCounter'),status=document.getElementById('photoViewerStatus');
  const previous=document.getElementById('photoViewerPrev'),next=document.getElementById('photoViewerNext');
  let group=null,index=0,opener=null,loadVersion=0,previousOverflow='';

  function fitImage(){
    if(!dialog.open||!image.naturalWidth||!image.naturalHeight||!stage.clientWidth||!stage.clientHeight)return;
    const scale=Math.min(stage.clientWidth/image.naturalWidth,stage.clientHeight/image.naturalHeight);
    image.style.width=`${image.naturalWidth*scale}px`;
    image.style.height=`${image.naturalHeight*scale}px`;
  }

  async function showPhoto(n){
    index=(n+group.images.length)%group.images.length;
    const source=group.images[index],ticket=++loadVersion;
    caption.textContent=group.title;
    counter.textContent=group.images.length>1?`${index+1} / ${group.images.length}`:'';
    previous.hidden=next.hidden=group.images.length<2;
    dialog.classList.add('is-loading');stage.setAttribute('aria-busy','true');status.textContent='Загрузка фото…';
    image.alt=source.alt;image.src=source.currentSrc||source.src;
    try{
      await image.decode();
      if(ticket!==loadVersion||!dialog.open)return;
      fitImage();dialog.classList.remove('is-loading');status.textContent='';
    }catch{
      if(ticket!==loadVersion||!dialog.open)return;
      status.textContent='Не удалось загрузить фото. Попробуйте открыть ещё раз.';
    }finally{
      if(ticket===loadVersion)stage.removeAttribute('aria-busy');
    }
  }

  document.querySelectorAll('.venue-gallery').forEach(gallery=>{
    const images=[...gallery.querySelectorAll('.venue-photos img')];
    const title=gallery.closest('article')?.querySelector('.bd h4,.venue-body h3')?.textContent.trim()||gallery.getAttribute('aria-label')||'Фотографии';
    const collection={images,title};
    images.forEach((source,i)=>{
      const button=document.createElement('button');button.type='button';button.className='photo-open';
      button.setAttribute('aria-label',`${source.alt||title}. Открыть фото на весь экран`);
      button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-controls',dialog.id);
      source.replaceWith(button);button.append(source);
      const icon=document.createElement('span');icon.className='photo-expand';icon.setAttribute('aria-hidden','true');
      icon.innerHTML='<svg viewBox="0 0 20 20"><path d="M7 3H3v4m10-4h4v4M3 13v4h4m10-4v4h-4"/></svg>';button.append(icon);
      let pointer=null,dragged=false;
      button.addEventListener('pointerdown',event=>{pointer={x:event.clientX,y:event.clientY};dragged=false;},{passive:true});
      button.addEventListener('pointermove',event=>{if(pointer&&Math.hypot(event.clientX-pointer.x,event.clientY-pointer.y)>8)dragged=true;},{passive:true});
      button.addEventListener('pointerup',()=>{pointer=null;},{passive:true});
      button.addEventListener('pointercancel',()=>{pointer=null;dragged=true;},{passive:true});
      button.addEventListener('click',event=>{
        if(event.detail&&dragged)return;
        group=collection;opener=button;previousOverflow=document.body.style.overflow;
        document.body.style.overflow='hidden';dialog.showModal();showPhoto(i);
      });
    });
  });

  document.getElementById('photoViewerClose').addEventListener('click',()=>dialog.close());
  previous.addEventListener('click',()=>showPhoto(index-1));
  next.addEventListener('click',()=>showPhoto(index+1));
  dialog.addEventListener('click',event=>{if(event.target!==image&&!event.target.closest('button'))dialog.close();});
  dialog.addEventListener('keydown',event=>{
    if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;
    event.preventDefault();showPhoto(index+(event.key==='ArrowRight'?1:-1));
  });
  dialog.addEventListener('close',()=>{
    loadVersion++;document.body.style.overflow=previousOverflow;dialog.classList.remove('is-loading');stage.removeAttribute('aria-busy');
    opener?.focus({preventScroll:true});
  });
  if('ResizeObserver' in window)new ResizeObserver(fitImage).observe(stage);
  else addEventListener('resize',fitImage);
})();
