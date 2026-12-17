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
if (typeof module !== 'undefined') module.exports = priceRoof;
if(typeof document!=='undefined') (()=>{
 const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
 const rates=JSON.parse($('#pr-calc-data').textContent), form=$('#calc'), fields=form.elements;
 const cash=x=>'$'+x.toLocaleString('en-US'), num=x=>x.toLocaleString('en-US',{maximumFractionDigits:2});
 const range=r=>cash(r.low)+' – '+cash(r.high);
 const studyBase=new URL('home/pricing/',document.querySelector('header .wordmark').href);
 const comparisons={
  pitch:[['Low slope',0],['Typical slope',1],['Steep slope',2]],
  shape:[['Simple gable',3],['A few valleys',4],['Many sections',5]],
  material:[['Architectural shingles',6],['Standing seam metal',7]],
  layers:[['Remove one layer',6],['Remove two layers',8]]
 };
 const captions={
   pitch:'A steeper roof has more surface to cover over the same floor plan. The drawings show relative slopes.',
   shape:'When roof sections meet, the crew makes more cuts. That changes the amount of material needed.',
   material:'Standing seam metal and asphalt shingles need different materials, accessories and installation work.',
   layers:'A second layer takes more labor to strip and adds weight to the load we haul away.'
 };
 const footprintHint=$('#pr-footprint-help').textContent;
 let factor='pitch', changed=false;
 function read(){
   if(!fields.footprint.validity.valid || !Number.isFinite(fields.footprint.valueAsNumber))return null;
   return {...Object.fromEntries(new FormData(form)),footprint:fields.footprint.valueAsNumber};
 }
 function explain(input,r){
  const pct=n=>num((n-1)*100)+'%';
  const lines=[
   ['Home footprint',num(input.footprint)+' sq ft'],
   ['Slope adjustment','+'+pct(r.slopeFactor)],
   ['Shape adjustment','+'+pct(r.shapeFactor)],
   ['Allowance for cuts','+'+pct(rates.waste)],
   ['Estimated order size',num(r.squares)+' squares'],
   [r.product.label,cash(r.product.low)+'–'+cash(r.product.high)+' / square'],
   [input.layers==='1'?'Single-layer tear-off':'Second layer extra',input.layers==='1'?'In base range':cash(r.tear.add_low)+'–'+cash(r.tear.add_high)+' / square']
  ];
  return '<dl>'+lines.map(([l,v])=>'<div><dt>'+l+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>'+
   '<p>One roofing square covers 100 sq ft. We apply the factors in order.</p><p class="formula">'+num(input.footprint)+' × '+r.slopeFactor+' × '+r.shapeFactor+' × '+rates.waste+' ÷ 100 ≈ '+num(r.squares)+' squares</p>'+
   '<p>We multiply the unrounded size by '+cash(r.lowRate)+'–'+cash(r.highRate)+' per square and round each end to the nearest '+cash(rates.round_to)+'.</p><strong class="math-total">'+range(r)+'</strong>'+
   '<p class="math-fine">This planning range excludes damaged decking, gutters and permit fees. We’ll confirm your price in writing after an inspection.</p>';
 }
 function chart(input){
  const target=$('#factor-chart');
  if(!input){
   target.innerHTML='<p>Enter a valid footprint above to compare prices.</p>';
   $('#comparison-note').textContent='';$('#factor-description').textContent='';$('.legend').hidden=true;
   return;
  }
  $('.legend').hidden=false;
  const keys=Object.keys(rates[factor]);
  const options=keys.map(key=>priceRoof(rates,{...input,[factor]:key}));
  const max=Math.max(...options.map(x=>x.high));
  const names={pitch:'slope',shape:'shape',material:'material',layers:'number of layers to remove'};
  $('#comparison-note').textContent='For a '+num(input.footprint)+' sq ft footprint, here’s what happens when only the '+names[factor]+' changes.';
  $('#factor-description').textContent=captions[factor];
  target.dataset.count=keys.length;
  target.innerHTML=keys.map((key,i)=>{
   const result=options[i], [label,art]=comparisons[factor][i];
   const active=key===input[factor], low=result.low/max*100, high=result.high/max*100;
   return '<button type="button" class="scenario" data-option="'+key+'" aria-pressed="'+active+'">'+
    '<img width="512" height="512" alt="" src="'+new URL('study-'+art+'.webp',studyBase).href+'">'+
    '<span class="case-text"><span class="case-title">'+label+'</span><strong>'+range(result)+'</strong>'+
    '<span class="bar" aria-hidden="true"><span style="width:'+high+'%"><i style="width:'+low/high*100+'%"></i></span></span>'+
    '<span class="use-case">'+(active?'Your selection':'Use this option')+'</span></span></button>';
  }).join('');
 }
 function render(){
  const input=read();
  $('#math-trigger').disabled=!input;
  $('#pr-footprint').setAttribute('aria-invalid',String(!input));
  $('#range-label').textContent=changed?'Your replacement range':'Example replacement range';
  $('#pr-footprint-help').textContent=input?footprintHint:'Use a whole number from 500 to 8,000 sq ft.';
  if(!input){
   $('#amount').textContent='—';
   $('#area-note').textContent='Check the home footprint above.';
   $('#math-copy').textContent='';
   $('#paper-result').textContent='Enter a valid footprint to include a price range.';
  }else{
   const r=priceRoof(rates,input);
   $('#amount').textContent=range(r);
   $('#area-note').textContent='About '+num(Math.round(r.squares*10)/10)+' roofing squares, including cuts.';
   $('#math-copy').innerHTML=explain(input,r);
   $('#paper-result').innerHTML='<h3>'+$('#range-label').textContent+'</h3><p>'+fields.pitch.selectedOptions[0].textContent+' slope · '+fields.shape.selectedOptions[0].textContent+'</p>'+$('#math-copy').innerHTML;
  }
  chart(input);
 }
 form.addEventListener('input',()=>{changed=true;render()});
 form.addEventListener('submit',e=>{e.preventDefault();if(read())$('#math-trigger').click()});
 form.addEventListener('reset',()=>{changed=false;setTimeout(()=>{choose('pitch');render()},0)});
 function choose(key){
  factor=key;
  $$('[data-compare]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.compare===factor)));
  chart(read());
 }
 $$('[data-compare]').forEach(b=>b.onclick=()=>choose(b.dataset.compare));
 $('#factor-chart').onclick=e=>{
   const b=e.target.closest('[data-option]');
   if(!b)return;
   const key=b.dataset.option;
   fields[factor].value=key;changed=true;render();
   $('[data-option="'+key+'"]').focus({preventScroll:true});
 };
 $('#use-example').onclick=()=>{
  fields.footprint.value=1600;changed=true;render();$('#measure').close();fields.footprint.focus();
 };
 const details=$$('.part-answers details'),pins=$$('.roof-pin');
 function activate(i){
   details.forEach((d,j)=>{if(i!==j)d.open=false});
   pins.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
 }
 details.forEach((d,i)=>d.addEventListener('toggle',()=>{
   if(d.open)activate(i);else pins[i].setAttribute('aria-pressed','false');
 }));
 pins.forEach((pin,i)=>pin.onclick=()=>{
   details[i].open=true;activate(i);
   if(matchMedia('(max-width:760px)').matches)details[i].scrollIntoView({block:'center'});
 });
 $$('[data-print]').forEach(b=>b.onclick=()=>window.print());
 const extras=$('#extras');
 function compareBids(){
   const extra=extras.valueAsNumber, base=28000, other=30000, total=base+extra;
   $('#extra-value').textContent=$('#add-amount').textContent=cash(extra);
   extras.setAttribute('aria-valuetext',cash(extra));
   $('#total-a').textContent=cash(total);
   $('#add-bar').style.width=100*extra/(base+Number(extras.max))+'%';
   $('#bid-difference').textContent=total===other?'Both bids now cost the same.':
     'Bid '+(total<other?'A':'B')+' is '+cash(Math.abs(total-other))+' less for the same work.';
 }
 extras.oninput=compareBids;compareBids();
 form.hidden=false;render();
})();
