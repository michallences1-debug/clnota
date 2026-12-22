import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import * as T from 'three';
import map from '../assets/sala/map.json' with {type:'json'};
import survey from '../assets/sala/buildings.json' with {type:'json'};
import streets from '../assets/sala/streets.json' with {type:'json'};
import roofs from '../assets/sala/roofs.json' with {type:'json'};
import {replaceBuildings} from '../src/sala-landmarks.js';
import {makeTraffic,trafficRoutes,signalAxis,signalState} from '../src/sala-traffic.js';
import {makePeople} from '../src/sala-people.js';

const {abs,hypot}=Math;
const widths=[5.4,4.6,4.4,3.8,2.7];
const centre={x:-136,y:2,z:-116},remote={x:750000,y:2,z:510000};
const blocks=[...survey.build,...map.build];

test('roof estimates, local businesses and stops match their source indices',()=>{
  assert.equal(roofs.colour.length,blocks.length);
  assert.ok(roofs.colour.filter(Boolean).length>5000);
  assert.ok(roofs.colour.every(c=>Number.isInteger(c)&&c>=0&&c<=0xffffff));
  for(const [id,floors,kind] of streets.levels){
    assert.ok(blocks[id]&&floors>=0&&floors<=40&&kind>=0&&kind<=5);
  }
  for(const [id,label,x,z] of streets.shops){
    assert.ok(blocks[id]&&streets.labels[label]&&Number.isFinite(x+z));
  }
  const stops=streets.props.filter(p=>p[2]===9);
  assert.ok(stops.length>=35&&streets.stops.includes('Autobusová stanica'));
  for(const [,,,,name] of stops)assert.ok(name===-1||streets.stops[name]);
});

test('both directions stay on connected roads and obey signed one-way links',()=>{
  const flags=new Map(streets.links.map(([id,flags])=>[id,flags]));
  for(const path of streets.routes){
    let prev=null;
    for(const [id,a,b] of path){
      const [type,,,xy]=map.roads[id];
      assert.ok(type<=3&&a!==b&&a>=0&&b>=0&&a<xy.length/2&&b<xy.length/2);
      if(flags.get(id)&3)assert.ok(b>a);
      if(prev)assert.deepEqual(xy.slice(a*2,a*2+2),prev);
      prev=xy.slice(b*2,b*2+2);
    }
  }
  const routes=trafficRoutes(map,streets,widths);
  assert.equal(routes.length,24);
  for(const route of routes){
    assert.ok(route.length>2000);
    for(let i=0;i<route.points.length-1;i++){
      const a=route.points[i],b=route.points[i+1];
      assert.ok(a.limit>0&&a.limit<15);
      assert.ok(abs(hypot(a.dx,a.dz)-1)<1e-8);
      assert.ok(abs(b.s-a.s-hypot(b.x-a.x,b.z-a.z))<1e-7);
    }
  }
  assert.ok(routes.some(r=>r.controls.some(c=>c.axis>=0)));
});

test('signal phases give opposite approaches the same light and a shared clearance interval',()=>{
  for(let n=0;n<2;n++){
    const a=signalAxis(n,.66,-.751),b=signalAxis(n,.751,.66);
    assert.equal(a,signalAxis(n,-.66,.751));
    assert.notEqual(a,b);
    let red=0;
    for(let t=-54;t<0;t+=.25){
      const x=signalState(a,t),y=signalState(b,t);
      assert.ok(!x||!y);
      assert.equal(x,signalState(a,t+54));
      if(!x&&!y)red+=.25;
    }
    assert.equal(red,4);
  }
});

test('local cars move independently, illuminate, obey the collision hull and release the owner',()=>{
  const root=makeTraffic(map,streets,widths),data=root.userData;
  const town={mode:'boat',x:477,z:-855,y:-1.7,yaw:0,speed:0};
  assert.ok(data.moving>200&&data.parked>650);
  data.tick(centre,'high',0,town);
  assert.ok(!Object.keys(town).includes('roadTraffic'));
  assert.ok(data.visible>20);
  const lens=root.children.at(-1),shadow=root.children.at(-2);
  assert.equal(lens.count,0);
  data.setNight(1);
  data.tick(centre,'high',.05,town);
  assert.ok(lens.count>0&&lens.count<shadow.count);
  const m=new T.Matrix4(),p=new T.Vector3(),a=new T.Vector3();
  shadow.getMatrixAt(0,m);p.setFromMatrixPosition(m);
  assert.ok(town.roadTraffic.blocked(town,p.x,p.z,p.y,0,'car'));
  assert.ok(!town.roadTraffic.blocked(town,p.x,p.z,p.y+6,0,'walk'));
  lens.getMatrixAt(0,m);a.setFromMatrixPosition(m);
  for(let i=1;i<=20;i++)data.tick(centre,'high',.05+i*.05,town);
  lens.getMatrixAt(0,m);p.setFromMatrixPosition(m);
  assert.ok(a.distanceTo(p)>1);
  data.tick(remote,'high',2,town);
  assert.ok(root.children.every(m=>!m.visible));
  data.dispose();
  assert.ok(!town.roadTraffic&&!root.children.length);
});

test('walkers, cyclists and anglers follow the extracted land paths with finite joint transforms',()=>{
  const root=makePeople(streets.paths),data=root.userData;
  assert.ok(data.population>300);
  const seen=new Set(),m=new T.Matrix4();
  for(const [kind,,raw] of streets.paths){
    if(seen.has(kind))continue;
    const loc={x:raw[0]*.1,y:2,z:raw[1]*.1};
    for(const time of [0,.62,8,90]){
      data.tick(loc,'high',time);
      for(const mesh of root.children){
        if(!mesh.count)continue;
        if(mesh.name.includes(['oblečenie','bicykle','udice'][kind]))seen.add(kind);
        assert.ok(mesh.count<=mesh.instanceMatrix.count);
        for(let i=0;i<mesh.count;i++){
          mesh.getMatrixAt(i,m);
          assert.ok(m.elements.every(Number.isFinite));
        }
      }
    }
  }
  assert.equal(seen.size,3);
  data.tick(centre,'high',8);
  const daylight=root.children[0].count;
  data.setNight(1);data.tick(centre,'high',8);
  assert.ok(daylight>6&&root.children[0].count<daylight);
  data.tick(remote,'low',9);
  assert.ok(root.children.every(m=>!m.visible));
  data.dispose();assert.equal(root.children.length,0);
});

test('street and house batches compile in memory, cull distant cells and release their geometry',async()=>{
  // The browser loads .webp through esbuild. In Node a missing DOM makes
  // both modules skip atlas creation, so no browser or texture I/O is needed.
  const source='export {makeHouses} from "./sala-houses.js"; export {makeRoads} from "./sala-roads.js";';
  const {outputFiles}=await build({
    stdin:{contents:source,resolveDir:fileURLToPath(new URL('../src',import.meta.url))},
    platform:'node',bundle:true,format:'cjs',external:['three'],loader:{'.webp':'empty'},write:false
  });
  const result={exports:{}};
  new Function('module','exports','require',outputFiles[0].text)(result,result.exports,createRequire(import.meta.url));
  const {makeHouses,makeRoads}=result.exports;
  const houses=makeHouses(blocks,replaceBuildings,map.roads),roads=makeRoads(map);
  const {crossings,signals,stops,lamps}=roads.userData.details;
  assert.ok(crossings>250&&signals===2&&stops>=35&&lamps>950);
  assert.ok(houses.userData.buildingCount>6100&&houses.userData.buildingCount<blocks.length);
  for(const group of [houses,roads]){
    const visible=()=>group.children.filter(m=>m.visible&&m.isMesh).length;
    group.userData.setNight(.5);
    group.userData.tick(centre,'high',0);
    const near=visible();
    assert.ok(near>20);
    group.userData.tick(centre,'low',1);
    assert.ok(visible()<near);
    group.userData.tick(remote,'low',2);
    assert.equal(visible(),0);
    group.userData.dispose();
    assert.equal(group.children.length,0);
  }
});

test('a simultaneous approach yields before crossing, clears the junction and allows reversing away',()=>{
  // The two centres would intersect at 3.0 s at their initial speeds.
  const network={nodes:[],roads:[
    [3,0,0,[-1852,0,148,0]],
    [3,0,0,[0,-1437,0,563]]
  ]};
  const data={props:[],links:[],stalls:[],routes:[[[0,0,1]],[[1,0,1]]]};
  const fleet=makeTraffic(network,data,widths),driver={mode:'boat'};
  const cam={x:0,z:0,y:2},a=new T.Vector3(),b=new T.Vector3(),m=new T.Matrix4();
  const shadows=fleet.children.at(-2);
  let nearest=Infinity,south=false,east=false;
  for(let i=0;i<213;i++){
    fleet.userData.tick(cam,'high',i/30,driver);
    assert.equal(shadows.count,2);
    shadows.getMatrixAt(0,m);a.setFromMatrixPosition(m);
    shadows.getMatrixAt(1,m);b.setFromMatrixPosition(m);
    nearest=Math.min(nearest,a.distanceTo(b));
    if(i===0){
      const car={x:a.x-6.2,z:a.z,y:a.y,yaw:Math.PI*.5,speed:30};
      assert.ok(driver.roadTraffic.safeSpeed(car,1/60)<15);
      car.speed=-6;
      assert.equal(driver.roadTraffic.safeSpeed(car,1/60),-6);
    }
    east||=a.x>4;south||=b.z>4;
  }
  assert.ok(south&&east&&nearest>4.5);
  fleet.userData.dispose();
});
