import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root=dirname(dirname(fileURLToPath(import.meta.url)));
const output=join(root,'dist','clnota.glb');

// Executed in an isolated blank tab. The game uses a CanvasTexture, so
// exporting in a browser also preserves its lettering and Slovak coat of arms.
async function exportScene(three, GLTFExporter, GLTFLoader, makeBoat, plan, preview) {
  const {Vector3,Group,Mesh,MeshStandardMaterial,BufferGeometry,Float32BufferAttribute}=three;
  const boat=makeBoat();
  boat.update({mode:'paddle',time:2.1,dt:.24,stroke:.85,speed:5,wind:11});
  boat.root.updateMatrixWorld(true);
  const scene=new three.Scene();
  scene.name='Člnota';
  const center=plan.rozmery.dlzka/2-.07,draft=plan.rozmery.ponor_plny;
  const groups=new Map(),parts=new Map();
  const crew=['Zadák','Stred','Háčik'];
  const hull=boat.root.children.find(o=>o.userData.fittings);
  const material=new MeshStandardMaterial({
    name:'Člnota • farebný náter',vertexColors:true,side:three.DoubleSide,
    map:hull.material.map,metalness:0,roughness:.79,
  });
  const put=(group,name)=>{
    if(!groups.has(group)){
      const node=new Group();
      node.name=group;
      groups.set(group,node);
      scene.add(node);
    }
    const key=group+'/'+name;
    if(!parts.has(key))parts.set(key,{group,name,pos:[],uv:[],col:[]});
    return parts.get(key);
  };

  function split(mesh){
    const bounds=mesh.userData.fittings;
    if(bounds){
      const {tankStart,tankEnd,tankCount,staffStart}=bounds;
      const count=(tankEnd-tankStart)/tankCount;
      if(count%3)throw new Error('Neplatné rozdelenie kanistrov');
      return i=>{
        if(i>=staffStart)return put('Vlajka','Žrď');
        if(i>=tankStart&&i<tankEnd)return put('Kanistre','Kanister '+(1+Math.floor((i-tankStart)/count)));
        return put('Loď','Trup a výstroj');
      };
    }
    if(mesh.isSkinnedMesh){
      mesh.skeleton.update();
      // The runtime batches three people into a single draw. Recover their
      // rigid pieces from the original bone assignments and bake this pose.
      let who=0;
      const part=mesh.skeleton.bones.map(b=>{
        if(b.name.startsWith('Nohy '))who=Number(b.name.slice(-1));
        if(b.name.startsWith('Pádlo '))return put('Pádla','Pádlo '+(who+1));
        if(b.name==='Vedro')return put('Loď','Vedro');
        if(b.name==='Prúd z vedra'||b.name==='Kvapka')return null;
        return put('Posádka',crew[who]);
      });
      const ids=mesh.geometry.attributes.skinIndex;
      return i=>part[ids.getX(i)];
    }
    const result=mesh.name==='Slovenská vlajka'?
      put('Vlajka',mesh.name):put('Motor',mesh.name);
    return ()=>result;
  }

  const tri=[new Vector3(),new Vector3(),new Vector3()],ab=new Vector3(),ac=new Vector3();
  boat.root.traverseVisible(mesh=>{
    if(!mesh.isMesh||!mesh.material.colorWrite)return;
    const target=split(mesh);
    const {position,color,uv}=mesh.geometry.attributes;
    for(let i=0;i<position.count;i+=3){
      const dest=target(i);
      if(!dest)continue;
      for(let j=0;j<3;j++){
        const p=mesh.getVertexPosition(i+j,tri[j]).applyMatrix4(mesh.matrixWorld);
        // Right-handed change of basis, baked into each object in metres.
        p.set(Math.fround(center-p.z),Math.fround(p.y+draft),Math.fround(p.x));
      }
      ab.subVectors(tri[1],tri[0]);ac.subVectors(tri[2],tri[0]);
      if(ab.cross(ac).lengthSq()<1e-20)continue;
      for(let j=0;j<3;j++){
        dest.pos.push(tri[j].x,tri[j].y,tri[j].z);
        dest.col.push(color.getX(i+j),color.getY(i+j),color.getZ(i+j));
        dest.uv.push(uv.getX(i+j),uv.getY(i+j));
      }
    }
  });

  for(const {group,name,pos,uv,col} of parts.values()){
    const geometry=new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(pos,3));
    geometry.setAttribute('color',new Float32BufferAttribute(col,3));
    geometry.setAttribute('uv',new Float32BufferAttribute(uv,2));
    geometry.computeVertexNormals();
    const mesh=new Mesh(geometry,material);
    mesh.name=name;
    groups.get(group).add(mesh);
  }
  const bytes=await new GLTFExporter().parseAsync(scene,{binary:true});
  // Reload the actual binary, including its embedded PNG. A failed check
  // aborts before the output file is opened.
  const loaded=(await new GLTFLoader().parseAsync(bytes,'')).scene;
  let meshes=0,triangles=0,maxNormalError=0;
  const bounds=new three.Box3().setFromObject(loaded);
  const dims=bounds.getSize(new Vector3()).toArray();
  const normals=new Vector3();
  loaded.traverse(mesh=>{
    if(!mesh.isMesh)return;
    meshes++;
    const {position,normal,color,uv}=mesh.geometry.attributes;
    if(!position.count||!normal||!color||!uv)throw new Error('Chybné atribúty '+mesh.name);
    for(const a of [position,normal,color,uv]){
      if(a.count!==position.count||!a.array.every(Number.isFinite))throw new Error('Chybné dáta '+mesh.name);
    }
    for(let i=0;i<normal.count;i++){
      maxNormalError=Math.max(maxNormalError,Math.abs(1-normals.fromBufferAttribute(normal,i).length()));
    }
    const image=mesh.material.map?.image;
    if(image?.width!==1024||image?.height!==512)throw new Error('Chýba textúra '+mesh.name);
    triangles+=(mesh.geometry.index?.count||position.count)/3;
  });
  if(meshes!==19||maxNormalError>1e-5||dims[0]<4.69||dims[0]>6||dims[1]<1.1||dims[2]<2.15){
    throw new Error(JSON.stringify({meshes,triangles,dims,maxNormalError}));
  }
  let screenshot;
  if(preview){
    const renderer=new three.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
    renderer.setSize(1380,860);
    const camera=new three.PerspectiveCamera(35,1380/860,.02,60);
    camera.position.set(-2.43,3.28,4.61);
    camera.lookAt(1.86,.49,.39);
    const studio=new three.Scene();
    studio.background=new three.Color(0xd0d5c9);
    const sun=new three.DirectionalLight(0xffefd4,2.4);
    sun.position.set(1,6,3);
    studio.add(loaded,sun,new three.HemisphereLight(0xfff8eb,0xd7e9ed,2.1));
    renderer.render(studio,camera);
    screenshot=renderer.domElement.toDataURL();
    renderer.dispose();
  }
  const data=await new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(reader.error);
    reader.readAsDataURL(new Blob([bytes]));
  });
  boat.dispose();
  return {data,screenshot,meshes,triangles,dims,maxNormalError,
    min:bounds.min.toArray(),max:bounds.max.toArray()};
}

const source=`
  import * as three from 'three';
  import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
  import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
  import {makeBoat} from './src/boat.js';
  import plan from '../../model/cln-data.json';
  window.exportModel=preview=>(${exportScene.toString()})(three,GLTFExporter,GLTFLoader,makeBoat,plan,preview);
`;
const built=await build({stdin:{contents:source,resolveDir:root},loader:{'.obj':'text'},write:false,bundle:true});
const executablePath=[
  process.env.CHROME_PATH,chromium.executablePath(),
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/chromium','/usr/bin/chromium-browser','/usr/bin/google-chrome',
  join(process.env.PROGRAMFILES||'C:\\Program Files','Google','Chrome','Application','chrome.exe'),
].find(p=>p&&existsSync(p));
if(!executablePath)throw new Error('Nastav CHROME_PATH na cestu k lokálnemu Chrome alebo Chromium.');
const browser=await chromium.launch({executablePath,headless:true,args:['--disable-background-networking']});
try {
  const page=await browser.newPage({offline:true});
  page.on('console',m=>{if(m.type()==='warning'||m.type()==='error')console.warn(m.text())});
  await page.addScriptTag({content:built.outputFiles[0].text});
  const preview=process.env.EXPORT_PREVIEW;
  const {data,screenshot,...stats}=await page.evaluate(show=>window.exportModel(show),!!preview);
  const decode=uri=>Buffer.from(uri.slice(uri.indexOf(',')+1),'base64');
  const bytes=decode(data);
  if(bytes.readUInt32LE(0)!==0x46546c67||bytes.readUInt32LE(4)!==2||bytes.readUInt32LE(8)!==bytes.length){
    throw new Error('Neplatná hlavička GLB');
  }
  const json=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
  if(!json.images?.length||json.images.some(i=>i.uri||i.bufferView===undefined)||json.buffers.some(b=>b.uri)){
    throw new Error('GLB odkazuje na externé súbory');
  }
  await mkdir(dirname(output),{recursive:true});
  await writeFile(output,bytes);
  if(preview)await writeFile(preview,decode(screenshot));
  console.log(output,{bytes:bytes.length,...stats});
}finally{
  await browser.close();
}
