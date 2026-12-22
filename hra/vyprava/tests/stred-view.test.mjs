import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {win32} from 'node:path';
import {build} from 'esbuild';
import * as T from 'three';
import {Sound} from '../src/audio.js';
import {paddleStroke} from '../src/paddle.js';

// Exercise the real OBJ, rig and City camera on the CPU. Skip the unrelated
// town scenery and geography imports. No WebGL, DOM, sockets or audio device.
// win32.basename accepts both separators, even on a POSIX host.
const cityModule=file=>win32.basename(file)==='city.js';
test('Kamerový test odpojí scénu na Windows aj na macOS',()=>{
  assert.equal(cityModule('C:\\hra\\src\\city.js'),true);
  assert.equal(cityModule('/hra/src/city.js'),true);
  assert.equal(cityModule('/hra/src/other-city.js'),false);
});
const bundle=await build({
  stdin:{contents:'export {makeBoat} from "./boat.js"; export {City} from "./city.js";',
    resolveDir:fileURLToPath(new URL('../src',import.meta.url))},
  loader:{'.obj':'text'},platform:'node',bundle:true,format:'esm',write:false,
  plugins:[{name:'camera-only',setup(es){
    es.onResolve({filter:/^three$/},()=>({path:import.meta.resolve('three'),external:true}));
    es.onResolve({filter:/^\./},({importer,path})=>{
      if(cityModule(importer)&&path!=='./crew.js'&&path!=='./route.js')
        return {path,namespace:'scenery'};
    });
    es.onLoad({filter:/.*/,namespace:'scenery'},()=>({contents:'module.exports={}'}));
  }}]
});
const {makeBoat,City}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const boat=makeBoat();
after(()=>boat.dispose());
const rig=boat.root.children.find(o=>o.isSkinnedMesh&&o.skeleton.bones.some(b=>b.name==='Hlava 1'));
const bones=rig.skeleton.bones;
const joint=(name,i=0)=>bones.filter(b=>b.name===name)[i];
const seats=[0,2,1];
const v=(x,y,z)=>new T.Vector3(x,y,z);

function visible(){
  const {index,drawRange,attributes}=rig.geometry;
  const set=new Set();
  for(let j=0;j<drawRange.count;j++)set.add(bones[attributes.skinIndex.getX(index.array[j])]);
  return set;
}

function view({people=3,seat=2,input,first=true,trimC=0,motorOn=false,dt=0,bailing=0,mode='paddle'}={}){
  boat.root.position.set(0,0,0);boat.root.rotation.set(0,0,0);
  boat.update({people,seat,crewInput:input,firstPerson:first,trimC,motorOn,dt,bailing,mode,stroke:1});
}

const rower=(stroke=0,phase=.25)=>({stroke,phase,lean:0,steer:0,bailing:0});

function cityView({people=3,seat=2,input,trimC=0,roll=0,pitch=0}={}){
  const town={mode:'boat',power:'paddle',seat,config:{people,trimC},crewInput:input,
    x:1400000,z:560000,y:-1.7,yaw:.91,roll,draft:.153313,
    steer:0,wind:0,stroke:1,ship:{u:0},hydro:{pitch,board:{angle:.3}}};
  const city=new City(town),camera=new T.PerspectiveCamera(67,1.77);
  let frame;
  const world={camera,focal:v(),prefs:{motion:false},orbit:0,pitch:0,zoom:1,
    boat:{...boat,update:args=>{frame=args;boat.update(args)}},water:{mesh:new T.Object3D()},
    weather:()=>0,center(){},lens(fov){camera.fov=fov;camera.updateProjectionMatrix()}};
  Object.assign(city,{objects:[],margin:{update(){}},car:{root:{}},walker:{root:{}},spray(){}});
  city.update(world,0,0);
  camera.updateMatrixWorld();
  const local=boat.root.worldToLocal(camera.position.clone());
  return {frame,town,local,camera};
}

const close=(a,b)=>assert.ok(a.distanceTo(b)<1e-7,a.toArray()+' ≉ '+b.toArray());
const projected=(camera,bone)=>boat.root.localToWorld(bone.position.clone()).project(camera);
const onScreen=p=>Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<1;

test('one, two and three occupants keep their own eyes, arms and head masks',()=>{
  for(const people of [1,2,3,2,1])for(let seat=0;seat<people;seat++){
    const input=[rower(),rower(),rower()].slice(0,people);
    const {local}=cityView({people,seat,input,roll:.17,pitch:.027});
    const shown=visible(),viewer=seats[seat],head=joint('Hlava '+viewer);
    close(boat.eye,v(0,.004,-.109).applyQuaternion(head.quaternion).add(head.position));
    assert.ok(local.distanceTo(boat.eye)<.4);
    assert.ok(viewer===1 ? local.z>0&&local.z<1 : viewer===0 ? local.z>1.5 : local.z<-.5);
    for(const [i,k] of seats.entries()){
      assert.equal(shown.has(joint('Hlava '+k)),i<people&&i!==seat);
      for(const name of ['Nohy ','Vesta ','Pádlo '])assert.equal(shown.has(joint(name+k)),i<people);
      for(const side of [0,1])assert.equal(shown.has(joint('Ruka',2*k+side)),i<people);
    }
    view({people,seat,first:false});
    const outside=visible();
    assert.equal(bones.filter(b=>outside.has(b)&&b.name.startsWith('Hlava ')).length,people);
  }
  view({people:2,seat:2});
  assert.ok(boat.eye.z>1.5);
  assert.equal(visible().has(joint('Vesta 1')),false);
  view({people:0});
  assert.equal(rig.visible,false);
});

test('the middle sightline clears the bow paddler at rest and through the stroke',()=>{
  for(const phase of [null,.05,.25,.5,.75]){
    const member=()=>phase===null?rower():rower(1,phase);
    const {camera}=cityView({input:[rower(),member(),member()]});
    const ray=new T.Raycaster();
    ray.setFromCamera({x:0,y:0},camera);
    assert.equal(ray.intersectObject(rig,false).length,0,'blocked at '+phase);
    assert.ok(onScreen(projected(camera,joint('Ruka',2))));
  }
});

test('middle controls move only the middle rig and match the simulated paddle',()=>{
  const input=[rower(),rower(),rower(1)];
  const {frame,town}=cityView({input,trimC:.17});
  assert.equal(frame.board,town.hydro.board);
  assert.equal(frame.crewInput,input);
  assert.equal(frame.trimC,.17);
  assert.equal(joint('Nohy 1').position.x,.17);
  // Compare poses at the drawing's exact draft, before City rounds it.
  view({input,trimC:.17});
  const old=boat.paddleTips.map(t=>t.clone()),right=joint('Ruka',3).position.clone();
  for(const [phase,reverse] of [[.12,true],[.25,false],[.75,false]]){
    Object.assign(input[2],{phase,reverse,lean:.34,steer:.21});
    view({input,trimC:.17});
    const expected=paddleStroke({...input[2],seat:2,trim:.17});
    const {ax,ay,az,bx,by,bz,depth}=expected;
    close(boat.paddleTips[0],old[0]);close(boat.paddleTips[2],old[2]);
    close(boat.paddleTips[1],v(bx,by,bz));
    assert.ok(Math.abs(boat.paddleDepths[1]-depth)<1e-6);
    close(joint('Ruka',2).position,v(ax,ay,az));
    const grip=joint('Ruka',3).position;
    const shaft=new T.Line3(v(ax,ay,az),v(bx,by,bz));
    close(shaft.closestPointToPoint(grip,true,v()),grip);
    assert.ok(grip.distanceTo(right)>.01);
  }
  view({input:[rower(1),rower(),rower(1)],motorOn:true});
  assert.equal(boat.paddleDepths[0],0);
  assert.ok(boat.paddleDepths[1]>.15);
  view({input:[rower(1),rower(1)],dt:.001,bailing:.4});
  assert.equal(boat.paddleDepths[1],0);
  assert.ok(joint('Prúd z vedra',1).scale.x<.001);
});

test('the middle hand pours its own bucket while the others can still paddle',()=>{
  const input=[rower(1),rower(1),{...rower(),bailing:.4}];
  const {camera}=cityView({input});
  const pail=joint('Vedro',1);
  assert.ok(pail.position.x>.7&&pail.position.y>.55);
  assert.ok(joint('Prúd z vedra',1).scale.x>.95);
  close(joint('Ruka',3).position,v(0,.156,0).applyQuaternion(pail.quaternion).add(pail.position));
  for(const bone of [pail,joint('Ruka',2),joint('Ruka',3)])assert.ok(onScreen(projected(camera,bone)));
  const shown=visible();
  assert.ok(shown.has(pail)&&shown.has(joint('Prúd z vedra',1)));
  for(const k of [0,2]){
    assert.equal(shown.has(joint('Vedro',k)),false);
    assert.ok(boat.paddleDepths[k]>.1);
  }
  assert.equal(boat.paddleDepths[1],0);
  input[2].bailing=0;input[1].bailing=.4;
  view({input,bailing:.4});
  assert.ok(joint('Prúd z vedra',1).scale.x<.001);
  assert.ok(joint('Prúd z vedra',2).scale.x>.95);
});

// Observe mix requests only. No AudioContext is created.
function probe(){
  const sound=new Sound(),events=[];
  sound.loops={};
  sound._loop=id=>{sound.loops[id]={}};
  sound._layer=(t,id,val,f,fade,side)=>Object.assign(sound.loops[id],{val,side});
  for(const event of ['_wood','_splash','_hiss','_bubbles'])
    sound[event]=(...args)=>events.push([event,...args]);
  function step(t,config,crew,options={}){
    sound.update({scene:'river',dt:.25,state:{config},crew,...options});
    sound._rowing(t,sound.frame,true);
    sound._bailing(t,sound.frame,true);
  }
  return {sound,step,events};
}

test('the middle blade and bucket use the right station and stop when it closes',()=>{
  const {sound,step,events}=probe(),crew=[rower(),rower(),rower(1)];
  const {camera}=cityView({input:crew});
  const settings={people:3};
  step(0,settings,crew,{boat,camera});
  assert.ok(sound.loops.blade2.val>0&&sound.loops.blade2.side>0);
  assert.equal(sound.loops.blade0,undefined);assert.equal(sound.loops.blade1,undefined);
  events.length=0;
  crew[2].bailing=.86;
  step(.25,settings,crew,{boat,camera});
  assert.equal(sound.loops.blade2.val,0);
  crew[2].bailing=.23;
  step(.88,settings,crew,{boat,camera});
  const splashes=events.filter(e=>e[0]==='_splash');
  assert.equal(splashes.length,1);assert.ok(splashes[0][3]>0);
  events.length=0;
  crew[2].bailing=.86;
  step(1.2,{people:2},crew,{boat,camera});
  crew[2].bailing=0;
  step(2,{people:2},crew,{boat,camera});
  step(2.5,settings,crew.slice(0,2),{boat,camera,effort:1});
  assert.equal(sound.loops.blade2.val,0);
  assert.deepEqual(events,[]);
});

test('recorded middle blades without a phase or pull use rateC and forceC',()=>{
  function sample(forceC,rateC){
    const {sound,step}=probe();
    step(0,{people:3,forceC,rateC},[rower(),rower(),{stroke:1}]);
    return [sound.blades[2].phase,sound.loops.blade2?.val??0];
  }
  const [phase,strong]=sample(135,60);
  assert.equal(phase,.25);
  assert.ok(strong>sample(45,60)[1]);
  assert.equal(sample(85,30)[0],.125);
  assert.deepEqual(sample(85,0),[0,0]);
});
