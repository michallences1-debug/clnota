import * as T from 'three';
import {rng,clamp} from './route.js';
const {sin,cos,PI}=Math;
const palette=new Map();
export function rgb(c){
 if(c?.isColor)return c;
 if(!palette.has(c))palette.set(c,new T.Color(c));
 return palette.get(c);
}
export const shade=(c,f)=>rgb(c).clone().multiplyScalar(f);
export const choose=(a,rand)=>a[Math.floor(rand()*a.length)];
export const opaque=(opts={})=>new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,...opts});
export const unlit=(opts={})=>new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,...opts});
export function disposeTree(root,keep=[]){
 const materials=new Set(),geo=new Set(),tex=new Set();
 root.traverse(m=>{
   if(keep.includes(m))return;
   if(m.geometry)geo.add(m.geometry);
   if(m.skeleton)m.skeleton.dispose();
   for(const a of [].concat(m.material||[])){if(a?.map)tex.add(a.map);materials.add(a)}
 });
 for(const a of [...geo,...tex,...materials])if(!keep.includes(a))a.dispose();
 root.removeFromParent();root.clear();
}

// Static details in each reach are drawn as one coloured triangle buffer per material.
export class Batch {
 constructor(){this.p=[];this.c=[]}
 get count(){return this.p.length/9}
 t(a,b,c,tone,f=1){
   const col=rgb(tone);
   this.p.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2]);
   const x=col.r*f,y=col.g*f,z=col.b*f;
   this.c.push(x,y,z,x,y,z,x,y,z);
 }
 q(a,b,c,d,col,fac=1){this.t(a,b,c,col,fac);this.t(a,c,d,col,fac)}
 box(x,y,z,width,height,depth,col,yaw=0){
  const co=cos(yaw),si=sin(yaw),w=width/2,h=height/2,d=depth/2;
  const p=(u,v,l)=>[x+co*u+si*l,y+v,z+co*l-si*u];
  const a=p(-w,-h,-d),b=p(w,-h,-d),c=p(w,-h,d),e=p(-w,-h,d),A=p(-w,h,-d),B=p(w,h,-d),C=p(w,h,d),E=p(-w,h,d);
  this.q(A,E,C,B,col,1.05);this.q(e,a,b,c,col,.65);
  this.q(e,c,C,E,col);this.q(b,a,A,B,col,.91);this.q(c,b,B,C,col,.91);this.q(a,e,E,A,col,.95);
 }
 beam(a,b,r,col,sides=5,top=r,cap=true){
  const f=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)).normalize();
  const u=new T.Vector3(0,absY(f)>.9?0:1,absY(f)>.9?1:0).cross(f).normalize();
  const v=f.clone().cross(u);
  const pts=(p,k,t)=>{
    const x=cos(t)*k,y=sin(t)*k;
    return [p[0]+u.x*x+v.x*y,p[1]+u.y*x+v.y*y,p[2]+u.z*x+v.z*y];
  };
  let s=pts(a,r,0),e=pts(b,top,0);
  for(let i=1;i<=sides;i++){
    const t=i*PI*2/sides,l=pts(a,r,t),m=pts(b,top,t);
    this.t(s,l,m,col);
    if(top>.0001)this.t(s,m,e,col);
    if(cap){this.t(a,l,s,col,.76);if(top>.0001)this.t(b,e,m,col,1.18)}
    s=l;e=m;
  }
 }
 pole(x,z,r,h,c,y=0,rt=r,sides=7){this.beam([x,y,z],[x,y+h,z],r,c,sides,rt)}
 // Irregular convex rock or a crown, with a bright top and shaded underside.
 blob(x,y,z,rx,ry,rz,col,rand=Math.random,n=6,rough=.17){
   const k=rand()*6.28,hi=[x+rx*.15,y+ry,z+rz*.04],lo=[x-rx*.07,y-ry,z-rz*.15];
   const band=(sg,i)=>{
     const p=k+i*2*PI/n+sg*.21,f=.89+rough*(rand()-.6)*2;
     return [x+cos(p)*rx*f,y+ry*(sg*.40+rough*(rand()*2-1)),z+rz*f*sin(p)];
   };
   const bs=band(-1,0),ts=band(1,0);
   let a=bs,b=ts;
   for(let i=1;i<=n;i++){
     const c=i===n?bs:band(-1,i),d=i===n?ts:band(1,i),v=rand()*.16+.89;
     this.t(lo,a,c,col,v*.50);this.t(a,b,c,col,v*.78);this.t(c,b,d,col,v);
     this.t(hi,d,b,col,v*1.14);
     a=c;b=d;
   }
 }
 star(x,y,z,w,c){
   for(let j=0;j<2;j++)this.q([x-w,y,z],[x,y-w,z],[x+w,y,z],[x,y+w,z],c,j?1:.95);
 }
 mesh(mat=opaque(),cast=true,receive=true){
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
   geo.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
   if(!mat.isMeshBasicMaterial)geo.computeVertexNormals();
   geo.computeBoundingSphere();
   const m=new T.Mesh(geo,mat);m.castShadow=cast;m.receiveShadow=receive;
   this.p.length=0;this.c.length=0;
   return m;
 }
}
const absY=f=>Math.abs(f.y);

export function labelTex(text,{color='#fff1cd',bg='#163334',size=80,pad=23,face='Barlow Condensed',weight=800,border=true}={}){
 const c=document.createElement('canvas'),ctx=c.getContext('2d');
 const font=weight+' '+size+'px "'+face+'", sans-serif';
 ctx.font=font;
 c.width=Math.ceil(ctx.measureText(text).width)+pad*2;c.height=Math.ceil(size*1.47);
 if(bg){ctx.fillStyle=bg;ctx.fillRect(0,0,c.width,c.height)}
 if(border){ctx.lineWidth=4;ctx.strokeStyle=color;ctx.strokeRect(7,7,c.width-14,c.height-14)}
 ctx.font=font;ctx.fillStyle=color;ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillText(text,c.width*.5,c.height*.495);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 return tex;
}
export function signPanel(text,w,h,opts){
 const tex=labelTex(text,opts);
 const mat=new T.MeshBasicMaterial({map:tex,transparent:true,side:T.DoubleSide,alphaTest:.4});
 return new T.Mesh(new T.PlaneGeometry(w,h||w*tex.image.height/tex.image.width),mat);
}
export function softTexture(){
 const c=document.createElement('canvas');c.width=c.height=64;
 const x=c.getContext('2d'),g=x.createRadialGradient(32,32,1,32,32,32);
 g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.24,'rgba(255,255,255,.55)');g.addColorStop(1,'rgba(255,255,255,0)');
 x.fillStyle=g;x.fillRect(0,0,64,64);return new T.CanvasTexture(c);
}
export function noiseMap(){
 const n=256,buf=new Uint8Array(n*n*4),rand=rng(2697);
 for(let i=0;i<buf.length;i+=4){buf[i]=rand()*256;buf[i+1]=rand()*256;buf[i+2]=rand()*256;buf[i+3]=255}
 const t=new T.DataTexture(buf,n,n,T.RGBAFormat);
 t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;
 t.minFilter=T.LinearMipMapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;
 return t;
}
export function tree(b,x,y,z,h,rand,kind='broad',autumn=false){
 const v=rand();
 const hue=autumn?choose([0xb0802c,0x809047,0xce7d2c,0xe89e4a,0x516636],rand):choose([0x4d7139,0x405e35,0x4f773e,0x486541,0x6a8a39,0x426e48,0x99a641,0x657944],rand);
 const stem=choose([0x685340,0x594631,0x776451],rand);
 const w=h*(.18+v*.085);
 b.beam([x,y-.16,z],[x+h*.034,y+h*.68,z+.02],h*.024,stem,5,h*.013,false);
 if(kind==='pine'){
    const cc=choose([0x20493c,0x294e3e,0x345941,0x3f6344,0x36563b],rand);
    for(let i=0;i<3;i++)b.pole(x,z,w*(1.05-i*.26),h*(.45-i*.04),shade(cc,.77+.15*i),y+h*(.20+i*.215),0,7);
 }else if(kind==='poplar'){
    b.blob(x+h*.035,y+h*.63,z,w*.5,.414*h,w*.58,hue,rand,6);
    b.blob(x,y+h*.46,z,w*.46,.25*h,w*.50,hue,rand,5);
 }else{
    b.blob(x,y+h*.75,z,w*1.15,h*.30,w*1.15,hue,rand,7);
    for(let j=0;j<3;j++){
      const a=j*2.094+v*6,xx=x+cos(a)*w*.88,zz=z+sin(a)*w*.88;
      const yy=y+h*(.56+.136*rand());
      b.beam([x,y+h*.27,z],[xx,yy,zz],h*.017,stem,4,h*.009,false);
      b.blob(xx,yy,zz,w*.84,h*.21,w*.80,shade(hue,.8+rand()*.27),rand,5);
    }
 }
}
export function stones(b,x,y,z,r,rand){
 const color=choose([0x82786a,0xa59981,0x716c5f,0x837f6e,0x626e64],rand);
 b.blob(x,y,z,r,r*(.5+.55*rand()),r*1.2,color,rand,6,.24);
}
export function rangeFrustum(cam,aspect){
 const vfov=cam.fov*Math.PI/180;
 return Math.min(vfov,2*Math.atan(Math.tan(vfov/2)*aspect));
}
