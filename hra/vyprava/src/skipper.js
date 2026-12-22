// All amounts in SI, except user-facing wind (km/h), degrees and litres.
import {clamp,damp} from './route.js';
const {sin,cos,hypot,PI,abs,max,min}=Math;
export const defaults={people:3,cargo:124,tanks:true,motor:true,wind:12,windBearing:310,gust:20,flow:150,clouds:.09,sheet:.9,
 fetch:410,speed:1,offset:0,canopy:false};
export const configuration=input=>{
 const p={...defaults};
 for(const [k,d] of Object.entries(defaults))if(typeof d==='boolean'&&typeof input?.[k]==='boolean')p[k]=input[k];
 for(const [k,l,h] of [['people',1,3],['cargo',0,330],['wind',0,90],['windBearing',0,360],['gust',0,90],['flow',40,380],
  ['clouds',0,1],['sheet',0,1],['fetch',10,3500],['speed',1,10],['offset',-.36,.36]]){
  if(Number.isFinite(input?.[k]))p[k]=clamp(input[k],l,h);
 }
 p.people=Math.round(p.people);
 if(![1,2,5,10].includes(p.speed))p.speed=1;
 return p;
};
export function interpolate(table,r,k){
 const u=clamp(abs(r*180/PI),0,39.999),i=Math.floor(u);
 return table[i][k]+(table[i+1][k]-table[i][k])*(u-i);
}
export class Skipper{
 constructor(town,config={}){
  this.town=town;
  this.running=false;this.elapsed=0;this.length=0;this.time=0;this.dt=0;
  this.events=[];this.stats={};this.clearTrial();
  this.configure(config);
 }
 clearTrial(){
   this.stats={maxRoll:0,maxSpeed:0,water:0,low:10,maxWind:0};
   const s=this.town;s.litres=0;s.bailing=0;s.lean=0;s.splash=0;s.waterLevel=0;
   this.elapsed=0;this.length=0;this.loss='';this.events=[];
 }
 configure(config){
   const p=configuration(config),s=this.town,v=s.vah,F=v.F;
   const old=s.config;
   if(!old||['people','cargo','tanks','sheet','motor'].some(k=>old[k]!==p[k])){
     const b=F.cln(v.D.cln.tvar,{ludia:p.people,naklad:p.cargo,kanistre:p.tanks,lano:p.sheet});
     for(const [mode,plachta] of Object.entries({paddle:0,motor:0,reef:1,sail:2})){
      v.models[mode]={...b,plachta,motor:mode==='motor',tah:mode==='motor'?400:27*p.people};
     }
   }
   if(s.power==='motor'&&!p.motor)s.power='paddle';
   if(s.power==='sail'||s.power==='reef')p.canopy=false;
   if(!old||old.flow!==p.flow)v.river.nastav(p.flow);
   s.config=p;s.windBearing=p.windBearing;
   this.windAndWaves(0);this.readout();
 }
 windAndWaves(dt){
   const s=this.town,p=s.config;
   const t=this.elapsed;
   const gust=.5*sin(t*.71)+.3*sin(t*.26+2)+.2*sin(1.38*t-1);
   s.wind=max(0,p.wind*(1+gust*p.gust*.01));
   const a=s.vah.F.vlny(s.wind/3.6,p.fetch);
   s.wave=a.H;s.period=a.T;s.wavePhase=(s.wavePhase||0)+dt*PI*2/max(.44,a.T);
   const v=s.vah;
   s.waterLevel=clamp(v.river.hladina,-.79,.93);
   if(s.mode==='boat'&&dt===0){
    const c=v.flow(s.x,s.z,s.world.line);s.current=c.speed;s.depth=c.depth;
   }
 }
 readout(){
   const s=this.town,b=s.vah.models[s.power];
   this.boat=b;
   const angle=s.roll||0;
   s.draft=interpolate(b.krivka,angle,'zw');
   s.freeboard=interpolate(b.krivka,angle,'fb');
   s.margin=s.freeboard-s.wave*.5;
   s.limit=b.zaliatie(s.wave);
 }
 power(m){
   const s=this.town;
   if(m==='motor'&&!s.config.motor)return;
   if(m==='sail'&&s.power==='sail')m='reef';
   if(m==='sail'||m==='reef')s.config.canopy=false;
   if(!['motor','paddle','sail','reef'].includes(m))return;
   s.power=m;s.throttle=0;s.stroke=0;this.readout();
 }
 bail(){
   const s=this.town;
   if(s.bailing>0||s.litres<.01)return false;
   s.litres=max(0,s.litres-4);s.bailing=.86;return true;
 }
 step(input,dt,emit){
   if(!this.running||dt<=0||this.loss)return;
   const s=this.town;
   this.time+=dt;
   if(s.mode==='boat'){
     const x=s.x,z=s.z;
     this.elapsed+=dt;
     this.windAndWaves(dt);
     s.lean=damp(s.lean,clamp((input.lean||0)+s.config.offset/.35,-1,1),3.7,dt);
     s.bailing=max(0,s.bailing-dt);s.splash=max(0,s.splash-dt*1.6);
     s.step({...input,lean:s.lean},dt,emit);
     this.readout();
     const q=this.stats;
     q.maxRoll=max(q.maxRoll,abs(s.roll)*180/PI);q.maxSpeed=max(q.maxSpeed,abs(s.speed));
     q.maxWind=max(q.maxWind,s.wind);q.low=min(q.low,s.margin);
     this.length+=hypot(s.x-x,s.z-z);
     if(abs(s.roll)>=40*PI/180){this.loss='Náklon prekročil rozsah výpočtu';this.running=false;emit('stop',this.loss)}
   }else{
    s.brake=input.brake;s.step(input,dt,emit);
   }
 }
}
