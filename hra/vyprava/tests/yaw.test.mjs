import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {expandVah} from '../src/vah.js';
import {Town} from '../src/town.js';
import {Skipper} from '../src/skipper.js';
import {configuration,params} from '../src/config.js';
import {single} from '../src/drives.js';
import {paddleStroke} from '../src/paddle.js';
import {bladeLoad,freshTurn,steeringCapacity,yawMoment,yawStep} from '../src/yaw.js';

const context={};
for(const name of ['data','fyzika']){
  new Function('window',readFileSync(new URL('../../'+name+'.js',import.meta.url),'utf8'))(context);
}
const base=await expandVah(context.VAH,context.FYZ);
const dt=1/60,deg=180/Math.PI,forward={boost:true},reverse={brake:true};
const near=(x,y,e=1e-8)=>assert.ok(Math.abs(x-y)<e,`${x} ≉ ${y}`);
const noop=()=>{};

// No bank, magnetic convergence or current gradient. Use the actual shared
// hull and the same inputs, wind, flood, heel and clock as the simulator.
function pool(options={},mode='paddle'){
  const v=Object.create(base);
  v.flow=()=>({dx:0,dz:-1,speed:0,depth:30,km:null,river:'Pool',s:0});
  v.river={hladina:0,nastav:noop};
  const t=new Town(v);
  t.launch=(x,z)=>({x,z,y:-1.7,yaw:0});
  t.lockPosition=t.boatReadout=noop;t.boatBlock=()=>null;
  assert.ok(t.jump(0,0,'boat'));t.convergence=0;t.manualSail=true;
  const sim=new Skipper(t,configuration({people:3,currentScale:0,wind:0,gust:0,
    manualSea:true,height:0,windBearing:90,...options}));
  sim.select(typeof mode==='string'?single(mode):mode);
  sim.running=true;
  return sim;
}
function advance(sim,input,seconds,step=dt){
  const t=sim.town;
  for(let i=0;i<Math.round(seconds/step)&&!sim.loss;i++){
    sim.step(input,step,noop);
    const q=t.turn;
    if(!Number.isFinite(t.x+t.z+t.roll+t.yaw+t.speed+t.ship.w+q.rate+q.accel+q.net+q.required)){
      assert.fail('Non-finite turn state at step '+i);
    }
  }
  return t;
}

test('force arms are in plan metres, positive to starboard, pressure lies on the wet blade',()=>{
  near(yawMoment(1,-.78,27,0,1.77),21.06);
  near(yawMoment(1,.78,27,0,1.77),-21.06);
  near(yawMoment(.3,0,0,10,1.8),-15);
  near(yawMoment(3.3,0,0,10,1.8),15);
  for(const seat of [0,1]){
    const p=paddleStroke({seat,phase:.25,stroke:1});
    const b=bladeLoad(p,27,0,{x:0,y:1,z:0});
    assert.ok(b.station>=Math.min(p.station,2.28-p.az)&&b.station<=Math.max(p.station,2.28-p.az));
    assert.ok(Math.abs(b.across)<Math.abs(p.bx)&&Math.abs(b.across)>1);
    near(b.moment,-27*b.across);
    assert.equal(Math.sign(b.moment),seat===0?1:-1);
  }
});

test('implicit damping dissipates energy at rest, including coarse steps and large rates',()=>{
  for(const h of [1/240,1/60,.25,1,10]){
    for(const start of [-40,-1,-1e-10,0,1e-10,1,40]){
      let r=start;
      for(let j=0;j<20;j++){
        const next=yawStep(r,0,860,2300,850,h);
        assert.ok(Math.abs(next)<=Math.abs(r)&&next*r>=0);
        r=next;
      }
    }
    const a=yawStep(0,90,1000,700,400,h);
    near(1000*a/h,90-(700+400*a)*a);
    near(yawStep(0,-90,1000,700,400,h),-a);
  }
  near(yawStep(.1,2,1000,0,0,.5),.101);
  near(yawStep(.1,2,1000,0,0,0),.1);
});

test('reference loads on the 504 kg hull give the expected order of turn',()=>{
  function run(wind,forward,arm,seconds){
    const t=pool({wind}).town;
    for(let i=0;i<seconds*60;i++){
      const input={paddleN:forward,paddleMoment:forward*arm,steer:0,blades:true};
      t.vah.sail(t,input,t.vah.flow(),dt);
      t.yaw=Math.PI/2-t.ship.a;
    }
    assert.equal(t.vah.models.paddle.m,504);
    return deg*t.yaw;
  }
  near(run(0,27,.78,20),46,4);
  near(run(0,27,-.78,20),-46,4);
  near(run(40,54,0,15),31,5);
});

test('actual stern and bow strokes, recovery, braking, off-centre third seat and paired symmetry',()=>{
  const crew={people:2,cargo:179};
  const port=advance(pool(crew),{crew:[forward,{}]},20);
  const star=advance(pool(crew),{crew:[{},forward]},20);
  near(deg*port.yaw,67,5);near(deg*star.yaw,-67,5);
  assert.ok(advance(pool(crew),{crew:[reverse,{}]},3).yaw<0);
  assert.ok(advance(pool(crew),{crew:[{},reverse]},3).yaw>0);
  assert.ok(advance(pool({people:1}),forward,4).yaw>.1);
  assert.ok(advance(pool({people:3}),forward,6).yaw>.1);
  const same=advance(pool({people:2}),forward,20);
  assert.ok(same.ship.u>1);
  near(same.yaw,0,1e-10);near(same.turn.rate,0,1e-10);
  near(advance(pool(crew),{crew:[forward,forward]},8).yaw,0);
  assert.ok(advance(pool({...crew,forceA:50}),forward,5).yaw<0);
  const recovery=advance(pool(crew),{crew:[forward,{}]},.8);
  assert.ok(recovery.crewInput[0].phase>.5&&recovery.turn.rate>0);
  near(recovery.turn.paddle,0);
  const both=advance(pool(crew,{motor:true,paddle:true}),{crew:[{},forward]},4);
  assert.ok(both.yaw<0&&both.ship.u>0);
});

test('loss of one blade in a local wave and unequal timing break the symmetric pair',()=>{
  const t=pool({people:2,cargo:179}).town;
  t.hydro.leftWave=-.55;t.hydro.rightWave=0;
  let stroke;
  for(let i=0;i<16;i++)stroke=t.crewDrive([forward,forward],dt);
  near(t.crewInput[0].pull,0);assert.ok(t.crewInput[1].pull>70&&stroke.paddleMoment<0);
  const unbalanced=advance(pool({people:2,rateA:110}),forward,.47);
  assert.ok(unbalanced.turn.paddle<0);
});

test('shared angle and torque balance agree, deepening draft changes inertia, mooring and jump clear it',()=>{
  const sim=pool({people:2}),k={crew:[forward,{}]},t=advance(sim,k,.25);
  const {rate,inertia,centre}=t.turn;
  assert.ok(rate>0&&centre>1.5&&centre<2.1&&inertia>500);
  sim.step(k,dt,noop);
  const q=t.turn;
  near(q.net,q.wind+q.paddle+q.sail+q.water+q.steering+q.damping);
  near(q.net,q.inertia*q.accel);near(q.accel,(q.rate-rate)/dt);
  near(t.ship.w,-q.rate);near(t.ship.a,Math.PI/2-t.yaw);
  t.litres=160;advance(sim,k,.15);
  assert.ok(t.turn.inertia>inertia&&t.turn.centre!==centre);
  t.moor();assert.deepEqual(t.turn,freshTurn());near(t.ship.w,0);
  advance(sim,k,.25);assert.ok(t.turn.rate>0);
  assert.ok(t.jump(0,0,'boat'));assert.deepEqual(t.turn,freshTurn());
});

test('beam wind and sail turn naturally with reflected bearings, axial wind leaves course unchanged',()=>{
  for(const mode of ['paddle','sail']){
    const wind=mode==='sail'?15:40;
    const r=advance(pool({wind,windBearing:90},mode),{},15);
    const l=advance(pool({wind,windBearing:270},mode),{},15);
    near(r.yaw,-l.yaw,1e-6);near(r.turn.wind,-l.turn.wind,1e-6);
    assert.ok(r.yaw>.15);
    if(mode==='sail'){
      near(r.turn.sail,-l.turn.sail,1e-5);near(r.turn.required,-.11,.03);
    }
    for(const windBearing of [0,180]){
      const t=advance(pool({wind:15,windBearing},mode),{},15);
      near(t.yaw,0);near(t.turn.rate,0);
    }
  }
  const sim=pool({wind:15},'sail'),s=sim.town;
  for(let i=0;i<90*60;i++){
    sim.step({steer:s.turn.required-1.5*s.yaw-2*s.turn.rate},dt,noop);
  }
  near(s.yaw,0,.01);near(3.6*s.ship.u,5.5,.4);
});

test('steering authority, mirrored motor circles, astern steering and a paddle sweep from rest',()=>{
  near(steeringCapacity(0),110);near(steeringCapacity(2),350);
  near(steeringCapacity(5),650);near(steeringCapacity(0,0,true),0);
  near(steeringCapacity(2,400,true),350+400*Math.sin(35/deg)*1.87);
  near(steeringCapacity(-2,-400,true),-steeringCapacity(2,400,true));
  const circle=(steer,throttle=1)=>{
    const sim=pool({},'motor');sim.town.throttle=throttle;
    return advance(sim,{steer},10);
  };
  const r=circle(1),l=circle(-1);
  near(r.yaw,-l.yaw);near(r.speed,l.speed);near(10*r.ship.u/r.yaw,7,1);
  near(circle(1,0).yaw,0);
  assert.ok(circle(1,-.6).yaw<0);
  const sweep=advance(pool({people:2}),{steer:1},8);
  assert.ok(sweep.yaw>.3);near(sweep.ship.u,0);
  const paired=advance(pool({people:2}),{...forward,steer:1},30);
  near(paired.ship.u/paired.turn.rate,9,2.5);
});

test('30, 60 and 240 Hz agree for several drives and wind',()=>{
  for(const mode of ['motor','paddle','sail']){
    const values=[30,60,240].map(hz=>{
      const sim=pool({wind:mode==='sail'?15:0},mode);
      if(mode==='motor')sim.town.throttle=1;
      const t=advance(sim,mode==='motor'?{steer:.25}:forward,40,1/hz);
      return [t.speed*3.6,t.yaw*deg];
    });
    for(const [speed,angle] of values){
      near(speed,values[1][0],.1);near(angle,values[1][1],.3);
    }
  }
});

test('the Váh carries a free hull in neutral without applying an artificial rudder',()=>{
  const v=Object.create(base);
  v.river=base.F.rieka(base.D.os_rieky,base.bed);
  const t=new Town(v);
  assert.ok(t.jump(519,-918,'boat'));
  const sim=new Skipper(t,configuration({people:3,wind:0,gust:0,currentScale:1,fetch:10}));
  sim.select({});sim.running=true;
  const {x,z}=t;
  advance(sim,{},60);
  near(Math.hypot(t.x-x,t.z-z),60*t.current,60*t.current*.08);
  near(t.turn.paddle,0);near(t.turn.steering,0);
});

test('bounded gust and flood trials, then 150 reproducible combinations stay finite',()=>{
  const moderate=pool({wind:22},'sail');advance(moderate,{},60);
  assert.ok(!moderate.loss&&moderate.stats.maxRoll>3&&moderate.stats.maxRoll<16);
  const severe=pool({wind:94},'sail');advance(severe,{},60);
  assert.ok(severe.loss);
  const flood=pool(),dry=flood.town.freeboard;
  flood.town.litres=240;advance(flood,{},5);
  assert.ok(flood.town.freeboard<dry-.03);
  const steep=pool({height:2,period:.55});advance(steep,forward,20);
  assert.ok(!steep.loss&&steep.stats.maxRoll<25);
  let seed=812;
  const random=()=>((seed=Math.imul(seed,48271)>>>0)/4294967296);
  for(let i=0;i<150;i++){
    const options={};
    for(const [key,[,,,value,low,high,resolution]] of params){
      if(random()>.35)continue;
      options[key]=typeof value==='boolean'?random()>.5:
        Array.isArray(low)?low[Math.floor(random()*low.length)]:
        Number((low+resolution*Math.round(random()*(high-low)/resolution)).toFixed(5));
    }
    const sim=pool(options,{motor:random()>.5,paddle:random()>.5,sail:[null,'reef','sail'][i%3]});
    sim.town.throttle=random()*1.6-.6;
    const t=advance(sim,{boost:random()>.5,lean:2*random()-1,steer:2*random()-1},8);
    assert.ok(Object.values(t.turn).every(Number.isFinite),'invalid turn #'+i);
  }
});
