import {Touch,touchHUD} from './touch.js';
import {Workshop} from './workshop.js';
import {arrangement,driveText,engine,paddles,rig,single} from './drives.js';
import {Pilot,mapHUD} from './navigation.js';
import {Review} from './review.js';
import {Instruments,instrumentsHUD} from './instruments.js';
import {crewDrawer,seatingAction,labels} from './seating.js';
import {CrewLink} from './online.js';
import {controls,changeOption,mirror,updateFields,resetControls,filterOptions} from './options.js';
import {Stage} from './stage3d.js';
import {City,makeTown,places} from './city.js';
import {Skipper} from './skipper.js';
import {Sound} from './audio.js';
import {clamp,modes} from './route.js';
import {icon,button,esc,fmt,clock,deg} from './icons.js';
const $=q=>document.querySelector(q);
const {abs,min,max,round,PI}=Math;
const DRIVES={...modes,car:'Auto',walk:'Pešo',fly:'Dron',boat:'Čln'};
const VIEWS={boat:['Zadák','Za člnom','Nadhľad'],car:['Za autom','Zboku','Nadhľad'],walk:['Z očí','Za chrbtom','Nadhľad'],fly:['Šikmo','Zhora','Horizont']};
const saveKey='clnota.local.v1',soloKey='clnota.solo.v1',devKey='clnota.dev.preview';
const get=(k,s='localStorage')=>{try{return JSON.parse(window[s].getItem(k))}catch{return null}};
const put=(k,v,s="localStorage")=>{try{window[s].setItem(k,JSON.stringify(v));return true}catch{return false}};
const measure=(id,label,cls='')=>`<section class="${cls}"><small>${label}</small><b id="${id}"></b></section>`;
const ops={paddle:'Pádla',sail:'Plachta',motor:'Motor',roof:'Strecha'};
const symbol={boat:'boat',car:'wheel',walk:'walk',fly:'fly'};
const hud=()=>`<div class="hud">
 <div class="corner nw mark">${icon('boat',38)}<div><h1 id="area">Šaľa</h1><div id="where" class="minor">Váh</div></div></div>
 <nav class="corner ne instrument">
 ${button('tools','Skúška člna a počasie · T','tools','<span>Skúška</span>')}
 ${button('log','Merania a grafy · I','graph')}
 ${button('map','Mapa a presun · M','map')}
 ${button('camera','Pohľad · C','camera')}
 ${button('audio','Zvuk · N','mute')}
 ${button('help','Ovládanie · H','help')}
 ${button('full','Celá obrazovka · F','full')}
 ${button('pause','Spustiť alebo pozastaviť · P','play')}
 </nav>
 <div class="instrument" id="peers" hidden aria-label="Spoločná posádka">
 <button type="button" id="count" data-act="seats" aria-live="polite" title="Posádka a tretie miesto" disabled>Pripájam…</button>
 <button data-act="trial" hidden title="Pokračovať samostatne bez vplyvu na spoločný čln">Hrať sám</button>
 <button data-act="returnCrew" hidden title="Vrátiť sa k spoločnému člnu a ukončiť samostatnú skúšku">Späť k posádke</button>
 ${button('seat0','Sadnúť si dozadu','','Zadák')+button('seat1','Sadnúť si dopredu','','Predák')+button('seat2','Stredné miesto','','Stred')+button('observe','Uvoľniť miesto a sledovať','close')}
 </div><button id="lock" data-act="lock" hidden></button>
 <div class="meters"><span>${icon('wind')}<b id="wind"></b></span><span id="currentBox">${icon('water')}<b id="flow"></b></span><span id="watch"></span></div>
 <div class="corner sw instrument measure">
 ${measure('speed','Rýchlosť')+measure('heading','Kurz')+measure('heel','Náklon')+measure('free','Voľný bok')+measure('draft','Ponor','cap')}</div>
 <div class="corner se navigation"><label class="instrument throttle" hidden>Plyn <input id="gas" type="range" min="-60" max="100" step="1" value="0" aria-label="Plyn motora"><output id="gasPct" for="gas">0 %</output></label><div id="sailing"></div><div class="instrument controls" id="drive">
 ${Object.entries(ops).map(([m,title],i)=>button(m,title+' · '+(i+1),m,`<span${m==='sail'?' id=sailName':''}>${title}</span>`)).join('')}
 </div><div id="vehicles" class="instrument controls" hidden>${Object.keys(symbol).map(m=>button(m,DRIVES[m],symbol[m],DRIVES[m])).join('')}</div></div>
 <button id="release" data-act="pause">${icon('play',18)}<span>Spustiť simuláciu</span><kbd>W</kbd></button>
 <div class="credit"><span>© OpenStreetMap contributors · Ortofotomozaika SR © GKÚ Bratislava, NLC</span><span><span id="buildId"></span> · Modelové údaje · neslúži na navigáciu</span></div>
 ${touchHUD()}${instrumentsHUD()}${mapHUD()}
 </div><div id="sheet"></div>`;
function number(id,val,unit){const n=$('#'+id);let html=val+` <em>${unit}</em>`;if(n.innerHTML!==html)n.innerHTML=html}
function text(id,v){let a=$('#'+id);if(a&&a.textContent!==String(v))a.textContent=v}
function selected(cmd,active){const a=$('[data-act="'+cmd+'"]');if(a&&a.getAttribute('aria-pressed')!==String(active))a.setAttribute('aria-pressed',active)}
export class Helm {
 constructor(dev=false,online=false){
  this.online=online;
  this.dev=dev;this.sound=new Sound();
  this.settings={quality:dev?'medium':matchMedia('(pointer:coarse)').matches?'medium':'high',volume:.63,music:0,muted:true,motion:true};
  this.keys=new Set();this.last=0;this.next=0;this.page='';this.locked=false;this.autosave=0;
  this.frame=this.frame.bind(this);this.emit=this.emit.bind(this);
 }
 async start(){
  const initial=this.dev&&get(devKey,'sessionStorage'),remember=get(saveKey);
  const solo=this.online&&location.hash==='#sam'?get(soloKey,'sessionStorage'):null;
  const old=this.online?{...solo,prefs:remember?.prefs}:initial||remember;
  const {quality,volume,muted,motion,pins,folded,mini,showGroup,deckSpan,deckName}=old?.prefs||{};
  Object.assign(this.settings,{pins,folded,mini,showGroup,deckSpan,deckName});
  if(['high','medium','low'].includes(quality)&&(!this.dev||quality!=='high'))this.settings.quality=quality;
  if(Number.isFinite(volume))this.settings.volume=clamp(volume);
  if(muted!=null)this.settings.muted=!!muted;
  if(motion!=null)this.settings.motion=!!motion;
  await this.progress?.('Načítavam mapu a profil Váhu…');
  const s=this.town=await makeTown(old?.visited);
  s.jump(105,-1225,'boat');
  await this.progress?.('Zostavujem čln a výstroj…');
  this.world=new Stage($('#world'),this.settings);this.level=new City(s);
  this.sim=new Skipper(s,old?.config);
  if(old&&old.v===1&&Number.isFinite(old.x)&&Number.isFinite(old.z)&&Object.hasOwn(symbol,old.mode)){
    this.restore(old,!!initial);
  }
  await this.progress?.('Pripravujem budovy, brehy a mosty…');
  this.world.load(this.level);
  this.sound.set(this.settings);
  await this.progress?.('Načítavam oblohu a vodnú hladinu…');
  this.world.draw(this.sim.time,1/60);
  $('#ui').innerHTML=hud();text('buildId',this.dev?'Vývoj':'V '+(document.documentElement.dataset.version||'lokálna'));this.pilot=new Pilot(this);this.instruments=new Instruments(this);this.review=new Review(this);this.workshop=new Workshop(this);this.touch=new Touch(this);this.connect();
  if(this.online){
    this.link=new CrewLink(this);
    if(!this.link.solo)this.net=this.link;
  }
  this.updateUI();
  requestAnimationFrame(this.frame);
  setTimeout(()=>this.world.force=true,400);
  return this;
 }
 restore(v,live=false){
  const s=this.town;
  if(!s.jump(v.x,v.z,v.mode))return;
  if(v.mode==='fly'&&Number.isFinite(v.y))s.y=clamp(v.y,5,1200);
  if(Number.isFinite(v.yaw))s.yaw=v.yaw;
  if(['paddle','sail','reef','motor'].includes(v.power))this.sim.select(v.drives??single(v.power));
  for(const name of ['u','s','r','w','rw'])if(Number.isFinite(v.ship?.[name]))s.ship[name]=v.ship[name];
  s.roll=s.ship.r;
  s.throttle=Number(v.throttle)||0;s.battery=clamp(v.battery??1);s.lights=!!v.lights;
  s.litres=clamp(+v.litres||0,0,1500);
  if(v.hydro)s.hydro=v.hydro;
  if(v.lock)s.restoreLock(v.x,v.z,v.yaw,v.lock);
  this.sim.elapsed=clamp(+v.elapsed||0,0,1e9);this.sim.time=this.sim.elapsed;
  this.sim.length=max(0,+v.length||0);
  this.sim.running=live&&!!v.running;
  this.level.view=[0,1,2].includes(v.view)?v.view:0;
  this.sim.windAndWaves(0);this.sim.readout();
 }
 snapshot(){
  const {x,y,z,mode,yaw,power,visited,config,ship,litres,throttle,lock,hydro,lights,battery}=this.town;
  const {length,elapsed,running}=this.sim;
  return {v:1,x,y,z,mode,yaw,power,drives:arrangement(this.town),visited,config,ship,litres,throttle,lock,hydro,lights,battery,length,elapsed,running,prefs:this.settings,view:this.level.view};
 }
 save(){
  if(!this.sim)return;
  if(this.online){
   if(this.link?.solo)put(soloKey,this.snapshot(),'sessionStorage');
   return put(saveKey,{prefs:this.settings});
  }
  const v=this.snapshot();
  if(this.dev)put(devKey,v,'sessionStorage');
  return put(saveKey,v);
 }
 note(msg,ms=2300){
  const el=$('#notice');if(!el)return;
  el.textContent=msg;el.classList.add('active');clearTimeout(this.nt);
  this.nt=setTimeout(()=>el.classList.remove('active'),ms);
 }
 emit(type,arg){
   if(type==='stamp')return;
   if(!this.net&&['crash','stop','arrive','info','scrape'].includes(type))this.instruments.event({text:typeof arg==='string'?arg:'Kontakt s dnom'});
   if(type==='info'||type==='stop'||type==='arrive')this.note(arg,3500);
   if(type==='crash')this.note(typeof arg==='string'?arg:'Kontakt s brehom');
   if(['crash','bail','splash','scrape','carhorn','horn','mode'].includes(type))this.sound.fx(type,0,arg);
 }
 activate(){this.sound.init();this.sound.set(this.settings)}
 connect(){
   const w=this.world,k=this.keys;
   const gas=$('#gas');
   gas.addEventListener('pointerdown',()=>this.gasHeld=true);
   gas.addEventListener('pointercancel',()=>this.gasHeld=false);
   gas.addEventListener('change',()=>{
    this.gasHeld=false;gas.blur();
    const pct=Number(gas.value);
    if(this.net)this.net.action('gas',{pct});
    else if(engine(this.town)){this.town.throttle=pct/100;this.sim.readout();this.save();w.force=true}
   });
   gas.addEventListener('input',()=>{this.gasHeld=true;text('gasPct',gas.value+' %')});
   gas.addEventListener('blur',()=>this.gasHeld=false);
   addEventListener('resize',()=>{w.resize();this.pilot?.update(true);this.instruments?.paint(true)});
   addEventListener('pagehide',()=>this.save());
   addEventListener('blur',()=>{k.clear();w.drag=false;if(this.net)this.net.clear();else this.sim.running=false});
   document.addEventListener('visibilitychange',()=>{
    if(document.hidden){k.clear();this.save();this.last=0;if(this.net)this.net.clear();else this.sim.running=false}
   });
   $('#ui').addEventListener('click',e=>{
    const a=e.target.closest('button[data-act]');
    if(!a||a.disabled)return;
    this.activate();this.action(a.dataset.act);a.blur();
   });
   $('#ui').addEventListener('change',e=>this.change(e.target));
   $('#ui').addEventListener('input',e=>{
     const a=e.target;
     if(a.id==='physFilter')filterOptions(a.value);
     if(a.dataset.local==='volume')text('vol',a.value+' %');
     if(a.dataset.option&&a.type==='range'){
       const b=a.closest('.field')?.querySelector('input[type=number]');
       if(b)b.value=a.value;
     }
   });
   window.addEventListener('keydown',e=>{
     if(e.metaKey||e.ctrlKey||e.altKey||(e.code!=='Escape'&&e.target.matches('input,textarea,select')))return;
     if(!this.page&&['Space','ArrowLeft','ArrowUp','ArrowDown','ArrowRight','Tab'].includes(e.code))e.preventDefault();
     if(e.repeat)return;
     this.activate();
     const cmd={Digit1:'paddle',Digit2:'sail',Digit3:'motor',KeyC:'camera',KeyH:'help',KeyM:'map',KeyP:'pause',KeyN:'audio',
      KeyO:'work',KeyY:'review',KeyK:'lock',KeyR:'reset',KeyT:'tools',KeyV:'next',KeyF:'full',KeyB:'bail',KeyL:'lights',KeyG:'horn',KeyI:'log',KeyJ:'fold',KeyU:'deck',Digit4:'roof',Tab:'ui',Escape:this.page?'close':'pause'}[e.code];
     if(this.page){
       if(['close',this.page].includes(cmd))this.action('close');
       else if(['log','tools','fold','work','review'].includes(cmd))this.action(cmd);
       else if(this.page==='tools'&&cmd==='lights')this.action(cmd);
       else if(this.page==='log'&&cmd==='pause'){this.action(cmd);if(!this.net)this.resume=this.sim.running}
       return;
     }
     if(cmd){this.action(cmd);return}
     k.add(e.code);
     if(!this.excursion&&['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)&&!this.sim.running&&!this.sim.loss){
       if(this.net)this.net.action('start');else this.action('pause');k.add(e.code)
     }
     this.net?.input();
   });
   addEventListener('keyup',e=>{k.delete(e.code);this.net?.input()});
   const c=w.canvas;
   c.onpointerdown=e=>{this.activate();w.drag=true;w.pointer=e.pointerId;w.cx=e.clientX;w.cy=e.clientY;c.setPointerCapture(e.pointerId)};
   c.onpointermove=e=>{if(w.drag&&e.pointerId===w.pointer){w.dragBy(e.clientX-w.cx,e.clientY-w.cy);w.cx=e.clientX;w.cy=e.clientY;w.force=true}};
   c.onpointerup=c.onpointercancel=c.onlostpointercapture=()=>w.drag=false;
   c.onwheel=e=>{e.preventDefault();w.zoom=clamp(w.zoom*Math.exp(e.deltaY*.001),.48,2.4);w.force=true};
   c.ondblclick=()=>{w.center();w.force=true};
   c.oncontextmenu=e=>e.preventDefault();
   c.addEventListener('webglcontextlost',e=>{e.preventDefault();this.sim.running=false;this.save();this.note('Čakám na obnovenie grafiky…',60000)});
   c.addEventListener('webglcontextrestored',()=>location.reload());
 }
 input(){
  const k=this.touch?.keys.size?new Set([...this.keys,...this.touch.keys]):this.keys,has=(a,b)=>k.has(a)||k.has(b);
  return {steer:+has('KeyD','ArrowRight')-has('KeyA','ArrowLeft'),boost:has('KeyW','ArrowUp'),brake:has('KeyS','ArrowDown'),
   gas:+has('Equal','NumpadAdd')-has('Minus','NumpadSubtract'),lean:+k.has('KeyE')-k.has('KeyQ'),hand:k.has('Space'),up:k.has('KeyE'),down:k.has('KeyQ'),sprint:has('ShiftLeft','ShiftRight')};
 }
 action(c){
  const w=this.world,s=this.town,l=this.level,n=this.sim;
  if(c==='trial'||c==='localRide'){this.link?.trial();return}
  if(c==='returnCrew'){this.link?.returnToCrew();return}
  if(this.pilot.handle(c)||this.instruments.handle(c)||this.workshop.command(c))return;
  if(this.excursion){
   if(['next','boat'].includes(c)){this.pilot.board();return}
   if(['car','walk','fly'].includes(c)){this.pilot.explore(c);return}
   if(c==='reset'){this.excursion.reset();w.force=true;return}
   if(c==='lights'){this.excursion.lights=!this.excursion.lights;return}
  }
  if(c.startsWith('default.')||['defaults','applyDefaults','cancelDefaults','modified'].includes(c)){resetControls(this,c);return}
  if(c==='roof'){
   const value=!s.config.canopy;
   if(this.net)this.net.change('canopy',value);
   else {if(value&&['sail','reef'].includes(s.power))n.switch('lower');n.configure({...s.config,canopy:value});w.force=true;this.updateUI();this.save()}
   return;
  }
  if(this.net){
   if(seatingAction(this.net,c))return;
   if(c==='seats'){this.show('seats');return}
   if(['seat0','seat1','seat2','observe'].includes(c)){
    this.net.choose(c==='observe'?-1:Number(c.at(-1)));
    if(this.page==='seats')this.action('close');
    return;
   }
   if(c==='pause'){this.net.action(n.running?'pause':'start');this.net.input(false);return}
   if(['motor','sail','paddle','bail','horn','lights','lock','reset'].includes(c)){this.net.action(c);return}
   if(c==='next'){this.show('map');return}
  }
  if(c==='close'){
   this.workshop.stop();this.review.stop();$('#sheet').replaceChildren();this.page='';$('#ui').dataset.page='';this.keys.clear();
   if(!this.net)n.running=this.resume&&!n.loss;this.resume=false;
  }else if(c==='pause'){
   if(n.loss){this.note(n.loss+' · R na novú skúšku');return}
   n.running=!n.running;
   this.keys.clear();
  }else if(c==='ui')$('.hud').classList.toggle('hidden');
  else if(c==='camera'){l.changeView();this.note(l.view===0&&s.mode==='boat'&&s.seat>0&&!this.excursion?labels[s.seat]:VIEWS[l.town.mode][l.view],1150)}
  else if(c==='full'){
   const d=document;
   if(d.fullscreenElement||d.webkitFullscreenElement)(d.exitFullscreen||d.webkitExitFullscreen)?.call(d);
   else (d.documentElement.requestFullscreen||d.documentElement.webkitRequestFullscreen)?.call(d.documentElement)?.catch(()=>this.note('Celú obrazovku zapneš v prehliadači.'));
  }else if(c==='audio'){this.settings.muted=!this.settings.muted;this.sound.set(this.settings)}
  else if(c==='reset'){
    this.review.finish();
    if(s.mode==='boat')s.jump(105,-1225,'boat');else s.reset();
    n.clearTrial();n.windAndWaves(0);n.readout();w.force=true;w.center();n.running=false;this.note('Začiatočná poloha');
  }else if(c==='next'){
    this.action(({boat:'walk',walk:'car',car:'fly',fly:'boat'})[s.mode]);return;
  }else if(Object.hasOwn(symbol,c)){
    if(s.switchMode(c)){l.view=0;w.force=true;this.note(DRIVES[c]);if(this.page)this.action('close')}
    else this.note('Tu nie je dosť priestoru. Zvoľ miesto na mape.');
  }else if(c.startsWith('jump.')){
    const p=places.find(a=>a.id===c.slice(5));
    if(p){this.move(p.x,p.z,p.mode);return}
  }else if(Object.hasOwn(ops,c)&&s.mode==='boat'){
    if(c==='motor'&&!s.config.motor){this.note('Najskôr pripoj motor v nastavení skúšky.');return}
    n.switch(c);this.sound.fx('mode');this.note(driveText(s),1200);
  }else if(c==='bail'){if(n.bail())this.emit('bail');else this.note('Vedro · v člne nie je voda.')}
  else if(c==='lock'){if(s.passLock())n.running=true;else this.note('Priplávaj bližšie ku komore.')}
  else if(c==='horn')this.sound.fx(s.mode==='car'?'carhorn':'horn');
  else if(c==='lights'){this.note(n.toggleLights());if(s.mode==='boat')n.readout()}
  else if(['map','tools','help','log','work','review'].includes(c))this.show(c);
  this.updateUI();this.save();w.force=true;
 }
 move(x,z,mode){
  const s=this.town;
  if(this.net){if(mode!=='boat'){this.note('Spoločný čln potrebuje vodu.');return}if(this.net.control()){this.net.action('jump',{x,z});this.action('close')}return}
  const prior=mode==='boat'?this.review.current():null;
  if(!s.jump(x,z,mode)){this.note('Toto miesto nie je dostupné.');return}
  this.level.view=0;this.world.center();this.world.force=true;
  if(mode==='boat'){this.review.finish(prior);this.sim.clearTrial()}
  this.sim.windAndWaves(0);this.sim.readout();
  this.resume=false;this.action('close');
 }
 drawer(title,body){$('#sheet').innerHTML=`<section class="drawer" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h2>${esc(title)}</h2>${button('close','Zavrieť · Esc','close')}</header>${body}</section>`}
 show(name){
  this.workshop.stop();this.review.stop();
  if(!this.page)this.resume=this.sim.running;
  this.touch.clear();this.page=name;$('#ui').dataset.page=name;
  if(this.net)this.net.clear();else this.sim.running=name==='log'&&!!this.resume&&!this.sim.loss;
  this.keys.clear();
  const s=this.town,n=this.sim,p=s.config;
  if(name==='seats'&&this.net){crewDrawer(this.net);return}
  if(name==='review'){this.review.open();return}
  if(name==='work'){this.workshop.begin();return}
  if(name==='log'){this.instruments.open();return}
  if(name==='tools'){
    this.drawer('Nastavenia fyziky',controls(this));updateFields(this);
  }else if(name==='map'){
   this.pilot.open();
  }else{
   const help=[['Pohyb a kormidlo','W A S D'],['Pádla, plachta, motor','1 2 3'],['Plná, skrátená, stiahnutá plachta','2 opakovane'],['Plyn motora · zadák','− / +'],['Strecha','4'],['LED lišta po pripojení','L'],['Plavebná komora','K'],['Presun hmotnosti','Q  E'],['Neutrál / stiahnuť plachtu','Medzerník'],['Poloha kamery','C'],['Rozhliadnuť sa','Ťah myšou'],['Vrátiť pohľad','Dvojklik'],['Mapa Šale a trasy','M'],['Nastavenia fyziky','T'],['Dielňa · porovnanie člnov','O'],['Merania a grafy','I'],['Záznam posledných 30 sekúnd','Y'],['Skupiny živých grafov','U'],['Zbaliť živé grafy','J'],['Zvuk','N'],['Signál','G'],['Vyliať vodu','B'],['Zmena vozidla','V'],['Dron dolu / hore','Q  E'],['Nová skúška','R'],['Skryť prístroje','Tab'],['Pauza','P']];
   this.drawer('Ovládanie',`<p>Pádla, plachtu a motor môžeš zapnúť aj súčasne. Pri motore zadák drží kormidlo a mení plyn posuvníkom alebo klávesmi − a +. Predák a hráč v strede pádlujú pomocou W a S. Tretie miesto otvoria zadák aj predák cez Posádku. Medzerník vráti motor do neutrálu.</p>${help.map(([a,b])=>`<div class="rule">${a}<kbd>${b}</kbd></div>`).join('')}<p>Simulátor vychádza z projektu Člnota. Výpočty a modelové údaje nenahrádzajú skúšku člna na vode.</p>`);
  }
 }
 change(a){changeOption(this,a)}
 refreshPanel(){if(this.page==='seats'&&this.net)crewDrawer(this.net);if(this.page==='tools')mirror(this);if(this.page==='work')this.workshop.refresh()}
 changedBy(ev){text('changeBy',(labels[ev.seat]||'Posádka')+' · '+ev.text)}
 updateUI(){
   const s=this.excursion||this.town,b=s.mode==='boat',n=this.sim;
   const updateMode=this.oldMode!==s.mode;
   if(updateMode){
    $('#drive').hidden=!b;$('#vehicles').hidden=b;
    $('#currentBox').hidden=!b;$('#gas').parentElement.hidden=!b;
    $('#heel').parentNode.hidden=!b;$('#free').parentNode.hidden=!b;
    $('#draft').parentNode.hidden=!b;
    this.oldMode=s.mode;
   }
   text('area',b?(s.station<11000?'Váh · Šaľa':s.street||s.river||'Váh'):s.street||'Šaľa');
   const lock=$('#lock');lock.hidden=!b||!s.lock;
   if(!lock.hidden){const a=s.lock;lock.disabled=a.phase!=='ready';lock.textContent=a.name+' · '+a.label+(a.remaining>0?' · '+Math.ceil(a.remaining)+' s':a.phase==='ready'?' · K':'')}
   if(this.page==='tools')updateFields(this);
   this.pilot?.update();this.instruments?.paint();this.touch?.paint(s);
   if(this.net){this.net.paint();}
   selected('roof',s.config.canopy);
   text('where',b?(s.km!=null?'Úsek Kráľová   /   '+fmt(s.km,2)+' km':fmt((s.station||0)/1000,2)+' km · '+(s.river||'Váh')):'Šaľa   /   '+DRIVES[s.mode]);
   number('speed',fmt(abs(s.speed)*3.6),'km/h');number('heading',deg((s.yaw+(s.convergence||0))*180/PI),'');
   if(b){
    number('heel',fmt(abs(s.roll)*180/PI)+'°',abs(s.roll)<.003?'':s.roll>0?'P':'Ľ');
    number('free',fmt(s.freeboard*100),'cm');number('draft',fmt(s.draft*100),'cm');
    $('#free').classList.toggle('alert',s.margin<.07);
    text('flow',fmt((s.current||0)*3.6)+' km/h');
    selected('motor',engine(s));selected('paddle',paddles(s));selected('sail',!!rig(s));
    const pct=round(s.throttle*100);
    const gas=$('#gas');gas.parentElement.hidden=!engine(s);
    gas.disabled=!!s.lock?.active||!!(this.net&&this.net.seat!==0);
    if(!this.gasHeld)gas.value=pct;
    if(!this.gasHeld)text('gasPct',pct+' %');
    text('sailName',s.power==='reef'?'Skrátená':'Plachta');
   }
   text('wind',fmt(s.wind)+' km/h');text('watch',clock(n.elapsed));
   text('sailing',b?(engine(s)?(this.net?.seat>0?(paddles(s)?'W  Záber   ·   Q / E  Vyvážiť':'2  Plachta   ·   Q / E  Vyvážiť'):'− / +  Plyn   ·   A / D  Smer'):paddles(s)?'W  Záber   ·   A / D  Smer':rig(s)?modes[s.power]+'  ·  Q / E  Vyvážiť':'Voľný dojazd'):s.mode==='fly'?'Q / E  Výška   ·   ⇧  Rýchlejšie':'W / S  Pohyb   ·   A / D  Smer');
   $('#release').hidden=!!this.excursion||n.running||!!this.page||!!(this.net&&this.net.seat<0);
   if(!n.running)$('#release span').textContent=n.loss?'Nová skúška':n.time>0?'Pokračovať':'Spustiť simuláciu';
   if(!n.running){$('#release kbd').textContent=n.loss?'R':'W';$('#release').dataset.act=n.loss?'reset':'pause'}
   if(this.mute!==this.settings.muted){this.mute=this.settings.muted;$('[data-act=audio]').innerHTML=icon(this.mute?'mute':'sound')}
   if(this.playing!==n.running){this.playing=n.running;$('[data-act=pause]').innerHTML=icon(n.running?'pause':'play')}
 }
 frame(now){
  const id=requestAnimationFrame(this.frame);
  if(document.hidden)return;
  if(this.last&&now-this.last<(this.dev?32:16.0))return;
  const n=this.sim,s=this.town,w=this.world,dt=clamp((now-(this.last||now))*.001,0,.14);
  this.last=now;
  if(this.net){this.net.interpolate(now);this.net.input()}else if(n.running){
   const keys=this.input(),delta=dt*(s.mode==='boat'?s.config.speed:1);
   const count=max(1,Math.ceil(delta*60));
   for(let j=0;j<count;j++)n.step(keys,delta/count,this.emit);
   if(now>this.autosave){this.save();this.autosave=now+4000}
  }
  const local=this.excursion;
  if(local){
   local.config=s.config;local.wind=s.wind;local.wave=s.wave;local.waterLevel=s.waterLevel;
   if(!this.page){
    const steps=max(1,Math.ceil(dt*60)),keys=this.input();
    for(let i=0;i<steps;i++)local.step(keys,dt/steps,this.emit);
    this.localTime+=dt;
   }
  }
  if(now>this.next){this.updateUI();this.next=now+80}
  if(!local&&!n.running&&!w.force&&!w.drag&&now<this.redraw&&(!w.pendingImage||now-this.lastPaint<320))return;
  w.pendingImage=false;this.lastPaint=now;
  this.redraw=now+(this.dev?1800:4500);
  w.draw(local?this.localTime:n.time,n.running||local?dt:0);
  const focus=local||s,playing=local?!this.page:n.running;
  this.sound.update({scene:!playing?'pause':focus.mode==='boat'?'river':focus.mode,dt,speed:abs(focus.speed),drive:s.power,crew:s.crewInput??s.soloInput,people:s.config.people,motorOn:engine(s),paddleOn:paddles(s),wind:s.wind,rain:s.config.rain,throttle:abs(s.throttle),
    effort:focus.mode==='boat'?s.stroke:Number(this.input().boost),storm:0,hull:100,state:s,boat:w.boat,camera:w.camera});
 }
}
