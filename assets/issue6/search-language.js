(function(root){
  'use strict';
  const Stemmer=typeof module==='object'&&module.exports?require('./vendor/snowball/russian-stemmer.js'):root.DigestRussianStemmer;
  const stemmer=Stemmer?new Stemmer():null;
  const cache=new Map();
  const normalize=text=>String(text).replace(/\s+/g,' ').trim().toLocaleLowerCase('ru').replace(/ё/g,'е');
  // Additional case endings preserve proper-name stems that a general stemmer
  // can split differently: Сергей / Сергея, Дмитрий / Дмитрием, Солтан / Солтаном.
  const endings=['иями','ями','ами','ией','ием','иям','ыми','ими','ого','его','ому','ему','ия','ии','ию','ья','ью','ье','ая','яя','ое','ее','ые','ие','ый','ий','ой','ей','ую','юю','ою','ею','ых','их','ым','им','ом','ем','ах','ях','ов','ев','ам','ям','а','я','ы','и','е','у','ю','о','ь','й'];
  // Keep the issue's given names in their own paradigms: a general stemmer
  // otherwise conflates Мария with the restaurant name Марио.
  const givenNames=new Map();
  const female=['алена','ольга','екатерина','юлия','мария','елена','татьяна','карина','дарья','виктория'];
  const male=['дмитрий','алексей','сергей','владимир','евгений','роман','антон','денис','николай'];
  for(const name of [...female,...male]){
    let forms=[name];
    if(female.includes(name)){
      const base=name.slice(0,-1);
      forms.push(...(name.endsWith('а')?[base+(/[гкхжчшщ]$/.test(base)?'и':'ы'),base+'е',base+'у',base+'ой',base+'ою']:[base+'и',base+(name.endsWith('ия')?'и':'е'),base+'ю',base+'ей',base+'ею']));
    }else if(name.endsWith('й')){
      const base=name.slice(0,-1);
      forms.push(base+'я',base+'ю',base+'ем',base+(name.endsWith('ий')?'и':'е'));
    }else forms.push(name+'а',name+'у',name+'ом',name+'е');
    forms.forEach(form=>givenNames.set(form,'@name:'+name));
  }
  const irregular=new Map();
  [
    ['день','дня','дню','днем','дне','дни','дней','дням','днями','днях'],
    ['павел','павла','павлу','павлом','павле'],
    ['петр','петра','петру','петром','петре'],
    ['лев','льва','льву','львом','льве']
  ].forEach(forms=>forms.forEach(form=>irregular.set(form,forms[0])));
  function keys(value){
    if(cache.has(value))return cache.get(value);
    const forms=new Set([value]);
    if(givenNames.has(value)){
      forms.add(givenNames.get(value));cache.set(value,forms);return forms;
    }
    if(/^[а-я]{3,}$/.test(value)){
      if(irregular.has(value))forms.add('@'+irregular.get(value));
      if(stemmer){const stem=stemmer.stemWord(value);if(stem.length>=2)forms.add(stem);}
      for(const ending of endings){
        if(value.endsWith(ending)&&value.length-ending.length>=3)forms.add(value.slice(0,-ending.length));
      }
    }
    cache.set(value,forms);return forms;
  }
  function index(text){
    const words=[];
    for(const match of String(text).matchAll(/[\p{L}\p{N}]+/gu)){
      const value=normalize(match[0]);
      words.push({value,keys:keys(value),start:match.index,end:match.index+match[0].length});
    }
    return {normalized:normalize(text),words};
  }
  function query(text){
    const unique=new Map();
    for(const word of index(text).words)if(word.value.length>=2)unique.set(word.value,word);
    return [...unique.values()];
  }
  function matchesWord(word,term){
    if(word.value.includes(term.value))return true;
    for(const key of term.keys)if(word.keys.has(key))return true;
    return false;
  }
  const has=(document,term)=>document.words.some(word=>matchesWord(word,term));
  const hasAll=(document,terms)=>terms.length>0&&terms.every(term=>has(document,term));
  const hasAny=(document,terms)=>terms.some(term=>has(document,term));
  const count=(document,terms)=>terms.filter(term=>has(document,term)).length;
  function ranges(text,terms){
    return index(text).words.filter(word=>terms.some(term=>matchesWord(word,term))).map(word=>({start:word.start,end:word.end}));
  }
  const api={normalize,index,query,hasAll,hasAny,count,ranges};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.DigestSearchLanguage=api;
})(typeof globalThis!=='undefined'?globalThis:this);
