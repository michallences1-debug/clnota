import * as T from 'three';
import {skin,workshop} from './landmarks.js';
import {buses,busSize as coach} from './sala-bus-layout.js';

const {cos,sin,PI}=Math,signs=[-1,1];
const length=coach.length*.5,width=coach.width*.5;
const front=length-coach.frontOverhang,rear=front-coach.wheelbase;
const graphite=0x20272a,gasket=0x151b1e,steel=0x99a3a6,chrome=0xc6cece;
const glass=22,enamel=23;
const travellers=[
  // x, z, direction of gaze in radians from +X, scale, coat, trousers, luggage
  [-23.53,-22.99,-.92,.941,0xa65740,0x293848,'case'],
  [-29.61,-22.92,-.22,1.016,0x405e6f,0x555653,'pack'],
  [-24.57,-38.99,-.37,.961,0xc0ad85,0x3e4744,'phone'],
  [-58.08,-53.26,2.1,1.005,0x53664c,0x374051,'case']
];

// The contact terms are part of the existing paving shader. They preserve
// the joint pattern underneath and need no sorted planes or shadow textures.
const point=({x,z})=>'vec2('+x.toFixed(3)+','+z.toFixed(3)+')';
export const busFinish=/* glsl */ `
  if (tag==22.) {
    // Opaque tinted glass. Reflection direction follows the moving eye.
    vec3 n=normalize(vNormal),eye=normalize(vViewPosition);
    vec3 ray=inverseTransformDirection(reflect(-eye,n),viewMatrix);
    float edge=1.-abs(dot(eye,n));
    float light=smoothstep(-.046,.18,ray.y);
    vec3 horizon=mix(vec3(.006,.011,.012),vec3(.113,.177,.225),light);
    diffuseColor.rgb=.64*diffuseColor.rgb+horizon*(.61+1.12*edge*edge);
    patina=.21;
    alloy=.14;
  } else if (tag==23.) {
    diffuseColor.rgb*=1.+.118*broad+.046*small-.11*run;
    patina=.38;
    alloy=.09;
  } else if (tag==20.) {
    float gap=100.;
    ${buses.map(bus=>`{
      vec2 d=abs(P.xz-${point(bus)})-vec2(5.68,1.098);
      gap=min(gap,max(d.x,d.y));
    }`).join('\n')}
    diffuseColor.rgb*=1.-.77*(1.-smoothstep(-.28,.73,gap))*
      (1.-smoothstep(355.,438.,length(vViewPosition)));
  } else if (tag==19.) {
    float contact2=100.;
    ${travellers.map(([x,z])=>`{
      vec2 d=P.xz-${point({x,z})};
      contact2=min(contact2,dot(d,d));
    }`).join('\n')}
    diffuseColor.rgb*=1.-.46*(1.-smoothstep(0.,.213,contact2))*
      (1.-smoothstep(80.,138.,length(vViewPosition)));
  }
`;

// One rigid frame per vehicle or person, baked into the shared vertex batch.
// The driver's forward direction is +X and the kerb is on the right, +Z.
function frame(b,x,y,z,angle,scale=1){
  const c=cos(angle)*scale,s=sin(angle)*scale;
  const p=([u,h,v,f])=>[x+c*u-s*v,y+h*scale,z+s*u+c*v,f];
  function face(col,v,tag=skin.plain){
    b.coat(tag);b.face(col,v.map(p));
  }
  function loft(col,lower,upper,tag=skin.plain,open=false){
    b.coat(tag);b.extrude(col,lower.map(p),upper.map(p),1,open);
  }
  function beam(a,d,r,col,depth=r){
    b.coat(skin.plain);b.beam(p(a),p(d),r*scale,col,depth*scale);
  }
  function box(u,h,v,w,t,d,col,tag=skin.plain){
    const row=a=>[[u-w*.5,a,v+d*.5],[u+w*.5,a,v+d*.5],[u+w*.5,a,v-d*.5],[u-w*.5,a,v-d*.5]];
    loft(col,row(h-t*.5),row(h+t*.5),tag);
  }
  function side(z,left,right,base,top,col,tag){
    const points=[[left,base,z],[right,base,z],[right,top,z],[left,top,z]];
    face(col,z>0?points:points.reverse(),tag);
  }
  return {face,loft,beam,box,side};
}

function wheel(g,x,q,fine){
  const r=.488,n=fine?16:8;
  const at=(i,rad,depth)=>[x+rad*cos(i*2*PI/n),r+rad*sin(i*2*PI/n),q*depth];
  // The wheel sits in a dark recessed arch, inset from the metal lip.
  const inside=x<0?.631:.929;
  const section=fine?
    [[r,inside,0x171b1e],[r,1.168,0x272b2c],[.444,1.224,0x212426],
      [.32,1.23,0xa1a8a9],[.285,1.235,0x576065],[.234,x<0?1.191:1.236,0x848e94],
      [.139,x<0?1.187:1.249,0xc0c5c6],[.093,1.256]]:
    [[r,inside,gasket],[r,1.214,gasket],[.31,1.219]];
  for(let j=1;j<section.length;j++){
    const [a,b,col]=section[j-1],[u,v]=section[j];
    for(let i=0;i<n;i++){
      const vs=[at(i,a,b),at(i+1,a,b),at(i+1,u,v),at(i,u,v)];
      g.face(col,q>0?vs:vs.reverse());
    }
  }
  const cap=([a,b])=>{
    const v=Array.from({length:n},(_,i)=>at(i,a,b));
    g.face(steel,q>0?v:v.reverse());
  };
  cap(section.at(-1));
  if(fine){
    for(let i=0;i<n;i+=2){
      const holes=[at(i-.39,.237,1.24),at(i+.39,.237,1.24),
        at(i+.23,.187,1.246),at(i-.23,.187,1.246)];
      g.face(0x394043,q>0?holes:holes.reverse());
    }
    g.box(x-.637,.342,q*1.044,.045,.434,.328,graphite);
  }
}

function sidePanels(g,q,stripe,fine){
  const z=q*(width-.011);
  const panel=(rise,a,b,low,high,tone,tag=enamel)=>g.side(z+rise*q,a,b,low,high,tone,tag);
  // Below the sill the bodywork is split around both actual wheel openings.
  const rim=.601,y=.488;
  for(const [a,b] of [[-5.826,rear-rim],[rear+rim,front-rim],[front+rim,5.745]]){
    panel(.001,a,b,.258,1.104,stripe);
    panel(.004,a,b,.253,.309,graphite);
  }
  for(const axis of [rear,front]){
    const steps=fine?10:4;
    const arc=(i,r,v)=>[axis+r*cos(PI*i/steps),y+r*sin(PI*i/steps),z+q*v];
    for(let i=0;i<steps;i++){
      const a=arc(i,rim,.001),b=arc(i+1,rim,.001);
      g.face(stripe,[b,a,[a[0],1.104,a[2]],[b[0],1.104,b[2]]],enamel);
      g.face(graphite,[arc(i,rim,.004),arc(i+1,rim,.004),arc(i+1,.549,.004),arc(i,.549,.004)]);
    }
    for(const s of signs){
      const end=axis+s*rim;
      panel(.004,end-.052*(s>0),end+.052*(s<0),.258,y,graphite);
    }
    wheel(g,axis,q,fine);
  }
  panel(.002,-5.825,5.744,1.098,1.179,stripe);
  panel(.003,-5.825,5.744,1.189,1.211,stripe);
  const breaks=[-5.74,-4.12,-2.36,-.798,.88,2.536,4.145,5.653];
  for(let i=1;i<breaks.length;i++){
    const a=breaks[i-1]+.035,b=breaks[i]-.035;
    panel(.004,a,b,i===7?1.094:1.497,2.886,i%2?0x344c55:0x2d4551,glass);
    if(fine&&i<7){
      panel(.005,a,b,2.711,2.751,0x273b42,glass);
      panel(.006,a,b,1.496,1.534,graphite);
    }
  }
  if(q>0){
    for(const u of [-1.27,5.204]){
      const w=coach.door*.5;
      panel(.007,u-w-.068,u+w+.068,.288,2.947,gasket);
      panel(.008,u-w,u+w,coach.access,2.865,steel);
      panel(.009,u-w+.024,u+w-.024,coach.access+.035,2.828,gasket);
      panel(.01,u-w+.054,u+w-.054,.438,2.736,0x293e41,glass);
      if(!fine)continue;
      panel(.011,u-w+.04,u+w-.04,1.134,1.186,graphite);
      panel(.011,u-w+.04,u+w-.04,.367,.391,0xecc675);
      for(const h of [.65,2.423])panel(.011,u+w-.052,u+w+.05,h,h+.123,0x3b4142);
      panel(.011,u-w-.144,u-w-.085,1.209,1.284,0xc7a950);
    }
  }
  if(!fine)return;
  // Hinged luggage hatches, flush latches, running markers and a rear intake.
  for(const a of [-4.33,-2.015,-.612,1.085,2.757,4.132]){
    panel(.005,a,a+.012,.316,1.096,0x354953);
    if(a>=-.612&&a<2.75)panel(.006,a+.694,a+.86,.98,1.018,graphite);
  }
  for(const u of [-5.47,-1.876,2.46,4.388]){
    panel(.006,u-.078,u+.078,.416,.495,graphite);
    panel(.007,u-.061,u+.061,.43,.48,0xe99842);
  }
  for(let i=0;i<8;i++){
    const Y=.467+i*.063;
    panel(.005,-5.681,-4.511,Y,Y+.029,0x333f43);
  }
}

function shell(g,paint,stripe,fine){
  // Layer the rounded corners, glazed belt and roof along common rings.
  // Leave the bottom side panels out to keep the wheel arches hollow.
  const row=(y,t=0,w=width-.011)=>{
    const rim=[[-5.826,y,w],[5.745,y,w],[5.931-t*.46,y,w-.068],
      [length-t,y,w-.281],[length-t,y,-w+.281],[5.931-t*.46,y,-w+.068],
      [5.745,y,-w],[-5.826,y,-w],[-5.995,y,-w+.06],
      [-length,y,-w+.233],[-length,y,w-.233],[-5.995,y,w-.06]];
    return rim;
  };
  let prev=row(.258);
  function band(top,c,partial=false){
    for(let i=0;i<top.length;i++){
      if(partial&&(i===0||i===6))continue;
      const j=(i+1)%top.length;
      g.face(c,[prev[i],prev[j],top[j],top[i]],enamel);
    }
    prev=top;
  }
  band(row(.329),graphite,true);
  band(row(1.104),stripe,true);
  band(row(1.372,.02144),paint);
  band(row(2.998,.15152),gasket);
  band(row(3.128,.175),paint);
  band(row(3.202,.213,1.173),paint);
  g.face(paint,prev,enamel);
  g.box(0,.733,0,11.774,.807,1.62,0x1e2528);
  g.box(.131,3.257,0,3.817,.127,1.602,0x9ea5a4);
  g.box(.131,coach.height-.08,0,3.682,fine?.156:.16,1.501,paint,enamel);
  if(!fine)return;
  for(const x of [-4.064,3.988]){
    g.box(x,3.225,0,.92,.046,.68,graphite);
    g.box(x,3.261,0,.842,.046,.619,0xc3c7c2);
  }
  for(const x of [-.953,.123,1.197]){
    const rotor=(k,r,y)=>[x+cos(PI*k/6)*r,y,sin(PI*k/6)*r];
    g.face(0x465357,Array.from({length:12},(_,k)=>rotor(k,.409,coach.height-.001)));
    for(let i=0;i<6;i++)g.face(0x828d8c,[rotor(i*2,.09,coach.height),
      rotor(i*2+.236,.381,coach.height),rotor(i*2+1.042,.351,coach.height)]);
  }
  for(const q of signs)for(let i=0;i<3;i++)
    g.side(.752*q,-1.63,1.93,3.34+i*.034,3.355+i*.034,graphite);
}

function nose(g,fine){
  // The windscreens and wipers use the same raked plane as the shell.
  const p=(z,y,d)=>[length+d-.08*Math.max(0,y-1.104),y,z];
  const front=(col,pts,d,tag=skin.plain)=>g.face(col,pts.map(([z,y])=>p(z,y,d)),tag);
  const panel=(a,b,h,H,d,col,tag)=>front(col,[[b,h],[a,h],[a,H],[b,H]],d,tag);
  front(gasket,[[.982,.866],[.716,.781],[-.716,.781],[-.982,.866],
    [-.982,2.966],[.982,2.966]],.002);
  front(0x2a424c,[[.958,.967],[.732,.894],[-.732,.894],[-.958,.967],
    [-.958,2.513],[.958,2.513]],.005,glass);
  panel(-.91,.91,2.566,2.917,.006,0x242c2c,glass);
  panel(-.871,.871,2.593,2.889,.008,0x111618);
  panel(-.568,.568,.409,.595,.003,gasket);
  panel(-.279,.279,.467,.594,.005,0xe2e1d6);
  for(const q of signs){
    const lens=(tone,points,depth)=>front(tone,points.map(([z,y])=>[z*q,y]),depth);
    lens(graphite,[[.586,.569],[.97,.499],[.97,.801],[.759,.763]],.004);
    lens(0xb7cbd0,[[.64,.604],[.932,.559],[.928,.742],[.763,.723]],.008);
    if(!fine)continue;
    lens(0xecefe6,[[.633,.679],[.907,.655],[.93,.697],[.714,.711]],.009);
    lens(0xed9742,[[.93,.569],[.957,.556],[.957,.755],[.932,.744]],.01);
    panel(.827*q,.934*q,.381,.443,.008,0xb1bdba);
    panel(.809*q,.946*q,3.011,3.039,.016,0xe2dbbc);
    const pivot=p(.401*q,.896,.028),elbow=p(.18+.362*q,1.474,.031);
    g.beam(pivot,elbow,.027,graphite);
    g.beam(p(-.092+.362*q,1.125,.037),p(.457+.362*q,1.823,.037),.031,gasket);
    // Offset twin long-arm mirrors are above the walking clearance.
    g.beam([5.586,2.926,1.23*q],[5.847,2.908,1.504*q],.063,gasket);
    g.beam([5.847,2.908,1.504*q],[5.951,2.682,1.536*q],.06,gasket);
    g.box(5.931,2.469,1.536*q,.181,.513,.2,graphite);
    g.box(5.837,2.506,1.536*q,.014,.37,.175,0x8caaad,glass);
    g.box(5.837,2.287,1.536*q,.014,.057,.175,0x709199,glass);
  }
  if(!fine)return;
  for(let i=0;i<3;i++)panel(-.671,.671,.691+i*.026,.703+i*.026,.005,graphite);
  panel(-.274,-.237,.473,.589,.006,0x395b83);
}

function tail(g,paint,fine){
  const panel=(a,b,h,H,d,col,tag)=>g.face(col,[[-length-d,h,a],[-length-d,h,b],
    [-length-d,H,b],[-length-d,H,a]],tag);
  panel(-.961,.961,1.642,2.858,.003,0x2d4347,glass);
  panel(-.774,.774,.713,1.514,.004,paint,enamel);
  panel(-.234,.279,.484,.608,.005,0xe4e2d6);
  for(const q of signs){
    panel(.793*q,1.021*q,.458,1.369,.003,graphite);
    panel(.815*q,.996*q,.495,1.302,.005,0xab2822);
    panel(.818*q,.992*q,.817,.938,.007,0xd78b30);
    panel(.826*q,.982*q,.686,.799,.007,chrome);
    panel(.824*q,1.012*q,2.994,3.049,.004,0x932922);
  }
  if(!fine)return;
  panel(-.341,.341,2.894,2.955,.004,0xa21c21);
  for(let i=0;i<10;i++)panel(-.684,.684,.784+i*.049,.806+i*.049,.006,0x3e4547);
  panel(-.179,.179,1.423,1.468,.006,graphite);
}

function vehicle(b,bus,fine){
  const g=frame(b,bus.x,coach.road,bus.z,bus.direction>0?0:PI);
  const paint=bus.bay===2?0xe5e8e4:0xd9e1e2;
  const stripe=bus.bay===2?0x227e8b:0x295a83;
  shell(g,paint,stripe,fine);
  for(const q of signs)sidePanels(g,q,stripe,fine);
  nose(g,fine);
  tail(g,paint,fine);
}

function passenger(b,[x,z,heading,scale,coat,pants,bag],index){
  const g=frame(b,x,.116,z,heading,scale);
  const skinTone=[0xd4a180,0xb27f62,0xe0b291,0xc8906d][index];
  const hair=[0x4e3a2f,0x483a31,0xb29362,0x736962][index];
  const stance=index%2?1:-1;
  function shape(color,rows,n=8){
    const layers=rows.map(([u,h,v,r,t])=>Array.from({length:n},(_,i)=>
      [u+r*cos(i*2*PI/n),h,v-t*sin(i*2*PI/n)]));
    for(let i=1;i<layers.length;i++)g.loft(color,layers[i-1],layers[i],skin.plain,true);
    g.face(color,layers.at(-1));
  }
  for(const q of signs){
    const f=q*stance;
    const knee=[.046+.036*f,.5,.117*q];
    g.beam([.012,.884,.091*q],knee,.154,pants,.139);
    g.beam(knee,[.079*f,.113,.148*q],.113,pants,.101);
    g.box(.074*f+.052,.066,.148*q,.24,.093,.116,0x403e39);
    g.box(.074*f+.052,.018,.148*q,.252,.036,.122,0xb9b5aa);
  }
  shape(coat,[[.012,.795,0,.131,.18],[.011,.972,0,.115,.163],
    [0,1.311,0,.137,.199],[.01,1.38,0,.124,.198],[.025,1.437,0,.085,.097]]);
  g.beam([.149,.806,0],[.133,1.374,0],.011,0x4b4d4b);
  const head=bag==='phone'?.087:.043;
  shape(skinTone,[[.037,1.407,0,.058,.07],[.049,1.518,0,.063,.071],
    [head+.022,1.54,0,.087,.081],[head,1.635,0,.115,.093],[head-.005,1.706,0,.104,.089]]);
  shape(hair,[[head-.009,1.664,0,.115,.099],[head-.019,1.722,0,.112,.097],
    [head-.017,1.758,0,.065,.067]]);
  g.box(head-.088,1.621,0,.062,.1,.152,hair);
  g.box(head+.104,1.59,0,.039,.037,.032,skinTone);
  if(index===0||index===2)g.beam([head-.103,1.664,0],[-.131,1.438,0],.083,hair,.086);
  for(const q of signs){
    g.box(head+.105,1.631,q*.038,.016,.009,.019,0x44332e);
    const start=[.004,1.342,q*.204];
    let elbow=[.031,1.068,q*.232],hand=[.127,.864,.24*q];
    if(bag==='phone'||bag==='pack'&&q<0){
      elbow=[.109,1.093,.218*q];
      hand=bag==='phone'?[.339,1.239,.057*q]:[.176,1.272,-.128];
    }else if(bag==='case'&&q>0){
      elbow=[.069,1.077,.283];
      hand=[.076,.923,.369];
    }
    g.beam(start,elbow,.121,coat,.108);
    g.beam(elbow,hand,.096,coat,.088);
    g.box(...hand,.081,.099,.063,skinTone);
  }
  if(bag==='case'){
    const color=index?0x743c39:0x2a455c;
    for(const q of signs){
      g.box(.073,.737,.37+q*.079,.021,.363,.018,steel);
      g.box(.059,.044,.379+q*.119,.112,.083,.05,graphite);
    }
    g.box(.073,.902,.37,.036,.034,.189,graphite);
    g.box(.072,.343,.37,.225,.539,.341,color);
    for(const q of signs){
      g.box(.072,.564,.37+q*.142,.24,.057,.058,graphite);
      g.box(.072,.144,.37+q*.142,.24,.057,.058,graphite);
      g.box(.067,.344,.37+q*.171,.025,.443,.009,graphite);
    }
    for(let k=-2;k<=2;k++)g.box(.186,.352,.37+.056*k,.014,.366,.015,color);
  }else if(bag==='pack'){
    const cloth=0x9c6c3e;
    shape(cloth,[[-.169,.89,0,.078,.109],[-.194,.953,0,.098,.157],
      [-.194,1.312,0,.109,.15],[-.155,1.391,0,.095,.105]]);
    g.box(-.292,1.05,0,.062,.189,.224,0x785234);
    for(const q of signs){
      g.beam([-.157,1.34,.104*q],[.073,1.416,.132*q],.041,graphite);
      g.beam([.073,1.416,.132*q],[.121,1.197,.141*q],.036,graphite);
    }
  }else{
    g.box(.345,1.263,0,.018,.142,.08,graphite);
    g.box(.334,1.265,0,.006,.118,.074,0x92afb6);
  }
}

// The station already owns the material, night control and disposal.
// Either level costs one opaque draw. No per-person updates or lights.
export function parkedBuses(surface){
  const lod=new T.LOD();
  lod.name='Šaľa · prímestské autobusy';
  lod.position.set(-40.71,0,-37.8);
  for(const fine of [true,false]){
    const b=workshop(false,surface);
    for(const bus of buses)vehicle(b,bus,fine);
    if(fine)travellers.forEach((v,i)=>passenger(b,v,i));
    const mesh=b.finish('Šaľa · nástupištia 2 a 8').children[0];
    mesh.name=fine?'Autobusy a cestujúci':'Autobusy v diaľke';
    mesh.position.copy(lod.position).negate();
    mesh.castShadow=fine;
    mesh.visible=fine;
    lod.addLevel(mesh,fine?0:142,.085);
  }
  lod.addLevel(new T.Group(),475,.08);
  return lod;
}
