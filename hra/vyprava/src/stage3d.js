import * as T from 'three';
import {Sky,Water} from './sky.js';
import {makeBoat} from './boat.js';
import {rng,damp,clamp,smooth} from './route.js';
import {Batch,disposeTree,opaque,softTexture} from './geometry.js';
import {axis,breadth,slope,sailOn,windAt} from './voyage.js';
import {generateBanks} from './land.js';
import {makeFleet} from './fleet.js';

const {cos,sin,PI,abs,hypot,max,min}=Math;
const V=T.Vector3, RAD=PI/180;

// The WebGL context, skinned boat and its dynamic buffers survive stage changes.
// Everything belonging to the river or city is released together on leaving it.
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
  if(this.water)this.water.quality=q;
  camera.aspect=w/h;
  camera.updateProjectionMatrix();this.force=true;
 }
 clear(){
  this.boat.root.removeFromParent();
  this.level?.dispose?.();
  this.sky?.dispose();this.water?.dispose();
  disposeTree(this.scene);
  this.scene.fog=null;this.scene.background=null;
  this.level=null;this.sky=null;this.water=null;
  this.renderer.renderLists.dispose();
 }
 load(level){
  this.clear();
  this.level=level;this.orbit=0;this.pitch=0;this.zoom=1;this.fixed=false;this.drag=false;
  this.camera.far=level.city?12000:460;this.camera.near=level.city?.10:.062;
  this.camera.clearViewOffset();
  const quality=this.prefs.quality;
  this.sky=new Sky(this.scene,level.sky,quality,!!level.city);
  const geo=level.city?new T.PlaneGeometry(18500,20400,60,78).rotateX(-PI/2).translate(1000,0,1800):undefined;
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

function rainSheet(scene){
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
function flock(scene,course){
 const {s}=course;
 const b=new Batch(),r=rng(s.i+713),all=[];
 for(let i=0;i<9;i++){
   const col=s.night?0x304049:0x26373c;
   for(const side of [-1,1]){
    b.t([0,0,-.17],[.48*side,.11,0],[0,0,.17],col);
    b.t([.48*side,.11,0],[.88*side,-.02,.08],[.26*side,.05,.17],col);
   }
   const bird=b.mesh(opaque(),false,false);
   const from=r()*75+(i<4?0:s.len*.53);
   all.push([bird,from,r()*6,r()*2]);scene.add(bird);
 }
 return t=>{
   for(const [bird,start,y,p] of all){
    const d=start+52+t*(3.25+p);
    bird.position.set(axis(s,d)+sin(t*.19+p*.5)*10-5+y,7.1+y+sin(t*.88+p),-d);
    bird.rotation.x=.1*cos(t*.88+p);bird.rotation.z=cos(t*.19+p*.5)*.24;
    bird.scale.y=.25+sin(t*3.1+p)*1.46;
   }
 };
}
export class Reach {
 constructor(run,course,fx){
   this.run=run;this.course=course;this.sky=course.s.sky;this.fx=fx;
   this.flash=0;this.view=0;this.lastBolt=0;
 }
 attach({scene,boat}){
   const {s}=this.course;
   this.land=generateBanks(this.course);scene.add(this.land);
   this.fleet=makeFleet(this.course);scene.add(this.fleet.root);
   this.birds=flock(scene,this.course);
   this.spray=spray(scene);
   if(s.rain)this.rain=rainSheet(scene);
   if(s.night){
    const torch=new T.SpotLight(0xffdf99,184,39,.63,.74,1.45);
    scene.add(torch,torch.target);this.torch=torch;
    const glow=new T.PointLight(0xffb560,7.8,5.9);
    scene.add(glow);this.glow=glow;
   }
   this.angle=0;this.sail=0;this.camX=0;this.phase='';
 }
 dispose(){
   this.fleet?.root.removeFromParent();
   this.fleet?.dispose();
 }
 update(world,t,dt){
  const {camera,boat,water,focal,prefs}=world,{s}=this.course,r=this.run,l=r.leg;
  const rest=r.phase==='camp'||r.phase==='carry',fail=r.phase==='fail';
  const reset=world.force||this.phase!==r.phase||this.oldView!==this.view;
  this.phase=r.phase;this.oldView=this.view;
  const motion=prefs.motion!==false;
  this.orbit=rest;
  const wind=windAt(s,l.d,l.time);
  let mode=rest?(r.activity?.kind==='fish'?'paddle':r.camp?.rest?'roof':'motor'):r.mode;
  const active=!rest&&!fail;
  this.speed=active?l.speed:0;
  const d=rest?s.len-1.6:l.d;
  const x=rest?axis(s,d)+breadth(s,d)-3.4:axis(s,d)+l.x;
  const lean=rest?0:l.lean;
  const root=boat.root;
  root.position.set(x,.023*sin(t*2.15)-r.water*.00085+(active?l.bump*.26:0),-d);
  root.rotation.y=rest?.09:-l.yaw;
  root.rotation.x=(motion&&active?l.pitch:.014*sin(t*1.95));
  root.rotation.z=rest?.024*sin(t*2.35):(-l.roll*RAD*(motion?1:.75));
  boat.update({dt,time:t,speed:this.speed,mode,steer:active?l.steer:0,lean,
    gear:r.upgrades,stroke:active?l.effort:0,wind:wind.cross,water:r.water,bailing:l.draining});
  this.fleet.update(r,t,dt,water);
  this.land.userData.tick(t);this.birds(t);
  this.spray(root,t,this.speed,l.bump+l.hit*.28);
  if(this.torch){
   this.torch.position.set(x+sin(l.yaw),1.25,-d-cos(l.yaw));
   this.torch.target.position.set(x+sin(l.yaw)*13,-.25,-d-cos(l.yaw)*13);
   this.glow.position.set(x,1.55,-d+.49);
  }
  this.flash=max(0,this.flash-dt*3.25);
  if(s.sky==='storm'&&l.time>this.lastBolt+9.85){
   this.lastBolt=l.time;this.flash=motion?.87:.1;this.fx('thunder');
  }
  const compact=camera.aspect<1.03;
  focal.copy(root.position);
  if(rest){
    focal.y=.56;
    world.look(1.13+sin(.22*t)*.10,.33,compact?9.8:6.15,focal,44,compact?0:.215);
  }else if(fail){
    world.look(-.73,.27,7.4,focal,48,.12);
  }else{
    const sails=sailOn(mode);
    this.sail=reset?Number(sails):damp(this.sail,Number(sails),5.2,dt);
    const v=this.view;
    const bend=Math.atan((axis(s,d+22)-axis(s,d))/22);
    const desired=bend*(v===2?.41:.62)+l.yaw*(v===1?.71:.21);
    this.angle=reset?desired:damp(this.angle,desired,5.1,dt);
    this.camX=reset?x:damp(this.camX,x,8.5,dt);
    const h=this.sail;
    let back=v===2?9.1:v===1?3.29:7.55;
    let height=v===2?13.5:v===1?1.69:3.74;
    let ahead=v===2?6.6:v===1?7.3:7.55;
    if(v!==1){back+=h*2.32;height+=h*2.12}
    if(compact){back+=v===1?.92:1.78;height+=v===1?.57:1.05;ahead-=.7}
    const a=this.angle+world.orbit, bank=cos(a), drift=sin(a);
    const shake=motion?l.shake*.115:0;
    height=max(.9,height+world.pitch*back);
    const shoulder=v===1?-.61-h*.18:-h*1.84;
    const z=-d;
    camera.position.set(this.camX-drift*back*world.zoom+bank*shoulder+sin(t*45)*shake,
     height*world.zoom+shake*cos(56*t),z+bank*back*world.zoom+drift*shoulder);
    camera.lookAt(x+drift*ahead+bank*shoulder*.56,v===1?.75:.18+world.pitch*1.4,z-bank*ahead+drift*shoulder*.56);
    if(motion)camera.rotateZ(-.013*l.steer-l.roll*.00048);
    world.lens((compact?65:v===2?55:v===1?63:53)+smooth(7,15,this.speed)*3.2);
  }
  this.rain?.(camera.position,t);
 }
}
export class Boatyard {
 constructor(){this.sky='hangar';this.orbit=true;this.mode='paddle';this.crew=true;this.gear=[]}
 attach(world){
   const b=new Batch();
   for(let i=-21;i<=21;i++){
    const c=i%3===0?0x735640:0x684d3e;
    b.box(i*.29,-.15,5.7,.28,.4,1.76,c);
   }
   for(let i=-1;i<=1;i+=2){
    b.box(i*6,-.15,1.2,1.46,.4,9.87,0x76513c);
    for(let j=0;j<4;j++)b.pole(i*5.3,-3+j*3,.16,2.1,0x786052,-1);
   }
   world.scene.add(b.mesh());
   this.light=new T.PointLight(0xffb77e,25,11);
   world.scene.add(this.light);
 }
 update(world,t,dt){
   const {boat,camera}=world;
   this.light.position.set(-2.2,3,1.9);
   boat.update({time:t,dt,mode:this.mode,showCrew:this.crew,gear:this.gear,speed:0,wind:10,stroke:.02});
   boat.root.position.y=sin(t*1.6)*.024;
   boat.root.rotation.z=.022*sin(t*1.76);
   const sail=sailOn(this.mode);
   const compact=camera.aspect<1.1;
   world.focal.set(0,sail?1.94:.43,0);
   const dist=(sail?8.47:6.79)*(compact?max(1.25,.78/camera.aspect):1);
   world.look(1.01+sin(t*.26)*.13,.345,dist,world.focal,43,compact?0:-.169);
 }
}
