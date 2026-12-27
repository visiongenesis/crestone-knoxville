(()=>{
// Match the production formula, using unrounded square counts at both endpoints.
function priceRoof(rates, input) {
  const {footprint, pitch, shape, material, layers} = input;
  const slopeFactor = rates.pitch[pitch].factor;
  const shapeFactor = rates.shape[shape].factor;
  const squares = footprint * slopeFactor * shapeFactor * rates.waste / 100;
  const product = rates.material[material], tear = rates.layers[layers];
  const lowRate = product.low + tear.add_low, highRate = product.high + tear.add_high;
  const round = n => Math.round(n / rates.round_to) * rates.round_to;
  return {squares, slopeFactor, shapeFactor, lowRate, highRate, product, tear,
    low:round(squares * lowRate), high:round(squares * highRate)};
}

(()=>{
'use strict';
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
const campaign=()=>{
 const q=new URLSearchParams(location.search);
 const token=q.get('utm_campaign');
 return /^(?:fox_brook|quick_quote_(?:farragut|west_knoxville|tellico_village|sevier))$/.test(token)?token:'';
};
const track=(event,kind)=>{try{(window.dataLayer=window.dataLayer||[]).push({event,review_path:kind,campaign:campaign()||'none'})}catch{}};
const keys=['footprint','pitch','shape','material','layers'];
const calc=$('#calc');
if(calc&&$('#pr-calc-data')){
 const links=all('main a[data-carry]');
 const move=()=>{
  const q=new URLSearchParams({from:'calculator'});
  if(campaign())q.set('utm_campaign',campaign());
  if($('#range-label').textContent==='Your replacement range'&&calc.elements.footprint.validity.valid&&Number.isFinite(calc.elements.footprint.valueAsNumber)){
   keys.forEach(k=>q.set(k,calc.elements[k].value));
  }
  const primary=$('#calc-result .phone-link');
  if(primary)primary.textContent=q.has('footprint')?'Talk through this range with a roofer →':'Ask a roofer to help price my roof →';
  for(const a of links)a.href='/roof-review/?'+q+'#plan';
 };
 new MutationObserver(move).observe($('#amount'),{childList:true,subtree:true,characterData:true});
 move();
 for(const a of links)a.addEventListener('click',()=>{move();track('review_from_estimate','home')});
 return;
}
const form=$('#consult-form'); if(!form)return;
const path=$('#plan').dataset.path,cabin=path==='cabin', fields=form.elements;
const params=new URLSearchParams(location.search), val=k=>fields.namedItem(k)?.value.trim()||'';
const from=['calculator','home','knoxville','farragut','sevier','sevierville','portfolio','inspection','comparison','metal','replacement','cabin','financing','loudon','fox-brook'].includes(params.get('from'))?params.get('from'):'direct';
const panels=all('[data-panel]'),submit=$('#advance'),prev=$('#previous'),error=$('#plan-error');
const attribution=window.crestoneRequestContext?.(panels[2],cabin?'cabin':'review');
let active=0,sending=false,done=false,estimate=null,firstChange=false;
const rates=JSON.parse($('#plan-rates').textContent);
const money=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0});
const band=r=>money(r.low)+' – '+money(r.high);
const focusBlock=el=>{el.focus({preventScroll:true});el.scrollIntoView({block:'start',behavior:'instant'})};
const hint={
 'Replacement':cabin?'We’ll check the roof material, slope and site access before pricing your cabin.':'See a planning range before sharing your contact details, or skip the size and ask us to measure.',
 'Repair':'Tell us where you noticed the problem and when it started. We’ll look at whether a targeted repair makes sense.',
 'Second opinion':'Which line item is hard to compare? Keep your bid handy. We’ll arrange a private way to review it.',
 'Report':'Tell us what you want to see more clearly. We can look at the photos together and compare the options.'
};
function payment(){
 if(cabin)return;
 const rate=$('#apr'), months=$('#months'), n=months.valueAsNumber, r=rate.valueAsNumber/1200;
 const valid=estimate&&rate.value!==''&&months.value!==''&&rate.validity.valid&&months.validity.valid;
 const cost=a=>r===0?a/n:a*r/(-Math.expm1(-n*Math.log1p(r)));
 $('#monthly').textContent=valid?money(cost(estimate.low))+' – '+money(cost(estimate.high))+' per month. Total payments of '+money(cost(estimate.low)*n)+' – '+money(cost(estimate.high)*n)+'.':'Enter a rate and a term of 1 to 480 months to compare both ends of the range.';
}
function paint(){
 $('#context').textContent=hint[val('goal')];
 $('#water').hidden=val('leak')!=='Yes';
 if(cabin)return;
 const on=val('goal')==='Replacement';
 $('#pricing').hidden=!on;
 const ok=on&&val('footprint')&&fields.footprint.validity.valid&&val('material')!=='other';
 $('#dimensions').hidden=!ok;
 estimate=null;
 if(ok){
  const data=Object.fromEntries(keys.map(k=>[k,val(k)]));
  estimate=priceRoof(rates,data);
  const alt=data.material==='metal'?'architectural':'metal';
  const other=priceRoof(rates,{...data,material:alt});
  $('#planning').replaceChildren();
  for(const [tag,str] of [['span','Planning range · '+estimate.product.label],['strong',band(estimate)],['p',other.product.label+' for the same roof would be about '+band(other)+'.'],['p',data.material==='metal'||data.pitch==='steep'||data.shape==='complex'?'This roof needs an individual pricing review.':'']]){
   if(!str)continue;const node=document.createElement(tag);node.textContent=str;$('#planning').append(node);
  }
 }
 const recap=$('#quote-recap');
 recap.hidden=!(from==='calculator'&&estimate);
 recap.textContent=recap.hidden?'':'Your planning range · '+band(estimate);
 payment();
}
function priceNote(){
 if(!estimate)return '';
 return band(estimate)+' for one building · '+val('footprint')+' sq ft footprint · '+estimate.product.label+' · '+rates.pitch[val('pitch')].label+' pitch · '+rates.shape[val('shape')].label+' · '+estimate.tear.label;
}
function step(i,focus=true){
 active=i;
 panels.forEach((p,j)=>{p.hidden=j!==i});
 $('#step-label').textContent='Step '+(i+1)+' of 3';
 $('.meter i').style.width=((i+1)*100/3)+'%';
 prev.hidden=!i;submit.textContent=['Next · Property →','Next · Contact →','Request my review →'][i];
 error.hidden=true;
 if(i===2){
  $('#preview-plan').textContent=[val('goal'),val('street')+', '+val('city')+', TN '+val('zip'),val('buildings'),priceNote(),cabin?'We’ll confirm access before a visit.':''].filter(Boolean).join(' · ');
 }
 if(focus)focusBlock(panels[i].querySelector('legend'));
}
function check(i){
 for(const field of panels[i].querySelectorAll('input,select,textarea')){
  if(field.closest('[hidden]')||field.id==='apr'||field.id==='months')continue;
  field.setCustomValidity('');
  if(field.required&&field.type!=='checkbox'&&!field.value.trim())field.setCustomValidity('Please complete this field.');
  if(field.name==='phone'&&(!/^1?\d{10}$/.test(field.value.replace(/\D/g,''))||/[^\d+().\s-]/.test(field.value)))field.setCustomValidity('Enter a 10-digit phone number including area code.');
  if(!field.reportValidity()){field.focus();return false}
 }
 return true;
}
function packet(){
 const data=new FormData(form);
 const address=val('street')+', '+val('city')+', TN '+val('zip');
 const priority=val('leak')==='Yes'?'Active leak reported':val('goal');
 data.set('_subject','Roof review | '+(cabin?'Cabin':'Home')+' | '+priority);
 data.set('reason','Roof review');data.set('page',location.pathname);data.set('source',from);
 attribution?.addContext(data);
 if(data.has('campaign_opt_in')&&campaign())data.set('source',campaign());
 data.set('entry_page',from);data.set('property_type',path);
 data.set('name',val('first_name')+' '+val('last_name'));data.set('address',address.trim());
 data.set('consent_text','yes');data.set('consent_call','yes');
 if(estimate)data.set('planning_range','Preliminary calculator range · '+priceNote());
 else{
  for(const key of keys)if(key!=='material'||val('goal')!=='Replacement')data.delete(key);
  if(val('goal')==='Replacement'&&val('footprint'))data.set('footprint',val('footprint'));
 }
 data.set('requested_next_step',val('review_format')+' review'+(val('review_time')?' · '+val('review_time'):'')+' · confirm timing and access');
 return data;
}
form.addEventListener('input',e=>{
 if(!firstChange){firstChange=true;track('review_started',path)}
 if(e.target.setCustomValidity)e.target.setCustomValidity('');
 if(['leak','goal',...keys].includes(e.target.name))paint();
 if(['apr','months'].includes(e.target.id))payment();
});
prev.onclick=()=>{if(!sending)step(active-1)};
form.addEventListener('submit',async e=>{
 e.preventDefault();
 if(sending||done||val('company_url')||!check(active))return;
 if(active<2){step(active+1);track(active===1?'review_property':'review_contact',path);return}
 const data=packet();
 sending=true;error.hidden=true;submit.disabled=prev.disabled=true;panels[2].disabled=true;submit.textContent='Sending…';
 form.setAttribute('aria-busy','true');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),25000);
 try{
  const response=await fetch(form.action,{method:'POST',headers:{Accept:'application/json'},body:data,signal:controller.signal});
  if(!response.ok)throw new Error('rejected');
  done=true;
 }catch{
  error.textContent='We couldn’t confirm delivery. Your answers are still here. Please call (865) 567-0233 to confirm or try again.';
  error.hidden=false;error.focus();track('review_delivery_error',path);
 }finally{
  clearTimeout(timer);sending=false;form.removeAttribute('aria-busy');
  submit.disabled=prev.disabled=panels[2].disabled=false;submit.textContent='Request my review →';
 }
 if(!done)return;
 attribution?.acknowledge(data);
 $('#next-note').textContent=val('leak')==='Yes'?'For an active leak, call (865) 567-0233 now.':cabin?'We’ll check the visit window and access arrangements with you first.':'We’ll check what we can answer now and what needs an on-site inspection.';
 form.hidden=true;$('#sent').hidden=false;focusBlock($('#sent'));track('review_requested',path);
 (window.dataLayer=window.dataLayer||[]).push({event:'form_submit',form:'roof_review'});
 form.reset();
});
if(!cabin){
 if(from==='calculator'&&/^\d{3,4}$/.test(params.get('footprint'))&&+params.get('footprint')>=500&&+params.get('footprint')<=8000&&keys.slice(1).every(k=>Object.hasOwn(rates[k],params.get(k)))){
  for(const k of keys)fields[k].value=params.get(k);
 }else if(from==='metal')fields.material.value='metal';
 else if(from==='comparison')fields.goal.value='Second opinion';
 else if(from==='inspection')fields.goal.value='Report';
}
if(from==='financing')fields.payment.value='Financing questions';
if(campaign()){
 for(const a of all('.consult .switch,.rrv-hero a[href*="calculator"]')){
  const u=new URL(a.href);u.searchParams.set('utm_campaign',campaign());a.href=u.href;
 }
}
paint();step(0,false);form.hidden=false;
if(location.hash==='#plan')requestAnimationFrame(()=>{
 const target=from==='calculator'&&estimate?form:$('#plan');
 target.scrollIntoView({behavior:'instant',block:'start'});
});
})();

})();
