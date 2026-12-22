import * as T from 'three';
import dataset from '../assets/sala/trees.json' with {type:'json'};
import waterfront from '../assets/dunaj/nabrezie.json' with {type:'json'};
import crown from '../assets/nature/koruny.webp';
import undergrowth from '../assets/nature/podrast.webp';
import willow from '../assets/nature/bark_willow_Diffuse.webp';
import {rng,clamp} from './route.js';
import {texture} from './scenery.js';
const {floor,sin,cos,min,max,abs,hypot,PI}=Math;
const stride=245;
const v=new T.Vector3(),q=new T.Quaternion(),scale=new T.Vector3(),rot=new T.Euler(),mx=new T.Matrix4(),tint=new T.Color();

// Trunks and branches are volumetric, crowns use orthographic views rendered from
// four high-poly glTF angles. Neighboring planes share the same world-space root.
function cross(wide,shrubs=false){
 const pos=[],uv=[],index=[],shades=[];
 for(let j=0;j<3;j++){
   const yaw=j*PI/3, lean=j===2?.29:-.13,sc=j===0?1:j===1?.93:.83;
   const w=(shrubs?.89:wide?1.013:1.26)*.5*sc;
   const h=(j===0?1:j===1?.942:.87);
   const v=wide?.005:.505,u=(j%2)*.5+.0045;
   for(const [a,b] of [[-1,0],[1,0],[1,1],[-1,1]]){
    const y=h*b-.015;
    pos.push(cos(yaw)*w*a+sin(yaw)*lean*y,y,-sin(yaw)*w*a+cos(yaw)*lean*y);
    if(shrubs)uv.push((a+1)*.5,b);
    else uv.push(u+(a+1)*.2455,v+b*.49);
    const f=b?1.12:.59;
    shades.push(f,f,f);
   }
   const k=j*4;index.push(k,k+1,k+2,k,k+2,k+3);
 }
 const g=new T.BufferGeometry();
 for(const [name,arr,size] of [['position',pos,3],['uv',uv,2],['color',shades,3]])g.setAttribute(name,new T.Float32BufferAttribute(arr,size));
 g.setIndex(index);g.computeVertexNormals();
 return g;
}
function canopy(src,shrub=false){
 const map=texture(src,false);
 map.anisotropy=2;
 return new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide,alphaTest:shrub?.34:.32,alphaToCoverage:true});
}
function createCell(list,geo,material,x,z,type){
 const mesh=new T.InstancedMesh(geo,material,list.length);
 mesh.name=type===2?'Podrast':type===3?'Kmene a konáre':'Koruny';
 for(let i=0;i<list.length;i++){
   const [u,y,w,r,h,d,a,rx,rz,l,m,n]=list[i];
   v.set(u,y,w);rot.set(rx,a,rz,'YXZ');q.setFromEuler(rot);scale.set(r,h,d);
   mesh.setMatrixAt(i,mx.compose(v,q,scale));
   mesh.setColorAt(i,tint.setRGB(l,m,n));
 }
 mesh.computeBoundingSphere();mesh.receiveShadow=type===3;
 return {mesh,x,z,type};
}
export function trees(data=dataset.trees,src=1){
 const root=new T.Group();
 const a=cross(false),b=cross(true),under=cross(false,true);
 const bark=new T.CylinderGeometry(.010,.019,1,6,1,true);
 bark.translate(0,.5,0);
 const tex=texture(willow);tex.repeat.set(1,3);
 const barkM=new T.MeshLambertMaterial({map:tex,color:0x9a8b7b});
 const leaf=canopy(crown),shrub=canopy(undergrowth,true);
 const buckets=new Map(),rand=rng(74398);
 // Canopy classification occasionally picks up the green playing surface.
 const pitches=new Set(waterfront.treeless.map(([x,z])=>x*262144+z));
 for(let i=0;i<data.length;i+=3){
   if(data===dataset.trees&&pitches.has(data[i]*262144+data[i+1]))continue;
   const x=data[i]*.1,z=data[i+1]*.1,h=data[i+2]*.1;
   const ix=floor(x/stride),iz=floor(z/stride),key=ix+16384*iz;
   if(!buckets.has(key))buckets.set(key,{parts:[[],[],[],[]],x:(ix+.5)*stride,z:(iz+.5)*stride});
   const {parts}=buckets.get(key);
   const d=h*(.74+rand()*.45),ang=rand()*6.28,bright=.68+rand()*.55;
   const type=rand()<.60?1:0;
   const red=(.67+rand()*.32)*bright,green=(.81+rand()*.27)*bright,blue=(.62+rand()*.19)*bright;
   parts[type].push([x,-.09,z,d,h,d,ang,0,0,red,green,blue]);
   if(type===0){
    parts[3].push([x,-.06,z,h*1.12,h*.63,h*1.13,ang,0,0,bright,bright,bright]);
    for(const dir of [-1,1])parts[3].push([x,h*.36,z,h*.44,h*.33,h*.44,ang,dir*.68,0,bright,bright,bright]);
   }
   if(rand()<.38){
    const sh=rand()*1.41+.76;
    parts[2].push([x+rand()*1.5,-.05,z+rand(),sh,sh,sh,ang,0,0,red*1.2,green*1.3,blue]);
   }
 }
 const cells=[],geos=[a,b,under,bark],mats=[leaf,leaf,shrub,barkM];
 for(const {x,z,parts} of buckets.values()){
  for(let i=0;i<4;i++){
    if(!parts[i].length)continue;
    const c=createCell(parts[i],geos[i],mats[i],x,z,i);
    cells.push(c);root.add(c.mesh);parts[i]=null;
  }
 }
 buckets.clear();root.name='Porasty a stromy';
 root.userData.tick=(cam,quality)=>{
   const p=cam.position;
   const far=quality==='high'?1570:quality==='medium'?1190:810;
   const near=quality==='low'?207:285;
   const range=far*clamp(1.31-p.y/1200,.2,1);
   for(const c of cells){
    const d2=(p.x-c.x)**2+(p.z-c.z)**2;
    const detail=c.type>1;
    c.mesh.visible=p.y<1350&&d2<(detail?near*near:range*range)&&(!detail||p.y<165);
    c.mesh.castShadow=c.mesh.visible&&quality!=='low'&&d2<334*334&&p.y<320;
   }
 };
 root.userData.dispose=()=>{
  root.removeFromParent();for(const c of cells)c.mesh.dispose();
  for(const g of geos)g.dispose();
  for(const m of new Set(mats)){m.map.dispose();m.dispose()}
  root.clear();
 };
 return root;
}
