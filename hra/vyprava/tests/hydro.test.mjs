import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { expandVah } from '../src/vah.js';
import { Town } from '../src/town.js';
import { Skipper } from '../src/skipper.js';
import { configuration, models, loadout } from '../src/config.js';
import { hydroReset, hydroReadout, hydroStep, loadedHull, renderWaves } from '../src/hydro.js';

const context={};
for(const name of ['data','fyzika']){
  const path=new URL('../../'+name+'.js',import.meta.url);
  new Function('window',readFileSync(path,'utf8'))(context);
}
const base=await expandVah(context.VAH,context.FYZ);
const dt=1/60,rad=Math.PI/180;
const near=(x,y,tolerance=1e-8)=>assert.ok(Math.abs(x-y)<tolerance,`${x} ≉ ${y}`);
function boat(options={}){
  const v=Object.create(base);
  v.river=base.F.rieka(base.D.os_rieky,base.bed);
  const t=new Town(v);
  assert.ok(t.jump(519,-918,'boat'));
  const config=configuration({wind:0,currentScale:0,...options},true);
  const sim=new Skipper(t,config);
  sim.running=true;
  return {t,sim,config};
}
function run(t,seconds,emit=()=>{},start=0){
  for(let i=1;i<=Math.round(60*seconds);i++)
    hydroStep(t,dt,start+i*dt,emit);
}

test('two actual seats, dry curve, wet displacement and buoyancy against independent FYZ hulls',()=>{
  for(const options of [{},{tanks:false},{density:1027,massA:112,massB:68,tankOffset:.19}]){
    const {t,config}=boat(options);
    const dry=t.vah.models.paddle, h=hydroReset(t);
    assert.equal(dry.ludia,2);
    assert.equal(dry.m,loadout(config).mass);
    assert.equal(dry.tah,config.forceA+config.forceB);
    assert.equal(t.draft,dry.ponor);
    assert.equal(t.freeboard,dry.volny);
    near(t.limit,dry.zaliatie(0));
    const litres=100,mass=litres*.001*config.density;
    // Replace the same water mass by cargo at exactly the centre of its
    // level, rectangular layer. FYZ then solves the entire geometry again.
    const z=.05+litres*.001/(2*2.8);
    const cargo=config.cargo+mass;
    const cargoHeight=(config.cargo*config.cargoHeight+mass*z)/cargo;
    const wet=models(t.vah,{...config,cargo,cargoHeight}).paddle;
    t.litres=litres;
    for(let i=0;i<=24;i+=2){
      t.roll=i*rad;
      hydroReadout(t);
      const model=loadedHull(t,dry);
      near(model.m,wet.m);
      near(h.mass,wet.m);
      near(t.draft,wet.krivka[i].zw,.0001);
      near(t.freeboard,wet.krivka[i].fb,.0001);
      near(model.moment(t.roll)+h.impact,wet.krivka[i].M,.3);
    }
    assert.ok(t.limit<dry.zaliatie(0));
    assert.equal(dry.m,loadout(config).mass,'dry model not mutated by wet model');
  }
});

test('quiet water is level, the model preserves fill volume and external bailing',()=>{
  const {t,sim}=boat({density:1020,bailSize:7});
  const h=hydroReset(t);
  const draft=t.draft;
  t.litres=30;
  run(t,10);
  near(t.litres,30);
  near(h.mass,sim.boat.m+30.6);
  near(h.moment,0);
  assert.ok(t.draft>draft);
  const wetDraft=t.draft;
  assert.ok(sim.bail());
  assert.equal(sim.bail(),false);
  hydroReadout(t);
  near(t.litres,23);
  near(h.mass,sim.boat.m+23.46);
  assert.ok(t.draft<wetDraft);
  t.litres=0;
  hydroStep(t,dt,10+dt);
  near(t.draft,draft);
  assert.equal(h.inflow,0);
  assert.equal(h.slosh,0);
  assert.equal(h.loss,'');
});

test('water takes time to cross the sole and reverses the heeling moment',()=>{
  const {t}=boat();
  const h=hydroReset(t);
  t.litres=80;
  t.roll=10*rad;
  run(t,8);
  assert.ok(h.slosh>.3 && h.slosh<.5 && h.moment>0);
  near(h.slope,Math.tan(t.roll),.0001);
  const before=h.slosh;
  t.roll=-10*rad;
  hydroStep(t,dt,8+dt);
  assert.ok(h.slosh>0,'free surface cannot flip in one frame');
  run(t,8);
  near(h.slosh,-before,.001);
  assert.ok(h.moment<0);
  near(t.litres,80);
});

test('wave variance tracks Hs and the hull responds differently to head and beam seas',()=>{
  function sample(angle){
    const {t}=boat({manualSea:true,height:.24,period:2.1});
    t.windBearing=t.yaw/rad+angle;
    const h=hydroReset(t);
    let eta=0,pitch=0,heel=0;
    const n=3600;
    for(let i=1;i<=n;i++){
      hydroStep(t,dt,i*dt);
      eta+=h.eta**2;pitch+=h.pitch**2;heel+=h.seaRoll**2;
    }
    near(4*Math.sqrt(eta/n),t.wave,.018);
    assert.equal(t.litres,0);
    return {pitch,heel};
  }
  const head=sample(0),beam=sample(90);
  assert.ok(head.pitch>beam.pitch*2);
  assert.ok(beam.heel>head.heel*4);
});

test('both gunwales admit water only when immersed, then flooding is progressive',()=>{
  function flood(sign){
    const {t}=boat();
    const h=hydroReset(t);
    t.roll=sign*34*rad;
    let splashes=0;
    run(t,1,k=>{if(k==='splash')splashes++});
    assert.ok(splashes>=1 && splashes<=2);
    const first=t.litres;
    assert.ok(first>1 && t.margin<0);
    run(t,1);
    assert.ok(t.litres>2*first,'inflow accelerates as displacement increases');
    assert.ok(h.inflow>0 && h.capacity>t.litres);
    t.roll=0;
    const amount=t.litres;
    run(t,3);
    near(t.litres,amount);
    t.litres=h.capacity;
    hydroReadout(t);
    assert.match(h.loss,/vody/);
    return amount;
  }
  near(flood(1),flood(-1));
});

test('save and resume keeps wave phase and transverse slosh without advancing physics on read',()=>{
  const {t}=boat({manualSea:true,height:.16,period:1.75});
  t.roll=.06;t.litres=42;
  run(t,4);
  const copy=JSON.parse(JSON.stringify(t.hydro));
  const {t:other}=boat({manualSea:true,height:.16,period:1.75});
  other.roll=t.roll;other.litres=t.litres;other.hydro=copy;
  const phases=copy.phases.slice();
  hydroReadout(other);
  assert.deepEqual(copy.phases,phases);
  run(t,4);run(other,4);
  assert.deepEqual(t.hydro,other.hydro);
  const before=JSON.stringify(t.hydro);
  for(const dt of [-1,0,Infinity,NaN])hydroStep(t,dt,8);
  assert.equal(JSON.stringify(t.hydro),before);
});

test('wet mass affects real acceleration, and exiting the stability curve stops Skipper',()=>{
  const a=boat(),b=boat();
  b.t.litres=160;b.sim.readout();
  const input={crew:[{boost:true},{boost:true}]};
  for(let i=0;i<120;i++){
    a.sim.step(input,dt,()=>{});
    b.sim.step(input,dt,()=>{});
  }
  assert.ok(b.t.ship.u<a.t.ship.u*.83);
  assert.ok(b.t.draft>a.t.draft);
  const stops=[];
  b.t.ship.r=b.t.roll=41*rad;
  b.sim.step(input,dt,(k,v)=>{if(k==='stop')stops.push(v)});
  assert.equal(stops.length,1);
  assert.equal(b.sim.running,false);
  assert.ok(b.sim.loss);
  const frozen=b.t.roll;
  b.sim.step(input,dt,()=>{});
  assert.equal(b.t.roll,frozen);
});

test('world-space wave uniforms reproduce the centre and both paddle stations without changing the model',()=>{
  const {t}=boat();
  const out=Array.from({length:14},()=>({}));
  for(const angle of [0,.82,2.1,-.38]){
    t.wave=.32;t.depth=.66;t.period=.93;t.windBearing=131;t.convergence=.076;t.yaw=angle;
    t.ship.u=2.2;t.ship.s=-.24;
    hydroStep(t,dt,0);
    const h=structuredClone(t.hydro);
    assert.equal(renderWaves(t,out),out);
    assert.deepEqual(t.hydro,h);
    const sample=(forward,across)=>{
      const x=Math.sin(t.yaw)*forward+Math.cos(t.yaw)*across;
      const z=-Math.cos(t.yaw)*forward+Math.sin(t.yaw)*across;
      return out.reduce((sum,w)=>sum+w.w*Math.cos(w.z-w.x*x-w.y*z),0);
    };
    near(sample(0,0),h.eta,1e-10);
    near(sample(.536-2.28,-1.218),h.leftWave,1e-10);
    near(sample(3.318-2.28,1.20),h.rightWave,1e-10);
  }
  t.wave=0;
  assert.ok(renderWaves(t,out).every(w=>w.w===0));
  assert.equal(renderWaves({}).length,14);
});
