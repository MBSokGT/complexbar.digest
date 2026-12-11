const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const language=require('../assets/issue6/search-language.js');
const finds=(query,text)=>language.hasAll(language.index(text),language.query(query));

test('finds Russian names across cases in both directions',()=>{
  for(const [name,form] of [
    ['Карина','Карине'],['Карина','Кариной'],['Корчагина Карина','Корчагиной Карине'],
    ['Юлия','Юлии'],['Мария','Марии'],['Дмитрий','Дмитрием'],['Алексей','Алексеем'],
    ['Сергей','Сергея'],['Николай','Николаю'],['Алёна','Алене'],['Елена Солтан','Еленой Солтан'],
    ['Родионова','Родионовой'],['Павел','Павлом'],['Пётр','Петру']
  ]){
    assert.ok(finds(name,form),`${name} → ${form}`);
    assert.ok(finds(form,name),`${form} → ${name}`);
  }
});

test('matches inflected nouns and compound restaurant/product queries',()=>{
  assert.ok(finds('поставка','Поставками занимаются коллеги.'));
  assert.ok(finds('ресторан','Оснащение ресторанов'));
  assert.ok(finds('день рождения','Для дня рождения Яндекс-Лавки'));
  assert.ok(finds('Яндекс Лавка','В Яндекс-Лавке'));
  assert.ok(finds('Pinch Drop','Pinch&Drop'));
  assert.ok(finds('Steel','Steelite'));
});

test('does not conflate distinct employee names or unrelated words',()=>{
  for(const [query,text] of [['Карина','Марина'],['Карина','Каролина'],['Мария','Остерия Марио'],['Юлия','Юлиана'],['Ольга','Олег'],['поставка','поставщик'],['Steelite','ILSA']])assert.equal(finds(query,text),false,`${query} / ${text}`);
  assert.equal(finds('Карина неизвестный','Карине Корчагиной'),false);
});

test('highlights the actual inflected spelling with original offsets',()=>{
  const text='Благодаря Карине и Алёне — спасибо!';
  const ranges=language.ranges(text,language.query('Карина Алена'));
  assert.deepEqual(ranges.map(r=>text.slice(r.start,r.end)),['Карине','Алёне']);
  assert.deepEqual(language.ranges('Pinch&Drop',language.query('Pinch Drop')).map(r=>'Pinch&Drop'.slice(r.start,r.end)),['Pinch','Drop']);
});

test('handles punctuation and empty queries without evaluating a pattern',()=>{
  assert.deepEqual(language.query('.*[]{}'),[]);
  assert.equal(finds('','Карине'),false);
  assert.ok(finds('«Карина!»','Карине'));
});

test('finds Karina in the actual issue and preserves the birthday expansion',()=>{
  const page=fs.readFileSync(path.join(__dirname,'../mockup-issue6.html'),'utf8');
  const card=page.match(/<article\b[^>]*id="case-academia-opening"[^>]*>([\s\S]*?)<\/article>/)[1].replace(/<[^>]*>/g,' ');
  assert.ok(finds('Карина',card));
  assert.ok(finds('Корчагина Карина',card));
  assert.ok(page.includes('для дня рождения <strong>Яндекс-Лавки</strong>'));
});

test('finds content in each of the ten new HoReCa forecast chapters',()=>{
  const page=fs.readFileSync(path.join(__dirname,'../mockup-issue6.html'),'utf8');
  for(const [id,query] of [
    ['market','INFOLine'],['bars','мартини'],['coffee','Proffee'],['food','кимчи'],
    ['formats','Grab Go'],['hotels','wellness'],['flavors','мисо карамель'],
    ['tableware','Structural Emotive'],['technology','отзывов'],['team','ассортимент']
  ]){
    const chapter=page.match(new RegExp('<article\\b[^>]*id="trend-'+id+'"[^>]*>([\\s\\S]*?)<\\/article>'));
    assert.ok(chapter,`Missing chapter ${id}`);
    assert.ok(finds(query,chapter[1].replace(/<[^>]*>/g,' ')),`${query} in ${id}`);
  }
});
