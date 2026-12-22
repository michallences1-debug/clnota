import * as T from 'three';
import {rng} from './route.js';

const {PI,tan,min,max,round}=Math;
const maxDrops=1600, beamLength=65;
const front=new T.Vector3(0,0,-1);

// A drop's two vertices use the same head and a short trailing offset. Wrapping
// the endpoints separately produces very long flashes when crossing the floor.
function drizzle(){
 const random=rng(6418),g=new T.BufferGeometry();
 const points=new Float32Array(maxDrops*6),trail=new Float32Array(maxDrops*2);
 for(let i=0;i<maxDrops;i++){
   const j=6*i;
   points[j]=points[j+3]=28*random();
   points[j+1]=points[j+4]=20*random();
   points[j+2]=points[j+5]=28*random();
   trail[2*i+1]=.014+.021*random();
 }
 g.setAttribute('position',new T.BufferAttribute(points,3));
 g.setAttribute('trail',new T.BufferAttribute(trail,1));
 const uniforms={shift:{value:new T.Vector3()},velocity:{value:new T.Vector3()},
   intensity:{value:0},tint:{value:new T.Color()},lamp:{value:new T.Vector3()},
   axis:{value:new T.Vector3()},beam:{value:0},lampCos:{value:new T.Vector2()}};
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms,
   vertexShader:`
    attribute float trail;
    uniform vec3 shift,velocity,axis,lamp;
    uniform float intensity,beam;
    uniform vec2 lampCos;
    varying float alpha,lit;
    void main(){
      vec3 size=vec3(28.,20.,28.);
      vec3 p=mod(position+shift,size)-.5*size;
      p-=velocity*trail;
      float d=length(p);
      alpha=intensity*(1.-smoothstep(8.,13.9,d))*smoothstep(.85,2.,d);
      vec3 v=p-lamp;
      lit=beam*smoothstep(lampCos.x,lampCos.y,dot(axis,normalize(v)))/(1.+dot(v,v)*.017);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
   fragmentShader:`
    uniform vec3 tint;
    varying float alpha,lit;
    void main(){
      gl_FragColor=vec4(tint+vec3(.69,.842,1.)*lit,alpha*(1.+lit));
      #include <colorspace_fragment>
    }`});
 const result=new T.LineSegments(g,mat);
 result.name='Dážď nad hladinou';result.frustumCulled=false;result.renderOrder=14;
 return result;
}

// Integrate along the line of sight inside a short volume. Mesh depth masks
// the entrance against foreground objects. Water height truncates each ray.
// This is forward-scattered haze, not a second light or another scene pass.
function searchlight(){
 const shape=new T.ConeGeometry(beamLength*tan(.1*PI),beamLength,28,1,false);
 shape.translate(0,-beamLength*.5,0).rotateX(PI*.5);
 const uniforms={eye:{value:new T.Vector3()},up:{value:new T.Vector3()},
    clearance:{value:0},strength:{value:0},spread:{value:1},lampCos:{value:new T.Vector2()}};
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms,
   blending:T.AdditiveBlending,
   vertexShader:`
    varying vec3 localPos;
    uniform float spread;
    void main(){
      localPos=position*vec3(spread,spread,1.);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
   fragmentShader:`
    varying vec3 localPos;
    uniform vec3 eye,up;
    uniform float clearance,strength;
    uniform vec2 lampCos;
    void main(){
      vec3 d=normalize(localPos-eye);
      float farEnd=d.z<-.001?(-65.-localPos.z)/d.z:65.;
      float below=dot(up,d);
      float height=clearance+dot(localPos,up);
      if(height<.0&&below<.0)discard;
      if(below<-.001)farEnd=min(farEnd,height/-below);
      float range=clamp(farEnd,.0,65.);
      float volume=0.;
      float start=0.;
      for(int i=1;i<=9;i++){
        float s=float(i)/9.;
        float end=s*s*range;
        vec3 p=localPos+.5*(start+end)*d;
        float d2=max(dot(p,p),.01);
        float mask=smoothstep(lampCos.x,lampCos.y,-p.z*inversesqrt(d2));
        float dry=smoothstep(.0,.11,clearance+dot(up,p));
        volume+=mask*dry*(end-start)/(.9+d2);
        start=end;
      }
      float haze=(1.-exp(-volume*strength))*(1.-smoothstep(43.,65.,-localPos.z));
      gl_FragColor=vec4(.71,.846,1.,haze);
      #include <colorspace_fragment>
    }`});
 const result=new T.Mesh(shape,mat);
 result.name='Rozptyl svetla rampy vo vzduchu';result.renderOrder=13;
 return result;
}

export class WeatherEffects{
 constructor(){
   this.offset=new T.Vector3();this.inverse=new T.Quaternion();
 }
 add(world,mesh){
   world.scene.add(mesh);
   // Effects are only seen directly. The mirrored camera uses layer 0.
   mesh.layers.set(5);world.camera.layers.enable(5);
   return mesh;
 }
 update(world,w,dt){
   const {camera,water}=world,eye=camera.position;
   const rain=w.rain>.002;
   if(rain&&!this.drops)this.drops=this.add(world,drizzle());
   if(this.drops)this.drops.visible=rain;
   if(rain){
     const drops=this.drops,u=drops.material.uniforms;
     const count=water.quality==='low'?530:water.quality==='medium'?1030:maxDrops;
     drops.geometry.setDrawRange(0,2*round(count*(.02+.98*w.rain)));
     drops.position.copy(eye);
     const velocity=u.velocity.value.set(w.wind.x*.39,-8.7,w.wind.y*.39);
     const offset=this.offset.addScaledVector(velocity,dt);
     offset.x%=28;offset.y%=20;offset.z%=28;
     u.shift.value.set(offset.x-eye.x%28,offset.y-eye.y%20,offset.z-eye.z%28);
     u.intensity.value=(.127+.18*w.rain)*(1.-.41*w.darkness);
     u.tint.value.set(0xd7e7f2).multiplyScalar(.094+.79*w.day);
     u.lampCos.value.set(w.optics.outer,w.optics.inner);
     u.beam.value=w.beam;u.axis.value.copy(w.axis);u.lamp.value.copy(w.origin).sub(eye);
   }
   const visible=w.beam>.001&&eye.distanceToSquared(w.origin)<200*200;
   if(visible&&!this.cone)this.cone=this.add(world,searchlight());
   if(this.cone)this.cone.visible=visible;
   if(visible){
     const cone=this.cone,u=cone.material.uniforms;
     u.lampCos.value.set(w.optics.outer,w.optics.inner);u.spread.value=w.optics.spread;
     cone.scale.set(w.optics.spread,w.optics.spread,1);
     cone.position.copy(w.origin);cone.quaternion.setFromUnitVectors(front,w.axis);
     const inv=this.inverse.copy(cone.quaternion).invert();
     u.eye.value.copy(eye).sub(w.origin).applyQuaternion(inv);
     u.up.value.set(0,1,0).applyQuaternion(inv);
     u.clearance.value=w.origin.y-water.h;
     u.strength.value=Math.sqrt(w.beam)*(.005+.032*w.darkness+.63*w.fog+.28*w.rain)*
       min(1,max(0,1.3-eye.distanceTo(w.origin)/150));
   }
 }
}
