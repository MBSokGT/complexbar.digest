(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  if (!$('gratitude-tree')) return;
  const API = '/api/gratitude-tree/ornaments';
  const isFilePreview = location.protocol === 'file:';
  const isStaticPreview = location.hostname.endsWith('.github.io') || new URLSearchParams(location.search).get('mode')==='preview';
  const previewStorageKey = 'complexbar-issue6-preview:'+location.pathname.replace(/[^/]+$/, '');
  const ownerStorageKey='complexbar-issue6-owner-keys'+(isStaticPreview?':preview':'');
  const previewURL = 'http://127.0.0.1:59644/mockup-issue6.html#wish';
  const cardBackgrounds = {
    ribbon:'assets/issue6/postcards/new-year-parcel.webp',
    night:'assets/issue6/postcards/snowy-evening.webp',
    paper:'assets/issue6/postcards/glass-ornaments.webp'
  };
  const cardImageCache = new Map();
  function cardImage(style) {
    if(!cardImageCache.has(style)){
      const promise=(async()=>{const image=new Image();image.src=cardBackgrounds[style];await image.decode();return image;})();
      cardImageCache.set(style,promise);promise.catch(()=>cardImageCache.delete(style));
    }
    return cardImageCache.get(style);
  }
  const positions = [[50,25],[42,38],[58,38],[34,51],[50,51],[66,51],[28,64],[43,64],[58,64],[73,64],[22,79],[36,79],[50,79],[64,79],[78,79]];
  let items = [], page = 0, selected = null, svgIndex = 0, lastWrite = 0, loading = false;
  const compose = $('thanks-compose'), read = $('thanks-read'), form = $('thanks-form');
  const treeView=window.DigestTreeView?.mount({scene:$('thanks-scene'),ornaments:$('thanks-ornaments')});
  const pageSize=treeView?.capacity||positions.length;
  let requestId = newRequestId(), draft = null, readStage = 'read';
  let editing=null,publishedWasEdit=false,pendingDelete=null;
  let owners={};
  try{const saved=JSON.parse(localStorage.getItem(ownerStorageKey)||'{}');if(saved&&typeof saved==='object'&&!Array.isArray(saved))owners=saved;}catch{}
  function ownerKey(item){const key=owners[String(item.id)];return typeof key==='string'&&/^[a-zA-Z0-9-]{20,80}$/.test(key)?key:null;}
  function saveOwner(id,key){owners[String(id)]=key;try{localStorage.setItem(ownerStorageKey,JSON.stringify(owners));return true;}catch{return false;}}
  function forgetOwner(id){delete owners[String(id)];try{localStorage.setItem(ownerStorageKey,JSON.stringify(owners));}catch{}}
  let previewTimer;
  const cardVersions = new WeakMap();
  function newRequestId() { return globalThis.crypto?.randomUUID?.() || `thanks-${Date.now()}-${Math.random().toString(36).slice(2,14)}`; }
  function ornamentSVG(color,pattern,shape='round') {
    const tone=['red','gold','burgundy','ivory','silver','copper'].includes(color)?color:'red';
    const kind=['round','drop','lantern'].includes(shape)?shape:'round';
    const motif=['snowflake','stripes','stars','dots','diamonds','waves','branches','plain'].includes(pattern)?pattern:'snowflake';
    const id=`thanks-orb-${++svgIndex}`,base=`assets/issue6/ornaments/${kind}-${tone}.webp`;
    const image=`<image href="${base}" width="100" height="120"/>`;
    let decoration='';
    if(motif!=='plain'){
      const [x,y,width,height]=kind==='round'?[23,45,54,54]:kind==='drop'?[33,40,34,48]:[32,43,36,43];
      const tint=['gold','ivory','silver','copper'].includes(tone);
      decoration=`<defs><mask id="${id}-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="120" style="mask-type:alpha">${image}</mask>${tint?`<filter id="${id}-ink" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 .41 0 0 0 0 .086 0 0 0 0 .13 0 0 0 1 0"/></filter>`:''}</defs><g mask="url(#${id}-mask)"><image href="assets/issue6/ornaments/motif-${motif}.webp" x="${x}" y="${y}" width="${width}" height="${height}"${tint?` filter="url(#${id}-ink)"`:''}/></g>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120" data-shape="${kind}" data-color="${tone}" data-pattern="${motif}" aria-hidden="true">${image}${decoration}</svg>`;
  }
  function live(message,error=false) { $('thanks-live').textContent=message; $('thanks-live').classList.toggle('is-error',error); }
  function validItem(x) {return x&&Number.isSafeInteger(x.id)&&typeof x.recipient==='string'&&typeof x.sender==='string'&&typeof x.message==='string';}
  function readPreviewItems() {
    const saved=JSON.parse(localStorage.getItem(previewStorageKey)||'[]');
    const valid=Array.isArray(saved)?saved.filter(validItem):[];
    valid.forEach(item=>{if(typeof item.request_id==='string'&&!ownerKey(item))saveOwner(item.id,item.request_id);});return valid;
  }
  function createPreviewItem(data) {
    try {
      const saved=readPreviewItems(),previous=saved.find(item=>item.request_id===data.request_id);
      if(previous)return previous;
      const ornament={...data,id:saved.reduce((n,item)=>Math.max(n,item.id),0)+1,created_at:new Date().toISOString()};
      localStorage.setItem(previewStorageKey,JSON.stringify([...saved,ornament]));
      return ornament;
    }catch{throw new Error('Не удалось повесить шар. Текст остался в форме.');}
  }
  function render(newId) {
    const totalPages=Math.max(1,Math.ceil(items.length/pageSize));page=Math.max(0,Math.min(page,totalPages-1));
    const container=treeView?.container||$('thanks-ornaments');container.replaceChildren();
    items.slice(page*pageSize,(page+1)*pageSize).forEach((item,i)=>{
      const button=document.createElement('button');button.type='button';button.className='thanks-ornament'+(item.id===newId?' is-new':'');
      const position=positions[i%positions.length];button.style.setProperty('--x',position[0]+'%');button.style.setProperty('--y',position[1]+'%');
      button.setAttribute('aria-label',`Прочитать благодарность: ${item.recipient}. Подпись: ${signature(item)}`);
      button.title=`${item.recipient} · ${signature(item)}`;button.dataset.ornamentId=String(item.id);
      button.innerHTML=ornamentSVG(item.color,item.pattern,item.shape);button.addEventListener('click',()=>showCard(item));container.append(button);
    });
    const n=items.length,tail=n%100;
    const word=tail>=11&&tail<=14?'благодарностей':n%10===1?'благодарность':n%10>=2&&n%10<=4?'благодарности':'благодарностей';
    $('thanks-count').textContent=n?`${n} ${word} на ёлке`:'Первый шар — ваш';
    $('thanks-hint').textContent=n?'Нажмите на шар, чтобы прочитать послание.':'Кому скажем спасибо в этом году?';
    $('thanks-pages').hidden=totalPages===1;$('thanks-page-label').textContent=`${page+1} / ${totalPages}`;
    treeView?.refresh(newId);
    renderMine();
  }
  function renderMine(){
    const list=$('thanks-mine-list'),mine=items.filter(ownerKey);if(!list)return;
    $('thanks-mine-open').textContent=mine.length?'Мои послания · '+mine.length:'Мои послания';
    list.replaceChildren();$('thanks-mine-empty').hidden=mine.length>0;
    mine.forEach(item=>{
      const row=document.createElement('li'),heading=document.createElement('h4'),message=document.createElement('p'),signed=document.createElement('p'),actions=document.createElement('div');
      heading.textContent=item.recipient;message.textContent=item.message;signed.textContent=signature(item);signed.className='thanks-mine-signature';actions.className='thanks-mine-actions';
      const edit=document.createElement('button');edit.type='button';edit.textContent='Редактировать';edit.addEventListener('click',()=>editOwn(item));
      const remove=document.createElement('button');remove.type='button';remove.textContent='Удалить';remove.addEventListener('click',()=>{
        pendingDelete=item;$('thanks-delete-recipient').textContent=item.recipient;$('thanks-delete-status').textContent='';$('thanks-delete-dialog').showModal();
      });
      actions.append(edit,remove);row.append(heading,message,signed,actions);list.append(row);
    });
  }
  function editOwn(item){
    const key=ownerKey(item);if(!key)return;
    editing={id:item.id,key};requestId=key;draft=null;$('thanks-mine-dialog').close();
    form.elements.recipient.value=item.recipient;form.elements.message.value=item.message;form.elements.signature.value=signature(item);
    ['color','pattern','shape','card_style'].forEach(name=>{if(item[name])form.elements[name].value=item[name];});
    $('thanks-message-count').textContent=item.message.length+' / 280';$('thanks-form-status').textContent='';
    form.querySelectorAll('[aria-invalid]').forEach(field=>field.removeAttribute('aria-invalid'));openCompose();
  }
  async function request(url,options={}) {
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);
    try {
      const response=await fetch(url,{...options,signal:controller.signal,credentials:'same-origin',cache:'no-store'});
      let body;try{body=await response.json();}catch{throw new Error('Ёлка пока недоступна. Попробуйте чуть позже.');}
      if(!response.ok)throw new Error(body.error||'Не получилось сохранить шар. Попробуйте ещё раз.');
      return body;
    } catch(error) {
      if(error.name==='AbortError'||error instanceof TypeError)throw new Error('Не удалось связаться с ёлкой. Текст сохранён в форме — попробуйте ещё раз.');
      throw error;
    } finally {clearTimeout(timeout);}
  }
  async function load() {
    if(isFilePreview){
      $('thanks-count').textContent='Ёлка благодарностей';
      $('thanks-hint').textContent='Откройте выпуск по ссылке, чтобы повесить шар.';
      previewHelp($('thanks-live'));return;
    }
    if(isStaticPreview){
      try{items=readPreviewItems();render();live('');}
      catch{render();live('Не удалось загрузить сохранённые шары.',true);}
      return;
    }
    if(loading)return;loading=true;const started=Date.now();
    try {
      const body=await request(API);
      if(!Array.isArray(body.ornaments))throw new Error('Не удалось загрузить ёлку.');
      if(started<lastWrite)return;
      const next=body.ornaments.filter(validItem);
      if(JSON.stringify(next)!==JSON.stringify(items)){items=next;render();}
      else if(!(treeView?.container||$('thanks-ornaments')).querySelector('.thanks-ornament'))render();
      live('');
    } catch(error) {if(!items.length){$('thanks-count').textContent='Ёлка пока недоступна';$('thanks-hint').textContent='Попробуйте обновить страницу чуть позже.';}live(error.message,true);}
    finally{loading=false;}
  }
  function design() {return {color:form.elements.color.value,pattern:form.elements.pattern.value,shape:form.elements.shape.value,card_style:form.elements.card_style.value};}
  function signature(item) {return item.signature?.trim()||item.sender;}
  function updateCardPreview() {
    clearTimeout(previewTimer);
    previewTimer=setTimeout(()=>paintCard($('thanks-card-preview'),{
      ...design(),recipient:form.elements.recipient.value.trim()||'Коллеге, команде или просто близкому человеку',
      sender:'Обнимаю, Имя',
      message:form.elements.message.value.trim()||'Здесь появится ваше послание.',
      signature:form.elements.signature.value.trim()
    }),100);
  }
  function updatePreview() {const d=design();$('thanks-preview').innerHTML=ornamentSVG(d.color,d.pattern,d.shape);updateCardPreview();}
  function previewHelp(target) {
    const link=document.createElement('a');link.href=previewURL;link.target='_blank';link.rel='noopener';link.textContent='Открыть выпуск';
    target.classList.remove('is-error');
    target.replaceChildren('Чтобы повесить шар, откройте выпуск по ссылке. ',link,'.');
  }
  function openCompose() {
    if(read.open)read.close();
    $('thanks-compose-title').textContent=editing?'Редактировать послание':'Ваше послание';
    if(!compose.open)compose.showModal();updatePreview();
    if(isFilePreview)previewHelp($('thanks-form-status'));
  }
  function startAnother() {
    editing=null;draft=null;requestId=newRequestId();form.reset();
    $('thanks-form-status').textContent='';$('thanks-message-count').textContent='0 / 280';
    form.querySelectorAll('[aria-invalid]').forEach(field=>field.removeAttribute('aria-invalid'));
    openCompose();
  }
  function editDraft() {
    if(readStage!=='confirm'||!draft)return;
    openCompose();
  }
  function showCard(item,stage='read') {
    if(stage!==readStage)$('thanks-style-options').open=false;
    selected=item;readStage=stage;
    const confirming=stage==='confirm';
    $('thanks-read-title').textContent=confirming?(editing?'Проверьте изменения':'Проверьте послание'):stage==='published'?(publishedWasEdit?'Изменения сохранены':'Шар на ёлке!'):'Послание';
    $('thanks-confirm').textContent=editing?'Сохранить изменения':'Повесить шар';
    $('thanks-confirm-actions').hidden=!confirming;
    $('thanks-published-actions').hidden=confirming;
    $('thanks-style-options').hidden=stage!=='read';
    $('thanks-postcard').hidden=stage==='published';
    $('thanks-published-summary').hidden=stage!=='published';
    if(stage==='published')$('thanks-published-ornament').innerHTML=ornamentSVG(item.color,item.pattern,item.shape);
    if(stage==='published')$('thanks-published-summary').querySelector('p').textContent=publishedWasEdit?'Ваше послание на ёлке обновлено.':'Ваше послание появилось на ёлке.';
    const style=['ribbon','night','paper'].includes(item.card_style)?item.card_style:'ribbon';
    document.querySelectorAll('[name="read_card_style"]').forEach(input=>{input.checked=input.value===style;});
    $('thanks-card-to').textContent=item.recipient;$('thanks-card-message').textContent=item.message;
    $('thanks-card-from').textContent=signature(item);$('thanks-download-status').textContent='';
    $('thanks-download-status').classList.remove('is-error');
    paintCard($('thanks-card-art'),item);
    if(!read.open)read.showModal();
    if(stage==='published')read.scrollTop=0;
  }
  $('thanks-read-styles').addEventListener('change',event=>{
    if(selected&&event.target.name==='read_card_style')showCard({...selected,card_style:event.target.value},readStage);
  });
  document.querySelectorAll('.thanks-dialog').forEach(dialog=>{
    dialog.querySelector('[data-close-dialog]').addEventListener('click',()=>dialog.close());
    dialog.addEventListener('click',event=>{const b=dialog.getBoundingClientRect();if(event.target===dialog&&(event.clientX<b.left||event.clientX>b.right||event.clientY<b.top||event.clientY>b.bottom))dialog.close();});
  });
  $('thanks-open').addEventListener('click',()=>{if(editing)startAnother();else openCompose();});
  $('thanks-mine-open').addEventListener('click',()=>{renderMine();$('thanks-mine-dialog').showModal();});
  $('thanks-delete-cancel').addEventListener('click',()=>$('thanks-delete-dialog').close());
  $('thanks-delete-confirm').addEventListener('click',async()=>{
    if(!pendingDelete||!ownerKey(pendingDelete))return;
    const button=$('thanks-delete-confirm'),item=pendingDelete;button.disabled=true;$('thanks-delete-status').textContent='';
    try{
      if(isStaticPreview){const kept=readPreviewItems().filter(x=>x.id!==item.id);localStorage.setItem(previewStorageKey,JSON.stringify(kept));}
      else await request(API+'/'+item.id,{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({request_id:ownerKey(item)})});
      lastWrite=Date.now();items=items.filter(x=>x.id!==item.id);forgetOwner(item.id);render();pendingDelete=null;$('thanks-delete-dialog').close();
    }catch(error){$('thanks-delete-status').textContent=error.message;}finally{button.disabled=false;}
  });
  $('thanks-another').addEventListener('click',startAnother);
  $('thanks-edit').addEventListener('click',editDraft);
  $('thanks-exit').addEventListener('click',()=>read.close());
  $('thanks-page-prev').addEventListener('click',()=>{page--;if(page<0)page=Math.ceil(items.length/pageSize)-1;render();});
  $('thanks-page-next').addEventListener('click',()=>{page=(page+1)%Math.ceil(items.length/pageSize);render();});
  form.addEventListener('change',updatePreview);
  $('thanks-message').addEventListener('input',()=>{$('thanks-message-count').textContent=`${$('thanks-message').value.length} / 280`;});
  form.addEventListener('input',event=>{event.target.removeAttribute('aria-invalid');$('thanks-form-status').textContent='';updateCardPreview();});
  form.addEventListener('submit',async event=>{
    event.preventDefault();const status=$('thanks-form-status');status.classList.remove('is-error');status.textContent='';
    if(isFilePreview){previewHelp(status);return;}
    const recipient=$('thanks-recipient').value.trim(),signed=$('thanks-signature').value.trim(),message=$('thanks-message').value.trim();
    const missing=!recipient?'thanks-recipient':message.length<3?'thanks-message':!signed?'thanks-signature':null;
    if(missing){status.textContent=missing==='thanks-message'?'Напишите пару слов благодарности.':missing==='thanks-recipient'?'Напишите, кому адресован шар.':'Добавьте подпись к посланию.';status.classList.add('is-error');$(missing).setAttribute('aria-invalid','true');$(missing).focus();return;}
    draft={request_id:requestId,recipient,sender:Array.from(signed).slice(0,60).join(''),message,signature:signed,...design()};
    compose.close();showCard(draft,'confirm');
  });
  $('thanks-confirm').addEventListener('click',async()=>{
    const submit=$('thanks-confirm'),edit=$('thanks-edit'),status=$('thanks-download-status');
    if(!draft||readStage!=='confirm'||submit.disabled)return;
    submit.disabled=true;edit.disabled=true;submit.textContent=editing?'Сохраняем…':'Вешаем шар…';status.textContent='';status.classList.remove('is-error');
    try {
      let ornament;
      if(isStaticPreview&&editing){const saved=readPreviewItems();ornament={...saved.find(x=>x.id===editing.id),...draft};localStorage.setItem(previewStorageKey,JSON.stringify(saved.map(x=>x.id===editing.id?ornament:x)));}
      else if(isStaticPreview)ornament=createPreviewItem(draft);
      else ornament=(await request(editing?API+'/'+editing.id:API,{method:editing?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(draft)})).ornament;
      const remembered=saveOwner(ornament.id,draft.request_id);publishedWasEdit=Boolean(editing);
      lastWrite=Date.now();items=[...items.filter(x=>x.id!==ornament.id),ornament].sort((a,b)=>a.id-b.id);
      page=Math.floor(items.findIndex(x=>x.id===ornament.id)/pageSize);render(ornament.id);
      editing=null;draft=null;form.reset();requestId=newRequestId();$('thanks-message-count').textContent='0 / 280';updatePreview();
      live('Готово! Ваш шар на ёлке.');showCard(ornament,'published');
      if(!remembered){status.textContent='Шар на ёлке. Браузер не разрешил сохранить доступ к редактированию.';status.classList.add('is-error');}
      $('thanks-save').focus({preventScroll:true});
    } catch(error){status.textContent=error.message;status.classList.add('is-error');}
    finally{submit.disabled=false;edit.disabled=false;submit.textContent=editing?'Сохранить изменения':'Повесить шар';}
  });
  // PNG export is rendered locally. The message is never sent to an image service.
  function wrap(ctx,text,width) {
    const result=[];let line='';
    for(const word of text.split(/\s+/)) {
      if(ctx.measureText(word).width>width){if(line){result.push(line);line='';}for(const letter of Array.from(word)){if(line&&ctx.measureText(line+letter).width>width){result.push(line);line=letter;}else line+=letter;}continue;}
      const candidate=line?line+' '+word:word;if(line&&ctx.measureText(candidate).width>width){result.push(line);line=word;}else line=candidate;
    }
    if(line)result.push(line);return result;
  }
  function fit(ctx,text,width,height,start,min=26,weight=500,family='Montserrat, sans-serif') {
    for(let size=start;size>=min;size-=2){ctx.font=`${weight} ${size}px ${family}`;const lines=wrap(ctx,text,width),leading=size*1.4;if(lines.length*leading<=height)return {lines,size,leading};}
    throw new Error('Не удалось разместить текст на открытке.');
  }
  function drawLines(ctx,layout,x,y,align='center') {ctx.textAlign=align;ctx.textBaseline='top';for(const line of layout.lines){ctx.fillText(line,x,y);y+=layout.leading;}return y;}
  async function postcardCanvas(item) {
    const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1440;const ctx=canvas.getContext('2d');
    const style=Object.hasOwn(cardBackgrounds,item.card_style)?item.card_style:'ribbon';
    canvas.dataset.cardStyle=style;
    const background=await cardImage(style);
    ctx.drawImage(background,0,0,1080,1440);
    const layouts={
      ribbon:{x:130,width:820,heading:435,recipient:540,recipientHeight:150,message:745,messageEnd:1140,signature:1220,align:'left'},
      night:{x:540,width:820,heading:300,recipient:430,recipientHeight:150,message:640,messageEnd:985,signature:1030,align:'center'},
      paper:{x:150,width:780,heading:540,recipient:640,recipientHeight:150,message:840,messageEnd:1190,signature:1250,align:'left'}
    };
    const l=layouts[style];ctx.fillStyle=style==='night'?'#fff0d6':'#581725';ctx.textAlign=l.align;ctx.textBaseline='top';ctx.font='italic 72px Georgia, serif';ctx.fillText('Спасибо',l.x,l.heading);
    let layout=fit(ctx,item.recipient,l.width,l.recipientHeight,56,30,500,'Georgia, serif');
    const recipientEnd=drawLines(ctx,layout,l.x,l.recipient,l.align);
    const messageTop=Math.max(l.message,recipientEnd+35);
    layout=fit(ctx,item.message,l.width,l.messageEnd-messageTop,40,22,400);
    drawLines(ctx,layout,l.x,messageTop,l.align);
    layout=fit(ctx,signature(item),l.width,110,34,18,'italic','Georgia, serif');drawLines(ctx,layout,l.x,l.signature,l.align);
    return canvas;
  }
  async function paintCard(target,item) {
    const version=(cardVersions.get(target)||0)+1;cardVersions.set(target,version);target.setAttribute('aria-busy','true');
    try {const canvas=await postcardCanvas(item);if(cardVersions.get(target)===version)target.replaceChildren(canvas);}
    catch(error){if(cardVersions.get(target)===version)target.textContent=error.message;}
    finally{if(cardVersions.get(target)===version)target.removeAttribute('aria-busy');}
  }
  async function exportCard(item) {
    await Promise.race([document.fonts.ready,new Promise(resolve=>setTimeout(resolve,3000))]);
    const canvas=await postcardCanvas(item);
    const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Не удалось сохранить открытку.')),'image/png'));
    return blob;
  }
  $('thanks-save').addEventListener('click',async()=>{
    if(!selected)return;const button=$('thanks-save'),status=$('thanks-download-status');button.disabled=true;status.textContent='Готовим открытку…';
    try {
      const blob=await exportCard(selected),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Спасибо-'+selected.recipient.replace(/[^\p{L}\p{N}-]+/gu,'-').slice(0,45)+'.png';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);
      status.textContent='Открытка сохранена.';
    } catch(error){status.textContent=error.message||'Не удалось сохранить открытку. Попробуйте ещё раз.';}
    finally{button.disabled=false;}
  });
  updatePreview();load();
  document.fonts.ready.then(()=>{updateCardPreview();if(selected)paintCard($('thanks-card-art'),selected);});
  if(isFilePreview)return;
  const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))load();});observer.observe($('gratitude-tree'));
  setInterval(()=>{if(!document.hidden)load();},15000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)load();});
})();
