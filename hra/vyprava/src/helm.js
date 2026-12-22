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
const saveKey='clnota.local.v1',devKey='clnota.dev.preview';
const get=(k,s='localStorage')=>{try{return JSON.parse(window[s].getItem(k))}catch{return null}};
const put=(k,v,s="localStorage")=>{try{window[s].setItem(k,JSON.stringify(v));return true}catch{return false}};
const measure=(id,label,cls='')=>`<section class="${cls}"><small>${label}</small><b id="${id}"></b></section>`;
const ops={paddle:'Pádla',sail:'Plachta',motor:'Motor'};
const symbol={boat:'boat',car:'wheel',walk:'walk',fly:'fly'};
const hud=()=>`<div class="hud">
 <div class="corner nw mark">${icon('boat',38)}<div><h1 id="area">Šaľa</h1><div id="where" class="minor">Váh</div></div></div>
 <nav class="corner ne instrument">
 ${button('tools','Skúška člna a počasie · T','tools','<span>Skúška</span>')}
 ${button('map','Mapa a presun · M','map')}
 ${button('camera','Pohľad · C','camera')}
 ${button('audio','Zvuk · N','mute')}
 ${button('help','Ovládanie · H','help')}
 ${button('full','Celá obrazovka · F','full')}
 ${button('pause','Spustiť alebo pozastaviť · P','play')}
 </nav>
 <div class="meters"><span>${icon('wind')}<b id="wind"></b></span><span id="currentBox">${icon('water')}<b id="flow"></b></span><span id="watch"></span></div>
 <div class="corner sw instrument measure">
 ${measure('speed','Rýchlosť')+measure('heading','Kurz')+measure('heel','Náklon')+measure('free','Voľný bok')+measure('draft','Ponor','cap')}</div>
 <div class="corner se navigation"><div id="sailing"></div><div class="instrument controls" id="drive">
 ${Object.entries(ops).map(([m,title],i)=>button(m,title+' · '+(i+1),m,`<span>${title}</span>`)).join('')}
 </div><div id="vehicles" class="instrument controls" hidden>${Object.keys(symbol).map(m=>button(m,DRIVES[m],symbol[m],DRIVES[m])).join('')}</div></div>
 <button id="release" data-act="pause">${icon('play',18)}<span>Spustiť simuláciu</span><kbd>W</kbd></button>
 <div class="credit"><span>© OpenStreetMap contributors · Ortofotomozaika SR © GKÚ Bratislava, NLC</span><span><span id="buildId"></span> · Modelové údaje · neslúži na navigáciu</span></div>
 <div id="touch"></div>
 </div><div id="sheet"></div>`;
function number(id,val,unit){const n=$('#'+id);let html=val+` <em>${unit}</em>`;if(n.innerHTML!==html)n.innerHTML=html}
function text(id,v){let a=$('#'+id);if(a&&a.textContent!==String(v))a.textContent=v}
function selected(cmd,active){const a=$('[data-act="'+cmd+'"]');if(a&&a.getAttribute('aria-pressed')!==String(active))a.setAttribute('aria-pressed',active)}
export class Helm {
 constructor(dev=false){
  this.dev=dev;this.sound=new Sound();
  this.settings={quality:dev?'medium':matchMedia('(pointer:coarse)').matches?'medium':'high',volume:.63,music:0,muted:false,motion:true};
  this.keys=new Set();this.last=0;this.next=0;this.page='';this.locked=false;this.autosave=0;
  this.frame=this.frame.bind(this);this.emit=this.emit.bind(this);
 }
 async start(){
  const initial=this.dev&&get(devKey,'sessionStorage'),remember=get(saveKey);
  const old=initial||remember;
  const {quality,volume,muted,motion}=old?.prefs||{};
  if(['high','medium','low'].includes(quality)&&(!this.dev||quality!=='high'))this.settings.quality=quality;
  if(Number.isFinite(volume))this.settings.volume=clamp(volume);
  if(muted!=null)this.settings.muted=!!muted;
  if(motion!=null)this.settings.motion=!!motion;
  const s=this.town=await makeTown(old?.visited);
  s.jump(105,-1225,'boat');
  this.world=new Stage($('#world'),this.settings);this.level=new City(s);
  this.sim=new Skipper(s,old?.config);
  if(old&&old.v===1&&Number.isFinite(old.x)&&Number.isFinite(old.z)&&Object.hasOwn(symbol,old.mode)){
    this.restore(old,!!initial);
  }
  this.world.load(this.level);
  this.sound.set(this.settings);
  this.world.draw(this.sim.time,1/60);
  $('#ui').innerHTML=hud();text('buildId',this.dev?'Vývoj':'V '+(document.documentElement.dataset.version||'lokálna'));this.connect();this.updateUI();
  requestAnimationFrame(this.frame);
  setTimeout(()=>this.world.force=true,400);
  return this;
 }
 restore(v,live=false){
  const s=this.town;
  if(!s.jump(v.x,v.z,v.mode))return;
  if(v.mode==='fly'&&Number.isFinite(v.y))s.y=clamp(v.y,5,1200);
  if(Number.isFinite(v.yaw))s.yaw=v.yaw;
  if(['paddle','sail','reef','motor'].includes(v.power))this.sim.power(v.power);
  for(const name of ['u','s','r','w','rw'])if(Number.isFinite(v.ship?.[name]))s.ship[name]=v.ship[name];
  s.roll=s.ship.r;
  s.throttle=Number(v.throttle)||0;
  s.litres=clamp(+v.litres||0,0,500);
  this.sim.elapsed=clamp(+v.elapsed||0,0,1e9);this.sim.time=this.sim.elapsed;
  this.sim.length=max(0,+v.length||0);
  this.sim.running=live&&!!v.running;
  this.level.view=[0,1,2].includes(v.view)?v.view:0;
  this.sim.windAndWaves(0);this.sim.readout();
 }
 snapshot(){
  const {x,y,z,mode,yaw,power,visited,config,ship,litres,throttle}=this.town;
  const {length,elapsed,running}=this.sim;
  return {v:1,x,y,z,mode,yaw,power,visited,config,ship,litres,throttle,length,elapsed,running,prefs:this.settings,view:this.level.view};
 }
 save(){
  if(!this.sim)return;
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
   if(type==='info'||type==='stop')this.note(arg,3500);
   if(type==='crash')this.note(typeof arg==='string'?arg:'Kontakt s brehom');
   if(['crash','bail','splash','scrape','carhorn','horn','mode'].includes(type))this.sound.fx(type);
 }
 activate(){this.sound.init();this.sound.set(this.settings)}
 connect(){
   const w=this.world,k=this.keys;
   addEventListener('resize',()=>{w.resize();this.mapDraw?.()});
   addEventListener('pagehide',()=>this.save());
   addEventListener('blur',()=>{k.clear();w.drag=false;this.sim.running=false});
   document.addEventListener('visibilitychange',()=>{
    if(document.hidden){k.clear();this.save();this.last=0;this.sim.running=false}
   });
   $('#ui').addEventListener('click',e=>{
    const a=e.target.closest('button[data-act]');
    if(!a||a.disabled)return;
    this.activate();this.action(a.dataset.act);a.blur();
   });
   $('#ui').addEventListener('change',e=>this.change(e.target));
   $('#ui').addEventListener('input',e=>{
     let a=e.target,b=a.closest('.sg')?.querySelector('.value');
     if(b)b.textContent=a.value+' '+(a.dataset.unit||'');
   });
   window.addEventListener('keydown',e=>{
     if(e.metaKey||e.ctrlKey||e.altKey||e.target.matches('input,textarea,select'))return;
     if(['Space','ArrowLeft','ArrowUp','ArrowDown','ArrowRight','Tab'].includes(e.code))e.preventDefault();
     if(e.repeat)return;
     this.activate();
     const cmd={Digit1:'paddle',Digit2:'sail',Digit3:'motor',KeyC:'camera',KeyH:'help',KeyM:'map',KeyP:'pause',KeyN:'audio',
      KeyR:'reset',KeyT:'tools',KeyV:'next',KeyF:'full',KeyB:'bail',KeyL:'lights',KeyG:'horn',KeyI:'log',Tab:'ui',Escape:this.page?'close':'pause'}[e.code];
     if(this.page){if(['close',this.page].includes(cmd))this.action('close');return}
     if(cmd){this.action(cmd);return}
     k.add(e.code);
     if(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)&&!this.sim.running&&!this.sim.loss){this.action('pause');k.add(e.code)}
   });
   addEventListener('keyup',e=>k.delete(e.code));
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
  const k=this.keys,has=(a,b)=>k.has(a)||k.has(b);
  return {steer:+has('KeyD','ArrowRight')-has('KeyA','ArrowLeft'),boost:has('KeyW','ArrowUp'),brake:has('KeyS','ArrowDown'),
   lean:+k.has('KeyE')-k.has('KeyQ'),hand:k.has('Space'),up:k.has('KeyE'),down:k.has('KeyQ'),sprint:has('ShiftLeft','ShiftRight')};
 }
 action(c){
  const w=this.world,s=this.town,l=this.level,n=this.sim;
  if(c==='close'){
   $('#sheet').replaceChildren();this.page='';this.keys.clear();
   n.running=this.resume&&!n.loss;this.resume=false;
  }else if(c==='pause'){
   if(n.loss){this.note(n.loss+' · R na novú skúšku');return}
   n.running=!n.running;
   this.keys.clear();
  }else if(c==='ui')$('.hud').classList.toggle('hidden');
  else if(c==='camera'){l.changeView();this.note(VIEWS[s.mode][l.view],1150)}
  else if(c==='full'){
   const d=document;
   if(d.fullscreenElement||d.webkitFullscreenElement)(d.exitFullscreen||d.webkitExitFullscreen)?.call(d);
   else (d.documentElement.requestFullscreen||d.documentElement.webkitRequestFullscreen)?.call(d.documentElement)?.catch(()=>this.note('Celú obrazovku zapneš v prehliadači.'));
  }else if(c==='audio'){this.settings.muted=!this.settings.muted;this.sound.set(this.settings)}
  else if(c==='reset'){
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
    n.power(c);this.sound.fx('mode');this.note(modes[s.power],1000);
  }else if(c==='bail'){if(n.bail())this.emit('bail');else this.note('Vedro · v člne nie je voda.')}
  else if(c==='horn')this.sound.fx(s.mode==='car'?'carhorn':'horn');
  else if(c==='lights')s.lights=!s.lights;
  else if(['map','tools','help','log'].includes(c))this.show(c);
  this.updateUI();this.save();w.force=true;
 }
 move(x,z,mode){
  const s=this.town;
  if(!s.jump(x,z,mode)){this.note('Toto miesto nie je dostupné.');return}
  this.level.view=0;this.world.center();this.world.force=true;
  this.sim.windAndWaves(0);this.sim.readout();
  this.resume=false;this.action('close');
 }
 drawer(title,body){$('#sheet').innerHTML=`<section class="drawer" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h2>${esc(title)}</h2>${button('close','Zavrieť · Esc','close')}</header>${body}</section>`}
 show(name){
  if(!this.page)this.resume=this.sim.running;
  this.page=name;this.sim.running=false;this.keys.clear();
  const s=this.town,n=this.sim,p=s.config;
  const item=(k,name,min,max,unit)=>`<label class="sg"><div><span>${name}</span><b class="value">${p[k]} ${unit}</b></div><input type="range" min="${min}" max="${max}" data-option="${k}" data-unit="${unit}" value="${p[k]}"></label>`;
  const check=(k,name)=>`<label class="rule">${name}<input type="checkbox" data-option="${k}" ${p[k]?'checked':''}></label>`;
  if(name==='tools'){
    this.drawer('Skúška člna',`<p>Trup 4,70 × 1,35 m · 110 kg. Vypočítané hodnoty sú modelové odhady.</p>
     <h3>Sústava · <span id="weight">${n.boat.m}</span> kg</h3>
     ${item('people','Počet osôb',1,3,'× 90 kg')+item('cargo','Náklad vrátane výstroja',0,330,'kg')+check('motor','Závesný motor')+check('tanks','Bočné kanistre')}
     <h3>Podmienky na Váhu</h3>
     ${item('wind','Vietor',0,90,'km/h')+item('windBearing','Smer odkiaľ fúka',0,360,'°')+item('gust','Nárazy vetra',0,90,'%')+item('flow','Prietok',40,380,'m³/s')+item('fetch','Rozbeh vĺn',10,3500,'m')}
     <p>Hĺbka a prúd sú odhadnuté. V hre sa nepoužívajú živé merania.</p>
     ${button('close','Späť na vodu','back','Späť k simulácii','action')}`);
  }else if(name==='map'){
   this.drawer('Šaľa · 1 : 1',`<div class="jump">${Object.keys(symbol).map(m=>button(m,DRIVES[m],symbol[m],DRIVES[m])).join('')}</div><h3>Prejsť na miesto</h3>${places.map(a=>button('jump.'+a.id,a.name,symbol[a.mode],a.name,'place')).join('')}<p>Ortofotomozaika SR © GKÚ Bratislava, NLC. Budovy © GKÚ Bratislava. © OpenStreetMap contributors.</p>`);
  }else{
   const help=[['Pohyb a kormidlo','W A S D'],['Pádla, plachta, motor','1 2 3'],['Skrátiť plachtu','2 znovu'],['Presun hmotnosti','Q  E'],['Neutrál / stiahnuť plachtu','Medzerník'],['Poloha kamery','C'],['Rozhliadnuť sa','Ťah myšou'],['Vrátiť pohľad','Dvojklik'],['Mapa Šale','M'],['Nastavenie skúšky','T'],['Vyliať vodu','B'],['Zmena vozidla','V'],['Dron dolu / hore','Q  E'],['Nová skúška','R'],['Skryť prístroje','Tab'],['Pauza','P']];
   this.drawer('Ovládanie',`<p>Na pádlach drž W pre zábery. Pri motore W a S menia polohu plynu, ktorá potom zostáva nastavená. Dvojitým stlačením 2 zmenšíš plachtu.</p>${help.map(([a,b])=>`<div class="rule">${a}<kbd>${b}</kbd></div>`).join('')}<p>Simulátor vychádza z projektu Člnota. Výpočty a modelové údaje nenahrádzajú skúšku člna na vode.</p>`);
  }
 }
 change(a){
  if(!a.dataset.option)return;
  this.sim.configure({...this.town.config,[a.dataset.option]:a.type==='checkbox'?a.checked:+a.value});
  text('weight',this.sim.boat.m);this.world.force=true;this.updateUI();this.save();
 }
 updateUI(){
   const s=this.town,b=s.mode==='boat',n=this.sim;
   const updateMode=this.oldMode!==s.mode;
   if(updateMode){
    $('#drive').hidden=!b;$('#vehicles').hidden=b;
    $('#currentBox').hidden=!b;
    $('#heel').parentNode.hidden=!b;$('#free').parentNode.hidden=!b;
    $('#draft').parentNode.hidden=!b;
    this.oldMode=s.mode;
   }
   text('area',b?'Váh · Šaľa':s.street||'Šaľa');
   text('where',b?(s.km!=null?'Úsek Kráľová   /   '+fmt(s.km,2)+' km':'Váh'):'Šaľa   /   '+DRIVES[s.mode]);
   number('speed',fmt(abs(s.speed)*3.6),'km/h');number('heading',deg(s.yaw*180/PI),'');
   if(b){
    number('heel',fmt(abs(s.roll)*180/PI)+'°',abs(s.roll)<.003?'':s.roll>0?'P':'Ľ');
    number('free',fmt(s.freeboard*100),'cm');number('draft',fmt(s.draft*100),'cm');
    $('#free').classList.toggle('alert',s.margin<.07);
    text('flow',fmt((s.current||0)*3.6)+' km/h');
    for(const k of Object.keys(ops))selected(k,k===s.power||(k==='sail'&&s.power==='reef'));
   }
   text('wind',fmt(s.wind)+' km/h');text('watch',clock(n.elapsed));
   text('sailing',b?(s.power==='motor'?'Plyn '+round(s.throttle*100)+' % · W / S':s.power==='paddle'?'W  Záber   ·   A / D  Smer':modes[s.power]+'  ·  Q / E  Vyvážiť'):s.mode==='fly'?'Q / E  Výška   ·   ⇧  Rýchlejšie':'W / S  Pohyb   ·   A / D  Smer');
   $('#release').hidden=n.running||!!this.page;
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
  if(n.running){
   const keys=this.input(),delta=dt*(s.mode==='boat'?s.config.speed:1);
   const count=max(1,Math.ceil(delta*60));
   for(let j=0;j<count;j++)n.step(keys,delta/count,this.emit);
   if(now>this.autosave){this.save();this.autosave=now+4000}
  }
  if(now>this.next){this.updateUI();this.next=now+80}
  if(!n.running&&!w.force&&!w.drag&&now<this.redraw)return;
  this.redraw=now+1800;
  w.draw(n.time,n.running?dt:0);
  this.sound.update({scene:!n.running?'pause':s.mode==='boat'?'river':s.mode,dt,speed:abs(s.speed),drive:s.power,wind:s.wind,
    effort:s.mode==='boat'?(s.power==='paddle'?s.stroke:abs(s.throttle)):Number(this.keys.has('KeyW')),storm:0,hull:100});
 }
}
