(()=>{
 const notes=document.querySelector('#notes');
 let auto='';
 document.querySelectorAll('[data-request]').forEach(button=>button.addEventListener('click',()=>{
   if(!notes.value||notes.value===auto)notes.value=auto=button.dataset.prompt||'';
 }));
 document.querySelectorAll('.guide-menu a,.jump-list a').forEach(link=>link.addEventListener('click',()=>{
  link.closest('details').open=false;
  const heading=document.getElementById(link.hash.slice(1));
  if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true})}
 }));
})();
