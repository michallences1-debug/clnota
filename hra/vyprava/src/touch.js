import {button,icon} from './icons.js';
const pad=(key,label,name,symbol)=>`<button type="button" class="pad" aria-label="${label}" data-hold="${key}">${symbol?icon(symbol,24):''}${name}</button>`;
export const touchHUD=()=>`<div id="touch">
 <div class="twin port">
  <div class="padExtra">${pad('KeyQ','Vyvážiť doľava alebo znížiť výšku','Q')+pad('KeyE','Vyvážiť doprava alebo zvýšiť výšku','E')}</div>
  <div>${pad('KeyA','Doľava','','left')+pad('KeyD','Doprava','','right')}</div>
 </div>
 <div class="twin star">
  <div class="padExtra">${button('bail','Vyliať vodu','water')+button('lights','Svetlá','','LED')+pad('Space','Neutrál','N')}</div>
  <div>${pad('KeyS','Cúvať alebo brzdiť','','down')+pad('KeyW','Vpred','','up')}</div>
 </div>
</div>`;
export class Touch{
 constructor(app){
   this.app=app;this.active=new Map();this.keys=new Set();
   const panel=this.node=document.getElementById('touch');
   const release=e=>{
     const held=this.active.get(e.pointerId);
     if(!held)return;
     this.active.delete(e.pointerId);
     if(![...this.active.values()].includes(held)){
       this.keys.delete(held.dataset.hold);held.classList.remove('held');
     }
     app.net?.input();
   };
   panel.addEventListener('pointerdown',e=>{
    const el=e.target.closest('button[data-hold]');
    if(!el||app.page||e.button!==0)return;
    e.preventDefault();el.setPointerCapture(e.pointerId);el.classList.add('held');
    const key=el.dataset.hold;
    this.active.set(e.pointerId,el);this.keys.add(key);
    app.activate();
    if(!app.excursion&&!app.sim.running&&!app.sim.loss&&['KeyW','KeyS','KeyA','KeyD'].includes(key)){
      if(app.net)app.net.action('start');else app.action('pause');
    }
    app.net?.input();
   });
   for(const name of ['pointerup','pointercancel','lostpointercapture'])panel.addEventListener(name,release);
   panel.addEventListener('contextmenu',e=>e.preventDefault());
   for(const name of ['blur','pagehide'])window.addEventListener(name,()=>this.clear());
   document.addEventListener('visibilitychange',()=>{if(document.hidden)this.clear()});
 }
 clear(){
  this.active.forEach(k=>k.classList.remove('held'));this.active.clear();this.keys.clear();
 }
 paint(s){
  const panel=this.node;
  const boat=s.mode==='boat';
  panel.hidden=boat&&!!(this.app.net&&this.app.net.seat<0);
  const key=s.mode+':'+s.power+':'+s.config?.lightbar+':'+!!s.motorOn+':'+(s.litres>.01);
  if(this.prev===key)return;
  this.prev=key;
  const show=(q,yes)=>panel.querySelector(q).hidden=!yes;
  show('.port .padExtra',boat||s.mode==='fly');
  show('[data-act=bail]',boat&&s.litres>.01);
  show('[data-act=lights]',boat&&s.config?.lightbar!=='off'||s.mode==='car');
  show('[data-hold=Space]',s.mode==='car'||boat&&(s.motorOn||['motor','sail','reef'].includes(s.power)));
  panel.querySelector('[data-hold=KeyQ]').textContent=boat?'Ľ':'−';
  panel.querySelector('[data-hold=KeyE]').textContent=boat?'P':'+';
 }
}
