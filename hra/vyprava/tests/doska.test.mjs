import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {buildSync} from 'esbuild';
import {expandVah} from '../src/vah.js';
import {Town} from '../src/town.js';
import {Skipper} from '../src/skipper.js';
import {configuration} from '../src/config.js';
import {hydroReadout} from '../src/hydro.js';
import {metrics,reading} from '../src/readings.js';
import {boardShape,fullBoardForce,lateralForce} from '../src/board.js';

const context={};
for(const name of ['data','fyzika']){
  new Function('window',readFileSync(new URL('../../'+name+'.js',import.meta.url),'utf8'))(context);
}
const base=await expandVah(context.VAH,context.FYZ);
const dt=1/60,rad=Math.PI/180,noop=()=>{};
const near=(x,y,e=1e-7)=>assert.ok(Math.abs(x-y)<e,`${x} ≉ ${y}`);
function pool(mode='sail',options={},sound=()=>1){
  const v=Object.create(base);
  v.flow=(x,z)=>({dx:0,dz:-1,speed:0,depth:sound(x,z),km:null,river:'Pool',s:0});
  v.river={hladina:0,nastav:noop};
  const s=new Town(v);
  s.launch=(x,z)=>({x,z,y:-1.7,yaw:0});
  s.lockPosition=s.boatReadout=noop;s.boatBlock=()=>null;
  assert.ok(s.jump(0,0,'boat'));s.convergence=0;s.manualSail=true;
  const sim=new Skipper(s,configuration({people:3,currentScale:0,wind:15,gust:0,
    manualSea:true,height:0,windBearing:90,...options}));
  sim.power(mode);sim.running=true;
  const events=[];
  function run(steps,input={},step=dt){
    for(let i=0;i<steps;i++)sim.step(input,step,(...e)=>events.push(e));
    assert.equal(sim.loss,'');
  }
  return {s,sim,run,events};
}
const shoal=(x,z)=>z<-.22&&z>-1.2?.45:1;

test('504 kg at rest: 15 cm hull, 30 cm skeg and about 63 cm to the leeward board',()=>{
  const {s,sim}=pool(),h=s.hydro;
  assert.equal(h.mass,504);
  near(s.draft,.153,.001);near(h.hardDraft,s.draft+.15);
  assert.equal(h.hardPart,'motor');
  near(h.groundDraft,s.draft+.48);near(h.board.effect,1);
  near(h.board.angle,0);assert.equal(h.board.side,-1);
  near(h.board.clearance,1-h.groundDraft);
  sim.power('reef');near(h.groundDraft,s.draft+.48);
  sim.power('paddle');near(h.groundDraft,h.hardDraft);
  assert.equal(h.board.side,0);assert.equal(h.board.clearance,null);near(h.board.effect,0);
  sim.power('motor');near(h.groundDraft,h.hardDraft);
  assert.equal(pool('sail',{windBearing:180}).s.hydro.board.side,0);
});

test('one metre into a 45 cm shoal: contact on either rig, no crash, gauge and resistance agree',()=>{
  for(const mode of ['sail','reef']){
    const {s,run,events}=pool(mode,{},shoal);s.ship.u=1;
    run(60);
    const h=s.hydro,q=h.board;
    assert.ok(-s.z>.95);near(s.depth,.45);near(h.groundDraft,.45,1e-6);
    assert.ok(q.contact&&q.angle>40*rad&&q.angle<70*rad);
    near(q.clearance,0,1e-6);assert.ok(q.requiredClearance<-.19);
    near(reading(s,1)[metrics.under.index],0,.001);
    assert.ok(q.effect>.30&&q.effect<.50);
    assert.ok(q.station<boardShape.x&&h.hardDraft<.34);
    assert.ok(q.tankConflict);
    assert.deepEqual(events,[]);
    const b=s.vah.models[mode],u=s.ship.u,v=s.ship.s,F=s.vah.F;
    const lateral=F.bocny(b,u,v)+(q.effect-1)*fullBoardForce(F,b,u,v);
    near(s.reactions.lateral,lateral);
    const last=q.angle;
    run(18);
    assert.ok(!q.contact&&q.angle>0&&q.angle<last&&q.effect<1&&!q.tankConflict);
    run(60);near(q.angle,0);near(q.effect,1);
    near(h.groundDraft,q.freeDraft);assert.ok(q.clearance>0);
  }
  const offset=pool('sail',{tankOffset:.04},shoal);
  offset.s.ship.u=1;offset.run(60);
  assert.ok(offset.s.hydro.board.contact&&!offset.s.hydro.board.tankConflict);
});

test('the force correction uses incoming drift and exactly one FYZ substep',()=>{
  for(const effect of [0,.38,1]){
    const {s}=pool(),b=s.vah.models.sail,F=s.vah.F;
    const incoming=.33;
    s.ship.s=incoming;s.ship.u=1.6;s.hydro.board.effect=effect;
    s.vah.sail(s,{steer:0,paddleN:0},s.vah.flow(0,0),dt);
    const expected=lateralForce(F,b,s.ship.u,incoming,s.hydro.board);
    near(s.ship.s,incoming+(s.forces.vietor.Y+expected)*dt/(1.6*b.m),1e-10);
    const v=s.ship.s,c=s.turn.centre;
    const all=fullBoardForce(F,b,s.ship.u,v),hull=F.bocny(b,s.ship.u,v)-all;
    near(s.turn.water,(2.20-c)*hull+(1.98-c)*effect*all-.35*.55*b.m*s.ship.u*v);
  }
});

test('a tack lifts the previous side, switches only when clear, then redeploys',()=>{
  const {s,sim,run}=pool();
  const q=s.hydro.board;
  assert.equal(q.side,-1);
  sim.configure({...s.config,windBearing:270});
  run(15);assert.equal(q.side,-1);near(q.angle,Math.PI/4,.01);
  run(16);assert.equal(q.side,1);assert.ok(q.effect<.02);
  run(65);assert.equal(q.side,1);near(q.angle,0);near(q.effect,1);
  sim.power('paddle');
  assert.equal(q.side,0);assert.equal(q.contact,false);
});

test('the gauge follows widening, heel, pitch, heave, flooding and an unavailable sounding',()=>{
  const {s,sim}=pool('sail',{windBearing:270});
  s.roll=s.ship.r=.15;s.hydro.pitch=.08;
  const h=hydroReadout(s),d=h.groundDraft;
  h.heave=.1;hydroReadout(s);near(h.groundDraft,d-.1);
  const old=h.groundDraft,previousDraft=s.draft;
  sim.configure({...s.config,widthExtra:.20});
  assert.equal(h.board.side,1);
  near(h.groundDraft-old-(s.draft-previousDraft),.1*Math.sin(.15)*Math.cos(.08));
  const w=h.groundDraft;
  s.litres=160;hydroReadout(s);assert.ok(h.groundDraft>w+.02);
  s.depth=null;hydroReadout(s);
  assert.equal(h.board.clearance,null);assert.equal(h.board.requiredClearance,null);
  assert.equal(reading(s,0)[metrics.under.index],null);
});

test('rigid parts still ground, a removed runner has no invisible extension, and backing out works',()=>{
  const {s,sim,run,events}=pool('paddle',{wind:0,motor:false},(x,z)=>.18+.03*z);
  assert.equal(s.hydro.hardPart,'runner');near(s.hydro.hardDraft,s.draft+.04);
  s.ship.u=1;run(1);assert.ok(events.some(e=>e[0]==='crash'||e[0]==='scrape'));
  assert.ok(s.ship.u<0);
  const z=s.z;run(8);assert.ok(s.z>z);
  s.ship.u=0;s.hydro.pitch=0;s.hydro.heave=0;
  sim.configure({...s.config,ribSpace:650});
  assert.equal(s.hydro.hardPart,'hull');near(s.hydro.hardDraft,s.draft,.001);
  sim.configure({...s.config,motor:true});
  assert.equal(s.hydro.hardPart,'motor');
  near(s.hydro.groundDraft,s.draft+.15);
});

test('three dimensional tip projection matches the depth gauge without rendering a frame',()=>{
  const bundle=buildSync({entryPoints:[fileURLToPath(new URL('../src/boat.js',import.meta.url))],
    bundle:true,write:false,platform:'node',packages:'external',format:'cjs',loader:{'.obj':'text'}});
  const mod={exports:{}};
  new Function('module','exports','require',bundle.outputFiles[0].text)(mod,mod.exports,createRequire(import.meta.url));
  const boat=mod.exports.makeBoat();
  try{
    for(const windBearing of [90,270])for(const widthExtra of [0,.2])for(const depth of [.45,1]){
      const {s,run}=pool('sail',{windBearing,widthExtra},()=>depth);
      s.ship.u=1;run(60);
      const h=s.hydro;
      const datum=JSON.parse(readFileSync(new URL('../../../model/cln-data.json',import.meta.url))).rozmery.ponor_plny;
      boat.root.position.y=datum-s.draft+h.heave;
      boat.root.rotation.set(h.pitch+.004*s.ship.u,-s.yaw,-s.roll,'YXZ');
      boat.update({mode:s.power,board:h.board,widthExtra,boom:s.boom});
      boat.root.updateMatrixWorld(true);
      const mesh=boat.root.getObjectByName('Bočná doska • čap M12');
      assert.ok(mesh.visible&&mesh.parent.visible);
      const p=mesh.geometry.attributes.position,y=mesh.position.clone();
      let lowest=Infinity;
      for(let j=0;j<p.count;j++)lowest=Math.min(lowest,y.fromBufferAttribute(p,j).applyMatrix4(mesh.matrixWorld).y);
      near(-lowest,h.board.draft,1e-6);
      const motor=boat.root.getObjectByName('Dvojtakt • 5 koní');
      const m=motor.geometry.attributes.position;
      lowest=Infinity;
      for(let j=0;j<m.count;j++)lowest=Math.min(lowest,y.fromBufferAttribute(m,j).applyMatrix4(motor.matrixWorld).y);
      near(-lowest,h.hardDraft,1e-6);
    }
  }finally{boat.dispose()}
});

test('removing and restoring a solo seat does not replay a hidden stroke',()=>{
  const {s,run,sim}=pool('paddle',{wind:0});
  run(15,{boost:true,lean:.7});assert.ok(s.soloInput[2].pull>0);
  const phase=s.soloInput[0].phase;
  for(const people of [2,3]){
    sim.configure({...s.config,people});
    near(s.soloInput[0].phase,phase);near(s.soloInput[2].phase,0);
    near(s.soloInput[2].pull,0);near(s.soloInput[2].stroke,0);near(s.soloInput[2].lean,0);
  }
});
