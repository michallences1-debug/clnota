// Authoritative fixed-step river simulation. Clients never send positions, time deltas or HTML.
import {readFile} from 'node:fs/promises';
import {driveText,engine,single} from '../src/drives.js';
import {Town} from '../src/town.js';
import {Skipper} from '../src/skipper.js';
import {expandVah} from '../src/vah.js';
import {configuration,params,valid,validDesign} from '../src/config.js';
import '../../fyzika.js';

const {abs,min,max}=Math;
const names=['Zadák','Predák','Stred'];
const stream=['x','z','y','yaw','roll','pitch','throttle','speed','steer','boom','power','lean','stroke',
 'motorOn','paddleOn','strokePhase','bailing','splash','litres','waterLevel','freeboard','margin','draft','limit','current','depth','wind','windBearing',
 'convergence','reactions','wave','period','wavePhase','station','river','street','estimated','km','arrived','lock','ship','crewInput','hydro',
 'lights','beam','whiteLight','battery','drawW','lumens','lux','structure','damage','turn'];
let data;
export async function makeRoom(saved){
 if(!data){
  const script=await readFile(new URL('../../data.js',import.meta.url),'utf8');
  const i=script.indexOf('window.VAH=');
  if(i<0)throw Error('Chýba profil Váhu.');
  data=JSON.parse(script.slice(i+11).trim().replace(/;$/,''));
 }
 const v=await expandVah(data,globalThis.FYZ);
 const town=new Town(v);
 town.jump(105,-1225,'boat');town.manualSail=true;
 const sim=new Skipper(town,configuration(saved?.config,true));
 const room=new Room(town,sim);
 if(saved)room.restore(saved);
 return room;
}
const idle=()=>({boost:false,brake:false,gas:0,steer:0,lean:0,hand:false,bailing:0});
const pick=(obj,keys)=>Object.fromEntries(keys.map(k=>[k,obj[k]]));
const warn=text=>({type:'warn',text});
const inputKeys=['boost','brake','hand','steer','lean','gas'];
const powers=['paddle','sail','reef','motor'];

class Room {
 constructor(town,sim){
   this.town=town;this.sim=sim;this.tick=0;this.revision=1;this.sequence=0;this.epoch=0;
   this.presenceFlags=[false,false];this.actions=[idle(),idle()];
   this.ages=[0,0];this.bailers=[0,0];this.cooldown=[0,0];this.time=0;this.debt=0;
   this.changes=[];this.pending=new Map();
   this.emit=(event,text)=>{if(['info','crash','stop','arrive','scrape'].includes(event))this.say(-1,String(text||'Kontakt s dnom'),event)};
 }
 say(seat,text,event='info',key){
   this.changes.push({n:++this.sequence,seat,text,event,key,at:this.sim.elapsed});
   if(this.changes.length>8)this.changes.shift();
 }
 release(i){
   this.actions[i]=idle();this.ages[i]=0;
 }
 presence(i,on){
   this.presenceFlags[i]=on;
   this.release(i);
   if(!on&&i===0)this.town.throttle=0;
   if(!this.presenceFlags.some(Boolean))this.pause();
   this.say(i,on?'na palube':'odpojenie','presence');
 }
 pause(){
   this.sim.running=false;this.debt=0;
   this.actions.forEach((_,i)=>this.release(i));
 }
 setMiddle(open){
   const count=open?3:2;
   if(this.presenceFlags.length===count)return;
   this.applySettings();
   if(open){
     this.presenceFlags.push(false);this.actions.push(idle());
     this.ages.push(0);this.bailers.push(0);this.cooldown.push(0);
   }else{
     this.presenceFlags.pop();this.actions.pop();this.ages.pop();this.bailers.pop();this.cooldown.pop();
   }
   const s=this.town;
   this.sim.configure({...s.config,people:count});
   this.revision++;
   this.say(-1,open?'Stred otvorený · tretia osoba na palube':'Stred zatvorený · na palube sú dvaja','info');
 }
 applySettings(){
   if(!this.pending.size)return;
   const config={...this.town.config};
   for(const [k,{value,seat}] of this.pending){
     const row=params.get(k);
     if(config[k]===value)continue;
     config[k]=value;
     const pretty=typeof value==='boolean'?value?'zapnuté':'vypnuté':typeof value==='string'?({bow:'na prove',roof:'na ráme',off:'vypnutá'}[value]||value):value+' '+row[2];
     this.say(seat,row[1]+' '+pretty,'set',k);
   }
   this.pending.clear();
   if(config.canopy&&['sail','reef'].includes(this.town.power))this.sim.switch('lower');
   this.sim.configure(config);this.revision++;
 }
 handle(i,m){
   if(!Number.isInteger(i)||i<0||i>=this.presenceFlags.length||!this.presenceFlags[i]||!m||typeof m!=='object')return;
   const s=this.town,n=this.sim;
   if(m.type==='input'){
     const a=idle();
     for(const k of inputKeys){
       const x=m[k];
       if(x===undefined)continue;
       if(typeof a[k]==='boolean'?typeof x!=='boolean':!Number.isFinite(x)||abs(x)>1)return;
       a[k]=x;
     }
     this.actions[i]=a;this.ages[i]=0;return;
   }
   if(m.type==='set'){
     if(m.key==='people'||!valid(m.key,m.value))return warn('Hodnota nie je v povolenom rozsahu.');
     this.pending.set(m.key,{value:m.value,seat:i});return;
   }
   if(m.type!=='action'||typeof m.name!=='string')return;
   const name=m.name;
   if(name==='start'){
    if(n.loss)return warn('Na novú skúšku stlač R.');
    n.running=true;return;
   }
   if(name==='pause'){
    if(n.running){this.pause();this.say(i,'pauza')}
    return;
   }
   if(name==='bail'){
    if(!this.bailers[i]&&s.litres>.01){
      this.bailers[i]=.86;s.litres=max(0,s.litres-s.config.bailSize);s.bailing=.86;
      if(s.crewInput?.[i])s.crewInput[i].bailing=.86;
      if(!n.running)n.readout();
      this.say(i,'vylieva vodu','bail');
    }else if(s.litres<=.01)return warn('V člne nie je voda.');
    return;
   }
   if(name==='lock'){
     if(s.passLock()){n.running=true;this.say(i,'žiadosť o preplavenie')}
     else return warn('Priplávaj bližšie k voľným vrátam komory.');
     return;
   }
   if(name==='defaults'){
     // Drop uncommitted sliders as well. This command never rewinds the trip.
     if(this.resetAfter>this.time)return warn('Nastavenia sa práve obnovili.');
     this.resetAfter=this.time+.45;this.pending.clear();
     n.configure({...configuration(null,true),people:this.presenceFlags.length});this.revision++;
     this.say(i,'obnovené pôvodné nastavenia','set','defaults');return;
   }
   if(name==='design'){
     if(!validDesign(m.values))return warn('Neplatné rozmery alebo materiály.');
     this.applySettings();
     if(!validDesign(m.base)||Object.keys(m.base).some(k=>m.base[k]!==s.config[k]))return warn('Druhý hráč zmenil čln. Načítaj aktuálnu zostavu.');
     n.configure({...s.config,...m.values});this.revision++;
     this.say(i,'zostava z Dielne','set','design');return;
   }
   if(name==='gas'){
     if(i!==0)return warn('Plyn ovláda zadák.');
     if(!engine(s)||!s.config.motor||s.lock?.active||!Number.isInteger(m.pct)||m.pct< -60||m.pct>100)return;
     s.throttle=m.pct/100;this.ages[0]=0;n.readout();this.revision++;
     return;
   }
   if(this.cooldown[i]>this.time)return;
   this.cooldown[i]=this.time+.16;
   if(powers.includes(name)){
     if(name==='motor'&&!s.config.motor)return warn('Najprv pripoj závesný motor.');
     if(i!==0&&name==='motor')return warn('Pohon s motorom ovláda zadák.');
     n.switch(name);this.revision++;
     this.say(i,driveText(s),'mode');
   }else if(name==='reset'||name==='jump'){
     const x=name==='reset'?105:m.x,z=name==='reset'?-1225:m.z;
     if(![x,z].every(v=>Number.isFinite(v)&&abs(v)<2000000))return;
     if(!s.jump(x,z,'boat'))return warn('Zvoľ voľnú vodnú plochu na mape.');
     this.pause();n.clearTrial();n.windAndWaves(0);n.readout();this.epoch++;this.bailers.fill(0);
     this.say(i,name==='reset'?'nová skúška v Šali':'presun člna na mape','move');
   }else if(name==='horn')this.say(i,'zvukový signál','horn');
   else if(name==='lights'){const text=n.toggleLights();n.readout();this.revision++;this.say(i,text,'set','lights')}
 }
 advance(dt){
   if(!Number.isFinite(dt)||dt<=0)return;
   this.time+=dt;
   // Expire inputs independently if either client stops refreshing its state.
   for(let i=0;i<this.actions.length;i++){
    this.ages[i]+=dt;
    if(this.ages[i]>.7){this.release(i);if(i===0&&engine(this.town))this.town.throttle=0}
   }
   if(this.pending.size&&this.time>=(this.nextConfig||0)){
     this.applySettings();this.nextConfig=this.time+.10;
   }
   const n=this.sim;
   if(!n.running)return;
   this.debt+=min(.2,dt)*this.town.config.speed;
   const step=1/60;
   while(this.debt+1e-10>=step&&n.running){
     for(let i=0;i<this.actions.length;i++){
       this.bailers[i]=max(0,this.bailers[i]-step);this.actions[i].bailing=this.bailers[i];
     }
     n.step({...this.actions[0],crew:this.actions},step,this.emit);
     this.debt-=step;this.tick++;
   }
 }
 restore(last){
   const q=last?.boat,n=this.sim,s=this.town;
   if(!q||![q.x,q.z,q.yaw].every(Number.isFinite))return;
   if(!s.jump(q.x,q.z,'boat')&&!s.restoreLock(q.x,q.z,q.yaw,q.lock))return;
   s.yaw=q.yaw;s.battery=max(0,min(1,q.battery??1));s.lights=!!q.lights;s.litres=max(0,min(1500,q.litres||0));
   if(powers.includes(q.power)){
     const drives=single(q.power);
     if(typeof q.paddleOn==='boolean')drives.paddle=q.paddleOn;
     if(typeof q.motorOn==='boolean')drives.motor=q.motorOn&&s.config.motor;
     n.select(drives);
   }
   for(const k of ['u','s','r','w','rw'])if(Number.isFinite(q.ship?.[k]))s.ship[k]=q.ship[k];
   s.roll=s.ship.r;s.wavePhase=q.wavePhase||0;if(q.hydro)s.hydro=q.hydro;
   s.restoreLock(q.x,q.z,q.yaw,q.lock);
   s.arrived=!!q.arrived;
   if(s.arrived)s.street=s.riverName();
   for(const k of ['speed','boom','pitch'])if(Number.isFinite(q[k]))s[k]=q[k];
   if(q.turn&&typeof q.turn==='object'){
     for(const k of Object.keys(s.turn))if(Number.isFinite(q.turn[k]))s.turn[k]=q.turn[k];
   }
   for(const k of ['x','z'])s.ship[k]=s[k];
   s.ship.a=Math.PI/2-s.yaw;
   n.elapsed=n.time=last.elapsed||0;n.length=last.length||0;
   if(Number.isSafeInteger(last.tick)&&last.tick>=0)this.tick=last.tick;
   if(Number.isSafeInteger(last.epoch)&&last.epoch>=0)this.epoch=last.epoch;
   if(last.stats)n.stats=last.stats;
   n.loss=last.loss||'';s.throttle=0;
   n.windAndWaves(0);n.readout();this.pause();
   // Only committed measurements for this exact simulation go into the
   // restored graphs. Never replay previous control events or held keys.
   const rows=last.record;
   // The v1 log had 69 channels. New ground and crew fields were appended,
   // so preserve old samples as gaps for exactly those missing readings.
   const width=n.record.last?.length;
   if(Array.isArray(rows)&&rows.length&&[70,width].includes(rows.at(-1)?.length)){
     n.record.reset();
     for(const row of rows.slice(-300)){
       if(!Array.isArray(row)||![70,width].includes(row.length)||row[0]>n.elapsed||row[0]<0)continue;
       if(row.every(v=>v==null||Number.isFinite(v)))n.record.push(row.length===width?row:[...row,...Array(width-row.length).fill(null)]);
     }
     if(!n.record.last)n.record.sample(s,n.elapsed,true);
   }
 }
 checkpoint(){
   return {...this.snapshot(),record:this.sim.record.rows.slice(-300)};
 }
 history(){
   return {type:'history',epoch:this.epoch,rows:this.sim.record.rows.slice(-300)};
 }
 snapshot(network=false){
   const n=this.sim,s=this.town,boat=pick(s,stream);
   let samples;
   if(network){
    const count=n.record.n;
    if(count!==this.sentCount||this.sentEpoch!==this.epoch){
     const nrows=this.sentEpoch===this.epoch?Math.max(1,count-(this.sentCount||0)):1;
     samples=n.record.rows.slice(-Math.min(nrows,20));
     this.sentEpoch=this.epoch;this.sentCount=count;
    }
   }
   return {type:'state',samples,tick:this.tick,revision:this.revision,epoch:this.epoch,
    present:[...this.presenceFlags],running:n.running,elapsed:n.elapsed,length:n.length,
    loss:n.loss,stats:n.stats,boat,config:s.config,mass:n.boat.m,changes:this.changes};
 }
}
