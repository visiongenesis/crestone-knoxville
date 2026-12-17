(()=>{
'use strict';
const albums=Array.from(document.querySelectorAll('[data-album]'));
if(albums.length){
  // The stills remain ordinary image links if JavaScript is unavailable.
  const viewer=document.createElement('dialog');
  viewer.className='image-viewer';
  viewer.setAttribute('aria-labelledby','viewer-title');
  viewer.innerHTML='<div class="view-top"><h2 id="viewer-title"></h2><button type="button" aria-label="Close photo" class="view-close" autofocus>×</button></div><div class="view-picture"></div><div class="view-foot"><div aria-live="polite" aria-atomic="true"><strong></strong><p></p></div><div class="view-controls"><button type="button" aria-label="Previous photo">←</button><button type="button" aria-label="Next photo">→</button></div></div>';
  document.body.append(viewer);
  const pic=new Image();
  const [close,prev,next]=viewer.querySelectorAll('button');
  let links=[],index=0,trigger=null;
  function show(i){
    index=(i+links.length)%links.length;
    const a=links[index];
    pic.alt=a.querySelector('img').alt;
    pic.src=a.href;
    if(!pic.isConnected)viewer.querySelector('.view-picture').append(pic);
    viewer.querySelector('strong').textContent='Photo '+(index+1)+' of '+links.length;
    viewer.querySelector('p').textContent=a.closest('figure').querySelector('figcaption').textContent;
  }
  for(const album of albums){
    const frames=Array.from(album.querySelectorAll('a.look'));
    frames.forEach((link,i)=>{
      link.setAttribute('aria-haspopup','dialog');
      link.addEventListener('click',e=>{
        if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;
        e.preventDefault();
        trigger=link;
        link.focus({preventScroll:true});
        links=frames;
        viewer.querySelector('h2').textContent=album.dataset.album;
        show(i);
        viewer.showModal();
      });
    });
  }
  viewer.onclose=()=>{
    // A delayed close event must not steal focus from the next photo.
    if(!viewer.open && trigger && document.activeElement===document.body)trigger.focus({preventScroll:true});
  };
  close.onclick=()=>viewer.close();
  prev.onclick=()=>show(index-1);
  next.onclick=()=>show(index+1);
  viewer.onkeydown=e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();
      show(index+(e.key==='ArrowRight'?1:-1));
    }
  };
  viewer.addEventListener('click',e=>{
    if(e.target!==viewer)return;
    const r=viewer.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)viewer.close();
  });
}
// Local file links have separate origins in WebKit and Chrome. Use the same
// generated text as the linked worksheet to allow a download from disk.
const copy=document.getElementById('sample-copy');
if(copy && location.protocol==='file:'){
 const save=document.querySelector('.board a[download]');
 const file=new Blob([copy.content.textContent],{type:'text/plain;charset=utf-8'});
 save.href=URL.createObjectURL(file);
}
function showBoard(){
 const el=document.getElementById(location.hash.slice(1));
 if(el&&el.matches('details.board-entry')){
   el.open=true;
   el.scrollIntoView({block:'start',behavior:'instant'});
 }
}
showBoard();
window.addEventListener('hashchange',showBoard);
const film=document.querySelector('.workfilm video');
if(film){
  document.addEventListener('click',e=>{if(e.target.closest('[data-open],[data-request],.look'))film.pause()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)film.pause()});
}
})();
