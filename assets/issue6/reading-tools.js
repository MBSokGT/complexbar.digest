(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const nav=document.querySelector('.nav'),contents=$('contents'),controls=$('readingControls');
  const sectionToggle=$('issueSectionToggle'),sectionMenu=$('issueSectionMenu'),currentLabel=$('issueSectionCurrent');
  const search=$('issueSearchDialog'),input=$('issueSearchInput'),results=$('issueSearchResults'),status=$('issueSearchStatus');
  const searchOpen=$('issueSearchOpen'),searchClear=$('issueSearchClear'),archiveToggle=$('menuBtn');
  if(!nav||!contents||!search)return;
  const clean=text=>text.replace(/\s+/g,' ').trim();
  const fold=text=>clean(text).toLocaleLowerCase('ru').replace(/ё/g,'е');
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sections=[...document.querySelectorAll('.advent-grid .door')].map(link=>({
    node:document.querySelector(link.getAttribute('href')),
    title:link.querySelector('.door-title').textContent.trim()
  })).filter(item=>item.node);
  let active=null,scheduled=false,searchOpener=null,previousOverflow='',pendingTarget=null;
  let highlighted=null;

  function closeSections(focus=false){
    sectionToggle.setAttribute('aria-expanded','false');sectionMenu.hidden=true;
    if(focus)sectionToggle.focus({preventScroll:true});
  }
  function closeArchive(){if(archiveToggle.getAttribute('aria-expanded')==='true')archiveToggle.click();}
  function reveal(node){document.dispatchEvent(new CustomEvent('digest:open-case',{detail:{id:node.id}}));node.closest('.reveal')?.classList.add('in');}
  function goTo(node){
    reveal(node);if(location.hash!=='#'+node.id)history.pushState(null,'','#'+node.id);
    node.scrollIntoView({block:'start',behavior:reduced()?'auto':'smooth'});
    if(!node.hasAttribute('tabindex'))node.tabIndex=-1;
    node.focus({preventScroll:true});schedule();
  }
  function normalClick(event){return event.button===0&&!event.metaKey&&!event.ctrlKey&&!event.altKey&&!event.shiftKey;}
  sections.forEach(section=>{
    const link=document.createElement('a');link.href='#'+section.node.id;link.textContent=section.title;section.link=link;
    link.addEventListener('click',event=>{if(!normalClick(event))return;event.preventDefault();closeSections();goTo(section.node);});
    sectionMenu.append(link);
  });
  function update(){
    scheduled=false;
    const reading=contents.getBoundingClientRect().bottom<=97;
    nav.classList.toggle('is-reading',reading);controls.hidden=!reading;
    if(!reading)closeSections();
    let selected=sections[0];
    for(const section of sections)if(section.node.getBoundingClientRect().top<=97)selected=section;
    if(selected!==active){
      active=selected;
      sections.forEach(section=>{if(section===selected)section.link.setAttribute('aria-current','location');else section.link.removeAttribute('aria-current');});
    }
    let chapter=null;
    if(selected.node.id==='cases'){
      const candidates=[...selected.node.querySelectorAll('.case-chapter')];
      chapter=candidates[0];
      for(const item of candidates)if(item.getBoundingClientRect().top<=128)chapter=item;
    }
    const label=chapter?.dataset.chapterShort||selected.title;
    if(currentLabel.textContent!==label)currentLabel.textContent=label;
    const parentLabel=sectionToggle.querySelector('.issue-section-label');
    parentLabel.textContent=chapter?selected.title:'Разделы';
    sectionToggle.setAttribute('aria-label','Разделы выпуска. Сейчас: '+selected.title+(chapter?', '+chapter.dataset.chapterLabel:''));
  }
  function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(update);}}
  document.addEventListener('digest:case-layout',schedule);
  addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule);addEventListener('hashchange',schedule);
  sectionToggle.addEventListener('click',()=>{
    const open=sectionMenu.hidden;closeArchive();sectionMenu.hidden=!open;sectionToggle.setAttribute('aria-expanded',String(open));
  });
  sectionToggle.addEventListener('keydown',event=>{if(event.key==='ArrowDown'){event.preventDefault();closeArchive();sectionMenu.hidden=false;sectionToggle.setAttribute('aria-expanded','true');(active?.link||sectionMenu.firstElementChild).focus();}});
  sectionMenu.addEventListener('keydown',event=>{
    if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;
    event.preventDefault();const links=sections.map(section=>section.link),index=links.indexOf(document.activeElement);
    const next=event.key==='Home'?0:event.key==='End'?links.length-1:(index+(event.key==='ArrowDown'?1:-1)+links.length)%links.length;links[next].focus();
  });
  document.addEventListener('click',event=>{if(!sectionMenu.hidden&&!sectionMenu.contains(event.target)&&!sectionToggle.contains(event.target))closeSections();});
  document.addEventListener('focusin',event=>{if(!sectionMenu.hidden&&!sectionMenu.contains(event.target)&&!sectionToggle.contains(event.target))closeSections();});
  archiveToggle.addEventListener('click',()=>closeSections());

  function textNodes(root){
    const nodes=[],walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:node=>node.parentElement.closest('button,svg,.venue-gallery,script,style,input,textarea')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});
    while(walker.nextNode())if(walker.currentNode.nodeValue.trim())nodes.push(walker.currentNode);
    return nodes;
  }
  const readText=root=>clean(textNodes(root).map(node=>node.nodeValue).join(' '));
  const entries=[];
  sections.forEach(section=>{
    const cards=[...section.node.querySelectorAll('article')];
    const nodes=cards.length?cards:[section.node];
    nodes.forEach(node=>{
      const heading=node.querySelector('.bd h4,.venue-body h3,h3,h2');
      const title=readText(heading||node);
      const department=node.closest('.case-department')?.querySelector('.case-department-title')?.textContent.trim();
      const context=section.title+(department?', '+department:'');
      const source=cards.length?node:node.querySelector('.thanks-copy')||node;
      const text=readText(source);
      const topics=[...source.querySelectorAll('.report-item')];
      const excerpts=topics.length?topics.map(part=>{const heading=part.querySelector('h4'),body=[...part.querySelectorAll('p')].map(readText).join(' ');return heading?readText(heading)+': '+body:body;}):[...source.querySelectorAll('p')].map(readText).filter(Boolean);
      entries.push({node,title,context,text,excerpts,normalized:fold(title+' '+context+' '+text),order:entries.length});
    });
  });
  function tokens(){return [...new Set(fold(input.value).split(' ').filter(word=>word.length>=2))];}
  function expression(words){
    const escape=value=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    return new RegExp([...words].sort((a,b)=>b.length-a.length).map(word=>word.split('').map(char=>char==='е'?'[её]':escape(char)).join('')).join('|'),'giu');
  }
  function appendHighlighted(parent,text,words,className){
    const pattern=expression(words);let offset=0;
    for(const match of text.matchAll(pattern)){
      parent.append(document.createTextNode(text.slice(offset,match.index)));
      const mark=document.createElement('mark');mark.className=className;mark.textContent=match[0];parent.append(mark);offset=match.index+match[0].length;
    }
    parent.append(document.createTextNode(text.slice(offset)));
  }
  function clearHighlights(){
    if(!highlighted)return;
    highlighted.querySelectorAll('mark.issue-search-mark').forEach(mark=>{const parent=mark.parentNode;mark.replaceWith(...mark.childNodes);parent.normalize();});
    highlighted.classList.remove('issue-search-target');highlighted=null;
  }
  function highlight(entry,words){
    clearHighlights();highlighted=entry.node;
    textNodes(entry.node).forEach(node=>{
      const fragment=document.createDocumentFragment();appendHighlighted(fragment,node.nodeValue,words,'issue-search-mark');node.replaceWith(fragment);
    });
    entry.node.classList.add('issue-search-target');
  }
  function snippet(entry,words){
    const text=entry.excerpts.find(part=>words.some(word=>fold(part).includes(word)))||entry.excerpts[0]||entry.text;
    const normalized=fold(text),matches=words.map(word=>normalized.indexOf(word)).filter(index=>index>=0);
    const at=matches.length?Math.min(...matches):0;
    const start=at>60?text.lastIndexOf(' ',at-60)+1:0;
    let end=Math.min(text.length,start+180);
    if(end<text.length){const boundary=text.lastIndexOf(' ',end);if(boundary>start)end=boundary;}
    return (start?'…':'')+text.slice(start,end)+(end<text.length?'…':'');
  }
  function renderResults(){
    results.replaceChildren();searchClear.hidden=!input.value;
    const words=tokens();
    if(!words.length){status.textContent=input.value.trim()?'Введите хотя бы 2 символа':'Например: Шмыгин, Steelite, Китана';return;}
    const phrase=fold(input.value);
    const found=entries.filter(entry=>words.every(word=>entry.normalized.includes(word))).map(entry=>({entry,score:(fold(entry.title).includes(phrase)?20:0)+words.filter(word=>fold(entry.title).includes(word)).length*5+words.filter(word=>fold(entry.context).includes(word)).length*2})).sort((a,b)=>b.score-a.score||a.entry.order-b.entry.order);
    status.textContent=found.length?'Найдено: '+found.length:'Ничего не найдено. Попробуйте другое имя или название.';
    for(const {entry} of found){
      const item=document.createElement('li'),link=document.createElement('a');link.href='#'+entry.node.id;link.className='issue-search-result';
      const context=document.createElement('span');context.className='issue-search-context';appendHighlighted(context,entry.context,words,'issue-search-match');
      const title=document.createElement('strong');appendHighlighted(title,entry.title,words,'issue-search-match');
      const preview=document.createElement('span');preview.className='issue-search-snippet';appendHighlighted(preview,snippet(entry,words),words,'issue-search-match');
      link.append(context,title,preview);item.append(link);results.append(item);
      link.addEventListener('click',event=>{if(!normalClick(event))return;event.preventDefault();pendingTarget={entry,words};search.close();});
    }
  }
  function openSearch(){
    if(search.open){input.focus();return;}
    if(document.querySelector('dialog[open]'))return;
    closeSections();closeArchive();searchOpener=document.activeElement;previousOverflow=document.body.style.overflow;
    document.body.style.overflow='hidden';search.showModal();renderResults();input.focus();
  }
  searchOpen.hidden=false;searchOpen.addEventListener('click',openSearch);
  $('issueSearchClose').addEventListener('click',()=>search.close());
  searchClear.addEventListener('click',()=>{input.value='';clearHighlights();renderResults();input.focus();});
  input.addEventListener('input',()=>{clearHighlights();renderResults();});
  input.addEventListener('keydown',event=>{
    if(event.key==='ArrowDown'){const first=results.querySelector('a');if(first){event.preventDefault();first.focus();}}
    if(event.key==='Enter'){renderResults();const first=results.querySelector('a');if(first){event.preventDefault();first.click();}}
  });
  results.addEventListener('keydown',event=>{
    if(event.key!=='ArrowDown'&&event.key!=='ArrowUp')return;
    event.preventDefault();const links=[...results.querySelectorAll('a')],index=links.indexOf(document.activeElement),next=index+(event.key==='ArrowDown'?1:-1);
    if(next<0)input.focus();else links[Math.min(next,links.length-1)]?.focus();
  });
  search.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();search.close();}});
  search.addEventListener('click',event=>{const rect=search.getBoundingClientRect();if(event.target===search&&(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom))search.close();});
  search.addEventListener('close',()=>{
    document.body.style.overflow=previousOverflow;
    if(pendingTarget){const target=pendingTarget;pendingTarget=null;requestAnimationFrame(()=>{highlight(target.entry,target.words);goTo(target.entry.node);});}
    else (searchOpener?.getClientRects().length?searchOpener:searchOpen).focus({preventScroll:true});
  });
  addEventListener('keydown',event=>{
    if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'&&!event.altKey){if(!document.querySelector('dialog[open]')||search.open){event.preventDefault();openSearch();}return;}
    if(event.key==='Escape'&&event.target.closest?.('dialog'))return;
    if(event.key==='Escape'&&!search.open&&!document.querySelector('dialog[open]')){
      if(!sectionMenu.hidden){event.preventDefault();closeSections(true);}else clearHighlights();
    }
  });
  document.fonts.ready.then(schedule);update();
})();
