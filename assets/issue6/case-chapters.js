(() => {
  'use strict';
  const clean=value=>value.replace(/\s+/g,' ').trim();
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  const chapters=[],records=new Map();
  // Короткие названия для обзора. Полные заголовки и тексты статей не меняются.
  const summaries={
    'case-cosmos-yugorskaya-dolina':['Cosmos «Югорская Долина»','Ольга Юркова','Сумма контракта — около 20 млн рублей'],
    'case-candle-production':['Бокалы для свечного производства','Ольга Рощина','2,9 млн рублей (94 тыс. шт.)'],
    'case-cheretto':['«Черетто»','Юлия Островерхова · Екатерина Коротина','сумму свыше 1 000 000 рублей','Оснащение ресторана — свыше 1 000 000 рублей.'],
    'case-art-center-gaz':['Арт-центр ГАЗ','Мария Спиридонова','осуществить отгрузку клиенту в течение нескольких дней','Отгрузка — в течение нескольких дней.'],
    'case-osteria-mario-shvili':['«Остерия Марио / Швили»','Елена Солтан · Владимир Денщиков','оснащение двух новых концепций ресторана «Остерия Марио / Швили» на сумму 3 361 324 рубля','Оснащение двух концепций — 3 361 324 рубля.'],
    'case-masa-madre-support':['Masa Madre','Елена Солтан','сумма которого составила 1 789 619,25 рубля','Оснащение кухни и бара — 1 789 619,25 рубля.'],
    'case-kitana-lali':['«Китана», «Лали» и Pro.Хинкали','Ольга Шманова · Евгений Гололобов','Общая сумма оснащения превысила 11 миллионов рублей'],
    'case-cheburashka':['«Чебурашка»','Татьяна Ларина · Владимир Денщиков','Общая сумма заказа, превысившая 3 000 000 рублей','Сумма заказа — свыше 3 000 000 рублей.'],
    'case-vkusno-i-tochka':['«Вкусно и Точка»','','Запустили осеннее промо во «Вкусно и Точка» с сиропом «Попкорн-Карамель».'],
    'case-surf-coffee':['Surf Coffee','Владимир Денщиков','основы для напитков «Питахайя-Лайм» и «Розовая Гуава» Pinch&Drop'],
    'case-yandex-lavka':['Яндекс-Лавка','Дмитрий Зверев','сироп «Ирга-Мята-Лайм» Pinch&Drop'],
    'case-pomponchik':['«Помпончик»','Сергей Новиков','напитки на основе наших сиропов и пюре'],
    'case-masa-madre-development':['Masa Madre в Мещерском парке','Дмитрий Зверев','Сумма закупки на открытие — 1 828 515,25'],
    'case-margot-opening':['Margot на Большой Никитской','Антон Китьков','Сумма закупки на открытие — 2 515 271,02'],
    'case-academia-opening':['Новый проект «Академии»','Карина Корчагина','Сумма закупки на открытие — 2 324 068,24'],
    'case-kitana-opening':['FG-Китана на Большой Грузинской','Евгений Гололобов','Сумма закупки на открытие — 11 670 371,08'],
    'case-remy-oltre':['Реми Китчен Бэкери и Oltrecafe','Юлиана Моллу','два новых ресторана Реми Китчен Бэкери в д. Жуковка и ЖК Чкалов на площади Курского вокзала'],
    'case-sula-russkaya-reka':['«Русская Река» и «Сула»','Тоцкая Алена · Черных Дарья','Общая сумма отгрузки превысила 6 000 000 рублей'],
    'case-almaty-open':['Almaty Open','','международный теннисный турнир Almaty Open категории ATP 250'],
    'case-kex-group':['KEX Group','','SALAM BRO (46 филиалов), Burger na Abaya (14 филиалов), Just Doner (5 филиалов), Doner na Abaya (41 филиал)'],
    'case-im-drinks':['Напитки в меню сети I’M','','Расширение ассортимента напитков в меню сети I’M.']
  };
  const shortLabels=['Гостиничный отдел','Оптовый отдел','Поддержка продаж','Развитие Москвы','Ярославль','Алматы','Закупки','Логистика'];
  const make=(tag,className,text)=>{const node=document.createElement(tag);node.className=className;if(text)node.textContent=text;return node;};
  const countLabel=n=>n+' '+(n===1?'история':n<5?'истории':'историй');
  const notify=()=>document.dispatchEvent(new CustomEvent('digest:case-layout'));
  function place(record){
    const {chapter,index,article}=record;
    const columns=getComputedStyle(chapter.grid).gridTemplateColumns.split(' ').length;
    const last=Math.min(chapter.tiles.length-1,Math.floor(index/columns)*columns+columns-1);
    chapter.tiles[last].after(article);
  }
  function settle(record){
    record.animation?.cancel();record.animation=null;
    record.article.style.height='';record.article.style.opacity='';record.article.style.overflow='';
  }
  function close(record,{animate=true,focus=false}={}){
    if(!record.open)return;
    settle(record);record.open=false;record.chapter.active=null;
    record.button.setAttribute('aria-expanded','false');record.action.textContent='Читать кейс';
    const finish=()=>{record.article.hidden=true;record.chapter.store.append(record.article);settle(record);notify();};
    if(focus){record.button.focus({preventScroll:true});record.button.scrollIntoView({block:'nearest',behavior:'instant'});}
    if(animate&&!reduced()){
      const animation=record.article.animate([{height:record.article.getBoundingClientRect().height+'px',opacity:1},{height:'0px',opacity:0}],{duration:220,easing:'cubic-bezier(.4,0,.2,1)',fill:'both'});
      record.animation=animation;animation.onfinish=finish;
    }else finish();
    if(location.hash==='#'+record.article.id)history.replaceState(null,'','#'+record.chapter.node.id);
  }
  function open(record,{animate=true}={}){
    if(record.open)return;
    const before=record.tile.getBoundingClientRect().top;
    if(record.chapter.active)close(record.chapter.active,{animate:false});
    settle(record);record.open=true;record.chapter.active=record;
    place(record);record.article.hidden=false;
    record.button.setAttribute('aria-expanded','true');record.action.textContent='Кейс открыт';
    // Если соседний кейс закрыт выше, сохраняем положение выбранной карточки.
    if(animate)scrollBy({top:record.tile.getBoundingClientRect().top-before,behavior:'instant'});
    if(animate&&!reduced()){
      const height=record.article.getBoundingClientRect().height;
      const animation=record.article.animate([{height:'0px',opacity:0,transform:'translateY(12px)'},{height:height+'px',opacity:1,transform:'translateY(0)'}],{duration:380,easing:'cubic-bezier(.22,1,.36,1)'});
      record.animation=animation;animation.onfinish=()=>{settle(record);notify();};
    }
    notify();
  }
  const observer='IntersectionObserver' in window?new IntersectionObserver(entries=>{
    entries.forEach(entry=>{
      if(!entry.isIntersecting)return;
      observer.unobserve(entry.target);
      if(reduced())return;
      const header=entry.target.classList.contains('case-chapter-head');
      entry.target.animate(header?[{clipPath:'inset(0 0 100% 0)',transform:'translateY(10px)'},{clipPath:'inset(0)',transform:'none'}]:[{opacity:.25,transform:'translateY(18px) rotateX(-3deg)'},{opacity:1,transform:'none'}],{duration:header?480:420,delay:header?0:Number(entry.target.dataset.delay||0),easing:'cubic-bezier(.22,1,.36,1)'});
    });
  },{threshold:.08}):null;

  document.querySelectorAll('#cases .case-department,#procurement .case-department,#logistics .case-department').forEach((node,chapterIndex)=>{
    const articles=[...node.querySelectorAll(':scope > article')];if(!articles.length)return;
    const section=node.closest('section');
    const heading=node.querySelector(':scope > .case-department-title')||section.querySelector(':scope > h2');
    if(!node.id)node.id='chapter-'+section.id;
    const header=make('div','case-chapter-head'),headingWrap=make('div','chapter-heading');
    node.classList.add('case-chapter');node.dataset.chapterShort=shortLabels[chapterIndex];node.dataset.chapterLabel=heading.textContent.trim();
    const number=make('span','chapter-number',String(chapterIndex+1).padStart(2,'0'));number.setAttribute('aria-hidden','true');
    const count=make('span','chapter-count',countLabel(articles.length));
    headingWrap.append(heading);
    if(section.id!=='cases'){const lead=section.querySelector(':scope > .lead');if(lead)headingWrap.append(lead);}
    header.append(number,headingWrap,count);node.prepend(header);
    const grid=make('div','chapter-grid'),store=make('div','chapter-store');store.hidden=true;node.append(grid,store);
    const chapter={node,grid,store,tiles:[],active:null};chapters.push(chapter);observer?.observe(header);
    articles.forEach((article,index)=>{
      const report=article.classList.contains('report-topic');
      const heading=article.querySelector(report?'h3 strong':'.bd h4');
      const author=report?heading.textContent.trim():'';
      const summary=summaries[article.id]||[article.querySelector('.report-author-context')?.textContent||article.querySelector('.bd h4')?.textContent||author,author,''];
      const paragraphs=[...article.querySelectorAll('.bd p')].map(p=>clean(p.textContent));
      const original=clean(article.textContent);
      let excerpt=summary[2]&&original.includes(clean(summary[2]))?(summary[3]||summary[2]):paragraphs[0]||'';
      if(excerpt.length>165){const end=excerpt.lastIndexOf(' ',160);excerpt=excerpt.slice(0,end>0?end:160)+'…';}
      const tile=make('div','chapter-tile');if(articles.length%2&&index===articles.length-1)tile.classList.add('is-wide');
      tile.dataset.delay=String(index%2*70);
      const button=make('button','chapter-preview');button.type='button';button.setAttribute('aria-expanded','false');button.setAttribute('aria-controls',article.id);
      const cover=article.querySelector('.venue-photos img');
      if(cover){const image=cover.cloneNode();image.className='chapter-preview-cover';image.alt='';image.removeAttribute('id');button.append(image);button.classList.add('has-cover');}
      const copy=make('span','chapter-preview-copy'),title=make('span','chapter-preview-title',summary[0]);
      copy.append(title);if(summary[1])copy.append(make('strong','chapter-preview-people',summary[1]));
      copy.append(make('span','chapter-preview-excerpt',excerpt));
      const actionRow=make('span','chapter-preview-action'),action=make('span','','Читать кейс'),arrow=make('span','chapter-preview-arrow','↓');arrow.setAttribute('aria-hidden','true');actionRow.append(action,arrow);copy.append(actionRow);button.append(copy);tile.append(button);grid.append(tile);chapter.tiles.push(tile);
      article.hidden=true;article.classList.add('chapter-detail');article.tabIndex=-1;store.append(article);
      const record={article,chapter,tile,button,action,index,open:false,animation:null};records.set(article.id,record);
      const closeButton=make('button','chapter-detail-close','×');closeButton.type='button';closeButton.setAttribute('aria-label','Свернуть кейс');
      const fold=make('div','chapter-detail-fold'),foldButton=make('button','','Свернуть кейс ↑');foldButton.type='button';fold.append(foldButton);article.prepend(closeButton);article.append(fold);
      [closeButton,foldButton].forEach(control=>control.addEventListener('click',()=>close(record,{focus:true})));
      button.addEventListener('click',()=>{
        if(record.open){close(record);return;}
        open(record);history.replaceState(null,'','#'+article.id);
        record.article.focus({preventScroll:true});
        // Верх истории всегда виден, в том числе после раскрытия второго столбца.
        requestAnimationFrame(()=>record.article.scrollIntoView({block:'start',behavior:reduced()?'instant':'smooth'}));
      });
      observer?.observe(tile);
    });
  });
  document.addEventListener('digest:open-case',event=>{const record=records.get(event.detail?.id);if(record)open(record,{animate:false});});
  function fromHash(){
    let id;try{id=decodeURIComponent(location.hash.slice(1));}catch{return;}
    const record=records.get(id);if(!record)return;
    open(record,{animate:false});requestAnimationFrame(()=>record.article.scrollIntoView({block:'start',behavior:'instant'}));
  }
  let resizeFrame;
  addEventListener('resize',()=>{cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(()=>{chapters.forEach(chapter=>{if(chapter.active){settle(chapter.active);place(chapter.active);}});notify();});});
  addEventListener('hashchange',fromHash);addEventListener('popstate',fromHash);
  document.fonts.ready.then(fromHash);fromHash();
})();
