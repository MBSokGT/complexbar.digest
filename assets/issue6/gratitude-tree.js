(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  if (!$('gratitude-tree')) return;
  const API = '/api/gratitude-tree/ornaments';
  const isFilePreview = location.protocol === 'file:';
  const isStaticPreview = location.hostname.endsWith('.github.io') || new URLSearchParams(location.search).get('mode')==='preview';
  const previewStorageKey = 'complexbar-issue6-preview:'+location.pathname.replace(/[^/]+$/, '');
  const ownershipStorageKey = 'complexbar-issue6-own:'+location.pathname.replace(/[^/]+$/, '')+(isStaticPreview?':preview':':shared');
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
  const submitLabel=isStaticPreview?'Создать открытку':'Отправить';
  $('thanks-submit').textContent=submitLabel;
  if(isStaticPreview){
    $('thanks-compose-title').textContent='Ваша открытка';
    $('thanks-intro').textContent='Выберите игрушку, напишите послание и сохраните открытку, чтобы отправить её коллеге, команде или просто близкому человеку.';
    document.querySelector('.thanks-consent').textContent='Послание сохранится только в этом браузере.';
  }
  let requestId = newRequestId();
  let editingId = null, ownRequests = {};
  try {const saved=JSON.parse(localStorage.getItem(ownershipStorageKey)||'{}');if(saved&&typeof saved==='object'&&!Array.isArray(saved))ownRequests=saved;}catch{}
  function rememberOwner(id,key) {
    ownRequests[id]=key;
    try {localStorage.setItem(ownershipStorageKey,JSON.stringify(ownRequests));}catch{}
  }
  function ownKey(item) {
    const key=ownRequests[item.id]||(isStaticPreview?item.request_id:null);
    return typeof key==='string'&&/^[a-zA-Z0-9-]{20,80}$/.test(key)?key:null;
  }
  function currentSubmitLabel() {return editingId===null?submitLabel:'Сохранить изменения';}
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
    return Array.isArray(saved)?saved.filter(validItem):[];
  }
  function createPreviewItem(data) {
    try {
      const saved=readPreviewItems(),previous=saved.find(item=>item.request_id===data.request_id);
      if(previous)return previous;
      const ornament={...data,id:saved.reduce((n,item)=>Math.max(n,item.id),0)+1,created_at:new Date().toISOString()};
      localStorage.setItem(previewStorageKey,JSON.stringify([...saved,ornament]));
      return ornament;
    }catch{throw new Error('Не удалось сохранить открытку в этом браузере. Текст остался в форме.');}
  }
  function updatePreviewItem(id,data) {
    try {
      const saved=readPreviewItems(),index=saved.findIndex(item=>item.id===id&&item.request_id===data.request_id);
      if(index<0)throw new Error();
      const ornament={...saved[index],...data};saved[index]=ornament;
      localStorage.setItem(previewStorageKey,JSON.stringify(saved));return ornament;
    }catch{throw new Error('Не удалось сохранить изменения. Текст остался в форме.');}
  }
  function render(newId) {
    const totalPages=Math.max(1,Math.ceil(items.length/positions.length));page=Math.max(0,Math.min(page,totalPages-1));
    const container=$('thanks-ornaments');container.replaceChildren();
    items.slice(page*positions.length,(page+1)*positions.length).forEach((item,i)=>{
      const button=document.createElement('button');button.type='button';button.className='thanks-ornament'+(item.id===newId?' is-new':'');
      button.style.setProperty('--x',positions[i][0]+'%');button.style.setProperty('--y',positions[i][1]+'%');
      button.setAttribute('aria-label',`Прочитать благодарность: ${item.recipient}. Подпись: ${signature(item)}`);
      button.title=`${item.recipient} · ${signature(item)}`;button.dataset.ornamentId=String(item.id);
      button.innerHTML=ornamentSVG(item.color,item.pattern,item.shape);button.addEventListener('click',()=>showCard(item));container.append(button);
    });
    const n=items.length,tail=n%100;
    const word=tail>=11&&tail<=14?'благодарностей':n%10===1?'благодарность':n%10>=2&&n%10<=4?'благодарности':'благодарностей';
    $('thanks-count').textContent=n?`${n} ${word} на ёлке`:'Первый шар — ваш';
    $('thanks-hint').textContent=n?'Нажмите на шар, чтобы прочитать послание.':'Кому скажем спасибо в этом году?';
    $('thanks-pages').hidden=totalPages===1;$('thanks-page-label').textContent=`${page+1} / ${totalPages}`;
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
      $('thanks-count').textContent='Открыт макет из папки';
      $('thanks-hint').textContent='Послания доступны в рабочем предпросмотре.';
      previewHelp($('thanks-live'));return;
    }
    if(isStaticPreview){
      try{items=readPreviewItems();render();live('');}
      catch{render();live('Браузер не разрешил загрузить сохранённые открытки.',true);}
      return;
    }
    if(loading)return;loading=true;const started=Date.now();
    try {
      const body=await request(API);
      if(!Array.isArray(body.ornaments))throw new Error('Не удалось загрузить ёлку.');
      if(started<lastWrite)return;
      const next=body.ornaments.filter(validItem);
      if(JSON.stringify(next)!==JSON.stringify(items)){items=next;render();}
      else if(!$('thanks-ornaments').children.length)render();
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
    const link=document.createElement('a');link.href=previewURL;link.target='_blank';link.rel='noopener';link.textContent='Открыть предпросмотр ёлки';
    target.classList.remove('is-error');
    target.replaceChildren('Сейчас открыт файл макета. Для отправки посланий откройте рабочий предпросмотр. ',link,'. Если он не открывается, запустите «Открыть выпуск 6.command» в папке проекта.');
  }
  function openCompose() {
    if(read.open)read.close();
    if(!compose.open)compose.showModal();updatePreview();
    if(isFilePreview)previewHelp($('thanks-form-status'));
  }
  function startAnother() {
    editingId=null;requestId=newRequestId();form.reset();
    $('thanks-compose-title').textContent=isStaticPreview?'Ваша открытка':'Ваше спасибо';
    $('thanks-submit').textContent=submitLabel;$('thanks-form-status').textContent='';
    $('thanks-message-count').textContent='0 / 280';
    form.querySelectorAll('[aria-invalid]').forEach(field=>field.removeAttribute('aria-invalid'));
    openCompose();
  }
  function editSelected() {
    if(!selected)return;
    const key=ownKey(selected);if(!key)return;
    editingId=selected.id;requestId=key;
    for(const field of ['recipient','message','color','pattern','shape','card_style']) {
      const fallback={shape:'round',card_style:'ribbon'};
      form.elements[field].value=selected[field]||fallback[field]||'';
    }
    form.elements.signature.value=signature(selected);
    $('thanks-compose-title').textContent='Исправить послание';
    $('thanks-submit').textContent=currentSubmitLabel();$('thanks-form-status').textContent='';
    $('thanks-message-count').textContent=`${form.elements.message.value.length} / 280`;
    openCompose();
  }
  function showCard(item) {
    selected=item;
    $('thanks-read-title').textContent='Послание';
    const style=['ribbon','night','paper'].includes(item.card_style)?item.card_style:'ribbon';
    document.querySelectorAll('[name="read_card_style"]').forEach(input=>{input.checked=input.value===style;});
    $('thanks-card-to').textContent=item.recipient;$('thanks-card-message').textContent=item.message;
    $('thanks-card-from').textContent=signature(item);$('thanks-download-status').textContent='';
    $('thanks-edit').hidden=!ownKey(item);
    paintCard($('thanks-card-art'),item);
    if(!read.open)read.showModal();
  }
  $('thanks-read-styles').addEventListener('change',event=>{
    if(selected&&event.target.name==='read_card_style')showCard({...selected,card_style:event.target.value});
  });
  document.querySelectorAll('.thanks-dialog').forEach(dialog=>{
    dialog.querySelector('[data-close-dialog]').addEventListener('click',()=>dialog.close());
    dialog.addEventListener('click',event=>{const b=dialog.getBoundingClientRect();if(event.target===dialog&&(event.clientX<b.left||event.clientX>b.right||event.clientY<b.top||event.clientY>b.bottom))dialog.close();});
  });
  $('thanks-open').addEventListener('click',openCompose);
  $('thanks-another').addEventListener('click',startAnother);
  $('thanks-edit').addEventListener('click',editSelected);
  $('thanks-page-prev').addEventListener('click',()=>{page--;if(page<0)page=Math.ceil(items.length/positions.length)-1;render();});
  $('thanks-page-next').addEventListener('click',()=>{page=(page+1)%Math.ceil(items.length/positions.length);render();});
  form.addEventListener('change',updatePreview);
  $('thanks-message').addEventListener('input',()=>{$('thanks-message-count').textContent=`${$('thanks-message').value.length} / 280`;});
  form.addEventListener('input',event=>{event.target.removeAttribute('aria-invalid');$('thanks-form-status').textContent='';updateCardPreview();});
  form.addEventListener('submit',async event=>{
    event.preventDefault();const status=$('thanks-form-status');status.classList.remove('is-error');status.textContent='';
    if(isFilePreview){previewHelp(status);return;}
    const recipient=$('thanks-recipient').value.trim(),signed=$('thanks-signature').value.trim(),message=$('thanks-message').value.trim();
    const missing=!recipient?'thanks-recipient':message.length<3?'thanks-message':!signed?'thanks-signature':null;
    if(missing){status.textContent=missing==='thanks-message'?'Напишите пару слов благодарности.':missing==='thanks-recipient'?'Напишите, кому адресован шар.':'Добавьте подпись к посланию.';status.classList.add('is-error');$(missing).setAttribute('aria-invalid','true');$(missing).focus();return;}
    const submit=$('thanks-submit');if(submit.disabled)return;submit.disabled=true;submit.textContent=editingId!==null?'Сохраняем…':isStaticPreview?'Создаём…':'Отправляем…';
    try {
      // Совместимость с действующим API: полная подпись хранится отдельно от старого поля sender.
      const data={request_id:requestId,recipient,sender:Array.from(signed).slice(0,60).join(''),message,signature:signed,...design()};
      const wasEditing=editingId!==null;
      const ornament=isStaticPreview?(wasEditing?updatePreviewItem(editingId,data):createPreviewItem(data)):(await request(wasEditing?`${API}/${editingId}`:API,{method:wasEditing?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})).ornament;
      rememberOwner(ornament.id,data.request_id);
      lastWrite=Date.now();items=[...items.filter(x=>x.id!==ornament.id),ornament].sort((a,b)=>a.id-b.id);page=Math.floor(items.findIndex(x=>x.id===ornament.id)/positions.length);render(ornament.id);
      compose.close();form.reset();editingId=null;requestId=newRequestId();$('thanks-message-count').textContent='0 / 280';updatePreview();
      $('thanks-compose-title').textContent=isStaticPreview?'Ваша открытка':'Ваше спасибо';
      live(wasEditing?'Изменения сохранены.':isStaticPreview?'Открытка готова. Шар сохранён только в этом браузере.':'Готово! Ваш шар на ёлке.');showCard(ornament);
    } catch(error){status.textContent=error.message;status.classList.add('is-error');}
    finally{submit.disabled=false;submit.textContent=currentSubmitLabel();}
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
