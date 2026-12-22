import {button,esc,fmt,icon} from './icons.js';
import {planCheck,planConditions,planRank,planVariants} from './plan-check.js';
import {stormLines,stormStats,stormGuide,stormInputs,stormFooter,assessment,angles,choices,stormCSV} from './storm-view.js';
import {Inspection} from './inspection.js';
import {design,valid,validDesign,configuration,params} from './config.js';
import {trial,rank,variants,setups,duration,original,revisionTwo} from './trials.js';
import {engine,rig,paddles} from './drives.js';

const $=q=>document.querySelector(q);
const panels=[
 ['Tvar a hmotnosť',['widthExtra','heightExtra','adjustHull','tanks','tankOffset']],
 ['Dno a výstuhy',['skin','plies','outerAcross','ribWidth','ribHeight','ribSpace','ribSpan','fixed']]
];
const lines=[['Náklon','°',4],['Rezerva nad vlnou','cm',4],['Zaťaženie','%',40],['Voči vode','km/h',5]];
const stats=[
 ['mass','Celková hmotnosť','kg',1],['dry','Trup bez výstroja','kg',1],['draft','Ponor v pokoji','cm',1],
 ['free','Voľný bok v pokoji','cm',1],['minMargin','Najmenšia rezerva','cm',1],
 ['transom','Výrez nad hladinou v pokoji','cm',1],['transomMargin','Rezerva výrezu nad vlnou','cm',1],
 ['transomWater','Cez výrez počas skúšky','l',2],
 ['angle','Najväčší náklon','°',1],['water','Voda v člne','l',2],['mean','Rýchlosť na konci¹','km/h',1],
 ['maxPressure','Špička tlaku','kPa',2],['bottom','Napätie dna','MPa',2],['rib','Napätie laty','MPa',2],
 ['simple','Lata na podperách','MPa',2],['fixed','Lata s votknutím','MPa',2],['mast','Ohyb sťažňa','MPa',2],
 ['peak','Najvyššie zaťaženie','%',1,100]
];
const options=(r,x)=>Object.entries(r).map(([v,t])=>`<option value="${v}" ${String(x)===v?'selected':''}>${esc(t)}</option>`).join('');
const input=(k,p)=>{
 const [,name,unit,d,lo,hi,step]=params.get(k),v=p[k];
 const label=`<span>${name}</span>`;
 if(typeof d==='boolean')return `<label class="workSwitch">${label}<input type="checkbox" data-design="${k}" ${v?'checked':''}></label>`;
 if(Array.isArray(lo))return `<label class="workSwitch">${label}<select data-design="${k}">${options({0:'Plný prierez',3:'3',5:'5',7:'7'},v)}</select></label>`;
 const a=`aria-label="${name} ${unit}" data-design="${k}" value="${v}" min="${lo}" max="${hi}" step="${step}"`;
 return `<label class="workPair">${label}<div><input type="number" ${a}> ${unit}</div><input type="range" ${a}></label>`;
};
const viewName=s=>engine(s)?rig(s)?paddles(s)?'all':'motorSail':'motor':rig(s)|| (paddles(s)?'paddle':'drift');
const describe=v=>v.loss?`Koniec po ${fmt(v.elapsed,2)} s · ${esc(v.loss)}`:`Celých ${duration} s${v.inlet!=null?' · prvá voda v '+fmt(v.inlet,1)+' s':''}`;
const identical=(a,b)=>Object.keys(a).every(k=>a[k]===b[k]);
const wait=()=>new Promise(ok=>setTimeout(ok,8));
function compareGraph(a,b,mode,time=duration,series=lines){
 const [,unit,span]=series[mode-1];
 const data=a.sample.concat(b.sample).map(row=>row[mode]).filter(Number.isFinite);
 let hi=Math.max(0,...data),lo=Math.min(0,...data);
 if(hi-lo<span){const c=(hi+lo)/2;hi=c+span/2;lo=c-span/2}
 const pad=.08*(hi-lo);hi+=pad;lo-=pad;
 const x=t=>58+(t/time)*484,y=v=>10+106*(hi-v)/(hi-lo);
 const tick=(px,py,t,anchor='end')=>`<text x="${px}" y="${py}" text-anchor="${anchor}">${t}</text>`;
 const grid=(x1,y1,x2,y2,dash='')=>`<path stroke="#b9c9c943" d="M${x1} ${y1}L${x2} ${y2}" stroke-dasharray="${dash}"/>`;
 let m='';
 for(const n of time===90?[0,15,30,45,60,75,90]:[0,5,10,15,20])m+=grid(x(n),10,x(n),116,'2 5')+tick(x(n),136,n+' s','middle');
 for(const n of [hi,(hi+lo)/2,lo])m+=grid(58,y(n),542,y(n))+tick(51,y(n)+4,fmt(n,hi-lo>10?0:1));
 if(lo<0&&hi>0)m+=grid(58,y(0),542,y(0),'5 3');
 for(const sample of [a,b]){
  const curve=sample.sample.filter(r=>Number.isFinite(r[mode])).map(r=>x(r[0]).toFixed(2)+','+y(r[mode]).toFixed(2));
  if(!curve.length)continue;
  const color=sample===a?'#9ccae3':'#f4b65d';
  m+=`<polyline fill="none" stroke="${color}" stroke-width="2.3" stroke-linejoin="round" points="${curve.join(' ')}" ${sample===a?'stroke-dasharray="7 4"':''}/>`;
  const [cx,cy]=curve.at(-1).split(',');m+=`<circle cx="${cx}" cy="${cy}" r="3" fill="${color}"/>`;
 }
 return `<svg viewBox="0 0 568 145" role="img" aria-label="${series[mode-1][0]} v ${unit} za ${time} sekúnd, pôvodný a upravený čln">${m}</svg>`;
}
export class Workshop{
 constructor(app){this.app=app;this.metric=1;this.epoch=0}
 stop(){
  this.epoch++;clearTimeout(this.timer);
  this.inspector?.dispose();this.inspector=null;this.running=false;
 }
 begin(){
  this.stop();
  const a=this.app,s=a.town;
  this.saved={...s.config};this.base=design(this.saved);this.p={...this.base};
  this.scenario={drive:viewName(s),bearing:90,gas:s.throttle>0?Math.round(s.throttle*100):50};
  this.result=null;this.standard=null;this.busy=false;
  this.direction=1;this.storm=false;this.ranked=null;this.top=null;
  $('#sheet').innerHTML=`<section class="workshop" role="dialog" aria-modal="true" aria-label="Dielňa člna">
    <header><h2>Dielňa člna</h2><span id="benchTitle">${duration} s · rovnaký vietor a vlny</span>
      ${button('tools','Nastavenia fyziky · T','tools','Fyzika')+button('close','Zavrieť · Esc','close')}</header>
    <div class="workGrid">
    <aside class="workConfig"><h3>Úpravy trupu</h3>
    <div class="planSwitch" role="group" aria-label="Stavebný plán">
     ${button('work.reset','Pôvodný stavebný plán','','Podľa plánu')+button('work.second','Druhý plán s výrezom pre motor','','Plán 2')}
    </div>
    <p id="planInfo"></p>
    ${panels.map(([name,keys],i)=>`<fieldset><legend>${name}</legend>${keys.map(k=>input(k,this.p)).join('')}${i?button('work.flip','Vymeniť šírku a výšku laty','reset','Otočiť latu'):''}</fieldset>`).join('')}
    <p>Laty sú pozdĺžne. Pri doske s vrstvami sa ráta len tuhosť dýh v smere rozpätia medzi latami.</p></aside>
    <div class="workPlan">
      <div class="benchHeader"><h3>Rez trupu</h3><span class="legend">Posuvný rez</span></div>
      <canvas id="cut" tabindex="0" aria-label="Profil a rez člna, šípkami posúvaj rez"></canvas>
      <p>Miesto rezu posunieš potiahnutím po profile.</p>
      <div class="benchModes" aria-label="Typ skúšky">
       ${button('work.quick','Skúška v aktuálnom počasí na 20 sekúnd','','Plavba · 20 s')+button('work.storm','Porovnať v búrke z troch smerov','','Búrka · 3 × 90 s')}
      </div>
      ${stormInputs}
      <div id="quickInputs"><h3>Skúšobná plavba</h3>
      <label class="workSwitch"><span>Pohon</span><select data-case="drive">${options(Object.fromEntries(Object.entries(setups).filter(([k])=>this.saved.motor||!['motorSail','motor','all'].includes(k))),this.scenario.drive)}</select></label>
      <label class="workSwitch"><span>Vietor k prove</span><select data-case="bearing">${options({0:'Spredu',45:'Šikmo spredu',90:'Sprava',135:'Šikmo zozadu',180:'Zozadu',270:'Zľava'},90)}</select></label>
      <label class="workSwitch" id="trialGas"><span>Plyn</span><div><input type="number" value="${this.scenario.gas}" min="0" max="100" step="1" data-case="gas"> %</div></label>
      <p id="cond"></p></div><p id="benchStatus" role="status"></p>
      <div class="workActions">${button('work.optimize','Porovnať kombinácie rozmerov','graph','Porovnať varianty')+button('work.restore','Načítať zostavu zo simulácie','reset','Aktuálna zostava')}</div>
      <p id="comparisonRule"></p><div id="ranked"></div>
    </div>
    <div class="workResults">
      <div class="benchHeader"><h3>Výsledky</h3><select id="benchMetric" aria-label="Porovnávaná veličina">${options(Object.fromEntries(lines.map(([k,u],i)=>[i+1,k+' · '+u])),this.metric)}</select></div>
      <div id="benchDirections"></div>
      <div id="benchLegend"><span>Plán</span><span>Návrh</span><span id="whichBearing"></span></div>
      <div id="benchGraph"></div><div id="benchTable"></div>
      <p id="benchFooter"></p>
      <p>Bez skúšok materiálu, spojov a celého člna sa skutočná nosnosť ani pevnosť nedá určiť.</p>
    </div></div>
    <footer><span id="benchHint"></span>${button('work.export','Stiahnuť výsledky a nastavenia','download','Výsledky')+button('work.apply','Použiť vybrané úpravy','boat',a.net?'Použiť pre posádku':'Použiť na člne','apply')}</footer>
    </section>`;
  const box=$('.workshop');
  box.addEventListener('input',e=>this.change(e.target,false));
  box.addEventListener('change',e=>this.change(e.target,true));
  this.inspector=new Inspection($('#cut'));
  this.testType(false);
 }
 testType(storm){
  clearTimeout(this.timer);this.epoch++;this.running=this.busy=false;
  this.storm=storm;this.standard=null;
  this.metric=Math.min(4,Math.max(1,this.metric));
  const all=storm?stormLines:lines;
  $('#benchMetric').innerHTML=options(Object.fromEntries(all.map(([k,u],i)=>[i+1,k+' · '+u])),this.metric);
  $('[data-act="work.quick"]').setAttribute('aria-pressed',String(!storm));
  $('[data-act="work.storm"]').setAttribute('aria-pressed',String(storm));
  $('#benchTitle').textContent=storm?'3 × 90 s · búrka podľa plánu':'20 s · rovnaký vietor a vlny';
  $('#comparisonRule').textContent=storm?stormGuide:'Porovnanie uprednostní dokončený test, potom menej vody, nižšie zaťaženie, menší náklon a ľahší trup.';
  $('#benchFooter').textContent=storm?stormFooter:'¹ Priemer posledných štyroch sekúnd voči vode. Zaťaženie je pomer napätia k zadanej referencii. Hodnota 100 % je hranica porovnania v modeli.';
  $('#quickInputs').hidden=storm;$('#stormInputs').hidden=!storm;
  $('#ranked').hidden=!storm;
  $('[data-design=adjustHull]').disabled=storm;
  if(storm){this.adjustHull=this.p.adjustHull;this.p.adjustHull=true}
  else if(this.adjustHull!=null)this.p.adjustHull=this.adjustHull;
  this.compute();
 }
 change(el,final){
  if(el.id==='benchMetric'){this.metric=+el.value;this.chart();return}
  const k=el.dataset.design,c=el.dataset.case;
  if(!k&&!c)return;
  if(k){
   const value=el.type==='checkbox'?el.checked:Number(el.value);
   if(el.value===''||!valid(k,value)){if(final){this.mirror();this.app.note('Hodnota je mimo rozsahu.')}return}
   this.p[k]=value;
  }
  if(c){
   if(!el.validity.valid||el.value===''){if(final)el.value=this.scenario[c];return}
   this.scenario[c]=c==='drive'?el.value:+el.value;this.standard=null;
  }
  this.queue(el,final);
 }
 mirror(except){
  for(const el of document.querySelectorAll('[data-design]')){
   if(el===except)continue;
   const val=this.p[el.dataset.design];if(el.type==='checkbox')el.checked=val;else el.value=val;
  }
  $('[data-design=tankOffset]').closest('label').hidden=!this.p.tanks;
  const v2=this.p.planV2;
  $('[data-act="work.reset"]').setAttribute('aria-pressed',String(!v2));
  $('[data-act="work.second"]').setAttribute('aria-pressed',String(v2));
  $('#planInfo').textContent=v2?'Boky vyššie o 50 mm, pri prove o 20 mm. Výrez pre motor je široký 420 mm. Ďalšie zvýšenie bokov nemení prah výrezu.':'Pôvodný trup so súvislou hornou hranou zrkadla. Porovnávaš ho s návrhom v tabuľke.';
  $('#benchLegend span:nth-child(2)').textContent=v2?'Návrh · plán 2':'Návrh';
  $('#trialGas').hidden=!['motor','motorSail','all'].includes(this.scenario.drive);
  this.inspector.show(this.p);
 }
 queue(el,final){
  clearTimeout(this.timer);this.epoch++;this.running=false;this.busy=true;
  this.mirror(el);this.status('Prepočítavam…');
  this.timer=setTimeout(()=>this.compute(),final?10:140);
 }
 run(p){
  if(this.storm)return planCheck(this.app.town.vah,p,{trace:true});
  return trial(this.app.town.vah,{...this.saved,...p},this.scenario);
 }
 compute(){
  if(!this.inspector)return;
  this.mirror();
  this.standard??=this.run(original);this.result=this.run(this.p);
  this.busy=false;this.running=false;this.status('');
  this.render();
 }
 chart(){
  if(!this.result)return;
  const i=this.direction;
  $('#benchDirections').innerHTML=this.storm?angles(this.result.runs,i):'';
  $('#whichBearing').textContent=this.storm?'Vietor '+this.result.runs[i].bearing+'°':'';
  $('#benchGraph').innerHTML=this.storm?
    compareGraph(this.standard.runs[i],this.result.runs[i],this.metric,planConditions.seconds,stormLines):
    compareGraph(this.standard,this.result,this.metric);
 }
 status(t){
  if(!this.inspector)return;
  $('#benchStatus').textContent=t;
  $('[data-act="work.optimize"]').innerHTML=icon(this.running?'close':'graph')+(this.running?'Zastaviť':this.storm?'Porovnať 144 variantov':'Porovnať varianty');
  this.refresh();
 }
 refresh(){
  if(!this.inspector)return;
  const a=this.app,p=a.town.config;
  const same=identical(this.base,design(p));
  const able=!a.net||a.net.ready&&a.net.seat>=0;
  const warn=!same?'Zostava sa zmenila. Načítaj aktuálnu zostavu.':!able?'Porovnanie bez zmeny spoločného člna.':!identical(this.saved,p)?'Podmienky sa zmenili. Obnov aktuálnu zostavu.':'Zmeny sa použijú až po potvrdení.';
  $('#benchHint').textContent=warn;
  $('[data-act="work.apply"]').disabled=!same||!able||this.busy||!validDesign(this.p)||identical(this.base,this.p);
  $('[data-act="work.export"]').disabled=this.busy||!this.result;
 }
 render(){
  const a=this.standard,b=this.result;
  this.chart();
  const showSummary=this.storm?assessment:describe;
  if(this.storm)$('#ranked').innerHTML=choices(this.top,this.p);
  if(!this.storm)$('#cond').textContent=`${this.saved.people} os. · vietor ${this.saved.wind} km/h · nárazy ${this.saved.gust} % · vlny Hs ${fmt(b.hs)} cm. Rozjazd z pokoja na hlbokej vode bez prúdu.`;
  $('#benchTable').innerHTML=`<table><thead><tr><th>Meranie</th><th>Plán</th><th>Návrh</th><th>Rozdiel</th></tr></thead><tbody>${(this.storm?stormStats:stats).filter(([k])=>a[k]!=null||b[k]!=null||!k.startsWith('transom')).map(([k,label,unit,d,f=1])=>{
    const v=a[k],w=b[k],n=w-v;
    const show=x=>x==null?'—':fmt(x*f,d);
    return `<tr><th>${label} <small>${unit}</small></th><td>${show(v)}</td><td>${show(w)}</td><td>${v==null||w==null?'—':(n*f>=.5*10**(-d)?'+':'')+show(n)}</td></tr>`;
  }).join('')}</tbody></table>
  <div class="workOutcome"><b>Plán</b><span>${showSummary(a)}</span><b>Návrh</b><span>${showSummary(b)}</span></div>`;
 }
 async optimize(){
   if(this.running){this.epoch++;this.running=this.busy=false;this.status('Porovnanie zastavené.');return}
   clearTimeout(this.timer);this.compute();
   const token=++this.epoch;
   this.running=this.busy=true;
   if(this.storm){
     const rows=[],plans=[...planVariants(this.p.planV2)];
     for(const p of plans){
       if(token!==this.epoch)return;
       if(rows.length%2===0){
        this.status('Búrka · '+(rows.length+1)+' z '+plans.length+'…');
        await wait();if(token!==this.epoch)return;
       }
       rows.push(planCheck(this.app.town.vah,p));
     }
     this.ranked=rows.sort(planRank);
     const valid=rows.filter(q=>q.passes);
     this.top=valid.slice(0,5);
     this.running=this.busy=false;
     this.render();
     this.status('Zo '+rows.length+' návrhov vyhovelo podmienkam skúšky '+valid.length+'. Vyber návrh nižšie.');
     $('#ranked').scrollIntoView({block:'nearest'});
     return;
   }
   const list=[...variants(this.p)];
   let best={result:this.result,p:this.p},n=0;
   for(const p of list){
     if(token!==this.epoch)return;
     this.status('Porovnávam '+(++n)+' z '+list.length+' zostáv…');
     await wait();
     if(token!==this.epoch)return;
     const result=this.run(p);
     if(rank(result,best.result)<0)best={result,p};
   }
   this.p=best.p;this.result=best.result;
   this.running=this.busy=false;
   this.mirror();this.render();
   this.status('Porovnaných '+n+' variantov s tvojím návrhom. Vybraný výsledok platí iba pre túto skúšku.');
 }
 command(c){
  if(!this.inspector||!c.startsWith('work.'))return false;
  const kind=c.slice(5);
  if(kind==='restore'){const storm=this.storm;this.begin();if(storm)this.testType(true);return true}
  if(kind==='quick'||kind==='storm'){
   if(this.storm!==(kind==='storm'))this.testType(kind==='storm');
   return true;
  }
  if(kind.startsWith('bearing')&&this.storm){
    const i=+kind.slice(7);if(this.result?.runs[i]){this.direction=i;this.chart()}
    return true;
  }
  if(kind.startsWith('pick')&&this.storm&&!this.busy){
    const r=this.top?.[+kind.slice(4)];
    if(r){this.p={...r.design};this.compute();this.status('Návrh je pripravený na porovnanie.');}
    return true;
  }
  if(kind==='allCSV'&&this.storm&&this.ranked){
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([stormCSV(this.ranked)],{type:'text/csv;charset=utf-8'}));
    a.download='Clnota-burka.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1200);
    return true;
  }
  if(kind==='reset'||kind==='second'){
    const second=kind==='second';
    if(second!==this.p.planV2){this.top=this.ranked=null;$('#ranked').replaceChildren()}
    this.p={...(second?revisionTwo:original)};
    this.adjustHull=true;
    this.queue(null,true);
  }
  if(kind==='flip'){
    const {ribWidth:w,ribHeight:h}=this.p;
    if(valid('ribHeight',w)&&valid('ribWidth',h)){this.p.ribWidth=h;this.p.ribHeight=w;this.queue(null,true)}
    else this.status('Otočená lata by mala rozmery mimo rozsahu.');
  }
  if(kind==='optimize')void this.optimize();
  if(kind==='export'&&!this.busy){
    const data=this.storm?{conditions:planConditions,hullSource:this.p.planV2?'c8e6b6b':'32c52ae',units:'m, s, kg, °, cm, N, kPa, km/h, podiel limitu',
     sampleColumns:['s','deg','cm','l','km/h'],plan:this.standard,proposal:this.result}:{units:'m, s, kg, °, cm, N, kPa, MPa, km/h',duration,inputs:this.saved,scenario:this.scenario,
     sampleColumns:['s','deg','cm','%','km/h'],plan:{values:original,result:this.standard},proposal:{values:this.p,result:this.result}};
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    a.download=this.storm?'Clnota-burka.json':'Clnota-porovnanie.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1200);
  }
  if(kind==='apply'&&!this.busy&&validDesign(this.p)){
    const a=this.app;
    if(!identical(this.base,design(a.town.config))){this.refresh();return true}
    if(a.net){
     if(!a.net.control())return true;
     a.net.action('design',{base:this.base,values:this.p});
    }else{
     a.sim.configure(configuration({...a.town.config,...this.p}));a.note('Úpravy sú na člne.');
    }
    a.action('close');
  }
  return true;
 }
}
