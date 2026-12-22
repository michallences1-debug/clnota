import * as T from 'three';
import ground from '../assets/dunaj/join.json' with {type:'json'};
import waterfront from '../assets/dunaj/nabrezie.json' with {type:'json'};
import map from '../assets/sala/map.json' with {type:'json'};
import forest from '../assets/sala/trees.json' with {type:'json'};
import {channel} from './channel.js';
import {Batch,opaque,shade} from './geometry.js';
import {rng,clamp,smooth} from './route.js';

const {abs,ceil,cos,floor,hypot,max,min,PI,sin}=Math;
const stride=18, key=(i,j)=>i+4096*j;
const local=(x,z,r=0)=>x>=-4096-r&&x<=5120+r&&z>=-5120-r&&z<=8704+r;
const roadWidths=[5.4,4.6,4.4,3.8,2.7,3.3,1.95,1.8,1.45,3.1];

// Barycentric coordinates on the horizontal projection. A conservative
// expansion of the three half planes also clips long thin facets to cells.
function triangle(x,z,u,v,a,b){
  const dx=u-x,dz=v-z,ex=a-x,ez=b-z,area=dx*ez-dz*ex;
  if(abs(area)<1e-6)return null;
  const ux=ez/area,uz=-ex/area,vx=-dz/area,vz=dx/area;
  return {x,z,ux,uz,vx,vz,du:abs(ux)+abs(uz),dv:abs(vx)+abs(vz),
    dw:abs(ux+vx)+abs(uz+vz),x0:min(x,u,a),z0:min(z,v,b),x1:max(x,u,a),z1:max(z,v,b)};
}
function inside(p,x,z,r=0){
  const u=(x-p.x)*p.ux+(z-p.z)*p.uz;
  if(u < -r*p.du)return false;
  const v=(x-p.x)*p.vx+(z-p.z)*p.vz;
  return v >= -r*p.dv && u+v <= 1+r*p.dw;
}
function project(grid,x,z){
  const cell=grid.get(key(floor(x/stride),floor(z/stride)));
  if(cell)for(const p of cell.slopes)if(inside(p,x,z))return p;
  return null;
}
function height(p,x,z){return p.h+p.gx*(x-p.x)+p.gz*(z-p.z)}

function shoreIndex(){
  const grid=new Map(),{indices,bank}=ground;
  const raster=(p,r,add)=>{
    for(let i=floor((p.x0-r)/stride);i<=floor((p.x1+r)/stride);i++)
      for(let j=floor((p.z0-r)/stride);j<=floor((p.z1+r)/stride);j++)add(i,j);
  };
  for(let n=0;n<indices.length;n+=3){
    const i=indices[n]*3,j=indices[n+1]*3,k=indices[n+2]*3;
    const p=triangle(bank[i]*.1,bank[i+2]*.1,bank[j]*.1,bank[j+2]*.1,bank[k]*.1,bank[k+2]*.1);
    if(!p)continue;
    p.h=bank[i+1]*.1;
    const u=bank[j+1]*.1-p.h,v=bank[k+1]*.1-p.h;
    p.gx=p.ux*u+p.vx*v;p.gz=p.uz*u+p.vz*v;
    p.grade=hypot(p.gx,p.gz);
    // Flat join triangles and cut lines at the photo boundary aren't banks.
    if(p.grade<.26||p.grade>.69)continue;
    raster(p,0,(a,b)=>{
      if(!inside(p,(a+.5)*stride,(b+.5)*stride,stride*.5+.001))return;
      const id=key(a,b);
      let cell=grid.get(id);
      if(!cell){
        cell={id,x:a*stride,z:b*stride,slopes:[],edges:[],patches:[],trees:[]};
        grid.set(id,cell);
      }
      cell.slopes.push(p);
    });
  }

  // A coarse occupancy mask cheaply discards the urban core and farm
  // tracks before testing all trees and road vertices against the bank.
  const around=new Uint8Array(512*768);
  for(const c of grid.values()){
    const n=(c.x/stride+232)+(c.z/stride+286)*512;
    for(let i=-1;i<=1;i++)around.fill(1,n+i*512-1,n+i*512+2);
  }
  const adjacent=(x,z)=>around[floor(x/stride)+232+(floor(z/stride)+286)*512];
  // Existing footpaths, slipways, piers, sports beaches and engineering
  // works take precedence. Clip in local metres before building any stems.
  function strip(x,z,a,b,r){
    if(!adjacent(x,z)&&abs(x-a)+r<stride&&abs(z-b)+r<stride)return;
    if(min(x,a)>5121+r||max(x,a)<-4097-r||min(z,b)>8705+r||max(z,b)<-5121-r)return;
    const dx=a-x,dz=b-z,d=1/max(.0001,dx*dx+dz*dz);
    const edge={x,z,dx,dz,d,r:r*r};
    raster({x0:min(x,a),z0:min(z,b),x1:max(x,a),z1:max(z,b)},r,(u,v)=>{
      grid.get(key(u,v))?.edges.push(edge);
    });
  }
  for(const [type,,,xy] of map.roads){
    const r=(roadWidths[type]??2)+.62;
    for(let n=2;n<xy.length;n+=2)strip(xy[n-2]*.1,xy[n-1]*.1,xy[n]*.1,xy[n+1]*.1,r);
  }
  function line(points,r){
    for(let n=1;n<points.length;n++)strip(...points[n-1],...points[n],r);
  }
  for(const b of channel.bridges)if(b.s<channel.join)line(b.line,10.6);
  for(const dam of channel.barriers)if(dam.s<channel.join)line(dam.line,16);
  for(const rim of channel.groynes)line(rim,3.2);
  for(const pier of channel.piers)line(pier,2.7);
  for(const patch of [...waterfront.beaches,...waterfront.slides]){
    for(let j=0;j<patch.length;j+=9){
      const p=triangle(patch[j]*.01,patch[j+2]*.01,patch[j+3]*.01,patch[j+5]*.01,
        patch[j+6]*.01,patch[j+8]*.01);
      if(p)raster(p,.65,(u,v)=>grid.get(key(u,v))?.patches.push(p));
    }
  }
  // Existing canopy positions influence the edge habitat. A willow stool
  // can grow in the shade, a second trunk shouldn't occupy the same spot.
  const trees=forest.trees;
  for(let n=0;n<trees.length;n+=3){
    const x=trees[n]*.1,z=trees[n+1]*.1;
    if(!adjacent(x,z))continue;
    const r=clamp(trees[n+2]*.059,2.4,8.5);
    for(let i=floor((x-r)/stride);i<=floor((x+r)/stride);i++)
      for(let j=floor((z-r)/stride);j<=floor((z+r)/stride);j++)
        grid.get(key(i,j))?.trees.push(x,z,r*r);
  }
  return grid;
}

function clear(cell,x,z){
  for(const p of cell.patches)if(inside(p,x,z,.64))return false;
  for(const e of cell.edges){
    const dx=x-e.x,dz=z-e.z,a=clamp((dx*e.dx+dz*e.dz)*e.d);
    if((dx-a*e.dx)**2+(dz-a*e.dz)**2<e.r)return false;
  }
  return true;
}
function shadeAt(cell,x,z){
  let cover=0;
  const f=cell.trees;
  for(let i=0;i<f.length;i+=3){
    const d=(x-f[i])**2+(z-f[i+1])**2;
    if(d<1.6)return 2;
    cover=max(cover,1-d/f[i+2]);
  }
  return cover;
}

const limestone=[0xafa998,0xbfb5a4,0xa59988,0x857867,0x827d73,0x77756b,0x5d5954,0xa59c90];
const sedges=[0x829342,0x7d8c47,0x8c9649,0x78914b,0x738a44,0x9b9852];
const canes=[0x96a35c,0xabb063,0xa7a765,0xb3a65c,0xafab69];
const shrubs=[0x7f9858,0x768d54,0x7b9256,0x708744,0x697f42];
const wood=[0x9c8061,0x998365,0xb19a74,0x8b7b68];
const grass=0,reed=1,willow=2,stone=3,log=4;
const pick=(palette,r)=>palette[floor(r()*palette.length)];

// Separate metre-scale gravel bars and stands of plants with smooth
// variations in cover. The two bands are stable across tile boundaries.
function scatter(grid,cell){
  const r=rng(Math.imul(7364421,cell.id)^0x1792682);
  const items=[];
  for(let i=0;i<36;i++)for(let j=0;j<36;j++){
    const x=cell.x+(i+.075+r()*.85)*.5,z=cell.z+(j+.075+r()*.85)*.5;
    let p;
    for(let k=0;k<cell.slopes.length;k++){
      const v=cell.slopes[k];
      if(inside(v,x,z)){p=v;break}
    }
    if(!p)continue;
    const h=height(p,x,z);
    if(h< -1.636||h>-.054||!clear(cell,x,z))continue;
    const nx=p.gx/p.grade,nz=p.gz/p.grade;
    // The survey mesh also contains detached pools. Keep only a dry
    // anchor with uninterrupted reference water down its local gradient.
    const wet=(h+2.67)/p.grade;
    if(channel.wet(x,z)||!channel.wet(x-wet*nx,z-wet*nz)||channel.chamber(x,z))continue;
    const cover=shadeAt(cell,x,z);
    if(cover>1)continue;
    const u=x-.21*h,v=z+.38*h;
    const patch=sin(.156*u+.194*v)+.82*cos(.21*u-.275*v)+.54*sin(.61*u+.337*v);
    const small=sin(1.48*u+.98*v)*cos(.78*u-.623*v);
    const growth=smooth(-1.43,.88,patch+small*.87);
    const tall=smooth(-.52,1.05,cos(.092*v-.129*u)+.62*sin(.486*v+.2*u));
    const humid=smooth(.56,1.18,-h)*(1-smooth(1.36,1.56,-h));
    const dry=1-smooth(1.06,1.49,-h);
    const brightness=(.83+.27*r())*(1-cover*.31);
    const a=PI*2*r(),priority=r();
    const add=(type,y,w,height,d,colors,scale,yaw=a,pitch=0)=>{
      items.push({type,x,y,z,w,h:height,d,paint:pick(colors,r),light:scale,yaw,pitch,priority});
    };
    if(h<-.75&&h> -1.37&&r()<.0049){
      // A broken branch rests across the slope. Check both ends and the
      // intervening bed to keep it seated across triangle seams.
      const yaw=Math.atan2(nx,nz)+(r()-.5)*.49;
      const length=.68+r()*1.37,dx=cos(yaw)*length,dz=-sin(yaw)*length;
      const dy=p.gx*dx+p.gz*dz;
      let dryWood=true;
      for(const f of [-.54,-.27,.27,.54]){
        const a=x+dx*f,b=z+dz*f;
        const face=project(grid,a,b);
        if(!face||!clear(grid.get(key(floor(a/stride),floor(b/stride))),a,b)||
          abs(height(face,a,b)-h-dy*f)>.035||channel.wet(a,b)){dryWood=false;break}
      }
      if(dryWood){
        const scale=.57+r()*.65;
        add(log,h+.02*scale,length,scale,scale,wood,.93,yaw,Math.atan2(dy,length));
        continue;
      }
    }
    const chance=r();
    if(humid>.08&&chance<humid*growth*tall*(.94-cover*.39)){
      const height=(.88+.77*r())*(.87+.28*tall);
      const width=.77+r()*.65;
      add(reed,h-.023,width,height,width,canes,brightness);
    }else if(h>-.82&&r()<.078*growth*(.58+min(1.3,cover+.36*tall))){
      const size=.63+r()*.71;
      add(willow,h-.044,size,size*(.81+.45*r()),size,shrubs,brightness);
    }else if(dry>.08&&r()<dry*(.09+growth*.83)){
      const height=.18+(.25*growth+.18)*r();
      const width=.68+.78*r();
      add(grass,h-.023,width,height,width,sedges,brightness*(1.12-.13*dry));
    }else if(h<-.35&&r()<.18+.43*(1-growth)+.13*small){
      // Existing armour stones are in the water. Only add the smaller
      // weathered fragments above it, toning down wet surfaces at the toe.
      const radius=.035+.116*r()**2;
      add(stone,h-.017,radius,radius*(.58+r()*.41),radius*(.71+.51*r()),limestone,
        (.96-.46*smooth(.91,1.61,-h))*(.79+.41*r()));
    }
  }
  return items;
}

// Tapered and bent ribbons have genuine silhouettes at eye level. Their
// square-metre density, not the width of one giant blade, gives the cover.
function blade(b,x,y,z,yaw,reach,rise,bend,width,col,fine){
  const u=cos(yaw),v=sin(yaw);
  const at=(d,h,w)=>[x+u*d-v*w,y+h,z+v*d+u*w];
  const a=at(0,0,width),c=at(0,0,-width),tip=at(reach,rise,0);
  if(!fine){b.t(a,c,tip,col,.86);return}
  const p=at(reach*.17,rise*.46+bend*.56,width*.84);
  const q=at(reach*.17,rise*.46+bend*.56,-width*.84);
  const l=at(reach*.54,rise*.85+bend*.83,width*.54);
  const r=at(reach*.54,rise*.85+bend*.83,-width*.54);
  b.q(a,c,q,p,col,.49);b.q(p,q,r,l,col,.92);b.t(l,r,tip,col,1.27);
}
function tussock(b,fine){
  const rand=rng(75403);
  for(let i=0;i<(fine?19:9);i++){
    const a=2.4*i+rand()*.63,tilt=rand();
    const x=cos(a)*tilt*.068,z=sin(a)*tilt*.068;
    const h=(.74+.39*rand())*(1-.59*tilt);
    const color=i%7===4?0xffbe83:i%3===0?0xcff4ce:0xfffff2;
    blade(b,x,-.084,z,a,.063+tilt*.203,h,.08+.24*tilt,
      (fine?.012:.036)*(.68+.74*rand()),color,fine);
  }
}
function phragmites(b,fine){
  const r=rng(51747);
  for(let i=0;i<(fine?4:3);i++){
    const a=i*2.39,y=.61+r()*.32,h=i===0?.94:y;
    const dx=.18*cos(a),dz=.18*sin(a);
    const stem=(f)=>[dx*(.55+f*.65),f*h,dz*(.55+f*.65)];
    b.beam(stem(-.084),stem(1),fine?.012:.017,i===3?0xffc475:0xeadaad,3,.006,false);
    for(let n=0;n<(fine?5:3);n++){
      const f=.24+n*(fine?.134:.191),w=(fine?.022:.037);
      const [x,y,z]=stem(f);
      blade(b,x,y,z,n*2.68+a,.137+.19*r(),.016+.155*r(),.082,w,
        n===0?0xcbbe8c:0xedfff1,fine);
    }
    if(i===2)continue;
    const foot=stem(.966),tip=stem(1.135);
    const middle=stem(1.036);tip[0]+=.058;middle[0]+=.015;
    const plume=shade(0xffc76d,1.41);
    b.beam(foot,middle,.009,plume,3,.032,false);
    b.beam(middle,tip,.032,plume,3,.001,false);
    if(fine){
      for(let j=0;j<4;j++)blade(b,...stem(.99+.012*j),a+1.57*j,.048,.077,.006,.014,plume,false);
    }
  }
}
function osier(b,fine){
  const r=rng(11447),branches=fine?5:4;
  for(let j=0;j<branches;j++){
    const angle=j*2.41,dx=cos(angle),dz=sin(angle),h=.44+r()*.54;
    const p=f=>[dx*(.03+.369*f),f*h,dz*(.03+.369*f)];
    b.beam(p(-.062),p(1),.019,0x92745b,4,.004,false);
    for(let i=0;i<(fine?13:7);i++){
      const f=.274+(i+.73*r())*(fine?.058:.104);
      const [x,y,z]=p(f),a=2.38*i+angle;
      const radius=.145+r()*.142,dy=-.031+r()*.19;
      const u=cos(a)*radius,v=sin(a)*radius,w=fine?.172:.33;
      const left=[x+.47*u-v*w,y+dy*.57+.036,z+.47*v+u*w];
      const right=[x+.47*u+v*w,y+dy*.57+.036,z+.47*v-u*w];
      const tip=[x+u,y+dy,z+v],center=[x+.49*u,y+dy*.60+.064,z+.49*v];
      const colour=i%3===1?0xccf5b0:i%3===0?0xf9ffc6:0xd9fed6;
      const light=.52+.61*f;
      if(fine){
        b.q([x,y,z],left,tip,center,colour,light*1.14);
        b.q([x,y,z],center,tip,right,colour,light*.86);
      }else b.q([x,y,z],left,tip,right,colour,light);
    }
  }
}
function snag(b){
  const a=[-.48,0,0],m=[.049,.011,.029],c=[.47,.007,-.021];
  b.beam(a,m,.063,0xb6a496,8,.048);
  b.beam(m,c,.049,0xd5c4aa,7,.034);
  b.beam([-.098,.008,0],[.153,.125,.116],.034,0xb8977d,6,.019);
  b.beam([.153,.125,.116],[.291,.145,.143],.018,0xcebb95,5,.008);
  b.beam([.13,.005,.011],[.211,.029,-.112],.024,0xad977a,5,.012);
  b.beam([-.361,.018,-.015],[-.43,.101,-.082],.023,0xb79974,5,.009);
  for(let i=0;i<5;i++){
    const a=-.28+i*.067;
    b.beam([-.473,.05*sin(a),.045*cos(a)],[-.51,.067*sin(a),.05*cos(a)],
      .009,0xffddb4,3,.002,false);
  }
}
function gravel(b){
  b.blob(0,0,0,1,.91,.86,0xffffff,rng(3071),6,.22);
}

const types=[tussock,phragmites,osier,gravel,snag];
const names=['Ostrice','Trsť s metlinami','Vŕbový nálet','Riečne okruhliaky','Naplavené konáre'];
const presets={
  high:{r:120,near:31,density:1,step:1.75},
  medium:{r:86,near:23,density:.74,step:2.4},
  low:{r:55,near:15,density:.53,step:3.3}
};

function foliage(time,limit){
  const mat=opaque();
  mat.customProgramCacheKey=()=> 'sala-foreshore-v1';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.shoreClock=time;
    shader.uniforms.shoreRange=limit;
    shader.vertexShader='uniform float shoreClock;uniform float shoreRange;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vec2 anchor = (modelMatrix*instanceMatrix[3]).xz;
        float phase = dot(instanceMatrix[3].xz,vec2(.31,-.246));
        float bend = max(0.,position.y);
        float wind = .073*sin(2.07*shoreClock+phase)+.029*sin(4.29*shoreClock-.71*phase);
        transformed.xz += bend*bend*wind*vec2(.78,.51);
        float edge = 1.-smoothstep(.76*shoreRange,shoreRange,distance(anchor,cameraPosition.xz));
        transformed.y *= edge;
        transformed.xz *= .25+.75*edge;
      `);
  };
  return mat;
}

export function foreshore(){
  const root=new T.Group();
  root.name='Šaľa • brehové pásmo Váhu';
  const grid=shoreIndex(),active=new Map();
  const clock={value:0},range={value:120};
  const green=foliage(clock,range),solid=opaque(),surfaces=[];
  for(let i=0;i<8;i++){
    const species=i%5,fine=i<5;
    const capacity=[1320,880,231,2360,56,3720,1920,486][i];
    const b=new Batch(),material=species<stone?green:solid;
    types[species](b,fine);
    const geo=b.mesh(material,false).geometry;
    const mesh=new T.InstancedMesh(geo,material,capacity);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.count=0;mesh.visible=false;
    mesh.name=names[species]+(fine?'':' • diaľka');
    mesh.receiveShadow=fine;
    // The local view window below is the complete visible set. A cached
    // instance sphere would cull valid banks after a quick transfer.
    mesh.frustumCulled=false;
    surfaces.push(mesh);root.add(mesh);
  }
  const position=new T.Vector3(),scale=new T.Vector3(),q=new T.Quaternion();
  const angles=new T.Euler(0,0,0,'YXZ'),matrix=new T.Matrix4(),paint=new T.Color();
  let lastX=Infinity,lastZ=Infinity,lastPreset,disposed=false;
  function update(x,z,quality='high',t=0){
    if(disposed||!Number.isFinite(x)||!Number.isFinite(z))return;
    clock.value=Number.isFinite(t)?t:0;
    const prefs=presets[quality]??presets.medium;
    if(lastPreset===prefs&&(x-lastX)**2+(z-lastZ)**2<prefs.step**2)return;
    lastPreset=prefs;lastX=x;lastZ=z;range.value=prefs.r;
    const radius=prefs.r,near=prefs.near,keep=radius+22;
    const next=new Set();
    for(const mesh of surfaces)mesh.count=0;
    if(!local(x,z,keep)){
      active.clear();
      for(const mesh of surfaces)mesh.visible=false;
      return;
    }
    for(let i=floor((x-keep)/stride);i<=floor((x+keep)/stride);i++)
      for(let j=floor((z-keep)/stride);j<=floor((z+keep)/stride);j++){
        const id=key(i,j),cell=grid.get(id);
        if(!cell)continue;
        const d2=max(0,cell.x-x,x-cell.x-stride)**2+max(0,cell.z-z,z-cell.z-stride)**2;
        if(d2>keep*keep)continue;
        if(d2>radius*radius){if(active.has(id))next.add(id);continue}
        next.add(id);
        let samples=active.get(id);
        if(!samples){samples=scatter(grid,cell);active.set(id,samples)}
        for(const p of samples){
          const d=(p.x-x)**2+(p.z-z)**2;
          const fine=d<near*near;
          if(d>radius*radius||p.type===stone&&d>(near*1.76)**2||p.type===log&&d>(radius*.76)**2)continue;
          if(p.type!==log&&p.priority>prefs.density*(fine||p.type===stone?1:.77))continue;
          const mesh=surfaces[p.type+(fine||p.type>=stone?0:5)],n=mesh.count;
          if(n>=mesh.instanceMatrix.count)continue;
          position.set(p.x,p.y,p.z);scale.set(p.w,p.h,p.d);
          angles.set(0,p.yaw,p.pitch);q.setFromEuler(angles);
          mesh.setMatrixAt(n,matrix.compose(position,q,scale));
          mesh.setColorAt(n,paint.setHex(p.paint).multiplyScalar(p.light));
          mesh.count=n+1;
        }
      }
    for(const id of active.keys())if(!next.has(id))active.delete(id);
    for(const mesh of surfaces){
      mesh.visible=mesh.count>0;
      if(!mesh.visible)continue;
      for(const attr of [mesh.instanceMatrix,mesh.instanceColor]){
        attr.clearUpdateRanges();attr.addUpdateRange(0,mesh.count*attr.itemSize);
        attr.needsUpdate=true;
      }
    }
  }
  root.userData.dispose=()=>{
    if(disposed)return;
    disposed=true;grid.clear();active.clear();
    for(const mesh of surfaces){mesh.dispose();mesh.geometry.dispose()}
    green.dispose();solid.dispose();root.clear();root.removeFromParent();
  };
  return {root,update};
}
