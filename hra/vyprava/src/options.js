import {illuminance,lightOutput} from './optics.js';
import {groups,params,valid,defaults} from './config.js';
import {button,esc,fmt,icon} from './icons.js';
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
function parameter(a,p,online){
 const field=row(a,p,online);
 if(!field)return '';
 const [k,label,unit,d]=a;
 const base=typeof d==='boolean'?(d?'zapnuté':'vypnuté'):typeof d==='number'?String(d).replace('.',',')+(unit?' '+unit:''):d==='off'?'bez lišty':d;
 const changed=p[k]!==d;
 return `<div class="parameter" data-key="${k}" data-changed="${changed}">
 ${field}${k==='planV2'?'<small class="planHelp">Zmení iba tvar. Kompletný druhý plán s latami 45 × 40 mm zvolíš v Dielni cez O.</small>':''}<button type="button" class="restoreOne"  data-act="default.${k}" aria-label="Obnoviť ${esc(label)}" ${changed?'':'hidden'}>${icon('reset',14)}Späť na ${esc(base)}</button></div>`;
}
function markSettings(){
 const panel=document.getElementById('fields');
 if(!panel)return;
 const count=panel.querySelectorAll('.parameter[data-changed=true]').length;
 const el=document.querySelector('[data-act=modified]');
 const only=el.getAttribute('aria-pressed')==='true';
 el.textContent='Zmenené · '+count;
 el.disabled=!count&&!only;
 if(only)filterOptions(document.getElementById('physFilter').value);
}
export function controls(app){
 const s=app.town,p=s.config;
 const online=!!app.net;
 const changed=Object.keys(defaults).filter(k=>(k!=='people'||!online)&&p[k]!==defaults[k]).length;
 const title=online?(app.net.seat<0?'Sleduješ plavbu. Na úpravy si vyber miesto alebo vlastnú skúšku.':'Zmeny platia pre celú posádku.'):app.link?.solo?'Samostatná skúška zostáva len v tejto karte.':'Model člna má dĺžku 4,70 m a šírku 1,35 m.';
 return `<div class="summary"><div><small>Celkom</small><span><b id="weight">${fmt(s.hydro?.mass??app.sim.boat.m,1)}</b> kg</span></div>
  <div><small>Ponor</small><span><b id="depthNow"></b> cm</span></div><div><small>Voda dnu</small><span><b id="floodNow"></b> l</span></div></div>
  <div class="resetBar">
  ${button('defaults','Obnoviť pôvodné nastavenia','reset','Obnoviť nastavenia')}
  ${button('log','Prístroje a záznam skúšky · I','graph','Grafy a sily')}
  </div><div id="confirmDefaults" hidden><p>Obnoviť všetky parametre člna a počasia${online?' celej posádke':''}? Poloha, prejdená trasa a voda v člne zostanú zachované.</p>
  ${button('applyDefaults','Obnoviť pôvodné hodnoty','reset','Obnoviť','primary')} ${button('cancelDefaults','Ponechať nastavenia','','Zrušiť')}</div>
  ${button('work','Porovnať dva člny · O','boat','Dielňa · porovnať dva člny','openWork')}
  <div class="crewSet"><p id="changeBy" role="status">${title}</p>
   ${online?button('seats','Posádka a tretie miesto','','Posádka'):''}
   ${online?button('localRide','Uvoľníš miesto a spustíš samostatnú skúšku na tomto zariadení','boat','Hrať sám'):''}
  </div><div class="filterParams"><input type="search" id="physFilter" aria-label="Hľadať parameter" placeholder="Parameter alebo jednotka…" autocomplete="off"><button type="button" data-act="modified" aria-pressed="false" ${changed?'':'disabled'}>Zmenené · ${changed}</button></div>
  <div id="noField" hidden>Nenašiel som taký parameter.</div>
  <fieldset id="fields">${groups.map(([name,rows],i)=>`<details class="params" ${(online?i===Math.max(0,app.net.seat):rows[0][0]==='people')?'open':''}><summary>${name}</summary>
    ${rows.map(a=>parameter(a,p,online)).join('')}
    ${rows[0][0]==='lightbar'?`<section class="lampReport" hidden>
      <header><strong id="lampState"></strong>${button('lights','Prepnúť LED lištu · L','','Prepnúť · L')}</header>
      <div>${[50,100,180,250].map(m=>`<span>${m} m<b id="lamp${m}"></b></span>`).join('')}</div>
      <p>Model v osi lúča na kolmej ploche bez hmly. Od 108 W je tok obmedzený na 11 500 lm. Priklonenie sa pripočíta ku sklonu držiaka.</p>
    </section>`:''}</details>`).join('')}</fieldset>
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
 const lamp=document.querySelector('.lampReport');
 if(lamp){
   const cfg=s.config;
   lamp.hidden=cfg.lightbar==='off';
   if(!lamp.hidden){
    const planned=lightOutput(cfg.lampW);
    put(document.getElementById('lampState'),(s.beam?'Svieti':'Po zapnutí')+' · '+fmt(planned,0)+' lm');
    for(const d of [50,100,180,250])put(document.getElementById('lamp'+d),fmt(illuminance(planned,cfg.lampAngle,d),2)+' lx');
   }
 }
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
 for(const node of document.querySelectorAll('#fields .parameter')){
   const k=node.dataset.key,changed=p[k]!==defaults[k];
   node.dataset.changed=String(changed);
   node.querySelector('.restoreOne').hidden=!changed;
 }
 markSettings();updateFields(app);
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
 commit(app,k,value);
}
function commit(app,k,value){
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
 if(c==='modified'){
   const button=document.querySelector('[data-act=modified]');
   button.setAttribute('aria-pressed',String(button.getAttribute('aria-pressed')!=='true'));
   filterOptions(document.getElementById('physFilter').value);markSettings();return;
 }
 if(c.startsWith('default.')){
   const k=c.slice(8);
   if(params.has(k)&&(!app.net||k!=='people'))commit(app,k,defaults[k]);
   return;
 }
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
 const only=document.querySelector('[data-act=modified]')?.getAttribute('aria-pressed')==='true',active=!!q||only;
 let count=0;
 for(const d of all){
  if(active&&!d.dataset.before)d.dataset.before=d.open?'yes':'no';
  const section=fold(d.querySelector('summary').textContent);let visible=0;
  for(const field of d.querySelectorAll('.parameter')){
   const haystack=section+' '+fold(field.firstElementChild.textContent);
   field.hidden=(only&&field.dataset.changed!=='true')||(q!==''&&!words.every(w=>haystack.includes(w)));
   if(!field.hidden)visible++;
  }
  d.hidden=!visible;count+=visible;
  if(active)d.open=!!visible;
  else if(d.dataset.before){d.open=d.dataset.before==='yes';delete d.dataset.before}
 }
 const empty=document.getElementById('noField');
 empty.hidden=count>0;empty.textContent=only?'Žiadne zmenené parametre vo výbere.':'Nenašiel som taký parameter.';
}
