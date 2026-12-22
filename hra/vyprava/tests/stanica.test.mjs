import {test,after} from 'node:test';
import {strict as assert} from 'node:assert';
import * as T from 'three';
import rails from '../assets/sala/rail.json' with {type:'json'};
import streets from '../assets/sala/streets.json' with {type:'json'};
import {trainLine} from '../src/sala-rail.js';

const root=trainLine();
const station=root.getObjectByName('Šaľa · výpravná budova');
const [x0,z0]=rails.station;
root.userData.tick({position:{x:x0,y:2,z:z0}},'low',0);
root.updateMatrixWorld(true);
after(()=>root.userData.dispose());

function cast(objects,x,z,start=7){
  const ray=new T.Raycaster(new T.Vector3(x,start,z),new T.Vector3(0,-1,0),0,start);
  return ray.intersectObjects(objects,true)[0]?.point.y;
}

test('Stanica a terminál používajú jeden materiál a jedinú nepriehľadnú dávku',()=>{
  assert.equal(station.position.x,x0);
  assert.equal(station.position.z,z0);
  assert.equal(station.children.length,1);
  const {geometry:g,material:m}=station.children[0];
  assert.ok(m.isMeshStandardMaterial&&!m.transparent);
  assert.ok(g.index.count/3<15000);
  const pos=g.getAttribute('position'),tags=g.getAttribute('clnSurface');
  assert.equal(pos.count,tags.count);
  assert.ok(pos.array.every(Number.isFinite));
  assert.ok(g.index.array.every(v=>v<pos.count));
  for(let i=0;i<pos.count;i++)assert.ok(pos.getY(i)<=rails.station[2]+.1);

  const shader={...T.ShaderLib.standard,uniforms:{}};
  m.onBeforeCompile(shader);
  for(const name of ['clnWeather','clnNight'])assert.ok(shader.uniforms[name]);
  assert.match(shader.fragmentShader,/tag==18\./);
  root.userData.setNight(1);
  assert.equal(shader.uniforms.clnNight.value,1);
  root.userData.setNight(0);
  assert.equal(shader.uniforms.clnNight.value,0);
});

test('Všetkých osem mapovaných nástupíšť je pod strechou a v jazdných pruhoch nie sú podpery',()=>{
  const stops=streets.props.filter(([x,z,kind])=>kind===9&&
    Math.hypot(x*.1+1146.8,z*.1-320.7)<35);
  assert.equal(stops.length,8);
  for(const [x,z] of stops){
    const y=cast([station],x*.1,z*.1);
    assert.ok(y>4.4&&y<5.7,'Zastávka mimo strechy '+[x,z]);
  }
  for(const [x,z] of [[-1164.22,321.43],[-1152.4,326.03],[-1140.74,330.56],[-1129.16,335.07],
    [-1158.86,307.51],[-1147.18,312.06],[-1135.54,316.58],[-1123.95,321.09]]){
    assert.ok(cast([station],x,z,3.8)<.06);
  }
  for(const z of [-55.24,-37.8,-21.94]){
    const p=station.localToWorld(new T.Vector3(-40.71,0,z));
    assert.ok(cast([station],p.x,p.z,3.45)<.06);
  }
});

test('Dva priechody pri budove znižujú všetky štyri nástupištia k hlave koľajnice',()=>{
  const tracks=[];
  root.traverse(o=>{if(o.name==='Štrk a koľaje')tracks.push(o)});
  assert.ok(tracks.length);
  const linked=new Set();
  for(const walk of rails.walks)for(let i=0;i<walk.length;i+=2)
    linked.add([walk[i],walk[i+1]].join(','));
  let count=0;
  for(const platform of rails.platforms){
    if(platform[0]>=0)continue;
    for(let i=2;i<platform.length-2;i+=2){
      if(!linked.has([platform[i],platform[i+1]].join(',')))continue;
      const x=platform[i]*.01,z=platform[i+1]*.01;
      const dx=platform[i+2]-platform[i],dz=platform[i+3]-platform[i+1],d=Math.hypot(dx,dz);
      const above=s=>cast(tracks,x+dx*s/d,z+dz*s/d,1.1);
      const y=above(0);
      assert.ok(y>=.304&&y<=.311,'Výška prechodu '+y);
      for(const q of [-1,1]){
        const middle=above(q*1.65),high=above(q*3.1);
        assert.ok(y<middle&&middle<high);
        assert.ok(Math.abs(high-.503)<.002);
      }
      count++;
    }
  }
  assert.equal(count,8);
});

test('Tabule s číslami na oboch stranách ôsmich stĺpov vystupujú pred oceľový profil',()=>{
  let total=0;
  for(const [z,columns] of [[-21.94,[1,3]],[-37.8,[0,1,2,3]],[-55.24,[0,2]]]){
    for(const i of columns){
      const x=-59.42+12.47*i;
      for(const q of [-1,1]){
        const direction=new T.Vector3(-q,0,0).transformDirection(station.matrixWorld);
        const eye=station.localToWorld(new T.Vector3(x+q,2.451,z));
        const hit=new T.Raycaster(eye,direction,0,1).intersectObject(station,true)[0];
        assert.ok(hit&&hit.distance<.79);
        total++;
      }
    }
  }
  assert.equal(total,16);
});
