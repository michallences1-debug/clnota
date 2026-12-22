import * as T from 'three';
import rails from '../assets/sala/rail.json' with {type:'json'};
import {railDeck} from './sala-bridges.js';
import {skin,weathering,workshop} from './landmarks.js';
import {rgb} from './geometry.js';
import {crossingSpace} from './rail-grade.js';

// Public map centre lines in the same east / south metre frame as Šaľa.
// Track station s follows the stored geometry. Positive offset is right.
const {abs,min,max,sin,cos,hypot,sqrt,PI,atan2,round,floor,ceil}=Math;
const signs=[-1,1],GAUGE=1.435,MAIN=2,BRANCH=4,ELECTRIC=1;
const steel=0x535756,zinc=0xb9bdbb,iron=0x3e4444,concrete=0xa7a499,cream=0xe6e4d7;
const red=0xb32827,navy=0x264f76,graphite=0x232e31,ochre=0xe4c252;
const limit=(v,a=0,b=1)=>max(a,min(v,b));
const ease=t=>t*t*(3-2*t);
const mix=(a,b,t)=>a+(b-a)*t;
const sq=(a,b)=>a*a+b*b;
const point=(p,v=0,h=0)=>[p.x-p.dz*v,p.y+h,p.z+p.dx*v];
const along=(p,u,v=0,h=0)=>[p.x+p.dx*u-p.dz*v,p.y+h,p.z+p.dz*u+p.dx*v];

function lineData(raw,stride=3,level=0){
  const out=[];
  let s=0,last;
  for(let i=0;i<raw.length;i+=stride){
    const x=raw[i]*.01,z=raw[i+1]*.01,y=stride===3?raw[i+2]*.01:level;
    if(last)s+=hypot(x-last.x,z-last.z);
    const p={s,x,z,y};out.push(p);last=p;
  }
  for(let i=0;i<out.length;i++){
    const p=out[i],a=out[max(0,i-1)],c=out[min(out.length-1,i+1)];
    const l=p.s-a.s||1,r=c.s-p.s||1;
    const dx=(p.x-a.x)/l+(c.x-p.x)/r,dz=(p.z-a.z)/l+(c.z-p.z)/r;
    const d=hypot(dx,dz)||1;
    p.dx=dx/d;p.dz=dz/d;
  }
  return {nodes:out,length:s};
}
function sample(line,position){
  const points=line.nodes,s=limit(position,0,line.length);
  let i=0,j=points.length-1;
  while(j-i>1){
    const m=(i+j)>>1;
    if(points[m].s<=s)i=m;else j=m;
  }
  const a=points[i],b=points[j],t=(s-a.s)/(b.s-a.s);
  const x=mix(a.x,b.x,t),z=mix(a.z,b.z,t),y=mix(a.y,b.y,t);
  const dx=mix(a.dx,b.dx,t),dz=mix(a.dz,b.dz,t),n=hypot(dx,dz);
  return {x,z,y,s,dx:dx/n,dz:dz/n};
}
function projection(a,b,x,z){
  const u=b.x-a.x,v=b.z-a.z;
  const t=limit(((x-a.x)*u+(z-a.z)*v)/sq(u,v));
  return {d2:sq(a.x+u*t-x,a.z+v*t-z),s:mix(a.s,b.s,t)};
}
function nearest(line,x,z){
  let s=0,d2=Infinity;
  for(let i=1;i<line.nodes.length;i++){
    const test=projection(line.nodes[i-1],line.nodes[i],x,z);
    if(test.d2<d2){s=test.s;d2=test.d2}
  }
  return {...sample(line,s),d2};
}

// Exactly one implementation of the bridge profile, including both ramps.
// The train samples it directly, the bridge layer owns its visual geometry.
function itinerary(paths,platforms,[side,before,after,stops]){
  const a=paths[before],b=paths[after],entry=a.length,exit=entry+railDeck.length;
  const length=exit+b.length;
  const at=s=>{
    if(s<entry)return sample(a,s);
    if(s>exit){
      const p=sample(b,s-exit);
      p.s+=exit;
      return p;
    }
    const u=s-entry,p=railDeck.section(u);
    const [x,y,z]=railDeck.point(u,side*2.044,railDeck.profile(u));
    return {x,y,z,s,dx:p.dx,dz:p.dz};
  };
  const locate=(x,z)=>{
    const u=nearest(a,x,z),v=nearest(b,x,z);
    let s=u.d2<v.d2?u.s:exit+v.s;
    const start=at(entry);
    const along=limit((x-start.x)*start.dx+(z-start.z)*start.dz,0,railDeck.length);
    const mid=at(entry+along);
    if(sq(x-mid.x,z-mid.z)<min(u.d2,v.d2))s=entry+along;
    return s;
  };
  const halts=stops.map(([x,z])=>{
    const s=locate(.01*x,.01*z),p=at(s);
    const q=platforms.map(line=>nearest(line,p.x,p.z)).sort((u,v)=>u.d2-v.d2)[0];
    const sign=(q.z-p.z)*p.dx-(q.x-p.x)*p.dz>0?1:-1;
    return {s,platform:side*sign};
  });
  return {side,entry,exit,length,at,locate,halts};
}

// A thin indexed ballast bed carries metre coordinates. The sleepers and
// their fasteners continue through the seams of the scenery cells. Smooth
// them out with screen footprint to prevent strobing at speed.
function ballastMaterial(){
  const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  m.customProgramCacheKey=()=> 'sala-rail-surface-1';
  m.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec3 railUv; varying vec3 railCoord;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nrailCoord=railUv;');
    shader.fragmentShader='varying vec3 railCoord;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
      vec2 uvTrack=railCoord.xy;
      float fw=max(.002,length(fwidth(uvTrack)));
      if(railCoord.z>.5){
        float v=abs(uvTrack.x);
        float s=uvTrack.y/.612;
        float j=abs(fract(s)-.5)*.612;
        float wood=step(1.5,railCoord.z);
        vec2 cell=floor(uvTrack*29.);
        float seed=fract(dot(fract(cell*vec2(.1157,.0931)),vec2(65.311,57.911)));
        float fine=1.-smoothstep(.023,.16,fw);
        float band=1.-smoothstep(.16,.37,fw);
        float edge=min(.16,fw*.63);
        float tie=(1.-smoothstep(.121-edge,.127+edge,j))*(1.-smoothstep(1.29,1.35,v));
        float lug=1.-smoothstep(.088,.098,j);
        lug*=1.-smoothstep(.057,.067,abs(abs(v-.7175)-.119));
        float stain=fract(sin(floor(s)*3.11)*17.31);
        vec3 sleeper=mix(vec3(.29,.284,.255),vec3(.143,.103,.071),wood);
        sleeper*=.75+.28*stain+fine*.19*(seed-.5);
        sleeper=mix(sleeper,vec3(.081,.061,.041),lug*fine);
        vec3 ballast=diffuseColor.rgb*(1.+(seed-.5)*fine*.84);
        diffuseColor.rgb=mix(ballast,sleeper,tie*band);
      }`);
  };
  return m;
}
class TrackBatch{
  constructor(){this.p=[];this.c=[];this.uv=[];this.index=[]}
  face(col,a,b,c,d,track=0,s=0,end=0,v=0,w=0){
    const q=this.p.length/3,h=rgb(col);
    for(const p of [a,b,c,d]){
      this.p.push(...p);
      this.c.push(h.r,h.g,h.b);
    }
    this.uv.push(v,s,track,w,s,track,w,end,track,v,end,track);
    this.index.push(q,q+1,q+2,q,q+2,q+3);
  }
  strip(a,b,v,y,w,h,tone,track=0){
    this.face(tone,point(a,v,y),point(a,w,h),point(b,w,h),point(b,v,y),track,a.s,b.s,v,w);
  }
  wire(a,b,y,h,width,tone){
    this.face(tone,point(a,0,y),point(a,0,y+width),point(b,0,h+width),point(b,0,h));
    const d=width*.5;
    this.face(tone,point(a,-d,y),point(a,d,y),point(b,d,h),point(b,-d,h));
  }
  mesh(material){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
    g.setAttribute('railUv',new T.Float32BufferAttribute(this.uv,3));
    g.setIndex(this.index);g.computeVertexNormals();g.computeBoundingSphere();
    const m=new T.Mesh(g,material);m.name='Štrk a koľaje';m.receiveShadow=true;
    return m;
  }
}
function track(b,a,c,flags,span,ends,join){
  const main=flags&MAIN,branch=flags&BRANCH;
  const ballast=main?0x766f64:branch?0x665d4c:0x685f51;
  const edge=main?1.95:1.75;
  if(span===2){
    b.strip(a,c,-edge,-.008,edge,-.008,0x414347);
    for(const q of signs)b.strip(a,c,q*.791,-.004,q*.839,-.004,graphite);
  }else{
    b.strip(a,c,-edge,-.204,edge,-.204,ballast,main?1:2);
    for(const q of signs){
      if(span===1){
        b.strip(a,c,q*edge,-.246,q*edge,-.943,0x6a7778);
        b.strip(a,c,q*edge,-.246,q*(edge+.24),-.246,concrete);
      }else{
        const v=q*edge;
        const earth=p=>point(p,v+q*(max(0,p.y-.31)*.92+.19),-p.y-.055);
        b.face(0x696b51,point(a,v,-.205),earth(a),earth(c),point(c,v,-.205));
      }
    }
    if(span===1){
      b.strip(a,c,edge,-.943,-edge,-.943,0x535959);
      for(const q of signs)if(ends&(q<0?1:2)){
        // Retaining faces close the cut on both banks of an underpass.
        const p=q<0?a:c,d=max(0,p.y-.31)*.92+.19;
        b.face(concrete,point(p,-edge,-.204),point(p,edge,-.204),
          point(p,edge+d,-p.y-.055),point(p,-edge-d,-p.y-.055));
      }
    }
  }
  // Vertical soil faces below the shoulders meet the wider paths on
  // railDeck. Each half is attached only to its own approach segment.
  if(join){
    const {p,side:q}=join;
    const spread=(p.y-.32)*.73+.44;
    b.face(0x696b51,point(p,0,-.32),point(p,q*(4.999-2.044),-.32),
      point(p,q*(4.999+spread-2.044),-p.y-.124),point(p,0,-p.y-.124));
  }
  for(const s of signs){
    const x=s*GAUGE/2;
    b.strip(a,c,x-.046,0,x+.046,0,main?0xb7bab6:0x9e9d8e);
    if(span===2)continue;
    for(const q of signs){
      b.strip(a,c,x+q*.044,-.001,x+q*.022,-.195,0x644d3e);
    }
  }
}

const CELL=432;
function sectors(paths,platforms){
  const cells=new Map();
  const key=(i,j)=>i+j*256;
  const cell=(x,z)=>{
    const i=floor(x/CELL),j=floor(z/CELL),k=key(i,j);
    if(!cells.has(k))cells.set(k,{
      x:(i+.5)*CELL,z:(j+.5)*CELL,tracks:[],wires:[],posts:[],props:[],walks:[],platforms:[]
    });
    return cells.get(k);
  };
  // Find a spare strip next to an outside track. Pull the masts beyond
  // sidings and keep them off the passenger platforms and road crossings.
  function nearby(p){
    // A track may be assigned to a different cell by its midpoint.
    const local=[];
    for(let i=floor((p.x-98)/CELL);i<=floor((p.x+98)/CELL);i++){
      for(let j=floor((p.z-98)/CELL);j<=floor((p.z+98)/CELL);j++){
        const c=cells.get(key(i,j));
        if(!c)continue;
        for(const row of c.tracks){
          const [a,b]=row;
          if(abs((a.x+b.x)*.5-p.x)<96&&abs((a.z+b.z)*.5-p.z)<96)local.push(row);
        }
      }
    }
    return local;
  }
  function gap(local,p,v,clear=2.1,step=.39,count=48){
    for(let i=0;i<count;i++){
      const [x,,z]=point(p,v);
      let ok=true;
      for(const [a,b] of local){
        if(projection(a,b,x,z).d2<clear*clear){ok=false;break}
      }
      if(ok)return v;
      v+=Math.sign(v)*step;
    }
    return null;
  }
  function support(path,p){
    const yard=p.x> -1500&&p.x< -810||p.x>4150&&p.x<5115;
    if(yard&&path.side<0)return;
    const local=nearby(p);
    if(!yard){
      const offset=gap(local,p,path.side*3.13);
      if(offset!==null)cell(p.x,p.z).posts.push([p,offset]);
      return;
    }
    // A common portal suspends the contact lines across a station throat.
    // Intersect a perpendicular plane with every electrified track.
    const wires=[0];
    for(const [a,b,flags] of local){
      if(!(flags&ELECTRIC))continue;
      const u=(a.x-p.x)*p.dx+(a.z-p.z)*p.dz,v=(b.x-p.x)*p.dx+(b.z-p.z)*p.dz;
      if(u*v>0||abs(u-v)<.01)continue;
      const t=u/(u-v),offset=(mix(a.z,b.z,t)-p.z)*p.dx-(mix(a.x,b.x,t)-p.x)*p.dz;
      if(abs(offset)<30&&!wires.some(k=>abs(k-offset)<1))wires.push(offset);
    }
    const l=gap(local,p,min(...wires)-2.94),r=gap(local,p,max(...wires)+2.94);
    if(l!==null&&r!==null)cell(p.x,p.z).posts.push([p,l,r,wires]);
  }
  for(const path of paths){
    const {nodes,flags,spans}=path;
    for(let i=1;i<nodes.length;i++){
      const a=nodes[i-1],b=nodes[i],n=ceil((b.s-a.s)/84);
      const [first,last,kind=0]=spans.find(([u,v])=>i>u&&i<=v)||[];
      let p=a;
      for(let j=1;j<=n;j++){
        const q=j===n?b:sample(path,mix(a.s,b.s,j/n));
        const ends=(first===i-1&&j===1?1:0)|(last===i&&j===n?2:0);
        const seg=[p,q,flags,kind,ends];
        if(path.side&&path.east&&i===1&&j===1)seg.push({p,side:path.side});
        if(path.side&&!path.east&&i===nodes.length-1&&j===n)seg.push({p:q,side:path.side});
        cell((p.x+q.x)/2,(p.z+q.z)/2).tracks.push(seg);
        p=q;
      }
    }
  }
  for(const path of paths)if(path.flags&ELECTRIC){
    const main=path.flags&MAIN,interval=main?57:61;
    const steps=max(1,round(path.length/interval));
    let prev=0;
    for(let i=0;i<=steps;i++){
      let station=path.length*i/steps;
      // Keep the central entrance and hanging station sign unobstructed.
      if(main&&!path.east){
        const q=sample(path,station);
        const u=(q.x-rails.station[0])*.93249677+(q.z-rails.station[1])*.36117832;
        if(abs(u)<29)station+=21*max(0,1-abs(u)/29);
      }
      // Do not put an upright in the carriageway or on a bridge opening.
      for(const [u,v] of path.spans){
        const {nodes}=path;
        if(station>nodes[u].s-2&&station<nodes[v].s+2&&i>0&&i<steps)
          station=min(path.length-1,nodes[v].s+3);
      }
      const p=sample(path,station);
      const join=main&&((!i&&path.east)||(i===steps&&!path.east));
      if(main&&!join)support(path,p);
      if(i){
        const count=max(1,ceil((station-prev)/8));
        let a=sample(path,prev);
        for(let j=1;j<=count;j++){
          const b=j===count?p:sample(path,mix(prev,station,j/count));
          const lift=t=>6.983-2.67*t*(1-t);
          cell(a.x,a.z).wires.push([a,b,lift((j-1)/count),lift(j/count),j<count]);
          a=b;
        }
      }
      prev=station;
    }
  }
  for(const [type,rows] of [['switch',rails.switches],['buffer',rails.buffers],['lamp',rails.signals]]){
    for(const [X,Z,dir] of rows){
      const x=X*.01,z=Z*.01;
      let closest=null,d2=4;
      for(const path of paths){
        if(x<path.x0-2||x>path.x1+2||z<path.z0-2||z>path.z1+2)continue;
        const q=nearest(path,x,z);
        if(q.d2<d2){closest=q;d2=q.d2}
      }
      if(!closest)continue;
      let offset=0;
      if(type!=='buffer'){
        const small=type==='switch',local=nearby(closest);
        const start=(dir||1)*(small?1.914:2.37);
        offset=gap(local,closest,start,1.936,.18,small?5:18);
        if(offset===null)offset=gap(local,closest,-start,1.936,.18,small?5:18);
        if(offset===null)continue;
      }
      cell(x,z).props.push([type,closest,dir||1,offset]);
    }
  }
  for(const line of platforms){
    const p=sample(line,line.length*.5);
    cell(p.x,p.z).platforms.push(line);
  }
  for(const raw of rails.walks){
    const walk=lineData(raw,2,.306),p=sample(walk,walk.length*.5);
    cell(p.x,p.z).walks.push(walk);
  }
  return [...cells.values()].filter(c=>c.tracks.length||c.wires.length||c.props.length||c.posts.length||c.platforms.length||c.walks.length);
}
function railPole(b,p,offset,right,wires){
  const hardware=0x665549,base=-p.y-.036;
  if(wires){
    for(const v of [offset,right]){
      b.beam(point(p,v,base),point(p,v,8.48),.269,steel);
      b.beam(point(p,v,base),point(p,v,.22),.537,concrete);
      b.beam(point(p,v,6.31),point(p,v+(v<0?2.36:-2.36),7.732),.109,steel);
    }
    for(const h of [7.71,8.397])b.beam(point(p,offset-.31,h),point(p,right+.31,h),.143,steel);
    const n=ceil((right-offset)/1.31);
    for(let i=0;i<n;i++){
      const a=mix(offset,right,i/n),c=mix(offset,right,(i+1)/n);
      b.beam(point(p,a,i%2?7.71:8.397),point(p,c,i%2?8.397:7.71),.079,zinc);
    }
    for(const v of wires){
      b.beam(point(p,v,5.641),point(p,v,7.731),.058,steel);
      b.beam(point(p,v,7.169),point(p,v,7.564),.135,hardware);
      b.beam(point(p,v-.396,5.643),point(p,v+.396,5.643),.063,zinc);
    }
    return;
  }
  const a=point(p,offset,base),k=point(p,offset,7.53);
  b.beam(a,k,.196,steel);
  b.beam(a,point(p,offset,.21),.385,concrete);
  b.beam(point(p,offset,6.91),point(p,-.31*Math.sign(offset),6.98),.095,zinc);
  b.beam(point(p,offset,5.87),point(p,.14,6.966),.069,iron);
  b.beam(point(p,offset,5.716),point(p,0,5.657),.068,zinc);
  b.beam(point(p,0,5.609),point(p,0,6.985),.05,steel);
  for(const h of [6.9,5.7])b.beam(point(p,offset*.94,h),point(p,offset*.82,h),.141,hardware);
}
function railwayProp(b,kind,p,dir,v){
  if(kind==='buffer'){
    for(const s of signs){
      const v=.7175*s;
      b.beam(point(p,v),point(p,v,1.02),.154,iron);
      b.beam(point(p,v,.95),along(p,1.46,v),.163,iron);
    }
    b.beam(point(p,-1.23,.99),point(p,1.23,.99),.258,0x96422e);
  }else if(kind==='switch'){
    b.beam(along(p,-.271,v,-.08),along(p,.271,v,-.08),.298,0x575955,.397);
    b.beam(along(p,-.269,v,.09),along(p,.269,v,.09),.06,ochre,.394);
  }else{
    b.beam(point(p,v,-p.y),point(p,v,4.14),.143,steel);
    b.beam(point(p,v,3.8),point(p,v,5.35),.444,graphite,.35);
    for(let k=0;k<4;k++){
      const y=4+k*.382;
      const a=along(p,-.2*dir,v,y),end=along(p,-.318*dir,v,y);
      b.beam(a,end,.184,[0x342b1a,0x371916,0x142824,0x31271b][k]);
      b.beam(along(p,-.18*dir,v,y+.13),along(p,-.414*dir,v,y+.13),.04,iron,.284);
    }
    for(let k=0;k<3;k++)b.beam(point(p,v,.5+.74*k),point(p,v,.82+.74*k),.155,cream);
  }
}
function lowPlatform(batch,b,line,walk=false){
  const w=walk?.921:.451;
  const {nodes}=line;
  for(let i=1;i<nodes.length;i++){
    const a=nodes[i-1],c=nodes[i];
    batch.strip(a,c,-w,0,w,0,walk?0x9b9d93:0xb8b5a8);
    for(const q of signs){
      batch.strip(a,c,q*w,-.016,q*w,walk?-.114:-.28,0x737265);
      if(!walk)batch.strip(a,c,q*(w-.094),.009,q*w,.009,0xe3bd52);
    }
  }
  if(walk)return;
  for(let s=1.96;s<line.length;s+=1.96){
    const p=sample(line,s);
    b.face(0x918b7f,[along(p,.012,w,.005),along(p,.012,-w,.005),along(p,-.012,-w,.005),along(p,-.012,w,.005)]);
  }
}
function sectorMesh(cell,trackMat,steelMat){
  const root=new T.Group();
  const batch=new TrackBatch(),props=workshop(false,{base:0,material:steelMat});
  for(const part of cell.tracks)track(batch,...part);
  for(const [p,q,y,h,drop] of cell.wires){
    batch.wire(p,q,5.637,5.637,.031,iron);
    batch.wire(p,q,y,h,.025,steel);
    if(drop)batch.face(steel,along(q,-.014,0,5.637),along(q,.014,0,5.637),
      along(q,.014,0,h),along(q,-.014,0,h));
  }
  for(const row of cell.posts)railPole(props,...row);
  for(const row of cell.props)railwayProp(props,...row);
  for(const line of cell.platforms)lowPlatform(batch,props,line);
  for(const line of cell.walks)lowPlatform(batch,props,line,true);
  root.add(batch.mesh(trackMat),props.finish('Trakčné vedenie a výhybky'));
  return root;
}

// The station stands at its surveyed centroid. In local space east is
// +X down the tracks, passengers approach from -Z, platforms are at +Z.
function stationName(b,x,y,z,side,scale=1){
  const white=0xf1f0df;
  b.coat(skin.paint);
  b.box(x,y,z,2.41*scale,.82*scale,.065,0x183f69);
  const mark=(u,v)=>[x+side*u*scale,y+v*scale,z+side*.046];
  function lettering(strokes){
    for(const line of strokes){
      for(let i=2;i<line.length;i+=2){
        const a=line[i-2],v=line[i-1],c=line[i],w=line[i+1];
        const d=.037/hypot(c-a,w-v),h=d*(c-a),k=d*(w-v);
        b.face(white,[mark(a-k-h*.4,v+h-k*.4),mark(a+k-h*.4,v-h-k*.4),
                      mark(c+k+h*.4,w-h+k*.4),mark(c-k+h*.4,w+h+k*.4)]);
      }
    }
  }
  lettering([[-.614,.114,-.71,.19,-.878,.19,-.962,.121,-.95,.019,-.69,-.042,-.627,-.127,-.66,-.222,-.868,-.25,-.966,-.18],
    [-.89,.322,-.806,.264,-.715,.322],[.103,.195,.103,-.24,.39,-.24],[.278,.206,.232,.087]]);
  for(const u of [-.307,.724])lettering([[u-.194,-.25,u-.017,.19,u+.017,.19,u+.195,-.25],
    [u-.121,-.094,u+.121,-.094]]);
}
function stationWindow(b,x,y,z,w,h,side,columns,ornament=false){
  const face=z+side*.039;
  b.coat(skin.plaster);
  b.box(x,y,face,w+.19,h+.189,.125,0xe3e1cf);
  b.box(x,y,face+side*.076,w,h,.032,b.glass(.64));
  b.box(x,y-h*.5-.108,face,w+.314,.122,.28,0xadaea0);
  b.coat(skin.paint);
  for(let i=1;i<columns;i++)b.box(x+w*(i/columns-.5),y,face+side*.107,.069,h+.062,.073,cream);
  b.box(x,y+h*(ornament?.24:.05),face+side*.107,w+.045,.079,.077,cream);
  if(ornament){
    const Y=y+h*.5+.18,Z=face+side*.097;
    for(const q of signs)b.beam([x,Y+.181,Z],[x+q*(w*.5+.18),Y,Z],.221,0x5f798e,.17);
    b.box(x,Y-.05,Z,w+.35,.155,.16,0x6a8292);
  }
}
function gable(b,a,c,z,depth,base,h,sideGable=false){
  b.coat(skin.tiles);
  const tile=0xa8583c;
  for(const q of signs){
    const u=z+q*(depth*.5+.33);
    b.face(tile,[[a-.33,base,u],[c+.33,base,u],[c+.33,h,z],[a-.33,h,z]]);
    b.beam([a-.38,base-.035,u],[c+.38,base-.035,u],.17,0x796059);
  }
  b.beam([a-.36,h,z],[c+.36,h,z],.137,0x97472e);
  for(const u of [a,c]){
    b.coat(skin.plaster);
    b.face(0xc8d6cf,[[u,base-.08,z-depth*.5],[u,h-.092,z],[u,base-.08,z+depth*.5]]);
    if(sideGable){
      for(const q of signs){
        b.box(u,base+.58,z+q*.87,.104,1.12,.719,0xdddcca);
        b.box(u+(u===a?-.08:.08),base+.58,z+q*.87,.031,.96,.584,b.glass(.4));
      }
    }
  }
}
function barrel(b,a,c,z,depth,wall,arch,open=false){
  const width=c-a,mid=(a+c)*.5;
  if(!open){
    b.coat(skin.plaster);
    b.box(mid,wall*.5,z,width,wall,depth,0xa9bbc0);
    b.box(mid,.434,z,width+.13,.7,depth+.13,0x868474);
    for(const q of signs){
      const edge=z+q*depth*.5;
      for(let i=0;i<2;i++){
        const X=mid+(i-.5)*width*.5;
        stationWindow(b,X,2.35,edge,3.54,1.746,q,3);
      }
      for(let j=0;j<3;j++)b.box(a+.099+j*(width-.198)/2,wall*.5,edge,.24,wall,.29,0x677e91);
    }
  }else{
    for(const u of [a+.24,c-.24])for(const q of signs){
      b.drum(u,0,z+q*(depth/2-.16),.084,wall,.072,0x6d8d85,7);
    }
  }
  b.coat(skin.sheet);
  const R=depth*.5+.25;
  for(let j=0;j<16;j++){
    const path=(x,t)=>[x,wall+arch*(1-t*t),z+R*t];
    const v=j/8-1,w=(j+1)/8-1;
    b.face(0x687782,[path(a-.114,v),path(c+.114,v),path(c+.114,w),path(a-.114,w)]);
    for(const u of [a,c]){
      b.beam(path(u,v),path(u,w),.095,zinc);
      if(!open)b.face(0x8eabb7,[[u,wall-.07,z+R*v],path(u,v),path(u,w),[u,wall-.07,z+R*w]]);
    }
  }
}
function stationModel(material){
  const [x,z,height]=rails.station,b=workshop(true,material);
  const yaw=-atan2(.36117832,.93249677),c=cos(yaw),s=sin(yaw);
  const outline=[];
  for(let i=0;i<rails.outline.length;i+=2){
    const a=rails.outline[i]*.1-x,d=rails.outline[i+1]*.1-z;
    outline.push(new T.Vector2(c*a-s*d,s*a+c*d));
  }
  b.coat(skin.concrete);
  for(const indices of T.ShapeUtils.triangulateShape(outline,[])){
    b.face(0x8e8d80,indices.map(i=>[outline[i].x,.191,outline[i].y]));
  }
  for(let i=0;i<outline.length;i++){
    const p=outline[i],q=outline[(i+1)%outline.length];
    b.face(0x797969,[[p.x,0,p.y],[q.x,0,q.y],[q.x,.19,q.y],[p.x,.19,p.y]]);
  }
  barrel(b,-38.06,-34.42,.16,8.1,3.44,1.17,true);
  barrel(b,-34.4,-18.54,.6,9.79,4.52,1.379);
  barrel(b,15.71,30.96,1.02,10.43,4.51,1.39);
  barrel(b,31,37.46,.65,9.17,3.45,1.12,true);
  b.coat(skin.plaster);
  const core=0xc8d9d4,detail=0x657d8d,slate=0x8299ab;
  b.box(-5.71,4.33,-.699,15.35,8.66,11.948,core);
  b.box(-4.071,4.45,-.74,6.795,8.90,13.21,0xd4e1d9);
  for(const [a,d] of [[-18.54,-13.37],[1.967,15.7]]){
    const p=(a+d)*.5;
    b.box(p,2.23,-.52,d-a,4.46,11.681,0xb7ccd0);
    gable(b,a,d,-.52,11.681,4.46,6.83);
    for(const side of signs){
      const y=-.52+side*5.841;
      for(let j=0;j<(d-a>6?4:1);j++){
        stationWindow(b,d-a>6?a+1.73+3.44*j:p,2.37,y,1.56,2,side,2);
      }
    }
  }
  gable(b,-13.368,1.97,-.699,11.948,8.66,height,true);
  for(const side of signs){
    const Z=-.74+side*6.605;
    b.coat(skin.plaster);
    b.face(core,[[-7.46,8.864,Z],[-4.071,height-.127,Z],[-.673,8.864,Z]]);
    for(const dir of signs){
      const x=-4.071+dir*3.686;
      b.coat(skin.tiles);
      b.face(0xa34b35,[[x,8.86,Z+side*.265],[-4.071,height,Z+side*.265],[-4.071,height,-.69],[x,8.86,-.69]]);
      b.beam([x,8.86,Z+side*.287],[-4.071,height,Z+side*.287],.136,0x673c30);
    }
    const front=-.699+side*5.975;
    for(const X of [-13.134,-7.41,-.712,1.76]){
      const v=X> -8&&X<0?Z:front;
      b.box(X,4.34,v,.285,8.68,.243,slate);
      b.box(X,8.483,v,.437,.243,.35,detail);
      b.box(X,.48,v,.463,.96,.38,0x747c7c);
    }
    for(const X of [-11.195,-9.455,-5.27,-2.899,.683]){
      const v=X> -8&&X<0?Z:front;
      stationWindow(b,X,6.51,v,1.011,1.959,side,1,true);
      if(v===Z)continue;
      stationWindow(b,X,2.17,v,1.014,2.174,side,1,true);
    }
    for(const dir of signs){
      const X=-4.071+dir*.728;
      b.box(X,1.68,Z+side*.061,1.44,2.937,.157,detail);
      b.box(X,2.055,Z+side*.152,1.23,1.802,.061,b.glass(.84));
      b.box(X-dir*.39,1.38,Z+side*.207,.063,.389,.072,zinc);
    }
    if(side<0){
      b.box(-4.071,3.573,Z-side*.15,5.08,.285,1.31,slate);
      stationName(b,-4.071,4.427,Z+side*.181,side,1.33);
    }
  }
  b.coat(skin.concrete);
  b.box(-1.32,.174,7.63,98,.349,4.73,0xa9a89a);
  b.box(-1.32,.316,10.011,98,.106,.235,cream);
  b.box(-6.48,10.94,-1.69,.75,1.581,.71,0xd3c6a9);
  b.box(-6.48,11.761,-1.69,.915,.137,.865,0x7d776d);
  b.coat(skin.sheet);
  b.face(0x797d74,[[-18.61,4.384,5.25],[15.65,4.384,5.25],[15.65,3.755,9.51],[-18.61,3.755,9.51]]);
  b.beam([-18.62,3.682,9.535],[15.65,3.682,9.535],.147,zinc);
  for(let i=0;i<=7;i++){
    const u=-18.51+4.86*i;
    b.beam([u,.318,9.22],[u,3.791,9.22],.101,0x53766b);
    b.beam([u,3.11,9.22],[u,4.133,6.81],.084,0x456456);
    b.beam([u,4.373,5.215],[u,3.74,9.5],.131,0x69736e);
    if(i<7)b.box(u+2.42,3.784,8.168,1.47,.085,.173,b.light());
  }
  stationName(b,-4.15,3.92,9.62,1,.97);
  stationName(b,-29.85,3.76,5.591,1,.84);
  for(const u of [-12.17,3.02,9.35]){
    b.coat(skin.timber);
    for(let i=0;i<4;i++)b.box(u,.804,6.441+i*.131,2.68,.066,.117,0x806444);
    for(let i=0;i<3;i++)b.box(u,.95+i*.132,6.408,2.68,.116,.061,0x79603e);
    for(const d of signs)b.box(u+d*.972,.588,6.71,.122,.463,.38,iron);
  }
  const station=b.finish('Šaľa · výpravná budova');
  station.position.set(x,0,z);
  station.rotation.y=yaw;
  return station;
}

// Class 671. The 26.4 m cars are positioned by pairs of bogie pivots,
// independently of one another, including vertical transitions at bridges.
const carPitch=26.4,bogieOffset=9.5,carmine=0xc42c29,porcelain=0xe6e7e2;
function trainSurface(night){
  const mat=new T.MeshStandardMaterial({roughness:.52,metalness:.13,vertexColors:true,side:T.DoubleSide});
  mat.customProgramCacheKey=()=> 'sala-rail-coach-1';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.railNight=night;
    shader.vertexShader='attribute vec2 clnSurface; varying float railPane;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nrailPane=clnSurface.x;');
    shader.fragmentShader='varying float railPane; uniform float railNight;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
      if(railPane==11.)diffuseColor.rgb=mix(vec3(.029,.049,.061),diffuseColor.rgb,railNight);
      if(railPane==15.)diffuseColor.rgb*=1.24;`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      if(railPane==11.)totalEmissiveRadiance+=diffuseColor.rgb*.72*railNight;
      if(railPane==12.)totalEmissiveRadiance+=diffuseColor.rgb*(1.12+railNight*1.6);`);
  };
  return {material:mat,base:0};
}
function disc(b,c,r,d,axis,tone,n=12){
  const ring=s=>{
    const row=[];
    for(let i=0;i<n;i++){
      const a=i*PI*2/n,u=r*cos(a),v=r*sin(a);
      row.push(axis==='z'?[c[0]+u,c[1]+v,c[2]+s]:[c[0]+s,c[1]+u,c[2]+v]);
    }
    return row;
  };
  b.extrude(tone,ring(-d/2),ring(d/2));
}
function bogie(surface){
  const b=workshop(false,surface);
  b.box(0,.633,0,3.664,.322,1.31,0x353837);
  for(const s of signs){
    b.box(0,.514,s*.951,3.078,.207,.174,0x57534c);
    b.box(0,.777,s*1.037,1.028,.193,.195,iron);
    for(const k of signs){
      const x=1.3*k;
      disc(b,[x,.423,s*GAUGE/2],.423,.141,'z',0x2d302f);
      disc(b,[x,.423,s*.793],.313,.066,'z',0x4e5251);
      disc(b,[x,.423,s*1.048],.175,.189,'z',0x777572,8);
      b.box(x,.674,s*1.105,.368,.176,.144,0x706b5e);
      b.beam([s*.311,.405,.944*k],[s*.671,.849,.95*k],.091,0x897d6d);
    }
    b.box(s*1.3,.424,0,.151,.145,1.97,iron);
  }
  return b.finish('Podvozok');
}
function frontCab(b,back,body){
  // The slope of the cab nose is separate from the shallow curved crown.
  const profile=[[.46,12.702,1.19],[1.13,12.86,1.361],[1.426,12.933,1.379],
    [1.971,12.979,1.38],[2.596,12.97,1.38],[3.29,12.896,1.35],
    [3.901,12.69,1.26],[4.219,12.54,1.176],[4.515,12.29,.89],[4.635,12.071,.614]];
  // Use the union of both cross-sections as the seam. This keeps the
  // curved roof shoulders closed when viewed from above or from the side.
  const contour=(rows,y,i)=>{
    const hi=rows.findIndex(k=>k[0]>=y);
    if(hi<=0)return rows[hi<0?rows.length-1:0][i];
    const a=rows[hi-1],b=rows[hi];
    return mix(a[i],b[i],(y-a[0])/(b[0]-a[0]));
  };
  const ys=[...new Set([...profile,...body].map(row=>row[0]))].sort((a,b)=>a-b);
  for(let i=1;i<ys.length;i++){
    const a=ys[i-1],c=ys[i];
    const u=contour(profile,a,1),v=contour(profile,c,1),d=contour(profile,a,2),e=contour(profile,c,2);
    const V=(x,y,z)=>[x,y,z];
    const tone=c<1.4?0x495151:c>1.971&&c<=3.29?0x182b36:c>4.219?porcelain:carmine;
    const rx=d*.775,ry=e*.775;
    b.face(tone,[[u,a,-rx],[u,a,rx],[v,c,ry],[v,c,-ry]]);
    for(const q of signs){
      b.face(c<1.4?0x495151:porcelain,[V(u,a,q*rx),V(u-.176,a,q*d),V(v-.176,c,q*e),V(v,c,q*ry)]);
      const A=contour(body,a,1),B=contour(body,c,1);
      b.face(c<1.4?0x505656:porcelain,[V(10.47,a,q*A),V(u-.176,a,q*d),V(v-.176,c,q*e),V(10.47,c,q*B)]);
    }
  }
  for(const q of signs){
    const Z=q*1.419;
    b.face(0x182a32,[[11.01,2.088,Z],[12.213,2.088,q*1.393],[12.139,3.139,q*1.387],[11.01,3.139,Z]]);
    b.box(11.624,2.592,Z,.037,1.027,.023,steel);
    b.beam([12.997,2.024,-.729*q],[13.002,2.172,.092*q],.037,graphite);
    b.box(12.86,.932,.966*q,.238,.347,.483,0x484a48);
    b.box(12.731,.303,.59*q,.229,.173,1.179,ochre);
    for(const k of [0,1]){
      const x=k?12.915:12.98,z=q*(k?1.193:.911),y=1.537;
      disc(b,[x,y,z],.16,.093,'x',graphite);
      if((back&&k)||(!back&&!k))b.coat(12);
      disc(b,[x+.06,y,z],.105,.045,'x',k?0xe83222:cream);
      b.coat(0);
    }
  }
  disc(b,[12.815,3.676,0],.227,.133,'x',0x842c22);
  if(!back)b.coat(12);
  disc(b,[12.897,3.676,0],.155,.054,'x',back?0x383937:0xfffae9);
  b.coat(0);
  b.box(12.915,.871,0,.343,.285,.47,graphite);
  b.box(13.137,.903,0,.115,.294,.512,steel);
  b.box(12.945,3.238,0,.036,.16,1.044,0x272d28);
}
function passengerWindows(b,side,n,x0,x1,upper){
  const gap=(x1-x0)/n;
  const from=upper?3.207:1.101,h=upper?.87:.863;
  const vertex=(x,y,z)=>[x,y,side*(1.41-max(0,y-3.134)*.195+z)];
  for(let i=0;i<n;i++){
    const x=x0+(i+.5)*gap;
    for(const frame of [true,false]){
      const w=gap*.5-(frame?.062:.124),a=from+(frame?0:.05),d=from+h-(frame?0:.05);
      const k=frame?.018:.025;
      const flared=upper?.118:0;
      b.face(frame?0x192325:b.glass(.72),[vertex(x-w,a,k),vertex(x+w,a,k),
        vertex(x+w-flared,d,k),vertex(x-w-flared,d,k)]);
    }
  }
}
function slidingDoors(b,side,positions){
  for(const x of positions){
    b.box(x,1.685,side*1.408,1.661,2.307,.043,0x192125);
    b.box(x,.538,side*1.417,1.653,.063,.071,ochre);
    b.box(x,1.551,side*1.435,1.281,1.85,.017,0x3e4543);
  }
  for(const leaf of signs)b.moving('Dvere',null,()=>{
    b.coat(0);
    for(const x of positions){
      const u=x+leaf*.399;
      b.box(u,1.696,side*1.454,.784,2.261,.044,carmine);
      b.box(u,2.037,side*1.486,.382,1.159,.027,0x18303b);
      b.box(u-leaf*.166,1.776,side*1.503,.059,.087,.013,ochre);
      b.box(u,.581,side*1.481,.783,.047,.021,ochre);
    }
  },(node,opening)=>{
    const amount=max(0,opening*side);
    node.position.x=leaf*.809*amount;node.position.z=side*min(.058,amount*.31);
  });
}
function pantograph(b){
  b.moving('Zberač',[-9.5,4.633,0],()=>{
    for(const q of signs){
      b.box(-9.5,4.689,q*.64,2.168,.112,.131,iron);
      b.beam([-10.322,4.718,q*.41],[-9.236,5.184,q*.38],.063,0x803022);
      b.beam([-9.236,5.184,q*.38],[-10.15,5.569,q*.326],.056,0xa53423);
      b.beam([-10.15,5.568,q*.316],[-10.153,5.599,q*.794],.059,graphite);
    }
    b.box(-10.14,5.617,0,.183,.043,1.702,0x414341);
  },()=>{});
}
function carriage(type,surface){
  const b=workshop(true,surface);
  const mid=type===1,motor=type===0;
  const l=-12.756,r=mid?12.756:10.47;
  const profile=[[.868,1.367,0x6a6e6e],[.975,1.41,porcelain],[1.011,1.41,porcelain],
    [2.043,1.41,carmine],[3.134,1.41,porcelain],[4.169,1.208,carmine],
    [4.261,1.185,porcelain],[4.477,1.021,porcelain],[4.596,.814,porcelain],[4.635,.647,zinc]];
  for(const side of signs){
    for(let i=1;i<profile.length;i++){
      const [a,A]=profile[i-1],[c,C,col]=profile[i];
      b.face(col,[[l,a,side*A],[r,a,side*A],[r,c,side*C],[l,c,side*C]]);
    }
    b.box(-.144,.636,side*1.143,15.542,.516,.373,0x696e6f);
    if(!mid){
      b.face(porcelain,[[10.462,1.003,side*1.421],[9.264,1.003,side*1.421],
        [8.942,3.245,side*1.409],[10.477,3.611,side*1.337]]);
      b.box(9.78,1.754,side*1.427,.054,1.684,.035,0x6d6c6d);
    }
    const nx=motor?5:mid?8:7;
    passengerWindows(b,side,nx,motor?-3.47:-5.85,motor?3.86:5.86,false);
    passengerWindows(b,side,motor?6:9,motor?-5.668:-7.68,motor?5.125:7.373,true);
    const doors=motor?[5.364]:[-6.913,6.913];
    slidingDoors(b,side,doors);
    for(const x of mid?[-10.962,-9.365,9.365,10.962]:[-10.661,-8.712]){
      b.box(x,2.575,side*1.418,motor?.483:1.087,.79,.023,0x1d3039);
    }
    if(motor)for(let k=0;k<8;k++)b.box(-9.85,3.405+.071*k,side*(1.374-.0138*k),2.29,.028,.041,0x813a32);
  }
  b.face(zinc,[[l,4.635,-.647],[r,4.635,-.647],[r,4.635,.647],[l,4.635,.647]]);
  b.box(-.11,.743,0,15.694,.46,2.071,0x4d5658);
  for(const q of signs)b.box(q*10.21,.887,0,4.87,.28,2.352,iron);
  for(const q of mid?signs:[-1]){
    b.box(q*12.756,2.627,0,.058,3.572,2.422,0xbdc1bb);
    b.box(q*12.982,2.472,0,.451,2.676,1.66,0x354041);
    for(let i=0;i<5;i++)b.box(q*(12.791+i*.089),2.471,0,.049,2.74,1.737,0x464e4e);
  }
  for(const x of mid?[-9,9]:[8.38]){
    b.box(x,4.656,0,2.82,.044,1.23,0x687075);
    for(let k=0;k<14;k++)b.box(x-1.29+.194*k,4.688,0,.066,.035,1.11,iron);
  }
  if(!mid){
    frontCab(b,type===2,profile);
    b.face(porcelain,[[10.47,4.635,-.647],[10.47,4.635,.647],[11.895,4.635,.614],
      [12.071,4.635,.47585],[12.071,4.635,-.47585],[11.895,4.635,-.614]]);
  }
  if(motor)pantograph(b);
  return b.finish(['Elektrický vozeň 671','Vložený vozeň 071','Riadiaci vozeň 971'][type]);
}

// Kinematic game motion, deliberately independent of real departure times.
// Brake on the approach, stop at each mapped stop position, then accelerate.
function movement(route){
  const sections=[];
  const {side,length}=route;
  const stops=route.halts.map(({s,platform})=>({to:side===1?s:length-s,platform}))
    .sort((a,b)=>a.to-b.to);
  let start=0,from=0;
  for(const {to,platform} of [...stops,{to:length,platform:0}]){
    const a=.694,b=.839,d=to-from;
    const speed=min(31.3,sqrt(2*d/(1/a+1/b)));
    const brake=speed/b,ramp=speed/a,cruise=max(0,d/speed-(ramp+brake)*.5);
    const moving=ramp+cruise+brake,rest=platform?23:0;
    sections.push({start,from,to,a,b,speed,ramp,brake,cruise,moving,rest,platform});
    start+=moving+rest;from=to;
  }
  function position(time){
    const q=sections.find(v=>time<v.start+v.moving+v.rest)??sections.at(-1);
    const t=max(0,time-q.start),remaining=q.moving-t;
    let s=q.to,speed=0,doors=0;
    if(t<q.ramp){speed=q.a*t;s=q.from+.5*speed*t}
    else if(remaining>q.brake){speed=q.speed;s=q.from+q.speed*(t-q.ramp*.5)}
    else if(remaining>0){speed=q.b*remaining;s=q.to-.5*speed*remaining}
    else if(q.rest){
      doors=q.platform*ease(limit((min(-remaining,q.rest+remaining)-1.21)/1.52));
    }
    return {s:side===1?s:length-s,speed,doors};
  }
  function timeAt(s){
    let a=0,b=start;
    for(let i=0;i<30;i++){
      const m=(a+b)*.5;
      if((position(m).s-s)*side<0)a=m;else b=m;
    }
    return (a+b)*.5;
  }
  return {route,duration:start,position,timeAt};
}
function align(node,back,front){
  const dx=front.x-back.x,dz=front.z-back.z;
  node.position.set((front.x+back.x)/2,(front.y+back.y)/2,(front.z+back.z)/2);
  node.rotation.set(0,-atan2(dz,dx),atan2(front.y-back.y,hypot(dx,dz)),'YXZ');
}
function rollingStock(paint){
  const root=new T.Group();
  root.name='Poschodová elektrická jednotka 671';
  const base=bogie(paint);
  const cars=[0,1,2].map(i=>{
    const body=carriage(i,paint),axles=[i?base.clone():base,base.clone()];
    const collector=body.getObjectByName('Zberač');
    root.add(body,...axles);
    return {body,axles,collector};
  });
  function place(route,{s,doors},detail){
    const {at,side}=route;
    for(const [index,{body,axles,collector}] of cars.entries()){
      const center=s+(1-index)*side*carPitch,front=side*(index===2?-1:1);
      const a=center-front*bogieOffset,b=center+front*bogieOffset;
      align(body,at(a),at(b));
      body.userData.tick?.(index===2?-doors:doors);
      for(const [i,t] of [a,b].entries()){
        axles[i].visible=detail;
        if(detail)align(axles[i],at(t-1.3*front),at(t+1.3*front));
      }
      if(collector){
        const c=body.rotation.z;
        const roof=body.position.y-10.14*sin(c)+4.633*cos(c);
        const wire=at(center-10.14*front).y+5.637;
        collector.scale.y=limit((wire-roof)/(1.004*cos(c)),.55,1.42);
      }
    }
  }
  return {root,place};
}
function crossing(row,material){
  const [x,z,dx,dz,spacing,width]=row;
  const b=workshop(false,material);
  for(const q of signs){
    const u=q*spacing,v=-q*(width+.78);
    b.box(u,.631,v,.47,1.262,.478,0x596562);
    b.box(u,.848,v,.479,.52,.495,0xaf2621);
    b.box(u,2.035,v,.134,2.477,.121,zinc);
    b.box(u+.129*q,2.275,v,.096,.706,.95,cream);
    b.box(u+.197*q,2.275,v,.082,.644,.893,graphite);
    for(const dir of signs){
      const U=u+.121*q;
      b.beam([U,2.841,v-.594*dir],[U,3.54,v+.594*dir],.121,red);
      b.beam([U+.031*q,2.949,v-.407*dir],[U+.031*q,3.432,v+.407*dir],.123,cream);
      disc(b,[u+.26*q,2.408,v+dir*.201],.119,.043,'x',0x5b1715,8);
      b.moving('Výstraha',[u+.307*q,2.408,v+dir*.201],()=>{
        b.coat(12);
        disc(b,[u+.307*q,2.408,v+dir*.201],.096,.018,'x',0xe92c20,8);
        b.coat(0);
      },(node,{warn,t})=>{node.visible=warn&&((t*2.85|0)%2===(dir===1?1:0))});
    }
    disc(b,[u+.26*q,2.117,v],.089,.061,'x',zinc,8);
    b.moving('Závora',[u,1.029,v],()=>{
      const count=11,pitch=(width+.754)/count;
      for(let j=0;j<count;j++){
        b.box(u,1.029,v+q*(j+.5)*pitch,.102,.127,pitch,j%2?red:cream);
      }
    },(node,{closed})=>{node.rotation.x=-q*(1-closed)*PI*.466});
  }
  const group=b.finish('Železničné priecestie');
  group.userData.tick({warn:false,closed:0,t:0});
  group.position.set(x,0,z);group.rotation.y=-atan2(dz,dx);
  return group;
}
function lines(){
  const paths=rails.paths.map(([flags,points,spans])=>{
    const l=lineData(points),xs=l.nodes.map(p=>p.x),zs=l.nodes.map(p=>p.z);
    return {...l,flags,spans,x0:min(...xs),x1:max(...xs),z0:min(...zs),z1:max(...zs)};
  });
  for(const [side,left,right] of rails.through){
    Object.assign(paths[left],{side,east:false});
    Object.assign(paths[right],{side,east:true});
  }
  const platforms=rails.platforms.map(points=>lineData(points,2,.503));
  const routes=rails.through.map(entry=>itinerary(paths,platforms,entry));
  return {paths,platforms,routes};
}

// Loaded sectors own their buffers only. Materials, lights and articulated
// parts are shared over the lifetime of the town.
export function trainLine(){
  const root=new T.Group();
  root.name='Šaľa a železnica';
  const weather=weathering(root);
  const stationSurface=weather.layer('TOWN');
  stationSurface.material.side=T.DoubleSide;
  const station=stationModel(stationSurface),trackMat=ballastMaterial();
  const propMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const paint=trainSurface(weather.darkness),train=rollingStock(paint);
  const {paths,platforms,routes}=lines();
  const runs=routes.map(movement),period=runs[0].duration+runs[1].duration;
  const cells=sectors(paths,platforms);
  const gates=rails.crossings.map(row=>{
    const group=crossing(row,paint);
    const locations=routes.map(r=>r.locate(row[0],row[1]));
    root.add(group);
    const [x,z,dx,dz,spacing,width]=row;
    return {group,locations,gate:{x,z,dx,dz,spacing,width,warn:false,closed:0}};
  });
  root.add(station,train.root);
  const releaseMap=root.userData.dispose;
  let previous=null,pending=[],origin=null,disposed=false,lastTime=null,rate=1,owner=null;
  let probe=null,radius=0;
  const traffic={gates:gates.map(g=>g.gate),coaches:[]};
  train.root.visible=false;
  const resources=[trackMat,propMat,stationSurface.material,paint.material];
  function unload(group){
    const meshes=new Set();
    group.traverse(o=>{if(o.geometry)meshes.add(o.geometry)});
    for(const g of meshes)g.dispose();
    group.removeFromParent();group.clear();
  }
  function updateView(p,quality){
    const low=quality==='low';
    radius=(low?846:quality==='medium'?1180:1480)+limit(p.y,0,970);
    for(const {group,gate} of gates)group.visible=sq(gate.x-p.x,gate.z-p.z)<radius**2;
    pending=[];
    for(const c of cells){
      const d=hypot(c.x-p.x,c.z-p.z);
      c.d=d;
      if(d<radius+CELL*.79){
        if(!c.node)pending.push(c);
        else c.node.visible=true;
      }else if(c.node){
        c.node.visible=false;
        if(d>radius+CELL*1.35){unload(c.node);c.node=null}
      }
    }
    pending.sort((a,b)=>a.d-b.d);
    previous={x:p.x,z:p.z,y:p.y,quality};
    station.visible=sq(station.position.x-p.x,station.position.z-p.z)<(radius+180)**2;
  }
  root.userData.tick=(camera,quality,t=0,town=null)=>{
    if(disposed)return;
    const p=camera.position;
    if(town&&town!==owner){
      if(owner?.railTraffic===traffic)delete owner.railTraffic;
      // Runtime contact state must not enter saves or network snapshots.
      Object.defineProperty(town,'railTraffic',{configurable:true,writable:true,value:traffic});
      owner=town;
    }
    if(!previous||previous.quality!==quality||sq(p.x-previous.x,p.z-previous.z)>82**2||abs(p.y-previous.y)>105){
      updateView(p,quality);
    }
    if(pending.length){
      const until=performance.now()+1.29;
      do{
        const c=pending.shift();
        c.node=sectorMesh(c,trackMat,propMat);
        root.add(c.node);
      }while(pending.length&&(pending[0].d<359||performance.now()<until));
    }
    if(origin===null&&p.x>-6000&&p.x<6800&&p.z>-2700&&p.z<2200&&
        (!probe||sq(probe.x-p.x,probe.z-p.z)>18**2||abs(probe.y-p.y)>21)){
      probe={x:p.x,y:p.y,z:p.z};
      const run=runs[0],s=run.route.locate(p.x,p.z),closest=run.route.at(s);
      // Start on first approach to the line. Subsequent camera changes do
      // not move the train. Both changes of direction are beyond the map.
      if(sq(closest.x-p.x,closest.z-p.z)<(720+min(1250,p.y))**2)origin=t-max(0,run.timeAt(s)-19);
    }
    if(origin===null)return;
    if(lastTime!==null&&t<lastTime)origin+=t-lastTime;
    const dt=max(0,t-(lastTime??t));
    lastTime=t;
    origin+=dt*(1-rate);
    const time=((t-origin)%period+period)%period;
    const index=time<runs[0].duration?0:1,run=runs[index];
    const state=run.position(index?time-runs[0].duration:time);
    const center=run.route.at(state.s);
    const distance=hypot(center.x-p.x,center.z-p.z);
    train.root.visible=distance<radius-49;
    if(train.root.visible)train.place(run.route,state,distance<650&&p.y<225);
    const pedestrian=town?.mode==='walk',vehicle=town?.mode==='car';
    const local=vehicle||pedestrian;
    let rateCap=1;
    const safetyBrake=distance=>{
      if(distance<37||distance>725)return;
      const cap=sqrt(max(0,distance-55)*1.71)/max(.001,state.speed);
      rateCap=min(rateCap,cap);
    };
    traffic.coaches.length=0;
    if(local&&sq(town.x-center.x,town.z-center.z)<785**2){
      const onTrack=run.route.locate(town.x,town.z);
      const q=run.route.at(onTrack);
      if(abs(q.y-town.y)<2.78&&sq(town.x-q.x,town.z-q.z)<(vehicle?3.5:2.1)**2)
        safetyBrake((onTrack-state.s)*run.route.side);
      for(const i of [-1,0,1])traffic.coaches.push(run.route.at(state.s+i*carPitch));
    }
    for(const {group,locations,gate} of gates){
      const to=(locations[index]-state.s)*run.route.side;
      const lead=max(82,state.speed*9.1);
      const warn=to<lead+72&&to>-85;
      let occupied=false;
      if(local){
        const {u,v}=crossingSpace(gate,town.x,town.z);
        occupied=abs(u)<gate.spacing+(vehicle?2.36:.52)&&abs(v)<gate.width+1.5;
        if(occupied)safetyBrake(to);
      }
      gate.warn=warn;
      gate.closed=occupied?0:ease(limit(min((lead-to)/60,(to+81)/37)));
      if(group.visible)group.userData.tick({warn,t,closed:gate.closed});
    }
    // A car already on the crossing can leave even when warning lights
    // are active. Let the train yield until the overlap has cleared.
    rate=min(rateCap,rate+min(dt,.3)*.033);

  };
  root.userData.dispose=()=>{
    if(disposed)return;
    if(owner?.railTraffic===traffic)delete owner.railTraffic;
    owner=null;disposed=true;unload(root);releaseMap();
    resources.forEach(m=>m.dispose());
    pending=[];cells.length=0;
  };
  return root;
}
