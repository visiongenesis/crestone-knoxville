// Keep the project photo in sync with the open step. The copy stays usable without JS.
(()=>{
 const stages=[...document.querySelectorAll('.rr-steps details')];
 const pictures=[...document.querySelectorAll('.rr-scenes img')];
 stages.forEach((stage,i)=>stage.addEventListener('toggle',()=>{
    if(!stage.open)return;
    stages.forEach(other=>{if(stage!==other)other.open=false});
    pictures.forEach((picture,index)=>picture.hidden=index!==i);
 }));
})();
