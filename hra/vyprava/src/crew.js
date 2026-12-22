import * as T from 'three';
import {selectParts,wood,cloth} from './parts.js';
import {paddleStroke,paddleLength,paddleSide,paddleWave} from './paddle.js';

const {sin,cos,abs,min,max,sqrt,PI}=Math;
const V=(...q)=>new T.Vector3(...q);
const euler = new T.Euler();
const yAxis=V(0,1,0),zAxis=V(0,0,1);
const TAU=2*PI;
const crossGripTurn=new T.Quaternion().setFromAxisAngle(zAxis,-PI*.5);
const shade=(color,k)=>new T.Color(color).multiplyScalar(k);

const roster=[
  {skin:0xc9895f,hair:0x362922,shirt:0x252b30,pants:0x49513e,vest:0xf66b1e,side:-1},
  {skin:0xe9a46e,hair:0x683c27,shirt:0x283331,pants:0x60533e,vest:0xf88a1e,side:1},
  {skin:0xca8251,hair:0x3c2a22,shirt:0x202731,pants:0x695a41,vest:0xed551a,side:-1}
];

// Logical seats are stern, bow, middle. Mesh stations run along the keel,
// stern, middle, bow. This permutation is its own inverse.
const stations=[0,2,1];
const idle={phase:0,stroke:0,lean:0,steer:0,bailing:0};
export function viewerStation(seat,people){
  return Number.isInteger(seat)&&seat>=0&&seat<min(3,people)?stations[seat]:0;
}

function trousers(g,p){
  const c=p.pants;
  g.ball([0,.075,.011],[.176,.081,.132],shade(c,.77),10,4,.72);
  for(const s of [-1,1]){
    const a=[s*.085,.084,0],b=[s*.151,.15,-.366],f=[s*.122,.013,-.492];
    g.rod(a,b,.099,c,9,.076);
    g.ball(b,[.078,.075,.078],c,8,4);
    g.rod(b,f,.071,c,9,.047);
    g.rod([s*.143,.12,-.397],[s*.14,.11,-.407],.072,shade(c,.73),8);
    g.block([s*.201,.153,-.26],[.031,.094,.099],shade(c,.89));
    g.block([s*.221,.19,-.25],[.013,.028,.11],shade(c,.69));
    g.block([s*.132,.009,-.516],[.109,.04,.176],0x191c1e);
    g.ball([s*.132,.032,-.531],[.056,.038,.101],0x342d25,8,4,.72);
    for(let i=0;i<3;i++)g.block([s*.132,.066,-.523-i*.009],[.066,.006,.003],0xab9f75);
  }
}

// A foam panel cut to the chest, with separate webbing, centre zip,
// reflective piping, buckles and a different shoulder tab for each paddler.
function jacket(g,p,k){
  const orange=p.vest,web=0x202729;
  g.loft([[.06,.144,.103],[.17,.145,.116],[.379,.199,.135],[.483,.219,.12],
    [.528,.186,.095],[.565,.079,.077]],p.shirt,12,.83);
  const vest=[
    [.096,.159,.124,0,0,shade(orange,.70)],
    [.134,.17,.138,0,0,shade(orange,.91)],
    [.26,.19,.152,0,0,orange],
    [.398,.21,.157,0,-.005,orange],
    [.49,.199,.142,0,-.005,shade(orange,1.08)],
    [.55,.15,.107,0,-.005,shade(orange,.88)],
    [.57,.092,.084,0,-.007,web]];
  const power=.733;
  const radius=(y,i)=>{
    const hi=vest.findIndex(p=>p[0]>=y);
    if(hi<=0)return vest[0][i];
    const p=vest[hi-1],q=vest[hi];
    return p[i]+(q[i]-p[i])*(y-p[0])/(q[0]-p[0]);
  };
  // Fitted straps follow the foam itself. No detached belts at full lean.
  const at=(x,y,s,extra=.004)=>{
    const f=Math.min(1,abs(x)/radius(y,1));
    const q=Math.pow(1-Math.pow(f,2/power),power/2);
    return [x,y,radius(y,4)+s*(radius(y,2)*q+extra)];
  };
  const ribbon=(x0,x1,y0,y1,w,side,col,extra)=>{
    g.quad(at(x0-w,y0,side,extra),at(x0+w,y0,side,extra),
      at(x1+w,y1,side,extra),at(x1-w,y1,side,extra),col);
  };
  const fabric=g.pos.length/3;
  g.loft(vest,orange,18,power);
  g.project(fabric,(x,y)=>cloth(.5+x*2.23,1-(y-.096)/.474),1.037);
  for(const height of [.145,.298]){
    g.loft([height,height+.036].map(y=>[y,radius(y,1)+.004,radius(y,2)+.004,0,radius(y,4)]),web,18,power);
  }
  g.loft([[.555,.102,.091,0,-.004],[.581,.091,.081,0,-.007]],web,12,.86);
  for(let n=0;n<vest.length-1;n++){
    ribbon(0,0,vest[n][0],vest[n+1][0],.014,-1,web);
    ribbon(0,0,vest[n][0],vest[n+1][0],.002,-1,0x92816d,.006);
  }
  for(const h of [.164,.317]){
    const [x,y,z]=at(0,h,-1,.012);
    g.block([x,y,z],[.088,.043,.022],0x151a1f);
    g.block([x,y,z-.014],[.035,.027,.014],0x41444a);
  }
  for(const s of [-1,1]){
    for(const side of [-1,1]){
      const xs=[.118,.103,.096,.095,.102,.111];
      for(let n=0;n<5;n++){
        ribbon(s*xs[n],s*xs[n+1],vest[n][0],vest[n+1][0],.014,side,web,.006);
      }
      const top=(x,z)=>[x,.57,z];
      g.quad(at(s*.111-.014,.55,side,.006),at(s*.111+.014,.55,side,.006),
        top(s*.124,0),top(s*.096,0),web);
      ribbon(s*.103,s*.108,.483,.52,.0215,side,0xffdb94,.01);
    }
    const [x,y,z]=at(s*.097,.414,1,.009);
    g.block([x,y,z],[.037,.031,.011],0x4b4940);
    g.block([x,y,z+.007],[.021,.008,.006],0x242824);
    g.block(at(s*.096,.349,-1,.009),[.051,.023,.016],0x1e2526);
  }
  g.block([0,.416,.154],[.103,.052,.006],0x8b3d20);
  g.block([0,.416,.16],[.097,.047,.004],0x2a3331);
  // A group of one, two or three reflecting chevrons marks their seat.
  for(let i=0;i<=k;i++){
    const x=(i-k/2)*.024;
    g.quad([x-.011,.404,.164],[x-.001,.427,.164],[x+.011,.427,.164],[x+.001,.404,.164],0xfed994);
  }
}

function face(g,p,k){
  const {hair,skin}=p,beard=k!==1;
  const charcoal=shade(hair,.8);
  const head=[
    [-.115,.029,.035,0,-.045,beard?charcoal:shade(skin,.62)],
    [-.103,.054,.064,0,-.033,beard?hair:shade(skin,.87)],
    [-.079,.071,.084,0,-.024,beard?shade(hair,1.19):shade(skin,.93)],
    [-.067,.076,.087,0,-.022,beard?shade(hair,1.49):skin],
    [-.047,.082,.091,0,-.017,shade(skin,.91)],
    [-.023,.091,.102,0,-.009,shade(skin,.98)],
    [-.008,.094,.103,0,-.007,shade(skin,.92)],
    [.011,.094,.101,0,-.007,shade(skin,.96)],
    [.027,.095,.105,0,-.007,skin],
    [.053,.094,.106,0,-.004,skin],
    [.092,.088,.096,0,0,shade(skin,.85)],
    [.115,.067,.067,0,.005]];
  const power=.83;
  g.loft(head,skin,20,power);
  // Project lids, eyebrows and facial hair onto the curved head. This
  // keeps tiny features flush even from an oblique, eye-level camera.
  function skinAt(x,y,depth){
    const j=max(1,head.findIndex(p=>p[0]>=y)),a=head[j-1],b=head[j];
    const f=(y-a[0])/(b[0]-a[0]);
    const width=a[1]+(b[1]-a[1])*f,d=a[2]+(b[2]-a[2])*f;
    const t=min(.999,abs(x)/width);
    const z=a[4]+(b[4]-a[4])*f-d*Math.pow(1-Math.pow(t,2/power),power*.5);
    return [x,y,z-depth];
  }
  for(const s of [-1,1]){
    const patch=(points,c,extra=.0018)=>g.face(points.map(([x,y])=>skinAt(x*s,y,extra)),c);
    const strip=(a,b,color,d)=>{
      for(let j=1;j<a.length;j++)patch([a[j-1],a[j],b[j],b[j-1]],color,d);
    };
    const iris=(x,y,r,d,color)=>{
      const points=[];
      for(let j=0;j<9;j++)points.push([x+r*cos(TAU*j/9),y+r*.78*sin(TAU*j/9)]);
      patch(points,color,d);
    };
    g.ball([s*.092,-.008,-.002],[.015,.031,.023],shade(skin,.94),9,5);
    g.ball([s*.102,-.007,-.004],[.006,.019,.011],shade(skin,.57),7,4);
    g.ball([s*.106,-.013,-.009],[.004,.012,.007],skin,6,3);
    if(k!==2){
      strip([[.012,.024],[.031,.026],[.051,.027],[.067,.023]],
        [[.015,.009],[.031,.007],[.051,.01],[.064,.016]],shade(skin,.81),.0014);
      strip([[.012,.023],[.032,.03],[.051,.031],[.064,.027],[.071,.021]],
        [[.013,.017],[.032,.022],[.051,.024],[.064,.023],[.071,.019]],
        shade(hair,.92),.0035);
      strip([[.017,.004],[.03,.008],[.044,.007],[.056,.003]],
        [[.017,.001],[.03,-.004],[.044,-.003],[.056,.001]],shade(skin,.52),.0025);
      strip([[.019,.002],[.031,.005],[.043,.005],[.053,.002]],
        [[.019,.001],[.031,-.002],[.043,-.002],[.053,.001]],0xd7c3ac,.0033);
      iris(.036,.001,.0051,.0042,k===0?0x44301f:0x475040);
      iris(.036,.001,.0035,.0049,0x151515);
      iris(.034,.003,.00125,.0056,0xe3dbc8);
      patch([[.022,-.006],[.041,-.008],[.055,-.004],[.044,-.01],[.031,-.01]],shade(skin,.79));
    }else{
      g.ball([s*.044,.006,-.104],[.043,.029,.017],0x172125,10,5,.63);
      g.rod([s*.075,.019,-.099],[s*.095,.014,.006],.005,0x151a1e,6);
      g.rod([s*.024,.022,-.119],[s*.067,.022,-.115],.0023,0x83998f,5);
      g.rod([s*.082,.017,-.089],[s*.088,.015,-.052],.0053,0x7d6953,5);
    }
    if(beard){
      const edge=[[.014,-.078],[.031,-.066],[.049,-.048],[.068,-.037],
        [.077,-.019],[.081,.002],[.082,.021],[.079,.044]];
      const jaw=[[.014,-.095],[.031,-.088],[.049,-.080],[.068,-.068],
        [.081,-.04],[.089,-.018],[.09,.01],[.091,.043]];
      strip(edge,jaw,shade(hair,1.24),.0044);
      patch([[0,-.047],[.012,-.048],[.028,-.053],[.035,-.067],[.026,-.058],[0,-.056]],hair,.0033);
      patch([[.001,-.07],[.018,-.069],[.026,-.067],[.026,-.085],[0,-.086]],shade(hair,1.1),.0024);
    }
    patch([[0,-.057],[.012,-.057],[.029,-.062],[.011,-.064],[0,-.064]],0x754437,.0031);
    patch([[0,-.063],[.024,-.062],[.012,-.067],[0,-.068]],0xab6d54,.0037);
    g.ball([s*.013,-.029,-.116],[.009,.008,.01],shade(skin,.94),7,4);
    g.ball([s*.012,-.034,-.121],[.005,.002,.005],shade(skin,.35),6,3);
  }
  if(k===2)g.block([0,.011,-.119],[.031,.007,.006],0x25282b);
  g.loft([[-.038,.008,.009,0,-.113,shade(skin,.7)],
    [-.03,.016,.018,0,-.118],[-.024,.016,.02,0,-.117],
    [.008,.011,.013,0,-.107],[.024,.013,.008,0,-.105]],skin,10,.89);

  // Taper at the nape, longer on top. Locks follow the skull, all swept
  // in the same direction rather than pointing straight out from the head.
  g.loft([[-.044,.048,.024,0,.077,shade(hair,.83)],
    [-.029,.073,.043,0,.066],[-.013,.091,.052,0,.054],
    [.018,.099,.071,0,.044],[.052,.099,.088,0,.027],
    [.09,.094,.097,0,.009],[.129,.061,.061,0,.002]],hair,15,.86);
  for(let j=0;j<13;j++){
    const a=PI*(j/12-.5),x=.088*sin(a),z=.031+.068*cos(a);
    const r=.012+.004*cos(j*32);
    g.loft([[-.039-.016*sin(j*12),r*.25,.005,x*.96,z-.004],
      [-.01,r,.012,x,z],[.019,r,.014,x*.99,z+.001]],
      shade(hair,1.05+.19*sin(j*5.9)),6);
  }
  if(!k){
    g.loft([[.031,.109,.124,0,.006,0x10151a],
      [.047,.111,.127,0,.006,0x242b2c],
      [.088,.107,.121,0,.006,0x252c2c],
      [.119,.092,.098,0,.007,0x2d3534],
      [.14,.054,.059,0,.007,0x333834],
      [.146,.019,.023,0,.006]],0x262d30,18);
    g.ball([0,.148,.008],[.013,.007,.013],0x151a1d,7,3);
    g.loft([[.025,.086,.084,0,.12],[.033,.094,.089,0,.113]],0x161f22,14,.78);
    g.block([0,.052,-.122],[.068,.022,.008],0x15191b);
    g.block([.018,.052,-.128],[.017,.018,.005],0x987c52);
    for(let i=0;i<4;i++)g.ball([-.022+i*.008,.052,-.127],[.0024,.0024,.002],0x3f4540,5,3);
    for(let j=0;j<6;j++){
      const a=j*TAU/6;
      const seam=[[0,.147,.008],[.055*cos(a),.141,.061*sin(a)+.007],
        [.093*cos(a),.119,.10*sin(a)+.007],[.108*cos(a),.088,.122*sin(a)+.006],
        [.112*cos(a),.048,.128*sin(a)+.006]];
      for(let i=1;i<seam.length;i++)g.rod(seam[i-1],seam[i],.00145,0x1f2626,4);
      g.ball([.105*cos(a+.43),.093,.12*sin(a+.43)+.006],[.0027,.0027,.0027],0x0d1414,5,3);
    }
  }else{
    g.loft([[.041,.087,.094],[.06,.099,.111,0,.001],
      [.098,.094,.104,0,.005],[.126,.074,.086,0,.009],
      [.144,.034,.039,-.005,.011]],hair,15,.82);
    for(let j=0;j<15;j++){
      const a=j*TAU/15;
      const x=.081*sin(a),z=.098*cos(a);
      const h=(k===2?.158:.146)+.009*sin(j*4.3);
      g.loft([[.053,.017,.021,x,z],[.083,.022,.018,x*1.04,z*.96],
        [.119,.022,.021,x*.86+.004,z*.89+.006],
        [h-.011,.019,.017,x*.72+.012,z*.61+.018],
        [h,.004,.003,x*.56+.02,z*.48+.033]],
        shade(hair,1+.31*sin(j*3.86)),7);
    }
  }
}

function upper(g,p){
  g.loft([[-.059,.024,.029],[-.034,.061,.065],[.005,.079,.081],
    [.047,.082,.084],[.104,.073,.077],[.121,.071,.074],
    [.144,.074,.078],[.161,.073,.076]],p.shirt,12);
  g.loft([[.137,.075,.078],[.151,.074,.081]],shade(p.shirt,1.47),12);
  g.loft([[.154,.065,.067,0,0,shade(p.skin,.74)],
    [.178,.066,.07,0,.002,p.skin],[.216,.067,.067,0,.004],
    [.247,.062,.063,0,.005],[.29,.051,.056],[.33,.047,.049]],p.skin,12);
  g.ball([0,.323,0],[.051,.05,.052],shade(p.skin,.92),10,4);
}

function lower(g,p,watch){
  g.loft([[-.018,.04,.038],[.033,.053,.051],[.064,.057,.057],[.115,.054,.054],
    [.173,.046,.044],[.244,.036,.034],[.284,.034,.031],[.303,.032,.03]],p.skin,12);
  if(watch){
    g.loft([[.222,.042,.043],[.268,.038,.038]],0x262d30,11);
    g.block([0,.245,.04],[.052,.046,.013],0x161d1e);
    g.block([0,.245,.049],[.04,.035,.005],0x516464);
    for(let i=0;i<3;i++)g.block([-.009+i*.009,.244,.052],[.005,.014,.002],0x242929);
    g.block([.025,.247,.043],[.007,.009,.007],0x897a64);
  } else if(p===roster[0]){
    for(let i=0;i<3;i++){
      const y=.256+.006*i;
      g.loft([[y,.037,.036],[y+.005,.037,.036]],i===1?0x9c6632:0x2e3627,12);
    }
  }
}
function fist(g,p){
  // Palm and curled digits wrap the shaft. Vary finger lengths and
  // knuckle heights so a close view of the top grip still reads as a hand.
  const skin=p.skin;
  g.loft([[-.045,.013,.011,.004,.012],[-.038,.027,.02,.004,.01],
    [-.024,.035,.026,.004,.01],[.003,.039,.028,.004,.009],
    [.026,.036,.025,.006,.008],[.036,.029,.02,.006,.007],
    [.043,.014,.011,.003,.008]],skin,12,.84);
  for(let i=0;i<4;i++){
    const y=i*.020-.03;
    const x=-.024-.006*sin(i*.9);
    const z=.001+.003*sin(i*.9);
    const c=shade(skin,i===0?.91:1);
    g.ball([x,y,z],[.016,.0115,.022],c,7,4,.79);
    g.ball([x+.01,y,-.019],[.019,.0108,.012],shade(c,.91),7,3,.75);
    if(p===roster[0]){
      g.ball([x+.024,y,-.021],[.007,.008,.008],0xd79770,6,3);
      g.ball([x+.002,y,.019],[.011,.0105,.008],shade(skin,.96),7,3);
    }
  }
  g.ball([.025,.018,-.01],[.017,.028,.019],shade(skin,.97),8,4);
  g.ball([.012,.035,-.024],[.023,.012,.013],shade(skin,1.01),8,4);
  g.ball([-.004,.036,-.032],[.008,.007,.003],0xd79c7e,7,3);
}
// Straighten the shaft from the technical drawing into its own local frame.
// Its original section is kept. The wooden blade extends the thin OBJ bar.
function paddle(g,faces,k){
  const source=faces.slice(k*6,k*6+6);
  const mean=pts=>pts.reduce((a,b)=>a.add(V(...b)),V()).multiplyScalar(.25);
  const start=mean(source[0]),end=mean(source[1]);
  const along=end.clone().sub(start).normalize();
  const axis=V(...source[0][1]).sub(V(...source[0][0])).normalize();
  const cross=axis.clone().cross(along);
  const shaft=g.pos.length/3;
  for(const f of source)g.face(f.map(p=>{
    const d=V(...p).sub(start);
    return [d.dot(axis),d.dot(along),d.dot(cross)];
  }),0xd3984b);
  g.rod([-.057,0,0],[.057,0,0],.017,0x733e1b,7);
  g.loft([[.837,.022,.021],[.993,.068,.015],
    [1.052,.085,.014],[1.337,.096,.011],[1.378,.078,.01]],0xbe712d,8,.63);
  g.project(shaft,(x,y,z)=>wood(.03+y*.68,.5+x*3.2+z*2.42),1.16);
  g.loft([[1.302,.096,.013],[1.326,.098,.013]],0x2a3233,8,.68);
  g.loft([[1.34,.097,.012],[1.381,.08,.011]],0xe39c4c,8,.71);
  for(const s of [-1,1])g.rod([0,.926,s*.018],[0,1.296,s*.012],.006,0x86472a,4,.003);
}

const tmpX=V(),tmpY=V(),tmpZ=V(), rot=new T.Matrix4();
function orientShaft(bone,start,end){
  tmpY.subVectors(end,start).normalize();
  tmpX.crossVectors(tmpY,zAxis).normalize();
  tmpZ.crossVectors(tmpX,tmpY);
  bone.position.copy(start);
  bone.quaternion.setFromRotationMatrix(rot.makeBasis(tmpX,tmpY,tmpZ));
}
function align(bone,a,b,length){
  tmpY.subVectors(b,a);
  bone.position.copy(a);
  bone.scale.y=tmpY.length()/length;
  bone.quaternion.setFromUnitVectors(yAxis,tmpY.normalize());
}

// Two-link solve keeps both hands locked to a rigid shaft during the drive,
// release and recovery. The pole faces differently for the cross-body grip.
export function reach(arm,shoulder,hand,crossGrip=false,driving=false){
  const {side:s,up,lo,fist,elbow,dir,pole}=arm;
  dir.subVectors(hand,shoulder);
  const span=max(.001,dir.length());
  dir.divideScalar(span);
  // The shoulder blade slides forward at full reach, keeping a soft bend
  // in the elbow even when leaning away from the driving side.
  const advance=min(.052,max(0,span-.598)*.72);
  shoulder.addScaledVector(dir,advance);
  const d=span-advance;
  if(driving)pole.set(.34*s,-1,.16);
  else pole.set(s*(crossGrip?.36:.74),-.80,crossGrip?-.92:.63);
  pole.addScaledVector(dir,-dir.dot(pole)).normalize();
  const x=(d*d+.323**2-.303**2)/(2*d);
  const h=sqrt(max(0,.323**2-x*x));
  elbow.copy(shoulder).addScaledVector(dir,min(x,.52*d+.038)).addScaledVector(pole,h);
  align(up,shoulder,elbow,.323);
  align(lo,elbow,hand,.303);
  fist.position.copy(hand);
  fist.quaternion.copy(lo.quaternion);
}

function makeArm(g,p,side,watch){
  const up=g.bone('Nadlaktie');
  upper(g,p);
  const lo=g.bone('Predlaktie');
  lower(g,p,watch);
  const grip=g.bone('Ruka');
  fist(g,p);
  return {side,up,lo,fist:grip,elbow:V(),dir:V(),pole:V()};
}

function makePail(g){
  const bone=g.bone('Vedro');
  const ring=(y,r)=>Array.from({length:12},(_,i)=>[r*cos(i*TAU/12),y,r*sin(i*TAU/12)]);
  const base=ring(-.082,.071),rim=ring(.081,.098),inner=ring(.081,.087);
  g.face(base,0x4c6066);
  g.bridge(base,rim,0x728c92);
  g.bridge(rim,inner,0xd7dcca);
  g.bridge(inner,base,0x364c51);
  g.bridge(ring(.042,.095),ring(.063,.099),0xffbd3d);
  for(const s of [-1,1]){
    g.rod([0,.05,.092*s],[0,.156,.053*s],.006,0x343a36,5);
    g.rod([-.015,.051,.092*s],[.015,.051,.092*s],.013,0x3a494c,6);
  }
  g.rod([0,.156,-.054],[0,.156,.054],.012,0x271f19,6);
  return bone;
}

const ramp=(a,b,t)=>{
  const w=min(1,max(0,(t-a)/(b-a)));
  return w*w*(3-2*w);
};
function pourWater(g,side){
  const jet=g.bone('Prúd z vedra');
  const p=t=>[t*.494,.06*t-.564*t*t,.024*sin(t*9)];
  for(let i=0;i<6;i++)g.rod(p(i/6),p((i+1)/6),.036-.003*i,
    i%2?0x8dd6df:0x9be2e4,5,.033-.003*i);
  const drops=[];
  for(let i=0;i<9;i++){
    drops.push(g.bone('Kvapka'));
    const r=.009+(i%3)*.008;
    g.ball([0,0,0],[r,r*1.72,r],0xd0f3ef,5,3);
  }
  return (f,t,pail)=>{
    const pour=ramp(.423,.514,f)*(1-ramp(.647,.729,f));
    if(side<0)jet.rotation.y=PI;
    jet.position.set(side*.079,.081,0).applyQuaternion(pail.quaternion).add(pail.position);
    jet.scale.setScalar(max(.0001,pour));
    for(let i=0;i<drops.length;i++){
      const u=(f-.431-i*.025)/.323;
      const drop=drops[i];
      if(u>=0&&u<1){
        drop.scale.setScalar(1);
        drop.position.set(jet.position.x+side*u*(.47+.159*sin(i*32)),jet.position.y+.113*u-u*u*.72,
          jet.position.z+.162*cos(i*8)*u+.028*sin(3*t));
      }else drop.scale.setScalar(.0001);
    }
  };
}

const lengthSq=paddleLength**2;
// Reach the shaft by moving the lower hand along it on long cross-body
// strokes. Solve the line / reach-sphere intersection before the elbow IK.
function slideGrip(hand,shoulder,a,b){
  hand.lerpVectors(a,b,.333);
  if(hand.distanceToSquared(shoulder)<=.65**2)return;
  const x=shoulder.x-a.x,y=shoulder.y-a.y,z=shoulder.z-a.z;
  const dot=x*(b.x-a.x)+y*(b.y-a.y)+z*(b.z-a.z);
  const delta=sqrt(max(0,dot*dot+lengthSq*(.65**2-x*x-y*y-z*z)));
  const u=min((dot+delta)/lengthSq,max(.333,(dot-delta)/lengthSq));
  hand.lerpVectors(a,b,min(.51,max(.135,u)));
}
function withinReach(hand,shoulder,span){
  if(hand.distanceToSquared(shoulder)>span*span)
    hand.sub(shoulder).setLength(span).add(shoulder);
}

function makeGuy(g,model,k,station,center,draft,blades,ranges,eye,tip){
  const p=roster[k];
  const pos=V(0,(k===0?.309:.259)-draft,center-station);
  const legs=g.bone('Nohy '+k);
  trousers(g,p);
  const torso=g.bone('Vesta '+k);
  jacket(g,p,k);
  ranges.push([g.pos.length/3,1<<k]);
  g.loft([[.553,.075,.065,0,-.01,shade(p.skin,.70)],
    [.65,.069,.061,0,-.024]],p.skin,10);
  const head=g.bone('Hlava '+k);
  face(g,p,k);
  ranges.push([g.pos.length/3,8<<k]);
  const oar=g.bone('Pádlo '+k);
  const start=g.col.length;
  paddle(g,model,k);
  blades.push({start,original:new Float32Array(g.col.slice(start))});
  ranges.push([g.pos.length/3,1<<k]);
  const pourSide=k===0?-1:1;
  const pail=makePail(g),pour=pourWater(g,pourSide);
  // Each station has its own handle, jet and drops. The middle bucket
  // stays on the floor between scoops. The end buckets fold away.
  ranges.push([g.pos.length/3,64<<k]);
  const arms=[-1,1].map(side=>makeArm(g,p,side,k!==1&&side===-1));
  ranges.push([g.pos.length/3,1<<k]);
  const command={seat:stations[k]},poseData={};
  const pourZ=pos.z-(k===0?.19:.384);
  const a=V(),b=V(),hand=V(),shoulder=V(),look=new T.Quaternion();
  const parkedGrip=V(pourSide*.019,pos.y+.264,pos.z-.474);
  const parkedTip=V(pourSide*1.321,pos.y+.278,pos.z-(k===2?.559:.934)),handle=V();
  return function pose(t,phase,mode,steer,lean,stroke,speed,bailing,effort,tiller,paired,trim,direction,surface){
    const s=paddleSide(command.seat,paired?2:3);
    const scooping=bailing>0;
    pos.x=trim;
    const f=scooping?1-bailing/.86:0;
    const stretch=ramp(.03,.41,f)*(1-ramp(.694,.967,f));
    const row=mode==='paddle';
    const release=ramp(0,.132,f)*(1-ramp(.873,1,f));
    if(k!==1)pail.scale.setScalar(scooping?1:1e-6);
    if(k===1||scooping){
      const high=ramp(.128,.416,f)*(1-ramp(.714,.873,f));
      const out=ramp(.244,.475,f)*(1-ramp(.65,.834,f));
      const tip=ramp(.34,.544,f)*(1-ramp(.622,.78,f));
      const rest=.355+trim*pourSide*.48;
      const rim=.752+min(0,trim*pourSide)*.54;
      pail.position.set(pourSide*(rest+out*(rim-rest)),.152+high*.46,pourZ+out*.097);
      pail.rotation.z=-tip*1.88*pourSide;
      handle.set(0,.156,0).applyQuaternion(pail.quaternion).add(pail.position);
      pour(f,t,pail);
    }
    command.mode=mode;command.phase=phase;command.stroke=stroke;
    command.lean=lean;command.steer=steer;command.trim=trim;command.side=s;
    command.effort=effort;command.direction=direction;command.surface=surface;
    command.stretch=stretch;command.release=release;
    paddleStroke(command,poseData);
    const {drive,reach:reachF,tilt,torsoX,torsoY,torsoZ}=poseData;
    // Keep idle breathing out of the server's blade immersion calculation.
    const breezy=row?0:sin(t*1.86+k*1.75);
    const pitch=poseData.pitch-.011*breezy;
    const twist=poseData.twist+(row?0:.052*sin(t*.71+k));
    legs.position.copy(pos);
    torso.position.set(torsoX,torsoY+.003*breezy,torsoZ);
    torso.quaternion.setFromEuler(euler.set(pitch,twist,tilt,'ZXY'));
    head.position.set(0,.715,-.034).applyQuaternion(torso.quaternion).add(torso.position);
    head.quaternion.copy(torso.quaternion);
    const glance = sin(t*.48+k*1.2) + .17*sin(t*1.33+k);
    const glanceTurn=(row?.096:.26)*glance*Math.pow(abs(glance),3);
    head.quaternion.multiply(look.setFromEuler(euler.set(
      -.5*pitch+.016*sin(t*2.7+k),glanceTurn-.59*twist-.22*steer,-tilt*.52,'YXZ')));
    eye.set(0,.004,-.109).applyQuaternion(head.quaternion).add(head.position);
    if(row){
      a.set(poseData.ax,poseData.ay,poseData.az);
      b.set(poseData.bx,poseData.by,poseData.bz);
      if(scooping){
        // Park the feathered blade above the nearest float and keep the
        // opposite hand on the top grip while emptying the bucket.
        shoulder.set(-.205*s,.479,-.001).applyQuaternion(torso.quaternion).add(torso.position);
        parkedGrip.x=pourSide*.019+trim*.78;
        a.lerp(parkedGrip,release);
        withinReach(a,shoulder,.651);
        b.lerp(parkedTip,release).sub(a).setLength(paddleLength).add(a);
      }
      orientShaft(oar,a,b);
      if(scooping)oar.rotateY(PI*.5*release);
      else {
        const feather=ramp(.008,.66,-drive)*(.95+.27*(1-effort));
        // The helmsman turns the blade at release for a corrective J-stroke.
        const correction=k===0?.45*steer*ramp(.4,.96,-reachF)*ramp(-.17,.23,drive):0;
        oar.rotateY(s*feather+correction);
      }
      tip.copy(b);
    }else{
      // Stowed under the gunwales with the blades pointing towards the bow.
      if(k===0){
        a.set(-.478,.182,2.067);b.set(-.516,.183,.686);
      }else if(k===1){
        a.set(.499,.185,.824);b.set(.435,.223,-.555);
      }else{
        a.set(-.488,.245,.21);b.set(-.299,.224,-1.16);
      }
      orientShaft(oar,a,b);
      oar.rotateY(PI/2);
      tip.set(0,paddleLength,0).applyQuaternion(oar.quaternion).add(oar.position);
    }
    for(const arm of arms){
      const r=arm.side;
      shoulder.set(.205*r,.479,-.001).applyQuaternion(torso.quaternion).add(torso.position);
      if(row){
        hand.copy(a);
        if(r===s)slideGrip(hand,shoulder,a,b);
      }else if(!k && mode==='motor' && r===1){
        hand.copy(tiller);
      }else{
        hand.set(r*.151+lean*.06+trim,pos.y+.229,pos.z-.349);
        if(k===2&&r===1&&speed>1&&mode!=='roof'){
          const point=Math.pow(max(0,cos(t*.81-.8)),8);
          hand.x+=point*.19;
          hand.y+=point*.39;
          hand.z-=point*.234;
        }
      }
      if(scooping&&r===pourSide)hand.lerp(handle,release);
      if(!row||scooping)withinReach(hand,shoulder,.655);
      reach(arm,shoulder,hand,row&&r!==s);
      if(row){
        arm.fist.quaternion.copy(oar.quaternion);
        if(r!==s)arm.fist.quaternion.multiply(crossGripTurn);
        if(scooping&&r===pourSide)arm.fist.quaternion.slerp(pail.quaternion,release);
      }
    }
    const localLevel=surface.offset+paddleWave(command.seat,s,surface);
    return row?max(0,localLevel-surface.normal.dot(tip)):0;
  };
}

export function buildCrew(g,model,mat,plan,center){
  const {zadak,stred,hacik}=plan.sedadla_x_od_zrkadla;
  const blades=[],ranges=[],eye=V(),eyes=[V(),V(),V()],tips=[V(),V(),V()];
  const pose=[zadak,stred,hacik].map((x,i)=>makeGuy(g,model,i,x,center,
    plan.rozmery.ponor_plny,blades,ranges,eyes[i],tips[i]));
  const mesh=g.mesh(mat,'Zadák, stred a háčik');
  // A single flat rig with one rigid joint per body part. Keep the texture
  // of bone matrices local to the skiff even 1500 km from Šaľa. Applying
  // the world translation before skinning would quantize fingers to 12 cm.
  // Three still applies the full model-view transform to the skinned mesh.
  mesh.bindMode=T.DetachedBindMode;
  for(const joint of mesh.skeleton.bones){
    joint.matrixWorldAutoUpdate=false;
    joint.matrixWorld=joint.matrix;
  }
  const select=selectParts(mesh,ranges);
  const offsets=[.045,.08,.105],depths=new Float32Array(3);
  const states=pose.map(()=>({phase:0,effort:1,direction:1,independent:false}));
  let phase=0,light=false;
  function update(t,dt,mode,speed,steer,lean,stroke,bailing,upgraded,
    people,firstPerson,resting,reverse,tiller,seat,crewInput,trimA,trimB,surface,motorOn=false,trimC=0){
    // Hide the viewer's head and neck only. Both arms, paddle and bucket
    // remain visible, including when the middle seat is selected.
    const seats=people>=3?7:people>=2?5:people>=1?1:0;
    const viewer=viewerStation(seat,people);
    const heads=firstPerson?seats&~(1<<viewer):seats;
    const rearBail=crewInput?(crewInput[0]?.bailing??0):(seats===1?bailing:0);
    const bowBail=crewInput?(crewInput[1]?.bailing??0):(seats===5?bailing:0);
    const middleBail=crewInput?(crewInput[2]?.bailing??0):(seats===7?bailing:0);
    const pails=(2|(rearBail>0?1:0)|(bowBail>0?4:0))&seats;
    select(seats|(heads<<3)|(pails<<6));
    if(!seats){
      eye.set(0,.89,center-zadak-.19);
      for(const tip of tips)tip.set(0,.35,0);
      phase=0;depths.fill(0);
      return;
    }
    if(light!==upgraded){
      light=upgraded;
      const {color,position}=mesh.geometry.attributes;
      const shaft=new T.Color(0x263136),blade=new T.Color(0x23a9b5);
      const trim=new T.Color(0xffc049);
      for(const {start,original} of blades){
        if(!light)color.array.set(original,start);
        else for(let j=start;j<start+original.length;j+=3){
          const y=position.array[j+1];
          const c=y<.83?shaft:y>1.3&&y<1.334?trim:blade;
          color.setXYZ(j/3,c.r,c.g,c.b);
        }
      }
      color.needsUpdate=true;
    }
    const rowing=mode==='paddle';
    if(rowing&&!resting)phase+=(reverse?-1:1)*dt*(.62+stroke*.49);
    else if(!rowing)phase=0;
    phase-=Math.floor(phase);
    const smooth=dt>0&&rowing?1-Math.exp(-dt*17):1;
    for(let i=0;i<pose.length;i++){
      const state=states[i];
      if(!(seats&(1<<i))){
        tips[i].set(0,.35,0);depths[i]=0;state.independent=false;
        continue;
      }
      // During a seat change the matching network input may arrive one
      // snapshot later. Do not copy someone else's stroke in the meantime.
      const input=crewInput?(crewInput[stations[i]]??idle):null;
      const strength=input?min(1,max(0,input.stroke??0)):stroke;
      const motion=motorOn&&i===0?'motor':mode;
      const bail=i===0?rearBail:i===2?bowBail:middleBail;
      const active=motion==='paddle'&&!bail&&(input?strength>.014:!resting);
      const independent=!!input&&input!==idle;
      const blend=input!==idle&&state.independent===independent?smooth:1;
      state.independent=independent;
      state.effort+=(Number(active)-state.effort)*blend;
      state.direction+=((input?.reverse?-1:1)-state.direction)*blend;
      // The server sends an unsigned cycle, 0 at entry, .5 at release.
      // Reverse swaps catch and finish without reversing the immersion.
      if(!input)state.phase=phase-offsets[i];
      else if(Number.isFinite(input.phase))state.phase=input.phase;
      else if(active)state.phase+=dt*(.62+strength*.49);
      state.phase-=Math.floor(state.phase);
      const side=min(1,max(-1,input?(input.lean??0):lean));
      const trim=min(.3,max(-.3,i===0?trimA:i===2?trimB:trimC));
      const turn=motion==='motor'?steer:min(1,max(-1,input?(input.steer??0):steer));
      depths[i]=pose[i](t,state.phase,motion,turn,side,strength,speed,bail,
        state.effort,tiller,seats===5,trim,state.direction,surface);
    }
    eye.copy(eyes[viewer]);
  }
  return {mesh,update,eye,tips,depths};
}

// Keep the same captain from the shore to the Danube.
export const captain={
  ...roster[0],
  arm:(g,side)=>makeArm(g,roster[0],side,side<0),
  face: g=>face(g,roster[0],0),
  upper: g=>upper(g,roster[0]),
  lower: (g,watch)=>lower(g,roster[0],watch),
  fist: g=>fist(g,roster[0]),
};
