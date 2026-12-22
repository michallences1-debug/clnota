import {lightOutput} from './optics.js';
import {arrangement,setDrives,engine,rig,single,nextDrive} from './drives.js';
// All amounts in SI, except user-facing wind (km/h), degrees and litres.
import {Recorder} from './readings.js';
import {readLoads,planWarning,sailingRule} from './loads.js';
import {hydroReset,hydroReadout,hydroStep} from './hydro.js';
import {clamp,damp} from './route.js';
const {sin,cos,hypot,PI,abs,max,min}=Math;
import {configuration,models} from './config.js';
export {configuration,defaults} from './config.js';
const geometryKeys=['planV2','widthExtra','heightExtra','adjustHull','ribHeight','ribWidth','skin','lightbar','batteryAh','white','people','massA','massB','massC','passengerHeight','forceA','forceB','forceC','density','drag','tankOffset','tankMass','hullMass','hullHeight','cargo','cargoHeight','tanks','sheet','motor','motorMass','motorThrust','mast','canopy','canopyMass'];
export function interpolate(table,r,k){
 const u=clamp(abs(r*180/PI),0,39.999),i=Math.floor(u);
 return table[i][k]+(table[i+1][k]-table[i][k])*(u-i);
}
export class Skipper{
 constructor(town,config={}){
  this.town=town;this.record=new Recorder();
  this.running=false;this.elapsed=0;this.length=0;this.time=0;this.dt=0;
  this.events=[];this.stats={};this.clearTrial();
  this.configure(config);
 }
 clearTrial(){
   this.record.reset();
   this.stats={maxRoll:0,maxSpeed:0,water:0,low:10,maxWind:0,peakLoad:0,peakBottom:0,peakRib:0,peakMast:0,maxThrust:0};
   const s=this.town;s.battery=1;s.lights=false;s.lastDelta=undefined;s.forces=null;s.reactions=null;s.litres=0;s.bailing=0;s.lean=0;s.splash=0;s.waterLevel=0;
   this.elapsed=0;this.length=0;this.time=0;this.loss='';this.events=[];s.wavePhase=0;s.crewInput=null;s.soloInput=null;s.hydro=null;
   if(s.config){
     if(s.mode==='boat')s.resizeCrew?.(0,s.config.people);
     hydroReset(s);
   }
 }
 configure(config,record=true){
   const p=configuration(config),s=this.town,v=s.vah;
   const old=s.config;
   if(engine(s)&&!p.motor)setDrives(s,{...arrangement(s),motor:false});
   if(s.power==='sail'||s.power==='reef')p.canopy=false;
   if(!old||geometryKeys.some(k=>old[k]!==p[k]))v.models=models(v,p);
   if(!old||old.flow!==p.flow)v.river.nastav(p.flow);
   s.config=p;s.windBearing=p.windBearing;
   if(s.mode==='boat'&&(!old||old.people!==p.people))s.resizeCrew?.(old?.people??0,p.people);
   this.windAndWaves(0);this.readout(record);
 }
 windAndWaves(dt){
   const s=this.town,p=s.config;
   const t=this.elapsed;
   const gust=.5*sin(t*.71)+.3*sin(t*.26+2)+.2*sin(1.38*t-1);
   s.wind=max(0,p.wind*(1+gust*p.gust*.01));
   const a=s.vah.F.vlny(s.wind/3.6,p.fetch);
   s.wave=p.manualSea?p.height:a.H;s.period=p.manualSea?p.period:a.T;s.wavePhase=(s.wavePhase||0)+dt*PI*2/max(.44,s.period);
   const v=s.vah;
   s.waterLevel=clamp(v.river.hladina,-.79,.93);
   if(s.mode==='boat'&&dt===0){
    const c=v.flow(s.x,s.z,s.world.line,p);s.current=c.speed;s.depth=c.depth;
   }
 }
 readout(record=true){
   const s=this.town,b=s.vah.models[s.power];
   this.boat=b;
   // A jump or a restored snapshot clears the live controls. Rebuild
   // idle slots before sampling so a saved paddle torque cannot survive
   // into a new room with a different number of seats.
   if(s.mode==='boat'&&!s.crewInput&&!s.soloInput)s.resizeCrew?.(0,s.config.people);
   this.electrics(0);hydroReadout(s);
   readLoads(s,0,s.previewCrew?.());
   if(record)this.record.sample(s,this.elapsed,true);
 }
 electrics(dt){
   const s=this.town,p=s.config;
   if(p.lightbar==='off')s.lights=false;
   const draw=(s.lights?p.lampW:0)+(p.white?3:0);
   s.battery=clamp((s.battery??1)-draw*dt/(p.batteryAh*12.8*3600));
   s.whiteLight=p.white&&s.battery>0;
   s.beam=!!s.lights&&s.battery>0;
   s.lumens=s.beam?lightOutput(p.lampW):0;
   // Compatibility with browsers awaiting a paused build update.
   s.lux=s.lumens;s.drawW=s.battery>0?draw:0;
 }
 toggleLights(){
   const s=this.town;
   if(s.mode!=='boat'){s.lights=!s.lights;return s.lights?'Svetlá zapnuté':'Svetlá vypnuté'}
   if(s.config.lightbar==='off')return 'Najprv pripoj LED lištu v nastaveniach.';
   if(!s.battery)return 'Batéria je vybitá.';
   s.lights=!s.lights;this.electrics(0);
   return s.lights?'LED lišta zapnutá':'LED lišta vypnutá';
 }
 select(d){
   const s=this.town;
   if(d.motor&&!s.config.motor)return;
   if(d.sail&&s.config.canopy)this.configure({...s.config,canopy:false});
   setDrives(s,d);this.readout();
 }
 // Direct single-mode selection for test runs and old saved games.
 power(m){
   if(['motor','paddle','sail','reef'].includes(m))this.select(single(m));
 }
 switch(m){this.select(nextDrive(this.town,m))}
 bail(){
   const s=this.town;
   if(s.bailing>0||s.litres<.01)return false;
   s.litres=max(0,s.litres-s.config.bailSize);s.bailing=.86;
   if(s.crewInput?.[0])s.crewInput[0].bailing=.86;
   if(!this.running)this.readout();
   return true;
 }
 step(input,dt,emit){
   if(!this.running||dt<=0||this.loss)return;
   const s=this.town;
   this.time+=dt;
   if(s.mode==='boat'){
     const x=s.x,z=s.z;
     this.elapsed+=dt;
     this.windAndWaves(dt);this.electrics(dt);
     if(s.config.autoReef&&planWarning(s)){
       this.switch(sailingRule(s.wind)==='reef'?'reef':'lower');emit('info',s.power==='reef'?'Plachta sa skrátila podľa plánu.':'Plachta sa stiahla podľa plánu.');
     }
     if(!input.crew)s.lean=damp(s.lean,clamp(input.lean||0,-1,1),3.7,dt);
     s.bailing=max(0,s.bailing-dt);s.splash=max(0,s.splash-dt*1.6);
     s.step({...input,lean:s.lean},dt,emit);
     this.boat=s.vah.models[s.power];
     const h=hydroStep(s,dt,this.elapsed,emit);
     const q=this.stats,l=readLoads(s,dt);
     if(l){
      q.peakLoad=max(q.peakLoad||0,l.peak);
      q.peakBottom=max(q.peakBottom||0,l.bottom.ratio);q.peakRib=max(q.peakRib||0,l.rib.ratio);
      q.peakMast=max(q.peakMast||0,l.mast.ratio);q.maxThrust=max(q.maxThrust||0,abs(s.reactions.thrust));
     }
     q.maxRoll=max(q.maxRoll,abs(s.roll)*180/PI);q.maxSpeed=max(q.maxSpeed,abs(s.speed));
     q.maxWind=max(q.maxWind,s.wind);q.low=min(q.low,s.margin);
     this.length+=hypot(s.x-x,s.z-z);
     q.water=max(q.water,s.litres);
     this.record.sample(s,this.elapsed,!!h.loss);
     if(h.loss){this.loss=h.loss;this.running=false;emit('stop',this.loss)}
   }else{
    s.brake=input.brake;s.step(input,dt,emit);
   }
 }
}
