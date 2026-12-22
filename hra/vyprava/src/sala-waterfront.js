import * as T from 'three';
import data from '../assets/dunaj/nabrezie.json' with {type:'json'};
import {Batch,shade} from './geometry.js';
import {rng} from './route.js';

const {PI,sin,cos,min,max,hypot,atan2,ceil}=Math;
const iron=0x465152,aluminium=0xa7aea9,ivory=0xd5d4cb,asphalt=0x444543;
const amber=0xe6b244,oxide=0x9f4b39,deck=0x94948c,white=0xe6e5d9;
const sides=[-1,1];

// The bank gradient is inherited from the orthophoto cut, down to its
// submerged edge. Sand and concrete never form flat lids over the Váh.
function patch(coords,color,mat,name){
  const vertices=[],uv=[],colors=[],tone=new T.Color(color);
  for(let i=0;i<coords.length;i+=3){
    const x=coords[i]*.01,y=coords[i+1]*.001,z=coords[i+2]*.01;
    const value=(.965+.035*sin(x*.72-z*.42))*(1+min(0,y)*.21);
    vertices.push(x,y,z);
    uv.push(x*.156,z*.156-y*.14);
    colors.push(tone.r*value,tone.g*value,tone.b*value);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();geo.computeBoundingSphere();
  const mesh=new T.Mesh(geo,mat);mesh.name=name;mesh.receiveShadow=true;
  return mesh;
}

function frame(x,z,yaw){
  const c=cos(yaw),s=sin(yaw);
  return (u,y,v)=>[x+c*u+s*v,y,z-s*u+c*v];
}
function mark(b,P,x,z,w,d,col,y=.076){
  b.q(P(x-w/2,y,z-d/2),P(x-w/2,y,z+d/2),P(x+w/2,y,z+d/2),P(x+w/2,y,z-d/2),col);
}
function arc(b,P,u,v,r,a=0,c=2*PI,w=.14){
  const n=ceil((c-a)*r*.83);
  let p,q;
  for(let i=0;i<=n;i++){
    const t=a+(c-a)*i/n;
    const x=P(u+cos(t)*(r-w*.5),.084,v+sin(t)*(r-w*.5));
    const y=P(u+cos(t)*(r+w*.5),.084,v+sin(t)*(r+w*.5));
    if(i)b.q(p,q,y,x,white);
    p=x;q=y;
  }
}
function goal(b,P,x,side,size){
  const w=size*3.66,h=size*2.44;
  const depth=1.88*size;
  for(const z of [-w,w]){
    b.beam(P(x,.052,z),P(x,h,z),.066,white,6);
    b.beam(P(x,h,z),P(x+side*depth*.7,h-.17,z),.03,white,4);
    b.beam(P(x+side*depth*.7,h-.17,z),P(x+side*depth,.1,z),.025,white,4);
  }
  b.beam(P(x,h,-w),P(x,h,w),.068,white,6);
  for(let i=1;i<13;i++){
    const z=w*(i/6-1);
    b.beam(P(x+side*depth,.1,z),P(x+side*depth*.7,h-.17,z),.015,0x939e8c,3,.015,false);
  }
}
function pitch(b,[sport,x,z,width,depth,yaw],detail){
  const P=frame(x,z,yaw);
  if(sport==='soccer'){
    const a=width*.493,d=depth*.489,size=min(1,a/38);
    if(detail){
      arc(b,P,0,0,9.15*size);
      mark(b,P,0,0,.32,.32,white);
      for(const side of sides){
        const edge=a*side;
        goal(b,P,edge,side,size);
        for(const [w,h] of [[16.5,20.16],[5.5,9.16]]){
          mark(b,P,edge-w*side*size,0,.15,2*h*size,white);
          for(const j of sides)mark(b,P,edge-side*w*.5*size,j*h*size,w*size,.15,white);
        }
        mark(b,P,edge-11*side*size,0,.3,.3,white);
        if(side>0)arc(b,P,edge-11*size,0,9.15*size,PI-.918,PI+.918);
        else arc(b,P,edge+11*size,0,9.15*size,-.918,.918);
        if(size>.8)for(const j of sides){
          const tip=P(edge,1.43,d*j);
          b.beam(P(edge,0,d*j),tip,.029,white,5);
          b.t(tip,P(edge+.48,1.39,d*j+.2),P(edge,1.16,d*j),0xe7cf44);
        }
      }
      return;
    }
    const n=width>70?16:6;
    for(let i=0;i<n;i++)mark(b,P,width*((i+.5)/n-.5),0,width/n+.003,depth,i%2?0x688644:0x5c7f42,.045);
    for(const dir of sides){
      mark(b,P,a*dir,0,.15,2*d,white);
      mark(b,P,0,d*dir,2*a,.15,white);
    }
    mark(b,P,0,0,.16,2*d,white);
  }else if(sport==='tennis'){
    if(!detail){
      mark(b,P,0,0,width,depth,0xad6d4c,.044);
      for(const l of [-5.48,-4.12,4.12,5.48])mark(b,P,0,l,23.77,.092,white);
      for(const s of sides){
        mark(b,P,s*11.885,0,.093,10.97,white);
        mark(b,P,s*6.4,0,.092,8.23,white);
      }
      mark(b,P,0,0,12.8,.091,white);
    }else{
      for(const s of sides)b.beam(P(0,0,s*6.24),P(0,1.13,s*6.24),.049,iron,5);
      b.beam(P(0,1.035,-6.24),P(0,1.035,6.24),.034,white,4);
      for(let j=1;j<=6;j++)b.beam(P(0,j*.15,-6.24),P(0,j*.15,6.24),.013,iron,3,.013,false);
      for(let j=-4;j<=4;j++)b.beam(P(j*width/8,0,depth*.5),P(j*width/8,2.7,depth*.5),.049,0x52654d,4);
      b.beam(P(-width*.5,2.65,depth*.5),P(width*.5,2.65,depth*.5),.035,0x52654d,4);
    }
  }else if(!detail){
    mark(b,P,0,0,width,depth,0x607573,.044);
    mark(b,P,-width*.345,0,width*.31,4.88,0xa46e57,.05);
    for(const s of sides)mark(b,P,0,s*(depth*.5-.76),width-1.6,.105,white);
    const edge=-width*.5+.7;
    b.beam(P(edge,0,0),P(edge,3.8,0),.087,iron,6);
    b.q(P(edge,2.94,-.92),P(edge,4,-.92),P(edge,4,.92),P(edge,2.94,.92),ivory);
  }
}

// Two independent measured grandstand envelopes. The open sides face the
// centre of the adjacent pitch. Thin seat backs are only drawn up close.
function stand(b,[x,z,w,d,yaw,h],detail){
  const inward=(217-x)*sin(yaw)+(-1600-z)*cos(yaw)>0?1:-1;
  const P=frame(x,z,yaw),step=d/9,back=-inward*d*.5,front=-back;
  if(!detail){
    b.q(P(-w/2,0,back),P(-w/2,h-.4,back),P(w/2,h-.4,back),P(w/2,0,back),0xadb2a6);
    for(const i of sides){
      const u=i*w/2;
      b.q(P(u,0,back),P(u,4.35,back),P(u,.65,front),P(u,0,front),0x909688);
    }
    for(let j=0;j<9;j++){
      const v=front-j*inward*step,y=.38+j*.43;
      b.q(P(-w/2,y,v),P(-w/2,y,v-inward*step),P(w/2,y,v-inward*step),P(w/2,y,v),deck);
      b.q(P(-w/2,y,v),P(-w/2,y-.43,v),P(w/2,y-.43,v),P(w/2,y,v),j%3?0x536e87:0xb6b8bf);
    }
    const a=w/2+.24;
    b.q(P(-a,h-.49,back),P(-a,h,front),P(a,h,front),P(a,h-.49,back),0x73859a);
    b.q(P(-a,h,front),P(-a,h-.48,front),P(a,h-.48,front),P(a,h,front),0x627687);
    for(let i=-w/2;i<w/2+.1;i+=w/ceil(w/7)){
      b.beam(P(i,0,back),P(i,h-.42,back),.128,iron,5);
      b.beam(P(i,h-.42,back),P(i,h-.13,front),.139,iron,5);
      b.beam(P(i,h-2.8,back),P(i,h-.26,0),.116,iron,5);
    }
    return;
  }
  const count=Math.floor(w/.53);
  for(let j=0;j<8;j++){
    const v=front-(j+.73)*inward*step,y=.42+j*.43;
    for(let i=0;i<count;i++){
      if(i%23<3)continue;
      const u=(i+.5-count/2)*.53;
      b.q(P(u-.22,y,v),P(u+.22,y,v),P(u+.22,y+.39,v),P(u-.22,y+.39,v),i%23<8?0xc0c6c3:0x3e6689);
    }
  }
  for(let j=0;j<=32;j++){
    const s=back+(front-back)*j/32;
    const y=h-.49+.49*j/32;
    b.beam(P(-w/2,y+.04,s),P(w/2,y+.04,s),.046,0x8c9fae,4,.046,false);
  }
}
function stadium(b,detail){
  for(const field of data.fields)if(field[1]<500)pitch(b,field,detail);
  for(const row of data.stands)stand(b,row,detail);
  const a=data.fields.find(f=>f[0]==='soccer'&&f[1]>200);
  if(!a)return;
  const P=frame(a[1],a[2],a[5]);
  for(const x of [-59,59])for(const z of [-40,40]){
    const mast=P(x,18.1,z);
    if(!detail){
      b.beam(P(x,0,z),mast,.39,0x90999a,8,.17);
      b.q(P(x-2,16.9,z),P(x+2,16.9,z),P(x+2,18.9,z),P(x-2,18.9,z),iron);
    }else{
      for(let j=0;j<4;j++)for(let k=0;k<8;k++){
        const s=x-1.75+k*.5,y=17.15+j*.5,side=z*.997;
        b.q(P(s-.18,y-.18,side),P(s+.18,y-.18,side),P(s+.18,y+.18,side),P(s-.18,y+.18,side),ivory);
      }
    }
  }
}


// Round structures only where the mapped footprint is circular. Measured
// heights include the shallow cap. Other heights are indicated in the data.
function shell(b,x,z,ra,rb,a,c,color,n){
  b.beam([x,a,z],[x,c,z],ra,color,n,rb,false);
}
function tank(b,[x,z,r,h],detail){
  const n=r>12?24:16;
  const rand=rng(Math.round(x*13+z*79));
  const color=shade(r>6?0xc0c3bd:0xadada1,.81+.22*rand());
  const cap=h-min(.115*r,h*.16),foot=min(h*.15,.78);
  if(!detail){
    shell(b,x,z,r*1.013,r*1.013,-.06,foot,0x696e68,n);
    shell(b,x,z,r,r,foot,cap,color,n);
    shell(b,x,z,r+.058,r+.058,cap-.12,cap+.07,iron,n);
    b.pole(x,z,r,h-cap,aluminium,cap,r*.146,n);
    return;
  }
  for(let i=foot+2.35;i<cap-.4;i+=2.35){
    shell(b,x,z,r+.036,r+.036,i,i+.067,shade(color,.72),n);
  }
  if(h<6)return;
  for(let i=0;i<n;i++){
    const p=i*2*PI/n,q=(i+1)*2*PI/n;
    const A=[x+r*cos(p),cap-.1,z+r*sin(p)],B=[A[0],cap+.91,A[2]];
    b.beam(A,B,.032,iron,4,.032,false);
    b.beam(B,[x+r*cos(q),cap+.91,z+r*sin(q)],.041,iron,4,.041,false);
  }
}
function stack(b,[x,z,r,h],detail){
  const tall=h>100,n=tall?22:14,start=tall?.55:.66;
  const section=(1-start)/7,R=f=>r*(1-.46*f);
  if(detail){
    for(let i=1;i<=(tall?5:2);i++){
      const y=h*i/(tall?5.08:2.08),w=R(y/h);
      shell(b,x,z,w+.45,w+.45,y-.12,y+.03,iron,n);
      shell(b,x,z,w+.46,w+.46,y+.72,y+.83,amber,n);
      for(let j=0;j<n;j++){
        const a=j*2*PI/n;
        b.pole(x+(w+.4)*cos(a),z+(w+.4)*sin(a),.048,.86,iron,y-.08,.048,4);
      }
    }
    return;
  }
  shell(b,x,z,r,R(start),-.1,h*start,tall?0xc1bba8:0xaa7359,n);
  for(let k=0;k<7;k++){
    const a=start+k*section,c=a+section;
    shell(b,x,z,R(a),R(c),a*h,c*h,k%2?ivory:oxide,n);
  }
  b.pole(x,z,R(1)+.09,.21,asphalt,h-.21,R(1)+.09,n);
}
function gantry(b,[x,z,endX,endZ],detail){
  const span=hypot(endX-x,endZ-z),yaw=-atan2(endZ-z,endX-x);
  const P=frame(x,z,yaw);
  if(detail){
    for(const s of sides)for(let k=0;k<14;k++){
      const a=span*k/14,c=span*(k+1)/14;
      b.beam(P(a,k%2?13.25:14.91,s*1.06),P(c,k%2?14.91:13.25,s*1.06),.067,amber,4);
    }
    for(let i=0;i<6;i++)b.beam(P(i*span/5,14.9,-1.06),P(i*span/5,14.9,1.06),.07,iron,4);
    return;
  }
  for(const s of sides){
    for(const y of [13.1,14.94])b.beam(P(0,y,s*1.06),P(span,y,s*1.06),.223,amber,4);
    for(const a of [1,span-1]){
      b.beam(P(a,0,3.54*s),P(a,13,1.06*s),.42,amber,4,.31);
      if(s>0)b.beam(P(a,2.4,-3),P(a,2.4,3),.2,iron,4);
    }
  }
  b.box(...P(.26*span,12.58,0),4,1.01,2.72,oxide,yaw);
  b.box(...P(.26*span,11.31,1.23),2,1.63,1.76,iron,yaw);
}
function basins(b,detail){
  // The mapped rectangles share long sides. Build only one wall there.
  for(const [index,[x,z,w,d,yaw]] of data.basins.entries()){
    const P=frame(x,z,yaw),a=w*.5,h=d*.5;
    if(!detail){
      for(const s of sides)b.box(...P(s*a,-.87,0),.57,2.45,d+.52,deck,yaw);
      b.box(...P(0,-.87,h),w,2.45,.54,deck,yaw);
      if(index===data.basins.length-1)b.box(...P(0,-.87,-h),w,2.45,.54,deck,yaw);
      b.box(...P(-2.2,.43,0),1.16,.19,d,0x707874,yaw);
      continue;
    }
    for(const u of [-a,-2.71,-1.69,a]){
      const foot=Math.abs(u)>10?.35:.49;
      for(let j=0;j<=8;j++)b.beam(P(u,foot,(j/4-1)*h),P(u,1.38,(j/4-1)*h),.036,iron,5);
      for(const y of [.93,1.38])b.beam(P(u,y,-h),P(u,y,h),.034,y>1?0x5e8581:iron,5);
    }
    for(const s of sides){
      const u=a*s;
      for(let i=0;i<7;i++){
        const y=.1-.29*i;
        b.beam(P(u-.43*s,y,-2.2),P(u-.43*s,y,-1.6),.046,aluminium,4);
      }
      for(const j of [-2.2,-1.6])b.beam(P(u-.43*s,-1.92,j),P(u-.43*s,.66,j),.047,aluminium,5);
    }
  }
}


// One mesh per site. Nearby detail is appended after the silhouette so
// switching distance changes only a draw range, never the material or mesh.
export function shoreSites(materials){
  const sites=[];
  function site(name,x,z,r,limit,draw){
    sites.push({x,z,r,limit,build(){
      const b=new Batch();
      draw(b,false);
      const distant=b.count*3;
      draw(b,true);
      const mesh=b.mesh(materials.basic,false);
      mesh.name=name;
      mesh.userData.animate=(_time,camera,quality)=>{
        const pos=camera?.position;
        if(!pos)return;
        const show=(quality==='low'?160:quality==='medium'?310:430)+r;
        const near=(pos.x-x)**2+(pos.z-z)**2+pos.y**2<show**2;
        mesh.geometry.setDrawRange(0,near?Infinity:distant);
        mesh.castShadow=near&&quality!=='low';
      };
      return mesh;
    }});
  }
  for(const [list,tone,name] of [[data.beaches,0xffdb9c,'Piesočnatý breh'],[data.slides,0xb7b9b8,'Lodná rampa']]){
    for(const p of list)if(p.length){
      const x=p[0]*.01,z=p[2]*.01;
      sites.push({x,z,r:100,limit:1300,build:()=>patch(p,tone,materials.bank,name)});
    }
  }
  site('Štadión FK Slovan Duslo Šaľa',165,-1550,190,1800,stadium);
  site('Tenisové kurty pri Váhu',1350,-866,40,1300,(b,d)=>{
    for(const court of data.fields)if(court[1]>500)pitch(b,court,d);
  });
  site('Nádrže pri Váhu',1453,-728,40,1450,basins);
  for(const row of data.stacks){
    const [x,z,r,h]=row;
    site(h>100?'Komín Duslo Šaľa':'Komín',x,z,r,h>100?5600:2200,(b,d)=>stack(b,row,d));
  }
  for(const rig of data.rigs)site('Portálový žeriav',rig[0],rig[1],50,2200,(b,d)=>gantry(b,rig,d));
  const groups=new Map();
  for(const t of data.tanks){
    const ix=Math.floor(t[0]/480),iz=Math.floor(t[1]/480),key=ix+iz*64;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(t);
  }
  for(const group of groups.values()){
    const x=group.reduce((sum,t)=>sum+t[0],0)/group.length;
    const z=group.reduce((sum,t)=>sum+t[1],0)/group.length;
    const r=max(...group.map(t=>hypot(t[0]-x,t[1]-z)+t[2]));
    site('Valcové nádrže',x,z,r,2400,(b,d)=>{for(const t of group)tank(b,t,d)});
  }
  return sites;
}
