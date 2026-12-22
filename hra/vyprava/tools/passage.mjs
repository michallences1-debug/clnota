// Optional, CPU-only endurance test. Runs the exact navigator and water model
// without a browser. The driver steers and requests locks, never moves the hull.
// Model time ignores rest stops, fuel, navigation rules and real vessel traffic.
import {aheadOnCourse} from '../src/course.js';
import {makeRoom} from './room.mjs';
import {channel} from '../src/channel.js';
import {performance} from 'node:perf_hooks';
import {strict as assert} from 'node:assert';
const {min,max,sin,cos,atan2,abs,round}=Math;
const r=await makeRoom(),s=r.town,sim=r.sim;
const start=Number(process.argv[2])||0;
if(start){const {x,z}=channel.at(start);assert.ok(s.jump(x,z,'boat'))}
const end=min(channel.length,Number(process.argv[3])||channel.length);
const startTime=performance.now(),from=s.station;
const fmt=x=>Number(x.toFixed(3));
sim.configure({wind:0,gust:0,currentScale:1,manualSea:true,height:0,speed:1});
sim.power('motor');sim.running=true;
let locks=0,count=0,threshold=from+1000,contact=0,arrive=0,closest=Infinity,largest=0,best=from,stalled=0;
const input={boost:true,steer:0,lean:0,hand:false,brake:false,gas:1};
const passenger={boost:false,steer:0,lean:0,hand:false,brake:false,gas:0};
const action={...input,crew:[input,passenger]};
function log(tag){
 console.log(tag,JSON.stringify({km:fmt(s.station/1000),elapsed:fmt(sim.elapsed),steps:count,real:fmt((performance.now()-startTime)*.001),locks,contact,closest:fmt(closest),largest:fmt(largest),u:fmt(s.ship.u),x:fmt(s.x),z:fmt(s.z),yaw:fmt(s.yaw),phase:s.lock?.phase}));
}
function event(type,msg){
 if(type==='crash'||type==='scrape'){if(++contact<3)log(String(msg))}
 if(type==='stop')throw Error(msg);
 if(type==='arrive')arrive++;
 if(type==='info'&&msg?.includes('preplavené')){locks++;log(msg)}
}
log('Štart');
while(sim.running&&!s.arrived&&s.station<end){
 const cur=channel.nearest(s.x,s.z);
 largest=max(largest,cur.dist);
 if(s.lock?.phase==='ready'){assert.ok(s.passLock());log(s.lock.id)}
 const q=s.lock;
 let waypoint;
 if(q&&!q.active){
   const exit=q.phase==='exit',l=channel.locks.find(l=>l.id===q.id);
   const g=l.gates[exit?q.open:q.open+1],beyond=exit?45:0;
   waypoint={x:g.x+beyond*g.dx,z:g.z+beyond*g.dz};
 }else waypoint=aheadOnCourse(s.x,s.z,cur,min(28,max(10,min(cur.left,cur.right)*.32)));
 const err=atan2(waypoint.x-s.x,s.z-waypoint.z)-s.yaw;
 input.steer=q?.active?0:max(-1,min(1,atan2(sin(err),cos(err))*2.8));
 let i=6;
 while(i-->0&&!s.arrived&&s.station<end){sim.step(action,1/60,event);count++}
 if(!s.lock?.active){
   closest=min(closest,s.depth-s.draft);
   if(s.station>best+.1){stalled=0;best=s.station}
   else stalled++;
 }
 if(stalled>700||contact>15||count>65e6){log('Zastavenie');throw Error('Skontroluj prekážku alebo smer jazdy.')}
 if(s.station>threshold){log('Úsek');threshold+=10000}
}
log('Koniec');
if(end===channel.length){assert.equal(s.arrived,true);assert.equal(arrive,1)}
if(!start&&end===channel.length)assert.equal(locks,channel.locks.filter(l=>l.s0>from).length);
assert.equal(contact,0);
