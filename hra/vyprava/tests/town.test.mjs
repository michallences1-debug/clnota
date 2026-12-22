import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Town, places } from '../src/town.js';
import { bridgeHeight, bridgeHit } from '../src/sala-bridges.js';
import { expandVah, linePoint } from '../src/vah.js';
import { channel } from '../src/channel.js';
import { configuration, models } from '../src/config.js';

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

test('the metric course and coastal tiles meet at Komárno without a wall', () => {
  const c=channel;
  assert.ok(c.length>1_800_000 && c.center.length>20_000);
  assert.equal(new Set(c.allTiles.map(t=>t.id)).size,c.allTiles.length);
  const confluence=c.at(c.join);
  const [lon,lat]=c.geo(confluence.x,confluence.z);
  assert.ok(Math.abs(lon-18.153643)<.000003 && Math.abs(lat-47.7467902)<.000003);
  for(let i=0;i<c.center.length;i++){
    const [x,z]=c.center[i];
    const [u,v]=c.world(...c.geo(x,z));
    assert.ok(Math.hypot(u-x,v-z)<.001,'round trip '+i);
    const p=c.at(c.stations[i]);
    assert.ok(Math.hypot(p.x-x,p.z-z)<.001&&p.left>0&&p.right>0);
    if(i>0)assert.ok(c.stations[i]>c.stations[i-1]);
    if(i%53===1){
      const midpoint=c.at((c.stations[i-1]+c.stations[i])*.5);
      const n=c.nearest(midpoint.x,midpoint.z);
      assert.ok(n.dist<.001 && Math.abs(n.s-midpoint.s)<.001);
    }
  }
  for(let s=c.join-2000;s<c.join+400;s+=2){
    const p=c.at(s);
    assert.equal(c.contact(p.x,p.z,.93),null);
  }
  const piers=c.bridges.flatMap(b=>b.piers);
  assert.ok(piers.some(p=>p.estimated) && piers.some(p=>!p.estimated));
  for(const p of piers)assert.equal(c.contact(p.x,p.z),'Pilier mosta');
  for(const b of c.barriers){
    const [x,z]=b.line[0];
    assert.ok(c.contact(x,z),'permeable dam '+b.name);
  }
});

test('piloting past the confluence and reaching the Black Sea emits one arrival', () => {
  const t=new Town(vah);
  t.power='motor';t.wind=0;
  for(const city of channel.cities){
    assert.ok(t.jump(city.x,city.z,'boat'),city.name);
    assert.equal(t.boatBlock(t.x,t.z,t.yaw),null,city.name);
  }
  const junction=channel.at(channel.join-12);
  assert.ok(t.jump(junction.x,junction.z,'boat'));
  assert.equal(t.river,'Váh');
  move(t,{boost:true},15);
  assert.equal(t.river,'Dunaj');
  assert.equal(t.estimated,true);
  assert.equal(t.km,null);
  assert.equal(t.switchMode('walk'),false);
  assert.ok(t.switchMode('fly')&&t.switchMode('boat'));
  const last=channel.at(channel.length-90);
  assert.ok(t.jump(last.x,last.z,'boat'));
  const events=move(t,{boost:true},30);
  assert.equal(events.filter(([type])=>type==='arrive').length,1);
  assert.equal(t.arrived,true);
  assert.match(t.street,/Sulina/);
});

test('current angle, scale and depth offset are local to the configured boat', () => {
  for(const station of [6590,35_000,860_000,1_820_000]){
    const {x,z}=channel.at(station);
    const p=vah.flow(x,z);
    assert.equal(p.estimated,station!==6590);
    const q=vah.flow(x,z,null,{currentScale:1.75,currentAngle:90,depthOffset:-.25});
    assert.ok(Math.abs(q.dx+p.dz)<1e-8 && Math.abs(q.dz-p.dx)<1e-8);
    assert.equal(q.speed,1.75*p.speed);
    assert.equal(q.depth,Math.max(0,p.depth-.25));
    assert.deepEqual(vah.flow(x,z),p);
  }
});

function approachLock(t,l,direction){
  const g=direction>0?l.gates[0]:l.gates.at(-1);
  assert.ok(t.jump(g.x-29*direction*g.dx,g.z-29*direction*g.dz,'boat'));
  t.power='motor';t.wind=0;
  assert.equal(t.lock?.phase,'ready');
  assert.equal(t.lock.direction,direction);
}
test('closed gates block the hull and an invalid save cannot place it inside', () => {
  const t=new Town(vah);
  for(const l of channel.locks){
    approachLock(t,l,1);
    const events=move(t,{boost:true},24);
    assert.ok(events.some(([k])=>k==='crash'),l.name);
    assert.ok(channel.chamber(t.x,t.z).along<0);
    const before=[t.x,t.z];
    assert.equal(t.restoreLock(l.x,l.z,t.yaw,t.lock),false);
    assert.equal(t.restoreLock(t.x,t.z,t.yaw,{...t.lock,next:4234}),false);
    assert.deepEqual([t.x,t.z],before);
  }
});

test('all four locks require timed gates and manual passage in either direction', () => {
  assert.equal(channel.locks.length,4);
  const t=new Town(vah),resumed=new Town(vah);
  for(const l of channel.locks)for(const d of [1,-1]){
    approachLock(t,l,d);
    const moored=[t.x,t.z];
    t.step({action:true},dt);
    assert.equal(t.lock.phase,'waiting');
    assert.equal(t.passLock(),false);
    move(t,{boost:true},10);
    assert.deepEqual([t.x,t.z],moored);
    assert.equal(t.throttle,0);
    let fills=0,previous='';
    const events=[];
    for(let i=0;t.lock&&i<60*530;i++){
      const q=t.lock;
      if(q.phase!==previous){
        if(q.phase==='filling')fills++;
        const snapshot=JSON.parse(JSON.stringify(q));
        assert.ok(resumed.jump(t.x,t.z,'boat'));
        assert.ok(resumed.restoreLock(t.x,t.z,t.yaw,snapshot),l.id+' '+q.phase);
        assert.deepEqual([resumed.x,resumed.z,resumed.lock],[t.x,t.z,q]);
        previous=q.phase;
      }
      // Test controls only. All travel uses the real rudder and throttle.
      let steer=0;
      if(!q.active){
        const exit=q.phase==='exit';
        const g=l.gates[exit?q.open:q.open+d];
        const beyond=exit?30*d:0;
        const err=Math.atan2(g.x+beyond*g.dx-t.x,t.z-g.z-beyond*g.dz)-t.yaw;
        steer=Math.atan2(Math.sin(err),Math.cos(err))*2.7;
      }
      t.step({boost:!q.active,steer},dt,(type,msg)=>events.push([type,msg]));
    }
    assert.equal(t.lock,null,l.name);
    assert.equal(fills,l.gates.length-1);
    assert.ok(!events.some(([k])=>k==='crash'));
    assert.ok(events.some(([k,m])=>k==='info'&&m.includes('preplavené')));
    const f=channel.chamber(t.x,t.z);
    assert.ok(d>0?f.along>l.length:f.along<0);
  }
});


function crewTrial(crew,options={},seconds=4,power='paddle'){
  const config=configuration({wind:0,currentScale:0,...options},true);
  const local=Object.create(vah);
  local.models=models(vah,config);
  const t=new Town(local);
  t.config=config;t.power=power;t.wind=0;
  assert.ok(t.jump(519,-918,'boat'));
  const start=t.yaw;
  move(t,Array.isArray(crew)?{crew}:crew,seconds);
  return {t,yaw:t.yaw-start,v:t.ship.u};
}
test('port and starboard deliver independent pulls, blade recoveries and steering', () => {
  const pull={boost:true};
  const a=crewTrial([pull,{}]),b=crewTrial([{},pull]),both=crewTrial([pull,pull]);
  assert.ok(a.yaw>.05&&b.yaw<-.05);
  // The seats have different heights and reach even in still water.
  assert.ok(Math.abs(a.v-b.v)<.02*a.v && both.v>a.v*1.9);
  assert.ok(Math.abs(both.yaw)<.002);
  assert.ok(Math.abs(crewTrial(pull).v-both.v)<.001,'same solo and network peak force');
  const turn=crewTrial([{steer:1},{steer:1}]);
  assert.ok(turn.yaw>.3&&Math.abs(turn.v)<.005);
  const mixed=crewTrial([pull,{brake:true}],{rateA:30,rateB:45},.5);
  const [rear,front]=mixed.t.crewInput;
  assert.ok(Math.abs(rear.phase-.25)<1e-8&&Math.abs(front.phase-.375)<1e-8);
  assert.equal(rear.reverse,false);
  assert.equal(front.reverse,true);
  const bail=crewTrial([pull,{boost:true,bailing:.5}]);
  assert.equal(bail.v,a.v);
  assert.equal(bail.t.crewInput[1].stroke,0);
  assert.equal(bail.t.crewInput[1].bailing,.5);
  assert.ok(crewTrial([pull,pull],{forceA:0}).v<both.v*.6);
  assert.ok(Number.isFinite(both.t.forces.vietor.plachta));
});
test('only the stern controls the motor while both crew affect heel', () => {
  const pull={boost:true,steer:1};
  const front=crewTrial([{},pull],{},2,'motor');
  assert.equal(front.t.throttle,0);
  assert.ok(Math.abs(front.yaw)<1e-8);
  const rear=crewTrial([pull,{brake:true,hand:true,steer:-1}],{},2,'motor');
  assert.equal(rear.t.throttle,1);
  assert.ok(rear.yaw>.2);
  assert.ok(rear.t.crewInput.every(member=>member.stroke===0));
  const balance=[{lean:1},{lean:-1}];
  assert.ok(Math.abs(crewTrial(balance).t.roll)<.0001);
  assert.ok(crewTrial(balance,{massA:105,massB:75}).t.roll>.03);
  assert.ok(crewTrial(balance,{massA:75,massB:105}).t.roll<-.03);
  assert.ok(crewTrial([{},{}],{trimB:-.24}).t.roll<-.05);
});


test('a raised blade loses contact on the high side, including local wave troughs',()=>{
  const pull={boost:true};
  const {t}=crewTrial([{},{}],{},0);
  function impulse(index,roll,level=0){
    t.crewInput=null;
    t.roll=roll;
    t.hydro={leftWave:level,rightWave:level};
    const keys=[{},{}];keys[index]=pull;
    let total=0;
    for(let i=0;i<60;i++)total+=t.crewDrive(keys,dt).thrust;
    return total;
  }
  assert.ok(impulse(0,0)>8&&impulse(1,0)>8);
  assert.ok(impulse(0,.34)<.05&&impulse(1,.34)>8);
  assert.ok(impulse(0,-.34)>8&&impulse(1,-.34)<.05);
  assert.ok(impulse(0,0,-.4)<.05);
});

test('true compass follows meridians and wind stays geographic through the delta',()=>{
  const t=new Town(vah);
  const local=t.convergence;
  assert.ok(local>.03&&local<.05);
  for(const mode of ['car','walk','fly','boat']){
    assert.ok(t.switchMode(mode));
    assert.ok(Math.abs(t.convergence-local)<.0003);
  }
  for(const point of [channel.world(18.47,47.73),channel.center.at(-1)]){
    const [lon,lat]=channel.geo(...point);
    const [x,z]=channel.world(lon,lat+.0001);
    const north=Math.atan2(x-point[0],point[1]-z);
    assert.ok(Math.abs(north+channel.convergence(...point))<1e-5);
  }
  assert.ok(t.jump(...channel.center.at(-1),'boat'));
  assert.ok(t.convergence>.18&&t.convergence<.19);
  t.config={currentScale:0};
  t.wind=20;t.windBearing=0;t.yaw=-t.convergence;
  t.step({},dt);
  assert.ok(t.forces.vietor.X<0);
  assert.ok(Math.abs(t.forces.vietor.Y)<1e-6);
});


test('both lock walls and launch clearance follow beam and deployed canisters',()=>{
  const t=new Town(vah);
  for(const [tanks,widthExtra,tankOffset,half] of [
    [false,0,0,.6756],[false,.2,.4,.7756],[true,0,0,1.075],[true,.2,.4,1.575]
  ]){
    t.config=configuration({tanks,widthExtra,tankOffset},true);
    assert.ok(Math.abs(t.boatDimensions().half-half)<1e-6);
    for(const l of channel.locks){
      const [a,b]=l.gates,{dx,dz}=a,x=(a.x+b.x)/2,z=(a.z+b.z)/2;
      for(const side of [-1,1]) for(const dir of [-1,1]){
        const yaw=Math.atan2(dir*dx,-dir*dz),state={id:l.id,open:0};
        const block=gap=>t.boatBlock(x-side*dz*(l.half-gap),z+side*dx*(l.half-gap),yaw,state);
        assert.equal(block(half+.047),null,l.name);
        assert.equal(block(half-.014),'Stena komory',l.name);
      }
      const start=t.launch(x,z);
      assert.ok(start && channel.wet(start.x,start.z,half+.022),l.name);
      assert.equal(t.boatBlock(start.x,start.z,start.yaw,null),null,l.name);
    }
  }
});

test('the two local railway crossings stop the car at a warning and let it go when clear',async()=>{
  const {default:rail}=await import('../assets/sala/rail.json',{with:{type:'json'}});
  for(const [x,z,dx,dz,spacing,width] of rail.crossings.filter(g=>g[0]<1000)){
    const t=new Town(vah),gate={x,z,dx,dz,spacing,width,warn:true};
    t.jump(x-dx*36,z-dz*36,'car');
    t.yaw=Math.atan2(dx,-dz);
    t.railTraffic={gates:[gate],coaches:[]};
    const along=()=>(t.x-x)*dx+(t.z-z)*dz;
    assert.ok(Math.abs(along()+36)<1);
    move(t,{boost:true},8);
    assert.ok(Math.abs(t.speed)<.001);
    assert.ok(Math.abs(along()+spacing+3.13)<.12);
    gate.warn=false;
    move(t,{boost:true},5);
    assert.ok(along()>spacing&&t.speed>2);
  }
});
