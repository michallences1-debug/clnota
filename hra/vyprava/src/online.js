// The browser owns its camera and keys only. The server owns the entire boat.
const storageKey='clnota-seat-v1';
const read=()=>{try{return JSON.parse(sessionStorage.getItem(storageKey))||{}}catch{return {}}};
const store=v=>{try{sessionStorage.setItem(storageKey,JSON.stringify(v))}catch{}};
import {labels,anchors,crewDrawer} from './seating.js';
const address=hash=>{try{history.replaceState(history.state,'',location.pathname+location.search+hash)}catch{}};
import {Playback,animateBoat} from './playback.js';
export class CrewLink{
 constructor(app){
  this.app=app;this.seat=-1;this.present=[false,false];this.occupied=[false,false];this.status='Pripájam…';
  this.playback=new Playback();this.queue=this.playback.frames;this.serial=null;this.no=0;this.forced='#pozorovatel'===location.hash;
  this.votes=[false,false];this.solo=location.hash==='#sam';this.own=[false,false];
  // Duplicating a tab can copy sessionStorage, including an old seat key.
  // Reserve automatic takeover for a reload or a reconnect in this tab.
  this.fresh=performance.getEntriesByType('navigation')[0]?.type==='navigate';
  this.firstState=new Promise(done=>this.finish=done);
  this.lostAt=performance.now();
  this.paint();this.connect();
  this.watch=setInterval(()=>this.check(),500);
  addEventListener('online',()=>{if(!this.connected&&![0,1].includes(this.ws?.readyState))this.connect()});
  this.timer=setInterval(()=>this.input(false),140);
  addEventListener('pagehide',()=>{this.away=true;this.clear();this.ws?.close()});
  addEventListener('pageshow',e=>{if(e.persisted){this.away=false;this.offline();this.connect()}});
 }
 send(x){
  if(this.ws?.readyState!==1||this.ws.bufferedAmount>32000)return false;
  this.ws.send(JSON.stringify(x));return true;
 }
 connect(){
  if(this.away)return;
  clearTimeout(this.retry);this.lastSignal=performance.now();
  this.connected=false;
  const u=new URL('./posadka',location.href);u.protocol=location.protocol==='https:'?'wss:':'ws:';
  let ws;
  try{ws=this.ws=new WebSocket(u)}
  catch{this.offline();this.later();return}
  ws.addEventListener('message',e=>{
   if(this.ws!==ws)return;
   let m;try{m=JSON.parse(e.data)}catch{return}
   if(m.type==='hello'||m.type==='crew'){
    this.occupied=m.occupied;this.own=m.own||[false,false];this.votes=m.votes||[false,false];
   }
   if(m.type==='hello'){
    this.serial=null;this.revision=null;
    this.stale=false;
    if(m.version!==document.documentElement.dataset.version){
     if(!this.stale)this.app.note('Na serveri je iná verzia. Skontrolujem aktualizáciu.');
     this.stale=true;
    }
    if(this.solo)this.send({type:'join',seat:-1});
    else this.savedSeat();
   }else if(this.solo){
    // A disconnected trial may watch for recovery, but never takes a seat,
    // transmits inputs, replaces the stored key or consumes shared telemetry.
    if(m.type==='state'){
     this.lastSignal=performance.now();this.connected=true;this.no=0;
     this.present=m.present;this.paint();
    }
   }else if(m.type==='seat'){
    const previous=this.seat;
    this.seat=m.seat;
    if(this.seat>=0&&previous<0&&!this.app.excursion)this.app.level.view=0;
    if(m.closed){
      this.forced=true;this.waiting=null;this.clear();address('#pozorovatel');
      this.app.note('Stred sa zatvoril. Ďalej môžeš sledovať posádku.',4900);
    }
    if(m.moved){
     this.forced=true;this.waiting=null;this.clear();address('#pozorovatel');
     this.app.note('Ovládanie si prevzal v inej karte. Tu sleduješ plavbu.',4800);
    }
    // A server-side hold may still be expiring. Keep the requested seat and
    // its one-use recovery token while temporarily watching.
    if(this.seat>=0){
     this.waiting=null;this.forced=false;
     address(anchors[this.seat]);
    }else if(this.forced)address('#pozorovatel');
    if(this.seat>=0||this.waiting==null)store({seat:this.seat,key:m.key,observe:this.forced});
    this.status='';this.ready=true;
    this.app.town.seat=Math.max(0,this.seat);
    this.app.world.center();this.app.world.force=true;
    if(this.seat<0&&(!this.forced||m.moved||m.closed))this.app.level.view=1;
    this.paint();
   }else if(m.type==='busy'){
    if(this.seat<0){
      const old=read();
      this.waiting=!m.locked&&old.seat===m.seat&&!old.observe&&!this.forced&&!this.own[m.seat]?m.seat:null;
      this.join(-1);
    }
    this.app.note(m.locked?'Stred otvoria zadák a predák cez Posádku.':'Toto miesto už niekto obsadil. Voľné miesto si vyber hore.');
   }else if(m.type==='crew'){
    this.paint();
    if(this.waiting!=null&&!this.occupied[this.waiting]&&this.seat<0){
     const wanted=this.waiting;this.waiting=null;this.join(wanted,read().key);
    }
   }else if(m.type==='history'){
     if(this.recordEpoch!=null&&this.recordEpoch!==m.epoch)this.app.review.finish();
     const rec=this.app.sim.record;rec.reset();this.recordEpoch=m.epoch;
     for(const row of m.rows||[])rec.push(row);
   }else if(m.type==='state')this.receive(m);
   else if(m.type==='warn')this.app.note(m.text);
  });
  ws.addEventListener('close',()=>{
   if(this.ws!==ws||this.away)return;
   this.offline();this.later();
  });
 }
 check(){
  if(this.away)return;
  const now=performance.now();
  if(this.ws&&this.ws.readyState<2&&now-this.lastSignal>5700){
    // A silent socket can remain OPEN for minutes after losing Wi-Fi.
    const dead=this.ws;this.ws=null;dead.close();
    this.offline();this.later();
  }
  if(!this.solo&&!this.connected&&!this.offer&&now-this.lostAt>=10000){
   this.offer=true;this.paint();
  }
 }
 later(){clearTimeout(this.retry);this.retry=setTimeout(()=>this.connect(),Math.min(6000,600*1.6**this.no++))}
 offline(){
  if(this.connected)this.lostAt=this.lastSignal;
  this.connected=false;this.ready=false;this.status='Obnovujem spojenie…';this.seat=-1;
  this.present=[false,false];this.occupied=[false,false];this.own=[false,false];this.votes=[false,false];
  if(!this.solo){
    const a=this.app;
    a.sim.running=false;this.clear();
    const last=this.queue.at(-1)?.data;
    if(last)this.apply(last);
    this.playback.reset();a.world.force=true;
  }
  this.paint();
 }
 savedSeat(){
  const saved=read();
  const desired=anchors.includes(location.hash)?anchors.indexOf(location.hash):undefined;
  const known=Number.isInteger(saved.seat)&&!!anchors[saved.seat];
  const fresh=this.fresh;this.fresh=false;
  const preferred=desired??(known?saved.seat:undefined);
  const duplicate=this.own.some(Boolean)&&(preferred==null||this.own[preferred]&&(fresh||!known));
  const observer=this.forced||duplicate||(saved.observe&&desired==null);
  const seat=observer?-1:preferred??this.occupied.slice(0,2).indexOf(false);
  this.join(seat,seat===saved.seat?saved.key:undefined);
 }
 trial(){
  if(this.solo||!this.ready&&!this.offer)return;
  const a=this.app;
  if(a.page)a.action('close');
  if(a.excursion)a.pilot.board();
  this.clear();
  if(this.seat>=0)this.send({type:'leave'});
  const dead=this.ws;this.ws=null;dead?.close();
  a.review.finish();this.recordEpoch=null;
  this.solo=true;this.ready=false;this.connected=false;this.waiting=null;this.seat=-1;a.net=null;
  address('#sam');this.playback.reset();
  a.sim.running=false;a.town.seat=0;a.town.crewInput=null;a.town.soloInput=null;a.town.throttle=0;
  a.sim.record.reset();a.sim.readout();
  a.world.center();a.world.force=true;
  this.paint();a.updateUI();a.save();this.connect();
  a.note('Samostatná skúška · tvoje zmeny zostanú len tu. W spustí jazdu.',5300);
 }
 returnToCrew(){
  if(!this.solo)return;
  const a=this.app;
  if(!this.connected||this.ws?.readyState!==1){
    a.note('Server je zatiaľ nedostupný. Skúška pokračuje.');
    if(this.ws?.readyState!==0&&this.ws?.readyState!==1)this.connect();
    return;
  }
  if(a.page)a.action('close');
  this.clear();
  const previous=read();
  address(this.forced||previous.observe?'#pozorovatel':anchors[previous.seat]||'');
  a.review.finish();this.recordEpoch=null;
  this.solo=false;this.offer=false;this.ready=false;this.connected=false;
  this.lostAt=this.lastSignal=performance.now();this.status='Nastupujem…';
  this.serial=null;this.revision=null;this.playback.reset();
  a.net=this;a.sim.running=false;a.sim.record.reset();
  a.town.soloInput=null;
  a.level.view=0;a.world.force=true;
  this.savedSeat();this.paint();
 }
 join(seat,key,take){
  this.app.keys.clear();this.app.touch?.clear();this.sent='';
  this.send({type:'join',seat,key,take});
 }
 choose(i){
  if(i===this.seat)return;
  this.forced=i===-1;this.waiting=null;
  this.join(i,undefined,this.own[i]||undefined);
 }
 control(){
  if(!this.ready||this.seat<0){this.app.note(this.status||'Vyber si voľné miesto na člne.');return false}
  return true;
 }
 action(name,extra={}){
  if(!this.control())return;
  this.send({type:'action',name,...extra});
 }
 change(key,value){
   if(this.control())this.send({type:'set',key,value});
 }
 clear(){
  this.app.keys.clear();this.app.touch?.clear();this.input(true);
 }
 input(changed=true){
   if(!this.ready||this.solo||this.seat<0)return;
   const a=this.app;
   const {boost,brake,hand,steer,lean,gas=0}=a.page||a.excursion||document.hidden?{boost:false,brake:false,hand:false,steer:0,lean:0}:a.input();
   const v={type:'input',boost,brake,hand,steer,lean,gas},sig=JSON.stringify(v);
   if(changed&&this.sent===sig)return;
   if(this.send(v))this.sent=sig;
 }
 receive(m){
   if(!this.ready)return;
   this.lastSignal=performance.now();this.connected=true;this.no=0;this.offer=false;
   const a=this.app,n=a.sim,s=a.town;
   const first=this.serial===null,teleport=this.epoch!==m.epoch;
   if(this.recordEpoch!=null&&this.recordEpoch!==m.epoch)a.review.finish();
   this.epoch=m.epoch;
   if(first||teleport){s.mode='boat';s.power=m.boat.power;s.x=m.boat.x;s.z=m.boat.z;s.yaw=m.boat.yaw}
   if(this.revision!==m.revision){
    this.revision=m.revision;n.configure(m.config,false);
    a.refreshPanel?.();a.world.force=true;
   }
   if(this.recordEpoch!==m.epoch){n.record.reset();this.recordEpoch=m.epoch}
   if(m.samples)for(const r of m.samples)n.record.push(r);
   if(!n.record.last)n.record.sample(m.boat,m.elapsed,true);
   this.present=m.present;this.paint();
   n.running=m.running;n.loss=m.loss;n.stats=m.stats;n.length=m.length;
   if(teleport)a.world.center();
   if(!first){
    for(const ev of m.changes)if(ev.n>this.serial){
      a.instruments?.event(ev);
      if(ev.seat===-1)a.emit(ev.event,ev.text);
      else {
       if(!(ev.event==='set'&&a.page==='tools')&&(ev.event==='set'||ev.seat!==this.seat))a.note(labels[ev.seat]+' · '+ev.text);
       if(['horn','bail','mode'].includes(ev.event))a.sound.fx(ev.event);
       if(ev.event==='set'&&a.page==='tools')a.changedBy?.(ev);
      }
    }
   }
   if(m.changes.length)this.serial=m.changes.at(-1).n;else this.serial=0;
   if(first||teleport||s.power!==m.boat.power||s.motorOn!==m.boat.motorOn||s.paddleOn!==m.boat.paddleOn||s.beam!==m.boat.beam||n.elapsed!==m.elapsed&&!n.running||s.litres!==m.boat.litres&&!n.running)a.world.force=true;
   this.playback.push(m,this.lastSignal);
   if(!n.running||first||teleport)this.apply(m);
   if(first)this.finish();
 }
 apply(m){
   const {town:s,sim:n}=this.app;
   Object.assign(s,m.boat);s.mode='boat';s.seat=Math.max(0,this.seat);
   n.boat=s.vah.models[s.power];n.elapsed=n.time=m.elapsed;
 }
 interpolate(now){
   if(!this.app.sim.running)return;
   const sample=this.playback.sample(now);
   if(!sample)return;
   const {a,b,f,time}=sample;
   this.apply(f===1?b:a);
   this.app.sim.elapsed=this.app.sim.time=time;
   animateBoat(this.app.town,sample);
 }
 paint(){
   const peer=document.getElementById('peers');
   if(!peer)return;
   const state=[this.status,this.seat,this.solo,this.connected,this.offer,...this.present,...this.occupied,...this.own,...this.votes,this.app.town.config?.massC].join('/');
   if(this.painted===state)return;
   this.painted=state;
   peer.hidden=false;
   peer.dataset.seat=String(this.seat);
   const p=this.present.filter(Boolean).length;
   const observer=this.seat<0&&this.ready;
   const own=observer&&this.own.some(Boolean);
   const count=peer.querySelector('#count'),third=this.occupied.length===3;
   count.textContent=this.solo?(this.connected?'Sám · server dostupný':'Samostatná skúška'):this.status||(own?'Tvoja iná karta':'Posádka '+p+'/'+this.occupied.length);
   count.disabled=this.solo||!this.ready;
   count.dataset.request=String(!third&&this.votes.some(Boolean)&&!this.votes[this.seat]&&this.seat>=0);
   peer.dataset.size=String(this.occupied.length);
   peer.dataset.own=String(own);
   peer.querySelector('[data-act=trial]').hidden=this.solo||!(observer||this.offer&&!this.connected);
   const back=peer.querySelector('[data-act=returnCrew]');
   back.hidden=!this.solo;back.textContent=this.connected?'Späť k posádke':'Skúsiť spojenie';
   const hide=this.solo||!this.ready;
   for(const [i,name] of labels.entries()){
    const btn=peer.querySelector('[data-act=seat'+i+']');
    btn.hidden=!!hide||i>=this.occupied.length;const mine=i===this.seat;
    btn.setAttribute('aria-pressed',String(mine));
    const transfer=!mine&&this.own[i];
    btn.disabled=!this.ready||(i===2&&!mine&&this.seat>=0)||(!mine&&!!this.occupied[i]&&!transfer);
    btn.dataset.transfer=String(transfer);
    btn.title=transfer?name+' · Ovládaš v inej karte. Prevziať sem':mine?name+' · tvoje miesto':btn.disabled?name+' · obsadené':name+' · sadnúť si';
    btn.textContent=name+(mine?' · ty':transfer?' · prevziať':this.present[i]?' ●':this.occupied[i]?' …':' +');
   }
   peer.querySelector('[data-act=observe]').hidden=!!hide||this.seat<0;
   if(this.app.page==='seats'&&!this.solo)crewDrawer(this);
 }
}
