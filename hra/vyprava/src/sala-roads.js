import * as T from 'three';
import streets from '../assets/sala/streets.json' with {type:'json'};
import {bridgeHeight} from './sala-bridges.js';
import {makeTraffic,signalAxis,signalState} from './sala-traffic.js';
import {makePeople} from './sala-people.js';
import {isTerminalStop} from './sala-bus-layout.js';
import aggregate from '../assets/sala/materials/asphalt_03_diff_1k.webp';
import asphaltNormal from '../assets/sala/materials/asphalt_03_nor_gl_1k.webp';
import paving from '../assets/sala/materials/concrete_pavement_diff_1k.webp';

// Half widths match the clearing masks used when compiling the orthophoto.
// map.roads = [road class, street name index, bridge/tunnel flags, xz in dm].
const widths=[5.4,4.6,4.4,3.8,2.7,3.3,1.95,1.8,1.45,3.1];
const heights=[.016,.0156,.0152,.0149,.0144,.012,.007,.011,.010,.013];
const repeats=[10,9,9,6.6,5.4,4.2,5.7,9,2.95,4.95,8,2,2.62,3.68,6,6];
const {sqrt,abs,min,max,floor,ceil,round,cos,sin,PI,hypot}=Math;
const signs=[-1,1],white=0xffffff,metal=0xa8aba5,graphite=0x323d3e;
const clamp=(v,l=0,h=1)=>max(l,min(h,v));
const colors=new Map();
function rgb(c){
  if(!colors.has(c)){
    const col=new T.Color(c);
    colors.set(c,[round(col.r*255),round(col.g*255),round(col.b*255)]);
  }
  return colors.get(c);
}
const noise=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const key=(x,z)=>z*16384+x;
function sheet(width,height){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  return canvas.getContext('2d',{willReadFrequently:true});
}
function tex(canvas){
  const map=new T.CanvasTexture(canvas);
  map.flipY=false;
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}

// Lane paint, gutters, cast iron covers and cycle markings have a
// repeat distance in metres. The fine aggregate below them is world mapped
// to stay continuous across junctions and across tile boundaries.
function markings(){
  const c=sheet(256,256),atlas=sheet(1024,1024);
  if(!c||!atlas)return null;
  const r=noise(71061);
  const rect=(x,y,w,h,tone)=>{c.fillStyle=tone;c.fillRect(x,y,w,h);};
  const line=(p,q,w,tone)=>{
    c.strokeStyle=tone;c.lineWidth=w;c.beginPath();c.moveTo(...p);c.lineTo(...q);c.stroke();
  };
  function path(tile){
    const asphalt=tile<5||tile===10;
    if(asphalt){
      rect(0,0,256,256,tile===4?'#777671':'#686968');
      if(tile!==10){
        for(const x of [49,88,168,207]){
          const g=c.createLinearGradient(x-14,0,x+14,0);
          g.addColorStop(0,'#2d2c2a00');g.addColorStop(.52,'#1d22261b');g.addColorStop(1,'#2d2c2a00');
          rect(x-14,0,28,256,g);
        }
        for(const x of [0,248]){
          rect(x,0,8,256,'#37343252');
          rect(x,0,8,256,'#a49d8a31');
          if(tile===3){
            for(let i=0;i<256;i+=32)rect(x,i,8,1,'#3f403f');
            rect(x,0,1.45,256,'#b4b1a3');
          }
        }
        if(tile<3){
          for(const x of [11,242])rect(x,0,3.1,256,'#dcdac9');
          rect(126.25,69,3.5,102,'#eee9d9');
        }
        if(tile===3){
          rect(246,18,8,21,'#373c39');
          for(let i=0;i<5;i++)rect(246,20+4*i,8,1,'#73756e');
        }
      }
      for(let i=0;i<1900;i++)rect(r()*256,r()*256,r()*1.7,r()*1.8,'#1e1b1730');
      if(tile<5){
        for(let i=0;i<3;i++){
          let x=(i===0?36:i===1?184:105)+r()*35,y=22+r()*126;
          for(let j=0;j<20&&y<238;j++){
            const a=x-2.7+r()*5.4,b=y+r()*5.4;
            line([x,y],[a,b],.24+r()*.33,'#20211b61');
            x=a;y=b;
          }
        }
      }
      return;
    }
    if(tile===5||tile===8||tile===12||tile===13){
      rect(0,0,256,256,'#fafaf6');
      if(tile===5||tile===13){
        for(const x of [7,20,232,245]){
          rect(x,0,5,256,'#7c7568');
          for(let y=0;y<256;y+=16)rect(x,y,5,1,'#54493f');
        }
        for(let y=0;y<256;y+=64)rect(7,y,242,3,'#635a4d77');
      }
      return;
    }
    if(tile===6){
      rect(0,0,256,256,'#92866b');
      for(const x of [38,176]){
        for(let j=0;j<90;j++)rect(x+r()*40,r()*256,r()*7+1,r()*55+8,'#ebd4a533');
        for(let j=0;j<18;j++)rect(x+r()*40,r()*256,1,16+r()*31,'#695b463b');
      }
      for(let k=0;k<700;k++)rect(96+r()*63,r()*256,2+r()*13,1+r()*13,'#5b6b4244');
      return;
    }
    if(tile===7){
      rect(0,0,256,256,'#a9604b');
      rect(3,0,6,256,'#d7cdbc');rect(247,0,6,256,'#d7cdbc');
      for(let k=0;k<4;k++)rect(126,k*64,4,29,'#e0d5c7');
      c.save();c.translate(189,113);c.scale(1,.4);
      c.strokeStyle='#eee6d4';c.lineWidth=4;
      for(const z of [-32,32]){
        c.beginPath();c.arc(0,z,18,0,2*PI);c.stroke();
      }
      for(const [a,b] of [[[0,-32],[8,0]],[[8,0],[-13,3]],[[-13,3],[0,-32]],[[8,0],[0,32]],[[0,32],[-12,20]]]){
        line(a,b,4,'#eee6d4');
      }
      c.restore();
      return;
    }
    if(tile===9){
      rect(0,0,256,256,'#434341');
      c.save();c.translate(128,128);
      for(const [radius,col] of [[126,'#252629'],[119,'#696b6b'],[113,'#202325'],[108,'#444846'],[83,'#2e302f'],[78,'#505350']]){
        c.fillStyle=col;c.beginPath();c.arc(0,0,radius,0,2*PI);c.fill();
      }
      for(let i=0;i<36;i++){c.rotate(PI/18);rect(-3,87,6,16,'#656765')}
      c.rotate(PI*.18);
      for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++)if(i*i+j*j<21){
        rect(i*15-5,j*15-5,11,11,'#3b3c38');rect(i*15-5,j*15-5,10,9,'#656762');
      }
      c.restore();
      return;
    }
    rect(0,0,256,256,tile===11?'#e7e5d6':tile===14?'#dfd9c8':'#b8b8b4');
    if(tile===11){
      for(let i=0;i<2500;i++)rect(r()*256,r()*256,r()*7+1,r()*6+1,'#534e444c');
    }
    if(tile===14){
      for(let y=0;y<256;y+=32)rect(0,y,256,1.5,'#615d55');
      rect(0,0,16,256,'#a8a397');
    }
  }
  for(let i=0;i<16;i++){
    path(i);
    const x=i%4*256,y=floor(i/4)*256;
    // Wrap only along the road. At a mitre, the painted margin stays put.
    atlas.drawImage(c.canvas,x+6,y+6,244,244);
    atlas.drawImage(c.canvas,0,0,256,7,x+6,y+250,244,6);
    atlas.drawImage(c.canvas,0,249,256,7,x+6,y,244,6);
    atlas.drawImage(c.canvas,0,0,2,256,x,y,6,256);
    atlas.drawImage(c.canvas,254,0,2,256,x+250,y,6,256);
  }
  const map=tex(atlas.canvas);
  map.name='Šaľa • asfalt, dlažba a vodorovné značenie';
  return map;
}

function asphalt(night,pools){
  const map=markings();
  const mat=new T.MeshLambertMaterial({vertexColors:true,map,side:T.DoubleSide,
    polygonOffset:true,polygonOffsetFactor:0,polygonOffsetUnits:-2});
  if(!map)return mat;
  const loader=new T.TextureLoader();
  function sample(url,color=true){
    const t=loader.load(url);
    t.wrapS=t.wrapT=T.RepeatWrapping;
    if(color)t.colorSpace=T.SRGBColorSpace;
    t.anisotropy=4;
    return t;
  }
  const rock=sample(aggregate),normal=sample(asphaltNormal,false),stone=sample(paving);
  mat.addEventListener('dispose',()=>{rock.dispose();normal.dispose();stone.dispose();});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.pools={value:pools};
    shader.uniforms.night=night;
    shader.uniforms.aggregate={value:rock};
    shader.uniforms.grit={value:normal};
    shader.uniforms.pavers={value:stone};
    shader.vertexShader='varying vec2 worldRoad;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nworldRoad=(modelMatrix*vec4(position,1.)).xz;');
    shader.fragmentShader=`
      varying vec2 worldRoad;
      uniform float night;
      uniform sampler2D pools;
      uniform sampler2D aggregate;
      uniform sampler2D grit;
      uniform sampler2D pavers;
    `+shader.fragmentShader
      .replace('#include <color_fragment>','')
      .replace('#include <map_fragment>',`
        float tileid=floor(vColor.a*255.+.5);
        vec2 st=vec2(mod(tileid,4.),floor(tileid/4.))*.25;
        st+=vec2(.005859375)+vec2(clamp(vMapUv.x,.0,1.),fract(vMapUv.y))*.23828125;
        vec2 tiled=vMapUv*.23828125;
        vec3 base=textureGrad(map,st,clamp(dFdx(tiled),-.019,.019),clamp(dFdy(tiled),-.019,.019)).rgb;
        bool stones=tileid==5.||tileid==8.||tileid==12.||tileid==13.;
        vec2 rockUV=worldRoad*vec2(.415,-.415);
        if(stones){
          vec3 grain=texture2D(pavers,rockUV).rgb;
          base*=grain*vec3(1.63,1.80,2.00);
        }else if(tileid<12.){
          vec3 gritColor=texture2D(aggregate,rockUV).rgb*vec3(10.73,17.42,24.38);
          vec3 variation=texture2D(aggregate,worldRoad*.036).rgb*vec3(11.62,17.51,25.64);
          base*=mix(vec3(1.),gritColor,.78)*mix(vec3(1.),variation,.24);
        }
        diffuseColor.rgb*=base*vColor.rgb;
        if(night>.001){
          vec3 warm=texture2D(pools,(worldRoad+vec2(2600.,3000.))/5120.).rgb;
          totalEmissiveRadiance+=night*warm*diffuseColor.rgb;
        }
      `)
      .replace('#include <normal_fragment_maps>',`
        if(!stones&&tileid<12.){
          vec2 n=texture2D(grit,rockUV).xy*2.-1.;
          normal=normalize(normal+mat3(viewMatrix)*vec3(n.x,0.,n.y)*.45);
        }
      `);
  };
  mat.customProgramCacheKey=()=> 'sala-road-surface-2';
  return mat;
}

// Both static batches use four shared vertices for a quad. The fourth
// colour component identifies the road material without a draw call.
const paper=[[1017,1516],[1017,1516],[1017,1516],[1017,1516]];
class Patch {
  constructor(x,z,signs=false){
    this.x=x;this.z=z;this.signs=signs;
    this.p=[];this.c=[];this.n=[];this.uv=[];this.idx=[];
  }
  face(points,col,slot=255,uv=paper){
    const [a,b,c]=points,dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],
      tx=c[0]-a[0],ty=c[1]-a[1],tz=c[2]-a[2];
    let x=dy*tz-dz*ty,y=dz*tx-dx*tz,z=dx*ty-dy*tx;
    const d=sqrt(x*x+y*y+z*z);
    if(d<1e-8)return;
    const s=127/d;
    x=round(x*s);y=round(y*s);z=round(z*s);
    const color=rgb(col),start=this.p.length/3;
    for(let i=0;i<points.length;i++){
      const point=points[i],st=uv[i]||uv[0];
      this.p.push(point[0]-this.x,point[1],point[2]-this.z);
      this.n.push(x,y,z);
      this.c.push(color[0],color[1],color[2],slot);
      if(this.signs)this.uv.push(st[0]/1024,st[1]/2048);
      else this.uv.push(st[0],st[1]);
      if(i>1)this.idx.push(start,start+i-1,start+i);
    }
  }
  strip(a,b,c,d,slot,u,v,color=white){
    this.face([a,b,c,d],color,slot,[[0,u],[1,u],[1,v],[0,v]]);
  }
  create(mat){
    const geo=new T.BufferGeometry();
    geo.setIndex(this.idx);
    geo.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    geo.setAttribute('normal',new T.Int8BufferAttribute(this.n,3,true));
    geo.setAttribute('color',new T.Uint8BufferAttribute(this.c,4,true));
    geo.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    geo.computeBoundingSphere();
    const mesh=new T.Mesh(geo,mat);
    mesh.name=(this.signs?'Značky a osvetlenie • ':'Ulice • ')+this.x+' / '+this.z;
    mesh.position.set(this.x,0,this.z);
    mesh.matrixAutoUpdate=false;mesh.updateMatrix();
    mesh.receiveShadow=true;
    mesh.castShadow=this.signs;
    if(!this.signs)mesh.renderOrder=.15;
    return mesh;
  }
}

function network(map){
  const junctions=new Map(),edges=[],grid=new Map();
  function junction(x,z){
    const id=z*131072+x;
    let j=junctions.get(id);
    if(!j)junctions.set(id,j={x:x*.1,z:z*.1,arms:[],width:0});
    return j;
  }
  function store(s){
    const ix=floor((min(s.x,s.end.x)-15)/32),iz=floor((min(s.z,s.end.z)-15)/32);
    const tx=floor((max(s.x,s.end.x)+15)/32),tz=floor((max(s.z,s.end.z)+15)/32);
    for(let z=iz;z<=tz;z++)for(let x=ix;x<=tx;x++){
      const k=key(x,z);
      let bin=grid.get(k);
      if(!bin)grid.set(k,bin=[]);
      bin.push(s);
    }
  }
  const links=new Map(streets.links.map(([id,flags,speed,lanes])=>[id,{flags,speed,lanes}]));
  for(let id=0;id<map.roads.length;id++){
    const [type,street,flag,p]=map.roads[id];
    if(flag&2||type<0||type>=9)continue; // Railway module supplies the sleepers and rails.
    const shortBridge=!!(flag&1);
    if(shortBridge&&bridgeHeight((p[0]+p.at(-2))*.05,(p[1]+p.at(-1))*.05)!==null)continue;
    const link=links.get(id);
    let prev=null,station=0;
    for(let i=2;i<p.length;i+=2){
      const start=junction(p[i-2],p[i-1]),end=junction(p[i],p[i+1]);
      const x=start.x,z=start.z,len=hypot(end.x-x,end.z-z);
      if(len<.02)continue;
      const dx=(end.x-x)/len,dz=(end.z-z)/len,half=widths[type];
      const s={type,street,x,z,dx,dz,half,start,end,len,station,lx:-dz,lz:dx,hx:-dz,hz:dx,shortBridge,link};
      if(prev){
        const scale=min(1.48,1/max(.001,1+prev.dx*dx+prev.dz*dz));
        const mx=-(prev.dz+dz)*scale,mz=(prev.dx+dx)*scale;
        if(mx*mx+mz*mz>.3){s.lx=prev.hx=mx;s.lz=prev.hz=mz;}
      }
      station+=len;
      if(type<=4){
        start.arms.push({dx,dz,street,type,half,len,s,front:true});
        end.arms.push({dx:-dx,dz:-dz,street,type,half,len,s,front:false});
        start.width=max(start.width,half);end.width=max(end.width,half);
        store(s);
      }
      edges.push(s);
      prev=s;
    }
  }
  // A road can have a new name or OSM identifier in the middle of
  // a bend. Weld its outside edges as if this were a single continuous way.
  for(const j of junctions.values()){
    if(j.arms.length!==2)continue;
    const [a,b]=j.arms;
    const turn=a.dx*b.dx+a.dz*b.dz;
    if(turn>.3){j.cap=true;continue;}
    const x=(a.dz-b.dz)/(1-turn),z=(b.dx-a.dx)/(1-turn);
    const half=(a.half+b.half)*.5;
    for(const arm of j.arms){
      const f=(arm===b?1:-1)*(arm.front?1:-1)*half/arm.half;
      if(arm.front){arm.s.lx=x*f;arm.s.lz=z*f;}
      else {arm.s.hx=x*f;arm.s.hz=z*f;}
    }
  }
  function nearest(x,z){
    const candidates=grid.get(key(floor(x/32),floor(z/32)));
    if(!candidates)return null;
    let result=null,best=Infinity;
    for(const s of candidates){
      const u=x-s.x,v=z-s.z;
      const t=clamp(s.dx*u+s.dz*v,0,s.len);
      const a=s.x+t*s.dx,b=s.z+t*s.dz;
      const d=(x-a)**2+(z-b)**2;
      if(d<best-.001||(abs(d-best)<.001&&s.type<(result?.s.type??5))){
        best=d;result={x:a,z:b,s,t,d,side:Math.sign(v*s.dx-u*s.dz)||1};
      }
    }
    return result;
  }
  return {edges,junctions,nearest};
}

function sample(s,t,u,y){
  const f=t/s.len;
  return [s.x+t*s.dx+u*(s.lx+(s.hx-s.lx)*f),y,s.z+t*s.dz+u*(s.lz+(s.hz-s.lz)*f)];
}
function center(x,z){
  return (x+86)**2+(z+149)**2<165*165;
}
const urban=(x,z)=>((x+366)/1350)**2+((z+38)/1320)**2<1||((x-1025)/727)**2+((z+1788)/961)**2<1;
function roadway(surface,s){
  const {start,end,type,half,len}=s,h=heights[type];
  const cut=t=>type<=3&&t.arms.length>=3?t.width+1.15:0;
  let a=min(cut(start),len),b=max(a,len-cut(end));
  if(len-a-(len-b)<1.9&&(a>0||b<len)){a=b=len;}
  const piece=(lo,hi,open)=>{
    if(hi-lo<.005)return;
    const n=ceil((hi-lo)/137);
    const noCentre=(s.link?.flags&3)&&s.link.lanes<2;
    const tile=open?10:type===5&&center(start.x,start.z)?13:noCentre?3:type;
    for(let k=0;k<n;k++){
      const l=lo+(hi-lo)*k/n,r=lo+(hi-lo)*(k+1)/n;
      const m=(l+r)/2,x=s.x+s.dx*m,z=s.z+s.dz*m;
      const g=surface(x,z);
      const add=(left,right,y,id,tint=white)=>{
        const period=repeats[id];
        const from=(s.station+l)/period;
        g.strip(sample(s,l,left,y),sample(s,l,right,y),sample(s,r,right,y),sample(s,r,left,y),
          id,from%1,from%1+(r-l)/period,tint);
      };
      add(-half,half,h,tile);
      if(!open&&!s.shortBridge&&type<=3&&urban(x,z)&&r-l>17){
        if(((round(x)+round(z))&3)!==0)cover(g,s,l+(r-l)*.43,half*.38);
        if(type<3&&r-l>30){
          drain(g,s,l+7.25,half-.255);drain(g,s,r-6.82,-half+.255);
        }
      }
    }
  };
  if(a>0)piece(0,a,true);
  piece(a,b,false);
  if(b<len)piece(b,len,true);
}

function cover(g,s,t,u){
  const n=14,points=[],uv=[];
  for(let i=0;i<n;i++){
    const a=2*PI*i/n,c=cos(a),d=sin(a);
    points.push(sample(s,t+c*.342,u+d*.342,.0211));
    uv.push([.5+c*.493,.5+d*.493]);
  }
  g.face(points,0xcecec7,9,uv);
}
function drain(g,s,t,u){
  const plate=(a,b,c,d,h,id,col)=>g.strip(sample(s,t+a,u+c,h),sample(s,t+a,u+d,h),
    sample(s,t+b,u+d,h),sample(s,t+b,u+c,h),id,0,1,col);
  plate(-.35,.35,-.181,.181,.020,15,0x4e5053);
  for(let j=0;j<6;j++){
    const a=-.28+j*.102;
    plate(a,a+.046,-.139,.139,.021,15,0x161b1f);
  }
}

// Pavement polygons are derived from the road union. They turn around a
// corner and stop at an entrance, even when a street spans several OSM ways.
function pavingArea(surface,rings,y,id,col,kerb=false){
  const parts=rings.map((xy,i)=>{
    const loop=[];
    for(let j=0;j<xy.length;j+=2){
      const p=new T.Vector2(xy[j]*.1,xy[j+1]*.1);
      if(!loop.length||!loop.at(-1).equals(p))loop.push(p);
    }
    if(loop.length&&loop[0].equals(loop.at(-1)))loop.pop();
    if((T.ShapeUtils.area(loop)<0)!==(i>0))loop.reverse();
    return loop;
  });
  const [outside,...inside]=parts;
  if(outside.length<3)return;
  const vertices=parts.flat();
  for(const tri of T.ShapeUtils.triangulateShape(outside,inside.filter(a=>a.length>=3))){
    const p=tri.map(i=>vertices[i]);
    const g=surface((p[0].x+p[1].x+p[2].x)/3,(p[0].y+p[1].y+p[2].y)/3);
    g.face(p.map(v=>[v.x,y,v.y]),col,id,[[.5,.5],[.5,.5],[.5,.5]]);
  }
  if(!kerb)return;
  for(const ring of parts){
    const inner=ring.map((b,i)=>{
      const a=ring.at(i-1),c=ring[(i+1)%ring.length];
      const u=b.clone().sub(a).normalize(),v=c.clone().sub(b).normalize();
      const f=min(.219,.137/max(.1,1+u.dot(v)));
      return [b.x-(u.y+v.y)*f,y+.005,b.y+(u.x+v.x)*f];
    });
    let pos=0;
    for(let i=0;i<ring.length;i++){
      const j=(i+1)%ring.length,a=ring[i],b=ring[j],d=a.distanceTo(b);
      if(d<.032)continue;
      const g=surface((a.x+b.x)*.5,(a.y+b.y)*.5),from=pos%1,to=from+d/6;
      const A=[a.x,y+.005,a.y],B=[b.x,y+.005,b.y];
      g.strip(A,inner[i],inner[j],B,14,from,to,0xd3cfc5);
      g.strip([a.x,-.012,a.y],A,B,[b.x,-.012,b.y],14,from,to,0x89857d);
      pos+=d/6;
    }
  }
}

function carPark(surface,objects){
  for(const p of streets.lots)pavingArea(surface,[p],.0068,10,0xe4e0d7);
  for(const [a,b,angle,along] of streets.stalls){
    const x=a*.1,z=b*.1,dx=cos(angle*.001),dz=sin(angle*.001);
    const g=surface(x,z);
    const p=(u,v)=>[x+dx*u-dz*v,.0129,z+dz*u+dx*v];
    const stripe=(l,r,s,t)=>g.strip(p(l,s),p(l,t),p(r,t),p(r,s),11,0,1,0xe5e1ce);
    if(along){
      stripe(-2.71,-2.61,-.94,.97);stripe(-2.66,-2.02,.92,1.02);
      stripe(2.56,2.66,-.94,.97);
    }else{
      stripe(-2.27,2.27,-1.28,-1.18);
      for(const q of signs)stripe(q*2.19,q*2.19+.082,-1.22,-.79);
    }
  }
}

function roadMark(g,x,z,dx,dz,half,yieldLine=false,turn=false){
  const mid=half*.466;
  const p=(u,v)=>[x-dz*u-dx*v,.024,z+dx*u-dz*v];
  function paint(points){
    g.face(points.map(([u,v])=>p(u,v)),white,11,points.map(([u,v])=>[u/half,v/3]));
  }
  if(yieldLine){
    const n=max(3,floor((half-.6)/.6)),w=(half-.52)/n;
    for(let i=0;i<n;i++){
      const a=.1+i*w;
      paint([[a,.12],[a+w*.81,.12],[a+w*.406,.71]]);
    }
  }else paint([[.11,.36],[half-.31,.36],[half-.31,.69],[.11,.69]]);
  if(!turn)return;
  const q=(u,v)=>[u+mid,v+5.25];
  paint([q(-.104,1.3),q(.104,1.3),q(.104,3.54),q(-.104,3.54)]);
  paint([q(0,0),q(.59,1.73),q(0,1.33)]);
  paint([q(0,0),q(0,1.33),q(-.59,1.73)]);
}

// Guarded short spans above smaller streams. The two large crossings have
// their own measured decks and ramps in sala-bridges.js.
function smallSpan(g,s){
  const f=frame(g,s.x,s.z,s.dx,s.dz);
  f.box(0,-.294,-s.len*.5,s.half*2+.21,.577,s.len,0x88877b);
  for(const sign of signs){
    const x=s.half*sign;
    f.box(x,.13,-s.len*.5,.34,.27,s.len,0xc3bbab);
    for(let t=0;t<s.len;t+=2.2)f.box(x,.692,-t,.087,.99,.079,0x626e74);
    for(const h of [.635,1.15])f.box(x,h,-s.len*.5,.075,.061,s.len,0x66757d);
  }
}

// Fill the middle of an intersection with unmarked asphalt. No lane lines
// or poles cross a turn, and the endpoints are shared with the source ways.
function junctionPatch(g,j){
  const r=j.width*.998,n=12;
  const point=i=>[j.x+r*cos(2*PI*i/n),.0165,j.z+r*sin(2*PI*i/n)];
  const p=Array.from({length:n},(_,i)=>point(i));
  g.face(p,white,10,p.map(([x,,z])=>[(x-j.x)/(2*r)+.5,(z-j.z)/(2*r)+.5]));
}
function crossing(g,x,z,s){
  const {dx,dz,half}=s;
  const n=round((2*half-.55)/.89),step=(half*2-.55)/n;
  const pt=(t,w)=>[x+t*dx-w*dz,.022,z+t*dz+w*dx];
  for(let i=0;i<n;i++){
    const l=-half+.275+step*(i+.22),r=l+.52*step;
    g.strip(pt(-1.61,l),pt(-1.61,r),pt(1.61,r),pt(1.61,l),11,0,1);
  }
}

// Shared atlas for the actual Slovak street names and small enamel signs.
function signAtlas(names){
  const c=sheet(1024,2048);
  if(!c)return null;
  const rect=(x,y,w,h,tone)=>{c.fillStyle=tone;c.fillRect(x,y,w,h);};
  const line=(a,b,w,tone)=>{c.lineWidth=w;c.strokeStyle=tone;c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke();};
  const path=(points,tone)=>{
    c.fillStyle=tone;c.beginPath();for(const p of points)c.lineTo(...p);c.closePath();c.fill();
  };
  const navy='#214770',ivory='#fffde9';
  rect(0,0,1024,2048,'#ffffff');
  for(let i=1;i<names.length&&i<128;i++){
    const x=(i%4)*256,y=floor(i/4)*40;
    rect(x,y,256,40,navy);
    rect(x+3,y+3,250,34,ivory);rect(x+5,y+5,246,30,navy);
    rect(x+10,y+9,4,22,'#cd4034');
    c.fillStyle=ivory;
    c.font='bold 23px Arial, sans-serif';
    c.textAlign='center';c.textBaseline='middle';
    c.fillText(names[i],x+132,y+21,216);
  }
  for(let i=0;i<5;i++){
    c.save();c.translate(i*128,1280);
    rect(2,2,124,124,'#f8f6e8');rect(5,5,118,118,'#155289');
    if(i===0){
      path([[64,12],[117,106],[11,106]],ivory);
      const ink='#212c2f';
      c.beginPath();c.arc(64,46,6,0,2*PI);c.fillStyle=ink;c.fill();
      line([63,55],[61,72],8,ink);
      for(const [a,b] of [[[62,57],[50,70]],[[61,59],[82,68]],[[62,69],[48,88]],[[62,69],[80,85]]])line(a,b,5,ink);
      for(let j=0;j<5;j++)rect(31+j*14,94,10,5,ink);
    }else if(i===1){
      rect(14,15,100,98,ivory);rect(30,34,68,56,navy);rect(36,43,56,23,ivory);
      rect(60,40,6,29,navy);
      for(const x of [37,81]){
        rect(x,82,12,16,navy);rect(x,72,10,6,ivory);
      }
    }else if(i===2){
      rect(0,0,128,128,'#dfdfd4');
      path([[64,1],[127,64],[64,127],[1,64]],'#293031');
      path([[64,4],[124,64],[64,124],[4,64]],ivory);
      path([[64,17],[111,64],[64,111],[17,64]],'#252827');
      path([[64,19],[109,64],[64,109],[19,64]],'#ffc43e');
    }else if(i===3){
      rect(0,0,128,128,'#b72e1c');
      path([[20,22],[108,22],[64,103]],ivory);
    }else{
      c.fillStyle=ivory;c.font='bold 101px Arial';c.fillText('P',64,69);
    }
    c.restore();
  }
  c.save();
  c.translate(704,1344);
  rect(-64,-64,128,128,'#be2922');
  const octagon=radius=>Array.from({length:8},(_,i)=>[cos(i*PI/4+PI/8)*radius,sin(i*PI/4+PI/8)*radius]);
  path(octagon(61),ivory);path(octagon(56),'#be2922');
  c.font='bold 34px Arial';c.fillStyle=ivory;c.fillText('STOP',0,2,94);
  c.restore();
  for(let i=0;i<streets.stops.length;i++){
    const x=(i%2)*512,y=1536+floor(i/2)*50;
    rect(x,y,512,50,navy);rect(x+3,y+3,506,44,ivory);
    c.font='bold 31px Arial';c.fillStyle=navy;c.fillText(streets.stops[i],x+256,y+27,474);
  }
  c.clearRect(768,1280,128,128);
  c.save();
  c.beginPath();c.rect(768,1280,128,128);c.clip();
  for(let i=-16;i<32;i++){
    const x=768+i*8;
    line([x,1280],[x+112,1408],1.2,'#869388');
    line([x,1280],[x-112,1408],1.2,'#68796e');
  }
  c.restore();
  // Passenger shelter glass, dotted visibility stripe and a small network map.
  rect(0,1408,128,128,'#87a0a9');
  for(let i=0;i<128;i++)rect(0,1408+i,128,1,'rgba(24,41,46,'+(.55*i/128)+')');
  path([[0,1408],[45,1408],[127,1495],[127,1520]],'#d6e5e743');
  for(let i=0;i<13;i++)rect(i*10,1466,7,3,ivory);
  rect(128,1408,128,128,'#eee8cf');
  for(let i=0;i<8;i++){
    const x=135+i*14;
    line([x,1421],[x+11,1517],2,'#b7b7a3');
    line([135,1419+i*14],[240,1414+i*14],2,'#b7b7a3');
  }
  line([141,1517],[231,1431],5,'#a33924');line([237,1507],[150,1423],5,navy);
  for(let i=0;i<4;i++){rect(145+i*25,1509-i*24,6,6,navy);rect(157+i*22,1427+i*22,6,6,'#9b301f')}
  const map=tex(c.canvas);
  map.name='Šaľa • uličné tabule a dopravné značky';
  return map;
}

function frame(g,x,z,dx,dz){
  const p=(u,y,v)=>[x-u*dz-v*dx,y,z+u*dx-v*dz];
  function box(u,y,v,w,h,d,col,slot=255){
    const l=u-w/2,r=u+w/2,b=y-h/2,t=y+h/2,a=v-d/2,f=v+d/2;
    const A=p(l,b,a),B=p(r,b,a),C=p(r,t,a),D=p(l,t,a);
    const E=p(l,b,f),F=p(r,b,f),G=p(r,t,f),H=p(l,t,f);
    g.face([E,F,G,H],col,slot);g.face([B,A,D,C],col,slot);
    g.face([A,E,H,D],col,slot);g.face([F,B,C,G],col,slot);
    g.face([H,G,C,D],col,slot);g.face([A,B,F,E],col,slot);
  }
  function pole(u,v,y,Y,r,R,color,n=6,slot=255){
    const at=(i,t,d)=>p(u+d*cos(i*2*PI/n),t,v+d*sin(i*2*PI/n));
    for(let i=0;i<n;i++)g.face([at(i,y,r),at(i,Y,R),at(i+1,Y,R),at(i+1,y,r)],color,slot);
  }
  function disc(u,y,v,r,col,slot=255){
    const points=[];
    for(let k=0;k<10;k++)points.push(p(u+cos(k*.628319)*r,y+sin(k*.628319)*r,v));
    g.face(points,col,slot);
  }
  function plaque(u,y,v,w,h,name,both=false){
    const street=name>0;
    const tx=street?name%4*256:abs(name)*128,ty=street?floor(name/4)*40:1280;
    const a=tx+1,b=ty+1,c=tx+(street?255:127),d=ty+(street?39:127);
    box(u,y,v,w+.013,h+.012,.037,street?graphite:metal);
    for(const side of both?signs:[1]){
      const f=v+side*.021,l=u-side*w/2,r=u+side*w/2;
      g.face([p(l,y-h/2,f),p(r,y-h/2,f),p(r,y+h/2,f),p(l,y+h/2,f)],
        white,255,[[a,d],[c,d],[c,b],[a,b]]);
    }
  }
  return {p,box,pole,disc,plaque};
}

function crossingPost(g,x,z,dx,dz){
  const f=frame(g,x,z,dx,dz);
  f.pole(0,0,-.009,2.54,.043,.039,0x939698,5);
  f.plaque(0,2.38,.054,.655,.655,0);
}
function address(g,x,z,dx,dz,street,primary){
  const f=frame(g,x,z,dx,dz);
  f.pole(0,0,0,2.87,.052,.044,0x828786);
  f.pole(0,0,0,.15,.128,.097,0x6d706e);
  f.plaque(0,2.703,.023,2.127,.37,street,true);
  if(primary){
    const diamond=[[0,.388],[.388,0],[0,-.388],[-.388,0]];
    const uv=diamond.map(([u,v])=>[320+u*157,1344-v*157]);
    g.face(diamond.map(([u,v])=>f.p(u,2.073+v,.065)),white,255,uv);
  }
}
function bus(g,x,z,dx,dz,name=-1){
  const f=frame(g,x,z,dx,dz),blue=0x235380;
  f.pole(0,0,0,2.86,.047,.045,0x747b79);
  f.plaque(0,2.623,0,.624,.624,-1,true);
  if(name>=0){
    const l=name%2*512,t=1536+floor(name/2)*50;
    f.box(0,2.117,0,1.665,.18,.065,blue);
    for(const q of signs){
      g.face([f.p(-q*.811,2.038,.036*q),f.p(q*.811,2.038,.036*q),f.p(q*.811,2.191,.036*q),f.p(-q*.811,2.191,.036*q)],
        white,255,[[l+1,t+49],[l+511,t+49],[l+511,t+1],[l+1,t+1]]);
    }
  }
  f.box(0,1.56,0,.372,.58,.087,blue);
  f.box(0,1.56,.055,.307,.519,.019,0xeee9d9);
  for(let i=0;i<6;i++)f.box(0,1.72-.061*i,.071,.258,.009,.009,i?0x858782:blue);
}
function signals(g,x,z,dx,dz,axis){
  const f=frame(g,x,z,dx,dz);
  f.pole(0,0,0,5.749,.113,.075,0x666f6d);
  f.box(-1.59,5.644,0,3.265,.107,.116,0x8c9393);
  f.pole(0,0,.038,.388,.16,.135,graphite);
  function stack(u,y){
    f.box(u,y,.14,.394,1.042,.239,0x141d1d);
    f.box(u,y,.268,.419,1.074,.042,0xacae9d);
    f.box(u,y,.294,.388,1.043,.038,0x1c2425);
    for(let i=0;i<3;i++){
      const level=y+.332-.332*i;
      f.disc(u,level,.318,.138,[0xf53c28,0xffbb33,0x28eb95][i],20+axis*3+i);
      f.box(u,level+.136,.371,.305,.028,.141,0x222726);
    }
  }
  stack(0,3.07);stack(-2.885,5.694);
  f.box(.114,1.348,.107,.15,.24,.094,0xd8ae39);
}
function light(g,x,z,dx,dz,heritage,lamps){
  const f=frame(g,x,z,dx,dz);
  const height=heritage?3.87:7.31;
  const pole=heritage?0x2d3f40:0x797f7d;
  f.pole(0,0,-.013,height,.098,.045,pole);
  f.pole(0,0,.015,heritage?.591:.411,.16,.118,pole);
  if(heritage){
    f.pole(0,0,3.59,3.701,.081,.224,pole);
    f.pole(0,0,3.703,4.173,.157,.23,0xf5e2ad,6,6);
    lamps.push([x,3.92,z,true]);
    f.pole(0,0,4.17,4.399,.309,.035,pole);
    for(const s of signs)f.box(.157*s,3.925,0,.028,.459,.043,pole);
  }else{
    f.box(0,7.248,.625,.089,.092,1.383,pole);
    f.box(0,7.216,1.496,.358,.116,.737,0x717777);
    f.box(0,7.159,1.51,.302,.073,.656,0xd3cdb3,6);
    lamps.push([x-dx*1.51,7.105,z-dz*1.51,false]);
  }
}

function bench(g,x,z,dx,dz,bin=true){
  const f=frame(g,x,z,dx,dz);
  for(const s of signs){
    f.box(.723*s,.214,0,.094,.438,.414,graphite);
    f.box(.723*s,.644,-.19,.084,.524,.071,graphite);
  }
  const oak=0x935830;
  for(let i=-1;i<=1;i++)f.box(0,.449,.152*i,1.925,.063,.133,oak);
  for(let i=0;i<2;i++)f.box(0,.688+i*.157,-.177,1.926,.13,.051,oak);
  if(!bin)return;
  f.pole(1.377,0,0,.744,.201,.234,0x536352,10);
  f.pole(1.377,0,.744,.786,.245,.242,graphite,10);
}

function shelter(g,x,z,dx,dz){
  const {p,box}=frame(g,x,z,dx,dz);
  const post=0x465b63,trim=0x245678;
  const glass=[[2,1534],[126,1534],[126,1410],[2,1410]];
  for(const a of [-1.76,-.58,.58,1.76])box(a,1.19,-.59,.066,2.4,.066,post);
  for(const a of [-1.17,0,1.17]){
    g.face([p(a-.56,.23,-.59),p(a+.56,.23,-.59),p(a+.56,2.34,-.59),p(a-.56,2.34,-.59)],white,255,glass);
  }
  for(const q of signs){
    box(q*1.76,1.19,.47,.066,2.4,.066,post);
    g.face([p(q*1.76,.23,-.59),p(q*1.76,.23,.47),p(q*1.76,2.34,.47),p(q*1.76,2.34,-.59)],white,255,glass);
    box(q*1.76,.21,-.06,.07,.07,1.12,post);
  }
  box(0,.204,-.59,3.54,.063,.071,post);
  box(0,2.404,0,3.78,.125,1.68,trim);
  box(0,2.486,0,3.69,.053,1.58,0xb9c3c0);
  box(0,2.351,.18,2.74,.043,.115,0xf5ebca,6);
  box(-1.16,1.46,-.543,.769,1.046,.058,trim);
  g.face([p(-1.519,.963,-.511),p(-.805,.963,-.511),p(-.805,1.949,-.511),p(-1.519,1.949,-.511)],
    white,255,[[130,1534],[254,1534],[254,1410],[130,1410]]);
  for(const a of [-.47,1.18])box(a,.245,-.201,.082,.496,.32,post);
  for(let i=0;i<4;i++)box(.36,.51,-.435+i*.13,2.13,.061,.118,0xad7548);
}

function fixture(g,x,z,dx,dz,type){
  const {p,box,pole,disc}=frame(g,x,z,dx,dz);
  const shadow=0x222a2e;
  if(type===0){bench(g,x,z,dx,dz,false);return}
  if(type===1){
    pole(0,0,-.013,.16,.179,.172,graphite);
    pole(0,0,.137,.77,.191,.223,0x596f60,9);
    pole(0,0,.73,.789,.231,.237,0x29383a,9);
    const top=Array.from({length:9},(_,i)=>p(cos(i*2*PI/9)*.237,.789,sin(i*2*PI/9)*.237));
    g.face(top,0x233331);
    for(const q of signs)box(q*.205,.843,0,.024,.215,.039,0x475845);
    box(0,.951,0,.54,.042,.38,0x566a54);
  }else if(type===2){
    box(0,.991,0,2.644,2.019,.696,0x485258);
    box(0,1.996,0,2.74,.136,.756,0x336578);
    for(let i=0;i<6;i++)for(let j=0;j<5;j++){
      const a=i*.422-1.06,b=.27+j*.365;
      if(i===2&&j===3){
        box(a,b,.357,.33,.31,.069,0x202c31);
        box(a,b+.03,.394,.268,.195,.02,0x9ccedf,6);
      }else{
        box(a,b,.353,.406,.348,.03,j<2||i===2?0x477589:0xdbddd8);
        box(a+.136,b,.373,.068,.018,.018,0x404647);
      }
    }
  }else if(type===3){
    for(let i=-1;i<=1;i++){
      const a=i*.745;
      for(const q of signs)pole(a,.395*q,-.016,.826,.029,.029,metal);
      box(a,.814,0,.058,.056,.825,metal);
      box(a,.493,0,.035,.041,.826,metal);
    }
  }else if(type===4){
    for(let i=-1;i<=1;i++){
      const col=[0x287a5a,0x386486,0xc3a344][i+1];
      box(i*1.37,.615,0,1.242,1.022,.911,col);
      box(i*1.37,1.151,0,1.314,.116,.949,graphite);
      box(i*1.37,1.213,0,.44,.017,.19,shadow);
      box(i*1.37,.755,.461,.336,.223,.022,0xd4d7c6);
      for(const q of signs)disc(i*1.37+.49*q,.102,.382,.107,shadow);
    }
  }else if(type===5){
    box(0,.822,0,.477,1.667,.325,0xd7e3dd);
    box(0,1.238,.155,.39,.538,.069,graphite);
    box(0,1.334,.195,.297,.175,.023,0x82c4be,6);
    box(0,1.635,0,.521,.092,.373,0x4f8874);
    for(const q of signs){
      box(.235*q,.93,0,.093,.194,.151,shadow);
      box(.24*q,.652,.032,.039,.517,.029,shadow);
    }
  }else if(type===6){
    pole(0,0,-.013,.873,.069,.069,graphite);
    pole(0,0,.69,.79,.073,.073,0xc6ceca);
    pole(0,0,.87,.94,.073,.018,graphite);
  }else if(type===7||type===8){
    pole(0,0,-.023,2.207,.042,.042,metal);
    const stop=type===8;
    const points=stop?Array.from({length:8},(_,i)=>[cos(PI/8+i*PI/4)*.459,sin(PI/8+i*PI/4)*.459]):
        [[-.485,.29],[.485,.29],[0,-.535]];
    const uv=points.map(([u,v])=>[stop?704+u*137:448+u*133,stop?1344-v*137:1326-v*149]);
    g.face(points.map(([u,v])=>p(u,2.308+v,.039)),metal);
    g.face(points.map(([u,v])=>p(u,2.308+v,.052)),white,255,uv);
  }
}

function fencing(objects){
  for(const [kind,line] of streets.fences)for(let i=2;i<line.length;i+=2){
    const x=line[i-2]*.1,z=line[i-1]*.1,dx=line[i]*.1-x,dz=line[i+1]*.1-z;
    const d=hypot(dx,dz);
    if(d<.1)continue;
    const g=objects(x+dx*.5,z+dz*.5);
    const {p,box,pole}=frame(g,x,z,dz/d,-dx/d),n=ceil(d/2.95);
    if(kind===0&&hypot(x+109.78,z+117.47)<4.5){
      // Low wrought iron around the Trinity column, with individual
      // pickets and stone footings instead of the industrial wire mesh.
      const rail=0x323832,count=ceil(d/.177);
      box(d*.5,.087,0,d+.066,.185,.169,0xad9d89);
      for(const h of [.31,.823])box(d*.5,h,0,d+.034,.046,.048,rail);
      for(let j=0;j<count;j++){
        const s=j*d/count;
        box(s,.531,0,.026,.813,.029,rail);
        pole(s,0,.92,1.008,.044,.001,rail,4);
      }
      pole(0,0,.05,1.014,.077,.055,rail,6);
      pole(0,0,1.014,1.116,.074,.012,0x897754,6);
    }else if(kind===1||kind===3){
      const high=kind===1?1.626:1.034;
      box(d*.5,high*.5-.011,0,d+.076,high,kind===1?.193:.694,kind===1?0xb7af9c:0x5d724d);
      if(kind===1)box(d*.5,high,0,d+.127,.084,.257,0x807d72);
    }else if(kind===2){
      box(d*.5,.694,0,d,.284,.057,0x858f92);
      box(d*.5,.746,0,d,.094,.084,0xbabfbe);
      for(let j=0;j<n;j++)box(j*d/n,.453,0,.088,.93,.098,0x838989);
    }else{
      const h=1.583;
      for(let j=0;j<n;j++){
        const a=j*d/n,b=(j+1)*d/n;
        pole(a,0,-.013,h+.03,.038,.038,0x4e5e56,4);
        g.face([p(a,.12,0),p(b,.12,0),p(b,h,0),p(a,h,0)],0xb1bcb0,255,
          [[770,1406],[894,1406],[894,1282],[770,1282]]);
      }
      box(d*.5,h,0,d+.055,.038,.038,0x53695d);
      box(d*.5,.092,0,d,.204,.123,0x8e8d85);
    }
  }
}

function mappedFurniture(network,surface,objects,reserve,away,counts){
  const {nearest}=network;
  for(const [px,pz,kind,heading] of streets.props){
    if(kind===9)continue;
    const x=px*.1,z=pz*.1,pos=nearest(x,z);
    if(kind===7||kind===8){
      if(!pos||pos.d>5.5)continue;
      const {s,t}=pos;
      let q=heading===-1?-1:heading===-2?1:t<s.len*.5?-1:1;
      if(heading>=0)q=sin(heading*PI/180)*s.dx-cos(heading*PI/180)*s.dz>=0?1:-1;
      const dx=s.dx*q,dz=s.dz*q;
      const a=pos.x-dz*(s.half+.53),b=pos.z+dx*(s.half+.53);
      if(!away(a,b)||!reserve(a,b,.79))continue;
      fixture(objects(a,b),a,b,dx,dz,kind);
      roadMark(surface(x,z),pos.x,pos.z,dx,dz,s.half,kind===7);
    }else{
      if(kind!==6&&(!away(x,z)||!reserve(x,z,.67)))continue;
      const bearing=heading>=0?heading*PI/180:null;
      const dx=bearing!==null?-sin(bearing):pos?-pos.s.dz*pos.side:1;
      const dz=bearing!==null?cos(bearing):pos?pos.s.dx*pos.side:0;
      fixture(objects(x,z),x,z,dx,dz,kind);
    }
    counts.hardware++;
  }
  for(const p of streets.lots){
    if(p.length<8)continue;
    const x=p[0]*.1,z=p[1]*.1,pos=nearest(x,z);
    if(!pos||!away(x,z)||pos.d>75||!reserve(x,z,3.45))continue;
    const f=frame(objects(x,z),x,z,-pos.s.dz*pos.side,pos.s.dx*pos.side);
    f.pole(0,0,-.014,2.17,.041,.041,metal);
    f.plaque(0,2.093,.053,.552,.552,-4);
  }
}

function furniture(map,network,surface,objects,lamps){
  const {edges,junctions,nearest}=network;
  const occupied=new Map(),plates=new Set();
  const reserve=(x,z,gap=2.3)=>{
    const l=floor((x-gap)/18),r=floor((x+gap)/18),t=floor((z-gap)/18),b=floor((z+gap)/18);
    for(let i=l;i<=r;i++)for(let j=t;j<=b;j++){
      const points=occupied.get(key(i,j));
      if(points)for(const p of points)if((x-p.x)**2+(z-p.z)**2<gap*gap)return false;
    }
    const k=key(floor(x/18),floor(z/18));
    let bin=occupied.get(k);
    if(!bin)occupied.set(k,bin=[]);
    bin.push({x,z});
    return true;
  };
  const away=(x,z)=>{
    const near=nearest(x,z);
    return !near||near.d>(near.s.half+.11)**2;
  };
  const counts={crossings:0,signals:0,stops:0,lamps:0,plates:0,shelters:0,hardware:0};
  const stops=streets.props.filter(p=>p[2]===9);
  fencing(objects);
  const nodes=map.nodes||[];
  // A signal node normally lies on the centre line. The hardware is
  // offset onto the shoulder at that station, never in the driving lane.
  for(const [px,pz,kind] of nodes){
    if(kind===0)continue;
    const x=px*.1,z=pz*.1,pos=nearest(x,z);
    if(kind===3){
      const dx=pos?-pos.s.dz*pos.side:1,dz=pos?pos.s.dx*pos.side:0;
      light(objects(x,z),x,z,dx,dz,center(x,z),lamps);
      counts.lamps++;reserve(x,z);continue;
    }
    if(!pos)continue;
    const {s}=pos;
    if(kind===1){
      const j=junctions.get(pz*131072+px);
      const arms=j?.arms.length?j.arms:signs.map(q=>({dx:q*s.dx,dz:q*s.dz,half:s.half}));
      for(const arm of arms){
        const dx=-arm.dx,dz=-arm.dz;
        const axis=signalAxis(counts.signals,dx,dz);
        for(const offset of [7.6,9,10.5,12]){
          const a=pos.x-dx*offset-dz*(arm.half+.685),b=pos.z-dz*offset+dx*(arm.half+.685);
          if(!away(a,b)||!reserve(a,b))continue;
          signals(objects(a,b),a,b,dx,dz,axis);
          const cx=pos.x-dx*offset,cz=pos.z-dz*offset;
          roadMark(surface(cx,cz),cx,cz,dx,dz,arm.half,false,arm.len>17);
          break;
        }
      }
      counts.signals++;
    }else if(kind===2){
      const offset=pos.side*max(s.half+.675,sqrt(pos.d));
      const a=pos.x-s.dz*offset,b=pos.z+s.dx*offset;
      if(reserve(a,b,1.3)){
        const dx=s.dx*pos.side,dz=s.dz*pos.side;
        const stop=stops.find(q=>q[0]===px&&q[1]===pz),name=stop?.[4]??-1;
        bus(objects(a,b),a,b,dx,dz,name);counts.stops++;
        const X=a-dx*2.88-dz*1.14,Z=b-dz*2.88+dx*1.14;
        if(name!==-1&&!isTerminalStop(x,z)&&away(X,Z)&&away(X-1.74*dx,Z-1.74*dz)&&reserve(X,Z,2.49)){
          shelter(objects(X,Z),X,Z,-dz,dx);counts.shelters++;
        }
      }
    }
  }
  for(const [px,pz,kind] of nodes){
    if(kind!==0||streets.unmarked.some(([x,z])=>px===x&&pz===z))continue;
    const near=nearest(px*.1,pz*.1);
    if(!near||near.d>4)continue;
    const {s,x,z}=near;
    crossing(surface(x,z),x,z,s);
    counts.crossings++;
    if(s.type>3)continue;
    for(const q of signs){
      const dx=q*s.dx,dz=q*s.dz;
      const a=x-dx*2.39-dz*(s.half+.617),b=z-dz*2.39+dx*(s.half+.617);
      if(away(a,b)&&reserve(a,b,4.6))crossingPost(objects(a,b),a,b,dx,dz);
    }
  }
  mappedFurniture(network,surface,objects,reserve,away,counts);
  for(const j of junctions.values()){
    if(j.arms.length>=3||j.cap)junctionPatch(surface(j.x,j.z),j);
    if(j.arms.length<3)continue;
    const sorted=j.arms.slice().sort((a,b)=>a.type-b.type||b.len-a.len);
    const main=sorted[0],minor=sorted.find(q=>q.street&&q.street!==main.street&&q.type<=3);
    if(!minor||main.type>=4||!map.names[minor.street])continue;
    for(const q of signs){
      const dx=-main.dx,dz=-main.dz;
      const x=j.x-dx*(minor.half+2.25)-dz*q*(main.half+1.11);
      const z=j.z-dz*(minor.half+2.25)+dx*q*(main.half+1.11);
      const id=key(round(x/26),round(z/26));
      if(plates.has(id)||!away(x,z)||!reserve(x,z,3.8))continue;
      plates.add(id);
      address(objects(x,z),x,z,dx,dz,minor.street,main.type<=2);
      counts.plates++;break;
    }
  }
  // Fill the main urban corridors between mapped lamp nodes. The
  // pedestrian streets near the church use shorter, lantern-style poles.
  for(const s of edges){
    const pedestrian=s.type===5&&center(s.x,s.z);
    const spacing=pedestrian?19:s.type===3?44:36;
    if(!pedestrian&&(s.type>3||!urban(s.x,s.z)||s.shortBridge))continue;
    if(s.len<spacing*.39)continue;
    const n=max(1,round(s.len/spacing));
    for(let j=0;j<n;j++){
      const q=(j+floor(s.station/spacing))%2===0?1:-1;
      const t=s.len*(j+.5)/n;
      const off=pedestrian?s.half-.172:s.half+.88;
      const x=s.x+s.dx*t-s.dz*q*off,z=s.z+s.dz*t+s.dx*q*off;
      if(!away(x,z)||!reserve(x,z,pedestrian?6:11)||bridgeHeight(x,z)!==null)continue;
      light(objects(x,z),x,z,-s.dz*q,s.dx*q,pedestrian,lamps);counts.lamps++;
      if(pedestrian){
        const u=x+s.dz*q*(2*off-.31),v=z-s.dx*q*(2*off-.31);
        if(away(u,v)&&reserve(u,v,4))bench(objects(u,v),u,v,s.dz*q,-s.dx*q);
      }
    }
  }
  return counts;
}

// Bake the stationary pools once. Each patch samples a 2.5 m lighting grid,
// keeping hundreds of street lights out of the renderer's dynamic light list.
function lightMap(lamps){
  const c=sheet(2048,2048);
  if(!c)return null;
  c.fillStyle='#000';c.fillRect(0,0,2048,2048);
  c.globalCompositeOperation='lighter';
  for(const [a,,b,old] of lamps){
    const x=(a+2600)*.4,z=(b+3000)*.4,r=old?3.29:6.16;
    const g=c.createRadialGradient(x,z,0,x,z,r);
    g.addColorStop(0,old?'#ffcd81':'#ffe6c1');
    g.addColorStop(.33,old?'#dda957':'#cdad83');
    g.addColorStop(.8,old?'#493420':'#493d2d');g.addColorStop(1,'#000000');
    c.fillStyle=g;c.fillRect(x-r,z-r,r*2,r*2);
  }
  const map=tex(c.canvas);
  map.name='Šaľa • osvetlenie chodníkov';
  return map;
}

function hardware(names,night,state){
  const mat=new T.MeshLambertMaterial({
    vertexColors:true,map:signAtlas(names),side:T.DoubleSide,alphaTest:.27});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.night=night;
    shader.uniforms.state=state;
    shader.fragmentShader='uniform float night; uniform vec4 state;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        float id=floor(vColor.a*255.+.5);
        diffuseColor.rgb*=vColor.rgb;
        if(id==6.){
          totalEmissiveRadiance+=night*vColor.rgb*1.65;
        }else if(id>=20.&&id<32.){
          int axis=int(floor((id-20.)/3.));
          float lens=mod(id-20.,3.);
          if(abs(state[axis]-lens)<.1)totalEmissiveRadiance+=vColor.rgb*(.82+.6*night);
          else diffuseColor.rgb*=.09;
        }
      `);
  };
  mat.customProgramCacheKey=()=> 'sala-city-lights-1';
  return mat;
}

function lanterns(lamps){
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(lamps.flatMap(([x,y,z])=>[x,y,z]),3));
  const map=sheet(64,64);
  if(map){
    const g=map.createRadialGradient(32,32,1,32,32,32);
    g.addColorStop(0,'#fffae5');g.addColorStop(.12,'#ffdd9c80');
    g.addColorStop(.45,'#ffb16724');g.addColorStop(1,'#ff9b4300');
    map.fillStyle=g;map.fillRect(0,0,64,64);
  }
  const material=new T.PointsMaterial({map:map?tex(map.canvas):null,
    size:2.43,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending});
  const group=new T.Points(geometry,material);
  group.name='Šaľa • lampy';group.visible=false;
  return group;
}

export function makeRoads(map){
  const root=new T.Group();
  root.name='Šaľa • ulice a doprava';
  const networkData=network(map);
  const lamps=[],night={value:0},state={value:new T.Vector4()};
  const meshes=[];
  const roads=new Map(),props=new Map();
  function batch(collection,width,signs){
    return (x,z)=>{
      const i=floor(x/width),j=floor(z/width),id=key(i,j);
      let patch=collection.get(id);
      if(!patch)collection.set(id,patch=new Patch((i+.5)*width,(j+.5)*width,signs));
      return patch;
    };
  }
  const surface=batch(roads,630,false),objects=batch(props,240,true);
  // Lower-priority surfaces are drawn first wherever paths meet a street.
  const sorted=networkData.edges.slice().sort((a,b)=>heights[a.type]-heights[b.type]);
  for(const s of sorted){
    roadway(surface,s);
    if(s.shortBridge)smallSpan(objects(s.x,s.z),s);
  }
  for(const rings of streets.turns)pavingArea(surface,rings,.0131,10,white);
  for(const rings of streets.walks)pavingArea(surface,rings,.107,12,0xe0dcd2,true);
  carPark(surface,objects);
  root.userData.details=furniture(map,networkData,surface,objects,lamps);
  const pools=lightMap(lamps),glow=lanterns(lamps);
  const surfaceMaterial=asphalt(night,pools),hardwareMaterial=hardware(map.names,night,state);
  const traffic=makeTraffic(map,streets,widths);
  const people=makePeople(streets.paths);
  root.add(glow,traffic,people);
  root.userData.details.people=people.userData.population;
  root.userData.traffic=traffic.userData;
  root.userData.setNight=f=>{
    night.value=clamp(f||0);
    glow.material.opacity=night.value*.76;
    glow.visible=night.value>.015;
    traffic.userData.setNight(night.value);
    people.userData.setNight(night.value);
  };
  for(const collection of [roads,props]){
    for(const patch of collection.values()){
      if(!patch.idx.length)continue;
      const mesh=patch.create(patch.signs?hardwareMaterial:surfaceMaterial);
      const {center,radius}=mesh.geometry.boundingSphere;
      meshes.push({mesh,x:patch.x+center.x,z:patch.z+center.z,radius,signs:patch.signs});
      root.add(mesh);
    }
    collection.clear();
  }
  root.userData.tick=(camera,quality='high',time=0,town)=>{
    const p=camera.position||camera;
    for(let i=0;i<4;i++)state.value.setComponent(i,signalState(i,time));
    traffic.userData.tick(camera,quality,time,town);
    people.userData.tick(camera,quality,time);
    const dist=max(quality==='high'?2320:quality==='medium'?1640:1120,p.y*3.1);
    const furnitureDist=quality==='high'?396:quality==='medium'?287:169;
    for(const q of meshes){
      const d=(q.x-p.x)**2+(q.z-p.z)**2;
      if(q.signs){
        q.mesh.visible=p.y<furnitureDist&&d<(furnitureDist+q.radius)**2;
        q.mesh.castShadow=quality!=='low'&&d<(258+q.radius)**2;
      }else q.mesh.visible=d<(dist+q.radius)**2;
    }
  };
  root.userData.dispose=()=>{
    root.removeFromParent();
    for(const q of meshes)q.mesh.geometry.dispose();
    pools?.dispose();glow.geometry.dispose();glow.material.map?.dispose();glow.material.dispose();
    traffic.userData.dispose();people.userData.dispose();
    for(const mat of [surfaceMaterial,hardwareMaterial]){mat.map?.dispose();mat.dispose();}
    meshes.length=0;root.clear();
  };
  return root;
}
