import * as T from 'three';
import detail from '../assets/sala/detail.json' with {type:'json'};
const {hypot,max,abs,floor}=Math;
const N=detail.cell;
function full(x,z){
 const u=x+N,v=z+N;
 return [[[x*10,z*10,u*10,z*10,u*10,v*10,x*10,v*10]]];
}
// Derived from the same clipped polygons as the base layer. Base imagery stays visible while
// requests are in flight. Limit both the number of decoded 1000 px textures and concurrent I/O.
export function closeups(root,shapes,material,paint){
 const visible=new Map(),loading=new Set(),retry=new Map(),loader=new T.TextureLoader();
 let active=false,disposed=false,needs=[],last=null,limit=9;
 const http=typeof location!=='undefined'&&/^https?:$/.test(location.protocol);
 if(http)fetch('./sala/vrstva.json',{credentials:'omit',signal:AbortSignal.timeout(6500)})
  .then(r=>r.ok?r.json():null).then(m=>{if(m?.available&&m?.grid===N&&!disposed){active=true;paint?.()}}).catch(()=>{});
 function release(key){
  const v=visible.get(key);if(!v)return;
  v.mesh.removeFromParent();v.mesh.material.map.dispose();v.mesh.material.dispose();v.mesh.geometry.dispose();visible.delete(key);
 }
 function trim(){
  if(visible.size<=limit)return;
  const keep=new Set(needs.map(q=>q.key));
  for(const key of visible.keys())if(visible.size>limit&&!keep.has(key))release(key);
 }
 function queue(){
  if(disposed||!active)return;
  const now=performance.now();
  for(const item of needs){
   const {key,x,z}=item;
   if(loading.size>=3)return;
   if(visible.has(key)||loading.has(key)||(retry.get(key)||0)>now)continue;
   loading.add(key);
   loader.load('./sala/'+key+'.webp',map=>{
    loading.delete(key);
    if(disposed||!needs.some(q=>q.key===key)){map.dispose();queue();return}
    const shape=detail.tiles[key];
    const geo=shapes(x,z,N,shape===1?full(x,z):shape);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
    const m=material();m.map=map;m.color.set(0xfcfbfc);
    m.polygonOffset=true;m.polygonOffsetFactor=-.018;m.polygonOffsetUnits=-.65;
    const mesh=new T.Mesh(geo,m);mesh.receiveShadow=true;mesh.position.y=.002;
    mesh.name='Ortofoto 15 cm · '+key;
    root.add(mesh);visible.set(key,{mesh});trim();
    paint?.();queue();
   },undefined,()=>{
    loading.delete(key);retry.set(key,performance.now()+90000);
    if(!disposed)queue();
   });
  }
 }
 return {
  tick(camera,quality){
   if(!active||disposed)return;
   const {x,y,z}=camera.position;
   const close=y<275&&x>-3260&&x<5150&&z>-5150&&z<8470;
   if(!close){
    last=null;needs=[];for(const k of visible.keys())release(k);return;
   }
   if(last&&hypot(last.x-x,last.z-z)<11&&last.quality===quality){queue();return}
   last={x,z,quality};
   const radius=quality==='high'?216:quality==='medium'?136:78;
   limit=quality==='high'?18:quality==='medium'?11:6;
   const ix=floor(x/N),iz=floor(z/N);
   needs=[];
   for(let i=ix-2;i<=ix+2;i++)for(let j=iz-2;j<=iz+2;j++){
    const key=i+'_'+j;if(!Object.hasOwn(detail.tiles,key))continue;
    const dx=i*N+N*.5-x,dz=j*N+N*.5-z;
    if(hypot(max(0,abs(dx)-N*.5),max(0,abs(dz)-N*.5))>radius)continue;
    needs.push({key,x:i*N,z:j*N,d:hypot(dx,dz)});
   }
   needs.sort((a,b)=>a.d-b.d);needs=needs.slice(0,limit);
   for(const [key,item] of visible)item.mesh.visible=needs.some(q=>q.key===key);
   trim();queue();
  },
  dispose(){
   disposed=true;
   for(const key of visible.keys())release(key);
   needs=[];retry.clear();
  }
 };
}
