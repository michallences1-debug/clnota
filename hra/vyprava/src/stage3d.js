import * as T from 'three';
import {Sky,Water} from './sky.js';
import {Weather} from './weather.js';
import {makeBoat} from './boat.js';
import {rng,damp,clamp} from './route.js';
import {disposeTree,softTexture} from './geometry.js';

const {cos,sin,PI,abs,hypot,max,min}=Math;
const V=T.Vector3, RAD=PI/180;

// The WebGL context, skinned boat and its dynamic buffers survive stage changes.
// Everything belonging to the river or city is released together on leaving it.
const gridSize=quality=>quality==='low'?112:quality==='medium'?148:188;
function wideSurface(quality){
 const cells=gridSize(quality);
 const g=new T.PlaneGeometry(2,2,cells,cells).rotateX(-PI*.5);
 // Keep 11.7 cm spacing at the hull on every quality setting. The lower
 // profiles gradually skip vertices farther out toward the 15 km horizon.
 const stretch=x=>x*(cells*.0585+24*x**2+212*x**4+4600*x**8+10200*x**20);
 const pos=g.attributes.position;
 for(let i=0;i<pos.count;i++)pos.setXYZ(i,stretch(pos.getX(i)),0,stretch(pos.getZ(i)));
 g.computeBoundingSphere();return g;
}
export class Stage {
 constructor(canvas,prefs){
  this.canvas=canvas;this.prefs=prefs;
  this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  this.renderer.shadowMap.type=T.PCFShadowMap;
  this.camera=new T.PerspectiveCamera(54,1,.065,430);
  this.camera.rotation.order='YXZ';
  this.scene=new T.Scene();
  this.boat=makeBoat();
  this.focal=new V();this.offset=new V();this.screen=new V();
  this.resize();
 }
 resize(){
  const {canvas,camera,renderer,prefs}=this;
  const w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight;
  const q=prefs.quality||'high';
  const limit=q==='high'?2200:q==='medium'?1536:1120;
  renderer.setPixelRatio(min(limit/max(w,h),window.devicePixelRatio||1,q==='low'?.9:1.75));
  renderer.setSize(w,h,false);
  renderer.shadowMap.enabled=q!=='low';
  if(this.sky)this.sky.setQuality(q);
  if(this.water){
   const mesh=this.water.mesh;
   if(this.water.city&&mesh.geometry.parameters.widthSegments!==gridSize(q)){
    mesh.geometry.dispose();
    mesh.geometry=wideSurface(q);
   }
   this.water.quality=q;
  }
  camera.aspect=w/h;
  camera.updateProjectionMatrix();this.force=true;
 }
 clear(){
  this.boat.root.removeFromParent();
  this.level?.dispose?.();
  this.sky?.dispose();this.water?.dispose();
  disposeTree(this.scene);
  if(this.climate)this.camera.layers.disable(5);
  this.scene.fog=null;this.scene.background=null;
  this.level=null;this.sky=null;this.water=null;this.climate=null;
  this.renderer.renderLists.dispose();
 }
 load(level){
  this.clear();
  this.level=level;this.orbit=0;this.pitch=0;this.zoom=1;this.fixed=false;this.drag=false;
  this.camera.far=level.city?5200:460;this.camera.near=level.city?.105:.062;
  this.camera.clearViewOffset();
  const quality=this.prefs.quality;
  this.sky=new Sky(this.scene,level.sky,quality,!!level.city);
  const geo=level.city?wideSurface(quality):undefined;
  this.water=new Water(this.scene,this.sky,{height:level.city?-1.7:0,quality,city:!!level.city,geo});
  this.scene.add(this.boat.root);this.boat.root.visible=true;
  this.boat.root.scale.setScalar(1);
  this.boat.root.rotation.order='YXZ';
  this.boat.root.rotation.set(0,0,0,'YXZ');
  this.boat.root.position.set(0,0,0);
  this.focal.set(0,0,0);
  level.attach(this);
  this.force=true;
 }
 weather(state,time,dt,boatVisible){
  if(!this.sky||!this.water)return 0;
  if(!this.climate)this.climate=new Weather(this.sky);
  return this.climate.update(this,state,time,dt,boatVisible);
 }
 look(azimuth,angle,dist,center,fov=54,side=0){
  const c=this.camera;
  const a=azimuth+this.orbit;
  const b=clamp(angle+this.pitch,.015,PI*.492);
  const d=dist*this.zoom;
  c.position.set(center.x-sin(a)*cos(b)*d,center.y+sin(b)*d,center.z+cos(a)*cos(b)*d);
  c.lookAt(center);
  this.lens(fov,side);
 }
 lens(fov,side=0){
  const c=this.camera;
  if(c.fov!==fov||this.side!==side||this.force){
   c.fov=fov; this.side=side;
   if(side!==0){
    c.setViewOffset(c.aspect*1000,1000,side*c.aspect*1000,0,c.aspect*1000,1000);
   }else if(c.view?.enabled)c.clearViewOffset();
   c.updateProjectionMatrix();
  }
 }
 dragBy(dx,dy){
  this.orbit+=dx*.0055;this.pitch=clamp(this.pitch+dy*.004,-1,1.3);
  this.orbit=Math.atan2(sin(this.orbit),cos(this.orbit));
 }
 center(){this.orbit=0;this.pitch=0;this.zoom=1;this.drag=false}
 draw(t,dt){
  const {level,sky,renderer,camera,scene,water,boat}=this;
  if(!level||renderer.getContext().isContextLost())return;
  if(!this.drag&&!this.fixed&&!level.orbit){
   this.orbit=damp(this.orbit,0,4.7,dt);this.pitch=damp(this.pitch,0,4.7,dt);this.zoom=damp(this.zoom,1,6,dt);
  }
  level.update(this,t,dt);
  sky.update(camera,this.focal,t,level.flash||0);
  water.update(t,boat.root,level.speed||0,camera,boat.root.visible);
  if(level.reflect!==false)water.reflect(renderer,camera,this.force);
  else water.u.reflection.value=0;
  renderer.render(scene,camera);
  this.force=false;
 }
 project(x,y,z){return this.screen.set(x,y,z).project(this.camera)}
 dispose(){this.clear();this.boat.dispose();this.renderer.dispose()}
}

export function rainSheet(scene){
 const n=750,r=rng(54),v=new Float32Array(n*6);
 for(let i=0;i<n;i++){
   const k=i*6;
   v[k]=r()*30-15;v[k+1]=r()*21-5;v[k+2]=r()*32-24;
   v[k+3]=v[k]+.165;v[k+4]=v[k+1]-.8;v[k+5]=v[k+2]+.16;
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(v,3));
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:{value:0}},
 vertexShader:`uniform float time;
 void main(){
   vec3 p=position;
   p.y=mod(p.y+210.-time*20.,21.)-6.;
   p.x=mod(p.x+30.+time*4.,30.)-15.;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`,fragmentShader:`void main(){gl_FragColor=vec4(.71,.83,.94,.33);}`});
 const rain=new T.LineSegments(g,mat); rain.frustumCulled=false;scene.add(rain);
 return (p,t)=>{rain.position.copy(p);mat.uniforms.time.value=t};
}

// Two streams of ballistic droplets at the bow and a short-lived burst at impacts.
export function spray(scene){
 const r=rng(193),n=202,v=new Float32Array(n*3);
 const a=Array.from({length:n},()=>[r(),r(),r(),r()]);
 const g=new T.BufferGeometry();
 const attr=new T.BufferAttribute(v,3);attr.setUsage(T.DynamicDrawUsage);
 g.setAttribute('position',attr);
 const p=new T.Points(g,new T.PointsMaterial({color:0xe9fcfc,transparent:true,size:.11,
  opacity:.86,map:softTexture(),depthWrite:false,blending:T.NormalBlending}));
 p.frustumCulled=false;scene.add(p);
 return (boat,t,speed,bump=0)=>{
  p.visible=boat.visible&&(speed>1.75||bump>.05);
  if(!p.visible)return;
  p.position.copy(boat.position);p.rotation.y=boat.rotation.y;
  let count=0; const energy=clamp(speed/16,0,1.18),h=.44+energy*.4;
  for(let i=0;i<n;i++){
   const [u,j,k,w]=a[i],s=i%2?1:-1;
   let tau=(t*(1.9+w)+u)%1;
   const rear=i%4<2;
   let x=s*((rear?.2:.53)+j*.34+tau*(.4+k*.68));
   let y=.05+(2.1*energy+2.6*bump)*h*(.32+k*.70)*tau-3.1*tau*tau;
   if(y<-.03||w>energy+bump)continue;
   const z=(rear?2.36:-1.7)+tau*(.93*speed+j)*.36+(rear?0:w*1.67);
   attr.setXYZ(count++,x,y,z);
  }
  g.setDrawRange(0,count);attr.needsUpdate=true;
 };
}
