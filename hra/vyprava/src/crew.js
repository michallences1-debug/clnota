import * as T from 'three';

const {sin,cos,abs,min,max,sqrt,PI}=Math;
const V=(...q)=>new T.Vector3(...q);
const euler = new T.Euler();
const yAxis=V(0,1,0),zAxis=V(0,0,1);
const TAU=2*PI;
const shade=(color,k)=>new T.Color(color).multiplyScalar(k);

const roster=[
  {skin:0xc9895f,hair:0x362922,shirt:0x252b30,pants:0x49513e,vest:0xf66b1e,side:-1},
  {skin:0xe9a46e,hair:0x683c27,shirt:0x283331,pants:0x60533e,vest:0xf88a1e,side:1},
  {skin:0xca8251,hair:0x3c2a22,shirt:0x202731,pants:0x695a41,vest:0xed551a,side:-1}
];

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
  g.loft(vest,orange,16,power);
  for(const height of [.145,.298]){
    g.loft([height,height+.036].map(y=>[y,radius(y,1)+.004,radius(y,2)+.004,0,radius(y,4)]),web,16,power);
  }
  g.loft([[.555,.102,.091,0,-.004],[.581,.091,.081,0,-.007]],web,12,.86);
  g.loft([[.553,.075,.065,0,-.01,shade(p.skin,.70)],
    [.65,.069,.061,0,-.024]],p.skin,10);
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
  g.loft([[-.109,.036,.05,0,-.032,beard?hair:shade(skin,.69)],
    [-.089,.066,.081,0,-.027,beard?shade(hair,1.47):shade(skin,.8)],
    [-.057,.082,.09,0,-.018,shade(skin,.87)],
    [-.016,.094,.103,0,-.009,skin],
    [.04,.095,.105,0,-.004,skin],
    [.092,.088,.096,0,0,shade(skin,.85)],
    [.112,.069,.076,0,.002]],skin,12,.84);
  for(const s of [-1,1]){
    g.ball([s*.093,-.012,-.003],[.014,.033,.021],skin,7,3);
    g.ball([s*.103,-.012,-.004],[.005,.018,.009],shade(skin,.56),6,3);
    g.quad([s*.012,.029,-.111],[s*.011,.016,-.113],
      [s*.071,.02,-.087],[s*.068,.031,-.088],hair);
    g.ball([s*.039,.004,-.105],[.019,.005,.006],0x86513b,6,3);
    g.ball([s*.038,.004,-.109],[.006,.006,.006],0x251918,5,3);
    if(k===2){
      g.ball([s*.044,.006,-.104],[.043,.029,.017],0x172125,8,4,.63);
      g.rod([s*.074,.02,-.099],[s*.094,.014,.006],.006,0x151a1e,5);
      g.rod([s*.024,.022,-.119],[s*.067,.022,-.115],.0028,0x83998f,5);
    }
    if(beard){
      g.quad([s*.012,-.10,-.087],[s*.062,-.085,-.067],
        [s*.092,-.034,-.02],[s*.048,-.058,-.1],hair);
      g.quad([s*.096,.027,-.03],[s*.091,-.051,-.032],
        [s*.066,-.09,-.063],[s*.081,-.022,-.061],hair);
    }
    g.ball([s*.084,.024,-.016],[.014,.036,.03],hair,7,4,.77);
  }
  if(k===2)g.block([0,.011,-.119],[.031,.007,.006],0x25282b);
  g.loft([[-.041,.014,.014,0,-.112],[-.029,.02,.021,0,-.111],
    [.019,.011,.01,0,-.106]],shade(skin,.94),6);
  g.block([0,-.064,-.109],[.058,.005,.006],0x753f31);
  if(beard){
    g.block([0,-.05,-.112],[.058,.013,.01],hair);
    g.ball([0,-.089,-.083],[.048,.025,.032],hair,8,4);
  }
  g.ball([0,k?.029:.011,.046],[.098,k?.106:.084,.076],hair,11,6,.86);
  if(k)g.ball([0,.083,-.008],[.105,.056,.112],hair,11,5,.9);
  // Uneven locks at the nape, curls swept into the wind.
  for(let j=0;j<7;j++){
    const a=PI*(j/7-.47);
    g.ball([.073*sin(a),-.023+.015*sin(j*12),.043+.06*cos(a)],
      [.023,.039,.023],shade(hair,1+.32*sin(j*7.7)),6,3);
  }
  if(!k){
    g.loft([[.028,.111,.126,0,.006,0x13181d],
      [.047,.111,.128,0,.006,0x242b2c],
      [.10,.106,.117,0,.007,0x252c2c],
      [.137,.074,.082,0,.007,0x333834],
      [.146,.019,.023,0,.006]],0x262d30,12);
    g.ball([0,.148,.008],[.016,.008,.016],0x13181d,6,3);
    g.loft([[.024,.09,.089,0,.113],[.034,.095,.09,0,.113]],0x141d20,10,.78);
    g.block([0,.057,-.122],[.062,.023,.009],0x15191b);
    g.block([.011,.052,-.128],[.021,.013,.005],0x8e6e45);
    for(let j=0;j<5;j++){
      const a=j*TAU/5;
      g.rod([0,.147,.008],[.083*cos(a),.128,.09*sin(a)],.0024,0x131616,4);
      g.rod([.083*cos(a),.128,.09*sin(a)],[.108*cos(a),.069,.124*sin(a)],.002,0x131616,4);
    }
  } else {
    for(let j=0;j<9;j++){
      const a=j*TAU/9;
      const x=.081*sin(a),z=.096*cos(a);
      const h=(k===2?.145:.124)+.023*sin(j*4.3);
      g.rod([x,.07,z],[x*.86+.036,h,z*.91+.039],
        k===2?.037:.034,shade(hair,1+.42*sin(j*3.86)),6,.015);
      g.ball([x*.83+.015,h-.021,z*.95+.017],[.036,.026,.032],shade(hair,.96+.43*cos(j*22)),6,3);
    }
  }
}

function upper(g,p){
  g.loft([[-.055,.035,.038],[.018,.079,.083],[.12,.071,.074],
    [.144,.074,.078],[.161,.073,.076]],p.shirt,10);
  g.loft([[.137,.075,.078],[.151,.074,.081]],shade(p.shirt,1.6),10);
  g.loft([[.154,.065,.067,0,0,shade(p.skin,.74)],
    [.178,.066,.07,0,.002,p.skin],[.216,.067,.067,0,.004],
    [.29,.051,.056],[.33,.047,.049]],p.skin,9);
  g.ball([0,.323,0],[.051,.05,.052],shade(p.skin,.92),8,4);
}

function lower(g,p,watch){
  g.loft([[-.015,.043,.041],[.064,.057,.057],[.115,.054,.054],
    [.244,.036,.036],[.304,.034,.031]],p.skin,9);
  if(watch){
    g.loft([[.228,.042,.043],[.257,.042,.042]],0x24282b,9);
    g.block([0,.243,.04],[.053,.046,.014],0x151b1a);
    g.block([0,.243,.049],[.036,.033,.006],0x586562);
  }
}
function fist(g,p){
  g.loft([[-.047,.031,.033],[0,.049,.043],[.045,.037,.036]],p.skin,8,.75);
  for(let i=0;i<4;i++){
    g.ball([-.022,i*.02-.03,-.022],[.024,.013,.021],shade(p.skin,i%2?1:.87),6,3);
  }
  g.ball([.027,.023,-.017],[.018,.031,.023],shade(p.skin,1.04),7,3);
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
  for(const f of source)g.face(f.map(p=>{
    const d=V(...p).sub(start);
    return [d.dot(axis),d.dot(along),d.dot(cross)];
  }),0xd3984b);
  g.rod([-.057,0,0],[.057,0,0],.017,0x733e1b,7);
  g.loft([[.837,.022,.021],[.993,.068,.015],
    [1.052,.085,.014],[1.337,.096,.011],[1.378,.078,.01]],0xbe712d,8,.63);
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
function pourWater(g){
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
    jet.position.set(.079,.081,0).applyQuaternion(pail.quaternion).add(pail.position);
    jet.scale.setScalar(max(.0001,pour));
    for(let i=0;i<drops.length;i++){
      const u=(f-.431-i*.025)/.323;
      const drop=drops[i];
      if(u>=0&&u<1){
        drop.scale.setScalar(1);
        drop.position.set(.808+u*(.47+.159*sin(i*32)),.543+.113*u-u*u*.72,
          .243+.162*cos(i*8)*u+.028*sin(3*t));
      }else drop.scale.setScalar(.0001);
    }
  };
}

function makeGuy(g,model,k,station,center,draft,blades){
  const p=roster[k],s=p.side;
  const pos=V(0,(k===0?.309:.259)-draft,center-station);
  const legs=g.bone('Nohy '+k);
  trousers(g,p);
  const torso=g.bone('Vesta '+k);
  jacket(g,p,k);
  const head=g.bone('Hlava '+k);
  face(g,p,k);
  const oar=g.bone('Pádlo '+k);
  const start=g.col.length;
  paddle(g,model,k);
  blades.push({start,original:new Float32Array(g.col.slice(start))});
  const pail=k===1?makePail(g):null;
  const pour=pail?pourWater(g):null;
  const arms=[-1,1].map(side=>makeArm(g,p,side,k!==1&&side===-1));
  const clearZ=[.221,.244,.298][k],sweep=[.352,.315,.264][k];
  const catchPhase=[.045,.08,.105][k];
  const a=V(),b=V(),hand=V(),shoulder=V(),look=new T.Quaternion();
  const parkedGrip=V(.019,.37,.056),parkedTip=V(1.321,.384,-.404),handle=V();
  return function pose(t,phase,mode,steer,lean,stroke,speed,bailing){
    const scooping=!!pail&&bailing>0;
    const f=scooping?1-bailing/.86:0;
    const stretch=ramp(.03,.41,f)*(1-ramp(.694,.967,f));
    const row=mode==='paddle';
    const release=ramp(0,.132,f)*(1-ramp(.873,1,f));
    if(pail){
      const high=ramp(.128,.416,f)*(1-ramp(.714,.873,f));
      const out=ramp(.244,.475,f)*(1-ramp(.65,.834,f));
      const tip=ramp(.34,.544,f)*(1-ramp(.622,.78,f));
      pail.position.set(.355+out*.397,.152+high*.46,.146+out*.097);
      pail.rotation.z=-tip*1.88;
      handle.set(0,.156,0).applyQuaternion(pail.quaternion).add(pail.position);
      pour(f,t,pail);
    }
    const cycle=(phase-catchPhase)*TAU;
    const drive=row?sin(cycle):0, reachF=row?cos(cycle):0;
    const work=.68+.32*stroke;
    const breezy=sin(t*1.86+k*1.75);
    const opposing=row&&s*lean<0;
    const tilt=(-lean*(opposing?.234:.375)-steer*.039-s*drive*.065*work)*(1-stretch)-stretch*.451;
    const pitch=-.118-.011*breezy-.097*reachF*work*(1-release)+(k===0&&mode==='motor'?.102:0);
    const twist=-s*.136*reachF*(1-release)+.052*sin(t*.71+k)-steer*.062-.413*stretch;
    legs.position.copy(pos);
    torso.position.copy(pos);
    torso.position.x+=lean*(opposing?.039:.071)*(1-stretch)+stretch*.063;
    torso.position.y+=.023+breezy*.003;
    torso.quaternion.setFromEuler(euler.set(pitch,twist,tilt,'ZXY'));
    head.position.set(0,.715,-.034).applyQuaternion(torso.quaternion).add(torso.position);
    head.quaternion.copy(torso.quaternion);
    const glance = sin(t*.48+k*1.2) + .17*sin(t*1.33+k);
    const glanceTurn=(row?.096:.26)*glance*Math.pow(abs(glance),3);
    head.quaternion.multiply(look.setFromEuler(euler.set(
      -.5*pitch+.016*sin(t*2.7+k),glanceTurn-.59*twist-.22*steer,-tilt*.52,'YXZ')));
    if(row){
      // Each paddler works in a different gap between the flotation tanks.
      // The top grip follows the shoulders during a counterbalancing lean.
      const offset=lean*(opposing?.034:.135);
      a.set(s*(.209+.009*reachF)+offset,pos.y+.675-.021*drive,pos.z-.248-.079*reachF);
      const tipY=drive>0?-drive*work*(.127+.024*min(0,s*lean)):-.38*drive;
      const tipZ=pos.z-clearZ-sweep*reachF*work;
      const dx=sqrt(max(.5,1.381**2-(a.y-tipY)**2-(a.z-tipZ)**2));
      b.set(a.x+s*dx,tipY,tipZ);
      if(scooping){
        // The middle paddler feathers the blade over the bow float and
        // holds the shaft in his left hand while emptying the bucket.
        a.lerp(parkedGrip,release);
        b.lerp(parkedTip,release).sub(a).setLength(1.381).add(a);
      }
      orientShaft(oar,a,b);
      if(scooping)oar.rotateY(PI*.5*release);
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
    }
    for(const arm of arms){
      const r=arm.side;
      shoulder.set(.205*r,.479,-.001).applyQuaternion(torso.quaternion).add(torso.position);
      if(row){
        hand.copy(a);
        if(r===s)hand.lerp(b,.333);
      }else if(!k && mode==='motor' && r===1){
        hand.set(.289,.344,2.101);
      }else{
        hand.set(r*.151+lean*.06,pos.y+.229,pos.z-.349);
        if(k===2&&r===1&&speed>1&&mode!=='roof'){
          const point=Math.pow(max(0,cos(t*.81-.8)),8);
          hand.x+=point*.19;
          hand.y+=point*.39;
          hand.z-=point*.234;
        }
      }
      if(scooping&&r===1)hand.lerp(handle,release);
      reach(arm,shoulder,hand,row&&r!==s);
      if(row){
        arm.fist.quaternion.copy(oar.quaternion);
        if(scooping&&r===1)arm.fist.quaternion.slerp(pail.quaternion,release);
      }
    }
  };
}

export function buildCrew(g,model,mat,plan,center){
  const {zadak,stred,hacik}=plan.sedadla_x_od_zrkadla;
  const blades=[];
  const pose=[zadak,stred,hacik].map((x,i)=>makeGuy(g,model,i,x,center,plan.rozmery.ponor_plny,blades));
  const mesh=g.mesh(mat,'Zadák, stred a háčik');
  let phase=0,light=false;
  function update(t,dt,mode,speed,steer,lean,stroke,bailing,upgraded){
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
    phase=mode==='paddle'?(phase+dt*(.62+stroke*.49))%1:0;
    for(const p of pose)p(t,phase,mode,steer,lean,stroke,speed,bailing);
  }
  return {mesh,update};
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
