import test from 'node:test';
import assert from 'node:assert/strict';
import {makeRoom} from '../tools/room.mjs';
import {renderWaves} from '../src/hydro.js';
import {metrics,reading} from '../src/readings.js';
import {paddleSide,paddleStroke} from '../src/paddle.js';

const dt=1/60,idle=()=>{},near=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<e,`${a} ≉ ${b}`);
const input=(r,i,values)=>r.handle(i,{type:'input',...values});
const action=(r,i,name)=>r.handle(i,{type:'action',name});
const ticks=(r,n)=>{for(let i=0;i<n;i++)r.advance(dt);assert.equal(r.sim.loss,'')};
const edit=(r,values)=>r.sim.configure({...r.town.config,...values});
const metric=(r,key)=>reading(r.town,r.sim.elapsed)[metrics[key].index];

async function pair(options={}){
  const r=await makeRoom();
  r.presence(0,true);r.presence(1,true);
  edit(r,{currentScale:0,wind:0,gust:0,manualSea:true,height:0,rateA:60,rateB:60,rateC:60,...options});
  r.sim.power('paddle');
  return r;
}
async function trio(options={}){
  const r=await pair(options);
  r.setMiddle(true);r.presence(2,true);action(r,2,'start');
  return r;
}
function navigation(r){
  const s=r.town,h=s.hydro;
  return [r.tick,r.epoch,r.sim.elapsed,r.sim.length,s.x,s.y,s.z,s.speed,s.yaw,s.roll,
    s.throttle,s.power,s.paddleOn,s.motorOn,s.litres,s.wavePhase,s.battery,{...s.ship},
    h.heave,h.pitch,h.slope,h.heaveRate,h.pitchRate,h.waveStep,[...h.phases]];
}

test('a confirmed middle seat carries weight even before the player arrives',async()=>{
  const r=await pair(),s=r.town;
  assert.equal(s.hydro.mass,414);assert.equal(metric(r,'pullC'),null);
  assert.equal(s.crewInput.length,2);
  const position=navigation(r);
  r.setMiddle(true);
  assert.deepEqual(navigation(r),position);
  assert.deepEqual(r.snapshot().present,[true,true,false]);
  assert.equal(s.crewInput.length,3);near(s.hydro.mass,504);near(r.sim.boat.tah,255);
  near(metric(r,'pullC'),0);
  action(r,0,'start');input(r,0,{boost:true,lean:.7});input(r,1,{boost:true});
  input(r,2,{boost:true,lean:1});ticks(r,15);
  const [a,b,c]=s.crewInput;
  assert.ok(a.pull>80&&b.pull>80&&a.lean>0);
  near(c.pull,0);near(c.lean,0);near(c.phase,0);
  near(s.reactions.paddleN,a.pull+b.pull);
  near(s.forces.bok,.35*a.lean/3);
  assert.ok(s.turn.paddle>150);
});

test('a reset with the third seat enabled contains exactly three idle blades before any new tick',async()=>{
  const r=await trio(),s=r.town;
  input(r,2,{boost:true,lean:1});ticks(r,12);
  assert.ok(s.crewInput[2].pull>0);
  action(r,0,'reset');
  assert.equal(r.sim.running,false);
  assert.equal(s.crewInput.length,3);near(s.hydro.mass,504);
  assert.ok(s.crewInput.every(a=>a.stroke===0&&a.pull===0&&a.lean===0&&a.phase===0&&!a.bailing));
  near(s.turn.paddle,0);near(s.reactions.paddleN,0);
});

test('restoring an underway three-seat checkpoint to a new pair keeps speed but drops old torque',async()=>{
  const r=await trio();
  input(r,2,{boost:true,lean:.7});ticks(r,15);
  const old=JSON.parse(JSON.stringify(r.checkpoint()));
  assert.ok(old.boat.turn.paddle< -70);
  const q=await makeRoom(old),s=q.town;
  assert.equal(q.sim.running,false);
  assert.equal(s.config.people,2);assert.equal(s.crewInput.length,2);
  near(s.hydro.mass,414);near(s.reactions.crewM,0);near(s.turn.paddle,0);
  near(s.turn.rate,-old.boat.ship.w);near(s.ship.u,old.boat.ship.u);
  near(s.reactions.paddleN,0);assert.equal(metric(q,'pullC'),null);
});

test('each blade follows its side, direction and individual cadence',async()=>{
  // Opposed trims leave the hull level and give C enough reach to fully
  // immerse the blade. With no trim the gunwale limits its peak force.
  const r=await trio({rateA:30,rateB:45,rateC:60,forceA:100,forceB:75,forceC:110,trimA:-.12,trimC:.12});
  const s=r.town;
  input(r,0,{boost:true});input(r,1,{brake:true});input(r,2,{boost:true});ticks(r,15);
  const [a,b,c]=s.crewInput;
  near(a.phase,.125);near(b.phase,.1875);near(c.phase,.25);
  near(a.pull,100*Math.sin(Math.PI/4));near(b.pull,-.6*75*Math.sin(.375*Math.PI));near(c.pull,110);
  assert.deepEqual([a.reverse,b.reverse,c.reverse],[false,true,false]);
  near(s.reactions.paddleN,a.pull+b.pull+c.pull);
  near(metric(r,'pullC'),110);
  edit(r,{rateC:30,forceC:140});near(c.phase,.25);near(c.pull,140);
  near(r.sim.boat.tah,315);
  ticks(r,6);near(c.phase,.3);
  edit(r,{forceC:0});near(c.pull,0);near(c.stroke,0);
  near(s.reactions.paddleN,a.pull+b.pull);
});

test('a middle forward stroke yaws to port, reverse to starboard, a sweep turns on the requested side',async()=>{
  const r=await trio(),s=r.town;
  for(const [keys,direction,reverse] of [[{boost:true},-1,false],[{brake:true},1,true],
    [{steer:1},1,true],[{steer:-1},-1,false]]){
    input(r,2,keys);ticks(r,15);
    assert.ok(direction*s.turn.paddle>20);
    assert.equal(s.crewInput[2].reverse,reverse);
    near(s.crewInput[0].pull,0);near(s.crewInput[1].pull,0);
    input(r,2,{});ticks(r,10);
    near(s.turn.paddle,0);near(s.reactions.paddleN,0);
  }
  input(r,1,{steer:1});ticks(r,15);
  assert.ok(s.turn.paddle>20&&s.crewInput[1].pull>0);
  r.setMiddle(false);near(s.crewInput[1].pull,0);near(s.turn.paddle,0);
  ticks(r,15);assert.ok(s.turn.paddle>20&&s.crewInput[1].pull<0);
});

test('changing C mass and trim invalidates displacement and yaw inertia, even while paused',async()=>{
  const r=await trio(),s=r.town;r.pause();
  const first=s.turn.inertia,draft=s.draft;
  edit(r,{massC:130});
  near(s.hydro.mass,544);assert.ok(s.draft>draft&&s.turn.inertia>first);
  const inertia=s.turn.inertia;
  edit(r,{trimC:.2});
  near(s.lean,0);
  near(s.turn.inertia-inertia,130*.2**2);
  near(s.reactions.crewM,130*.2*s.vah.F.g);
  edit(r,{trimC:-.2});
  near(s.lean,0);
  near(s.reactions.crewM,-130*.2*s.vah.F.g);
  action(r,2,'start');input(r,2,{lean:1});ticks(r,20);
  const c=s.crewInput[2];
  near(s.forces.bok,130*(.35*c.lean-.2)/270);
  near(s.reactions.crewM,130*(.35*c.lean-.2)*s.vah.F.g*Math.cos(s.roll));
  assert.ok(c.lean>.75);near(s.crewInput[0].lean,0);near(s.crewInput[1].lean,0);
  r.setMiddle(false);near(s.hydro.mass,414);near(s.reactions.crewM,0);
  const old=s.turn.inertia;edit(r,{trimC:.26,massC:60,forceC:299});
  near(s.turn.inertia,old);near(r.sim.boat.tah,170);near(s.reactions.crewM,0);
});

test('closing a live seat flushes its stroke and lean while preserving navigation, waves and gear',async()=>{
  const r=await trio({height:.11,period:1.75,wind:4}),s=r.town;
  r.sim.select({motor:true,paddle:true,sail:'reef'});
  s.litres=21;s.throttle=.45;
  input(r,2,{boost:true,lean:.8,steer:.25,gas:1});ticks(r,15);
  near(s.throttle,.45);assert.ok(s.crewInput[2].pull>0);
  const before=navigation(r),old=r.snapshot().boat.crewInput;
  r.pause();r.setMiddle(false);
  assert.deepEqual(navigation(r),before);
  assert.equal(old.length,3);assert.ok(old[2].pull>0);
  assert.equal(s.crewInput.length,2);
  near(s.turn.paddle,0);near(s.reactions.paddleN,0);near(s.forces.bok,0);
  near(s.stroke,0);near(s.lean,0);near(s.hydro.middleWave,0);
  near(s.reactions.motorN,.45*s.config.motorThrust);
  assert.equal(metric(r,'pullC'),null);
  assert.equal(r.sim.record.last[metrics.pullC.index],null);
  r.setMiddle(true);assert.deepEqual(navigation(r),before);
  const c=s.crewInput[2];
  for(const field of ['phase','pull','stroke','drive','lean','bailing','steer'])near(c[field],0);
  assert.equal(c.reverse,false);
  action(r,1,'start');ticks(r,3);near(s.crewInput[2].pull,0);
});

test('bailing and the engine suppress only their own blades',async()=>{
  const r=await trio(),s=r.town;s.litres=31;
  for(let i=0;i<3;i++)input(r,i,{boost:true});
  ticks(r,12);assert.ok(s.crewInput.every(a=>a.pull>40));
  const litres=s.litres;
  action(r,2,'bail');action(r,2,'bail');ticks(r,1);
  near(s.litres,litres-s.config.bailSize);
  assert.ok(s.crewInput[2].bailing>0);near(s.crewInput[2].pull,0);
  assert.ok(s.crewInput[0].pull>0&&s.crewInput[1].pull>0);
  const phase=s.crewInput[0].phase;
  r.setMiddle(false);near(s.bailing,0);
  near(s.crewInput[0].phase,phase);near(s.crewInput[1].phase,0);
  near(s.crewInput[1].pull,0);near(s.reactions.paddleN,s.crewInput[0].pull);
  r.setMiddle(true);r.presence(2,true);near(s.crewInput[2].bailing,0);
  r.sim.select({motor:true,paddle:true});
  input(r,2,{boost:true});ticks(r,12);
  near(s.crewInput[0].pull,0);assert.ok(s.crewInput[1].pull>0&&s.crewInput[2].pull>0);
  near(s.reactions.paddleN,s.crewInput[1].pull+s.crewInput[2].pull);
});

test('a wave trough only removes thrust at the affected paddle station',async()=>{
  const r=await trio({height:.17,period:1.45}),s=r.town,h=s.hydro;
  ticks(r,2);
  const waves=renderWaves(s);
  function level(x,y){
    x-=2.28;
    const dx=Math.sin(s.yaw)*x+Math.cos(s.yaw)*y;
    const dz=-Math.cos(s.yaw)*x+Math.sin(s.yaw)*y;
    return waves.reduce((sum,w)=>sum+w.w*Math.cos(w.z-w.x*dx-w.y*dz),0);
  }
  near(h.middleWave,level(2.005,1.301));near(h.bowWave,level(3.318,-1.301));
  near(h.leftWave,level(.536,-1.218));
  const held=Array.from({length:3},()=>({boost:true}));
  for(const low of [0,1,2]){
    s.crewInput=null;h.leftWave=h.bowWave=h.middleWave=h.rightWave=0;
    h[['leftWave','bowWave','middleWave'][low]]=-.55;
    for(let i=0;i<15;i++)s.crewDrive(held,dt);
    for(const [i,p] of s.crewInput.entries()){
      if(i===low)near(p.pull,0);else assert.ok(p.pull>70);
    }
  }
  for(const seat of [0,1,2]){
    const p=paddleStroke({seat,people:3,phase:.25,middleWave:-.55});
    assert.equal(Math.sign(p.bx),paddleSide(seat,3));
    if(seat===2)near(p.depth,0);else assert.ok(p.depth>.2);
  }
});

test('solo one, two and three seats follow the same per-seat settings without stale inputs',async()=>{
  const r=await pair({forceC:112,rateC:48,trimC:.12}),s=r.town;
  r.sim.running=true;
  const move=n=>{for(let i=0;i<n;i++)r.sim.step({boost:true},dt,idle)};
  move(15);
  near(s.reactions.paddleN,s.soloInput[0].pull+s.soloInput[1].pull);
  assert.ok(s.reactions.paddleN>160&&s.reactions.paddleN<170);
  for(const people of [3,1,2,3,2]){
    edit(r,{people});near(s.soloInput[2].pull,0);
    assert.equal(s.crewInput,null);
    near(s.reactions.crewM,(people===3?90*.12:0)*s.vah.F.g*Math.cos(s.roll));
    move(15);
    if(people===3){near(s.soloInput[2].phase,.2);assert.ok(s.soloInput[2].pull>100)}
    else near(s.soloInput[2].stroke,0);
    near(s.reactions.paddleN,s.soloInput.reduce((a,p)=>a+p.pull,0));
    if(people===1)near(s.soloInput[1].pull,0);
  }
});

test('repeated underway changes preserve the wave clock and add only present blades',async()=>{
  const r=await trio({height:.14,period:1.55,wind:6,rateA:52,rateB:64,rateC:73,massC:110});
  const s=r.town;
  for(let i=0;i<24;i++){
    const before=navigation(r),eta=s.hydro.eta;
    const on=!!(i%2);r.setMiddle(on);
    assert.deepEqual(navigation(r),before);
    // Refreshing the sounding at the new location can change the local
    // dispersion relation slightly. All 14 encounter phases stay exact.
    near(s.hydro.eta,eta,.0001);
    if(on)r.presence(2,true);
    const count=on?3:2;
    assert.equal(s.crewInput.length,count);
    if(!on)near(s.hydro.middleWave,0);
    for(let j=0;j<count;j++)input(r,j,{boost:!!((i+j)%3),brake:(i+j)%5===0,
      steer:.6*Math.cos(i+j*3),lean:.55*Math.sin(i+j*4)});
    for(let t=0;t<20;t++){
      ticks(r,1);
      assert.ok(Object.values(s.ship).every(Number.isFinite));
      near(s.reactions.paddleN,s.crewInput.reduce((a,p)=>a+p.pull,0));
    }
  }
});
