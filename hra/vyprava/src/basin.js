import * as T from 'three';
import {shoreSites} from './sala-waterfront.js';
import surface from '../assets/dunaj/land.json' with {type:'json'};
import lines from '../assets/dunaj/lines.json' with {type:'json'};
import grass from '../assets/nature/grass_ground_Diffuse.webp';
import crowns from '../assets/nature/koruny.webp';
import shrubs from '../assets/nature/podrast.webp';
import {channel} from './channel.js';
import {texture,bankMaterial} from './scenery.js';
import {Batch,opaque,shade} from './geometry.js';
import {clamp,rng} from './route.js';
import {landmark} from './landmarks.js';

const {abs,min,max,round,floor,sqrt,hypot,sin,cos,atan2,PI}=Math;
const N=surface.n,S=N+1,STRIDE=376,groundY=-.045;
const geoCells=new Map(channel.allTiles.map(tile=>[tile.id,tile]));
const townBounds=(x,z,r=0)=>x>-4096-r&&x<5120+r&&z>-5120-r&&z<8704+r;
const sq=(x,z)=>x*x+z*z;
const seed=(x,z)=>Math.imul(x,73856093)^Math.imul(z,19349663);
const byte=(s,i)=>s.charCodeAt(i);
const word=(s,i)=>byte(s,i)+256*byte(s,i+1);
const key=(x,z)=>floor(x/STRIDE)+8192*floor(z/STRIDE);

function heights(data){
  const values=new Uint16Array(S*S);
  if(!data)return values;
  const bytes=atob(data);
  let prev=0,k=0;
  for(let i=0;i<bytes.length;i++){
    const c=byte(bytes,i);
    if(c>127){values.fill(prev*2,k,k+c-127);k+=c-127;continue}
    if(c===127){prev=word(bytes,i+1);i+=2}
    else prev+=c-63;
    values[k++]=prev*2;
  }
  return values;
}
function landUse(data){
  const values=new Uint8Array(S*S),bytes=atob(data||'');
  for(let i=0,k=0;i<bytes.length;i+=2){
    const len=byte(bytes,i)+1;
    values.fill(byte(bytes,i+1),k,k+len);k+=len;
  }
  return values;
}

// Cells use local metre offsets for the GPU. Keep the world translation in
// the parent matrix so that water, quays and tree roots still meet at Sulina.
function bounds(i,j){
  const id=i+','+j,water=geoCells.get(id);
  const corners=water?.corners||[[i,j+1],[i+1,j+1],[i+1,j],[i,j]].map(([x,y])=>channel.world(x*.06,y*.04));
  const [[x,z],[a,b],,[c,d]]=corners;
  const ux=a-x,uz=b-z,vx=c-x,vz=d-z,inv=1/(ux*vz-uz*vx);
  return {i,j,id,water,corners,x,z,ux,uz,vx,vz,inv,
    u:(X,Z)=>((X-x)*vz-(Z-z)*vx)*inv,
    v:(X,Z)=>((Z-z)*ux-(X-x)*uz)*inv};
}

function sampleHeight(h,u,v){
  const U=clamp(u,0,.9999999)*N,V=clamp(v,0,.9999999)*N;
  const i=floor(U),j=floor(V),k=i+j*S,p=U-i,q=V-j;
  // Same diagonal as the triangles of the relief mesh.
  return p+q<1?h[k]*(1-p-q)+h[k+1]*p+h[k+S]*q:
      h[k+S+1]*(p+q-1)+h[k+1]*(1-q)+h[k+S]*(1-p);
}
function surfaceColor(cell){
  const {i,j,cover,h}=cell;
  const colors=[0x7d804f,0x999051,0x7d8b48,0x70763d,0x607345,0x475c37,0xa99a77,0x918b7a,0x918d81];
  const bytes=new Uint8Array(S*S*4);
  for(let k=0;k<cover.length;k++){
    const x=i*N+(k%S),z=(j+1)*N-floor(k/S);
    const field=cover[k]===1;
    const pattern=field?sin(floor((x+z*.37)*.31)+floor(z*.14)*12):0;
    const f=.93+.065*sin(x*.52+z*.35)+.052*cos(x*2.35-z*.79)+pattern*.17;
    const c=colors[cover[k]||0],u=k%S;
    const cliff=clamp((abs(h[k]-h[u?k-1:k])-15)/27)*.73;
    const tint=(a,b)=>clamp(round(f*a*(1-cliff)+b*cliff),0,255);
    bytes.set([tint(c>>16,140),tint(c>>8&255,135),tint(c&255,113),255],k*4);
  }
  const tex=new T.DataTexture(bytes,S,S,T.RGBAFormat);
  tex.colorSpace=T.SRGBColorSpace;
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipMapLinearFilter;
  tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}
function groundMaterial(cell,herbs){
  const material=new T.MeshLambertMaterial({side:T.DoubleSide,map:surfaceColor(cell)});
  material.onBeforeCompile=shader=>{
    shader.uniforms.herbs={value:herbs};
    shader.uniforms.cellOrigin={value:new T.Vector2(cell.x,cell.z)};
    shader.vertexShader='varying vec3 surfacePoint;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nsurfacePoint=position;');
    shader.fragmentShader='varying vec3 surfacePoint; uniform sampler2D herbs; uniform vec2 cellOrigin;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`#include <map_fragment>
      vec2 worldXZ=surfacePoint.xz+cellOrigin;
      if(worldXZ.x>-4096.&&worldXZ.x<5120.&&worldXZ.y>-5120.&&worldXZ.y<8704.) discard;
      float amount=1.-smoothstep(70.,340.,vViewPosition.z);
      vec3 grain=texture2D(herbs,surfacePoint.xz*.147).rgb;
      float f=clamp(dot(grain,vec3(.27,.64,.09))/.126,.48,1.76);
      diffuseColor.rgb*=mix(1.,f,amount*.82);`);
  };
  return material;
}

function indexedGeometry(p,uv,indices,colors){
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  if(colors)geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();
  return geometry;
}
function landTile(i,j){
  // The detailed coastline already covers the mouth of the Danube.
  // Never synthesise a grassy fallback cell in the open Black Sea.
  return i<495||j>1131||j<1124;
}
function dryLand(cell,materials,record){
  const {water,corners,x,z,h}=cell,positions=[],uv=[],faces=[];
  function vertex(X,Z,Y=groundY){
    positions.push(X-x,Y,Z-z);
    uv.push((cell.u(X,Z)*N+.5)/S,(cell.v(X,Z)*N+.5)/S);
  }
  for(const [X,Z] of corners)vertex(X,Z);
  if(water){
    // Index order is shared with the collision data, including every hole.
    for(const shape of water.polygons)for(const ring of shape)
      for(let i=0;i<ring.length;i+=2)vertex(ring[i],ring[i+1]);
    const raw=atob(record[3]);
    for(let i=0;i<raw.length;i+=6){
      const a=word(raw,i),b=word(raw,i+2),c=word(raw,i+4);
      const ax=positions[3*a],az=positions[3*a+2];
      const y=(positions[3*b+2]-az)*(positions[3*c]-ax)-(positions[3*b]-ax)*(positions[3*c+2]-az);
      if(y>0)faces.push(a,b,c);else faces.push(a,c,b);
    }
  }else if(landTile(cell.i,cell.j))faces.push(0,3,1,1,3,2);
  if(record[1]){
    const first=positions.length/3;
    for(let j=0;j<S;j++)for(let i=0;i<S;i++){
      const index=i+j*S,offset=first+index;
      const [X,Z]=channel.world((cell.i+i/N)*.06,(cell.j+1-j/N)*.04);
      vertex(X,Z,h[index]||-.075);
      if(i<N&&j<N){
        if(h[index]||h[index+S]||h[index+1])faces.push(offset,offset+S,offset+1);
        if(h[index+1]||h[index+S]||h[index+S+1])faces.push(offset+1,offset+S,offset+S+1);
      }
    }
  }
  if(!faces.length)return;
  const mesh=new T.Mesh(indexedGeometry(positions,uv,faces),groundMaterial(cell,materials.herbs));
  mesh.receiveShadow=true;mesh.name='Niva a reliéf';cell.root.add(mesh);
}

function shoreline(cell,materials){
  if(!cell.water)return;
  const positions=[],uv=[],faces=[],colors=[];
  const profile=[[-1.4,-3.38,.29],[-.62,-1.7,.50],[0,.008,.94],[1.3,.055,.87],[3,-.069,.42]];
  for(const bank of cell.water.banks){
    let length=0,last=null,sign=0;
    for(let k=0;k<bank.length;k+=2){
      const x=bank[k],z=bank[k+1],end=k+2===bank.length;
      const ux=k?x-bank[k-2]:0,uz=k?z-bank[k-1]:0;
      const vx=end?0:bank[k+2]-x,vz=end?0:bank[k+3]-z;
      const u=hypot(ux,uz)||1,v=hypot(vx,vz)||1;
      if(!sign){
        // A bank can belong to the rim of an island or a cutout in it.
        const side=channel.wet(x+vx*.5-vz*.45/v,z+vz*.5+vx*.45/v);
        sign=side?-1:1;
      }
      const dx=ux/u+vx/v,dz=uz/u+vz/v,m=sign/max(.5,hypot(dx,dz));
      const start=positions.length/3;
      if(k)length+=u;
      const f=1+.22*sin(x*.55-z*.47),vivid=.87+.085*cos((x+z)*.76);
      for(const [d,y,color] of profile){
        positions.push(x-cell.x-dz*m*d*f,y,z-cell.z+dx*m*d*f);
        uv.push(length*.18,d*.23+y*.08);
        colors.push(color*vivid,color*vivid*.96,color*vivid*.79);
      }
      if(last!==null&&(!townBounds(x,z,-.08)||!townBounds(x-ux,z-uz,-.08))){
        for(let l=0;l<profile.length-1;l++){
          const a=last+l,b=start+l;
          faces.push(a,b,b+1,a,b+1,a+1);
        }
      }
      last=start;
    }
  }
  if(!faces.length)return;
  const mesh=new T.Mesh(indexedGeometry(positions,uv,faces,colors),materials.bank);
  mesh.name='Kamienkové brehy a ostrovy';mesh.receiveShadow=true;cell.root.add(mesh);
}

function canopy(brush=false){
  const p=[],uv=[],faces=[],color=[];
  for(let i=0;i<3;i++){
    const a=PI*i/3,w=(brush?.53:.55)*(1-.09*i),h=1-.065*i;
    const u=i===1?.506:.006,v=i===2?.506:.006;
    for(const [x,y] of [[-1,0],[1,0],[1,1],[-1,1]]){
      const offset=x*w+y*(i===0?-.086:.087);
      p.push(cos(a)*offset,h*y-.032,sin(a)*offset);
      if(brush)uv.push((x+1)*.5,y);
      else uv.push(u+(x+1)*.244,v+y*.488);
      const f=y?1.12:.52;
      color.push(f,f,f);
    }
    const k=4*i;
    faces.push(k,k+1,k+3,k+3,k+1,k+2);
  }
  return indexedGeometry(p,uv,faces,color);
}
function facadeMaterial(){
  const m=new T.MeshLambertMaterial();
  m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 facade;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
      vec3 dims=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      float side=abs(normal.x)>.5?position.z:position.x;
      float w=abs(normal.x)>.5?dims.z:dims.x;
      facade=vec3((side+.5)*max(1.,floor(w*.28)),position.y*max(1.,floor(dims.y*.295)),normal.y);`);
    shader.fragmentShader='varying vec3 facade;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
      if(abs(facade.z)<.5){
        vec2 q=abs(fract(facade.xy)-vec2(.5,.548));
        float windowMask=1.-smoothstep(.0,.043,max(q.x-.2,q.y-.24));
        vec3 windowColor=mix(vec3(.045,.065,.069),vec3(.11,.145,.16),smoothstep(.02,.24,q.y));
        float fade=1.-smoothstep(370.,920.,vViewPosition.z);
        diffuseColor.rgb=mix(diffuseColor.rgb,windowColor,windowMask*.86*fade);
        diffuseColor.rgb*=1.-.2*fade*smoothstep(.42,.48,q.y);
      }else diffuseColor.rgb*=.65;`);
  };
  return m;
}
function roofs(){
  const b=new Batch(),r=.523,a=[-r,0,-r],c=[r,0,-r],d=[r,0,r],e=[-r,0,r];
  const p=[-.33,1,0],q=[.33,1,0];
  b.q(a,p,q,c,0xffffff,.82);b.q(p,e,d,q,0xffffff);b.t(a,e,p,0xffffff,.79);b.t(q,d,c,0xffffff,.73);
  return b.mesh().geometry;
}
function resources(){
  const foliage=(url)=>new T.MeshBasicMaterial({map:texture(url,false),vertexColors:true,
    side:T.DoubleSide,alphaTest:.36,alphaToCoverage:true});
  const basic=opaque(),tree=foliage(crowns),brush=foliage(shrubs);
  const materials={
    basic,bank:bankMaterial(),herbs:texture(grass),
    leaves:[canopy(),tree],brush:[canopy(true),brush],
    trunk:[new T.CylinderGeometry(.010,.019,1,5,1,true).translate(0,.5,0),new T.MeshLambertMaterial()],
    rock:[new T.DodecahedronGeometry(1),new T.MeshLambertMaterial({flatShading:true})],
    block:[new T.BoxGeometry().translate(0,.5,0),facadeMaterial()],
    roof:[roofs(),opaque()],
  };
  const shared=new Set([basic,materials.bank,materials.herbs]);
  for(const key of ['leaves','brush','trunk','rock','block','roof'])for(const x of materials[key])shared.add(x);
  for(const x of [...shared])for(const map of [x.map,x.normalMap])if(map)shared.add(map);
  function release(root){
    root.traverse(o=>{
      if(!o.isMesh)return;
      if(o.isInstancedMesh)o.dispose();
      if(!shared.has(o.geometry))o.geometry.dispose();
      if(!shared.has(o.material)){
        if(o.material.map&&!shared.has(o.material.map))o.material.map.dispose();
        o.material.dispose();
      }
    });
    root.removeFromParent();root.clear();
  }
  return {...materials,release,dispose(){for(const x of shared)x.dispose()}};
}


// Mapped quay walls, streets and tracks along the river. Keep each strip
// in the same local coordinates and elevation grid as its terrain cell.
function quayLines(cell,materials){
  const packed=lines.tiles[cell.id];
  if(!packed)return;
  const bytes=atob(packed),p=[],c=[],indices=[];
  const widths=[0,5.1,3.8,2.77,2.3,.51,0,0,1.35];
  const tones=[0,0x646565,0x6a6b69,0x787970,0x625e55,0x99978c,0,0,0x948f82];
  function band(a,b,normal,d0,d1,y0,y1,color){
    const l=p.length/3,dx=normal[0],dz=normal[1];
    p.push(a[0]+dx*d0,a[1]+y0,a[2]+dz*d0,a[0]+dx*d1,a[1]+y1,a[2]+dz*d1,
           b[0]+dx*d0,b[1]+y0,b[2]+dz*d0,b[0]+dx*d1,b[1]+y1,b[2]+dz*d1);
    indices.push(l,l+1,l+2,l+1,l+3,l+2);
    for(let i=0;i<4;i++)c.push(color.r,color.g,color.b);
  }
  const paint=new T.Color(0xcdc8b0),steel=new T.Color(0x928e84),retaining=new T.Color(0x696b64);
  for(let off=0;off<bytes.length;){
    const kind=byte(bytes,off++),len=byte(bytes,off++),w=widths[kind];
    const tone=new T.Color(tones[kind]);
    let last=null;
    for(let j=0;j<len;j++){
      const u=word(bytes,off)/65535,v=word(bytes,off+2)/65535;off+=4;
      const [x,z]=channel.world((cell.i+u)*.06,(cell.j+1-v)*.04);
      const h=sampleHeight(cell.h,u,v),point=[x-cell.x,h,z-cell.z];
      if(last){
        const dx=point[0]-last[0],dz=point[2]-last[2],d=hypot(dx,dz);
        if(d>1){
          const normal=[-dz/d,dx/d],count=Math.ceil(d/(h||last[1]?10:39));
          let a=last;
          for(let k=1;k<=count;k++){
            const t=k/count,X=last[0]+t*dx,Z=last[2]+t*dz;
            const y=k===count?h:sampleHeight(cell.h,cell.u(X+cell.x,Z+cell.z),cell.v(X+cell.x,Z+cell.z));
            const b=[X,y,Z];
            const x0=cell.x+(a[0]+b[0])*.5,z0=cell.z+(a[2]+b[2])*.5;
            if(!townBounds(x0,z0)&&!siteMask(x0,z0)&&(kind===5||!channel.wet(x0,z0))){
              const y0=kind===5?.49:kind===4?.22:.077;
              band(a,b,normal,-w,w,y0,y0,tone);
              if(kind===5){
                for(const side of [-w,w])band(a,b,normal,side,side,y0,-3.8,retaining);
              }else if(kind===4){
                for(const s of [-.72,.72])band(a,b,normal,s-.077,s+.077,.31,.31,steel);
              }else if(kind<=2){
                for(const s of [-w+.32,w-.32])band(a,b,normal,s-.082,s+.082,.104,.104,paint);
              }
              const patch=cell.patch(x0,z0);
              (patch.roads??=[]).push([x0,z0,normal[0],normal[1],d/count*.5+2,w+1.5]);
            }
            a=b;
          }
        }
      }
      last=point;
    }
  }
  if(!indices.length)return;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(c,3));
  g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
  const mesh=new T.Mesh(g,materials.basic);mesh.receiveShadow=true;
  mesh.name='Nábrežné komunikácie, koľaje a múry';cell.root.add(mesh);
}

function roadAt(features,x,z){
  if(!features?.roads)return false;
  for(const [u,v,nx,nz,h,w] of features.roads){
    if(abs((x-u)*nx+(z-v)*nz)<w&&abs((x-u)*nz-(z-v)*nx)<h)return true;
  }
  return false;
}

class Terrain {
  constructor(frame,materials){
    Object.assign(this,frame);
    const rec=surface.tiles[this.id]||['','','',''];
    this.root=new T.Group();this.root.name='Riečna krajina '+this.id;
    this.root.position.set(this.x,0,this.z);
    this.cover=landUse(rec[0]);this.h=heights(rec[1]);
    this.detail=new Map();
    this.waterOnly=this.water?!rec[3]:!landTile(this.i,this.j);
    dryLand(this,materials,rec);
    shoreline(this,materials);
    quayLines(this,materials);
    this.buildings(rec[2]);
    this.riparian();
  }
  patch(x,z){
    const id=key(x,z);
    if(!this.detail.has(id))this.detail.set(id,{houses:[],bank:[]});
    return this.detail.get(id);
  }
  buildings(data){
    const bytes=atob(data||''),angle=atan2(this.uz,this.ux);
    for(let k=0;k<bytes.length;k+=9){
      const u=word(bytes,k)/65535,v=word(bytes,k+2)/65535;
      const [x,z]=channel.world((this.i+u)*.06,(this.j+1-v)*.04);
      if(townBounds(x,z,2)||siteMask(x,z)||channel.wet(x,z))continue;
      const w=byte(bytes,k+4),d=byte(bytes,k+5),height=byte(bytes,k+6);
      const yaw=-byte(bytes,k+7)*PI/256-angle,style=byte(bytes,k+8)&127;
      const y=sampleHeight(this.h,u,v);
      this.patch(x,z).houses.push({x,y,z,w,d,height,yaw,style});
    }
  }
  riparian(){
    if(!this.water)return;
    for(const bank of this.water.banks){
      for(let k=2;k<bank.length;k+=2){
        const x=bank[k-2],z=bank[k-1],dx=bank[k]-x,dz=bank[k+1]-z;
        const L=hypot(dx,dz);
        if(L<.2)continue;
        const sign=channel.wet(x+dx*.5-dz*.53/L,z+dz*.5+dx*.53/L)?-1:1;
        const nx=-dz*sign/L,nz=dx*sign/L;
        const rand=rng(seed(round(x),round(z)));
        for(let l=rand()*6;l<L;l+=3+rand()*5.4){
          const X=x+dx*l/L,Z=z+dz*l/L;
          if(townBounds(X,Z,1)||siteMask(X,Z))continue;
          const c=this.cover[round(clamp(this.u(X,Z))*N)+round(clamp(this.v(X,Z))*N)*S];
          this.patch(X,Z).bank.push([X,Z,nx,nz,c]);
        }
      }
    }
  }
}

function addInstances(group,pair,items,label,cast){
  if(!items.length)return null;
  const mesh=new T.InstancedMesh(pair[0],pair[1],items.length),p=new T.Vector3(),v=new T.Vector3();
  const rot=new T.Quaternion(),m=new T.Matrix4(),axis=new T.Vector3(0,1,0),c=new T.Color();
  for(let i=0;i<items.length;i++){
    const [x,y,z,w,h,d,a,col]=items[i];
    rot.setFromAxisAngle(axis,a);
    mesh.setMatrixAt(i,m.compose(p.set(x,y,z),rot,v.set(w,h,d)));
    mesh.setColorAt(i,typeof col==='number'?c.setHex(col):col);
  }
  mesh.name=label;mesh.castShadow=cast;mesh.receiveShadow=cast;
  mesh.computeBoundingSphere();group.add(mesh);return mesh;
}

const walls=[0xc9be9e,0xbfb6a2,0xe3dccb,0xb6aea1,0xc1ac91,0xccc6bc,0xc4b49f];
const tiles=[0x8c5141,0x834232,0x76473b,0x994832,0x69554b,0x5c5952];
const density=[.076,.016,.092,.29,.26,.79,.004,.015,.005];

function dryRoot(x,z,r){
  // A positive radius in wet() means sufficient water clearance for a
  // boat. Test the actual footprint separately when planting on land.
  return !channel.wet(x,z)&&!channel.wet(x+r,z)&&!channel.wet(x-r,z)&&
    !channel.wet(x,z+r)&&!channel.wet(x,z-r);
}
function grove(ix,iz,terrain,materials){
  const X=(ix+.5)*STRIDE,Z=(iz+.5)*STRIDE,id=key(X,Z),rand=rng(seed(ix,iz));
  const root=new T.Group();root.name='Porasty a nábrežie';root.position.set(X,0,Z);
  const cells=terrain.filter(o=>{
    const u=o.u(X,Z),v=o.v(X,Z);
    return !o.waterOnly&&u>-.082&&u<1.082&&v>-.082&&v<1.082;
  });
  const leaves=[],brush=[],stones=[],trunks=[],houses=[],roofs=[];
  function crown(x,y,z,h){
    const scale=h*(.68+rand()*.41),a=rand()*PI;
    const tint=shade(rand()<.4?0xd4e1b5:0xbacda3,.77+rand()*.55);
    leaves.push([x-X,y-.1,z-Z,scale,h,scale,a,tint]);
    trunks.push([x-X,y-.19,z-Z,h,.64*h,h,a,0x574839]);
  }
  const chip=()=>shade(0x9b8a73,.65+rand()*.41);
  const b=new Batch();
  for(const cell of cells){
    const features=cell.detail.get(id);
    if(features){
      for(const {x,y,z,w,d,height,yaw,style} of features.houses){
        const localX=x-X,localZ=z-Z;
        const roofed=style===0||style===3||style===4||style===1&&height<16;
        const cap=roofed?min(d*.29,height*.36,4.7):0;
        const color=style===2?0xa9aba8:walls[floor(rand()*walls.length)];
        const foundation=min(y+1,max(w,d)*.33);
        houses.push([localX,y-foundation,localZ,w,height-cap+foundation,d,yaw,color]);
        if(roofed)roofs.push([localX,y+height-cap-.13,localZ,w,cap,d,yaw,tiles[floor(rand()*tiles.length)]]);
        if(style===3){
          const size=min(w*.24,d*.64,7),h=max(height*.48,5);
          const u=localX+.32*w*cos(yaw),v=localZ-.32*w*sin(yaw);
          b.box(u,y+height+h*.45-1,v,size,h+2,size,color,yaw);
          b.pole(u,v,size*.82,size*1.86,0x4c5a51,y+height+h-.51,.11,8);
        }
      }
      for(const [x,z,nx,nz,kind] of features.bank){
        const rock=rand(),distance=3.1+rand()*9.1;
        const u=x+nx*distance,v=z+nz*distance;
        if(kind<6&&rand()<.52+.22*sin(x*.02-z*.013)&&dryRoot(u,v,1.3)&&!channel.chamber(u,v)&&!roadAt(features,u,v)){
          crown(u,0,v,5.3+rand()*12);
          const scale=1.1+rand()*2.9;
          if(dryRoot(x+nx*.9,z+nz*.9,.4))brush.push([x-X+nx*.9,-.14,z-Z+nz*.9,scale*1.5,scale,scale,rand()*PI,0xc2cbab]);
        }
        if(rock<.3||kind===6){
          const d=.32+rand()*.84;
          for(let n=0;n<3;n++){
            const r=.17+rand()*.46;
            stones.push([x-X-nx*d+nz*n*.44,-1.7+r*.24,z-Z-nz*d-nx*n*.44,r,.78*r,r*1.4,rand()*PI,chip()]);
          }
        }
      }
    }
    const surfaceRandom=rng(seed(ix+cell.i*727,iz+cell.j*443));
    for(let u=0;u<STRIDE;u+=14)for(let v=0;v<STRIDE;v+=14){
      const x=X+u-STRIDE/2+surfaceRandom()*14,z=Z+v-STRIDE/2+surfaceRandom()*14;
      const a=cell.u(x,z),d=cell.v(x,z);
      if(a<0||a>=1||d<0||d>=1||townBounds(x,z,2))continue;
      const k=cell.cover[round(a*N)+round(d*N)*S];
      if(surfaceRandom()>density[k]||siteMask(x,z)||!dryRoot(x,z,1.7)||channel.chamber(x,z)||roadAt(features,x,z))continue;
      const h=sampleHeight(cell.h,a,d);
      crown(x,h,z,(k===3?4.8:k===4?5.8:9.6)*(.64+rand()*1.23));
    }
  }
  if(b.count)root.add(b.mesh(materials.basic));
  addInstances(root,materials.leaves,leaves,'Koruny drevín',false);
  addInstances(root,materials.block,houses,'Pôdorysy zástavby',true);
  addInstances(root,materials.roof,roofs,'Strechy',true);
  const accents=[];
  const details=()=>{
    if(accents.length)return;
    for(const [mat,list,name] of [[materials.trunk,trunks,'Kmene'],[materials.brush,brush,'Pobrežný podrast'],[materials.rock,stones,'Kamenný zához']]){
      const group=addInstances(root,mat,list,name,false);
      if(group)accents.push(group);
      list.length=0;
    }
  };
  return {root,x:X,z:Z,show(near){
    if(near)details();
    for(const o of accents)o.visible=near;
  }};
}

// Building centres and long axes from OSM r3199085, w450824126, w877802551,
// w32537305. These are models fitted to the footprints, not building scans.
function site(kind,lon,lat,ex,ey,scale,cx,cz,rx,rz){
  const [x,z]=channel.world(lon,lat),[u,v]=channel.world(ex,ey);
  const mid=channel.nearest(x,z);
  let yaw=atan2(u-x,v-z);
  if((x-mid.x)*cos(yaw)-(z-mid.z)*sin(yaw)<0)yaw+=PI;
  return {kind,x,z,yaw,c:cos(yaw),s:sin(yaw),scale,cx,cz,rx,rz};
}
const corridor=new Map();
const sites=[
  site('parliament',19.0457644,47.5070845,19.0453724,47.5047125,[6.1,3.85,4.21],8.7,0,56,145),
  site('belgrade',20.44996,44.82361,20.453536,44.825636,[8.6,4.4,8.35],10,0,92,181),
  site('golubac',21.67848,44.66119,21.680243,44.661829,[3.64,2.77,3.72],12,0,48,80),
  site('sulina',29.75919,45.14834,29.757,45.149,[1,1,1],0,0,12,12)
];
function siteMask(x,z){
  const paths=corridor.get(key(x,z));
  if(paths)for(const p of paths){
    const u=x-p.x,v=z-p.z;
    const t=clamp(p.dx*u+p.dz*v,-8,p.L+8);
    if(sq(u-p.dx*t,v-p.dz*t)<p.r2)return true;
  }
  for(const a of sites){
    const u=x-a.x,v=z-a.z;
    if(abs(u)>220||abs(v)>220)continue;
    if(abs(u*a.c-v*a.s)<a.rx&&abs(u*a.s+v*a.c)<a.rz)return true;
  }
  return false;
}
function monument(a,materials){
  if(a.kind!=='sulina'){
    const root=landmark(a.kind);
    root.scale.set(...a.scale);root.rotation.y=a.yaw;
    root.position.set(a.x-a.cx*a.scale[0]*a.c,-.52,a.z+a.cx*a.scale[0]*a.s);
    return root;
  }
  const b=new Batch(),pale=0xe6e1d5,rail=0x465963;
  b.pole(0,0,8.7,7,0x939390,-3,8.4,24);
  b.pole(0,0,6.1,30,pale,4,3.42,24);
  b.pole(0,0,3.7,2.4,0xb7b6ac,34,7,24);
  b.pole(0,0,7,.8,pale,36.4,7,24);
  b.pole(0,0,4.28,5,pale,37,4.28,24);
  b.pole(0,0,4.97,.64,rail,42,4.97,24);
  b.pole(0,0,2.96,3.1,0x647d86,42.57,2.96,20);
  b.pole(0,0,3.4,1.82,0x444f57,45.65,.32,20);
  b.pole(0,0,.09,2.8,rail,47);
  for(let i=0;i<32;i++){
    const a=2*PI*i/32,dx=cos(a),dz=sin(a);
    for(const [r,h] of [[6.94,37.18],[4.9,42.62]]){
      b.pole(dx*r,dz*r,.047,1.14,rail,h);
      b.beam([dx*r,h+1.1,dz*r],[cos(a+PI/16)*r,h+1.1,sin(a+PI/16)*r],.055,rail,4,.055,false);
    }
    if(i%4===0){
      b.pole(dx*2.99,dz*2.99,.076,3.22,pale,42.55);
      for(let j=0;j<7;j++){
        const r=6.01-j*.36;
        b.box(dx*r,6.4+j*4,dz*r,.2,1.5,.87,0x435361,-a);
      }
    }
  }
  const root=b.mesh(materials.basic);root.position.set(a.x,0,a.z);root.name='Farul Sulina';
  return root;
}

// A chainage along a deck, independent of the boat's river station.
function linePath(points,X,Z){
  const legs=[];
  let length=0;
  for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1],[u,v]=points[i],L=hypot(u-x,v-z);
    if(L<.01)continue;
    legs.push({x:x-X,z:z-Z,dx:(u-x)/L,dz:(v-z)/L,start:length,L});
    length+=L;
  }
  function at(d,y,side=0){
    const leg=legs.find(p=>d<=p.start+p.L)||legs.at(-1),s=d-leg.start;
    return [leg.x+leg.dx*s-leg.dz*side,y,leg.z+leg.dz*s+leg.dx*side];
  }
  function project(x,z){
    let best=Infinity,d=0,offset=0;
    for(const p of legs){
      const u=x-X-p.x,v=z-Z-p.z;
      const t=clamp(p.dx*u+p.dz*v,0,p.L),q=sq(u-t*p.dx,v-t*p.dz);
      if(q<best){best=q;d=t+p.start;offset=-u*p.dz+v*p.dx}
    }
    return {d,offset};
  }
  return {length,legs,at,project};
}
function strip(b,a,c,height,width,tone){
  const dx=c[0]-a[0],dz=c[2]-a[2],length=hypot(dx,dz);
  if(length<.01)return;
  b.box((a[0]+c[0])*.5,(a[1]+c[1])*.5,(a[2]+c[2])*.5,length+.035,height,width,tone,-atan2(dz,dx));
}
const masonry=0x99978c,lightConcrete=0xbcb9ac,tar=0x54565a,iron=0x4e5b5c,algae=0x57594a;
function support(b,p,x,z,H){
  const px=p.x-x,pz=p.z-z,a=-atan2(p.dz,p.dx);
  const capsule=(r,half,y,h,tone)=>{
    if(half>.07)b.box(px,y+h*.5,pz,2*half,h,r*2,tone,a);
    for(const s of half>.07?[-1,1]:[0])b.pole(px+s*p.dx*half,pz+s*p.dz*half,r,h,tone,y,r,12);
  };
  capsule(p.r,p.half,-3.8,H+1.45,masonry);
  capsule(p.r+.12,p.half,-3.5,2.74,algae);
  capsule(p.r+.22,p.half,-.8,.33,0x838071);
  capsule(p.r+.38,p.half,H-2.7,.74,lightConcrete);
}

// Widths, elevations, steelwork and colour are visual approximations. The
// coordinates of mapped decks and supports come from the collision network.
const bridgeArt={
  26490814:['arch',13.4,11.8,0x587269],300483674:['stayed',21,36,0xb7c3c0],
  503803715:['deck',13,39,0x687572],108520174:['lowarch',12.6,28,0xb9a367],
  1360894869:['chain',13,14.7,0x536666],581325727:['suspension',15,27,0xdedfdc],
  54236652:['liberty',13.5,20,0x426953],370571474:['deck',15,26,0x7d8170],
  59552712:['red',15,32,0xad4c3a],1059980559:['truss',15,19,0x637b76],
  117068924:['deck',17,39,0x748278],25213278:['bow',21,31,0xcacbc1],
  487636141:['bow',15.8,21,0xc0caca],91662307:['truss',14.2,21,0x526862],
  145823041:['stayed',25,27,0xbac7c8],365820355:['bow',16,27,0xdddacf],
  180970242:['deck',28,31,0x9ca49a],311139077:['deck',22,31,0xabb2ad],
  23428571:['truss',17,25,0x697e71],34749816:['dam',12,12,0x969484],
  801426804:['deck',10,7,0x76786d],125696297:['dam',12,13,0x969484],
  102679345:['stayed',22,31,0xb2b9b9],120164056:['truss',20,16,0x657376],
  223845537:['truss',22,36,0x838977],171375123:['truss',22,10,0x6a726b],
  680103508:['suspension',40,32,0xbfc6bf],
  'komarno-rail':['truss',9,7.6,0x647469],komarno:['deck',9.4,12,0x828d82],
  kolarovo:['deck',8.9,12.4,0x667572]
};

function truss(b,P,left,right,W,H,mode,tone){
  const L=right-left;
  if(L<28)return;
  const n=max(6,round(L/10)),low=mode==='lowarch',box=mode==='truss';
  const base=low?H-1.6:H+.4;
  const rise=low?4.7:box?min(15,L*.12):min(45,L*.158);
  for(const sign of [-1,1]){
    const side=sign*(W*.5-.55);
    let above,below;
    for(let i=0;i<=n;i++){
      const t=i/n,s=left+t*L;
      const y=low?base-rise*(1-2*t)**2:base+rise*(box?1:4*t*(1-t))+.53;
      const A=P(s,y,side),B=P(s,base,side);
      if(i){
        b.beam(above,A,box?.46:.57,tone,6,box?.46:.57,false);
        if(mode==='arch'||box)b.beam(i%2?above:below,i%2?B:A,.24,tone,5,.24,false);
      }
      if(i&&i<n){
        b.beam(A,B,mode==='bow'?.107:.204,tone,4,mode==='bow'?.107:.204,false);
        if(sign===1&&y>H+6&&i%2===0)b.beam(A,P(s,y,-side),.25,tone,5,.25,false);
      }
      above=A;below=B;
    }
  }
}
function suspension(b,P,a,c,W,H,mode,col){
  const L=c-a,tower=mode==='chain'?27:min(147,L*.187),half=W*.5+.35;
  for(const d of [a,c]){
    if(mode==='chain'){
      for(const s of [-1,1]){
        const [x,,z]=P(d,H,s*half);
        b.box(x,H+tower*.48,z,10.6,tower,5.7,0xb0a899);
        b.box(x,H+tower,z,11.9,1.2,6.6,0xd3cbb6);
      }
      strip(b,P(d,H+tower-3.1,-half),P(d,H+tower-3.1,half),6.2,10.12,0xc4bda9);
    }else{
      for(const s of [-1,1])b.beam(P(d,H-4,s*half),P(d,H+tower,s*half),1.85,col,6,1.36);
      for(const f of [.52,.97])strip(b,P(d,H+tower*f,-half),P(d,H+tower*f,half),1.85,2.4,col);
    }
  }
  for(const s of [-1,1]){
    const side=s*half;
    let last;
    for(let i=0;i<=32;i++){
      const t=i/32,d=a+L*t,y=H+2.6+(tower-2.6)*(1-2*t)**2;
      const current=P(d,y,side);
      if(last)b.beam(last,current,.46,col,6,.46,false);
      if(i&&i<32)b.beam(current,P(d,H,side),.103,col,4,.103,false);
      last=current;
    }
    for(const [d,dir] of [[a,-1],[c,1]])b.beam(P(d,H+tower,side),P(d+dir*L*.4,H+.4,side),.43,col,6,.43,false);
  }
}
function cableFans(b,P,a,c,W,H,mode,tone){
  const span=c-a;
  const height=mode==='liberty'?21:min(93,span*.265);
  for(const d of [a,c]){
    const w=W*.42;
    for(const side of [-w,w]){
      const head=mode==='liberty'?side:side*.16;
      b.beam(P(d,H-1,side),P(d,H+height,head),1.46,tone,6,.87);
      for(const dir of [-1,1]){
        const n=mode==='liberty'?8:12;
        for(let i=1;i<=n;i++){
          const t=i/n,s=d+span*.49*dir*t;
          b.beam(P(d,H+height*(.73+.27*t),head),P(s,H,side),mode==='liberty'?.17:.094,tone,4,.088,false);
        }
      }
    }
    if(mode==='liberty'){
      strip(b,P(d,H+height-5,-w),P(d,H+height-5,w),2.3,1.8,tone);
      for(const side of [-w,w])b.beam(P(d,H+height,side),P(d,H+height+3,side),1.02,tone,6,.04);
    }
  }
}

// Keep tree crowns and nearby envelope models outside the deck and locks.
for(const b of [...channel.bridges,...channel.locks,...channel.barriers]){
  const width=bridgeArt[b.id.slice(7)]?.[2]||bridgeArt[b.id]?.[2]||15;
  const r=b.half?b.half+7:b.kind==='dam'?9:width*.62+3;
  const points=b.kind==='lock'&&b.gates?b.gates.map(g=>[g.x,g.z]):b.line;
  for(const p of linePath(points,0,0).legs){
    const x2=p.x+p.L*p.dx,z2=p.z+p.L*p.dz,margin=r+8;
    for(let i=floor((min(p.x,x2)-margin)/STRIDE);i<=floor((max(p.x,x2)+margin)/STRIDE);i++)
      for(let j=floor((min(p.z,z2)-margin)/STRIDE);j<=floor((max(p.z,z2)+margin)/STRIDE);j++){
        const id=i+8192*j;
        if(!corridor.has(id))corridor.set(id,[]);
        corridor.get(id).push({...p,r2:r*r});
      }
  }
}

function ramp(b,P,d,dir,H,W,wet){
  // Short scenic transition where the mapped deck ends on land. Stop at
  // a side channel instead of extending an approach through its water.
  if(wet(d))return;
  let length=0;
  while(length<min(180,H*10)&&!wet(d+dir*(length+4)))length+=4;
  if(length<4)return;
  const left=-W*.5,right=W*.5,end=d+dir*length;
  b.q(P(d,H,left),P(d,H,right),P(end,-.07,right),P(end,-.07,left),tar);
  for(const side of [left,right]){
    const backing=side*1.14;
    b.q(P(d,H,side),P(end,-.07,side),P(end,-1,backing),P(d,-1,backing),0x777a58);
    b.beam(P(d,H+.36,side),P(end,.31,side),.16,lightConcrete,5);
  }
  strip(b,P(d,H*.5-.85,left),P(d,H*.5-.85,right),H+1.29,1.9,masonry);
}

function bridge(b,materials){
  const marks=new Batch(),path=linePath(b.line,b.x,b.z),{length,legs,project}=path;
  const centre=project(b.x,b.z).d;
  const rail=b.kind==='rail',mixed=b.kind==='mixed';
  const [mode,H,W,color]=bridgeArt[b.id.slice(7)]||bridgeArt[b.id]||
    [rail||mixed?'truss':'deck',14,rail?8.6:mixed?20:14,0x697b76];
  const supports=b.piers.map(p=>project(p.x,p.z));
  const bias=clamp(supports.reduce((sum,p)=>sum+p.offset,0)/max(1,supports.length),-W*.42,W*.42);
  const P=(d,y,side=0)=>path.at(d,y,bias+side);
  const spans=[0,...supports.map(p=>p.d),length];
  function wet(d){
    const [x,,z]=P(d,0);
    return channel.wet(b.x+x,b.z+z);
  }
  for(const p of b.piers)support(marks,p,b.x,b.z,H);
  if(mode!=='dam'){
    ramp(marks,P,0,-1,H,W,wet);
    ramp(marks,P,length,1,H,W,wet);
  }
  if(mode!=='dam'){
    for(let d=38;d<length-21;d+=54){
      if(wet(d)||wet(d+3)||wet(d-3)||spans.some(a=>abs(a-d)<24))continue;
      spans.push(d);
      for(const side of [-.31*W,.31*W]){
        const [x,,z]=P(d,0,side);
        marks.pole(x,z,1.14,H+1.6,masonry,-4,1.4);
      }
      strip(marks,P(d,H-2.44,-.45*W),P(d,H-2.44,.45*W),1.2,2.4,masonry);
    }
  }
  spans.sort((a,b)=>a-b);
  const before=spans.findLast(s=>s<centre)||0,after=spans.find(s=>s>=centre)||length;
  function platform(from,to){
    if(to-from<.05)return;
    const section=(y,h,W,tone,side=0)=>strip(marks,P(from,y,side),P(to,y,side),h,W,tone);
    section(H-.52,.99,W,lightConcrete);
    section(H+.02,.08,W-1,tar);
    for(const dir of [-1,1]){
      section(H-1.6,1.72,.22*W,color,dir*.285*W);
      section(H+.28,.62,.48,lightConcrete,dir*(W*.5-.27));
      section(H+1.08,.12,.17,iron,dir*(W*.5-.27));
      if(!rail)section(H+.073,.027,.145,0xdedbc9,dir*(W*.5-1.33));
      if(rail||mixed)section(H+.16,.23,.15,0x5d5651,dir*.72);
    }
  }
  for(const leg of legs){
    const a=leg.start,c=a+leg.L;
    if(!b.work)platform(a,c);
    else{
      if(a<before)platform(a,min(c,before+6));
      if(c>after)platform(max(a,after-6),c);
    }
  }
  if(b.work){
    for(const d of [before,after]){
      const [x,,z]=P(d,H,W*.21),length=min(W*2.7,42);
      marks.pole(x,z,.56,27,0xd9a044,H);
      strip(marks,P(d-length*.4,H+23,W*.21),P(d+length*.6,H+23,W*.21),.97,.94,0xecad43);
      for(const offset of [-.4,.6])marks.beam([x,H+27,z],P(d+offset*length,H+24,W*.21),.063,iron,4,.063,false);
      marks.box(x,H+21,z,2.6,2.5,2,0xa59b8c);
    }
  }else{
    for(let d=4;d<length-1;d+=8){
      if(!rail&&!mixed)strip(marks,P(d,H+.076),P(d+3.15,H+.076),.038,.14,0xddd8c9);
      if(rail||mixed)strip(marks,P(d,H+.11,-1.49),P(d,H+.11,1.49),.15,.42,0x665144);
      for(const sign of [-1,1]){
        const edge=(W*.5-.27)*sign;
        marks.beam(P(d,H+.44,edge),P(d,H+1.13,edge),.077,iron,4,.077,false);
        if(!rail&&d%40===4){
          const tall=mode==='red'?17:6.4;
          marks.beam(P(d,H+.4,edge),P(d,H+tall,edge),mode==='red'?.38:.094,mode==='red'?color:iron,5,.075,false);
          strip(marks,P(d,H+tall,edge),P(d,H+tall,edge-1.6*sign),.175,.32,0xcacbc1);
        }
      }
    }
    let a=before,c=after;
    if(mode==='suspension'){
      const half=W>30?555:145;
      a=centre-half;c=centre+half;
      while(a>4&&wet(a))a-=2;
      while(c<length-4&&wet(c))c+=2;
      for(const d of [a,c]){
        strip(marks,P(d,H*.5-2,-W*.62),P(d,H*.5-2,W*.62),H+1.7,7.44,masonry);
        strip(marks,P(d,H-2.19,-W*.68),P(d,H-2.19,W*.68),1.53,8.48,lightConcrete);
      }
    }
    if(mode==='chain'||mode==='suspension')suspension(marks,P,a,c,W,H,mode,color);
    if(mode==='stayed'||mode==='liberty')cableFans(marks,P,before,after,W,H,mode,color);
    if(['arch','truss','lowarch','bow'].includes(mode)){
      for(let i=1;i<spans.length;i++){
        const d=spans[i-1],s=spans[i];
        if(!wet((s+d)/2)||mode==='bow'&&s-d<145)continue;
        truss(marks,P,d,s,W,H,mode,color);
      }
    }
  }
  const mesh=marks.mesh(materials.basic);
  mesh.name=b.name;mesh.position.set(b.x,0,b.z);
  return mesh;
}

function dam(barrier,materials){
  const b=new Batch(),{x,z}=barrier,foreign=barrier.s>channel.join;
  const h=foreign?9.5:5.7;
  function wall(points,width,plant){
    if(points.length<2)return;
    const path=linePath(points,x,z);
    for(const leg of path.legs){
      const count=max(1,Math.ceil(leg.L/(foreign?14:7)));
      for(let i=0;i<count;i++){
        const s0=leg.start+leg.L*i/count,s1=leg.start+leg.L*(i+1)/count;
        const mid=(s0+s1)*.5,p=path.at(mid,0);
        const chamber=channel.chamber(x+p[0],z+p[2]);
        if(chamber&&chamber.dist<chamber.lock.half+width*.55+leg.L/(2*count))continue;
        const part=(y,dy,w,tone,side=0)=>strip(b,path.at(s0,y,side),path.at(s1,y,side),dy,w,tone);
        part(h*.5-1.8,h+3.6,width,masonry);
        part(h,.43,width+.46,lightConcrete);
        part(-1.1,.94,width+.18,algae);
        if(!plant)continue;
        part(h*.38,h*.74,width+.06,0x737973);
        const edge=(-width+.6)*.5;
        part(h+.72,1.38,.29,lightConcrete,edge);
        if(leg.L>=8){
          const A=path.at(s0,h*.5-1,-width*.7),B=path.at(s0,h*.5-1,width*.7);
          strip(b,A,B,h+6.01,2.14,lightConcrete);
          if(i%2===0&&abs(mid-path.length*.5)<path.length*.32){
            part(h+2.9,5.9,width,0xafa99a);
            for(const sign of [-1,1])part(h+3.9,1.8,.22,0x445661,sign*width*.5);
            part(h+5.88,.41,width+1.12,0x646c68);
          }
        }
      }
    }
  }
  wall(barrier.line,foreign?5.4:9.2,true);
  wall(barrier.wall,foreign?9.8:2.6,foreign);
  const mesh=b.mesh(materials.basic);mesh.position.set(x,0,z);mesh.name=barrier.name;
  return mesh;
}

function lockStructure(lock,town,materials){
  const root=new T.Group(),b=new Batch(),H=lock.s>channel.join?6.48:3.85;
  const {x,z,half,gates}=lock;
  root.position.set(x,0,z);root.name=lock.name;
  const path=linePath(gates.map(g=>[g.x,g.z]),x,z);
  for(const side of [-1,1]){
    const P=(s,y,d=0)=>path.at(s,y,side*(half+d));
    for(let i=0;i<path.legs.length;i++){
      const leg=path.legs[i],start=i?leg.start:leg.start-18;
      const end=leg.start+leg.L+(i===path.legs.length-1?18:0);
      const wall=(d,y,h,w,col)=>strip(b,P(start,y,d),P(end,y,d),h,w,col);
      wall(2.5,H*.5-1.9,H+3.8,5,0xa7a396);
      wall(.2,-1.03,1.65,.53,algae);
      wall(2.5,H+.1,.33,5.16,lightConcrete);
      wall(4.8,H+1.24,.085,.114,iron);
      wall(4.8,H+.79,.085,.114,iron);
      wall(2.42,H+.29,.044,.18,0xc2b381);
      for(let s=start+4;s<end;s+=6){
        const post=(offset,y,Y,r,col)=>b.beam(P(s,y,offset),P(s,Y,offset),r,col,6);
        post(4.8,H+.16,H+1.28,.071,iron);
        post(-.11,-1.45,H-.32,.145,0x474949);
        post(.97,H+.14,H+.57,.17,0x313735);
        post(.97,H+.57,H+.69,.26,0x2d3536);
        if((s-start-4)%48===0){
          for(const d of [-.34,.34]){
            b.beam(P(s+d,-1.88,-.14),P(s+d,H+1.1,-.14),.036,0xe4b453,4);
          }
          for(let y=-1.52;y<H+.5;y+=.38)strip(b,P(s-.34,y,-.15),P(s+.34,y,-.15),.053,.06,0xd4a74b);
          post(3.92,H+.12,H+5.58,.11,iron);
          strip(b,P(s,H+5.58,2.33),P(s,H+5.58,3.98),.22,.47,0x8e907e);
        }
      }
    }
    const d=side>0?24:path.length-34;
    const house=(y,h,w,col,off)=>strip(b,P(d,y,off),P(d+9.4,y,off),h,w,col);
    house(H+1.68,3.4,4.92,0xb6b8ad,3.7);
    house(H+4.17,1.75,5.02,0x48616a,3.7);
    house(H+5.19,.45,5.84,0x707d7d,3.7);
    for(let i=0;i<10;i++)b.beam(P(d+i,H+3.32,1.19),P(d+i,H+5,1.19),.071,0xebe0c6,4,.071,false);
  }
  const moving=[];
  for(const [index,g] of gates.entries()){
    for(const side of [-1,1]){
      const base=-atan2(-side*g.dx,side*g.dz);
      const hingeX=g.x-x-side*g.dz*half,hingeZ=g.z-z+side*g.dx*half;
      const leaf=new Batch(),tint=0x456360;
      leaf.box(half*.5,H*.5-1.46,0,half,H+2.9,.61,tint);
      for(let y=-2.3;y<=H-.14;y+=.84)leaf.box(half*.5,y,0,half+.04,.16,.99,0x354c49);
      for(let j=0;j<=6;j++){
        leaf.box(j*half/6,H*.5-1.38,0,.142,H+3.05,1.06,0x324d49);
        leaf.pole(j*half/6,0,.047,.98,0xbeb38e,H+.23);
      }
      leaf.box(half*.5,H+.156,0,half,.27,1.13,0x788987);
      leaf.box(half*.5,H+1.21,0,half+.05,.085,.11,0xd2ae58);
      leaf.box(half*.5,H+.78,0,half+.05,.056,.091,0xd2ae58);
      leaf.box(half-.11,H*.5-.64,0,.26,H+1.4,1.07,0xb9a452);
      const mesh=leaf.mesh(materials.basic);
      mesh.position.set(hingeX,0,hingeZ);mesh.rotation.y=base;
      const lamp=new T.Mesh(new T.SphereGeometry(.21,8,6),new T.MeshBasicMaterial({color:0xc53526}));
      lamp.position.set(hingeX,H+2.03,hingeZ);
      b.pole(hingeX,hingeZ,.107,1.97,iron,H);
      root.add(mesh,lamp);moving.push({base,mesh,lamp,side,index,open:0});
    }
  }
  root.add(b.mesh(materials.basic));
  let last=0;
  root.userData.animate=t=>{
    const state=town.lock?.id===lock.id?town.lock:null,dt=clamp(t-last,0,.1);last=t;
    for(const panel of moving){
      const free=state?.open===panel.index;
      const pending=state?.active&&state.next===panel.index;
      const amount=free?1:pending?clamp(1-state.remaining/4.2):0;
      panel.open=max(amount,panel.open-dt*.42);
      const smooth=panel.open**2*(3-2*panel.open);
      panel.mesh.rotation.y=panel.base-panel.side*PI*.5*smooth;
      panel.lamp.material.color.setHex(free?0x49b569:0xc73f2b);
    }
  };
  return root;
}

function shorelineWorks(kind,line,materials){
  const [x,z]=line[0],path=linePath(line,x,z),b=new Batch();
  if(kind==='groin'){
    const random=rng(seed(round(x),round(z)));
    for(let s=0;s<path.length;s+=1.17){
      for(const d of [-.9,.05,.91]){
        const [u,,v]=path.at(s,0,d+random()*.32);
        b.blob(u,-1.62-abs(d)*.31,v,.91,.85+random()*.52,1.1,shade(0x7d7868,.7+random()*.47),random,5);
      }
    }
  }else if(kind==='pier'){
    for(const leg of path.legs){
      const d=leg.start;
      strip(b,path.at(d,-.57),path.at(d+leg.L,-.57),.32,1.43,0x806954);
      for(let s=0;s<leg.L;s+=3.83){
        for(const t of [-1,1]){
          const [u,,v]=path.at(s+d,0,t*.61);
          b.pole(u,v,.12,3,iron,-3);
        }
      }
    }
  }else{
    // At rest on the Vlčany slipway. The opposite bank remains unobstructed.
    const P=(d,y,offset=0)=>path.at(d,y,offset);
    strip(b,P(0,-.1),P(16,-.1),.47,6.1,masonry);
    strip(b,P(13,-1.52),P(34,-1.52),1.81,7.44,0x3e544b);
    strip(b,P(13,-.54),P(34,-.54),.22,7.48,0x818380);
    for(const side of [-1,1]){
      strip(b,P(15,-.25,side*3.48),P(33,-.25,side*3.48),.43,.14,0xe3e0ce);
      for(let s=16;s<33;s+=3){
        const [u,,v]=P(s,0,3.8*side);
        b.beam([u,-1.18,v],[u,-.3,v],.23,0x343636,6);
      }
    }
    strip(b,P(23,.614,2.52),P(27,.614,2.52),2.1,1.6,0xe2dfcc);
    strip(b,P(23,1.18,2.52),P(27,1.18,2.52),.64,1.72,0x556c73);
    strip(b,P(22.7,1.81,2.52),P(27.3,1.81,2.52),.18,2.07,0x566367);
  }
  const mesh=b.mesh(materials.basic);mesh.position.set(x,0,z);
  mesh.name=kind==='ferry'?'Kompa Vlčany':kind==='pier'?'Mólo':'Výhon';
  return mesh;
}
function works(materials,town){
  const items=shoreSites(materials);
  function place(p,build,r=0){items.push({x:p.x,z:p.z,r,build,node:null})}
  for(const a of sites)place(a,()=>monument(a,materials),180);
  for(const b of channel.bridges){
    if(b.id==='sala'||b.id==='sala-rail')continue;
    const r=max(...b.line.map(([x,z])=>hypot(x-b.x,z-b.z)));
    place(b,()=>bridge(b,materials),r);
  }
  for(const lock of channel.locks)place(lock,()=>lockStructure(lock,town,materials),lock.length*.6);
  for(const wall of channel.barriers)place(wall,()=>dam(wall,materials),wall.range);
  for(const ferry of channel.ferries)place(ferry,()=>shorelineWorks('ferry',ferry.line,materials),80);
  for(const [kind,lines] of [['groin',channel.groynes],['pier',channel.piers]]){
    for(const line of lines){
      const [x,z]=line[0];
      place({x,z},()=>shorelineWorks(kind,line,materials),120);
    }
  }
  return items;
}

function viewPlan(x,z,y,quality){
  const [lon,lat]=channel.geo(x,z);
  const a=floor(lon/.06),b=floor(lat/.04);
  const high=quality==='high',low=quality==='low';
  const air=clamp((y-80)/710);
  const reach=4300+air*6050;
  const radius=low?805:high?1400:1120;
  const cells=[],patches=[],n=Math.ceil(reach/4200)+1;
  for(let i=a-n;i<=a+n;i++)for(let j=b-n;j<=b+n;j++){
    const cell=bounds(i,j),u=cell.u(x,z),v=cell.v(x,z);
    cell.dist=hypot(max(0,-u,u-1)*4550,max(0,-v,v-1)*4430);
    if(cell.dist<=reach)cells.push(cell);
  }
  const ix=floor(x/STRIDE),iz=floor(z/STRIDE),k=Math.ceil(radius/STRIDE)+1;
  if(y<1480)for(let i=ix-k;i<=ix+k;i++)for(let j=iz-k;j<=iz+k;j++){
    const X=(i+.5)*STRIDE,Z=(j+.5)*STRIDE;
    const d=hypot(X-x,Z-z);
    if(d>radius+STRIDE*.54||townBounds(X,Z,-STRIDE*.52))continue;
    patches.push({i,j,id:key(X,Z),dist:d});
  }
  return {x,z,y,quality,air,reach,cells,patches};
}

// The public group follows the same lifecycle as the town's other layers.
// Build only the current reach and progressively fill in the horizon.
export function basin(town,dirty=()=>{}){
  const root=new T.Group(),materials=resources(),structures=works(materials,town);
  root.name='Váh a Dunaj';
  const terrain=new Map(),vegetation=new Map();
  let view=null,pending=[],disposed=false,loading=null;
  // Finish the horizon even when the helm is paused. Never build more than
  // a few ms of new meshes in one turn, and always use the current view.
  function fill(){
    loading=null;
    if(disposed||!pending.length)return;
    const until=performance.now()+3.25;
    do pending.shift().make();
    while(pending.length&&performance.now()<until);
    if(pending.length)loading=setTimeout(fill,15);
    else dirty();
  }
  function refresh(x,z,y,quality){
    view=viewPlan(x,z,y,quality);
    pending=[];
    const visibleCells=new Set(view.cells.map(c=>c.id)),visiblePatches=new Set(view.patches.map(c=>c.id));
    for(const [id,cell] of terrain)if(!visibleCells.has(id)){
      materials.release(cell.root);terrain.delete(id);
    }
    for(const [id,chunk] of vegetation)if(!visiblePatches.has(id)){
      materials.release(chunk.root);vegetation.delete(id);
    }
    for(const frame of view.cells)if(!terrain.has(frame.id)){
      pending.push({dist:frame.dist*.54-380,make(){
        const cell=new Terrain(frame,materials);
        terrain.set(frame.id,cell);root.add(cell.root);
      }});
    }
    for(const chunk of view.patches)if(!vegetation.has(chunk.id)){
      pending.push({dist:chunk.dist,make(){
        const sector=grove(chunk.i,chunk.j,[...terrain.values()],materials);
        vegetation.set(chunk.id,sector);root.add(sector.root);
      }});
    }
    for(const item of structures){
      const dist=hypot(item.x-x,item.z-z)-item.r;
      const limit=item.limit??(quality==='low'?2460:3410);
      if(dist<limit+view.air*2600){
        if(!item.node)pending.push({dist:dist-80,make(){
          item.node=item.build();root.add(item.node);
        }});
      }else if(item.node&&dist>limit+view.air*2600+210){
        materials.release(item.node);item.node=null;
      }
    }
    pending.sort((a,b)=>a.dist-b.dist);
  }
  root.userData.tick=(camera,quality,t=0,focus=town)=>{
    if(disposed)return;
    const {x,z}=focus,y=camera.position.y;
    if(!view||view.quality!==quality||sq(view.x-x,view.z-z)>85*85||abs(view.y-y)>120){
      refresh(x,z,y,quality);
    }
    if(pending.length){
      const until=performance.now()+1.85;
      do pending.shift().make();
      while(pending.length&&(pending[0].dist<315||performance.now()<until));
      if(pending.length&&loading===null)loading=setTimeout(fill,15);
    }
    const showDetail=quality==='low'?307:495;
    for(const piece of vegetation.values())piece.show(y<290&&sq(piece.x-x,piece.z-z)<showDetail*showDetail);
    for(const item of structures)item.node?.userData.animate?.(t,camera,quality);
  };
  root.userData.dispose=()=>{
    if(disposed)return;
    disposed=true;clearTimeout(loading);materials.release(root);materials.dispose();
    terrain.clear();vegetation.clear();pending=[];structures.length=0;view=null;
  };
  return root;
}
