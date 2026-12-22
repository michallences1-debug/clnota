// The browser owns its camera and keys only. The server owns the entire boat.
const storageKey='clnota-seat-v1';
const read=()=>{try{return JSON.parse(sessionStorage.getItem(storageKey))||{}}catch{return {}}};
const store=v=>{try{sessionStorage.setItem(storageKey,JSON.stringify(v))}catch{}};
const labels=['Zadák','Predák'];
const lerp=(a,b,f)=>a+(b-a)*f;
const blendKeys=['x','z','y','roll','speed','steer','boom','lean','stroke','draft','freeboard','margin','throttle','splash'];
export class CrewLink{
 constructor(app){
  this.app=app;this.seat=-1;this.present=[false,false];this.occupied=[false,false];this.status='Pripájam…';
  this.queue=[];this.serial=null;this.no=0;this.forced='#pozorovatel'===location.hash;
  this.firstState=new Promise(done=>this.finish=done);
  this.connect();
  this.timer=setInterval(()=>this.input(false),140);
  addEventListener('pagehide',()=>{this.away=true;this.clear();this.ws?.close()});
  addEventListener('pageshow',e=>{if(e.persisted){this.away=false;this.connect()}});
 }
 send(x){
  if(this.ws?.readyState!==1||this.ws.bufferedAmount>32000)return false;
  this.ws.send(JSON.stringify(x));return true;
 }
 connect(){
  if(this.away)return;
  clearTimeout(this.retry);
  const u=new URL('./posadka',location.href);u.protocol=location.protocol==='https:'?'wss:':'ws:';
  const ws=this.ws=new WebSocket(u);
  ws.addEventListener('message',e=>{
   if(this.ws!==ws)return;
   let m;try{m=JSON.parse(e.data)}catch{return}
   if(m.type==='hello'){
    this.occupied=m.occupied;this.no=0;this.serial=null;this.revision=null;
    const saved=read();
    const desired=location.hash==='#predak'?1:location.hash==='#zadak'?0:undefined;
    if(m.version!==document.documentElement.dataset.version){
     if(!this.stale)this.app.note('Na serveri je iná verzia. Skontrolujem aktualizáciu.');
     this.stale=true;
    }
    const savedSeat=saved.seat===0||saved.seat===1;
    const seat=this.forced||saved.observe?-1:savedSeat?saved.seat:desired??m.occupied.indexOf(false);
    this.join(seat,seat===saved.seat?saved.key:undefined);
   }else if(m.type==='seat'){
    this.seat=m.seat;
    store({seat:this.seat,key:m.key,observe:this.forced});
    this.status='';this.ready=true;
    this.app.town.seat=Math.max(0,this.seat);
    this.app.world.center();this.app.world.force=true;
    if(this.seat<0&&!this.forced)this.app.level.view=1;
    this.paint();
   }else if(m.type==='busy'){
    if(this.seat<0)this.join(-1);
    this.app.note('Toto miesto už niekto obsadil. Voľné miesto si vyber hore.');
   }else if(m.type==='crew'){
    this.occupied=m.occupied;this.paint();
   }else if(m.type==='history'){
     const rec=this.app.sim.record;rec.reset();this.recordEpoch=m.epoch;
     for(const row of m.rows||[])rec.push(row);
   }else if(m.type==='state')this.receive(m);
   else if(m.type==='warn')this.app.note(m.text);
  });
  ws.addEventListener('close',()=>{
   if(this.ws!==ws||this.away)return;
   this.ready=false;this.status='Obnovujem spojenie…';this.seat=-1;this.queue=[];
   this.app.sim.running=false;this.app.keys.clear();this.paint();this.app.world.force=true;
   this.retry=setTimeout(()=>this.connect(),Math.min(8000,600*1.6**this.no++));
  });
 }
 join(seat,key){
  this.app.keys.clear();this.sent='';
  this.send({type:'join',seat,key});
 }
 choose(i){
  if(i===this.seat)return;
  this.forced=i===-1;
  this.join(i);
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
  this.app.keys.clear();this.input(true);
 }
 input(changed=true){
   if(!this.ready||this.seat<0)return;
   const a=this.app;
   const {boost,brake,hand,steer,lean,gas=0}=a.page||a.excursion||document.hidden?{boost:false,brake:false,hand:false,steer:0,lean:0}:a.input();
   const v={type:'input',boost,brake,hand,steer,lean,gas},sig=JSON.stringify(v);
   if(changed&&this.sent===sig)return;
   if(this.send(v))this.sent=sig;
 }
 receive(m){
   if(!this.ready)return;
   const a=this.app,n=a.sim,s=a.town;
   const first=this.serial===null,teleport=this.epoch!==m.epoch;
   this.epoch=m.epoch;
   if(this.revision!==m.revision){
    this.revision=m.revision;n.configure(m.config,false);
    a.refreshPanel?.();a.world.force=true;
   }
   if(this.recordEpoch!==m.epoch){n.record.reset();this.recordEpoch=m.epoch}
   if(m.samples)for(const r of m.samples)n.record.push(r);
   if(first||teleport||!n.record.last)n.record.sample(m.boat,m.elapsed,true);
   this.present=m.present;this.paint();
   n.running=m.running;n.loss=m.loss;n.stats=m.stats;n.length=m.length;
   if(!n.running||teleport||!this.queue.length)this.queue=[];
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
   this.queue.push({at:performance.now(),data:m});
   if(this.queue.length>8)this.queue.shift();
   if(!n.running||first||teleport)this.apply(m);
   if(first)this.finish();
 }
 apply(m){
   const {town:s,sim:n}=this.app;
   Object.assign(s,m.boat);s.mode='boat';s.seat=Math.max(0,this.seat);
   n.boat=s.vah.models[s.power];n.elapsed=n.time=m.elapsed;
 }
 interpolate(now){
   const q=this.queue;
   if(!q.length||!this.app.sim.running)return;
   const target=now-94;
   while(q.length>1&&q[1].at<=target)q.shift();
   const a=q[0],b=q[1]||a;
   this.apply(a.data);
   if(a===b)return;
   const f=Math.max(0,Math.min(1,(target-a.at)/Math.max(1,b.at-a.at)));
   const x=a.data.boat,y=b.data.boat,s=this.app.town;
   this.app.sim.elapsed=this.app.sim.time=lerp(a.data.elapsed,b.data.elapsed,f);
   for(const k of blendKeys)if(Number.isFinite(x[k])&&Number.isFinite(y[k]))s[k]=lerp(x[k],y[k],f);
   s.yaw=x.yaw+Math.atan2(Math.sin(y.yaw-x.yaw),Math.cos(y.yaw-x.yaw))*f;
   if(x.hydro&&y.hydro)s.hydro={...x.hydro,pitch:lerp(x.hydro.pitch,y.hydro.pitch,f),heave:lerp(x.hydro.heave,y.hydro.heave,f)};
   if(x.crewInput&&y.crewInput)s.crewInput=x.crewInput.map((p,i)=>{
     const next=y.crewInput[i];
     const delta=next.phase-p.phase;
     return {...p,phase:(p.phase+(delta<-.5?delta+1:delta)*f+1)%1,stroke:lerp(p.stroke,next.stroke,f),lean:lerp(p.lean,next.lean,f)};
   });
 }
 paint(){
   const peer=document.getElementById('peers');
   if(!peer)return;
   const state=[this.status,this.seat,...this.present,...this.occupied].join('/');
   if(this.painted===state)return;
   this.painted=state;
   peer.hidden=false;
   peer.dataset.seat=String(this.seat);
   const p=this.present.filter(Boolean).length;
   peer.querySelector('#count').textContent=this.status||'Posádka '+p+'/2';
   for(const [i,name] of labels.entries()){
    const btn=peer.querySelector('[data-act=seat'+i+']');
    const mine=i===this.seat;
    btn.setAttribute('aria-pressed',String(mine));
    btn.disabled=!this.ready||(!mine&&!!this.occupied[i]);
    btn.textContent=name+(mine?' · ty':this.present[i]?' ●':this.occupied[i]?' …':' +');
   }
   peer.querySelector('[data-act=observe]').hidden=this.seat<0;
 }
}
