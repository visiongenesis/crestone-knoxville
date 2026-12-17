(()=>{
'use strict';
const $=s=>document.querySelector(s), all=s=>Array.from(document.querySelectorAll(s));
// Keep the local review controls synced after a visitor follows a site link.
// Only the public route and a known section ID cross the local frame boundary.
if(location.protocol==='file:' && self!==parent){
 const tellViewer=()=>{
  const path=new URL($('link[rel="canonical"]').href).pathname;
  const section=/^#[a-z0-9_-]+$/i.test(location.hash) && document.getElementById(location.hash.slice(1)) ? location.hash : '';
  parent.postMessage({type:'crestone-preview',path,section},'*');
 };
 addEventListener('pageshow',tellViewer);
 addEventListener('hashchange',tellViewer);
 for(const link of all('a[href^="https://"],a[href^="http://"]')){
  link.target='_blank';
  link.relList.add('noopener','noreferrer');
 }
}
const nav=$('#navigation'), hamb=$('.hamb'), drops=all('.drop');
function shut(except){for(const d of drops) if(d!==except)d.open=false}
function fold(){shut();nav.scrollTop=0;nav.classList.remove('expanded');hamb.setAttribute('aria-expanded','false')}
// Match Tab order to the layout. On small screens the menu follows its toggle.
const compact=matchMedia(document.body.classList.contains('cocoa')?'(max-width:899px)':'(max-width:1000px)'),quick=hamb.closest('.quick');
function arrangeMenu(){fold();if(compact.matches)quick.after(nav);else quick.before(nav)}
compact.addEventListener('change',arrangeMenu);arrangeMenu();
hamb.onclick=()=>{if(nav.classList.contains('expanded'))fold();else{nav.classList.add('expanded');hamb.setAttribute('aria-expanded','true')}};
function revealMenuItem(item){
 if(!compact.matches || !nav.classList.contains('expanded'))return;
 const panel=nav.getBoundingClientRect(), r=item.getBoundingClientRect();
 if(r.top<panel.top+5||r.bottom>panel.bottom-5){
   nav.scrollTop+=r.top-panel.top-8;
 }
}
for(const d of drops)d.addEventListener('toggle',()=>{
 if(d.open){shut(d);revealMenuItem(d.querySelector('summary'))}
});
document.addEventListener('click',e=>{if(!e.target.closest('.navline')||e.target.closest('nav a'))fold()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('dialog[open]')){let x=$('.drop[open]>summary');if(x){x.focus();shut()}else if(nav.classList.contains('expanded')){fold();hamb.focus()}}});
document.addEventListener('focusin',e=>{
 const item=e.target;
 if(!item.closest('.navline')){fold();return}
 if(!item.closest('.drop[open]') && (item.matches(':focus-visible') || !item.closest('.drop summary'))){
   shut();
   if(nav.contains(item))revealMenuItem(item);
 }
});
const tips={
 'Roof review':['Request a roof review','Tell us what you’d like to compare and whether you have photos or an estimate.','I’d like to compare repair and replacement for my home on…'],
 'Second opinion':['A written second opinion','Text us first. We’ll arrange a private way to share your estimate and confirm the timing. Leave account and payment details out of this message.','Which parts of the estimate are unclear?'],
 'Inspection':['Request a free inspection','We’ll confirm a visit with you before scheduling.','Is there a particular area we should look at?'],
 'Storm damage':['Ask about storm damage','For an active leak, call first.','When did you first notice a change?'],
 'Community roof':['Community roof inquiry','Please leave out other families’ names and addresses.','What would you like to know?'],
 'Financing':['Talk about financing','Please leave out financial and credit information.','What payment options would you like to discuss?'],
 'Commercial property':['Discuss a property','Leave out personal details about occupants, unit numbers and access codes.','Is this a leak, an inspection or a budget request?'],
 'Referral':['Ask about referrals','Let your neighbor contact us directly. We’ll confirm the details with you.','What would you like to know about referrals?']
};
function prepare(){
 $('#review-location').hidden=$('#reason').value!=='Roof review';
 $('#review-preferences').hidden=!['Roof review','Inspection','Replacement','Storm damage','Second opinion','Commercial property'].includes($('#reason').value);
 $('#routing').hidden=false;
 const [title,hint,example]=tips[$('#reason').value]||['Start a conversation','','What would you like to ask?'];
 $('#requesttitle').textContent=title;$('#routing').textContent=hint;$('#notes').placeholder=example;
}
$('#reason').onchange=prepare;
const openers=new WeakMap();
for(const el of all('[data-open],[data-request]'))el.addEventListener('click',()=>{
  fold();const modal=$('#'+(el.dataset.open||'request'));
  if(modal.id==='request'){$('#reason').value=el.dataset.request;prepare();$('#draft').hidden=true;$('#compose').hidden=false}
  openers.set(modal,el);
  el.focus({preventScroll:true});
  modal.showModal();
  (modal.querySelector('.dialog-body')||modal).scrollTop=0;
  if(modal.id==='movie')modal.querySelector('video').play().catch(()=>{});
});
for(const modal of all('dialog')){
 modal.querySelector('[data-close]').onclick=()=>modal.close();
 modal.addEventListener('click',e=>{if(e.target===modal){const b=modal.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)modal.close()}});
 modal.onclose=()=>{
   if(modal.open)return;
   if(modal.id==='movie')modal.querySelector('video').pause();
   if(document.activeElement===document.body && !$('dialog[open]'))openers.get(modal)?.focus({preventScroll:true});
 }
}
const intentions={
 'Roof review':'I’d like to request a roof review.',
 'Inspection':'Could we schedule a free roof inspection?',
 'Leak or repair':'I’d like some help with a roof repair.',
 'Replacement':'I’d like to talk about replacing my roof.',
 'Storm damage':'Could you check my roof for storm damage?',
 'Second opinion':'Could you give me a written second opinion on a roofing estimate? What’s the best way to share it?',
 'Financing':'Could we talk through the financing options for my roof?',
 'Commercial property':'I’d like to discuss roofing for a property.',
 'Roof Record':'I have a question about my Crestone Roof Record.',
 'Community roof':'I’d like to learn more about the community roof program.',
 'Referral':'Could you tell me how referrals work?',
 'Other':'Could someone get in touch?'
};
for(const field of all('#compose input[required]')){
 field.oninput=()=>field.setCustomValidity('');
}
$('#compose').onsubmit=ev=>{
 ev.preventDefault();
 for(const field of all('#compose input[required]')){
  if(!field.value.trim()){
   field.setCustomValidity(field.id==='first'?'Enter your first name.':'Enter a town or ZIP code.');
   field.reportValidity();
   return;
  }
 }
 const address=$('#review-location').hidden?'':$('#review-address').value.trim();
 const time=$('#review-time').value.trim();
 const preference=$('#review-preferences').hidden?'':['Review format: '+$('#review-format').value+'.',time?'Preferred time: '+time+'.':''].join(' ').trim();
 const note=['Hi Crestone, I’m '+$('#first').value.trim()+' in '+$('#town').value.trim()+'.',intentions[$('#reason').value],address?'Property: '+address+'.':'',preference,$('#notes').value.trim()].filter(Boolean).join(' ');
 $('#msg').textContent=note;$('#sendtext').href='sms:+18655670233'+(/iPhone|iPad/.test(navigator.userAgent)?'&':'?')+'body='+encodeURIComponent(note);
 $('#compose').hidden=true;$('#draft').hidden=false;
 $('#routing').hidden=true;
 $('#requesttitle').textContent='Review your message';
 $('#msg').focus({preventScroll:true});
 $('#request .dialog-body').scrollTop=0;
};
$('#revise').onclick=()=>{
 $('#draft').hidden=true;$('#compose').hidden=false;prepare();
 $('#reason').focus();
};
const lookup=$('#lookup'), matches=$('#matches'), items=JSON.parse($('#answers-data').textContent);
// Score visible wording, never the markup or the names of destination files.
const visibleText=html=>{const t=document.createElement('template');t.innerHTML=html;return t.content.textContent.toLowerCase()};
const guideIndex=items.map(([question,answer],i)=>({i,question,answer,q:visibleText(question),a:visibleText(answer)}));
function show(){
 const phrase=lookup.value.toLowerCase().trim();
 const terms=lookup.value.toLowerCase().match(/[a-z0-9]+/g)?.filter(t=>t.length>2&&!['can','you','the','does','what','how','your','roof','with','and','for','have'].includes(t))||[];
 const results=guideIndex.map(({question,answer,i,q,a})=>({question,answer,i,score:terms.length?
   (q.includes(phrase)?12:a.includes(phrase)?7:0)+terms.reduce((n,t)=>n+(q.includes(t)?4:0)+(a.includes(t)?1:0),0):0})).filter(x=>!terms.length||x.score).sort((a,b)=>b.score-a.score||a.i-b.i).slice(0,4);
 matches.innerHTML=results.length?'<div class="answers">'+results.map(x=>'<details><summary>'+x.question+'</summary><p>'+x.answer+'</p></details>').join('')+'</div>':'<p>We don’t have a saved answer for that yet. A call or text is the best next step.</p>';
}
lookup.oninput=show;show();
const field=$('#faqfilter');
function filterAnswers(){
 const query=field.value.trim().toLowerCase();
 let n=0;
 for(const topic of all('.faq-topic')){
   let found=0;
   for(const d of topic.querySelectorAll('details')){
     const text=d.querySelector('summary').textContent+' '+d.querySelector('p').textContent;
     d.hidden=!text.toLowerCase().includes(query);
     if(!d.hidden){n++;found++}
   }
   topic.hidden=!found;
 }
 $('.topic-jumps').hidden=!!query;
 $('#faqcount').textContent=!query?'':n?n+' matching question'+(n===1?'':'s'):'No match. Try a shorter phrase or call us at (865) 567-0233.';
}
if(field)field.oninput=filterAnswers;
// Open direct question links, including FAQ bookmarks from the previous site.
function openAnswer(){
 if(!location.hash)return;
 let id;
 try{id=decodeURIComponent(location.hash.slice(1))}catch{return}
 if(field&&id.startsWith('topic-')){
   const topics={'Cost and paying':'cost','Inspections':'inspection','Storms and insurance':'storms','The replacement itself':'installation','Repairs':'repair','Local questions':'areas','Warranty, matching and gutters':'installation','Siding, windows, doors and decks':'exterior','Churches and commercial roofs':'business','About Crestone':'team'};
   if(Object.hasOwn(topics,id.slice(6)))id='faq-'+topics[id.slice(6)];
 }
 const node=document.getElementById(id);
 if(!node||!node.matches('main .answers details, main .faq-topic'))return;
 if(field&&field.value){field.value='';filterAnswers()}
 if(node.matches('details'))node.open=true;
 node.scrollIntoView({behavior:'instant',block:'start'});
}
window.addEventListener('hashchange',openAnswer);
openAnswer();
})();
