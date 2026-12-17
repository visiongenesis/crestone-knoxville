(()=>{
 const record=event=>(window.dataLayer=window.dataLayer||[]).push({event});
 document.addEventListener('click',e=>{
  const a=e.target.closest('a,button');if(!a)return;
  if(a.matches('a[href^="tel:"]'))record('phone_click');
  else if(a.matches('a[href^="sms:"]'))record('text_click');
  else if(a.matches('[data-request],a.action,a[href*="roof-cost-calculator/"]'))record('cta_click');
 },true);
})();
