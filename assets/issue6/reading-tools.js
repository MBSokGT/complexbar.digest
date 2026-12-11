(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const nav=document.querySelector('.nav'),contents=$('contents'),controls=$('readingControls');
  const sectionToggle=$('issueSectionToggle'),sectionMenu=$('issueSectionMenu'),currentLabel=$('issueSectionCurrent');
  const search=$('issueSearchDialog'),input=$('issueSearchInput'),results=$('issueSearchResults'),status=$('issueSearchStatus');
  const searchOpen=$('issueSearchOpen'),searchClear=$('issueSearchClear'),archiveToggle=$('menuBtn');
  const outline=$('readingOutline'),outlineList=$('readingOutlineList');
  if(!nav||!contents||!search)return;
  const clean=text=>text.replace(/\s+/g,' ').trim();
  const fold=text=>clean(text).toLocaleLowerCase('ru').replace(/ё/g,'е');
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  const language=window.DigestSearchLanguage;
  const sections=[...document.querySelectorAll('.advent-grid .door')].map(link=>({
    node:document.querySelector(link.getAttribute('href')),
    title:link.dataset.navTitle||(link.getAttribute('href')==='#wish'?'Новогоднее настроение':link.querySelector('.door-title').textContent.trim())
  })).filter(item=>item.node);
  let active=null,activeOutline=null,scheduled=false,searchOpener=null,previousOverflow='',pendingTarget=null;
  const menuEntries=[];
  let highlighted=null;

  function closeSections(focus=false){
    sectionToggle.setAttribute('aria-expanded','false');sectionMenu.hidden=true;
    if(focus)sectionToggle.focus({preventScroll:true});
  }
  function closeArchive(){if(archiveToggle.getAttribute('aria-expanded')==='true')archiveToggle.click();}
  function goTo(node){
    if(location.hash!=='#'+node.id)history.pushState(null,'','#'+node.id);
    node.scrollIntoView({block:'start',behavior:reduced()?'auto':'smooth'});
    if(!node.hasAttribute('tabindex'))node.tabIndex=-1;
    node.focus({preventScroll:true});schedule();
  }
  function normalClick(event){return event.button===0&&!event.metaKey&&!event.ctrlKey&&!event.altKey&&!event.shiftKey;}
  function navigationLink(entry,compact=false){
    const link=document.createElement('a');link.href='#'+entry.node.id;
    if(compact){const label=document.createElement('span');label.className='reading-outline-label';label.textContent=entry.title;link.append(label);}
    else link.textContent=entry.title;
    link.addEventListener('click',event=>{if(!normalClick(event))return;event.preventDefault();closeSections();goTo(entry.node);});
    return link;
  }
  sections.forEach(section=>{
    section.children=[...section.node.querySelectorAll('.case-department[id]')].map(node=>({node,title:node.querySelector('.case-department-title').textContent.trim()}));
    section.link=navigationLink(section);sectionMenu.append(section.link);menuEntries.push(section);
    section.children.forEach(child=>{
      child.link=navigationLink(child);child.link.className='issue-section-sub';sectionMenu.append(child.link);menuEntries.push(child);
    });
    if(!outlineList)return;
    const item=document.createElement('li');section.outlineLink=navigationLink(section,true);item.append(section.outlineLink);
    if(section.children.length){
      const children=document.createElement('ol');
      section.children.forEach(child=>{const row=document.createElement('li');child.outlineLink=navigationLink(child,true);row.append(child.outlineLink);children.append(row);});
      item.append(children);
    }
    outlineList.append(item);
  });
  function update(){
    scheduled=false;
    const reading=contents.getBoundingClientRect().bottom<=1;
    nav.classList.toggle('is-reading',reading);controls.hidden=!reading;
    if(outline)outline.hidden=!reading||$('main').getBoundingClientRect().bottom<=113;
    if(!reading)closeSections();
    let selected=sections[0];
    for(const section of sections)if(section.node.getBoundingClientRect().top<=97)selected=section;
    if(selected!==active){
      active=selected;currentLabel.textContent=selected.title;
      sectionToggle.setAttribute('aria-label','Разделы выпуска. Сейчас: '+selected.title);
    }
    let current=selected;
    for(const child of selected.children)if(child.node.getBoundingClientRect().top<=113)current=child;
    if(current!==activeOutline){
      activeOutline=current;
      menuEntries.forEach(entry=>{
        [entry.link,entry.outlineLink].filter(Boolean).forEach(link=>{
          if(entry===current)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current');
        });
      });
    }
  }
  function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(update);}}
  addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule);addEventListener('hashchange',schedule);
  sectionToggle.addEventListener('click',()=>{
    const open=sectionMenu.hidden;closeArchive();sectionMenu.hidden=!open;sectionToggle.setAttribute('aria-expanded',String(open));
  });
  sectionToggle.addEventListener('keydown',event=>{if(event.key==='ArrowDown'){event.preventDefault();closeArchive();sectionMenu.hidden=false;sectionToggle.setAttribute('aria-expanded','true');(activeOutline?.link||sectionMenu.firstElementChild).focus();}});
  sectionMenu.addEventListener('keydown',event=>{
    if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;
    event.preventDefault();const links=menuEntries.map(entry=>entry.link),index=links.indexOf(document.activeElement);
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
      entries.push({node,title,context,text,excerpts,searchIndex:language.index(title+' '+context+' '+text),titleIndex:language.index(title),contextIndex:language.index(context),order:entries.length});
    });
  });
  function tokens(){return language.query(input.value);}
  function appendHighlighted(parent,text,words,className){
    let offset=0;
    for(const match of language.ranges(text,words)){
      parent.append(document.createTextNode(text.slice(offset,match.start)));
      const mark=document.createElement('mark');mark.className=className;mark.textContent=text.slice(match.start,match.end);parent.append(mark);offset=match.end;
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
    const text=entry.excerpts.find(part=>language.hasAny(language.index(part),words))||entry.excerpts[0]||entry.text;
    const matches=language.ranges(text,words);
    const at=matches.length?matches[0].start:0;
    const start=at>60?text.lastIndexOf(' ',at-60)+1:0;
    let end=Math.min(text.length,start+180);
    if(end<text.length){const boundary=text.lastIndexOf(' ',end);if(boundary>start)end=boundary;}
    return (start?'…':'')+text.slice(start,end)+(end<text.length?'…':'');
  }
  function renderResults(){
    results.replaceChildren();searchClear.hidden=!input.value;
    const words=tokens();
    if(!words.length){status.textContent=input.value.trim()?'Введите хотя бы 2 символа':'';return;}
    const phrase=fold(input.value);
    const found=entries.filter(entry=>language.hasAll(entry.searchIndex,words)).map(entry=>({entry,score:(fold(entry.title).includes(phrase)?20:0)+language.count(entry.titleIndex,words)*5+language.count(entry.contextIndex,words)*2})).sort((a,b)=>b.score-a.score||a.entry.order-b.entry.order);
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
