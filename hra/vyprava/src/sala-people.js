import * as T from 'three';
import {Batch} from './geometry.js';

const {cos,sin,PI,hypot,sqrt,min,max,abs,atan2,floor}=Math;
const both=[-1,1],tau=2*PI;
const top=[0xb35843,0x668d97,0xe8dbc4,0x867b64,0x45596b,0x4a6950,0x4e4248,0x9d8b91,0x8f9ea8,0x50585d];
const bottom=[0x43494e,0x2d3e50,0x354858,0x715b4a,0x4f5653];
const color=(palette,rand)=>new T.Color(palette[floor(rand()*palette.length)]);
const white=new T.Color(0xffffff);
const ink=0x29302f;

function body(g,profiles,n=8){
  for(let i=1;i<profiles.length;i++){
    const [y0,x0,z0,b0,c0]=profiles[i-1],[y1,x1,z1,b1]=profiles[i];
    for(let k=0;k<n;k++){
      const a=k*tau/n,t=(k+1)*tau/n;
      g.q([cos(a)*x0,y0,b0+sin(a)*z0],[cos(a)*x1,y1,b1+sin(a)*z1],
        [cos(t)*x1,y1,b1+sin(t)*z1],[cos(t)*x0,y0,b0+sin(t)*z0],c0);
    }
  }
}

function torso(g){
  body(g,[[-.067,.145,.105,0,0xc0c1be],[.013,.177,.125,0,0xf2f1e8],
    [.184,.156,.118,0,0xe8e8e4],[.374,.192,.129,-.006,0xf9f8f6],
    [.461,.204,.123,-.008,0xffffff],[.532,.083,.073,-.015,0x9b9b93],
    [.547,.073,.064,-.015]]);
  g.box(0,.27,-.128,.012,.354,.013,0xb5b8b6);
  g.box(-.086,.375,-.122,.048,.018,.014,0xeee9cd);
}
function face(g){
  const skin=0xd4a180;
  body(g,[[-.096,.071,.061,.014,0xb68668],[.018,.069,.074,.009,skin],
    [.019,.058,.072,-.021,skin],[.095,.092,.111,-.01,skin],
    [.161,.097,.109,0,0x413730],[.211,.079,.094,.006,0x483a31],
    [.237,.017,.024,.002]],9);
  g.box(0,.096,-.119,.031,.042,.024,0xc69477);
  g.box(0,.061,-.113,.055,.009,.012,0x865b51);
  for(const s of both){
    g.box(.039*s,.133,-.106,.02,.009,.011,0x58483c);
    g.box(.089*s,.091,.005,.021,.047,.028,skin);
  }
  g.box(0,.145,.081,.099,.085,.064,0x3c3028);
}
function cap(g){
  body(g,[[.146,.107,.116,.008,0x535e50],[.211,.092,.107,.005,0x475343],[.249,.013,.019,.005]],9);
  g.box(0,.174,-.113,.167,.019,.153,0x354336);
}
function hair(g){
  body(g,[[.15,.101,.122,.008,0xe9e1d7],[.217,.088,.117,.012,0xf5ebdd],
    [.252,.033,.059,.009,0xfffcf8],[.259,.001,.004,.009]],9);
  body(g,[[-.101,.049,.043,.115,0xcdc0ba],[-.04,.061,.048,.118,0xddcfc6],
    [.041,.036,.044,.123,0xe6e1d5],[.173,.082,.061,.072]],7);
  g.pole(0,.122,.043,.016,0x413b32,.04,.043,7);
}
function backpack(g){
  body(g,[[.038,.106,.064,.175,0x363737],[.075,.14,.079,.173,0xbbbdbe],
    [.386,.145,.084,.173,0xb3b6b8],[.447,.122,.066,.15,0x8c9499],[.456,.061,.051,.121]]);
  g.box(0,.158,.247,.202,.143,.044,0xe3e4de);
  g.box(0,.23,.265,.196,.015,.013,0x444443);
  for(const s of both){
    g.beam([s*.109,.094,.069],[s*.131,.473,.016],.031,0x505150,5,.026);
    g.beam([s*.131,.473,.016],[s*.121,.428,-.113],.029,0x525456,5,.026);
    g.beam([s*.121,.428,-.113],[s*.164,.212,-.065],.029,0x5c6367,5,.018);
  }
}
function wheel(g){
  const tire=0x1e2324,rim=0x798282;
  const p=(a,r)=>[0,sin(a)*r,cos(a)*r];
  for(let i=0;i<16;i++){
    const a=tau*i/16,b=tau*(i+1)/16;
    const A=p(a,.338),B=p(b,.338),C=p(b,.309),D=p(a,.309);
    g.q(A,B,C,D,tire);
    g.q(D,C,p(b,.297),p(a,.297),rim);
    g.q([-.02,A[1],A[2]],[.02,A[1],A[2]],[.02,B[1],B[2]],[-.02,B[1],B[2]],tire);
    if(i%2===0)g.t(p(0,0),D,p(a+.029,.309),rim);
  }
  g.beam([-.048,0,0],[.048,0,0],.037,rim,7);
}
function crank(g){
  g.beam([-.078,0,0],[.078,0,0],.041,ink,8);
  for(const s of both)g.beam([s*.067,0,0],[s*.067,0,s*.171],.016,0x9e9d92,5,.013);
}
function bike(g){
  const rim=0x798282,red=0xb4442c;
  const link=(u,v,r,c)=>g.beam([0,...u],[0,...v],r,c,5,r,false);
  const pedal=[.332,-.041],saddle=[.792,.11],head=[.762,-.539];
  link(pedal,saddle,.029,red);link(saddle,head,.026,red);link(head,pedal,.033,red);
  link([.338,.437],pedal,.02,ink);link([.338,.437],saddle,.019,red);
  link([.338,-.658],[.90,-.528],.026,ink);link([.90,-.528],[1.018,-.63],.022,rim);
  link([.747,.103],[.931,.156],.025,rim);
  g.box(0,.929,.133,.16,.047,.214,ink);
  g.box(0,1.016,-.63,.656,.033,.036,ink);
  g.box(0,.814,.252,.073,.031,.028,0xdf553c);
}
function angling(g){
  const a=[.17,.92,-.27],b=[.17,2.38,-3.56];
  g.beam(a,b,.021,0x39464b,5,.005);
  g.beam(a,[.17,1.156,-.807],.031,0x9e7756,6,.028);
  g.beam([.12,.966,-.565],[.212,.966,-.565],.068,0x40474a,8);
  g.beam(b,[.096,.07,-8.71],.0035,0xa7a695,3,.003,false);
  g.beam([.096,.07,-8.71],[.01,-1.767,-12.86],.003,0xa7a695,3,.003,false);
  g.pole(.013,-12.71,.023,.091,0xd35829,-1.725,.008,5);
  g.pole(-.483,.01,.147,.358,0x5c7168,0,.196,9);
  g.pole(-.483,.01,.205,.032,0x313d3b,.354,.201,9);
  g.box(.528,.139,.014,.355,.274,.427,0x414e48);
  g.box(.528,.304,.014,.388,.058,.439,0x808867);
}

// One draw per limb or accessory regardless of how many people are near.
// All poses are composed on the CPU, so the same transforms cast shadows.
function gang(root,material,build,name,multiple=1){
  const g=new Batch();build(g);
  const shell=g.mesh(material),mesh=new T.InstancedMesh(shell.geometry,material,56*multiple);
  mesh.name='Šaľa • '+name;mesh.count=0;mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  root.add(mesh);return mesh;
}

// The directional shadow can fall several metres away from the contact
// point and is disabled in low quality. Keep a small penumbra at each shoe.
function contacts(root){
  const n=24,pixels=new Uint8Array(n*n*4);
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    const u=(i+.5)*2/n-1,v=(j+.5)*2/n-1;
    const a=max(0,1-u*u-v*v);
    pixels.set([255,255,255,floor(159*a*a)],(i+j*n)*4);
  }
  const map=new T.DataTexture(pixels,n,n);
  map.needsUpdate=true;map.magFilter=map.minFilter=T.LinearFilter;
  const mat=new T.MeshBasicMaterial({map,color:0x28241e,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
  const geo=new T.PlaneGeometry(.426,.636);geo.rotateX(-PI*.5);
  const mesh=new T.InstancedMesh(geo,mat,112);
  mesh.name='Šaľa • kontakt s chodníkom';mesh.count=0;mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  root.add(mesh);return mesh;
}

function track(raw){
  const segments=[];
  let length=0;
  for(let i=2;i<raw.length;i+=2){
    const x=raw[i-2]*.1,z=raw[i-1]*.1,dx=raw[i]*.1-x,dz=raw[i+1]*.1-z;
    const d=hypot(dx,dz);
    if(d<.05)continue;
    segments.push({x,z,dx:dx/d,dz:dz/d,s:length});
    length+=d;
  }
  return {segments,length};
}

function point(path,t){
  const parts=path.segments;
  let i=parts.length-1;
  while(i>0&&parts[i].s>t)i--;
  const {s,x,z,dx,dz}=parts[i];
  return {x:x+dx*(t-s),z:z+dz*(t-s),dx,dz};
}

function traveller(path,metres,cycle,multiple){
  // A semicircle at either end of the lane keeps the wheels on the track.
  const radius=cycle?.64:multiple?.32:.129;
  const L=path.length-2*radius-.31,C=radius*PI;
  const slow=cycle?3.11:2.22,half=L+C*slow;
  const s=metres%(2*half),q=s<half?1:-1,d=q===1?s:s-half;
  const t=min(L,d),u=.155+radius+(q===1?t:L-t);
  const a=point(path,u),p=point(path,u-.224),b=point(path,u+.224);
  const len=hypot(b.x-p.x,b.z-p.z)||1;
  const dx=(b.x-p.x)/len,dz=(b.z-p.z)/len;
  const angle=max(0,d-L)/(slow*radius);
  const across=q*radius*cos(angle),forward=q*radius*sin(angle);
  const x=a.x-dz*across+dx*forward,z=a.z+dx*across+dz*forward;
  const yaw=atan2(-q*dx,-q*dz)+angle;
  const walked=floor(metres/half)*(L+C)+t+radius*angle;
  return {x,z,yaw,walked};
}

function citizens(paths){
  let seed=14762;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const list=[],hairColours=[0x674937,0xb79164,0x63422c,0x4c3b2d,0x7d6341,0x989891];
  for(const [kind,h,raw] of paths){
    const path=track(raw);
    if(!path.segments.length)continue;
    const cycle=kind===1,angler=kind===2;
    const count=angler?1:max(1,floor(path.length/(cycle?227:h===12?42:148)));
    const speed=cycle?3.82+rand()*1.16:1.04+rand()*.41;
    const offset=rand(),first=path.segments[0];
    for(let i=0;i<count;i++){
      const scale=.889+rand()*.141;
      const actor={kind,path,cycle,angler,speed,scale,phase:(i+offset)*path.length/count,
        y:h*.001,multiple:count>1,shirt:color(top,rand),pants:color(bottom,rand),hat:angler||rand()<.31,
        skin:new T.Color().setScalar(.74+.26*rand()),x:first.x,z:first.z,yaw:atan2(-first.dx,-first.dz)};
      // Keep gear and fishing line at the survey scale down to the float.
      if(angler)actor.scale=1;
      const style=(list.length*37+13)%131;
      actor.hair=!actor.hat&&style%5<=1?new T.Color(hairColours[style%hairColours.length]):null;
      actor.pack=cycle||!angler&&style%6===1;
      list.push(actor);
    }
  }
  return list;
}

export function makePeople(paths){
  const root=new T.Group();
  root.name='Šaľa • chodci, cyklisti a rybári';
  const people=citizens(paths);
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const part=(...args)=>gang(root,material,...args);
  const rod=(r,u,c)=>g=>g.pole(0,0,r,1,c,-1,u,7);
  const chest=part(torso,'oblečenie'),head=part(face,'postavy'),hat=part(cap,'šiltovky');
  const haircuts=part(hair,'vlasy'),pack=part(backpack,'batohy');
  const upper=part(rod(.054,.071,0xf6f7f8),'rukávy',2);
  const lower=part(g=>{
    g.pole(0,0,.033,1,0xd19e7f,-.956,.052,7);
    body(g,[[-1.124,.024,.021,0,0xb38468],[-1.069,.037,.046,0,0xd19d7f],
      [-.934,.035,.044,0,0xd19e7f],[-.879,.029,.035,0]],6);
  },'predlaktia',2);
  const thigh=part(rod(.075,.101,0xf8f8f6),'nohavice',2);
  const calf=part(rod(.05,.074,0xeaecea),'nohavice',2);
  const shoes=part(g=>{
    g.box(0,-.045,-.046,.111,.084,.257,0x423e3d);
    g.box(0,-.081,-.046,.12,.021,.263,0xdedbc8);
  },'obuv',2);
  const cycle=part(bike,'bicykle'),gear=part(angling,'udice');
  const wheels=part(wheel,'kolesá',2),cranks=part(crank,'kľuky');
  const pedals=part(g=>g.box(0,0,0,.143,.032,.091,ink),'pedále',2);
  const contact=contacts(root);
  const v=new T.Vector3(),scale=new T.Vector3(),slope=new T.Quaternion(),m=new T.Matrix4();
  const local=new T.Matrix4(),basis=new T.Matrix4(),down=new T.Vector3(0,-1,0),xAxis=new T.Vector3(1,0,0);
  function put(mesh,p,tint=white,pitch=0){
    v.fromArray(p);slope.setFromAxisAngle(xAxis,pitch);scale.set(1,1,1);
    m.multiplyMatrices(basis,local.compose(v,slope,scale));
    mesh.setMatrixAt(mesh.count,m);mesh.setColorAt(mesh.count++,tint);
  }
  function link(mesh,a,b,tint){
    v.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    scale.set(1,max(.001,v.length()),1);slope.setFromUnitVectors(down,v.normalize());v.fromArray(a);
    m.multiplyMatrices(basis,local.compose(v,slope,scale));
    mesh.setMatrixAt(mesh.count,m);mesh.setColorAt(mesh.count++,tint);
  }
  function pose(a,time){
    const riding=a.cycle,standing=a.angler;
    const metres=a.walked/a.scale||0;
    const phase=riding?metres/4.69:metres/1.316;
    const hipHeight=riding?.966:standing?.919:.873-.022*cos((phase-.061)*2*tau);
    const hipZ=riding?.133:0,lean=riding?-.61:standing?-.084:-.052;
    const seat=[0,hipHeight,hipZ];
    basis.makeRotationY(a.yaw);basis.scale(scale.setScalar(a.scale));basis.setPosition(a.x,a.y,a.z);
    const spine=h=>[0,hipHeight+cos(lean)*h,hipZ+sin(lean)*h];
    const neck=spine(.626);
    put(chest,seat,a.shirt,lean);put(head,neck,a.skin,lean*.33);
    if(a.hat)put(hat,neck,white,lean*.33);
    else if(a.hair)put(haircuts,neck,a.hair,lean*.33);
    if(a.pack)put(pack,seat,a.pants,lean);
    if(riding){
      put(cycle,[0,0,0]);
      for(const z of [-.658,.437])put(wheels,[0,.338,z],white,-metres/.338);
      put(cranks,[0,.332,-.041],white,-phase*tau);
    }
    if(standing)put(gear,[0,0,0]);
    for(const s of both){
      const step=(phase+(s<0?.5:0))%1,swing=cos(tau*step);
      const hip=[s*.088,hipHeight,hipZ];
      let ankle,pitch=0,hand,elbow;
      const shoulder=spine(.448);shoulder[0]=s*.184;
      if(riding){
        const pedal=[s*.116,.332+.171*sin(step*tau),-.041+.171*cos(step*tau)];
        put(pedals,pedal);
        ankle=[pedal[0],pedal[1]+.107,pedal[2]+.062];
        hand=[s*.268,1.016,-.627];
        elbow=[s*.304,shoulder[1]-.253,shoulder[2]-.16];
      }else if(standing){
        ankle=[s*.116,.091,-s*.103];
        hand=s===1?[.172,1.128,-.664]:[.114,.982,-.521];
        elbow=[s*.228,1.115,-.263];
      }else{
        const stance=step<.579;
        const u=stance?step/.579:(step-.579)/.421;
        const toe=stance?u-.5:.5-u*u*(3-2*u);
        pitch=stance?.15*max(0,1-u*4)-.34*max(0,(u-.72)/.28):-.34+.49*u;
        const sole=.092*cos(pitch)+(pitch>0?.086:-.177)*sin(pitch);
        ankle=[s*.105,sole+(stance?0:.113*sin(u*PI)),toe*.762];
        const move=.081+.379*swing+.04*sin(.83*time);
        elbow=[s*.212,shoulder[1]-.291*cos(move),shoulder[2]+.291*sin(move)];
        hand=[s*.179,elbow[1]-.319*cos(move-.408),elbow[2]+.319*sin(move-.408)];
      }
      const dy=ankle[1]-hip[1],dz=ankle[2]-hip[2],d=hypot(dy,dz);
      const bend=sqrt(max(0,.438**2-d*d*.25))/max(.001,d);
      const knee=[s*.107,hip[1]+dy*.5-dz*bend,hip[2]+dz*.5+dy*bend];
      link(thigh,hip,knee,a.pants);link(calf,knee,ankle,a.pants);
      put(shoes,ankle,white,pitch);
      if(riding)put(contact,[0,.005,s<0?-.658:.437]);
      else if(ankle[1]<.162)put(contact,[ankle[0],.005,ankle[2]-.042]);
      link(upper,shoulder,elbow,a.shirt);link(lower,elbow,hand,a.skin);
    }
  }
  let night=0;
  root.userData.setNight=f=>night=f;
  root.userData.population=people.length;
  root.userData.tick=(camera,quality,time)=>{
    const p=camera.position||camera;
    const distance=quality==='high'?121:quality==='medium'?84:49;
    const visible=[];
    if(p.y<distance&&abs(p.x)<2350&&abs(p.z)<3200){
      for(let j=0;j<people.length;j++){
        const a=people[j];
        if(night>.63&&j%3)continue;
        if(!a.angler){
          const first=a.path.segments[0],r=distance+a.path.length;
          if(abs(p.x-first.x)>r||abs(p.z-first.z)>r)continue;
          Object.assign(a,traveller(a.path,a.phase+time*a.speed,a.cycle,a.multiple));
        }
        a.d=(p.x-a.x)**2+(p.z-a.z)**2+(p.y-a.y)**2;
        if(a.d<(a.angler?distance*1.35:distance)**2)visible.push(a);
      }
    }
    for(const mesh of root.children)mesh.count=0;
    if(visible.length>56)visible.sort((a,b)=>a.d-b.d);
    for(let i=0;i<min(56,visible.length);i++)pose(visible[i],time);
    for(const mesh of root.children){
      mesh.visible=mesh.count>0;
      if(!mesh.visible)continue;
      mesh.castShadow=quality!=='low'&&mesh!==contact;
      mesh.receiveShadow=mesh.castShadow;
      mesh.instanceMatrix.needsUpdate=true;
      mesh.instanceColor.needsUpdate=true;
    }
  };
  root.userData.dispose=()=>{
    for(const mesh of root.children){mesh.geometry.dispose();mesh.dispose()}
    contact.material.map.dispose();contact.material.dispose();
    material.dispose();root.clear();root.removeFromParent();
  };
  return root;
}
