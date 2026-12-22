import {groups,params,valid,defaults} from './config.js';
import {button,esc,fmt} from './icons.js';
function row(a,p,online){
 const [k,label,unit,d,lo,hi,by]=a,x=p[k];
 if(online&&k==='people')return '';
 if(typeof d==='boolean')return `<label class="rule">${label}<input type="checkbox" data-option="${k}" ${x?'checked':''}></label>`;
 if(Array.isArray(lo)){
   return `<label class="rule">${label}<select data-option="${k}">${lo.map(v=>`<option value="${v}" ${x===v?'selected':''}>${v} ${unit}</option>`).join('')}</select></label>`;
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
  <p id="changeBy" role="status">${title}</p><fieldset id="fields">${groups.map(([name,rows],i)=>`<details class="params" ${i===(online?0:2)?'open':''}><summary>${name}</summary>
    ${rows.map(a=>row(a,p,online)).join('')}</details>`).join('')}</fieldset>
  <p>Hodnoty sú výpočty a modelové odhady. Prietok patrí k Váhu, násobiteľ a odklon menia miestny prúd. Výšky ťažísk sú nad dnom člna. Ostatný náklad nezahŕňa osobitne uvedené diely.</p>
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
   if(k==='canopy'&&value&&['sail','reef'].includes(app.town.power))app.sim.power('paddle');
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
