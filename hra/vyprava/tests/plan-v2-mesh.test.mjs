import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import * as T from 'three';
import plan from '../../../model/cln-data.json' with {type:'json'};
import v2 from '../assets/navrh/plan-v2.json' with {type:'json'};

// Use the production OBJ loader, mesh and workshop without WebGL or a DOM.
const {outputFiles}=await build({
  stdin:{contents:'export * from "./inspection.js";export {makeBoat} from "./boat.js";',
    resolveDir:fileURLToPath(new URL('../src',import.meta.url))},
  loader:{'.obj':'text'},platform:'node',bundle:true,format:'esm',write:false,
  plugins:[{name:'shared-three',setup(es){
    es.onResolve({filter:/^three$/},()=>({path:import.meta.resolve('three'),external:true}));
  }}]
});
const {dimensions,readParts,hullProfile,hullSection,adjustedHull,drawInspection,Inspection,makeBoat}=
  await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
const center=plan.rozmery.dlzka/2-.07,draft=plan.rozmery.ponor_plny;
const close=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,a+' ≉ '+b);
const body=boat=>boat.root.children.find(m=>m.userData.fittings);
const base=readParts();
const preset={planV2:true,ribWidth:45,ribHeight:40};

function interpolate(path,x,index){
  if(x<=path[0][0])return path[0][index];
  const i=path.findIndex(p=>p[0]>=x);
  if(i<0)return path.at(-1)[index];
  const a=path[i-1],b=path[i];
  return a[index]+(b[index]-a[index])*(x-a[0])/(b[0]-a[0]);
}

test('plan 2 uses all measured coordinates and retains the original OBJ by default',()=>{
  for(const planV2 of [undefined,false,1,'true']){
    const dims=dimensions({planV2});
    assert.equal(dims.planV2,false);
    assert.equal(adjustedHull(base,dims),base);
    const {rail}=hullProfile(dims);
    assert.deepEqual(rail[0],[-.07,.42,.6]);
    assert.deepEqual(rail.at(-1),[4.63,.585,.012]);
  }
  const dims=dimensions(preset);
  const {rail,chine}=hullProfile(dims);
  const measured=points=>points.map(([x,w,h])=>[x/1000,h/1000,w/1000]);
  assert.deepEqual(rail,measured(v2.S));
  assert.deepEqual(chine,measured(v2.C));
  close(rail.at(-1)[0]-rail[0][0],4.7221);
  close(Math.max(...rail.map(p=>p[2]))*2,1.391);
  const shell=adjustedHull(base,dims);
  assert.equal(shell.lavice,base.lavice);
  assert.equal(shell.kanistre,base.kanistre);
  const panels=shell.trup.filter(p=>p[0][1]===.152&&p[0][2]>0);
  assert.deepEqual([...panels.map(f=>f[3]),panels.at(-1)[2]],rail);
  for(const [i,p] of panels.entries()){
    const s=rail[i],c=chine[i],t=(.152-c[1])/(s[1]-c[1]);
    for(const k of [0,2])close(p[0][k],c[k]+t*(s[k]-c[k]));
  }
});

test('manual widening and freeboard are additive over the new lines, including taper breaks',()=>{
  for(const [widthExtra,heightExtra] of [[0,0],[.12,.08],[.2,.15]]){
    const dims=dimensions({...preset,widthExtra,heightExtra});
    const {rail,chine}=hullProfile(dims);
    assert.equal(rail.length,chine.length);
    for(const x of [0,.32,1.37,1.75,3,3.42,3.43,3.44,3.7,4.21,4.34]){
      const current=hullSection(x,dims);
      const widen=widthExtra*.5*Math.min(1,(4.63-x)/1.2);
      close(current.base,interpolate(v2.C,x*1000,2)/1000);
      close(current.bottom,interpolate(v2.C,x*1000,1)/1000+widen);
      close(current.edge,interpolate(v2.S,x*1000,2)/1000+heightExtra);
      close(current.top,interpolate(v2.S,x*1000,1)/1000+widen);
      close(interpolate(rail,x,2),current.top);
      close(interpolate(chine,x,2),current.bottom);
      close(interpolate(rail,x,1),current.edge);
      close(interpolate(chine,x,1),current.base);
    }
    const front=hullSection(3.7,dims),shell=adjustedHull(base,dims);
    const bulkhead=shell.preglejka[0];
    assert.deepEqual(bulkhead[0],[3.7,front.base,front.bottom]);
    assert.deepEqual(bulkhead[3],[3.7,front.edge,front.top]);
    const deck=shell.trup.find(p=>p[0][0]===3.7&&p[1][0]>3.7);
    assert.deepEqual(deck[0],bulkhead[3]);
    close(interpolate(rail,4.63,2),interpolate(v2.S,4630,1)/1000);
  }
});
function across(transom,x,level){
 const origin=new T.Vector3(x,level-draft,center+.16),forward=new T.Vector3(0,0,-1);
 return new T.Raycaster(origin,forward,0,.159).intersectObject(transom,false);
}

test('the assembled mesh leaves the full motor opening clear at 420 mm, even at maximum lift',t=>{
  const boat=makeBoat();
  t.after(()=>boat.dispose());
  for(const [widthExtra,heightExtra] of [[0,0],[.2,.15]]){
    boat.update({...preset,widthExtra,heightExtra,motorFitted:false});
    boat.root.updateMatrixWorld(true);
    const transom=body(boat);
    for(const x of [-.2099,-.15,0,.15,.2099]){
      assert.ok(across(transom,x,.4199).length>0);
      for(const h of [.4201,.449,.4699+heightExtra])assert.equal(across(transom,x,h).length,0);
    }
    for(const side of [-1,1])for(const h of [.4201,.4699+heightExtra])
      assert.ok(across(transom,.2101*side,h).length>0);
    const {position,normal}=transom.geometry.attributes;
    assert.ok(position.array.every(Number.isFinite)&&normal.array.every(Number.isFinite));
    const vertices=new Set();
    const key=(x,y,z)=>[x,y,z].map(Math.fround).join(',');
    for(let i=0;i<position.count;i++)
      vertices.add(key(position.getX(i),position.getY(i),position.getZ(i)));
    const has=(x,y,w)=>vertices.has(key(w,y-draft,center-x));
    for(const side of [-1,1]){
      assert.ok(has(-.07,.42,.21*side));
      assert.ok(has(-.0791,.47+heightExtra,.21*side));
      assert.ok(has(-.0791,.47+heightExtra,(.6221+widthExtra/2)*side));
    }
    for(const point of hullProfile(dimensions({...preset,widthExtra,heightExtra})).rail)
      assert.ok(has(...point),'missing station '+point[0]);
  }
});

test('switching plan rebuilds the hull once, keeps the motor and restores the original boat',t=>{
  const boat=makeBoat();
  t.after(()=>boat.dispose());
  const old=body(boat),original=old.geometry.attributes.position.array.slice();
  const motor=boat.root.children.find(m=>m.name.startsWith('Dvojtakt'));
  const roof=boat.root.children.find(m=>m.name==='Plachta nad táborom');
  const sail=boat.root.children.find(m=>m.name==='Plachta s latami');
  const beamCorners=()=>{
    const corners=[],p=sail.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=center-p.getZ(i),h=draft+p.getY(i),w=p.getX(i);
      if(Math.abs(x-2.8)<.046&&h>.4&&h<.51&&w>.5)corners.push([x,h,w]);
    }
    return corners;
  };
  const originalBeam=beamCorners();
  let disposed=0;
  old.geometry.addEventListener('dispose',()=>disposed++);
  boat.update({lightbar:'bow'});
  const height=boat.beamOrigin.position.y;
  boat.update({lightbar:'bow',planV2:true});
  assert.equal(disposed,1);
  const changed=body(boat);
  assert.notEqual(changed,old);
  assert.ok(boat.root.children.includes(motor));
  close(motor.position.y,0);
  close(roof.position.y,.05);
  const ends=beamCorners();
  assert.ok(ends.length>0);
  for(const [x,h,w] of ends){
    close(Math.abs(x-2.8),.0225,1e-6);
    close(Math.abs(h-.455),.0475,1e-6);
    close(w,interpolate(v2.S,2800,1)/1000,1e-6);
  }
  close(boat.beamOrigin.position.y-height,interpolate(v2.S,4350,2)/1000-hullSection(4.35).edge);
  boat.update({planV2:true,mode:'motor',speed:2,time:2,lightbar:'roof'});
  assert.equal(body(boat),changed);
  boat.update({lightbar:'bow'});
  close(roof.position.y,0);
  assert.deepEqual(beamCorners(),originalBeam);
  close(boat.beamOrigin.position.y,height);
  const restored=body(boat).geometry.attributes.position.array;
  assert.equal(restored.length,original.length);
  assert.ok(restored.every((v,i)=>v===original[i]));
});

test('the workshop shows the raked transom at zero and the local section elsewhere',()=>{
  const labels=[];
  const ctx=new Proxy({measureText:s=>({width:s.length*6}),fillText:s=>labels.push(s)},
    {get:(target,k)=>target[k]??((...args)=>{
      for(const arg of args)if(typeof arg==='number')assert.ok(Number.isFinite(arg));
    })});
  for(const [width,height] of [[304,244],[480,300],[800,270]]){
    labels.length=0;
    const plate=drawInspection(ctx,width,height,dimensions(preset),0).section;
    close(plate.top,.6221);close(plate.edge,.47);close(plate.base,.035);
    close(plate.notch.level,.42);close(plate.notch.depth,.05);
    close(plate.notch.along,Math.hypot(.05,.0091));
    for(const label of ['Plán 2','4,72 m','Výrez na motor','420 × 50 mm','51 mm'])assert.ok(labels.includes(label));
    const boosted=drawInspection(ctx,width,height,dimensions({...preset,heightExtra:.15}),0).section;
    close(boosted.notch.depth,.2);close(boosted.notch.level,.42);
  }
  const canvas={width:420,height:300,getContext:()=>ctx,setAttribute(_,label){this.label=label}};
  const viewer=new Inspection(canvas);
  viewer.show(preset);viewer.inspect(0);
  assert.match(canvas.label,/Výrez na motor/);
  viewer.inspect(1.75);
  assert.deepEqual(viewer.drawing.section,hullSection(1.75,dimensions(preset)));
  close(viewer.drawing.members[1].height,.04);
  viewer.show({});
  assert.deepEqual(viewer.drawing.section,hullSection(1.75));
  close(viewer.drawing.members[1].height,.02);
  viewer.dispose();
});
