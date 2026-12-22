import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import ground from '../assets/dunaj/join.json' with {type:'json'};
import shore from '../assets/dunaj/nabrezie.json' with {type:'json'};
import map from '../assets/sala/map.json' with {type:'json'};
import {foreshore} from '../src/foreshore.js';
import {channel} from '../src/channel.js';

const {abs,min,max}=Math;
const widths=[5.4,4.6,4.4,3.8,2.7,3.3,1.95,1.8,1.45,3.1];
const groundTriangles=[];
for(let i=0;i<ground.indices.length;i+=3){
  const triangle=ground.indices.slice(i,i+3).flatMap(k=>ground.bank.slice(3*k,3*k+3).map(v=>v*.1));
  groundTriangles.push(triangle);
}
const patches=[];
for(const patch of [...shore.beaches,...shore.slides]){
  for(let i=0;i<patch.length;i+=9)patches.push(patch.slice(i,i+9).map(v=>v*.01));
}
function surface(tris,x,z){
  for(const [a,y,b,c,h,d,e,k,f] of tris){
    if(x<min(a,c,e)||x>max(a,c,e)||z<min(b,d,f)||z>max(b,d,f))continue;
    const det=(d-f)*(a-e)+(e-c)*(b-f);
    if(abs(det)<1e-6)continue;
    const u=((d-f)*(x-e)+(e-c)*(z-f))/det;
    const v=((f-b)*(x-e)+(a-e)*(z-f))/det;
    if(u>=0&&v>=0&&u+v<=1)return u*y+v*h+(1-u-v)*k;
  }
  return null;
}
function segments(x,z){
  const edges=[];
  function append(a,b,c,d,limit){
    if(min(a,c)>x+140||max(a,c)<x-140||min(b,d)>z+140||max(b,d)<z-140)return;
    const dx=c-a,dz=d-b;
    edges.push({a,b,dx,dz,length2:dx*dx+dz*dz||1,limit});
  }
  for(const [type,,,xy] of map.roads){
    for(let i=2;i<xy.length;i+=2)
      append(xy[i-2]*.1,xy[i-1]*.1,xy[i]*.1,xy[i+1]*.1,widths[type]||2);
  }
  for(const line of channel.piers){
    for(let i=1;i<line.length;i++)append(...line[i-1],...line[i],2);
  }
  return edges;
}

test('roots follow the triangulated gravel strip and stay clear of water and paved areas',()=>{
  const {root,update}=foreshore();
  const mx=new T.Matrix4(),point=new T.Vector3(),seen=new Set();
  for(const [cx,cz] of [[477,-855],[-586,-1694],[280,-991],[700,-780],[-1000,-1800]]){
    const edges=segments(cx,cz);
    const triangles=groundTriangles.filter(([a,,b,c,,d,e,,f])=>
      min(a,c,e)<cx+121&&max(a,c,e)>cx-121&&min(b,d,f)<cz+121&&max(b,d,f)>cz-121);
    update(cx,cz,'high',2);
    for(const mesh of root.children){
      if(mesh.count)seen.add(mesh.name);
      assert.ok(mesh.count<mesh.instanceMatrix.count);
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,mx);
        assert.ok(mx.elements.every(Number.isFinite));
        const {x,y,z}=point.setFromMatrixPosition(mx);
        const h=surface(triangles,x,z);
        assert.ok(h!==null&&h<0&&h> -1.65&&abs(y-h)<.05,mesh.name);
        assert.equal(channel.wet(x,z),false);
        assert.equal(channel.chamber(x,z),null);
        assert.equal(surface(patches,x,z),null);
        for(const e of edges){
          const u=x-e.a,v=z-e.b,t=max(0,min(1,(u*e.dx+v*e.dz)/e.length2));
          assert.ok((u-t*e.dx)**2+(v-t*e.dz)**2>e.limit**2);
        }
      }
    }
  }
  assert.equal(seen.size,8);
  root.userData.dispose();
});

test('foreshore detail is stable over travel, quality changes, wind and disposal',()=>{
  const {root,update}=foreshore();
  const snapshot=()=>root.children.map(m=>m.instanceMatrix.array.slice(0,m.count*16));
  const triangles=()=>root.children.reduce((sum,m)=>sum+m.geometry.attributes.position.count*m.count/3,0);
  const scene=new T.Scene();scene.add(root);
  update(477,-855,'high',1);
  const ref=snapshot(),high=triangles();
  assert.ok(high>1000&&high<100000);
  const mesh=root.children[0],shader={vertexShader:'#include <begin_vertex>',uniforms:{}};
  mesh.material.onBeforeCompile(shader);
  const versions=root.children.map(m=>m.instanceMatrix.version);
  update(477.08,-855.1,'high',2.4);
  assert.equal(shader.uniforms.shoreClock.value,2.4);
  assert.deepEqual(root.children.map(m=>m.instanceMatrix.version),versions);
  update(477,-855,'medium',3);
  const medium=triangles();
  update(477,-855,'low',4);
  assert.ok(triangles()>0&&triangles()<medium&&medium<high);
  const finish=channel.at(channel.length);
  update(finish.x,finish.z,'high',5);
  assert.equal(triangles(),0);
  update(477,-855,'high',6);
  assert.deepEqual(snapshot(),ref);
  root.userData.dispose();root.userData.dispose();
  update(0,0,'high',7);
  assert.equal(root.children.length,0);
  assert.equal(scene.children.length,0);
});
