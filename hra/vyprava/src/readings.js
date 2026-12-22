import {candela} from './optics.js';
// A row is a point in simulation time, never in the browser's animation clock.
// group, identifier, label, SI-derived display unit, decimals, minimum graph span, sign
export const catalog=[
 ['Plavba','speed','Voči brehu','km/h',1,5,1],
 ['Plavba','speedWater','Voči vode','km/h',1,5,1],
 ['Plavba','side','Bočný posun','km/h',2,1,1],
 ['Plavba','accel','Zrýchlenie','m/s²',2,.4,1],
 ['Plavba','yawRate','Otáčanie','°/s',1,8,1],
 ['Plavba','flow','Prúd','km/h',1,5],
 ['Plavba','depth','Hĺbka · odhad','m',2,1],
 ['Plavba','under','Voda pod dnom','cm',1,20,1],
 ['Stabilita','heel','Náklon','°',1,4,1],
 ['Stabilita','pitch','Pozdĺžny sklon','°',1,2,1],
 ['Stabilita','rate','Zmena náklonu','°/s',1,10,1],
 ['Stabilita','mass','Celková hmotnosť','kg',1,20],
 ['Stabilita','draft','Ponor','cm',1,6],
 ['Stabilita','free','Voľný bok','cm',1,12],
 ['Stabilita','margin','Rezerva nad vlnou','cm',1,8],
 ['Stabilita','limit','Uhol zaliatia','°',1,10],
 ['Stabilita','gz','Rameno GZ','cm',2,4,1],
 ['Stabilita','kg','Ťažisko bez vody','cm',1,10],
 ['Vietor a vlny','wind','Vietor','km/h',1,10],
 ['Vietor a vlny','relative','Vietor k prove','°',0,40,1],
 ['Vietor a vlny','apparent','Zdanlivý vietor','km/h',1,10],
 ['Vietor a vlny','wave','Výška vĺn Hs','cm',1,10],
 ['Vietor a vlny','period','Perióda','s',2,1],
 ['Vietor a vlny','eta','Hladina pri člne','cm',1,6,1],
 ['Vietor a vlny','rise','Zdvih člna','cm',1,6,1],
 ['Zaplavenie','inflow','Prítok do člna','l/s',2,1],
 ['Zaplavenie','water','Voda v člne','l',1,4],
 ['Vietor a vlny','slosh','Posun vody v člne','cm',1,10,1],
 ['Sily','drive','Motor a pádla','N',0,90,1],
 ['Sily','propulsion','Ťah spolu','N',0,100,1],
 ['Sily','motorN','Ťah motora','N',1,100,1],
 ['Sily','paddleN','Ťah pádiel','N',1,85,1],
 ['Sily','sailN','Ťah plachty','N',1,65,1],
 ['Sily','pullA','Pádlo vzadu','N',1,75,1],
 ['Sily','pullB','Pádlo vpredu','N',1,75,1],
 ['Sily','windX','Vietor pozdĺžne','N',1,30,1],
 ['Sily','windY','Vietor zboku','N',1,35,1],
 ['Sily','sail','Sila na plachtu','N',0,50],
 ['Sily','drag','Odpor trupu','N',1,45,1],
 ['Sily','lateral','Bočný odpor','N',1,45,1],
 ['Momenty','windM','Od vetra','N·m',0,60,1],
 ['Momenty','restore','Vratný moment','N·m',0,100,1],
 ['Momenty','crew','Od posádky','N·m',0,60,1],
 ['Momenty','waveM','Od vody a vĺn','N·m',1,40,1],
 ['Momenty','turn','V zákrute','N·m',1,20,1],
 ['Momenty','damping','Tlmenie','N·m',1,40,1],
 ['Momenty','net','Výsledný moment','N·m',1,60,1],
 ['Konštrukcia','peak','Zaťaženie','%',1,50],
 ['Konštrukcia','pressure','Tlak na dno','kPa',2,1],
 ['Konštrukcia','slam','Dynamický tlak','kPa',2,1],
 ['Konštrukcia','bottom','Dno','MPa',2,1],
 ['Konštrukcia','rib','Výstuha','MPa',1,10],
 ['Konštrukcia','mast','Sťažeň','MPa',1,40],
 ['Elektrina','draw','Príkon','W',0,75],
 ['Elektrina','charge','Batéria','%',1,12],
 ['Konštrukcia','mastM','Ohyb sťažňa','N·m',0,100],
 ['Stáčanie','yawAccel','Uhlové zrýchlenie','°/s²',2,5,1],
 ['Stáčanie','yawPaddle','Od pádiel','N·m',1,100,1],
 ['Stáčanie','yawWind','Vietor na trup','N·m',1,60,1],
 ['Stáčanie','yawSail','Od plachty','N·m',1,100,1],
 ['Stáčanie','yawWater','Bočný posun vo vode','N·m',1,100,1],
 ['Stáčanie','yawSteer','Kormidlo','N·m',1,180,1],
 ['Stáčanie','yawDamping','Tlmenie otáčania','N·m',1,90,1],
 ['Stáčanie','yawNet','Výsledný moment','N·m',1,100,1],
 ['Stáčanie','yawHold','Kormidlo na držanie kurzu','%',1,200,1],
 ['Stáčanie','yawMax','Dostupný moment','N·m',1,120],
 ['Stáčanie','yawCenter','Stred odporu od kormy','m',2,1],
 ['Stáčanie','yawInertia','Moment zotrvačnosti','kg·m²',0,300],
 ['Konštrukcia','waterEntry','Nárast hladiny pri dne','m/s',2,1],
 ['Sily','pullC','Pádlo v strede','N',1,75,1],
 ['Plytčina','groundDraft','Najväčší ponor','cm',1,30],
 ['Plytčina','hardDraft','Ponor pevných dielov','cm',1,30],
 ['Plytčina','hardClear','Pod pevnými dielmi','cm',1,25,1],
 ['Plytčina','boardDraft','Ponor bočnej dosky','cm',1,30],
 ['Plytčina','boardNeed','Pri spustenej doske','cm',1,25,1],
 ['Plytčina','boardClear','Voda pod doskou','cm',1,25,1],
 ['Plytčina','boardAngle','Zdvih dosky','°',1,90],
 ['Plytčina','boardEffect','Účinok dosky','%',1,100],
 ['Elektrina','lumens','Svetelný tok','lm',0,11500],
 ['Elektrina','candela','Svietivosť v osi','cd',0,50000],
 ['Elektrina','lx100','Osvetlenosť v 100 m','lx',2,5],
 ['Elektrina','runtime','Batéria pri odbere','h',2,2],
 ['Zaplavenie','transomMargin','Výrez nad vlnou','cm',1,12,true],
 ['Zaplavenie','transomIngress','Prítok výrezom','l/s',2,1],
];
const palette=['#f4bd6f','#a4d5bb','#94c4eb','#e9a293','#dddc95'];
export const metrics=Object.fromEntries(catalog.map(([group,key,label,unit,digits,span,signed],n)=>
 [key,{group,key,label,unit,digits,span,signed:!!signed,color:palette[n%palette.length],index:n+1}]));
Object.assign(metrics.heel,{color:palette[0]});
Object.assign(metrics.peak,{color:palette[2]});
Object.assign(metrics.margin,{color:palette[1]});
const deg=180/Math.PI;
const finite=x=>Number.isFinite(x)?Math.round(x*1e4)/1e4:null;
export function reading(s,t){
 const a=s.reactions||{},q=s.turn||{},h=s.hydro||{},u=s.ship||{},k=s.structure||{},crew=s.crewInput||s.soloInput;
 const board=h.board?.side?h.board:null;
 const lumens=s.lumens??s.lux??0,cd=candela(lumens,s.config?.lampAngle);
 const cm=x=>Number.isFinite(x)?100*x:null;
 return [
  t,s.speed*3.6,u.u*3.6,u.s*3.6,a.accel,-u.w*deg,s.current*3.6,s.depth,s.depth==null?null:100*(s.depth-h.groundDraft),
  s.roll*deg,h.pitch*deg,u.rw*deg,h.mass,s.draft*100,s.freeboard*100,s.margin*100,s.limit,a.gz*100,a.kg*100,
  s.wind,a.rel,a.apparent,s.wave*100,s.period,h.eta*100,h.heave*100,h.inflow,s.litres,h.slosh*100,
  a.thrust,a.propulsion,a.motorN,a.paddleN,a.sailN,crew?.[0]?.pull||0,crew?.[1]?.pull||0,a.x,a.y,a.sail,-a.drag,a.lateral,
  a.windM,-a.restore,a.crewM,a.waveM,a.turn,-a.damping,a.rollM,
  k.peak*100,k.pressure/1000,k.slam/1000,k.bottom?.stress,k.rib?.stress,k.mast?.stress,s.drawW,100*s.battery,k.mast?.moment,
  q.accel*deg,q.paddle,q.wind,q.sail,q.water,q.steering,q.damping,q.net,Number.isFinite(q.required)?q.required*100:null,q.capacity,q.centre,q.inertia,a.impact,
  s.config?.people===3?crew?.[2]?.pull||0:null,
  cm(h.groundDraft),cm(h.hardDraft),s.depth==null?null:cm(s.depth-h.hardDraft),
  cm(board?.draft),cm(board?.requiredClearance),cm(board?.clearance),
  board?board.angle*deg:null,board?board.effect*100:null,
  lumens,cd,cd/10000,s.drawW>0?s.battery*s.config?.batteryAh*12.8/s.drawW:null,
  cm(h.transomMargin),h.transomMargin==null?null:h.transomIngress,
 ].map(finite);
}
export function csv(rows){
 const names=['Čas [s]',...catalog.map(([,,name,unit])=>name+' ['+unit+']')];
 return '\uFEFF'+names.join(';')+'\r\n'+rows.map(row=>row.map(n=>n==null?'':String(n).replace('.',',')).join(';')).join('\r\n')+'\r\n';
}
export class Recorder{
 constructor(count=3600){this.count=count;this.reset()}
 reset(){this.rows=[];this.last=null;this.n=0}
 push(row){
  if(!Array.isArray(row)||row.length!==catalog.length+1||!Number.isFinite(row[0]))return;
  if(this.last&&this.last[0]>row[0]+1e-4)this.reset();
  if(this.last&&this.last[0]===row[0]){
    if(row.every((v,i)=>v===this.last[i]))return;
    this.rows.pop();
  }
  this.last=row;this.rows.push(row);this.n++;
  if(this.rows.length>this.count)this.rows.splice(0,this.rows.length-this.count);
 }
 sample(s,t,force=false){
  if(!force&&this.last&&t>=this.last[0]&&t-this.last[0]<.0999)return;
  this.push(reading(s,t));
 }
}
