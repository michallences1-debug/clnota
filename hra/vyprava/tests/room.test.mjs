import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {makeRoom} from '../tools/room.mjs';
import {configuration,params,valid} from '../src/config.js';
import {structural,sailingRule} from '../src/loads.js';

test('Obnovenie parametrov v oboch sedadlách je jediná zmena, bez skoku po trase',async()=>{
 const room=await makeRoom(),s=room.town;
 room.presence(0,true);room.presence(1,true);
 room.handle(0,{type:'action',name:'start'});
 room.handle(0,{type:'input',boost:true});room.advance(.2);
 room.handle(0,{type:'set',key:'wind',value:45});room.advance(.13);
 assert.equal(s.config.wind,45);
 s.litres=7;
 room.handle(1,{type:'set',key:'massA',value:135});
 const before=room.snapshot();
 room.handle(-1,{type:'action',name:'defaults'});assert.equal(s.config.wind,45);
 room.handle(1,{type:'action',name:'defaults'});
 const after=room.snapshot();
 assert.equal(after.revision,before.revision+1);assert.equal(after.running,true);
 assert.deepEqual(after.config,configuration(null,true));
 for(const k of ['x','z','yaw','litres'])assert.equal(after.boat[k],before.boat[k],k);
 for(const k of ['elapsed','length','epoch','tick'])assert.equal(after[k],before[k],k);
 room.advance(.2);assert.equal(s.config.massA,90);
 assert.equal(room.changes.find(e=>e.key==='defaults').seat,1);
});
test('Každá nominálna hodnota je dostupná, do konfigurácie neprenikne NaN ani cudzí kľúč',()=>{
 const defaults=configuration();
 for(const [k] of params)assert.ok(valid(k,defaults[k]),k);
 assert.deepEqual(configuration({wind:NaN,notHere:9,people:3,speed:57},true),defaults);
});
test('Prierezové napätia rešpektujú závislosť od rozmerov a záťaže',()=>{
 const p=configuration(),f=(fields={})=>structural({...p,...fields},.15,0,180,2.96);
 assert.ok(Math.abs(f().bottom.ratio/f({skin:18}).bottom.ratio-4)<1e-10);
 assert.ok(Math.abs(f().rib.stress/f({ribHeight:40}).rib.stress-4)<1e-10);
 assert.equal(f().mast.moment,180*2.96);
 assert.equal(f().slam,0);
 assert.ok(f({fixed:false}).bottom.ratio>f({fixed:true}).bottom.ratio);
 assert.ok(f({mastWall:5}).mast.ratio<f().mast.ratio);
});
test('Presne bočný a zadný vietor sa odlíšia aj pri spoločnej plnej plachte',async()=>{
 for(const a of [90,180]){
  const room=await makeRoom(),s=room.town;
  const bearing=(Math.round((s.yaw+s.convergence)*180/Math.PI)+a+360)%360;
  room.sim.configure({wind:94,windBearing:bearing,gust:0,currentScale:0,manualSea:true,height:0});
  room.sim.power('sail');room.sim.running=true;
  for(let i=0;i<50;i++)room.advance(.2);
  assert.ok(room.sim.stats.peakMast>1);
  if(a===90){assert.ok(room.sim.loss);assert.ok(room.sim.stats.maxRoll>=40)}
  else{assert.equal(room.sim.loss,'');assert.ok(room.sim.stats.maxRoll<4)}
 }
});
test('Voliteľné skrátenie plachty rešpektuje oba prahy projektu',async()=>{
 assert.deepEqual([15,16,22,23].map(sailingRule),['sail','reef','reef','paddle']);
 const room=await makeRoom();
 room.sim.configure({wind:18,gust:0,autoReef:true});
 room.sim.power('sail');room.sim.running=true;room.advance(.1);
 assert.equal(room.town.power,'reef');
 room.sim.configure({wind:24,gust:0,autoReef:true});room.advance(.1);
 assert.equal(room.town.power,'paddle');
});


test('Po reštarte ostáva Sulina, poloha a posledných 300 vzoriek, klávesy sa neuplatnia',async()=>{
 const {channel}=await import('../src/channel.js');
 const r=await makeRoom(),p=channel.at(channel.length-39);
 assert.ok(r.town.jump(p.x,p.z,'boat'));
 r.town.arrived=true;r.sim.elapsed=100;r.sim.length=1829400;
 r.town.speed=3.1;r.town.throttle=.6;r.sim.record.reset();
 for(let i=0;i<500;i++)r.sim.record.sample(r.town,50+i/10,true);
 const state=JSON.parse(JSON.stringify(r.checkpoint()));
 const restored=await makeRoom(state),snapshot=restored.snapshot(true);
 assert.ok(snapshot.boat.arrived);assert.ok(snapshot.boat.street.includes('Sulina'));
 for(const k of ['x','z','yaw','speed'])assert.equal(snapshot.boat[k],state.boat[k]);
 assert.equal(snapshot.boat.throttle,0);assert.equal(snapshot.running,false);
 assert.equal(snapshot.length,1829400);assert.deepEqual(snapshot.present,[false,false]);
 assert.equal(snapshot.record,undefined);
 assert.equal(restored.history().rows.length,300);
 assert.deepEqual(restored.history().rows.at(-1),state.record.at(-1));
});

test('Aj v pauze tretí hráč odoberie iba svoje vedro a hmotnosť vody sa zmení ihneď',async()=>{
 const room=await makeRoom(),s=room.town,n=room.sim;
 room.presence(0,true);room.presence(1,true);room.setMiddle(true);room.presence(2,true);
 s.litres=10;n.readout();
 const before=s.hydro.mass,at=n.elapsed;
 const bail={type:'action',name:'bail'};
 room.handle(2,bail);room.handle(2,bail);
 assert.equal(s.litres,6);
 assert.deepEqual(s.crewInput.map(v=>v.bailing),[0,0,.86]);
 assert.equal(s.hydro.mass,before-4);assert.equal(n.elapsed,at);
 room.handle(1,bail);
 assert.equal(s.litres,2);assert.equal(s.hydro.mass,before-8);
 room.handle(0,{type:'action',name:'reset'});
 assert.deepEqual(s.crewInput.map(v=>v.bailing),[0,0,0]);
 assert.deepEqual(room.bailers,[0,0,0]);
 assert.equal(s.litres,0);assert.equal(s.config.people,3);
 room.setMiddle(false);room.handle(2,bail);
 assert.equal(s.hydro.mass,414);
});
