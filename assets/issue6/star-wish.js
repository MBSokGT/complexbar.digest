(() => {
  'use strict';
  const star=document.getElementById('starEgg'),dialog=document.getElementById('starWish');
  if(!star||!dialog)return;
  const hero=document.getElementById('top'),garland=document.getElementById('garland');
  const text=document.getElementById('starWishText'),index=document.getElementById('starWishIndex'),status=document.getElementById('starWishStatus');
  const paper=dialog.querySelector('.star-wish-paper'),themes=['starlight','fireworks','gifts'];
  let themeIndex=Math.floor(Math.random()*themes.length),backgroundsReady;
  function warmBackgrounds(){
    if(!backgroundsReady)backgroundsReady=Promise.all(themes.map(theme=>{const image=new Image();image.src=`assets/issue6/star/wish-${theme}.webp`;return image.decode().catch(()=>{});}));
    return backgroundsReady;
  }
  const wishes=[
    'Пусть в новом году будет больше встреч, после которых не хочется расходиться.',
    'Пусть получится съездить туда, куда давно хочется.',
    'Пусть рядом будут люди, которым можно сказать: «Спасибо, что ты есть».',
    'Пусть появится время на то, что радует именно вас.',
    'Пусть одна давняя задумка наконец превратится в «Ура, получилось!».',
    'Пусть хороших новостей хватит и на рабочие чаты, и на разговоры дома.',
    'Пусть нужные слова находятся легко, а нужные файлы — с первого раза.',
    'Пусть в новом году найдётся любимое место, куда хочется возвращаться.'
  ];
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  let bag=[],last=-1,shown=0,busy=false,version=0,elements=[],animations=[];
  function chooseWish(){
    if(!bag.length){
      bag=wishes.map((_,i)=>i);
      for(let i=bag.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]];}
      if(bag[0]===last)[bag[0],bag[1]]=[bag[1],bag[0]];
      shown=0;
    }
    last=bag.shift();shown++;themeIndex=(themeIndex+1)%themes.length;paper.dataset.theme=themes[themeIndex];text.textContent=wishes[last];index.textContent=`Пожелание ${shown} из ${wishes.length}`;status.textContent='';
    if(dialog.open&&!reduced())text.animate([{opacity:0,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:180,easing:'ease-out'});
  }
  function cleanFlight(){
    animations.forEach(a=>a.cancel());elements.forEach(e=>e.remove());animations=[];elements=[];
    star.classList.remove('is-travelling');star.removeAttribute('aria-busy');busy=false;
  }
  function cancelFlight(){version++;cleanFlight();hero.classList.remove('is-star-lit');}
  async function openWish(){
    if(busy||dialog.open)return;
    const ticket=++version;busy=true;star.setAttribute('aria-busy','true');hero.classList.add('is-star-lit');
    const ready=warmBackgrounds();
    if(!reduced()){
      const source=star.querySelector('img'),bounds=source.getBoundingClientRect(),h=hero.getBoundingClientRect();
      const start={x:bounds.left+bounds.width/2,y:bounds.top+bounds.height/2};
      const end={x:Math.max(58,innerWidth*.24),y:Math.max(90,h.top+h.height*.2)};
      const control={x:innerWidth*.46,y:Math.max(50,h.top+h.height*.08)};
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS(svg.namespaceURI,'path');
      svg.classList.add('star-flight-trail');svg.setAttribute('viewBox',`0 0 ${innerWidth} ${innerHeight}`);svg.setAttribute('aria-hidden','true');
      path.setAttribute('d',`M${start.x} ${start.y}Q${control.x} ${control.y} ${end.x} ${end.y}`);path.setAttribute('fill','none');path.setAttribute('stroke','#ffe0a2');path.setAttribute('stroke-width','1.6');path.setAttribute('stroke-linecap','round');svg.append(path);document.body.append(svg);
      const length=path.getTotalLength();path.style.strokeDasharray=String(length);path.style.strokeDashoffset=String(length);
      const flight=document.createElement('img');flight.className='star-flight';flight.src=source.currentSrc||source.src;flight.alt='';flight.setAttribute('aria-hidden','true');document.body.append(flight);elements=[svg,flight];star.classList.add('is-travelling');
      const frames=Array.from({length:37},(_,i)=>{const t=i/36,u=1-t,x=u*u*start.x+2*u*t*control.x+t*t*end.x,y=u*u*start.y+2*u*t*control.y+t*t*end.y;return {transform:`translate3d(${x-22}px,${y-22}px,0) rotate(${t*108}deg) scale(${1-t*.25})`,opacity:t<.78?1:Math.max(0,(1-t)/.22),offset:t};});
      const moving=flight.animate(frames,{duration:1050,easing:'cubic-bezier(.22,1,.36,1)',fill:'forwards'});
      animations=[moving,path.animate([{strokeDashoffset:length,opacity:0},{strokeDashoffset:length*.7,opacity:.8,offset:.2},{strokeDashoffset:0,opacity:.8,offset:.8},{strokeDashoffset:0,opacity:0}],{duration:1100,easing:'ease-out',fill:'forwards'}),garland.animate([{opacity:.55},{opacity:1,offset:.4},{opacity:.75,offset:.7},{opacity:1}],{duration:1400,easing:'ease-in-out'})];
      await moving.finished.catch(()=>{});
    }
    await ready;
    if(ticket!==version)return;
    cleanFlight();chooseWish();dialog.showModal();
  }
  star.addEventListener('click',()=>{openWish().catch(()=>{cleanFlight();chooseWish();if(!dialog.open)dialog.showModal();});});
  star.addEventListener('pointerenter',warmBackgrounds,{once:true});
  star.addEventListener('focus',warmBackgrounds,{once:true});
  document.getElementById('starWishNext').addEventListener('click',chooseWish);
  document.getElementById('starWishClose').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{hero.classList.remove('is-star-lit');star.focus({preventScroll:true});});
  dialog.addEventListener('click',event=>{const b=dialog.getBoundingClientRect();if(event.target===dialog&&(event.clientX<b.left||event.clientX>b.right||event.clientY<b.top||event.clientY>b.bottom))dialog.close();});
  addEventListener('keydown',event=>{if(event.key==='Escape'&&busy)cancelFlight();});
  document.getElementById('starWishCopy').addEventListener('click',async()=>{
    const value=text.textContent;
    try{
      try{await navigator.clipboard.writeText(value);}catch{
        const area=document.createElement('textarea');area.value=value;area.style.cssText='position:fixed;opacity:0;pointer-events:none';dialog.append(area);area.select();const copied=document.execCommand('copy');area.remove();if(!copied)throw new Error('copy');
      }
      status.textContent='Пожелание скопировано.';
    }catch{status.textContent='Не удалось скопировать. Можно выделить текст пожелания.';}
  });
})();
