(() => {
  'use strict';
  const section=document.getElementById('reflection');
  if(!section)return;
  const canvas=section.querySelector('#reflectionPreview');
  const save=section.querySelector('#reflectionSave');
  const status=section.querySelector('#reflectionStatus');
  const fields=[...section.querySelectorAll('textarea[data-reflection]')];
  const ctx=canvas.getContext('2d');
  if(!ctx){status.textContent='Не удалось открыть карточку. Попробуйте обновить страницу.';return;}
  const storageKey='complexbar-issue6-personal-reflection';
  try{
    const saved=JSON.parse(localStorage.getItem(storageKey)||'{}');
    fields.forEach(field=>{if(typeof saved[field.dataset.reflection]==='string')field.value=saved[field.dataset.reflection].slice(0,180);});
  }catch{}
  const artwork=new Image();
  let ready=false;
  const labels=['Куда съездить','Что попробовать','Чему порадоваться'];
  const positions=[520,742,964];
  function linesFor(text,width){
    const lines=[];
    for(const paragraph of text.split(/\r?\n/)){
      let line='';
      for(const word of paragraph.split(/\s+/).filter(Boolean)){
        const next=line?line+' '+word:word;
        if(ctx.measureText(next).width<=width){line=next;continue;}
        if(line){lines.push(line);line='';}
        for(const letter of Array.from(word)){
          if(line&&ctx.measureText(line+letter).width>width){lines.push(line);line='';}
          line+=letter;
        }
      }
      lines.push(line);
    }
    return lines;
  }
  function drawText(text,y){
    if(!text.trim())return;
    const compact=text.trim().replace(/\s+/g,' ');
    let size=32,lines=[];
    do{
      ctx.font=`400 ${size}px Montserrat, sans-serif`;
      lines=linesFor(compact,780);
      if(lines.length*size*1.32<=150||size===18)break;
      size--;
    }while(size>=18);
    ctx.fillStyle='#4b3027';
    lines.forEach((line,i)=>ctx.fillText(line,153,y+i*size*1.32));
  }
  function paint(){
    if(!ready)return;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(artwork,0,0,1086,1448);
    ctx.textAlign='center';ctx.textBaseline='alphabetic';
    ctx.fillStyle='#7d1015';ctx.font='400 64px Georgia, serif';
    ctx.fillText('Чего мне хочется',543,320);
    ctx.fillText('в новом году',543,388);
    ctx.textAlign='left';
    fields.forEach((field,i)=>{
      ctx.font='400 36px Georgia, serif';ctx.fillStyle='#7d1015';
      ctx.fillText(labels[i],153,positions[i]);
      drawText(field.value,positions[i]+58);
    });
  }
  fields.forEach(field=>field.addEventListener('input',()=>{
    try{localStorage.setItem(storageKey,JSON.stringify(Object.fromEntries(fields.map(item=>[item.dataset.reflection,item.value]))));}catch{}
    status.textContent='';paint();
  }));
  section.querySelector('form').addEventListener('submit',event=>event.preventDefault());
  save.addEventListener('click',()=>{
    if(!ready)return;
    paint();
    canvas.toBlob(blob=>{
      if(!blob){status.textContent='Не удалось сохранить карточку. Попробуйте ещё раз.';return;}
      const url=URL.createObjectURL(blob),link=document.createElement('a');
      link.href=url;link.download='Мои-желания-на-2027.png';
      document.body.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),60000);
      status.textContent='Карточка готова к скачиванию.';
    },'image/png');
  });
  artwork.addEventListener('load',async()=>{
    if(document.fonts)await document.fonts.ready;
    ready=true;paint();save.disabled=false;
  },{once:true});
  artwork.addEventListener('error',()=>{status.textContent='Не удалось загрузить оформление. Обновите страницу.';},{once:true});
  artwork.src='assets/issue6/reflection/reflection-card.webp';
})();
