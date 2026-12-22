// Riečna premávka a predmety na vode. Collision extents come from voyage.js.
// A stage owns a handful of reusable meshes. Clones share their buffers and maps.
import * as T from 'three';
import {axis, position, slope} from './voyage.js';
import {rng, smooth} from './route.js';
import {Batch, choose, disposeTree, opaque, shade, signPanel, softTexture, unlit} from './geometry.js';

const {PI, sin, cos, abs, min, atan} = Math;
const tau = PI * 2, sides = [-1, 1];
const iron = 0x26373a, rope = 0xb69b6b, rubber = 0x1b2425;
const ivory = 0xf9eed1, hot = 0xff5922, pale = 0xc3e6dc, white = 0xfff8e1;
const darkBlue = 0x102630, signal = 0xffb629;
const panels = () => ({b:new Batch(), hot:new Batch(), foam:new Batch(), group:new T.Group()});

function mount(root, b, material, name, shadow = false) {
  if (!b.count) return;
  const mesh = b.mesh(material, shadow, shadow);
  mesh.name = name;
  root.add(mesh);
  return mesh;
}

// A torus in the XY, XZ or YZ plane. Separate face colours form the four
// painted white bands of a life ring, with no texture or extra material.
function ring(b, x, y, z, radius, thickness, plane, col, bands = false, n = 16, m = 5) {
  const point = (a,v) => {
    const r = radius + thickness * cos(v), u = r * cos(a), w = r * sin(a);
    const h = thickness * sin(v);
    if (plane==='z') return [x+u,y+w,z+h];
    if (plane==='x') return [x+h,y+w,z+u];
    return [x+u,y+h,z+w];
  };
  for (let i=0; i<n; i++) {
    const start = i*tau/n, next = (i+1)*tau/n;
    const c = bands && (i+0.5)%(n/4) < n/10 ? white : col;
    for (let j=0; j<m; j++) {
      const v = j*tau/m, u = (j+1)*tau/m;
      b.q(point(start,v),point(next,v),point(next,u),point(start,u),c,0.89+0.11*cos(v));
    }
  }
}

function ripple(b,x,z,rx,rz,r,n=38,w=.06,color=pale,h=.056) {
  const p = (a,v,y) => [x+cos(a)*(rx+v),y,z+sin(a)*(rz+v)];
  for (let i=0; i<n; i++) {
    if (r()<.21) continue;
    const a=i*tau/n, k=a+tau/n*(.67+r()*.72), f=(r()-.47)*w*2;
    const y=h+r()*.021, width=w*(.6+r()*1.7);
    b.q(p(a,f,y),p(k,f,y-.012),p(k,f+width*.41,y),p(a,f+width,y+.019),color,.67+r()*.48);
  }
}

// A low, broken line on the surface indicates the pickup radius, without
// obscuring objects farther downstream.
function sweep(b,radius,depth,color) {
  for (let i=0;i<32;i++) {
    if (i%8>=5) continue;
    const p=(n,k)=>[cos(n*PI/16)*(radius-k),.061,sin(n*PI/16)*(depth-k)];
    b.q(p(i,0),p(i+1,0),p(i+1,.095),p(i,.095),color);
  }
}

// Paint one canvas for both sides of every gate. The chevron is part of the
// fabric, so it remains solid and readable as the cloth bends in the wind.
function pennant(){
  const c=document.createElement('canvas');
  c.width=c.height=256;
  const ctx=c.getContext('2d');
  ctx.lineJoin='round';
  function paint(points,color,line,width) {
    ctx.beginPath();
    for(const [x,y] of points)ctx.lineTo(x,y);
    ctx.closePath();
    ctx.fillStyle=color;
    ctx.fill();
    ctx.lineWidth=width;ctx.strokeStyle=line;ctx.stroke();
  }
  paint([[6,6],[181,6],[249,128],[181,250],[6,250]],'#ff5116','#542315',10);
  ctx.setLineDash([6,5]);
  paint([[15,16],[174,16],[237,128],[174,240],[15,240]],'#ff5b1d','#ffa549',2);
  ctx.setLineDash([]);
  paint([[37,47],[108,47],[199,128],[108,209],[37,209],[126,128]],'#fff9e8','#ab3215',7);
  const texture=new T.CanvasTexture(c);
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  return unlit({map:texture,alphaTest:.49,toneMapped:false});
}

function gate(o,m,r) {
  const parts=panels(), {b,hot:lit,foam,group}=parts;
  const flags=new Batch(),uv=[];
  for(const s of sides) {
    const x=s*o.hw;
    // Mooring float, anti-chafe rubber belt, reflective stripes and lantern.
    b.pole(x,0,.32,.34,0xa63418,-.21,.56,12);
    b.pole(x,0,.575,.105,rubber,.118,.566,12);
    b.pole(x,0,.54,.41,hot,.217,.34,12);
    lit.pole(x,0,.49,.108,white,.337,.44,12);
    b.pole(x,0,.36,.078,iron,.603,.35,12);
    b.pole(x,0,.247,.196,signal,.68,.15,9);
    b.pole(x,0,.071,2.52,iron,.81,.048,8);
    lit.pole(x,0,.075,.159,white,.96,.073,7);
    lit.pole(x,0,.078,.147,hot,1.12,.071,7);
    b.pole(x,0,.12,.085,rubber,3.239,.119,8);
    lit.pole(x,0,.098,.167,0xffd568,3.316,.064,8);
    for(const z of [-.21,.21]) b.beam([x,.62,z],[x,1.01,0],.022,0xd4c4a4,4);
    ripple(foam,x,0,.52,.52,r,22,.046);
    if (m.night) m.glow(group,x,3.365,0,0xff8024,1.45,.75);

    const point=(u,v)=>[x-s*(.042+u*1.63),1.3+v*1.86-.093*u,.032];
    for(let i=0;i<10;i++){
      const u=i*.1,v=u+.1;
      flags.q(point(u,0),point(v,0),point(v,1),point(u,1),0xffffff);
      uv.push(u,0,v,0,v,1,u,0,v,1,u,1);
    }
    for(const v of [.11,1.54]) {
      lit.box(x-s*.062,1.35+v,.065,.136,.07,.07,0xffcc79);
    }
  }
  const flap=mount(group,flags,pennant(),'Vlajky');
  flap.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const attr=flap.geometry.attributes.position, origin=attr.array.slice();
  attr.setUsage(T.DynamicDrawUsage);
  m.motion.push(t=>{
    for(let i=0;i<origin.length;i+=3) {
      const u=o.hw-abs(origin[i]);
      const phase=t*3.86+origin[i]*2.4;
      attr.array[i+1]=origin[i+1]+u*.059*sin(phase);
      attr.array[i+2]=origin[i+2]+u*.145*cos(phase+.52);
    }
    attr.needsUpdate=true;
  });
  return parts;
}

function log(o,m,r) {
  const parts=panels(),{b,foam}=parts;
  const wood=choose([0x704128,0x643a24,0x5a3423,0x70472d],r);
  const woodEnd=choose([0xd1a164,0xc17e44,0xd8ae74],r);
  const h=o.hw, radius=.327+r()*.086;
  const p=(u,a,off=0)=>[h*u,.04+sin(a)*(radius*(1-u*.14)+off),.093*u+cos(a)*(radius*(1-u*.14)+off)];
  const n=10;
  for(let i=0;i<n;i++) {
    const a=i*tau/n,e=(i+1)*tau/n;
    b.q(p(-1,a),p(1,a),p(1,e),p(-1,e),wood,.73+r()*.38);
    if(i>n/2) continue;
    for(let j=0;j<7;j++){
      const lo=-.98+1.79*r(),hi=min(.993,lo+.13+r()*.6);
      const u=.027+r()*.093;
      const along=(f,t)=>p(f,t,.006+radius*(1-f*.14)*(cos(PI/n)-1));
      const k=a+.18+r()*.16;
      b.q(along(lo,k),along(hi,k+.039),along(hi-.042,k+u+.03),along(lo+.08,k+u),
        choose([0x351e19,0xc88649,0x9a6636,0x363027,0x8c633f],r));
    }
  }
  for(const s of sides) {
    const x=s*h,z=s*.093,rad=radius*(1-s*.14);
    b.beam([x-.02*s,.04,z],[x+.009*s,.04,z],rad,woodEnd,10,rad*.96);
    b.beam([x,.04,z],[x+.017*s,.04,z],rad*.64,0x95542c,10);
    b.beam([x,.04,z],[x+.021*s,.04,z],rad*.54,woodEnd,10);
    b.beam([x,.04,z],[x+.027*s,.04,z],rad*.17,0x84552d,8);
  }
  for(let i=0;i<4;i++) {
    const x=h*((i-1.6)*.43+(r()-.5)*.21);
    const e=(i%2?.33:-.31), len=i===0?.85+r()*.39:.395+r()*.4;
    const mid=[x+e*.54,len*.77,(r()-.5)*.54];
    const end=[x+e,len,mid[2]+.096];
    b.beam([x,.155,0],mid,.134,wood,7,.084);
    b.beam(mid,end,.085,shade(wood,1.14),7,.057);
    b.beam(end,[end[0]+e*.028,len+.023,end[2]],.056,woodEnd,6,.053);
    if (i<2) b.beam(mid,[x+e*1.7,len*.89,mid[2]-.176],.05,wood,5,.018);
  }
  for(let i=0;i<6;i++)b.blob((r()-.6)*h*1.43,radius*.92,.082,.148+r()*.24,.069,.154,
    choose([0x657134,0x727d40,0x64482c],r),r,5);
  ripple(foam,0,0,h*.95,.43,r,54,.068);
  ripple(foam,0,.02,h*.91,.59,r,31,.036,0x9abdb9);
  return parts;
}

function rock(o,m,r){
  const parts=panels(),{b,foam}=parts;
  const col=choose([0x877b68,0x817d76,0x696b64,0x857a70],r);
  const w=o.hw,d=o.hz;
  const high=.99+r()*.78, side=r()<.5?1:-1;
  b.blob(side*w*.18,.04,0,w*.84,high,d*.91,col,r,7,.23);
  b.blob(-side*w*.58,.07,.08,w*.49,high*.74,d*.73,shade(col,.71),r,6,.16);
  b.blob(0,-.045,.3,w*.96,high*.45,d*.77,shade(col,.61),r,8,.117);
  for(let i=0;i<9;i++){
    const a=r()*tau,x=cos(a)*w*.79,z=sin(a)*d*.74;
    const h=(.12+r()*.32)*high;
    b.blob(x,.026,z,.16+r()*.32,h,.28,shade(col,.51+r()*.47),r,5,.27);
  }
  for(let i=0;i<6;i++){
    const x=(r()-.5)*w*1.1,z=.31+r()*.51;
    b.blob(x,high*(.21+r()*.128),z,.12+r()*.38,.136,.23,
      choose([0x6a7141,0x827747,0x837a62],r),r,5);
  }
  ripple(foam,0,0,w*.914,d*.927,r,51,.135);
  ripple(foam,0,.12,w*.98,d+.054,r,41,.068,0xa6c8c0);
  return parts;
}

function shoal(o,m,r) {
  const parts=panels(),{b,foam}=parts;
  const w=o.hw, d=o.hz;
  // An exposed sandy crown and thin line of pebbles mark the shallow water.
  b.blob(0,-.149,0,w,.327,d,0xc9a771,r,13,.153);
  for(let i=0;i<54;i++) {
    const a=r()*tau,k=.26+.68*r()**.7;
    const size=.069+r()*.212;
    b.blob(w*k*cos(a),.018+r()*.05,d*k*sin(a),size,.05+r()*.115,size*.85,
      choose([0xa18866,0x707162,0xaf996e,0xd2c499,0x8a8275],r),r,5,.13);
  }
  for(let i=0;i<6;i++) {
    const s=i%2?1:-1;
    const x=s*w*(.64+r()*.24), z=(r()-.5)*d*1.18;
    for(let j=0;j<9;j++){
      const u=x+r()*.34,v=z+r()*.27;
      b.t([u,-.04,v],[u+.084,-.04,v],[u+(r()-.4)*.3,.16+r()*.29,v+r()*.15],
        choose([0x687239,0xa69752,0xc5ac69],r));
    }
  }
  ripple(foam,0,0,w*.88,d*.88,r,67,.105);
  ripple(foam,0,0,w*.93,d*.99,r,52,.065);
  return parts;
}


// High contrast pictograms are geometry shared between the cases and the
// small bobbing marker above them. All of them remain legible after dark.
function symbol(b,type,x,y,z,size,col=white) {
  const p=(u,v)=>[x+size*u,y+size*v,z];
  const q=(a,c,d,e)=>b.q(p(...a),p(...c),p(...d),p(...e),col);
  const a=(u,v,r)=>b.beam([x+size*u,y+size*v,z-.015],[x+size*u,y+size*v,z+.003],r*size,col,12);
  if(type==='tools') {
    // Combination wrench at 45 degrees.
    q([-.63,-.44],[.21,.38],[.43,.16],[-.43,-.65]);
    a(-.47,-.47,.226);
    q([.019,.15],[.049,.5],[.36,.74],[.33,.4]);
    q([.17,.029],[.48,.36],[.74,.35],[.52,.04]);
    q([.01,.22],[.34,.42],[.53,.252],[.22,-.019]);
  } else if(type==='pack') {
    q([.085,.76],[.53,.76],[.046,-.024],[-.55,-.024]);
    q([-.53,.081],[.51,.081],[-.578,-.797],[-.19,-.072]);
  } else {
    ring(b,x,y,z,.497*size,.154*size,'z',hot,true,16,6);
  }
}

function marker(root,type,color,m) {
  const b=new Batch();
  const edge=(s,z,c)=>{
    const point=(u,v)=>[u*s,v*s,z];
    const corners=[[-.62,.49],[.62,.49],[.72,.35],[.72,-.34],[.61,-.48],
                   [.187,-.48],[0,-.655],[-.187,-.48],[-.61,-.48],[-.72,-.34],[-.72,.35]];
    for(let i=0;i<corners.length;i++) b.t(point(0,0),point(...corners[i]),point(...corners[(i+1)%corners.length]),c);
  };
  edge(1.09,0,0x081d22);edge(1.02,.024,color);edge(.899,.049,0x122931);
  symbol(b,type,0,0,.093,type==='rescue'?.61:.485,type==='rescue'?ivory:white);
  const mesh=mount(root,b,m.flat,'Značka');
  return mesh;
}

function crate(o,m,r) {
  const parts=panels(), {b,hot:lit,foam,group}=parts;
  const tool=o.type==='tools', color=tool?0xf9ac1c:0x1688d2;
  const light=tool?0xffbe37:0x48cbff;
  const shadow=tool?0xa35d19:0x184b77;
  // Closed dry bags and toolbox on a tied-together floating pallet.
  for(const s of sides) {
    b.beam([s*.61,.061,-.51],[s*.61,.061,.49],.19,iron,9);
    b.box(s*.48,.176,0,.12,.143,1.04,0x785239);
  }
  for(let i=0;i<6;i++)b.box(0,.224,(i-2.5)*.167,1.63,.085,.155,shade(0xb9854b,.86+.18*r()));
  b.box(0,.562,0,1.36,.583,.829,color);
  b.box(0,.32,0,1.422,.116,.889,shadow);
  b.box(0,.79,0,1.381,.056,.859,iron);
  b.box(0,.893,0,1.411,.147,.891,shade(color,1.16));
  for (const s of sides) {
    const x=s*.48;
    b.box(x,.639,0,.105,.651,.923,iron);
    b.box(x,.97,0,.105,.049,.935,iron);
    b.box(x,.81,.476,.152,.19,.037,0xc0c0a3);
    b.box(x,.811,.496,.09,.121,.023,rubber);
    b.box(x,.767,.511,.09,.031,.023,0xd4c099);
    b.box(s*.693,.571,0,.063,.097,.385,rubber);
    for(const z of [-.426,.426]) b.box(s*.648,.598,z,.087,.466,.079,shadow);
    lit.box(s*.324,.65,.422,.046,.255,.03,light);
    if(tool) b.box(s*.199,1.04,0,.058,.19,.078,iron);
    else {
      b.box(s*.26,1.01,0,.196,.165,.37,shadow);
      b.pole(s*.264,.098,.058,.089,0xd34b30,1.074,.061,7);
    }
  }
  b.box(0,1.13,0,.437,.086,.093,iron);
  if (!tool) {
    b.box(0,1.07,0,.332,.116,.254,0x336071);
    b.box(0,1.116,0,.394,.087,.314,0x172b33);
  }
  b.box(0,.61,.435,.514,.454,.047,darkBlue);
  symbol(lit,o.type,0,.611,.472,.263);
  ripple(foam,0,0,.877,.724,r,19,.045);
  sweep(foam,o.hw*.89,o.hz+.36,light);
  marker(group,o.type,light,m);
  if(m.night)m.glow(group,0,.53,.452,light,2.4,.51);
  return parts;
}

function rescue(o,m,r) {
  const parts=panels(),{b,hot:lit,group,foam}=parts;
  const skin=0xe6a57d, hair=0x39251d, shirt=0x902821;
  // An adult survivor holding the webbing on a standard life ring.
  b.blob(-.24,.118,0,.245,.31,.162,shirt,r,9,.044);
  b.blob(-.24,.203,0,.256,.218,.2,0xf57818,r,10,.041);
  for(const x of [-.353,-.127]){
    b.box(x,.249,.107,.079,.273,.139,0xe1420e);
    lit.box(x,.26,.184,.073,.047,.021,ivory);
  }
  b.beam([-.24,.26,0],[-.239,.454,.029],.086,skin,8);
  b.blob(-.24,.509,.043,.144,.171,.143,skin,r,10,.032);
  b.blob(-.24,.609,.026,.148,.11,.153,hair,r,11,.064);
  b.blob(-.24,.443,.118,.089,.056,.076,0x77412b,r,7,.065);
  for(const x of [-.29,-.19]){
    b.box(x,.527,.167,.024,.014,.017,iron);
    b.box(x,.556,.161,.054,.011,.014,0x543329);
  }
  b.blob(-.24,.496,.181,.031,.041,.035,skin,r,6,.078);
  b.box(-.24,.453,.194,.054,.022,.018,0x472524);
  b.beam([-.063,.279,.032],[.135,.121,.127],.079,shirt,7,.063);
  b.beam([.13,.124,.13],[.241,.144,.227],.061,skin,7,.046);
  b.blob(.257,.143,.248,.076,.053,.054,skin,r,7);
  const arm=new Batch();
  arm.beam([0,0,0],[-.111,.222,0],.081,shirt,7,.061);
  arm.beam([-.111,.214,0],[-.086,.468,.044],.062,skin,7,.041);
  arm.blob(-.093,.501,.04,.063,.074,.044,skin,r,7,.065);
  for(let j=0;j<4;j++) {
    arm.beam([-.127+j*.024,.546,.039],[-.166+j*.046,.611+.013*(j%3),.028],.0145,skin,5,.011);
  }
  arm.beam([-.045,.492,.04],[-.006,.539,.061],.021,skin,5,.015);
  mount(group,arm,m.body,'Volanie',true).position.set(-.443,.299,.006);
  const cx=.56;
  ring(lit,cx,.083,.086,.38,.093,'y',0xff4a17,true,24,7);
  for(let i=0;i<16;i++) {
    const p=j=>[cx+.518*cos(j*PI/8),.049-.034*sin(j*PI/4)**2,.086+.523*sin(j*PI/8)];
    b.beam(p(i),p(i+1),.012,rope,4);
  }
  b.pole(.955,.123,.065,.258,0xbd3521,.12,.067,7);
  lit.pole(.955,.123,.064,.163,0xffcb64,.337,.036,7);
  m.glow(group,.955,.49,.123,0xff2810,4.4,.90,'Svetlica');
  m.glow(group,.955,.483,.14,0xffa644,1.49,.98);
  const sparks=new Batch();
  for(let i=0;i<41;i++){
    const u=r(),y=.065+u*1.41,x=(r()-.53)*(.11+u*.36),z=(r()-.5)*.22;
    const w=.013+(1-u)*.036;
    sparks.t([x-w,y,z],[x+w,y,z],[x-w*.5,y+.064+.106*r(),z-.02],i%4?0xff7032:0xffe6a8);
  }
  mount(group,sparks,m.flat,'Iskry').position.set(.955,.4,.123);
  const sign=marker(group,'rescue',0xff4324,m);
  sign.position.x=-.125;sign.scale.setScalar(1.2);
  ripple(foam,0,0,1.19,.636,r,43,.07);
  sweep(foam,o.hw*.87,o.hz+.438,0xff7850);
  return parts;
}

function wave(o,m,r) {
  const parts=panels(),{b,hot:lit,group}=parts;
  const whitewater = new Batch(), width=o.hw-.51;
  // Ragged breaker riding the same sinusoidal crest as the water shader.
  for(let i=0;i<3;i++){
    const steps=Math.ceil(width*(i===0?5.8:3.3));
    const trail = [0,-1.08,1.05][i];
    let last;
    for(let j=0;j<=steps;j++) {
      const x=(j/steps*2-1)*width;
      const h=(i===0?.152+.34*r():.08+.123*r())*(.78+.22*sin(x*2.83));
      const z=trail+(r()-.5)*.573;
      const p=[ [x,.038,z-.48], [x,h,z], [x,.045,z+.51] ];
      if(last&&(i===0||r()>.29)) {
        whitewater.q(last[0],last[1],p[1],p[0],0x96d5cf,.64+.28*r());
        whitewater.t(last[1],last[2],p[1],white,.82+r()*.13);
        whitewater.t(last[2],p[2],p[1],0xb0ebe8,.78+r()*.18);
      }
      if(i===0)for(let k=0;k<2;k++){
        const w=.023+.062*r(),y=h+.38*r(),a=z+.29*r();
        whitewater.t([x-w,y,a],[x+w,y,a],[x,y+r()*.101,a-.076],white);
      }
      last=p;
    }
  }
  const crest=mount(group,whitewater,m.foam,'Pena vlny');
  const attr=crest.geometry.attributes.position, origin=attr.array.slice();
  attr.setUsage(T.DynamicDrawUsage);
  m.motion.push(t=>{
    if(!group.visible)return;
    const values=attr.array;
    for(let i=0;i<values.length;i+=3) {
      const x=origin[i],y=origin[i+1];
      values[i+1]=y*(1+.34*sin(t*4.06+x*3.1));
      values[i+2]=origin[i+2]+.3*sin((x+group.position.x)*.8+t*1.4);
    }
    attr.needsUpdate=true;
  });
  for (const s of sides) {
    const x=s*width*.918;
    b.pole(x,0,.358,.64,signal,-.15,.232,8);
    b.pole(x,0,.26,.068,iron,.29,.26,8);
    b.pole(x,0,.046,.967,iron,.481,.046,6);
    lit.t([x-.57,1.01,0],[x+.57,1.01,0],[x,1.98,0],signal);
    lit.t([x-.42,1.096,.013],[x+.42,1.096,.013],[x,1.80,.013],0x233136);
    lit.box(x,1.473,.038,.085,.221,.042,signal);
    lit.box(x,1.241,.038,.085,.081,.042,signal);
  }
  return parts;
}


function ship(o,m,r) {
  const parts=panels(),{b,hot:lit,group}=parts;
  const navy=choose([0x183744,0x263e48,0x243b39],r);
  const paint=choose([0xc7482b,0xb03d2a,0xd55927],r);
  const deck=0x5b625b, rail=0xe7dcbf, steel=0x53676a, flax=0xeddcba;
  const scale=o.hw/2.55, length=o.hz/10.4;
  // A 20.8 by 5.1 m river freighter, seen approaching bow-first. The full
  // beam, transom and stem match the rectangular solid used in voyage.js.
  const stations=[[-1.42,10.39],[1.42,10.39],[2.13,9.97],[2.42,9.31],[2.49,8.48],
    [2.49,-9.41],[2.14,-10.04],[1.71,-10.32],[-1.71,-10.32],
    [-2.14,-10.04],[-2.49,-9.41],[-2.49,8.48],[-2.42,9.31],[-2.13,9.97]];
  const pt=(i,y,w,zScale=1)=>[stations[i][0]*w,y,stations[i][1]*zScale];
  const belt=(y0,y1,w0,w1,c,d0,d1)=>{
    for(let i=0;i<stations.length;i++) {
      const j=(i+1)%stations.length;
      b.q(pt(i,y0,w0,d0),pt(j,y0,w0,d0),pt(j,y1,w1,d1),pt(i,y1,w1,d1),c,.965+.07*r());
    }
  };
  belt(-.79,.356,.824,.947,paint,.94,.982);
  belt(.355,1.33,.947,1,navy,.982,1);
  belt(1.33,1.42,1.008,1.008,ivory,1,1);
  belt(1.42,1.546,1.016,1.016,rubber,1,1);
  for(let i=0;i<stations.length;i++) b.t([0,1.53,0],pt(i,1.53,1.015),pt((i+1)%stations.length,1.53,1.015),deck);

  for(const s of sides) {
    // White draught marks, a worn gunwale and the black rubbing strake.
    for(let j=0;j<6;j++) {
      b.box(s*1.07,.423+j*.122,10.23+j*.024,j%2?.161:.265,.039,.037,ivory);
    }
    b.box(s*2.444,1.01,0,.116,.147,17.8,rubber);
    b.box(s*2.47,1.56,0,.12,.064,17.9,0x807d68);
    b.box(s*2.28,1.573,.054,.149,.059,16.9,0xe29d3c);
    for(let i=0;i<11;i++) {
      const z=8-i*1.62;
      b.pole(s*2.38,z,.027,.79,rail,1.54,.027,5);
    }
    for(const y of [1.907,2.306]) b.beam([s*2.38,y,-8.22],[s*2.38,y,8.022],.028,rail,5);
    for(const z of [-8.11,-4.88,.7,6.51]) {
      ring(b,s*2.479,.873,z,.346,.111,'x',rubber,false,12,5);
      b.beam([s*2.5,1.13,z-.13],[s*2.36,1.76,z+.159],.023,rope,5);
    }
    for(let n=0;n<21;n++) {
      const z=8-16*r(),l=.1+.39*r();
      b.t([s*2.483,1.28,z],[s*2.483,1.28,z+.074],[s*2.446,1.28-l,z+.07],0x814334,.76);
    }
    // Foredeck double bollards, hawsers and navigation lanterns.
    for(const z of [-9.24,8.79]) {
      b.box(s*1.811,1.592,z,.574,.113,.716,iron);
      for(const dz of [-.186,.186]){
        b.pole(s*1.811,z+dz,.126,.31,iron,1.64,.126,8);
        b.pole(s*1.811,z+dz,.154,.064,rubber,1.94,.154,8);
      }
    }
    b.beam([s*1.82,1.76,8.85],[s*1.02,1.688,10.07],.038,rope,6);
    b.beam([s*1.82,1.81,8.92],[s*1.12,1.724,10.13],.033,flax,6);
    b.pole(s*1.481,9.937,.055,.839,rail,1.532,.051,7);
    b.pole(s*1.481,9.937,.137,.097,iron,2.318,.134,8);
    const col=s<0?0x32ffb4:0xff3f27;
    lit.pole(s*1.481,9.937,.117,.171,col,2.392,.099,8);
    if(m.night)m.glow(group,s*1.48,2.48,10.025,col,1.72,.9);
  }
  // Hawse holes, front rubber bumper and the anchor winch.
  b.box(0,1.188,10.401,2.92,.133,.079,iron);
  const name=['DUNAJ','TATRA','ORAVA','NITRA'][m.vessel++%4];
  const plate=signPanel(name,.962,.257,{bg:null,border:false,pad:5,size:84,weight:900});
  plate.position.set(0,.886,10.332);
  plate.rotation.x=.183;
  group.add(plate);
  for(const x of [-.67,.67]) {
    ring(b,x,.926,10.33,.131,.035,'z',0x667174,false,10,4);
    b.beam([x,.926,10.29],[x,.926,10.35],.107,rubber,10);
    for(let i=0;i<5;i++) {
      b.box(x,.94+i*.124,10.355+.018*i,.048,.12,.064,0x93603f);
    }
  }
  b.box(0,1.643,8.862,1.686,.189,.917,0x384645);
  b.beam([-.758,1.977,8.859],[.758,1.977,8.859],.225,0x896a46,10);
  for(const x of [-.743,-.151,.151,.743]) b.beam([x-.039,1.977,8.859],[x+.039,1.977,8.859],.344,steel,11);
  for(let j=0;j<10;j++) {
    const x=(j<5?-.662:.211)+(j%5)*.103;
    b.beam([x,1.977,8.859],[x+.078,1.977,8.859],.269,rope,9);
  }
  for(const s of sides){
    b.box(s*.871,1.868,8.867,.263,.673,.688,paint);
    b.box(s*.871,2.206,8.867,.312,.095,.743,iron);
  }

  // Ribbed containers with gaskets, keeper bars and corner castings.
  const colors = [0xaf3b27,0xdca039,0x317686,0x538271,0xac5c34,0x9ca99e];
  const first=Math.floor(r()*colors.length);
  for(let j=0;j<4;j++) {
    const side=j%2?1:-1, x=side*1.028,z=j<2?4.573:-.72;
    const c=colors[(first+j)%colors.length], edge=shade(c,.62);
    b.box(x,2.633,z,1.89,2.09,5.124,c);
    for(const s of sides) {
      b.box(x+s*.933,3.669,z,.105,.104,5.18,edge);
      b.box(x+s*.933,1.603,z,.107,.099,5.18,edge);
      for(const a of sides)b.box(x+s*.927,2.63,z+a*2.545,.126,2.166,.122,edge);
    }
    for(let i=0;i<20;i++) {
      b.box(x+side*.958,2.639,z-2.284+i*.242,.089,1.914,.087,shade(c,1.12));
      b.box(x,3.687,z-2.284+i*.242,1.722,.067,.111,shade(c,.84));
    }
    if(j>=2)continue;
    b.box(x,2.651,z+2.568,.049,1.982,.023,iron);
    for(const i of [-.728,-.214,.214,.728]){
      b.box(x+i,2.644,z+2.611,.045,2.001,.064,0xc0c1ad);
      b.box(x+i+.058,2.273,z+2.664,.179,.048,.079,steel);
      for(const y of [1.79,3.43])b.box(x+i,y,z+2.64,.121,.11,.08,0x5c6358);
    }
    b.box(x+.442,3.182,z+2.582,.281,.189,.028,0xf5c963);
    for(let n=0;n<3;n++)b.box(x-.435,3.291-n*.079,z+2.583,.315-n*.041,.043,.033,ivory);
  }

  // The wheelhouse is raised above the load. A projecting brow shields
  // the inclined blue glass. After dark, the companionway stays lit.
  b.box(0,2.662,-5.535,3.67,2.223,3.94,flax);
  b.box(0,1.806,-5.535,3.793,.4,4.049,paint);
  b.box(0,3.663,-5.472,4.62,.177,4.61,navy);
  b.box(0,4.193,-5.527,3.953,1.022,3.77,ivory);
  for (const s of sides) {
    b.box(s*1.858,2.593,-4.526,.085,1.685,.841,navy);
    b.box(s*1.91,2.892,-4.526,.039,.658,.558,0x53787c);
    b.box(s*1.92,2.493,-4.232,.057,.058,.131,signal);
    for(const z of [-6.727,-5.521]) {
      b.box(s*1.862,2.945,z,.077,.736,.916,iron);
      (m.night?lit:b).box(s*1.91,2.953,z,.06,.612,.778,m.night?0xffbe5b:0x4a7680);
    }
    for(let j=0;j<4;j++) {
      const z=-6.827+j*.856;
      b.box(s*1.99,4.415,z,.061,.828,.836,iron);
      (m.night&&j===3?lit:b).box(s*2.022,4.414,z,.03,.732,.728,m.night&&j===3?0xffd480:0x3c656a);
    }
    ring(b,s*1.981,2.458,-6.177,.301,.073,'x',hot,true,16);
    b.pole(s*1.268,-8.11,.304,2.7,steel,1.54,.28,10);
    b.pole(s*1.268,-8.11,.308,.493,paint,3.83,.303,10);
    b.pole(s*1.268,-8.11,.284,.553,iron,4.318,.276,10);
    b.beam([s*1.268,4.827,-8.11],[s*1.268,5.11,-8.33],.267,rubber,10);
    b.beam([s*2.138,3.758,-7.41],[s*2.138,4.394,-7.41],.027,rail,5);
    b.beam([s*2.138,4.394,-7.41],[s*2.138,4.394,-3.229],.031,rail,5);
    for(let n=0;n<4;n++)b.pole(s*2.133,-3.242-n, .024,.67,rail,3.732,.024,5);
    b.box(s*1.843,4.986,-3.148,.406,.232,.304,iron);
    lit.box(s*1.843,4.986,-2.974,.31,.152,.075,0xffdfa1);
    if(m.night)m.glow(group,s*1.843,4.986,-2.934,0xffd48d,1.371,.77);
  }
  for(let i=-2;i<=2;i++) {
    const x=i*.771;
    b.box(x,4.486,-3.612,.739,.868,.079,iron);
    const c=m.night?(i===0?0x80502e:0xffc170):0x36626d;
    (m.night?lit:b).box(x,4.478,-3.557,.651,.746,.052,c);
    b.beam([x-.22,4.146,-3.522],[x+.082,4.641,-3.522],.017,iron,4);
  }
  b.box(0,4.942,-5.437,4.36,.216,4.34,ivory);
  b.box(0,5.051,-5.437,4.403,.093,4.388,paint);
  b.pole(0,-5.456,.393,.323,navy,5.074,.304,9);
  b.pole(0,-5.456,.099,.793,rail,5.362,.071,7);
  lit.pole(0,-5.456,.133,.191,0xffd179,6.084,.119,7);
  const scanner = new Batch();
  scanner.box(0,0,0,2.142,.133,.169,ivory);
  scanner.box(0,.098,0,.487,.133,.297,steel);
  mount(group,scanner,m.body,'Radar',true).position.set(0,5.85,-5.456);
  for(const s of sides)b.beam([s*1.541,5.041,-6.625],[s*1.652,6.261,-6.83],.022,iron,4);
  // A small tricolour on the stern flagstaff.
  b.beam([0,1.411,-10.07],[0,4.27,-10.62],.034,rail,6);
  for(let i=0;i<3;i++){
    const flag=(u,v)=>[.153*sin(4.6*u),4.205-.205*(i+v)-.11*u,-10.612-1.11*u];
    for(let k=0;k<6;k++){
      const a=k/6,bx=(k+1)/6;
      b.q(flag(a,0),flag(a,1),flag(bx,1),flag(bx,0),[ivory,0x1664ac,0xe73932][i]);
    }
  }
  // Turbulent V at the bow and long foamy propeller streaks behind the stern.
  const foam=new Batch();
  for(const s of sides){
    const edge=(u,k,h)=>[s*(1.417+1.106*(1-Math.exp(-u*16))+u*1.68+k), h,10.193-23.596*u];
    for(let i=0;i<82;i++){
      const u=i/82,v=(i+1.3)/82;
      const w=(.2+r()*.62)*(1-u*.68),h=.08+.27*r()*(1-u)**3;
      foam.q(edge(u,-.064,.041),edge(v,-.1,.052),edge(v,w,h*.7),edge(u,w*.76,h),pale,.72+r()*.33);
      if(r()<.7)foam.t(edge(u,w,h),edge(v,w*.81,h*.72),edge(u,w+.22*r(),.046),white);
      if(i<14){
        const y=.112+r()*.48;
        foam.t(edge(u,w*.66,y),edge(u,w*.66+.129,y),edge(v,w*.92,y+.213*r()),white);
      }
    }
  }
  for(let i=0;i<134;i++){
    const u=r(),x=(r()-.5)*(3.53+u*1.96),z=-9.268-7.42*u;
    foam.t([x,.062,z],[x+.17+r()*.14,.065,z],[x+.066,.102,z-.34-r()*.976],pale,1-u*.68);
  }
  mount(group,foam,m.foam,'Brázda');
  group.scale.set(scale,1,length);
  return parts;
}


function materials(night) {
  let halo;
  const lights=new Map();
  return {
    night, motion:[], vessel:0,
    body:opaque({emissive:night?0x0b1216:0x050401}),
    flat:unlit({toneMapped:false}),
    foam:unlit({transparent:true,opacity:night?.58:.76,depthWrite:false,toneMapped:false}),
    glow(parent,x,y,z,color,size,opacity,name='Žiara') {
      halo??=softTexture();
      const key=color+'-'+opacity;
      if(!lights.has(key))lights.set(key,new T.SpriteMaterial({
        map:halo,color,opacity,transparent:true,depthWrite:false,
        blending:T.AdditiveBlending,toneMapped:false
      }));
      const glow=new T.Sprite(lights.get(key));
      glow.position.set(x,y,z);
      glow.scale.setScalar(size);
      glow.name=name;
      parent.add(glow);
    }
  };
}

const builders={gate,pack:crate,tools:crate,rock,log,shoal,rescue,wave,ship};

export function makeFleet(course) {
  const {s}=course;
  const root=new T.Group(),m=materials(s.night),items=[],models=new Map();
  root.name='Na rieke';
  const rand=rng(4137+s.i*193);
  for(const o of course.objects){
    if(o.type==='pier')continue;  // Rendered with the bridge by generateBanks.
    const type=o.type;
    const variant=type==='log'||type==='rock'?o.id%4:type==='wave'||type==='ship'?o.id:0;
    const key=type+variant;
    const original=models.get(key);
    let group;
    if(original){
      group=original.group.clone();
      group.scale.x=o.hw/original.width;
    }else{
      const parts=builders[type](o,m,rand);
      group=parts.group;
      mount(group,parts.b,m.body,'Telo',true);
      mount(group,parts.hot,m.flat,'Reflexy');
      mount(group,parts.foam,m.foam,'Pena');
      models.set(key,{group,width:o.hw});
    }
    group.name=type+' '+o.id;
    group.visible=false;
    root.add(group);
    const find=name=>group.getObjectByName(name);
    items.push({o,group,marker:find('Značka'),waveArm:find('Volanie'),sparks:find('Iskry'),
      flare:find('Svetlica'),radar:find('Radar'),wake:find('Brázda'),foam:find('Pena'),
      collected:1,seen:false});
  }

  function update(r,t,dt,water) {
    const {leg}=r, slots=water?.u.waves.value;
    let used=0;
    for(const item of items) {
      const {o,group,marker,foam}=item;
      // Use the simulation clock even when the camera or UI pauses the game.
      const {d,x}=o.drift?position(o,leg.time):o, ahead=d-leg.d;
      const isWave=o.type==='wave';
      group.visible=ahead>=-34 && ahead<=(isWave?115:174);
      if(!group.visible)continue;
      if(isWave && slots && used<slots.length)slots[used++].set(-d,1,0);

      const phase=t*2.15+o.phase;
      group.position.set(axis(s,d)+x,0,-d);
      if(marker) {
        const rescue=o.type==='rescue';
        if(leg.done[o.id]===1){
          // Do not play collection effects for items already gone in a save.
          item.collected=item.seen?min(1,item.collected+dt*4.4):1;
          group.visible=item.collected<1;
          if(!group.visible)continue;
        }else{
          item.collected=0;
          item.seen=true;
        }
        group.scale.setScalar(1-item.collected);
        group.position.y=.047*sin(phase)+item.collected*.9;
        group.rotation.z=.049*sin(phase+.6);
        group.rotation.x=.032*cos(phase*1.4);
        const zoom=1+(rescue?.78:.54)*smooth(14,68,ahead);
        marker.position.y=(rescue?2.16:1.98)+.1*sin(phase*1.28)+.73*(zoom-1);
        marker.scale.setScalar((rescue?1.2:1)*zoom*smooth(.5,4,ahead)*(1-smooth(88,125,ahead)));
        marker.visible=ahead>.5&&ahead<125;
        if(rescue){
          item.waveArm.rotation.z=.22+.47*sin(phase*2.48)+.09*sin(phase*1.22);
          item.flare.scale.setScalar(4.4+.58*sin(t*12)+.32*sin(t*26));
          item.sparks.scale.y=.92+.13*sin(t*9)+.15*sin(t*18);
          item.sparks.rotation.z=.13*sin(t*3);
        }
      }else if(o.type==='ship'){
        const yaw=-atan(slope(s,d));
        // A straight hull follows the local tangent. Preserve its projected
        // width and length in the river's collision coordinates.
        group.rotation.y=yaw;
        group.scale.set(o.hw/2.55*cos(yaw),1,o.hz/10.4/cos(yaw));
        group.position.y=.031*sin(phase*.59);
        item.radar.rotation.y=t*1.6;
        item.wake.scale.set(1+.013*sin(phase*2),1+.32*sin(phase),1);
      }else if(o.type==='log'){
        group.position.y=.025*sin(phase);
        group.rotation.x=.083*sin(phase*.7);
        group.rotation.z=.008*sin(phase);
      }else if(o.type==='gate'){
        group.position.y=.025*sin(phase*.73);
      }
      if(foam){
        foam.visible=ahead<80&&(!marker||item.collected===0);
        if(marker){
          // The pickup ring lies on the water even as the crate rolls.
          foam.quaternion.copy(group.quaternion).invert();
          foam.position.y=-group.position.y;
        }
        foam.scale.set(1+.021*cos(phase),1,1+.046*sin(phase*1.45));
      }
    }
    if(slots)while(used<slots.length)slots[used++].set(99999,0,0);
    for(const move of m.motion)move(t);
  }

  function dispose() {
    disposeTree(root);
    items.length=0;
    m.motion.length=0;
    models.clear();
  }
  return {root,update,dispose};
}
