// An isolated fixed-step pool. Same hull, crew stroke law, wind, spectrum,
// heave, flooding and bending diagnostics as the live boat. No shared state.
import {Town} from './town.js';
import {Skipper} from './skipper.js';
import {configuration,loadout,design,defaults} from './config.js';
import {metrics} from './readings.js';
import {single} from './drives.js';

const quiet=()=>{};
const pool=Object.freeze({s:0,dx:0,dz:-1,speed:0,depth:60,km:null,river:'Skúška'});
const rates=60;
export const duration=20;
export const setups={
 paddle:'Len pádla',sail:'Plná plachta',reef:'Skrátená plachta',motor:'Len motor',
 motorSail:'Motor + plachta',all:'Všetky pohony',drift:'Bez pohonu'
};
export const preset=(m)=>{
 if(m==='all'||m==='motorSail')return {paddle:m==='all',motor:true,sail:'sail'};
 return single(m);
};
export const original=Object.freeze(design(defaults));
export const revisionTwo=Object.freeze({...original,planV2:true,ribWidth:45,ribHeight:40});
export function trial(vah,config,{drive='paddle',bearing=90,gas=50,seconds=duration}={}){
 const p=configuration({...config,windBearing:bearing,speed:1,currentScale:0});
 const drives=preset(drive);
 if(drives.motor&&!p.motor)throw Error('Na tento test pripoj motor v nastavení fyziky.');
 if(drives.sail)p.canopy=false;
 const v=Object.create(vah);
 v.flow=()=>pool;v.river={hladina:0,nastav:quiet};
 const s=new Town(v);
 // Set a standard north-facing trial at rest. The shared Town is never moved.
 s.launch=(x,z)=>({x,z,y:-1.7,yaw:0});
 s.lockPosition=quiet;s.boatReadout=quiet;s.boatBlock=()=>null;
 s.jump(0,0,'boat');s.convergence=0;s.manualSail=true;
 const sim=new Skipper(s,p);
 sim.select(drives);s.throttle=drives.motor?gas/100:0;sim.running=true;
 const keys={boost:drives.paddle,lean:0,steer:0,brake:false,gas:0};
 const n=Math.round(Math.min(60,Math.max(1,seconds))*rates);
 const load=loadout(p);
 const out={draft:s.draft*100,free:s.freeboard*100,kg:load.kg*100,mass:load.mass,
  transom:p.planV2?100*(.42-s.draft):null,transomMargin:null,transomWater:p.planV2?0:null,
  dry:load.hull,maxPressure:0,rib:0,bottom:0,mast:0,inlet:null,heelAt:null,
  minMargin:Infinity,sample:[],noDrive:!drives.motor&&!drives.paddle&&!drives.sail};
 let sum=0,count=0;
 for(let i=0;i<n&&!sim.loss;i++){
   sim.step(keys,1/rates,quiet);
   const k=s.structure;
   if(p.planV2){
     out.transomMargin=Math.min(out.transomMargin??Infinity,s.hydro.transomMargin*100);
     out.transomWater+=s.hydro.transomIngress/rates;
   }
   out.maxPressure=Math.max(out.maxPressure,(k.slam+k.pressure)/1000);
   out.bottom=Math.max(out.bottom,k.bottom.stress);
   out.rib=Math.max(out.rib,k.rib.stress);
   out.mast=Math.max(out.mast,k.mast.stress);
   if(out.inlet==null&&s.litres>.01)out.inlet=sim.elapsed;
   if(out.heelAt==null&&Math.abs(s.roll)>=Math.PI*40/180)out.heelAt=sim.elapsed;
   out.minMargin=Math.min(out.minMargin,s.margin*100);
   // Last four seconds of a completed test, always through the water.
   if(n-i<=rates*4){sum+=s.ship.u*3.6;count++}
 }
 const q=sim.stats;
 Object.assign(out,{elapsed:sim.elapsed,loss:sim.loss||'',water:q.water,angle:q.maxRoll,
  peak:q.peakLoad,mean:!sim.loss&&count?sum/count:null,length:sim.length,final:s.power,
  at40:out.heelAt,force:q.maxThrust,hs:s.wave*100,
  simple:out.rib*(p.fixed?1.5:1),fixed:out.rib*(p.fixed?1:2/3)});
 out.sample=sim.record.rows.map(row=>[row[0],...['heel','margin','peak','speedWater'].map(name=>row[metrics[name].index])]);
 return out;
}

// Finite grid only. Use measured ranges as diagnostics, never a certification.
// Rank by survival of the model, water, peak reference ratio, heel and dry mass.
export function* variants(base){
 for(const widthExtra of [0,.10,.20])for(const heightExtra of [0,.05,.10])
 for(const tankOffset of base.tanks?[0,.1]:[0])for(const [ribWidth,ribHeight] of [[45,20],[20,45],[45,40]]){
   yield {...base,widthExtra,heightExtra,tankOffset,ribWidth,ribHeight};
 }
}
export function rank(a,b){
 return Number(!!a.loss)-Number(!!b.loss)||b.elapsed-a.elapsed||
   Math.round(100*a.water)-Math.round(100*b.water)||
   Math.round(1000*a.peak)-Math.round(1000*b.peak)||
   Math.round(100*a.angle)-Math.round(100*b.angle)||a.dry-b.dry;
}
