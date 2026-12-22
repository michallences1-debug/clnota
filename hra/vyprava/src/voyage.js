import plan from '../../../model/cln-data.json' with {type:'json'};
import {stages,gear,clamp,damp,mix,smooth,rng} from './route.js';

const {sin,cos,abs,sign,min,max}=Math;
export const REV=4;
export const full=plan.plachta.plocha_m2, reef=plan.plachta.zmensena_m2;
export const shorten=plan.plachta.zmensit_od_kmh, drop=plan.plachta.max_vietor_kmh;
export const flooded=plan.zaplavenie_pri_naklone.s_kanistrami;
export const mass=plan.hmotnost.spolu;
export const sailOn=m=>m==='sail'||m==='reef';
export const bridge=k=>k==='rail'||k==='chain'||k==='steel';
const saveCopy=r=>JSON.parse(JSON.stringify(r));

// One metre in this formula equals one metre in the local 3D world. The narrative
// mileage is applied only when drawing the map. The city has its own UTM projection.
export function axis(s,d){
 const u=s.i*3.13,a=sin(d*.017+u)-sin(u),b=sin(d*.037-u*.27)+sin(u*.27);
 return s.bend*(a*12+b*3.3+2.6*(sin(d*.0082+u)-sin(u)));
}
export function slope(s,d){return (axis(s,d+1)-axis(s,d-1))*.5}
export function breadth(s,d){
 const u=d/s.len;
 const estuary=s.biome==='coast'?smooth(.82,1.08,u)*max(0,d-s.len*.80)*.89:0;
 return s.width*(1+.099*sin(.036*d+s.i*1.41)+.078*sin(.065*d-s.i*.51))+estuary;
}
export function windAt(s,d,t){
 const gust=sin(.11*t+.014*d+s.i)*.16+sin(.005*d-.245*t+1.6)*.1;
 const dir=cos(d*.0127+s.i*.73+.005*t);
 const speed=s.wind*(1+gust)*(.56+.44*smooth(0,.35,abs(dir)));
 return {speed,cross:speed*Math.tanh(dir*5),tail:sin(d*.0127+s.i*.73+.005*t)};
}
export function heel(moment){
 const table=plan.stabilita,m=abs(moment);
 for(let i=1;i<table.length;i++){
  const a=table[i-1].s_kanistrami,b=table[i].s_kanistrami;
  if(m<=b)return sign(moment)*(i-1+(m-a)/max(.001,b-a));
 }
 return sign(moment)*min(48,30+(m-1142)*.025);
}
export function freshRun(kind='expedition',i=0,seed=759220,bonus=0){
 const r={v:REV,kind,seed,stage:i,phase:'river',cash:kind==='free'?500:(kind==='lock'?24:36)+bonus,
  hull:100,energy:100,fuel:100,water:0,upgrades:[],score:0,clock:0,summary:[],fish:0,
  totalGates:0,bestStreak:0,totalBoxes:0,crashes:0,rescues:0,misses:0,repairs:0,retries:0,
  mode:'paddle',bonus};
 beginLeg(r,i);
 return r;
}
export function beginLeg(r,index){
 r.stage=index;
 r.phase='river';
 r.mode='paddle';
 r.camp=null;
 r.activity=null;
 r.loss='';
 r.leg={d:0,x:0,speed:0,vx:0,time:0,effort:0,steer:0,lean:0,roll:0,pitch:0,yaw:Math.atan(slope(stages[index],0)),hit:0,shake:0,
    whack:0,bump:0,gates:0,missed:0,clean:true,streak:0,boxes:0,usedMotor:0,sailed:0,rescued:0,
    bail:0,draining:0,impact:0,scored:0,earnings:0,burst:0,bonusAt:-1,done:{},called:{},cool:{},waveRoll:0};
 r.checkpoint=null;
 r.checkpoint=saveCopy(r);
}
export function restartLeg(r){
 if(r.kind==='lock'||r.phase==='win')return false;
 const retries=r.retries+1,restore=r.checkpoint;
 if(!restore)return false;
 Object.assign(r,saveCopy(restore),{retries,checkpoint:restore});
 return true;
}
export function validRun(r){
 return !!r&&r.v===REV&&['expedition','lock','free'].includes(r.kind)&&Number.isInteger(r.stage)&&!!stages[r.stage]&&
  ['river','carry','camp','fail','win'].includes(r.phase)&&r.leg?.done&&Array.isArray(r.upgrades)&&Array.isArray(r.summary)&&
  [r.leg.d,r.hull,r.energy,r.water,r.clock,r.fuel].every(Number.isFinite)&&r.leg.d>=0&&r.leg.d<=stages[r.stage].len+.1;
}
export function mileage(r){let s=stages[r.stage];return mix(s.start,s.end,clamp(r.leg.d/s.len))}

// Distances between gates are chosen before hazards. Keep a safe corridor linking them,
// also in randomised runs, and place the bridge piers at their model coordinates.
export function makeCourse(r){
 const s=stages[r.stage],rand=rng((r.seed^(7919*(r.stage+17)))>>>0);
 const gates=[],objects=[],marks=[],slots=[];
 const add=(type,d,x,extra={})=>{
   const o={id:objects.length,type,d,x,phase:rand()*Math.PI*2,...extra};
   objects.push(o);return o;
 };
 const n=4+Math.floor((s.len-300)/92);
 const space=(s.len-111)/(n-1);
 let prev=0;
 for(let j=0;j<n;j++){
  const d=57+space*j;
  const w=min(s.width,breadth(s,d));
  const k=(j%2===0?1:-1)*((r.stage%3===0)?-1:1);
  let x=(.26+rand()*.28)*k*w;
  if(j===0&&s.i===0)x=-1.85;
  if(s.i>0&&j>0&&rand()<.23)x=-x*.84;
  x=clamp(x,prev-(space*.19),prev+(space*.19));
  const near=s.art.some(([kind,p])=>bridge(kind)&&abs(d-s.len*p)<23);
  if(near)x*=.62;
  const hw=s.i===0?4.65:(r.kind==='lock'?3.25:4.05);
  x=clamp(x,-w+hw+2,w-hw-2);
  gates.push(add('gate',d,x,{hw,index:j+1}));prev=x;
 }
 const safe=d=>{
   let a={d:0,x:0};
   for(const b of gates){
     if(d<=b.d)return mix(a.x,b.x,smooth(0,1,(d-a.d)/(b.d-a.d)));
     a=b;
   }
   return a.x*(1-smooth(a.d,s.len,d));
 };
 for(const [kind,f,side=1] of s.art){
    const d=s.len*f,w=breadth(s,d);
    marks.push({kind,d,w,side});
    if(bridge(kind)){
      for(const q of [-1,1])add('pier',d,q*.68*w,{hw:1.15,hz:3.4});
    }
 }
 for(let j=0;j<gates.length-1;j++){
  const d=(gates[j].d+gates[j+1].d)*.5;
  slots.push({d,j,type:'slalom'});
 }
 function place(type,num){
  for(let v=0;v<num;v++){
    const order=slots.filter(e=>e.type==='slalom'&&!marks.some(m=>bridge(m.kind)&&abs(m.d-e.d)<(type==='ship'?30:10)));
    const target=s.len*(v+1)/(num+1);
    order.sort((a,b)=>abs(a.d-target)-abs(b.d-target));
    if(order.length)order[0].type=type;
  }
 }
 if(s.goal==='rescue')place('rescue',1);
 place('ship',s.ship||0);
 place('wave',s.waves||0);
 function rock(d,side,kind,towards=false){
    const w=breadth(s,d);
    const x0=safe(d);
    const hw=kind==='log'?2.35+rand()*1.25:kind==='shoal'?3.5:1.55+rand()*.85;
    let x=x0+(hw+(towards?2.45:3.7)+rand()*max(0,w*.5-5))*side;
    x=clamp(x,-w+hw*.3,w-hw*.3);
    if(abs(x-x0)<hw+2.1)return;
    add(kind,d,x,{hw,hz:kind==='log'?.52:kind==='shoal'?4.5:1.5,drift:kind==='log'?.6:0});
 }
 for(const v of slots){
    const {d,j,type}=v;
    const side=rand()<.5?1:-1,w=breadth(s,d),x0=safe(d);
    if(type==='ship'){
     const side0=x0>0?-1:1;
     const x=side0*w*.48;
     add('ship',d,x,{hw:2.55,hz:10.4,drift:1.15,travel:7.5});
     if(s.i>2)rock(d+4,-side0,'rock');
    }else if(type==='rescue'){
      add('rescue',d,side*w*.32,{hw:3.6,hz:1.6,drift:1.2});
      rock(d,-side,'log');
    }else if(type==='wave'){
      add('wave',d,0,{hw:w,hz:1,side});
    }else{
      const k=s.i===8?'shoal':(s.biome==='gorge'?'rock':(rand()<.53?'rock':'log'));
      rock(d,side,k,true);
      if(s.i>0||j>0)rock(d,-side,k==='rock'?'log':'rock',s.i>4);
    }
    const good=j%2===0?'pack':'tools';
    if((j%2===0||s.goal==='boxes'||s.i===0)&&type!=='rescue'){
      const d0=d-19, x=safe(d0);
      add(good,d0,x,{hw:2.65,hz:1.4});
    }else if(type!=='ship'&&type!=='rescue'){
      add(good,d+18,clamp(safe(d+18)-side*3,-w*.58,w*.58),{hw:2.65,hz:1.35});
    }
    if(s.i>2&&type!=='ship'&&j%2===0)rock(d+space*.34,side,'rock');
 }
 if(s.i===0)rock(46,1,'rock',false);
 if(s.i>0){
   rock(35,1,'rock',true);
   rock(s.len-27,-1,'log');
 }
 const final={d:s.len,x:0,w:breadth(s,s.len)};
 return {s,gates,objects,marks,final,safe};
}
export function position(o,t){
 const a=o.phase;
 return {x:o.x+(o.drift||0)*sin(a+t*(o.type==='ship'?.23:.61)), d:o.d+(o.travel||0)*cos(a+t*.345)};
}
export function targetAt(c,r){
 const l=r.leg;
 const g=c.gates.find(o=>!l.done[o.id]&&o.d>l.d);
 const rescue=c.objects.find(o=>o.type==='rescue'&&!l.done[o.id]&&o.d>l.d);
 return (!g||rescue?.d<g.d)&&rescue?rescue:g;
}
export function goalDone(r,s=stages[r.stage]){
 const l=r.leg;
 return {clean:l.clean,boxes:l.boxes>=2,sail:l.sailed>=s.len*.30,rescue:l.rescued>0,
   dry:r.water<=10,time:l.time<=s.limit,nomotor:l.usedMotor<=.01,gates:l.missed===0}[s.goal];
}
export function goalProgress(r){
 const l=r.leg,s=stages[r.stage];
 if(s.goal==='sail')return Math.floor(l.sailed/s.len*100)+' %';
 if(s.goal==='boxes')return min(2,l.boxes)+'/2';
 if(s.goal==='time')return Math.ceil(max(0,s.limit-l.time))+' s';
 if(s.goal==='dry')return Math.ceil(r.water)+' %';
 if(['clean','nomotor','gates'].includes(s.goal)&&!goalDone(r))return '×';
 if(s.goal==='rescue'&&l.rescued)return '✓';
 return '';
}
export function drive(r,m,emit=()=>{}){
 if(!r||r.phase!=='river'||!['paddle','sail','reef','motor'].includes(m))return;
 if(m==='motor'&&r.fuel<=0){emit('empty');return}
 if(m==='sail'&&r.mode==='sail')m='reef';
 if(r.mode===m)return;
 r.mode=m;
 emit('mode',m);
}
export function bail(r,emit=()=>{}){
 const l=r.leg;
 if(r.phase!=='river'||r.water<=0||l.bail>0)return false;
 l.bail=2.7;l.draining=.86;
 r.water=max(0,r.water-22);emit('bail');return true;
}
function reward(r,cash,score){
 r.cash+=cash;r.score+=score;r.leg.earnings+=cash;r.leg.scored+=score;
 const stage=r.summary.at(-1);
 if(stage?.i===r.stage){stage.score+=score;stage.cash+=cash}
}
function damage(r,cause,amount,water,knock,emit){
 const l=r.leg;
 if(l.hit>0)return;
 const cost=amount*(r.upgrades.includes('armor')?.7:1)*(r.kind==='lock'?1.26:1);
 l.hit=1.3;l.shake=max(.35,cost*.05);l.impact=.65;l.clean=false;l.streak=0;
 l.speed*=.46;l.vx=knock;l.whack=-knock*1.6;
 r.crashes++;
 if(r.kind!=='free'){
   r.hull=max(0,r.hull-cost);
   r.water=min(100,r.water+water);
 }
 r.loss=cause;
 emit('crash',{cause,cost:r.kind==='free'?0:Math.round(cost)});
}
function pickup(r,o,emit){
 const l=r.leg;
 if(o.type==='rescue'){
   l.rescued++;r.rescues++;reward(r,18,350);
 }else{
   r.totalBoxes++; l.boxes++;
   if(o.type==='pack'){
     r.energy=min(100,r.energy+26);r.fuel=min(100,r.fuel+15);
   }else r.hull=min(100,r.hull+12);
   reward(r,3,50);
 }
 emit('pickup',o.type);
}
function collisions(r,course,prev,dt,emit){
 const l=r.leg,w=breadth(course.s,l.d);
 const edge=w-plan.rozmery.sirka_s_kanistrami*.5;
 if(abs(l.x)>edge){
   const side=sign(l.x);
   const v=abs(l.vx);
   l.x=edge*side;
   if(l.hit<=0)damage(r,'Breh',4+v*.63,4,-side*3.4,emit);
   l.vx=-side*max(2,v*.42);
 }
 for(const o of course.objects){
   if(l.done[o.id]||o.d<l.d-30||o.d>l.d+78)continue;
   const {x,d}=position(o,l.time), dx=l.x-x,dz=d-l.d;
   if(o.type==='gate'){
     if(dz>0)continue;
     l.done[o.id]=1;
     if(abs(dx)<=o.hw){
       l.streak++;r.bestStreak=max(r.bestStreak,l.streak);
       l.gates++;r.totalGates++;reward(r,2,100+25*(min(5,l.streak)-1));
       emit('gate',l.streak);
     }else{
       l.done[o.id]=-1;l.streak=0;l.missed++;r.misses++;
       emit('miss');
     }
   }else if(o.type==='wave'){
     if(dz>0)continue;
     l.done[o.id]=1;
     const violence=clamp((l.speed-5)*.11,.10,1.5)*(1-clamp(-o.side*l.lean)*.5);
     l.waveRoll=o.side*(6+17*violence);
     l.bump=.76;l.shake=max(l.shake,.42);
     if(r.kind!=='free')r.water=min(100,r.water+max(0,violence-.27)*17);
     emit('wave',violence);
   }else if(['pack','tools','rescue'].includes(o.type)){
     if(abs(dz)<=o.hz+1.35&&abs(dx)<=o.hw){l.done[o.id]=1;pickup(r,o,emit)}
     else if(dz< -o.hz-1.6){
       l.done[o.id]=-1;
       if(o.type==='rescue')emit('lost');
     }
   }else{
     if(o.type==='ship'&&dz>30&&!l.called[o.id]){l.called[o.id]=1;emit('horn',sign(-dx))}
     if(dz< -o.hz-2){l.done[o.id]=1;continue}
     const lx=abs(dx)/(o.hw+.80), lz=abs(dz)/(o.hz+1.64);
     const overlap=o.type==='ship'||o.type==='pier'?max(lx,lz)<1:lx*lx+lz*lz<1;
     if(!overlap)continue;
     l.done[o.id]=-1;
     const dir=sign(dx)||(l.x>0?-1:1);
     if(o.type==='shoal'&&r.mode!=='motor'){l.speed*=.63;emit('shoal');continue}
     const [label,cost,water]=({ship:['Nákladná loď',31,24],pier:['Pilier mosta',23,20],rock:['Skala',17,12],log:['Kmeň',12,8],shoal:['Plytčina',15,3]})[o.type];
     damage(r,label,cost*clamp(.46+l.speed/17,.50,1.42),water,dir*4.3,emit);
     l.x=clamp(x+dir*(o.hw+1.15),-edge,edge);
   }
 }
}
function finish(r,course,emit){
 const s=course.s,l=r.leg;
 l.d=s.len;
 const goal=goalDone(r);
 const pass=l.gates>=Math.ceil(course.gates.length*.70);
 const stars=1+Number(pass)+Number(goal);
 const cash=11+6*Number(pass)+9*Number(goal);
 reward(r,cash,180*stars);
 r.summary.push({i:s.i,stars,goal,pass,clean:l.clean,gates:l.gates,all:course.gates.length,
     time:l.time,score:l.scored,cash:l.earnings,sailed:Math.round(l.sailed),rescued:l.rescued});
 r.phase=s.i===stages.length-1?'win':s.carry?'carry':'camp';
 r.camp={fish:false,rest:false,carry:null};
 if(r.phase==='carry')r.activity=carryGame(s.i);
 emit(r.phase==='win'?'win':'arrival');
}
export function voyageStep(r,course,input,dt,emit=()=>{}){
 if(r.phase!=='river'||dt<=0)return;
 const l=r.leg,s=course.s;
 const free=r.kind==='free';
 const prev=l.d;
 r.clock+=dt;l.time+=dt;
 for(const k of ['hit','shake','draining','bail','bump','impact','burst'])l[k]=max(0,l[k]-dt);
 for(const k in l.cool)l.cool[k]=max(0,l.cool[k]-dt);
 const wind=windAt(s,l.d,l.time);
 const sailing=sailOn(r.mode),motor=r.mode==='motor',paddling=r.mode==='paddle';
 const boost=input.boost&&!(paddling&&r.energy<3)&&!input.brake;
 const aim=clamp(input.steer||0,-1,1);
 l.steer=damp(l.steer,aim,8.5,dt);
 l.lean=damp(l.lean,clamp(input.lean||0,-1,1),6.5,dt);
 l.effort=damp(l.effort,input.brake?0:boost?1:.5,7,dt);
 const flow=s.flow*(1-.32*clamp(abs(l.x)/s.width))+.33*sin(l.d*.032);
 let thrust;
 if(motor){
   thrust=boost?13.5:9.9;
   if(!free)r.fuel=max(0,r.fuel-dt*(boost?2.12:1.25)*(r.upgrades.includes('prop')?.7:1)*(input.brake?.09:1));
   if(r.fuel<=0){r.mode='paddle';emit('empty')}
 }else if(sailing){
   const area=(r.mode==='reef'?reef:full);
   const headwind=clamp(.78+.36*wind.tail+.1*abs(wind.cross)/max(wind.speed,1),.45,1.08);
   thrust=min(13.45,1.5+wind.speed*.82*headwind*Math.sqrt(area/full))*(boost?1.06:1);
 }else{
   thrust=(boost?9.8:6.25)*(r.upgrades.includes('paddle')?1.105:1)*(.78+.22*smooth(0,32,r.energy));
 }
 if(!free){
   const rate=(paddling&&boost?-1.42*(r.upgrades.includes('paddle')?.7:1):(paddling&&!input.brake?.08:.6));
   r.energy=clamp(r.energy+dt*rate,0,100);
 }
 const wet=.997-.28*(r.water/100);
 const want=(input.brake?flow*.48:(flow+thrust)*wet*(l.draining>0?.66:1))*(l.impact>0?.5:1);
 l.speed=damp(l.speed,want,input.brake?3.9:l.impact>0?1.6:1.08,dt);
 const amount=clamp(l.speed/10,.33,1.35);
 const turning=(motor?.94:sailing?.84:1)*(8.4+amount*1.75);
 const bankDrift=sin(l.d*.041+s.i*.35)*s.flow*.32;
 const drift=(sailing?.084:.022)*wind.cross+bankDrift;
 l.vx=damp(l.vx,(l.steer*turning+drift)*min(1.0,amount+.44),motor?4.2:sailing?3.4:5.2,dt);
 const inc=l.speed*(1-.18*abs(l.steer))*dt;
 l.d=min(l.d+inc,s.len);
 // Crew maintains the general course. Player controls the line through the bends.
 l.x+=l.vx*dt-(axis(s,l.d)-axis(s,prev))*.29;
 l.yaw=damp(l.yaw,Math.atan2(l.vx+.71*slope(s,l.d)*l.speed,max(l.speed,5)),5.3,dt);
 if(sailing)l.sailed+=l.d-prev;
 if(motor)l.usedMotor+=l.d-prev;
 const area=r.mode==='reef'?reef:r.mode==='sail'?full:0;
 const windTorque=(sailing?area*.475*(r.upgrades.includes('rope')?.75:1):.089)*wind.cross*wind.speed*(boost?1.05:1);
 const torque=windTorque+l.lean*plan.hmotnost.polozky.stred*9.81*.50-l.steer*amount*239+
   (s.rain?118:48)*sin(l.time*2.35);
 l.waveRoll=damp(l.waveRoll,0,2.1,dt);
 l.whack=damp(l.whack,0,3.8,dt);
 l.roll=damp(l.roll,heel(torque)+l.waveRoll+l.whack,4.35,dt);
 l.pitch=damp(l.pitch,(l.bump>0?sin((.76-l.bump)*8.25)*.132:0)+sin(l.time*2.03)*.015+.028*amount,6.35,dt);
 if(!free){
   const rain=s.rain?(s.sky==='storm'?.47:.28):0;
   const leak=max(0,35-r.hull)*.013;
   const over=max(0,abs(l.roll)-flooded);
   r.water=clamp(r.water+(rain+leak+over*1.5-(r.upgrades.includes('pump')?.62:0))*dt,0,100);
 }
 collisions(r,course,prev,dt,emit);
 if(r.water>=100||r.hull<=0){
   r.phase='fail';
   if(r.hull>0)r.loss=abs(l.roll)>flooded?'Voda cez bok':s.rain?'Zaplavený čln v búrke':'Zaplavený čln';
   emit('fail',r.loss);
 }else if(l.d>=s.len)finish(r,course,emit);
}
export function carryGame(stage){
 return {kind:'carry',time:0,slide:.08,dir:1,hit:0,miss:0,cool:0,stage};
}
export function fishGame(stage){
 return {kind:'fish',time:0,slide:.03,dir:1,hit:0,miss:0,cool:0,stage};
}
export function sweetSpot(a){
 const z=a.kind==='fish'?.112:.16;
 const x=a.kind==='fish'?.5+.237*sin(a.time*1.49+a.hit*1.6):[.37,.68,.46][a.hit%3];
 return {left:x-z,right:x+z};
}
export function activityStep(r,dt){
 const a=r.activity;
 if(!a)return;
 a.time+=dt;a.cool=max(0,a.cool-dt);
 const rate=(a.kind==='fish'?.64:.52)+a.hit*.11+a.stage*.007;
 a.slide+=a.dir*dt*rate;
 if(a.slide>=1||a.slide<=0){a.dir*=-1;a.slide=clamp(a.slide)}
}
export function tryActivity(r,emit=()=>{}){
 const a=r.activity;
 if(!a||a.cool>0)return;
 a.cool=.22;
 const {left,right}=sweetSpot(a);
 const hit=a.slide>=left&&a.slide<=right;
 if(hit)a.hit++;else a.miss++;
 emit(hit?'good':'bad');
 const fishing=a.kind==='fish';
 const won=a.hit>=(fishing?2:3);
 if(won||a.miss>=3){
   if(fishing){
     r.camp.fish=won?'caught':'lost';
     if(won){r.fish++;reward(r,11,120);r.energy=min(100,r.energy+28);emit('fish')}
   }else{
     r.phase='camp';r.camp.carry=won?'done':'help';
     if(won)reward(r,10,75);
     else{r.energy=max(0,r.energy-15);r.cash=max(0,r.cash-8)}
   }
   r.activity=null;emit('settled',won);
 }
 return hit;
}
export const shop=[
 {id:'repair',price:16,icon:'tools',name:'Zalepiť trup',desc:'+32 % trupu',stat:'hull',value:32},
 {id:'fuel',price:13,icon:'fuel',name:'Benzín',desc:'+55 % paliva',stat:'fuel',value:55},
 {id:'meal',price:8,icon:'food',name:'Teplé jedlo',desc:'+40 % síl',stat:'energy',value:40},
 ...gear
];
export function buy(r,item){
 if(!item||r.phase!=='camp'||r.activity||r.cash<item.price)return false;
 if(item.stat){
   if(r[item.stat]>=99.99)return false;
   r[item.stat]=min(100,r[item.stat]+item.value);
   if(item.stat==='hull')r.repairs++;
 }else{
   if(r.upgrades.includes(item.id))return false;
   r.upgrades.push(item.id);
 }
 r.cash-=item.price;return true;
}
export function rest(r){
 if(r.phase!=='camp'||r.camp.rest||r.activity)return;
 r.camp.rest=true;r.energy=min(100,r.energy+36);r.hull=min(100,r.hull+6);r.water=0;
}
export function depart(r){
 if(r.phase!=='camp'||r.activity||r.stage>=stages.length-1)return false;
 r.water=0;
 if(r.kind!=='lock')r.hull=max(24,r.hull);
 beginLeg(r,r.stage+1);return true;
}
