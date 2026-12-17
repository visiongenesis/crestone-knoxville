(()=>{
 const $=s=>document.querySelector(s), sky=$('#sky'), toggle=$('#playback'), movie=$('#movie'), big=movie.querySelector('video');
 const reduced=matchMedia('(prefers-reduced-motion:reduce)');
 const play=()=>{sky.muted=true;sky.play().catch(sync)};
 function sync(){
  toggle.setAttribute('aria-label',sky.paused?'Play video':'Pause video');
  toggle.classList.toggle('playing',!sky.paused);
 }
 let resume=false;
 toggle.onclick=()=>sky.paused?play():sky.pause();
 sky.onplay=sky.onpause=sync;
 reduced.onchange=()=>{if(reduced.matches)sky.pause()};
 if(!reduced.matches&&!navigator.connection?.saveData&&!new URLSearchParams(location.search).has('still')){
   sky.currentTime=41.3;play()
 }
 $('[data-open="movie"]').addEventListener('click',()=>{resume=!sky.paused;sky.pause();big.currentTime=0});
 movie.addEventListener('close',()=>{if(resume)play()});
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
