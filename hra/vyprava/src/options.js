import {groups,params,valid,defaults} from './config.js';
import {button,esc,fmt} from './icons.js';
function row(a,p,online){
 const [k,label,unit,d,lo,hi,by]=a,x=p[k];
 const names={0:'Plný prierez',off:'Bez lišty',bow:'Na prove',roof:'Na ráme strechy'};
 if(online&&k==='people')return '';
 if(typeof d==='boolean')return `<label class="rule">${label}<input type="checkbox" data-option="${k}" ${x?'checked':''}></label>`;
 if(Array.isArray(lo)){
   return `<label class="rule">${label}<select data-option="${k}">${lo.map(v=>`<option value="${v}" ${x===v?'selected':''}>${names[v]||v} ${unit}</option>`).join('')}</select></label>`;
 }
 const props=`min="${lo}" max="${hi}" step="${by}" value="${x}" aria-label="${label} ${unit}" data-option="${k}"`;
 return `<section class="field"><label for="cfg-${k}">${label}</label><span><input type="number" inputmode="decimal" ${props}> ${unit}</span>
    <input id="cfg-${k}" type="range" ${props}></section>`;
}
export function controls(app){
 const s=app.town,p=s.config;
 const online=!!app.net;
 const title=online?'Nastavenia platia pre oboch. Každý z vás môže upravovať fyziku.':'Model člna má dĺžku 4,70 m a šírku 1,35 m.';
 return `<div class="summary"><div><small>Celkom</small><span><b id="weight">${fmt(s.hydro?.mass??app.sim.boat.m,1)}</b> kg</span></div>
  <div><small>Ponor</small><span><b id="depthNow"></b> cm</span></div><div><small>Voda dnu</small><span><b id="floodNow"></b> l</span></div></div>
  <div class="resetBar">
  ${button('defaults','Obnoviť pôvodné nastavenia','reset','Obnoviť nastavenia')}
  ${button('log','Prístroje a záznam skúšky · I','graph','Grafy a sily')}
  </div><div id="confirmDefaults" hidden><p>Obnoviť všetky parametre člna a počasia${online?' obom hráčom':''}? Poloha, prejdená trasa a voda v člne zostanú zachované.</p>
  ${button('applyDefaults','Obnoviť pôvodné hodnoty','reset','Obnoviť','primary')} ${button('cancelDefaults','Ponechať nastavenia','','Zrušiť')}</div>
  ${button('work','Porovnať dva člny · O','boat','Dielňa · porovnať dva člny','openWork')}
  <p id="changeBy" role="status">${title}</p><div class="filterParams"><input type="search" id="physFilter" aria-label="Hľadať parameter" placeholder="Hľadať parameter alebo jednotku…" autocomplete="off"></div>
  <div id="noField" hidden>Nenašiel som taký parameter.</div>
  <fieldset id="fields">${groups.map(([name,rows],i)=>`<details class="params" ${i===(online?0:2)?'open':''}><summary>${name}</summary>
    ${rows.map(a=>row(a,p,online)).join('')}</details>`).join('')}</fieldset>
  <details id="prefs"><summary>Obraz a zvuk · len pre teba</summary>
   <label class="rule">Kvalita obrazu<select data-local="quality">${[['high','Vysoká'],['medium','Stredná'],['low','Úsporná']].map(([v,n])=>`<option value="${v}" ${app.settings.quality===v?'selected':''}>${n}</option>`).join('')}</select></label>
   <label class="rule">Pohyb kamery na vlnách<input data-local="motion" type="checkbox" ${app.settings.motion?'checked':''}></label>
   <label class="rule">Zvuk<input data-local="sound" type="checkbox" ${app.settings.muted?'':'checked'}></label>
   <label class="field">Hlasitosť <span id="vol">${Math.round(100*app.settings.volume)} %</span><input type="range" min="0" max="100" step="1" value="${Math.round(100*app.settings.volume)}" data-local="volume"></label>
  </details>
  <p id="energy" role="status"></p><p>Hodnoty sú výpočty a modelové odhady. Prietok patrí k Váhu, násobiteľ a odklon menia miestny prúd. Výšky ťažísk sú nad dnom člna. Ostatný náklad nezahŕňa osobitne uvedené diely.</p>
  ${button('close','Späť k simulácii','back','Späť k simulácii','action')}`;
}
export function updateFields(app){
 const s=app.town;
 const control=!app.net||(app.net.ready&&app.net.seat>=0);
 const reset=document.querySelector('[data-act=defaults]');
 if(reset)reset.disabled=!control;
 const scope=document.getElementById('fields');
 if(scope&&scope.disabled===control)scope.disabled=!control;
 const put=(n,v)=>{if(n&&n.textContent!==v)n.textContent=v};
 put(document.getElementById('weight'),fmt(s.hydro?.mass??app.sim.boat.m,1));
 put(document.getElementById('depthNow'),fmt(s.draft*100));
 put(document.getElementById('floodNow'),fmt(s.litres));
 put(document.getElementById('energy'),s.config.lightbar!=='off'||s.config.white?'Batéria '+fmt((s.battery??1)*100)+' % · '+fmt(s.drawW||0,0)+' W · L zapne alebo vypne LED lištu.':'');
}
export function mirror(app){
 const p=app.town.config;
 for(const el of document.querySelectorAll('[data-option]')){
  if(el===document.activeElement&&el.type==='number')continue;
  const v=p[el.dataset.option];
  if(typeof v==='boolean')el.checked=v;
  else el.value=v;
 }
 updateFields(app);
}
export function changeOption(app,el){
 if(el.dataset.local){
   const key=el.dataset.local,v=el.value;
   if(key==='quality'&&['high','medium','low'].includes(v)){app.settings.quality=v;app.world.resize()}
   if(key==='volume')app.settings.volume=+v/100;
   if(key==='motion')app.settings.motion=el.checked;
   if(key==='sound')app.settings.muted=!el.checked;
   app.world.force=true;app.activate();app.updateUI();app.save();return;
 }
 const k=el.dataset.option;
 if(!k||!params.has(k))return;
 const value=el.type==='checkbox'?el.checked:typeof params.get(k)[3]==='string'?el.value:el.valueAsNumber??Number(el.value);
 if(!valid(k,value)){
  mirror(app);el.value=app.town.config[k];app.note('Hodnota je mimo rozsahu.');return;
 }
 if(app.net){
  if(!app.net.control()){mirror(app);return}
  app.net.change(k,value);
 }else{
   if(k==='canopy'&&value&&['sail','reef'].includes(app.town.power))app.sim.switch('lower');
   app.sim.configure({...app.town.config,[k]:value});
   mirror(app);app.world.force=true;app.updateUI();app.save();
 }
}

export function resetControls(app,c){
 const panel=document.getElementById('confirmDefaults');
 if(!panel||app.page!=='tools')return;
 if(c==='defaults'){
   if(app.net&&!app.net.control())return;
   panel.hidden=false;panel.querySelector('[data-act=cancelDefaults]').focus({preventScroll:true});return;
 }
 panel.hidden=true;
 if(c!=='applyDefaults')return;
 if(app.net){app.net.action('defaults');return}
 app.sim.configure(defaults);mirror(app);
 app.updateUI();app.save();app.world.force=true;
 document.getElementById('changeBy').textContent='Pôvodné hodnoty sú obnovené.';
}

const fold=t=>t.toLocaleLowerCase('sk').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
export function filterOptions(text){
 const q=fold(text),words=q.split(/\s+/);
 const all=document.querySelectorAll('#fields details');
 let count=0;
 for(const d of all){
  if(q&&!d.dataset.before)d.dataset.before=d.open?'yes':'no';
  const section=fold(d.querySelector('summary').textContent);let visible=0;
  for(const field of d.querySelectorAll('.field,.rule')){
   const haystack=section+' '+fold(field.textContent);
   field.hidden=q!==''&&!words.every(w=>haystack.includes(w));
   if(!field.hidden)visible++;
  }
  d.hidden=!visible;count+=visible;
  if(q)d.open=!!visible;
  else if(d.dataset.before){d.open=d.dataset.before==='yes';delete d.dataset.before}
 }
 document.getElementById('noField').hidden=count>0;
}
