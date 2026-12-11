(() => {
  'use strict';
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  if(reduced.matches||!('IntersectionObserver' in window)||!Element.prototype.animate)return;
  const chapterEntrances = new Set(document.querySelectorAll(
    '#main .block > h2, #contents .advent-grid, #wish .thanks-copy, #finale > h2, #finale > p'
  ));
  const active=new Set();
  const observer=new IntersectionObserver(entries=>{
    entries.forEach(entry=>{
      if(!entry.isIntersecting)return;
      observer.unobserve(entry.target);
      if(reduced.matches)return;
      // Прямые ссылки и результаты поиска сразу показываем без смещения.
      let linked=null;
      try{linked=document.getElementById(decodeURIComponent(location.hash.slice(1)));}catch{}
      if(linked&&(entry.target===linked||entry.target.contains(linked)))return;
      const chapterEntrance = chapterEntrances.has(entry.target);
      const heading=entry.target.matches('h2,h3');
      const pair=entry.target.parentElement.id==='sales-development';
      const index=pair?[...entry.target.parentElement.querySelectorAll(':scope > article')].indexOf(entry.target):0;
      let frames;
      if (chapterEntrance) {
        frames = [
          {opacity: .45, transform: 'translateY(14px)'},
          {opacity: 1, transform: 'none'}
        ];
      } else if (heading) {
        frames = [{clipPath:'inset(0 0 100% 0)',transform:'translateY(10px)'},{clipPath:'inset(0)',transform:'none'}];
      } else {
        frames = [{opacity:.25,transform:'perspective(1000px) translateY(18px) rotateX(-3deg)'},{opacity:1,transform:'none'}];
      }
      const animation=entry.target.animate(frames,{
        duration:chapterEntrance?540:heading?480:420,
        delay:heading?0:Math.max(0,index%2)*70,
        easing:'cubic-bezier(.22,1,.36,1)'
      });
      active.add(animation);
      const done=()=>active.delete(animation);
      animation.addEventListener('finish',done,{once:true});
      animation.addEventListener('cancel',done,{once:true});
    });
  },{threshold:.08});
  chapterEntrances.forEach(node => observer.observe(node));
  document.querySelectorAll('#cases .case,#procurement .case,#logistics .case,#cases .case-department-title,#trends .trends-chapter-head,#trends .trends-topic-card').forEach(node=>observer.observe(node));
  reduced.addEventListener('change',()=>{
    if(!reduced.matches)return;
    observer.disconnect();
    active.forEach(animation=>animation.cancel());
    active.clear();
  });
})();
