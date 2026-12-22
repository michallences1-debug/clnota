import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Playback,animateBoat} from '../src/playback.js';

const packet=(t,speed=1)=>({running:true,epoch:1,elapsed:t/1000*speed,config:{speed},
 boat:{yaw:.014*t/1000*speed,x:.004*t*speed,z:-.003*t*speed,hydro:{pitch:.03,heave:.1},crewInput:[{phase:.97,stroke:.4,lean:.1}]}});

function render(stream,now){
 const sample=stream.sample(now);
 if(!sample)return null;
 const s=structuredClone((sample.f===1?sample.b:sample.a).boat);
 animateBoat(s,sample);
 return {sample,boat:s};
}

test('Príchody v dávkach, modelovaný 201 ms výkyv a 20 s plavby pri 30 až 144 Hz',()=>{
 for(const frequency of [30,60,90,144])for(const speed of [1,2,5,10]){
  const playback=new Playback(),packets=[];
  // Synthetic 20 s trace inspired by a Windows client. This is not a recording.
  for(let i=0;i<=275;i++){
    const t=Math.round(i*1200/275)*1000/60;
    const jitter=i%55===13?134:[0,14,3,22,47,18,8,2,27,6,9,38,5][i%13];
    packets.push({at:Math.max(t+jitter,packets.at(-1)?.at??0),data:packet(t,speed)});
  }
  let previous,coasting=0,steps=0;
  for(let now=0;now<20000;now+=1000/frequency){
   while(packets[0]?.at<=now){const p=packets.shift();playback.push(p.data,p.at)}
   const {boat,sample}=render(playback,now);
   if(previous&&now>500){
     const delta=boat.x-previous.x;
     assert.ok(delta>0,'Zamrznutie alebo cúvnutie pri '+now);
     assert.ok(delta<4*speed*1.22/frequency,'Skok pri '+now);
     steps++;if(sample.lead>0)coasting++;
   }
   assert.ok(Math.abs(boat.x-sample.time*4)<1e-6);
   assert.ok(playback.frames.length<=32&&playback.samples.length<=90);
   assert.ok(playback.delay>=108&&playback.delay<=245);
   previous=boat;
  }
  assert.ok(coasting<steps*.12);
 }
});

test('Chýbajúce snímky sa dopočítajú najviac na 125 ms a komora ostane na mieste',()=>{
 for(const lock of [true,false]){
  const pl=new Playback();
  for(let i=0;i<6;i++){
   const m=packet(i*70);
   if(lock)m.boat.lock={active:true};
   pl.push(m,i*70);
  }
  let p=render(pl,350);
  for(let t=360;t<1500;t+=10)p=render(pl,t);
  assert.ok(Math.abs(p.sample.lead-(lock?0:.125))<1e-6);
  assert.ok(Math.abs(p.boat.x-(lock?1.4:1.9))<1e-6);
  assert.ok(Math.abs(pl.frames.at(-1).data.boat.x-1.4)<1e-9);
 }
});

test('Prestávka, iné tempo, výmena miesta, zmena epochy a opakovaný čas',()=>{
 const pl=new Playback();
 for(const t of [0,70,130,200])pl.push(packet(t),t);
 pl.push({...packet(214),running:false},235);
 assert.equal(render(pl,235).sample.time,.214);
 pl.push(packet(214),4450);pl.push(packet(214),4451);
 assert.equal(pl.frames.length,1);
 assert.equal(render(pl,4451).sample.time,.214);
 pl.push(packet(21.4,10),4454);assert.equal(pl.frames.length,1);
 pl.push({...packet(7),epoch:2},4700);
 assert.equal(render(pl,4701).sample.time,.007);
 assert.equal(pl.frames.length,1);
 pl.reset();assert.equal(render(pl,0),null);
});

test('Smer aj pádlo prejdú hladko cez nulu. Zmení sa len zobrazenie.',()=>{
 const a=packet(0),b=packet(70);
 a.boat.yaw=2*Math.PI-.03;b.boat.yaw=.03;
 b.boat.crewInput[0].phase=.03;
 const copy=structuredClone([a,b]);
 const s={...a.boat};animateBoat(s,{a,b,f:.5,lead:0});
 assert.ok(Math.abs(Math.cos(s.yaw)-1)<1e-7);
 assert.ok(Math.abs(s.crewInput[0].phase)<1e-7);
 assert.deepEqual([a,b],copy);
});
