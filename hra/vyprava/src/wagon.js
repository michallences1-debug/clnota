import * as T from 'three';
import { Parts } from './parts.js';
import { captain, reach } from './crew.js';

const {sin,cos,abs,min,max,sqrt,PI}=Math;
const TAU=2*PI;
const sq=x=>x*x;
const mix=(a,b,t)=>a+(b-a)*t;
const clamp=t=>min(1,max(0,t));
const ease=t=>t*t*(3-2*t);
const shade=(color,k)=>new T.Color(color).multiplyScalar(k);
const V=(...q)=>new T.Vector3(...q);
const dark=0x1e2529, rubber=0x1a2024, silver=0xadae9c;
const upAxis=V(0,1,0),tmp=V();

function release(root){
  root.removeFromParent();
  const mats=new Set(),textures=new Set(),geometry=new Set();
  root.traverse(m=>{
    if(m.geometry)geometry.add(m.geometry);
    if(m.material)mats.add(m.material);
    m.skeleton?.dispose();
  });
  for(const g of geometry)g.dispose();
  for(const m of mats){if(m.map)textures.add(m.map);m.dispose();}
  for(const t of textures)t.dispose();
  root.clear();
}

function shirt(g,pack){
  const shirt=0x22292c;
  g.loft([[.023,.139,.108,0,.002,0x151d21],
    [.075,.16,.118,0,0,shirt],[.128,.155,.109,0,0,0x262e30],
    [.186,.151,.117,0,-.006,shirt],
    [.379,.194,.134,0,-.011,0x202527],
    [.452,.213,.129,0,-.009,shirt],
    [.513,.193,.109,0,-.005,0x292f32],
    [.555,.086,.078,0,-.005]],shirt,12,.8);
  g.loft([[.54,.095,.086,0,-.002],[.564,.085,.078,0,-.005]],0x111618,10);
  g.loft([[.553,.075,.065,0,-.01,shade(captain.skin,.7)],
    [.65,.069,.061,0,-.024]],captain.skin,10);
  g.block([-.078,.429,-.134],[.049,.022,.005],0xc54921);
  if(!pack)return;
  // A roll-top expedition pack, sitting high between the shoulder blades.
  g.loft([[.073,.128,.071,0,.189,0x313432],
    [.123,.16,.101,0,.186,0xaa3919],
    [.246,.17,.111,0,.193,0xe2591d],
    [.43,.162,.109,0,.187,0xfe8126],
    [.512,.14,.088,0,.176,0xd95619]],0x96381c,12,.48);
  g.loft([[.412,.16,.104,0,.202,0x842f18],[.436,.175,.112,0,.199,0xf07321],
    [.498,.159,.098,0,.187,0xf48224],[.524,.13,.084,0,.176]],0xfd7a20,12,.48);
  g.rod([-.159,.522,.171],[.159,.522,.171],.037,0xe76419,9);
  g.loft([[.144,.117,.038,0,.298,0x842f18],[.176,.126,.041,0,.301,0xed6c20],
    [.298,.115,.039,0,.294,0xcb4818],[.323,.104,.026,0,.286]],0xd1551a,10,.51);
  g.block([0,.288,.335],[.181,.012,.014],0xbc4117);
  g.block([0,.414,.312],[.078,.081,.013],0x293638);
  g.face([[-.028,.413,.321],[.001,.438,.321],[.029,.413,.321]],0xffebc3);
  g.block([0,.402,.321],[.054,.006,.003],0xffebc3);
  g.block([0,.391,.321],[.043,.005,.003],0xffebc3);
  for(const s of [-1,1]){
    const path=[[s*.124,.157,.293],[s*.104,.321,.299],[s*.104,.43,.306],
      [s*.102,.506,.276],[s*.095,.552,.165],[s*.119,.55,.084],
      [s*.121,.558,-.062],[s*.116,.471,-.135],[s*.125,.398,-.138],
      [s*.151,.289,-.094],[s*.163,.241,.001],[s*.162,.174,.133]];
    for(let i=1;i<path.length;i++){
      const move=(j,w)=>[path[j][0]+w,path[j][1],path[j][2]];
      g.quad(move(i-1,-.023),move(i-1,.023),move(i,.023),move(i,-.023),0x232628);
    }
    g.block([s*.109,.354,.301],[.049,.045,.02],0x1b2626);
    g.block([s*.109,.354,.313],[.026,.018,.009],0x757360);
    g.block([s*.113,.452,-.135],[.041,.033,.015],0x364043);
    g.block([s*.126,.396,-.139],[.034,.029,.017],0x874325);
  }
  g.block([0,.391,-.153],[.267,.022,.01],dark);
  g.block([.025,.392,-.165],[.048,.033,.016],0x172125);
  g.rod([.158,.17,.21],[.158,.357,.21],.046,0x627d76,8);
  g.rod([.158,.35,.21],[.158,.385,.21],.035,0x213437,8);
  g.rod([.164,.141,.214],[.164,.279,.214],.055,0x363932,9,.052);
}

function thigh(g,s){
  const c=captain.pants;
  g.loft([[-.08,.059,.074],[-.006,.095,.126],[.138,.093,.11],
    [.306,.079,.089,0,.002,shade(c,.82)],[.369,.079,.079],
    [.443,.067,.068]],c,10,.8);
  g.ball([0,.431,0],[.069,.068,.071],c,8,4);
  g.block([s*.082,.22,0],[.033,.149,.143],0x444c3a);
  g.block([s*.096,.162,0],[.016,.046,.146],0x555941);
  g.block([s*.106,.171,0],[.006,.021,.024],0x363b30);
}
function shin(g){
  g.loft([[-.02,.061,.061],[.075,.072,.077],[.16,.071,.082,0,.012],
    [.312,.052,.054],[.364,.059,.061],[.423,.05,.052]],0x424a39,9);
  g.loft([[.345,.061,.062],[.377,.065,.063]],0x393e2f,9);
}
function hikingBoot(g){
  g.loft([[-.079,.057,.134,0,-.058,0x212324],
    [-.058,.061,.136,0,-.059,0x9b8162],
    [-.045,.062,.133,0,-.055,0x55452f],
    [-.008,.06,.127,0,-.052,0x533c2a],
    [.027,.06,.083,0,-.021,0x493723],
    [.079,.056,.069,0,-.005]],0x241e1a,12,.54);
  g.loft([[.045,.062,.071,0,-.005],[.064,.061,.071,0,-.005]],0x241e1b,10,.75);
  for(let i=0;i<4;i++){
    const a=-.132+i*.019,h=-.003+i*.013;
    g.rod([-.042,h,a],[.042,h,a+.008],.004,0xe9b870,5);
  }
  for(let i=0;i<5;i++)g.block([0,-.079,-.152+i*.045],[.097,.009,.019],0x191f21);
}
function link(bone,a,b,length){
  tmp.subVectors(b,a);
  bone.position.copy(a);bone.scale.y=tmp.length()/length;
  bone.quaternion.setFromUnitVectors(upAxis,tmp.normalize());
}

function limbs(g,s) {
  const pos=s<0?'Ľ':'P';
  const thighBone=g.bone('Stehno '+pos);thigh(g,s);
  const shinBone=g.bone('Holeň '+pos);shin(g);
  const foot=g.bone('Topánka '+pos);hikingBoot(g);
  const upper=g.bone('Nadlaktie '+pos);captain.upper(g);
  const lower=g.bone('Predlaktie '+pos);captain.lower(g,s<0);
  const fist=g.bone('Ruka '+pos);captain.fist(g);
  const hip=V(),knee=V(),ankle=V(),shoulder=V(),elbow=V(),wrist=V();
  function pose(t,phase,motion,run,hipHeight,stance,stride,torso){
    const phi=(phase+(s<0?.5:0))%1;
    const support=phi<stance;
    const u=support?phi/stance:(phi-stance)/(1-stance);
    // Stance moves backward by exactly the simulated distance travelled.
    // The contact foot stays planted as the character root moves forward.
    const forward=support?u-.5:.5-ease(u);
    const lift=support?0:sin(PI*u)*(.119+.148*run);
    const strike=.20-.137*run,release=.444+run*.315;
    // Pivot on the heel at initial contact and on the toe at push-off.
    // Match the same angles on the two ends of the airborne phase.
    const pitch=motion*(support?
      strike*(1-ease(min(1,u/.23)))-release*ease(max(0,(u-.59)/.41)):
      mix(-release,strike,ease(u))-(.113+.21*run)*sin(PI*u));
    const sole=.084*cos(pitch)+(pitch>0?.076:-.192)*sin(pitch);
    const yaw=.018+motion*.08;
    hip.set(s*.093,hipHeight,0);
    ankle.set(s*(.116-yaw*.33),sole+motion*lift,motion*forward*stride+s*.042*(1-motion));
    const dy=ankle.y-hip.y,dz=ankle.z-hip.z,d=sqrt(sq(dy)+sq(dz));
    const x=(sq(d)+sq(.437)-sq(.438))/(2*d);
    const h=sqrt(max(0,sq(.437)-sq(x)));
    knee.set((hip.x+ankle.x)*.5+s*.008,hip.y+(dy*x-dz*h)/d,hip.z+(dz*x+dy*h)/d);
    thighBone.position.copy(hip);
    thighBone.rotation.x=Math.atan2(knee.z-hip.z,knee.y-hip.y);
    thighBone.rotation.z=(hip.x-knee.x)/.437;
    thighBone.scale.y=hip.distanceTo(knee)/.437;
    shinBone.position.copy(knee);
    shinBone.rotation.x=Math.atan2(ankle.z-knee.z,ankle.y-knee.y);
    shinBone.rotation.z=(knee.x-ankle.x)/.438;
    shinBone.scale.y=knee.distanceTo(ankle)/.438;
    foot.position.copy(ankle);
    foot.rotation.set(pitch,-s*.079,0);
    const swing=cos(TAU*(phi-.065));
    const hang=.027*sin(2.1*t+s);
    const a=.135+motion*swing*(.42+.42*run)+hang;
    const b=a-.273-run*1.04-.18*motion;
    shoulder.set(s*.2,.483,-.002).applyQuaternion(torso.quaternion).add(torso.position);
    elbow.set(s*.073,-.314*cos(a),.314*sin(a)).add(shoulder);
    wrist.set(-s*(.035+.084*run),-.293*cos(b),.293*sin(b)).add(elbow);
    link(upper,shoulder,elbow,.323);link(lower,elbow,wrist,.303);
    fist.position.copy(wrist);fist.quaternion.copy(lower.quaternion);
  }
  return pose;
}

export function makeWalker(){
  const root=new T.Group();
  root.name='Kapitán na brehu';
  const g=new Parts();
  const hips=g.bone('Boky');
  g.loft([[-.059,.125,.111],[.027,.179,.137],[.096,.154,.118]],0x434c3b,12,.8);
  g.loft([[.078,.165,.132],[.113,.159,.125]],0x332917,12,.8);
  const torso=g.bone('Kapitán');shirt(g,true);
  const head=g.bone('Šiltovka');captain.face(g);
  const left=limbs(g,-1),right=limbs(g,1);
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const walker=g.mesh(mat,'Chôdza');
  root.add(walker,contact(.314,.334,.85,.39));
  let phase=.37,motion=0,run=0;
  function update({time=0,dt=0,speed=0}={}){
    const v=min(abs(speed),7);
    const k=1-Math.exp(-max(0,dt)*16);
    motion+=(clamp(v/.81)-motion)*k;
    run+=(ease(clamp((v-2.27)/2.12))-run)*k;
    const strideLength=.54+v*.19;
    const stance=min(mix(.618,.269,run),(.812-.035*run)/(2*strideLength));
    phase=v>.18?(phase+v*dt/(2*strideLength))%1:.37;
    const stanceLength=2*strideLength*stance;
    const weight=cos((phase-.059)*TAU*2);
    const hipHeight=.944+motion*(-.064+run*.012-weight*(.031+run*.036));
    hips.position.set(0,hipHeight,0);
    const swing=cos(TAU*(phase-.065))*motion;
    const lean=-.036-.028*motion-.206*run;
    torso.position.set(-swing*.011,hipHeight-.01+.004*sin(time*2.35),0);
    torso.rotation.set(lean,.178*swing,-.026*swing,'YXZ');
    head.position.set(0,.714,-.036).applyQuaternion(torso.quaternion).add(torso.position);
    head.rotation.set(lean*.22+.016*sin(time*1.94),swing*.032+.092*sin(time*.95)*(1-motion),-.009*swing);
    left(time,phase,motion,run,hipHeight,stance,stanceLength,torso);
    right(time,phase,motion,run,hipHeight,stance,stanceLength,torso);
  }
  update();
  return {root,update,dispose:()=>release(root)};
}

// --- The expedition wagon -------------------------------------------------
// Long square tail, clamshell bonnet, stamped steel wheels and an aftermarket
// roof basket. The cream, charcoal and orange details echo the boat's sail.
const paint=0xe55726,cream=0xffe6aa, deep=0x9b2f16;
const wheelRadius=.335, axleZ=[-1.355,1.323],track=.749;
const bodyW=.854,frontZ=-2.165,backZ=2.16;
const uvRect=(x,y,w,h,flip=false)=>{
  const left=flip?x+w:x,right=flip?x:x+w;
  return [[left,y],[right,y],[right,y+h],[left,y+h]];
};

function livery(){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=512;
  const c=canvas.getContext('2d');
  if(!c)return null;
  const fill=(col,x,y,w,h)=>{c.fillStyle=col;c.fillRect(x,y,w,h);};
  fill('#fff',0,0,1024,512);
  // Pan-European reflective plate and a hand-cut rally number.
  fill('#252629',0,0,692,155);
  fill('#fffae9',7,7,678,141);
  fill('#203c70',7,7,68,141);
  c.fillStyle='#ffdd4c';
  for(let i=0;i<12;i++){
    c.beginPath();c.arc(40+19*cos(i*TAU/12),45+19*sin(i*TAU/12),2.6,0,TAU);c.fill();
  }
  c.fillStyle='#fff';c.textAlign='center';c.font='800 37px Arial';c.fillText('SK',40,131);
  c.fillStyle='#152027';c.font='900 124px Arial';c.fillText('SA CLN 01',380,122,574);
  fill('#172425',0,172,278,278);
  fill('#fff3cf',10,182,258,258);
  fill('#ca421a',19,192,240,41);
  c.fillStyle='#fffadc';c.font='900 36px Arial';c.fillText('Š A Ľ A',139,226,223);
  c.fillStyle='#1f2c2d';c.font='italic 900 179px Arial';c.fillText('01',133,390,233);
  fill('#d24b28',26,410,106,14);
  fill('#243f4b',139,410,116,14);
  fill('#fff1cc',310,174,404,217);
  c.fillStyle='#27373b';
  c.beginPath();c.moveTo(318,299);c.lineTo(396,202);c.lineTo(429,247);c.lineTo(501,183);
  c.lineTo(584,257);c.lineTo(626,206);c.lineTo(696,299);c.fill();
  c.strokeStyle='#27373b';c.lineWidth=12;
  for(let k=0;k<2;k++){
    c.beginPath();
    for(let i=326;i<696;i++)c.lineTo(i,327+sin(i*.088)*8+33*k);
    c.stroke();
  }
  const lens=c.createLinearGradient(0,0,0,294);
  lens.addColorStop(0,'#42748d');lens.addColorStop(.28,'#75a5b2');
  lens.addColorStop(.66,'#41606f');lens.addColorStop(1,'#193d45');
  fill(lens,740,0,280,294);
  c.fillStyle='#fffde726';c.beginPath();c.moveTo(773,0);c.lineTo(890,0);c.lineTo(803,294);c.lineTo(746,294);c.fill();
  let tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  return tex;
}

function plate(g,y,z){
  const front=z<0;
  const s=front?-1:1;
  g.block([0,y,z],[.656,.162,.026],0x141c1e);
  g.quad([-.313,y+.069,z+s*.014],[.313,y+.069,z+s*.014],
    [.313,y-.069,z+s*.014],[-.313,y-.069,z+s*.014],0xffffff,uvRect(1,1,689,152,front));
  for(const x of [-.305,.305])g.rod([x,y,z],[x,y,z+s*.017],.005,0x44484b,6);
}
function profileZ(g,rows,c){
  // Horizontal slices for bonnet and roof skins. The edge has two creases.
  const path=([z,w,y,edge])=>[[-w,edge,z],[-w+.073,y-.013,z],[-w+.176,y,z],
    [0,y+.014,z],[w-.176,y,z],[w-.073,y-.013,z],[w,edge,z]];
  for(let k=1;k<rows.length;k++){
    const a=path(rows[k-1]),b=path(rows[k]);
    for(let j=1;j<a.length;j++)g.quad(a[j-1],a[j],b[j],b[j-1],c);
  }
  for(const r of [rows[0],rows.at(-1)])g.face(path(r),c);
}
function bodyShell(g){
  g.block([0,.288,0],[1.16,.135,4.017],0x242522);
  g.block([0,.345,-.035],[1.634,.075,1.74],0x302b25);
  for(const z of axleZ)g.rod([-.766,.334,z],[.766,.334,z],.081,0x222429,10);
  // Wings follow actual open wheel cutouts. A dark inner liner joins the
  // side panels to the floor, leaving enough room for the front wheels.
  const lower=[[-2.165,.355],[-2.09,.308]];
  for(const z of axleZ){
    for(let k=0;k<=16;k++){
      const a=k*PI/16;
      lower.push([z-.407*cos(a),.31+.416*sin(a)]);
    }
  }
  lower.push([2.077,.31],[2.16,.348]);
  for(const s of [-1,1]){
    for(let k=1;k<lower.length;k++){
      const [z0,h0]=lower[k-1],[z1,h1]=lower[k];
      const arch=abs(z0-z1)<.115 && (abs(z0-axleZ[0])<.43 || abs(z0-axleZ[1])<.43);
      const ext=bodyW*s;
      g.quad([ext,h0,z0],[ext,.799,z0],[ext,.799,z1],[ext,h1,z1],paint);
      g.quad([ext,h0,z0],[s*.549,h0-.021,z0],[s*.549,h1-.021,z1],[ext,h1,z1],arch?0x141819:0x49332c);
      g.quad([s*.561,h0,z0],[s*.561,.82,z0],[s*.561,.82,z1],[s*.561,h1,z1],0x1b1c19);
      if(!arch){
        g.quad([ext*1.001,h0,z0],[ext*1.001,h0+.082,z0],
          [ext*1.001,h1+.082,z1],[ext*1.001,h1,z1],0x2a2d2b);
      }
    }
    for(const z of axleZ){
      const arc=(a,r,x)=>[s*x,.31+r*sin(a),z-r*cos(a)];
      for(let k=0;k<16;k++){
        const a=k*PI/16,b=(k+1)*PI/16;
        for(const [r,R,x,X,c] of [[.402,.417,.895,.903,rubber],[.417,.444,.903,.886,0x373d3c],
          [.444,.455,.886,.85,0x2a3133],[.398,.402,.844,.895,0x161b1f]]){
          g.quad(arc(a,r,x),arc(b,r,x),arc(b,R,X),arc(a,R,X),c);
        }
      }
      g.block([s*.76,.23,z+.389],[.21,.268,.031],0x191f21);
      g.block([s*.76,.136,z+.407],[.19,.018,.009],0xbb4021);
    }
    g.block([s*.848,.334,-.016],[.053,.091,1.832],0x252928);
    g.block([s*.86,.385,-.016],[.034,.015,1.797],silver);
    // Stamped belt line, oil-black trim and lower expedition stripe.
    const curve=[[-2.165,.812],[-1.95,.839],[-1.12,.902],[-.921,.921],[2.16,.921]];
    for(let n=1;n<curve.length;n++){
      const [z0,y0]=curve[n-1],[z1,y1]=curve[n];
      g.quad([s*.854,.798,z0],[s*.828,y0,z0],[s*.828,y1,z1],[s*.854,.798,z1],paint);
    }
    g.block([s*.852,.787,-.002],[.018,.013,4.317],deep);
    g.block([s*.851,.769,-.002],[.019,.008,4.317],0xf38846);
    g.block([s*.858,.435,-.01],[.012,.063,1.898],0x233434);
    g.block([s*.859,.484,-.01],[.015,.013,1.89],cream);
    for(let j=0;j<3;j++){
      const z=.533+j*.108;
      g.quad([s*.861,.513,z],[s*.861,.513,z+.071],[s*.861,.714,z+.193],[s*.861,.714,z+.118],cream);
    }
    // Front and rear doors, recessed handles and quarter-panel details.
    for(const z of [-.866,.056,.994]) {
      const low=z>.9?.649:.376;
      g.block([s*.855, (low+.8)/2,z],[.005,.8-low,.009],0x732f1e);
      g.rod([s*.854,.795,z],[s*.829,.923,z],.0045,0x702d1b,4);
    }
    for(const z of [-.080,.852]){
      g.block([s*.847,.836,z],[.018,.047,.165],0x552c1d);
      g.block([s*.871,.848,z],[.035,.021,.149],0x222a2e);
      g.block([s*.889,.853,z],[.005,.008,.123],silver);
    }
    g.block([s*.86,.675,-1.899],[.022,.056,.121],0x212526);
    g.block([s*.875,.675,-1.899],[.013,.044,.094],0xff9328);
    g.quad([s*.86,.751,-.55],[s*.86,.751,-.30],[s*.86,.501,-.30],[s*.86,.501,-.55],0xffffff,
      uvRect(1,173,275,275,s>0));
    // Fuel door sits behind the rear passenger.
    if(s===1){
      g.block([.856,.635,1.895],[.012,.141,.174],deep);
      g.block([.864,.635,1.895],[.007,.128,.16],paint);
      g.block([.868,.633,1.827],[.008,.03,.008],0x833324);
    }
    g.block([s*.84,.392,-1.962],[.111,.118,.41],rubber);
    g.block([s*.84,.391,1.96],[.111,.12,.427],rubber);
  }
  g.block([0,.428,1.942],[1.67,.192,.367],0x282b28);
  g.block([0,.59,-1.551],[1.564,.409,1.198],0x272622);
  profileZ(g,[[frontZ,.83,.844,.812],[-1.95,.83,.88,.839],[-1.12,.83,.934,.902],[-.921,.83,.955,.921]],paint);
  profileZ(g,[[-.426,.738,1.489,1.442],[-.23,.769,1.521,1.462],
    [.818,.768,1.531,1.467],[1.688,.76,1.513,1.464],[1.919,.749,1.485,1.445]],cream);
  for(const s of [-1,1]){
    g.rod([s*.658,.868,-2.083],[s*.647,.928,-1.116],.012,0xf88342,6);
    g.rod([s*.75,1.452,-.397],[s*.756,1.458,1.912],.017,0x232c2e,6);
    g.rod([s*.753,1.467,-.376],[s*.76,1.474,1.911],.009,cream,6);
  }
}

function panes(g,glass){
  const outline=(p,r)=>{for(let k=0;k<p.length;k++)g.rod(p[k],p[(k+1)%p.length],r,0x1a2326,6);};
  for(const s of [-1,1]){
    g.block([s*.801,.919,.614],[.082,.041,3.073],0x25292a);
    g.block([s*.845,.935,.614],[.008,.01,3.068],silver);
    const side=(y,z)=>[s*(.827-.091*(y-.93)/.518),y,z];
    const windows=[
      [[.957,-.884],[1.417,-.366],[1.417,.023],[.957,.023]],
      [[.957,.134],[1.417,.134],[1.417,.941],[.957,.941]],
      [[.957,1.097],[1.417,1.097],[1.417,1.817],[.957,2.035]]
    ];
    for(const frame of windows){
      const corners=frame.map(p=>side(...p));outline(corners,.02);
      glass.face(corners,0xffffff,uvRect(747,7,261,274));
      const [a,b,c,d]=corners;
      g.quad([a[0],a[1]-.016,a[2]],[d[0],d[1]-.016,d[2]],
        [d[0],d[1]-.038,d[2]],[a[0],a[1]-.038,a[2]],rubber);
      g.quad(b,c,[c[0],c[1]+.044,c[2]],[b[0],b[1]+.044,b[2]],0x262b29);
    }
    for(const [l0,l1,r0,r1,col] of [[-.988,-.454,-.884,-.366,paint],
      [.023,.023,.134,.134,0x252b2a],[.941,.941,1.097,1.097,paint],[2.035,1.817,2.159,1.925,paint]]){
      const p=[side(.915,l0),side(1.452,l1),side(1.452,r1),side(.915,r0)];
      g.face(p,col);
      g.rod(side(.933,l0+.016),side(1.438,l1+.016),.017,col,5);
    }
    g.rod(side(.952,-.699),side(1.13,-.692),.012,0x272826);
    // Independently shaped mirrors with a grey-blue reflective face.
    g.rod([s*.81,.981,-.77],[s*.952,1.03,-.757],.034,rubber);
    g.loft([[.993,.085,.044,s*.952,-.749],[1.017,.1,.047,s*.952,-.749],
      [1.102,.097,.046,s*.952,-.749],[1.119,.081,.033,s*.952,-.749]],0x202729,8,.52);
    g.block([s*.953,1.055,-.703],[.16,.085,.008],0x81a1a2);
    // Corner returns on the sloped windscreen and tailgate.
    g.quad(side(.915,-.986),side(1.453,-.454),[s*.697,1.446,-.432],[s*.778,.932,-.991],paint);
    g.quad(side(.915,2.159),side(1.452,1.925),[s*.678,1.443,1.901],[s*.757,.928,2.15],paint);
  }
  const wind=[[-.703,1.443,-.43],[.703,1.443,-.43],[.787,.941,-.982],[-.787,.941,-.982]];
  const back=[[-.676,1.416,1.929],[.676,1.416,1.929],[.761,.966,2.134],[-.761,.966,2.134]];
  for(const pane of [wind,back]){
    outline(pane,.024);glass.face(pane,0xffffff,uvRect(745,8,268,277));
  }
  g.block([0,.945,2.116],[1.602,.054,.084],paint);
  g.block([0,1.434,1.917],[1.453,.047,.048],cream);
  g.block([0,.927,-.949],[1.57,.047,.092],0x242b2b);
  for(let k=0;k<7;k++){
    const f=(k+1)/8;
    const y=mix(.966,1.416,f),z=mix(2.134,1.929,f),w=mix(.761,.676,f);
    g.rod([-w,y,z+.004],[w,y,z+.004],.00195,0x896448,4);
  }
  g.rod([.028,.938,2.181],[.304,1.026,2.13],.009,0x151b1c);
  g.rod([.129,1.015,2.139],[.56,1.063,2.109],.011,0x131b1c,5);
  for(const s of [-1,1]){
    const x=s*.357;
    g.rod([x+.081,.957,-.997],[x-.142,1.034,-.91],.008,0x161a1c);
    g.rod([x-.314,1.023,-.914],[x+.146,1.054,-.881],.012,0x242629);
  }
  g.quad([-.631,1.344,1.972],[-.427,1.344,1.972],
    [-.427,1.237,2.022],[-.631,1.237,2.022],0xffffff,uvRect(312,176,399,210));
}

function tail(g,stop,reverse){
  g.block([0,.637,backZ-.026],[1.707,.566,.052],paint);
  g.block([0,.637,backZ+.003],[1.651,.263,.015],0x20282a);
  g.block([0,.661,backZ+.015],[.946,.223,.026],0x303636);
  g.block([0,.837,backZ+.018],[.377,.054,.071],0x262926);
  g.block([0,.851,backZ+.055],[.288,.015,.008],0x75796d);
  g.block([0,.786,backZ+.006],[1.365,.012,.014],0x76240e);
  g.block([0,1.398,1.949],[.37,.042,.032],0x262525);
  stop.block([0,1.397,1.968],[.322,.023,.009],0xff3529);
  plate(g,.646,backZ+.041);
  for(const s of [-1,1]){
    const x=s*.656;
    g.block([x,.645,2.18],[.331,.243,.047],0x11191b);
    g.block([x,.718,2.211],[.312,.067,.028],0xfe8725);
    stop.block([x,.642,2.209],[.312,.078,.026],0xe42211);
    g.block([x+s*.066,.565,2.21],[.181,.061,.025],0x98211a);
    reverse.block([x-s*.096,.565,2.21],[.116,.061,.025],0xfffae7);
    for(let n=0;n<6;n++)g.block([x-.126+n*.05,.718,2.226],[.004,.061,.002],0xffc04b);
    for(let j=0;j<3;j++)g.block([x,.623+j*.019,2.223],[.302,.003,.003],0xab1514);
    g.block([s*.855,.69,2.095],[.022,.107,.125],0xb61610);
    g.block([s*.848,.771,2.094],[.024,.049,.128],0xfd8b28);
    g.block([s*.697,.846,2.165],[.174,.012,.017],silver);
    g.block([s*.745,.472,2.176],[.09,.046,.017],0x770f10);
  }
  g.block([0,.386,2.18],[1.782,.14,.151],0x202729);
  g.block([0,.409,2.256],[1.727,.019,.009],0x787c72);
  for(const s of [-1,1]){
    g.block([s*.534,.385,2.242],[.101,.175,.064],0x1c2226);
    g.block([s*.556,.288,2.168],[.148,.057,.073],0x272729);
  }
  // Tow ball and a slightly flared rolled exhaust tip.
  g.rod([0,.264,2.105],[0,.211,2.31],.038,rubber);
  g.rod([0,.212,2.304],[0,.311,2.317],.022,rubber);
  g.ball([0,.319,2.318],[.036,.036,.036],silver,9,4);
  g.rod([-.547,.229,1.732],[-.547,.242,2.23],.043,0x686b67,11,.049);
  g.rod([-.547,.242,2.231],[-.547,.242,2.234],.038,0x131918,11);
}

function nose(g,headlight){
  g.block([0,.606,frontZ+.025],[1.7,.404,.051],paint);
  g.block([0,.659,frontZ-.006],[1.664,.271,.019],0x1e2224);
  for(let n=0;n<5;n++)g.block([0,.555+n*.047,-2.197],[.765,.017,.024],0x464e4e);
  for(const s of [-1,1]){
    const x=s*.551;
    g.block([x,.672,-2.194],[.331,.208,.038],silver);
    headlight.block([x,.673,-2.217],[.303,.177,.024],0xfff1ce);
    for(let k=0;k<10;k++)g.block([x-.131+k*.029,.674,-2.231],[.005,.169,.003],0xffdb94);
    g.block([s*.773,.667,-2.193],[.095,.197,.038],0xf5831b);
    g.block([s*.859,.637,-2.097],[.024,.085,.123],0xefa323);
    g.block([s*.554,.406,-2.249],[.102,.175,.055],rubber);
    g.rod([s*.263,.374,-2.22],[s*.263,.609,-2.222],.027,0x292d2d);
    g.rod([s*.263,.559,-2.184],[s*.263,.559,-2.279],.111,0x141f1f,16);
    g.rod([s*.263,.559,-2.277],[s*.263,.559,-2.29],.097,0x89887a,16);
    headlight.rod([s*.263,.559,-2.29],[s*.263,.559,-2.297],.085,0xffca4e,16);
    for(let u=-1;u<=1;u++){
      const h=.082-.009*abs(u);
      g.rod([s*.263+u*.039,.559-h,-2.299],[s*.263+u*.039,.559+h,-2.299],.005,dark,5);
    }
  }
  g.block([0,.396,-2.182],[1.783,.135,.137],rubber);
  g.block([0,.407,-2.252],[1.731,.017,.009],silver);
  g.block([0,.301,-2.085],[1.587,.111,.094],0x282e2e);
  plate(g,.354,-2.267);
}

function tire(mat){
  const g=new Parts();
  const segments=32;
  const ring=(x,r)=>Array.from({length:segments},(_,i)=>[x,r*cos(TAU*i/segments),r*sin(TAU*i/segments)]);
  const contour=[
    [-.109,.168,0x151b1c],[-.115,.273,0x1d2121],[-.093,.326,0x222729],
    [.088,.326,0x242729],[.111,.298,0x181b1e],[.121,.262,0x262929],
    [.121,.254,0x191c1e],[.114,.207,0x323331],[.11,.196,0xb6b8aa],
    [.116,.185,0xe7dcb7],[.096,.163,0x8c8772],[.097,.143,0xdfd5b8],
    [.113,.085,0xcac1a4],[.112,.045,0x383c3e]
  ];
  for(let i=1;i<contour.length;i++){
    const [x0,r0,col]=contour[i-1],[x1,r1]=contour[i];
    g.bridge(ring(x0,r0),ring(x1,r1),col);
  }
  g.face(ring(-.109,.169),0x212321);
  g.face(ring(.115,.049),0x292d2e);
  for(let i=0;i<32;i++){
    const a=TAU*i/32;
    const q=(x,t,r)=>[x,cos(a+t)*r,sin(a+t)*r];
    for(const s of [-1,1]){
      g.quad(q(s*.002,.002,wheelRadius),q(s*.095,.048,.329),
        q(s*.095,.163,.329),q(s*.002,.118,wheelRadius),0x302f2e);
      g.quad(q(s*.002,.118,wheelRadius),q(s*.095,.163,.329),
        q(s*.095,.161,.319),q(s*.002,.118,.316),0x13181b);
    }
    if(i%2===0){
      g.rod(q(.098,0,.137),q(.108,0,.137),.019,0x292e2d,7);
      g.rod(q(.12,0,.232),q(.122,0,.232),.005,0x353837,4);
    }
    if(i%8===0)g.rod(q(.11,0,.071),q(.124,0,.071),.011,0x4c5153,6);
  }
  g.rod([.11,0,0],[.137,0,0],.052,0x292e2e,12,.048);
  g.rod([.137,0,0],[.141,0,0],.028,0xa7ab9b,9);
  return g.mesh(mat,'Oceľový disk a terénna pneumatika');
}

function cabin(g){
  g.block([0,.381,.665],[1.545,.092,2.88],0x383335);
  g.block([0,.772,-.876],[1.541,.326,.43],0x353633);
  g.block([0,.819,-.652],[1.463,.051,.041],0x72583e);
  g.block([-.413,.911,-.72],[.432,.141,.161],0x292c2d);
  for(let i=0;i<3;i++){
    const x=-.548+i*.137;
    g.rod([x,.92,-.662],[x,.92,-.634],.058,0xae9e80,12);
    g.rod([x,.92,-.632],[x,.92,-.626],.051,0x141c1e,12);
    g.rod([x,.92,-.619],[x+.021,.947,-.619],.003,0xe97c2b,5);
  }
  g.block([0,.526,-.286],[.193,.241,.694],0x2a2a27);
  g.rod([.006,.624,-.355],[0,.746,-.289],.016,0x484742);
  g.ball([0,.758,-.286],[.029,.026,.031],0x292e2f);
  for(const s of [-1,1]){
    const x=s*.408;
    g.loft([[.457,.271,.265,x,-.246],[.545,.271,.266,x,-.246],[.583,.223,.213,x,-.246]],0x625747,10,.5);
    g.loft([[.512,.264,.098,x,.054],[.991,.237,.088,x,.132],
      [1.052,.208,.073,x,.143]],0x443b32,10,.46);
    for(let i=-1;i<=1;i++)g.rod([x+i*.117,.588,-.045],[x+i*.117,1.008,.041],.019,0x71614a,6);
    for(const q of [-1,1])g.rod([x+q*.079,.985,.147],[x+q*.079,1.142,.158],.011,0x7d8074,5);
    g.loft([[1.098,.131,.071,x,.154],[1.128,.158,.084,x,.158],
      [1.254,.147,.079,x,.178],[1.263,.132,.066,x,.178]],0x393631,8,.52);
    g.block([s*.786,.698,.521],[.075,.424,2.517],0x46443e);
    g.block([s*.74,.749,-.003],[.057,.042,.216],0x7c674c);
  }
  g.block([0,.619,.852],[1.449,.204,.473],0x5d5547);
  g.block([0,.839,1.067],[1.442,.462,.156],0x49453b);
  g.block([0,1.399,-.349],[.204,.051,.042],0x232628);
  g.block([0,1.349,-.372],[.248,.065,.037],0x172125);
  // A folded blanket, compact tool chest and fuel can seen through the hatch.
  g.block([0,.504,1.621],[1.542,.259,1.055],0x343838);
  g.block([.249,.778,1.724],[.785,.268,.474],0x6a6b45);
  g.block([.249,.914,1.724],[.805,.048,.485],0x4c5332);
  for(const q of [-1,1])g.block([.247+q*.262,.895,1.963],[.054,.114,.018],0x1f2827);
  g.loft([[.636,.149,.171,-.487,1.526],[.963,.149,.169,-.487,1.526],
    [1.037,.136,.123,-.487,1.526]],0xb5351b,8,.51);
  g.rod([-.464,1.032,1.486],[-.476,1.091,1.486],.039,dark,7);
  // Steering column remains in the cabin when the driver walks away.
  g.rod([-.406,.833,-.703],[-.406,.895,-.529],.033,0x222426,8);
  const wheel=i=>[-.406+.18*cos(i),.895+.161*sin(i),-.529-.08*sin(i)];
  for(let i=0;i<20;i++)g.rod(wheel(TAU*i/20),wheel(TAU*(i+1)/20),.014,0x161b1f,6);
  for(const a of [-PI/2,-.18,PI+.18])g.rod([-.406,.895,-.529],wheel(a),.018,0x242b2a,6);
  g.block([-.406,.895,-.52],[.103,.069,.053],0x282e2e);
}

function driverModel(mat){
  const g=new Parts();
  const body=g.bone('Vodič');shirt(g,false);
  const head=g.bone('Šiltovka vodiča');captain.face(g);
  const arms=[-1,1].map(s=>captain.arm(g,s));
  const shoulder=V(),wrist=V();
  const mesh=g.mesh(mat,'Kapitán za volantom');
  function turn(time,steer){
    body.position.set(-.406,.545,-.128);
    body.rotation.set(.066,-steer*.038,-steer*.044);
    head.position.set(0,.706,-.03).applyQuaternion(body.quaternion).add(body.position);
    head.rotation.set(.026,-steer*.384+.022*sin(time*1.41),-.023*steer);
    for(const arm of arms){
      const s=arm.side;
      const theta=(s<0?2.73:.415)-steer*.873;
      shoulder.set(.199*s,.476,-.005).applyQuaternion(body.quaternion).add(body.position);
      wrist.set(-.406+.18*cos(theta),.895+.161*sin(theta),-.529-.08*sin(theta));
      reach(arm,shoulder,wrist,false,true);
      arm.fist.rotation.set(.02,0,theta);
    }
  }
  return {mesh,turn};
}

function duffel(g,x,z,w,d,h,c){
  const y=1.637;
  g.loft([[y,w*.91,d*.95,x,z,shade(c,.67)],[y+.09,w,d,x,z,c],
    [y+h*.66,w*.98,d*.96,x,z,shade(c,1.07)],
    [y+h-.03,w*.86,d*.83,x,z,c],[y+h,w*.66,d*.64,x,z,shade(c,.88)]],c,12,.5);
  for(const s of [-1,1]){
    const X=x+s*.54*w;
    const q=[[X,y+.03,z+d],[X,y+.31*h,z+d*.998],[X,y+.67*h,z+d*.94],
      [X,y+h,z+d*.68],[X,y+h+.009,z],[X,y+h,z-d*.68],[X,y+.67*h,z-d*.94],[X,y,z-d]];
    for(let j=1;j<q.length;j++)g.rod(q[j-1],q[j],.021,0x27302a,6);
    g.block([X,y+h+.017,z-.096],[.066,.022,.059],0x394135);
    g.block([X,y+h+.025,z-.096],[.042,.016,.027],0x86775e);
  }
  g.rod([x-w*.44,y+h,z],[x+w*.44,y+h,z],.019,0x333e32);
}

function rack(g){
  const bars=[-.216,.376,.988,1.603],sides=[-1,1];
  for(const s of sides){
    const x=s*.661;
    for(const z of [bars[0],bars.at(-1)]){
      g.block([x,1.519,z],[.105,.056,.118],rubber);
      g.rod([x,1.508,z],[x*1.037,1.61,z],.03,0x363d3e);
    }
    g.rod([x,1.599,-.282],[x,1.599,1.672],.027,0x252c2d,7);
    g.rod([x,1.73,-.193],[x,1.73,1.586],.018,0x2a3233,7);
    for(const z of bars)g.rod([x,1.605,z],[x,1.73,z],.016,rubber);
  }
  for(const z of bars)g.block([0,1.614,z],[1.422,.038,.071],0x22292c);
  for(let i=0;i<8;i++)g.block([-.56+i*.16,1.631,.689],[.111,.018,1.86],0x985e37);
  // Tied green duffel, dry bag, rolled mat and two opposing wooden paddles.
  duffel(g,-.344,.194,.274,.379,.401,0x525e3a);
  duffel(g,.108,.188,.169,.341,.341,0x218092);
  g.block([-.194,1.77,.828],[.833,.248,.466],0x515e53);
  g.block([-.194,1.898,.828],[.852,.045,.477],0x2b3a38);
  for(const x of [-.49,.051]){
    g.block([x,1.92,.828],[.046,.032,.49],dark);
    g.block([x,1.793,1.065],[.046,.271,.019],dark);
  }
  const pad=[1.877,1.331];
  g.rod([-.628,...pad],[.283,...pad],.217,0xce7d25,14);
  for(const x of [-.517,.157]){
    g.rod([x,...pad],[x+.044,...pad],.225,0x2a322d,14);
    g.quad([x,1.971,1.535],[x+.044,1.971,1.535],
      [x+.044,1.614,1.623],[x,1.614,1.623],0x222929);
    g.block([x+.022,1.761,1.592],[.062,.062,.025],0x151f1e);
    g.block([x+.022,1.761,1.607],[.039,.014,.012],0xb39663);
  }
  for(const x of [-.628,.283]){
    const d=x<0?-1:1;
    g.rod([x,...pad],[x+d*.006,...pad],.188,0x9e5420,14);
    g.rod([x+d*.006,...pad],[x+d*.011,...pad],.161,0xd78e33,14);
    g.rod([x+d*.011,...pad],[x+d*.018,...pad],.075,0x77411d,10);
  }
  for(let k=0;k<2;k++){
    const x=.389+k*.15,z0=k?1.626:-.188,s=k?-1:1;
    g.rod([x,1.742,z0],[x,1.742,z0+s*1.397],.022,0xd48c3f,8);
    g.rod([x-.056,1.742,z0],[x+.056,1.742,z0],.017,0x8f4c20,8);
    const blade=(u,w)=>[[x-w,1.72,z0+u*s],[x+w,1.72,z0+u*s],
      [x+w,1.761,z0+u*s],[x-w,1.761,z0+u*s]];
    const rings=[[1.267,.022,0xb1672d],[1.39,.077,0xec9940],[1.7,.088,0x243b3d],
      [1.729,.088,0xe89240],[1.823,.068,0xa05922]];
    for(let i=1;i<rings.length;i++)g.bridge(blade(...rings[i-1]),blade(...rings[i]),rings[i-1][2]);
    g.face(blade(...rings.at(-1)),0xae662b);
  }
  for(const z of [.124,1.37]){
    g.block([.478,1.779,z],[.384,.026,.044],0x352c21);
    for(const x of [.292,.662])g.block([x,1.708,z],[.023,.157,.041],0x362d21);
    g.block([.471,1.799,z],[.058,.019,.056],0xa87a3e);
  }
  // Slim radio whip with its own rubber foot.
  g.rod([-.626,1.465,1.735],[-.628,1.583,1.744],.018,dark,6,.01);
  g.rod([-.628,1.582,1.744],[-.662,2.121,1.971],.006,0x24292a,5,.004);
}

// Ground contact is independent of the renderer's optional shadow pass.
// Both radial and lamp gradients are feathered with vertex alpha.
function patch(coords,colors,indices,add=false){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,4));
  g.setIndex(indices);
  const mat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,vertexColors:true,
    side:T.DoubleSide,blending:add?T.AdditiveBlending:T.NormalBlending});
  mat.forceSinglePass=true;
  const mesh=new T.Mesh(g,mat);mesh.renderOrder=add?2:1;
  return mesh;
}
function contact(w,d,soft,alpha){
  const coords=[],colors=[],indices=[],n=32;
  for(let layer=0;layer<3;layer++){
    const f=[.001,.72,1][layer];
    for(let i=0;i<n;i++){
      const a=i*TAU/n;
      const shape=v=>Math.sign(v)*Math.pow(abs(v),soft);
      coords.push(w*f*shape(cos(a)),.021,d*f*shape(sin(a)));
      colors.push(.008,.009,.009,alpha*[1,.82,0][layer]);
      if(layer){
        const j=(i+1)%n,k=n*layer;
        indices.push(k+i,k+j,k+i-n,k+i-n,k+j-n,k+j);
      }
    }
  }
  const m=patch(coords,colors,indices);
  m.name='Kontaktný tieň';
  return m;
}

function pools(){
  const coords=[],colors=[],indices=[];
  for(const s of [-1,1]){
    const start=coords.length/3,rows=10,cols=10;
    for(let j=0;j<=rows;j++){
      const t=j/rows;
      for(let i=0;i<=cols;i++){
        const l=i/cols*2-1;
        coords.push(s*(.55+.47*t)+l*(.407+t*1.95),.024,-2.16-8.2*t);
        colors.push(1,.777,.368,.38*(1-t*t)*sq(1-l*l)*min(1,t*3));
        if(i&&j){
          const k=start+j*(cols+1)+i;
          indices.push(k,k-1,k-cols-1,k-1,k-cols-2,k-cols-1);
        }
      }
    }
  }
  const m=patch(coords,colors,indices,true);
  m.name='Odlesk predných svetiel';
  return m;
}

export function makeWagon(){
  const root=new T.Group(),body=new T.Group();
  root.name='Expedičné kombi';
  body.name='Karoséria';
  const map=livery();
  const painted=new T.MeshLambertMaterial({vertexColors:true,map,side:T.DoubleSide});
  const windowMat=new T.MeshPhongMaterial({vertexColors:true,transparent:true,map,opacity:.409,
    side:T.DoubleSide,depthWrite:false,specular:0x9ac4cb,shininess:67});
  windowMat.forceSinglePass=true;
  const g=new Parts(),glass=new Parts(),front=new Parts(),stop=new Parts(),back=new Parts();
  bodyShell(g);panes(g,glass);nose(g,front);tail(g,stop,back);cabin(g);rack(g);
  const driver=driverModel(painted);
  const lamps=(data,name)=>{
    const mesh=data.mesh(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),name);
    mesh.castShadow=false;return mesh;
  };
  const beam=lamps(front,'Predné svetlá'),red=lamps(stop,'Brzdové svetlá'),white=lamps(back,'Spiatočka');
  const reflections=glass.mesh(windowMat,'Sklá');
  reflections.castShadow=false;
  body.add(g.mesh(painted,'Kombi • karoséria a nosič'),reflections,driver.mesh,beam,red,white);
  const lightPool=pools();
  root.add(body,lightPool,contact(1.026,2.406,.49,.59));
  const wheels=[];
  const base=tire(painted);
  for(const axle of axleZ)for(const s of [-1,1]){
    const hub=new T.Group();
    hub.position.set(s*track,wheelRadius,axle);
    const mesh=wheels.length?base.clone():base;
    mesh.scale.x=s;hub.add(mesh);root.add(hub);
    wheels.push({hub,mesh,front:axle<0});
  }
  let angle=0,roll=0,pitch=0;
  function update({time=0,dt=0,speed=0,steer=0,brake=false,lights=false,driver:show=true}={}){
    const k=1-Math.exp(-max(0,dt)*9);
    angle=(angle-speed*dt/wheelRadius)%TAU;
    for(const w of wheels){
      w.mesh.rotation.x=angle;
      if(w.front)w.hub.rotation.y=-.478*steer;
    }
    driver.mesh.visible=!!show;
    if(show)driver.turn(time,steer);
    const velocity=clamp(abs(speed)/13);
    roll+=(steer*.049*velocity-roll)*k;
    pitch+=((brake?-.027:0)*velocity-pitch)*k;
    body.rotation.z=roll;body.rotation.x=pitch;
    body.position.y=velocity*(.005*sin(time*12.7)+.004*sin(time*20));
    beam.material.color.setScalar(lights?2.85:.556);
    red.material.color.setScalar(brake?3.5:lights?1.16:.639);
    white.material.color.setScalar(speed<-.13?1.8:.407);
    lightPool.visible=!!lights;
  }
  update();
  return {root,update,dispose:()=>release(root)};
}
