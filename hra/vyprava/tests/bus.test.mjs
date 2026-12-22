import {after,test} from 'node:test';
import {strict as assert} from 'node:assert';
import * as T from 'three';
import rails from '../assets/sala/rail.json' with {type:'json'};
import streets from '../assets/sala/streets.json' with {type:'json'};
import map from '../assets/sala/map.json' with {type:'json'};
import {weathering} from '../src/landmarks.js';
import {stationModel} from '../src/sala-station.js';
import {trafficRoutes} from '../src/sala-traffic.js';
import {buses,busObstacle,isTerminalStop} from '../src/sala-bus-layout.js';

const root=new T.Group();
const paint=weathering(root).layer('TOWN');
const station=stationModel(paint);
root.add(station);root.updateMatrixWorld(true);
const lod=root.getObjectByName('Šaľa · prímestské autobusy');
const world=(x,z)=>new T.Vector3(x,0,z).applyMatrix4(station.matrixWorld);
const sample=(x,z,r=0)=>{
  const p=world(x,z);
  return busObstacle(p.x,p.z,r);
};
after(()=>{
  root.traverse(o=>o.geometry?.dispose());
  root.userData.dispose();
  paint.material.dispose();
});

test('Model, prekážka a pozície nastúpenia používajú spoločné metre',()=>{
  assert.equal(station.position.x,rails.station[0]);
  assert.equal(station.position.z,rails.station[1]);
  assert.deepEqual(buses.map(v=>v.bay),[2,8]);
  for(const bus of buses){
    const {x,z,direction:q,curb}=bus;
    const mark=bus.bay===2?-21.77:-59.42; // stop_position nodes in the lane
    assert.ok(Math.abs((mark-x)*q-5.3)<.4);
    assert.ok(Math.abs(curb-z-q*1.425)<1e-6);
    assert.equal(sample(x,z),3.487);
    assert.equal(sample(x+6.04,z+1.267),3.487);
    assert.equal(sample(x+6.06,z),0);
    assert.equal(sample(x,curb),0);
    assert.equal(sample(x,curb,.17),3.487);
    assert.equal(sample(x+6.268,curb,.2),0);
    // Inspect both meshes, including the direction of the glazed door
    // bottoms (only the two passenger doors have glass below 87 cm).
    for(const level of lod.levels.slice(0,2)){
      const g=level.object.geometry,p=g.getAttribute('position'),tag=g.getAttribute('clnSurface');
      const tyres=new Set(),doors=new Set();
      for(let i=0;i<p.count;i++){
        const u=(p.getX(i)-x)*q,v=(p.getZ(i)-z)*q,h=p.getY(i);
        if(Math.abs(u)>6.1||Math.abs(v)>1.65)continue;
        if(h<.028)tyres.add(Math.round(u*1000)+':'+Math.sign(v));
        if(tag.getX(i)===22&&h<.87){
          assert.ok(Math.abs(v-1.275)<.004,'Zasklené dvere musia smerovať k obrubníku');
          doors.add(Math.sign(u));
        }
      }
      assert.equal(tyres.size,4);
      assert.deepEqual(doors,new Set([-1,1]));
    }
  }
  assert.equal(busObstacle(-1110.09,335.03,4),0);
  assert.equal(busObstacle(-1152.4,326.03,1),0);
  for(const z of [-25.33,-30.83,-37.8,-45.77,-50.34])assert.equal(sample(-40.71,z,2.7),0);
});

test('Žiadna trasa áut ani chodcov a žiadne parkovacie miesto nezasahuje do státí',()=>{
  const terminal=map.nodes.filter(([x,z,k])=>k===2&&isTerminalStop(.1*x,.1*z));
  assert.equal(terminal.length,8);
  const inverse=station.matrixWorld.clone().invert();
  const local=(x,z)=>new T.Vector3(x,0,z).applyMatrix4(inverse);
  // A conservative bounding box for both buses and all waiting passengers,
  // expanded by more than the swept radius of a van or bicycle.
  const inside=(a,b)=>Math.max(a.x,b.x)>=-64&&Math.min(a.x,b.x)<=-17&&
    Math.max(a.z,b.z)>=-57&&Math.min(a.z,b.z)<=-19;
  function checkPath(points){
    for(let i=1;i<points.length;i++)assert.ok(!inside(points[i-1],points[i]));
  }
  const routes=trafficRoutes(map,streets,[5.4,4.6,4.4,3.8,2.7,3.3,1.95,1.8,1.45,3.1]);
  assert.ok(routes.length&&streets.paths.length);
  for(const route of routes)checkPath(route.points.map(({x,z})=>local(x,z)));
  for(const [,,path] of streets.paths){
    const pts=[];
    for(let i=0;i<path.length;i+=2)pts.push(local(.1*path[i],.1*path[i+1]));
    checkPath(pts);
  }
  for(const [x,z] of streets.stalls){
    const p=local(.1*x,.1*z);
    assert.ok(!inside(p,p));
  }
});

test('Prímestské autobusy majú jedinú viditeľnú dávku a spoločné osvetlenie stanice',()=>{
  const eye=new T.PerspectiveCamera();
  const centre=lod.getWorldPosition(new T.Vector3());
  for(const [distance,count,limit] of [[15,1,7000],[195,1,1250],[540,0,0],[20,1,7000]]){
    eye.position.copy(centre);eye.position.y=distance;
    eye.updateMatrixWorld(true);lod.update(eye);
    const meshes=[];
    lod.traverseVisible(obj=>{if(obj.isMesh)meshes.push(obj)});
    assert.equal(meshes.length,count);
    for(const mesh of meshes){
      assert.equal(mesh.material,paint.material);
      assert.ok(mesh.receiveShadow&&!mesh.material.transparent);
      const g=mesh.geometry,p=g.getAttribute('position');
      assert.ok(g.index.count/3<=limit&&g.index.count>0);
      assert.equal(g.getAttribute('clnSurface').count,p.count);
      assert.ok(p.array.every(Number.isFinite));
      g.computeBoundingBox();
      assert.ok(Math.abs(g.boundingBox.min.y-.027)<.00001);
      assert.ok(Math.abs(g.boundingBox.max.y-3.487)<.00001);
    }
  }
});
