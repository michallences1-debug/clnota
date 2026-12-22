import {closeups} from './closeups.js';
import * as T from 'three';
import ground from '../assets/dunaj/join.json' with {type:'json'};
import base00 from '../assets/sala/base00.webp';
import base01 from '../assets/sala/base01.webp';
import base10 from '../assets/sala/base10.webp';
import base11 from '../assets/sala/base11.webp';
import base20 from '../assets/sala/base20.webp';
import base21 from '../assets/sala/base21.webp';
import town00 from '../assets/sala/town00.webp';
import town01 from '../assets/sala/town01.webp';
import town10 from '../assets/sala/town10.webp';
import town11 from '../assets/sala/town11.webp';
import gravel from '../assets/nature/dry_river_pebbles_Diffuse.webp';
import relief from '../assets/nature/dry_river_pebbles_nor_gl.webp';
import grass from '../assets/nature/grass_ground_Diffuse.webp';
import {rng,clamp} from './route.js';
import {channel} from './channel.js';
import {Batch,opaque,shade} from './geometry.js';
const photos={base00,base01,base10,base11,base20,base21,town00,town01,town10,town11};
const {cos,sin,abs,min,max,hypot}=Math;
export function texture(url,repeat=true,linear=false){
 const t=new T.TextureLoader().load(url);
 if(!linear)t.colorSpace=T.SRGBColorSpace;
 if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;
 t.anisotropy=4;
 return t;
}
function shapes(x,z,width,shapes){
 const p=[],uv=[],faces=[];
 for(const raw of shapes){
  const paths=raw.map(path=>{
   const line=[];
   for(let i=0;i<path.length;i+=2)line.push(new T.Vector2(path[i]*.1,path[i+1]*.1));
   return line;
  });
  const start=p.length/3,triangles=T.ShapeUtils.triangulateShape(paths[0],paths.slice(1));
  for(const path of paths)for(const v of path){
    p.push(v.x,0,v.y);uv.push((v.x-x)/width,1-(v.y-z)/width);
  }
  for(const [a,b,c] of triangles)faces.push(c+start,b+start,a+start);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setIndex(faces);g.computeVertexNormals();
 g.computeBoundingSphere();return g;
}
function tileMaterial(detail){
 const mat=new T.MeshLambertMaterial({color:0xb5b7a7,side:T.DoubleSide});
 mat.onBeforeCompile=shader=>{
   shader.uniforms.lawn={value:detail};
   shader.vertexShader='varying vec3 lawnPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlawnPos=position;');
   shader.fragmentShader='varying vec3 lawnPos;uniform sampler2D lawn;\n'+shader.fragmentShader
    .replace('#include <map_fragment>',`#include <map_fragment>
    float nearCamera=1.-smoothstep(25.,136.,distance(cameraPosition,lawnPos));
    vec3 aerial=diffuseColor.rgb;
    float canopy=smoothstep(.86,1.14,aerial.g/(aerial.r+.003));
    float intensity=smoothstep(.014,.15,aerial.g);
    vec3 detail=texture2D(lawn,lawnPos.xz*.323).rgb;
    float grain=clamp(dot(detail,vec3(.29,.64,.07))/.14,.36,1.78);
    vec3 enhanced=mix(aerial,detail*vec3(.89,1.14,.85)*(.5+intensity),canopy*.61);
    diffuseColor.rgb=mix(aerial,enhanced*(.45+.56*grain),nearCamera);`);
 };
 return mat;
}
export function bankMaterial(){
 const m=new T.MeshStandardMaterial({map:texture(gravel),normalMap:texture(relief,true,true),normalScale:new T.Vector2(.60,.60),
  roughness:.94,metalness:0,vertexColors:true,side:T.DoubleSide});
 return m;
}
function shoreline(){
 const {bank,indices}=ground,p=[],uv=[],c=[];
 for(let i=0;i<bank.length;i+=3){
  const x=bank[i]*.1,y=bank[i+1]*.1,z=bank[i+2]*.1;
  p.push(x,y,z);uv.push(x*.21-.04*y,z*.21+.08*y);
  const brightness=.92+.085*sin(x*.93+z*.13)+.03*cos(z*.8-x*.25);
  if(y<-1)c.push(.18*brightness,.16*brightness,.13*brightness);
  else c.push(.80*brightness,.81*brightness,.59*brightness);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setAttribute('color',new T.Float32BufferAttribute(c,3));
 g.setIndex(indices);g.computeVertexNormals();
 const m=new T.Mesh(g,bankMaterial());m.receiveShadow=true;m.name='Štrkové brehy';
 return m;
}
export function terrain(paint){
 const root=new T.Group(),tiles=[],detail=texture(grass);
 root.name='Ortofotomozaika SR © GKÚ Bratislava, NLC';
 for(const [name,x,z,size,polys] of ground.tiles){
   const mesh=new T.Mesh(shapes(x,z,size,polys),tileMaterial(detail));
   mesh.name=name;mesh.receiveShadow=true;
   root.add(mesh);tiles.push({mesh,x,z,size,name,last:0});
 }
 const shore=shoreline();root.add(shore);
 const hd=closeups(root,shapes,()=>tileMaterial(detail),paint);
 root.userData.tick=(camera,quality)=>{
   hd.tick(camera,quality);
   const {x,z,y}=camera.position;
   const now=performance.now();
   for(const a of tiles){
    const dx=max(a.x-x,x-a.x-a.size,0),dz=max(a.z-z,z-a.z-a.size,0);
    const near=dx*dx+dz*dz<(clamp(y*2.15+1450,1560,5400))**2;
    const m=a.mesh.material;
    if(near){
      a.last=now;
      if(!m.map){m.map=texture(photos[a.name],false);m.color.set(0xfcfbfc);m.needsUpdate=true}
    }else if(m.map&&now-a.last>6000){
      m.map.dispose();m.map=null;m.color.set(0x85844a);m.needsUpdate=true;
    }
   }
 };
 root.userData.dispose=()=>{hd.dispose();detail.dispose();shore.material.normalMap?.dispose()};
 return root;
}

// Armour stones around the foot of the bridge and small shoreline ledges.
export function bankStones(map){
 const root=new T.Group(),r=rng(4847),color=opaque();
 const grid=new Map();
 for(const shape of map.rivers){
  for(const ring of shape){
   let x=ring.at(-2)/10,z=ring.at(-1)/10;
   for(let i=0;i<ring.length;i+=2){
    const X=ring[i]/10,Z=ring[i+1]/10;
    const L=hypot(X-x,Z-z);
    if(L<.01)continue;
    const dx=(X-x)/L,dz=(Z-z)/L;
    for(let d=0;d<L;d+=2+r()*4.6){
     const u=x+d*dx,v=z+d*dz;
     if(r()>.12+.64*max(0,sin(u*.07+v*.03)))continue;
     // Old photo edges and lock sills are not real banks.
     if(channel.chamber(u,v)||channel.wet(u,v,1.85))continue;
     const key=Math.floor(u/240)+Math.floor(v/240)*1000;
     if(!grid.has(key))grid.set(key,{b:new Batch(),x:u,z:v});
     const {b}=grid.get(key);
     const f=r()*1.7,j=.17+r()*.45,sign=r()>.5?1:-1;
     const c=[0x675d52,0x676056,0x918c7e,0x9b9586,0x4c4942][Math.floor(r()*5)];
     b.blob(u+sign*dz*f,-1.81+r()*.16,v-sign*dx*f,j,j*.75,j*.91,shade(c,.77+r()*.42),r,5);
    }
    x=X;z=Z;
   }
  }
 }
 for(const v of grid.values()){v.mesh=v.b.mesh(color,true,true);root.add(v.mesh);delete v.b}
 root.userData.tick=camera=>{
   for(const a of grid.values())a.mesh.visible=hypot(a.x-camera.position.x,a.z-camera.position.z)<565;
 };
 return root;
}
