(() => {
  'use strict';
  // Use the site's existing counter; keep local and explicit preview visits out.
  if (!/^https?:$/.test(location.protocol) ||
      ['localhost', '127.0.0.1', '[::1]', '::1'].includes(location.hostname) ||
      new URLSearchParams(location.search).get('mode') === 'preview') return;
  (function(m,e,t,r,i,k,a){
    m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};
    m[i].l=1*new Date();
    for (let j=0;j<document.scripts.length;j++) if(document.scripts[j].src===r)return;
    k=e.createElement(t);a=e.getElementsByTagName(t)[0];k.async=1;k.src=r;a.parentNode.insertBefore(k,a);
  })(window,document,'script','https://mc.yandex.ru/metrika/tag.js?id=109098537','ym');
  window.ym(109098537,'init',{ssr:true,clickmap:true,ecommerce:'dataLayer',referrer:document.referrer,url:location.href,accurateTrackBounce:true,trackLinks:true});
})();
