(()=>{
 const $=s=>document.querySelector(s), sky=$('#sky'), toggle=$('#playback'), movie=$('#movie'), big=movie.querySelector('video');
 const reduced=matchMedia('(prefers-reduced-motion:reduce)');
 const play=()=>{sky.muted=true;sky.play().catch(sync)};
 function sync(){
  toggle.setAttribute('aria-label',sky.paused?'Play video':'Pause video');
  toggle.classList.toggle('playing',!sky.paused);
 }
 let resume=false, pending=false, ready=false, visible=false, timer, observer;
 function cancelStart(){
  pending=false;
  clearTimeout(timer);
  observer?.disconnect();
  document.removeEventListener('visibilitychange',tryStart);
 }
 function tryStart(){
  if(!pending||!ready||!visible||document.hidden||movie.open)return;
  cancelStart();
  if(!reduced.matches&&!navigator.connection?.saveData)play();
 }
 toggle.onclick=()=>{cancelStart();sky.paused?play():sky.pause()};
 sky.onplay=sky.onpause=sync;
 reduced.onchange=()=>{if(reduced.matches){cancelStart();resume=false;sky.pause()}};
 if(!reduced.matches&&!navigator.connection?.saveData&&!new URLSearchParams(location.search).has('still')){
  // Give the preloaded poster first use of the connection. Explicit play never waits.
  pending=true;
  const poster=new Image();
  const settled=()=>{ready=true;tryStart()};
  timer=setTimeout(settled,6000);
  poster.onload=poster.onerror=settled;
  poster.src=sky.poster;
  document.addEventListener('visibilitychange',tryStart);
  if('IntersectionObserver' in window){
   observer=new IntersectionObserver(entries=>{visible=entries[entries.length-1].isIntersecting;tryStart()});
   observer.observe(sky);
  }else{visible=true;tryStart()}
 }
 $('[data-open="movie"]').addEventListener('click',()=>{resume=!sky.paused;sky.pause();big.currentTime=0});
 movie.addEventListener('close',()=>{if(resume)play();else tryStart()});
 const give=$('#give'), giving=$('#giving');
 give.onclick=()=>{
   giving.hidden=!giving.hidden;
   give.setAttribute('aria-expanded',!giving.hidden);
   give.firstChild.nodeValue=giving.hidden?'See how we give back ':'Close community details ';
   if(!giving.hidden)giving.scrollIntoView({block:'nearest'});
 };
 const images=[...document.querySelectorAll('.visit-photos img')];
 for(const d of document.querySelectorAll('[data-step]'))d.addEventListener('toggle',()=>{
  if(!d.open)return;
  images.forEach((img,i)=>img.hidden=i!==Number(d.dataset.step));
  for (const other of document.querySelectorAll('[data-step][open]')) if (other!==d)other.open=false;
 });
})();
