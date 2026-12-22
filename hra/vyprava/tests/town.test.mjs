import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Town, places } from '../src/town.js';
import { bridgeHeight, bridgeHit } from '../src/sala-bridges.js';
import { expandVah, linePoint } from '../src/vah.js';

// Exercise the same survey, flow and hull integrator as the browser.
const context = {};
for (const name of ['data', 'fyzika']) {
  const script = new URL('../../' + name + '.js', import.meta.url);
  new Function('window', readFileSync(script, 'utf8'))(context);
}
const vah = await expandVah(context.VAH, context.FYZ);
const dt = 1 / 60;
function move(t, controls, seconds) {
  const events = [];
  for (let i=0; i<Math.round(60*seconds); i++)
    t.step(controls, dt, (type, value) => events.push([type, value]));
  return events;
}
function afloat(power, wind=0) {
  const t = new Town(vah);
  assert.ok(t.jump(519, -918, 'boat'));
  t.power = power;
  t.wind = wind;
  return t;
}

test('Hlavná start, solid walls, open château courtyard and safe relocation', () => {
  const t = new Town(vah);
  assert.equal(t.mode, 'car');
  assert.equal(t.street, 'Hlavná');
  assert.equal(t.speed, 0);
  assert.equal(t.km, null);
  assert.ok(t.obstacle(-66,-155) > 15);
  assert.ok(t.obstacle(-109.78,-117.47) > 8);
  assert.equal(t.obstacle(-23.44,-236.28), 0);
  assert.ok(t.jump(-66,-155,'walk'));
  assert.equal(t.obstacle(t.x,t.z), 0);
  assert.ok(Math.hypot(t.x+66,t.z+155) < 10);
  assert.ok(t.jump(-50,-215));
  move(t,{boost:true},2);
  assert.ok(t.speed > 1.4 && t.speed < 1.8);
  move(t,{boost:true,sprint:true},8);
  assert.equal(t.obstacle(t.x,t.z), 0);
  assert.equal(t.speed, 0, 'wall stops even a running pedestrian');
  assert.ok(t.reset());
  assert.equal(t.mode, 'walk');
  assert.equal(t.obstacle(t.x,t.z), 0);
});

test('all map shortcuts work, six journal entries require movement and survive reload', () => {
  const t = new Town(vah);
  const ids = places.filter(p=>p.stamp).map(p=>p.id);
  assert.equal(new Set(ids).size, 6);
  assert.equal(new Set(places.map(p=>p.id)).size, places.length);
  for (const p of places) {
    const n = t.visited.length;
    assert.ok(t.jump(p.x,p.z,p.mode), p.name);
    assert.equal(t.mode, p.mode);
    assert.ok(Math.hypot(t.x-p.x,t.z-p.z) < 10, p.name);
    assert.equal(t.visited.length, n);
    if (!p.stamp) continue;
    const entries = move(t,{boost:true},9).filter(e=>e[0]==='stamp');
    assert.deepEqual(entries,[['stamp',p]],p.name);
    assert.equal(t.visited.length, n+1);
  }
  assert.deepEqual(t.visited,ids);
  const saved = new Town(vah,[...ids,ids[0],'invalid',null]);
  assert.deepEqual(saved.visited,ids);
  saved.jump(-103,-132,'walk');
  assert.deepEqual(move(saved,{boost:true},4),[]);
});

test('steering and accelerator alone cross the SNP viaduct and Váh to Veča', () => {
  const route = [
    [-113.2,-729.9],[-41.5,-810.7],[-18.4,-837.5],[5.2,-866.6],[13.1,-877.2],
    [30.2,-902.2],[60.3,-949.7],[87.9,-994.5],[245.8,-1271.9],
    [265.4,-1304.2],[285.8,-1334.8],[317.5,-1383]
  ];
  const t = new Town(vah);
  t.jump(-109,-734,'car');
  let peak = 0, uphill = 0, downhill = 0;
  for (let i=0; i<3600 && t.z>-1340; i++) {
    // Look nine metres ahead and keep to the right of the centre line.
    const p = linePoint(route,t.x,t.z);
    const yaw = Math.atan2(p.x+9*p.dx-1.94*p.dz-t.x,t.z-p.z-9*p.dz-1.94*p.dx);
    const before = t.y;
    t.step({steer:1.14*(yaw-t.yaw),boost:t.speed<14},dt,(type,value)=>{
      if (type==='crash') assert.fail(value);
    });
    assert.ok(Math.abs(t.y-before) < .04, 'continuous approaches');
    peak = Math.max(peak,t.y);
    uphill = Math.max(uphill,t.pitch);
    downhill = Math.min(downhill,t.pitch);
  }
  assert.ok(peak > 7.8 && peak < 8);
  assert.ok(uphill>.07 && downhill<-.1);
  assert.ok(t.x > 285 && t.z < -1340);
  assert.equal(t.y, 0);
  assert.deepEqual(t.visited,['most']);
  t.jump(-8.81,-849.32,'car');
  assert.ok(bridgeHeight(t.x,t.z) > 5);
  assert.equal(t.y, 0, 'Váhová passes below SNP');
  t.switchMode('walk');
  assert.equal(t.y, 0);
  t.switchMode('car');
  assert.deepEqual(move(t,{boost:true},5),[]);
  assert.equal(t.y, 0);
});

test('car accelerates progressively, reverses and stays inside the guardrails', () => {
  const t = new Town(vah);
  t.jump(125,-1060,'car');
  move(t,{boost:true},2);
  assert.ok(t.speed > 4 && t.speed < 7);
  move(t,{brake:true},2);
  assert.ok(t.speed < 0);
  move(t,{hand:true},1);
  assert.equal(t.speed, 0);
  move(t,{boost:true},3);
  const events = move(t,{boost:true,steer:1},2);
  assert.ok(events.some(e=>e[0]==='crash' && e[1]==='Zvodidlá mosta'));
  assert.equal(t.y,bridgeHeight(t.x,t.z));
  assert.ok(t.reset());
  assert.equal(t.speed, 0);
  assert.ok(t.y > 7);
});


test('Veľká pláž launch leads into the current, then the crew can disembark', () => {
  const t = new Town(vah);
  assert.ok(t.jump(477,-855,'boat'));
  assert.equal(t.y, -1.7);
  assert.ok(t.km>5.5 && t.km<5.7);
  assert.match(t.street,/Veľká pláž/);
  const x = t.x, km = t.km;
  t.power = 'motor';
  const events = move(t,{boost:true},40);
  assert.ok(!events.some(e=>e[0]==='crash'));
  assert.ok(t.x-x>90 && t.km-km>.09);
  assert.ok(t.switchMode('walk'));
  assert.equal(t.y,0);
  assert.equal(t.km,null);
  assert.equal(t.obstacle(t.x,t.z),0);
  assert.ok(t.switchMode('boat'));
  assert.equal(t.throttle,0);
  assert.equal(t.y,-1.7);
});

test('outboard holds the lever setting, coasts in neutral and backs up', () => {
  const t = afloat('motor');
  const yaw = t.yaw;
  move(t,{steer:1},2);
  assert.ok(Math.abs(t.yaw-yaw)<.01, 'no instant turn in neutral');
  move(t,{boost:true},1);
  assert.ok(t.throttle>.5 && t.throttle<.8);
  const held = t.throttle, v = t.speed;
  move(t,{},2);
  assert.equal(t.throttle, held);
  assert.ok(t.speed>v);
  t.throttle = .84;
  move(t,{},1);
  assert.equal(t.throttle,.84);
  move(t,{boost:true},1);
  assert.equal(t.throttle,1);
  move(t,{hand:true},.5);
  assert.equal(t.throttle,0);
  assert.ok(t.speed>1);
  move(t,{brake:true},8);
  assert.equal(t.throttle,-.6);
  assert.ok(t.speed<0);
});

test('paddles can pivot, pull forwards and back, and stop stroking', () => {
  const t = afloat('paddle');
  const yaw = t.yaw;
  move(t,{steer:-1},2);
  assert.ok(t.yaw<yaw-.2);
  assert.ok(t.stroke>.8);
  move(t,{boost:true},4);
  assert.ok(t.ship.u>.3);
  move(t,{},.5);
  assert.equal(t.stroke,0);
  move(t,{brake:true},10);
  assert.ok(t.ship.u<-.1);
});

test('wind powers the sail and two separate space presses shorten and lower it', () => {
  const calm = afloat('sail'), t = afloat('sail',22);
  t.windBearing = 310;
  move(calm,{},5);
  move(t,{},5);
  assert.ok(t.speed > calm.speed+.2);
  assert.ok(Math.abs(t.boom)>.1);
  const events = move(t,{hand:true},1);
  assert.equal(events.filter(e=>e[0]==='info').length,1);
  assert.equal(t.power,'reef');
  move(t,{},.1);
  move(t,{hand:true},1);
  assert.equal(t.power,'paddle');
  assert.equal(t.boom,0);
});

test('both crossings have solid piers and navigable spans at water level', () => {
  for (const [x,z,u,v,count] of [[87.9,-994.5,245.8,-1271.9,2],[1859.1,126.85,2278.1,-75.5,4]]) {
    let piers=0, hit=false;
    const steps=Math.ceil(Math.hypot(u-x,v-z)*4);
    for(let i=0;i<=steps;i++) {
      const px=x+(u-x)*i/steps,pz=z+(v-z)*i/steps;
      assert.ok(bridgeHeight(px,pz)>6);
      const next = bridgeHit(px,pz);
      if(next && !hit) piers++;
      hit=next;
    }
    assert.equal(piers,count);
  }
  const t = afloat('motor');
  t.jump(154.37,-1141.53,'boat');
  t.throttle=1;
  const events=move(t,{},12);
  assert.ok(events.some(e=>e[0]==='crash' && e[1]==='Pilier mosta'));
  assert.equal(bridgeHit(t.x,t.z),false);
  assert.ok(t.reset());
  assert.equal(t.throttle,0);
  assert.equal(bridgeHit(t.x,t.z),false);
  assert.equal(t.y,-1.7);
});

test('drone altitude clears buildings, invalid input cannot poison movement', () => {
  const t = new Town(vah);
  const {x,z} = t;
  assert.equal(t.jump(NaN,100,'boat'),false);
  assert.equal(t.switchMode('none'),false);
  t.step(null,Infinity,null);
  assert.deepEqual([t.x,t.z],[x,z]);
  t.jump(802,1296,'fly');
  move(t,{down:true},3);
  assert.ok(t.y>t.obstacle(t.x,t.z));
  const y=t.y;
  move(t,{up:true},2);
  assert.ok(t.y>y+8);
  t.jump(1e12,-1e12);
  assert.ok(Math.abs(t.x)<5200 && Math.abs(t.z)<5200);
  t.throttle=Infinity;
  t.wind=NaN;
  t.step({steer:NaN,lean:Infinity},1/60);
  assert.ok(Number.isFinite(t.x+t.z+t.y+t.yaw+t.speed+t.wind+t.throttle));
});

test('Q/E controls altitude without strafing and the drone climbs smoothly over the water tower', () => {
  const t = new Town(vah);
  t.jump(778,1303,'fly');
  move(t,{down:true,lean:-1},.2);
  assert.deepEqual([t.x,t.z],[778,1303]);
  for(let i=0;i<180;i++){
    const height=t.y;
    t.step({boost:true},dt);
    assert.ok(t.y > t.obstacle(t.x,t.z));
    assert.ok(Math.abs(t.y-height) < .23,'abrupt change in flight height');
  }
  assert.ok(t.x>810 && t.y>39);
});
