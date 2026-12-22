// Vytvoril nastroje/zabal.js z hra/vyprava. Neupravovať ručne.
window.VYPRAVA=(()=>{const m={};
m.crew=(()=>{const T=window.THREE;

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
function reach(arm,shoulder,hand,crossGrip=false,driving=false){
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

function buildCrew(g,model,mat,plan,center){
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
const captain={
  ...roster[0],
  arm:(g,side)=>makeArm(g,roster[0],side,side<0),
  face: g=>face(g,roster[0],0),
  upper: g=>upper(g,roster[0]),
  lower: (g,watch)=>lower(g,roster[0],watch),
  fist: g=>fist(g,roster[0]),
};

return {reach,buildCrew,captain};})();
m.parts=(()=>{const T=window.THREE;

const {PI,sin,cos,abs,sign}=Math;
const V=p=>new T.Vector3(...p);
const tau=2*PI;
const sq=(n,p)=>sign(n)*Math.pow(abs(n),p);
const flatUV=[1000,492];

// Merge painted components when building the model. The same geometry
// builder handles one opaque assembly or a rig of independently posed parts.
class Parts {
  pos=[]; col=[]; uv=[]; joints=[]; bones=[]; id=-1;
  bone(label) {
    const bone = new T.Bone();
    bone.name = label;
    this.id = this.bones.push(bone)-1;
    return bone;
  }
  vertex(p,c,uv=flatUV) {
    this.pos.push(...p);
    this.col.push(c.r,c.g,c.b);
    this.uv.push(uv[0]/1024, 1-uv[1]/512);
    if(this.id>=0)this.joints.push(this.id,0,0,0);
  }
  face(points,color,uv) {
    const c = new T.Color(color);
    for(let i=1;i<points.length-1;i++){
      this.vertex(points[0],c,uv?.[0]);
      this.vertex(points[i],c,uv?.[i]);
      this.vertex(points[i+1],c,uv?.[i+1]);
    }
  }
  quad(a,b,c,d,color,uv){ this.face([a,b,c,d],color,uv); }
  bridge(r,q,color) {
    for(let i=0;i<r.length;i++) {
      const j = (i+1)%r.length;
      this.quad(r[i],q[i],q[j],r[j],color);
    }
  }
  // [elevation, half-width, half-depth, x, z, colour up to next ring]
  loft(rows,color,n=10,power=1,phase=0) {
    let last;
    rows.forEach(([y,w,d,x=0,z=0],k)=>{
      const ring = Array.from({length:n},(_,i)=>{
        const a = i*tau/n+phase;
        return [x+sq(sin(a),power)*w,y,z-sq(cos(a),power)*d];
      });
      if(k===0)this.face(ring,color);
      else this.bridge(last,ring,rows[k-1][5]??color);
      if(k===rows.length-1)this.face(ring.slice().reverse(),rows[k][5]??color);
      last=ring;
    });
  }
  ball([x,y,z],[w,h,d],col,n=8,steps=5,power=1) {
    this.loft(Array.from({length:steps+1},(_,i)=>{
      const a = PI*((i+.28)/(steps+.56)-.5);
      return [y+h*sin(a), w*cos(a), d*cos(a),x,z];
    }),col,n,power);
  }
  block([x,y,z],[w,h,d],c) {
    w/=2;h/=2;d/=2;
    const ring = t => [[x-w,t,z-d],[x+w,t,z-d],[x+w,t,z+d],[x-w,t,z+d]];
    const a=ring(y-h),b=ring(y+h);
    this.bridge(a,b,c);
    this.face(a,c);this.face(b.reverse(),c);
  }
  rod(a,b,r,c,n=7,s=r) {
    const dir=V(b).sub(V(a)).normalize();
    const u = new T.Vector3(0,1,0);
    if(abs(dir.y)>.9)u.set(0,0,1);
    u.cross(dir).normalize();
    const v=new T.Vector3().crossVectors(dir,u);
    const ring=(q,m)=>Array.from({length:n},(_,k)=>{
      const t=k*tau/n;
      return V(q).addScaledVector(u,m*sin(t)).addScaledVector(v,m*cos(t)).toArray();
    });
    const l=ring(a,r),h=ring(b,s);
    this.bridge(l,h,c);
    this.face(l,c);this.face(h.reverse(),c);
  }
  geometry(){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(this.col,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    if(this.bones.length){
      const weights=new Float32Array(this.joints.length);
      for(let i=0;i<weights.length;i+=4)weights[i]=1;
      geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(this.joints,4));
      geo.setAttribute('skinWeight',new T.BufferAttribute(weights,4));
    }
    geo.computeVertexNormals();
    return geo;
  }
  mesh(mat,label) {
    const m = this.bones.length ? new T.SkinnedMesh(this.geometry(),mat) : new T.Mesh(this.geometry(),mat);
    if(this.bones.length){
      m.add(...this.bones);
      m.bind(new T.Skeleton(this.bones));
      // Include the full range of the animation without a per-vertex scan
      // of the first frame, which can be a stowed or seated pose.
      m.boundingSphere=new T.Sphere(new T.Vector3(0,.35,0),3.7);
    }
    m.name=label;
    m.receiveShadow=m.castShadow=true;
    return m;
  }
}


return {Parts};})();
m.boat=(()=>{const T=window.THREE;
const shell="# Čln na Váh, cln-padla. Metre, Y hore, prova +X.\nmtllib cln.mtl\nv -0.0213 0.152 -0.4817\nv 0.0896 0.152 -0.4906\nv 0.0475 0.4204 -0.6077\nv -0.07 0.42 -0.6\nv 0 0.035 -0.43\nv 0.1085 0.0311 -0.4378\nv 0.2005 0.152 -0.4993\nv 0.165 0.4209 -0.6153\nv 0.217 0.0272 -0.4455\nv 0.3116 0.152 -0.5079\nv 0.2825 0.4214 -0.6227\nv 0.3255 0.0235 -0.4531\nv 0.4228 0.152 -0.5161\nv 0.4 0.4219 -0.6299\nv 0.434 0.0198 -0.4603\nv 0.5342 0.152 -0.5238\nv 0.5175 0.4226 -0.6368\nv 0.5425 0.0164 -0.4672\nv 0.6456 0.152 -0.5311\nv 0.635 0.4233 -0.6434\nv 0.651 0.0133 -0.4737\nv 0.7571 0.152 -0.5378\nv 0.7525 0.4241 -0.6494\nv 0.7595 0.0105 -0.4797\nv 0.8687 0.152 -0.5437\nv 0.87 0.425 -0.655\nv 0.868 0.008 -0.485\nv 0.9803 0.152 -0.5488\nv 0.9875 0.4261 -0.66\nv 0.9765 0.0059 -0.4896\nv 1.092 0.152 -0.5532\nv 1.105 0.4273 -0.6643\nv 1.085 0.0042 -0.4936\nv 1.2037 0.152 -0.5567\nv 1.2225 0.4287 -0.668\nv 1.1935 0.0029 -0.4967\nv 1.3153 0.152 -0.5594\nv 1.34 0.4302 -0.6709\nv 1.302 0.0019 -0.4992\nv 1.427 0.152 -0.5612\nv 1.4575 0.4319 -0.6732\nv 1.4105 0.0011 -0.5008\nv 1.5386 0.152 -0.5622\nv 1.575 0.4338 -0.6748\nv 1.519 0.0006 -0.5017\nv 1.6502 0.152 -0.5624\nv 1.6925 0.4358 -0.6756\nv 1.6275 0.0002 -0.5018\nv 1.7617 0.152 -0.5616\nv 1.81 0.4381 -0.6756\nv 1.736 0 -0.5011\nv 1.8731 0.152 -0.5601\nv 1.9275 0.4405 -0.6748\nv 1.8445 0 -0.4996\nv 1.9845 0.152 -0.5575\nv 2.045 0.4431 -0.6731\nv 1.953 0.0001 -0.4972\nv 2.0959 0.152 -0.5539\nv 2.1625 0.446 -0.6704\nv 2.0615 0.0003 -0.4938\nv 2.2071 0.152 -0.549\nv 2.28 0.4492 -0.6664\nv 2.17 0.0008 -0.4892\nv 2.3182 0.152 -0.5425\nv 2.3975 0.4526 -0.6611\nv 2.2785 0.0015 -0.4831\nv 2.4291 0.152 -0.5343\nv 2.515 0.4564 -0.6542\nv 2.387 0.0026 -0.4755\nv 2.5399 0.152 -0.5243\nv 2.6325 0.4605 -0.6456\nv 2.4955 0.0041 -0.4662\nv 2.6504 0.152 -0.5123\nv 2.75 0.465 -0.635\nv 2.604 0.006 -0.455\nv 2.7607 0.152 -0.4979\nv 2.8675 0.4699 -0.6224\nv 2.7125 0.0084 -0.4417\nv 2.8707 0.152 -0.4813\nv 2.985 0.4752 -0.6074\nv 2.821 0.0114 -0.4264\nv 2.9804 0.152 -0.4623\nv 3.1025 0.4809 -0.5899\nv 2.9295 0.015 -0.4091\nv 3.0896 0.152 -0.4408\nv 3.22 0.487 -0.5697\nv 3.038 0.0193 -0.3897\nv 3.1985 0.152 -0.4168\nv 3.3375 0.4933 -0.5464\nv 3.1465 0.0243 -0.3683\nv 3.3069 0.152 -0.3904\nv 3.455 0.5 -0.52\nv 3.255 0.03 -0.345\nv 3.4148 0.152 -0.3615\nv 3.5725 0.507 -0.4901\nv 3.3635 0.0366 -0.3197\nv 3.5221 0.152 -0.3299\nv 3.69 0.5143 -0.4562\nv 3.472 0.044 -0.2923\nv 3.6286 0.152 -0.2957\nv 3.8075 0.5219 -0.4179\nv 3.5805 0.0525 -0.2628\nv 3.7344 0.152 -0.2587\nv 3.925 0.5299 -0.3745\nv 3.689 0.062 -0.2311\nv 3.8392 0.152 -0.219\nv 4.0425 0.5383 -0.3255\nv 3.7975 0.0727 -0.1971\nv 3.943 0.152 -0.1767\nv 4.16 0.5471 -0.2706\nv 3.906 0.0846 -0.1607\nv 4.0457 0.152 -0.1328\nv 4.2775 0.5562 -0.2105\nv 4.0145 0.0975 -0.1223\nv 4.1474 0.152 -0.0881\nv 4.395 0.5657 -0.1465\nv 4.123 0.1113 -0.0824\nv 4.2481 0.152 -0.0437\nv 4.5125 0.5753 -0.0799\nv 4.2315 0.1255 -0.0414\nv 4.3478 0.152 -0.0003\nv 4.63 0.585 -0.012\nv 4.34 0.14 0\nv -0.0213 0.152 0.4817\nv 0.0896 0.152 0.4906\nv 0.0475 0.4204 0.6077\nv -0.07 0.42 0.6\nv 0 0.035 0.43\nv 0.1085 0.0311 0.4378\nv 0.2005 0.152 0.4993\nv 0.165 0.4209 0.6153\nv 0.217 0.0272 0.4455\nv 0.3116 0.152 0.5079\nv 0.2825 0.4214 0.6227\nv 0.3255 0.0235 0.4531\nv 0.4228 0.152 0.5161\nv 0.4 0.4219 0.6299\nv 0.434 0.0198 0.4603\nv 0.5342 0.152 0.5238\nv 0.5175 0.4226 0.6368\nv 0.5425 0.0164 0.4672\nv 0.6456 0.152 0.5311\nv 0.635 0.4233 0.6434\nv 0.651 0.0133 0.4737\nv 0.7571 0.152 0.5378\nv 0.7525 0.4241 0.6494\nv 0.7595 0.0105 0.4797\nv 0.8687 0.152 0.5437\nv 0.87 0.425 0.655\nv 0.868 0.008 0.485\nv 0.9803 0.152 0.5488\nv 0.9875 0.4261 0.66\nv 0.9765 0.0059 0.4896\nv 1.092 0.152 0.5532\nv 1.105 0.4273 0.6643\nv 1.085 0.0042 0.4936\nv 1.2037 0.152 0.5567\nv 1.2225 0.4287 0.668\nv 1.1935 0.0029 0.4967\nv 1.3153 0.152 0.5594\nv 1.34 0.4302 0.6709\nv 1.302 0.0019 0.4992\nv 1.427 0.152 0.5612\nv 1.4575 0.4319 0.6732\nv 1.4105 0.0011 0.5008\nv 1.5386 0.152 0.5622\nv 1.575 0.4338 0.6748\nv 1.519 0.0006 0.5017\nv 1.6502 0.152 0.5624\nv 1.6925 0.4358 0.6756\nv 1.6275 0.0002 0.5018\nv 1.7617 0.152 0.5616\nv 1.81 0.4381 0.6756\nv 1.736 0 0.5011\nv 1.8731 0.152 0.5601\nv 1.9275 0.4405 0.6748\nv 1.8445 0 0.4996\nv 1.9845 0.152 0.5575\nv 2.045 0.4431 0.6731\nv 1.953 0.0001 0.4972\nv 2.0959 0.152 0.5539\nv 2.1625 0.446 0.6704\nv 2.0615 0.0003 0.4938\nv 2.2071 0.152 0.549\nv 2.28 0.4492 0.6664\nv 2.17 0.0008 0.4892\nv 2.3182 0.152 0.5425\nv 2.3975 0.4526 0.6611\nv 2.2785 0.0015 0.4831\nv 2.4291 0.152 0.5343\nv 2.515 0.4564 0.6542\nv 2.387 0.0026 0.4755\nv 2.5399 0.152 0.5243\nv 2.6325 0.4605 0.6456\nv 2.4955 0.0041 0.4662\nv 2.6504 0.152 0.5123\nv 2.75 0.465 0.635\nv 2.604 0.006 0.455\nv 2.7607 0.152 0.4979\nv 2.8675 0.4699 0.6224\nv 2.7125 0.0084 0.4417\nv 2.8707 0.152 0.4813\nv 2.985 0.4752 0.6074\nv 2.821 0.0114 0.4264\nv 2.9804 0.152 0.4623\nv 3.1025 0.4809 0.5899\nv 2.9295 0.015 0.4091\nv 3.0896 0.152 0.4408\nv 3.22 0.487 0.5697\nv 3.038 0.0193 0.3897\nv 3.1985 0.152 0.4168\nv 3.3375 0.4933 0.5464\nv 3.1465 0.0243 0.3683\nv 3.3069 0.152 0.3904\nv 3.455 0.5 0.52\nv 3.255 0.03 0.345\nv 3.4148 0.152 0.3615\nv 3.5725 0.507 0.4901\nv 3.3635 0.0366 0.3197\nv 3.5221 0.152 0.3299\nv 3.69 0.5143 0.4562\nv 3.472 0.044 0.2923\nv 3.6286 0.152 0.2957\nv 3.8075 0.5219 0.4179\nv 3.5805 0.0525 0.2628\nv 3.7344 0.152 0.2587\nv 3.925 0.5299 0.3745\nv 3.689 0.062 0.2311\nv 3.8392 0.152 0.219\nv 4.0425 0.5383 0.3255\nv 3.7975 0.0727 0.1971\nv 3.943 0.152 0.1767\nv 4.16 0.5471 0.2706\nv 3.906 0.0846 0.1607\nv 4.0457 0.152 0.1328\nv 4.2775 0.5562 0.2105\nv 4.0145 0.0975 0.1223\nv 4.1474 0.152 0.0881\nv 4.395 0.5657 0.1465\nv 4.123 0.1113 0.0824\nv 4.2481 0.152 0.0437\nv 4.5125 0.5753 0.0799\nv 4.2315 0.1255 0.0414\nv 4.3478 0.152 0.0003\nv 4.63 0.585 0.012\nv 3.7 0.5149 0.4531\nv 3.7 0.5149 -0.4531\nv -0.0686 0.443 -0.577\nv -0.0716 0.443 -0.6229\nv -0.0714 0.397 -0.623\nv -0.0684 0.397 -0.5771\nv 0.0491 0.3974 -0.5848\nv 0.0461 0.3974 -0.6307\nv 0.0459 0.4434 -0.6306\nv 0.0489 0.4434 -0.5847\nv 0.1666 0.3979 -0.5924\nv 0.1636 0.3979 -0.6383\nv 0.1634 0.4439 -0.6382\nv 0.1664 0.4439 -0.5923\nv 0.1663 0.4439 -0.5923\nv 0.1635 0.4439 -0.6382\nv 0.1637 0.3979 -0.6383\nv 0.1665 0.3979 -0.5924\nv 0.284 0.3984 -0.5998\nv 0.2812 0.3984 -0.6457\nv 0.281 0.4444 -0.6456\nv 0.2838 0.4444 -0.5997\nv 0.281 0.4444 -0.6457\nv 0.284 0.3984 -0.5997\nv 0.4015 0.3989 -0.6069\nv 0.3987 0.3989 -0.6529\nv 0.3985 0.4449 -0.6529\nv 0.4013 0.4449 -0.6069\nv 0.4012 0.4449 -0.6069\nv 0.3988 0.3989 -0.6529\nv 0.519 0.3996 -0.6138\nv 0.5163 0.3996 -0.6598\nv 0.516 0.4456 -0.6598\nv 0.5187 0.4456 -0.6138\nv 0.5161 0.4456 -0.6598\nv 0.5189 0.3996 -0.6138\nv 0.6364 0.4003 -0.6204\nv 0.6338 0.4003 -0.6664\nv 0.6336 0.4463 -0.6664\nv 0.6362 0.4463 -0.6204\nv 0.636 0.4463 -0.6204\nv 0.6337 0.4463 -0.6664\nv 0.634 0.4003 -0.6664\nv 0.6363 0.4003 -0.6204\nv 0.7538 0.4011 -0.6264\nv 0.7515 0.4011 -0.6724\nv 0.7512 0.4471 -0.6724\nv 0.7535 0.4471 -0.6264\nv 0.7534 0.4471 -0.6264\nv 0.7516 0.4011 -0.6724\nv 0.8713 0.402 -0.632\nv 0.8691 0.402 -0.678\nv 0.8687 0.448 -0.678\nv 0.8709 0.448 -0.632\nv 0.8708 0.448 -0.632\nv 0.8688 0.448 -0.678\nv 0.8692 0.402 -0.678\nv 0.8712 0.402 -0.632\nv 0.9887 0.4031 -0.637\nv 0.9867 0.4031 -0.683\nv 0.9863 0.4491 -0.683\nv 0.9883 0.4491 -0.637\nv 0.9881 0.4491 -0.637\nv 0.9864 0.4491 -0.683\nv 0.9869 0.4031 -0.683\nv 0.9886 0.4031 -0.637\nv 1.1061 0.4043 -0.6413\nv 1.1044 0.4043 -0.6873\nv 1.1039 0.4503 -0.6873\nv 1.1056 0.4503 -0.6413\nv 1.1055 0.4503 -0.6413\nv 1.104 0.4503 -0.6873\nv 1.1045 0.4043 -0.6873\nv 1.106 0.4043 -0.6413\nv 1.2235 0.4057 -0.645\nv 1.222 0.4057 -0.691\nv 1.2215 0.4517 -0.691\nv 1.223 0.4517 -0.645\nv 1.2228 0.4517 -0.645\nv 1.2216 0.4517 -0.691\nv 1.2222 0.4057 -0.691\nv 1.2234 0.4057 -0.645\nv 1.3409 0.4072 -0.6479\nv 1.3397 0.4072 -0.6939\nv 1.3391 0.4532 -0.6939\nv 1.3403 0.4532 -0.6479\nv 1.3401 0.4532 -0.6479\nv 1.3392 0.4532 -0.6939\nv 1.3399 0.4072 -0.6939\nv 1.3408 0.4072 -0.6479\nv 1.4583 0.4089 -0.6502\nv 1.4574 0.4089 -0.6962\nv 1.4567 0.4549 -0.6962\nv 1.4576 0.4549 -0.6502\nv 1.4574 0.4549 -0.6502\nv 1.4568 0.4549 -0.6962\nv 1.4576 0.4089 -0.6962\nv 1.4582 0.4089 -0.6502\nv 1.5757 0.4108 -0.6518\nv 1.5751 0.4108 -0.6978\nv 1.5743 0.4568 -0.6978\nv 1.5749 0.4568 -0.6518\nv 1.5748 0.4568 -0.6518\nv 1.5745 0.4568 -0.6978\nv 1.5752 0.4108 -0.6978\nv 1.5755 0.4108 -0.6518\nv 1.693 0.4128 -0.6526\nv 1.6927 0.4128 -0.6986\nv 1.692 0.4588 -0.6986\nv 1.6923 0.4588 -0.6526\nv 1.692 0.4588 -0.6526\nv 1.693 0.4128 -0.6986\nv 1.8105 0.4151 -0.6526\nv 1.8105 0.4151 -0.6986\nv 1.8095 0.4611 -0.6986\nv 1.8095 0.4611 -0.6526\nv 1.8094 0.4611 -0.6526\nv 1.8097 0.4611 -0.6986\nv 1.8106 0.4151 -0.6986\nv 1.8103 0.4151 -0.6526\nv 1.9278 0.4175 -0.6518\nv 1.9281 0.4175 -0.6978\nv 1.9272 0.4635 -0.6978\nv 1.9269 0.4635 -0.6518\nv 1.9267 0.4635 -0.6518\nv 1.9273 0.4635 -0.6978\nv 1.9283 0.4175 -0.6978\nv 1.9277 0.4175 -0.6518\nv 2.0452 0.4201 -0.6501\nv 2.0458 0.4201 -0.6961\nv 2.0448 0.4661 -0.6961\nv 2.0442 0.4661 -0.6501\nv 2.0439 0.4661 -0.6501\nv 2.045 0.4661 -0.6961\nv 2.0461 0.4201 -0.6961\nv 2.045 0.4201 -0.6501\nv 2.1625 0.423 -0.6474\nv 2.1636 0.423 -0.6934\nv 2.1625 0.469 -0.6934\nv 2.1614 0.469 -0.6474\nv 2.1611 0.469 -0.6474\nv 2.1627 0.469 -0.6934\nv 2.1639 0.423 -0.6934\nv 2.1623 0.423 -0.6474\nv 2.2798 0.4262 -0.6434\nv 2.2814 0.4262 -0.6894\nv 2.2802 0.4722 -0.6894\nv 2.2786 0.4722 -0.6434\nv 2.2783 0.4722 -0.6435\nv 2.2804 0.4722 -0.6894\nv 2.2817 0.4262 -0.6893\nv 2.2796 0.4262 -0.6434\nv 2.3971 0.4296 -0.6381\nv 2.3992 0.4296 -0.684\nv 2.3979 0.4756 -0.6841\nv 2.3958 0.4756 -0.6382\nv 2.3954 0.4756 -0.6382\nv 2.3981 0.4756 -0.6841\nv 2.3996 0.4296 -0.684\nv 2.3969 0.4296 -0.6381\nv 2.5144 0.4334 -0.6312\nv 2.5171 0.4334 -0.6771\nv 2.5156 0.4794 -0.6772\nv 2.5129 0.4794 -0.6313\nv 2.5125 0.4794 -0.6313\nv 2.5159 0.4794 -0.6772\nv 2.5175 0.4334 -0.6771\nv 2.5141 0.4334 -0.6312\nv 2.6316 0.4375 -0.6226\nv 2.635 0.4375 -0.6685\nv 2.6334 0.4835 -0.6686\nv 2.63 0.4835 -0.6227\nv 2.6296 0.4835 -0.6228\nv 2.6337 0.4835 -0.6686\nv 2.6354 0.4375 -0.6684\nv 2.6313 0.4375 -0.6226\nv 2.7488 0.442 -0.612\nv 2.7529 0.442 -0.6578\nv 2.7512 0.488 -0.658\nv 2.7471 0.488 -0.6122\nv 2.7466 0.488 -0.6122\nv 2.7515 0.488 -0.658\nv 2.7534 0.442 -0.6578\nv 2.7485 0.442 -0.612\nv 2.866 0.4469 -0.5994\nv 2.8709 0.4469 -0.6452\nv 2.869 0.4929 -0.6454\nv 2.8641 0.4929 -0.5996\nv 2.8636 0.4929 -0.5997\nv 2.8694 0.4929 -0.6453\nv 2.8714 0.4469 -0.6451\nv 2.8656 0.4469 -0.5995\nv 2.9831 0.4522 -0.5845\nv 2.9889 0.4522 -0.6301\nv 2.9869 0.4982 -0.6303\nv 2.9811 0.4982 -0.5847\nv 2.9805 0.4982 -0.5848\nv 2.9873 0.4982 -0.6303\nv 2.9895 0.4522 -0.63\nv 2.9827 0.4522 -0.5845\nv 3.1002 0.4579 -0.567\nv 3.107 0.4579 -0.6125\nv 3.1048 0.5039 -0.6128\nv 3.098 0.5039 -0.5673\nv 3.0974 0.5039 -0.5674\nv 3.1052 0.5039 -0.6128\nv 3.1076 0.4579 -0.6124\nv 3.0998 0.4579 -0.567\nv 3.2173 0.464 -0.5468\nv 3.2251 0.464 -0.5922\nv 3.2227 0.51 -0.5926\nv 3.2149 0.51 -0.5472\nv 3.2143 0.51 -0.5474\nv 3.2233 0.51 -0.5925\nv 3.2257 0.464 -0.592\nv 3.2167 0.464 -0.5469\nv 3.3342 0.4703 -0.5236\nv 3.3432 0.4703 -0.5687\nv 3.3408 0.5163 -0.5692\nv 3.3318 0.5163 -0.5241\nv 3.3312 0.5163 -0.5242\nv 3.3413 0.5163 -0.5691\nv 3.3438 0.4703 -0.5686\nv 3.3337 0.4703 -0.5237\nv 3.4512 0.477 -0.4973\nv 3.4613 0.477 -0.5422\nv 3.4588 0.523 -0.5427\nv 3.4487 0.523 -0.4978\nv 3.448 0.523 -0.498\nv 3.4594 0.523 -0.5426\nv 3.462 0.477 -0.542\nv 3.4506 0.477 -0.4974\nv 3.5681 0.484 -0.4675\nv 3.5795 0.484 -0.5121\nv 3.5769 0.53 -0.5127\nv 3.5655 0.53 -0.4681\nv 3.5648 0.53 -0.4684\nv 3.5776 0.53 -0.5126\nv 3.5802 0.484 -0.5118\nv 3.5674 0.484 -0.4676\nv 3.6849 0.4913 -0.4337\nv 3.6977 0.4913 -0.4779\nv 3.6951 0.5373 -0.4787\nv 3.6823 0.5373 -0.4345\nv 3.6815 0.5373 -0.4348\nv 3.6958 0.5373 -0.4785\nv 3.6985 0.4913 -0.4776\nv 3.6842 0.4913 -0.4339\nv 3.8017 0.4989 -0.3956\nv 3.816 0.4989 -0.4393\nv 3.8133 0.5449 -0.4402\nv 3.799 0.5449 -0.3965\nv 3.7982 0.5449 -0.3968\nv 3.8141 0.5449 -0.44\nv 3.8168 0.4989 -0.439\nv 3.8009 0.4989 -0.3958\nv 3.9184 0.5069 -0.3524\nv 3.9343 0.5069 -0.3956\nv 3.9316 0.5529 -0.3966\nv 3.9157 0.5529 -0.3534\nv 3.9147 0.5529 -0.3539\nv 3.9325 0.5529 -0.3963\nv 3.9353 0.5069 -0.3951\nv 3.9175 0.5069 -0.3527\nv 4.035 0.5153 -0.3037\nv 4.0528 0.5153 -0.3461\nv 4.05 0.5613 -0.3473\nv 4.0322 0.5613 -0.3049\nv 4.0314 0.5612 -0.3053\nv 4.0508 0.5612 -0.347\nv 4.0536 0.5154 -0.3457\nv 4.0342 0.5154 -0.304\nv 4.1517 0.5242 -0.2491\nv 4.1711 0.5242 -0.2908\nv 4.1683 0.57 -0.2921\nv 4.1489 0.57 -0.2504\nv 4.1481 0.57 -0.2508\nv 4.1691 0.57 -0.2918\nv 4.1719 0.5242 -0.2904\nv 4.1509 0.5242 -0.2494\nv 4.2684 0.5333 -0.1893\nv 4.2894 0.5333 -0.2303\nv 4.2866 0.5791 -0.2317\nv 4.2656 0.5791 -0.1907\nv 4.2651 0.5791 -0.1911\nv 4.2871 0.5791 -0.2315\nv 4.2899 0.5333 -0.2299\nv 4.2679 0.5333 -0.1895\nv 4.3854 0.5428 -0.1255\nv 4.4074 0.5428 -0.1659\nv 4.4046 0.5886 -0.1675\nv 4.3826 0.5886 -0.1271\nv 4.3822 0.5886 -0.1273\nv 4.4049 0.5886 -0.1673\nv 4.4078 0.5428 -0.1657\nv 4.3851 0.5428 -0.1257\nv 4.5026 0.5524 -0.0591\nv 4.5253 0.5524 -0.0991\nv 4.5224 0.5982 -0.1007\nv 4.4997 0.5982 -0.0607\nv 4.4996 0.5982 -0.0608\nv 4.5226 0.5982 -0.1006\nv 4.5254 0.5524 -0.099\nv 4.5024 0.5524 -0.0592\nv 4.6199 0.5621 0.0087\nv 4.6429 0.5621 -0.0311\nv 4.6401 0.6079 -0.0327\nv 4.6171 0.6079 0.0071\nv -0.0716 0.443 0.6229\nv -0.0686 0.443 0.577\nv -0.0684 0.397 0.5771\nv -0.0714 0.397 0.623\nv 0.0461 0.3974 0.6307\nv 0.0491 0.3974 0.5848\nv 0.0489 0.4434 0.5847\nv 0.0459 0.4434 0.6306\nv 0.1636 0.3979 0.6383\nv 0.1666 0.3979 0.5924\nv 0.1664 0.4439 0.5923\nv 0.1634 0.4439 0.6382\nv 0.1635 0.4439 0.6382\nv 0.1663 0.4439 0.5923\nv 0.1665 0.3979 0.5924\nv 0.1637 0.3979 0.6383\nv 0.2812 0.3984 0.6457\nv 0.284 0.3984 0.5998\nv 0.2838 0.4444 0.5997\nv 0.281 0.4444 0.6456\nv 0.281 0.4444 0.6457\nv 0.284 0.3984 0.5997\nv 0.3987 0.3989 0.6529\nv 0.4015 0.3989 0.6069\nv 0.4013 0.4449 0.6069\nv 0.3985 0.4449 0.6529\nv 0.4012 0.4449 0.6069\nv 0.3988 0.3989 0.6529\nv 0.5163 0.3996 0.6598\nv 0.519 0.3996 0.6138\nv 0.5187 0.4456 0.6138\nv 0.516 0.4456 0.6598\nv 0.5161 0.4456 0.6598\nv 0.5189 0.3996 0.6138\nv 0.6338 0.4003 0.6664\nv 0.6364 0.4003 0.6204\nv 0.6362 0.4463 0.6204\nv 0.6336 0.4463 0.6664\nv 0.6337 0.4463 0.6664\nv 0.636 0.4463 0.6204\nv 0.6363 0.4003 0.6204\nv 0.634 0.4003 0.6664\nv 0.7515 0.4011 0.6724\nv 0.7538 0.4011 0.6264\nv 0.7535 0.4471 0.6264\nv 0.7512 0.4471 0.6724\nv 0.7534 0.4471 0.6264\nv 0.7516 0.4011 0.6724\nv 0.8691 0.402 0.678\nv 0.8713 0.402 0.632\nv 0.8709 0.448 0.632\nv 0.8687 0.448 0.678\nv 0.8688 0.448 0.678\nv 0.8708 0.448 0.632\nv 0.8712 0.402 0.632\nv 0.8692 0.402 0.678\nv 0.9867 0.4031 0.683\nv 0.9887 0.4031 0.637\nv 0.9883 0.4491 0.637\nv 0.9863 0.4491 0.683\nv 0.9864 0.4491 0.683\nv 0.9881 0.4491 0.637\nv 0.9886 0.4031 0.637\nv 0.9869 0.4031 0.683\nv 1.1044 0.4043 0.6873\nv 1.1061 0.4043 0.6413\nv 1.1056 0.4503 0.6413\nv 1.1039 0.4503 0.6873\nv 1.104 0.4503 0.6873\nv 1.1055 0.4503 0.6413\nv 1.106 0.4043 0.6413\nv 1.1045 0.4043 0.6873\nv 1.222 0.4057 0.691\nv 1.2235 0.4057 0.645\nv 1.223 0.4517 0.645\nv 1.2215 0.4517 0.691\nv 1.2216 0.4517 0.691\nv 1.2228 0.4517 0.645\nv 1.2234 0.4057 0.645\nv 1.2222 0.4057 0.691\nv 1.3397 0.4072 0.6939\nv 1.3409 0.4072 0.6479\nv 1.3403 0.4532 0.6479\nv 1.3391 0.4532 0.6939\nv 1.3392 0.4532 0.6939\nv 1.3401 0.4532 0.6479\nv 1.3408 0.4072 0.6479\nv 1.3399 0.4072 0.6939\nv 1.4574 0.4089 0.6962\nv 1.4583 0.4089 0.6502\nv 1.4576 0.4549 0.6502\nv 1.4567 0.4549 0.6962\nv 1.4568 0.4549 0.6962\nv 1.4574 0.4549 0.6502\nv 1.4582 0.4089 0.6502\nv 1.4576 0.4089 0.6962\nv 1.5751 0.4108 0.6978\nv 1.5757 0.4108 0.6518\nv 1.5749 0.4568 0.6518\nv 1.5743 0.4568 0.6978\nv 1.5745 0.4568 0.6978\nv 1.5748 0.4568 0.6518\nv 1.5755 0.4108 0.6518\nv 1.5752 0.4108 0.6978\nv 1.6927 0.4128 0.6986\nv 1.693 0.4128 0.6526\nv 1.6923 0.4588 0.6526\nv 1.692 0.4588 0.6986\nv 1.692 0.4588 0.6526\nv 1.693 0.4128 0.6986\nv 1.8105 0.4151 0.6986\nv 1.8105 0.4151 0.6526\nv 1.8095 0.4611 0.6526\nv 1.8095 0.4611 0.6986\nv 1.8097 0.4611 0.6986\nv 1.8094 0.4611 0.6526\nv 1.8103 0.4151 0.6526\nv 1.8106 0.4151 0.6986\nv 1.9281 0.4175 0.6978\nv 1.9278 0.4175 0.6518\nv 1.9269 0.4635 0.6518\nv 1.9272 0.4635 0.6978\nv 1.9273 0.4635 0.6978\nv 1.9267 0.4635 0.6518\nv 1.9277 0.4175 0.6518\nv 1.9283 0.4175 0.6978\nv 2.0458 0.4201 0.6961\nv 2.0452 0.4201 0.6501\nv 2.0442 0.4661 0.6501\nv 2.0448 0.4661 0.6961\nv 2.045 0.4661 0.6961\nv 2.0439 0.4661 0.6501\nv 2.045 0.4201 0.6501\nv 2.0461 0.4201 0.6961\nv 2.1636 0.423 0.6934\nv 2.1625 0.423 0.6474\nv 2.1614 0.469 0.6474\nv 2.1625 0.469 0.6934\nv 2.1627 0.469 0.6934\nv 2.1611 0.469 0.6474\nv 2.1623 0.423 0.6474\nv 2.1639 0.423 0.6934\nv 2.2814 0.4262 0.6894\nv 2.2798 0.4262 0.6434\nv 2.2786 0.4722 0.6434\nv 2.2802 0.4722 0.6894\nv 2.2804 0.4722 0.6894\nv 2.2783 0.4722 0.6435\nv 2.2796 0.4262 0.6434\nv 2.2817 0.4262 0.6893\nv 2.3992 0.4296 0.684\nv 2.3971 0.4296 0.6381\nv 2.3958 0.4756 0.6382\nv 2.3979 0.4756 0.6841\nv 2.3981 0.4756 0.6841\nv 2.3954 0.4756 0.6382\nv 2.3969 0.4296 0.6381\nv 2.3996 0.4296 0.684\nv 2.5171 0.4334 0.6771\nv 2.5144 0.4334 0.6312\nv 2.5129 0.4794 0.6313\nv 2.5156 0.4794 0.6772\nv 2.5159 0.4794 0.6772\nv 2.5125 0.4794 0.6313\nv 2.5141 0.4334 0.6312\nv 2.5175 0.4334 0.6771\nv 2.635 0.4375 0.6685\nv 2.6316 0.4375 0.6226\nv 2.63 0.4835 0.6227\nv 2.6334 0.4835 0.6686\nv 2.6337 0.4835 0.6686\nv 2.6296 0.4835 0.6228\nv 2.6313 0.4375 0.6226\nv 2.6354 0.4375 0.6684\nv 2.7529 0.442 0.6578\nv 2.7488 0.442 0.612\nv 2.7471 0.488 0.6122\nv 2.7512 0.488 0.658\nv 2.7515 0.488 0.658\nv 2.7466 0.488 0.6122\nv 2.7485 0.442 0.612\nv 2.7534 0.442 0.6578\nv 2.8709 0.4469 0.6452\nv 2.866 0.4469 0.5994\nv 2.8641 0.4929 0.5996\nv 2.869 0.4929 0.6454\nv 2.8694 0.4929 0.6453\nv 2.8636 0.4929 0.5997\nv 2.8656 0.4469 0.5995\nv 2.8714 0.4469 0.6451\nv 2.9889 0.4522 0.6301\nv 2.9831 0.4522 0.5845\nv 2.9811 0.4982 0.5847\nv 2.9869 0.4982 0.6303\nv 2.9873 0.4982 0.6303\nv 2.9805 0.4982 0.5848\nv 2.9827 0.4522 0.5845\nv 2.9895 0.4522 0.63\nv 3.107 0.4579 0.6125\nv 3.1002 0.4579 0.567\nv 3.098 0.5039 0.5673\nv 3.1048 0.5039 0.6128\nv 3.1052 0.5039 0.6128\nv 3.0974 0.5039 0.5674\nv 3.0998 0.4579 0.567\nv 3.1076 0.4579 0.6124\nv 3.2251 0.464 0.5922\nv 3.2173 0.464 0.5468\nv 3.2149 0.51 0.5472\nv 3.2227 0.51 0.5926\nv 3.2233 0.51 0.5925\nv 3.2143 0.51 0.5474\nv 3.2167 0.464 0.5469\nv 3.2257 0.464 0.592\nv 3.3432 0.4703 0.5687\nv 3.3342 0.4703 0.5236\nv 3.3318 0.5163 0.5241\nv 3.3408 0.5163 0.5692\nv 3.3413 0.5163 0.5691\nv 3.3312 0.5163 0.5242\nv 3.3337 0.4703 0.5237\nv 3.3438 0.4703 0.5686\nv 3.4613 0.477 0.5422\nv 3.4512 0.477 0.4973\nv 3.4487 0.523 0.4978\nv 3.4588 0.523 0.5427\nv 3.4594 0.523 0.5426\nv 3.448 0.523 0.498\nv 3.4506 0.477 0.4974\nv 3.462 0.477 0.542\nv 3.5795 0.484 0.5121\nv 3.5681 0.484 0.4675\nv 3.5655 0.53 0.4681\nv 3.5769 0.53 0.5127\nv 3.5776 0.53 0.5126\nv 3.5648 0.53 0.4684\nv 3.5674 0.484 0.4676\nv 3.5802 0.484 0.5118\nv 3.6977 0.4913 0.4779\nv 3.6849 0.4913 0.4337\nv 3.6823 0.5373 0.4345\nv 3.6951 0.5373 0.4787\nv 3.6958 0.5373 0.4785\nv 3.6815 0.5373 0.4348\nv 3.6842 0.4913 0.4339\nv 3.6985 0.4913 0.4776\nv 3.816 0.4989 0.4393\nv 3.8017 0.4989 0.3956\nv 3.799 0.5449 0.3965\nv 3.8133 0.5449 0.4402\nv 3.8141 0.5449 0.44\nv 3.7982 0.5449 0.3968\nv 3.8009 0.4989 0.3958\nv 3.8168 0.4989 0.439\nv 3.9343 0.5069 0.3956\nv 3.9184 0.5069 0.3524\nv 3.9157 0.5529 0.3534\nv 3.9316 0.5529 0.3966\nv 3.9325 0.5529 0.3963\nv 3.9147 0.5529 0.3539\nv 3.9175 0.5069 0.3527\nv 3.9353 0.5069 0.3951\nv 4.0528 0.5153 0.3461\nv 4.035 0.5153 0.3037\nv 4.0322 0.5613 0.3049\nv 4.05 0.5613 0.3473\nv 4.0508 0.5612 0.347\nv 4.0314 0.5612 0.3053\nv 4.0342 0.5154 0.304\nv 4.0536 0.5154 0.3457\nv 4.1711 0.5242 0.2908\nv 4.1517 0.5242 0.2491\nv 4.1489 0.57 0.2504\nv 4.1683 0.57 0.2921\nv 4.1691 0.57 0.2918\nv 4.1481 0.57 0.2508\nv 4.1509 0.5242 0.2494\nv 4.1719 0.5242 0.2904\nv 4.2894 0.5333 0.2303\nv 4.2684 0.5333 0.1893\nv 4.2656 0.5791 0.1907\nv 4.2866 0.5791 0.2317\nv 4.2871 0.5791 0.2315\nv 4.2651 0.5791 0.1911\nv 4.2679 0.5333 0.1895\nv 4.2899 0.5333 0.2299\nv 4.4074 0.5428 0.1659\nv 4.3854 0.5428 0.1255\nv 4.3826 0.5886 0.1271\nv 4.4046 0.5886 0.1675\nv 4.4049 0.5886 0.1673\nv 4.3822 0.5886 0.1273\nv 4.3851 0.5428 0.1257\nv 4.4078 0.5428 0.1657\nv 4.5253 0.5524 0.0991\nv 4.5026 0.5524 0.0591\nv 4.4997 0.5982 0.0607\nv 4.5224 0.5982 0.1007\nv 4.5226 0.5982 0.1006\nv 4.4996 0.5982 0.0608\nv 4.5024 0.5524 0.0592\nv 4.5254 0.5524 0.099\nv 4.6429 0.5621 0.0311\nv 4.6199 0.5621 -0.0087\nv 4.6171 0.6079 -0.0071\nv 4.6401 0.6079 0.0327\nv 0 0.035 0.4085\nv 0.1085 0.0311 0.4159\nv 0.1085 0.0311 -0.4159\nv 0 0.035 -0.4085\nv 0.217 0.0272 0.4232\nv 0.217 0.0272 -0.4232\nv 0.3255 0.0235 0.4304\nv 0.3255 0.0235 -0.4304\nv 0.434 0.0198 0.4373\nv 0.434 0.0198 -0.4373\nv 0.5425 0.0164 0.4438\nv 0.5425 0.0164 -0.4438\nv 0.651 0.0133 0.45\nv 0.651 0.0133 -0.45\nv 0.7595 0.0105 0.4557\nv 0.7595 0.0105 -0.4557\nv 0.868 0.008 0.4607\nv 0.868 0.008 -0.4607\nv 0.9765 0.0059 0.4651\nv 0.9765 0.0059 -0.4651\nv 1.085 0.0042 0.4689\nv 1.085 0.0042 -0.4689\nv 1.1935 0.0029 0.4719\nv 1.1935 0.0029 -0.4719\nv 1.302 0.0019 0.4742\nv 1.302 0.0019 -0.4742\nv 1.4105 0.0011 0.4758\nv 1.4105 0.0011 -0.4758\nv 1.519 0.0006 0.4766\nv 1.519 0.0006 -0.4766\nv 1.6275 0.0002 0.4767\nv 1.6275 0.0002 -0.4767\nv 1.736 0 0.476\nv 1.736 0 -0.476\nv 1.8445 0 0.4746\nv 1.8445 0 -0.4746\nv 1.953 0.0001 0.4723\nv 1.953 0.0001 -0.4723\nv 2.0615 0.0003 0.4691\nv 2.0615 0.0003 -0.4691\nv 2.17 0.0008 0.4647\nv 2.17 0.0008 -0.4647\nv 2.2785 0.0015 0.4589\nv 2.2785 0.0015 -0.4589\nv 2.387 0.0026 0.4517\nv 2.387 0.0026 -0.4517\nv 2.4955 0.0041 0.4429\nv 2.4955 0.0041 -0.4429\nv 2.604 0.006 0.4323\nv 2.604 0.006 -0.4323\nv 2.7125 0.0084 0.4196\nv 2.7125 0.0084 -0.4196\nv 2.821 0.0114 0.4051\nv 2.821 0.0114 -0.4051\nv 2.9295 0.015 0.3886\nv 2.9295 0.015 -0.3886\nv 3.038 0.0193 0.3702\nv 3.038 0.0193 -0.3702\nv 3.1465 0.0243 0.3499\nv 3.1465 0.0243 -0.3499\nv 3.255 0.03 0.3277\nv 3.255 0.03 -0.3277\nv 3.3635 0.0366 0.3037\nv 3.3635 0.0366 -0.3037\nv 3.472 0.044 0.2777\nv 3.472 0.044 -0.2777\nv 3.5805 0.0525 0.2497\nv 3.5805 0.0525 -0.2497\nv 3.689 0.062 0.2195\nv 3.689 0.062 -0.2195\nv 3.7975 0.0727 0.1872\nv 3.7975 0.0727 -0.1872\nv 3.906 0.0846 0.1527\nv 3.906 0.0846 -0.1527\nv 4.0145 0.0975 0.1162\nv 4.0145 0.0975 -0.1162\nv 4.123 0.1113 0.0783\nv 4.123 0.1113 -0.0783\nv 4.2315 0.1255 0.0393\nv 4.2315 0.1255 -0.0393\nv 0.02 0.02 0.4889\nv 0.02 0.02 -0.4889\nv 0.02 0.309 -0.5556\nv 0.02 0.309 0.5556\nv 0.6 0.02 0.5225\nv 0.6 0.02 -0.5225\nv 0.6 0.309 -0.5937\nv 0.6 0.309 0.5937\nv 1.6 0.02 0.5298\nv 1.6 0.02 -0.5298\nv 1.6 0.259 -0.602\nv 1.6 0.259 0.602\nv 1.9 0.02 0.5271\nv 1.9 0.02 -0.5271\nv 1.9 0.259 -0.599\nv 1.9 0.259 0.599\nv 2.85 0.02 0.4638\nv 2.85 0.02 -0.4638\nv 2.85 0.259 -0.527\nv 2.85 0.259 0.527\nv 3.15 0.02 0.4162\nv 3.15 0.02 -0.4162\nv 3.15 0.259 -0.473\nv 3.15 0.259 0.473\nv 3.7 0.0631 0.2278\nv 3.7 0.0631 -0.2278\nv 1 0.447 -0.695\nv 1.28 0.447 -0.695\nv 1.28 0.447 -1.075\nv 1 0.447 -1.075\nv 1 0.202 -1.075\nv 1.28 0.202 -1.075\nv 1 0.202 -0.695\nv 1.28 0.202 -0.695\nv 1.295 0.447 -0.695\nv 1.575 0.447 -0.695\nv 1.575 0.447 -1.075\nv 1.295 0.447 -1.075\nv 1.295 0.202 -1.075\nv 1.575 0.202 -1.075\nv 1.295 0.202 -0.695\nv 1.575 0.202 -0.695\nv 1 0.447 0.695\nv 1.28 0.447 0.695\nv 1.28 0.447 1.075\nv 1 0.447 1.075\nv 1 0.202 1.075\nv 1.28 0.202 1.075\nv 1 0.202 0.695\nv 1.28 0.202 0.695\nv 1.295 0.447 0.695\nv 1.575 0.447 0.695\nv 1.575 0.447 1.075\nv 1.295 0.447 1.075\nv 1.295 0.202 1.075\nv 1.575 0.202 1.075\nv 1.295 0.202 0.695\nv 1.575 0.202 0.695\nv 2.38 0.447 -0.682\nv 2.66 0.447 -0.682\nv 2.66 0.447 -1.062\nv 2.38 0.447 -1.062\nv 2.38 0.202 -1.062\nv 2.66 0.202 -1.062\nv 2.38 0.202 -0.682\nv 2.66 0.202 -0.682\nv 2.675 0.447 -0.682\nv 2.955 0.447 -0.682\nv 2.955 0.447 -1.062\nv 2.675 0.447 -1.062\nv 2.675 0.202 -1.062\nv 2.955 0.202 -1.062\nv 2.675 0.202 -0.682\nv 2.955 0.202 -0.682\nv 2.38 0.447 0.682\nv 2.66 0.447 0.682\nv 2.66 0.447 1.062\nv 2.38 0.447 1.062\nv 2.38 0.202 1.062\nv 2.66 0.202 1.062\nv 2.38 0.202 0.682\nv 2.66 0.202 0.682\nv 2.675 0.447 0.682\nv 2.955 0.447 0.682\nv 2.955 0.447 1.062\nv 2.675 0.447 1.062\nv 2.675 0.202 1.062\nv 2.955 0.202 1.062\nv 2.675 0.202 0.682\nv 2.955 0.202 0.682\nv -0.27 0.43 0.095\nv -0.27 0.43 -0.095\nv -0.27 0.69 -0.095\nv -0.27 0.69 0.095\nv -0.06 0.43 0.095\nv -0.06 0.43 -0.095\nv -0.06 0.69 -0.095\nv -0.06 0.69 0.095\nv -0.215 0.152 0.04\nv -0.215 0.152 -0.04\nv -0.215 0.43 -0.04\nv -0.215 0.43 0.04\nv -0.13 0.152 0.04\nv -0.13 0.152 -0.04\nv -0.13 0.43 -0.04\nv -0.13 0.43 0.04\nv 0.532 1.0371 -0.3356\nv 0.5017 1.0371 -0.3511\nv 0.488 1.0209 -0.3244\nv 0.5183 1.0209 -0.3089\nv 0.7483 0.0839 -0.7577\nv 0.718 0.0839 -0.7732\nv 0.7317 0.1001 -0.7998\nv 0.762 0.1001 -0.7843\nv 1.9312 0.9876 0.3506\nv 1.9617 0.9876 0.3357\nv 1.9488 0.9704 0.3094\nv 1.9183 0.9704 0.3243\nv 2.1483 0.0834 0.7945\nv 2.1788 0.0834 0.7795\nv 2.1917 0.1006 0.8058\nv 2.1612 0.1006 0.8208\nv 3.2065 0.9769 -0.3127\nv 3.2065 0.9887 -0.3446\nv 3.1735 0.9811 -0.3473\nv 3.1735 0.9693 -0.3154\nv 3.4035 0.0823 -0.6433\nv 3.4035 0.0941 -0.6752\nv 3.4365 0.1017 -0.6724\nv 3.4365 0.0899 -0.6405\no trup\nusemtl trup\nf 1 2 3 4\nf 5 6 2 1\nf 2 7 8 3\nf 6 9 7 2\nf 7 10 11 8\nf 9 12 10 7\nf 10 13 14 11\nf 12 15 13 10\nf 13 16 17 14\nf 15 18 16 13\nf 16 19 20 17\nf 18 21 19 16\nf 19 22 23 20\nf 21 24 22 19\nf 22 25 26 23\nf 24 27 25 22\nf 25 28 29 26\nf 27 30 28 25\nf 28 31 32 29\nf 30 33 31 28\nf 31 34 35 32\nf 33 36 34 31\nf 34 37 38 35\nf 36 39 37 34\nf 37 40 41 38\nf 39 42 40 37\nf 40 43 44 41\nf 42 45 43 40\nf 43 46 47 44\nf 45 48 46 43\nf 46 49 50 47\nf 48 51 49 46\nf 49 52 53 50\nf 51 54 52 49\nf 52 55 56 53\nf 54 57 55 52\nf 55 58 59 56\nf 57 60 58 55\nf 58 61 62 59\nf 60 63 61 58\nf 61 64 65 62\nf 63 66 64 61\nf 64 67 68 65\nf 66 69 67 64\nf 67 70 71 68\nf 69 72 70 67\nf 70 73 74 71\nf 72 75 73 70\nf 73 76 77 74\nf 75 78 76 73\nf 76 79 80 77\nf 78 81 79 76\nf 79 82 83 80\nf 81 84 82 79\nf 82 85 86 83\nf 84 87 85 82\nf 85 88 89 86\nf 87 90 88 85\nf 88 91 92 89\nf 90 93 91 88\nf 91 94 95 92\nf 93 96 94 91\nf 94 97 98 95\nf 96 99 97 94\nf 97 100 101 98\nf 99 102 100 97\nf 100 103 104 101\nf 102 105 103 100\nf 103 106 107 104\nf 105 108 106 103\nf 106 109 110 107\nf 108 111 109 106\nf 109 112 113 110\nf 111 114 112 109\nf 112 115 116 113\nf 114 117 115 112\nf 115 118 119 116\nf 117 120 118 115\nf 118 121 122 119\nf 120 123 121 118\nf 124 125 126 127\nf 128 129 125 124\nf 125 130 131 126\nf 129 132 130 125\nf 130 133 134 131\nf 132 135 133 130\nf 133 136 137 134\nf 135 138 136 133\nf 136 139 140 137\nf 138 141 139 136\nf 139 142 143 140\nf 141 144 142 139\nf 142 145 146 143\nf 144 147 145 142\nf 145 148 149 146\nf 147 150 148 145\nf 148 151 152 149\nf 150 153 151 148\nf 151 154 155 152\nf 153 156 154 151\nf 154 157 158 155\nf 156 159 157 154\nf 157 160 161 158\nf 159 162 160 157\nf 160 163 164 161\nf 162 165 163 160\nf 163 166 167 164\nf 165 168 166 163\nf 166 169 170 167\nf 168 171 169 166\nf 169 172 173 170\nf 171 174 172 169\nf 172 175 176 173\nf 174 177 175 172\nf 175 178 179 176\nf 177 180 178 175\nf 178 181 182 179\nf 180 183 181 178\nf 181 184 185 182\nf 183 186 184 181\nf 184 187 188 185\nf 186 189 187 184\nf 187 190 191 188\nf 189 192 190 187\nf 190 193 194 191\nf 192 195 193 190\nf 193 196 197 194\nf 195 198 196 193\nf 196 199 200 197\nf 198 201 199 196\nf 199 202 203 200\nf 201 204 202 199\nf 202 205 206 203\nf 204 207 205 202\nf 205 208 209 206\nf 207 210 208 205\nf 208 211 212 209\nf 210 213 211 208\nf 211 214 215 212\nf 213 216 214 211\nf 214 217 218 215\nf 216 219 217 214\nf 217 220 221 218\nf 219 222 220 217\nf 220 223 224 221\nf 222 225 223 220\nf 223 226 227 224\nf 225 228 226 223\nf 226 229 230 227\nf 228 231 229 226\nf 229 232 233 230\nf 231 234 232 229\nf 232 235 236 233\nf 234 237 235 232\nf 235 238 239 236\nf 237 240 238 235\nf 238 241 242 239\nf 240 243 241 238\nf 241 244 245 242\nf 243 123 244 241\nf 246 224 101 247\nf 224 227 104 101\nf 227 230 107 104\nf 230 233 110 107\nf 233 236 113 110\nf 236 239 116 113\nf 239 242 119 116\nf 242 245 122 119\no drevo_tmave\nusemtl drevo_tmave\nf 248 249 250 251\nf 252 253 254 255\nf 251 250 253 252\nf 250 249 254 253\nf 249 248 255 254\nf 248 251 252 255\nf 255 254 253 252\nf 256 257 258 259\nf 252 253 257 256\nf 253 254 258 257\nf 254 255 259 258\nf 255 252 256 259\nf 260 261 262 263\nf 264 265 266 267\nf 263 262 265 264\nf 262 261 266 265\nf 261 260 267 266\nf 260 263 264 267\nf 267 268 265 269\nf 270 271 272 273\nf 269 265 271 270\nf 265 268 272 271\nf 268 267 273 272\nf 267 269 270 273\nf 274 272 275 270\nf 276 277 278 279\nf 270 275 277 276\nf 275 272 278 277\nf 272 274 279 278\nf 274 270 276 279\nf 279 280 277 281\nf 282 283 284 285\nf 281 277 283 282\nf 277 280 284 283\nf 280 279 285 284\nf 279 281 282 285\nf 286 287 288 289\nf 290 291 292 293\nf 289 288 291 290\nf 288 287 292 291\nf 287 286 293 292\nf 286 289 290 293\nf 294 292 295 290\nf 296 297 298 299\nf 290 295 297 296\nf 295 292 298 297\nf 292 294 299 298\nf 294 290 296 299\nf 300 301 302 303\nf 304 305 306 307\nf 303 302 305 304\nf 302 301 306 305\nf 301 300 307 306\nf 300 303 304 307\nf 308 309 310 311\nf 312 313 314 315\nf 311 310 313 312\nf 310 309 314 313\nf 309 308 315 314\nf 308 311 312 315\nf 316 317 318 319\nf 320 321 322 323\nf 319 318 321 320\nf 318 317 322 321\nf 317 316 323 322\nf 316 319 320 323\nf 324 325 326 327\nf 328 329 330 331\nf 327 326 329 328\nf 326 325 330 329\nf 325 324 331 330\nf 324 327 328 331\nf 332 333 334 335\nf 336 337 338 339\nf 335 334 337 336\nf 334 333 338 337\nf 333 332 339 338\nf 332 335 336 339\nf 340 341 342 343\nf 344 345 346 347\nf 343 342 345 344\nf 342 341 346 345\nf 341 340 347 346\nf 340 343 344 347\nf 348 349 350 351\nf 352 353 354 355\nf 351 350 353 352\nf 350 349 354 353\nf 349 348 355 354\nf 348 351 352 355\nf 356 354 357 352\nf 358 359 360 361\nf 352 357 359 358\nf 357 354 360 359\nf 354 356 361 360\nf 356 352 358 361\nf 362 363 364 365\nf 366 367 368 369\nf 365 364 367 366\nf 364 363 368 367\nf 363 362 369 368\nf 362 365 366 369\nf 370 371 372 373\nf 374 375 376 377\nf 373 372 375 374\nf 372 371 376 375\nf 371 370 377 376\nf 370 373 374 377\nf 378 379 380 381\nf 382 383 384 385\nf 381 380 383 382\nf 380 379 384 383\nf 379 378 385 384\nf 378 381 382 385\nf 386 387 388 389\nf 390 391 392 393\nf 389 388 391 390\nf 388 387 392 391\nf 387 386 393 392\nf 386 389 390 393\nf 394 395 396 397\nf 398 399 400 401\nf 397 396 399 398\nf 396 395 400 399\nf 395 394 401 400\nf 394 397 398 401\nf 402 403 404 405\nf 406 407 408 409\nf 405 404 407 406\nf 404 403 408 407\nf 403 402 409 408\nf 402 405 406 409\nf 410 411 412 413\nf 414 415 416 417\nf 413 412 415 414\nf 412 411 416 415\nf 411 410 417 416\nf 410 413 414 417\nf 418 419 420 421\nf 422 423 424 425\nf 421 420 423 422\nf 420 419 424 423\nf 419 418 425 424\nf 418 421 422 425\nf 426 427 428 429\nf 430 431 432 433\nf 429 428 431 430\nf 428 427 432 431\nf 427 426 433 432\nf 426 429 430 433\nf 434 435 436 437\nf 438 439 440 441\nf 437 436 439 438\nf 436 435 440 439\nf 435 434 441 440\nf 434 437 438 441\nf 442 443 444 445\nf 446 447 448 449\nf 445 444 447 446\nf 444 443 448 447\nf 443 442 449 448\nf 442 445 446 449\nf 450 451 452 453\nf 454 455 456 457\nf 453 452 455 454\nf 452 451 456 455\nf 451 450 457 456\nf 450 453 454 457\nf 458 459 460 461\nf 462 463 464 465\nf 461 460 463 462\nf 460 459 464 463\nf 459 458 465 464\nf 458 461 462 465\nf 466 467 468 469\nf 470 471 472 473\nf 469 468 471 470\nf 468 467 472 471\nf 467 466 473 472\nf 466 469 470 473\nf 474 475 476 477\nf 478 479 480 481\nf 477 476 479 478\nf 476 475 480 479\nf 475 474 481 480\nf 474 477 478 481\nf 482 483 484 485\nf 486 487 488 489\nf 485 484 487 486\nf 484 483 488 487\nf 483 482 489 488\nf 482 485 486 489\nf 490 491 492 493\nf 494 495 496 497\nf 493 492 495 494\nf 492 491 496 495\nf 491 490 497 496\nf 490 493 494 497\nf 498 499 500 501\nf 502 503 504 505\nf 501 500 503 502\nf 500 499 504 503\nf 499 498 505 504\nf 498 501 502 505\nf 506 507 508 509\nf 510 511 512 513\nf 509 508 511 510\nf 508 507 512 511\nf 507 506 513 512\nf 506 509 510 513\nf 514 515 516 517\nf 518 519 520 521\nf 517 516 519 518\nf 516 515 520 519\nf 515 514 521 520\nf 514 517 518 521\nf 522 523 524 525\nf 526 527 528 529\nf 525 524 527 526\nf 524 523 528 527\nf 523 522 529 528\nf 522 525 526 529\nf 530 531 532 533\nf 534 535 536 537\nf 533 532 535 534\nf 532 531 536 535\nf 531 530 537 536\nf 530 533 534 537\nf 538 539 540 541\nf 542 543 544 545\nf 541 540 543 542\nf 540 539 544 543\nf 539 538 545 544\nf 538 541 542 545\nf 546 547 548 549\nf 550 551 552 553\nf 549 548 551 550\nf 548 547 552 551\nf 547 546 553 552\nf 546 549 550 553\nf 554 555 556 557\nf 558 559 560 561\nf 557 556 559 558\nf 556 555 560 559\nf 555 554 561 560\nf 554 557 558 561\nf 561 560 559 558\nf 562 563 564 565\nf 558 559 563 562\nf 559 560 564 563\nf 560 561 565 564\nf 561 558 562 565\nf 566 567 568 569\nf 570 571 572 573\nf 569 568 571 570\nf 568 567 572 571\nf 567 566 573 572\nf 566 569 570 573\nf 574 572 575 570\nf 576 577 578 579\nf 570 575 577 576\nf 575 572 578 577\nf 572 574 579 578\nf 574 570 576 579\nf 579 580 577 581\nf 582 583 584 585\nf 581 577 583 582\nf 577 580 584 583\nf 580 579 585 584\nf 579 581 582 585\nf 586 584 587 582\nf 588 589 590 591\nf 582 587 589 588\nf 587 584 590 589\nf 584 586 591 590\nf 586 582 588 591\nf 592 593 594 595\nf 596 597 598 599\nf 595 594 597 596\nf 594 593 598 597\nf 593 592 599 598\nf 592 595 596 599\nf 599 600 597 601\nf 602 603 604 605\nf 601 597 603 602\nf 597 600 604 603\nf 600 599 605 604\nf 599 601 602 605\nf 606 607 608 609\nf 610 611 612 613\nf 609 608 611 610\nf 608 607 612 611\nf 607 606 613 612\nf 606 609 610 613\nf 614 615 616 617\nf 618 619 620 621\nf 617 616 619 618\nf 616 615 620 619\nf 615 614 621 620\nf 614 617 618 621\nf 622 623 624 625\nf 626 627 628 629\nf 625 624 627 626\nf 624 623 628 627\nf 623 622 629 628\nf 622 625 626 629\nf 630 631 632 633\nf 634 635 636 637\nf 633 632 635 634\nf 632 631 636 635\nf 631 630 637 636\nf 630 633 634 637\nf 638 639 640 641\nf 642 643 644 645\nf 641 640 643 642\nf 640 639 644 643\nf 639 638 645 644\nf 638 641 642 645\nf 646 647 648 649\nf 650 651 652 653\nf 649 648 651 650\nf 648 647 652 651\nf 647 646 653 652\nf 646 649 650 653\nf 654 655 656 657\nf 658 659 660 661\nf 657 656 659 658\nf 656 655 660 659\nf 655 654 661 660\nf 654 657 658 661\nf 661 662 659 663\nf 664 665 666 667\nf 663 659 665 664\nf 659 662 666 665\nf 662 661 667 666\nf 661 663 664 667\nf 668 669 670 671\nf 672 673 674 675\nf 671 670 673 672\nf 670 669 674 673\nf 669 668 675 674\nf 668 671 672 675\nf 676 677 678 679\nf 680 681 682 683\nf 679 678 681 680\nf 678 677 682 681\nf 677 676 683 682\nf 676 679 680 683\nf 684 685 686 687\nf 688 689 690 691\nf 687 686 689 688\nf 686 685 690 689\nf 685 684 691 690\nf 684 687 688 691\nf 692 693 694 695\nf 696 697 698 699\nf 695 694 697 696\nf 694 693 698 697\nf 693 692 699 698\nf 692 695 696 699\nf 700 701 702 703\nf 704 705 706 707\nf 703 702 705 704\nf 702 701 706 705\nf 701 700 707 706\nf 700 703 704 707\nf 708 709 710 711\nf 712 713 714 715\nf 711 710 713 712\nf 710 709 714 713\nf 709 708 715 714\nf 708 711 712 715\nf 716 717 718 719\nf 720 721 722 723\nf 719 718 721 720\nf 718 717 722 721\nf 717 716 723 722\nf 716 719 720 723\nf 724 725 726 727\nf 728 729 730 731\nf 727 726 729 728\nf 726 725 730 729\nf 725 724 731 730\nf 724 727 728 731\nf 732 733 734 735\nf 736 737 738 739\nf 735 734 737 736\nf 734 733 738 737\nf 733 732 739 738\nf 732 735 736 739\nf 740 741 742 743\nf 744 745 746 747\nf 743 742 745 744\nf 742 741 746 745\nf 741 740 747 746\nf 740 743 744 747\nf 748 749 750 751\nf 752 753 754 755\nf 751 750 753 752\nf 750 749 754 753\nf 749 748 755 754\nf 748 751 752 755\nf 756 757 758 759\nf 760 761 762 763\nf 759 758 761 760\nf 758 757 762 761\nf 757 756 763 762\nf 756 759 760 763\nf 764 765 766 767\nf 768 769 770 771\nf 767 766 769 768\nf 766 765 770 769\nf 765 764 771 770\nf 764 767 768 771\nf 772 773 774 775\nf 776 777 778 779\nf 775 774 777 776\nf 774 773 778 777\nf 773 772 779 778\nf 772 775 776 779\nf 780 781 782 783\nf 784 785 786 787\nf 783 782 785 784\nf 782 781 786 785\nf 781 780 787 786\nf 780 783 784 787\nf 788 789 790 791\nf 792 793 794 795\nf 791 790 793 792\nf 790 789 794 793\nf 789 788 795 794\nf 788 791 792 795\nf 796 797 798 799\nf 800 801 802 803\nf 799 798 801 800\nf 798 797 802 801\nf 797 796 803 802\nf 796 799 800 803\nf 804 805 806 807\nf 808 809 810 811\nf 807 806 809 808\nf 806 805 810 809\nf 805 804 811 810\nf 804 807 808 811\nf 812 813 814 815\nf 816 817 818 819\nf 815 814 817 816\nf 814 813 818 817\nf 813 812 819 818\nf 812 815 816 819\nf 820 821 822 823\nf 824 825 826 827\nf 823 822 825 824\nf 822 821 826 825\nf 821 820 827 826\nf 820 823 824 827\nf 828 829 830 831\nf 832 833 834 835\nf 831 830 833 832\nf 830 829 834 833\nf 829 828 835 834\nf 828 831 832 835\nf 836 837 838 839\nf 840 841 842 843\nf 839 838 841 840\nf 838 837 842 841\nf 837 836 843 842\nf 836 839 840 843\nf 844 845 846 847\nf 848 849 850 851\nf 847 846 849 848\nf 846 845 850 849\nf 845 844 851 850\nf 844 847 848 851\nf 852 853 854 855\nf 856 857 858 859\nf 855 854 857 856\nf 854 853 858 857\nf 853 852 859 858\nf 852 855 856 859\no dno\nusemtl dno\nf 860 861 862 863\nf 861 864 865 862\nf 864 866 867 865\nf 866 868 869 867\nf 868 870 871 869\nf 870 872 873 871\nf 872 874 875 873\nf 874 876 877 875\nf 876 878 879 877\nf 878 880 881 879\nf 880 882 883 881\nf 882 884 885 883\nf 884 886 887 885\nf 886 888 889 887\nf 888 890 891 889\nf 890 892 893 891\nf 892 894 895 893\nf 894 896 897 895\nf 896 898 899 897\nf 898 900 901 899\nf 900 902 903 901\nf 902 904 905 903\nf 904 906 907 905\nf 906 908 909 907\nf 908 910 911 909\nf 910 912 913 911\nf 912 914 915 913\nf 914 916 917 915\nf 916 918 919 917\nf 918 920 921 919\nf 920 922 923 921\nf 922 924 925 923\nf 924 926 927 925\nf 926 928 929 927\nf 928 930 931 929\nf 930 932 933 931\nf 932 934 935 933\nf 934 936 937 935\nf 936 938 939 937\nf 938 123 939\no zrkadlo\nusemtl zrkadlo\nf 124 1 4 127\no lavice\nusemtl lavice\nf 940 941 942 943\nf 944 945 946 947\nf 943 947 946 942\nf 948 949 950 951\nf 952 953 954 955\nf 951 955 954 950\nf 956 957 958 959\nf 960 961 962 963\nf 959 963 962 958\no preglejka\nusemtl preglejka\nf 964 965 247 246\no kanistre\nusemtl kanistre\nf 966 967 968 969\nf 970 971 968 969\nf 972 970 969 966\nf 973 971 968 967\nf 974 975 976 977\nf 978 979 976 977\nf 980 978 977 974\nf 981 979 976 975\nf 982 983 984 985\nf 986 987 984 985\nf 988 986 985 982\nf 989 987 984 983\nf 990 991 992 993\nf 994 995 992 993\nf 996 994 993 990\nf 997 995 992 991\nf 998 999 1000 1001\nf 1002 1003 1000 1001\nf 1004 1002 1001 998\nf 1005 1003 1000 999\nf 1006 1007 1008 1009\nf 1010 1011 1008 1009\nf 1012 1010 1009 1006\nf 1013 1011 1008 1007\nf 1014 1015 1016 1017\nf 1018 1019 1016 1017\nf 1020 1018 1017 1014\nf 1021 1019 1016 1015\nf 1022 1023 1024 1025\nf 1026 1027 1024 1025\nf 1028 1026 1025 1022\nf 1029 1027 1024 1023\no motor\nusemtl motor\nf 1030 1031 1032 1033\nf 1034 1035 1036 1037\nf 1031 1035 1036 1032\nf 1030 1034 1037 1033\nf 1033 1037 1036 1032\no motor_noha\nusemtl motor_noha\nf 1038 1039 1040 1041\nf 1042 1043 1044 1045\nf 1039 1043 1044 1040\nf 1038 1042 1045 1041\nf 1041 1045 1044 1040\no padla\nusemtl padla\nf 1046 1047 1048 1049\nf 1050 1051 1052 1053\nf 1049 1048 1051 1050\nf 1048 1047 1052 1051\nf 1047 1046 1053 1052\nf 1046 1049 1050 1053\nf 1054 1055 1056 1057\nf 1058 1059 1060 1061\nf 1057 1056 1059 1058\nf 1056 1055 1060 1059\nf 1055 1054 1061 1060\nf 1054 1057 1058 1061\nf 1062 1063 1064 1065\nf 1066 1067 1068 1069\nf 1065 1064 1067 1066\nf 1064 1063 1068 1067\nf 1063 1062 1069 1068\nf 1062 1065 1066 1069\n";
const rig="# Čln na Váh, cln-plachta. Metre, Y hore, prova +X.\nmtllib cln.mtl\nv -0.0213 0.152 -0.4817\nv 0.0896 0.152 -0.4906\nv 0.0475 0.4204 -0.6077\nv -0.07 0.42 -0.6\nv 0 0.035 -0.43\nv 0.1085 0.0311 -0.4378\nv 0.2005 0.152 -0.4993\nv 0.165 0.4209 -0.6153\nv 0.217 0.0272 -0.4455\nv 0.3116 0.152 -0.5079\nv 0.2825 0.4214 -0.6227\nv 0.3255 0.0235 -0.4531\nv 0.4228 0.152 -0.5161\nv 0.4 0.4219 -0.6299\nv 0.434 0.0198 -0.4603\nv 0.5342 0.152 -0.5238\nv 0.5175 0.4226 -0.6368\nv 0.5425 0.0164 -0.4672\nv 0.6456 0.152 -0.5311\nv 0.635 0.4233 -0.6434\nv 0.651 0.0133 -0.4737\nv 0.7571 0.152 -0.5378\nv 0.7525 0.4241 -0.6494\nv 0.7595 0.0105 -0.4797\nv 0.8687 0.152 -0.5437\nv 0.87 0.425 -0.655\nv 0.868 0.008 -0.485\nv 0.9803 0.152 -0.5488\nv 0.9875 0.4261 -0.66\nv 0.9765 0.0059 -0.4896\nv 1.092 0.152 -0.5532\nv 1.105 0.4273 -0.6643\nv 1.085 0.0042 -0.4936\nv 1.2037 0.152 -0.5567\nv 1.2225 0.4287 -0.668\nv 1.1935 0.0029 -0.4967\nv 1.3153 0.152 -0.5594\nv 1.34 0.4302 -0.6709\nv 1.302 0.0019 -0.4992\nv 1.427 0.152 -0.5612\nv 1.4575 0.4319 -0.6732\nv 1.4105 0.0011 -0.5008\nv 1.5386 0.152 -0.5622\nv 1.575 0.4338 -0.6748\nv 1.519 0.0006 -0.5017\nv 1.6502 0.152 -0.5624\nv 1.6925 0.4358 -0.6756\nv 1.6275 0.0002 -0.5018\nv 1.7617 0.152 -0.5616\nv 1.81 0.4381 -0.6756\nv 1.736 0 -0.5011\nv 1.8731 0.152 -0.5601\nv 1.9275 0.4405 -0.6748\nv 1.8445 0 -0.4996\nv 1.9845 0.152 -0.5575\nv 2.045 0.4431 -0.6731\nv 1.953 0.0001 -0.4972\nv 2.0959 0.152 -0.5539\nv 2.1625 0.446 -0.6704\nv 2.0615 0.0003 -0.4938\nv 2.2071 0.152 -0.549\nv 2.28 0.4492 -0.6664\nv 2.17 0.0008 -0.4892\nv 2.3182 0.152 -0.5425\nv 2.3975 0.4526 -0.6611\nv 2.2785 0.0015 -0.4831\nv 2.4291 0.152 -0.5343\nv 2.515 0.4564 -0.6542\nv 2.387 0.0026 -0.4755\nv 2.5399 0.152 -0.5243\nv 2.6325 0.4605 -0.6456\nv 2.4955 0.0041 -0.4662\nv 2.6504 0.152 -0.5123\nv 2.75 0.465 -0.635\nv 2.604 0.006 -0.455\nv 2.7607 0.152 -0.4979\nv 2.8675 0.4699 -0.6224\nv 2.7125 0.0084 -0.4417\nv 2.8707 0.152 -0.4813\nv 2.985 0.4752 -0.6074\nv 2.821 0.0114 -0.4264\nv 2.9804 0.152 -0.4623\nv 3.1025 0.4809 -0.5899\nv 2.9295 0.015 -0.4091\nv 3.0896 0.152 -0.4408\nv 3.22 0.487 -0.5697\nv 3.038 0.0193 -0.3897\nv 3.1985 0.152 -0.4168\nv 3.3375 0.4933 -0.5464\nv 3.1465 0.0243 -0.3683\nv 3.3069 0.152 -0.3904\nv 3.455 0.5 -0.52\nv 3.255 0.03 -0.345\nv 3.4148 0.152 -0.3615\nv 3.5725 0.507 -0.4901\nv 3.3635 0.0366 -0.3197\nv 3.5221 0.152 -0.3299\nv 3.69 0.5143 -0.4562\nv 3.472 0.044 -0.2923\nv 3.6286 0.152 -0.2957\nv 3.8075 0.5219 -0.4179\nv 3.5805 0.0525 -0.2628\nv 3.7344 0.152 -0.2587\nv 3.925 0.5299 -0.3745\nv 3.689 0.062 -0.2311\nv 3.8392 0.152 -0.219\nv 4.0425 0.5383 -0.3255\nv 3.7975 0.0727 -0.1971\nv 3.943 0.152 -0.1767\nv 4.16 0.5471 -0.2706\nv 3.906 0.0846 -0.1607\nv 4.0457 0.152 -0.1328\nv 4.2775 0.5562 -0.2105\nv 4.0145 0.0975 -0.1223\nv 4.1474 0.152 -0.0881\nv 4.395 0.5657 -0.1465\nv 4.123 0.1113 -0.0824\nv 4.2481 0.152 -0.0437\nv 4.5125 0.5753 -0.0799\nv 4.2315 0.1255 -0.0414\nv 4.3478 0.152 -0.0003\nv 4.63 0.585 -0.012\nv 4.34 0.14 0\nv -0.0213 0.152 0.4817\nv 0.0896 0.152 0.4906\nv 0.0475 0.4204 0.6077\nv -0.07 0.42 0.6\nv 0 0.035 0.43\nv 0.1085 0.0311 0.4378\nv 0.2005 0.152 0.4993\nv 0.165 0.4209 0.6153\nv 0.217 0.0272 0.4455\nv 0.3116 0.152 0.5079\nv 0.2825 0.4214 0.6227\nv 0.3255 0.0235 0.4531\nv 0.4228 0.152 0.5161\nv 0.4 0.4219 0.6299\nv 0.434 0.0198 0.4603\nv 0.5342 0.152 0.5238\nv 0.5175 0.4226 0.6368\nv 0.5425 0.0164 0.4672\nv 0.6456 0.152 0.5311\nv 0.635 0.4233 0.6434\nv 0.651 0.0133 0.4737\nv 0.7571 0.152 0.5378\nv 0.7525 0.4241 0.6494\nv 0.7595 0.0105 0.4797\nv 0.8687 0.152 0.5437\nv 0.87 0.425 0.655\nv 0.868 0.008 0.485\nv 0.9803 0.152 0.5488\nv 0.9875 0.4261 0.66\nv 0.9765 0.0059 0.4896\nv 1.092 0.152 0.5532\nv 1.105 0.4273 0.6643\nv 1.085 0.0042 0.4936\nv 1.2037 0.152 0.5567\nv 1.2225 0.4287 0.668\nv 1.1935 0.0029 0.4967\nv 1.3153 0.152 0.5594\nv 1.34 0.4302 0.6709\nv 1.302 0.0019 0.4992\nv 1.427 0.152 0.5612\nv 1.4575 0.4319 0.6732\nv 1.4105 0.0011 0.5008\nv 1.5386 0.152 0.5622\nv 1.575 0.4338 0.6748\nv 1.519 0.0006 0.5017\nv 1.6502 0.152 0.5624\nv 1.6925 0.4358 0.6756\nv 1.6275 0.0002 0.5018\nv 1.7617 0.152 0.5616\nv 1.81 0.4381 0.6756\nv 1.736 0 0.5011\nv 1.8731 0.152 0.5601\nv 1.9275 0.4405 0.6748\nv 1.8445 0 0.4996\nv 1.9845 0.152 0.5575\nv 2.045 0.4431 0.6731\nv 1.953 0.0001 0.4972\nv 2.0959 0.152 0.5539\nv 2.1625 0.446 0.6704\nv 2.0615 0.0003 0.4938\nv 2.2071 0.152 0.549\nv 2.28 0.4492 0.6664\nv 2.17 0.0008 0.4892\nv 2.3182 0.152 0.5425\nv 2.3975 0.4526 0.6611\nv 2.2785 0.0015 0.4831\nv 2.4291 0.152 0.5343\nv 2.515 0.4564 0.6542\nv 2.387 0.0026 0.4755\nv 2.5399 0.152 0.5243\nv 2.6325 0.4605 0.6456\nv 2.4955 0.0041 0.4662\nv 2.6504 0.152 0.5123\nv 2.75 0.465 0.635\nv 2.604 0.006 0.455\nv 2.7607 0.152 0.4979\nv 2.8675 0.4699 0.6224\nv 2.7125 0.0084 0.4417\nv 2.8707 0.152 0.4813\nv 2.985 0.4752 0.6074\nv 2.821 0.0114 0.4264\nv 2.9804 0.152 0.4623\nv 3.1025 0.4809 0.5899\nv 2.9295 0.015 0.4091\nv 3.0896 0.152 0.4408\nv 3.22 0.487 0.5697\nv 3.038 0.0193 0.3897\nv 3.1985 0.152 0.4168\nv 3.3375 0.4933 0.5464\nv 3.1465 0.0243 0.3683\nv 3.3069 0.152 0.3904\nv 3.455 0.5 0.52\nv 3.255 0.03 0.345\nv 3.4148 0.152 0.3615\nv 3.5725 0.507 0.4901\nv 3.3635 0.0366 0.3197\nv 3.5221 0.152 0.3299\nv 3.69 0.5143 0.4562\nv 3.472 0.044 0.2923\nv 3.6286 0.152 0.2957\nv 3.8075 0.5219 0.4179\nv 3.5805 0.0525 0.2628\nv 3.7344 0.152 0.2587\nv 3.925 0.5299 0.3745\nv 3.689 0.062 0.2311\nv 3.8392 0.152 0.219\nv 4.0425 0.5383 0.3255\nv 3.7975 0.0727 0.1971\nv 3.943 0.152 0.1767\nv 4.16 0.5471 0.2706\nv 3.906 0.0846 0.1607\nv 4.0457 0.152 0.1328\nv 4.2775 0.5562 0.2105\nv 4.0145 0.0975 0.1223\nv 4.1474 0.152 0.0881\nv 4.395 0.5657 0.1465\nv 4.123 0.1113 0.0824\nv 4.2481 0.152 0.0437\nv 4.5125 0.5753 0.0799\nv 4.2315 0.1255 0.0414\nv 4.3478 0.152 0.0003\nv 4.63 0.585 0.012\nv 3.7 0.5149 0.4531\nv 3.7 0.5149 -0.4531\nv -0.0686 0.443 -0.577\nv -0.0716 0.443 -0.6229\nv -0.0714 0.397 -0.623\nv -0.0684 0.397 -0.5771\nv 0.0491 0.3974 -0.5848\nv 0.0461 0.3974 -0.6307\nv 0.0459 0.4434 -0.6306\nv 0.0489 0.4434 -0.5847\nv 0.1666 0.3979 -0.5924\nv 0.1636 0.3979 -0.6383\nv 0.1634 0.4439 -0.6382\nv 0.1664 0.4439 -0.5923\nv 0.1663 0.4439 -0.5923\nv 0.1635 0.4439 -0.6382\nv 0.1637 0.3979 -0.6383\nv 0.1665 0.3979 -0.5924\nv 0.284 0.3984 -0.5998\nv 0.2812 0.3984 -0.6457\nv 0.281 0.4444 -0.6456\nv 0.2838 0.4444 -0.5997\nv 0.281 0.4444 -0.6457\nv 0.284 0.3984 -0.5997\nv 0.4015 0.3989 -0.6069\nv 0.3987 0.3989 -0.6529\nv 0.3985 0.4449 -0.6529\nv 0.4013 0.4449 -0.6069\nv 0.4012 0.4449 -0.6069\nv 0.3988 0.3989 -0.6529\nv 0.519 0.3996 -0.6138\nv 0.5163 0.3996 -0.6598\nv 0.516 0.4456 -0.6598\nv 0.5187 0.4456 -0.6138\nv 0.5161 0.4456 -0.6598\nv 0.5189 0.3996 -0.6138\nv 0.6364 0.4003 -0.6204\nv 0.6338 0.4003 -0.6664\nv 0.6336 0.4463 -0.6664\nv 0.6362 0.4463 -0.6204\nv 0.636 0.4463 -0.6204\nv 0.6337 0.4463 -0.6664\nv 0.634 0.4003 -0.6664\nv 0.6363 0.4003 -0.6204\nv 0.7538 0.4011 -0.6264\nv 0.7515 0.4011 -0.6724\nv 0.7512 0.4471 -0.6724\nv 0.7535 0.4471 -0.6264\nv 0.7534 0.4471 -0.6264\nv 0.7516 0.4011 -0.6724\nv 0.8713 0.402 -0.632\nv 0.8691 0.402 -0.678\nv 0.8687 0.448 -0.678\nv 0.8709 0.448 -0.632\nv 0.8708 0.448 -0.632\nv 0.8688 0.448 -0.678\nv 0.8692 0.402 -0.678\nv 0.8712 0.402 -0.632\nv 0.9887 0.4031 -0.637\nv 0.9867 0.4031 -0.683\nv 0.9863 0.4491 -0.683\nv 0.9883 0.4491 -0.637\nv 0.9881 0.4491 -0.637\nv 0.9864 0.4491 -0.683\nv 0.9869 0.4031 -0.683\nv 0.9886 0.4031 -0.637\nv 1.1061 0.4043 -0.6413\nv 1.1044 0.4043 -0.6873\nv 1.1039 0.4503 -0.6873\nv 1.1056 0.4503 -0.6413\nv 1.1055 0.4503 -0.6413\nv 1.104 0.4503 -0.6873\nv 1.1045 0.4043 -0.6873\nv 1.106 0.4043 -0.6413\nv 1.2235 0.4057 -0.645\nv 1.222 0.4057 -0.691\nv 1.2215 0.4517 -0.691\nv 1.223 0.4517 -0.645\nv 1.2228 0.4517 -0.645\nv 1.2216 0.4517 -0.691\nv 1.2222 0.4057 -0.691\nv 1.2234 0.4057 -0.645\nv 1.3409 0.4072 -0.6479\nv 1.3397 0.4072 -0.6939\nv 1.3391 0.4532 -0.6939\nv 1.3403 0.4532 -0.6479\nv 1.3401 0.4532 -0.6479\nv 1.3392 0.4532 -0.6939\nv 1.3399 0.4072 -0.6939\nv 1.3408 0.4072 -0.6479\nv 1.4583 0.4089 -0.6502\nv 1.4574 0.4089 -0.6962\nv 1.4567 0.4549 -0.6962\nv 1.4576 0.4549 -0.6502\nv 1.4574 0.4549 -0.6502\nv 1.4568 0.4549 -0.6962\nv 1.4576 0.4089 -0.6962\nv 1.4582 0.4089 -0.6502\nv 1.5757 0.4108 -0.6518\nv 1.5751 0.4108 -0.6978\nv 1.5743 0.4568 -0.6978\nv 1.5749 0.4568 -0.6518\nv 1.5748 0.4568 -0.6518\nv 1.5745 0.4568 -0.6978\nv 1.5752 0.4108 -0.6978\nv 1.5755 0.4108 -0.6518\nv 1.693 0.4128 -0.6526\nv 1.6927 0.4128 -0.6986\nv 1.692 0.4588 -0.6986\nv 1.6923 0.4588 -0.6526\nv 1.692 0.4588 -0.6526\nv 1.693 0.4128 -0.6986\nv 1.8105 0.4151 -0.6526\nv 1.8105 0.4151 -0.6986\nv 1.8095 0.4611 -0.6986\nv 1.8095 0.4611 -0.6526\nv 1.8094 0.4611 -0.6526\nv 1.8097 0.4611 -0.6986\nv 1.8106 0.4151 -0.6986\nv 1.8103 0.4151 -0.6526\nv 1.9278 0.4175 -0.6518\nv 1.9281 0.4175 -0.6978\nv 1.9272 0.4635 -0.6978\nv 1.9269 0.4635 -0.6518\nv 1.9267 0.4635 -0.6518\nv 1.9273 0.4635 -0.6978\nv 1.9283 0.4175 -0.6978\nv 1.9277 0.4175 -0.6518\nv 2.0452 0.4201 -0.6501\nv 2.0458 0.4201 -0.6961\nv 2.0448 0.4661 -0.6961\nv 2.0442 0.4661 -0.6501\nv 2.0439 0.4661 -0.6501\nv 2.045 0.4661 -0.6961\nv 2.0461 0.4201 -0.6961\nv 2.045 0.4201 -0.6501\nv 2.1625 0.423 -0.6474\nv 2.1636 0.423 -0.6934\nv 2.1625 0.469 -0.6934\nv 2.1614 0.469 -0.6474\nv 2.1611 0.469 -0.6474\nv 2.1627 0.469 -0.6934\nv 2.1639 0.423 -0.6934\nv 2.1623 0.423 -0.6474\nv 2.2798 0.4262 -0.6434\nv 2.2814 0.4262 -0.6894\nv 2.2802 0.4722 -0.6894\nv 2.2786 0.4722 -0.6434\nv 2.2783 0.4722 -0.6435\nv 2.2804 0.4722 -0.6894\nv 2.2817 0.4262 -0.6893\nv 2.2796 0.4262 -0.6434\nv 2.3971 0.4296 -0.6381\nv 2.3992 0.4296 -0.684\nv 2.3979 0.4756 -0.6841\nv 2.3958 0.4756 -0.6382\nv 2.3954 0.4756 -0.6382\nv 2.3981 0.4756 -0.6841\nv 2.3996 0.4296 -0.684\nv 2.3969 0.4296 -0.6381\nv 2.5144 0.4334 -0.6312\nv 2.5171 0.4334 -0.6771\nv 2.5156 0.4794 -0.6772\nv 2.5129 0.4794 -0.6313\nv 2.5125 0.4794 -0.6313\nv 2.5159 0.4794 -0.6772\nv 2.5175 0.4334 -0.6771\nv 2.5141 0.4334 -0.6312\nv 2.6316 0.4375 -0.6226\nv 2.635 0.4375 -0.6685\nv 2.6334 0.4835 -0.6686\nv 2.63 0.4835 -0.6227\nv 2.6296 0.4835 -0.6228\nv 2.6337 0.4835 -0.6686\nv 2.6354 0.4375 -0.6684\nv 2.6313 0.4375 -0.6226\nv 2.7488 0.442 -0.612\nv 2.7529 0.442 -0.6578\nv 2.7512 0.488 -0.658\nv 2.7471 0.488 -0.6122\nv 2.7466 0.488 -0.6122\nv 2.7515 0.488 -0.658\nv 2.7534 0.442 -0.6578\nv 2.7485 0.442 -0.612\nv 2.866 0.4469 -0.5994\nv 2.8709 0.4469 -0.6452\nv 2.869 0.4929 -0.6454\nv 2.8641 0.4929 -0.5996\nv 2.8636 0.4929 -0.5997\nv 2.8694 0.4929 -0.6453\nv 2.8714 0.4469 -0.6451\nv 2.8656 0.4469 -0.5995\nv 2.9831 0.4522 -0.5845\nv 2.9889 0.4522 -0.6301\nv 2.9869 0.4982 -0.6303\nv 2.9811 0.4982 -0.5847\nv 2.9805 0.4982 -0.5848\nv 2.9873 0.4982 -0.6303\nv 2.9895 0.4522 -0.63\nv 2.9827 0.4522 -0.5845\nv 3.1002 0.4579 -0.567\nv 3.107 0.4579 -0.6125\nv 3.1048 0.5039 -0.6128\nv 3.098 0.5039 -0.5673\nv 3.0974 0.5039 -0.5674\nv 3.1052 0.5039 -0.6128\nv 3.1076 0.4579 -0.6124\nv 3.0998 0.4579 -0.567\nv 3.2173 0.464 -0.5468\nv 3.2251 0.464 -0.5922\nv 3.2227 0.51 -0.5926\nv 3.2149 0.51 -0.5472\nv 3.2143 0.51 -0.5474\nv 3.2233 0.51 -0.5925\nv 3.2257 0.464 -0.592\nv 3.2167 0.464 -0.5469\nv 3.3342 0.4703 -0.5236\nv 3.3432 0.4703 -0.5687\nv 3.3408 0.5163 -0.5692\nv 3.3318 0.5163 -0.5241\nv 3.3312 0.5163 -0.5242\nv 3.3413 0.5163 -0.5691\nv 3.3438 0.4703 -0.5686\nv 3.3337 0.4703 -0.5237\nv 3.4512 0.477 -0.4973\nv 3.4613 0.477 -0.5422\nv 3.4588 0.523 -0.5427\nv 3.4487 0.523 -0.4978\nv 3.448 0.523 -0.498\nv 3.4594 0.523 -0.5426\nv 3.462 0.477 -0.542\nv 3.4506 0.477 -0.4974\nv 3.5681 0.484 -0.4675\nv 3.5795 0.484 -0.5121\nv 3.5769 0.53 -0.5127\nv 3.5655 0.53 -0.4681\nv 3.5648 0.53 -0.4684\nv 3.5776 0.53 -0.5126\nv 3.5802 0.484 -0.5118\nv 3.5674 0.484 -0.4676\nv 3.6849 0.4913 -0.4337\nv 3.6977 0.4913 -0.4779\nv 3.6951 0.5373 -0.4787\nv 3.6823 0.5373 -0.4345\nv 3.6815 0.5373 -0.4348\nv 3.6958 0.5373 -0.4785\nv 3.6985 0.4913 -0.4776\nv 3.6842 0.4913 -0.4339\nv 3.8017 0.4989 -0.3956\nv 3.816 0.4989 -0.4393\nv 3.8133 0.5449 -0.4402\nv 3.799 0.5449 -0.3965\nv 3.7982 0.5449 -0.3968\nv 3.8141 0.5449 -0.44\nv 3.8168 0.4989 -0.439\nv 3.8009 0.4989 -0.3958\nv 3.9184 0.5069 -0.3524\nv 3.9343 0.5069 -0.3956\nv 3.9316 0.5529 -0.3966\nv 3.9157 0.5529 -0.3534\nv 3.9147 0.5529 -0.3539\nv 3.9325 0.5529 -0.3963\nv 3.9353 0.5069 -0.3951\nv 3.9175 0.5069 -0.3527\nv 4.035 0.5153 -0.3037\nv 4.0528 0.5153 -0.3461\nv 4.05 0.5613 -0.3473\nv 4.0322 0.5613 -0.3049\nv 4.0314 0.5612 -0.3053\nv 4.0508 0.5612 -0.347\nv 4.0536 0.5154 -0.3457\nv 4.0342 0.5154 -0.304\nv 4.1517 0.5242 -0.2491\nv 4.1711 0.5242 -0.2908\nv 4.1683 0.57 -0.2921\nv 4.1489 0.57 -0.2504\nv 4.1481 0.57 -0.2508\nv 4.1691 0.57 -0.2918\nv 4.1719 0.5242 -0.2904\nv 4.1509 0.5242 -0.2494\nv 4.2684 0.5333 -0.1893\nv 4.2894 0.5333 -0.2303\nv 4.2866 0.5791 -0.2317\nv 4.2656 0.5791 -0.1907\nv 4.2651 0.5791 -0.1911\nv 4.2871 0.5791 -0.2315\nv 4.2899 0.5333 -0.2299\nv 4.2679 0.5333 -0.1895\nv 4.3854 0.5428 -0.1255\nv 4.4074 0.5428 -0.1659\nv 4.4046 0.5886 -0.1675\nv 4.3826 0.5886 -0.1271\nv 4.3822 0.5886 -0.1273\nv 4.4049 0.5886 -0.1673\nv 4.4078 0.5428 -0.1657\nv 4.3851 0.5428 -0.1257\nv 4.5026 0.5524 -0.0591\nv 4.5253 0.5524 -0.0991\nv 4.5224 0.5982 -0.1007\nv 4.4997 0.5982 -0.0607\nv 4.4996 0.5982 -0.0608\nv 4.5226 0.5982 -0.1006\nv 4.5254 0.5524 -0.099\nv 4.5024 0.5524 -0.0592\nv 4.6199 0.5621 0.0087\nv 4.6429 0.5621 -0.0311\nv 4.6401 0.6079 -0.0327\nv 4.6171 0.6079 0.0071\nv -0.0716 0.443 0.6229\nv -0.0686 0.443 0.577\nv -0.0684 0.397 0.5771\nv -0.0714 0.397 0.623\nv 0.0461 0.3974 0.6307\nv 0.0491 0.3974 0.5848\nv 0.0489 0.4434 0.5847\nv 0.0459 0.4434 0.6306\nv 0.1636 0.3979 0.6383\nv 0.1666 0.3979 0.5924\nv 0.1664 0.4439 0.5923\nv 0.1634 0.4439 0.6382\nv 0.1635 0.4439 0.6382\nv 0.1663 0.4439 0.5923\nv 0.1665 0.3979 0.5924\nv 0.1637 0.3979 0.6383\nv 0.2812 0.3984 0.6457\nv 0.284 0.3984 0.5998\nv 0.2838 0.4444 0.5997\nv 0.281 0.4444 0.6456\nv 0.281 0.4444 0.6457\nv 0.284 0.3984 0.5997\nv 0.3987 0.3989 0.6529\nv 0.4015 0.3989 0.6069\nv 0.4013 0.4449 0.6069\nv 0.3985 0.4449 0.6529\nv 0.4012 0.4449 0.6069\nv 0.3988 0.3989 0.6529\nv 0.5163 0.3996 0.6598\nv 0.519 0.3996 0.6138\nv 0.5187 0.4456 0.6138\nv 0.516 0.4456 0.6598\nv 0.5161 0.4456 0.6598\nv 0.5189 0.3996 0.6138\nv 0.6338 0.4003 0.6664\nv 0.6364 0.4003 0.6204\nv 0.6362 0.4463 0.6204\nv 0.6336 0.4463 0.6664\nv 0.6337 0.4463 0.6664\nv 0.636 0.4463 0.6204\nv 0.6363 0.4003 0.6204\nv 0.634 0.4003 0.6664\nv 0.7515 0.4011 0.6724\nv 0.7538 0.4011 0.6264\nv 0.7535 0.4471 0.6264\nv 0.7512 0.4471 0.6724\nv 0.7534 0.4471 0.6264\nv 0.7516 0.4011 0.6724\nv 0.8691 0.402 0.678\nv 0.8713 0.402 0.632\nv 0.8709 0.448 0.632\nv 0.8687 0.448 0.678\nv 0.8688 0.448 0.678\nv 0.8708 0.448 0.632\nv 0.8712 0.402 0.632\nv 0.8692 0.402 0.678\nv 0.9867 0.4031 0.683\nv 0.9887 0.4031 0.637\nv 0.9883 0.4491 0.637\nv 0.9863 0.4491 0.683\nv 0.9864 0.4491 0.683\nv 0.9881 0.4491 0.637\nv 0.9886 0.4031 0.637\nv 0.9869 0.4031 0.683\nv 1.1044 0.4043 0.6873\nv 1.1061 0.4043 0.6413\nv 1.1056 0.4503 0.6413\nv 1.1039 0.4503 0.6873\nv 1.104 0.4503 0.6873\nv 1.1055 0.4503 0.6413\nv 1.106 0.4043 0.6413\nv 1.1045 0.4043 0.6873\nv 1.222 0.4057 0.691\nv 1.2235 0.4057 0.645\nv 1.223 0.4517 0.645\nv 1.2215 0.4517 0.691\nv 1.2216 0.4517 0.691\nv 1.2228 0.4517 0.645\nv 1.2234 0.4057 0.645\nv 1.2222 0.4057 0.691\nv 1.3397 0.4072 0.6939\nv 1.3409 0.4072 0.6479\nv 1.3403 0.4532 0.6479\nv 1.3391 0.4532 0.6939\nv 1.3392 0.4532 0.6939\nv 1.3401 0.4532 0.6479\nv 1.3408 0.4072 0.6479\nv 1.3399 0.4072 0.6939\nv 1.4574 0.4089 0.6962\nv 1.4583 0.4089 0.6502\nv 1.4576 0.4549 0.6502\nv 1.4567 0.4549 0.6962\nv 1.4568 0.4549 0.6962\nv 1.4574 0.4549 0.6502\nv 1.4582 0.4089 0.6502\nv 1.4576 0.4089 0.6962\nv 1.5751 0.4108 0.6978\nv 1.5757 0.4108 0.6518\nv 1.5749 0.4568 0.6518\nv 1.5743 0.4568 0.6978\nv 1.5745 0.4568 0.6978\nv 1.5748 0.4568 0.6518\nv 1.5755 0.4108 0.6518\nv 1.5752 0.4108 0.6978\nv 1.6927 0.4128 0.6986\nv 1.693 0.4128 0.6526\nv 1.6923 0.4588 0.6526\nv 1.692 0.4588 0.6986\nv 1.692 0.4588 0.6526\nv 1.693 0.4128 0.6986\nv 1.8105 0.4151 0.6986\nv 1.8105 0.4151 0.6526\nv 1.8095 0.4611 0.6526\nv 1.8095 0.4611 0.6986\nv 1.8097 0.4611 0.6986\nv 1.8094 0.4611 0.6526\nv 1.8103 0.4151 0.6526\nv 1.8106 0.4151 0.6986\nv 1.9281 0.4175 0.6978\nv 1.9278 0.4175 0.6518\nv 1.9269 0.4635 0.6518\nv 1.9272 0.4635 0.6978\nv 1.9273 0.4635 0.6978\nv 1.9267 0.4635 0.6518\nv 1.9277 0.4175 0.6518\nv 1.9283 0.4175 0.6978\nv 2.0458 0.4201 0.6961\nv 2.0452 0.4201 0.6501\nv 2.0442 0.4661 0.6501\nv 2.0448 0.4661 0.6961\nv 2.045 0.4661 0.6961\nv 2.0439 0.4661 0.6501\nv 2.045 0.4201 0.6501\nv 2.0461 0.4201 0.6961\nv 2.1636 0.423 0.6934\nv 2.1625 0.423 0.6474\nv 2.1614 0.469 0.6474\nv 2.1625 0.469 0.6934\nv 2.1627 0.469 0.6934\nv 2.1611 0.469 0.6474\nv 2.1623 0.423 0.6474\nv 2.1639 0.423 0.6934\nv 2.2814 0.4262 0.6894\nv 2.2798 0.4262 0.6434\nv 2.2786 0.4722 0.6434\nv 2.2802 0.4722 0.6894\nv 2.2804 0.4722 0.6894\nv 2.2783 0.4722 0.6435\nv 2.2796 0.4262 0.6434\nv 2.2817 0.4262 0.6893\nv 2.3992 0.4296 0.684\nv 2.3971 0.4296 0.6381\nv 2.3958 0.4756 0.6382\nv 2.3979 0.4756 0.6841\nv 2.3981 0.4756 0.6841\nv 2.3954 0.4756 0.6382\nv 2.3969 0.4296 0.6381\nv 2.3996 0.4296 0.684\nv 2.5171 0.4334 0.6771\nv 2.5144 0.4334 0.6312\nv 2.5129 0.4794 0.6313\nv 2.5156 0.4794 0.6772\nv 2.5159 0.4794 0.6772\nv 2.5125 0.4794 0.6313\nv 2.5141 0.4334 0.6312\nv 2.5175 0.4334 0.6771\nv 2.635 0.4375 0.6685\nv 2.6316 0.4375 0.6226\nv 2.63 0.4835 0.6227\nv 2.6334 0.4835 0.6686\nv 2.6337 0.4835 0.6686\nv 2.6296 0.4835 0.6228\nv 2.6313 0.4375 0.6226\nv 2.6354 0.4375 0.6684\nv 2.7529 0.442 0.6578\nv 2.7488 0.442 0.612\nv 2.7471 0.488 0.6122\nv 2.7512 0.488 0.658\nv 2.7515 0.488 0.658\nv 2.7466 0.488 0.6122\nv 2.7485 0.442 0.612\nv 2.7534 0.442 0.6578\nv 2.8709 0.4469 0.6452\nv 2.866 0.4469 0.5994\nv 2.8641 0.4929 0.5996\nv 2.869 0.4929 0.6454\nv 2.8694 0.4929 0.6453\nv 2.8636 0.4929 0.5997\nv 2.8656 0.4469 0.5995\nv 2.8714 0.4469 0.6451\nv 2.9889 0.4522 0.6301\nv 2.9831 0.4522 0.5845\nv 2.9811 0.4982 0.5847\nv 2.9869 0.4982 0.6303\nv 2.9873 0.4982 0.6303\nv 2.9805 0.4982 0.5848\nv 2.9827 0.4522 0.5845\nv 2.9895 0.4522 0.63\nv 3.107 0.4579 0.6125\nv 3.1002 0.4579 0.567\nv 3.098 0.5039 0.5673\nv 3.1048 0.5039 0.6128\nv 3.1052 0.5039 0.6128\nv 3.0974 0.5039 0.5674\nv 3.0998 0.4579 0.567\nv 3.1076 0.4579 0.6124\nv 3.2251 0.464 0.5922\nv 3.2173 0.464 0.5468\nv 3.2149 0.51 0.5472\nv 3.2227 0.51 0.5926\nv 3.2233 0.51 0.5925\nv 3.2143 0.51 0.5474\nv 3.2167 0.464 0.5469\nv 3.2257 0.464 0.592\nv 3.3432 0.4703 0.5687\nv 3.3342 0.4703 0.5236\nv 3.3318 0.5163 0.5241\nv 3.3408 0.5163 0.5692\nv 3.3413 0.5163 0.5691\nv 3.3312 0.5163 0.5242\nv 3.3337 0.4703 0.5237\nv 3.3438 0.4703 0.5686\nv 3.4613 0.477 0.5422\nv 3.4512 0.477 0.4973\nv 3.4487 0.523 0.4978\nv 3.4588 0.523 0.5427\nv 3.4594 0.523 0.5426\nv 3.448 0.523 0.498\nv 3.4506 0.477 0.4974\nv 3.462 0.477 0.542\nv 3.5795 0.484 0.5121\nv 3.5681 0.484 0.4675\nv 3.5655 0.53 0.4681\nv 3.5769 0.53 0.5127\nv 3.5776 0.53 0.5126\nv 3.5648 0.53 0.4684\nv 3.5674 0.484 0.4676\nv 3.5802 0.484 0.5118\nv 3.6977 0.4913 0.4779\nv 3.6849 0.4913 0.4337\nv 3.6823 0.5373 0.4345\nv 3.6951 0.5373 0.4787\nv 3.6958 0.5373 0.4785\nv 3.6815 0.5373 0.4348\nv 3.6842 0.4913 0.4339\nv 3.6985 0.4913 0.4776\nv 3.816 0.4989 0.4393\nv 3.8017 0.4989 0.3956\nv 3.799 0.5449 0.3965\nv 3.8133 0.5449 0.4402\nv 3.8141 0.5449 0.44\nv 3.7982 0.5449 0.3968\nv 3.8009 0.4989 0.3958\nv 3.8168 0.4989 0.439\nv 3.9343 0.5069 0.3956\nv 3.9184 0.5069 0.3524\nv 3.9157 0.5529 0.3534\nv 3.9316 0.5529 0.3966\nv 3.9325 0.5529 0.3963\nv 3.9147 0.5529 0.3539\nv 3.9175 0.5069 0.3527\nv 3.9353 0.5069 0.3951\nv 4.0528 0.5153 0.3461\nv 4.035 0.5153 0.3037\nv 4.0322 0.5613 0.3049\nv 4.05 0.5613 0.3473\nv 4.0508 0.5612 0.347\nv 4.0314 0.5612 0.3053\nv 4.0342 0.5154 0.304\nv 4.0536 0.5154 0.3457\nv 4.1711 0.5242 0.2908\nv 4.1517 0.5242 0.2491\nv 4.1489 0.57 0.2504\nv 4.1683 0.57 0.2921\nv 4.1691 0.57 0.2918\nv 4.1481 0.57 0.2508\nv 4.1509 0.5242 0.2494\nv 4.1719 0.5242 0.2904\nv 4.2894 0.5333 0.2303\nv 4.2684 0.5333 0.1893\nv 4.2656 0.5791 0.1907\nv 4.2866 0.5791 0.2317\nv 4.2871 0.5791 0.2315\nv 4.2651 0.5791 0.1911\nv 4.2679 0.5333 0.1895\nv 4.2899 0.5333 0.2299\nv 4.4074 0.5428 0.1659\nv 4.3854 0.5428 0.1255\nv 4.3826 0.5886 0.1271\nv 4.4046 0.5886 0.1675\nv 4.4049 0.5886 0.1673\nv 4.3822 0.5886 0.1273\nv 4.3851 0.5428 0.1257\nv 4.4078 0.5428 0.1657\nv 4.5253 0.5524 0.0991\nv 4.5026 0.5524 0.0591\nv 4.4997 0.5982 0.0607\nv 4.5224 0.5982 0.1007\nv 4.5226 0.5982 0.1006\nv 4.4996 0.5982 0.0608\nv 4.5024 0.5524 0.0592\nv 4.5254 0.5524 0.099\nv 4.6429 0.5621 0.0311\nv 4.6199 0.5621 -0.0087\nv 4.6171 0.6079 -0.0071\nv 4.6401 0.6079 0.0327\nv 2.845 0.5 0.6296\nv 2.755 0.5 0.6296\nv 2.755 0.41 0.6296\nv 2.845 0.41 0.6296\nv 2.845 0.41 -0.6296\nv 2.755 0.41 -0.6296\nv 2.755 0.5 -0.6296\nv 2.845 0.5 -0.6296\nv 3.1068 1.327 0.1224\nv 3.071 1.327 0.1628\nv 3.071 1.273 0.1628\nv 3.1068 1.273 0.1224\nv 2.9313 1.273 -0.0329\nv 2.8955 1.273 0.0075\nv 2.8955 1.327 0.0075\nv 2.9313 1.327 -0.0329\nv 2.9299 1.327 -0.0341\nv 2.8969 1.327 0.0087\nv 2.8969 1.273 0.0087\nv 2.9299 1.273 -0.0341\nv 2.7456 1.273 -0.1764\nv 2.7126 1.273 -0.1337\nv 2.7126 1.327 -0.1337\nv 2.7456 1.327 -0.1764\nv 2.7448 1.327 -0.177\nv 2.7134 1.327 -0.1331\nv 2.7134 1.273 -0.1331\nv 2.7448 1.273 -0.177\nv 2.5557 1.273 -0.3123\nv 2.5243 1.273 -0.2684\nv 2.5243 1.327 -0.2684\nv 2.5557 1.327 -0.3123\nv 2.555 1.327 -0.3127\nv 2.5249 1.327 -0.2679\nv 2.5249 1.273 -0.2679\nv 2.555 1.273 -0.3127\nv 2.362 1.273 -0.4424\nv 2.3319 1.273 -0.3976\nv 2.3319 1.327 -0.3976\nv 2.362 1.327 -0.4424\nv 2.3615 1.327 -0.4427\nv 2.3324 1.327 -0.3972\nv 2.3324 1.273 -0.3972\nv 2.3615 1.273 -0.4427\nv 2.1655 1.273 -0.568\nv 2.1364 1.273 -0.5225\nv 2.1364 1.327 -0.5225\nv 2.1655 1.327 -0.568\nv 2.1651 1.327 -0.5683\nv 2.1368 1.327 -0.5223\nv 2.1368 1.273 -0.5223\nv 2.1651 1.273 -0.5683\nv 1.9671 1.273 -0.6905\nv 1.9387 1.273 -0.6445\nv 1.9387 1.327 -0.6445\nv 1.9671 1.327 -0.6905\nv 1.9668 1.327 -0.6906\nv 1.9389 1.327 -0.6444\nv 1.9389 1.273 -0.6444\nv 1.9668 1.273 -0.6906\nv 1.7675 1.273 -0.811\nv 1.7396 1.273 -0.7648\nv 1.7396 1.327 -0.7648\nv 1.7675 1.327 -0.811\nv 1.7674 1.327 -0.8111\nv 1.7397 1.327 -0.7647\nv 1.7397 1.273 -0.7647\nv 1.7674 1.273 -0.8111\nv 1.5676 1.273 -0.9308\nv 1.5399 1.273 -0.8844\nv 1.5399 1.327 -0.8844\nv 1.5676 1.327 -0.9308\nv 3.111 4.4264 0.1261\nv 3.0752 4.4264 0.1666\nv 3.0668 4.3736 0.1591\nv 3.1025 4.3736 0.1187\nv 2.9271 4.4236 -0.0367\nv 2.8913 4.4236 0.0038\nv 2.8998 4.4764 0.0112\nv 2.9355 4.4764 -0.0292\nv 2.9344 4.4764 -0.0306\nv 2.9014 4.4764 0.0121\nv 2.8924 4.4236 0.0052\nv 2.9254 4.4236 -0.0375\nv 2.7411 4.4736 -0.1799\nv 2.7081 4.4736 -0.1372\nv 2.7171 4.5264 -0.1302\nv 2.7501 4.5264 -0.173\nv 2.7494 4.5264 -0.1737\nv 2.718 4.5264 -0.1298\nv 2.7088 4.4736 -0.1364\nv 2.7402 4.4736 -0.1803\nv 2.551 4.5236 -0.3156\nv 2.5196 4.5236 -0.2717\nv 2.5289 4.5764 -0.2651\nv 2.5603 4.5764 -0.309\nv 2.5597 4.5764 -0.3096\nv 2.5296 4.5764 -0.2648\nv 2.5202 4.5236 -0.2711\nv 2.5503 4.5236 -0.3159\nv 2.3573 4.5736 -0.4456\nv 2.3272 4.5736 -0.4007\nv 2.3366 4.6264 -0.3944\nv 2.3667 4.6264 -0.4392\nv 2.3663 4.6264 -0.4397\nv 2.3372 4.6264 -0.3942\nv 2.3276 4.5736 -0.4003\nv 2.3567 4.5736 -0.4458\nv 2.1607 4.6236 -0.5711\nv 2.1316 4.6236 -0.5256\nv 2.1412 4.6764 -0.5195\nv 2.1703 4.6764 -0.565\nv 2.17 4.6764 -0.5653\nv 2.1416 4.6764 -0.5193\nv 2.132 4.6236 -0.5253\nv 2.1603 4.6236 -0.5712\nv 1.9622 4.6736 -0.6935\nv 1.9339 4.6736 -0.6475\nv 1.9435 4.7264 -0.6415\nv 1.9719 4.7264 -0.6875\nv 1.9717 4.7264 -0.6877\nv 1.9438 4.7264 -0.6415\nv 1.9341 4.6736 -0.6473\nv 1.962 4.6736 -0.6935\nv 1.7627 4.7236 -0.8139\nv 1.7347 4.7236 -0.7677\nv 1.7444 4.7764 -0.7619\nv 1.7724 4.7764 -0.8081\nv 1.7723 4.7764 -0.8081\nv 1.7445 4.7764 -0.7618\nv 1.7348 4.7236 -0.7676\nv 1.7626 4.7236 -0.814\nv 1.5628 4.7736 -0.9337\nv 1.535 4.7736 -0.8874\nv 1.5447 4.8264 -0.8815\nv 1.5725 4.8264 -0.9279\nv 0 0.035 0.4085\nv 0.1085 0.0311 0.4159\nv 0.1085 0.0311 -0.4159\nv 0 0.035 -0.4085\nv 0.217 0.0272 0.4232\nv 0.217 0.0272 -0.4232\nv 0.3255 0.0235 0.4304\nv 0.3255 0.0235 -0.4304\nv 0.434 0.0198 0.4373\nv 0.434 0.0198 -0.4373\nv 0.5425 0.0164 0.4438\nv 0.5425 0.0164 -0.4438\nv 0.651 0.0133 0.45\nv 0.651 0.0133 -0.45\nv 0.7595 0.0105 0.4557\nv 0.7595 0.0105 -0.4557\nv 0.868 0.008 0.4607\nv 0.868 0.008 -0.4607\nv 0.9765 0.0059 0.4651\nv 0.9765 0.0059 -0.4651\nv 1.085 0.0042 0.4689\nv 1.085 0.0042 -0.4689\nv 1.1935 0.0029 0.4719\nv 1.1935 0.0029 -0.4719\nv 1.302 0.0019 0.4742\nv 1.302 0.0019 -0.4742\nv 1.4105 0.0011 0.4758\nv 1.4105 0.0011 -0.4758\nv 1.519 0.0006 0.4766\nv 1.519 0.0006 -0.4766\nv 1.6275 0.0002 0.4767\nv 1.6275 0.0002 -0.4767\nv 1.736 0 0.476\nv 1.736 0 -0.476\nv 1.8445 0 0.4746\nv 1.8445 0 -0.4746\nv 1.953 0.0001 0.4723\nv 1.953 0.0001 -0.4723\nv 2.0615 0.0003 0.4691\nv 2.0615 0.0003 -0.4691\nv 2.17 0.0008 0.4647\nv 2.17 0.0008 -0.4647\nv 2.2785 0.0015 0.4589\nv 2.2785 0.0015 -0.4589\nv 2.387 0.0026 0.4517\nv 2.387 0.0026 -0.4517\nv 2.4955 0.0041 0.4429\nv 2.4955 0.0041 -0.4429\nv 2.604 0.006 0.4323\nv 2.604 0.006 -0.4323\nv 2.7125 0.0084 0.4196\nv 2.7125 0.0084 -0.4196\nv 2.821 0.0114 0.4051\nv 2.821 0.0114 -0.4051\nv 2.9295 0.015 0.3886\nv 2.9295 0.015 -0.3886\nv 3.038 0.0193 0.3702\nv 3.038 0.0193 -0.3702\nv 3.1465 0.0243 0.3499\nv 3.1465 0.0243 -0.3499\nv 3.255 0.03 0.3277\nv 3.255 0.03 -0.3277\nv 3.3635 0.0366 0.3037\nv 3.3635 0.0366 -0.3037\nv 3.472 0.044 0.2777\nv 3.472 0.044 -0.2777\nv 3.5805 0.0525 0.2497\nv 3.5805 0.0525 -0.2497\nv 3.689 0.062 0.2195\nv 3.689 0.062 -0.2195\nv 3.7975 0.0727 0.1872\nv 3.7975 0.0727 -0.1872\nv 3.906 0.0846 0.1527\nv 3.906 0.0846 -0.1527\nv 4.0145 0.0975 0.1162\nv 4.0145 0.0975 -0.1162\nv 4.123 0.1113 0.0783\nv 4.123 0.1113 -0.0783\nv 4.2315 0.1255 0.0393\nv 4.2315 0.1255 -0.0393\nv 0.02 0.02 0.4889\nv 0.02 0.02 -0.4889\nv 0.02 0.309 -0.5556\nv 0.02 0.309 0.5556\nv 0.6 0.02 0.5225\nv 0.6 0.02 -0.5225\nv 0.6 0.309 -0.5937\nv 0.6 0.309 0.5937\nv 1.6 0.02 0.5298\nv 1.6 0.02 -0.5298\nv 1.6 0.259 -0.602\nv 1.6 0.259 0.602\nv 1.9 0.02 0.5271\nv 1.9 0.02 -0.5271\nv 1.9 0.259 -0.599\nv 1.9 0.259 0.599\nv 2.85 0.02 0.4638\nv 2.85 0.02 -0.4638\nv 2.85 0.259 -0.527\nv 2.85 0.259 0.527\nv 3.15 0.02 0.4162\nv 3.15 0.02 -0.4162\nv 3.15 0.259 -0.473\nv 3.15 0.259 0.473\nv 3.7 0.0631 0.2278\nv 3.7 0.0631 -0.2278\nv 1.81 0.52 -0.715\nv 2.15 0.52 -0.715\nv 2.14 0.152 -0.715\nv 1.82 0.152 -0.715\nv 1 0.447 -0.695\nv 1.28 0.447 -0.695\nv 1.28 0.447 -1.075\nv 1 0.447 -1.075\nv 1 0.202 -1.075\nv 1.28 0.202 -1.075\nv 1 0.202 -0.695\nv 1.28 0.202 -0.695\nv 1.295 0.447 -0.695\nv 1.575 0.447 -0.695\nv 1.575 0.447 -1.075\nv 1.295 0.447 -1.075\nv 1.295 0.202 -1.075\nv 1.575 0.202 -1.075\nv 1.295 0.202 -0.695\nv 1.575 0.202 -0.695\nv 1 0.447 0.695\nv 1.28 0.447 0.695\nv 1.28 0.447 1.075\nv 1 0.447 1.075\nv 1 0.202 1.075\nv 1.28 0.202 1.075\nv 1 0.202 0.695\nv 1.28 0.202 0.695\nv 1.295 0.447 0.695\nv 1.575 0.447 0.695\nv 1.575 0.447 1.075\nv 1.295 0.447 1.075\nv 1.295 0.202 1.075\nv 1.575 0.202 1.075\nv 1.295 0.202 0.695\nv 1.575 0.202 0.695\nv 2.38 0.447 -0.682\nv 2.66 0.447 -0.682\nv 2.66 0.447 -1.062\nv 2.38 0.447 -1.062\nv 2.38 0.202 -1.062\nv 2.66 0.202 -1.062\nv 2.38 0.202 -0.682\nv 2.66 0.202 -0.682\nv 2.675 0.447 -0.682\nv 2.955 0.447 -0.682\nv 2.955 0.447 -1.062\nv 2.675 0.447 -1.062\nv 2.675 0.202 -1.062\nv 2.955 0.202 -1.062\nv 2.675 0.202 -0.682\nv 2.955 0.202 -0.682\nv 2.38 0.447 0.682\nv 2.66 0.447 0.682\nv 2.66 0.447 1.062\nv 2.38 0.447 1.062\nv 2.38 0.202 1.062\nv 2.66 0.202 1.062\nv 2.38 0.202 0.682\nv 2.66 0.202 0.682\nv 2.675 0.447 0.682\nv 2.955 0.447 0.682\nv 2.955 0.447 1.062\nv 2.675 0.447 1.062\nv 2.675 0.202 1.062\nv 2.955 0.202 1.062\nv 2.675 0.202 0.682\nv 2.955 0.202 0.682\nv -0.27 0.43 0.095\nv -0.27 0.43 -0.095\nv -0.27 0.69 -0.095\nv -0.27 0.69 0.095\nv -0.06 0.43 0.095\nv -0.06 0.43 -0.095\nv -0.06 0.69 -0.095\nv -0.06 0.69 0.095\nv -0.215 0.152 0.04\nv -0.215 0.152 -0.04\nv -0.215 0.43 -0.04\nv -0.215 0.43 0.04\nv -0.13 0.152 0.04\nv -0.13 0.152 -0.04\nv -0.13 0.43 -0.04\nv -0.13 0.43 0.04\nv 2.834 0.03 -0.034\nv 2.834 0.03 0.034\nv 2.766 0.03 0.034\nv 2.766 0.03 -0.034\nv 2.766 1.775 -0.034\nv 2.766 1.775 0.034\nv 2.834 1.775 0.034\nv 2.834 1.775 -0.034\nv 2.828 1.775 -0.028\nv 2.828 1.775 0.028\nv 2.772 1.775 0.028\nv 2.772 1.775 -0.028\nv 2.772 3.175 -0.028\nv 2.772 3.175 0.028\nv 2.828 3.175 0.028\nv 2.828 3.175 -0.028\nv 2.823 3.175 -0.023\nv 2.823 3.175 0.023\nv 2.777 3.175 0.023\nv 2.777 3.175 -0.023\nv 2.777 4.575 -0.023\nv 2.777 4.575 0.023\nv 2.823 4.575 0.023\nv 2.823 4.575 -0.023\nv 3.0889 1.3 0.1426\nv 2.9134 1.3 -0.0127\nv 2.9628 1.8985 -0.0849\nv 3.0889 1.889 0.1426\nv 2.7291 1.3 -0.1551\nv 2.8012 1.908 -0.2604\nv 2.54 1.3 -0.2903\nv 2.6202 1.9175 -0.4077\nv 2.347 1.3 -0.42\nv 2.4239 1.927 -0.5324\nv 2.151 1.3 -0.5453\nv 2.2156 1.9365 -0.6398\nv 1.9529 1.3 -0.6675\nv 1.999 1.946 -0.7348\nv 1.7535 1.3 -0.7879\nv 1.7773 1.9555 -0.8226\nv 1.5537 1.3 -0.9076\nv 1.5537 1.965 -0.9076\nv 3.0889 2.478 0.1426\nv 2.9628 2.497 -0.0849\nv 2.9628 3.0955 -0.0849\nv 3.0889 3.067 0.1426\nv 2.8012 2.516 -0.2604\nv 2.8012 3.124 -0.2604\nv 2.6202 2.535 -0.4077\nv 2.6202 3.1525 -0.4077\nv 2.4239 2.554 -0.5324\nv 2.4239 3.181 -0.5324\nv 2.2156 2.573 -0.6398\nv 2.2156 3.2095 -0.6398\nv 1.999 2.592 -0.7348\nv 1.999 3.238 -0.7348\nv 1.7773 2.611 -0.8226\nv 1.7773 3.2665 -0.8226\nv 1.5537 2.63 -0.9076\nv 1.5537 3.295 -0.9076\nv 3.0889 3.687 0.1426\nv 2.9628 3.7255 -0.0849\nv 2.9134 4.45 -0.0127\nv 3.0889 4.4 0.1426\nv 2.8012 3.764 -0.2604\nv 2.7291 4.5 -0.1551\nv 2.6202 3.8025 -0.4077\nv 2.54 4.55 -0.2903\nv 2.4239 3.841 -0.5324\nv 2.347 4.6 -0.42\nv 2.2156 3.8795 -0.6398\nv 2.151 4.65 -0.5453\nv 1.999 3.918 -0.7348\nv 1.9529 4.7 -0.6675\nv 1.7773 3.9565 -0.8226\nv 1.7535 4.75 -0.7879\nv 1.5537 3.995 -0.9076\nv 1.5537 4.8 -0.9076\nv 3.0987 1.9 0.1376\nv 3.0794 1.9 0.1483\nv 3.0791 1.878 0.1476\nv 3.0983 1.878 0.1369\nv 2.9722 1.8875 -0.0905\nv 2.953 1.8875 -0.0799\nv 2.9534 1.9095 -0.0792\nv 2.9726 1.9095 -0.0898\nv 2.9712 1.9095 -0.092\nv 2.955 1.9095 -0.0771\nv 2.9544 1.8875 -0.0777\nv 2.9706 1.8875 -0.0926\nv 2.809 1.897 -0.2682\nv 2.7928 1.897 -0.2533\nv 2.7934 1.919 -0.2527\nv 2.8096 1.919 -0.2676\nv 2.8085 1.919 -0.2687\nv 2.7946 1.919 -0.2516\nv 2.7939 1.897 -0.2522\nv 2.8078 1.897 -0.2693\nv 2.6268 1.9065 -0.4165\nv 2.613 1.9065 -0.3994\nv 2.6137 1.9285 -0.3989\nv 2.6275 1.9285 -0.4159\nv 2.6265 1.9285 -0.4167\nv 2.6147 1.9285 -0.3982\nv 2.614 1.9065 -0.3986\nv 2.6258 1.9065 -0.4172\nv 2.4294 1.916 -0.542\nv 2.4176 1.916 -0.5234\nv 2.4184 1.938 -0.5229\nv 2.4302 1.938 -0.5415\nv 2.4293 1.938 -0.542\nv 2.4192 1.938 -0.5224\nv 2.4184 1.916 -0.5229\nv 2.4285 1.916 -0.5424\nv 2.2203 1.9255 -0.6498\nv 2.2102 1.9255 -0.6302\nv 2.211 1.9475 -0.6298\nv 2.2211 1.9475 -0.6494\nv 2.2204 1.9475 -0.6497\nv 2.2116 1.9475 -0.6295\nv 2.2108 1.9255 -0.6299\nv 2.2196 1.9255 -0.65\nv 2.003 1.935 -0.7451\nv 1.9941 1.935 -0.725\nv 1.9949 1.957 -0.7246\nv 2.0038 1.957 -0.7447\nv 2.0034 1.957 -0.7449\nv 1.9953 1.957 -0.7245\nv 1.9945 1.935 -0.7248\nv 2.0026 1.935 -0.7452\nv 1.7809 1.9445 -0.833\nv 1.7728 1.9445 -0.8125\nv 1.7736 1.9665 -0.8122\nv 1.7817 1.9665 -0.8326\nv 1.7816 1.9665 -0.8327\nv 1.7738 1.9665 -0.8121\nv 1.773 1.9445 -0.8125\nv 1.7808 1.9445 -0.833\nv 1.5572 1.954 -0.918\nv 1.5494 1.954 -0.8975\nv 1.5502 1.976 -0.8972\nv 1.5581 1.976 -0.9177\nv 3.0989 2.489 0.138\nv 3.0796 2.489 0.1487\nv 3.0789 2.467 0.1473\nv 3.0981 2.467 0.1366\nv 2.972 2.486 -0.0909\nv 2.9528 2.486 -0.0802\nv 2.9536 2.508 -0.0788\nv 2.9728 2.508 -0.0895\nv 2.9715 2.508 -0.0917\nv 2.9553 2.508 -0.0768\nv 2.9541 2.486 -0.078\nv 2.9703 2.486 -0.0929\nv 2.8087 2.505 -0.2685\nv 2.7925 2.505 -0.2536\nv 2.7937 2.527 -0.2524\nv 2.8099 2.527 -0.2672\nv 2.8088 2.527 -0.2684\nv 2.795 2.527 -0.2513\nv 2.7936 2.505 -0.2525\nv 2.8075 2.505 -0.2695\nv 2.6265 2.524 -0.4168\nv 2.6126 2.524 -0.3997\nv 2.614 2.546 -0.3986\nv 2.6279 2.546 -0.4157\nv 2.6269 2.546 -0.4165\nv 2.6151 2.546 -0.3979\nv 2.6136 2.524 -0.3989\nv 2.6254 2.524 -0.4175\nv 2.429 2.543 -0.5422\nv 2.4172 2.543 -0.5236\nv 2.4187 2.565 -0.5227\nv 2.4305 2.565 -0.5412\nv 2.4297 2.565 -0.5418\nv 2.4196 2.565 -0.5222\nv 2.4181 2.543 -0.5231\nv 2.4281 2.543 -0.5426\nv 2.2199 2.562 -0.65\nv 2.2098 2.562 -0.6304\nv 2.2114 2.584 -0.6296\nv 2.2215 2.584 -0.6492\nv 2.2209 2.584 -0.6495\nv 2.212 2.584 -0.6294\nv 2.2104 2.562 -0.6301\nv 2.2192 2.562 -0.6502\nv 2.0026 2.581 -0.7453\nv 1.9937 2.581 -0.7251\nv 1.9953 2.603 -0.7244\nv 2.0042 2.603 -0.7446\nv 2.0038 2.603 -0.7448\nv 1.9957 2.603 -0.7243\nv 1.9941 2.581 -0.7249\nv 2.0022 2.581 -0.7454\nv 1.7805 2.6 -0.8331\nv 1.7724 2.6 -0.8127\nv 1.774 2.622 -0.812\nv 1.7821 2.622 -0.8325\nv 1.782 2.622 -0.8326\nv 1.7742 2.622 -0.812\nv 1.7725 2.6 -0.8126\nv 1.7804 2.6 -0.8332\nv 1.5568 2.619 -0.9182\nv 1.549 2.619 -0.8976\nv 1.5506 2.641 -0.897\nv 1.5585 2.641 -0.9176\nv 3.0991 3.0779 0.1383\nv 3.0798 3.0779 0.149\nv 3.0787 3.0561 0.1469\nv 3.0979 3.0561 0.1362\nv 2.9718 3.0846 -0.0912\nv 2.9526 3.0846 -0.0806\nv 2.9538 3.1064 -0.0785\nv 2.973 3.1064 -0.0891\nv 2.9718 3.1064 -0.0913\nv 2.9556 3.1064 -0.0764\nv 2.9538 3.0846 -0.0784\nv 2.97 3.0846 -0.0933\nv 2.8084 3.1131 -0.2689\nv 2.7922 3.1131 -0.254\nv 2.794 3.1349 -0.252\nv 2.8102 3.1349 -0.2669\nv 2.8092 3.1349 -0.2681\nv 2.7953 3.1349 -0.2511\nv 2.7932 3.1131 -0.2528\nv 2.8071 3.1131 -0.2698\nv 2.6262 3.1416 -0.4171\nv 2.6123 3.1416 -0.4\nv 2.6143 3.1634 -0.3983\nv 2.6282 3.1634 -0.4154\nv 2.6273 3.1634 -0.4163\nv 2.6155 3.1634 -0.3977\nv 2.6132 3.1416 -0.3991\nv 2.625 3.1416 -0.4177\nv 2.4287 3.1701 -0.5424\nv 2.4169 3.1701 -0.5239\nv 2.4191 3.1919 -0.5224\nv 2.4309 3.1919 -0.541\nv 2.4301 3.1919 -0.5416\nv 2.42 3.1919 -0.522\nv 2.4177 3.1701 -0.5233\nv 2.4277 3.1701 -0.5428\nv 2.2195 3.1986 -0.6502\nv 2.2094 3.1986 -0.6306\nv 2.2118 3.2204 -0.6294\nv 2.2218 3.2204 -0.649\nv 2.2212 3.2204 -0.6493\nv 2.2124 3.2204 -0.6292\nv 2.21 3.1986 -0.6302\nv 2.2188 3.1986 -0.6504\nv 2.0022 3.2271 -0.7454\nv 1.9933 3.2271 -0.7253\nv 1.9957 3.2489 -0.7242\nv 2.0046 3.2489 -0.7444\nv 2.0042 3.2489 -0.7446\nv 1.9961 3.2489 -0.7241\nv 1.9937 3.2271 -0.7251\nv 2.0018 3.2271 -0.7456\nv 1.7801 3.2556 -0.8333\nv 1.772 3.2556 -0.8128\nv 1.7744 3.2774 -0.8119\nv 1.7825 3.2774 -0.8323\nv 1.7824 3.2774 -0.8324\nv 1.7746 3.2774 -0.8118\nv 1.7721 3.2556 -0.8128\nv 1.78 3.2556 -0.8333\nv 1.5564 3.2841 -0.9184\nv 1.5486 3.2841 -0.8978\nv 1.551 3.3059 -0.8969\nv 1.5589 3.3059 -0.9174\nv 3.0993 3.6979 0.1387\nv 3.08 3.6979 0.1494\nv 3.0785 3.6761 0.1465\nv 3.0977 3.6761 0.1359\nv 2.9716 3.7146 -0.0916\nv 2.9524 3.7146 -0.0809\nv 2.954 3.7364 -0.0781\nv 2.9732 3.7364 -0.0888\nv 2.9721 3.7364 -0.091\nv 2.9559 3.7364 -0.0761\nv 2.9535 3.7146 -0.0787\nv 2.9697 3.7146 -0.0936\nv 2.8081 3.7531 -0.2692\nv 2.7919 3.7531 -0.2543\nv 2.7943 3.7749 -0.2517\nv 2.8105 3.7749 -0.2666\nv 2.8095 3.7749 -0.2678\nv 2.7957 3.7749 -0.2508\nv 2.7929 3.7531 -0.253\nv 2.8068 3.7531 -0.2701\nv 2.6258 3.7916 -0.4174\nv 2.6119 3.7916 -0.4003\nv 2.6147 3.8134 -0.398\nv 2.6286 3.8134 -0.4151\nv 2.6277 3.8134 -0.416\nv 2.6159 3.8134 -0.3974\nv 2.6128 3.7916 -0.3994\nv 2.6246 3.7916 -0.4179\nv 2.4283 3.8301 -0.5427\nv 2.4165 3.8301 -0.5241\nv 2.4195 3.8519 -0.5222\nv 2.4313 3.8519 -0.5408\nv 2.4305 3.8519 -0.5414\nv 2.4204 3.8519 -0.5218\nv 2.4173 3.8301 -0.5235\nv 2.4273 3.8301 -0.543\nv 2.2191 3.8686 -0.6504\nv 2.209 3.8686 -0.6308\nv 2.2122 3.8904 -0.6292\nv 2.2222 3.8904 -0.6487\nv 2.2217 3.8904 -0.6491\nv 2.2128 3.8904 -0.629\nv 2.2096 3.8686 -0.6304\nv 2.2184 3.8686 -0.6506\nv 2.0018 3.9071 -0.7456\nv 1.9929 3.9071 -0.7255\nv 1.9962 3.9289 -0.7241\nv 2.005 3.9289 -0.7442\nv 2.0046 3.9289 -0.7444\nv 1.9965 3.9289 -0.724\nv 1.9933 3.9071 -0.7253\nv 2.0014 3.9071 -0.7457\nv 1.7797 3.9456 -0.8335\nv 1.7716 3.9456 -0.813\nv 1.7749 3.9674 -0.8117\nv 1.783 3.9674 -0.8322\nv 1.7828 3.9674 -0.8322\nv 1.775 3.9674 -0.8117\nv 1.7717 3.9456 -0.8129\nv 1.7796 3.9456 -0.8335\nv 1.556 3.9841 -0.9185\nv 1.5482 3.9841 -0.898\nv 1.5515 4.0059 -0.8967\nv 1.5593 4.0059 -0.9173\nv 1.5488 1.3044 -0.91\nv 1.5552 1.3044 -0.9023\nv 1.5587 1.2956 -0.9053\nv 1.5523 1.2956 -0.9129\nv 0.3285 0.4656 0.1147\nv 0.335 0.4656 0.1223\nv 0.3315 0.4744 0.1253\nv 0.325 0.4744 0.1177\nv 1.5479 1.9687 -0.9092\nv 1.5543 1.9687 -0.9016\nv 1.5596 1.9613 -0.906\nv 1.5531 1.9613 -0.9136\nv 0.3294 0.4663 0.114\nv 0.3358 0.4663 0.1216\nv 0.3306 0.4737 0.126\nv 0.3242 0.4737 0.1184\nv 1.5474 2.633 -0.9089\nv 1.5539 2.633 -0.9012\nv 1.56 2.627 -0.9064\nv 1.5536 2.627 -0.914\nv 0.3299 0.467 0.1136\nv 0.3363 0.467 0.1212\nv 0.3301 0.473 0.1264\nv 0.3237 0.473 0.1188\nv 3.1099 1.3372 0.1216\nv 3.1099 1.3372 0.1636\nv 3.0679 1.3372 0.1636\nv 3.0679 1.3372 0.1216\nv 3.0679 1.8518 0.1216\nv 3.0679 1.8518 0.1636\nv 3.1099 1.8518 0.1636\nv 3.1099 1.8518 0.1216\nv 3.1099 1.9262 0.1216\nv 3.1099 1.9262 0.1636\nv 3.0679 1.9262 0.1636\nv 3.0679 1.9262 0.1216\nv 3.0679 2.4408 0.1216\nv 3.0679 2.4408 0.1636\nv 3.1099 2.4408 0.1636\nv 3.1099 2.4408 0.1216\nv 3.1099 2.5152 0.1216\nv 3.1099 2.5152 0.1636\nv 3.0679 2.5152 0.1636\nv 3.0679 2.5152 0.1216\nv 3.0679 3.0298 0.1216\nv 3.0679 3.0298 0.1636\nv 3.1099 3.0298 0.1636\nv 3.1099 3.0298 0.1216\nv 3.1099 3.1042 0.1216\nv 3.1099 3.1042 0.1636\nv 3.0679 3.1042 0.1636\nv 3.0679 3.1042 0.1216\nv 3.0679 3.6498 0.1216\nv 3.0679 3.6498 0.1636\nv 3.1099 3.6498 0.1636\nv 3.1099 3.6498 0.1216\nv 3.1099 3.7242 0.1216\nv 3.1099 3.7242 0.1636\nv 3.0679 3.7242 0.1636\nv 3.0679 3.7242 0.1216\nv 3.0679 4.3628 0.1216\nv 3.0679 4.3628 0.1636\nv 3.1099 4.3628 0.1636\nv 3.1099 4.3628 0.1216\nv 1.5747 1.342 -0.9286\nv 1.5747 1.342 -0.8866\nv 1.5327 1.342 -0.8866\nv 1.5327 1.342 -0.9286\nv 1.5327 1.923 -0.9286\nv 1.5327 1.923 -0.8866\nv 1.5747 1.923 -0.8866\nv 1.5747 1.923 -0.9286\nv 1.5747 2.007 -0.9286\nv 1.5747 2.007 -0.8866\nv 1.5327 2.007 -0.8866\nv 1.5327 2.007 -0.9286\nv 1.5327 2.588 -0.9286\nv 1.5327 2.588 -0.8866\nv 1.5747 2.588 -0.8866\nv 1.5747 2.588 -0.9286\nv 1.5747 2.672 -0.9286\nv 1.5747 2.672 -0.8866\nv 1.5327 2.672 -0.8866\nv 1.5327 2.672 -0.9286\nv 1.5327 3.253 -0.9286\nv 1.5327 3.253 -0.8866\nv 1.5747 3.253 -0.8866\nv 1.5747 3.253 -0.9286\nv 1.5747 3.337 -0.9286\nv 1.5747 3.337 -0.8866\nv 1.5327 3.337 -0.8866\nv 1.5327 3.337 -0.9286\nv 1.5327 3.953 -0.9286\nv 1.5327 3.953 -0.8866\nv 1.5747 3.953 -0.8866\nv 1.5747 3.953 -0.9286\nv 1.5747 4.037 -0.9286\nv 1.5747 4.037 -0.8866\nv 1.5327 4.037 -0.8866\nv 1.5327 4.037 -0.9286\nv 1.5327 4.758 -0.9286\nv 1.5327 4.758 -0.8866\nv 1.5747 4.758 -0.8866\nv 1.5747 4.758 -0.9286\no trup\nusemtl trup\nf 1 2 3 4\nf 5 6 2 1\nf 2 7 8 3\nf 6 9 7 2\nf 7 10 11 8\nf 9 12 10 7\nf 10 13 14 11\nf 12 15 13 10\nf 13 16 17 14\nf 15 18 16 13\nf 16 19 20 17\nf 18 21 19 16\nf 19 22 23 20\nf 21 24 22 19\nf 22 25 26 23\nf 24 27 25 22\nf 25 28 29 26\nf 27 30 28 25\nf 28 31 32 29\nf 30 33 31 28\nf 31 34 35 32\nf 33 36 34 31\nf 34 37 38 35\nf 36 39 37 34\nf 37 40 41 38\nf 39 42 40 37\nf 40 43 44 41\nf 42 45 43 40\nf 43 46 47 44\nf 45 48 46 43\nf 46 49 50 47\nf 48 51 49 46\nf 49 52 53 50\nf 51 54 52 49\nf 52 55 56 53\nf 54 57 55 52\nf 55 58 59 56\nf 57 60 58 55\nf 58 61 62 59\nf 60 63 61 58\nf 61 64 65 62\nf 63 66 64 61\nf 64 67 68 65\nf 66 69 67 64\nf 67 70 71 68\nf 69 72 70 67\nf 70 73 74 71\nf 72 75 73 70\nf 73 76 77 74\nf 75 78 76 73\nf 76 79 80 77\nf 78 81 79 76\nf 79 82 83 80\nf 81 84 82 79\nf 82 85 86 83\nf 84 87 85 82\nf 85 88 89 86\nf 87 90 88 85\nf 88 91 92 89\nf 90 93 91 88\nf 91 94 95 92\nf 93 96 94 91\nf 94 97 98 95\nf 96 99 97 94\nf 97 100 101 98\nf 99 102 100 97\nf 100 103 104 101\nf 102 105 103 100\nf 103 106 107 104\nf 105 108 106 103\nf 106 109 110 107\nf 108 111 109 106\nf 109 112 113 110\nf 111 114 112 109\nf 112 115 116 113\nf 114 117 115 112\nf 115 118 119 116\nf 117 120 118 115\nf 118 121 122 119\nf 120 123 121 118\nf 124 125 126 127\nf 128 129 125 124\nf 125 130 131 126\nf 129 132 130 125\nf 130 133 134 131\nf 132 135 133 130\nf 133 136 137 134\nf 135 138 136 133\nf 136 139 140 137\nf 138 141 139 136\nf 139 142 143 140\nf 141 144 142 139\nf 142 145 146 143\nf 144 147 145 142\nf 145 148 149 146\nf 147 150 148 145\nf 148 151 152 149\nf 150 153 151 148\nf 151 154 155 152\nf 153 156 154 151\nf 154 157 158 155\nf 156 159 157 154\nf 157 160 161 158\nf 159 162 160 157\nf 160 163 164 161\nf 162 165 163 160\nf 163 166 167 164\nf 165 168 166 163\nf 166 169 170 167\nf 168 171 169 166\nf 169 172 173 170\nf 171 174 172 169\nf 172 175 176 173\nf 174 177 175 172\nf 175 178 179 176\nf 177 180 178 175\nf 178 181 182 179\nf 180 183 181 178\nf 181 184 185 182\nf 183 186 184 181\nf 184 187 188 185\nf 186 189 187 184\nf 187 190 191 188\nf 189 192 190 187\nf 190 193 194 191\nf 192 195 193 190\nf 193 196 197 194\nf 195 198 196 193\nf 196 199 200 197\nf 198 201 199 196\nf 199 202 203 200\nf 201 204 202 199\nf 202 205 206 203\nf 204 207 205 202\nf 205 208 209 206\nf 207 210 208 205\nf 208 211 212 209\nf 210 213 211 208\nf 211 214 215 212\nf 213 216 214 211\nf 214 217 218 215\nf 216 219 217 214\nf 217 220 221 218\nf 219 222 220 217\nf 220 223 224 221\nf 222 225 223 220\nf 223 226 227 224\nf 225 228 226 223\nf 226 229 230 227\nf 228 231 229 226\nf 229 232 233 230\nf 231 234 232 229\nf 232 235 236 233\nf 234 237 235 232\nf 235 238 239 236\nf 237 240 238 235\nf 238 241 242 239\nf 240 243 241 238\nf 241 244 245 242\nf 243 123 244 241\nf 246 224 101 247\nf 224 227 104 101\nf 227 230 107 104\nf 230 233 110 107\nf 233 236 113 110\nf 236 239 116 113\nf 239 242 119 116\nf 242 245 122 119\no drevo_tmave\nusemtl drevo_tmave\nf 248 249 250 251\nf 252 253 254 255\nf 251 250 253 252\nf 250 249 254 253\nf 249 248 255 254\nf 248 251 252 255\nf 255 254 253 252\nf 256 257 258 259\nf 252 253 257 256\nf 253 254 258 257\nf 254 255 259 258\nf 255 252 256 259\nf 260 261 262 263\nf 264 265 266 267\nf 263 262 265 264\nf 262 261 266 265\nf 261 260 267 266\nf 260 263 264 267\nf 267 268 265 269\nf 270 271 272 273\nf 269 265 271 270\nf 265 268 272 271\nf 268 267 273 272\nf 267 269 270 273\nf 274 272 275 270\nf 276 277 278 279\nf 270 275 277 276\nf 275 272 278 277\nf 272 274 279 278\nf 274 270 276 279\nf 279 280 277 281\nf 282 283 284 285\nf 281 277 283 282\nf 277 280 284 283\nf 280 279 285 284\nf 279 281 282 285\nf 286 287 288 289\nf 290 291 292 293\nf 289 288 291 290\nf 288 287 292 291\nf 287 286 293 292\nf 286 289 290 293\nf 294 292 295 290\nf 296 297 298 299\nf 290 295 297 296\nf 295 292 298 297\nf 292 294 299 298\nf 294 290 296 299\nf 300 301 302 303\nf 304 305 306 307\nf 303 302 305 304\nf 302 301 306 305\nf 301 300 307 306\nf 300 303 304 307\nf 308 309 310 311\nf 312 313 314 315\nf 311 310 313 312\nf 310 309 314 313\nf 309 308 315 314\nf 308 311 312 315\nf 316 317 318 319\nf 320 321 322 323\nf 319 318 321 320\nf 318 317 322 321\nf 317 316 323 322\nf 316 319 320 323\nf 324 325 326 327\nf 328 329 330 331\nf 327 326 329 328\nf 326 325 330 329\nf 325 324 331 330\nf 324 327 328 331\nf 332 333 334 335\nf 336 337 338 339\nf 335 334 337 336\nf 334 333 338 337\nf 333 332 339 338\nf 332 335 336 339\nf 340 341 342 343\nf 344 345 346 347\nf 343 342 345 344\nf 342 341 346 345\nf 341 340 347 346\nf 340 343 344 347\nf 348 349 350 351\nf 352 353 354 355\nf 351 350 353 352\nf 350 349 354 353\nf 349 348 355 354\nf 348 351 352 355\nf 356 354 357 352\nf 358 359 360 361\nf 352 357 359 358\nf 357 354 360 359\nf 354 356 361 360\nf 356 352 358 361\nf 362 363 364 365\nf 366 367 368 369\nf 365 364 367 366\nf 364 363 368 367\nf 363 362 369 368\nf 362 365 366 369\nf 370 371 372 373\nf 374 375 376 377\nf 373 372 375 374\nf 372 371 376 375\nf 371 370 377 376\nf 370 373 374 377\nf 378 379 380 381\nf 382 383 384 385\nf 381 380 383 382\nf 380 379 384 383\nf 379 378 385 384\nf 378 381 382 385\nf 386 387 388 389\nf 390 391 392 393\nf 389 388 391 390\nf 388 387 392 391\nf 387 386 393 392\nf 386 389 390 393\nf 394 395 396 397\nf 398 399 400 401\nf 397 396 399 398\nf 396 395 400 399\nf 395 394 401 400\nf 394 397 398 401\nf 402 403 404 405\nf 406 407 408 409\nf 405 404 407 406\nf 404 403 408 407\nf 403 402 409 408\nf 402 405 406 409\nf 410 411 412 413\nf 414 415 416 417\nf 413 412 415 414\nf 412 411 416 415\nf 411 410 417 416\nf 410 413 414 417\nf 418 419 420 421\nf 422 423 424 425\nf 421 420 423 422\nf 420 419 424 423\nf 419 418 425 424\nf 418 421 422 425\nf 426 427 428 429\nf 430 431 432 433\nf 429 428 431 430\nf 428 427 432 431\nf 427 426 433 432\nf 426 429 430 433\nf 434 435 436 437\nf 438 439 440 441\nf 437 436 439 438\nf 436 435 440 439\nf 435 434 441 440\nf 434 437 438 441\nf 442 443 444 445\nf 446 447 448 449\nf 445 444 447 446\nf 444 443 448 447\nf 443 442 449 448\nf 442 445 446 449\nf 450 451 452 453\nf 454 455 456 457\nf 453 452 455 454\nf 452 451 456 455\nf 451 450 457 456\nf 450 453 454 457\nf 458 459 460 461\nf 462 463 464 465\nf 461 460 463 462\nf 460 459 464 463\nf 459 458 465 464\nf 458 461 462 465\nf 466 467 468 469\nf 470 471 472 473\nf 469 468 471 470\nf 468 467 472 471\nf 467 466 473 472\nf 466 469 470 473\nf 474 475 476 477\nf 478 479 480 481\nf 477 476 479 478\nf 476 475 480 479\nf 475 474 481 480\nf 474 477 478 481\nf 482 483 484 485\nf 486 487 488 489\nf 485 484 487 486\nf 484 483 488 487\nf 483 482 489 488\nf 482 485 486 489\nf 490 491 492 493\nf 494 495 496 497\nf 493 492 495 494\nf 492 491 496 495\nf 491 490 497 496\nf 490 493 494 497\nf 498 499 500 501\nf 502 503 504 505\nf 501 500 503 502\nf 500 499 504 503\nf 499 498 505 504\nf 498 501 502 505\nf 506 507 508 509\nf 510 511 512 513\nf 509 508 511 510\nf 508 507 512 511\nf 507 506 513 512\nf 506 509 510 513\nf 514 515 516 517\nf 518 519 520 521\nf 517 516 519 518\nf 516 515 520 519\nf 515 514 521 520\nf 514 517 518 521\nf 522 523 524 525\nf 526 527 528 529\nf 525 524 527 526\nf 524 523 528 527\nf 523 522 529 528\nf 522 525 526 529\nf 530 531 532 533\nf 534 535 536 537\nf 533 532 535 534\nf 532 531 536 535\nf 531 530 537 536\nf 530 533 534 537\nf 538 539 540 541\nf 542 543 544 545\nf 541 540 543 542\nf 540 539 544 543\nf 539 538 545 544\nf 538 541 542 545\nf 546 547 548 549\nf 550 551 552 553\nf 549 548 551 550\nf 548 547 552 551\nf 547 546 553 552\nf 546 549 550 553\nf 554 555 556 557\nf 558 559 560 561\nf 557 556 559 558\nf 556 555 560 559\nf 555 554 561 560\nf 554 557 558 561\nf 561 560 559 558\nf 562 563 564 565\nf 558 559 563 562\nf 559 560 564 563\nf 560 561 565 564\nf 561 558 562 565\nf 566 567 568 569\nf 570 571 572 573\nf 569 568 571 570\nf 568 567 572 571\nf 567 566 573 572\nf 566 569 570 573\nf 574 572 575 570\nf 576 577 578 579\nf 570 575 577 576\nf 575 572 578 577\nf 572 574 579 578\nf 574 570 576 579\nf 579 580 577 581\nf 582 583 584 585\nf 581 577 583 582\nf 577 580 584 583\nf 580 579 585 584\nf 579 581 582 585\nf 586 584 587 582\nf 588 589 590 591\nf 582 587 589 588\nf 587 584 590 589\nf 584 586 591 590\nf 586 582 588 591\nf 592 593 594 595\nf 596 597 598 599\nf 595 594 597 596\nf 594 593 598 597\nf 593 592 599 598\nf 592 595 596 599\nf 599 600 597 601\nf 602 603 604 605\nf 601 597 603 602\nf 597 600 604 603\nf 600 599 605 604\nf 599 601 602 605\nf 606 607 608 609\nf 610 611 612 613\nf 609 608 611 610\nf 608 607 612 611\nf 607 606 613 612\nf 606 609 610 613\nf 614 615 616 617\nf 618 619 620 621\nf 617 616 619 618\nf 616 615 620 619\nf 615 614 621 620\nf 614 617 618 621\nf 622 623 624 625\nf 626 627 628 629\nf 625 624 627 626\nf 624 623 628 627\nf 623 622 629 628\nf 622 625 626 629\nf 630 631 632 633\nf 634 635 636 637\nf 633 632 635 634\nf 632 631 636 635\nf 631 630 637 636\nf 630 633 634 637\nf 638 639 640 641\nf 642 643 644 645\nf 641 640 643 642\nf 640 639 644 643\nf 639 638 645 644\nf 638 641 642 645\nf 646 647 648 649\nf 650 651 652 653\nf 649 648 651 650\nf 648 647 652 651\nf 647 646 653 652\nf 646 649 650 653\nf 654 655 656 657\nf 658 659 660 661\nf 657 656 659 658\nf 656 655 660 659\nf 655 654 661 660\nf 654 657 658 661\nf 661 662 659 663\nf 664 665 666 667\nf 663 659 665 664\nf 659 662 666 665\nf 662 661 667 666\nf 661 663 664 667\nf 668 669 670 671\nf 672 673 674 675\nf 671 670 673 672\nf 670 669 674 673\nf 669 668 675 674\nf 668 671 672 675\nf 676 677 678 679\nf 680 681 682 683\nf 679 678 681 680\nf 678 677 682 681\nf 677 676 683 682\nf 676 679 680 683\nf 684 685 686 687\nf 688 689 690 691\nf 687 686 689 688\nf 686 685 690 689\nf 685 684 691 690\nf 684 687 688 691\nf 692 693 694 695\nf 696 697 698 699\nf 695 694 697 696\nf 694 693 698 697\nf 693 692 699 698\nf 692 695 696 699\nf 700 701 702 703\nf 704 705 706 707\nf 703 702 705 704\nf 702 701 706 705\nf 701 700 707 706\nf 700 703 704 707\nf 708 709 710 711\nf 712 713 714 715\nf 711 710 713 712\nf 710 709 714 713\nf 709 708 715 714\nf 708 711 712 715\nf 716 717 718 719\nf 720 721 722 723\nf 719 718 721 720\nf 718 717 722 721\nf 717 716 723 722\nf 716 719 720 723\nf 724 725 726 727\nf 728 729 730 731\nf 727 726 729 728\nf 726 725 730 729\nf 725 724 731 730\nf 724 727 728 731\nf 732 733 734 735\nf 736 737 738 739\nf 735 734 737 736\nf 734 733 738 737\nf 733 732 739 738\nf 732 735 736 739\nf 740 741 742 743\nf 744 745 746 747\nf 743 742 745 744\nf 742 741 746 745\nf 741 740 747 746\nf 740 743 744 747\nf 748 749 750 751\nf 752 753 754 755\nf 751 750 753 752\nf 750 749 754 753\nf 749 748 755 754\nf 748 751 752 755\nf 756 757 758 759\nf 760 761 762 763\nf 759 758 761 760\nf 758 757 762 761\nf 757 756 763 762\nf 756 759 760 763\nf 764 765 766 767\nf 768 769 770 771\nf 767 766 769 768\nf 766 765 770 769\nf 765 764 771 770\nf 764 767 768 771\nf 772 773 774 775\nf 776 777 778 779\nf 775 774 777 776\nf 774 773 778 777\nf 773 772 779 778\nf 772 775 776 779\nf 780 781 782 783\nf 784 785 786 787\nf 783 782 785 784\nf 782 781 786 785\nf 781 780 787 786\nf 780 783 784 787\nf 788 789 790 791\nf 792 793 794 795\nf 791 790 793 792\nf 790 789 794 793\nf 789 788 795 794\nf 788 791 792 795\nf 796 797 798 799\nf 800 801 802 803\nf 799 798 801 800\nf 798 797 802 801\nf 797 796 803 802\nf 796 799 800 803\nf 804 805 806 807\nf 808 809 810 811\nf 807 806 809 808\nf 806 805 810 809\nf 805 804 811 810\nf 804 807 808 811\nf 812 813 814 815\nf 816 817 818 819\nf 815 814 817 816\nf 814 813 818 817\nf 813 812 819 818\nf 812 815 816 819\nf 820 821 822 823\nf 824 825 826 827\nf 823 822 825 824\nf 822 821 826 825\nf 821 820 827 826\nf 820 823 824 827\nf 828 829 830 831\nf 832 833 834 835\nf 831 830 833 832\nf 830 829 834 833\nf 829 828 835 834\nf 828 831 832 835\nf 836 837 838 839\nf 840 841 842 843\nf 839 838 841 840\nf 838 837 842 841\nf 837 836 843 842\nf 836 839 840 843\nf 844 845 846 847\nf 848 849 850 851\nf 847 846 849 848\nf 846 845 850 849\nf 845 844 851 850\nf 844 847 848 851\nf 852 853 854 855\nf 856 857 858 859\nf 855 854 857 856\nf 854 853 858 857\nf 853 852 859 858\nf 852 855 856 859\nf 860 861 862 863\nf 864 865 866 867\nf 863 862 865 864\nf 862 861 866 865\nf 861 860 867 866\nf 860 863 864 867\nf 868 869 870 871\nf 872 873 874 875\nf 871 870 873 872\nf 870 869 874 873\nf 869 868 875 874\nf 868 871 872 875\nf 876 877 878 879\nf 880 881 882 883\nf 879 878 881 880\nf 878 877 882 881\nf 877 876 883 882\nf 876 879 880 883\nf 884 885 886 887\nf 888 889 890 891\nf 887 886 889 888\nf 886 885 890 889\nf 885 884 891 890\nf 884 887 888 891\nf 892 893 894 895\nf 896 897 898 899\nf 895 894 897 896\nf 894 893 898 897\nf 893 892 899 898\nf 892 895 896 899\nf 900 901 902 903\nf 904 905 906 907\nf 903 902 905 904\nf 902 901 906 905\nf 901 900 907 906\nf 900 903 904 907\nf 908 909 910 911\nf 912 913 914 915\nf 911 910 913 912\nf 910 909 914 913\nf 909 908 915 914\nf 908 911 912 915\nf 916 917 918 919\nf 920 921 922 923\nf 919 918 921 920\nf 918 917 922 921\nf 917 916 923 922\nf 916 919 920 923\nf 924 925 926 927\nf 928 929 930 931\nf 927 926 929 928\nf 926 925 930 929\nf 925 924 931 930\nf 924 927 928 931\nf 932 933 934 935\nf 936 937 938 939\nf 935 934 937 936\nf 934 933 938 937\nf 933 932 939 938\nf 932 935 936 939\nf 940 941 942 943\nf 944 945 946 947\nf 943 942 945 944\nf 942 941 946 945\nf 941 940 947 946\nf 940 943 944 947\nf 948 949 950 951\nf 952 953 954 955\nf 951 950 953 952\nf 950 949 954 953\nf 949 948 955 954\nf 948 951 952 955\nf 956 957 958 959\nf 960 961 962 963\nf 959 958 961 960\nf 958 957 962 961\nf 957 956 963 962\nf 956 959 960 963\nf 964 965 966 967\nf 968 969 970 971\nf 967 966 969 968\nf 966 965 970 969\nf 965 964 971 970\nf 964 967 968 971\nf 972 973 974 975\nf 976 977 978 979\nf 975 974 977 976\nf 974 973 978 977\nf 973 972 979 978\nf 972 975 976 979\nf 980 981 982 983\nf 984 985 986 987\nf 983 982 985 984\nf 982 981 986 985\nf 981 980 987 986\nf 980 983 984 987\nf 988 989 990 991\nf 992 993 994 995\nf 991 990 993 992\nf 990 989 994 993\nf 989 988 995 994\nf 988 991 992 995\no dno\nusemtl dno\nf 996 997 998 999\nf 997 1000 1001 998\nf 1000 1002 1003 1001\nf 1002 1004 1005 1003\nf 1004 1006 1007 1005\nf 1006 1008 1009 1007\nf 1008 1010 1011 1009\nf 1010 1012 1013 1011\nf 1012 1014 1015 1013\nf 1014 1016 1017 1015\nf 1016 1018 1019 1017\nf 1018 1020 1021 1019\nf 1020 1022 1023 1021\nf 1022 1024 1025 1023\nf 1024 1026 1027 1025\nf 1026 1028 1029 1027\nf 1028 1030 1031 1029\nf 1030 1032 1033 1031\nf 1032 1034 1035 1033\nf 1034 1036 1037 1035\nf 1036 1038 1039 1037\nf 1038 1040 1041 1039\nf 1040 1042 1043 1041\nf 1042 1044 1045 1043\nf 1044 1046 1047 1045\nf 1046 1048 1049 1047\nf 1048 1050 1051 1049\nf 1050 1052 1053 1051\nf 1052 1054 1055 1053\nf 1054 1056 1057 1055\nf 1056 1058 1059 1057\nf 1058 1060 1061 1059\nf 1060 1062 1063 1061\nf 1062 1064 1065 1063\nf 1064 1066 1067 1065\nf 1066 1068 1069 1067\nf 1068 1070 1071 1069\nf 1070 1072 1073 1071\nf 1072 1074 1075 1073\nf 1074 123 1075\no zrkadlo\nusemtl zrkadlo\nf 124 1 4 127\no lavice\nusemtl lavice\nf 1076 1077 1078 1079\nf 1080 1081 1082 1083\nf 1079 1083 1082 1078\nf 1084 1085 1086 1087\nf 1088 1089 1090 1091\nf 1087 1091 1090 1086\nf 1092 1093 1094 1095\nf 1096 1097 1098 1099\nf 1095 1099 1098 1094\no preglejka\nusemtl preglejka\nf 1100 1101 247 246\nf 1102 1103 1104 1105\no kanistre\nusemtl kanistre\nf 1106 1107 1108 1109\nf 1110 1111 1108 1109\nf 1112 1110 1109 1106\nf 1113 1111 1108 1107\nf 1114 1115 1116 1117\nf 1118 1119 1116 1117\nf 1120 1118 1117 1114\nf 1121 1119 1116 1115\nf 1122 1123 1124 1125\nf 1126 1127 1124 1125\nf 1128 1126 1125 1122\nf 1129 1127 1124 1123\nf 1130 1131 1132 1133\nf 1134 1135 1132 1133\nf 1136 1134 1133 1130\nf 1137 1135 1132 1131\nf 1138 1139 1140 1141\nf 1142 1143 1140 1141\nf 1144 1142 1141 1138\nf 1145 1143 1140 1139\nf 1146 1147 1148 1149\nf 1150 1151 1148 1149\nf 1152 1150 1149 1146\nf 1153 1151 1148 1147\nf 1154 1155 1156 1157\nf 1158 1159 1156 1157\nf 1160 1158 1157 1154\nf 1161 1159 1156 1155\nf 1162 1163 1164 1165\nf 1166 1167 1164 1165\nf 1168 1166 1165 1162\nf 1169 1167 1164 1163\no motor\nusemtl motor\nf 1170 1171 1172 1173\nf 1174 1175 1176 1177\nf 1171 1175 1176 1172\nf 1170 1174 1177 1173\nf 1173 1177 1176 1172\no motor_noha\nusemtl motor_noha\nf 1178 1179 1180 1181\nf 1182 1183 1184 1185\nf 1179 1183 1184 1180\nf 1178 1182 1185 1181\nf 1181 1185 1184 1180\no stoziar\nusemtl stoziar\nf 1186 1187 1188 1189\nf 1190 1191 1192 1193\nf 1189 1188 1191 1190\nf 1188 1187 1192 1191\nf 1187 1186 1193 1192\nf 1186 1189 1190 1193\nf 1194 1195 1196 1197\nf 1198 1199 1200 1201\nf 1197 1196 1199 1198\nf 1196 1195 1200 1199\nf 1195 1194 1201 1200\nf 1194 1197 1198 1201\nf 1202 1203 1204 1205\nf 1206 1207 1208 1209\nf 1205 1204 1207 1206\nf 1204 1203 1208 1207\nf 1203 1202 1209 1208\nf 1202 1205 1206 1209\no plachta_b\nusemtl plachta_b\nf 1210 1211 1212 1213\nf 1211 1214 1215 1212\nf 1214 1216 1217 1215\nf 1216 1218 1219 1217\nf 1218 1220 1221 1219\nf 1220 1222 1223 1221\nf 1222 1224 1225 1223\nf 1224 1226 1227 1225\nf 1228 1229 1230 1231\nf 1229 1232 1233 1230\nf 1232 1234 1235 1233\nf 1234 1236 1237 1235\nf 1236 1238 1239 1237\nf 1238 1240 1241 1239\nf 1240 1242 1243 1241\nf 1242 1244 1245 1243\nf 1246 1247 1248 1249\nf 1247 1250 1251 1248\nf 1250 1252 1253 1251\nf 1252 1254 1255 1253\nf 1254 1256 1257 1255\nf 1256 1258 1259 1257\nf 1258 1260 1261 1259\nf 1260 1262 1263 1261\no plachta_a\nusemtl plachta_a\nf 1213 1212 1229 1228\nf 1212 1215 1232 1229\nf 1215 1217 1234 1232\nf 1217 1219 1236 1234\nf 1219 1221 1238 1236\nf 1221 1223 1240 1238\nf 1223 1225 1242 1240\nf 1225 1227 1244 1242\nf 1231 1230 1247 1246\nf 1230 1233 1250 1247\nf 1233 1235 1252 1250\nf 1235 1237 1254 1252\nf 1237 1239 1256 1254\nf 1239 1241 1258 1256\nf 1241 1243 1260 1258\nf 1243 1245 1262 1260\no laty_lana\nusemtl laty_lana\nf 1264 1265 1266 1267\nf 1268 1269 1270 1271\nf 1267 1266 1269 1268\nf 1266 1265 1270 1269\nf 1265 1264 1271 1270\nf 1264 1267 1268 1271\nf 1272 1273 1274 1275\nf 1276 1277 1278 1279\nf 1275 1274 1277 1276\nf 1274 1273 1278 1277\nf 1273 1272 1279 1278\nf 1272 1275 1276 1279\nf 1280 1281 1282 1283\nf 1284 1285 1286 1287\nf 1283 1282 1285 1284\nf 1282 1281 1286 1285\nf 1281 1280 1287 1286\nf 1280 1283 1284 1287\nf 1288 1289 1290 1291\nf 1292 1293 1294 1295\nf 1291 1290 1293 1292\nf 1290 1289 1294 1293\nf 1289 1288 1295 1294\nf 1288 1291 1292 1295\nf 1296 1297 1298 1299\nf 1300 1301 1302 1303\nf 1299 1298 1301 1300\nf 1298 1297 1302 1301\nf 1297 1296 1303 1302\nf 1296 1299 1300 1303\nf 1304 1305 1306 1307\nf 1308 1309 1310 1311\nf 1307 1306 1309 1308\nf 1306 1305 1310 1309\nf 1305 1304 1311 1310\nf 1304 1307 1308 1311\nf 1312 1313 1314 1315\nf 1316 1317 1318 1319\nf 1315 1314 1317 1316\nf 1314 1313 1318 1317\nf 1313 1312 1319 1318\nf 1312 1315 1316 1319\nf 1320 1321 1322 1323\nf 1324 1325 1326 1327\nf 1323 1322 1325 1324\nf 1322 1321 1326 1325\nf 1321 1320 1327 1326\nf 1320 1323 1324 1327\nf 1328 1329 1330 1331\nf 1332 1333 1334 1335\nf 1331 1330 1333 1332\nf 1330 1329 1334 1333\nf 1329 1328 1335 1334\nf 1328 1331 1332 1335\nf 1336 1337 1338 1339\nf 1340 1341 1342 1343\nf 1339 1338 1341 1340\nf 1338 1337 1342 1341\nf 1337 1336 1343 1342\nf 1336 1339 1340 1343\nf 1344 1345 1346 1347\nf 1348 1349 1350 1351\nf 1347 1346 1349 1348\nf 1346 1345 1350 1349\nf 1345 1344 1351 1350\nf 1344 1347 1348 1351\nf 1352 1353 1354 1355\nf 1356 1357 1358 1359\nf 1355 1354 1357 1356\nf 1354 1353 1358 1357\nf 1353 1352 1359 1358\nf 1352 1355 1356 1359\nf 1360 1361 1362 1363\nf 1364 1365 1366 1367\nf 1363 1362 1365 1364\nf 1362 1361 1366 1365\nf 1361 1360 1367 1366\nf 1360 1363 1364 1367\nf 1368 1369 1370 1371\nf 1372 1373 1374 1375\nf 1371 1370 1373 1372\nf 1370 1369 1374 1373\nf 1369 1368 1375 1374\nf 1368 1371 1372 1375\nf 1376 1377 1378 1379\nf 1380 1381 1382 1383\nf 1379 1378 1381 1380\nf 1378 1377 1382 1381\nf 1377 1376 1383 1382\nf 1376 1379 1380 1383\nf 1384 1385 1386 1387\nf 1388 1389 1390 1391\nf 1387 1386 1389 1388\nf 1386 1385 1390 1389\nf 1385 1384 1391 1390\nf 1384 1387 1388 1391\nf 1392 1393 1394 1395\nf 1396 1397 1398 1399\nf 1395 1394 1397 1396\nf 1394 1393 1398 1397\nf 1393 1392 1399 1398\nf 1392 1395 1396 1399\nf 1400 1401 1402 1403\nf 1404 1405 1406 1407\nf 1403 1402 1405 1404\nf 1402 1401 1406 1405\nf 1401 1400 1407 1406\nf 1400 1403 1404 1407\nf 1408 1409 1410 1411\nf 1412 1413 1414 1415\nf 1411 1410 1413 1412\nf 1410 1409 1414 1413\nf 1409 1408 1415 1414\nf 1408 1411 1412 1415\nf 1416 1417 1418 1419\nf 1420 1421 1422 1423\nf 1419 1418 1421 1420\nf 1418 1417 1422 1421\nf 1417 1416 1423 1422\nf 1416 1419 1420 1423\nf 1424 1425 1426 1427\nf 1428 1429 1430 1431\nf 1427 1426 1429 1428\nf 1426 1425 1430 1429\nf 1425 1424 1431 1430\nf 1424 1427 1428 1431\nf 1432 1433 1434 1435\nf 1436 1437 1438 1439\nf 1435 1434 1437 1436\nf 1434 1433 1438 1437\nf 1433 1432 1439 1438\nf 1432 1435 1436 1439\nf 1440 1441 1442 1443\nf 1444 1445 1446 1447\nf 1443 1442 1445 1444\nf 1442 1441 1446 1445\nf 1441 1440 1447 1446\nf 1440 1443 1444 1447\nf 1448 1449 1450 1451\nf 1452 1453 1454 1455\nf 1451 1450 1453 1452\nf 1450 1449 1454 1453\nf 1449 1448 1455 1454\nf 1448 1451 1452 1455\nf 1456 1457 1458 1459\nf 1460 1461 1462 1463\nf 1459 1458 1461 1460\nf 1458 1457 1462 1461\nf 1457 1456 1463 1462\nf 1456 1459 1460 1463\nf 1464 1465 1466 1467\nf 1468 1469 1470 1471\nf 1467 1466 1469 1468\nf 1466 1465 1470 1469\nf 1465 1464 1471 1470\nf 1464 1467 1468 1471\nf 1472 1473 1474 1475\nf 1476 1477 1478 1479\nf 1475 1474 1477 1476\nf 1474 1473 1478 1477\nf 1473 1472 1479 1478\nf 1472 1475 1476 1479\nf 1480 1481 1482 1483\nf 1484 1485 1486 1487\nf 1483 1482 1485 1484\nf 1482 1481 1486 1485\nf 1481 1480 1487 1486\nf 1480 1483 1484 1487\nf 1488 1489 1490 1491\nf 1492 1493 1494 1495\nf 1491 1490 1493 1492\nf 1490 1489 1494 1493\nf 1489 1488 1495 1494\nf 1488 1491 1492 1495\nf 1496 1497 1498 1499\nf 1500 1501 1502 1503\nf 1499 1498 1501 1500\nf 1498 1497 1502 1501\nf 1497 1496 1503 1502\nf 1496 1499 1500 1503\nf 1504 1505 1506 1507\nf 1508 1509 1510 1511\nf 1507 1506 1509 1508\nf 1506 1505 1510 1509\nf 1505 1504 1511 1510\nf 1504 1507 1508 1511\nf 1512 1513 1514 1515\nf 1516 1517 1518 1519\nf 1515 1514 1517 1516\nf 1514 1513 1518 1517\nf 1513 1512 1519 1518\nf 1512 1515 1516 1519\nf 1520 1521 1522 1523\nf 1524 1525 1526 1527\nf 1523 1522 1525 1524\nf 1522 1521 1526 1525\nf 1521 1520 1527 1526\nf 1520 1523 1524 1527\nf 1528 1529 1530 1531\nf 1532 1533 1534 1535\nf 1531 1530 1533 1532\nf 1530 1529 1534 1533\nf 1529 1528 1535 1534\nf 1528 1531 1532 1535\nf 1536 1537 1538 1539\nf 1540 1541 1542 1543\nf 1539 1538 1541 1540\nf 1538 1537 1542 1541\nf 1537 1536 1543 1542\nf 1536 1539 1540 1543\no pvc\nusemtl pvc\nf 1544 1545 1546 1547\nf 1548 1549 1550 1551\nf 1547 1546 1549 1548\nf 1546 1545 1550 1549\nf 1545 1544 1551 1550\nf 1544 1547 1548 1551\nf 1552 1553 1554 1555\nf 1556 1557 1558 1559\nf 1555 1554 1557 1556\nf 1554 1553 1558 1557\nf 1553 1552 1559 1558\nf 1552 1555 1556 1559\nf 1560 1561 1562 1563\nf 1564 1565 1566 1567\nf 1563 1562 1565 1564\nf 1562 1561 1566 1565\nf 1561 1560 1567 1566\nf 1560 1563 1564 1567\nf 1568 1569 1570 1571\nf 1572 1573 1574 1575\nf 1571 1570 1573 1572\nf 1570 1569 1574 1573\nf 1569 1568 1575 1574\nf 1568 1571 1572 1575\nf 1576 1577 1578 1579\nf 1580 1581 1582 1583\nf 1579 1578 1581 1580\nf 1578 1577 1582 1581\nf 1577 1576 1583 1582\nf 1576 1579 1580 1583\nf 1584 1585 1586 1587\nf 1588 1589 1590 1591\nf 1587 1586 1589 1588\nf 1586 1585 1590 1589\nf 1585 1584 1591 1590\nf 1584 1587 1588 1591\nf 1592 1593 1594 1595\nf 1596 1597 1598 1599\nf 1595 1594 1597 1596\nf 1594 1593 1598 1597\nf 1593 1592 1599 1598\nf 1592 1595 1596 1599\nf 1600 1601 1602 1603\nf 1604 1605 1606 1607\nf 1603 1602 1605 1604\nf 1602 1601 1606 1605\nf 1601 1600 1607 1606\nf 1600 1603 1604 1607\nf 1608 1609 1610 1611\nf 1612 1613 1614 1615\nf 1611 1610 1613 1612\nf 1610 1609 1614 1613\nf 1609 1608 1615 1614\nf 1608 1611 1612 1615\nf 1616 1617 1618 1619\nf 1620 1621 1622 1623\nf 1619 1618 1621 1620\nf 1618 1617 1622 1621\nf 1617 1616 1623 1622\nf 1616 1619 1620 1623\n";
const canopy="# Čln na Váh, cln-strecha. Metre, Y hore, prova +X.\nmtllib cln.mtl\nv -0.0213 0.152 -0.4817\nv 0.0896 0.152 -0.4906\nv 0.0475 0.4204 -0.6077\nv -0.07 0.42 -0.6\nv 0 0.035 -0.43\nv 0.1085 0.0311 -0.4378\nv 0.2005 0.152 -0.4993\nv 0.165 0.4209 -0.6153\nv 0.217 0.0272 -0.4455\nv 0.3116 0.152 -0.5079\nv 0.2825 0.4214 -0.6227\nv 0.3255 0.0235 -0.4531\nv 0.4228 0.152 -0.5161\nv 0.4 0.4219 -0.6299\nv 0.434 0.0198 -0.4603\nv 0.5342 0.152 -0.5238\nv 0.5175 0.4226 -0.6368\nv 0.5425 0.0164 -0.4672\nv 0.6456 0.152 -0.5311\nv 0.635 0.4233 -0.6434\nv 0.651 0.0133 -0.4737\nv 0.7571 0.152 -0.5378\nv 0.7525 0.4241 -0.6494\nv 0.7595 0.0105 -0.4797\nv 0.8687 0.152 -0.5437\nv 0.87 0.425 -0.655\nv 0.868 0.008 -0.485\nv 0.9803 0.152 -0.5488\nv 0.9875 0.4261 -0.66\nv 0.9765 0.0059 -0.4896\nv 1.092 0.152 -0.5532\nv 1.105 0.4273 -0.6643\nv 1.085 0.0042 -0.4936\nv 1.2037 0.152 -0.5567\nv 1.2225 0.4287 -0.668\nv 1.1935 0.0029 -0.4967\nv 1.3153 0.152 -0.5594\nv 1.34 0.4302 -0.6709\nv 1.302 0.0019 -0.4992\nv 1.427 0.152 -0.5612\nv 1.4575 0.4319 -0.6732\nv 1.4105 0.0011 -0.5008\nv 1.5386 0.152 -0.5622\nv 1.575 0.4338 -0.6748\nv 1.519 0.0006 -0.5017\nv 1.6502 0.152 -0.5624\nv 1.6925 0.4358 -0.6756\nv 1.6275 0.0002 -0.5018\nv 1.7617 0.152 -0.5616\nv 1.81 0.4381 -0.6756\nv 1.736 0 -0.5011\nv 1.8731 0.152 -0.5601\nv 1.9275 0.4405 -0.6748\nv 1.8445 0 -0.4996\nv 1.9845 0.152 -0.5575\nv 2.045 0.4431 -0.6731\nv 1.953 0.0001 -0.4972\nv 2.0959 0.152 -0.5539\nv 2.1625 0.446 -0.6704\nv 2.0615 0.0003 -0.4938\nv 2.2071 0.152 -0.549\nv 2.28 0.4492 -0.6664\nv 2.17 0.0008 -0.4892\nv 2.3182 0.152 -0.5425\nv 2.3975 0.4526 -0.6611\nv 2.2785 0.0015 -0.4831\nv 2.4291 0.152 -0.5343\nv 2.515 0.4564 -0.6542\nv 2.387 0.0026 -0.4755\nv 2.5399 0.152 -0.5243\nv 2.6325 0.4605 -0.6456\nv 2.4955 0.0041 -0.4662\nv 2.6504 0.152 -0.5123\nv 2.75 0.465 -0.635\nv 2.604 0.006 -0.455\nv 2.7607 0.152 -0.4979\nv 2.8675 0.4699 -0.6224\nv 2.7125 0.0084 -0.4417\nv 2.8707 0.152 -0.4813\nv 2.985 0.4752 -0.6074\nv 2.821 0.0114 -0.4264\nv 2.9804 0.152 -0.4623\nv 3.1025 0.4809 -0.5899\nv 2.9295 0.015 -0.4091\nv 3.0896 0.152 -0.4408\nv 3.22 0.487 -0.5697\nv 3.038 0.0193 -0.3897\nv 3.1985 0.152 -0.4168\nv 3.3375 0.4933 -0.5464\nv 3.1465 0.0243 -0.3683\nv 3.3069 0.152 -0.3904\nv 3.455 0.5 -0.52\nv 3.255 0.03 -0.345\nv 3.4148 0.152 -0.3615\nv 3.5725 0.507 -0.4901\nv 3.3635 0.0366 -0.3197\nv 3.5221 0.152 -0.3299\nv 3.69 0.5143 -0.4562\nv 3.472 0.044 -0.2923\nv 3.6286 0.152 -0.2957\nv 3.8075 0.5219 -0.4179\nv 3.5805 0.0525 -0.2628\nv 3.7344 0.152 -0.2587\nv 3.925 0.5299 -0.3745\nv 3.689 0.062 -0.2311\nv 3.8392 0.152 -0.219\nv 4.0425 0.5383 -0.3255\nv 3.7975 0.0727 -0.1971\nv 3.943 0.152 -0.1767\nv 4.16 0.5471 -0.2706\nv 3.906 0.0846 -0.1607\nv 4.0457 0.152 -0.1328\nv 4.2775 0.5562 -0.2105\nv 4.0145 0.0975 -0.1223\nv 4.1474 0.152 -0.0881\nv 4.395 0.5657 -0.1465\nv 4.123 0.1113 -0.0824\nv 4.2481 0.152 -0.0437\nv 4.5125 0.5753 -0.0799\nv 4.2315 0.1255 -0.0414\nv 4.3478 0.152 -0.0003\nv 4.63 0.585 -0.012\nv 4.34 0.14 0\nv -0.0213 0.152 0.4817\nv 0.0896 0.152 0.4906\nv 0.0475 0.4204 0.6077\nv -0.07 0.42 0.6\nv 0 0.035 0.43\nv 0.1085 0.0311 0.4378\nv 0.2005 0.152 0.4993\nv 0.165 0.4209 0.6153\nv 0.217 0.0272 0.4455\nv 0.3116 0.152 0.5079\nv 0.2825 0.4214 0.6227\nv 0.3255 0.0235 0.4531\nv 0.4228 0.152 0.5161\nv 0.4 0.4219 0.6299\nv 0.434 0.0198 0.4603\nv 0.5342 0.152 0.5238\nv 0.5175 0.4226 0.6368\nv 0.5425 0.0164 0.4672\nv 0.6456 0.152 0.5311\nv 0.635 0.4233 0.6434\nv 0.651 0.0133 0.4737\nv 0.7571 0.152 0.5378\nv 0.7525 0.4241 0.6494\nv 0.7595 0.0105 0.4797\nv 0.8687 0.152 0.5437\nv 0.87 0.425 0.655\nv 0.868 0.008 0.485\nv 0.9803 0.152 0.5488\nv 0.9875 0.4261 0.66\nv 0.9765 0.0059 0.4896\nv 1.092 0.152 0.5532\nv 1.105 0.4273 0.6643\nv 1.085 0.0042 0.4936\nv 1.2037 0.152 0.5567\nv 1.2225 0.4287 0.668\nv 1.1935 0.0029 0.4967\nv 1.3153 0.152 0.5594\nv 1.34 0.4302 0.6709\nv 1.302 0.0019 0.4992\nv 1.427 0.152 0.5612\nv 1.4575 0.4319 0.6732\nv 1.4105 0.0011 0.5008\nv 1.5386 0.152 0.5622\nv 1.575 0.4338 0.6748\nv 1.519 0.0006 0.5017\nv 1.6502 0.152 0.5624\nv 1.6925 0.4358 0.6756\nv 1.6275 0.0002 0.5018\nv 1.7617 0.152 0.5616\nv 1.81 0.4381 0.6756\nv 1.736 0 0.5011\nv 1.8731 0.152 0.5601\nv 1.9275 0.4405 0.6748\nv 1.8445 0 0.4996\nv 1.9845 0.152 0.5575\nv 2.045 0.4431 0.6731\nv 1.953 0.0001 0.4972\nv 2.0959 0.152 0.5539\nv 2.1625 0.446 0.6704\nv 2.0615 0.0003 0.4938\nv 2.2071 0.152 0.549\nv 2.28 0.4492 0.6664\nv 2.17 0.0008 0.4892\nv 2.3182 0.152 0.5425\nv 2.3975 0.4526 0.6611\nv 2.2785 0.0015 0.4831\nv 2.4291 0.152 0.5343\nv 2.515 0.4564 0.6542\nv 2.387 0.0026 0.4755\nv 2.5399 0.152 0.5243\nv 2.6325 0.4605 0.6456\nv 2.4955 0.0041 0.4662\nv 2.6504 0.152 0.5123\nv 2.75 0.465 0.635\nv 2.604 0.006 0.455\nv 2.7607 0.152 0.4979\nv 2.8675 0.4699 0.6224\nv 2.7125 0.0084 0.4417\nv 2.8707 0.152 0.4813\nv 2.985 0.4752 0.6074\nv 2.821 0.0114 0.4264\nv 2.9804 0.152 0.4623\nv 3.1025 0.4809 0.5899\nv 2.9295 0.015 0.4091\nv 3.0896 0.152 0.4408\nv 3.22 0.487 0.5697\nv 3.038 0.0193 0.3897\nv 3.1985 0.152 0.4168\nv 3.3375 0.4933 0.5464\nv 3.1465 0.0243 0.3683\nv 3.3069 0.152 0.3904\nv 3.455 0.5 0.52\nv 3.255 0.03 0.345\nv 3.4148 0.152 0.3615\nv 3.5725 0.507 0.4901\nv 3.3635 0.0366 0.3197\nv 3.5221 0.152 0.3299\nv 3.69 0.5143 0.4562\nv 3.472 0.044 0.2923\nv 3.6286 0.152 0.2957\nv 3.8075 0.5219 0.4179\nv 3.5805 0.0525 0.2628\nv 3.7344 0.152 0.2587\nv 3.925 0.5299 0.3745\nv 3.689 0.062 0.2311\nv 3.8392 0.152 0.219\nv 4.0425 0.5383 0.3255\nv 3.7975 0.0727 0.1971\nv 3.943 0.152 0.1767\nv 4.16 0.5471 0.2706\nv 3.906 0.0846 0.1607\nv 4.0457 0.152 0.1328\nv 4.2775 0.5562 0.2105\nv 4.0145 0.0975 0.1223\nv 4.1474 0.152 0.0881\nv 4.395 0.5657 0.1465\nv 4.123 0.1113 0.0824\nv 4.2481 0.152 0.0437\nv 4.5125 0.5753 0.0799\nv 4.2315 0.1255 0.0414\nv 4.3478 0.152 0.0003\nv 4.63 0.585 0.012\nv 3.7 0.5149 0.4531\nv 3.7 0.5149 -0.4531\nv -0.0686 0.443 -0.577\nv -0.0716 0.443 -0.6229\nv -0.0714 0.397 -0.623\nv -0.0684 0.397 -0.5771\nv 0.0491 0.3974 -0.5848\nv 0.0461 0.3974 -0.6307\nv 0.0459 0.4434 -0.6306\nv 0.0489 0.4434 -0.5847\nv 0.1666 0.3979 -0.5924\nv 0.1636 0.3979 -0.6383\nv 0.1634 0.4439 -0.6382\nv 0.1664 0.4439 -0.5923\nv 0.1663 0.4439 -0.5923\nv 0.1635 0.4439 -0.6382\nv 0.1637 0.3979 -0.6383\nv 0.1665 0.3979 -0.5924\nv 0.284 0.3984 -0.5998\nv 0.2812 0.3984 -0.6457\nv 0.281 0.4444 -0.6456\nv 0.2838 0.4444 -0.5997\nv 0.281 0.4444 -0.6457\nv 0.284 0.3984 -0.5997\nv 0.4015 0.3989 -0.6069\nv 0.3987 0.3989 -0.6529\nv 0.3985 0.4449 -0.6529\nv 0.4013 0.4449 -0.6069\nv 0.4012 0.4449 -0.6069\nv 0.3988 0.3989 -0.6529\nv 0.519 0.3996 -0.6138\nv 0.5163 0.3996 -0.6598\nv 0.516 0.4456 -0.6598\nv 0.5187 0.4456 -0.6138\nv 0.5161 0.4456 -0.6598\nv 0.5189 0.3996 -0.6138\nv 0.6364 0.4003 -0.6204\nv 0.6338 0.4003 -0.6664\nv 0.6336 0.4463 -0.6664\nv 0.6362 0.4463 -0.6204\nv 0.636 0.4463 -0.6204\nv 0.6337 0.4463 -0.6664\nv 0.634 0.4003 -0.6664\nv 0.6363 0.4003 -0.6204\nv 0.7538 0.4011 -0.6264\nv 0.7515 0.4011 -0.6724\nv 0.7512 0.4471 -0.6724\nv 0.7535 0.4471 -0.6264\nv 0.7534 0.4471 -0.6264\nv 0.7516 0.4011 -0.6724\nv 0.8713 0.402 -0.632\nv 0.8691 0.402 -0.678\nv 0.8687 0.448 -0.678\nv 0.8709 0.448 -0.632\nv 0.8708 0.448 -0.632\nv 0.8688 0.448 -0.678\nv 0.8692 0.402 -0.678\nv 0.8712 0.402 -0.632\nv 0.9887 0.4031 -0.637\nv 0.9867 0.4031 -0.683\nv 0.9863 0.4491 -0.683\nv 0.9883 0.4491 -0.637\nv 0.9881 0.4491 -0.637\nv 0.9864 0.4491 -0.683\nv 0.9869 0.4031 -0.683\nv 0.9886 0.4031 -0.637\nv 1.1061 0.4043 -0.6413\nv 1.1044 0.4043 -0.6873\nv 1.1039 0.4503 -0.6873\nv 1.1056 0.4503 -0.6413\nv 1.1055 0.4503 -0.6413\nv 1.104 0.4503 -0.6873\nv 1.1045 0.4043 -0.6873\nv 1.106 0.4043 -0.6413\nv 1.2235 0.4057 -0.645\nv 1.222 0.4057 -0.691\nv 1.2215 0.4517 -0.691\nv 1.223 0.4517 -0.645\nv 1.2228 0.4517 -0.645\nv 1.2216 0.4517 -0.691\nv 1.2222 0.4057 -0.691\nv 1.2234 0.4057 -0.645\nv 1.3409 0.4072 -0.6479\nv 1.3397 0.4072 -0.6939\nv 1.3391 0.4532 -0.6939\nv 1.3403 0.4532 -0.6479\nv 1.3401 0.4532 -0.6479\nv 1.3392 0.4532 -0.6939\nv 1.3399 0.4072 -0.6939\nv 1.3408 0.4072 -0.6479\nv 1.4583 0.4089 -0.6502\nv 1.4574 0.4089 -0.6962\nv 1.4567 0.4549 -0.6962\nv 1.4576 0.4549 -0.6502\nv 1.4574 0.4549 -0.6502\nv 1.4568 0.4549 -0.6962\nv 1.4576 0.4089 -0.6962\nv 1.4582 0.4089 -0.6502\nv 1.5757 0.4108 -0.6518\nv 1.5751 0.4108 -0.6978\nv 1.5743 0.4568 -0.6978\nv 1.5749 0.4568 -0.6518\nv 1.5748 0.4568 -0.6518\nv 1.5745 0.4568 -0.6978\nv 1.5752 0.4108 -0.6978\nv 1.5755 0.4108 -0.6518\nv 1.693 0.4128 -0.6526\nv 1.6927 0.4128 -0.6986\nv 1.692 0.4588 -0.6986\nv 1.6923 0.4588 -0.6526\nv 1.692 0.4588 -0.6526\nv 1.693 0.4128 -0.6986\nv 1.8105 0.4151 -0.6526\nv 1.8105 0.4151 -0.6986\nv 1.8095 0.4611 -0.6986\nv 1.8095 0.4611 -0.6526\nv 1.8094 0.4611 -0.6526\nv 1.8097 0.4611 -0.6986\nv 1.8106 0.4151 -0.6986\nv 1.8103 0.4151 -0.6526\nv 1.9278 0.4175 -0.6518\nv 1.9281 0.4175 -0.6978\nv 1.9272 0.4635 -0.6978\nv 1.9269 0.4635 -0.6518\nv 1.9267 0.4635 -0.6518\nv 1.9273 0.4635 -0.6978\nv 1.9283 0.4175 -0.6978\nv 1.9277 0.4175 -0.6518\nv 2.0452 0.4201 -0.6501\nv 2.0458 0.4201 -0.6961\nv 2.0448 0.4661 -0.6961\nv 2.0442 0.4661 -0.6501\nv 2.0439 0.4661 -0.6501\nv 2.045 0.4661 -0.6961\nv 2.0461 0.4201 -0.6961\nv 2.045 0.4201 -0.6501\nv 2.1625 0.423 -0.6474\nv 2.1636 0.423 -0.6934\nv 2.1625 0.469 -0.6934\nv 2.1614 0.469 -0.6474\nv 2.1611 0.469 -0.6474\nv 2.1627 0.469 -0.6934\nv 2.1639 0.423 -0.6934\nv 2.1623 0.423 -0.6474\nv 2.2798 0.4262 -0.6434\nv 2.2814 0.4262 -0.6894\nv 2.2802 0.4722 -0.6894\nv 2.2786 0.4722 -0.6434\nv 2.2783 0.4722 -0.6435\nv 2.2804 0.4722 -0.6894\nv 2.2817 0.4262 -0.6893\nv 2.2796 0.4262 -0.6434\nv 2.3971 0.4296 -0.6381\nv 2.3992 0.4296 -0.684\nv 2.3979 0.4756 -0.6841\nv 2.3958 0.4756 -0.6382\nv 2.3954 0.4756 -0.6382\nv 2.3981 0.4756 -0.6841\nv 2.3996 0.4296 -0.684\nv 2.3969 0.4296 -0.6381\nv 2.5144 0.4334 -0.6312\nv 2.5171 0.4334 -0.6771\nv 2.5156 0.4794 -0.6772\nv 2.5129 0.4794 -0.6313\nv 2.5125 0.4794 -0.6313\nv 2.5159 0.4794 -0.6772\nv 2.5175 0.4334 -0.6771\nv 2.5141 0.4334 -0.6312\nv 2.6316 0.4375 -0.6226\nv 2.635 0.4375 -0.6685\nv 2.6334 0.4835 -0.6686\nv 2.63 0.4835 -0.6227\nv 2.6296 0.4835 -0.6228\nv 2.6337 0.4835 -0.6686\nv 2.6354 0.4375 -0.6684\nv 2.6313 0.4375 -0.6226\nv 2.7488 0.442 -0.612\nv 2.7529 0.442 -0.6578\nv 2.7512 0.488 -0.658\nv 2.7471 0.488 -0.6122\nv 2.7466 0.488 -0.6122\nv 2.7515 0.488 -0.658\nv 2.7534 0.442 -0.6578\nv 2.7485 0.442 -0.612\nv 2.866 0.4469 -0.5994\nv 2.8709 0.4469 -0.6452\nv 2.869 0.4929 -0.6454\nv 2.8641 0.4929 -0.5996\nv 2.8636 0.4929 -0.5997\nv 2.8694 0.4929 -0.6453\nv 2.8714 0.4469 -0.6451\nv 2.8656 0.4469 -0.5995\nv 2.9831 0.4522 -0.5845\nv 2.9889 0.4522 -0.6301\nv 2.9869 0.4982 -0.6303\nv 2.9811 0.4982 -0.5847\nv 2.9805 0.4982 -0.5848\nv 2.9873 0.4982 -0.6303\nv 2.9895 0.4522 -0.63\nv 2.9827 0.4522 -0.5845\nv 3.1002 0.4579 -0.567\nv 3.107 0.4579 -0.6125\nv 3.1048 0.5039 -0.6128\nv 3.098 0.5039 -0.5673\nv 3.0974 0.5039 -0.5674\nv 3.1052 0.5039 -0.6128\nv 3.1076 0.4579 -0.6124\nv 3.0998 0.4579 -0.567\nv 3.2173 0.464 -0.5468\nv 3.2251 0.464 -0.5922\nv 3.2227 0.51 -0.5926\nv 3.2149 0.51 -0.5472\nv 3.2143 0.51 -0.5474\nv 3.2233 0.51 -0.5925\nv 3.2257 0.464 -0.592\nv 3.2167 0.464 -0.5469\nv 3.3342 0.4703 -0.5236\nv 3.3432 0.4703 -0.5687\nv 3.3408 0.5163 -0.5692\nv 3.3318 0.5163 -0.5241\nv 3.3312 0.5163 -0.5242\nv 3.3413 0.5163 -0.5691\nv 3.3438 0.4703 -0.5686\nv 3.3337 0.4703 -0.5237\nv 3.4512 0.477 -0.4973\nv 3.4613 0.477 -0.5422\nv 3.4588 0.523 -0.5427\nv 3.4487 0.523 -0.4978\nv 3.448 0.523 -0.498\nv 3.4594 0.523 -0.5426\nv 3.462 0.477 -0.542\nv 3.4506 0.477 -0.4974\nv 3.5681 0.484 -0.4675\nv 3.5795 0.484 -0.5121\nv 3.5769 0.53 -0.5127\nv 3.5655 0.53 -0.4681\nv 3.5648 0.53 -0.4684\nv 3.5776 0.53 -0.5126\nv 3.5802 0.484 -0.5118\nv 3.5674 0.484 -0.4676\nv 3.6849 0.4913 -0.4337\nv 3.6977 0.4913 -0.4779\nv 3.6951 0.5373 -0.4787\nv 3.6823 0.5373 -0.4345\nv 3.6815 0.5373 -0.4348\nv 3.6958 0.5373 -0.4785\nv 3.6985 0.4913 -0.4776\nv 3.6842 0.4913 -0.4339\nv 3.8017 0.4989 -0.3956\nv 3.816 0.4989 -0.4393\nv 3.8133 0.5449 -0.4402\nv 3.799 0.5449 -0.3965\nv 3.7982 0.5449 -0.3968\nv 3.8141 0.5449 -0.44\nv 3.8168 0.4989 -0.439\nv 3.8009 0.4989 -0.3958\nv 3.9184 0.5069 -0.3524\nv 3.9343 0.5069 -0.3956\nv 3.9316 0.5529 -0.3966\nv 3.9157 0.5529 -0.3534\nv 3.9147 0.5529 -0.3539\nv 3.9325 0.5529 -0.3963\nv 3.9353 0.5069 -0.3951\nv 3.9175 0.5069 -0.3527\nv 4.035 0.5153 -0.3037\nv 4.0528 0.5153 -0.3461\nv 4.05 0.5613 -0.3473\nv 4.0322 0.5613 -0.3049\nv 4.0314 0.5612 -0.3053\nv 4.0508 0.5612 -0.347\nv 4.0536 0.5154 -0.3457\nv 4.0342 0.5154 -0.304\nv 4.1517 0.5242 -0.2491\nv 4.1711 0.5242 -0.2908\nv 4.1683 0.57 -0.2921\nv 4.1489 0.57 -0.2504\nv 4.1481 0.57 -0.2508\nv 4.1691 0.57 -0.2918\nv 4.1719 0.5242 -0.2904\nv 4.1509 0.5242 -0.2494\nv 4.2684 0.5333 -0.1893\nv 4.2894 0.5333 -0.2303\nv 4.2866 0.5791 -0.2317\nv 4.2656 0.5791 -0.1907\nv 4.2651 0.5791 -0.1911\nv 4.2871 0.5791 -0.2315\nv 4.2899 0.5333 -0.2299\nv 4.2679 0.5333 -0.1895\nv 4.3854 0.5428 -0.1255\nv 4.4074 0.5428 -0.1659\nv 4.4046 0.5886 -0.1675\nv 4.3826 0.5886 -0.1271\nv 4.3822 0.5886 -0.1273\nv 4.4049 0.5886 -0.1673\nv 4.4078 0.5428 -0.1657\nv 4.3851 0.5428 -0.1257\nv 4.5026 0.5524 -0.0591\nv 4.5253 0.5524 -0.0991\nv 4.5224 0.5982 -0.1007\nv 4.4997 0.5982 -0.0607\nv 4.4996 0.5982 -0.0608\nv 4.5226 0.5982 -0.1006\nv 4.5254 0.5524 -0.099\nv 4.5024 0.5524 -0.0592\nv 4.6199 0.5621 0.0087\nv 4.6429 0.5621 -0.0311\nv 4.6401 0.6079 -0.0327\nv 4.6171 0.6079 0.0071\nv -0.0716 0.443 0.6229\nv -0.0686 0.443 0.577\nv -0.0684 0.397 0.5771\nv -0.0714 0.397 0.623\nv 0.0461 0.3974 0.6307\nv 0.0491 0.3974 0.5848\nv 0.0489 0.4434 0.5847\nv 0.0459 0.4434 0.6306\nv 0.1636 0.3979 0.6383\nv 0.1666 0.3979 0.5924\nv 0.1664 0.4439 0.5923\nv 0.1634 0.4439 0.6382\nv 0.1635 0.4439 0.6382\nv 0.1663 0.4439 0.5923\nv 0.1665 0.3979 0.5924\nv 0.1637 0.3979 0.6383\nv 0.2812 0.3984 0.6457\nv 0.284 0.3984 0.5998\nv 0.2838 0.4444 0.5997\nv 0.281 0.4444 0.6456\nv 0.281 0.4444 0.6457\nv 0.284 0.3984 0.5997\nv 0.3987 0.3989 0.6529\nv 0.4015 0.3989 0.6069\nv 0.4013 0.4449 0.6069\nv 0.3985 0.4449 0.6529\nv 0.4012 0.4449 0.6069\nv 0.3988 0.3989 0.6529\nv 0.5163 0.3996 0.6598\nv 0.519 0.3996 0.6138\nv 0.5187 0.4456 0.6138\nv 0.516 0.4456 0.6598\nv 0.5161 0.4456 0.6598\nv 0.5189 0.3996 0.6138\nv 0.6338 0.4003 0.6664\nv 0.6364 0.4003 0.6204\nv 0.6362 0.4463 0.6204\nv 0.6336 0.4463 0.6664\nv 0.6337 0.4463 0.6664\nv 0.636 0.4463 0.6204\nv 0.6363 0.4003 0.6204\nv 0.634 0.4003 0.6664\nv 0.7515 0.4011 0.6724\nv 0.7538 0.4011 0.6264\nv 0.7535 0.4471 0.6264\nv 0.7512 0.4471 0.6724\nv 0.7534 0.4471 0.6264\nv 0.7516 0.4011 0.6724\nv 0.8691 0.402 0.678\nv 0.8713 0.402 0.632\nv 0.8709 0.448 0.632\nv 0.8687 0.448 0.678\nv 0.8688 0.448 0.678\nv 0.8708 0.448 0.632\nv 0.8712 0.402 0.632\nv 0.8692 0.402 0.678\nv 0.9867 0.4031 0.683\nv 0.9887 0.4031 0.637\nv 0.9883 0.4491 0.637\nv 0.9863 0.4491 0.683\nv 0.9864 0.4491 0.683\nv 0.9881 0.4491 0.637\nv 0.9886 0.4031 0.637\nv 0.9869 0.4031 0.683\nv 1.1044 0.4043 0.6873\nv 1.1061 0.4043 0.6413\nv 1.1056 0.4503 0.6413\nv 1.1039 0.4503 0.6873\nv 1.104 0.4503 0.6873\nv 1.1055 0.4503 0.6413\nv 1.106 0.4043 0.6413\nv 1.1045 0.4043 0.6873\nv 1.222 0.4057 0.691\nv 1.2235 0.4057 0.645\nv 1.223 0.4517 0.645\nv 1.2215 0.4517 0.691\nv 1.2216 0.4517 0.691\nv 1.2228 0.4517 0.645\nv 1.2234 0.4057 0.645\nv 1.2222 0.4057 0.691\nv 1.3397 0.4072 0.6939\nv 1.3409 0.4072 0.6479\nv 1.3403 0.4532 0.6479\nv 1.3391 0.4532 0.6939\nv 1.3392 0.4532 0.6939\nv 1.3401 0.4532 0.6479\nv 1.3408 0.4072 0.6479\nv 1.3399 0.4072 0.6939\nv 1.4574 0.4089 0.6962\nv 1.4583 0.4089 0.6502\nv 1.4576 0.4549 0.6502\nv 1.4567 0.4549 0.6962\nv 1.4568 0.4549 0.6962\nv 1.4574 0.4549 0.6502\nv 1.4582 0.4089 0.6502\nv 1.4576 0.4089 0.6962\nv 1.5751 0.4108 0.6978\nv 1.5757 0.4108 0.6518\nv 1.5749 0.4568 0.6518\nv 1.5743 0.4568 0.6978\nv 1.5745 0.4568 0.6978\nv 1.5748 0.4568 0.6518\nv 1.5755 0.4108 0.6518\nv 1.5752 0.4108 0.6978\nv 1.6927 0.4128 0.6986\nv 1.693 0.4128 0.6526\nv 1.6923 0.4588 0.6526\nv 1.692 0.4588 0.6986\nv 1.692 0.4588 0.6526\nv 1.693 0.4128 0.6986\nv 1.8105 0.4151 0.6986\nv 1.8105 0.4151 0.6526\nv 1.8095 0.4611 0.6526\nv 1.8095 0.4611 0.6986\nv 1.8097 0.4611 0.6986\nv 1.8094 0.4611 0.6526\nv 1.8103 0.4151 0.6526\nv 1.8106 0.4151 0.6986\nv 1.9281 0.4175 0.6978\nv 1.9278 0.4175 0.6518\nv 1.9269 0.4635 0.6518\nv 1.9272 0.4635 0.6978\nv 1.9273 0.4635 0.6978\nv 1.9267 0.4635 0.6518\nv 1.9277 0.4175 0.6518\nv 1.9283 0.4175 0.6978\nv 2.0458 0.4201 0.6961\nv 2.0452 0.4201 0.6501\nv 2.0442 0.4661 0.6501\nv 2.0448 0.4661 0.6961\nv 2.045 0.4661 0.6961\nv 2.0439 0.4661 0.6501\nv 2.045 0.4201 0.6501\nv 2.0461 0.4201 0.6961\nv 2.1636 0.423 0.6934\nv 2.1625 0.423 0.6474\nv 2.1614 0.469 0.6474\nv 2.1625 0.469 0.6934\nv 2.1627 0.469 0.6934\nv 2.1611 0.469 0.6474\nv 2.1623 0.423 0.6474\nv 2.1639 0.423 0.6934\nv 2.2814 0.4262 0.6894\nv 2.2798 0.4262 0.6434\nv 2.2786 0.4722 0.6434\nv 2.2802 0.4722 0.6894\nv 2.2804 0.4722 0.6894\nv 2.2783 0.4722 0.6435\nv 2.2796 0.4262 0.6434\nv 2.2817 0.4262 0.6893\nv 2.3992 0.4296 0.684\nv 2.3971 0.4296 0.6381\nv 2.3958 0.4756 0.6382\nv 2.3979 0.4756 0.6841\nv 2.3981 0.4756 0.6841\nv 2.3954 0.4756 0.6382\nv 2.3969 0.4296 0.6381\nv 2.3996 0.4296 0.684\nv 2.5171 0.4334 0.6771\nv 2.5144 0.4334 0.6312\nv 2.5129 0.4794 0.6313\nv 2.5156 0.4794 0.6772\nv 2.5159 0.4794 0.6772\nv 2.5125 0.4794 0.6313\nv 2.5141 0.4334 0.6312\nv 2.5175 0.4334 0.6771\nv 2.635 0.4375 0.6685\nv 2.6316 0.4375 0.6226\nv 2.63 0.4835 0.6227\nv 2.6334 0.4835 0.6686\nv 2.6337 0.4835 0.6686\nv 2.6296 0.4835 0.6228\nv 2.6313 0.4375 0.6226\nv 2.6354 0.4375 0.6684\nv 2.7529 0.442 0.6578\nv 2.7488 0.442 0.612\nv 2.7471 0.488 0.6122\nv 2.7512 0.488 0.658\nv 2.7515 0.488 0.658\nv 2.7466 0.488 0.6122\nv 2.7485 0.442 0.612\nv 2.7534 0.442 0.6578\nv 2.8709 0.4469 0.6452\nv 2.866 0.4469 0.5994\nv 2.8641 0.4929 0.5996\nv 2.869 0.4929 0.6454\nv 2.8694 0.4929 0.6453\nv 2.8636 0.4929 0.5997\nv 2.8656 0.4469 0.5995\nv 2.8714 0.4469 0.6451\nv 2.9889 0.4522 0.6301\nv 2.9831 0.4522 0.5845\nv 2.9811 0.4982 0.5847\nv 2.9869 0.4982 0.6303\nv 2.9873 0.4982 0.6303\nv 2.9805 0.4982 0.5848\nv 2.9827 0.4522 0.5845\nv 2.9895 0.4522 0.63\nv 3.107 0.4579 0.6125\nv 3.1002 0.4579 0.567\nv 3.098 0.5039 0.5673\nv 3.1048 0.5039 0.6128\nv 3.1052 0.5039 0.6128\nv 3.0974 0.5039 0.5674\nv 3.0998 0.4579 0.567\nv 3.1076 0.4579 0.6124\nv 3.2251 0.464 0.5922\nv 3.2173 0.464 0.5468\nv 3.2149 0.51 0.5472\nv 3.2227 0.51 0.5926\nv 3.2233 0.51 0.5925\nv 3.2143 0.51 0.5474\nv 3.2167 0.464 0.5469\nv 3.2257 0.464 0.592\nv 3.3432 0.4703 0.5687\nv 3.3342 0.4703 0.5236\nv 3.3318 0.5163 0.5241\nv 3.3408 0.5163 0.5692\nv 3.3413 0.5163 0.5691\nv 3.3312 0.5163 0.5242\nv 3.3337 0.4703 0.5237\nv 3.3438 0.4703 0.5686\nv 3.4613 0.477 0.5422\nv 3.4512 0.477 0.4973\nv 3.4487 0.523 0.4978\nv 3.4588 0.523 0.5427\nv 3.4594 0.523 0.5426\nv 3.448 0.523 0.498\nv 3.4506 0.477 0.4974\nv 3.462 0.477 0.542\nv 3.5795 0.484 0.5121\nv 3.5681 0.484 0.4675\nv 3.5655 0.53 0.4681\nv 3.5769 0.53 0.5127\nv 3.5776 0.53 0.5126\nv 3.5648 0.53 0.4684\nv 3.5674 0.484 0.4676\nv 3.5802 0.484 0.5118\nv 3.6977 0.4913 0.4779\nv 3.6849 0.4913 0.4337\nv 3.6823 0.5373 0.4345\nv 3.6951 0.5373 0.4787\nv 3.6958 0.5373 0.4785\nv 3.6815 0.5373 0.4348\nv 3.6842 0.4913 0.4339\nv 3.6985 0.4913 0.4776\nv 3.816 0.4989 0.4393\nv 3.8017 0.4989 0.3956\nv 3.799 0.5449 0.3965\nv 3.8133 0.5449 0.4402\nv 3.8141 0.5449 0.44\nv 3.7982 0.5449 0.3968\nv 3.8009 0.4989 0.3958\nv 3.8168 0.4989 0.439\nv 3.9343 0.5069 0.3956\nv 3.9184 0.5069 0.3524\nv 3.9157 0.5529 0.3534\nv 3.9316 0.5529 0.3966\nv 3.9325 0.5529 0.3963\nv 3.9147 0.5529 0.3539\nv 3.9175 0.5069 0.3527\nv 3.9353 0.5069 0.3951\nv 4.0528 0.5153 0.3461\nv 4.035 0.5153 0.3037\nv 4.0322 0.5613 0.3049\nv 4.05 0.5613 0.3473\nv 4.0508 0.5612 0.347\nv 4.0314 0.5612 0.3053\nv 4.0342 0.5154 0.304\nv 4.0536 0.5154 0.3457\nv 4.1711 0.5242 0.2908\nv 4.1517 0.5242 0.2491\nv 4.1489 0.57 0.2504\nv 4.1683 0.57 0.2921\nv 4.1691 0.57 0.2918\nv 4.1481 0.57 0.2508\nv 4.1509 0.5242 0.2494\nv 4.1719 0.5242 0.2904\nv 4.2894 0.5333 0.2303\nv 4.2684 0.5333 0.1893\nv 4.2656 0.5791 0.1907\nv 4.2866 0.5791 0.2317\nv 4.2871 0.5791 0.2315\nv 4.2651 0.5791 0.1911\nv 4.2679 0.5333 0.1895\nv 4.2899 0.5333 0.2299\nv 4.4074 0.5428 0.1659\nv 4.3854 0.5428 0.1255\nv 4.3826 0.5886 0.1271\nv 4.4046 0.5886 0.1675\nv 4.4049 0.5886 0.1673\nv 4.3822 0.5886 0.1273\nv 4.3851 0.5428 0.1257\nv 4.4078 0.5428 0.1657\nv 4.5253 0.5524 0.0991\nv 4.5026 0.5524 0.0591\nv 4.4997 0.5982 0.0607\nv 4.5224 0.5982 0.1007\nv 4.5226 0.5982 0.1006\nv 4.4996 0.5982 0.0608\nv 4.5024 0.5524 0.0592\nv 4.5254 0.5524 0.099\nv 4.6429 0.5621 0.0311\nv 4.6199 0.5621 -0.0087\nv 4.6171 0.6079 -0.0071\nv 4.6401 0.6079 0.0327\nv 0 0.035 0.4085\nv 0.1085 0.0311 0.4159\nv 0.1085 0.0311 -0.4159\nv 0 0.035 -0.4085\nv 0.217 0.0272 0.4232\nv 0.217 0.0272 -0.4232\nv 0.3255 0.0235 0.4304\nv 0.3255 0.0235 -0.4304\nv 0.434 0.0198 0.4373\nv 0.434 0.0198 -0.4373\nv 0.5425 0.0164 0.4438\nv 0.5425 0.0164 -0.4438\nv 0.651 0.0133 0.45\nv 0.651 0.0133 -0.45\nv 0.7595 0.0105 0.4557\nv 0.7595 0.0105 -0.4557\nv 0.868 0.008 0.4607\nv 0.868 0.008 -0.4607\nv 0.9765 0.0059 0.4651\nv 0.9765 0.0059 -0.4651\nv 1.085 0.0042 0.4689\nv 1.085 0.0042 -0.4689\nv 1.1935 0.0029 0.4719\nv 1.1935 0.0029 -0.4719\nv 1.302 0.0019 0.4742\nv 1.302 0.0019 -0.4742\nv 1.4105 0.0011 0.4758\nv 1.4105 0.0011 -0.4758\nv 1.519 0.0006 0.4766\nv 1.519 0.0006 -0.4766\nv 1.6275 0.0002 0.4767\nv 1.6275 0.0002 -0.4767\nv 1.736 0 0.476\nv 1.736 0 -0.476\nv 1.8445 0 0.4746\nv 1.8445 0 -0.4746\nv 1.953 0.0001 0.4723\nv 1.953 0.0001 -0.4723\nv 2.0615 0.0003 0.4691\nv 2.0615 0.0003 -0.4691\nv 2.17 0.0008 0.4647\nv 2.17 0.0008 -0.4647\nv 2.2785 0.0015 0.4589\nv 2.2785 0.0015 -0.4589\nv 2.387 0.0026 0.4517\nv 2.387 0.0026 -0.4517\nv 2.4955 0.0041 0.4429\nv 2.4955 0.0041 -0.4429\nv 2.604 0.006 0.4323\nv 2.604 0.006 -0.4323\nv 2.7125 0.0084 0.4196\nv 2.7125 0.0084 -0.4196\nv 2.821 0.0114 0.4051\nv 2.821 0.0114 -0.4051\nv 2.9295 0.015 0.3886\nv 2.9295 0.015 -0.3886\nv 3.038 0.0193 0.3702\nv 3.038 0.0193 -0.3702\nv 3.1465 0.0243 0.3499\nv 3.1465 0.0243 -0.3499\nv 3.255 0.03 0.3277\nv 3.255 0.03 -0.3277\nv 3.3635 0.0366 0.3037\nv 3.3635 0.0366 -0.3037\nv 3.472 0.044 0.2777\nv 3.472 0.044 -0.2777\nv 3.5805 0.0525 0.2497\nv 3.5805 0.0525 -0.2497\nv 3.689 0.062 0.2195\nv 3.689 0.062 -0.2195\nv 3.7975 0.0727 0.1872\nv 3.7975 0.0727 -0.1872\nv 3.906 0.0846 0.1527\nv 3.906 0.0846 -0.1527\nv 4.0145 0.0975 0.1162\nv 4.0145 0.0975 -0.1162\nv 4.123 0.1113 0.0783\nv 4.123 0.1113 -0.0783\nv 4.2315 0.1255 0.0393\nv 4.2315 0.1255 -0.0393\nv 0.02 0.02 0.4889\nv 0.02 0.02 -0.4889\nv 0.02 0.309 -0.5556\nv 0.02 0.309 0.5556\nv 0.6 0.02 0.5225\nv 0.6 0.02 -0.5225\nv 0.6 0.309 -0.5937\nv 0.6 0.309 0.5937\nv 1.6 0.02 0.5298\nv 1.6 0.02 -0.5298\nv 1.6 0.259 -0.602\nv 1.6 0.259 0.602\nv 1.9 0.02 0.5271\nv 1.9 0.02 -0.5271\nv 1.9 0.259 -0.599\nv 1.9 0.259 0.599\nv 2.85 0.02 0.4638\nv 2.85 0.02 -0.4638\nv 2.85 0.259 -0.527\nv 2.85 0.259 0.527\nv 3.15 0.02 0.4162\nv 3.15 0.02 -0.4162\nv 3.15 0.259 -0.473\nv 3.15 0.259 0.473\nv 3.7 0.0631 0.2278\nv 3.7 0.0631 -0.2278\nv 1 0.447 -0.695\nv 1.28 0.447 -0.695\nv 1.28 0.447 -1.075\nv 1 0.447 -1.075\nv 1 0.202 -1.075\nv 1.28 0.202 -1.075\nv 1 0.202 -0.695\nv 1.28 0.202 -0.695\nv 1.295 0.447 -0.695\nv 1.575 0.447 -0.695\nv 1.575 0.447 -1.075\nv 1.295 0.447 -1.075\nv 1.295 0.202 -1.075\nv 1.575 0.202 -1.075\nv 1.295 0.202 -0.695\nv 1.575 0.202 -0.695\nv 1 0.447 0.695\nv 1.28 0.447 0.695\nv 1.28 0.447 1.075\nv 1 0.447 1.075\nv 1 0.202 1.075\nv 1.28 0.202 1.075\nv 1 0.202 0.695\nv 1.28 0.202 0.695\nv 1.295 0.447 0.695\nv 1.575 0.447 0.695\nv 1.575 0.447 1.075\nv 1.295 0.447 1.075\nv 1.295 0.202 1.075\nv 1.575 0.202 1.075\nv 1.295 0.202 0.695\nv 1.575 0.202 0.695\nv 2.38 0.447 -0.682\nv 2.66 0.447 -0.682\nv 2.66 0.447 -1.062\nv 2.38 0.447 -1.062\nv 2.38 0.202 -1.062\nv 2.66 0.202 -1.062\nv 2.38 0.202 -0.682\nv 2.66 0.202 -0.682\nv 2.675 0.447 -0.682\nv 2.955 0.447 -0.682\nv 2.955 0.447 -1.062\nv 2.675 0.447 -1.062\nv 2.675 0.202 -1.062\nv 2.955 0.202 -1.062\nv 2.675 0.202 -0.682\nv 2.955 0.202 -0.682\nv 2.38 0.447 0.682\nv 2.66 0.447 0.682\nv 2.66 0.447 1.062\nv 2.38 0.447 1.062\nv 2.38 0.202 1.062\nv 2.66 0.202 1.062\nv 2.38 0.202 0.682\nv 2.66 0.202 0.682\nv 2.675 0.447 0.682\nv 2.955 0.447 0.682\nv 2.955 0.447 1.062\nv 2.675 0.447 1.062\nv 2.675 0.202 1.062\nv 2.955 0.202 1.062\nv 2.675 0.202 0.682\nv 2.955 0.202 0.682\nv -0.27 0.43 0.095\nv -0.27 0.43 -0.095\nv -0.27 0.69 -0.095\nv -0.27 0.69 0.095\nv -0.06 0.43 0.095\nv -0.06 0.43 -0.095\nv -0.06 0.69 -0.095\nv -0.06 0.69 0.095\nv -0.215 0.152 0.04\nv -0.215 0.152 -0.04\nv -0.215 0.43 -0.04\nv -0.215 0.43 0.04\nv -0.13 0.152 0.04\nv -0.13 0.152 -0.04\nv -0.13 0.43 -0.04\nv -0.13 0.43 0.04\nv 0.114 0.4291 -0.6147\nv 0.146 0.4291 -0.6147\nv 0.146 0.4124 -0.5874\nv 0.114 0.4124 -0.5874\nv 0.114 1.4017 0.0137\nv 0.146 1.4017 0.0137\nv 0.146 1.4183 -0.0137\nv 0.114 1.4183 -0.0137\nv 0.146 0.4291 0.6147\nv 0.114 0.4291 0.6147\nv 0.114 0.4124 0.5874\nv 0.146 0.4124 0.5874\nv 0.146 1.4017 -0.0137\nv 0.114 1.4017 -0.0137\nv 0.114 1.4183 0.0137\nv 0.146 1.4183 0.0137\nv 3.164 0.4933 -0.5782\nv 3.196 0.4933 -0.5782\nv 3.196 0.4766 -0.5509\nv 3.164 0.4766 -0.5509\nv 3.164 1.4017 0.0137\nv 3.196 1.4017 0.0137\nv 3.196 1.4183 -0.0137\nv 3.164 1.4183 -0.0137\nv 3.196 0.4933 0.5782\nv 3.164 0.4933 0.5782\nv 3.164 0.4766 0.5509\nv 3.196 0.4766 0.5509\nv 3.196 1.4017 -0.0137\nv 3.164 1.4017 -0.0137\nv 3.164 1.4183 0.0137\nv 3.196 1.4183 0.0137\nv 0.06 1.435 0.03\nv 0.06 1.435 -0.03\nv 0.06 1.375 -0.03\nv 0.06 1.375 0.03\nv 3.26 1.375 0.03\nv 3.26 1.375 -0.03\nv 3.26 1.435 -0.03\nv 3.26 1.435 0.03\nv 0.02 1 0.76\nv 0.685 1 0.76\nv 0.6774 1.1692 0.608\nv 0.02 1.1692 0.608\nv 0.6698 1.3008 0.456\nv 0.02 1.3008 0.456\nv 0.6622 1.3948 0.304\nv 0.02 1.3948 0.304\nv 0.6546 1.4512 0.152\nv 0.02 1.4512 0.152\nv 0.647 1.47 0\nv 0.02 1.47 0\nv 0.6394 1.4512 -0.152\nv 0.02 1.4512 -0.152\nv 0.6318 1.3948 -0.304\nv 0.02 1.3948 -0.304\nv 0.6242 1.3008 -0.456\nv 0.02 1.3008 -0.456\nv 0.6166 1.1692 -0.608\nv 0.02 1.1692 -0.608\nv 0.609 1 -0.76\nv 0.02 1 -0.76\nv 1.35 1 0.76\nv 2.015 1 0.76\nv 1.9922 1.1692 0.608\nv 1.3348 1.1692 0.608\nv 1.9694 1.3008 0.456\nv 1.3196 1.3008 0.456\nv 1.9466 1.3948 0.304\nv 1.3044 1.3948 0.304\nv 1.9238 1.4512 0.152\nv 1.2892 1.4512 0.152\nv 1.901 1.47 0\nv 1.274 1.47 0\nv 1.8782 1.4512 -0.152\nv 1.2588 1.4512 -0.152\nv 1.8554 1.3948 -0.304\nv 1.2436 1.3948 -0.304\nv 1.8326 1.3008 -0.456\nv 1.2284 1.3008 -0.456\nv 1.8098 1.1692 -0.608\nv 1.2132 1.1692 -0.608\nv 1.787 1 -0.76\nv 1.198 1 -0.76\nv 2.715 1 0.76\nv 3.52 1 0.76\nv 3.48 1.1692 0.608\nv 2.6842 1.1692 0.608\nv 3.44 1.3008 0.456\nv 2.6534 1.3008 0.456\nv 3.4 1.3948 0.304\nv 2.6226 1.3948 0.304\nv 3.36 1.4512 0.152\nv 2.5918 1.4512 0.152\nv 3.32 1.47 0\nv 2.561 1.47 0\nv 3.28 1.4512 -0.152\nv 2.5302 1.4512 -0.152\nv 3.24 1.3948 -0.304\nv 2.4994 1.3948 -0.304\nv 3.2 1.3008 -0.456\nv 2.4686 1.3008 -0.456\nv 3.16 1.1692 -0.608\nv 2.4378 1.1692 -0.608\nv 3.12 1 -0.76\nv 2.407 1 -0.76\nv 0.032 1.008 0.7689\nv 0.008 1.008 0.7689\nv 0.008 0.992 0.7511\nv 0.032 0.992 0.7511\nv 0.032 1.1612 0.5991\nv 0.008 1.1612 0.5991\nv 0.008 1.1772 0.6169\nv 0.032 1.1772 0.6169\nv 0.032 1.1783 0.6159\nv 0.008 1.1783 0.6159\nv 0.008 1.1601 0.6001\nv 0.032 1.1601 0.6001\nv 0.032 1.2917 0.4481\nv 0.008 1.2917 0.4481\nv 0.008 1.3099 0.4639\nv 0.032 1.3099 0.4639\nv 0.032 1.311 0.4623\nv 0.008 1.311 0.4623\nv 0.008 1.2906 0.4497\nv 0.032 1.2906 0.4497\nv 0.032 1.3846 0.2977\nv 0.008 1.3846 0.2977\nv 0.008 1.405 0.3103\nv 0.032 1.405 0.3103\nv 0.032 1.4061 0.3082\nv 0.008 1.4061 0.3082\nv 0.008 1.3835 0.2998\nv 0.032 1.3835 0.2998\nv 0.032 1.4399 0.1478\nv 0.008 1.4399 0.1478\nv 0.008 1.4625 0.1562\nv 0.032 1.4625 0.1562\nv 0.032 1.4631 0.1535\nv 0.008 1.4631 0.1535\nv 0.008 1.4393 0.1505\nv 0.032 1.4393 0.1505\nv 0.032 1.4581 -0.0015\nv 0.008 1.4581 -0.0015\nv 0.008 1.4819 0.0015\nv 0.032 1.4819 0.0015\nv 0.032 1.4819 -0.0015\nv 0.008 1.4819 -0.0015\nv 0.008 1.4581 0.0015\nv 0.032 1.4581 0.0015\nv 0.032 1.4393 -0.1505\nv 0.008 1.4393 -0.1505\nv 0.008 1.4631 -0.1535\nv 0.032 1.4631 -0.1535\nv 0.032 1.4625 -0.1562\nv 0.008 1.4625 -0.1562\nv 0.008 1.4399 -0.1478\nv 0.032 1.4399 -0.1478\nv 0.032 1.3835 -0.2998\nv 0.008 1.3835 -0.2998\nv 0.008 1.4061 -0.3082\nv 0.032 1.4061 -0.3082\nv 0.032 1.405 -0.3103\nv 0.008 1.405 -0.3103\nv 0.008 1.3846 -0.2977\nv 0.032 1.3846 -0.2977\nv 0.032 1.2906 -0.4497\nv 0.008 1.2906 -0.4497\nv 0.008 1.311 -0.4623\nv 0.032 1.311 -0.4623\nv 0.032 1.3099 -0.4639\nv 0.008 1.3099 -0.4639\nv 0.008 1.2917 -0.4481\nv 0.032 1.2917 -0.4481\nv 0.032 1.1601 -0.6001\nv 0.008 1.1601 -0.6001\nv 0.008 1.1783 -0.6159\nv 0.032 1.1783 -0.6159\nv 0.032 1.1772 -0.6169\nv 0.008 1.1772 -0.6169\nv 0.008 1.1612 -0.5991\nv 0.032 1.1612 -0.5991\nv 0.032 0.992 -0.7511\nv 0.008 0.992 -0.7511\nv 0.008 1.008 -0.7689\nv 0.032 1.008 -0.7689\nv 0.6974 1.008 0.7683\nv 0.6735 1.008 0.7695\nv 0.6726 0.992 0.7517\nv 0.6965 0.992 0.7505\nv 0.6889 1.1612 0.5985\nv 0.665 1.1612 0.5997\nv 0.6659 1.1772 0.6175\nv 0.6898 1.1772 0.6163\nv 0.6898 1.1783 0.6152\nv 0.6658 1.1783 0.6164\nv 0.665 1.1601 0.6008\nv 0.689 1.1601 0.5996\nv 0.6814 1.2917 0.4476\nv 0.6574 1.2917 0.4488\nv 0.6582 1.3099 0.4644\nv 0.6822 1.3099 0.4632\nv 0.6821 1.311 0.4617\nv 0.6581 1.311 0.4629\nv 0.6575 1.2906 0.4503\nv 0.6815 1.2906 0.4491\nv 0.6739 1.3846 0.2971\nv 0.6499 1.3846 0.2983\nv 0.6505 1.405 0.3109\nv 0.6745 1.405 0.3097\nv 0.6744 1.4061 0.3076\nv 0.6504 1.4061 0.3088\nv 0.65 1.3835 0.3004\nv 0.674 1.3835 0.2992\nv 0.6664 1.4399 0.1472\nv 0.6424 1.4399 0.1484\nv 0.6428 1.4625 0.1568\nv 0.6668 1.4625 0.1556\nv 0.6667 1.4631 0.1529\nv 0.6427 1.4631 0.1541\nv 0.6425 1.4393 0.1511\nv 0.6665 1.4393 0.1499\nv 0.6589 1.4581 -0.0021\nv 0.6349 1.4581 -0.0009\nv 0.6351 1.4819 0.0021\nv 0.6591 1.4819 0.0009\nv 0.6589 1.4819 -0.0021\nv 0.6349 1.4819 -0.0009\nv 0.6351 1.4581 0.0021\nv 0.6591 1.4581 0.0009\nv 0.6515 1.4393 -0.1511\nv 0.6275 1.4393 -0.1499\nv 0.6273 1.4631 -0.1529\nv 0.6513 1.4631 -0.1541\nv 0.6512 1.4625 -0.1568\nv 0.6272 1.4625 -0.1556\nv 0.6276 1.4399 -0.1472\nv 0.6516 1.4399 -0.1484\nv 0.644 1.3835 -0.3004\nv 0.62 1.3835 -0.2992\nv 0.6196 1.4061 -0.3076\nv 0.6436 1.4061 -0.3088\nv 0.6435 1.405 -0.3109\nv 0.6195 1.405 -0.3097\nv 0.6201 1.3846 -0.2971\nv 0.6441 1.3846 -0.2983\nv 0.6365 1.2906 -0.4503\nv 0.6125 1.2906 -0.4491\nv 0.6119 1.311 -0.4617\nv 0.6359 1.311 -0.4629\nv 0.6358 1.3099 -0.4644\nv 0.6118 1.3099 -0.4632\nv 0.6126 1.2917 -0.4476\nv 0.6366 1.2917 -0.4488\nv 0.629 1.1601 -0.6008\nv 0.605 1.1601 -0.5996\nv 0.6042 1.1783 -0.6152\nv 0.6282 1.1783 -0.6164\nv 0.6281 1.1772 -0.6175\nv 0.6042 1.1772 -0.6163\nv 0.6051 1.1612 -0.5985\nv 0.629 1.1612 -0.5997\nv 0.6214 0.992 -0.7517\nv 0.5975 0.992 -0.7505\nv 0.5966 1.008 -0.7683\nv 0.6205 1.008 -0.7695\nv 1.3628 1.008 0.7677\nv 1.3389 1.008 0.7701\nv 1.3372 0.992 0.7523\nv 1.3611 0.992 0.7499\nv 1.3459 1.1612 0.5979\nv 1.322 1.1612 0.6003\nv 1.3237 1.1772 0.6181\nv 1.3476 1.1772 0.6157\nv 1.3475 1.1783 0.6146\nv 1.3236 1.1783 0.617\nv 1.3221 1.1601 0.6014\nv 1.346 1.1601 0.599\nv 1.3308 1.2917 0.447\nv 1.3069 1.2917 0.4494\nv 1.3084 1.3099 0.465\nv 1.3323 1.3099 0.4626\nv 1.3322 1.311 0.4611\nv 1.3083 1.311 0.4635\nv 1.307 1.2906 0.4509\nv 1.3309 1.2906 0.4485\nv 1.3157 1.3846 0.2965\nv 1.2918 1.3846 0.2989\nv 1.2931 1.405 0.3115\nv 1.317 1.405 0.3091\nv 1.3168 1.4061 0.3069\nv 1.2929 1.4061 0.3093\nv 1.292 1.3835 0.3011\nv 1.3159 1.3835 0.2987\nv 1.3007 1.4399 0.1467\nv 1.2768 1.4399 0.1491\nv 1.2777 1.4625 0.1573\nv 1.3016 1.4625 0.1549\nv 1.3013 1.4631 0.1523\nv 1.2774 1.4631 0.1547\nv 1.2771 1.4393 0.1517\nv 1.301 1.4393 0.1493\nv 1.2858 1.4581 -0.0027\nv 1.2619 1.4581 -0.0003\nv 1.2622 1.4819 0.0027\nv 1.2861 1.4819 0.0003\nv 1.2858 1.4819 -0.0027\nv 1.2619 1.4819 -0.0003\nv 1.2622 1.4581 0.0027\nv 1.2861 1.4581 0.0003\nv 1.2709 1.4393 -0.1517\nv 1.247 1.4393 -0.1493\nv 1.2467 1.4631 -0.1523\nv 1.2706 1.4631 -0.1547\nv 1.2703 1.4625 -0.1573\nv 1.2464 1.4625 -0.1549\nv 1.2473 1.4399 -0.1467\nv 1.2712 1.4399 -0.1491\nv 1.256 1.3835 -0.3011\nv 1.2321 1.3835 -0.2987\nv 1.2312 1.4061 -0.3069\nv 1.2551 1.4061 -0.3093\nv 1.2549 1.405 -0.3115\nv 1.231 1.405 -0.3091\nv 1.2323 1.3846 -0.2965\nv 1.2562 1.3846 -0.2989\nv 1.241 1.2906 -0.4509\nv 1.2171 1.2906 -0.4485\nv 1.2158 1.311 -0.4611\nv 1.2397 1.311 -0.4635\nv 1.2396 1.3099 -0.465\nv 1.2157 1.3099 -0.4626\nv 1.2172 1.2917 -0.447\nv 1.2411 1.2917 -0.4494\nv 1.2259 1.1601 -0.6014\nv 1.202 1.1601 -0.599\nv 1.2005 1.1783 -0.6146\nv 1.2244 1.1783 -0.617\nv 1.2243 1.1772 -0.6181\nv 1.2004 1.1772 -0.6157\nv 1.2021 1.1612 -0.5979\nv 1.226 1.1612 -0.6003\nv 1.2108 0.992 -0.7523\nv 1.1869 0.992 -0.7499\nv 1.1852 1.008 -0.7677\nv 1.2091 1.008 -0.7701\nv 2.0282 1.0081 0.767\nv 2.0045 1.0081 0.7706\nv 2.0018 0.9919 0.753\nv 2.0255 0.9919 0.7494\nv 2.0027 1.1611 0.5974\nv 1.979 1.1611 0.601\nv 1.9817 1.1773 0.6186\nv 2.0054 1.1773 0.615\nv 2.0052 1.1783 0.6139\nv 1.9815 1.1783 0.6175\nv 1.9792 1.1601 0.6021\nv 2.0029 1.1601 0.5985\nv 1.9801 1.2917 0.4465\nv 1.9564 1.2917 0.4501\nv 1.9587 1.3099 0.4655\nv 1.9824 1.3099 0.4619\nv 1.9822 1.311 0.4604\nv 1.9585 1.311 0.464\nv 1.9566 1.2906 0.4516\nv 1.9803 1.2906 0.448\nv 1.9575 1.3846 0.296\nv 1.9338 1.3846 0.2996\nv 1.9357 1.405 0.312\nv 1.9594 1.405 0.3084\nv 1.9591 1.4061 0.3063\nv 1.9353 1.4061 0.3099\nv 1.9341 1.3835 0.3017\nv 1.9579 1.3835 0.2981\nv 1.9351 1.4399 0.1461\nv 1.9113 1.4399 0.1497\nv 1.9125 1.4625 0.1579\nv 1.9363 1.4625 0.1543\nv 1.9359 1.4631 0.1517\nv 1.9121 1.4631 0.1552\nv 1.9117 1.4393 0.1523\nv 1.9355 1.4393 0.1488\nv 1.9127 1.4581 -0.0032\nv 1.8889 1.4581 0.0003\nv 1.8893 1.4819 0.0032\nv 1.9131 1.4819 -0.0003\nv 1.9127 1.4819 -0.0032\nv 1.8889 1.4819 0.0003\nv 1.8893 1.4581 0.0032\nv 1.9131 1.4581 -0.0003\nv 1.8903 1.4393 -0.1523\nv 1.8665 1.4393 -0.1488\nv 1.8661 1.4631 -0.1517\nv 1.8899 1.4631 -0.1552\nv 1.8895 1.4625 -0.1579\nv 1.8657 1.4625 -0.1543\nv 1.8669 1.4399 -0.1461\nv 1.8907 1.4399 -0.1497\nv 1.8679 1.3835 -0.3017\nv 1.8441 1.3835 -0.2981\nv 1.8429 1.4061 -0.3063\nv 1.8667 1.4061 -0.3099\nv 1.8663 1.405 -0.312\nv 1.8426 1.405 -0.3084\nv 1.8445 1.3846 -0.296\nv 1.8682 1.3846 -0.2996\nv 1.8454 1.2906 -0.4516\nv 1.8217 1.2906 -0.448\nv 1.8198 1.311 -0.4604\nv 1.8435 1.311 -0.464\nv 1.8433 1.3099 -0.4655\nv 1.8196 1.3099 -0.4619\nv 1.8219 1.2917 -0.4465\nv 1.8456 1.2917 -0.4501\nv 1.8228 1.1601 -0.6021\nv 1.7991 1.1601 -0.5985\nv 1.7968 1.1783 -0.6139\nv 1.8205 1.1783 -0.6175\nv 1.8203 1.1773 -0.6186\nv 1.7966 1.1773 -0.615\nv 1.7993 1.1611 -0.5974\nv 1.823 1.1611 -0.601\nv 1.8002 0.9919 -0.753\nv 1.7765 0.9919 -0.7494\nv 1.7738 1.0081 -0.767\nv 1.7975 1.0081 -0.7706\nv 2.7285 1.0081 0.7663\nv 2.705 1.0081 0.7711\nv 2.7015 0.9919 0.7537\nv 2.725 0.9919 0.7489\nv 2.6942 1.1611 0.5969\nv 2.6707 1.1611 0.6017\nv 2.6742 1.1773 0.6191\nv 2.6977 1.1773 0.6143\nv 2.6975 1.1783 0.6132\nv 2.674 1.1783 0.618\nv 2.6709 1.1601 0.6028\nv 2.6944 1.1601 0.598\nv 2.6636 1.2917 0.446\nv 2.6401 1.2917 0.4508\nv 2.6432 1.3099 0.466\nv 2.6667 1.3099 0.4612\nv 2.6664 1.3111 0.4597\nv 2.6429 1.3111 0.4645\nv 2.6404 1.2905 0.4523\nv 2.6639 1.2905 0.4475\nv 2.6331 1.3845 0.2955\nv 2.6096 1.3845 0.3003\nv 2.6121 1.4051 0.3125\nv 2.6356 1.4051 0.3077\nv 2.6352 1.4061 0.3056\nv 2.6117 1.4061 0.3104\nv 2.61 1.3835 0.3024\nv 2.6335 1.3835 0.2976\nv 2.6027 1.4399 0.1456\nv 2.5792 1.4399 0.1504\nv 2.5809 1.4625 0.1584\nv 2.6044 1.4625 0.1536\nv 2.6038 1.4631 0.151\nv 2.5803 1.4631 0.1558\nv 2.5798 1.4393 0.153\nv 2.6033 1.4393 0.1482\nv 2.5725 1.4581 -0.0038\nv 2.549 1.4581 0.001\nv 2.5495 1.4819 0.0038\nv 2.573 1.4819 -0.001\nv 2.5725 1.4819 -0.0038\nv 2.549 1.4819 0.001\nv 2.5495 1.4581 0.0038\nv 2.573 1.4581 -0.001\nv 2.5422 1.4393 -0.153\nv 2.5187 1.4393 -0.1482\nv 2.5182 1.4631 -0.151\nv 2.5417 1.4631 -0.1558\nv 2.5411 1.4625 -0.1584\nv 2.5176 1.4625 -0.1536\nv 2.5193 1.4399 -0.1456\nv 2.5428 1.4399 -0.1504\nv 2.512 1.3835 -0.3024\nv 2.4885 1.3835 -0.2976\nv 2.4868 1.4061 -0.3056\nv 2.5103 1.4061 -0.3104\nv 2.5099 1.4051 -0.3125\nv 2.4864 1.4051 -0.3077\nv 2.4889 1.3845 -0.2955\nv 2.5124 1.3845 -0.3003\nv 2.4816 1.2905 -0.4523\nv 2.4581 1.2905 -0.4475\nv 2.4556 1.3111 -0.4597\nv 2.4791 1.3111 -0.4645\nv 2.4788 1.3099 -0.466\nv 2.4553 1.3099 -0.4612\nv 2.4584 1.2917 -0.446\nv 2.4819 1.2917 -0.4508\nv 2.4511 1.1601 -0.6028\nv 2.4276 1.1601 -0.598\nv 2.4245 1.1783 -0.6132\nv 2.448 1.1783 -0.618\nv 2.4478 1.1773 -0.6191\nv 2.4243 1.1773 -0.6143\nv 2.4278 1.1611 -0.5969\nv 2.4513 1.1611 -0.6017\nv 2.4205 0.9919 -0.7537\nv 2.397 0.9919 -0.7489\nv 2.3935 1.0081 -0.7663\nv 2.417 1.0081 -0.7711\nv 3.5338 1.0082 0.7654\nv 3.5106 1.0082 0.7716\nv 3.5062 0.9918 0.7546\nv 3.5294 0.9918 0.7484\nv 3.4894 1.161 0.5964\nv 3.4662 1.161 0.6026\nv 3.4706 1.1774 0.6196\nv 3.4938 1.1774 0.6134\nv 3.4936 1.1784 0.6124\nv 3.4704 1.1784 0.6185\nv 3.4664 1.16 0.6036\nv 3.4896 1.16 0.5975\nv 3.4496 1.2916 0.4455\nv 3.4264 1.2916 0.4516\nv 3.4304 1.31 0.4665\nv 3.4536 1.31 0.4604\nv 3.4532 1.3111 0.4589\nv 3.43 1.3111 0.465\nv 3.4268 1.2905 0.4531\nv 3.45 1.2905 0.447\nv 3.41 1.3845 0.295\nv 3.3868 1.3845 0.3011\nv 3.39 1.4051 0.313\nv 3.4132 1.4051 0.3069\nv 3.4126 1.4061 0.3049\nv 3.3894 1.4061 0.311\nv 3.3874 1.3835 0.3031\nv 3.4106 1.3835 0.297\nv 3.3706 1.4399 0.145\nv 3.3474 1.4399 0.1511\nv 3.3494 1.4625 0.159\nv 3.3726 1.4625 0.1529\nv 3.372 1.4631 0.1503\nv 3.3488 1.4631 0.1564\nv 3.348 1.4393 0.1537\nv 3.3712 1.4393 0.1476\nv 3.3312 1.4581 -0.0044\nv 3.308 1.4581 0.0017\nv 3.3088 1.4819 0.0044\nv 3.332 1.4819 -0.0017\nv 3.3312 1.4819 -0.0044\nv 3.308 1.4819 0.0017\nv 3.3088 1.4581 0.0044\nv 3.332 1.4581 -0.0017\nv 3.292 1.4393 -0.1537\nv 3.2688 1.4393 -0.1476\nv 3.268 1.4631 -0.1503\nv 3.2912 1.4631 -0.1564\nv 3.2906 1.4625 -0.159\nv 3.2674 1.4625 -0.1529\nv 3.2694 1.4399 -0.145\nv 3.2926 1.4399 -0.1511\nv 3.2526 1.3835 -0.3031\nv 3.2294 1.3835 -0.297\nv 3.2274 1.4061 -0.3049\nv 3.2506 1.4061 -0.311\nv 3.25 1.4051 -0.313\nv 3.2268 1.4051 -0.3069\nv 3.23 1.3845 -0.295\nv 3.2532 1.3845 -0.3011\nv 3.2132 1.2905 -0.4531\nv 3.19 1.2905 -0.447\nv 3.1868 1.3111 -0.4589\nv 3.21 1.3111 -0.465\nv 3.2096 1.31 -0.4665\nv 3.1864 1.31 -0.4604\nv 3.1904 1.2916 -0.4455\nv 3.2136 1.2916 -0.4516\nv 3.1736 1.16 -0.6036\nv 3.1504 1.16 -0.5975\nv 3.1464 1.1784 -0.6124\nv 3.1696 1.1784 -0.6185\nv 3.1694 1.1774 -0.6196\nv 3.1462 1.1774 -0.6134\nv 3.1506 1.161 -0.5964\nv 3.1738 1.161 -0.6026\nv 3.1338 0.9918 -0.7546\nv 3.1106 0.9918 -0.7484\nv 3.1062 1.0082 -0.7654\nv 3.1294 1.0082 -0.7716\nv 0.024 1.001 -0.7561\nv 0.024 0.999 -0.7639\nv 0.016 0.999 -0.7639\nv 0.016 1.001 -0.7561\nv 0.016 0.4213 -0.602\nv 0.016 0.4193 -0.6098\nv 0.024 0.4193 -0.6098\nv 0.024 0.4213 -0.602\nv 0.613 1.0008 -0.7561\nv 0.613 0.9992 -0.7639\nv 0.605 0.9992 -0.7639\nv 0.605 1.0008 -0.7561\nv 0.605 0.4239 -0.638\nv 0.605 0.4223 -0.6459\nv 0.613 0.4223 -0.6459\nv 0.613 0.4239 -0.638\nv 1.202 1.0006 -0.7561\nv 1.202 0.9994 -0.7639\nv 1.194 0.9994 -0.7639\nv 1.194 1.0006 -0.7561\nv 1.194 0.429 -0.6633\nv 1.194 0.4278 -0.6712\nv 1.202 0.4278 -0.6712\nv 1.202 0.429 -0.6633\nv 1.791 1.0006 -0.756\nv 1.791 0.9994 -0.764\nv 1.783 0.9994 -0.764\nv 1.783 1.0006 -0.756\nv 1.783 0.4382 -0.6716\nv 1.783 0.4371 -0.6796\nv 1.791 0.4371 -0.6796\nv 1.791 0.4382 -0.6716\nv 2.411 1.0007 -0.7561\nv 2.411 0.9993 -0.7639\nv 2.403 0.9993 -0.7639\nv 2.403 1.0007 -0.7561\nv 2.403 0.4536 -0.6566\nv 2.403 0.4522 -0.6645\nv 2.411 0.4522 -0.6645\nv 2.411 0.4536 -0.6566\nv 3.124 1.0013 -0.7562\nv 3.124 0.9987 -0.7638\nv 3.116 0.9987 -0.7638\nv 3.116 1.0013 -0.7562\nv 3.116 0.4831 -0.5831\nv 3.116 0.4805 -0.5907\nv 3.124 0.4805 -0.5907\nv 3.124 0.4831 -0.5831\nv 0.024 0.999 0.7639\nv 0.024 1.001 0.7561\nv 0.016 1.001 0.7561\nv 0.016 0.999 0.7639\nv 0.016 0.4193 0.6098\nv 0.016 0.4213 0.602\nv 0.024 0.4213 0.602\nv 0.024 0.4193 0.6098\nv 0.689 0.9992 0.7639\nv 0.689 1.0008 0.7561\nv 0.681 1.0008 0.7561\nv 0.681 0.9992 0.7639\nv 0.681 0.4229 0.6499\nv 0.681 0.4244 0.642\nv 0.689 0.4244 0.642\nv 0.689 0.4229 0.6499\nv 1.354 0.9994 0.764\nv 1.354 1.0006 0.756\nv 1.346 1.0006 0.756\nv 1.346 0.9994 0.764\nv 1.346 0.4297 0.675\nv 1.346 0.431 0.6671\nv 1.354 0.431 0.6671\nv 1.354 0.4297 0.675\nv 2.019 0.9994 0.764\nv 2.019 1.0006 0.756\nv 2.011 1.0006 0.756\nv 2.011 0.9994 0.764\nv 2.011 0.4418 0.6775\nv 2.011 0.443 0.6696\nv 2.019 0.443 0.6696\nv 2.019 0.4418 0.6775\nv 2.719 0.9991 0.7639\nv 2.719 1.0009 0.7561\nv 2.711 1.0009 0.7561\nv 2.711 0.9991 0.7639\nv 2.711 0.4628 0.6421\nv 2.711 0.4645 0.6343\nv 2.719 0.4645 0.6343\nv 2.719 0.4628 0.6421\nv 3.524 1.0018 0.7564\nv 3.516 1.0018 0.7564\nv 3.516 0.9982 0.7636\nv 3.524 0.9982 0.7636\nv 3.524 0.502 0.507\nv 3.516 0.502 0.507\nv 3.516 0.5057 0.4999\nv 3.524 0.5057 0.4999\nv 4.562 0.5668 0.0069\nv 4.5611 0.5668 -0.0071\nv 4.558 0.5532 -0.0069\nv 4.5589 0.5532 0.0071\nv 6.3989 0.1452 -0.1129\nv 6.398 0.1452 -0.1269\nv 6.4011 0.1588 -0.1271\nv 6.402 0.1588 -0.1131\nv 0.02 1.023 -0.737\nv 0.02 1.023 -0.783\nv 0.02 0.977 -0.783\nv 0.02 0.977 -0.737\nv 0.609 0.977 -0.737\nv 0.609 0.977 -0.783\nv 0.609 1.023 -0.783\nv 0.609 1.023 -0.737\nv 1.198 0.977 -0.737\nv 1.198 0.977 -0.783\nv 1.198 1.023 -0.783\nv 1.198 1.023 -0.737\nv 1.787 0.977 -0.737\nv 1.787 0.977 -0.783\nv 1.787 1.023 -0.783\nv 1.787 1.023 -0.737\nv 2.407 0.977 -0.737\nv 2.407 0.977 -0.783\nv 2.407 1.023 -0.783\nv 2.407 1.023 -0.737\nv 3.12 0.977 -0.737\nv 3.12 0.977 -0.783\nv 3.12 1.023 -0.783\nv 3.12 1.023 -0.737\nv 0.02 1.023 0.783\nv 0.02 1.023 0.737\nv 0.02 0.977 0.737\nv 0.02 0.977 0.783\nv 0.685 0.977 0.783\nv 0.685 0.977 0.737\nv 0.685 1.023 0.737\nv 0.685 1.023 0.783\nv 1.35 0.977 0.783\nv 1.35 0.977 0.737\nv 1.35 1.023 0.737\nv 1.35 1.023 0.783\nv 2.015 0.977 0.783\nv 2.015 0.977 0.737\nv 2.015 1.023 0.737\nv 2.015 1.023 0.783\nv 2.715 0.977 0.783\nv 2.715 0.977 0.737\nv 2.715 1.023 0.737\nv 2.715 1.023 0.783\nv 3.52 0.977 0.783\nv 3.52 0.977 0.737\nv 3.52 1.023 0.737\nv 3.52 1.023 0.783\nv 0.33 1 -0.76\nv 0.33 0.4216 -0.6256\nv 0.02 0.4203 -0.6059\nv 0.64 1 -0.76\nv 0.64 0.4233 -0.6437\nv 0.95 1 -0.76\nv 0.95 0.4257 -0.6584\nv 1.26 1 -0.76\nv 1.26 0.4292 -0.6689\nv 1.57 1 -0.76\nv 1.57 0.4337 -0.6747\nv 1.88 1 -0.76\nv 1.88 0.4395 -0.6751\nv 2.19 1 -0.76\nv 2.19 0.4467 -0.6695\nv 2.5 1 -0.76\nv 2.5 0.4559 -0.6551\nv 2.81 1 -0.76\nv 2.81 0.4675 -0.6286\nv 3.12 0.4818 -0.5869\nv 3.265 0.4894 -0.5608\nv 3.41 0.4974 -0.5301\nv 3.555 0.506 -0.4946\nv 3.7 0.5149 -0.4529\nv 0.33 1 0.76\nv 0.33 0.4216 0.6256\nv 0.02 0.4203 0.6059\nv 0.64 1 0.76\nv 0.64 0.4233 0.6437\nv 0.95 1 0.76\nv 0.95 0.4257 0.6584\nv 1.26 1 0.76\nv 1.26 0.4292 0.6689\nv 1.57 1 0.76\nv 1.57 0.4337 0.6747\nv 1.88 1 0.76\nv 1.88 0.4395 0.6751\nv 2.19 1 0.76\nv 2.19 0.4467 0.6695\nv 2.5 1 0.76\nv 2.5 0.4559 0.6551\nv 2.81 1 0.76\nv 2.81 0.4675 0.6286\nv 3.12 1 0.76\nv 3.12 0.4818 0.5869\nv 3.265 0.4894 0.5608\nv 3.41 0.4974 0.5301\nv 3.555 0.506 0.4946\nv 3.7 0.5149 0.4529\nv 0.02 0.4203 0.4847\nv 3.16 1.1692 0.608\nv 3.7 0.5149 0.3624\nv 0.02 0.4203 0.3635\nv 3.2 1.3008 0.456\nv 3.7 0.5149 0.2718\nv 0.02 0.4203 0.2424\nv 3.24 1.3948 0.304\nv 3.7 0.5149 0.1812\nv 0.02 0.4203 0.1212\nv 3.28 1.4512 0.152\nv 3.7 0.5149 0.0906\nv 0.02 0.4203 0\nv 3.7 0.5149 0\nv 0.02 0.4203 -0.1212\nv 3.7 0.5149 -0.0906\nv 0.02 0.4203 -0.2424\nv 3.7 0.5149 -0.1812\nv 0.02 0.4203 -0.3635\nv 3.7 0.5149 -0.2718\nv 0.02 0.4203 -0.4847\nv 3.7 0.5149 -0.3624\no trup\nusemtl trup\nf 1 2 3 4\nf 5 6 2 1\nf 2 7 8 3\nf 6 9 7 2\nf 7 10 11 8\nf 9 12 10 7\nf 10 13 14 11\nf 12 15 13 10\nf 13 16 17 14\nf 15 18 16 13\nf 16 19 20 17\nf 18 21 19 16\nf 19 22 23 20\nf 21 24 22 19\nf 22 25 26 23\nf 24 27 25 22\nf 25 28 29 26\nf 27 30 28 25\nf 28 31 32 29\nf 30 33 31 28\nf 31 34 35 32\nf 33 36 34 31\nf 34 37 38 35\nf 36 39 37 34\nf 37 40 41 38\nf 39 42 40 37\nf 40 43 44 41\nf 42 45 43 40\nf 43 46 47 44\nf 45 48 46 43\nf 46 49 50 47\nf 48 51 49 46\nf 49 52 53 50\nf 51 54 52 49\nf 52 55 56 53\nf 54 57 55 52\nf 55 58 59 56\nf 57 60 58 55\nf 58 61 62 59\nf 60 63 61 58\nf 61 64 65 62\nf 63 66 64 61\nf 64 67 68 65\nf 66 69 67 64\nf 67 70 71 68\nf 69 72 70 67\nf 70 73 74 71\nf 72 75 73 70\nf 73 76 77 74\nf 75 78 76 73\nf 76 79 80 77\nf 78 81 79 76\nf 79 82 83 80\nf 81 84 82 79\nf 82 85 86 83\nf 84 87 85 82\nf 85 88 89 86\nf 87 90 88 85\nf 88 91 92 89\nf 90 93 91 88\nf 91 94 95 92\nf 93 96 94 91\nf 94 97 98 95\nf 96 99 97 94\nf 97 100 101 98\nf 99 102 100 97\nf 100 103 104 101\nf 102 105 103 100\nf 103 106 107 104\nf 105 108 106 103\nf 106 109 110 107\nf 108 111 109 106\nf 109 112 113 110\nf 111 114 112 109\nf 112 115 116 113\nf 114 117 115 112\nf 115 118 119 116\nf 117 120 118 115\nf 118 121 122 119\nf 120 123 121 118\nf 124 125 126 127\nf 128 129 125 124\nf 125 130 131 126\nf 129 132 130 125\nf 130 133 134 131\nf 132 135 133 130\nf 133 136 137 134\nf 135 138 136 133\nf 136 139 140 137\nf 138 141 139 136\nf 139 142 143 140\nf 141 144 142 139\nf 142 145 146 143\nf 144 147 145 142\nf 145 148 149 146\nf 147 150 148 145\nf 148 151 152 149\nf 150 153 151 148\nf 151 154 155 152\nf 153 156 154 151\nf 154 157 158 155\nf 156 159 157 154\nf 157 160 161 158\nf 159 162 160 157\nf 160 163 164 161\nf 162 165 163 160\nf 163 166 167 164\nf 165 168 166 163\nf 166 169 170 167\nf 168 171 169 166\nf 169 172 173 170\nf 171 174 172 169\nf 172 175 176 173\nf 174 177 175 172\nf 175 178 179 176\nf 177 180 178 175\nf 178 181 182 179\nf 180 183 181 178\nf 181 184 185 182\nf 183 186 184 181\nf 184 187 188 185\nf 186 189 187 184\nf 187 190 191 188\nf 189 192 190 187\nf 190 193 194 191\nf 192 195 193 190\nf 193 196 197 194\nf 195 198 196 193\nf 196 199 200 197\nf 198 201 199 196\nf 199 202 203 200\nf 201 204 202 199\nf 202 205 206 203\nf 204 207 205 202\nf 205 208 209 206\nf 207 210 208 205\nf 208 211 212 209\nf 210 213 211 208\nf 211 214 215 212\nf 213 216 214 211\nf 214 217 218 215\nf 216 219 217 214\nf 217 220 221 218\nf 219 222 220 217\nf 220 223 224 221\nf 222 225 223 220\nf 223 226 227 224\nf 225 228 226 223\nf 226 229 230 227\nf 228 231 229 226\nf 229 232 233 230\nf 231 234 232 229\nf 232 235 236 233\nf 234 237 235 232\nf 235 238 239 236\nf 237 240 238 235\nf 238 241 242 239\nf 240 243 241 238\nf 241 244 245 242\nf 243 123 244 241\nf 246 224 101 247\nf 224 227 104 101\nf 227 230 107 104\nf 230 233 110 107\nf 233 236 113 110\nf 236 239 116 113\nf 239 242 119 116\nf 242 245 122 119\no drevo_tmave\nusemtl drevo_tmave\nf 248 249 250 251\nf 252 253 254 255\nf 251 250 253 252\nf 250 249 254 253\nf 249 248 255 254\nf 248 251 252 255\nf 255 254 253 252\nf 256 257 258 259\nf 252 253 257 256\nf 253 254 258 257\nf 254 255 259 258\nf 255 252 256 259\nf 260 261 262 263\nf 264 265 266 267\nf 263 262 265 264\nf 262 261 266 265\nf 261 260 267 266\nf 260 263 264 267\nf 267 268 265 269\nf 270 271 272 273\nf 269 265 271 270\nf 265 268 272 271\nf 268 267 273 272\nf 267 269 270 273\nf 274 272 275 270\nf 276 277 278 279\nf 270 275 277 276\nf 275 272 278 277\nf 272 274 279 278\nf 274 270 276 279\nf 279 280 277 281\nf 282 283 284 285\nf 281 277 283 282\nf 277 280 284 283\nf 280 279 285 284\nf 279 281 282 285\nf 286 287 288 289\nf 290 291 292 293\nf 289 288 291 290\nf 288 287 292 291\nf 287 286 293 292\nf 286 289 290 293\nf 294 292 295 290\nf 296 297 298 299\nf 290 295 297 296\nf 295 292 298 297\nf 292 294 299 298\nf 294 290 296 299\nf 300 301 302 303\nf 304 305 306 307\nf 303 302 305 304\nf 302 301 306 305\nf 301 300 307 306\nf 300 303 304 307\nf 308 309 310 311\nf 312 313 314 315\nf 311 310 313 312\nf 310 309 314 313\nf 309 308 315 314\nf 308 311 312 315\nf 316 317 318 319\nf 320 321 322 323\nf 319 318 321 320\nf 318 317 322 321\nf 317 316 323 322\nf 316 319 320 323\nf 324 325 326 327\nf 328 329 330 331\nf 327 326 329 328\nf 326 325 330 329\nf 325 324 331 330\nf 324 327 328 331\nf 332 333 334 335\nf 336 337 338 339\nf 335 334 337 336\nf 334 333 338 337\nf 333 332 339 338\nf 332 335 336 339\nf 340 341 342 343\nf 344 345 346 347\nf 343 342 345 344\nf 342 341 346 345\nf 341 340 347 346\nf 340 343 344 347\nf 348 349 350 351\nf 352 353 354 355\nf 351 350 353 352\nf 350 349 354 353\nf 349 348 355 354\nf 348 351 352 355\nf 356 354 357 352\nf 358 359 360 361\nf 352 357 359 358\nf 357 354 360 359\nf 354 356 361 360\nf 356 352 358 361\nf 362 363 364 365\nf 366 367 368 369\nf 365 364 367 366\nf 364 363 368 367\nf 363 362 369 368\nf 362 365 366 369\nf 370 371 372 373\nf 374 375 376 377\nf 373 372 375 374\nf 372 371 376 375\nf 371 370 377 376\nf 370 373 374 377\nf 378 379 380 381\nf 382 383 384 385\nf 381 380 383 382\nf 380 379 384 383\nf 379 378 385 384\nf 378 381 382 385\nf 386 387 388 389\nf 390 391 392 393\nf 389 388 391 390\nf 388 387 392 391\nf 387 386 393 392\nf 386 389 390 393\nf 394 395 396 397\nf 398 399 400 401\nf 397 396 399 398\nf 396 395 400 399\nf 395 394 401 400\nf 394 397 398 401\nf 402 403 404 405\nf 406 407 408 409\nf 405 404 407 406\nf 404 403 408 407\nf 403 402 409 408\nf 402 405 406 409\nf 410 411 412 413\nf 414 415 416 417\nf 413 412 415 414\nf 412 411 416 415\nf 411 410 417 416\nf 410 413 414 417\nf 418 419 420 421\nf 422 423 424 425\nf 421 420 423 422\nf 420 419 424 423\nf 419 418 425 424\nf 418 421 422 425\nf 426 427 428 429\nf 430 431 432 433\nf 429 428 431 430\nf 428 427 432 431\nf 427 426 433 432\nf 426 429 430 433\nf 434 435 436 437\nf 438 439 440 441\nf 437 436 439 438\nf 436 435 440 439\nf 435 434 441 440\nf 434 437 438 441\nf 442 443 444 445\nf 446 447 448 449\nf 445 444 447 446\nf 444 443 448 447\nf 443 442 449 448\nf 442 445 446 449\nf 450 451 452 453\nf 454 455 456 457\nf 453 452 455 454\nf 452 451 456 455\nf 451 450 457 456\nf 450 453 454 457\nf 458 459 460 461\nf 462 463 464 465\nf 461 460 463 462\nf 460 459 464 463\nf 459 458 465 464\nf 458 461 462 465\nf 466 467 468 469\nf 470 471 472 473\nf 469 468 471 470\nf 468 467 472 471\nf 467 466 473 472\nf 466 469 470 473\nf 474 475 476 477\nf 478 479 480 481\nf 477 476 479 478\nf 476 475 480 479\nf 475 474 481 480\nf 474 477 478 481\nf 482 483 484 485\nf 486 487 488 489\nf 485 484 487 486\nf 484 483 488 487\nf 483 482 489 488\nf 482 485 486 489\nf 490 491 492 493\nf 494 495 496 497\nf 493 492 495 494\nf 492 491 496 495\nf 491 490 497 496\nf 490 493 494 497\nf 498 499 500 501\nf 502 503 504 505\nf 501 500 503 502\nf 500 499 504 503\nf 499 498 505 504\nf 498 501 502 505\nf 506 507 508 509\nf 510 511 512 513\nf 509 508 511 510\nf 508 507 512 511\nf 507 506 513 512\nf 506 509 510 513\nf 514 515 516 517\nf 518 519 520 521\nf 517 516 519 518\nf 516 515 520 519\nf 515 514 521 520\nf 514 517 518 521\nf 522 523 524 525\nf 526 527 528 529\nf 525 524 527 526\nf 524 523 528 527\nf 523 522 529 528\nf 522 525 526 529\nf 530 531 532 533\nf 534 535 536 537\nf 533 532 535 534\nf 532 531 536 535\nf 531 530 537 536\nf 530 533 534 537\nf 538 539 540 541\nf 542 543 544 545\nf 541 540 543 542\nf 540 539 544 543\nf 539 538 545 544\nf 538 541 542 545\nf 546 547 548 549\nf 550 551 552 553\nf 549 548 551 550\nf 548 547 552 551\nf 547 546 553 552\nf 546 549 550 553\nf 554 555 556 557\nf 558 559 560 561\nf 557 556 559 558\nf 556 555 560 559\nf 555 554 561 560\nf 554 557 558 561\nf 561 560 559 558\nf 562 563 564 565\nf 558 559 563 562\nf 559 560 564 563\nf 560 561 565 564\nf 561 558 562 565\nf 566 567 568 569\nf 570 571 572 573\nf 569 568 571 570\nf 568 567 572 571\nf 567 566 573 572\nf 566 569 570 573\nf 574 572 575 570\nf 576 577 578 579\nf 570 575 577 576\nf 575 572 578 577\nf 572 574 579 578\nf 574 570 576 579\nf 579 580 577 581\nf 582 583 584 585\nf 581 577 583 582\nf 577 580 584 583\nf 580 579 585 584\nf 579 581 582 585\nf 586 584 587 582\nf 588 589 590 591\nf 582 587 589 588\nf 587 584 590 589\nf 584 586 591 590\nf 586 582 588 591\nf 592 593 594 595\nf 596 597 598 599\nf 595 594 597 596\nf 594 593 598 597\nf 593 592 599 598\nf 592 595 596 599\nf 599 600 597 601\nf 602 603 604 605\nf 601 597 603 602\nf 597 600 604 603\nf 600 599 605 604\nf 599 601 602 605\nf 606 607 608 609\nf 610 611 612 613\nf 609 608 611 610\nf 608 607 612 611\nf 607 606 613 612\nf 606 609 610 613\nf 614 615 616 617\nf 618 619 620 621\nf 617 616 619 618\nf 616 615 620 619\nf 615 614 621 620\nf 614 617 618 621\nf 622 623 624 625\nf 626 627 628 629\nf 625 624 627 626\nf 624 623 628 627\nf 623 622 629 628\nf 622 625 626 629\nf 630 631 632 633\nf 634 635 636 637\nf 633 632 635 634\nf 632 631 636 635\nf 631 630 637 636\nf 630 633 634 637\nf 638 639 640 641\nf 642 643 644 645\nf 641 640 643 642\nf 640 639 644 643\nf 639 638 645 644\nf 638 641 642 645\nf 646 647 648 649\nf 650 651 652 653\nf 649 648 651 650\nf 648 647 652 651\nf 647 646 653 652\nf 646 649 650 653\nf 654 655 656 657\nf 658 659 660 661\nf 657 656 659 658\nf 656 655 660 659\nf 655 654 661 660\nf 654 657 658 661\nf 661 662 659 663\nf 664 665 666 667\nf 663 659 665 664\nf 659 662 666 665\nf 662 661 667 666\nf 661 663 664 667\nf 668 669 670 671\nf 672 673 674 675\nf 671 670 673 672\nf 670 669 674 673\nf 669 668 675 674\nf 668 671 672 675\nf 676 677 678 679\nf 680 681 682 683\nf 679 678 681 680\nf 678 677 682 681\nf 677 676 683 682\nf 676 679 680 683\nf 684 685 686 687\nf 688 689 690 691\nf 687 686 689 688\nf 686 685 690 689\nf 685 684 691 690\nf 684 687 688 691\nf 692 693 694 695\nf 696 697 698 699\nf 695 694 697 696\nf 694 693 698 697\nf 693 692 699 698\nf 692 695 696 699\nf 700 701 702 703\nf 704 705 706 707\nf 703 702 705 704\nf 702 701 706 705\nf 701 700 707 706\nf 700 703 704 707\nf 708 709 710 711\nf 712 713 714 715\nf 711 710 713 712\nf 710 709 714 713\nf 709 708 715 714\nf 708 711 712 715\nf 716 717 718 719\nf 720 721 722 723\nf 719 718 721 720\nf 718 717 722 721\nf 717 716 723 722\nf 716 719 720 723\nf 724 725 726 727\nf 728 729 730 731\nf 727 726 729 728\nf 726 725 730 729\nf 725 724 731 730\nf 724 727 728 731\nf 732 733 734 735\nf 736 737 738 739\nf 735 734 737 736\nf 734 733 738 737\nf 733 732 739 738\nf 732 735 736 739\nf 740 741 742 743\nf 744 745 746 747\nf 743 742 745 744\nf 742 741 746 745\nf 741 740 747 746\nf 740 743 744 747\nf 748 749 750 751\nf 752 753 754 755\nf 751 750 753 752\nf 750 749 754 753\nf 749 748 755 754\nf 748 751 752 755\nf 756 757 758 759\nf 760 761 762 763\nf 759 758 761 760\nf 758 757 762 761\nf 757 756 763 762\nf 756 759 760 763\nf 764 765 766 767\nf 768 769 770 771\nf 767 766 769 768\nf 766 765 770 769\nf 765 764 771 770\nf 764 767 768 771\nf 772 773 774 775\nf 776 777 778 779\nf 775 774 777 776\nf 774 773 778 777\nf 773 772 779 778\nf 772 775 776 779\nf 780 781 782 783\nf 784 785 786 787\nf 783 782 785 784\nf 782 781 786 785\nf 781 780 787 786\nf 780 783 784 787\nf 788 789 790 791\nf 792 793 794 795\nf 791 790 793 792\nf 790 789 794 793\nf 789 788 795 794\nf 788 791 792 795\nf 796 797 798 799\nf 800 801 802 803\nf 799 798 801 800\nf 798 797 802 801\nf 797 796 803 802\nf 796 799 800 803\nf 804 805 806 807\nf 808 809 810 811\nf 807 806 809 808\nf 806 805 810 809\nf 805 804 811 810\nf 804 807 808 811\nf 812 813 814 815\nf 816 817 818 819\nf 815 814 817 816\nf 814 813 818 817\nf 813 812 819 818\nf 812 815 816 819\nf 820 821 822 823\nf 824 825 826 827\nf 823 822 825 824\nf 822 821 826 825\nf 821 820 827 826\nf 820 823 824 827\nf 828 829 830 831\nf 832 833 834 835\nf 831 830 833 832\nf 830 829 834 833\nf 829 828 835 834\nf 828 831 832 835\nf 836 837 838 839\nf 840 841 842 843\nf 839 838 841 840\nf 838 837 842 841\nf 837 836 843 842\nf 836 839 840 843\nf 844 845 846 847\nf 848 849 850 851\nf 847 846 849 848\nf 846 845 850 849\nf 845 844 851 850\nf 844 847 848 851\nf 852 853 854 855\nf 856 857 858 859\nf 855 854 857 856\nf 854 853 858 857\nf 853 852 859 858\nf 852 855 856 859\no dno\nusemtl dno\nf 860 861 862 863\nf 861 864 865 862\nf 864 866 867 865\nf 866 868 869 867\nf 868 870 871 869\nf 870 872 873 871\nf 872 874 875 873\nf 874 876 877 875\nf 876 878 879 877\nf 878 880 881 879\nf 880 882 883 881\nf 882 884 885 883\nf 884 886 887 885\nf 886 888 889 887\nf 888 890 891 889\nf 890 892 893 891\nf 892 894 895 893\nf 894 896 897 895\nf 896 898 899 897\nf 898 900 901 899\nf 900 902 903 901\nf 902 904 905 903\nf 904 906 907 905\nf 906 908 909 907\nf 908 910 911 909\nf 910 912 913 911\nf 912 914 915 913\nf 914 916 917 915\nf 916 918 919 917\nf 918 920 921 919\nf 920 922 923 921\nf 922 924 925 923\nf 924 926 927 925\nf 926 928 929 927\nf 928 930 931 929\nf 930 932 933 931\nf 932 934 935 933\nf 934 936 937 935\nf 936 938 939 937\nf 938 123 939\no zrkadlo\nusemtl zrkadlo\nf 124 1 4 127\no lavice\nusemtl lavice\nf 940 941 942 943\nf 944 945 946 947\nf 943 947 946 942\nf 948 949 950 951\nf 952 953 954 955\nf 951 955 954 950\nf 956 957 958 959\nf 960 961 962 963\nf 959 963 962 958\no preglejka\nusemtl preglejka\nf 964 965 247 246\no kanistre\nusemtl kanistre\nf 966 967 968 969\nf 970 971 968 969\nf 972 970 969 966\nf 973 971 968 967\nf 974 975 976 977\nf 978 979 976 977\nf 980 978 977 974\nf 981 979 976 975\nf 982 983 984 985\nf 986 987 984 985\nf 988 986 985 982\nf 989 987 984 983\nf 990 991 992 993\nf 994 995 992 993\nf 996 994 993 990\nf 997 995 992 991\nf 998 999 1000 1001\nf 1002 1003 1000 1001\nf 1004 1002 1001 998\nf 1005 1003 1000 999\nf 1006 1007 1008 1009\nf 1010 1011 1008 1009\nf 1012 1010 1009 1006\nf 1013 1011 1008 1007\nf 1014 1015 1016 1017\nf 1018 1019 1016 1017\nf 1020 1018 1017 1014\nf 1021 1019 1016 1015\nf 1022 1023 1024 1025\nf 1026 1027 1024 1025\nf 1028 1026 1025 1022\nf 1029 1027 1024 1023\no motor\nusemtl motor\nf 1030 1031 1032 1033\nf 1034 1035 1036 1037\nf 1031 1035 1036 1032\nf 1030 1034 1037 1033\nf 1033 1037 1036 1032\no motor_noha\nusemtl motor_noha\nf 1038 1039 1040 1041\nf 1042 1043 1044 1045\nf 1039 1043 1044 1040\nf 1038 1042 1045 1041\nf 1041 1045 1044 1040\no acka\nusemtl acka\nf 1046 1047 1048 1049\nf 1050 1051 1052 1053\nf 1049 1048 1051 1050\nf 1048 1047 1052 1051\nf 1047 1046 1053 1052\nf 1046 1049 1050 1053\nf 1054 1055 1056 1057\nf 1058 1059 1060 1061\nf 1057 1056 1059 1058\nf 1056 1055 1060 1059\nf 1055 1054 1061 1060\nf 1054 1057 1058 1061\nf 1062 1063 1064 1065\nf 1066 1067 1068 1069\nf 1065 1064 1067 1066\nf 1064 1063 1068 1067\nf 1063 1062 1069 1068\nf 1062 1065 1066 1069\nf 1070 1071 1072 1073\nf 1074 1075 1076 1077\nf 1073 1072 1075 1074\nf 1072 1071 1076 1075\nf 1071 1070 1077 1076\nf 1070 1073 1074 1077\no stoziar\nusemtl stoziar\nf 1078 1079 1080 1081\nf 1082 1083 1084 1085\nf 1081 1080 1083 1082\nf 1080 1079 1084 1083\nf 1079 1078 1085 1084\nf 1078 1081 1082 1085\no plachta_b\nusemtl plachta_b\nf 1086 1087 1088 1089\nf 1089 1088 1090 1091\nf 1091 1090 1092 1093\nf 1093 1092 1094 1095\nf 1095 1094 1096 1097\nf 1097 1096 1098 1099\nf 1099 1098 1100 1101\nf 1101 1100 1102 1103\nf 1103 1102 1104 1105\nf 1105 1104 1106 1107\nf 1108 1109 1110 1111\nf 1111 1110 1112 1113\nf 1113 1112 1114 1115\nf 1115 1114 1116 1117\nf 1117 1116 1118 1119\nf 1119 1118 1120 1121\nf 1121 1120 1122 1123\nf 1123 1122 1124 1125\nf 1125 1124 1126 1127\nf 1127 1126 1128 1129\nf 1130 1131 1132 1133\nf 1133 1132 1134 1135\nf 1135 1134 1136 1137\nf 1137 1136 1138 1139\nf 1139 1138 1140 1141\nf 1141 1140 1142 1143\nf 1143 1142 1144 1145\nf 1145 1144 1146 1147\nf 1147 1146 1148 1149\nf 1149 1148 1150 1151\no plachta_a\nusemtl plachta_a\nf 1087 1108 1111 1088\nf 1088 1111 1113 1090\nf 1090 1113 1115 1092\nf 1092 1115 1117 1094\nf 1094 1117 1119 1096\nf 1096 1119 1121 1098\nf 1098 1121 1123 1100\nf 1100 1123 1125 1102\nf 1102 1125 1127 1104\nf 1104 1127 1129 1106\nf 1109 1130 1133 1110\nf 1110 1133 1135 1112\nf 1112 1135 1137 1114\nf 1114 1137 1139 1116\nf 1116 1139 1141 1118\nf 1118 1141 1143 1120\nf 1120 1143 1145 1122\nf 1122 1145 1147 1124\nf 1124 1147 1149 1126\nf 1126 1149 1151 1128\no laty_lana\nusemtl laty_lana\nf 1152 1153 1154 1155\nf 1156 1157 1158 1159\nf 1155 1154 1157 1156\nf 1154 1153 1158 1157\nf 1153 1152 1159 1158\nf 1152 1155 1156 1159\nf 1160 1161 1162 1163\nf 1164 1165 1166 1167\nf 1163 1162 1165 1164\nf 1162 1161 1166 1165\nf 1161 1160 1167 1166\nf 1160 1163 1164 1167\nf 1168 1169 1170 1171\nf 1172 1173 1174 1175\nf 1171 1170 1173 1172\nf 1170 1169 1174 1173\nf 1169 1168 1175 1174\nf 1168 1171 1172 1175\nf 1176 1177 1178 1179\nf 1180 1181 1182 1183\nf 1179 1178 1181 1180\nf 1178 1177 1182 1181\nf 1177 1176 1183 1182\nf 1176 1179 1180 1183\nf 1184 1185 1186 1187\nf 1188 1189 1190 1191\nf 1187 1186 1189 1188\nf 1186 1185 1190 1189\nf 1185 1184 1191 1190\nf 1184 1187 1188 1191\nf 1192 1193 1194 1195\nf 1196 1197 1198 1199\nf 1195 1194 1197 1196\nf 1194 1193 1198 1197\nf 1193 1192 1199 1198\nf 1192 1195 1196 1199\nf 1200 1201 1202 1203\nf 1204 1205 1206 1207\nf 1203 1202 1205 1204\nf 1202 1201 1206 1205\nf 1201 1200 1207 1206\nf 1200 1203 1204 1207\nf 1208 1209 1210 1211\nf 1212 1213 1214 1215\nf 1211 1210 1213 1212\nf 1210 1209 1214 1213\nf 1209 1208 1215 1214\nf 1208 1211 1212 1215\nf 1216 1217 1218 1219\nf 1220 1221 1222 1223\nf 1219 1218 1221 1220\nf 1218 1217 1222 1221\nf 1217 1216 1223 1222\nf 1216 1219 1220 1223\nf 1224 1225 1226 1227\nf 1228 1229 1230 1231\nf 1227 1226 1229 1228\nf 1226 1225 1230 1229\nf 1225 1224 1231 1230\nf 1224 1227 1228 1231\nf 1232 1233 1234 1235\nf 1236 1237 1238 1239\nf 1235 1234 1237 1236\nf 1234 1233 1238 1237\nf 1233 1232 1239 1238\nf 1232 1235 1236 1239\nf 1240 1241 1242 1243\nf 1244 1245 1246 1247\nf 1243 1242 1245 1244\nf 1242 1241 1246 1245\nf 1241 1240 1247 1246\nf 1240 1243 1244 1247\nf 1248 1249 1250 1251\nf 1252 1253 1254 1255\nf 1251 1250 1253 1252\nf 1250 1249 1254 1253\nf 1249 1248 1255 1254\nf 1248 1251 1252 1255\nf 1256 1257 1258 1259\nf 1260 1261 1262 1263\nf 1259 1258 1261 1260\nf 1258 1257 1262 1261\nf 1257 1256 1263 1262\nf 1256 1259 1260 1263\nf 1264 1265 1266 1267\nf 1268 1269 1270 1271\nf 1267 1266 1269 1268\nf 1266 1265 1270 1269\nf 1265 1264 1271 1270\nf 1264 1267 1268 1271\nf 1272 1273 1274 1275\nf 1276 1277 1278 1279\nf 1275 1274 1277 1276\nf 1274 1273 1278 1277\nf 1273 1272 1279 1278\nf 1272 1275 1276 1279\nf 1280 1281 1282 1283\nf 1284 1285 1286 1287\nf 1283 1282 1285 1284\nf 1282 1281 1286 1285\nf 1281 1280 1287 1286\nf 1280 1283 1284 1287\nf 1288 1289 1290 1291\nf 1292 1293 1294 1295\nf 1291 1290 1293 1292\nf 1290 1289 1294 1293\nf 1289 1288 1295 1294\nf 1288 1291 1292 1295\nf 1296 1297 1298 1299\nf 1300 1301 1302 1303\nf 1299 1298 1301 1300\nf 1298 1297 1302 1301\nf 1297 1296 1303 1302\nf 1296 1299 1300 1303\nf 1304 1305 1306 1307\nf 1308 1309 1310 1311\nf 1307 1306 1309 1308\nf 1306 1305 1310 1309\nf 1305 1304 1311 1310\nf 1304 1307 1308 1311\nf 1312 1313 1314 1315\nf 1316 1317 1318 1319\nf 1315 1314 1317 1316\nf 1314 1313 1318 1317\nf 1313 1312 1319 1318\nf 1312 1315 1316 1319\nf 1320 1321 1322 1323\nf 1324 1325 1326 1327\nf 1323 1322 1325 1324\nf 1322 1321 1326 1325\nf 1321 1320 1327 1326\nf 1320 1323 1324 1327\nf 1328 1329 1330 1331\nf 1332 1333 1334 1335\nf 1331 1330 1333 1332\nf 1330 1329 1334 1333\nf 1329 1328 1335 1334\nf 1328 1331 1332 1335\nf 1336 1337 1338 1339\nf 1340 1341 1342 1343\nf 1339 1338 1341 1340\nf 1338 1337 1342 1341\nf 1337 1336 1343 1342\nf 1336 1339 1340 1343\nf 1344 1345 1346 1347\nf 1348 1349 1350 1351\nf 1347 1346 1349 1348\nf 1346 1345 1350 1349\nf 1345 1344 1351 1350\nf 1344 1347 1348 1351\nf 1352 1353 1354 1355\nf 1356 1357 1358 1359\nf 1355 1354 1357 1356\nf 1354 1353 1358 1357\nf 1353 1352 1359 1358\nf 1352 1355 1356 1359\nf 1360 1361 1362 1363\nf 1364 1365 1366 1367\nf 1363 1362 1365 1364\nf 1362 1361 1366 1365\nf 1361 1360 1367 1366\nf 1360 1363 1364 1367\nf 1368 1369 1370 1371\nf 1372 1373 1374 1375\nf 1371 1370 1373 1372\nf 1370 1369 1374 1373\nf 1369 1368 1375 1374\nf 1368 1371 1372 1375\nf 1376 1377 1378 1379\nf 1380 1381 1382 1383\nf 1379 1378 1381 1380\nf 1378 1377 1382 1381\nf 1377 1376 1383 1382\nf 1376 1379 1380 1383\nf 1384 1385 1386 1387\nf 1388 1389 1390 1391\nf 1387 1386 1389 1388\nf 1386 1385 1390 1389\nf 1385 1384 1391 1390\nf 1384 1387 1388 1391\nf 1392 1393 1394 1395\nf 1396 1397 1398 1399\nf 1395 1394 1397 1396\nf 1394 1393 1398 1397\nf 1393 1392 1399 1398\nf 1392 1395 1396 1399\nf 1400 1401 1402 1403\nf 1404 1405 1406 1407\nf 1403 1402 1405 1404\nf 1402 1401 1406 1405\nf 1401 1400 1407 1406\nf 1400 1403 1404 1407\nf 1408 1409 1410 1411\nf 1412 1413 1414 1415\nf 1411 1410 1413 1412\nf 1410 1409 1414 1413\nf 1409 1408 1415 1414\nf 1408 1411 1412 1415\nf 1416 1417 1418 1419\nf 1420 1421 1422 1423\nf 1419 1418 1421 1420\nf 1418 1417 1422 1421\nf 1417 1416 1423 1422\nf 1416 1419 1420 1423\nf 1424 1425 1426 1427\nf 1428 1429 1430 1431\nf 1427 1426 1429 1428\nf 1426 1425 1430 1429\nf 1425 1424 1431 1430\nf 1424 1427 1428 1431\nf 1432 1433 1434 1435\nf 1436 1437 1438 1439\nf 1435 1434 1437 1436\nf 1434 1433 1438 1437\nf 1433 1432 1439 1438\nf 1432 1435 1436 1439\nf 1440 1441 1442 1443\nf 1444 1445 1446 1447\nf 1443 1442 1445 1444\nf 1442 1441 1446 1445\nf 1441 1440 1447 1446\nf 1440 1443 1444 1447\nf 1448 1449 1450 1451\nf 1452 1453 1454 1455\nf 1451 1450 1453 1452\nf 1450 1449 1454 1453\nf 1449 1448 1455 1454\nf 1448 1451 1452 1455\nf 1456 1457 1458 1459\nf 1460 1461 1462 1463\nf 1459 1458 1461 1460\nf 1458 1457 1462 1461\nf 1457 1456 1463 1462\nf 1456 1459 1460 1463\nf 1464 1465 1466 1467\nf 1468 1469 1470 1471\nf 1467 1466 1469 1468\nf 1466 1465 1470 1469\nf 1465 1464 1471 1470\nf 1464 1467 1468 1471\nf 1472 1473 1474 1475\nf 1476 1477 1478 1479\nf 1475 1474 1477 1476\nf 1474 1473 1478 1477\nf 1473 1472 1479 1478\nf 1472 1475 1476 1479\nf 1480 1481 1482 1483\nf 1484 1485 1486 1487\nf 1483 1482 1485 1484\nf 1482 1481 1486 1485\nf 1481 1480 1487 1486\nf 1480 1483 1484 1487\nf 1488 1489 1490 1491\nf 1492 1493 1494 1495\nf 1491 1490 1493 1492\nf 1490 1489 1494 1493\nf 1489 1488 1495 1494\nf 1488 1491 1492 1495\nf 1496 1497 1498 1499\nf 1500 1501 1502 1503\nf 1499 1498 1501 1500\nf 1498 1497 1502 1501\nf 1497 1496 1503 1502\nf 1496 1499 1500 1503\nf 1504 1505 1506 1507\nf 1508 1509 1510 1511\nf 1507 1506 1509 1508\nf 1506 1505 1510 1509\nf 1505 1504 1511 1510\nf 1504 1507 1508 1511\nf 1512 1513 1514 1515\nf 1516 1517 1518 1519\nf 1515 1514 1517 1516\nf 1514 1513 1518 1517\nf 1513 1512 1519 1518\nf 1512 1515 1516 1519\nf 1520 1521 1522 1523\nf 1524 1525 1526 1527\nf 1523 1522 1525 1524\nf 1522 1521 1526 1525\nf 1521 1520 1527 1526\nf 1520 1523 1524 1527\nf 1528 1529 1530 1531\nf 1532 1533 1534 1535\nf 1531 1530 1533 1532\nf 1530 1529 1534 1533\nf 1529 1528 1535 1534\nf 1528 1531 1532 1535\nf 1536 1537 1538 1539\nf 1540 1541 1542 1543\nf 1539 1538 1541 1540\nf 1538 1537 1542 1541\nf 1537 1536 1543 1542\nf 1536 1539 1540 1543\nf 1544 1545 1546 1547\nf 1548 1549 1550 1551\nf 1547 1546 1549 1548\nf 1546 1545 1550 1549\nf 1545 1544 1551 1550\nf 1544 1547 1548 1551\nf 1552 1553 1554 1555\nf 1556 1557 1558 1559\nf 1555 1554 1557 1556\nf 1554 1553 1558 1557\nf 1553 1552 1559 1558\nf 1552 1555 1556 1559\nf 1560 1561 1562 1563\nf 1564 1565 1566 1567\nf 1563 1562 1565 1564\nf 1562 1561 1566 1565\nf 1561 1560 1567 1566\nf 1560 1563 1564 1567\nf 1568 1569 1570 1571\nf 1572 1573 1574 1575\nf 1571 1570 1573 1572\nf 1570 1569 1574 1573\nf 1569 1568 1575 1574\nf 1568 1571 1572 1575\nf 1576 1577 1578 1579\nf 1580 1581 1582 1583\nf 1579 1578 1581 1580\nf 1578 1577 1582 1581\nf 1577 1576 1583 1582\nf 1576 1579 1580 1583\nf 1584 1585 1586 1587\nf 1588 1589 1590 1591\nf 1587 1586 1589 1588\nf 1586 1585 1590 1589\nf 1585 1584 1591 1590\nf 1584 1587 1588 1591\nf 1592 1593 1594 1595\nf 1596 1597 1598 1599\nf 1595 1594 1597 1596\nf 1594 1593 1598 1597\nf 1593 1592 1599 1598\nf 1592 1595 1596 1599\nf 1600 1601 1602 1603\nf 1604 1605 1606 1607\nf 1603 1602 1605 1604\nf 1602 1601 1606 1605\nf 1601 1600 1607 1606\nf 1600 1603 1604 1607\nf 1608 1609 1610 1611\nf 1612 1613 1614 1615\nf 1611 1610 1613 1612\nf 1610 1609 1614 1613\nf 1609 1608 1615 1614\nf 1608 1611 1612 1615\nf 1616 1617 1618 1619\nf 1620 1621 1622 1623\nf 1619 1618 1621 1620\nf 1618 1617 1622 1621\nf 1617 1616 1623 1622\nf 1616 1619 1620 1623\nf 1624 1625 1626 1627\nf 1628 1629 1630 1631\nf 1627 1626 1629 1628\nf 1626 1625 1630 1629\nf 1625 1624 1631 1630\nf 1624 1627 1628 1631\nf 1632 1633 1634 1635\nf 1636 1637 1638 1639\nf 1635 1634 1637 1636\nf 1634 1633 1638 1637\nf 1633 1632 1639 1638\nf 1632 1635 1636 1639\nf 1640 1641 1642 1643\nf 1644 1645 1646 1647\nf 1643 1642 1645 1644\nf 1642 1641 1646 1645\nf 1641 1640 1647 1646\nf 1640 1643 1644 1647\nf 1648 1649 1650 1651\nf 1652 1653 1654 1655\nf 1651 1650 1653 1652\nf 1650 1649 1654 1653\nf 1649 1648 1655 1654\nf 1648 1651 1652 1655\nf 1656 1657 1658 1659\nf 1660 1661 1662 1663\nf 1659 1658 1661 1660\nf 1658 1657 1662 1661\nf 1657 1656 1663 1662\nf 1656 1659 1660 1663\nf 1664 1665 1666 1667\nf 1668 1669 1670 1671\nf 1667 1666 1669 1668\nf 1666 1665 1670 1669\nf 1665 1664 1671 1670\nf 1664 1667 1668 1671\nf 1672 1673 1674 1675\nf 1676 1677 1678 1679\nf 1675 1674 1677 1676\nf 1674 1673 1678 1677\nf 1673 1672 1679 1678\nf 1672 1675 1676 1679\nf 1680 1681 1682 1683\nf 1684 1685 1686 1687\nf 1683 1682 1685 1684\nf 1682 1681 1686 1685\nf 1681 1680 1687 1686\nf 1680 1683 1684 1687\nf 1688 1689 1690 1691\nf 1692 1693 1694 1695\nf 1691 1690 1693 1692\nf 1690 1689 1694 1693\nf 1689 1688 1695 1694\nf 1688 1691 1692 1695\nf 1696 1697 1698 1699\nf 1700 1701 1702 1703\nf 1699 1698 1701 1700\nf 1698 1697 1702 1701\nf 1697 1696 1703 1702\nf 1696 1699 1700 1703\nf 1704 1705 1706 1707\nf 1708 1709 1710 1711\nf 1707 1706 1709 1708\nf 1706 1705 1710 1709\nf 1705 1704 1711 1710\nf 1704 1707 1708 1711\nf 1712 1713 1714 1715\nf 1716 1717 1718 1719\nf 1715 1714 1717 1716\nf 1714 1713 1718 1717\nf 1713 1712 1719 1718\nf 1712 1715 1716 1719\nf 1720 1721 1722 1723\nf 1724 1725 1726 1727\nf 1723 1722 1725 1724\nf 1722 1721 1726 1725\nf 1721 1720 1727 1726\nf 1720 1723 1724 1727\nf 1728 1729 1730 1731\nf 1732 1733 1734 1735\nf 1731 1730 1733 1732\nf 1730 1729 1734 1733\nf 1729 1728 1735 1734\nf 1728 1731 1732 1735\no pvc\nusemtl pvc\nf 1736 1737 1738 1739\nf 1740 1741 1742 1743\nf 1739 1738 1741 1740\nf 1738 1737 1742 1741\nf 1737 1736 1743 1742\nf 1736 1739 1740 1743\nf 1743 1742 1741 1740\nf 1744 1745 1746 1747\nf 1740 1741 1745 1744\nf 1741 1742 1746 1745\nf 1742 1743 1747 1746\nf 1743 1740 1744 1747\nf 1747 1746 1745 1744\nf 1748 1749 1750 1751\nf 1744 1745 1749 1748\nf 1745 1746 1750 1749\nf 1746 1747 1751 1750\nf 1747 1744 1748 1751\nf 1751 1750 1749 1748\nf 1752 1753 1754 1755\nf 1748 1749 1753 1752\nf 1749 1750 1754 1753\nf 1750 1751 1755 1754\nf 1751 1748 1752 1755\nf 1755 1754 1753 1752\nf 1756 1757 1758 1759\nf 1752 1753 1757 1756\nf 1753 1754 1758 1757\nf 1754 1755 1759 1758\nf 1755 1752 1756 1759\nf 1760 1761 1762 1763\nf 1764 1765 1766 1767\nf 1763 1762 1765 1764\nf 1762 1761 1766 1765\nf 1761 1760 1767 1766\nf 1760 1763 1764 1767\nf 1767 1766 1765 1764\nf 1768 1769 1770 1771\nf 1764 1765 1769 1768\nf 1765 1766 1770 1769\nf 1766 1767 1771 1770\nf 1767 1764 1768 1771\nf 1771 1770 1769 1768\nf 1772 1773 1774 1775\nf 1768 1769 1773 1772\nf 1769 1770 1774 1773\nf 1770 1771 1775 1774\nf 1771 1768 1772 1775\nf 1775 1774 1773 1772\nf 1776 1777 1778 1779\nf 1772 1773 1777 1776\nf 1773 1774 1778 1777\nf 1774 1775 1779 1778\nf 1775 1772 1776 1779\nf 1779 1778 1777 1776\nf 1780 1781 1782 1783\nf 1776 1777 1781 1780\nf 1777 1778 1782 1781\nf 1778 1779 1783 1782\nf 1779 1776 1780 1783\no sietka\nusemtl sietka\nf 1107 1784 1785 1786\nf 1784 1787 1788 1785\nf 1787 1789 1790 1788\nf 1789 1791 1792 1790\nf 1791 1793 1794 1792\nf 1793 1795 1796 1794\nf 1795 1797 1798 1796\nf 1797 1799 1800 1798\nf 1799 1801 1802 1800\nf 1801 1150 1803 1802\nf 1150 1804 1803\nf 1150 1805 1804\nf 1150 1806 1805\nf 1150 1807 1806\nf 1086 1808 1809 1810\nf 1808 1811 1812 1809\nf 1811 1813 1814 1812\nf 1813 1815 1816 1814\nf 1815 1817 1818 1816\nf 1817 1819 1820 1818\nf 1819 1821 1822 1820\nf 1821 1823 1824 1822\nf 1823 1825 1826 1824\nf 1825 1827 1828 1826\nf 1827 1829 1828\nf 1827 1830 1829\nf 1827 1831 1830\nf 1827 1832 1831\nf 1086 1089 1833 1810\nf 1827 1834 1835 1832\nf 1089 1091 1836 1833\nf 1834 1837 1838 1835\nf 1091 1093 1839 1836\nf 1837 1840 1841 1838\nf 1093 1095 1842 1839\nf 1840 1843 1844 1841\nf 1095 1097 1845 1842\nf 1843 1140 1846 1844\nf 1097 1099 1847 1845\nf 1140 1142 1848 1846\nf 1099 1101 1849 1847\nf 1142 1144 1850 1848\nf 1101 1103 1851 1849\nf 1144 1146 1852 1850\nf 1103 1105 1853 1851\nf 1146 1148 1854 1852\nf 1105 1107 1786 1853\nf 1148 1150 1807 1854\n";
const plan={"jednotky":"metre, kilogramy, stupne","poznamka":"Vypočítané, nie odskúšané.","rozmery":{"dlzka":4.7,"sirka":1.35,"sirka_s_kanistrami":2.15,"ponor_plny":0.1533133380511608,"volny_bok":0.274},"hmotnost":{"spolu":504,"prazdny_trup":110,"polozky":{"trup":110,"zadak":90,"stred":90,"hacik":90,"motor a palivo":27,"kotva a laná":22,"výbava":35,"strieška a kanistre":20,"plachty":20}},"sedadla_x_od_zrkadla":{"zadak":0.32,"stred":1.75,"hacik":3},"objem_l":{"zadna_komora":169,"predna_komora":135,"pena":141},"zaplavenie_pri_naklone":{"bez_kanistrov":25,"s_kanistrami":28},"plachta":{"plocha_m2":6.1,"zmensena_m2":3.7,"max_vietor_kmh":22,"zmensit_od_kmh":16},"stabilita":[{"naklon":0,"bez_kanistrov":0,"s_kanistrami":0},{"naklon":1,"bez_kanistrov":26,"s_kanistrami":26},{"naklon":2,"bez_kanistrov":51,"s_kanistrami":51},{"naklon":3,"bez_kanistrov":77,"s_kanistrami":79},{"naklon":4,"bez_kanistrov":103,"s_kanistrami":134},{"naklon":5,"bez_kanistrov":129,"s_kanistrami":198},{"naklon":6,"bez_kanistrov":155,"s_kanistrami":263},{"naklon":7,"bez_kanistrov":182,"s_kanistrami":329},{"naklon":8,"bez_kanistrov":209,"s_kanistrami":394},{"naklon":9,"bez_kanistrov":236,"s_kanistrami":459},{"naklon":10,"bez_kanistrov":264,"s_kanistrami":525},{"naklon":11,"bez_kanistrov":293,"s_kanistrami":591},{"naklon":12,"bez_kanistrov":322,"s_kanistrami":657},{"naklon":13,"bez_kanistrov":352,"s_kanistrami":724},{"naklon":14,"bez_kanistrov":383,"s_kanistrami":792},{"naklon":15,"bez_kanistrov":415,"s_kanistrami":858},{"naklon":16,"bez_kanistrov":447,"s_kanistrami":921},{"naklon":17,"bez_kanistrov":477,"s_kanistrami":977},{"naklon":18,"bez_kanistrov":505,"s_kanistrami":1023},{"naklon":19,"bez_kanistrov":529,"s_kanistrami":1058},{"naklon":20,"bez_kanistrov":550,"s_kanistrami":1086},{"naklon":21,"bez_kanistrov":569,"s_kanistrami":1106},{"naklon":22,"bez_kanistrov":585,"s_kanistrami":1121},{"naklon":23,"bez_kanistrov":600,"s_kanistrami":1132},{"naklon":24,"bez_kanistrov":613,"s_kanistrami":1138},{"naklon":25,"bez_kanistrov":624,"s_kanistrami":1141},{"naklon":26,"bez_kanistrov":633,"s_kanistrami":1142},{"naklon":27,"bez_kanistrov":639,"s_kanistrami":1140},{"naklon":28,"bez_kanistrov":641,"s_kanistrami":1136},{"naklon":29,"bez_kanistrov":641,"s_kanistrami":1130},{"naklon":30,"bez_kanistrov":638,"s_kanistrami":1121}],"stabilita_jednotka":"N·m"};
const {buildCrew}=m.crew;
const {Parts}=m.parts;

const {sin, cos, PI, abs, sign} = Math;
const tau = PI * 2, center = plan.rozmery.dlzka / 2 - .07;
const draft = plan.rozmery.ponor_plny;
const local = ([x,y,z]) => [z, y - draft, center - x];
const blend = (a,b,f) => a.map((v,i)=>v+(b[i]-v)*f);
const paint = (color,k) => new T.Color(color).multiplyScalar(k);

// The reference exports use OBJ polygons, in metres with the bow on +X.
// Retain the named parts so each rig can share the same boat and crew.
function readParts(text) {
  const vertices = [null], parts = {};
  let list;
  for (const l of text.split('\n')) {
    if (l.startsWith('v ')) vertices.push(l.slice(2).trim().split(/\s+/).map(Number));
    if (l.startsWith('o ')) list = parts[l.slice(2).trim()] = [];
    if (l.startsWith('f ')) list.push(l.slice(2).trim().split(/\s+/).map(i=>vertices[parseInt(i,10)]));
  }
  return parts;
}

// Small offline decal sheet. No external fonts or network requests.
function paintSheet(){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=512;
  const c=canvas.getContext('2d');
  if(!c)return null;
  let seed=809;
  function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
  const rect=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  rect('#fff',0,0,1024,512);
  for(let i=0;i<2;i++){
    const y=i*84;
    const l=c.createLinearGradient(0,y,0,y+82);
    l.addColorStop(0,'#846146');l.addColorStop(.21,'#f1e7cf');l.addColorStop(.6,'#ebdfc4');l.addColorStop(1,'#96897c');
    rect(l,0,y,1024,83);
    rect('#3d3128',0,y+6,1024,2);rect('#523724',0,y+9,1024,1);
    rect('#243944',0,y+61,1024,4);rect('#af4826',0,y+66,1024,3);
    for(let k=0;k<2000;k++){
      rect(k%3?'#5c38221c':'#f9ffe82b',rand()*1024,y+rand()*74,1+rand()*rand()*42,rand()>.94?1.5:.6);
    }
    for(let x=14;x<1024;x+=46){
      rect('#543f2e',x,y+13,2,2);
      rect('#efddbc',x,y+15,2,1);
    }
    c.save();
    c.translate(i?231:793,y+50);
    c.transform(1,0,-.16,1,0,0);
    c.fillStyle='#192d30';c.textAlign='center';c.font='900 34px Arial, sans-serif';
    c.fillText('ČLNOTA',0,0,172);
    for(let j=0;j<3;j++)rect('#bd4523',-106+j*7,-24,5,24);
    c.restore();
    for(let k=0;k<230;k++)rect('#e3d5bd85',rand()*1024,y+rand()*62,rand()*12,rand());
  }
  c.save();
  c.translate(5,178);
  const W=297,H=198;
  ['#fffdf5','#11468e','#e32c28'].forEach((col,i)=>rect(col,0,i*H/3,W,H/3));
  c.beginPath();c.moveTo(60,39);c.lineTo(150,39);
  c.bezierCurveTo(154,111,150,126,105,154);
  c.bezierCurveTo(60,126,56,111,60,39);
  c.closePath();c.fillStyle='#d92324';c.fill();
  c.strokeStyle='#fffcf4';c.lineWidth=7;c.stroke();
  c.save();c.clip();rect('#fffdf5',100,48,10,75);
  for(const [w,y] of [[22,67],[32,87]]){
    c.fillStyle='#fffdf5';c.beginPath();c.moveTo(105-w,y-7);
    c.quadraticCurveTo(105,y-2,105+w,y-7);
    c.lineTo(105+w,y+7);c.quadraticCurveTo(105,y+2,105-w,y+7);c.fill();
  }
  c.fillStyle='#12498f';
  for(let i=-1;i<=1;i++){c.beginPath();c.ellipse(105+i*29,141,19,i?24:35,0,0,2*PI);c.fill();}
  c.restore();c.restore();
  rect('#1f2c30',315,180,118,116);
  c.fillStyle='#fff6dc';c.font='italic 900 106px Arial';c.textAlign='center';c.fillText('5',371,275);
  rect('#ee5929',326,284,95,5);
  // Fabric print shared between the full sail and its reefed form.
  rect('#f16d34',469,179,491,324);
  rect('#eb5b21',469,179,491,58);
  rect('#ffb754',469,237,491,7);
  rect('#fff3cb',469,244,491,133);
  rect('#ffd57e',469,377,491,7);
  c.save();c.translate(714,322);c.scale(1,.402);
  c.fillStyle='#202e32';
  c.beginPath();c.moveTo(-124,30);c.lineTo(-53,-63);c.lineTo(-30,-34);
  c.lineTo(15,-110);c.lineTo(66,-40);c.lineTo(82,-60);c.lineTo(141,30);c.fill();
  c.fillStyle='#fff3cb';
  c.beginPath();c.moveTo(-14,-39);c.lineTo(15,-89);c.lineTo(43,-48);c.lineTo(19,-62);c.lineTo(18,-45);c.lineTo(10,-53);c.fill();
  c.strokeStyle='#202e32';c.lineWidth=13;
  for(let j=0;j<2;j++){
    c.beginPath();for(let x=-118;x<124;x++)c.lineTo(x,56+j*23+sin(x*.09)*6);c.stroke();
  }
  c.restore();
  for(let k=0;k<6800;k++)rect(k%2?'#ffffff19':'#532b2414',470+rand()*486,180+rand()*316,1+rand()*3,rand()*1.7);
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;
  return tex;
}

function floatTanks(g,faces){
  const strap=0x202929;
  // Each exported canister is four planes. Follow its real bounds, replacing
  // the open planes with closed moulded shells, screw caps and lashings.
  for(let i=0;i<faces.length;i+=4){
    const pts=faces.slice(i,i+4).flat().map(local);
    const bounds=[0,1,2].map(n=>[Math.min(...pts.map(p=>p[n])),Math.max(...pts.map(p=>p[n]))]);
    const [x,y,z]=bounds.map(([a,b])=>(a+b)*.5);
    const [w,h,d]=bounds.map(([a,b])=>(b-a)*.5);
    const side=sign(x);
    g.loft([
      [y-h,w-.02,d-.02,x,z,0x195177],
      [y-h+.025,w,d,x,z,0x2a7196],
      [y+.065,w,d,x,z,0x4299bc],
      [y+h-.009,w-.022,d-.018,x,z,0x5ca7c5],
      [y+h,w-.04,d-.03,x,z,0x4291b5],
    ],0x31789f,12,.34);
    const lid=x+side*.079;
    g.rod([lid,y+h-.006,z],[lid,y+h+.021,z],.05,0x16385c,10);
    g.rod([lid,y+h+.018,z],[lid,y+h+.028,z],.046,0x275782,10);
    for(const j of [-1,1]){
      g.block([x+side*w,y-.008,z+j*.085],[.012,h*1.16,.019],0x246e90);
    }
    g.block([x-.053*side,y+h+.014,z],[.072,.022,.03],0x287293);
    for(const xo of [-.081,-.024])g.block([x+xo*side,y+h+.004,z],[.015,.026,.03],0x2e80a6);
    const a=[x+side*(w+.008),y-.003,z];
    g.block(a,[.016,.031,d*2+.016],strap);
    g.block([a[0]+side*.009,a[1]+.005,z],[.003,.004,d*2+.016],0x946636);
    const tie=z+.064;
    g.block([x+side*(w+.01),y-.002,tie],[.018,h*1.5,.026],strap);
    g.rod([x+side*(w+.01),y+h-.04,tie],[x+side*(w-.027),y+h+.004,tie],.015,strap,5);
    g.block([x-.050*side,y+h+.006,tie],[.425,.012,.026],strap);
    g.block([x-.262*side,y+h-.014,tie],[.013,.044,.026],strap);
    g.block([x-.241*side,y+h+.012,tie],[.027,.007,.041],0x5e5c4d);
    g.rod([x-.283*side,y-.057,tie],[x+.026*side,y-.095,tie],.012,strap,5);
    g.block([x+side*(w+.016),y+.033,tie],[.012,.025,.039],0x95836b);
  }
}

function luggage(g,x,y,z,w,d,col){
  g.loft([
    [y,w*.92,d*.9,x,z,0x373a2e],
    [y+.042,w,d,x,z,col],
    [y+.176,w*.95,d*.95,x+.008,z,col],
    [y+.224,w*.8,d*.76,x,z-.01,paint(col,1.1)]
  ],col,10,.42);
  for(const q of [-1,1]){
    const b=x+w*.54*q;
    const pts=[[b,y+.035,z+d],[b,y+.178,z+d*.928],[b,y+.225,z+d*.70-.01],
      [b,y+.225,z-d*.7-.01],[b,y+.17,z-d*.94],[b,y+.03,z-d]];
    for(let i=1;i<pts.length;i++)g.rod(pts[i-1],pts[i],.014,0x252b28,5);
    g.block([b,y+.229,z+.012],[.035,.016,.045],0x141d20);
  }
  g.rod([x-.07,y+.221,z],[x+.07,y+.221,z],.015,0x353628,6);
}

// Intersect the imported side panels with transverse sections of the boat.
// The inserts must follow the narrowing bow, especially when seen from above.
function hullWidths(parts) {
  const edges=parts.trup.filter(f=>f[0][2]>0&&f[0][1]===.152&&f[3][1]>.19);
  const stations=[...edges.map(f=>[f[0],f[3]]),[edges.at(-1)[1],edges.at(-1)[2]]];
  return (z,y)=>{
    let last;
    for(const [a,b] of stations) {
      const row=blend(a,b,(draft+y-a[1])/(b[1]-a[1]));
      if(row[0]>=center-z){
        if(!last)return row[2];
        const f=(center-z-last[0])/(row[0]-last[0]);
        return last[2]+(row[2]-last[2])*f;
      }
      last=row;
    }
    return last[2];
  };
}

function flooring(g,width){
  const divisions=11;
  const rails=[-1.422,-1.23,-1.04,-.83,-.57,-.27,.1,.51,.69,1.15,1.68];
  const colors=[0x724b2d,0x89613f,0x815439,0x845d39,0x805831,0x956945];
  for(let i=0;i<divisions;i++){
    const u=i/divisions,v=(i+1)/divisions;
    const c=colors[Math.min(i,divisions-1-i)];
    const p=(z,f)=>[width(z,.065)*.99*(f*2-1),.065,z];
    for(let k=1;k<rails.length;k++){
      const a=rails[k-1],b=rails[k];
      g.quad(p(a,u),p(a,v-.004),p(b,v-.004),p(b,u),c);
      g.quad(p(a,v-.004),p(a,v),p(b,v),p(b,v-.004),0x483120);
    }
  }
}

function hull(parts,mat,width){
  const g=new Parts();
  for(const points of parts.trup){
    if(points.every(p=>p[1]>.19)){
      g.face(points.map(local),0xc78849);
      continue;
    }
    const high=points.some(p=>p[1]>.19);
    const star=points.some(p=>p[2]>.01);
    const uv=high?points.map(([x,y])=>{
      const u=(x+.07)/4.7;
      return [5+1014*(star?u:1-u),(star?0:84)+(y>.19?1.5:80)];
    }):null;
    const q=points.map(local);
    g.face(q,high?0xffffff:0x263e40,uv);
    if(high&&points[0][0]<3.72){
      const inside=q.map(([x,y,z])=>[x*.98,y,z]);
      g.face(inside,0xb47845);
      g.quad(q[0],q[1],inside[1],inside[0],0x714327);
    }
  }
  for(const [id,col] of Object.entries({drevo_tmave:0x8c4c26,dno:0x502f21,
    zrkadlo:0xd9c4a0,lavice:0xc38b51,preglejka:0xb98043})){
    for(const f of parts[id]){
      const q=f.map(local);
      if(id==='lavice'||id==='preglejka'){
        for(const v of q){
          if(v[1]<.04)v[1]=.042;
          v[0]=sign(v[0])*width(v[2],v[1])*.99;
        }
      }
      g.face(q,col);
    }
  }
  g.block([0,.27,center+.070],[1.235,.051,.056],0x85451e);
  g.block([0,.027,center-.001],[.917,.18,.036],0x483225);
  // Brass corners and a second reinforcing strake on the transom.
  for(const s of [-1,1]){
    g.quad([s*.601,.265,2.353],[s*.57,.265,2.353],[s*.455,-.001,2.307],[s*.481,-.001,2.307],0x8e5732);
    g.rod([s*.497,.183,2.32],[s*.497,.183,2.35],.012,0x7d7462);
  }
  g.block([0,.191,center+.073],[.36,.213,.044],0x814729);
  // Longitudinal floor boards stand clear of ordinary wave crests.
  flooring(g,width);
  for(const station of [.32,1.75,3]){
    const high=station<1?.156:.106;
    const z=center-station;
    for(const side of [-1,1]){
      g.block([side*.4,high+.004,z],[.025,.008,.28],0x773f22);
      for(const offset of [-.111,.111])g.rod([side*.4,high,z+offset],[side*.4,high+.011,z+offset],.009,0xc0ad83,6);
    }
  }
  for(const s of [-1,1]){
    // stern handles and mooring ears
    g.block([s*.418,.3,2.351],[.138,.022,.047],0x243136);
    g.block([s*.418,.316,2.351],[.060,.019,.022],0x394147);
    g.block([s*.418,.331,2.351],[.132,.014,.025],0x938776);
    for(const k of [-1,1])g.rod([s*.421+k*.057,.236,2.338],[s*.421+k*.057,.236,2.36],.011,0x343435,7);
  }
  // Keep the vertex ranges so the offline GLB can unpack the fittings
  // without introducing draw calls in the game.
  const tankStart=g.pos.length/3;
  floatTanks(g,parts.kanistre);
  const tankEnd=g.pos.length/3;
  luggage(g,.353,.068,1.077,.127,.218,0x636749);
  luggage(g,-.356,.067,-.287,.124,.188,0x8e783e);
  // Transverse tarp roll, bound to the bow.
  g.rod([-.288,.495,-1.62],[.288,.495,-1.62],.118,0x545e48,11);
  for(const s of [-1,1]){
    g.rod([s*.138,.495,-1.62],[s*.176,.495,-1.62],.123,0x1e2b27,11);
    g.rod([s*.265,.495,-1.62],[s*.277,.495,-1.62],.118,0x333e32,11);
    g.rod([s*.162,.5,-1.5],[s*.32,.374,-1.523],.009,0x493d28,6);
  }
  g.block([0,.411,-2.059],[.135,.045,.099],0x273333);
  g.block([0,.449,-2.059],[.078,.04,.055],0x67675f);
  for(let k=0;k<2;k++){
    const y=.42+k*.014;
    for(let i=0;i<15;i++){
      const p=a=>[.102*sin(a),y-.037*cos(a),-1.865+.106*cos(a)];
      g.rod(p(i*tau/15),p((i+1)*tau/15),.009,0xcfac74,4);
    }
  }
  // Short, raked ensign staff. The cloth is animated separately.
  const staffStart=g.pos.length/3;
  g.rod([-.513,.167,2.19],[-.568,1.055,2.426],.014,0x86572d,7,.011);
  g.rod([-.55,.797,2.358],[-.57,1.053,2.426],.012,0xd3a85e,7);
  g.ball([-.57,1.059,2.427],[.023,.022,.023],0xe9b657,7,3);
  const mesh=g.mesh(mat,'Člnota • trup a výstroj');
  mesh.userData.fittings={tankStart,tankEnd,tankCount:parts.kanistre.length/4,staffStart};
  return mesh;
}

function motor(parts,mat) {
  const g=new Parts();
  const bounds=parts.motor.flat().map(local);
  const y0=Math.min(...bounds.map(p=>p[1]));
  const y1=Math.max(...bounds.map(p=>p[1]));
  const z=(Math.max(...bounds.map(p=>p[2]))+Math.min(...bounds.map(p=>p[2])))*.5;
  for(const f of parts.motor_noha)g.face(f.map(local),0x212b32);
  g.loft([[-.17,.029,.064,0,z,0x1a292b],[.124,.049,.051,0,z,0x2c363a],
    [.203,.067,.088,0,z-.01,0x232e33],[y0,.097,.117,0,z,0x1e272d],
    [y0+.032,.125,.132,0,z,0x333436],[y0+.048,.124,.147,0,z,0x811f1a],
    [y0+.064,.128,.145,0,z,0xb22920],[y1-.043,.123,.14,0,z-.005,0xda3823],
    [y1-.01,.105,.127,0,z-.01,0xea4b34],[y1,.082,.10,0,z-.01,0xd83722]],0x262b30,12,.42);
  g.block([0,y1-.077,z+.134],[.139,.058,.019],0x251e1d);
  g.block([0,y1-.077,z+.145],[.122,.009,.009],0x463935);
  g.block([0,y1-.171,z+.146],[.167,.077,.006],0x913022);
  const a=.048,b=y1-.178,d=z+.15;
  g.quad([-a,b+a,d],[a,b+a,d],[a,b-a,d],[-a,b-a,d],0xffffff,[[318,183],[430,183],[430,292],[318,292]]);
  for(const s of [-1,1]){
    g.block([s*.077,.213,2.371],[.038,.171,.089],0x212828);
    g.block([s*.119,y1-.133,z],[.013,.028,.205],0xecdcb6);
    g.block([s*.125,y1-.125,z],[.006,.007,.21],0x273437);
  }
  g.rod([0,.341,z-.03],[.248,.352,2.268],.021,0x1c2426,8);
  g.rod([.248,.352,2.268],[.302,.344,2.062],.024,0x272d2c,8);
  return g.mesh(mat,'Dvojtakt • 5 koní');
}

function fitRig(parts,roof,mat) {
  const g=new Parts();
  const colors={stoziar:0x9ea5a4,pvc:0x3e5557,laty_lana:0xe8c491,acka:0x606966};
  for(const [id,col] of Object.entries(colors)){
    for(const f of parts[id]||[]){
      if(roof&&id==='laty_lana'&&f.some(v=>v[0]>5))continue;
      g.face(f.map(local),col);
    }
  }
  if(!roof){
    for(const f of parts.drevo_tmave){
      if(f.some(v=>v[1]>1.1)||f.every(v=>abs(v[0]-2.8)<.065))g.face(f.map(local),0x965129);
    }
    for(const f of parts.preglejka){
      if(f.some(v=>v[0]<2.31))g.face(f.map(local),0x825131);
    }
    for(const y of [.302,1.608,3.019]){
      g.rod([0,y,center-2.8],[0,y+.045,center-2.8],.044,0x243338,8);
    }
  }
  for(const f of parts.plachta_a.concat(parts.plachta_b)){
    const uv=f.map(([x,y,z])=>{
      let u,v;
      if(roof){
        u=.5-z/1.52;
        v=(x-.02)/(3.3+.20*z/.76);
      }else{
        u=(.35-(x-2.8)*cos(-.6)+(z+.055)*sin(-.6))/1.86;
        v=(y-1.3)/(3.1+.4*u);
      }
      return [471+u*486,500-v*319];
    });
    g.face(f.map(local),0xffffff,uv);
  }
  const mesh=g.mesh(mat,roof?'Plachta nad táborom':'Plachta s latami');
  const attr=mesh.geometry.attributes.position;
  const xyz=attr.array.slice();
  let bend=-1,fold=1;
  function update(t,wind,reef,dt){
    const target=wind>0?1:-1;
    const turn=(target===bend?0:1-Math.exp(-dt*5));
    bend+=(target-bend)*turn;
    const fraction=reef?plan.plachta.zmensena_m2/plan.plachta.plocha_m2:1;
    fold+=(fraction-fold)*(1-Math.exp(-dt*9));
    const flex=.004+.018*Math.min(1,abs(wind)/22);
    const angle=(bend+1)*-.60;
    const cs=cos(angle),sn=sin(angle);
    const y0=1.3-draft;
    for(let i=0;i<xyz.length;i+=3){
      const x=xyz[i],y=xyz[i+1],z=xyz[i+2];
      if(y<.46){
        if(z>1.82&&x>.10&&x<.14) {
          attr.array[i]=x-.12+bend*.544;
          attr.array[i+1]=y-.05;
        }
        continue;
      }
      const l=z-(center-2.8);
      // Horizontal rotation about the mast, with a small billow in the leech.
      const gust=flex*Math.min(1,abs(l))*sin(t*3.1+z*2.82+y*1.16);
      attr.array[i]=x*cs-l*sn+gust;
      attr.array[i+1]=y>y0?y0+(y-y0)*fold:y;
      attr.array[i+2]=center-2.8+x*sn+l*cs;
    }
    attr.needsUpdate=true;
    mesh.geometry.computeVertexNormals();
  }
  return {mesh,update};
}

function ensign(mat) {
  const g=new Parts();
  const point=(u,v)=>[u,v,0];
  const uv=([u,v])=>[6+u*295,180+v*194];
  for(let i=0;i<17;i++)for(let j=0;j<5;j++){
    const f=[point(i/17,j/5),point((i+1)/17,j/5),point((i+1)/17,(j+1)/5),point(i/17,(j+1)/5)];
    g.face(f,0xffffff,f.map(uv));
  }
  const mesh=g.mesh(mat,'Slovenská vlajka');
  const position=mesh.geometry.attributes.position;
  const orig=position.array.slice();
  function update(t,speed,wind) {
    const power=Math.min(1,.035*speed+.021*abs(wind));
    const curl=.44+power*.22+.28*Math.min(1,wind/21);
    for(let i=0;i<orig.length;i+=3){
      const u=orig[i],v=orig[i+1],phase=13*u+1.6*v-8.3*t;
      const wave=(sin(phase)+.35*sin(phase*1.8))*(.012+.035*power)*u;
      position.array[i]=-.567+.019*v-u*.436*cos(curl)+wave*sin(curl);
      position.array[i+1]=1.034-.293*v-u*(.12-.081*power)+.018*u*sin(phase*.75);
      position.array[i+2]=2.421-.08*v+u*.44*sin(curl)+wave*cos(curl);
    }
    position.needsUpdate=true;
    mesh.geometry.computeVertexNormals();
  }
  return {mesh,update};
}

function bilge(width) {
  const g=new Parts();
  const rails=[-1.417,-1.12,-.915,-.58,-.32,.1,.374,.686,1.07,1.673];
  for(let i=1;i<rails.length;i++){
    const a=rails[i-1],b=rails[i];
    const r=width(a,.10)*.973,s=width(b,.10)*.973;
    g.quad([-r,0,a],[r,0,a],[s,0,b],[-s,0,b],0x508996);
  }
  // Blend on top of the opaque interior, before the river depth mask.
  const m=g.mesh(new T.MeshPhongMaterial({vertexColors:true,opacity:.8,depthWrite:false,side:T.DoubleSide,
    blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor}),'Voda v člne');
  m.castShadow=false;
  m.renderOrder=.5;
  return m;
}

function waterMask(width){
  // Close the opening just under the gunwales for the water pass only.
  // The river (order 2) can still wash over a submerged rail in a hard turn.
  const g=new Parts(),y=.244;
  const p=(s,z)=>[s*width(z,y)*.989,y,z];
  const rails=[-1.52,-1.34,-1.12,-.915,-.58,-.32,.1,.374,.686,1.07,1.673,2.104,2.284];
  for(let i=1;i<rails.length;i++){
    const a=rails[i-1],b=rails[i];
    g.quad(p(-1,a),p(1,a),p(1,b),p(-1,b),0xffffff);
  }
  const m=g.mesh(new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false}),'Prierez pod obrubou');
  m.castShadow=m.receiveShadow=false;
  m.renderOrder=1;
  return m;
}

// Equipment bought in port is visible on the actual model. Every fixed
// addition shares one geometry, with its index list changed only in port.
function fittedGear(mat,width){
  const g=new Parts(),ranges=[];
  const section=(name,draw)=>{
    const from=g.pos.length/3;
    draw();
    ranges.push({name,from,end:g.pos.length/3});
  };
  section('armor',()=>{
    for(const s of [-1,1]){
      g.block([s*.245,-.145,.362],[.041,.039,3.54],0x383c3e);
      g.rod([s*.245,-.145,-1.401],[s*.188,-.056,-1.662],.02,0x353c3e,5,.018);
      const runner=(z,y)=>[s*(width(z,y)+.006),y,z];
      for(let j=0;j<20;j++){
        const a=-1.988+j*.213,b=a+.213;
        g.quad(runner(a,.013),runner(a,.045),runner(b,.045),runner(b,.013),0x3c4748);
        if(j%2===0)g.rod(runner(a,.023),runner(a,.035),.008,0xdac194,5);
      }
      g.block([s*.388,.056,2.322],[.216,.064,.023],0x364043);
      g.rod([s*.423,.055,2.329],[s*.423,.055,2.341],.011,0xc0ad85,6);
    }
  });
  section('pump',()=>{
    g.rod([.364,.069,1.479],[.364,.115,1.479],.094,0x223337,10);
    g.rod([.364,.115,1.479],[.364,.221,1.479],.088,0xd7d5b9,10,.075);
    g.rod([.364,.221,1.479],[.364,.269,1.479],.074,0xe54422,10,.058);
    const pipe=[[.36,.157,1.48],[.468,.161,1.48],[.549,.315,1.48],
      [.602,.331,1.48],[.722,.329,1.48],[.768,.283,1.48]];
    for(let i=1;i<pipe.length;i++)g.rod(pipe[i-1],pipe[i],.023,0xd8d4b8,7);
    g.block([.627,.328,1.48],[.042,.059,.054],0x272d2e);
    g.rod([.752,.297,1.48],[.774,.274,1.48],.027,0x242a2c,7);
  });
  section('prop',()=>{
    // Brass propeller and the matching gold identification bands.
    g.rod([0,-.116,2.472],[0,-.116,2.592],.029,0xe0a44c,9,.022);
    for(let j=0;j<3;j++){
      const a=j*tau/3;
      const p=(r,t,z)=>[cos(a+t)*r,sin(a+t)*r-.116,z];
      g.quad(p(.01,0,2.527),p(.099,.106,2.521),p(.089,.72,2.56),p(.014,.94,2.551),0xe5a344);
    }
    for(const s of [-1,1]){
      g.block([s*.081,.359,2.595],[.013,.071,.011],0xffc241);
      g.block([s*.044,.537,2.437],[.026,.007,.176],0xffba39);
    }
    g.rod([0,.146,2.456],[0,.177,2.456],.063,0xd79c43,9);
  });
  section('rope',()=>{
    g.block([-.40,.092,1.154],[.178,.045,.244],0x263839);
    for(let k=0;k<4;k++){
      const a=1.094+k*.039;
      g.rod([-.402,.189,a],[-.402,.189,a+.043],.087,0xd7b375,10);
    }
    for(const z of [1.078,1.253])g.rod([-.402,.189,z],[-.402,.189,z+.015],.101,0x313a3d,10);
    g.rod([-.402,.189,1.055],[-.402,.189,1.275],.029,0xbb8344,8);
  });
  section('tackle',()=>{
    for(const y of [.394,1.072]){
      g.rod([.041,y,-.52],[.106,y,-.52],.052,0xefaf4b,10);
      g.rod([.104,y,-.52],[.114,y,-.52],.038,0x264445,10);
      g.rod([0,y,-.52],[.046,y,-.52],.024,0x485453,6);
    }
    for(const z of [-.566,-.491])g.rod([.086,.395,z],[.086,1.076,z],.007,0xd2a053,6);
  });
  const mesh=g.mesh(mat,'Výbava z prístavu');
  const geo=mesh.geometry;
  const index=new T.Uint16BufferAttribute(new Uint16Array(geo.attributes.position.count),1);
  geo.setIndex(index);
  let flags=-1;
  function update(gear,sailing){
    let mask=0;
    for(let i=0;i<ranges.length;i++){
      const {name}=ranges[i];
      if(name==='tackle'?sailing&&gear.includes('rope'):gear.includes(name))mask|=1<<i;
    }
    if(mask===flags)return;
    flags=mask;
    mesh.visible=mask!==0;
    let count=0;
    for(let i=0;i<ranges.length;i++){
      if(!(mask&(1<<i)))continue;
      const {from,end}=ranges[i];
      for(let v=from;v<end;v++)index.array[count++]=v;
    }
    geo.setDrawRange(0,count);
    index.needsUpdate=true;
  }
  return {mesh,update};
}

const NO_GEAR=[];
function makeBoat(){
  const root=new T.Group();
  root.name='Člnota';
  const base=readParts(shell),cloth=readParts(rig),cover=readParts(canopy);
  const texture=paintSheet();
  const solid=new T.MeshLambertMaterial({vertexColors:true,map:texture,side:T.DoubleSide});
  const width=hullWidths(base);
  const body=hull(base,solid,width),outboard=motor(base,solid),flag=ensign(solid),flood=bilge(width);
  const crew=buildCrew(new Parts(),base.padla,solid,plan,center);
  const sail=fitRig(cloth,false,solid),roof=fitRig(cover,true,solid);
  const upgrades=fittedGear(solid,width),mask=waterMask(width);
  root.add(body,outboard,flag.mesh,crew.mesh,sail.mesh,roof.mesh,flood,upgrades.mesh,mask);
  let prev='';
  function update({time=0,dt=0,mode='paddle',speed=0,steer=0,lean=0,wind=0,showCrew=true,water=0,stroke=.6,gear=NO_GEAR,bailing=0}={}){
    crew.mesh.visible=!!showCrew;
    sail.mesh.visible=mode==='sail'||mode==='reef';
    roof.mesh.visible=mode==='roof';
    flood.visible=water>1;
    if(flood.visible){
      flood.position.y=.068+water*.00142+.003*sin(time*4);
      flood.rotation.z=lean*.032;
    }
    upgrades.update(gear,sail.mesh.visible);
    if(crew.mesh.visible)crew.update(time,dt,mode,speed,steer,lean,stroke,bailing,gear.includes('paddle'));
    flag.update(time,speed,wind);
    if(sail.mesh.visible)sail.update(time,wind,mode==='reef',prev==='sail'||prev==='reef'?dt:1);
    outboard.position.y=mode==='motor'?.002*sin(time*72):0;
    prev=mode;
  }
  update();
  function dispose(){
    root.removeFromParent();
    root.traverse(m=>{m.geometry?.dispose();m.skeleton?.dispose();});
    texture?.dispose();solid.dispose();flood.material.dispose();mask.material.dispose();
    root.clear();
  }
  return {root,update,dispose};
}

return {makeBoat};})();
m.audio=(()=>{// Člnota • Od Váhu k moru. Every sound, including the instruments, is made here.
// No timers drive the soundtrack. Short lookahead on the audio clock preserves
// the groove across changes in rendering frame rate.
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, Number.isFinite(x) ? x : a));
const hz = note => 440 * 2 ** ((note - 69) / 12);
const rng = seed => () => {
  seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
  return (seed >>> 0) / 4294967296;
};

function gain(ctx, output, level = 1) {
  const g = ctx.createGain();
  g.gain.value = level;
  g.connect(output);
  return g;
}

function filter(ctx, output, type, frequency, q = 0.7) {
  const f = ctx.createBiquadFilter();
  f.type = type; f.frequency.value = frequency; f.Q.value = q;
  f.connect(output);
  return f;
}

function pan(ctx, output, x) {
  if (!ctx.createStereoPanner || !x) return output;
  const p = ctx.createStereoPanner();
  p.pan.value = clamp(x, -1, 1);
  p.connect(output);
  return p;
}

function peakNormalise(data, level = 1) {
  let peak = 0.0001;
  for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]));
  const k = level / peak;
  for (let i = 0; i < data.length; i++) data[i] *= k;
}

// One steel string with bridge/body resonances. The partials are very slightly
// inharmonic and damp independently. Notes are cached, never decoded from disk.
function stringNote(ctx, midi) {
  const sr = 24000, f = hz(midi), random = rng(midi * 318123);
  const buffer = ctx.createBuffer(1, sr * 3, sr), data = buffer.getChannelData(0);
  const pick = 0.178 + random() * 0.053;
  const decay = 0.89 * (144 / f) ** 0.24;
  const body = (h, peak, width) => 1 / (1 + ((h - peak) / width) ** 2);
  for (let n = 1; n <= 35; n++) {
    const h = n * f * Math.sqrt(1 + 0.000044 * (n * n - 1));
    if (h > 8400) break;
    const power = 0.59 + 0.46 * body(h, 108, 24) + 0.51 * body(h, 201, 49) +
      0.26 * body(h, 410, 65) + 0.18 * body(h, 810, 260);
    const amp = power * Math.sin(n * Math.PI * pick) * (0.93 + 0.1 * random()) / n ** 1.17;
    const length = decay / (1 + 0.04 * (n - 1) ** 1.59 + 0.00015 * h);
    const w = TAU * h / sr, r = Math.exp(-1 / (sr * length));
    const a = 2 * r * Math.cos(w), b = r * r;
    const phase = random() * 0.45;
    let x = amp * Math.sin(phase), y = amp * Math.sin(phase - w) / r;
    const end = Math.min(data.length, Math.floor(7.5 * length * sr));
    for (let i = 0; i < end; i++) {
      data[i] += x;
      const next = a * x - b * y; y = x; x = next;
    }
  }
  // Fingertip brushing the winding, then a short pick noise.
  let grain = 0;
  for (let i = 0; i < 1440; i++) {
    grain += 0.72 * (random() - 0.5 - grain);
    data[i] = (data[i] + grain * 0.37 * Math.exp(-i / 294)) * Math.min(1, i / 56);
  }
  for (let i = 1; i < 1200; i++) data[data.length - i] *= i / 1200;
  peakNormalise(data);
  return buffer;
}

// Combustion pressure pulses. Outboard: single cylinder firing once per turn.
// Car: four cylinders firing in pairs per revolution, with a warmer muffler.
// Three reusable impulse responses avoid doing costly per-sample trig on load.
function engine(ctx, car) {
  const sr = 24000, cycles = car ? 200 : 128;
  const buffer = ctx.createBuffer(1, sr * 2, sr);
  const data = buffer.getChannelData(0), random = rng(car ? 131497 : 90117);
  const impulses = [];
  for (let k = 0; k < 3; k++) {
    const wave = new Float32Array(1380);
    for (let s = 0; s < wave.length; s++) {
      const t = s / sr, p = TAU * t;
      wave[s] = car ?
        Math.sin(p * (82 + k * 1.5)) * Math.exp(-t * 64) +
        Math.sin(p * 159) * 0.51 * Math.exp(-t * 137) +
        Math.sin(p * 301) * 0.34 * Math.exp(-t * 180) +
        Math.sin(p * 473) * 0.16 * Math.exp(-t * 245) +
        Math.sin(p * 720) * 0.11 * Math.exp(-t * 313) :
        Math.sin(p * (108 + k * 2.3 + 36 * Math.exp(-t * 440))) * Math.exp(-t * 89) +
        Math.sin(p * 216) * 0.49 * Math.exp(-t * 129) +
        Math.sin(p * 307) * 0.33 * Math.exp(-t * 165) +
        Math.sin(p * 563) * 0.19 * Math.exp(-t * 257) +
        Math.sin(p * 1080) * 0.125 * Math.exp(-t * 387);
    }
    impulses.push(wave);
  }
  let drift = 0;
  for (let i = 0; i < cycles; i++) {
    drift = drift * 0.76 + (random() - 0.5) * (car ? 1.4 : 3.9);
    const start = Math.round(i * data.length / cycles + drift + (car ? 2 : 5) * Math.sin(i * TAU * 4 / cycles));
    const strength = car ? [1,0.93,0.98,0.89][i % 4] * (0.95 + 0.093 * random()) :
      (0.78 + 0.36 * random()) * (i % 2 ? 0.93 : 1);
    const wave = impulses[Math.floor(random() * 3)];
    for (let s = 0; s < wave.length; s++) {
      const slap = s < 64 ? (1 - s / 64) * (random() - 0.5) * (car ? 0.062 : 0.27) : 0;
      data[(start + s + data.length) % data.length] += strength * (wave[s] + slap);
    }
  }
  let dc = 0;
  for (let i = 0; i < data.length; i++) {
    dc += (data[i] - dc) * 0.008;
    data[i] = Math.tanh((data[i] - dc) * (car ? 1.28 : 0.98));
  }
  peakNormalise(data);
  return buffer;
}

// Tiny trapped air bubbles ringing at different frequencies as they rise.
// Overlap the chirps in a common texture, then play different sections at
// different rates for drops, the bow wave and the scoop of each paddle.
function water(ctx) {
  const sr = 24000, buffer = ctx.createBuffer(1, sr * 2, sr);
  const data = buffer.getChannelData(0), random = rng(228173);
  for (let i = 0; i < 720; i++) {
    const start = Math.floor(random() * data.length);
    const f = 265 + 3170 * random() ** 2.3, duration = 0.073 * (495 / f) ** 0.49;
    const amp = (0.25 + 0.72 * random()) / (1 + f * 0.00069);
    const decay = Math.exp(-6 / (duration * sr));
    const w = TAU * f / sr;
    let a = 0, d = amp;
    for (let j = 0; j < duration * sr; j++) {
      a += w * (1 + 0.28 * j / (duration * sr));
      data[(start + j) % data.length] += d * Math.sin(a) * Math.min(j / 26, 1);
      d *= decay;
    }
  }
  peakNormalise(data);
  return buffer;
}

// Drop D voicings. Each bar has twelve sixteenths (6/8). Played by two
// guitars with separate picks and a bowed bass, not a random note generator.
const CHORDS = [
  [38,45,50,53,57,62,64], [34,41,46,50,53,57,62], [41,48,53,57,60,65,67],
  [36,43,48,52,55,60,62], [43,50,55,58,62,65,69], [38,45,50,57,62,64,69],
  [33,40,45,52,55,61,64], [38,45,50,54,57,62,64],
];
const JOURNEY = [
  0,1,2,3, 0,1,4,5, 0,2,3,4, 1,3,5,5,
  1,2,0,3, 1,4,6,6, 0,1,2,3, 4,1,6,5
];
const STORM = [0,5,1,4,0,3,1,6];
const LAND = [7,4,1,3,7,3,4,7];
const PICKS = [
  [[0,0],[2,2],[4,4],[6,1],[9,3],[10,2]],
  [[0,0],[3,3],[4,4],[6,1],[8,2],[10,4]],
  [[0,0],[2,2],[4,3],[6,1],[8,5],[10,4]],
  [[0,0],[2,2],[4,4],[7,1],[8,3]],
];
// [start, note, duration in sixteenths]. The opening rise returns at the sea.
const THEME = [
  [[0,62,3],[3,65,2.4],[6,69,5.8]],
  [[0,65,5],[6,64,2],[8,62,4]],
  [[0,60,5],[5,62,1.3],[6,65,6]],
  [[0,64,7.5],[8,60,2],[10,57,2]],
  [[0,62,9],[10,57,1.6]],
  [[0,58,4.7],[5,60,1.3],[6,62,6]],
  [[0,55,3],[3,58,2],[6,60,3.8],[10,57,1.9]],
  [[0,50,10]],
  [[1,57,4],[6,62,3.6],[10,64,2]],
  [[0,65,7.4],[8,60,2],[10,57,2]],
  [[0,55,5],[6,60,5],[11,62,1]],
  [[0,58,3.2],[4,57,1.7],[6,55,5]],
  [[0,53,6],[6,58,3.5],[10,62,2]],
  [[0,60,4.5],[6,55,5]],
  [[0,57,6],[6,52,5]],
  [[0,50,10]],
];


const INTERVAL = {
  click:0.03, carhorn:0.28, horn:1.55, thunder:0.55, bail:0.26,
  splash:0.11, mode:0.08, fish:0.21, upgrade:0.1, fail:0.9, win:0.9,
};
const FOCUS = {
  gate:0.35, pickup:0.29, rescue:0.67, crash:0.33, horn:1.06, miss:0.23,
  good:0.195, bad:0.22, upgrade:0.36, arrival:0.86, win:1.4, fail:1.39,
};

class Sound {
  constructor() {
    this.ctx = null;
    this.opts = {volume: 0.82, music: 0.65, muted: false};
    this.frame = {scene: 'menu'};
    this.hidden = false;
    this.paddle = 0;
    this._hide = () => this._visibility(true);
    this._show = () => this._visibility(!!globalThis.document?.hidden);
  }

  init() {
    // Must run in a user gesture, including the first click after a blocked
    // autoplay attempt on iOS. The game also works with no AudioContext.
    const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Ctx || this.failed) return;
    if (!this.ctx) {
      try {
        this.ctx = new Ctx({latencyHint: 'interactive'});
        this._setup();
        globalThis.document?.addEventListener('visibilitychange', this._show);
        globalThis.addEventListener?.('pagehide', this._hide);
        globalThis.addEventListener?.('pageshow', this._show);
        this._show();
      } catch {
        this.dispose();
        this.failed = true;
        return;
      }
    }
    if (!this.hidden && this.ctx.state !== 'running') {
      try { this.ctx.resume()?.catch(() => {}); } catch { /* gesture required */ }
    }
  }

  set(options = {}) {
    const o = this.opts;
    const {volume, music, muted} = o;
    if (Number.isFinite(options.volume)) o.volume = clamp(options.volume);
    if (Number.isFinite(options.music)) o.music = clamp(options.music);
    if ('muted' in options) o.muted = !!options.muted;
    if (volume !== o.volume || music !== o.music || muted !== o.muted) this._levels();
  }

  _levels() {
    if (!this.master) return;
    const t = this.ctx.currentTime;
    const target = this.hidden || this.opts.muted ? 0 : this.opts.volume;
    for (const [param, value] of [[this.master.gain, target], [this.music.gain, this.opts.music]]) {
      const current = param.value;
      param.cancelScheduledValues(t);
      param.setValueAtTime(current, t);
      param.linearRampToValueAtTime(value, t + 0.031);
    }
  }

  _visibility(hidden) {
    this.hidden = hidden;
    this._levels();
    clearTimeout(this.sleep);
    // Fading comes before suspend so switching windows cannot produce a click.
    if (hidden) {
      this.sleep = setTimeout(() => {
        if (this.ctx && this.hidden) this.ctx.suspend().catch(() => {});
      }, 75);
    } else if (this.ctx?.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  dispose() {
    clearTimeout(this.sleep);
    globalThis.document?.removeEventListener('visibilitychange', this._show);
    globalThis.removeEventListener?.('pagehide', this._hide);
    globalThis.removeEventListener?.('pageshow', this._show);
    if (this.ctx) {
      try { this.ctx.close()?.catch(() => {}); } catch { /* already closed */ }
    }
    this.ctx = this.master = this.surf = this.music = this.cues = this.focus = null;
    this.score = this.ambience = this.steel = null;
    this.loops = this.strings = this.noise = this.liquid = this.notes = null;
  }

  _setup() {
    const c = this.ctx;
    this.random = rng(47831);
    this.strings = new Map();
    this.notes = []; this.foot = 0; this.gear = 0; this.shift = 0;
    this.loops = {};
    this.clocks = {}; this.cueTimes = Object.create(null);
    this.nextBar = 0; this.bar = 0; this.lastScene = '';
    this.gateStep = 0; this.lastGate = -10; this.lastHit = -10;
    this.nextMix = 0; this.lastDrive = '';

    // The soft ceiling remains strictly below full scale even during a
    // collision, a thunderclap and a horn at once.
    this.master = gain(c, c.destination, 0);
    const safety = c.createWaveShaper();
    const curve = new Float32Array(4097);
    for (let i = 0; i < curve.length; i++) {
      const x = i / 2048 - 1, a = Math.abs(x);
      curve[i] = a < 0.58 ? x : Math.sign(x) * (0.58 + 0.28 * Math.tanh((a - 0.58) / 0.28));
    }
    safety.curve = curve;
    safety.connect(this.master);
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -13;
    comp.knee.value = 6;
    comp.ratio.value = 3.4;
    comp.attack.value = 0.004;
    comp.release.value = 0.16;
    comp.connect(safety);
    const mix = filter(c, comp, 'highpass', 28);
    this.cues = gain(c, mix);
    this.focus = gain(c, mix);
    this.surf = gain(c, this.focus);
    this.music = gain(c, this.focus, this.opts.music);
    this.score = gain(c, this.music);
    this.ambience = gain(c, this.surf);

    // Low-pass return from two sides of the bank; a long, quiet, asymmetric
    // tail. Send just the score here so that 'Hudba 0' also mutes its echoes.
    for (const dir of [-1, 1]) {
      const delay = c.createDelay(1);
      delay.delayTime.value = dir < 0 ? 0.238 : 0.393;
      const back = filter(c, delay, 'lowpass', dir < 0 ? 3300 : 2400);
      this.score.connect(back);
      delay.connect(gain(c, pan(c, this.music, dir * 0.73), dir < 0 ? 0.145 : 0.105));
      delay.connect(gain(c, back, 0.28));
    }

    this.noise = c.createBuffer(1, c.sampleRate * 4, c.sampleRate);
    const arr = this.noise.getChannelData(0);
    for (let i = 0; i < arr.length; i++) arr[i] = 2 * this.random() - 1;
    this._loop('left', this.noise, 'bandpass', 465, 0.8, -0.75, 0.871);
    this._loop('right', this.noise, 'bandpass', 685, 0.76, 0.7, 0.929);
    this._loop('foam', this.noise, 'bandpass', 2650, 0.87, 0.12, 0.961);
    this._loop('wind', this.noise, 'bandpass', 240, 1.24, -0.28, 0.713);
    this._loop('gust', this.noise, 'bandpass', 960, 1.05, 0.49, 0.891);
    this._loop('rainL', this.noise, 'bandpass', 4700, 0.66, -0.9, 0.797);
    this._loop('rainR', this.noise, 'bandpass', 5800, 0.71, 0.93, 0.982);
    this.liquid = water(c);
    this._loop('prop', this.noise, 'bandpass', 515, 1, 0.04, 0.754);
    this._loop('rippleL', this.liquid, 'lowpass', 2920, 0.67, -0.66, 0.621);
    this._loop('rippleR', this.liquid, 'lowpass', 3260, 0.67, 0.76, 0.863);
  }

  _loop(id, buffer, type, frequency, q, side, rate) {
    const c = this.ctx, src = c.createBufferSource();
    const level = gain(c, pan(c, this.ambience, side), 0);
    const tone = filter(c, level, type, frequency, q);
    src.buffer = buffer; src.loop = true; src.playbackRate.value = rate;
    src.connect(tone);
    src.start(c.currentTime, this.random() * buffer.duration);
    this.loops[id] = {level: level.gain, freq: tone.frequency, rate: src.playbackRate};
  }

  // Shared transient envelope for percussion, water and short acoustic cues.
  _env(bus, t, length, amp, side, attack, hold = 0) {
    const g = gain(this.ctx, pan(this.ctx, bus, side), 0), env = g.gain;
    env.setValueAtTime(0, t);
    env.linearRampToValueAtTime(amp, t + attack);
    if (hold) env.setValueAtTime(amp, t + attack + hold);
    env.exponentialRampToValueAtTime(Math.max(0.00001, amp * 0.006), t + length);
    env.linearRampToValueAtTime(0, t + length + 0.004);
    return g;
  }

  _hiss(bus, t, length, start, end, amp, side = 0, q = 0.85, attack = 0.007) {
    const c = this.ctx;
    const output = this._env(bus, t, length, amp, side, attack);
    const color = filter(c, output, 'bandpass', start, q);
    color.frequency.setValueAtTime(start, t);
    color.frequency.exponentialRampToValueAtTime(end, t + length);
    const src = c.createBufferSource();
    src.buffer = this.noise; src.loop = true;
    src.connect(color);
    src.start(t, this.random() * this.noise.duration);
    src.stop(t + length + 0.01);
  }

  _tone(bus, t, length, start, end, amp, side = 0, attack = 0.004, wave = 'sine', hold = 0) {
    const c = this.ctx;
    const src = c.createOscillator();
    src.type = wave;
    src.frequency.setValueAtTime(start, t);
    src.frequency.exponentialRampToValueAtTime(end, t + length);
    src.connect(this._env(bus, t, length, amp, side, attack, hold));
    src.start(t);
    src.stop(t + length + 0.01);
  }

  _pluck(t, note, length, amp, side, bus = this.score) {
    // Defer second and subsequent beats. An entire first bar of brand new
    // instrument samples should never be synthesized in a single render frame.
    if (t > this.ctx.currentTime + 0.13) {
      this.notes.push({t, note, length, amp, side, bus});
      return;
    }
    this._pick(t, note, length, amp, side, bus);
  }

  _flush(t) {
    for (let i = this.notes.length - 1; i >= 0; i--) {
      const n = this.notes[i];
      if (n.t > t + 0.13) continue;
      if (n.t >= t - 0.1) this._pick(Math.max(t + 0.002, n.t), n.note, n.length, n.amp, n.side, n.bus);
      this.notes.splice(i, 1);
    }
  }

  _pick(t, note, length, amp, side, bus) {
    if (!this.strings.has(note)) this.strings.set(note, stringNote(this.ctx, note));
    const src = this.ctx.createBufferSource();
    src.buffer = this.strings.get(note);
    src.playbackRate.value = 0.9988 + 0.0024 * this.random();
    src.connect(this._env(bus, t, length, amp, side, 0.0015, length * 0.76));
    src.start(t);
    src.stop(t + length + 0.01);
  }

  _wood(bus, t, amp, side = 0, f = 265) {
    this._tone(bus, t, 0.108, f * 1.13, f, amp, side, 0.0015);
    this._tone(bus, t, 0.064, f * 2.64, f * 2.4, amp * 0.43, side, 0.001);
    this._hiss(bus, t, 0.059, 3200, 590, amp * 1.56, side, 0.72, 0.001);
  }

  _bell(t, note, amp, side = 0) {
    const f = hz(note);
    for (const [ratio, length, level] of [[1,1.3,1],[2.001,0.78,0.28],[2.71,0.38,0.11],[4.12,0.22,0.068]]) {
      this._tone(this.cues, t, length, f * ratio * 1.002, f * ratio, amp * level, side, 0.003);
    }
  }

  _bubbles(bus, t, length, rate, amp, side) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.liquid; src.loop = true;
    src.playbackRate.setValueAtTime(rate, t);
    src.playbackRate.linearRampToValueAtTime(rate * 1.65, t + length);
    src.connect(this._env(bus, t, length, amp, side, 0.026));
    src.start(t, this.random() * this.liquid.duration);
    src.stop(t + length + 0.01);
  }

  _splash(t, amp, side, bus = this.surf) {
    const f = 0.78 + 0.4 * this.random();
    this._hiss(bus, t, 0.49, 549 * f, 236, amp * 0.74, side, 0.65, 0.024);
    this._hiss(bus, t + 0.025, 0.53, 1470, 3180, amp * 0.19, side, 1.05, 0.091);
    this._bubbles(bus, t, 0.49, 0.56 * f, amp * 0.92, side);
    this._bubbles(bus, t + 0.13, 0.61, 0.97 * f, amp * 0.29, side);
  }

  _drum(t, amp, f = 75) {
    this._tone(this.score, t, 0.55, f + 23, f * 0.74, amp, 0, 0.008);
    this._tone(this.score, t, 0.31, f * 1.94, f * 1.61, amp * 0.38, -0.1);
    this._hiss(this.score, t, 0.164, 990, 180, amp * 1.15, 0.1, 0.8, 0.005);
  }

  // Sustained slide guitar, played only in gaps in the picked melody.
  _slide(t, from, to, length, amp, side) {
    const c = this.ctx;
    if (!this.steel) {
      this.steel = c.createPeriodicWave(new Float32Array(10),
        new Float32Array([0,1,0.43,0.31,0.063,0.108,0.091,0.039,0.027,0.009]));
    }
    const tone = c.createOscillator();
    tone.setPeriodicWave(this.steel);
    tone.frequency.setValueAtTime(hz(from) * 0.994, t);
    tone.frequency.exponentialRampToValueAtTime(hz(to), t + 0.28);
    // Fretless pitch settles first, then the player's hand starts to move.
    const cents = new Float32Array(56);
    for (let i = 0; i < cents.length; i++) {
      const dt = length * i / (cents.length - 1);
      cents[i] = Math.sin(TAU * 4.65 * dt) * clamp((dt - 0.29) / 0.44) * 11;
    }
    tone.detune.setValueCurveAtTime(cents, t, length);
    tone.connect(this._env(this.score, t, length, amp, side, 0.27, length * 0.38));
    tone.start(t);
    tone.stop(t + length + 0.01);
  }

  _measure(t, scene, storm, danger, night) {
    const b = this.bar++ % 32, k = b % 8;
    const river = scene === 'river', city = ['car','walk','fly'].includes(scene), landing = scene === 'win';
    const quiet = river && night && storm < 0.35 || scene === 'camp' || scene === 'fish' || scene === 'walk' || scene === 'fly';
    const hauling = scene === 'portage';
    const tense = (river && (storm > 0.43 || danger)) || hauling;
    const step = tense ? 0.118 : quiet ? 0.169 : landing ? 0.136 : river ? 0.143 : 0.15;
    const dt = 12 * step;
    this.nextBar = t + dt;
    if (scene === 'fail' || (!tense && river && b >= 12 && b < 16)) return;
    if (quiet && b % 16 >= 13) return;

    const chord = CHORDS[tense ? STORM[k] : landing ? LAND[k] : JOURNEY[b]];
    const amp = city ? (scene === 'car' ? 0.58 : 0.48) : river ? (tense ? 0.84 : 0.64) : quiet ? 0.84 : 1;
    const swing = x => t + x * step + (x % 2 ? 0.011 : 0) + this.random() * 0.007;
    const play = (pos, note, dur, level, side) =>
      this._pluck(swing(pos), note, Math.min(2.98, dur * step), level * amp, side);
    const sparse = !tense && (b >= 8 && b < 16 || quiet && b % 4 === 3);
    const pattern = PICKS[[0,1,2,3,1,0,2,3][k]];
    for (const [pos, index] of pattern) {
      if (sparse && pos && pos !== 6) continue;
      const duration = index === 0 ? 11.6 : tense ? 2.45 : 5.3;
      const level = index === 0 ? 0.247 : index === 1 ? 0.151 : 0.116;
      play(pos, chord[index], duration, level * (0.9 + this.random() * 0.15), -0.32);
    }

    if (!quiet && (tense || landing || b % 16 >= 4)) {
      // Bowed low D string beneath the thumb-picked bass line.
      const f = hz(chord[0]);
      this._tone(this.score, t, dt * 1.1, f * 0.994, f * 1.001, amp * 0.056, 0, 0.41, 'triangle', dt * 0.28);
      this._tone(this.score, t, dt, f * 2.02, f * 2.006, amp * 0.019, 0.21, 0.4, 'sine', dt * 0.21);
    }
    if (!tense && !landing && (b < 16 || b > 23)) {
      const phrase = b === 30 ? [[0,61,3.8],[5,64,2],[8,57,3]] : THEME[b >= 24 ? b - 24 : b % 16];
      if (!river || b % 16 < 8) for (const [pos, note, length] of phrase) {
        play(pos, note, length * 1.09, quiet ? 0.162 : 0.197, 0.34);
      }
    } else if (tense) {
      const level = hauling ? 0.131 : 0.169;
      for (const n of [0,3,6,9]) play(n, chord[n === 0 ? 1 : n === 9 ? 4 : 2], 1.9, level, 0.3);
      if (k === 3 || k === 7) play(10, chord[4], 1.4, level, 0.32);
    } else {
      // A wide, brushed strum. The notes deliberately do not start together.
      for (let n = 2; n <= 6; n++) play((n - 2) * 0.138, chord[n], 10.5, 0.087, 0.43);
      play(6, chord[5], 5.5, 0.16, 0.15);
    }
    if (!tense && !landing && !city) {
      if (b === 8 || b === 11 || b === 20 || b === 23) {
        this._slide(swing(4), chord[5] - 2, chord[5], dt * 0.91, amp * 0.069, 0.44);
      } else if (b === 17 || b === 19 || b === 21) {
        this._slide(swing(1), chord[6] + 2, chord[6], dt * 0.76, amp * 0.063, 0.27);
      }
      if (b % 4 === 3) {
        this._hiss(this.score, swing(11), 0.12, 810, 2020, amp * 0.04, -0.51, 2.45, 0.029);
      }
    }
    if (quiet || sparse) return;
    const full = tense || landing || b >= 16;
    if (full || (b >= 4 && !river)) {
      this._drum(t, (full ? 0.135 : 0.079) * amp);
      if (full || k % 2) this._drum(swing(6), 0.085 * amp, 97);
      if (full && k % 2) this._drum(swing(10), 0.069 * amp, 87);
      if (k !== 7) this._wood(this.score, swing(6), 0.047 * amp, 0.46, 183);
      for (const n of [0,2,4,6,8,10]) {
        const level = (n % 6 === 0 ? 0.053 : 0.031) * amp;
        this._hiss(this.score, swing(n), 0.14, 6400, 3800, level, -0.52, 1.05, 0.021);
      }
    }
  }

  _birds(t, night) {
    const side = this.random() * 1.8 - 0.9;
    if (night) {
      // Chirps in short trains, well away from the player.
      const f = 3360 + this.random() * 1140;
      for (let n = 0; n < 4; n++) {
        const a = t + n * 0.089;
        this._tone(this.ambience, a, 0.071, f, f * 0.972, 0.0057, side, 0.013);
        this._hiss(this.ambience, a, 0.082, f, f * 0.95, 0.031, side, 8, 0.013);
      }
    } else {
      const f = 1290 + this.random() * 1100;
      const count = this.random() > 0.6 ? 4 : 2;
      for (let n = 0; n < count; n++) {
        const a = t + n * 0.147;
        const b = f * (n === 1 ? 1.26 : 1);
        this._tone(this.ambience, a, 0.099, b * 0.84, b * 1.22, 0.011, side, 0.038);
        this._tone(this.ambience, a + 0.034, 0.114, b * 1.01, b * 0.66, 0.009, side, 0.02);
      }
    }
  }

  _gull(t) {
    const side = this.random() * 1.4 - 0.7;
    const f = 810 + this.random() * 123;
    for (let i = 0; i < 2; i++) {
      const a = t + i * 0.75;
      const b = f + i * 64;
      this._tone(this.ambience, a, 0.319, b * 0.67, b, 0.027, side, 0.18, 'triangle', 0.076);
      this._tone(this.ambience, a + 0.247, 0.39, b * 0.97, b * 0.66, 0.024, side + 0.072, 0.028, 'triangle', 0.087);
      this._hiss(this.ambience, a + 0.093, 0.48, b * 1.3, b * 1.8, 0.041, side, 3.4, 0.102);
    }
  }

  _water(t, state) {
    const {scene, drive, storm, wind, night, speed, effort} = state;
    const river = scene === 'river', v = speed / 18;
    const due = (key, min, max) => {
      if (this.clocks[key] > t) return false;
      this.clocks[key] = t + min + this.random() * (max - min);
      return true;
    };
    if (scene === 'win') {
      if (due('surf', 3.7, 5.2)) {
        const side = this.random() > 0.5 ? 0.68 : -0.68;
        this._hiss(this.ambience, t, 3.9, 386, 1720, 0.19, side, 0.84, 1.29);
        this._hiss(this.ambience, t + 0.64, 3.8, 730, 2750, 0.12, -side, 0.93, 1.05);
      }
      if (due('gull', 8, 14)) this._gull(t + 1.64);
    }
    if (due('wash', river ? 0.36 : 0.92, river ? 1.3 : 2.49)) {
      this._splash(t, 0.087 + v * 0.18 + storm * 0.048, this.random() * 1.74 - 0.87, this.ambience);
    }
    if (storm < 0.28 && scene !== 'fail' && scene !== 'win' && due('birds', night ? 1.5 : 6, night ? 4 : 14)) {
      this._birds(t + 0.35, night);
    }
    if (storm > 0.24 && due('drops', 0.11, 0.37)) {
      const side = this.random() * 1.9 - 0.95;
      this._hiss(this.ambience, t, 0.064, 4280, 1450, storm * 0.12, side, 1, 0.002);
      this._tone(this.ambience, t, 0.043, 740, 1120, storm * 0.01, side);
    }
    if (scene === 'camp' && due('fire', 0.09, 0.56)) {
      this._hiss(this.ambience, t, 0.092, 1900, 480, 0.072 + this.random() * 0.12, -0.58, 0.8, 0.001);
    }
    if (!river) return;
    if (drive === 'sail' || drive === 'reef' || drive === 'roof') {
      if (due('canvas', 0.51, 2.4 - wind * 0.037)) {
        const strength = (wind / 32 + 0.19) * (drive === 'reef' ? 0.69 : 1);
        const side = this.random() * 0.9 - 0.45;
        this._hiss(this.ambience, t, 0.324, 500, 2170, 0.37 * strength, side, 1, 0.052);
        this._hiss(this.ambience, t + 0.113, 0.203, 265, 147, 0.58 * strength, side, 0.71);
        this._wood(this.ambience, t + 0.146, 0.045 * strength, side, 133);
      }
    }
    if (drive !== 'paddle') { this.paddle = 0; return; }
    // Same phase and stroke offsets as the boat animation.
    const prev = this.paddle;
    this.paddle = (prev + state.dt * (0.62 + effort * 0.49)) % 1;
    const crossed = q => prev <= this.paddle ? prev < q && this.paddle >= q : prev < q || this.paddle >= q;
    const strength = 0.35 + effort * 0.65;
    if (crossed(0.045)) {
      this._splash(t, 0.32 * strength, 0.76, this.ambience);
      this._splash(t + 0.049, 0.26 * strength, -0.59, this.ambience);
      this._hiss(this.ambience, t + 0.062, 0.52, 368, 165, 0.35 * strength, 0.37, 1.15, 0.128);
    }
    if (crossed(0.52)) {
      this._bubbles(this.ambience, t, 0.42, 0.98, 0.194 * strength, -0.56);
      this._hiss(this.ambience, t + 0.04, 0.244, 932, 2600, 0.092 * strength, 0.48, 0.89, 0.044);
    }
  }


  _city(t, state) {
    const {scene, speed, dt, night, storm} = state;
    if (scene === 'walk' && speed > 0.18) {
      // Stride length grows into a run, rather than replaying a fixed footstep.
      this.foot += speed * dt / (0.54 + 0.19 * speed);
      if (this.foot >= 1) {
        this.foot %= 1;
        this.rightFoot = !this.rightFoot;
        const side = this.rightFoot ? 0.24 : -0.24;
        const strength = (0.74 + this.random() * 0.24) * (0.52 + speed * 0.096);
        const pitch = 119 + this.random() * 36;
        this._tone(this.ambience, t, 0.203, pitch, 52, 0.176 * strength, side, 0.009);
        this._hiss(this.ambience, t, 0.221, 370, 86, 0.57 * strength, side, 0.86);
        this._hiss(this.ambience, t + 0.03, 0.171, 2350, 960, 0.184 * strength, side, 1, 0.012);
        this._hiss(this.ambience, t + 0.104, 0.124, 1010, 329, 0.157 * strength, side, 0.72, 0.022);
      }
    } else this.foot = 0.74;
    if (scene !== 'car' && storm < 0.28 && (this.clocks.birds || 0) <= t) {
      this.clocks.birds = t + (night ? 2 : 5) + this.random() * (night ? 3 : 8);
      this._birds(t + 0.25, night);
    }
    if ((this.clocks.traffic || 0) < t) {
      this.clocks.traffic = t + 4.5 + this.random() * 9;
      const side = this.random() > 0.5 ? 0.75 : -0.75;
      const level = scene === 'walk' ? 1 : 0.42;
      this._hiss(this.ambience, t, 3.64, 385, 760, 0.09 * level, side, 1, 1.4);
      this._hiss(this.ambience, t + 1.31, 3.46, 729, 248, 0.08 * level, -side, 1.22, 0.6);
      this._tone(this.ambience, t + 0.48, 3.8, 151, 110, 0.014 * level, side, 1.24, 'triangle', 0.26);
    }
  }

  _car(t, speed, throttle, layer) {
    if (!this.loops.car) this._loop('car', engine(this.ctx, true), 'lowpass', 990, 0.69, 0.09, 0.27);
    // Effective engine rpm per m/s for a five-speed family estate. Hysteresis,
    // a short lift and a lockout avoid hunting around the shift points.
    const ratios = [425, 251, 167, 127, 98];
    if (this.lastDrive !== 'car') {
      this.gear = 0;
      while (this.gear < 4 && speed * ratios[this.gear] > 3580) this.gear++;
      this.shift = 0;
      this._tone(this.ambience, t, 0.38, 113, 56, 0.104, 0.04);
      this._wood(this.ambience, t, 0.084, -0.1, 127);
    }
    let rpm = speed * ratios[this.gear];
    if (this.shift <= t) {
      const was = this.gear;
      if (rpm > 2750 + throttle * 2170 && this.gear < 4) this.gear++;
      else if (rpm < 1190 + throttle * 611 && this.gear > 0) this.gear--;
      if (was !== this.gear) {
        this.shift = t + 0.41;
        rpm = speed * ratios[this.gear];
        this._wood(this.ambience, t + 0.086, 0.042, 0.16, 94);
      }
    }
    const shifting = this.shift - t > 0.24;
    const load = shifting ? 0.23 : throttle;
    const crank = Math.max(827 + 680 * load, rpm) * (1 + 0.008 * Math.sin(t * 3.61) + 0.003 * Math.sin(t * 11.6));
    this.loops.car.rate.setTargetAtTime(clamp(crank / 3000, 0.24, 2.03), t, shifting ? 0.087 : 0.103);
    layer('car', 0.079 + load * 0.067 + Math.min(crank / 146000, 0.042), 580 + crank * 0.138 + load * 825, 0.078);
  }

  _mix(t, state) {
    // Smooth parameter changes at 20 Hz instead of enqueueing AudioParams
    // every render frame. These figures are intentionally independent of FPS.
    const {scene, drive, storm, wind, speed, effort, hull} = state;
    const river = scene === 'river', menu = scene === 'menu', car = scene === 'car';
    const fly = scene === 'fly', city = car || fly || scene === 'walk';
    const v = river ? speed / 18 : (car || fly) ? speed / 31 : 0;
    const u = river ? wind / 32 : fly ? 0.24 + v * 0.41 : 0.13;
    const ambient = scene === 'pause' ? 0.17 : scene === 'fail' ? 0.27 : 1;
    this.ambience.gain.setTargetAtTime(ambient, t, 0.08);
    this.score.gain.setTargetAtTime(scene === 'pause' ? 0.26 : scene === 'fail' ? 0.09 : 1, t, 0.1);
    const gust = 0.8 + 0.13 * Math.sin(t * 0.72) + 0.12 * Math.sin(t * 1.87 + 1.3);
    const swell = 0.87 + 0.17 * Math.sin(t * 1.4) + 0.09 * Math.sin(t * 2.19);
    const flow = city ? 0.064 + v * (car ? 0.134 : 0.046) :
      0.066 + (menu ? 0.001 : 0) + v * 0.142 + storm * 0.059;
    const layer = (id, value, frequency, smoothing = 0.14) => {
      const o = this.loops[id];
      if (value !== o.val) {
        o.level.setTargetAtTime(value, t, smoothing);
        o.val = value;
      }
      if (frequency && Math.abs(frequency - (o.f || 0)) > 1) {
        o.freq.setTargetAtTime(frequency, t, smoothing); o.f = frequency;
      }
    };
    layer('left', flow * swell, (city ? 164 : 315) + 128 * swell + 132 * v);
    layer('right', flow * (1.7 - 0.87 * swell), (city ? 406 : 665) - 154 * swell + 171 * v);
    layer('foam', ((city ? 0.006 : 0.009) + v * (car ? 0.055 : 0.038)) * swell, 2240 + v * 570);
    layer('wind', (0.059 + u * 0.293 + storm * 0.17) * gust, 141 + gust * 126 + u * 95);
    layer('gust', (0.011 + u * 0.057 + storm * 0.056) * gust, 527 + gust * 557);
    layer('rainL', storm * 0.059);
    layer('rainR', storm * 0.057);
    const wash = (city ? 0 : (0.034 + v * 0.086)) + storm * 0.063;
    layer('rippleL', wash * swell, 2260 + 998 * v);
    layer('rippleR', wash * (1.7 - 0.82 * swell), 3240 + 991 * v);
    if (car) this._car(t, speed, effort, layer);
    else if (this.loops.car) layer('car', 0);
    const motor = river && drive === 'motor';
    if (motor && this.lastDrive !== 'motor') {
      if (!this.loops.motor) this._loop('motor', engine(this.ctx, false), 'lowpass', 1450, 0.7, -0.1, 0.45);
      this._wood(this.ambience, t, 0.11, -0.07, 119);
      this._hiss(this.ambience, t, 0.39, 670, 230, 0.39);
      this.loops.motor.rate.setValueAtTime(0.35, t);
    }
    const rev = clamp(0.3 + v * 0.71 + effort * 0.39, 0.28, 1.44);
    const rate = rev * (1 + 0.008 * Math.sin(4.6 * t) + 0.014 * Math.sin(t * 1.91));
    if (motor) this.loops.motor.rate.setTargetAtTime(rate, t, 0.138);
    if (this.loops.motor) layer('motor', motor ? 0.076 + rev * 0.051 : 0, motor ? 946 + rev * 810 : 680, 0.083);
    layer('prop', motor ? 0.091 + rev * 0.086 : 0, 288 + rev * 247, 0.106);
    this.lastDrive = river ? drive : car ? 'car' : '';
    if (river && hull < 25 && this.clocks.leak < t) {
      this._wood(this.ambience, t, 0.081, -0.49, 94);
      this._wood(this.ambience, t + 0.163, 0.045, -0.41, 79);
      this.clocks.leak = t + 2.6;
    }
  }

  update({scene = 'menu', dt = 0, speed = 0, drive = 'paddle', wind = 0,
          storm = 0, night = false, effort = 0, hull = 100} = {}) {
    const s = this.frame;
    s.scene = scene; s.drive = drive; s.night = !!night;
    s.dt = clamp(dt, 0, 0.25); s.speed = clamp(Math.abs(speed), 0, scene === 'walk' ? 7 : scene === 'river' ? 18 : 31);
    s.wind = clamp(Math.abs(wind), 0, 32);
    s.storm = clamp(storm); s.effort = clamp(effort); s.hull = clamp(hull, 0, 100);
    if (!this.ctx || this.hidden || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    if (scene !== this.lastScene) {
      if (scene === 'win' || scene === 'menu' && this.lastScene !== 'pause') {
        this.bar = 0;
        this.nextBar = t + (scene === 'win' ? 1.8 : 0.08);
      }
      this.nextMix = 0;
      if (scene === 'fail' || scene === 'win' || scene === 'menu') this.notes = this.notes.filter(n => n.bus !== this.score);
      this.clocks.leak = t + 1.2;
      this.lastScene = scene;
    }
    if (this.opts.muted || !this.opts.volume) {
      // Continue the rowing phase even with the sound off.
      if (scene === 'river') this.paddle = drive === 'paddle' ?
        (this.paddle + s.dt * (0.62 + s.effort * 0.49)) % 1 : 0;
      return;
    }
    this._flush(t);
    if (t >= this.nextMix) {
      this._mix(t, s);
      this.nextMix = t + 0.05;
    }
    if (scene === 'car' || scene === 'walk' || scene === 'fly') this._city(t, s);
    else if (scene !== 'pause') this._water(t, s);
    if (this.opts.music && scene !== 'pause' && t + 0.17 >= this.nextBar) {
      this._measure(Math.max(t + 0.03, this.nextBar), scene, s.storm, s.hull < 23, s.night);
    }
  }

  fx(type, side = 0) {
    if (!this.ctx || this.hidden || this.opts.muted || !this.opts.volume) return;
    const t = this.ctx.currentTime + 0.003, bus = this.cues, p = clamp(side, -1, 1);
    if (t < this.cueTimes[type]) return;
    this.cueTimes[type] = t + (INTERVAL[type] || 0.035);
    // Briefly clear space for game feedback even at full throttle.
    if (FOCUS[type]) {
      const g = this.focus.gain;
      const now = g.value;
      g.cancelScheduledValues(t);
      g.setValueAtTime(now, t);
      g.linearRampToValueAtTime(0.65, t + 0.031);
      g.setTargetAtTime(1, t + FOCUS[type] * 0.47, 0.115);
    }
    switch (type) {
      case 'click':
        this._wood(bus, t, 0.078, p, 426);
        break;
      case 'mode':
        this._wood(bus, t, 0.091, p, 272);
        this._wood(bus, t + 0.068, 0.104, p, 359);
        this._hiss(bus, t, 0.19, 597, 1560, 0.18, p, 1.1, 0.04);
        break;
      case 'start':
        this._hiss(bus, t, 0.75, 120, 1320, 0.73, p, 0.98, 0.184);
        this._tone(bus, t + 0.15, 0.8, 118, 49, 0.204, p, 0.019);
        this._splash(t + 0.18, 0.49, 0.64);
        this._splash(t + 0.27, 0.41, -0.73);
        break;
      case 'gate': {
        this.gateStep = t - this.lastGate < 11 ? (this.gateStep + 1) % 6 : 0;
        this.lastGate = t;
        const note = [62,65,67,69,72,74][this.gateStep];
        this._wood(bus, t, 0.082, p, 471);
        this._bell(t + 0.014, note, 0.103, p);
        this._bell(t + 0.116, note + 12, 0.066, p * 0.65);
        break;
      }
      case 'miss':
        this.gateStep = 0; this.lastGate = -10;
        this._wood(bus, t, 0.11, p, 172);
        this._hiss(bus, t, 0.255, 978, 181, 0.28, p);
        break;
      case 'pickup':
        this._wood(bus, t, 0.076, p, 531);
        this._bell(t + 0.041, 69, 0.084, p);
        this._bell(t + 0.138, 76, 0.067, p * 0.6);
        break;
      case 'crash':
        if (t - this.lastHit < 0.125) return;
        this.lastHit = t;
        this._tone(bus, t, 0.68, 148, 42, 0.36, p, 0.003);
        this._tone(bus, t, 0.46, 91, 48, 0.22, -p, 0.006);
        this._hiss(bus, t, 0.35, 1830, 97, 0.86, p, 0.51, 0.002);
        this._wood(bus, t + 0.031, 0.237, p, 216);
        this._wood(bus, t + 0.129, 0.154, -p, 173);
        this._splash(t + 0.059, 0.91, p);
        this._splash(t + 0.144, 0.68, -p);
        break;
      case 'scrape':
        if (t - this.lastHit < 0.25) return;
        this.lastHit = t;
        this._hiss(bus, t, 0.57, 580, 188, 0.77, p, 0.7);
        this._hiss(bus, t + 0.061, 0.42, 2820, 620, 0.38, p, 1.6);
        for (let i = 0; i < 5; i++) this._wood(bus, t + i * 0.063 + this.random() * 0.038,
          0.081 + this.random() * 0.052, p, 112 + this.random() * 131);
        break;
      case 'bail':
        this._wood(bus, t, 0.097, -0.13, 118);
        this._hiss(bus, t, 0.39, 258, 1670, 0.67, -0.15, 0.78, 0.117);
        this._splash(t + 0.176, 0.61, p || 0.83);
        break;
      case 'splash':
        this._splash(t, 0.62, p);
        break;
      case 'rescue':
        this._splash(t, 0.56, p);
        for (const [i,n] of [62,69,74].entries()) this._bell(t + i * 0.165, n, 0.093, p * (1 - 0.4 * i));
        break;
      case 'carhorn':
        for (const f of [405, 508]) {
          this._tone(bus, t, 0.46, f, f * 0.98, 0.106, p, 0.013, 'sawtooth', 0.23);
          this._tone(bus, t, 0.46, f * 1.004, f * 0.985, 0.062, p, 0.016, 'sine', 0.24);
          this._tone(bus, t + 0.153, 0.51, f, f * 0.97, 0.021, -p, 0.058, 'triangle', 0.21);
        }
        this._wood(bus, t, 0.053, 0, 281);
        break;
      case 'horn':
        for (const [f,a] of [[121,0.12],[152.1,0.076],[181.1,0.04],[241.4,0.027],[365,0.014]]) {
          this._tone(bus, t, 1.92, f * 1.009, f * 0.978, a, p, 0.17, 'triangle', 0.81);
          this._tone(bus, t + 0.46, 1.93, f, f * 0.984, a * 0.27, -p, 0.22, 'sine', 0.36);
        }
        this._hiss(bus, t, 1.31, 431, 271, 0.172, p, 2, 0.172);
        break;
      case 'thunder':
        this._hiss(bus, t, 0.73, 2310, 73, 0.59, p, 0.51, 0.012);
        this._hiss(bus, t + 0.075, 2.8, 233, 47, 1.52, p * 0.48, 0.87, 0.052);
        this._hiss(bus, t + 0.34, 3.28, 142, 60, 1.31, -p || -0.43, 0.57, 0.268);
        this._hiss(bus, t + 0.96, 3.97, 119, 43, 1.17, 0.48, 0.83, 0.26);
        break;
      case 'arrival':
        for (const [i,n] of [50,57,62,65,69].entries()) this._pluck(t + [0,0.07,0.14,0.34,0.52][i], n,
          1.82, 0.182, -0.36 + i * 0.17, bus);
        this._bell(t + 0.54, 74, 0.086);
        break;
      case 'upgrade':
        this._wood(bus, t, 0.12, -0.23, 167);
        this._wood(bus, t + 0.086, 0.102, 0.31, 371);
        this._bell(t + 0.17, 74, 0.089, 0.3);
        break;
      case 'fish':
        for (let n = 0; n < 8; n++) this._wood(bus, t + n * 0.034, 0.05, p, 540 + n * 51);
        this._splash(t + 0.17, 0.6, p);
        break;
      case 'good':
        this._wood(bus, t, 0.09, p, 350);
        this._bell(t + 0.039, 74, 0.074, p);
        break;
      case 'bad':
        this._wood(bus, t, 0.122, p, 213);
        this._wood(bus, t + 0.13, 0.106, p, 149);
        break;
      case 'fail':
        this._tone(bus, t, 1.48, 104, 35, 0.226, p, 0.018);
        this._hiss(bus, t + 0.046, 1.39, 305, 69, 0.74, p);
        for (const [i,n] of [53,52,50,38].entries()) this._pluck(t + 0.21 + i * 0.311, n, 2.59, 0.21, 0.15, bus);
        break;
      case 'win':
        this._tone(bus, t, 1.13, 101, 43, 0.211, p, 0.012);
        for (const [i,n] of [38,45,50,54,57,62,69,74].entries()) {
          this._pluck(t + [0,0.054,0.109,0.21,0.35,0.49,0.8,1.1][i], n, 2.37, 0.193, i * 0.13 - 0.42, bus);
        }
        this._bell(t + 1.08, 74, 0.081);
        break;
    }
  }
}

return {Sound};})();
m.boatBez=(()=>{const T=window.THREE;
const shell="# Čln na Váh, cln-padla. Metre, Y hore, prova +X.\nmtllib cln.mtl\nv -0.0213 0.152 -0.4817\nv 0.0896 0.152 -0.4906\nv 0.0475 0.4204 -0.6077\nv -0.07 0.42 -0.6\nv 0 0.035 -0.43\nv 0.1085 0.0311 -0.4378\nv 0.2005 0.152 -0.4993\nv 0.165 0.4209 -0.6153\nv 0.217 0.0272 -0.4455\nv 0.3116 0.152 -0.5079\nv 0.2825 0.4214 -0.6227\nv 0.3255 0.0235 -0.4531\nv 0.4228 0.152 -0.5161\nv 0.4 0.4219 -0.6299\nv 0.434 0.0198 -0.4603\nv 0.5342 0.152 -0.5238\nv 0.5175 0.4226 -0.6368\nv 0.5425 0.0164 -0.4672\nv 0.6456 0.152 -0.5311\nv 0.635 0.4233 -0.6434\nv 0.651 0.0133 -0.4737\nv 0.7571 0.152 -0.5378\nv 0.7525 0.4241 -0.6494\nv 0.7595 0.0105 -0.4797\nv 0.8687 0.152 -0.5437\nv 0.87 0.425 -0.655\nv 0.868 0.008 -0.485\nv 0.9803 0.152 -0.5488\nv 0.9875 0.4261 -0.66\nv 0.9765 0.0059 -0.4896\nv 1.092 0.152 -0.5532\nv 1.105 0.4273 -0.6643\nv 1.085 0.0042 -0.4936\nv 1.2037 0.152 -0.5567\nv 1.2225 0.4287 -0.668\nv 1.1935 0.0029 -0.4967\nv 1.3153 0.152 -0.5594\nv 1.34 0.4302 -0.6709\nv 1.302 0.0019 -0.4992\nv 1.427 0.152 -0.5612\nv 1.4575 0.4319 -0.6732\nv 1.4105 0.0011 -0.5008\nv 1.5386 0.152 -0.5622\nv 1.575 0.4338 -0.6748\nv 1.519 0.0006 -0.5017\nv 1.6502 0.152 -0.5624\nv 1.6925 0.4358 -0.6756\nv 1.6275 0.0002 -0.5018\nv 1.7617 0.152 -0.5616\nv 1.81 0.4381 -0.6756\nv 1.736 0 -0.5011\nv 1.8731 0.152 -0.5601\nv 1.9275 0.4405 -0.6748\nv 1.8445 0 -0.4996\nv 1.9845 0.152 -0.5575\nv 2.045 0.4431 -0.6731\nv 1.953 0.0001 -0.4972\nv 2.0959 0.152 -0.5539\nv 2.1625 0.446 -0.6704\nv 2.0615 0.0003 -0.4938\nv 2.2071 0.152 -0.549\nv 2.28 0.4492 -0.6664\nv 2.17 0.0008 -0.4892\nv 2.3182 0.152 -0.5425\nv 2.3975 0.4526 -0.6611\nv 2.2785 0.0015 -0.4831\nv 2.4291 0.152 -0.5343\nv 2.515 0.4564 -0.6542\nv 2.387 0.0026 -0.4755\nv 2.5399 0.152 -0.5243\nv 2.6325 0.4605 -0.6456\nv 2.4955 0.0041 -0.4662\nv 2.6504 0.152 -0.5123\nv 2.75 0.465 -0.635\nv 2.604 0.006 -0.455\nv 2.7607 0.152 -0.4979\nv 2.8675 0.4699 -0.6224\nv 2.7125 0.0084 -0.4417\nv 2.8707 0.152 -0.4813\nv 2.985 0.4752 -0.6074\nv 2.821 0.0114 -0.4264\nv 2.9804 0.152 -0.4623\nv 3.1025 0.4809 -0.5899\nv 2.9295 0.015 -0.4091\nv 3.0896 0.152 -0.4408\nv 3.22 0.487 -0.5697\nv 3.038 0.0193 -0.3897\nv 3.1985 0.152 -0.4168\nv 3.3375 0.4933 -0.5464\nv 3.1465 0.0243 -0.3683\nv 3.3069 0.152 -0.3904\nv 3.455 0.5 -0.52\nv 3.255 0.03 -0.345\nv 3.4148 0.152 -0.3615\nv 3.5725 0.507 -0.4901\nv 3.3635 0.0366 -0.3197\nv 3.5221 0.152 -0.3299\nv 3.69 0.5143 -0.4562\nv 3.472 0.044 -0.2923\nv 3.6286 0.152 -0.2957\nv 3.8075 0.5219 -0.4179\nv 3.5805 0.0525 -0.2628\nv 3.7344 0.152 -0.2587\nv 3.925 0.5299 -0.3745\nv 3.689 0.062 -0.2311\nv 3.8392 0.152 -0.219\nv 4.0425 0.5383 -0.3255\nv 3.7975 0.0727 -0.1971\nv 3.943 0.152 -0.1767\nv 4.16 0.5471 -0.2706\nv 3.906 0.0846 -0.1607\nv 4.0457 0.152 -0.1328\nv 4.2775 0.5562 -0.2105\nv 4.0145 0.0975 -0.1223\nv 4.1474 0.152 -0.0881\nv 4.395 0.5657 -0.1465\nv 4.123 0.1113 -0.0824\nv 4.2481 0.152 -0.0437\nv 4.5125 0.5753 -0.0799\nv 4.2315 0.1255 -0.0414\nv 4.3478 0.152 -0.0003\nv 4.63 0.585 -0.012\nv 4.34 0.14 0\nv -0.0213 0.152 0.4817\nv 0.0896 0.152 0.4906\nv 0.0475 0.4204 0.6077\nv -0.07 0.42 0.6\nv 0 0.035 0.43\nv 0.1085 0.0311 0.4378\nv 0.2005 0.152 0.4993\nv 0.165 0.4209 0.6153\nv 0.217 0.0272 0.4455\nv 0.3116 0.152 0.5079\nv 0.2825 0.4214 0.6227\nv 0.3255 0.0235 0.4531\nv 0.4228 0.152 0.5161\nv 0.4 0.4219 0.6299\nv 0.434 0.0198 0.4603\nv 0.5342 0.152 0.5238\nv 0.5175 0.4226 0.6368\nv 0.5425 0.0164 0.4672\nv 0.6456 0.152 0.5311\nv 0.635 0.4233 0.6434\nv 0.651 0.0133 0.4737\nv 0.7571 0.152 0.5378\nv 0.7525 0.4241 0.6494\nv 0.7595 0.0105 0.4797\nv 0.8687 0.152 0.5437\nv 0.87 0.425 0.655\nv 0.868 0.008 0.485\nv 0.9803 0.152 0.5488\nv 0.9875 0.4261 0.66\nv 0.9765 0.0059 0.4896\nv 1.092 0.152 0.5532\nv 1.105 0.4273 0.6643\nv 1.085 0.0042 0.4936\nv 1.2037 0.152 0.5567\nv 1.2225 0.4287 0.668\nv 1.1935 0.0029 0.4967\nv 1.3153 0.152 0.5594\nv 1.34 0.4302 0.6709\nv 1.302 0.0019 0.4992\nv 1.427 0.152 0.5612\nv 1.4575 0.4319 0.6732\nv 1.4105 0.0011 0.5008\nv 1.5386 0.152 0.5622\nv 1.575 0.4338 0.6748\nv 1.519 0.0006 0.5017\nv 1.6502 0.152 0.5624\nv 1.6925 0.4358 0.6756\nv 1.6275 0.0002 0.5018\nv 1.7617 0.152 0.5616\nv 1.81 0.4381 0.6756\nv 1.736 0 0.5011\nv 1.8731 0.152 0.5601\nv 1.9275 0.4405 0.6748\nv 1.8445 0 0.4996\nv 1.9845 0.152 0.5575\nv 2.045 0.4431 0.6731\nv 1.953 0.0001 0.4972\nv 2.0959 0.152 0.5539\nv 2.1625 0.446 0.6704\nv 2.0615 0.0003 0.4938\nv 2.2071 0.152 0.549\nv 2.28 0.4492 0.6664\nv 2.17 0.0008 0.4892\nv 2.3182 0.152 0.5425\nv 2.3975 0.4526 0.6611\nv 2.2785 0.0015 0.4831\nv 2.4291 0.152 0.5343\nv 2.515 0.4564 0.6542\nv 2.387 0.0026 0.4755\nv 2.5399 0.152 0.5243\nv 2.6325 0.4605 0.6456\nv 2.4955 0.0041 0.4662\nv 2.6504 0.152 0.5123\nv 2.75 0.465 0.635\nv 2.604 0.006 0.455\nv 2.7607 0.152 0.4979\nv 2.8675 0.4699 0.6224\nv 2.7125 0.0084 0.4417\nv 2.8707 0.152 0.4813\nv 2.985 0.4752 0.6074\nv 2.821 0.0114 0.4264\nv 2.9804 0.152 0.4623\nv 3.1025 0.4809 0.5899\nv 2.9295 0.015 0.4091\nv 3.0896 0.152 0.4408\nv 3.22 0.487 0.5697\nv 3.038 0.0193 0.3897\nv 3.1985 0.152 0.4168\nv 3.3375 0.4933 0.5464\nv 3.1465 0.0243 0.3683\nv 3.3069 0.152 0.3904\nv 3.455 0.5 0.52\nv 3.255 0.03 0.345\nv 3.4148 0.152 0.3615\nv 3.5725 0.507 0.4901\nv 3.3635 0.0366 0.3197\nv 3.5221 0.152 0.3299\nv 3.69 0.5143 0.4562\nv 3.472 0.044 0.2923\nv 3.6286 0.152 0.2957\nv 3.8075 0.5219 0.4179\nv 3.5805 0.0525 0.2628\nv 3.7344 0.152 0.2587\nv 3.925 0.5299 0.3745\nv 3.689 0.062 0.2311\nv 3.8392 0.152 0.219\nv 4.0425 0.5383 0.3255\nv 3.7975 0.0727 0.1971\nv 3.943 0.152 0.1767\nv 4.16 0.5471 0.2706\nv 3.906 0.0846 0.1607\nv 4.0457 0.152 0.1328\nv 4.2775 0.5562 0.2105\nv 4.0145 0.0975 0.1223\nv 4.1474 0.152 0.0881\nv 4.395 0.5657 0.1465\nv 4.123 0.1113 0.0824\nv 4.2481 0.152 0.0437\nv 4.5125 0.5753 0.0799\nv 4.2315 0.1255 0.0414\nv 4.3478 0.152 0.0003\nv 4.63 0.585 0.012\nv 3.7 0.5149 0.4531\nv 3.7 0.5149 -0.4531\nv -0.0686 0.443 -0.577\nv -0.0716 0.443 -0.6229\nv -0.0714 0.397 -0.623\nv -0.0684 0.397 -0.5771\nv 0.0491 0.3974 -0.5848\nv 0.0461 0.3974 -0.6307\nv 0.0459 0.4434 -0.6306\nv 0.0489 0.4434 -0.5847\nv 0.1666 0.3979 -0.5924\nv 0.1636 0.3979 -0.6383\nv 0.1634 0.4439 -0.6382\nv 0.1664 0.4439 -0.5923\nv 0.1663 0.4439 -0.5923\nv 0.1635 0.4439 -0.6382\nv 0.1637 0.3979 -0.6383\nv 0.1665 0.3979 -0.5924\nv 0.284 0.3984 -0.5998\nv 0.2812 0.3984 -0.6457\nv 0.281 0.4444 -0.6456\nv 0.2838 0.4444 -0.5997\nv 0.281 0.4444 -0.6457\nv 0.284 0.3984 -0.5997\nv 0.4015 0.3989 -0.6069\nv 0.3987 0.3989 -0.6529\nv 0.3985 0.4449 -0.6529\nv 0.4013 0.4449 -0.6069\nv 0.4012 0.4449 -0.6069\nv 0.3988 0.3989 -0.6529\nv 0.519 0.3996 -0.6138\nv 0.5163 0.3996 -0.6598\nv 0.516 0.4456 -0.6598\nv 0.5187 0.4456 -0.6138\nv 0.5161 0.4456 -0.6598\nv 0.5189 0.3996 -0.6138\nv 0.6364 0.4003 -0.6204\nv 0.6338 0.4003 -0.6664\nv 0.6336 0.4463 -0.6664\nv 0.6362 0.4463 -0.6204\nv 0.636 0.4463 -0.6204\nv 0.6337 0.4463 -0.6664\nv 0.634 0.4003 -0.6664\nv 0.6363 0.4003 -0.6204\nv 0.7538 0.4011 -0.6264\nv 0.7515 0.4011 -0.6724\nv 0.7512 0.4471 -0.6724\nv 0.7535 0.4471 -0.6264\nv 0.7534 0.4471 -0.6264\nv 0.7516 0.4011 -0.6724\nv 0.8713 0.402 -0.632\nv 0.8691 0.402 -0.678\nv 0.8687 0.448 -0.678\nv 0.8709 0.448 -0.632\nv 0.8708 0.448 -0.632\nv 0.8688 0.448 -0.678\nv 0.8692 0.402 -0.678\nv 0.8712 0.402 -0.632\nv 0.9887 0.4031 -0.637\nv 0.9867 0.4031 -0.683\nv 0.9863 0.4491 -0.683\nv 0.9883 0.4491 -0.637\nv 0.9881 0.4491 -0.637\nv 0.9864 0.4491 -0.683\nv 0.9869 0.4031 -0.683\nv 0.9886 0.4031 -0.637\nv 1.1061 0.4043 -0.6413\nv 1.1044 0.4043 -0.6873\nv 1.1039 0.4503 -0.6873\nv 1.1056 0.4503 -0.6413\nv 1.1055 0.4503 -0.6413\nv 1.104 0.4503 -0.6873\nv 1.1045 0.4043 -0.6873\nv 1.106 0.4043 -0.6413\nv 1.2235 0.4057 -0.645\nv 1.222 0.4057 -0.691\nv 1.2215 0.4517 -0.691\nv 1.223 0.4517 -0.645\nv 1.2228 0.4517 -0.645\nv 1.2216 0.4517 -0.691\nv 1.2222 0.4057 -0.691\nv 1.2234 0.4057 -0.645\nv 1.3409 0.4072 -0.6479\nv 1.3397 0.4072 -0.6939\nv 1.3391 0.4532 -0.6939\nv 1.3403 0.4532 -0.6479\nv 1.3401 0.4532 -0.6479\nv 1.3392 0.4532 -0.6939\nv 1.3399 0.4072 -0.6939\nv 1.3408 0.4072 -0.6479\nv 1.4583 0.4089 -0.6502\nv 1.4574 0.4089 -0.6962\nv 1.4567 0.4549 -0.6962\nv 1.4576 0.4549 -0.6502\nv 1.4574 0.4549 -0.6502\nv 1.4568 0.4549 -0.6962\nv 1.4576 0.4089 -0.6962\nv 1.4582 0.4089 -0.6502\nv 1.5757 0.4108 -0.6518\nv 1.5751 0.4108 -0.6978\nv 1.5743 0.4568 -0.6978\nv 1.5749 0.4568 -0.6518\nv 1.5748 0.4568 -0.6518\nv 1.5745 0.4568 -0.6978\nv 1.5752 0.4108 -0.6978\nv 1.5755 0.4108 -0.6518\nv 1.693 0.4128 -0.6526\nv 1.6927 0.4128 -0.6986\nv 1.692 0.4588 -0.6986\nv 1.6923 0.4588 -0.6526\nv 1.692 0.4588 -0.6526\nv 1.693 0.4128 -0.6986\nv 1.8105 0.4151 -0.6526\nv 1.8105 0.4151 -0.6986\nv 1.8095 0.4611 -0.6986\nv 1.8095 0.4611 -0.6526\nv 1.8094 0.4611 -0.6526\nv 1.8097 0.4611 -0.6986\nv 1.8106 0.4151 -0.6986\nv 1.8103 0.4151 -0.6526\nv 1.9278 0.4175 -0.6518\nv 1.9281 0.4175 -0.6978\nv 1.9272 0.4635 -0.6978\nv 1.9269 0.4635 -0.6518\nv 1.9267 0.4635 -0.6518\nv 1.9273 0.4635 -0.6978\nv 1.9283 0.4175 -0.6978\nv 1.9277 0.4175 -0.6518\nv 2.0452 0.4201 -0.6501\nv 2.0458 0.4201 -0.6961\nv 2.0448 0.4661 -0.6961\nv 2.0442 0.4661 -0.6501\nv 2.0439 0.4661 -0.6501\nv 2.045 0.4661 -0.6961\nv 2.0461 0.4201 -0.6961\nv 2.045 0.4201 -0.6501\nv 2.1625 0.423 -0.6474\nv 2.1636 0.423 -0.6934\nv 2.1625 0.469 -0.6934\nv 2.1614 0.469 -0.6474\nv 2.1611 0.469 -0.6474\nv 2.1627 0.469 -0.6934\nv 2.1639 0.423 -0.6934\nv 2.1623 0.423 -0.6474\nv 2.2798 0.4262 -0.6434\nv 2.2814 0.4262 -0.6894\nv 2.2802 0.4722 -0.6894\nv 2.2786 0.4722 -0.6434\nv 2.2783 0.4722 -0.6435\nv 2.2804 0.4722 -0.6894\nv 2.2817 0.4262 -0.6893\nv 2.2796 0.4262 -0.6434\nv 2.3971 0.4296 -0.6381\nv 2.3992 0.4296 -0.684\nv 2.3979 0.4756 -0.6841\nv 2.3958 0.4756 -0.6382\nv 2.3954 0.4756 -0.6382\nv 2.3981 0.4756 -0.6841\nv 2.3996 0.4296 -0.684\nv 2.3969 0.4296 -0.6381\nv 2.5144 0.4334 -0.6312\nv 2.5171 0.4334 -0.6771\nv 2.5156 0.4794 -0.6772\nv 2.5129 0.4794 -0.6313\nv 2.5125 0.4794 -0.6313\nv 2.5159 0.4794 -0.6772\nv 2.5175 0.4334 -0.6771\nv 2.5141 0.4334 -0.6312\nv 2.6316 0.4375 -0.6226\nv 2.635 0.4375 -0.6685\nv 2.6334 0.4835 -0.6686\nv 2.63 0.4835 -0.6227\nv 2.6296 0.4835 -0.6228\nv 2.6337 0.4835 -0.6686\nv 2.6354 0.4375 -0.6684\nv 2.6313 0.4375 -0.6226\nv 2.7488 0.442 -0.612\nv 2.7529 0.442 -0.6578\nv 2.7512 0.488 -0.658\nv 2.7471 0.488 -0.6122\nv 2.7466 0.488 -0.6122\nv 2.7515 0.488 -0.658\nv 2.7534 0.442 -0.6578\nv 2.7485 0.442 -0.612\nv 2.866 0.4469 -0.5994\nv 2.8709 0.4469 -0.6452\nv 2.869 0.4929 -0.6454\nv 2.8641 0.4929 -0.5996\nv 2.8636 0.4929 -0.5997\nv 2.8694 0.4929 -0.6453\nv 2.8714 0.4469 -0.6451\nv 2.8656 0.4469 -0.5995\nv 2.9831 0.4522 -0.5845\nv 2.9889 0.4522 -0.6301\nv 2.9869 0.4982 -0.6303\nv 2.9811 0.4982 -0.5847\nv 2.9805 0.4982 -0.5848\nv 2.9873 0.4982 -0.6303\nv 2.9895 0.4522 -0.63\nv 2.9827 0.4522 -0.5845\nv 3.1002 0.4579 -0.567\nv 3.107 0.4579 -0.6125\nv 3.1048 0.5039 -0.6128\nv 3.098 0.5039 -0.5673\nv 3.0974 0.5039 -0.5674\nv 3.1052 0.5039 -0.6128\nv 3.1076 0.4579 -0.6124\nv 3.0998 0.4579 -0.567\nv 3.2173 0.464 -0.5468\nv 3.2251 0.464 -0.5922\nv 3.2227 0.51 -0.5926\nv 3.2149 0.51 -0.5472\nv 3.2143 0.51 -0.5474\nv 3.2233 0.51 -0.5925\nv 3.2257 0.464 -0.592\nv 3.2167 0.464 -0.5469\nv 3.3342 0.4703 -0.5236\nv 3.3432 0.4703 -0.5687\nv 3.3408 0.5163 -0.5692\nv 3.3318 0.5163 -0.5241\nv 3.3312 0.5163 -0.5242\nv 3.3413 0.5163 -0.5691\nv 3.3438 0.4703 -0.5686\nv 3.3337 0.4703 -0.5237\nv 3.4512 0.477 -0.4973\nv 3.4613 0.477 -0.5422\nv 3.4588 0.523 -0.5427\nv 3.4487 0.523 -0.4978\nv 3.448 0.523 -0.498\nv 3.4594 0.523 -0.5426\nv 3.462 0.477 -0.542\nv 3.4506 0.477 -0.4974\nv 3.5681 0.484 -0.4675\nv 3.5795 0.484 -0.5121\nv 3.5769 0.53 -0.5127\nv 3.5655 0.53 -0.4681\nv 3.5648 0.53 -0.4684\nv 3.5776 0.53 -0.5126\nv 3.5802 0.484 -0.5118\nv 3.5674 0.484 -0.4676\nv 3.6849 0.4913 -0.4337\nv 3.6977 0.4913 -0.4779\nv 3.6951 0.5373 -0.4787\nv 3.6823 0.5373 -0.4345\nv 3.6815 0.5373 -0.4348\nv 3.6958 0.5373 -0.4785\nv 3.6985 0.4913 -0.4776\nv 3.6842 0.4913 -0.4339\nv 3.8017 0.4989 -0.3956\nv 3.816 0.4989 -0.4393\nv 3.8133 0.5449 -0.4402\nv 3.799 0.5449 -0.3965\nv 3.7982 0.5449 -0.3968\nv 3.8141 0.5449 -0.44\nv 3.8168 0.4989 -0.439\nv 3.8009 0.4989 -0.3958\nv 3.9184 0.5069 -0.3524\nv 3.9343 0.5069 -0.3956\nv 3.9316 0.5529 -0.3966\nv 3.9157 0.5529 -0.3534\nv 3.9147 0.5529 -0.3539\nv 3.9325 0.5529 -0.3963\nv 3.9353 0.5069 -0.3951\nv 3.9175 0.5069 -0.3527\nv 4.035 0.5153 -0.3037\nv 4.0528 0.5153 -0.3461\nv 4.05 0.5613 -0.3473\nv 4.0322 0.5613 -0.3049\nv 4.0314 0.5612 -0.3053\nv 4.0508 0.5612 -0.347\nv 4.0536 0.5154 -0.3457\nv 4.0342 0.5154 -0.304\nv 4.1517 0.5242 -0.2491\nv 4.1711 0.5242 -0.2908\nv 4.1683 0.57 -0.2921\nv 4.1489 0.57 -0.2504\nv 4.1481 0.57 -0.2508\nv 4.1691 0.57 -0.2918\nv 4.1719 0.5242 -0.2904\nv 4.1509 0.5242 -0.2494\nv 4.2684 0.5333 -0.1893\nv 4.2894 0.5333 -0.2303\nv 4.2866 0.5791 -0.2317\nv 4.2656 0.5791 -0.1907\nv 4.2651 0.5791 -0.1911\nv 4.2871 0.5791 -0.2315\nv 4.2899 0.5333 -0.2299\nv 4.2679 0.5333 -0.1895\nv 4.3854 0.5428 -0.1255\nv 4.4074 0.5428 -0.1659\nv 4.4046 0.5886 -0.1675\nv 4.3826 0.5886 -0.1271\nv 4.3822 0.5886 -0.1273\nv 4.4049 0.5886 -0.1673\nv 4.4078 0.5428 -0.1657\nv 4.3851 0.5428 -0.1257\nv 4.5026 0.5524 -0.0591\nv 4.5253 0.5524 -0.0991\nv 4.5224 0.5982 -0.1007\nv 4.4997 0.5982 -0.0607\nv 4.4996 0.5982 -0.0608\nv 4.5226 0.5982 -0.1006\nv 4.5254 0.5524 -0.099\nv 4.5024 0.5524 -0.0592\nv 4.6199 0.5621 0.0087\nv 4.6429 0.5621 -0.0311\nv 4.6401 0.6079 -0.0327\nv 4.6171 0.6079 0.0071\nv -0.0716 0.443 0.6229\nv -0.0686 0.443 0.577\nv -0.0684 0.397 0.5771\nv -0.0714 0.397 0.623\nv 0.0461 0.3974 0.6307\nv 0.0491 0.3974 0.5848\nv 0.0489 0.4434 0.5847\nv 0.0459 0.4434 0.6306\nv 0.1636 0.3979 0.6383\nv 0.1666 0.3979 0.5924\nv 0.1664 0.4439 0.5923\nv 0.1634 0.4439 0.6382\nv 0.1635 0.4439 0.6382\nv 0.1663 0.4439 0.5923\nv 0.1665 0.3979 0.5924\nv 0.1637 0.3979 0.6383\nv 0.2812 0.3984 0.6457\nv 0.284 0.3984 0.5998\nv 0.2838 0.4444 0.5997\nv 0.281 0.4444 0.6456\nv 0.281 0.4444 0.6457\nv 0.284 0.3984 0.5997\nv 0.3987 0.3989 0.6529\nv 0.4015 0.3989 0.6069\nv 0.4013 0.4449 0.6069\nv 0.3985 0.4449 0.6529\nv 0.4012 0.4449 0.6069\nv 0.3988 0.3989 0.6529\nv 0.5163 0.3996 0.6598\nv 0.519 0.3996 0.6138\nv 0.5187 0.4456 0.6138\nv 0.516 0.4456 0.6598\nv 0.5161 0.4456 0.6598\nv 0.5189 0.3996 0.6138\nv 0.6338 0.4003 0.6664\nv 0.6364 0.4003 0.6204\nv 0.6362 0.4463 0.6204\nv 0.6336 0.4463 0.6664\nv 0.6337 0.4463 0.6664\nv 0.636 0.4463 0.6204\nv 0.6363 0.4003 0.6204\nv 0.634 0.4003 0.6664\nv 0.7515 0.4011 0.6724\nv 0.7538 0.4011 0.6264\nv 0.7535 0.4471 0.6264\nv 0.7512 0.4471 0.6724\nv 0.7534 0.4471 0.6264\nv 0.7516 0.4011 0.6724\nv 0.8691 0.402 0.678\nv 0.8713 0.402 0.632\nv 0.8709 0.448 0.632\nv 0.8687 0.448 0.678\nv 0.8688 0.448 0.678\nv 0.8708 0.448 0.632\nv 0.8712 0.402 0.632\nv 0.8692 0.402 0.678\nv 0.9867 0.4031 0.683\nv 0.9887 0.4031 0.637\nv 0.9883 0.4491 0.637\nv 0.9863 0.4491 0.683\nv 0.9864 0.4491 0.683\nv 0.9881 0.4491 0.637\nv 0.9886 0.4031 0.637\nv 0.9869 0.4031 0.683\nv 1.1044 0.4043 0.6873\nv 1.1061 0.4043 0.6413\nv 1.1056 0.4503 0.6413\nv 1.1039 0.4503 0.6873\nv 1.104 0.4503 0.6873\nv 1.1055 0.4503 0.6413\nv 1.106 0.4043 0.6413\nv 1.1045 0.4043 0.6873\nv 1.222 0.4057 0.691\nv 1.2235 0.4057 0.645\nv 1.223 0.4517 0.645\nv 1.2215 0.4517 0.691\nv 1.2216 0.4517 0.691\nv 1.2228 0.4517 0.645\nv 1.2234 0.4057 0.645\nv 1.2222 0.4057 0.691\nv 1.3397 0.4072 0.6939\nv 1.3409 0.4072 0.6479\nv 1.3403 0.4532 0.6479\nv 1.3391 0.4532 0.6939\nv 1.3392 0.4532 0.6939\nv 1.3401 0.4532 0.6479\nv 1.3408 0.4072 0.6479\nv 1.3399 0.4072 0.6939\nv 1.4574 0.4089 0.6962\nv 1.4583 0.4089 0.6502\nv 1.4576 0.4549 0.6502\nv 1.4567 0.4549 0.6962\nv 1.4568 0.4549 0.6962\nv 1.4574 0.4549 0.6502\nv 1.4582 0.4089 0.6502\nv 1.4576 0.4089 0.6962\nv 1.5751 0.4108 0.6978\nv 1.5757 0.4108 0.6518\nv 1.5749 0.4568 0.6518\nv 1.5743 0.4568 0.6978\nv 1.5745 0.4568 0.6978\nv 1.5748 0.4568 0.6518\nv 1.5755 0.4108 0.6518\nv 1.5752 0.4108 0.6978\nv 1.6927 0.4128 0.6986\nv 1.693 0.4128 0.6526\nv 1.6923 0.4588 0.6526\nv 1.692 0.4588 0.6986\nv 1.692 0.4588 0.6526\nv 1.693 0.4128 0.6986\nv 1.8105 0.4151 0.6986\nv 1.8105 0.4151 0.6526\nv 1.8095 0.4611 0.6526\nv 1.8095 0.4611 0.6986\nv 1.8097 0.4611 0.6986\nv 1.8094 0.4611 0.6526\nv 1.8103 0.4151 0.6526\nv 1.8106 0.4151 0.6986\nv 1.9281 0.4175 0.6978\nv 1.9278 0.4175 0.6518\nv 1.9269 0.4635 0.6518\nv 1.9272 0.4635 0.6978\nv 1.9273 0.4635 0.6978\nv 1.9267 0.4635 0.6518\nv 1.9277 0.4175 0.6518\nv 1.9283 0.4175 0.6978\nv 2.0458 0.4201 0.6961\nv 2.0452 0.4201 0.6501\nv 2.0442 0.4661 0.6501\nv 2.0448 0.4661 0.6961\nv 2.045 0.4661 0.6961\nv 2.0439 0.4661 0.6501\nv 2.045 0.4201 0.6501\nv 2.0461 0.4201 0.6961\nv 2.1636 0.423 0.6934\nv 2.1625 0.423 0.6474\nv 2.1614 0.469 0.6474\nv 2.1625 0.469 0.6934\nv 2.1627 0.469 0.6934\nv 2.1611 0.469 0.6474\nv 2.1623 0.423 0.6474\nv 2.1639 0.423 0.6934\nv 2.2814 0.4262 0.6894\nv 2.2798 0.4262 0.6434\nv 2.2786 0.4722 0.6434\nv 2.2802 0.4722 0.6894\nv 2.2804 0.4722 0.6894\nv 2.2783 0.4722 0.6435\nv 2.2796 0.4262 0.6434\nv 2.2817 0.4262 0.6893\nv 2.3992 0.4296 0.684\nv 2.3971 0.4296 0.6381\nv 2.3958 0.4756 0.6382\nv 2.3979 0.4756 0.6841\nv 2.3981 0.4756 0.6841\nv 2.3954 0.4756 0.6382\nv 2.3969 0.4296 0.6381\nv 2.3996 0.4296 0.684\nv 2.5171 0.4334 0.6771\nv 2.5144 0.4334 0.6312\nv 2.5129 0.4794 0.6313\nv 2.5156 0.4794 0.6772\nv 2.5159 0.4794 0.6772\nv 2.5125 0.4794 0.6313\nv 2.5141 0.4334 0.6312\nv 2.5175 0.4334 0.6771\nv 2.635 0.4375 0.6685\nv 2.6316 0.4375 0.6226\nv 2.63 0.4835 0.6227\nv 2.6334 0.4835 0.6686\nv 2.6337 0.4835 0.6686\nv 2.6296 0.4835 0.6228\nv 2.6313 0.4375 0.6226\nv 2.6354 0.4375 0.6684\nv 2.7529 0.442 0.6578\nv 2.7488 0.442 0.612\nv 2.7471 0.488 0.6122\nv 2.7512 0.488 0.658\nv 2.7515 0.488 0.658\nv 2.7466 0.488 0.6122\nv 2.7485 0.442 0.612\nv 2.7534 0.442 0.6578\nv 2.8709 0.4469 0.6452\nv 2.866 0.4469 0.5994\nv 2.8641 0.4929 0.5996\nv 2.869 0.4929 0.6454\nv 2.8694 0.4929 0.6453\nv 2.8636 0.4929 0.5997\nv 2.8656 0.4469 0.5995\nv 2.8714 0.4469 0.6451\nv 2.9889 0.4522 0.6301\nv 2.9831 0.4522 0.5845\nv 2.9811 0.4982 0.5847\nv 2.9869 0.4982 0.6303\nv 2.9873 0.4982 0.6303\nv 2.9805 0.4982 0.5848\nv 2.9827 0.4522 0.5845\nv 2.9895 0.4522 0.63\nv 3.107 0.4579 0.6125\nv 3.1002 0.4579 0.567\nv 3.098 0.5039 0.5673\nv 3.1048 0.5039 0.6128\nv 3.1052 0.5039 0.6128\nv 3.0974 0.5039 0.5674\nv 3.0998 0.4579 0.567\nv 3.1076 0.4579 0.6124\nv 3.2251 0.464 0.5922\nv 3.2173 0.464 0.5468\nv 3.2149 0.51 0.5472\nv 3.2227 0.51 0.5926\nv 3.2233 0.51 0.5925\nv 3.2143 0.51 0.5474\nv 3.2167 0.464 0.5469\nv 3.2257 0.464 0.592\nv 3.3432 0.4703 0.5687\nv 3.3342 0.4703 0.5236\nv 3.3318 0.5163 0.5241\nv 3.3408 0.5163 0.5692\nv 3.3413 0.5163 0.5691\nv 3.3312 0.5163 0.5242\nv 3.3337 0.4703 0.5237\nv 3.3438 0.4703 0.5686\nv 3.4613 0.477 0.5422\nv 3.4512 0.477 0.4973\nv 3.4487 0.523 0.4978\nv 3.4588 0.523 0.5427\nv 3.4594 0.523 0.5426\nv 3.448 0.523 0.498\nv 3.4506 0.477 0.4974\nv 3.462 0.477 0.542\nv 3.5795 0.484 0.5121\nv 3.5681 0.484 0.4675\nv 3.5655 0.53 0.4681\nv 3.5769 0.53 0.5127\nv 3.5776 0.53 0.5126\nv 3.5648 0.53 0.4684\nv 3.5674 0.484 0.4676\nv 3.5802 0.484 0.5118\nv 3.6977 0.4913 0.4779\nv 3.6849 0.4913 0.4337\nv 3.6823 0.5373 0.4345\nv 3.6951 0.5373 0.4787\nv 3.6958 0.5373 0.4785\nv 3.6815 0.5373 0.4348\nv 3.6842 0.4913 0.4339\nv 3.6985 0.4913 0.4776\nv 3.816 0.4989 0.4393\nv 3.8017 0.4989 0.3956\nv 3.799 0.5449 0.3965\nv 3.8133 0.5449 0.4402\nv 3.8141 0.5449 0.44\nv 3.7982 0.5449 0.3968\nv 3.8009 0.4989 0.3958\nv 3.8168 0.4989 0.439\nv 3.9343 0.5069 0.3956\nv 3.9184 0.5069 0.3524\nv 3.9157 0.5529 0.3534\nv 3.9316 0.5529 0.3966\nv 3.9325 0.5529 0.3963\nv 3.9147 0.5529 0.3539\nv 3.9175 0.5069 0.3527\nv 3.9353 0.5069 0.3951\nv 4.0528 0.5153 0.3461\nv 4.035 0.5153 0.3037\nv 4.0322 0.5613 0.3049\nv 4.05 0.5613 0.3473\nv 4.0508 0.5612 0.347\nv 4.0314 0.5612 0.3053\nv 4.0342 0.5154 0.304\nv 4.0536 0.5154 0.3457\nv 4.1711 0.5242 0.2908\nv 4.1517 0.5242 0.2491\nv 4.1489 0.57 0.2504\nv 4.1683 0.57 0.2921\nv 4.1691 0.57 0.2918\nv 4.1481 0.57 0.2508\nv 4.1509 0.5242 0.2494\nv 4.1719 0.5242 0.2904\nv 4.2894 0.5333 0.2303\nv 4.2684 0.5333 0.1893\nv 4.2656 0.5791 0.1907\nv 4.2866 0.5791 0.2317\nv 4.2871 0.5791 0.2315\nv 4.2651 0.5791 0.1911\nv 4.2679 0.5333 0.1895\nv 4.2899 0.5333 0.2299\nv 4.4074 0.5428 0.1659\nv 4.3854 0.5428 0.1255\nv 4.3826 0.5886 0.1271\nv 4.4046 0.5886 0.1675\nv 4.4049 0.5886 0.1673\nv 4.3822 0.5886 0.1273\nv 4.3851 0.5428 0.1257\nv 4.4078 0.5428 0.1657\nv 4.5253 0.5524 0.0991\nv 4.5026 0.5524 0.0591\nv 4.4997 0.5982 0.0607\nv 4.5224 0.5982 0.1007\nv 4.5226 0.5982 0.1006\nv 4.4996 0.5982 0.0608\nv 4.5024 0.5524 0.0592\nv 4.5254 0.5524 0.099\nv 4.6429 0.5621 0.0311\nv 4.6199 0.5621 -0.0087\nv 4.6171 0.6079 -0.0071\nv 4.6401 0.6079 0.0327\nv 0 0.035 0.4085\nv 0.1085 0.0311 0.4159\nv 0.1085 0.0311 -0.4159\nv 0 0.035 -0.4085\nv 0.217 0.0272 0.4232\nv 0.217 0.0272 -0.4232\nv 0.3255 0.0235 0.4304\nv 0.3255 0.0235 -0.4304\nv 0.434 0.0198 0.4373\nv 0.434 0.0198 -0.4373\nv 0.5425 0.0164 0.4438\nv 0.5425 0.0164 -0.4438\nv 0.651 0.0133 0.45\nv 0.651 0.0133 -0.45\nv 0.7595 0.0105 0.4557\nv 0.7595 0.0105 -0.4557\nv 0.868 0.008 0.4607\nv 0.868 0.008 -0.4607\nv 0.9765 0.0059 0.4651\nv 0.9765 0.0059 -0.4651\nv 1.085 0.0042 0.4689\nv 1.085 0.0042 -0.4689\nv 1.1935 0.0029 0.4719\nv 1.1935 0.0029 -0.4719\nv 1.302 0.0019 0.4742\nv 1.302 0.0019 -0.4742\nv 1.4105 0.0011 0.4758\nv 1.4105 0.0011 -0.4758\nv 1.519 0.0006 0.4766\nv 1.519 0.0006 -0.4766\nv 1.6275 0.0002 0.4767\nv 1.6275 0.0002 -0.4767\nv 1.736 0 0.476\nv 1.736 0 -0.476\nv 1.8445 0 0.4746\nv 1.8445 0 -0.4746\nv 1.953 0.0001 0.4723\nv 1.953 0.0001 -0.4723\nv 2.0615 0.0003 0.4691\nv 2.0615 0.0003 -0.4691\nv 2.17 0.0008 0.4647\nv 2.17 0.0008 -0.4647\nv 2.2785 0.0015 0.4589\nv 2.2785 0.0015 -0.4589\nv 2.387 0.0026 0.4517\nv 2.387 0.0026 -0.4517\nv 2.4955 0.0041 0.4429\nv 2.4955 0.0041 -0.4429\nv 2.604 0.006 0.4323\nv 2.604 0.006 -0.4323\nv 2.7125 0.0084 0.4196\nv 2.7125 0.0084 -0.4196\nv 2.821 0.0114 0.4051\nv 2.821 0.0114 -0.4051\nv 2.9295 0.015 0.3886\nv 2.9295 0.015 -0.3886\nv 3.038 0.0193 0.3702\nv 3.038 0.0193 -0.3702\nv 3.1465 0.0243 0.3499\nv 3.1465 0.0243 -0.3499\nv 3.255 0.03 0.3277\nv 3.255 0.03 -0.3277\nv 3.3635 0.0366 0.3037\nv 3.3635 0.0366 -0.3037\nv 3.472 0.044 0.2777\nv 3.472 0.044 -0.2777\nv 3.5805 0.0525 0.2497\nv 3.5805 0.0525 -0.2497\nv 3.689 0.062 0.2195\nv 3.689 0.062 -0.2195\nv 3.7975 0.0727 0.1872\nv 3.7975 0.0727 -0.1872\nv 3.906 0.0846 0.1527\nv 3.906 0.0846 -0.1527\nv 4.0145 0.0975 0.1162\nv 4.0145 0.0975 -0.1162\nv 4.123 0.1113 0.0783\nv 4.123 0.1113 -0.0783\nv 4.2315 0.1255 0.0393\nv 4.2315 0.1255 -0.0393\nv 0.02 0.02 0.4889\nv 0.02 0.02 -0.4889\nv 0.02 0.309 -0.5556\nv 0.02 0.309 0.5556\nv 0.6 0.02 0.5225\nv 0.6 0.02 -0.5225\nv 0.6 0.309 -0.5937\nv 0.6 0.309 0.5937\nv 1.6 0.02 0.5298\nv 1.6 0.02 -0.5298\nv 1.6 0.259 -0.602\nv 1.6 0.259 0.602\nv 1.9 0.02 0.5271\nv 1.9 0.02 -0.5271\nv 1.9 0.259 -0.599\nv 1.9 0.259 0.599\nv 2.85 0.02 0.4638\nv 2.85 0.02 -0.4638\nv 2.85 0.259 -0.527\nv 2.85 0.259 0.527\nv 3.15 0.02 0.4162\nv 3.15 0.02 -0.4162\nv 3.15 0.259 -0.473\nv 3.15 0.259 0.473\nv 3.7 0.0631 0.2278\nv 3.7 0.0631 -0.2278\nv 1 0.447 -0.695\nv 1.28 0.447 -0.695\nv 1.28 0.447 -1.075\nv 1 0.447 -1.075\nv 1 0.202 -1.075\nv 1.28 0.202 -1.075\nv 1 0.202 -0.695\nv 1.28 0.202 -0.695\nv 1.295 0.447 -0.695\nv 1.575 0.447 -0.695\nv 1.575 0.447 -1.075\nv 1.295 0.447 -1.075\nv 1.295 0.202 -1.075\nv 1.575 0.202 -1.075\nv 1.295 0.202 -0.695\nv 1.575 0.202 -0.695\nv 1 0.447 0.695\nv 1.28 0.447 0.695\nv 1.28 0.447 1.075\nv 1 0.447 1.075\nv 1 0.202 1.075\nv 1.28 0.202 1.075\nv 1 0.202 0.695\nv 1.28 0.202 0.695\nv 1.295 0.447 0.695\nv 1.575 0.447 0.695\nv 1.575 0.447 1.075\nv 1.295 0.447 1.075\nv 1.295 0.202 1.075\nv 1.575 0.202 1.075\nv 1.295 0.202 0.695\nv 1.575 0.202 0.695\nv 2.38 0.447 -0.682\nv 2.66 0.447 -0.682\nv 2.66 0.447 -1.062\nv 2.38 0.447 -1.062\nv 2.38 0.202 -1.062\nv 2.66 0.202 -1.062\nv 2.38 0.202 -0.682\nv 2.66 0.202 -0.682\nv 2.675 0.447 -0.682\nv 2.955 0.447 -0.682\nv 2.955 0.447 -1.062\nv 2.675 0.447 -1.062\nv 2.675 0.202 -1.062\nv 2.955 0.202 -1.062\nv 2.675 0.202 -0.682\nv 2.955 0.202 -0.682\nv 2.38 0.447 0.682\nv 2.66 0.447 0.682\nv 2.66 0.447 1.062\nv 2.38 0.447 1.062\nv 2.38 0.202 1.062\nv 2.66 0.202 1.062\nv 2.38 0.202 0.682\nv 2.66 0.202 0.682\nv 2.675 0.447 0.682\nv 2.955 0.447 0.682\nv 2.955 0.447 1.062\nv 2.675 0.447 1.062\nv 2.675 0.202 1.062\nv 2.955 0.202 1.062\nv 2.675 0.202 0.682\nv 2.955 0.202 0.682\nv -0.27 0.43 0.095\nv -0.27 0.43 -0.095\nv -0.27 0.69 -0.095\nv -0.27 0.69 0.095\nv -0.06 0.43 0.095\nv -0.06 0.43 -0.095\nv -0.06 0.69 -0.095\nv -0.06 0.69 0.095\nv -0.215 0.152 0.04\nv -0.215 0.152 -0.04\nv -0.215 0.43 -0.04\nv -0.215 0.43 0.04\nv -0.13 0.152 0.04\nv -0.13 0.152 -0.04\nv -0.13 0.43 -0.04\nv -0.13 0.43 0.04\nv 0.532 1.0371 -0.3356\nv 0.5017 1.0371 -0.3511\nv 0.488 1.0209 -0.3244\nv 0.5183 1.0209 -0.3089\nv 0.7483 0.0839 -0.7577\nv 0.718 0.0839 -0.7732\nv 0.7317 0.1001 -0.7998\nv 0.762 0.1001 -0.7843\nv 1.9312 0.9876 0.3506\nv 1.9617 0.9876 0.3357\nv 1.9488 0.9704 0.3094\nv 1.9183 0.9704 0.3243\nv 2.1483 0.0834 0.7945\nv 2.1788 0.0834 0.7795\nv 2.1917 0.1006 0.8058\nv 2.1612 0.1006 0.8208\nv 3.2065 0.9769 -0.3127\nv 3.2065 0.9887 -0.3446\nv 3.1735 0.9811 -0.3473\nv 3.1735 0.9693 -0.3154\nv 3.4035 0.0823 -0.6433\nv 3.4035 0.0941 -0.6752\nv 3.4365 0.1017 -0.6724\nv 3.4365 0.0899 -0.6405\no trup\nusemtl trup\nf 1 2 3 4\nf 5 6 2 1\nf 2 7 8 3\nf 6 9 7 2\nf 7 10 11 8\nf 9 12 10 7\nf 10 13 14 11\nf 12 15 13 10\nf 13 16 17 14\nf 15 18 16 13\nf 16 19 20 17\nf 18 21 19 16\nf 19 22 23 20\nf 21 24 22 19\nf 22 25 26 23\nf 24 27 25 22\nf 25 28 29 26\nf 27 30 28 25\nf 28 31 32 29\nf 30 33 31 28\nf 31 34 35 32\nf 33 36 34 31\nf 34 37 38 35\nf 36 39 37 34\nf 37 40 41 38\nf 39 42 40 37\nf 40 43 44 41\nf 42 45 43 40\nf 43 46 47 44\nf 45 48 46 43\nf 46 49 50 47\nf 48 51 49 46\nf 49 52 53 50\nf 51 54 52 49\nf 52 55 56 53\nf 54 57 55 52\nf 55 58 59 56\nf 57 60 58 55\nf 58 61 62 59\nf 60 63 61 58\nf 61 64 65 62\nf 63 66 64 61\nf 64 67 68 65\nf 66 69 67 64\nf 67 70 71 68\nf 69 72 70 67\nf 70 73 74 71\nf 72 75 73 70\nf 73 76 77 74\nf 75 78 76 73\nf 76 79 80 77\nf 78 81 79 76\nf 79 82 83 80\nf 81 84 82 79\nf 82 85 86 83\nf 84 87 85 82\nf 85 88 89 86\nf 87 90 88 85\nf 88 91 92 89\nf 90 93 91 88\nf 91 94 95 92\nf 93 96 94 91\nf 94 97 98 95\nf 96 99 97 94\nf 97 100 101 98\nf 99 102 100 97\nf 100 103 104 101\nf 102 105 103 100\nf 103 106 107 104\nf 105 108 106 103\nf 106 109 110 107\nf 108 111 109 106\nf 109 112 113 110\nf 111 114 112 109\nf 112 115 116 113\nf 114 117 115 112\nf 115 118 119 116\nf 117 120 118 115\nf 118 121 122 119\nf 120 123 121 118\nf 124 125 126 127\nf 128 129 125 124\nf 125 130 131 126\nf 129 132 130 125\nf 130 133 134 131\nf 132 135 133 130\nf 133 136 137 134\nf 135 138 136 133\nf 136 139 140 137\nf 138 141 139 136\nf 139 142 143 140\nf 141 144 142 139\nf 142 145 146 143\nf 144 147 145 142\nf 145 148 149 146\nf 147 150 148 145\nf 148 151 152 149\nf 150 153 151 148\nf 151 154 155 152\nf 153 156 154 151\nf 154 157 158 155\nf 156 159 157 154\nf 157 160 161 158\nf 159 162 160 157\nf 160 163 164 161\nf 162 165 163 160\nf 163 166 167 164\nf 165 168 166 163\nf 166 169 170 167\nf 168 171 169 166\nf 169 172 173 170\nf 171 174 172 169\nf 172 175 176 173\nf 174 177 175 172\nf 175 178 179 176\nf 177 180 178 175\nf 178 181 182 179\nf 180 183 181 178\nf 181 184 185 182\nf 183 186 184 181\nf 184 187 188 185\nf 186 189 187 184\nf 187 190 191 188\nf 189 192 190 187\nf 190 193 194 191\nf 192 195 193 190\nf 193 196 197 194\nf 195 198 196 193\nf 196 199 200 197\nf 198 201 199 196\nf 199 202 203 200\nf 201 204 202 199\nf 202 205 206 203\nf 204 207 205 202\nf 205 208 209 206\nf 207 210 208 205\nf 208 211 212 209\nf 210 213 211 208\nf 211 214 215 212\nf 213 216 214 211\nf 214 217 218 215\nf 216 219 217 214\nf 217 220 221 218\nf 219 222 220 217\nf 220 223 224 221\nf 222 225 223 220\nf 223 226 227 224\nf 225 228 226 223\nf 226 229 230 227\nf 228 231 229 226\nf 229 232 233 230\nf 231 234 232 229\nf 232 235 236 233\nf 234 237 235 232\nf 235 238 239 236\nf 237 240 238 235\nf 238 241 242 239\nf 240 243 241 238\nf 241 244 245 242\nf 243 123 244 241\nf 246 224 101 247\nf 224 227 104 101\nf 227 230 107 104\nf 230 233 110 107\nf 233 236 113 110\nf 236 239 116 113\nf 239 242 119 116\nf 242 245 122 119\no drevo_tmave\nusemtl drevo_tmave\nf 248 249 250 251\nf 252 253 254 255\nf 251 250 253 252\nf 250 249 254 253\nf 249 248 255 254\nf 248 251 252 255\nf 255 254 253 252\nf 256 257 258 259\nf 252 253 257 256\nf 253 254 258 257\nf 254 255 259 258\nf 255 252 256 259\nf 260 261 262 263\nf 264 265 266 267\nf 263 262 265 264\nf 262 261 266 265\nf 261 260 267 266\nf 260 263 264 267\nf 267 268 265 269\nf 270 271 272 273\nf 269 265 271 270\nf 265 268 272 271\nf 268 267 273 272\nf 267 269 270 273\nf 274 272 275 270\nf 276 277 278 279\nf 270 275 277 276\nf 275 272 278 277\nf 272 274 279 278\nf 274 270 276 279\nf 279 280 277 281\nf 282 283 284 285\nf 281 277 283 282\nf 277 280 284 283\nf 280 279 285 284\nf 279 281 282 285\nf 286 287 288 289\nf 290 291 292 293\nf 289 288 291 290\nf 288 287 292 291\nf 287 286 293 292\nf 286 289 290 293\nf 294 292 295 290\nf 296 297 298 299\nf 290 295 297 296\nf 295 292 298 297\nf 292 294 299 298\nf 294 290 296 299\nf 300 301 302 303\nf 304 305 306 307\nf 303 302 305 304\nf 302 301 306 305\nf 301 300 307 306\nf 300 303 304 307\nf 308 309 310 311\nf 312 313 314 315\nf 311 310 313 312\nf 310 309 314 313\nf 309 308 315 314\nf 308 311 312 315\nf 316 317 318 319\nf 320 321 322 323\nf 319 318 321 320\nf 318 317 322 321\nf 317 316 323 322\nf 316 319 320 323\nf 324 325 326 327\nf 328 329 330 331\nf 327 326 329 328\nf 326 325 330 329\nf 325 324 331 330\nf 324 327 328 331\nf 332 333 334 335\nf 336 337 338 339\nf 335 334 337 336\nf 334 333 338 337\nf 333 332 339 338\nf 332 335 336 339\nf 340 341 342 343\nf 344 345 346 347\nf 343 342 345 344\nf 342 341 346 345\nf 341 340 347 346\nf 340 343 344 347\nf 348 349 350 351\nf 352 353 354 355\nf 351 350 353 352\nf 350 349 354 353\nf 349 348 355 354\nf 348 351 352 355\nf 356 354 357 352\nf 358 359 360 361\nf 352 357 359 358\nf 357 354 360 359\nf 354 356 361 360\nf 356 352 358 361\nf 362 363 364 365\nf 366 367 368 369\nf 365 364 367 366\nf 364 363 368 367\nf 363 362 369 368\nf 362 365 366 369\nf 370 371 372 373\nf 374 375 376 377\nf 373 372 375 374\nf 372 371 376 375\nf 371 370 377 376\nf 370 373 374 377\nf 378 379 380 381\nf 382 383 384 385\nf 381 380 383 382\nf 380 379 384 383\nf 379 378 385 384\nf 378 381 382 385\nf 386 387 388 389\nf 390 391 392 393\nf 389 388 391 390\nf 388 387 392 391\nf 387 386 393 392\nf 386 389 390 393\nf 394 395 396 397\nf 398 399 400 401\nf 397 396 399 398\nf 396 395 400 399\nf 395 394 401 400\nf 394 397 398 401\nf 402 403 404 405\nf 406 407 408 409\nf 405 404 407 406\nf 404 403 408 407\nf 403 402 409 408\nf 402 405 406 409\nf 410 411 412 413\nf 414 415 416 417\nf 413 412 415 414\nf 412 411 416 415\nf 411 410 417 416\nf 410 413 414 417\nf 418 419 420 421\nf 422 423 424 425\nf 421 420 423 422\nf 420 419 424 423\nf 419 418 425 424\nf 418 421 422 425\nf 426 427 428 429\nf 430 431 432 433\nf 429 428 431 430\nf 428 427 432 431\nf 427 426 433 432\nf 426 429 430 433\nf 434 435 436 437\nf 438 439 440 441\nf 437 436 439 438\nf 436 435 440 439\nf 435 434 441 440\nf 434 437 438 441\nf 442 443 444 445\nf 446 447 448 449\nf 445 444 447 446\nf 444 443 448 447\nf 443 442 449 448\nf 442 445 446 449\nf 450 451 452 453\nf 454 455 456 457\nf 453 452 455 454\nf 452 451 456 455\nf 451 450 457 456\nf 450 453 454 457\nf 458 459 460 461\nf 462 463 464 465\nf 461 460 463 462\nf 460 459 464 463\nf 459 458 465 464\nf 458 461 462 465\nf 466 467 468 469\nf 470 471 472 473\nf 469 468 471 470\nf 468 467 472 471\nf 467 466 473 472\nf 466 469 470 473\nf 474 475 476 477\nf 478 479 480 481\nf 477 476 479 478\nf 476 475 480 479\nf 475 474 481 480\nf 474 477 478 481\nf 482 483 484 485\nf 486 487 488 489\nf 485 484 487 486\nf 484 483 488 487\nf 483 482 489 488\nf 482 485 486 489\nf 490 491 492 493\nf 494 495 496 497\nf 493 492 495 494\nf 492 491 496 495\nf 491 490 497 496\nf 490 493 494 497\nf 498 499 500 501\nf 502 503 504 505\nf 501 500 503 502\nf 500 499 504 503\nf 499 498 505 504\nf 498 501 502 505\nf 506 507 508 509\nf 510 511 512 513\nf 509 508 511 510\nf 508 507 512 511\nf 507 506 513 512\nf 506 509 510 513\nf 514 515 516 517\nf 518 519 520 521\nf 517 516 519 518\nf 516 515 520 519\nf 515 514 521 520\nf 514 517 518 521\nf 522 523 524 525\nf 526 527 528 529\nf 525 524 527 526\nf 524 523 528 527\nf 523 522 529 528\nf 522 525 526 529\nf 530 531 532 533\nf 534 535 536 537\nf 533 532 535 534\nf 532 531 536 535\nf 531 530 537 536\nf 530 533 534 537\nf 538 539 540 541\nf 542 543 544 545\nf 541 540 543 542\nf 540 539 544 543\nf 539 538 545 544\nf 538 541 542 545\nf 546 547 548 549\nf 550 551 552 553\nf 549 548 551 550\nf 548 547 552 551\nf 547 546 553 552\nf 546 549 550 553\nf 554 555 556 557\nf 558 559 560 561\nf 557 556 559 558\nf 556 555 560 559\nf 555 554 561 560\nf 554 557 558 561\nf 561 560 559 558\nf 562 563 564 565\nf 558 559 563 562\nf 559 560 564 563\nf 560 561 565 564\nf 561 558 562 565\nf 566 567 568 569\nf 570 571 572 573\nf 569 568 571 570\nf 568 567 572 571\nf 567 566 573 572\nf 566 569 570 573\nf 574 572 575 570\nf 576 577 578 579\nf 570 575 577 576\nf 575 572 578 577\nf 572 574 579 578\nf 574 570 576 579\nf 579 580 577 581\nf 582 583 584 585\nf 581 577 583 582\nf 577 580 584 583\nf 580 579 585 584\nf 579 581 582 585\nf 586 584 587 582\nf 588 589 590 591\nf 582 587 589 588\nf 587 584 590 589\nf 584 586 591 590\nf 586 582 588 591\nf 592 593 594 595\nf 596 597 598 599\nf 595 594 597 596\nf 594 593 598 597\nf 593 592 599 598\nf 592 595 596 599\nf 599 600 597 601\nf 602 603 604 605\nf 601 597 603 602\nf 597 600 604 603\nf 600 599 605 604\nf 599 601 602 605\nf 606 607 608 609\nf 610 611 612 613\nf 609 608 611 610\nf 608 607 612 611\nf 607 606 613 612\nf 606 609 610 613\nf 614 615 616 617\nf 618 619 620 621\nf 617 616 619 618\nf 616 615 620 619\nf 615 614 621 620\nf 614 617 618 621\nf 622 623 624 625\nf 626 627 628 629\nf 625 624 627 626\nf 624 623 628 627\nf 623 622 629 628\nf 622 625 626 629\nf 630 631 632 633\nf 634 635 636 637\nf 633 632 635 634\nf 632 631 636 635\nf 631 630 637 636\nf 630 633 634 637\nf 638 639 640 641\nf 642 643 644 645\nf 641 640 643 642\nf 640 639 644 643\nf 639 638 645 644\nf 638 641 642 645\nf 646 647 648 649\nf 650 651 652 653\nf 649 648 651 650\nf 648 647 652 651\nf 647 646 653 652\nf 646 649 650 653\nf 654 655 656 657\nf 658 659 660 661\nf 657 656 659 658\nf 656 655 660 659\nf 655 654 661 660\nf 654 657 658 661\nf 661 662 659 663\nf 664 665 666 667\nf 663 659 665 664\nf 659 662 666 665\nf 662 661 667 666\nf 661 663 664 667\nf 668 669 670 671\nf 672 673 674 675\nf 671 670 673 672\nf 670 669 674 673\nf 669 668 675 674\nf 668 671 672 675\nf 676 677 678 679\nf 680 681 682 683\nf 679 678 681 680\nf 678 677 682 681\nf 677 676 683 682\nf 676 679 680 683\nf 684 685 686 687\nf 688 689 690 691\nf 687 686 689 688\nf 686 685 690 689\nf 685 684 691 690\nf 684 687 688 691\nf 692 693 694 695\nf 696 697 698 699\nf 695 694 697 696\nf 694 693 698 697\nf 693 692 699 698\nf 692 695 696 699\nf 700 701 702 703\nf 704 705 706 707\nf 703 702 705 704\nf 702 701 706 705\nf 701 700 707 706\nf 700 703 704 707\nf 708 709 710 711\nf 712 713 714 715\nf 711 710 713 712\nf 710 709 714 713\nf 709 708 715 714\nf 708 711 712 715\nf 716 717 718 719\nf 720 721 722 723\nf 719 718 721 720\nf 718 717 722 721\nf 717 716 723 722\nf 716 719 720 723\nf 724 725 726 727\nf 728 729 730 731\nf 727 726 729 728\nf 726 725 730 729\nf 725 724 731 730\nf 724 727 728 731\nf 732 733 734 735\nf 736 737 738 739\nf 735 734 737 736\nf 734 733 738 737\nf 733 732 739 738\nf 732 735 736 739\nf 740 741 742 743\nf 744 745 746 747\nf 743 742 745 744\nf 742 741 746 745\nf 741 740 747 746\nf 740 743 744 747\nf 748 749 750 751\nf 752 753 754 755\nf 751 750 753 752\nf 750 749 754 753\nf 749 748 755 754\nf 748 751 752 755\nf 756 757 758 759\nf 760 761 762 763\nf 759 758 761 760\nf 758 757 762 761\nf 757 756 763 762\nf 756 759 760 763\nf 764 765 766 767\nf 768 769 770 771\nf 767 766 769 768\nf 766 765 770 769\nf 765 764 771 770\nf 764 767 768 771\nf 772 773 774 775\nf 776 777 778 779\nf 775 774 777 776\nf 774 773 778 777\nf 773 772 779 778\nf 772 775 776 779\nf 780 781 782 783\nf 784 785 786 787\nf 783 782 785 784\nf 782 781 786 785\nf 781 780 787 786\nf 780 783 784 787\nf 788 789 790 791\nf 792 793 794 795\nf 791 790 793 792\nf 790 789 794 793\nf 789 788 795 794\nf 788 791 792 795\nf 796 797 798 799\nf 800 801 802 803\nf 799 798 801 800\nf 798 797 802 801\nf 797 796 803 802\nf 796 799 800 803\nf 804 805 806 807\nf 808 809 810 811\nf 807 806 809 808\nf 806 805 810 809\nf 805 804 811 810\nf 804 807 808 811\nf 812 813 814 815\nf 816 817 818 819\nf 815 814 817 816\nf 814 813 818 817\nf 813 812 819 818\nf 812 815 816 819\nf 820 821 822 823\nf 824 825 826 827\nf 823 822 825 824\nf 822 821 826 825\nf 821 820 827 826\nf 820 823 824 827\nf 828 829 830 831\nf 832 833 834 835\nf 831 830 833 832\nf 830 829 834 833\nf 829 828 835 834\nf 828 831 832 835\nf 836 837 838 839\nf 840 841 842 843\nf 839 838 841 840\nf 838 837 842 841\nf 837 836 843 842\nf 836 839 840 843\nf 844 845 846 847\nf 848 849 850 851\nf 847 846 849 848\nf 846 845 850 849\nf 845 844 851 850\nf 844 847 848 851\nf 852 853 854 855\nf 856 857 858 859\nf 855 854 857 856\nf 854 853 858 857\nf 853 852 859 858\nf 852 855 856 859\no dno\nusemtl dno\nf 860 861 862 863\nf 861 864 865 862\nf 864 866 867 865\nf 866 868 869 867\nf 868 870 871 869\nf 870 872 873 871\nf 872 874 875 873\nf 874 876 877 875\nf 876 878 879 877\nf 878 880 881 879\nf 880 882 883 881\nf 882 884 885 883\nf 884 886 887 885\nf 886 888 889 887\nf 888 890 891 889\nf 890 892 893 891\nf 892 894 895 893\nf 894 896 897 895\nf 896 898 899 897\nf 898 900 901 899\nf 900 902 903 901\nf 902 904 905 903\nf 904 906 907 905\nf 906 908 909 907\nf 908 910 911 909\nf 910 912 913 911\nf 912 914 915 913\nf 914 916 917 915\nf 916 918 919 917\nf 918 920 921 919\nf 920 922 923 921\nf 922 924 925 923\nf 924 926 927 925\nf 926 928 929 927\nf 928 930 931 929\nf 930 932 933 931\nf 932 934 935 933\nf 934 936 937 935\nf 936 938 939 937\nf 938 123 939\no zrkadlo\nusemtl zrkadlo\nf 124 1 4 127\no lavice\nusemtl lavice\nf 940 941 942 943\nf 944 945 946 947\nf 943 947 946 942\nf 948 949 950 951\nf 952 953 954 955\nf 951 955 954 950\nf 956 957 958 959\nf 960 961 962 963\nf 959 963 962 958\no preglejka\nusemtl preglejka\nf 964 965 247 246\no kanistre\nusemtl kanistre\no motor\nusemtl motor\nf 1030 1031 1032 1033\nf 1034 1035 1036 1037\nf 1031 1035 1036 1032\nf 1030 1034 1037 1033\nf 1033 1037 1036 1032\no motor_noha\nusemtl motor_noha\nf 1038 1039 1040 1041\nf 1042 1043 1044 1045\nf 1039 1043 1044 1040\nf 1038 1042 1045 1041\nf 1041 1045 1044 1040\no padla\nusemtl padla\nf 1046 1047 1048 1049\nf 1050 1051 1052 1053\nf 1049 1048 1051 1050\nf 1048 1047 1052 1051\nf 1047 1046 1053 1052\nf 1046 1049 1050 1053\nf 1054 1055 1056 1057\nf 1058 1059 1060 1061\nf 1057 1056 1059 1058\nf 1056 1055 1060 1059\nf 1055 1054 1061 1060\nf 1054 1057 1058 1061\nf 1062 1063 1064 1065\nf 1066 1067 1068 1069\nf 1065 1064 1067 1066\nf 1064 1063 1068 1067\nf 1063 1062 1069 1068\nf 1062 1065 1066 1069\n";
const rig="# Čln na Váh, cln-plachta. Metre, Y hore, prova +X.\nmtllib cln.mtl\nv -0.0213 0.152 -0.4817\nv 0.0896 0.152 -0.4906\nv 0.0475 0.4204 -0.6077\nv -0.07 0.42 -0.6\nv 0 0.035 -0.43\nv 0.1085 0.0311 -0.4378\nv 0.2005 0.152 -0.4993\nv 0.165 0.4209 -0.6153\nv 0.217 0.0272 -0.4455\nv 0.3116 0.152 -0.5079\nv 0.2825 0.4214 -0.6227\nv 0.3255 0.0235 -0.4531\nv 0.4228 0.152 -0.5161\nv 0.4 0.4219 -0.6299\nv 0.434 0.0198 -0.4603\nv 0.5342 0.152 -0.5238\nv 0.5175 0.4226 -0.6368\nv 0.5425 0.0164 -0.4672\nv 0.6456 0.152 -0.5311\nv 0.635 0.4233 -0.6434\nv 0.651 0.0133 -0.4737\nv 0.7571 0.152 -0.5378\nv 0.7525 0.4241 -0.6494\nv 0.7595 0.0105 -0.4797\nv 0.8687 0.152 -0.5437\nv 0.87 0.425 -0.655\nv 0.868 0.008 -0.485\nv 0.9803 0.152 -0.5488\nv 0.9875 0.4261 -0.66\nv 0.9765 0.0059 -0.4896\nv 1.092 0.152 -0.5532\nv 1.105 0.4273 -0.6643\nv 1.085 0.0042 -0.4936\nv 1.2037 0.152 -0.5567\nv 1.2225 0.4287 -0.668\nv 1.1935 0.0029 -0.4967\nv 1.3153 0.152 -0.5594\nv 1.34 0.4302 -0.6709\nv 1.302 0.0019 -0.4992\nv 1.427 0.152 -0.5612\nv 1.4575 0.4319 -0.6732\nv 1.4105 0.0011 -0.5008\nv 1.5386 0.152 -0.5622\nv 1.575 0.4338 -0.6748\nv 1.519 0.0006 -0.5017\nv 1.6502 0.152 -0.5624\nv 1.6925 0.4358 -0.6756\nv 1.6275 0.0002 -0.5018\nv 1.7617 0.152 -0.5616\nv 1.81 0.4381 -0.6756\nv 1.736 0 -0.5011\nv 1.8731 0.152 -0.5601\nv 1.9275 0.4405 -0.6748\nv 1.8445 0 -0.4996\nv 1.9845 0.152 -0.5575\nv 2.045 0.4431 -0.6731\nv 1.953 0.0001 -0.4972\nv 2.0959 0.152 -0.5539\nv 2.1625 0.446 -0.6704\nv 2.0615 0.0003 -0.4938\nv 2.2071 0.152 -0.549\nv 2.28 0.4492 -0.6664\nv 2.17 0.0008 -0.4892\nv 2.3182 0.152 -0.5425\nv 2.3975 0.4526 -0.6611\nv 2.2785 0.0015 -0.4831\nv 2.4291 0.152 -0.5343\nv 2.515 0.4564 -0.6542\nv 2.387 0.0026 -0.4755\nv 2.5399 0.152 -0.5243\nv 2.6325 0.4605 -0.6456\nv 2.4955 0.0041 -0.4662\nv 2.6504 0.152 -0.5123\nv 2.75 0.465 -0.635\nv 2.604 0.006 -0.455\nv 2.7607 0.152 -0.4979\nv 2.8675 0.4699 -0.6224\nv 2.7125 0.0084 -0.4417\nv 2.8707 0.152 -0.4813\nv 2.985 0.4752 -0.6074\nv 2.821 0.0114 -0.4264\nv 2.9804 0.152 -0.4623\nv 3.1025 0.4809 -0.5899\nv 2.9295 0.015 -0.4091\nv 3.0896 0.152 -0.4408\nv 3.22 0.487 -0.5697\nv 3.038 0.0193 -0.3897\nv 3.1985 0.152 -0.4168\nv 3.3375 0.4933 -0.5464\nv 3.1465 0.0243 -0.3683\nv 3.3069 0.152 -0.3904\nv 3.455 0.5 -0.52\nv 3.255 0.03 -0.345\nv 3.4148 0.152 -0.3615\nv 3.5725 0.507 -0.4901\nv 3.3635 0.0366 -0.3197\nv 3.5221 0.152 -0.3299\nv 3.69 0.5143 -0.4562\nv 3.472 0.044 -0.2923\nv 3.6286 0.152 -0.2957\nv 3.8075 0.5219 -0.4179\nv 3.5805 0.0525 -0.2628\nv 3.7344 0.152 -0.2587\nv 3.925 0.5299 -0.3745\nv 3.689 0.062 -0.2311\nv 3.8392 0.152 -0.219\nv 4.0425 0.5383 -0.3255\nv 3.7975 0.0727 -0.1971\nv 3.943 0.152 -0.1767\nv 4.16 0.5471 -0.2706\nv 3.906 0.0846 -0.1607\nv 4.0457 0.152 -0.1328\nv 4.2775 0.5562 -0.2105\nv 4.0145 0.0975 -0.1223\nv 4.1474 0.152 -0.0881\nv 4.395 0.5657 -0.1465\nv 4.123 0.1113 -0.0824\nv 4.2481 0.152 -0.0437\nv 4.5125 0.5753 -0.0799\nv 4.2315 0.1255 -0.0414\nv 4.3478 0.152 -0.0003\nv 4.63 0.585 -0.012\nv 4.34 0.14 0\nv -0.0213 0.152 0.4817\nv 0.0896 0.152 0.4906\nv 0.0475 0.4204 0.6077\nv -0.07 0.42 0.6\nv 0 0.035 0.43\nv 0.1085 0.0311 0.4378\nv 0.2005 0.152 0.4993\nv 0.165 0.4209 0.6153\nv 0.217 0.0272 0.4455\nv 0.3116 0.152 0.5079\nv 0.2825 0.4214 0.6227\nv 0.3255 0.0235 0.4531\nv 0.4228 0.152 0.5161\nv 0.4 0.4219 0.6299\nv 0.434 0.0198 0.4603\nv 0.5342 0.152 0.5238\nv 0.5175 0.4226 0.6368\nv 0.5425 0.0164 0.4672\nv 0.6456 0.152 0.5311\nv 0.635 0.4233 0.6434\nv 0.651 0.0133 0.4737\nv 0.7571 0.152 0.5378\nv 0.7525 0.4241 0.6494\nv 0.7595 0.0105 0.4797\nv 0.8687 0.152 0.5437\nv 0.87 0.425 0.655\nv 0.868 0.008 0.485\nv 0.9803 0.152 0.5488\nv 0.9875 0.4261 0.66\nv 0.9765 0.0059 0.4896\nv 1.092 0.152 0.5532\nv 1.105 0.4273 0.6643\nv 1.085 0.0042 0.4936\nv 1.2037 0.152 0.5567\nv 1.2225 0.4287 0.668\nv 1.1935 0.0029 0.4967\nv 1.3153 0.152 0.5594\nv 1.34 0.4302 0.6709\nv 1.302 0.0019 0.4992\nv 1.427 0.152 0.5612\nv 1.4575 0.4319 0.6732\nv 1.4105 0.0011 0.5008\nv 1.5386 0.152 0.5622\nv 1.575 0.4338 0.6748\nv 1.519 0.0006 0.5017\nv 1.6502 0.152 0.5624\nv 1.6925 0.4358 0.6756\nv 1.6275 0.0002 0.5018\nv 1.7617 0.152 0.5616\nv 1.81 0.4381 0.6756\nv 1.736 0 0.5011\nv 1.8731 0.152 0.5601\nv 1.9275 0.4405 0.6748\nv 1.8445 0 0.4996\nv 1.9845 0.152 0.5575\nv 2.045 0.4431 0.6731\nv 1.953 0.0001 0.4972\nv 2.0959 0.152 0.5539\nv 2.1625 0.446 0.6704\nv 2.0615 0.0003 0.4938\nv 2.2071 0.152 0.549\nv 2.28 0.4492 0.6664\nv 2.17 0.0008 0.4892\nv 2.3182 0.152 0.5425\nv 2.3975 0.4526 0.6611\nv 2.2785 0.0015 0.4831\nv 2.4291 0.152 0.5343\nv 2.515 0.4564 0.6542\nv 2.387 0.0026 0.4755\nv 2.5399 0.152 0.5243\nv 2.6325 0.4605 0.6456\nv 2.4955 0.0041 0.4662\nv 2.6504 0.152 0.5123\nv 2.75 0.465 0.635\nv 2.604 0.006 0.455\nv 2.7607 0.152 0.4979\nv 2.8675 0.4699 0.6224\nv 2.7125 0.0084 0.4417\nv 2.8707 0.152 0.4813\nv 2.985 0.4752 0.6074\nv 2.821 0.0114 0.4264\nv 2.9804 0.152 0.4623\nv 3.1025 0.4809 0.5899\nv 2.9295 0.015 0.4091\nv 3.0896 0.152 0.4408\nv 3.22 0.487 0.5697\nv 3.038 0.0193 0.3897\nv 3.1985 0.152 0.4168\nv 3.3375 0.4933 0.5464\nv 3.1465 0.0243 0.3683\nv 3.3069 0.152 0.3904\nv 3.455 0.5 0.52\nv 3.255 0.03 0.345\nv 3.4148 0.152 0.3615\nv 3.5725 0.507 0.4901\nv 3.3635 0.0366 0.3197\nv 3.5221 0.152 0.3299\nv 3.69 0.5143 0.4562\nv 3.472 0.044 0.2923\nv 3.6286 0.152 0.2957\nv 3.8075 0.5219 0.4179\nv 3.5805 0.0525 0.2628\nv 3.7344 0.152 0.2587\nv 3.925 0.5299 0.3745\nv 3.689 0.062 0.2311\nv 3.8392 0.152 0.219\nv 4.0425 0.5383 0.3255\nv 3.7975 0.0727 0.1971\nv 3.943 0.152 0.1767\nv 4.16 0.5471 0.2706\nv 3.906 0.0846 0.1607\nv 4.0457 0.152 0.1328\nv 4.2775 0.5562 0.2105\nv 4.0145 0.0975 0.1223\nv 4.1474 0.152 0.0881\nv 4.395 0.5657 0.1465\nv 4.123 0.1113 0.0824\nv 4.2481 0.152 0.0437\nv 4.5125 0.5753 0.0799\nv 4.2315 0.1255 0.0414\nv 4.3478 0.152 0.0003\nv 4.63 0.585 0.012\nv 3.7 0.5149 0.4531\nv 3.7 0.5149 -0.4531\nv -0.0686 0.443 -0.577\nv -0.0716 0.443 -0.6229\nv -0.0714 0.397 -0.623\nv -0.0684 0.397 -0.5771\nv 0.0491 0.3974 -0.5848\nv 0.0461 0.3974 -0.6307\nv 0.0459 0.4434 -0.6306\nv 0.0489 0.4434 -0.5847\nv 0.1666 0.3979 -0.5924\nv 0.1636 0.3979 -0.6383\nv 0.1634 0.4439 -0.6382\nv 0.1664 0.4439 -0.5923\nv 0.1663 0.4439 -0.5923\nv 0.1635 0.4439 -0.6382\nv 0.1637 0.3979 -0.6383\nv 0.1665 0.3979 -0.5924\nv 0.284 0.3984 -0.5998\nv 0.2812 0.3984 -0.6457\nv 0.281 0.4444 -0.6456\nv 0.2838 0.4444 -0.5997\nv 0.281 0.4444 -0.6457\nv 0.284 0.3984 -0.5997\nv 0.4015 0.3989 -0.6069\nv 0.3987 0.3989 -0.6529\nv 0.3985 0.4449 -0.6529\nv 0.4013 0.4449 -0.6069\nv 0.4012 0.4449 -0.6069\nv 0.3988 0.3989 -0.6529\nv 0.519 0.3996 -0.6138\nv 0.5163 0.3996 -0.6598\nv 0.516 0.4456 -0.6598\nv 0.5187 0.4456 -0.6138\nv 0.5161 0.4456 -0.6598\nv 0.5189 0.3996 -0.6138\nv 0.6364 0.4003 -0.6204\nv 0.6338 0.4003 -0.6664\nv 0.6336 0.4463 -0.6664\nv 0.6362 0.4463 -0.6204\nv 0.636 0.4463 -0.6204\nv 0.6337 0.4463 -0.6664\nv 0.634 0.4003 -0.6664\nv 0.6363 0.4003 -0.6204\nv 0.7538 0.4011 -0.6264\nv 0.7515 0.4011 -0.6724\nv 0.7512 0.4471 -0.6724\nv 0.7535 0.4471 -0.6264\nv 0.7534 0.4471 -0.6264\nv 0.7516 0.4011 -0.6724\nv 0.8713 0.402 -0.632\nv 0.8691 0.402 -0.678\nv 0.8687 0.448 -0.678\nv 0.8709 0.448 -0.632\nv 0.8708 0.448 -0.632\nv 0.8688 0.448 -0.678\nv 0.8692 0.402 -0.678\nv 0.8712 0.402 -0.632\nv 0.9887 0.4031 -0.637\nv 0.9867 0.4031 -0.683\nv 0.9863 0.4491 -0.683\nv 0.9883 0.4491 -0.637\nv 0.9881 0.4491 -0.637\nv 0.9864 0.4491 -0.683\nv 0.9869 0.4031 -0.683\nv 0.9886 0.4031 -0.637\nv 1.1061 0.4043 -0.6413\nv 1.1044 0.4043 -0.6873\nv 1.1039 0.4503 -0.6873\nv 1.1056 0.4503 -0.6413\nv 1.1055 0.4503 -0.6413\nv 1.104 0.4503 -0.6873\nv 1.1045 0.4043 -0.6873\nv 1.106 0.4043 -0.6413\nv 1.2235 0.4057 -0.645\nv 1.222 0.4057 -0.691\nv 1.2215 0.4517 -0.691\nv 1.223 0.4517 -0.645\nv 1.2228 0.4517 -0.645\nv 1.2216 0.4517 -0.691\nv 1.2222 0.4057 -0.691\nv 1.2234 0.4057 -0.645\nv 1.3409 0.4072 -0.6479\nv 1.3397 0.4072 -0.6939\nv 1.3391 0.4532 -0.6939\nv 1.3403 0.4532 -0.6479\nv 1.3401 0.4532 -0.6479\nv 1.3392 0.4532 -0.6939\nv 1.3399 0.4072 -0.6939\nv 1.3408 0.4072 -0.6479\nv 1.4583 0.4089 -0.6502\nv 1.4574 0.4089 -0.6962\nv 1.4567 0.4549 -0.6962\nv 1.4576 0.4549 -0.6502\nv 1.4574 0.4549 -0.6502\nv 1.4568 0.4549 -0.6962\nv 1.4576 0.4089 -0.6962\nv 1.4582 0.4089 -0.6502\nv 1.5757 0.4108 -0.6518\nv 1.5751 0.4108 -0.6978\nv 1.5743 0.4568 -0.6978\nv 1.5749 0.4568 -0.6518\nv 1.5748 0.4568 -0.6518\nv 1.5745 0.4568 -0.6978\nv 1.5752 0.4108 -0.6978\nv 1.5755 0.4108 -0.6518\nv 1.693 0.4128 -0.6526\nv 1.6927 0.4128 -0.6986\nv 1.692 0.4588 -0.6986\nv 1.6923 0.4588 -0.6526\nv 1.692 0.4588 -0.6526\nv 1.693 0.4128 -0.6986\nv 1.8105 0.4151 -0.6526\nv 1.8105 0.4151 -0.6986\nv 1.8095 0.4611 -0.6986\nv 1.8095 0.4611 -0.6526\nv 1.8094 0.4611 -0.6526\nv 1.8097 0.4611 -0.6986\nv 1.8106 0.4151 -0.6986\nv 1.8103 0.4151 -0.6526\nv 1.9278 0.4175 -0.6518\nv 1.9281 0.4175 -0.6978\nv 1.9272 0.4635 -0.6978\nv 1.9269 0.4635 -0.6518\nv 1.9267 0.4635 -0.6518\nv 1.9273 0.4635 -0.6978\nv 1.9283 0.4175 -0.6978\nv 1.9277 0.4175 -0.6518\nv 2.0452 0.4201 -0.6501\nv 2.0458 0.4201 -0.6961\nv 2.0448 0.4661 -0.6961\nv 2.0442 0.4661 -0.6501\nv 2.0439 0.4661 -0.6501\nv 2.045 0.4661 -0.6961\nv 2.0461 0.4201 -0.6961\nv 2.045 0.4201 -0.6501\nv 2.1625 0.423 -0.6474\nv 2.1636 0.423 -0.6934\nv 2.1625 0.469 -0.6934\nv 2.1614 0.469 -0.6474\nv 2.1611 0.469 -0.6474\nv 2.1627 0.469 -0.6934\nv 2.1639 0.423 -0.6934\nv 2.1623 0.423 -0.6474\nv 2.2798 0.4262 -0.6434\nv 2.2814 0.4262 -0.6894\nv 2.2802 0.4722 -0.6894\nv 2.2786 0.4722 -0.6434\nv 2.2783 0.4722 -0.6435\nv 2.2804 0.4722 -0.6894\nv 2.2817 0.4262 -0.6893\nv 2.2796 0.4262 -0.6434\nv 2.3971 0.4296 -0.6381\nv 2.3992 0.4296 -0.684\nv 2.3979 0.4756 -0.6841\nv 2.3958 0.4756 -0.6382\nv 2.3954 0.4756 -0.6382\nv 2.3981 0.4756 -0.6841\nv 2.3996 0.4296 -0.684\nv 2.3969 0.4296 -0.6381\nv 2.5144 0.4334 -0.6312\nv 2.5171 0.4334 -0.6771\nv 2.5156 0.4794 -0.6772\nv 2.5129 0.4794 -0.6313\nv 2.5125 0.4794 -0.6313\nv 2.5159 0.4794 -0.6772\nv 2.5175 0.4334 -0.6771\nv 2.5141 0.4334 -0.6312\nv 2.6316 0.4375 -0.6226\nv 2.635 0.4375 -0.6685\nv 2.6334 0.4835 -0.6686\nv 2.63 0.4835 -0.6227\nv 2.6296 0.4835 -0.6228\nv 2.6337 0.4835 -0.6686\nv 2.6354 0.4375 -0.6684\nv 2.6313 0.4375 -0.6226\nv 2.7488 0.442 -0.612\nv 2.7529 0.442 -0.6578\nv 2.7512 0.488 -0.658\nv 2.7471 0.488 -0.6122\nv 2.7466 0.488 -0.6122\nv 2.7515 0.488 -0.658\nv 2.7534 0.442 -0.6578\nv 2.7485 0.442 -0.612\nv 2.866 0.4469 -0.5994\nv 2.8709 0.4469 -0.6452\nv 2.869 0.4929 -0.6454\nv 2.8641 0.4929 -0.5996\nv 2.8636 0.4929 -0.5997\nv 2.8694 0.4929 -0.6453\nv 2.8714 0.4469 -0.6451\nv 2.8656 0.4469 -0.5995\nv 2.9831 0.4522 -0.5845\nv 2.9889 0.4522 -0.6301\nv 2.9869 0.4982 -0.6303\nv 2.9811 0.4982 -0.5847\nv 2.9805 0.4982 -0.5848\nv 2.9873 0.4982 -0.6303\nv 2.9895 0.4522 -0.63\nv 2.9827 0.4522 -0.5845\nv 3.1002 0.4579 -0.567\nv 3.107 0.4579 -0.6125\nv 3.1048 0.5039 -0.6128\nv 3.098 0.5039 -0.5673\nv 3.0974 0.5039 -0.5674\nv 3.1052 0.5039 -0.6128\nv 3.1076 0.4579 -0.6124\nv 3.0998 0.4579 -0.567\nv 3.2173 0.464 -0.5468\nv 3.2251 0.464 -0.5922\nv 3.2227 0.51 -0.5926\nv 3.2149 0.51 -0.5472\nv 3.2143 0.51 -0.5474\nv 3.2233 0.51 -0.5925\nv 3.2257 0.464 -0.592\nv 3.2167 0.464 -0.5469\nv 3.3342 0.4703 -0.5236\nv 3.3432 0.4703 -0.5687\nv 3.3408 0.5163 -0.5692\nv 3.3318 0.5163 -0.5241\nv 3.3312 0.5163 -0.5242\nv 3.3413 0.5163 -0.5691\nv 3.3438 0.4703 -0.5686\nv 3.3337 0.4703 -0.5237\nv 3.4512 0.477 -0.4973\nv 3.4613 0.477 -0.5422\nv 3.4588 0.523 -0.5427\nv 3.4487 0.523 -0.4978\nv 3.448 0.523 -0.498\nv 3.4594 0.523 -0.5426\nv 3.462 0.477 -0.542\nv 3.4506 0.477 -0.4974\nv 3.5681 0.484 -0.4675\nv 3.5795 0.484 -0.5121\nv 3.5769 0.53 -0.5127\nv 3.5655 0.53 -0.4681\nv 3.5648 0.53 -0.4684\nv 3.5776 0.53 -0.5126\nv 3.5802 0.484 -0.5118\nv 3.5674 0.484 -0.4676\nv 3.6849 0.4913 -0.4337\nv 3.6977 0.4913 -0.4779\nv 3.6951 0.5373 -0.4787\nv 3.6823 0.5373 -0.4345\nv 3.6815 0.5373 -0.4348\nv 3.6958 0.5373 -0.4785\nv 3.6985 0.4913 -0.4776\nv 3.6842 0.4913 -0.4339\nv 3.8017 0.4989 -0.3956\nv 3.816 0.4989 -0.4393\nv 3.8133 0.5449 -0.4402\nv 3.799 0.5449 -0.3965\nv 3.7982 0.5449 -0.3968\nv 3.8141 0.5449 -0.44\nv 3.8168 0.4989 -0.439\nv 3.8009 0.4989 -0.3958\nv 3.9184 0.5069 -0.3524\nv 3.9343 0.5069 -0.3956\nv 3.9316 0.5529 -0.3966\nv 3.9157 0.5529 -0.3534\nv 3.9147 0.5529 -0.3539\nv 3.9325 0.5529 -0.3963\nv 3.9353 0.5069 -0.3951\nv 3.9175 0.5069 -0.3527\nv 4.035 0.5153 -0.3037\nv 4.0528 0.5153 -0.3461\nv 4.05 0.5613 -0.3473\nv 4.0322 0.5613 -0.3049\nv 4.0314 0.5612 -0.3053\nv 4.0508 0.5612 -0.347\nv 4.0536 0.5154 -0.3457\nv 4.0342 0.5154 -0.304\nv 4.1517 0.5242 -0.2491\nv 4.1711 0.5242 -0.2908\nv 4.1683 0.57 -0.2921\nv 4.1489 0.57 -0.2504\nv 4.1481 0.57 -0.2508\nv 4.1691 0.57 -0.2918\nv 4.1719 0.5242 -0.2904\nv 4.1509 0.5242 -0.2494\nv 4.2684 0.5333 -0.1893\nv 4.2894 0.5333 -0.2303\nv 4.2866 0.5791 -0.2317\nv 4.2656 0.5791 -0.1907\nv 4.2651 0.5791 -0.1911\nv 4.2871 0.5791 -0.2315\nv 4.2899 0.5333 -0.2299\nv 4.2679 0.5333 -0.1895\nv 4.3854 0.5428 -0.1255\nv 4.4074 0.5428 -0.1659\nv 4.4046 0.5886 -0.1675\nv 4.3826 0.5886 -0.1271\nv 4.3822 0.5886 -0.1273\nv 4.4049 0.5886 -0.1673\nv 4.4078 0.5428 -0.1657\nv 4.3851 0.5428 -0.1257\nv 4.5026 0.5524 -0.0591\nv 4.5253 0.5524 -0.0991\nv 4.5224 0.5982 -0.1007\nv 4.4997 0.5982 -0.0607\nv 4.4996 0.5982 -0.0608\nv 4.5226 0.5982 -0.1006\nv 4.5254 0.5524 -0.099\nv 4.5024 0.5524 -0.0592\nv 4.6199 0.5621 0.0087\nv 4.6429 0.5621 -0.0311\nv 4.6401 0.6079 -0.0327\nv 4.6171 0.6079 0.0071\nv -0.0716 0.443 0.6229\nv -0.0686 0.443 0.577\nv -0.0684 0.397 0.5771\nv -0.0714 0.397 0.623\nv 0.0461 0.3974 0.6307\nv 0.0491 0.3974 0.5848\nv 0.0489 0.4434 0.5847\nv 0.0459 0.4434 0.6306\nv 0.1636 0.3979 0.6383\nv 0.1666 0.3979 0.5924\nv 0.1664 0.4439 0.5923\nv 0.1634 0.4439 0.6382\nv 0.1635 0.4439 0.6382\nv 0.1663 0.4439 0.5923\nv 0.1665 0.3979 0.5924\nv 0.1637 0.3979 0.6383\nv 0.2812 0.3984 0.6457\nv 0.284 0.3984 0.5998\nv 0.2838 0.4444 0.5997\nv 0.281 0.4444 0.6456\nv 0.281 0.4444 0.6457\nv 0.284 0.3984 0.5997\nv 0.3987 0.3989 0.6529\nv 0.4015 0.3989 0.6069\nv 0.4013 0.4449 0.6069\nv 0.3985 0.4449 0.6529\nv 0.4012 0.4449 0.6069\nv 0.3988 0.3989 0.6529\nv 0.5163 0.3996 0.6598\nv 0.519 0.3996 0.6138\nv 0.5187 0.4456 0.6138\nv 0.516 0.4456 0.6598\nv 0.5161 0.4456 0.6598\nv 0.5189 0.3996 0.6138\nv 0.6338 0.4003 0.6664\nv 0.6364 0.4003 0.6204\nv 0.6362 0.4463 0.6204\nv 0.6336 0.4463 0.6664\nv 0.6337 0.4463 0.6664\nv 0.636 0.4463 0.6204\nv 0.6363 0.4003 0.6204\nv 0.634 0.4003 0.6664\nv 0.7515 0.4011 0.6724\nv 0.7538 0.4011 0.6264\nv 0.7535 0.4471 0.6264\nv 0.7512 0.4471 0.6724\nv 0.7534 0.4471 0.6264\nv 0.7516 0.4011 0.6724\nv 0.8691 0.402 0.678\nv 0.8713 0.402 0.632\nv 0.8709 0.448 0.632\nv 0.8687 0.448 0.678\nv 0.8688 0.448 0.678\nv 0.8708 0.448 0.632\nv 0.8712 0.402 0.632\nv 0.8692 0.402 0.678\nv 0.9867 0.4031 0.683\nv 0.9887 0.4031 0.637\nv 0.9883 0.4491 0.637\nv 0.9863 0.4491 0.683\nv 0.9864 0.4491 0.683\nv 0.9881 0.4491 0.637\nv 0.9886 0.4031 0.637\nv 0.9869 0.4031 0.683\nv 1.1044 0.4043 0.6873\nv 1.1061 0.4043 0.6413\nv 1.1056 0.4503 0.6413\nv 1.1039 0.4503 0.6873\nv 1.104 0.4503 0.6873\nv 1.1055 0.4503 0.6413\nv 1.106 0.4043 0.6413\nv 1.1045 0.4043 0.6873\nv 1.222 0.4057 0.691\nv 1.2235 0.4057 0.645\nv 1.223 0.4517 0.645\nv 1.2215 0.4517 0.691\nv 1.2216 0.4517 0.691\nv 1.2228 0.4517 0.645\nv 1.2234 0.4057 0.645\nv 1.2222 0.4057 0.691\nv 1.3397 0.4072 0.6939\nv 1.3409 0.4072 0.6479\nv 1.3403 0.4532 0.6479\nv 1.3391 0.4532 0.6939\nv 1.3392 0.4532 0.6939\nv 1.3401 0.4532 0.6479\nv 1.3408 0.4072 0.6479\nv 1.3399 0.4072 0.6939\nv 1.4574 0.4089 0.6962\nv 1.4583 0.4089 0.6502\nv 1.4576 0.4549 0.6502\nv 1.4567 0.4549 0.6962\nv 1.4568 0.4549 0.6962\nv 1.4574 0.4549 0.6502\nv 1.4582 0.4089 0.6502\nv 1.4576 0.4089 0.6962\nv 1.5751 0.4108 0.6978\nv 1.5757 0.4108 0.6518\nv 1.5749 0.4568 0.6518\nv 1.5743 0.4568 0.6978\nv 1.5745 0.4568 0.6978\nv 1.5748 0.4568 0.6518\nv 1.5755 0.4108 0.6518\nv 1.5752 0.4108 0.6978\nv 1.6927 0.4128 0.6986\nv 1.693 0.4128 0.6526\nv 1.6923 0.4588 0.6526\nv 1.692 0.4588 0.6986\nv 1.692 0.4588 0.6526\nv 1.693 0.4128 0.6986\nv 1.8105 0.4151 0.6986\nv 1.8105 0.4151 0.6526\nv 1.8095 0.4611 0.6526\nv 1.8095 0.4611 0.6986\nv 1.8097 0.4611 0.6986\nv 1.8094 0.4611 0.6526\nv 1.8103 0.4151 0.6526\nv 1.8106 0.4151 0.6986\nv 1.9281 0.4175 0.6978\nv 1.9278 0.4175 0.6518\nv 1.9269 0.4635 0.6518\nv 1.9272 0.4635 0.6978\nv 1.9273 0.4635 0.6978\nv 1.9267 0.4635 0.6518\nv 1.9277 0.4175 0.6518\nv 1.9283 0.4175 0.6978\nv 2.0458 0.4201 0.6961\nv 2.0452 0.4201 0.6501\nv 2.0442 0.4661 0.6501\nv 2.0448 0.4661 0.6961\nv 2.045 0.4661 0.6961\nv 2.0439 0.4661 0.6501\nv 2.045 0.4201 0.6501\nv 2.0461 0.4201 0.6961\nv 2.1636 0.423 0.6934\nv 2.1625 0.423 0.6474\nv 2.1614 0.469 0.6474\nv 2.1625 0.469 0.6934\nv 2.1627 0.469 0.6934\nv 2.1611 0.469 0.6474\nv 2.1623 0.423 0.6474\nv 2.1639 0.423 0.6934\nv 2.2814 0.4262 0.6894\nv 2.2798 0.4262 0.6434\nv 2.2786 0.4722 0.6434\nv 2.2802 0.4722 0.6894\nv 2.2804 0.4722 0.6894\nv 2.2783 0.4722 0.6435\nv 2.2796 0.4262 0.6434\nv 2.2817 0.4262 0.6893\nv 2.3992 0.4296 0.684\nv 2.3971 0.4296 0.6381\nv 2.3958 0.4756 0.6382\nv 2.3979 0.4756 0.6841\nv 2.3981 0.4756 0.6841\nv 2.3954 0.4756 0.6382\nv 2.3969 0.4296 0.6381\nv 2.3996 0.4296 0.684\nv 2.5171 0.4334 0.6771\nv 2.5144 0.4334 0.6312\nv 2.5129 0.4794 0.6313\nv 2.5156 0.4794 0.6772\nv 2.5159 0.4794 0.6772\nv 2.5125 0.4794 0.6313\nv 2.5141 0.4334 0.6312\nv 2.5175 0.4334 0.6771\nv 2.635 0.4375 0.6685\nv 2.6316 0.4375 0.6226\nv 2.63 0.4835 0.6227\nv 2.6334 0.4835 0.6686\nv 2.6337 0.4835 0.6686\nv 2.6296 0.4835 0.6228\nv 2.6313 0.4375 0.6226\nv 2.6354 0.4375 0.6684\nv 2.7529 0.442 0.6578\nv 2.7488 0.442 0.612\nv 2.7471 0.488 0.6122\nv 2.7512 0.488 0.658\nv 2.7515 0.488 0.658\nv 2.7466 0.488 0.6122\nv 2.7485 0.442 0.612\nv 2.7534 0.442 0.6578\nv 2.8709 0.4469 0.6452\nv 2.866 0.4469 0.5994\nv 2.8641 0.4929 0.5996\nv 2.869 0.4929 0.6454\nv 2.8694 0.4929 0.6453\nv 2.8636 0.4929 0.5997\nv 2.8656 0.4469 0.5995\nv 2.8714 0.4469 0.6451\nv 2.9889 0.4522 0.6301\nv 2.9831 0.4522 0.5845\nv 2.9811 0.4982 0.5847\nv 2.9869 0.4982 0.6303\nv 2.9873 0.4982 0.6303\nv 2.9805 0.4982 0.5848\nv 2.9827 0.4522 0.5845\nv 2.9895 0.4522 0.63\nv 3.107 0.4579 0.6125\nv 3.1002 0.4579 0.567\nv 3.098 0.5039 0.5673\nv 3.1048 0.5039 0.6128\nv 3.1052 0.5039 0.6128\nv 3.0974 0.5039 0.5674\nv 3.0998 0.4579 0.567\nv 3.1076 0.4579 0.6124\nv 3.2251 0.464 0.5922\nv 3.2173 0.464 0.5468\nv 3.2149 0.51 0.5472\nv 3.2227 0.51 0.5926\nv 3.2233 0.51 0.5925\nv 3.2143 0.51 0.5474\nv 3.2167 0.464 0.5469\nv 3.2257 0.464 0.592\nv 3.3432 0.4703 0.5687\nv 3.3342 0.4703 0.5236\nv 3.3318 0.5163 0.5241\nv 3.3408 0.5163 0.5692\nv 3.3413 0.5163 0.5691\nv 3.3312 0.5163 0.5242\nv 3.3337 0.4703 0.5237\nv 3.3438 0.4703 0.5686\nv 3.4613 0.477 0.5422\nv 3.4512 0.477 0.4973\nv 3.4487 0.523 0.4978\nv 3.4588 0.523 0.5427\nv 3.4594 0.523 0.5426\nv 3.448 0.523 0.498\nv 3.4506 0.477 0.4974\nv 3.462 0.477 0.542\nv 3.5795 0.484 0.5121\nv 3.5681 0.484 0.4675\nv 3.5655 0.53 0.4681\nv 3.5769 0.53 0.5127\nv 3.5776 0.53 0.5126\nv 3.5648 0.53 0.4684\nv 3.5674 0.484 0.4676\nv 3.5802 0.484 0.5118\nv 3.6977 0.4913 0.4779\nv 3.6849 0.4913 0.4337\nv 3.6823 0.5373 0.4345\nv 3.6951 0.5373 0.4787\nv 3.6958 0.5373 0.4785\nv 3.6815 0.5373 0.4348\nv 3.6842 0.4913 0.4339\nv 3.6985 0.4913 0.4776\nv 3.816 0.4989 0.4393\nv 3.8017 0.4989 0.3956\nv 3.799 0.5449 0.3965\nv 3.8133 0.5449 0.4402\nv 3.8141 0.5449 0.44\nv 3.7982 0.5449 0.3968\nv 3.8009 0.4989 0.3958\nv 3.8168 0.4989 0.439\nv 3.9343 0.5069 0.3956\nv 3.9184 0.5069 0.3524\nv 3.9157 0.5529 0.3534\nv 3.9316 0.5529 0.3966\nv 3.9325 0.5529 0.3963\nv 3.9147 0.5529 0.3539\nv 3.9175 0.5069 0.3527\nv 3.9353 0.5069 0.3951\nv 4.0528 0.5153 0.3461\nv 4.035 0.5153 0.3037\nv 4.0322 0.5613 0.3049\nv 4.05 0.5613 0.3473\nv 4.0508 0.5612 0.347\nv 4.0314 0.5612 0.3053\nv 4.0342 0.5154 0.304\nv 4.0536 0.5154 0.3457\nv 4.1711 0.5242 0.2908\nv 4.1517 0.5242 0.2491\nv 4.1489 0.57 0.2504\nv 4.1683 0.57 0.2921\nv 4.1691 0.57 0.2918\nv 4.1481 0.57 0.2508\nv 4.1509 0.5242 0.2494\nv 4.1719 0.5242 0.2904\nv 4.2894 0.5333 0.2303\nv 4.2684 0.5333 0.1893\nv 4.2656 0.5791 0.1907\nv 4.2866 0.5791 0.2317\nv 4.2871 0.5791 0.2315\nv 4.2651 0.5791 0.1911\nv 4.2679 0.5333 0.1895\nv 4.2899 0.5333 0.2299\nv 4.4074 0.5428 0.1659\nv 4.3854 0.5428 0.1255\nv 4.3826 0.5886 0.1271\nv 4.4046 0.5886 0.1675\nv 4.4049 0.5886 0.1673\nv 4.3822 0.5886 0.1273\nv 4.3851 0.5428 0.1257\nv 4.4078 0.5428 0.1657\nv 4.5253 0.5524 0.0991\nv 4.5026 0.5524 0.0591\nv 4.4997 0.5982 0.0607\nv 4.5224 0.5982 0.1007\nv 4.5226 0.5982 0.1006\nv 4.4996 0.5982 0.0608\nv 4.5024 0.5524 0.0592\nv 4.5254 0.5524 0.099\nv 4.6429 0.5621 0.0311\nv 4.6199 0.5621 -0.0087\nv 4.6171 0.6079 -0.0071\nv 4.6401 0.6079 0.0327\nv 2.845 0.5 0.6296\nv 2.755 0.5 0.6296\nv 2.755 0.41 0.6296\nv 2.845 0.41 0.6296\nv 2.845 0.41 -0.6296\nv 2.755 0.41 -0.6296\nv 2.755 0.5 -0.6296\nv 2.845 0.5 -0.6296\nv 3.1068 1.327 0.1224\nv 3.071 1.327 0.1628\nv 3.071 1.273 0.1628\nv 3.1068 1.273 0.1224\nv 2.9313 1.273 -0.0329\nv 2.8955 1.273 0.0075\nv 2.8955 1.327 0.0075\nv 2.9313 1.327 -0.0329\nv 2.9299 1.327 -0.0341\nv 2.8969 1.327 0.0087\nv 2.8969 1.273 0.0087\nv 2.9299 1.273 -0.0341\nv 2.7456 1.273 -0.1764\nv 2.7126 1.273 -0.1337\nv 2.7126 1.327 -0.1337\nv 2.7456 1.327 -0.1764\nv 2.7448 1.327 -0.177\nv 2.7134 1.327 -0.1331\nv 2.7134 1.273 -0.1331\nv 2.7448 1.273 -0.177\nv 2.5557 1.273 -0.3123\nv 2.5243 1.273 -0.2684\nv 2.5243 1.327 -0.2684\nv 2.5557 1.327 -0.3123\nv 2.555 1.327 -0.3127\nv 2.5249 1.327 -0.2679\nv 2.5249 1.273 -0.2679\nv 2.555 1.273 -0.3127\nv 2.362 1.273 -0.4424\nv 2.3319 1.273 -0.3976\nv 2.3319 1.327 -0.3976\nv 2.362 1.327 -0.4424\nv 2.3615 1.327 -0.4427\nv 2.3324 1.327 -0.3972\nv 2.3324 1.273 -0.3972\nv 2.3615 1.273 -0.4427\nv 2.1655 1.273 -0.568\nv 2.1364 1.273 -0.5225\nv 2.1364 1.327 -0.5225\nv 2.1655 1.327 -0.568\nv 2.1651 1.327 -0.5683\nv 2.1368 1.327 -0.5223\nv 2.1368 1.273 -0.5223\nv 2.1651 1.273 -0.5683\nv 1.9671 1.273 -0.6905\nv 1.9387 1.273 -0.6445\nv 1.9387 1.327 -0.6445\nv 1.9671 1.327 -0.6905\nv 1.9668 1.327 -0.6906\nv 1.9389 1.327 -0.6444\nv 1.9389 1.273 -0.6444\nv 1.9668 1.273 -0.6906\nv 1.7675 1.273 -0.811\nv 1.7396 1.273 -0.7648\nv 1.7396 1.327 -0.7648\nv 1.7675 1.327 -0.811\nv 1.7674 1.327 -0.8111\nv 1.7397 1.327 -0.7647\nv 1.7397 1.273 -0.7647\nv 1.7674 1.273 -0.8111\nv 1.5676 1.273 -0.9308\nv 1.5399 1.273 -0.8844\nv 1.5399 1.327 -0.8844\nv 1.5676 1.327 -0.9308\nv 3.111 4.4264 0.1261\nv 3.0752 4.4264 0.1666\nv 3.0668 4.3736 0.1591\nv 3.1025 4.3736 0.1187\nv 2.9271 4.4236 -0.0367\nv 2.8913 4.4236 0.0038\nv 2.8998 4.4764 0.0112\nv 2.9355 4.4764 -0.0292\nv 2.9344 4.4764 -0.0306\nv 2.9014 4.4764 0.0121\nv 2.8924 4.4236 0.0052\nv 2.9254 4.4236 -0.0375\nv 2.7411 4.4736 -0.1799\nv 2.7081 4.4736 -0.1372\nv 2.7171 4.5264 -0.1302\nv 2.7501 4.5264 -0.173\nv 2.7494 4.5264 -0.1737\nv 2.718 4.5264 -0.1298\nv 2.7088 4.4736 -0.1364\nv 2.7402 4.4736 -0.1803\nv 2.551 4.5236 -0.3156\nv 2.5196 4.5236 -0.2717\nv 2.5289 4.5764 -0.2651\nv 2.5603 4.5764 -0.309\nv 2.5597 4.5764 -0.3096\nv 2.5296 4.5764 -0.2648\nv 2.5202 4.5236 -0.2711\nv 2.5503 4.5236 -0.3159\nv 2.3573 4.5736 -0.4456\nv 2.3272 4.5736 -0.4007\nv 2.3366 4.6264 -0.3944\nv 2.3667 4.6264 -0.4392\nv 2.3663 4.6264 -0.4397\nv 2.3372 4.6264 -0.3942\nv 2.3276 4.5736 -0.4003\nv 2.3567 4.5736 -0.4458\nv 2.1607 4.6236 -0.5711\nv 2.1316 4.6236 -0.5256\nv 2.1412 4.6764 -0.5195\nv 2.1703 4.6764 -0.565\nv 2.17 4.6764 -0.5653\nv 2.1416 4.6764 -0.5193\nv 2.132 4.6236 -0.5253\nv 2.1603 4.6236 -0.5712\nv 1.9622 4.6736 -0.6935\nv 1.9339 4.6736 -0.6475\nv 1.9435 4.7264 -0.6415\nv 1.9719 4.7264 -0.6875\nv 1.9717 4.7264 -0.6877\nv 1.9438 4.7264 -0.6415\nv 1.9341 4.6736 -0.6473\nv 1.962 4.6736 -0.6935\nv 1.7627 4.7236 -0.8139\nv 1.7347 4.7236 -0.7677\nv 1.7444 4.7764 -0.7619\nv 1.7724 4.7764 -0.8081\nv 1.7723 4.7764 -0.8081\nv 1.7445 4.7764 -0.7618\nv 1.7348 4.7236 -0.7676\nv 1.7626 4.7236 -0.814\nv 1.5628 4.7736 -0.9337\nv 1.535 4.7736 -0.8874\nv 1.5447 4.8264 -0.8815\nv 1.5725 4.8264 -0.9279\nv 0 0.035 0.4085\nv 0.1085 0.0311 0.4159\nv 0.1085 0.0311 -0.4159\nv 0 0.035 -0.4085\nv 0.217 0.0272 0.4232\nv 0.217 0.0272 -0.4232\nv 0.3255 0.0235 0.4304\nv 0.3255 0.0235 -0.4304\nv 0.434 0.0198 0.4373\nv 0.434 0.0198 -0.4373\nv 0.5425 0.0164 0.4438\nv 0.5425 0.0164 -0.4438\nv 0.651 0.0133 0.45\nv 0.651 0.0133 -0.45\nv 0.7595 0.0105 0.4557\nv 0.7595 0.0105 -0.4557\nv 0.868 0.008 0.4607\nv 0.868 0.008 -0.4607\nv 0.9765 0.0059 0.4651\nv 0.9765 0.0059 -0.4651\nv 1.085 0.0042 0.4689\nv 1.085 0.0042 -0.4689\nv 1.1935 0.0029 0.4719\nv 1.1935 0.0029 -0.4719\nv 1.302 0.0019 0.4742\nv 1.302 0.0019 -0.4742\nv 1.4105 0.0011 0.4758\nv 1.4105 0.0011 -0.4758\nv 1.519 0.0006 0.4766\nv 1.519 0.0006 -0.4766\nv 1.6275 0.0002 0.4767\nv 1.6275 0.0002 -0.4767\nv 1.736 0 0.476\nv 1.736 0 -0.476\nv 1.8445 0 0.4746\nv 1.8445 0 -0.4746\nv 1.953 0.0001 0.4723\nv 1.953 0.0001 -0.4723\nv 2.0615 0.0003 0.4691\nv 2.0615 0.0003 -0.4691\nv 2.17 0.0008 0.4647\nv 2.17 0.0008 -0.4647\nv 2.2785 0.0015 0.4589\nv 2.2785 0.0015 -0.4589\nv 2.387 0.0026 0.4517\nv 2.387 0.0026 -0.4517\nv 2.4955 0.0041 0.4429\nv 2.4955 0.0041 -0.4429\nv 2.604 0.006 0.4323\nv 2.604 0.006 -0.4323\nv 2.7125 0.0084 0.4196\nv 2.7125 0.0084 -0.4196\nv 2.821 0.0114 0.4051\nv 2.821 0.0114 -0.4051\nv 2.9295 0.015 0.3886\nv 2.9295 0.015 -0.3886\nv 3.038 0.0193 0.3702\nv 3.038 0.0193 -0.3702\nv 3.1465 0.0243 0.3499\nv 3.1465 0.0243 -0.3499\nv 3.255 0.03 0.3277\nv 3.255 0.03 -0.3277\nv 3.3635 0.0366 0.3037\nv 3.3635 0.0366 -0.3037\nv 3.472 0.044 0.2777\nv 3.472 0.044 -0.2777\nv 3.5805 0.0525 0.2497\nv 3.5805 0.0525 -0.2497\nv 3.689 0.062 0.2195\nv 3.689 0.062 -0.2195\nv 3.7975 0.0727 0.1872\nv 3.7975 0.0727 -0.1872\nv 3.906 0.0846 0.1527\nv 3.906 0.0846 -0.1527\nv 4.0145 0.0975 0.1162\nv 4.0145 0.0975 -0.1162\nv 4.123 0.1113 0.0783\nv 4.123 0.1113 -0.0783\nv 4.2315 0.1255 0.0393\nv 4.2315 0.1255 -0.0393\nv 0.02 0.02 0.4889\nv 0.02 0.02 -0.4889\nv 0.02 0.309 -0.5556\nv 0.02 0.309 0.5556\nv 0.6 0.02 0.5225\nv 0.6 0.02 -0.5225\nv 0.6 0.309 -0.5937\nv 0.6 0.309 0.5937\nv 1.6 0.02 0.5298\nv 1.6 0.02 -0.5298\nv 1.6 0.259 -0.602\nv 1.6 0.259 0.602\nv 1.9 0.02 0.5271\nv 1.9 0.02 -0.5271\nv 1.9 0.259 -0.599\nv 1.9 0.259 0.599\nv 2.85 0.02 0.4638\nv 2.85 0.02 -0.4638\nv 2.85 0.259 -0.527\nv 2.85 0.259 0.527\nv 3.15 0.02 0.4162\nv 3.15 0.02 -0.4162\nv 3.15 0.259 -0.473\nv 3.15 0.259 0.473\nv 3.7 0.0631 0.2278\nv 3.7 0.0631 -0.2278\nv 1.81 0.52 -0.715\nv 2.15 0.52 -0.715\nv 2.14 0.152 -0.715\nv 1.82 0.152 -0.715\nv 1 0.447 -0.695\nv 1.28 0.447 -0.695\nv 1.28 0.447 -1.075\nv 1 0.447 -1.075\nv 1 0.202 -1.075\nv 1.28 0.202 -1.075\nv 1 0.202 -0.695\nv 1.28 0.202 -0.695\nv 1.295 0.447 -0.695\nv 1.575 0.447 -0.695\nv 1.575 0.447 -1.075\nv 1.295 0.447 -1.075\nv 1.295 0.202 -1.075\nv 1.575 0.202 -1.075\nv 1.295 0.202 -0.695\nv 1.575 0.202 -0.695\nv 1 0.447 0.695\nv 1.28 0.447 0.695\nv 1.28 0.447 1.075\nv 1 0.447 1.075\nv 1 0.202 1.075\nv 1.28 0.202 1.075\nv 1 0.202 0.695\nv 1.28 0.202 0.695\nv 1.295 0.447 0.695\nv 1.575 0.447 0.695\nv 1.575 0.447 1.075\nv 1.295 0.447 1.075\nv 1.295 0.202 1.075\nv 1.575 0.202 1.075\nv 1.295 0.202 0.695\nv 1.575 0.202 0.695\nv 2.38 0.447 -0.682\nv 2.66 0.447 -0.682\nv 2.66 0.447 -1.062\nv 2.38 0.447 -1.062\nv 2.38 0.202 -1.062\nv 2.66 0.202 -1.062\nv 2.38 0.202 -0.682\nv 2.66 0.202 -0.682\nv 2.675 0.447 -0.682\nv 2.955 0.447 -0.682\nv 2.955 0.447 -1.062\nv 2.675 0.447 -1.062\nv 2.675 0.202 -1.062\nv 2.955 0.202 -1.062\nv 2.675 0.202 -0.682\nv 2.955 0.202 -0.682\nv 2.38 0.447 0.682\nv 2.66 0.447 0.682\nv 2.66 0.447 1.062\nv 2.38 0.447 1.062\nv 2.38 0.202 1.062\nv 2.66 0.202 1.062\nv 2.38 0.202 0.682\nv 2.66 0.202 0.682\nv 2.675 0.447 0.682\nv 2.955 0.447 0.682\nv 2.955 0.447 1.062\nv 2.675 0.447 1.062\nv 2.675 0.202 1.062\nv 2.955 0.202 1.062\nv 2.675 0.202 0.682\nv 2.955 0.202 0.682\nv -0.27 0.43 0.095\nv -0.27 0.43 -0.095\nv -0.27 0.69 -0.095\nv -0.27 0.69 0.095\nv -0.06 0.43 0.095\nv -0.06 0.43 -0.095\nv -0.06 0.69 -0.095\nv -0.06 0.69 0.095\nv -0.215 0.152 0.04\nv -0.215 0.152 -0.04\nv -0.215 0.43 -0.04\nv -0.215 0.43 0.04\nv -0.13 0.152 0.04\nv -0.13 0.152 -0.04\nv -0.13 0.43 -0.04\nv -0.13 0.43 0.04\nv 2.834 0.03 -0.034\nv 2.834 0.03 0.034\nv 2.766 0.03 0.034\nv 2.766 0.03 -0.034\nv 2.766 1.775 -0.034\nv 2.766 1.775 0.034\nv 2.834 1.775 0.034\nv 2.834 1.775 -0.034\nv 2.828 1.775 -0.028\nv 2.828 1.775 0.028\nv 2.772 1.775 0.028\nv 2.772 1.775 -0.028\nv 2.772 3.175 -0.028\nv 2.772 3.175 0.028\nv 2.828 3.175 0.028\nv 2.828 3.175 -0.028\nv 2.823 3.175 -0.023\nv 2.823 3.175 0.023\nv 2.777 3.175 0.023\nv 2.777 3.175 -0.023\nv 2.777 4.575 -0.023\nv 2.777 4.575 0.023\nv 2.823 4.575 0.023\nv 2.823 4.575 -0.023\nv 3.0889 1.3 0.1426\nv 2.9134 1.3 -0.0127\nv 2.9628 1.8985 -0.0849\nv 3.0889 1.889 0.1426\nv 2.7291 1.3 -0.1551\nv 2.8012 1.908 -0.2604\nv 2.54 1.3 -0.2903\nv 2.6202 1.9175 -0.4077\nv 2.347 1.3 -0.42\nv 2.4239 1.927 -0.5324\nv 2.151 1.3 -0.5453\nv 2.2156 1.9365 -0.6398\nv 1.9529 1.3 -0.6675\nv 1.999 1.946 -0.7348\nv 1.7535 1.3 -0.7879\nv 1.7773 1.9555 -0.8226\nv 1.5537 1.3 -0.9076\nv 1.5537 1.965 -0.9076\nv 3.0889 2.478 0.1426\nv 2.9628 2.497 -0.0849\nv 2.9628 3.0955 -0.0849\nv 3.0889 3.067 0.1426\nv 2.8012 2.516 -0.2604\nv 2.8012 3.124 -0.2604\nv 2.6202 2.535 -0.4077\nv 2.6202 3.1525 -0.4077\nv 2.4239 2.554 -0.5324\nv 2.4239 3.181 -0.5324\nv 2.2156 2.573 -0.6398\nv 2.2156 3.2095 -0.6398\nv 1.999 2.592 -0.7348\nv 1.999 3.238 -0.7348\nv 1.7773 2.611 -0.8226\nv 1.7773 3.2665 -0.8226\nv 1.5537 2.63 -0.9076\nv 1.5537 3.295 -0.9076\nv 3.0889 3.687 0.1426\nv 2.9628 3.7255 -0.0849\nv 2.9134 4.45 -0.0127\nv 3.0889 4.4 0.1426\nv 2.8012 3.764 -0.2604\nv 2.7291 4.5 -0.1551\nv 2.6202 3.8025 -0.4077\nv 2.54 4.55 -0.2903\nv 2.4239 3.841 -0.5324\nv 2.347 4.6 -0.42\nv 2.2156 3.8795 -0.6398\nv 2.151 4.65 -0.5453\nv 1.999 3.918 -0.7348\nv 1.9529 4.7 -0.6675\nv 1.7773 3.9565 -0.8226\nv 1.7535 4.75 -0.7879\nv 1.5537 3.995 -0.9076\nv 1.5537 4.8 -0.9076\nv 3.0987 1.9 0.1376\nv 3.0794 1.9 0.1483\nv 3.0791 1.878 0.1476\nv 3.0983 1.878 0.1369\nv 2.9722 1.8875 -0.0905\nv 2.953 1.8875 -0.0799\nv 2.9534 1.9095 -0.0792\nv 2.9726 1.9095 -0.0898\nv 2.9712 1.9095 -0.092\nv 2.955 1.9095 -0.0771\nv 2.9544 1.8875 -0.0777\nv 2.9706 1.8875 -0.0926\nv 2.809 1.897 -0.2682\nv 2.7928 1.897 -0.2533\nv 2.7934 1.919 -0.2527\nv 2.8096 1.919 -0.2676\nv 2.8085 1.919 -0.2687\nv 2.7946 1.919 -0.2516\nv 2.7939 1.897 -0.2522\nv 2.8078 1.897 -0.2693\nv 2.6268 1.9065 -0.4165\nv 2.613 1.9065 -0.3994\nv 2.6137 1.9285 -0.3989\nv 2.6275 1.9285 -0.4159\nv 2.6265 1.9285 -0.4167\nv 2.6147 1.9285 -0.3982\nv 2.614 1.9065 -0.3986\nv 2.6258 1.9065 -0.4172\nv 2.4294 1.916 -0.542\nv 2.4176 1.916 -0.5234\nv 2.4184 1.938 -0.5229\nv 2.4302 1.938 -0.5415\nv 2.4293 1.938 -0.542\nv 2.4192 1.938 -0.5224\nv 2.4184 1.916 -0.5229\nv 2.4285 1.916 -0.5424\nv 2.2203 1.9255 -0.6498\nv 2.2102 1.9255 -0.6302\nv 2.211 1.9475 -0.6298\nv 2.2211 1.9475 -0.6494\nv 2.2204 1.9475 -0.6497\nv 2.2116 1.9475 -0.6295\nv 2.2108 1.9255 -0.6299\nv 2.2196 1.9255 -0.65\nv 2.003 1.935 -0.7451\nv 1.9941 1.935 -0.725\nv 1.9949 1.957 -0.7246\nv 2.0038 1.957 -0.7447\nv 2.0034 1.957 -0.7449\nv 1.9953 1.957 -0.7245\nv 1.9945 1.935 -0.7248\nv 2.0026 1.935 -0.7452\nv 1.7809 1.9445 -0.833\nv 1.7728 1.9445 -0.8125\nv 1.7736 1.9665 -0.8122\nv 1.7817 1.9665 -0.8326\nv 1.7816 1.9665 -0.8327\nv 1.7738 1.9665 -0.8121\nv 1.773 1.9445 -0.8125\nv 1.7808 1.9445 -0.833\nv 1.5572 1.954 -0.918\nv 1.5494 1.954 -0.8975\nv 1.5502 1.976 -0.8972\nv 1.5581 1.976 -0.9177\nv 3.0989 2.489 0.138\nv 3.0796 2.489 0.1487\nv 3.0789 2.467 0.1473\nv 3.0981 2.467 0.1366\nv 2.972 2.486 -0.0909\nv 2.9528 2.486 -0.0802\nv 2.9536 2.508 -0.0788\nv 2.9728 2.508 -0.0895\nv 2.9715 2.508 -0.0917\nv 2.9553 2.508 -0.0768\nv 2.9541 2.486 -0.078\nv 2.9703 2.486 -0.0929\nv 2.8087 2.505 -0.2685\nv 2.7925 2.505 -0.2536\nv 2.7937 2.527 -0.2524\nv 2.8099 2.527 -0.2672\nv 2.8088 2.527 -0.2684\nv 2.795 2.527 -0.2513\nv 2.7936 2.505 -0.2525\nv 2.8075 2.505 -0.2695\nv 2.6265 2.524 -0.4168\nv 2.6126 2.524 -0.3997\nv 2.614 2.546 -0.3986\nv 2.6279 2.546 -0.4157\nv 2.6269 2.546 -0.4165\nv 2.6151 2.546 -0.3979\nv 2.6136 2.524 -0.3989\nv 2.6254 2.524 -0.4175\nv 2.429 2.543 -0.5422\nv 2.4172 2.543 -0.5236\nv 2.4187 2.565 -0.5227\nv 2.4305 2.565 -0.5412\nv 2.4297 2.565 -0.5418\nv 2.4196 2.565 -0.5222\nv 2.4181 2.543 -0.5231\nv 2.4281 2.543 -0.5426\nv 2.2199 2.562 -0.65\nv 2.2098 2.562 -0.6304\nv 2.2114 2.584 -0.6296\nv 2.2215 2.584 -0.6492\nv 2.2209 2.584 -0.6495\nv 2.212 2.584 -0.6294\nv 2.2104 2.562 -0.6301\nv 2.2192 2.562 -0.6502\nv 2.0026 2.581 -0.7453\nv 1.9937 2.581 -0.7251\nv 1.9953 2.603 -0.7244\nv 2.0042 2.603 -0.7446\nv 2.0038 2.603 -0.7448\nv 1.9957 2.603 -0.7243\nv 1.9941 2.581 -0.7249\nv 2.0022 2.581 -0.7454\nv 1.7805 2.6 -0.8331\nv 1.7724 2.6 -0.8127\nv 1.774 2.622 -0.812\nv 1.7821 2.622 -0.8325\nv 1.782 2.622 -0.8326\nv 1.7742 2.622 -0.812\nv 1.7725 2.6 -0.8126\nv 1.7804 2.6 -0.8332\nv 1.5568 2.619 -0.9182\nv 1.549 2.619 -0.8976\nv 1.5506 2.641 -0.897\nv 1.5585 2.641 -0.9176\nv 3.0991 3.0779 0.1383\nv 3.0798 3.0779 0.149\nv 3.0787 3.0561 0.1469\nv 3.0979 3.0561 0.1362\nv 2.9718 3.0846 -0.0912\nv 2.9526 3.0846 -0.0806\nv 2.9538 3.1064 -0.0785\nv 2.973 3.1064 -0.0891\nv 2.9718 3.1064 -0.0913\nv 2.9556 3.1064 -0.0764\nv 2.9538 3.0846 -0.0784\nv 2.97 3.0846 -0.0933\nv 2.8084 3.1131 -0.2689\nv 2.7922 3.1131 -0.254\nv 2.794 3.1349 -0.252\nv 2.8102 3.1349 -0.2669\nv 2.8092 3.1349 -0.2681\nv 2.7953 3.1349 -0.2511\nv 2.7932 3.1131 -0.2528\nv 2.8071 3.1131 -0.2698\nv 2.6262 3.1416 -0.4171\nv 2.6123 3.1416 -0.4\nv 2.6143 3.1634 -0.3983\nv 2.6282 3.1634 -0.4154\nv 2.6273 3.1634 -0.4163\nv 2.6155 3.1634 -0.3977\nv 2.6132 3.1416 -0.3991\nv 2.625 3.1416 -0.4177\nv 2.4287 3.1701 -0.5424\nv 2.4169 3.1701 -0.5239\nv 2.4191 3.1919 -0.5224\nv 2.4309 3.1919 -0.541\nv 2.4301 3.1919 -0.5416\nv 2.42 3.1919 -0.522\nv 2.4177 3.1701 -0.5233\nv 2.4277 3.1701 -0.5428\nv 2.2195 3.1986 -0.6502\nv 2.2094 3.1986 -0.6306\nv 2.2118 3.2204 -0.6294\nv 2.2218 3.2204 -0.649\nv 2.2212 3.2204 -0.6493\nv 2.2124 3.2204 -0.6292\nv 2.21 3.1986 -0.6302\nv 2.2188 3.1986 -0.6504\nv 2.0022 3.2271 -0.7454\nv 1.9933 3.2271 -0.7253\nv 1.9957 3.2489 -0.7242\nv 2.0046 3.2489 -0.7444\nv 2.0042 3.2489 -0.7446\nv 1.9961 3.2489 -0.7241\nv 1.9937 3.2271 -0.7251\nv 2.0018 3.2271 -0.7456\nv 1.7801 3.2556 -0.8333\nv 1.772 3.2556 -0.8128\nv 1.7744 3.2774 -0.8119\nv 1.7825 3.2774 -0.8323\nv 1.7824 3.2774 -0.8324\nv 1.7746 3.2774 -0.8118\nv 1.7721 3.2556 -0.8128\nv 1.78 3.2556 -0.8333\nv 1.5564 3.2841 -0.9184\nv 1.5486 3.2841 -0.8978\nv 1.551 3.3059 -0.8969\nv 1.5589 3.3059 -0.9174\nv 3.0993 3.6979 0.1387\nv 3.08 3.6979 0.1494\nv 3.0785 3.6761 0.1465\nv 3.0977 3.6761 0.1359\nv 2.9716 3.7146 -0.0916\nv 2.9524 3.7146 -0.0809\nv 2.954 3.7364 -0.0781\nv 2.9732 3.7364 -0.0888\nv 2.9721 3.7364 -0.091\nv 2.9559 3.7364 -0.0761\nv 2.9535 3.7146 -0.0787\nv 2.9697 3.7146 -0.0936\nv 2.8081 3.7531 -0.2692\nv 2.7919 3.7531 -0.2543\nv 2.7943 3.7749 -0.2517\nv 2.8105 3.7749 -0.2666\nv 2.8095 3.7749 -0.2678\nv 2.7957 3.7749 -0.2508\nv 2.7929 3.7531 -0.253\nv 2.8068 3.7531 -0.2701\nv 2.6258 3.7916 -0.4174\nv 2.6119 3.7916 -0.4003\nv 2.6147 3.8134 -0.398\nv 2.6286 3.8134 -0.4151\nv 2.6277 3.8134 -0.416\nv 2.6159 3.8134 -0.3974\nv 2.6128 3.7916 -0.3994\nv 2.6246 3.7916 -0.4179\nv 2.4283 3.8301 -0.5427\nv 2.4165 3.8301 -0.5241\nv 2.4195 3.8519 -0.5222\nv 2.4313 3.8519 -0.5408\nv 2.4305 3.8519 -0.5414\nv 2.4204 3.8519 -0.5218\nv 2.4173 3.8301 -0.5235\nv 2.4273 3.8301 -0.543\nv 2.2191 3.8686 -0.6504\nv 2.209 3.8686 -0.6308\nv 2.2122 3.8904 -0.6292\nv 2.2222 3.8904 -0.6487\nv 2.2217 3.8904 -0.6491\nv 2.2128 3.8904 -0.629\nv 2.2096 3.8686 -0.6304\nv 2.2184 3.8686 -0.6506\nv 2.0018 3.9071 -0.7456\nv 1.9929 3.9071 -0.7255\nv 1.9962 3.9289 -0.7241\nv 2.005 3.9289 -0.7442\nv 2.0046 3.9289 -0.7444\nv 1.9965 3.9289 -0.724\nv 1.9933 3.9071 -0.7253\nv 2.0014 3.9071 -0.7457\nv 1.7797 3.9456 -0.8335\nv 1.7716 3.9456 -0.813\nv 1.7749 3.9674 -0.8117\nv 1.783 3.9674 -0.8322\nv 1.7828 3.9674 -0.8322\nv 1.775 3.9674 -0.8117\nv 1.7717 3.9456 -0.8129\nv 1.7796 3.9456 -0.8335\nv 1.556 3.9841 -0.9185\nv 1.5482 3.9841 -0.898\nv 1.5515 4.0059 -0.8967\nv 1.5593 4.0059 -0.9173\nv 1.5488 1.3044 -0.91\nv 1.5552 1.3044 -0.9023\nv 1.5587 1.2956 -0.9053\nv 1.5523 1.2956 -0.9129\nv 0.3285 0.4656 0.1147\nv 0.335 0.4656 0.1223\nv 0.3315 0.4744 0.1253\nv 0.325 0.4744 0.1177\nv 1.5479 1.9687 -0.9092\nv 1.5543 1.9687 -0.9016\nv 1.5596 1.9613 -0.906\nv 1.5531 1.9613 -0.9136\nv 0.3294 0.4663 0.114\nv 0.3358 0.4663 0.1216\nv 0.3306 0.4737 0.126\nv 0.3242 0.4737 0.1184\nv 1.5474 2.633 -0.9089\nv 1.5539 2.633 -0.9012\nv 1.56 2.627 -0.9064\nv 1.5536 2.627 -0.914\nv 0.3299 0.467 0.1136\nv 0.3363 0.467 0.1212\nv 0.3301 0.473 0.1264\nv 0.3237 0.473 0.1188\nv 3.1099 1.3372 0.1216\nv 3.1099 1.3372 0.1636\nv 3.0679 1.3372 0.1636\nv 3.0679 1.3372 0.1216\nv 3.0679 1.8518 0.1216\nv 3.0679 1.8518 0.1636\nv 3.1099 1.8518 0.1636\nv 3.1099 1.8518 0.1216\nv 3.1099 1.9262 0.1216\nv 3.1099 1.9262 0.1636\nv 3.0679 1.9262 0.1636\nv 3.0679 1.9262 0.1216\nv 3.0679 2.4408 0.1216\nv 3.0679 2.4408 0.1636\nv 3.1099 2.4408 0.1636\nv 3.1099 2.4408 0.1216\nv 3.1099 2.5152 0.1216\nv 3.1099 2.5152 0.1636\nv 3.0679 2.5152 0.1636\nv 3.0679 2.5152 0.1216\nv 3.0679 3.0298 0.1216\nv 3.0679 3.0298 0.1636\nv 3.1099 3.0298 0.1636\nv 3.1099 3.0298 0.1216\nv 3.1099 3.1042 0.1216\nv 3.1099 3.1042 0.1636\nv 3.0679 3.1042 0.1636\nv 3.0679 3.1042 0.1216\nv 3.0679 3.6498 0.1216\nv 3.0679 3.6498 0.1636\nv 3.1099 3.6498 0.1636\nv 3.1099 3.6498 0.1216\nv 3.1099 3.7242 0.1216\nv 3.1099 3.7242 0.1636\nv 3.0679 3.7242 0.1636\nv 3.0679 3.7242 0.1216\nv 3.0679 4.3628 0.1216\nv 3.0679 4.3628 0.1636\nv 3.1099 4.3628 0.1636\nv 3.1099 4.3628 0.1216\nv 1.5747 1.342 -0.9286\nv 1.5747 1.342 -0.8866\nv 1.5327 1.342 -0.8866\nv 1.5327 1.342 -0.9286\nv 1.5327 1.923 -0.9286\nv 1.5327 1.923 -0.8866\nv 1.5747 1.923 -0.8866\nv 1.5747 1.923 -0.9286\nv 1.5747 2.007 -0.9286\nv 1.5747 2.007 -0.8866\nv 1.5327 2.007 -0.8866\nv 1.5327 2.007 -0.9286\nv 1.5327 2.588 -0.9286\nv 1.5327 2.588 -0.8866\nv 1.5747 2.588 -0.8866\nv 1.5747 2.588 -0.9286\nv 1.5747 2.672 -0.9286\nv 1.5747 2.672 -0.8866\nv 1.5327 2.672 -0.8866\nv 1.5327 2.672 -0.9286\nv 1.5327 3.253 -0.9286\nv 1.5327 3.253 -0.8866\nv 1.5747 3.253 -0.8866\nv 1.5747 3.253 -0.9286\nv 1.5747 3.337 -0.9286\nv 1.5747 3.337 -0.8866\nv 1.5327 3.337 -0.8866\nv 1.5327 3.337 -0.9286\nv 1.5327 3.953 -0.9286\nv 1.5327 3.953 -0.8866\nv 1.5747 3.953 -0.8866\nv 1.5747 3.953 -0.9286\nv 1.5747 4.037 -0.9286\nv 1.5747 4.037 -0.8866\nv 1.5327 4.037 -0.8866\nv 1.5327 4.037 -0.9286\nv 1.5327 4.758 -0.9286\nv 1.5327 4.758 -0.8866\nv 1.5747 4.758 -0.8866\nv 1.5747 4.758 -0.9286\no trup\nusemtl trup\nf 1 2 3 4\nf 5 6 2 1\nf 2 7 8 3\nf 6 9 7 2\nf 7 10 11 8\nf 9 12 10 7\nf 10 13 14 11\nf 12 15 13 10\nf 13 16 17 14\nf 15 18 16 13\nf 16 19 20 17\nf 18 21 19 16\nf 19 22 23 20\nf 21 24 22 19\nf 22 25 26 23\nf 24 27 25 22\nf 25 28 29 26\nf 27 30 28 25\nf 28 31 32 29\nf 30 33 31 28\nf 31 34 35 32\nf 33 36 34 31\nf 34 37 38 35\nf 36 39 37 34\nf 37 40 41 38\nf 39 42 40 37\nf 40 43 44 41\nf 42 45 43 40\nf 43 46 47 44\nf 45 48 46 43\nf 46 49 50 47\nf 48 51 49 46\nf 49 52 53 50\nf 51 54 52 49\nf 52 55 56 53\nf 54 57 55 52\nf 55 58 59 56\nf 57 60 58 55\nf 58 61 62 59\nf 60 63 61 58\nf 61 64 65 62\nf 63 66 64 61\nf 64 67 68 65\nf 66 69 67 64\nf 67 70 71 68\nf 69 72 70 67\nf 70 73 74 71\nf 72 75 73 70\nf 73 76 77 74\nf 75 78 76 73\nf 76 79 80 77\nf 78 81 79 76\nf 79 82 83 80\nf 81 84 82 79\nf 82 85 86 83\nf 84 87 85 82\nf 85 88 89 86\nf 87 90 88 85\nf 88 91 92 89\nf 90 93 91 88\nf 91 94 95 92\nf 93 96 94 91\nf 94 97 98 95\nf 96 99 97 94\nf 97 100 101 98\nf 99 102 100 97\nf 100 103 104 101\nf 102 105 103 100\nf 103 106 107 104\nf 105 108 106 103\nf 106 109 110 107\nf 108 111 109 106\nf 109 112 113 110\nf 111 114 112 109\nf 112 115 116 113\nf 114 117 115 112\nf 115 118 119 116\nf 117 120 118 115\nf 118 121 122 119\nf 120 123 121 118\nf 124 125 126 127\nf 128 129 125 124\nf 125 130 131 126\nf 129 132 130 125\nf 130 133 134 131\nf 132 135 133 130\nf 133 136 137 134\nf 135 138 136 133\nf 136 139 140 137\nf 138 141 139 136\nf 139 142 143 140\nf 141 144 142 139\nf 142 145 146 143\nf 144 147 145 142\nf 145 148 149 146\nf 147 150 148 145\nf 148 151 152 149\nf 150 153 151 148\nf 151 154 155 152\nf 153 156 154 151\nf 154 157 158 155\nf 156 159 157 154\nf 157 160 161 158\nf 159 162 160 157\nf 160 163 164 161\nf 162 165 163 160\nf 163 166 167 164\nf 165 168 166 163\nf 166 169 170 167\nf 168 171 169 166\nf 169 172 173 170\nf 171 174 172 169\nf 172 175 176 173\nf 174 177 175 172\nf 175 178 179 176\nf 177 180 178 175\nf 178 181 182 179\nf 180 183 181 178\nf 181 184 185 182\nf 183 186 184 181\nf 184 187 188 185\nf 186 189 187 184\nf 187 190 191 188\nf 189 192 190 187\nf 190 193 194 191\nf 192 195 193 190\nf 193 196 197 194\nf 195 198 196 193\nf 196 199 200 197\nf 198 201 199 196\nf 199 202 203 200\nf 201 204 202 199\nf 202 205 206 203\nf 204 207 205 202\nf 205 208 209 206\nf 207 210 208 205\nf 208 211 212 209\nf 210 213 211 208\nf 211 214 215 212\nf 213 216 214 211\nf 214 217 218 215\nf 216 219 217 214\nf 217 220 221 218\nf 219 222 220 217\nf 220 223 224 221\nf 222 225 223 220\nf 223 226 227 224\nf 225 228 226 223\nf 226 229 230 227\nf 228 231 229 226\nf 229 232 233 230\nf 231 234 232 229\nf 232 235 236 233\nf 234 237 235 232\nf 235 238 239 236\nf 237 240 238 235\nf 238 241 242 239\nf 240 243 241 238\nf 241 244 245 242\nf 243 123 244 241\nf 246 224 101 247\nf 224 227 104 101\nf 227 230 107 104\nf 230 233 110 107\nf 233 236 113 110\nf 236 239 116 113\nf 239 242 119 116\nf 242 245 122 119\no drevo_tmave\nusemtl drevo_tmave\nf 248 249 250 251\nf 252 253 254 255\nf 251 250 253 252\nf 250 249 254 253\nf 249 248 255 254\nf 248 251 252 255\nf 255 254 253 252\nf 256 257 258 259\nf 252 253 257 256\nf 253 254 258 257\nf 254 255 259 258\nf 255 252 256 259\nf 260 261 262 263\nf 264 265 266 267\nf 263 262 265 264\nf 262 261 266 265\nf 261 260 267 266\nf 260 263 264 267\nf 267 268 265 269\nf 270 271 272 273\nf 269 265 271 270\nf 265 268 272 271\nf 268 267 273 272\nf 267 269 270 273\nf 274 272 275 270\nf 276 277 278 279\nf 270 275 277 276\nf 275 272 278 277\nf 272 274 279 278\nf 274 270 276 279\nf 279 280 277 281\nf 282 283 284 285\nf 281 277 283 282\nf 277 280 284 283\nf 280 279 285 284\nf 279 281 282 285\nf 286 287 288 289\nf 290 291 292 293\nf 289 288 291 290\nf 288 287 292 291\nf 287 286 293 292\nf 286 289 290 293\nf 294 292 295 290\nf 296 297 298 299\nf 290 295 297 296\nf 295 292 298 297\nf 292 294 299 298\nf 294 290 296 299\nf 300 301 302 303\nf 304 305 306 307\nf 303 302 305 304\nf 302 301 306 305\nf 301 300 307 306\nf 300 303 304 307\nf 308 309 310 311\nf 312 313 314 315\nf 311 310 313 312\nf 310 309 314 313\nf 309 308 315 314\nf 308 311 312 315\nf 316 317 318 319\nf 320 321 322 323\nf 319 318 321 320\nf 318 317 322 321\nf 317 316 323 322\nf 316 319 320 323\nf 324 325 326 327\nf 328 329 330 331\nf 327 326 329 328\nf 326 325 330 329\nf 325 324 331 330\nf 324 327 328 331\nf 332 333 334 335\nf 336 337 338 339\nf 335 334 337 336\nf 334 333 338 337\nf 333 332 339 338\nf 332 335 336 339\nf 340 341 342 343\nf 344 345 346 347\nf 343 342 345 344\nf 342 341 346 345\nf 341 340 347 346\nf 340 343 344 347\nf 348 349 350 351\nf 352 353 354 355\nf 351 350 353 352\nf 350 349 354 353\nf 349 348 355 354\nf 348 351 352 355\nf 356 354 357 352\nf 358 359 360 361\nf 352 357 359 358\nf 357 354 360 359\nf 354 356 361 360\nf 356 352 358 361\nf 362 363 364 365\nf 366 367 368 369\nf 365 364 367 366\nf 364 363 368 367\nf 363 362 369 368\nf 362 365 366 369\nf 370 371 372 373\nf 374 375 376 377\nf 373 372 375 374\nf 372 371 376 375\nf 371 370 377 376\nf 370 373 374 377\nf 378 379 380 381\nf 382 383 384 385\nf 381 380 383 382\nf 380 379 384 383\nf 379 378 385 384\nf 378 381 382 385\nf 386 387 388 389\nf 390 391 392 393\nf 389 388 391 390\nf 388 387 392 391\nf 387 386 393 392\nf 386 389 390 393\nf 394 395 396 397\nf 398 399 400 401\nf 397 396 399 398\nf 396 395 400 399\nf 395 394 401 400\nf 394 397 398 401\nf 402 403 404 405\nf 406 407 408 409\nf 405 404 407 406\nf 404 403 408 407\nf 403 402 409 408\nf 402 405 406 409\nf 410 411 412 413\nf 414 415 416 417\nf 413 412 415 414\nf 412 411 416 415\nf 411 410 417 416\nf 410 413 414 417\nf 418 419 420 421\nf 422 423 424 425\nf 421 420 423 422\nf 420 419 424 423\nf 419 418 425 424\nf 418 421 422 425\nf 426 427 428 429\nf 430 431 432 433\nf 429 428 431 430\nf 428 427 432 431\nf 427 426 433 432\nf 426 429 430 433\nf 434 435 436 437\nf 438 439 440 441\nf 437 436 439 438\nf 436 435 440 439\nf 435 434 441 440\nf 434 437 438 441\nf 442 443 444 445\nf 446 447 448 449\nf 445 444 447 446\nf 444 443 448 447\nf 443 442 449 448\nf 442 445 446 449\nf 450 451 452 453\nf 454 455 456 457\nf 453 452 455 454\nf 452 451 456 455\nf 451 450 457 456\nf 450 453 454 457\nf 458 459 460 461\nf 462 463 464 465\nf 461 460 463 462\nf 460 459 464 463\nf 459 458 465 464\nf 458 461 462 465\nf 466 467 468 469\nf 470 471 472 473\nf 469 468 471 470\nf 468 467 472 471\nf 467 466 473 472\nf 466 469 470 473\nf 474 475 476 477\nf 478 479 480 481\nf 477 476 479 478\nf 476 475 480 479\nf 475 474 481 480\nf 474 477 478 481\nf 482 483 484 485\nf 486 487 488 489\nf 485 484 487 486\nf 484 483 488 487\nf 483 482 489 488\nf 482 485 486 489\nf 490 491 492 493\nf 494 495 496 497\nf 493 492 495 494\nf 492 491 496 495\nf 491 490 497 496\nf 490 493 494 497\nf 498 499 500 501\nf 502 503 504 505\nf 501 500 503 502\nf 500 499 504 503\nf 499 498 505 504\nf 498 501 502 505\nf 506 507 508 509\nf 510 511 512 513\nf 509 508 511 510\nf 508 507 512 511\nf 507 506 513 512\nf 506 509 510 513\nf 514 515 516 517\nf 518 519 520 521\nf 517 516 519 518\nf 516 515 520 519\nf 515 514 521 520\nf 514 517 518 521\nf 522 523 524 525\nf 526 527 528 529\nf 525 524 527 526\nf 524 523 528 527\nf 523 522 529 528\nf 522 525 526 529\nf 530 531 532 533\nf 534 535 536 537\nf 533 532 535 534\nf 532 531 536 535\nf 531 530 537 536\nf 530 533 534 537\nf 538 539 540 541\nf 542 543 544 545\nf 541 540 543 542\nf 540 539 544 543\nf 539 538 545 544\nf 538 541 542 545\nf 546 547 548 549\nf 550 551 552 553\nf 549 548 551 550\nf 548 547 552 551\nf 547 546 553 552\nf 546 549 550 553\nf 554 555 556 557\nf 558 559 560 561\nf 557 556 559 558\nf 556 555 560 559\nf 555 554 561 560\nf 554 557 558 561\nf 561 560 559 558\nf 562 563 564 565\nf 558 559 563 562\nf 559 560 564 563\nf 560 561 565 564\nf 561 558 562 565\nf 566 567 568 569\nf 570 571 572 573\nf 569 568 571 570\nf 568 567 572 571\nf 567 566 573 572\nf 566 569 570 573\nf 574 572 575 570\nf 576 577 578 579\nf 570 575 577 576\nf 575 572 578 577\nf 572 574 579 578\nf 574 570 576 579\nf 579 580 577 581\nf 582 583 584 585\nf 581 577 583 582\nf 577 580 584 583\nf 580 579 585 584\nf 579 581 582 585\nf 586 584 587 582\nf 588 589 590 591\nf 582 587 589 588\nf 587 584 590 589\nf 584 586 591 590\nf 586 582 588 591\nf 592 593 594 595\nf 596 597 598 599\nf 595 594 597 596\nf 594 593 598 597\nf 593 592 599 598\nf 592 595 596 599\nf 599 600 597 601\nf 602 603 604 605\nf 601 597 603 602\nf 597 600 604 603\nf 600 599 605 604\nf 599 601 602 605\nf 606 607 608 609\nf 610 611 612 613\nf 609 608 611 610\nf 608 607 612 611\nf 607 606 613 612\nf 606 609 610 613\nf 614 615 616 617\nf 618 619 620 621\nf 617 616 619 618\nf 616 615 620 619\nf 615 614 621 620\nf 614 617 618 621\nf 622 623 624 625\nf 626 627 628 629\nf 625 624 627 626\nf 624 623 628 627\nf 623 622 629 628\nf 622 625 626 629\nf 630 631 632 633\nf 634 635 636 637\nf 633 632 635 634\nf 632 631 636 635\nf 631 630 637 636\nf 630 633 634 637\nf 638 639 640 641\nf 642 643 644 645\nf 641 640 643 642\nf 640 639 644 643\nf 639 638 645 644\nf 638 641 642 645\nf 646 647 648 649\nf 650 651 652 653\nf 649 648 651 650\nf 648 647 652 651\nf 647 646 653 652\nf 646 649 650 653\nf 654 655 656 657\nf 658 659 660 661\nf 657 656 659 658\nf 656 655 660 659\nf 655 654 661 660\nf 654 657 658 661\nf 661 662 659 663\nf 664 665 666 667\nf 663 659 665 664\nf 659 662 666 665\nf 662 661 667 666\nf 661 663 664 667\nf 668 669 670 671\nf 672 673 674 675\nf 671 670 673 672\nf 670 669 674 673\nf 669 668 675 674\nf 668 671 672 675\nf 676 677 678 679\nf 680 681 682 683\nf 679 678 681 680\nf 678 677 682 681\nf 677 676 683 682\nf 676 679 680 683\nf 684 685 686 687\nf 688 689 690 691\nf 687 686 689 688\nf 686 685 690 689\nf 685 684 691 690\nf 684 687 688 691\nf 692 693 694 695\nf 696 697 698 699\nf 695 694 697 696\nf 694 693 698 697\nf 693 692 699 698\nf 692 695 696 699\nf 700 701 702 703\nf 704 705 706 707\nf 703 702 705 704\nf 702 701 706 705\nf 701 700 707 706\nf 700 703 704 707\nf 708 709 710 711\nf 712 713 714 715\nf 711 710 713 712\nf 710 709 714 713\nf 709 708 715 714\nf 708 711 712 715\nf 716 717 718 719\nf 720 721 722 723\nf 719 718 721 720\nf 718 717 722 721\nf 717 716 723 722\nf 716 719 720 723\nf 724 725 726 727\nf 728 729 730 731\nf 727 726 729 728\nf 726 725 730 729\nf 725 724 731 730\nf 724 727 728 731\nf 732 733 734 735\nf 736 737 738 739\nf 735 734 737 736\nf 734 733 738 737\nf 733 732 739 738\nf 732 735 736 739\nf 740 741 742 743\nf 744 745 746 747\nf 743 742 745 744\nf 742 741 746 745\nf 741 740 747 746\nf 740 743 744 747\nf 748 749 750 751\nf 752 753 754 755\nf 751 750 753 752\nf 750 749 754 753\nf 749 748 755 754\nf 748 751 752 755\nf 756 757 758 759\nf 760 761 762 763\nf 759 758 761 760\nf 758 757 762 761\nf 757 756 763 762\nf 756 759 760 763\nf 764 765 766 767\nf 768 769 770 771\nf 767 766 769 768\nf 766 765 770 769\nf 765 764 771 770\nf 764 767 768 771\nf 772 773 774 775\nf 776 777 778 779\nf 775 774 777 776\nf 774 773 778 777\nf 773 772 779 778\nf 772 775 776 779\nf 780 781 782 783\nf 784 785 786 787\nf 783 782 785 784\nf 782 781 786 785\nf 781 780 787 786\nf 780 783 784 787\nf 788 789 790 791\nf 792 793 794 795\nf 791 790 793 792\nf 790 789 794 793\nf 789 788 795 794\nf 788 791 792 795\nf 796 797 798 799\nf 800 801 802 803\nf 799 798 801 800\nf 798 797 802 801\nf 797 796 803 802\nf 796 799 800 803\nf 804 805 806 807\nf 808 809 810 811\nf 807 806 809 808\nf 806 805 810 809\nf 805 804 811 810\nf 804 807 808 811\nf 812 813 814 815\nf 816 817 818 819\nf 815 814 817 816\nf 814 813 818 817\nf 813 812 819 818\nf 812 815 816 819\nf 820 821 822 823\nf 824 825 826 827\nf 823 822 825 824\nf 822 821 826 825\nf 821 820 827 826\nf 820 823 824 827\nf 828 829 830 831\nf 832 833 834 835\nf 831 830 833 832\nf 830 829 834 833\nf 829 828 835 834\nf 828 831 832 835\nf 836 837 838 839\nf 840 841 842 843\nf 839 838 841 840\nf 838 837 842 841\nf 837 836 843 842\nf 836 839 840 843\nf 844 845 846 847\nf 848 849 850 851\nf 847 846 849 848\nf 846 845 850 849\nf 845 844 851 850\nf 844 847 848 851\nf 852 853 854 855\nf 856 857 858 859\nf 855 854 857 856\nf 854 853 858 857\nf 853 852 859 858\nf 852 855 856 859\nf 860 861 862 863\nf 864 865 866 867\nf 863 862 865 864\nf 862 861 866 865\nf 861 860 867 866\nf 860 863 864 867\nf 868 869 870 871\nf 872 873 874 875\nf 871 870 873 872\nf 870 869 874 873\nf 869 868 875 874\nf 868 871 872 875\nf 876 877 878 879\nf 880 881 882 883\nf 879 878 881 880\nf 878 877 882 881\nf 877 876 883 882\nf 876 879 880 883\nf 884 885 886 887\nf 888 889 890 891\nf 887 886 889 888\nf 886 885 890 889\nf 885 884 891 890\nf 884 887 888 891\nf 892 893 894 895\nf 896 897 898 899\nf 895 894 897 896\nf 894 893 898 897\nf 893 892 899 898\nf 892 895 896 899\nf 900 901 902 903\nf 904 905 906 907\nf 903 902 905 904\nf 902 901 906 905\nf 901 900 907 906\nf 900 903 904 907\nf 908 909 910 911\nf 912 913 914 915\nf 911 910 913 912\nf 910 909 914 913\nf 909 908 915 914\nf 908 911 912 915\nf 916 917 918 919\nf 920 921 922 923\nf 919 918 921 920\nf 918 917 922 921\nf 917 916 923 922\nf 916 919 920 923\nf 924 925 926 927\nf 928 929 930 931\nf 927 926 929 928\nf 926 925 930 929\nf 925 924 931 930\nf 924 927 928 931\nf 932 933 934 935\nf 936 937 938 939\nf 935 934 937 936\nf 934 933 938 937\nf 933 932 939 938\nf 932 935 936 939\nf 940 941 942 943\nf 944 945 946 947\nf 943 942 945 944\nf 942 941 946 945\nf 941 940 947 946\nf 940 943 944 947\nf 948 949 950 951\nf 952 953 954 955\nf 951 950 953 952\nf 950 949 954 953\nf 949 948 955 954\nf 948 951 952 955\nf 956 957 958 959\nf 960 961 962 963\nf 959 958 961 960\nf 958 957 962 961\nf 957 956 963 962\nf 956 959 960 963\nf 964 965 966 967\nf 968 969 970 971\nf 967 966 969 968\nf 966 965 970 969\nf 965 964 971 970\nf 964 967 968 971\nf 972 973 974 975\nf 976 977 978 979\nf 975 974 977 976\nf 974 973 978 977\nf 973 972 979 978\nf 972 975 976 979\nf 980 981 982 983\nf 984 985 986 987\nf 983 982 985 984\nf 982 981 986 985\nf 981 980 987 986\nf 980 983 984 987\nf 988 989 990 991\nf 992 993 994 995\nf 991 990 993 992\nf 990 989 994 993\nf 989 988 995 994\nf 988 991 992 995\no dno\nusemtl dno\nf 996 997 998 999\nf 997 1000 1001 998\nf 1000 1002 1003 1001\nf 1002 1004 1005 1003\nf 1004 1006 1007 1005\nf 1006 1008 1009 1007\nf 1008 1010 1011 1009\nf 1010 1012 1013 1011\nf 1012 1014 1015 1013\nf 1014 1016 1017 1015\nf 1016 1018 1019 1017\nf 1018 1020 1021 1019\nf 1020 1022 1023 1021\nf 1022 1024 1025 1023\nf 1024 1026 1027 1025\nf 1026 1028 1029 1027\nf 1028 1030 1031 1029\nf 1030 1032 1033 1031\nf 1032 1034 1035 1033\nf 1034 1036 1037 1035\nf 1036 1038 1039 1037\nf 1038 1040 1041 1039\nf 1040 1042 1043 1041\nf 1042 1044 1045 1043\nf 1044 1046 1047 1045\nf 1046 1048 1049 1047\nf 1048 1050 1051 1049\nf 1050 1052 1053 1051\nf 1052 1054 1055 1053\nf 1054 1056 1057 1055\nf 1056 1058 1059 1057\nf 1058 1060 1061 1059\nf 1060 1062 1063 1061\nf 1062 1064 1065 1063\nf 1064 1066 1067 1065\nf 1066 1068 1069 1067\nf 1068 1070 1071 1069\nf 1070 1072 1073 1071\nf 1072 1074 1075 1073\nf 1074 123 1075\no zrkadlo\nusemtl zrkadlo\nf 124 1 4 127\no lavice\nusemtl lavice\nf 1076 1077 1078 1079\nf 1080 1081 1082 1083\nf 1079 1083 1082 1078\nf 1084 1085 1086 1087\nf 1088 1089 1090 1091\nf 1087 1091 1090 1086\nf 1092 1093 1094 1095\nf 1096 1097 1098 1099\nf 1095 1099 1098 1094\no preglejka\nusemtl preglejka\nf 1100 1101 247 246\nf 1102 1103 1104 1105\no kanistre\nusemtl kanistre\nf 1106 1107 1108 1109\nf 1110 1111 1108 1109\nf 1112 1110 1109 1106\nf 1113 1111 1108 1107\nf 1114 1115 1116 1117\nf 1118 1119 1116 1117\nf 1120 1118 1117 1114\nf 1121 1119 1116 1115\nf 1122 1123 1124 1125\nf 1126 1127 1124 1125\nf 1128 1126 1125 1122\nf 1129 1127 1124 1123\nf 1130 1131 1132 1133\nf 1134 1135 1132 1133\nf 1136 1134 1133 1130\nf 1137 1135 1132 1131\nf 1138 1139 1140 1141\nf 1142 1143 1140 1141\nf 1144 1142 1141 1138\nf 1145 1143 1140 1139\nf 1146 1147 1148 1149\nf 1150 1151 1148 1149\nf 1152 1150 1149 1146\nf 1153 1151 1148 1147\nf 1154 1155 1156 1157\nf 1158 1159 1156 1157\nf 1160 1158 1157 1154\nf 1161 1159 1156 1155\nf 1162 1163 1164 1165\nf 1166 1167 1164 1165\nf 1168 1166 1165 1162\nf 1169 1167 1164 1163\no motor\nusemtl motor\nf 1170 1171 1172 1173\nf 1174 1175 1176 1177\nf 1171 1175 1176 1172\nf 1170 1174 1177 1173\nf 1173 1177 1176 1172\no motor_noha\nusemtl motor_noha\nf 1178 1179 1180 1181\nf 1182 1183 1184 1185\nf 1179 1183 1184 1180\nf 1178 1182 1185 1181\nf 1181 1185 1184 1180\no stoziar\nusemtl stoziar\nf 1186 1187 1188 1189\nf 1190 1191 1192 1193\nf 1189 1188 1191 1190\nf 1188 1187 1192 1191\nf 1187 1186 1193 1192\nf 1186 1189 1190 1193\nf 1194 1195 1196 1197\nf 1198 1199 1200 1201\nf 1197 1196 1199 1198\nf 1196 1195 1200 1199\nf 1195 1194 1201 1200\nf 1194 1197 1198 1201\nf 1202 1203 1204 1205\nf 1206 1207 1208 1209\nf 1205 1204 1207 1206\nf 1204 1203 1208 1207\nf 1203 1202 1209 1208\nf 1202 1205 1206 1209\no plachta_b\nusemtl plachta_b\nf 1210 1211 1212 1213\nf 1211 1214 1215 1212\nf 1214 1216 1217 1215\nf 1216 1218 1219 1217\nf 1218 1220 1221 1219\nf 1220 1222 1223 1221\nf 1222 1224 1225 1223\nf 1224 1226 1227 1225\nf 1228 1229 1230 1231\nf 1229 1232 1233 1230\nf 1232 1234 1235 1233\nf 1234 1236 1237 1235\nf 1236 1238 1239 1237\nf 1238 1240 1241 1239\nf 1240 1242 1243 1241\nf 1242 1244 1245 1243\nf 1246 1247 1248 1249\nf 1247 1250 1251 1248\nf 1250 1252 1253 1251\nf 1252 1254 1255 1253\nf 1254 1256 1257 1255\nf 1256 1258 1259 1257\nf 1258 1260 1261 1259\nf 1260 1262 1263 1261\no plachta_a\nusemtl plachta_a\nf 1213 1212 1229 1228\nf 1212 1215 1232 1229\nf 1215 1217 1234 1232\nf 1217 1219 1236 1234\nf 1219 1221 1238 1236\nf 1221 1223 1240 1238\nf 1223 1225 1242 1240\nf 1225 1227 1244 1242\nf 1231 1230 1247 1246\nf 1230 1233 1250 1247\nf 1233 1235 1252 1250\nf 1235 1237 1254 1252\nf 1237 1239 1256 1254\nf 1239 1241 1258 1256\nf 1241 1243 1260 1258\nf 1243 1245 1262 1260\no laty_lana\nusemtl laty_lana\nf 1264 1265 1266 1267\nf 1268 1269 1270 1271\nf 1267 1266 1269 1268\nf 1266 1265 1270 1269\nf 1265 1264 1271 1270\nf 1264 1267 1268 1271\nf 1272 1273 1274 1275\nf 1276 1277 1278 1279\nf 1275 1274 1277 1276\nf 1274 1273 1278 1277\nf 1273 1272 1279 1278\nf 1272 1275 1276 1279\nf 1280 1281 1282 1283\nf 1284 1285 1286 1287\nf 1283 1282 1285 1284\nf 1282 1281 1286 1285\nf 1281 1280 1287 1286\nf 1280 1283 1284 1287\nf 1288 1289 1290 1291\nf 1292 1293 1294 1295\nf 1291 1290 1293 1292\nf 1290 1289 1294 1293\nf 1289 1288 1295 1294\nf 1288 1291 1292 1295\nf 1296 1297 1298 1299\nf 1300 1301 1302 1303\nf 1299 1298 1301 1300\nf 1298 1297 1302 1301\nf 1297 1296 1303 1302\nf 1296 1299 1300 1303\nf 1304 1305 1306 1307\nf 1308 1309 1310 1311\nf 1307 1306 1309 1308\nf 1306 1305 1310 1309\nf 1305 1304 1311 1310\nf 1304 1307 1308 1311\nf 1312 1313 1314 1315\nf 1316 1317 1318 1319\nf 1315 1314 1317 1316\nf 1314 1313 1318 1317\nf 1313 1312 1319 1318\nf 1312 1315 1316 1319\nf 1320 1321 1322 1323\nf 1324 1325 1326 1327\nf 1323 1322 1325 1324\nf 1322 1321 1326 1325\nf 1321 1320 1327 1326\nf 1320 1323 1324 1327\nf 1328 1329 1330 1331\nf 1332 1333 1334 1335\nf 1331 1330 1333 1332\nf 1330 1329 1334 1333\nf 1329 1328 1335 1334\nf 1328 1331 1332 1335\nf 1336 1337 1338 1339\nf 1340 1341 1342 1343\nf 1339 1338 1341 1340\nf 1338 1337 1342 1341\nf 1337 1336 1343 1342\nf 1336 1339 1340 1343\nf 1344 1345 1346 1347\nf 1348 1349 1350 1351\nf 1347 1346 1349 1348\nf 1346 1345 1350 1349\nf 1345 1344 1351 1350\nf 1344 1347 1348 1351\nf 1352 1353 1354 1355\nf 1356 1357 1358 1359\nf 1355 1354 1357 1356\nf 1354 1353 1358 1357\nf 1353 1352 1359 1358\nf 1352 1355 1356 1359\nf 1360 1361 1362 1363\nf 1364 1365 1366 1367\nf 1363 1362 1365 1364\nf 1362 1361 1366 1365\nf 1361 1360 1367 1366\nf 1360 1363 1364 1367\nf 1368 1369 1370 1371\nf 1372 1373 1374 1375\nf 1371 1370 1373 1372\nf 1370 1369 1374 1373\nf 1369 1368 1375 1374\nf 1368 1371 1372 1375\nf 1376 1377 1378 1379\nf 1380 1381 1382 1383\nf 1379 1378 1381 1380\nf 1378 1377 1382 1381\nf 1377 1376 1383 1382\nf 1376 1379 1380 1383\nf 1384 1385 1386 1387\nf 1388 1389 1390 1391\nf 1387 1386 1389 1388\nf 1386 1385 1390 1389\nf 1385 1384 1391 1390\nf 1384 1387 1388 1391\nf 1392 1393 1394 1395\nf 1396 1397 1398 1399\nf 1395 1394 1397 1396\nf 1394 1393 1398 1397\nf 1393 1392 1399 1398\nf 1392 1395 1396 1399\nf 1400 1401 1402 1403\nf 1404 1405 1406 1407\nf 1403 1402 1405 1404\nf 1402 1401 1406 1405\nf 1401 1400 1407 1406\nf 1400 1403 1404 1407\nf 1408 1409 1410 1411\nf 1412 1413 1414 1415\nf 1411 1410 1413 1412\nf 1410 1409 1414 1413\nf 1409 1408 1415 1414\nf 1408 1411 1412 1415\nf 1416 1417 1418 1419\nf 1420 1421 1422 1423\nf 1419 1418 1421 1420\nf 1418 1417 1422 1421\nf 1417 1416 1423 1422\nf 1416 1419 1420 1423\nf 1424 1425 1426 1427\nf 1428 1429 1430 1431\nf 1427 1426 1429 1428\nf 1426 1425 1430 1429\nf 1425 1424 1431 1430\nf 1424 1427 1428 1431\nf 1432 1433 1434 1435\nf 1436 1437 1438 1439\nf 1435 1434 1437 1436\nf 1434 1433 1438 1437\nf 1433 1432 1439 1438\nf 1432 1435 1436 1439\nf 1440 1441 1442 1443\nf 1444 1445 1446 1447\nf 1443 1442 1445 1444\nf 1442 1441 1446 1445\nf 1441 1440 1447 1446\nf 1440 1443 1444 1447\nf 1448 1449 1450 1451\nf 1452 1453 1454 1455\nf 1451 1450 1453 1452\nf 1450 1449 1454 1453\nf 1449 1448 1455 1454\nf 1448 1451 1452 1455\nf 1456 1457 1458 1459\nf 1460 1461 1462 1463\nf 1459 1458 1461 1460\nf 1458 1457 1462 1461\nf 1457 1456 1463 1462\nf 1456 1459 1460 1463\nf 1464 1465 1466 1467\nf 1468 1469 1470 1471\nf 1467 1466 1469 1468\nf 1466 1465 1470 1469\nf 1465 1464 1471 1470\nf 1464 1467 1468 1471\nf 1472 1473 1474 1475\nf 1476 1477 1478 1479\nf 1475 1474 1477 1476\nf 1474 1473 1478 1477\nf 1473 1472 1479 1478\nf 1472 1475 1476 1479\nf 1480 1481 1482 1483\nf 1484 1485 1486 1487\nf 1483 1482 1485 1484\nf 1482 1481 1486 1485\nf 1481 1480 1487 1486\nf 1480 1483 1484 1487\nf 1488 1489 1490 1491\nf 1492 1493 1494 1495\nf 1491 1490 1493 1492\nf 1490 1489 1494 1493\nf 1489 1488 1495 1494\nf 1488 1491 1492 1495\nf 1496 1497 1498 1499\nf 1500 1501 1502 1503\nf 1499 1498 1501 1500\nf 1498 1497 1502 1501\nf 1497 1496 1503 1502\nf 1496 1499 1500 1503\nf 1504 1505 1506 1507\nf 1508 1509 1510 1511\nf 1507 1506 1509 1508\nf 1506 1505 1510 1509\nf 1505 1504 1511 1510\nf 1504 1507 1508 1511\nf 1512 1513 1514 1515\nf 1516 1517 1518 1519\nf 1515 1514 1517 1516\nf 1514 1513 1518 1517\nf 1513 1512 1519 1518\nf 1512 1515 1516 1519\nf 1520 1521 1522 1523\nf 1524 1525 1526 1527\nf 1523 1522 1525 1524\nf 1522 1521 1526 1525\nf 1521 1520 1527 1526\nf 1520 1523 1524 1527\nf 1528 1529 1530 1531\nf 1532 1533 1534 1535\nf 1531 1530 1533 1532\nf 1530 1529 1534 1533\nf 1529 1528 1535 1534\nf 1528 1531 1532 1535\nf 1536 1537 1538 1539\nf 1540 1541 1542 1543\nf 1539 1538 1541 1540\nf 1538 1537 1542 1541\nf 1537 1536 1543 1542\nf 1536 1539 1540 1543\no pvc\nusemtl pvc\nf 1544 1545 1546 1547\nf 1548 1549 1550 1551\nf 1547 1546 1549 1548\nf 1546 1545 1550 1549\nf 1545 1544 1551 1550\nf 1544 1547 1548 1551\nf 1552 1553 1554 1555\nf 1556 1557 1558 1559\nf 1555 1554 1557 1556\nf 1554 1553 1558 1557\nf 1553 1552 1559 1558\nf 1552 1555 1556 1559\nf 1560 1561 1562 1563\nf 1564 1565 1566 1567\nf 1563 1562 1565 1564\nf 1562 1561 1566 1565\nf 1561 1560 1567 1566\nf 1560 1563 1564 1567\nf 1568 1569 1570 1571\nf 1572 1573 1574 1575\nf 1571 1570 1573 1572\nf 1570 1569 1574 1573\nf 1569 1568 1575 1574\nf 1568 1571 1572 1575\nf 1576 1577 1578 1579\nf 1580 1581 1582 1583\nf 1579 1578 1581 1580\nf 1578 1577 1582 1581\nf 1577 1576 1583 1582\nf 1576 1579 1580 1583\nf 1584 1585 1586 1587\nf 1588 1589 1590 1591\nf 1587 1586 1589 1588\nf 1586 1585 1590 1589\nf 1585 1584 1591 1590\nf 1584 1587 1588 1591\nf 1592 1593 1594 1595\nf 1596 1597 1598 1599\nf 1595 1594 1597 1596\nf 1594 1593 1598 1597\nf 1593 1592 1599 1598\nf 1592 1595 1596 1599\nf 1600 1601 1602 1603\nf 1604 1605 1606 1607\nf 1603 1602 1605 1604\nf 1602 1601 1606 1605\nf 1601 1600 1607 1606\nf 1600 1603 1604 1607\nf 1608 1609 1610 1611\nf 1612 1613 1614 1615\nf 1611 1610 1613 1612\nf 1610 1609 1614 1613\nf 1609 1608 1615 1614\nf 1608 1611 1612 1615\nf 1616 1617 1618 1619\nf 1620 1621 1622 1623\nf 1619 1618 1621 1620\nf 1618 1617 1622 1621\nf 1617 1616 1623 1622\nf 1616 1619 1620 1623\n";
const canopy="# Čln na Váh, cln-strecha. Metre, Y hore, prova +X.\nmtllib cln.mtl\nv -0.0213 0.152 -0.4817\nv 0.0896 0.152 -0.4906\nv 0.0475 0.4204 -0.6077\nv -0.07 0.42 -0.6\nv 0 0.035 -0.43\nv 0.1085 0.0311 -0.4378\nv 0.2005 0.152 -0.4993\nv 0.165 0.4209 -0.6153\nv 0.217 0.0272 -0.4455\nv 0.3116 0.152 -0.5079\nv 0.2825 0.4214 -0.6227\nv 0.3255 0.0235 -0.4531\nv 0.4228 0.152 -0.5161\nv 0.4 0.4219 -0.6299\nv 0.434 0.0198 -0.4603\nv 0.5342 0.152 -0.5238\nv 0.5175 0.4226 -0.6368\nv 0.5425 0.0164 -0.4672\nv 0.6456 0.152 -0.5311\nv 0.635 0.4233 -0.6434\nv 0.651 0.0133 -0.4737\nv 0.7571 0.152 -0.5378\nv 0.7525 0.4241 -0.6494\nv 0.7595 0.0105 -0.4797\nv 0.8687 0.152 -0.5437\nv 0.87 0.425 -0.655\nv 0.868 0.008 -0.485\nv 0.9803 0.152 -0.5488\nv 0.9875 0.4261 -0.66\nv 0.9765 0.0059 -0.4896\nv 1.092 0.152 -0.5532\nv 1.105 0.4273 -0.6643\nv 1.085 0.0042 -0.4936\nv 1.2037 0.152 -0.5567\nv 1.2225 0.4287 -0.668\nv 1.1935 0.0029 -0.4967\nv 1.3153 0.152 -0.5594\nv 1.34 0.4302 -0.6709\nv 1.302 0.0019 -0.4992\nv 1.427 0.152 -0.5612\nv 1.4575 0.4319 -0.6732\nv 1.4105 0.0011 -0.5008\nv 1.5386 0.152 -0.5622\nv 1.575 0.4338 -0.6748\nv 1.519 0.0006 -0.5017\nv 1.6502 0.152 -0.5624\nv 1.6925 0.4358 -0.6756\nv 1.6275 0.0002 -0.5018\nv 1.7617 0.152 -0.5616\nv 1.81 0.4381 -0.6756\nv 1.736 0 -0.5011\nv 1.8731 0.152 -0.5601\nv 1.9275 0.4405 -0.6748\nv 1.8445 0 -0.4996\nv 1.9845 0.152 -0.5575\nv 2.045 0.4431 -0.6731\nv 1.953 0.0001 -0.4972\nv 2.0959 0.152 -0.5539\nv 2.1625 0.446 -0.6704\nv 2.0615 0.0003 -0.4938\nv 2.2071 0.152 -0.549\nv 2.28 0.4492 -0.6664\nv 2.17 0.0008 -0.4892\nv 2.3182 0.152 -0.5425\nv 2.3975 0.4526 -0.6611\nv 2.2785 0.0015 -0.4831\nv 2.4291 0.152 -0.5343\nv 2.515 0.4564 -0.6542\nv 2.387 0.0026 -0.4755\nv 2.5399 0.152 -0.5243\nv 2.6325 0.4605 -0.6456\nv 2.4955 0.0041 -0.4662\nv 2.6504 0.152 -0.5123\nv 2.75 0.465 -0.635\nv 2.604 0.006 -0.455\nv 2.7607 0.152 -0.4979\nv 2.8675 0.4699 -0.6224\nv 2.7125 0.0084 -0.4417\nv 2.8707 0.152 -0.4813\nv 2.985 0.4752 -0.6074\nv 2.821 0.0114 -0.4264\nv 2.9804 0.152 -0.4623\nv 3.1025 0.4809 -0.5899\nv 2.9295 0.015 -0.4091\nv 3.0896 0.152 -0.4408\nv 3.22 0.487 -0.5697\nv 3.038 0.0193 -0.3897\nv 3.1985 0.152 -0.4168\nv 3.3375 0.4933 -0.5464\nv 3.1465 0.0243 -0.3683\nv 3.3069 0.152 -0.3904\nv 3.455 0.5 -0.52\nv 3.255 0.03 -0.345\nv 3.4148 0.152 -0.3615\nv 3.5725 0.507 -0.4901\nv 3.3635 0.0366 -0.3197\nv 3.5221 0.152 -0.3299\nv 3.69 0.5143 -0.4562\nv 3.472 0.044 -0.2923\nv 3.6286 0.152 -0.2957\nv 3.8075 0.5219 -0.4179\nv 3.5805 0.0525 -0.2628\nv 3.7344 0.152 -0.2587\nv 3.925 0.5299 -0.3745\nv 3.689 0.062 -0.2311\nv 3.8392 0.152 -0.219\nv 4.0425 0.5383 -0.3255\nv 3.7975 0.0727 -0.1971\nv 3.943 0.152 -0.1767\nv 4.16 0.5471 -0.2706\nv 3.906 0.0846 -0.1607\nv 4.0457 0.152 -0.1328\nv 4.2775 0.5562 -0.2105\nv 4.0145 0.0975 -0.1223\nv 4.1474 0.152 -0.0881\nv 4.395 0.5657 -0.1465\nv 4.123 0.1113 -0.0824\nv 4.2481 0.152 -0.0437\nv 4.5125 0.5753 -0.0799\nv 4.2315 0.1255 -0.0414\nv 4.3478 0.152 -0.0003\nv 4.63 0.585 -0.012\nv 4.34 0.14 0\nv -0.0213 0.152 0.4817\nv 0.0896 0.152 0.4906\nv 0.0475 0.4204 0.6077\nv -0.07 0.42 0.6\nv 0 0.035 0.43\nv 0.1085 0.0311 0.4378\nv 0.2005 0.152 0.4993\nv 0.165 0.4209 0.6153\nv 0.217 0.0272 0.4455\nv 0.3116 0.152 0.5079\nv 0.2825 0.4214 0.6227\nv 0.3255 0.0235 0.4531\nv 0.4228 0.152 0.5161\nv 0.4 0.4219 0.6299\nv 0.434 0.0198 0.4603\nv 0.5342 0.152 0.5238\nv 0.5175 0.4226 0.6368\nv 0.5425 0.0164 0.4672\nv 0.6456 0.152 0.5311\nv 0.635 0.4233 0.6434\nv 0.651 0.0133 0.4737\nv 0.7571 0.152 0.5378\nv 0.7525 0.4241 0.6494\nv 0.7595 0.0105 0.4797\nv 0.8687 0.152 0.5437\nv 0.87 0.425 0.655\nv 0.868 0.008 0.485\nv 0.9803 0.152 0.5488\nv 0.9875 0.4261 0.66\nv 0.9765 0.0059 0.4896\nv 1.092 0.152 0.5532\nv 1.105 0.4273 0.6643\nv 1.085 0.0042 0.4936\nv 1.2037 0.152 0.5567\nv 1.2225 0.4287 0.668\nv 1.1935 0.0029 0.4967\nv 1.3153 0.152 0.5594\nv 1.34 0.4302 0.6709\nv 1.302 0.0019 0.4992\nv 1.427 0.152 0.5612\nv 1.4575 0.4319 0.6732\nv 1.4105 0.0011 0.5008\nv 1.5386 0.152 0.5622\nv 1.575 0.4338 0.6748\nv 1.519 0.0006 0.5017\nv 1.6502 0.152 0.5624\nv 1.6925 0.4358 0.6756\nv 1.6275 0.0002 0.5018\nv 1.7617 0.152 0.5616\nv 1.81 0.4381 0.6756\nv 1.736 0 0.5011\nv 1.8731 0.152 0.5601\nv 1.9275 0.4405 0.6748\nv 1.8445 0 0.4996\nv 1.9845 0.152 0.5575\nv 2.045 0.4431 0.6731\nv 1.953 0.0001 0.4972\nv 2.0959 0.152 0.5539\nv 2.1625 0.446 0.6704\nv 2.0615 0.0003 0.4938\nv 2.2071 0.152 0.549\nv 2.28 0.4492 0.6664\nv 2.17 0.0008 0.4892\nv 2.3182 0.152 0.5425\nv 2.3975 0.4526 0.6611\nv 2.2785 0.0015 0.4831\nv 2.4291 0.152 0.5343\nv 2.515 0.4564 0.6542\nv 2.387 0.0026 0.4755\nv 2.5399 0.152 0.5243\nv 2.6325 0.4605 0.6456\nv 2.4955 0.0041 0.4662\nv 2.6504 0.152 0.5123\nv 2.75 0.465 0.635\nv 2.604 0.006 0.455\nv 2.7607 0.152 0.4979\nv 2.8675 0.4699 0.6224\nv 2.7125 0.0084 0.4417\nv 2.8707 0.152 0.4813\nv 2.985 0.4752 0.6074\nv 2.821 0.0114 0.4264\nv 2.9804 0.152 0.4623\nv 3.1025 0.4809 0.5899\nv 2.9295 0.015 0.4091\nv 3.0896 0.152 0.4408\nv 3.22 0.487 0.5697\nv 3.038 0.0193 0.3897\nv 3.1985 0.152 0.4168\nv 3.3375 0.4933 0.5464\nv 3.1465 0.0243 0.3683\nv 3.3069 0.152 0.3904\nv 3.455 0.5 0.52\nv 3.255 0.03 0.345\nv 3.4148 0.152 0.3615\nv 3.5725 0.507 0.4901\nv 3.3635 0.0366 0.3197\nv 3.5221 0.152 0.3299\nv 3.69 0.5143 0.4562\nv 3.472 0.044 0.2923\nv 3.6286 0.152 0.2957\nv 3.8075 0.5219 0.4179\nv 3.5805 0.0525 0.2628\nv 3.7344 0.152 0.2587\nv 3.925 0.5299 0.3745\nv 3.689 0.062 0.2311\nv 3.8392 0.152 0.219\nv 4.0425 0.5383 0.3255\nv 3.7975 0.0727 0.1971\nv 3.943 0.152 0.1767\nv 4.16 0.5471 0.2706\nv 3.906 0.0846 0.1607\nv 4.0457 0.152 0.1328\nv 4.2775 0.5562 0.2105\nv 4.0145 0.0975 0.1223\nv 4.1474 0.152 0.0881\nv 4.395 0.5657 0.1465\nv 4.123 0.1113 0.0824\nv 4.2481 0.152 0.0437\nv 4.5125 0.5753 0.0799\nv 4.2315 0.1255 0.0414\nv 4.3478 0.152 0.0003\nv 4.63 0.585 0.012\nv 3.7 0.5149 0.4531\nv 3.7 0.5149 -0.4531\nv -0.0686 0.443 -0.577\nv -0.0716 0.443 -0.6229\nv -0.0714 0.397 -0.623\nv -0.0684 0.397 -0.5771\nv 0.0491 0.3974 -0.5848\nv 0.0461 0.3974 -0.6307\nv 0.0459 0.4434 -0.6306\nv 0.0489 0.4434 -0.5847\nv 0.1666 0.3979 -0.5924\nv 0.1636 0.3979 -0.6383\nv 0.1634 0.4439 -0.6382\nv 0.1664 0.4439 -0.5923\nv 0.1663 0.4439 -0.5923\nv 0.1635 0.4439 -0.6382\nv 0.1637 0.3979 -0.6383\nv 0.1665 0.3979 -0.5924\nv 0.284 0.3984 -0.5998\nv 0.2812 0.3984 -0.6457\nv 0.281 0.4444 -0.6456\nv 0.2838 0.4444 -0.5997\nv 0.281 0.4444 -0.6457\nv 0.284 0.3984 -0.5997\nv 0.4015 0.3989 -0.6069\nv 0.3987 0.3989 -0.6529\nv 0.3985 0.4449 -0.6529\nv 0.4013 0.4449 -0.6069\nv 0.4012 0.4449 -0.6069\nv 0.3988 0.3989 -0.6529\nv 0.519 0.3996 -0.6138\nv 0.5163 0.3996 -0.6598\nv 0.516 0.4456 -0.6598\nv 0.5187 0.4456 -0.6138\nv 0.5161 0.4456 -0.6598\nv 0.5189 0.3996 -0.6138\nv 0.6364 0.4003 -0.6204\nv 0.6338 0.4003 -0.6664\nv 0.6336 0.4463 -0.6664\nv 0.6362 0.4463 -0.6204\nv 0.636 0.4463 -0.6204\nv 0.6337 0.4463 -0.6664\nv 0.634 0.4003 -0.6664\nv 0.6363 0.4003 -0.6204\nv 0.7538 0.4011 -0.6264\nv 0.7515 0.4011 -0.6724\nv 0.7512 0.4471 -0.6724\nv 0.7535 0.4471 -0.6264\nv 0.7534 0.4471 -0.6264\nv 0.7516 0.4011 -0.6724\nv 0.8713 0.402 -0.632\nv 0.8691 0.402 -0.678\nv 0.8687 0.448 -0.678\nv 0.8709 0.448 -0.632\nv 0.8708 0.448 -0.632\nv 0.8688 0.448 -0.678\nv 0.8692 0.402 -0.678\nv 0.8712 0.402 -0.632\nv 0.9887 0.4031 -0.637\nv 0.9867 0.4031 -0.683\nv 0.9863 0.4491 -0.683\nv 0.9883 0.4491 -0.637\nv 0.9881 0.4491 -0.637\nv 0.9864 0.4491 -0.683\nv 0.9869 0.4031 -0.683\nv 0.9886 0.4031 -0.637\nv 1.1061 0.4043 -0.6413\nv 1.1044 0.4043 -0.6873\nv 1.1039 0.4503 -0.6873\nv 1.1056 0.4503 -0.6413\nv 1.1055 0.4503 -0.6413\nv 1.104 0.4503 -0.6873\nv 1.1045 0.4043 -0.6873\nv 1.106 0.4043 -0.6413\nv 1.2235 0.4057 -0.645\nv 1.222 0.4057 -0.691\nv 1.2215 0.4517 -0.691\nv 1.223 0.4517 -0.645\nv 1.2228 0.4517 -0.645\nv 1.2216 0.4517 -0.691\nv 1.2222 0.4057 -0.691\nv 1.2234 0.4057 -0.645\nv 1.3409 0.4072 -0.6479\nv 1.3397 0.4072 -0.6939\nv 1.3391 0.4532 -0.6939\nv 1.3403 0.4532 -0.6479\nv 1.3401 0.4532 -0.6479\nv 1.3392 0.4532 -0.6939\nv 1.3399 0.4072 -0.6939\nv 1.3408 0.4072 -0.6479\nv 1.4583 0.4089 -0.6502\nv 1.4574 0.4089 -0.6962\nv 1.4567 0.4549 -0.6962\nv 1.4576 0.4549 -0.6502\nv 1.4574 0.4549 -0.6502\nv 1.4568 0.4549 -0.6962\nv 1.4576 0.4089 -0.6962\nv 1.4582 0.4089 -0.6502\nv 1.5757 0.4108 -0.6518\nv 1.5751 0.4108 -0.6978\nv 1.5743 0.4568 -0.6978\nv 1.5749 0.4568 -0.6518\nv 1.5748 0.4568 -0.6518\nv 1.5745 0.4568 -0.6978\nv 1.5752 0.4108 -0.6978\nv 1.5755 0.4108 -0.6518\nv 1.693 0.4128 -0.6526\nv 1.6927 0.4128 -0.6986\nv 1.692 0.4588 -0.6986\nv 1.6923 0.4588 -0.6526\nv 1.692 0.4588 -0.6526\nv 1.693 0.4128 -0.6986\nv 1.8105 0.4151 -0.6526\nv 1.8105 0.4151 -0.6986\nv 1.8095 0.4611 -0.6986\nv 1.8095 0.4611 -0.6526\nv 1.8094 0.4611 -0.6526\nv 1.8097 0.4611 -0.6986\nv 1.8106 0.4151 -0.6986\nv 1.8103 0.4151 -0.6526\nv 1.9278 0.4175 -0.6518\nv 1.9281 0.4175 -0.6978\nv 1.9272 0.4635 -0.6978\nv 1.9269 0.4635 -0.6518\nv 1.9267 0.4635 -0.6518\nv 1.9273 0.4635 -0.6978\nv 1.9283 0.4175 -0.6978\nv 1.9277 0.4175 -0.6518\nv 2.0452 0.4201 -0.6501\nv 2.0458 0.4201 -0.6961\nv 2.0448 0.4661 -0.6961\nv 2.0442 0.4661 -0.6501\nv 2.0439 0.4661 -0.6501\nv 2.045 0.4661 -0.6961\nv 2.0461 0.4201 -0.6961\nv 2.045 0.4201 -0.6501\nv 2.1625 0.423 -0.6474\nv 2.1636 0.423 -0.6934\nv 2.1625 0.469 -0.6934\nv 2.1614 0.469 -0.6474\nv 2.1611 0.469 -0.6474\nv 2.1627 0.469 -0.6934\nv 2.1639 0.423 -0.6934\nv 2.1623 0.423 -0.6474\nv 2.2798 0.4262 -0.6434\nv 2.2814 0.4262 -0.6894\nv 2.2802 0.4722 -0.6894\nv 2.2786 0.4722 -0.6434\nv 2.2783 0.4722 -0.6435\nv 2.2804 0.4722 -0.6894\nv 2.2817 0.4262 -0.6893\nv 2.2796 0.4262 -0.6434\nv 2.3971 0.4296 -0.6381\nv 2.3992 0.4296 -0.684\nv 2.3979 0.4756 -0.6841\nv 2.3958 0.4756 -0.6382\nv 2.3954 0.4756 -0.6382\nv 2.3981 0.4756 -0.6841\nv 2.3996 0.4296 -0.684\nv 2.3969 0.4296 -0.6381\nv 2.5144 0.4334 -0.6312\nv 2.5171 0.4334 -0.6771\nv 2.5156 0.4794 -0.6772\nv 2.5129 0.4794 -0.6313\nv 2.5125 0.4794 -0.6313\nv 2.5159 0.4794 -0.6772\nv 2.5175 0.4334 -0.6771\nv 2.5141 0.4334 -0.6312\nv 2.6316 0.4375 -0.6226\nv 2.635 0.4375 -0.6685\nv 2.6334 0.4835 -0.6686\nv 2.63 0.4835 -0.6227\nv 2.6296 0.4835 -0.6228\nv 2.6337 0.4835 -0.6686\nv 2.6354 0.4375 -0.6684\nv 2.6313 0.4375 -0.6226\nv 2.7488 0.442 -0.612\nv 2.7529 0.442 -0.6578\nv 2.7512 0.488 -0.658\nv 2.7471 0.488 -0.6122\nv 2.7466 0.488 -0.6122\nv 2.7515 0.488 -0.658\nv 2.7534 0.442 -0.6578\nv 2.7485 0.442 -0.612\nv 2.866 0.4469 -0.5994\nv 2.8709 0.4469 -0.6452\nv 2.869 0.4929 -0.6454\nv 2.8641 0.4929 -0.5996\nv 2.8636 0.4929 -0.5997\nv 2.8694 0.4929 -0.6453\nv 2.8714 0.4469 -0.6451\nv 2.8656 0.4469 -0.5995\nv 2.9831 0.4522 -0.5845\nv 2.9889 0.4522 -0.6301\nv 2.9869 0.4982 -0.6303\nv 2.9811 0.4982 -0.5847\nv 2.9805 0.4982 -0.5848\nv 2.9873 0.4982 -0.6303\nv 2.9895 0.4522 -0.63\nv 2.9827 0.4522 -0.5845\nv 3.1002 0.4579 -0.567\nv 3.107 0.4579 -0.6125\nv 3.1048 0.5039 -0.6128\nv 3.098 0.5039 -0.5673\nv 3.0974 0.5039 -0.5674\nv 3.1052 0.5039 -0.6128\nv 3.1076 0.4579 -0.6124\nv 3.0998 0.4579 -0.567\nv 3.2173 0.464 -0.5468\nv 3.2251 0.464 -0.5922\nv 3.2227 0.51 -0.5926\nv 3.2149 0.51 -0.5472\nv 3.2143 0.51 -0.5474\nv 3.2233 0.51 -0.5925\nv 3.2257 0.464 -0.592\nv 3.2167 0.464 -0.5469\nv 3.3342 0.4703 -0.5236\nv 3.3432 0.4703 -0.5687\nv 3.3408 0.5163 -0.5692\nv 3.3318 0.5163 -0.5241\nv 3.3312 0.5163 -0.5242\nv 3.3413 0.5163 -0.5691\nv 3.3438 0.4703 -0.5686\nv 3.3337 0.4703 -0.5237\nv 3.4512 0.477 -0.4973\nv 3.4613 0.477 -0.5422\nv 3.4588 0.523 -0.5427\nv 3.4487 0.523 -0.4978\nv 3.448 0.523 -0.498\nv 3.4594 0.523 -0.5426\nv 3.462 0.477 -0.542\nv 3.4506 0.477 -0.4974\nv 3.5681 0.484 -0.4675\nv 3.5795 0.484 -0.5121\nv 3.5769 0.53 -0.5127\nv 3.5655 0.53 -0.4681\nv 3.5648 0.53 -0.4684\nv 3.5776 0.53 -0.5126\nv 3.5802 0.484 -0.5118\nv 3.5674 0.484 -0.4676\nv 3.6849 0.4913 -0.4337\nv 3.6977 0.4913 -0.4779\nv 3.6951 0.5373 -0.4787\nv 3.6823 0.5373 -0.4345\nv 3.6815 0.5373 -0.4348\nv 3.6958 0.5373 -0.4785\nv 3.6985 0.4913 -0.4776\nv 3.6842 0.4913 -0.4339\nv 3.8017 0.4989 -0.3956\nv 3.816 0.4989 -0.4393\nv 3.8133 0.5449 -0.4402\nv 3.799 0.5449 -0.3965\nv 3.7982 0.5449 -0.3968\nv 3.8141 0.5449 -0.44\nv 3.8168 0.4989 -0.439\nv 3.8009 0.4989 -0.3958\nv 3.9184 0.5069 -0.3524\nv 3.9343 0.5069 -0.3956\nv 3.9316 0.5529 -0.3966\nv 3.9157 0.5529 -0.3534\nv 3.9147 0.5529 -0.3539\nv 3.9325 0.5529 -0.3963\nv 3.9353 0.5069 -0.3951\nv 3.9175 0.5069 -0.3527\nv 4.035 0.5153 -0.3037\nv 4.0528 0.5153 -0.3461\nv 4.05 0.5613 -0.3473\nv 4.0322 0.5613 -0.3049\nv 4.0314 0.5612 -0.3053\nv 4.0508 0.5612 -0.347\nv 4.0536 0.5154 -0.3457\nv 4.0342 0.5154 -0.304\nv 4.1517 0.5242 -0.2491\nv 4.1711 0.5242 -0.2908\nv 4.1683 0.57 -0.2921\nv 4.1489 0.57 -0.2504\nv 4.1481 0.57 -0.2508\nv 4.1691 0.57 -0.2918\nv 4.1719 0.5242 -0.2904\nv 4.1509 0.5242 -0.2494\nv 4.2684 0.5333 -0.1893\nv 4.2894 0.5333 -0.2303\nv 4.2866 0.5791 -0.2317\nv 4.2656 0.5791 -0.1907\nv 4.2651 0.5791 -0.1911\nv 4.2871 0.5791 -0.2315\nv 4.2899 0.5333 -0.2299\nv 4.2679 0.5333 -0.1895\nv 4.3854 0.5428 -0.1255\nv 4.4074 0.5428 -0.1659\nv 4.4046 0.5886 -0.1675\nv 4.3826 0.5886 -0.1271\nv 4.3822 0.5886 -0.1273\nv 4.4049 0.5886 -0.1673\nv 4.4078 0.5428 -0.1657\nv 4.3851 0.5428 -0.1257\nv 4.5026 0.5524 -0.0591\nv 4.5253 0.5524 -0.0991\nv 4.5224 0.5982 -0.1007\nv 4.4997 0.5982 -0.0607\nv 4.4996 0.5982 -0.0608\nv 4.5226 0.5982 -0.1006\nv 4.5254 0.5524 -0.099\nv 4.5024 0.5524 -0.0592\nv 4.6199 0.5621 0.0087\nv 4.6429 0.5621 -0.0311\nv 4.6401 0.6079 -0.0327\nv 4.6171 0.6079 0.0071\nv -0.0716 0.443 0.6229\nv -0.0686 0.443 0.577\nv -0.0684 0.397 0.5771\nv -0.0714 0.397 0.623\nv 0.0461 0.3974 0.6307\nv 0.0491 0.3974 0.5848\nv 0.0489 0.4434 0.5847\nv 0.0459 0.4434 0.6306\nv 0.1636 0.3979 0.6383\nv 0.1666 0.3979 0.5924\nv 0.1664 0.4439 0.5923\nv 0.1634 0.4439 0.6382\nv 0.1635 0.4439 0.6382\nv 0.1663 0.4439 0.5923\nv 0.1665 0.3979 0.5924\nv 0.1637 0.3979 0.6383\nv 0.2812 0.3984 0.6457\nv 0.284 0.3984 0.5998\nv 0.2838 0.4444 0.5997\nv 0.281 0.4444 0.6456\nv 0.281 0.4444 0.6457\nv 0.284 0.3984 0.5997\nv 0.3987 0.3989 0.6529\nv 0.4015 0.3989 0.6069\nv 0.4013 0.4449 0.6069\nv 0.3985 0.4449 0.6529\nv 0.4012 0.4449 0.6069\nv 0.3988 0.3989 0.6529\nv 0.5163 0.3996 0.6598\nv 0.519 0.3996 0.6138\nv 0.5187 0.4456 0.6138\nv 0.516 0.4456 0.6598\nv 0.5161 0.4456 0.6598\nv 0.5189 0.3996 0.6138\nv 0.6338 0.4003 0.6664\nv 0.6364 0.4003 0.6204\nv 0.6362 0.4463 0.6204\nv 0.6336 0.4463 0.6664\nv 0.6337 0.4463 0.6664\nv 0.636 0.4463 0.6204\nv 0.6363 0.4003 0.6204\nv 0.634 0.4003 0.6664\nv 0.7515 0.4011 0.6724\nv 0.7538 0.4011 0.6264\nv 0.7535 0.4471 0.6264\nv 0.7512 0.4471 0.6724\nv 0.7534 0.4471 0.6264\nv 0.7516 0.4011 0.6724\nv 0.8691 0.402 0.678\nv 0.8713 0.402 0.632\nv 0.8709 0.448 0.632\nv 0.8687 0.448 0.678\nv 0.8688 0.448 0.678\nv 0.8708 0.448 0.632\nv 0.8712 0.402 0.632\nv 0.8692 0.402 0.678\nv 0.9867 0.4031 0.683\nv 0.9887 0.4031 0.637\nv 0.9883 0.4491 0.637\nv 0.9863 0.4491 0.683\nv 0.9864 0.4491 0.683\nv 0.9881 0.4491 0.637\nv 0.9886 0.4031 0.637\nv 0.9869 0.4031 0.683\nv 1.1044 0.4043 0.6873\nv 1.1061 0.4043 0.6413\nv 1.1056 0.4503 0.6413\nv 1.1039 0.4503 0.6873\nv 1.104 0.4503 0.6873\nv 1.1055 0.4503 0.6413\nv 1.106 0.4043 0.6413\nv 1.1045 0.4043 0.6873\nv 1.222 0.4057 0.691\nv 1.2235 0.4057 0.645\nv 1.223 0.4517 0.645\nv 1.2215 0.4517 0.691\nv 1.2216 0.4517 0.691\nv 1.2228 0.4517 0.645\nv 1.2234 0.4057 0.645\nv 1.2222 0.4057 0.691\nv 1.3397 0.4072 0.6939\nv 1.3409 0.4072 0.6479\nv 1.3403 0.4532 0.6479\nv 1.3391 0.4532 0.6939\nv 1.3392 0.4532 0.6939\nv 1.3401 0.4532 0.6479\nv 1.3408 0.4072 0.6479\nv 1.3399 0.4072 0.6939\nv 1.4574 0.4089 0.6962\nv 1.4583 0.4089 0.6502\nv 1.4576 0.4549 0.6502\nv 1.4567 0.4549 0.6962\nv 1.4568 0.4549 0.6962\nv 1.4574 0.4549 0.6502\nv 1.4582 0.4089 0.6502\nv 1.4576 0.4089 0.6962\nv 1.5751 0.4108 0.6978\nv 1.5757 0.4108 0.6518\nv 1.5749 0.4568 0.6518\nv 1.5743 0.4568 0.6978\nv 1.5745 0.4568 0.6978\nv 1.5748 0.4568 0.6518\nv 1.5755 0.4108 0.6518\nv 1.5752 0.4108 0.6978\nv 1.6927 0.4128 0.6986\nv 1.693 0.4128 0.6526\nv 1.6923 0.4588 0.6526\nv 1.692 0.4588 0.6986\nv 1.692 0.4588 0.6526\nv 1.693 0.4128 0.6986\nv 1.8105 0.4151 0.6986\nv 1.8105 0.4151 0.6526\nv 1.8095 0.4611 0.6526\nv 1.8095 0.4611 0.6986\nv 1.8097 0.4611 0.6986\nv 1.8094 0.4611 0.6526\nv 1.8103 0.4151 0.6526\nv 1.8106 0.4151 0.6986\nv 1.9281 0.4175 0.6978\nv 1.9278 0.4175 0.6518\nv 1.9269 0.4635 0.6518\nv 1.9272 0.4635 0.6978\nv 1.9273 0.4635 0.6978\nv 1.9267 0.4635 0.6518\nv 1.9277 0.4175 0.6518\nv 1.9283 0.4175 0.6978\nv 2.0458 0.4201 0.6961\nv 2.0452 0.4201 0.6501\nv 2.0442 0.4661 0.6501\nv 2.0448 0.4661 0.6961\nv 2.045 0.4661 0.6961\nv 2.0439 0.4661 0.6501\nv 2.045 0.4201 0.6501\nv 2.0461 0.4201 0.6961\nv 2.1636 0.423 0.6934\nv 2.1625 0.423 0.6474\nv 2.1614 0.469 0.6474\nv 2.1625 0.469 0.6934\nv 2.1627 0.469 0.6934\nv 2.1611 0.469 0.6474\nv 2.1623 0.423 0.6474\nv 2.1639 0.423 0.6934\nv 2.2814 0.4262 0.6894\nv 2.2798 0.4262 0.6434\nv 2.2786 0.4722 0.6434\nv 2.2802 0.4722 0.6894\nv 2.2804 0.4722 0.6894\nv 2.2783 0.4722 0.6435\nv 2.2796 0.4262 0.6434\nv 2.2817 0.4262 0.6893\nv 2.3992 0.4296 0.684\nv 2.3971 0.4296 0.6381\nv 2.3958 0.4756 0.6382\nv 2.3979 0.4756 0.6841\nv 2.3981 0.4756 0.6841\nv 2.3954 0.4756 0.6382\nv 2.3969 0.4296 0.6381\nv 2.3996 0.4296 0.684\nv 2.5171 0.4334 0.6771\nv 2.5144 0.4334 0.6312\nv 2.5129 0.4794 0.6313\nv 2.5156 0.4794 0.6772\nv 2.5159 0.4794 0.6772\nv 2.5125 0.4794 0.6313\nv 2.5141 0.4334 0.6312\nv 2.5175 0.4334 0.6771\nv 2.635 0.4375 0.6685\nv 2.6316 0.4375 0.6226\nv 2.63 0.4835 0.6227\nv 2.6334 0.4835 0.6686\nv 2.6337 0.4835 0.6686\nv 2.6296 0.4835 0.6228\nv 2.6313 0.4375 0.6226\nv 2.6354 0.4375 0.6684\nv 2.7529 0.442 0.6578\nv 2.7488 0.442 0.612\nv 2.7471 0.488 0.6122\nv 2.7512 0.488 0.658\nv 2.7515 0.488 0.658\nv 2.7466 0.488 0.6122\nv 2.7485 0.442 0.612\nv 2.7534 0.442 0.6578\nv 2.8709 0.4469 0.6452\nv 2.866 0.4469 0.5994\nv 2.8641 0.4929 0.5996\nv 2.869 0.4929 0.6454\nv 2.8694 0.4929 0.6453\nv 2.8636 0.4929 0.5997\nv 2.8656 0.4469 0.5995\nv 2.8714 0.4469 0.6451\nv 2.9889 0.4522 0.6301\nv 2.9831 0.4522 0.5845\nv 2.9811 0.4982 0.5847\nv 2.9869 0.4982 0.6303\nv 2.9873 0.4982 0.6303\nv 2.9805 0.4982 0.5848\nv 2.9827 0.4522 0.5845\nv 2.9895 0.4522 0.63\nv 3.107 0.4579 0.6125\nv 3.1002 0.4579 0.567\nv 3.098 0.5039 0.5673\nv 3.1048 0.5039 0.6128\nv 3.1052 0.5039 0.6128\nv 3.0974 0.5039 0.5674\nv 3.0998 0.4579 0.567\nv 3.1076 0.4579 0.6124\nv 3.2251 0.464 0.5922\nv 3.2173 0.464 0.5468\nv 3.2149 0.51 0.5472\nv 3.2227 0.51 0.5926\nv 3.2233 0.51 0.5925\nv 3.2143 0.51 0.5474\nv 3.2167 0.464 0.5469\nv 3.2257 0.464 0.592\nv 3.3432 0.4703 0.5687\nv 3.3342 0.4703 0.5236\nv 3.3318 0.5163 0.5241\nv 3.3408 0.5163 0.5692\nv 3.3413 0.5163 0.5691\nv 3.3312 0.5163 0.5242\nv 3.3337 0.4703 0.5237\nv 3.3438 0.4703 0.5686\nv 3.4613 0.477 0.5422\nv 3.4512 0.477 0.4973\nv 3.4487 0.523 0.4978\nv 3.4588 0.523 0.5427\nv 3.4594 0.523 0.5426\nv 3.448 0.523 0.498\nv 3.4506 0.477 0.4974\nv 3.462 0.477 0.542\nv 3.5795 0.484 0.5121\nv 3.5681 0.484 0.4675\nv 3.5655 0.53 0.4681\nv 3.5769 0.53 0.5127\nv 3.5776 0.53 0.5126\nv 3.5648 0.53 0.4684\nv 3.5674 0.484 0.4676\nv 3.5802 0.484 0.5118\nv 3.6977 0.4913 0.4779\nv 3.6849 0.4913 0.4337\nv 3.6823 0.5373 0.4345\nv 3.6951 0.5373 0.4787\nv 3.6958 0.5373 0.4785\nv 3.6815 0.5373 0.4348\nv 3.6842 0.4913 0.4339\nv 3.6985 0.4913 0.4776\nv 3.816 0.4989 0.4393\nv 3.8017 0.4989 0.3956\nv 3.799 0.5449 0.3965\nv 3.8133 0.5449 0.4402\nv 3.8141 0.5449 0.44\nv 3.7982 0.5449 0.3968\nv 3.8009 0.4989 0.3958\nv 3.8168 0.4989 0.439\nv 3.9343 0.5069 0.3956\nv 3.9184 0.5069 0.3524\nv 3.9157 0.5529 0.3534\nv 3.9316 0.5529 0.3966\nv 3.9325 0.5529 0.3963\nv 3.9147 0.5529 0.3539\nv 3.9175 0.5069 0.3527\nv 3.9353 0.5069 0.3951\nv 4.0528 0.5153 0.3461\nv 4.035 0.5153 0.3037\nv 4.0322 0.5613 0.3049\nv 4.05 0.5613 0.3473\nv 4.0508 0.5612 0.347\nv 4.0314 0.5612 0.3053\nv 4.0342 0.5154 0.304\nv 4.0536 0.5154 0.3457\nv 4.1711 0.5242 0.2908\nv 4.1517 0.5242 0.2491\nv 4.1489 0.57 0.2504\nv 4.1683 0.57 0.2921\nv 4.1691 0.57 0.2918\nv 4.1481 0.57 0.2508\nv 4.1509 0.5242 0.2494\nv 4.1719 0.5242 0.2904\nv 4.2894 0.5333 0.2303\nv 4.2684 0.5333 0.1893\nv 4.2656 0.5791 0.1907\nv 4.2866 0.5791 0.2317\nv 4.2871 0.5791 0.2315\nv 4.2651 0.5791 0.1911\nv 4.2679 0.5333 0.1895\nv 4.2899 0.5333 0.2299\nv 4.4074 0.5428 0.1659\nv 4.3854 0.5428 0.1255\nv 4.3826 0.5886 0.1271\nv 4.4046 0.5886 0.1675\nv 4.4049 0.5886 0.1673\nv 4.3822 0.5886 0.1273\nv 4.3851 0.5428 0.1257\nv 4.4078 0.5428 0.1657\nv 4.5253 0.5524 0.0991\nv 4.5026 0.5524 0.0591\nv 4.4997 0.5982 0.0607\nv 4.5224 0.5982 0.1007\nv 4.5226 0.5982 0.1006\nv 4.4996 0.5982 0.0608\nv 4.5024 0.5524 0.0592\nv 4.5254 0.5524 0.099\nv 4.6429 0.5621 0.0311\nv 4.6199 0.5621 -0.0087\nv 4.6171 0.6079 -0.0071\nv 4.6401 0.6079 0.0327\nv 0 0.035 0.4085\nv 0.1085 0.0311 0.4159\nv 0.1085 0.0311 -0.4159\nv 0 0.035 -0.4085\nv 0.217 0.0272 0.4232\nv 0.217 0.0272 -0.4232\nv 0.3255 0.0235 0.4304\nv 0.3255 0.0235 -0.4304\nv 0.434 0.0198 0.4373\nv 0.434 0.0198 -0.4373\nv 0.5425 0.0164 0.4438\nv 0.5425 0.0164 -0.4438\nv 0.651 0.0133 0.45\nv 0.651 0.0133 -0.45\nv 0.7595 0.0105 0.4557\nv 0.7595 0.0105 -0.4557\nv 0.868 0.008 0.4607\nv 0.868 0.008 -0.4607\nv 0.9765 0.0059 0.4651\nv 0.9765 0.0059 -0.4651\nv 1.085 0.0042 0.4689\nv 1.085 0.0042 -0.4689\nv 1.1935 0.0029 0.4719\nv 1.1935 0.0029 -0.4719\nv 1.302 0.0019 0.4742\nv 1.302 0.0019 -0.4742\nv 1.4105 0.0011 0.4758\nv 1.4105 0.0011 -0.4758\nv 1.519 0.0006 0.4766\nv 1.519 0.0006 -0.4766\nv 1.6275 0.0002 0.4767\nv 1.6275 0.0002 -0.4767\nv 1.736 0 0.476\nv 1.736 0 -0.476\nv 1.8445 0 0.4746\nv 1.8445 0 -0.4746\nv 1.953 0.0001 0.4723\nv 1.953 0.0001 -0.4723\nv 2.0615 0.0003 0.4691\nv 2.0615 0.0003 -0.4691\nv 2.17 0.0008 0.4647\nv 2.17 0.0008 -0.4647\nv 2.2785 0.0015 0.4589\nv 2.2785 0.0015 -0.4589\nv 2.387 0.0026 0.4517\nv 2.387 0.0026 -0.4517\nv 2.4955 0.0041 0.4429\nv 2.4955 0.0041 -0.4429\nv 2.604 0.006 0.4323\nv 2.604 0.006 -0.4323\nv 2.7125 0.0084 0.4196\nv 2.7125 0.0084 -0.4196\nv 2.821 0.0114 0.4051\nv 2.821 0.0114 -0.4051\nv 2.9295 0.015 0.3886\nv 2.9295 0.015 -0.3886\nv 3.038 0.0193 0.3702\nv 3.038 0.0193 -0.3702\nv 3.1465 0.0243 0.3499\nv 3.1465 0.0243 -0.3499\nv 3.255 0.03 0.3277\nv 3.255 0.03 -0.3277\nv 3.3635 0.0366 0.3037\nv 3.3635 0.0366 -0.3037\nv 3.472 0.044 0.2777\nv 3.472 0.044 -0.2777\nv 3.5805 0.0525 0.2497\nv 3.5805 0.0525 -0.2497\nv 3.689 0.062 0.2195\nv 3.689 0.062 -0.2195\nv 3.7975 0.0727 0.1872\nv 3.7975 0.0727 -0.1872\nv 3.906 0.0846 0.1527\nv 3.906 0.0846 -0.1527\nv 4.0145 0.0975 0.1162\nv 4.0145 0.0975 -0.1162\nv 4.123 0.1113 0.0783\nv 4.123 0.1113 -0.0783\nv 4.2315 0.1255 0.0393\nv 4.2315 0.1255 -0.0393\nv 0.02 0.02 0.4889\nv 0.02 0.02 -0.4889\nv 0.02 0.309 -0.5556\nv 0.02 0.309 0.5556\nv 0.6 0.02 0.5225\nv 0.6 0.02 -0.5225\nv 0.6 0.309 -0.5937\nv 0.6 0.309 0.5937\nv 1.6 0.02 0.5298\nv 1.6 0.02 -0.5298\nv 1.6 0.259 -0.602\nv 1.6 0.259 0.602\nv 1.9 0.02 0.5271\nv 1.9 0.02 -0.5271\nv 1.9 0.259 -0.599\nv 1.9 0.259 0.599\nv 2.85 0.02 0.4638\nv 2.85 0.02 -0.4638\nv 2.85 0.259 -0.527\nv 2.85 0.259 0.527\nv 3.15 0.02 0.4162\nv 3.15 0.02 -0.4162\nv 3.15 0.259 -0.473\nv 3.15 0.259 0.473\nv 3.7 0.0631 0.2278\nv 3.7 0.0631 -0.2278\nv 1 0.447 -0.695\nv 1.28 0.447 -0.695\nv 1.28 0.447 -1.075\nv 1 0.447 -1.075\nv 1 0.202 -1.075\nv 1.28 0.202 -1.075\nv 1 0.202 -0.695\nv 1.28 0.202 -0.695\nv 1.295 0.447 -0.695\nv 1.575 0.447 -0.695\nv 1.575 0.447 -1.075\nv 1.295 0.447 -1.075\nv 1.295 0.202 -1.075\nv 1.575 0.202 -1.075\nv 1.295 0.202 -0.695\nv 1.575 0.202 -0.695\nv 1 0.447 0.695\nv 1.28 0.447 0.695\nv 1.28 0.447 1.075\nv 1 0.447 1.075\nv 1 0.202 1.075\nv 1.28 0.202 1.075\nv 1 0.202 0.695\nv 1.28 0.202 0.695\nv 1.295 0.447 0.695\nv 1.575 0.447 0.695\nv 1.575 0.447 1.075\nv 1.295 0.447 1.075\nv 1.295 0.202 1.075\nv 1.575 0.202 1.075\nv 1.295 0.202 0.695\nv 1.575 0.202 0.695\nv 2.38 0.447 -0.682\nv 2.66 0.447 -0.682\nv 2.66 0.447 -1.062\nv 2.38 0.447 -1.062\nv 2.38 0.202 -1.062\nv 2.66 0.202 -1.062\nv 2.38 0.202 -0.682\nv 2.66 0.202 -0.682\nv 2.675 0.447 -0.682\nv 2.955 0.447 -0.682\nv 2.955 0.447 -1.062\nv 2.675 0.447 -1.062\nv 2.675 0.202 -1.062\nv 2.955 0.202 -1.062\nv 2.675 0.202 -0.682\nv 2.955 0.202 -0.682\nv 2.38 0.447 0.682\nv 2.66 0.447 0.682\nv 2.66 0.447 1.062\nv 2.38 0.447 1.062\nv 2.38 0.202 1.062\nv 2.66 0.202 1.062\nv 2.38 0.202 0.682\nv 2.66 0.202 0.682\nv 2.675 0.447 0.682\nv 2.955 0.447 0.682\nv 2.955 0.447 1.062\nv 2.675 0.447 1.062\nv 2.675 0.202 1.062\nv 2.955 0.202 1.062\nv 2.675 0.202 0.682\nv 2.955 0.202 0.682\nv -0.27 0.43 0.095\nv -0.27 0.43 -0.095\nv -0.27 0.69 -0.095\nv -0.27 0.69 0.095\nv -0.06 0.43 0.095\nv -0.06 0.43 -0.095\nv -0.06 0.69 -0.095\nv -0.06 0.69 0.095\nv -0.215 0.152 0.04\nv -0.215 0.152 -0.04\nv -0.215 0.43 -0.04\nv -0.215 0.43 0.04\nv -0.13 0.152 0.04\nv -0.13 0.152 -0.04\nv -0.13 0.43 -0.04\nv -0.13 0.43 0.04\nv 0.114 0.4291 -0.6147\nv 0.146 0.4291 -0.6147\nv 0.146 0.4124 -0.5874\nv 0.114 0.4124 -0.5874\nv 0.114 1.4017 0.0137\nv 0.146 1.4017 0.0137\nv 0.146 1.4183 -0.0137\nv 0.114 1.4183 -0.0137\nv 0.146 0.4291 0.6147\nv 0.114 0.4291 0.6147\nv 0.114 0.4124 0.5874\nv 0.146 0.4124 0.5874\nv 0.146 1.4017 -0.0137\nv 0.114 1.4017 -0.0137\nv 0.114 1.4183 0.0137\nv 0.146 1.4183 0.0137\nv 3.164 0.4933 -0.5782\nv 3.196 0.4933 -0.5782\nv 3.196 0.4766 -0.5509\nv 3.164 0.4766 -0.5509\nv 3.164 1.4017 0.0137\nv 3.196 1.4017 0.0137\nv 3.196 1.4183 -0.0137\nv 3.164 1.4183 -0.0137\nv 3.196 0.4933 0.5782\nv 3.164 0.4933 0.5782\nv 3.164 0.4766 0.5509\nv 3.196 0.4766 0.5509\nv 3.196 1.4017 -0.0137\nv 3.164 1.4017 -0.0137\nv 3.164 1.4183 0.0137\nv 3.196 1.4183 0.0137\nv 0.06 1.435 0.03\nv 0.06 1.435 -0.03\nv 0.06 1.375 -0.03\nv 0.06 1.375 0.03\nv 3.26 1.375 0.03\nv 3.26 1.375 -0.03\nv 3.26 1.435 -0.03\nv 3.26 1.435 0.03\nv 0.02 1 0.76\nv 0.685 1 0.76\nv 0.6774 1.1692 0.608\nv 0.02 1.1692 0.608\nv 0.6698 1.3008 0.456\nv 0.02 1.3008 0.456\nv 0.6622 1.3948 0.304\nv 0.02 1.3948 0.304\nv 0.6546 1.4512 0.152\nv 0.02 1.4512 0.152\nv 0.647 1.47 0\nv 0.02 1.47 0\nv 0.6394 1.4512 -0.152\nv 0.02 1.4512 -0.152\nv 0.6318 1.3948 -0.304\nv 0.02 1.3948 -0.304\nv 0.6242 1.3008 -0.456\nv 0.02 1.3008 -0.456\nv 0.6166 1.1692 -0.608\nv 0.02 1.1692 -0.608\nv 0.609 1 -0.76\nv 0.02 1 -0.76\nv 1.35 1 0.76\nv 2.015 1 0.76\nv 1.9922 1.1692 0.608\nv 1.3348 1.1692 0.608\nv 1.9694 1.3008 0.456\nv 1.3196 1.3008 0.456\nv 1.9466 1.3948 0.304\nv 1.3044 1.3948 0.304\nv 1.9238 1.4512 0.152\nv 1.2892 1.4512 0.152\nv 1.901 1.47 0\nv 1.274 1.47 0\nv 1.8782 1.4512 -0.152\nv 1.2588 1.4512 -0.152\nv 1.8554 1.3948 -0.304\nv 1.2436 1.3948 -0.304\nv 1.8326 1.3008 -0.456\nv 1.2284 1.3008 -0.456\nv 1.8098 1.1692 -0.608\nv 1.2132 1.1692 -0.608\nv 1.787 1 -0.76\nv 1.198 1 -0.76\nv 2.715 1 0.76\nv 3.52 1 0.76\nv 3.48 1.1692 0.608\nv 2.6842 1.1692 0.608\nv 3.44 1.3008 0.456\nv 2.6534 1.3008 0.456\nv 3.4 1.3948 0.304\nv 2.6226 1.3948 0.304\nv 3.36 1.4512 0.152\nv 2.5918 1.4512 0.152\nv 3.32 1.47 0\nv 2.561 1.47 0\nv 3.28 1.4512 -0.152\nv 2.5302 1.4512 -0.152\nv 3.24 1.3948 -0.304\nv 2.4994 1.3948 -0.304\nv 3.2 1.3008 -0.456\nv 2.4686 1.3008 -0.456\nv 3.16 1.1692 -0.608\nv 2.4378 1.1692 -0.608\nv 3.12 1 -0.76\nv 2.407 1 -0.76\nv 0.032 1.008 0.7689\nv 0.008 1.008 0.7689\nv 0.008 0.992 0.7511\nv 0.032 0.992 0.7511\nv 0.032 1.1612 0.5991\nv 0.008 1.1612 0.5991\nv 0.008 1.1772 0.6169\nv 0.032 1.1772 0.6169\nv 0.032 1.1783 0.6159\nv 0.008 1.1783 0.6159\nv 0.008 1.1601 0.6001\nv 0.032 1.1601 0.6001\nv 0.032 1.2917 0.4481\nv 0.008 1.2917 0.4481\nv 0.008 1.3099 0.4639\nv 0.032 1.3099 0.4639\nv 0.032 1.311 0.4623\nv 0.008 1.311 0.4623\nv 0.008 1.2906 0.4497\nv 0.032 1.2906 0.4497\nv 0.032 1.3846 0.2977\nv 0.008 1.3846 0.2977\nv 0.008 1.405 0.3103\nv 0.032 1.405 0.3103\nv 0.032 1.4061 0.3082\nv 0.008 1.4061 0.3082\nv 0.008 1.3835 0.2998\nv 0.032 1.3835 0.2998\nv 0.032 1.4399 0.1478\nv 0.008 1.4399 0.1478\nv 0.008 1.4625 0.1562\nv 0.032 1.4625 0.1562\nv 0.032 1.4631 0.1535\nv 0.008 1.4631 0.1535\nv 0.008 1.4393 0.1505\nv 0.032 1.4393 0.1505\nv 0.032 1.4581 -0.0015\nv 0.008 1.4581 -0.0015\nv 0.008 1.4819 0.0015\nv 0.032 1.4819 0.0015\nv 0.032 1.4819 -0.0015\nv 0.008 1.4819 -0.0015\nv 0.008 1.4581 0.0015\nv 0.032 1.4581 0.0015\nv 0.032 1.4393 -0.1505\nv 0.008 1.4393 -0.1505\nv 0.008 1.4631 -0.1535\nv 0.032 1.4631 -0.1535\nv 0.032 1.4625 -0.1562\nv 0.008 1.4625 -0.1562\nv 0.008 1.4399 -0.1478\nv 0.032 1.4399 -0.1478\nv 0.032 1.3835 -0.2998\nv 0.008 1.3835 -0.2998\nv 0.008 1.4061 -0.3082\nv 0.032 1.4061 -0.3082\nv 0.032 1.405 -0.3103\nv 0.008 1.405 -0.3103\nv 0.008 1.3846 -0.2977\nv 0.032 1.3846 -0.2977\nv 0.032 1.2906 -0.4497\nv 0.008 1.2906 -0.4497\nv 0.008 1.311 -0.4623\nv 0.032 1.311 -0.4623\nv 0.032 1.3099 -0.4639\nv 0.008 1.3099 -0.4639\nv 0.008 1.2917 -0.4481\nv 0.032 1.2917 -0.4481\nv 0.032 1.1601 -0.6001\nv 0.008 1.1601 -0.6001\nv 0.008 1.1783 -0.6159\nv 0.032 1.1783 -0.6159\nv 0.032 1.1772 -0.6169\nv 0.008 1.1772 -0.6169\nv 0.008 1.1612 -0.5991\nv 0.032 1.1612 -0.5991\nv 0.032 0.992 -0.7511\nv 0.008 0.992 -0.7511\nv 0.008 1.008 -0.7689\nv 0.032 1.008 -0.7689\nv 0.6974 1.008 0.7683\nv 0.6735 1.008 0.7695\nv 0.6726 0.992 0.7517\nv 0.6965 0.992 0.7505\nv 0.6889 1.1612 0.5985\nv 0.665 1.1612 0.5997\nv 0.6659 1.1772 0.6175\nv 0.6898 1.1772 0.6163\nv 0.6898 1.1783 0.6152\nv 0.6658 1.1783 0.6164\nv 0.665 1.1601 0.6008\nv 0.689 1.1601 0.5996\nv 0.6814 1.2917 0.4476\nv 0.6574 1.2917 0.4488\nv 0.6582 1.3099 0.4644\nv 0.6822 1.3099 0.4632\nv 0.6821 1.311 0.4617\nv 0.6581 1.311 0.4629\nv 0.6575 1.2906 0.4503\nv 0.6815 1.2906 0.4491\nv 0.6739 1.3846 0.2971\nv 0.6499 1.3846 0.2983\nv 0.6505 1.405 0.3109\nv 0.6745 1.405 0.3097\nv 0.6744 1.4061 0.3076\nv 0.6504 1.4061 0.3088\nv 0.65 1.3835 0.3004\nv 0.674 1.3835 0.2992\nv 0.6664 1.4399 0.1472\nv 0.6424 1.4399 0.1484\nv 0.6428 1.4625 0.1568\nv 0.6668 1.4625 0.1556\nv 0.6667 1.4631 0.1529\nv 0.6427 1.4631 0.1541\nv 0.6425 1.4393 0.1511\nv 0.6665 1.4393 0.1499\nv 0.6589 1.4581 -0.0021\nv 0.6349 1.4581 -0.0009\nv 0.6351 1.4819 0.0021\nv 0.6591 1.4819 0.0009\nv 0.6589 1.4819 -0.0021\nv 0.6349 1.4819 -0.0009\nv 0.6351 1.4581 0.0021\nv 0.6591 1.4581 0.0009\nv 0.6515 1.4393 -0.1511\nv 0.6275 1.4393 -0.1499\nv 0.6273 1.4631 -0.1529\nv 0.6513 1.4631 -0.1541\nv 0.6512 1.4625 -0.1568\nv 0.6272 1.4625 -0.1556\nv 0.6276 1.4399 -0.1472\nv 0.6516 1.4399 -0.1484\nv 0.644 1.3835 -0.3004\nv 0.62 1.3835 -0.2992\nv 0.6196 1.4061 -0.3076\nv 0.6436 1.4061 -0.3088\nv 0.6435 1.405 -0.3109\nv 0.6195 1.405 -0.3097\nv 0.6201 1.3846 -0.2971\nv 0.6441 1.3846 -0.2983\nv 0.6365 1.2906 -0.4503\nv 0.6125 1.2906 -0.4491\nv 0.6119 1.311 -0.4617\nv 0.6359 1.311 -0.4629\nv 0.6358 1.3099 -0.4644\nv 0.6118 1.3099 -0.4632\nv 0.6126 1.2917 -0.4476\nv 0.6366 1.2917 -0.4488\nv 0.629 1.1601 -0.6008\nv 0.605 1.1601 -0.5996\nv 0.6042 1.1783 -0.6152\nv 0.6282 1.1783 -0.6164\nv 0.6281 1.1772 -0.6175\nv 0.6042 1.1772 -0.6163\nv 0.6051 1.1612 -0.5985\nv 0.629 1.1612 -0.5997\nv 0.6214 0.992 -0.7517\nv 0.5975 0.992 -0.7505\nv 0.5966 1.008 -0.7683\nv 0.6205 1.008 -0.7695\nv 1.3628 1.008 0.7677\nv 1.3389 1.008 0.7701\nv 1.3372 0.992 0.7523\nv 1.3611 0.992 0.7499\nv 1.3459 1.1612 0.5979\nv 1.322 1.1612 0.6003\nv 1.3237 1.1772 0.6181\nv 1.3476 1.1772 0.6157\nv 1.3475 1.1783 0.6146\nv 1.3236 1.1783 0.617\nv 1.3221 1.1601 0.6014\nv 1.346 1.1601 0.599\nv 1.3308 1.2917 0.447\nv 1.3069 1.2917 0.4494\nv 1.3084 1.3099 0.465\nv 1.3323 1.3099 0.4626\nv 1.3322 1.311 0.4611\nv 1.3083 1.311 0.4635\nv 1.307 1.2906 0.4509\nv 1.3309 1.2906 0.4485\nv 1.3157 1.3846 0.2965\nv 1.2918 1.3846 0.2989\nv 1.2931 1.405 0.3115\nv 1.317 1.405 0.3091\nv 1.3168 1.4061 0.3069\nv 1.2929 1.4061 0.3093\nv 1.292 1.3835 0.3011\nv 1.3159 1.3835 0.2987\nv 1.3007 1.4399 0.1467\nv 1.2768 1.4399 0.1491\nv 1.2777 1.4625 0.1573\nv 1.3016 1.4625 0.1549\nv 1.3013 1.4631 0.1523\nv 1.2774 1.4631 0.1547\nv 1.2771 1.4393 0.1517\nv 1.301 1.4393 0.1493\nv 1.2858 1.4581 -0.0027\nv 1.2619 1.4581 -0.0003\nv 1.2622 1.4819 0.0027\nv 1.2861 1.4819 0.0003\nv 1.2858 1.4819 -0.0027\nv 1.2619 1.4819 -0.0003\nv 1.2622 1.4581 0.0027\nv 1.2861 1.4581 0.0003\nv 1.2709 1.4393 -0.1517\nv 1.247 1.4393 -0.1493\nv 1.2467 1.4631 -0.1523\nv 1.2706 1.4631 -0.1547\nv 1.2703 1.4625 -0.1573\nv 1.2464 1.4625 -0.1549\nv 1.2473 1.4399 -0.1467\nv 1.2712 1.4399 -0.1491\nv 1.256 1.3835 -0.3011\nv 1.2321 1.3835 -0.2987\nv 1.2312 1.4061 -0.3069\nv 1.2551 1.4061 -0.3093\nv 1.2549 1.405 -0.3115\nv 1.231 1.405 -0.3091\nv 1.2323 1.3846 -0.2965\nv 1.2562 1.3846 -0.2989\nv 1.241 1.2906 -0.4509\nv 1.2171 1.2906 -0.4485\nv 1.2158 1.311 -0.4611\nv 1.2397 1.311 -0.4635\nv 1.2396 1.3099 -0.465\nv 1.2157 1.3099 -0.4626\nv 1.2172 1.2917 -0.447\nv 1.2411 1.2917 -0.4494\nv 1.2259 1.1601 -0.6014\nv 1.202 1.1601 -0.599\nv 1.2005 1.1783 -0.6146\nv 1.2244 1.1783 -0.617\nv 1.2243 1.1772 -0.6181\nv 1.2004 1.1772 -0.6157\nv 1.2021 1.1612 -0.5979\nv 1.226 1.1612 -0.6003\nv 1.2108 0.992 -0.7523\nv 1.1869 0.992 -0.7499\nv 1.1852 1.008 -0.7677\nv 1.2091 1.008 -0.7701\nv 2.0282 1.0081 0.767\nv 2.0045 1.0081 0.7706\nv 2.0018 0.9919 0.753\nv 2.0255 0.9919 0.7494\nv 2.0027 1.1611 0.5974\nv 1.979 1.1611 0.601\nv 1.9817 1.1773 0.6186\nv 2.0054 1.1773 0.615\nv 2.0052 1.1783 0.6139\nv 1.9815 1.1783 0.6175\nv 1.9792 1.1601 0.6021\nv 2.0029 1.1601 0.5985\nv 1.9801 1.2917 0.4465\nv 1.9564 1.2917 0.4501\nv 1.9587 1.3099 0.4655\nv 1.9824 1.3099 0.4619\nv 1.9822 1.311 0.4604\nv 1.9585 1.311 0.464\nv 1.9566 1.2906 0.4516\nv 1.9803 1.2906 0.448\nv 1.9575 1.3846 0.296\nv 1.9338 1.3846 0.2996\nv 1.9357 1.405 0.312\nv 1.9594 1.405 0.3084\nv 1.9591 1.4061 0.3063\nv 1.9353 1.4061 0.3099\nv 1.9341 1.3835 0.3017\nv 1.9579 1.3835 0.2981\nv 1.9351 1.4399 0.1461\nv 1.9113 1.4399 0.1497\nv 1.9125 1.4625 0.1579\nv 1.9363 1.4625 0.1543\nv 1.9359 1.4631 0.1517\nv 1.9121 1.4631 0.1552\nv 1.9117 1.4393 0.1523\nv 1.9355 1.4393 0.1488\nv 1.9127 1.4581 -0.0032\nv 1.8889 1.4581 0.0003\nv 1.8893 1.4819 0.0032\nv 1.9131 1.4819 -0.0003\nv 1.9127 1.4819 -0.0032\nv 1.8889 1.4819 0.0003\nv 1.8893 1.4581 0.0032\nv 1.9131 1.4581 -0.0003\nv 1.8903 1.4393 -0.1523\nv 1.8665 1.4393 -0.1488\nv 1.8661 1.4631 -0.1517\nv 1.8899 1.4631 -0.1552\nv 1.8895 1.4625 -0.1579\nv 1.8657 1.4625 -0.1543\nv 1.8669 1.4399 -0.1461\nv 1.8907 1.4399 -0.1497\nv 1.8679 1.3835 -0.3017\nv 1.8441 1.3835 -0.2981\nv 1.8429 1.4061 -0.3063\nv 1.8667 1.4061 -0.3099\nv 1.8663 1.405 -0.312\nv 1.8426 1.405 -0.3084\nv 1.8445 1.3846 -0.296\nv 1.8682 1.3846 -0.2996\nv 1.8454 1.2906 -0.4516\nv 1.8217 1.2906 -0.448\nv 1.8198 1.311 -0.4604\nv 1.8435 1.311 -0.464\nv 1.8433 1.3099 -0.4655\nv 1.8196 1.3099 -0.4619\nv 1.8219 1.2917 -0.4465\nv 1.8456 1.2917 -0.4501\nv 1.8228 1.1601 -0.6021\nv 1.7991 1.1601 -0.5985\nv 1.7968 1.1783 -0.6139\nv 1.8205 1.1783 -0.6175\nv 1.8203 1.1773 -0.6186\nv 1.7966 1.1773 -0.615\nv 1.7993 1.1611 -0.5974\nv 1.823 1.1611 -0.601\nv 1.8002 0.9919 -0.753\nv 1.7765 0.9919 -0.7494\nv 1.7738 1.0081 -0.767\nv 1.7975 1.0081 -0.7706\nv 2.7285 1.0081 0.7663\nv 2.705 1.0081 0.7711\nv 2.7015 0.9919 0.7537\nv 2.725 0.9919 0.7489\nv 2.6942 1.1611 0.5969\nv 2.6707 1.1611 0.6017\nv 2.6742 1.1773 0.6191\nv 2.6977 1.1773 0.6143\nv 2.6975 1.1783 0.6132\nv 2.674 1.1783 0.618\nv 2.6709 1.1601 0.6028\nv 2.6944 1.1601 0.598\nv 2.6636 1.2917 0.446\nv 2.6401 1.2917 0.4508\nv 2.6432 1.3099 0.466\nv 2.6667 1.3099 0.4612\nv 2.6664 1.3111 0.4597\nv 2.6429 1.3111 0.4645\nv 2.6404 1.2905 0.4523\nv 2.6639 1.2905 0.4475\nv 2.6331 1.3845 0.2955\nv 2.6096 1.3845 0.3003\nv 2.6121 1.4051 0.3125\nv 2.6356 1.4051 0.3077\nv 2.6352 1.4061 0.3056\nv 2.6117 1.4061 0.3104\nv 2.61 1.3835 0.3024\nv 2.6335 1.3835 0.2976\nv 2.6027 1.4399 0.1456\nv 2.5792 1.4399 0.1504\nv 2.5809 1.4625 0.1584\nv 2.6044 1.4625 0.1536\nv 2.6038 1.4631 0.151\nv 2.5803 1.4631 0.1558\nv 2.5798 1.4393 0.153\nv 2.6033 1.4393 0.1482\nv 2.5725 1.4581 -0.0038\nv 2.549 1.4581 0.001\nv 2.5495 1.4819 0.0038\nv 2.573 1.4819 -0.001\nv 2.5725 1.4819 -0.0038\nv 2.549 1.4819 0.001\nv 2.5495 1.4581 0.0038\nv 2.573 1.4581 -0.001\nv 2.5422 1.4393 -0.153\nv 2.5187 1.4393 -0.1482\nv 2.5182 1.4631 -0.151\nv 2.5417 1.4631 -0.1558\nv 2.5411 1.4625 -0.1584\nv 2.5176 1.4625 -0.1536\nv 2.5193 1.4399 -0.1456\nv 2.5428 1.4399 -0.1504\nv 2.512 1.3835 -0.3024\nv 2.4885 1.3835 -0.2976\nv 2.4868 1.4061 -0.3056\nv 2.5103 1.4061 -0.3104\nv 2.5099 1.4051 -0.3125\nv 2.4864 1.4051 -0.3077\nv 2.4889 1.3845 -0.2955\nv 2.5124 1.3845 -0.3003\nv 2.4816 1.2905 -0.4523\nv 2.4581 1.2905 -0.4475\nv 2.4556 1.3111 -0.4597\nv 2.4791 1.3111 -0.4645\nv 2.4788 1.3099 -0.466\nv 2.4553 1.3099 -0.4612\nv 2.4584 1.2917 -0.446\nv 2.4819 1.2917 -0.4508\nv 2.4511 1.1601 -0.6028\nv 2.4276 1.1601 -0.598\nv 2.4245 1.1783 -0.6132\nv 2.448 1.1783 -0.618\nv 2.4478 1.1773 -0.6191\nv 2.4243 1.1773 -0.6143\nv 2.4278 1.1611 -0.5969\nv 2.4513 1.1611 -0.6017\nv 2.4205 0.9919 -0.7537\nv 2.397 0.9919 -0.7489\nv 2.3935 1.0081 -0.7663\nv 2.417 1.0081 -0.7711\nv 3.5338 1.0082 0.7654\nv 3.5106 1.0082 0.7716\nv 3.5062 0.9918 0.7546\nv 3.5294 0.9918 0.7484\nv 3.4894 1.161 0.5964\nv 3.4662 1.161 0.6026\nv 3.4706 1.1774 0.6196\nv 3.4938 1.1774 0.6134\nv 3.4936 1.1784 0.6124\nv 3.4704 1.1784 0.6185\nv 3.4664 1.16 0.6036\nv 3.4896 1.16 0.5975\nv 3.4496 1.2916 0.4455\nv 3.4264 1.2916 0.4516\nv 3.4304 1.31 0.4665\nv 3.4536 1.31 0.4604\nv 3.4532 1.3111 0.4589\nv 3.43 1.3111 0.465\nv 3.4268 1.2905 0.4531\nv 3.45 1.2905 0.447\nv 3.41 1.3845 0.295\nv 3.3868 1.3845 0.3011\nv 3.39 1.4051 0.313\nv 3.4132 1.4051 0.3069\nv 3.4126 1.4061 0.3049\nv 3.3894 1.4061 0.311\nv 3.3874 1.3835 0.3031\nv 3.4106 1.3835 0.297\nv 3.3706 1.4399 0.145\nv 3.3474 1.4399 0.1511\nv 3.3494 1.4625 0.159\nv 3.3726 1.4625 0.1529\nv 3.372 1.4631 0.1503\nv 3.3488 1.4631 0.1564\nv 3.348 1.4393 0.1537\nv 3.3712 1.4393 0.1476\nv 3.3312 1.4581 -0.0044\nv 3.308 1.4581 0.0017\nv 3.3088 1.4819 0.0044\nv 3.332 1.4819 -0.0017\nv 3.3312 1.4819 -0.0044\nv 3.308 1.4819 0.0017\nv 3.3088 1.4581 0.0044\nv 3.332 1.4581 -0.0017\nv 3.292 1.4393 -0.1537\nv 3.2688 1.4393 -0.1476\nv 3.268 1.4631 -0.1503\nv 3.2912 1.4631 -0.1564\nv 3.2906 1.4625 -0.159\nv 3.2674 1.4625 -0.1529\nv 3.2694 1.4399 -0.145\nv 3.2926 1.4399 -0.1511\nv 3.2526 1.3835 -0.3031\nv 3.2294 1.3835 -0.297\nv 3.2274 1.4061 -0.3049\nv 3.2506 1.4061 -0.311\nv 3.25 1.4051 -0.313\nv 3.2268 1.4051 -0.3069\nv 3.23 1.3845 -0.295\nv 3.2532 1.3845 -0.3011\nv 3.2132 1.2905 -0.4531\nv 3.19 1.2905 -0.447\nv 3.1868 1.3111 -0.4589\nv 3.21 1.3111 -0.465\nv 3.2096 1.31 -0.4665\nv 3.1864 1.31 -0.4604\nv 3.1904 1.2916 -0.4455\nv 3.2136 1.2916 -0.4516\nv 3.1736 1.16 -0.6036\nv 3.1504 1.16 -0.5975\nv 3.1464 1.1784 -0.6124\nv 3.1696 1.1784 -0.6185\nv 3.1694 1.1774 -0.6196\nv 3.1462 1.1774 -0.6134\nv 3.1506 1.161 -0.5964\nv 3.1738 1.161 -0.6026\nv 3.1338 0.9918 -0.7546\nv 3.1106 0.9918 -0.7484\nv 3.1062 1.0082 -0.7654\nv 3.1294 1.0082 -0.7716\nv 0.024 1.001 -0.7561\nv 0.024 0.999 -0.7639\nv 0.016 0.999 -0.7639\nv 0.016 1.001 -0.7561\nv 0.016 0.4213 -0.602\nv 0.016 0.4193 -0.6098\nv 0.024 0.4193 -0.6098\nv 0.024 0.4213 -0.602\nv 0.613 1.0008 -0.7561\nv 0.613 0.9992 -0.7639\nv 0.605 0.9992 -0.7639\nv 0.605 1.0008 -0.7561\nv 0.605 0.4239 -0.638\nv 0.605 0.4223 -0.6459\nv 0.613 0.4223 -0.6459\nv 0.613 0.4239 -0.638\nv 1.202 1.0006 -0.7561\nv 1.202 0.9994 -0.7639\nv 1.194 0.9994 -0.7639\nv 1.194 1.0006 -0.7561\nv 1.194 0.429 -0.6633\nv 1.194 0.4278 -0.6712\nv 1.202 0.4278 -0.6712\nv 1.202 0.429 -0.6633\nv 1.791 1.0006 -0.756\nv 1.791 0.9994 -0.764\nv 1.783 0.9994 -0.764\nv 1.783 1.0006 -0.756\nv 1.783 0.4382 -0.6716\nv 1.783 0.4371 -0.6796\nv 1.791 0.4371 -0.6796\nv 1.791 0.4382 -0.6716\nv 2.411 1.0007 -0.7561\nv 2.411 0.9993 -0.7639\nv 2.403 0.9993 -0.7639\nv 2.403 1.0007 -0.7561\nv 2.403 0.4536 -0.6566\nv 2.403 0.4522 -0.6645\nv 2.411 0.4522 -0.6645\nv 2.411 0.4536 -0.6566\nv 3.124 1.0013 -0.7562\nv 3.124 0.9987 -0.7638\nv 3.116 0.9987 -0.7638\nv 3.116 1.0013 -0.7562\nv 3.116 0.4831 -0.5831\nv 3.116 0.4805 -0.5907\nv 3.124 0.4805 -0.5907\nv 3.124 0.4831 -0.5831\nv 0.024 0.999 0.7639\nv 0.024 1.001 0.7561\nv 0.016 1.001 0.7561\nv 0.016 0.999 0.7639\nv 0.016 0.4193 0.6098\nv 0.016 0.4213 0.602\nv 0.024 0.4213 0.602\nv 0.024 0.4193 0.6098\nv 0.689 0.9992 0.7639\nv 0.689 1.0008 0.7561\nv 0.681 1.0008 0.7561\nv 0.681 0.9992 0.7639\nv 0.681 0.4229 0.6499\nv 0.681 0.4244 0.642\nv 0.689 0.4244 0.642\nv 0.689 0.4229 0.6499\nv 1.354 0.9994 0.764\nv 1.354 1.0006 0.756\nv 1.346 1.0006 0.756\nv 1.346 0.9994 0.764\nv 1.346 0.4297 0.675\nv 1.346 0.431 0.6671\nv 1.354 0.431 0.6671\nv 1.354 0.4297 0.675\nv 2.019 0.9994 0.764\nv 2.019 1.0006 0.756\nv 2.011 1.0006 0.756\nv 2.011 0.9994 0.764\nv 2.011 0.4418 0.6775\nv 2.011 0.443 0.6696\nv 2.019 0.443 0.6696\nv 2.019 0.4418 0.6775\nv 2.719 0.9991 0.7639\nv 2.719 1.0009 0.7561\nv 2.711 1.0009 0.7561\nv 2.711 0.9991 0.7639\nv 2.711 0.4628 0.6421\nv 2.711 0.4645 0.6343\nv 2.719 0.4645 0.6343\nv 2.719 0.4628 0.6421\nv 3.524 1.0018 0.7564\nv 3.516 1.0018 0.7564\nv 3.516 0.9982 0.7636\nv 3.524 0.9982 0.7636\nv 3.524 0.502 0.507\nv 3.516 0.502 0.507\nv 3.516 0.5057 0.4999\nv 3.524 0.5057 0.4999\nv 4.562 0.5668 0.0069\nv 4.5611 0.5668 -0.0071\nv 4.558 0.5532 -0.0069\nv 4.5589 0.5532 0.0071\nv 6.3989 0.1452 -0.1129\nv 6.398 0.1452 -0.1269\nv 6.4011 0.1588 -0.1271\nv 6.402 0.1588 -0.1131\nv 0.02 1.023 -0.737\nv 0.02 1.023 -0.783\nv 0.02 0.977 -0.783\nv 0.02 0.977 -0.737\nv 0.609 0.977 -0.737\nv 0.609 0.977 -0.783\nv 0.609 1.023 -0.783\nv 0.609 1.023 -0.737\nv 1.198 0.977 -0.737\nv 1.198 0.977 -0.783\nv 1.198 1.023 -0.783\nv 1.198 1.023 -0.737\nv 1.787 0.977 -0.737\nv 1.787 0.977 -0.783\nv 1.787 1.023 -0.783\nv 1.787 1.023 -0.737\nv 2.407 0.977 -0.737\nv 2.407 0.977 -0.783\nv 2.407 1.023 -0.783\nv 2.407 1.023 -0.737\nv 3.12 0.977 -0.737\nv 3.12 0.977 -0.783\nv 3.12 1.023 -0.783\nv 3.12 1.023 -0.737\nv 0.02 1.023 0.783\nv 0.02 1.023 0.737\nv 0.02 0.977 0.737\nv 0.02 0.977 0.783\nv 0.685 0.977 0.783\nv 0.685 0.977 0.737\nv 0.685 1.023 0.737\nv 0.685 1.023 0.783\nv 1.35 0.977 0.783\nv 1.35 0.977 0.737\nv 1.35 1.023 0.737\nv 1.35 1.023 0.783\nv 2.015 0.977 0.783\nv 2.015 0.977 0.737\nv 2.015 1.023 0.737\nv 2.015 1.023 0.783\nv 2.715 0.977 0.783\nv 2.715 0.977 0.737\nv 2.715 1.023 0.737\nv 2.715 1.023 0.783\nv 3.52 0.977 0.783\nv 3.52 0.977 0.737\nv 3.52 1.023 0.737\nv 3.52 1.023 0.783\nv 0.33 1 -0.76\nv 0.33 0.4216 -0.6256\nv 0.02 0.4203 -0.6059\nv 0.64 1 -0.76\nv 0.64 0.4233 -0.6437\nv 0.95 1 -0.76\nv 0.95 0.4257 -0.6584\nv 1.26 1 -0.76\nv 1.26 0.4292 -0.6689\nv 1.57 1 -0.76\nv 1.57 0.4337 -0.6747\nv 1.88 1 -0.76\nv 1.88 0.4395 -0.6751\nv 2.19 1 -0.76\nv 2.19 0.4467 -0.6695\nv 2.5 1 -0.76\nv 2.5 0.4559 -0.6551\nv 2.81 1 -0.76\nv 2.81 0.4675 -0.6286\nv 3.12 0.4818 -0.5869\nv 3.265 0.4894 -0.5608\nv 3.41 0.4974 -0.5301\nv 3.555 0.506 -0.4946\nv 3.7 0.5149 -0.4529\nv 0.33 1 0.76\nv 0.33 0.4216 0.6256\nv 0.02 0.4203 0.6059\nv 0.64 1 0.76\nv 0.64 0.4233 0.6437\nv 0.95 1 0.76\nv 0.95 0.4257 0.6584\nv 1.26 1 0.76\nv 1.26 0.4292 0.6689\nv 1.57 1 0.76\nv 1.57 0.4337 0.6747\nv 1.88 1 0.76\nv 1.88 0.4395 0.6751\nv 2.19 1 0.76\nv 2.19 0.4467 0.6695\nv 2.5 1 0.76\nv 2.5 0.4559 0.6551\nv 2.81 1 0.76\nv 2.81 0.4675 0.6286\nv 3.12 1 0.76\nv 3.12 0.4818 0.5869\nv 3.265 0.4894 0.5608\nv 3.41 0.4974 0.5301\nv 3.555 0.506 0.4946\nv 3.7 0.5149 0.4529\nv 0.02 0.4203 0.4847\nv 3.16 1.1692 0.608\nv 3.7 0.5149 0.3624\nv 0.02 0.4203 0.3635\nv 3.2 1.3008 0.456\nv 3.7 0.5149 0.2718\nv 0.02 0.4203 0.2424\nv 3.24 1.3948 0.304\nv 3.7 0.5149 0.1812\nv 0.02 0.4203 0.1212\nv 3.28 1.4512 0.152\nv 3.7 0.5149 0.0906\nv 0.02 0.4203 0\nv 3.7 0.5149 0\nv 0.02 0.4203 -0.1212\nv 3.7 0.5149 -0.0906\nv 0.02 0.4203 -0.2424\nv 3.7 0.5149 -0.1812\nv 0.02 0.4203 -0.3635\nv 3.7 0.5149 -0.2718\nv 0.02 0.4203 -0.4847\nv 3.7 0.5149 -0.3624\no trup\nusemtl trup\nf 1 2 3 4\nf 5 6 2 1\nf 2 7 8 3\nf 6 9 7 2\nf 7 10 11 8\nf 9 12 10 7\nf 10 13 14 11\nf 12 15 13 10\nf 13 16 17 14\nf 15 18 16 13\nf 16 19 20 17\nf 18 21 19 16\nf 19 22 23 20\nf 21 24 22 19\nf 22 25 26 23\nf 24 27 25 22\nf 25 28 29 26\nf 27 30 28 25\nf 28 31 32 29\nf 30 33 31 28\nf 31 34 35 32\nf 33 36 34 31\nf 34 37 38 35\nf 36 39 37 34\nf 37 40 41 38\nf 39 42 40 37\nf 40 43 44 41\nf 42 45 43 40\nf 43 46 47 44\nf 45 48 46 43\nf 46 49 50 47\nf 48 51 49 46\nf 49 52 53 50\nf 51 54 52 49\nf 52 55 56 53\nf 54 57 55 52\nf 55 58 59 56\nf 57 60 58 55\nf 58 61 62 59\nf 60 63 61 58\nf 61 64 65 62\nf 63 66 64 61\nf 64 67 68 65\nf 66 69 67 64\nf 67 70 71 68\nf 69 72 70 67\nf 70 73 74 71\nf 72 75 73 70\nf 73 76 77 74\nf 75 78 76 73\nf 76 79 80 77\nf 78 81 79 76\nf 79 82 83 80\nf 81 84 82 79\nf 82 85 86 83\nf 84 87 85 82\nf 85 88 89 86\nf 87 90 88 85\nf 88 91 92 89\nf 90 93 91 88\nf 91 94 95 92\nf 93 96 94 91\nf 94 97 98 95\nf 96 99 97 94\nf 97 100 101 98\nf 99 102 100 97\nf 100 103 104 101\nf 102 105 103 100\nf 103 106 107 104\nf 105 108 106 103\nf 106 109 110 107\nf 108 111 109 106\nf 109 112 113 110\nf 111 114 112 109\nf 112 115 116 113\nf 114 117 115 112\nf 115 118 119 116\nf 117 120 118 115\nf 118 121 122 119\nf 120 123 121 118\nf 124 125 126 127\nf 128 129 125 124\nf 125 130 131 126\nf 129 132 130 125\nf 130 133 134 131\nf 132 135 133 130\nf 133 136 137 134\nf 135 138 136 133\nf 136 139 140 137\nf 138 141 139 136\nf 139 142 143 140\nf 141 144 142 139\nf 142 145 146 143\nf 144 147 145 142\nf 145 148 149 146\nf 147 150 148 145\nf 148 151 152 149\nf 150 153 151 148\nf 151 154 155 152\nf 153 156 154 151\nf 154 157 158 155\nf 156 159 157 154\nf 157 160 161 158\nf 159 162 160 157\nf 160 163 164 161\nf 162 165 163 160\nf 163 166 167 164\nf 165 168 166 163\nf 166 169 170 167\nf 168 171 169 166\nf 169 172 173 170\nf 171 174 172 169\nf 172 175 176 173\nf 174 177 175 172\nf 175 178 179 176\nf 177 180 178 175\nf 178 181 182 179\nf 180 183 181 178\nf 181 184 185 182\nf 183 186 184 181\nf 184 187 188 185\nf 186 189 187 184\nf 187 190 191 188\nf 189 192 190 187\nf 190 193 194 191\nf 192 195 193 190\nf 193 196 197 194\nf 195 198 196 193\nf 196 199 200 197\nf 198 201 199 196\nf 199 202 203 200\nf 201 204 202 199\nf 202 205 206 203\nf 204 207 205 202\nf 205 208 209 206\nf 207 210 208 205\nf 208 211 212 209\nf 210 213 211 208\nf 211 214 215 212\nf 213 216 214 211\nf 214 217 218 215\nf 216 219 217 214\nf 217 220 221 218\nf 219 222 220 217\nf 220 223 224 221\nf 222 225 223 220\nf 223 226 227 224\nf 225 228 226 223\nf 226 229 230 227\nf 228 231 229 226\nf 229 232 233 230\nf 231 234 232 229\nf 232 235 236 233\nf 234 237 235 232\nf 235 238 239 236\nf 237 240 238 235\nf 238 241 242 239\nf 240 243 241 238\nf 241 244 245 242\nf 243 123 244 241\nf 246 224 101 247\nf 224 227 104 101\nf 227 230 107 104\nf 230 233 110 107\nf 233 236 113 110\nf 236 239 116 113\nf 239 242 119 116\nf 242 245 122 119\no drevo_tmave\nusemtl drevo_tmave\nf 248 249 250 251\nf 252 253 254 255\nf 251 250 253 252\nf 250 249 254 253\nf 249 248 255 254\nf 248 251 252 255\nf 255 254 253 252\nf 256 257 258 259\nf 252 253 257 256\nf 253 254 258 257\nf 254 255 259 258\nf 255 252 256 259\nf 260 261 262 263\nf 264 265 266 267\nf 263 262 265 264\nf 262 261 266 265\nf 261 260 267 266\nf 260 263 264 267\nf 267 268 265 269\nf 270 271 272 273\nf 269 265 271 270\nf 265 268 272 271\nf 268 267 273 272\nf 267 269 270 273\nf 274 272 275 270\nf 276 277 278 279\nf 270 275 277 276\nf 275 272 278 277\nf 272 274 279 278\nf 274 270 276 279\nf 279 280 277 281\nf 282 283 284 285\nf 281 277 283 282\nf 277 280 284 283\nf 280 279 285 284\nf 279 281 282 285\nf 286 287 288 289\nf 290 291 292 293\nf 289 288 291 290\nf 288 287 292 291\nf 287 286 293 292\nf 286 289 290 293\nf 294 292 295 290\nf 296 297 298 299\nf 290 295 297 296\nf 295 292 298 297\nf 292 294 299 298\nf 294 290 296 299\nf 300 301 302 303\nf 304 305 306 307\nf 303 302 305 304\nf 302 301 306 305\nf 301 300 307 306\nf 300 303 304 307\nf 308 309 310 311\nf 312 313 314 315\nf 311 310 313 312\nf 310 309 314 313\nf 309 308 315 314\nf 308 311 312 315\nf 316 317 318 319\nf 320 321 322 323\nf 319 318 321 320\nf 318 317 322 321\nf 317 316 323 322\nf 316 319 320 323\nf 324 325 326 327\nf 328 329 330 331\nf 327 326 329 328\nf 326 325 330 329\nf 325 324 331 330\nf 324 327 328 331\nf 332 333 334 335\nf 336 337 338 339\nf 335 334 337 336\nf 334 333 338 337\nf 333 332 339 338\nf 332 335 336 339\nf 340 341 342 343\nf 344 345 346 347\nf 343 342 345 344\nf 342 341 346 345\nf 341 340 347 346\nf 340 343 344 347\nf 348 349 350 351\nf 352 353 354 355\nf 351 350 353 352\nf 350 349 354 353\nf 349 348 355 354\nf 348 351 352 355\nf 356 354 357 352\nf 358 359 360 361\nf 352 357 359 358\nf 357 354 360 359\nf 354 356 361 360\nf 356 352 358 361\nf 362 363 364 365\nf 366 367 368 369\nf 365 364 367 366\nf 364 363 368 367\nf 363 362 369 368\nf 362 365 366 369\nf 370 371 372 373\nf 374 375 376 377\nf 373 372 375 374\nf 372 371 376 375\nf 371 370 377 376\nf 370 373 374 377\nf 378 379 380 381\nf 382 383 384 385\nf 381 380 383 382\nf 380 379 384 383\nf 379 378 385 384\nf 378 381 382 385\nf 386 387 388 389\nf 390 391 392 393\nf 389 388 391 390\nf 388 387 392 391\nf 387 386 393 392\nf 386 389 390 393\nf 394 395 396 397\nf 398 399 400 401\nf 397 396 399 398\nf 396 395 400 399\nf 395 394 401 400\nf 394 397 398 401\nf 402 403 404 405\nf 406 407 408 409\nf 405 404 407 406\nf 404 403 408 407\nf 403 402 409 408\nf 402 405 406 409\nf 410 411 412 413\nf 414 415 416 417\nf 413 412 415 414\nf 412 411 416 415\nf 411 410 417 416\nf 410 413 414 417\nf 418 419 420 421\nf 422 423 424 425\nf 421 420 423 422\nf 420 419 424 423\nf 419 418 425 424\nf 418 421 422 425\nf 426 427 428 429\nf 430 431 432 433\nf 429 428 431 430\nf 428 427 432 431\nf 427 426 433 432\nf 426 429 430 433\nf 434 435 436 437\nf 438 439 440 441\nf 437 436 439 438\nf 436 435 440 439\nf 435 434 441 440\nf 434 437 438 441\nf 442 443 444 445\nf 446 447 448 449\nf 445 444 447 446\nf 444 443 448 447\nf 443 442 449 448\nf 442 445 446 449\nf 450 451 452 453\nf 454 455 456 457\nf 453 452 455 454\nf 452 451 456 455\nf 451 450 457 456\nf 450 453 454 457\nf 458 459 460 461\nf 462 463 464 465\nf 461 460 463 462\nf 460 459 464 463\nf 459 458 465 464\nf 458 461 462 465\nf 466 467 468 469\nf 470 471 472 473\nf 469 468 471 470\nf 468 467 472 471\nf 467 466 473 472\nf 466 469 470 473\nf 474 475 476 477\nf 478 479 480 481\nf 477 476 479 478\nf 476 475 480 479\nf 475 474 481 480\nf 474 477 478 481\nf 482 483 484 485\nf 486 487 488 489\nf 485 484 487 486\nf 484 483 488 487\nf 483 482 489 488\nf 482 485 486 489\nf 490 491 492 493\nf 494 495 496 497\nf 493 492 495 494\nf 492 491 496 495\nf 491 490 497 496\nf 490 493 494 497\nf 498 499 500 501\nf 502 503 504 505\nf 501 500 503 502\nf 500 499 504 503\nf 499 498 505 504\nf 498 501 502 505\nf 506 507 508 509\nf 510 511 512 513\nf 509 508 511 510\nf 508 507 512 511\nf 507 506 513 512\nf 506 509 510 513\nf 514 515 516 517\nf 518 519 520 521\nf 517 516 519 518\nf 516 515 520 519\nf 515 514 521 520\nf 514 517 518 521\nf 522 523 524 525\nf 526 527 528 529\nf 525 524 527 526\nf 524 523 528 527\nf 523 522 529 528\nf 522 525 526 529\nf 530 531 532 533\nf 534 535 536 537\nf 533 532 535 534\nf 532 531 536 535\nf 531 530 537 536\nf 530 533 534 537\nf 538 539 540 541\nf 542 543 544 545\nf 541 540 543 542\nf 540 539 544 543\nf 539 538 545 544\nf 538 541 542 545\nf 546 547 548 549\nf 550 551 552 553\nf 549 548 551 550\nf 548 547 552 551\nf 547 546 553 552\nf 546 549 550 553\nf 554 555 556 557\nf 558 559 560 561\nf 557 556 559 558\nf 556 555 560 559\nf 555 554 561 560\nf 554 557 558 561\nf 561 560 559 558\nf 562 563 564 565\nf 558 559 563 562\nf 559 560 564 563\nf 560 561 565 564\nf 561 558 562 565\nf 566 567 568 569\nf 570 571 572 573\nf 569 568 571 570\nf 568 567 572 571\nf 567 566 573 572\nf 566 569 570 573\nf 574 572 575 570\nf 576 577 578 579\nf 570 575 577 576\nf 575 572 578 577\nf 572 574 579 578\nf 574 570 576 579\nf 579 580 577 581\nf 582 583 584 585\nf 581 577 583 582\nf 577 580 584 583\nf 580 579 585 584\nf 579 581 582 585\nf 586 584 587 582\nf 588 589 590 591\nf 582 587 589 588\nf 587 584 590 589\nf 584 586 591 590\nf 586 582 588 591\nf 592 593 594 595\nf 596 597 598 599\nf 595 594 597 596\nf 594 593 598 597\nf 593 592 599 598\nf 592 595 596 599\nf 599 600 597 601\nf 602 603 604 605\nf 601 597 603 602\nf 597 600 604 603\nf 600 599 605 604\nf 599 601 602 605\nf 606 607 608 609\nf 610 611 612 613\nf 609 608 611 610\nf 608 607 612 611\nf 607 606 613 612\nf 606 609 610 613\nf 614 615 616 617\nf 618 619 620 621\nf 617 616 619 618\nf 616 615 620 619\nf 615 614 621 620\nf 614 617 618 621\nf 622 623 624 625\nf 626 627 628 629\nf 625 624 627 626\nf 624 623 628 627\nf 623 622 629 628\nf 622 625 626 629\nf 630 631 632 633\nf 634 635 636 637\nf 633 632 635 634\nf 632 631 636 635\nf 631 630 637 636\nf 630 633 634 637\nf 638 639 640 641\nf 642 643 644 645\nf 641 640 643 642\nf 640 639 644 643\nf 639 638 645 644\nf 638 641 642 645\nf 646 647 648 649\nf 650 651 652 653\nf 649 648 651 650\nf 648 647 652 651\nf 647 646 653 652\nf 646 649 650 653\nf 654 655 656 657\nf 658 659 660 661\nf 657 656 659 658\nf 656 655 660 659\nf 655 654 661 660\nf 654 657 658 661\nf 661 662 659 663\nf 664 665 666 667\nf 663 659 665 664\nf 659 662 666 665\nf 662 661 667 666\nf 661 663 664 667\nf 668 669 670 671\nf 672 673 674 675\nf 671 670 673 672\nf 670 669 674 673\nf 669 668 675 674\nf 668 671 672 675\nf 676 677 678 679\nf 680 681 682 683\nf 679 678 681 680\nf 678 677 682 681\nf 677 676 683 682\nf 676 679 680 683\nf 684 685 686 687\nf 688 689 690 691\nf 687 686 689 688\nf 686 685 690 689\nf 685 684 691 690\nf 684 687 688 691\nf 692 693 694 695\nf 696 697 698 699\nf 695 694 697 696\nf 694 693 698 697\nf 693 692 699 698\nf 692 695 696 699\nf 700 701 702 703\nf 704 705 706 707\nf 703 702 705 704\nf 702 701 706 705\nf 701 700 707 706\nf 700 703 704 707\nf 708 709 710 711\nf 712 713 714 715\nf 711 710 713 712\nf 710 709 714 713\nf 709 708 715 714\nf 708 711 712 715\nf 716 717 718 719\nf 720 721 722 723\nf 719 718 721 720\nf 718 717 722 721\nf 717 716 723 722\nf 716 719 720 723\nf 724 725 726 727\nf 728 729 730 731\nf 727 726 729 728\nf 726 725 730 729\nf 725 724 731 730\nf 724 727 728 731\nf 732 733 734 735\nf 736 737 738 739\nf 735 734 737 736\nf 734 733 738 737\nf 733 732 739 738\nf 732 735 736 739\nf 740 741 742 743\nf 744 745 746 747\nf 743 742 745 744\nf 742 741 746 745\nf 741 740 747 746\nf 740 743 744 747\nf 748 749 750 751\nf 752 753 754 755\nf 751 750 753 752\nf 750 749 754 753\nf 749 748 755 754\nf 748 751 752 755\nf 756 757 758 759\nf 760 761 762 763\nf 759 758 761 760\nf 758 757 762 761\nf 757 756 763 762\nf 756 759 760 763\nf 764 765 766 767\nf 768 769 770 771\nf 767 766 769 768\nf 766 765 770 769\nf 765 764 771 770\nf 764 767 768 771\nf 772 773 774 775\nf 776 777 778 779\nf 775 774 777 776\nf 774 773 778 777\nf 773 772 779 778\nf 772 775 776 779\nf 780 781 782 783\nf 784 785 786 787\nf 783 782 785 784\nf 782 781 786 785\nf 781 780 787 786\nf 780 783 784 787\nf 788 789 790 791\nf 792 793 794 795\nf 791 790 793 792\nf 790 789 794 793\nf 789 788 795 794\nf 788 791 792 795\nf 796 797 798 799\nf 800 801 802 803\nf 799 798 801 800\nf 798 797 802 801\nf 797 796 803 802\nf 796 799 800 803\nf 804 805 806 807\nf 808 809 810 811\nf 807 806 809 808\nf 806 805 810 809\nf 805 804 811 810\nf 804 807 808 811\nf 812 813 814 815\nf 816 817 818 819\nf 815 814 817 816\nf 814 813 818 817\nf 813 812 819 818\nf 812 815 816 819\nf 820 821 822 823\nf 824 825 826 827\nf 823 822 825 824\nf 822 821 826 825\nf 821 820 827 826\nf 820 823 824 827\nf 828 829 830 831\nf 832 833 834 835\nf 831 830 833 832\nf 830 829 834 833\nf 829 828 835 834\nf 828 831 832 835\nf 836 837 838 839\nf 840 841 842 843\nf 839 838 841 840\nf 838 837 842 841\nf 837 836 843 842\nf 836 839 840 843\nf 844 845 846 847\nf 848 849 850 851\nf 847 846 849 848\nf 846 845 850 849\nf 845 844 851 850\nf 844 847 848 851\nf 852 853 854 855\nf 856 857 858 859\nf 855 854 857 856\nf 854 853 858 857\nf 853 852 859 858\nf 852 855 856 859\no dno\nusemtl dno\nf 860 861 862 863\nf 861 864 865 862\nf 864 866 867 865\nf 866 868 869 867\nf 868 870 871 869\nf 870 872 873 871\nf 872 874 875 873\nf 874 876 877 875\nf 876 878 879 877\nf 878 880 881 879\nf 880 882 883 881\nf 882 884 885 883\nf 884 886 887 885\nf 886 888 889 887\nf 888 890 891 889\nf 890 892 893 891\nf 892 894 895 893\nf 894 896 897 895\nf 896 898 899 897\nf 898 900 901 899\nf 900 902 903 901\nf 902 904 905 903\nf 904 906 907 905\nf 906 908 909 907\nf 908 910 911 909\nf 910 912 913 911\nf 912 914 915 913\nf 914 916 917 915\nf 916 918 919 917\nf 918 920 921 919\nf 920 922 923 921\nf 922 924 925 923\nf 924 926 927 925\nf 926 928 929 927\nf 928 930 931 929\nf 930 932 933 931\nf 932 934 935 933\nf 934 936 937 935\nf 936 938 939 937\nf 938 123 939\no zrkadlo\nusemtl zrkadlo\nf 124 1 4 127\no lavice\nusemtl lavice\nf 940 941 942 943\nf 944 945 946 947\nf 943 947 946 942\nf 948 949 950 951\nf 952 953 954 955\nf 951 955 954 950\nf 956 957 958 959\nf 960 961 962 963\nf 959 963 962 958\no preglejka\nusemtl preglejka\nf 964 965 247 246\no kanistre\nusemtl kanistre\nf 966 967 968 969\nf 970 971 968 969\nf 972 970 969 966\nf 973 971 968 967\nf 974 975 976 977\nf 978 979 976 977\nf 980 978 977 974\nf 981 979 976 975\nf 982 983 984 985\nf 986 987 984 985\nf 988 986 985 982\nf 989 987 984 983\nf 990 991 992 993\nf 994 995 992 993\nf 996 994 993 990\nf 997 995 992 991\nf 998 999 1000 1001\nf 1002 1003 1000 1001\nf 1004 1002 1001 998\nf 1005 1003 1000 999\nf 1006 1007 1008 1009\nf 1010 1011 1008 1009\nf 1012 1010 1009 1006\nf 1013 1011 1008 1007\nf 1014 1015 1016 1017\nf 1018 1019 1016 1017\nf 1020 1018 1017 1014\nf 1021 1019 1016 1015\nf 1022 1023 1024 1025\nf 1026 1027 1024 1025\nf 1028 1026 1025 1022\nf 1029 1027 1024 1023\no motor\nusemtl motor\nf 1030 1031 1032 1033\nf 1034 1035 1036 1037\nf 1031 1035 1036 1032\nf 1030 1034 1037 1033\nf 1033 1037 1036 1032\no motor_noha\nusemtl motor_noha\nf 1038 1039 1040 1041\nf 1042 1043 1044 1045\nf 1039 1043 1044 1040\nf 1038 1042 1045 1041\nf 1041 1045 1044 1040\no acka\nusemtl acka\nf 1046 1047 1048 1049\nf 1050 1051 1052 1053\nf 1049 1048 1051 1050\nf 1048 1047 1052 1051\nf 1047 1046 1053 1052\nf 1046 1049 1050 1053\nf 1054 1055 1056 1057\nf 1058 1059 1060 1061\nf 1057 1056 1059 1058\nf 1056 1055 1060 1059\nf 1055 1054 1061 1060\nf 1054 1057 1058 1061\nf 1062 1063 1064 1065\nf 1066 1067 1068 1069\nf 1065 1064 1067 1066\nf 1064 1063 1068 1067\nf 1063 1062 1069 1068\nf 1062 1065 1066 1069\nf 1070 1071 1072 1073\nf 1074 1075 1076 1077\nf 1073 1072 1075 1074\nf 1072 1071 1076 1075\nf 1071 1070 1077 1076\nf 1070 1073 1074 1077\no stoziar\nusemtl stoziar\nf 1078 1079 1080 1081\nf 1082 1083 1084 1085\nf 1081 1080 1083 1082\nf 1080 1079 1084 1083\nf 1079 1078 1085 1084\nf 1078 1081 1082 1085\no plachta_b\nusemtl plachta_b\nf 1086 1087 1088 1089\nf 1089 1088 1090 1091\nf 1091 1090 1092 1093\nf 1093 1092 1094 1095\nf 1095 1094 1096 1097\nf 1097 1096 1098 1099\nf 1099 1098 1100 1101\nf 1101 1100 1102 1103\nf 1103 1102 1104 1105\nf 1105 1104 1106 1107\nf 1108 1109 1110 1111\nf 1111 1110 1112 1113\nf 1113 1112 1114 1115\nf 1115 1114 1116 1117\nf 1117 1116 1118 1119\nf 1119 1118 1120 1121\nf 1121 1120 1122 1123\nf 1123 1122 1124 1125\nf 1125 1124 1126 1127\nf 1127 1126 1128 1129\nf 1130 1131 1132 1133\nf 1133 1132 1134 1135\nf 1135 1134 1136 1137\nf 1137 1136 1138 1139\nf 1139 1138 1140 1141\nf 1141 1140 1142 1143\nf 1143 1142 1144 1145\nf 1145 1144 1146 1147\nf 1147 1146 1148 1149\nf 1149 1148 1150 1151\no plachta_a\nusemtl plachta_a\nf 1087 1108 1111 1088\nf 1088 1111 1113 1090\nf 1090 1113 1115 1092\nf 1092 1115 1117 1094\nf 1094 1117 1119 1096\nf 1096 1119 1121 1098\nf 1098 1121 1123 1100\nf 1100 1123 1125 1102\nf 1102 1125 1127 1104\nf 1104 1127 1129 1106\nf 1109 1130 1133 1110\nf 1110 1133 1135 1112\nf 1112 1135 1137 1114\nf 1114 1137 1139 1116\nf 1116 1139 1141 1118\nf 1118 1141 1143 1120\nf 1120 1143 1145 1122\nf 1122 1145 1147 1124\nf 1124 1147 1149 1126\nf 1126 1149 1151 1128\no laty_lana\nusemtl laty_lana\nf 1152 1153 1154 1155\nf 1156 1157 1158 1159\nf 1155 1154 1157 1156\nf 1154 1153 1158 1157\nf 1153 1152 1159 1158\nf 1152 1155 1156 1159\nf 1160 1161 1162 1163\nf 1164 1165 1166 1167\nf 1163 1162 1165 1164\nf 1162 1161 1166 1165\nf 1161 1160 1167 1166\nf 1160 1163 1164 1167\nf 1168 1169 1170 1171\nf 1172 1173 1174 1175\nf 1171 1170 1173 1172\nf 1170 1169 1174 1173\nf 1169 1168 1175 1174\nf 1168 1171 1172 1175\nf 1176 1177 1178 1179\nf 1180 1181 1182 1183\nf 1179 1178 1181 1180\nf 1178 1177 1182 1181\nf 1177 1176 1183 1182\nf 1176 1179 1180 1183\nf 1184 1185 1186 1187\nf 1188 1189 1190 1191\nf 1187 1186 1189 1188\nf 1186 1185 1190 1189\nf 1185 1184 1191 1190\nf 1184 1187 1188 1191\nf 1192 1193 1194 1195\nf 1196 1197 1198 1199\nf 1195 1194 1197 1196\nf 1194 1193 1198 1197\nf 1193 1192 1199 1198\nf 1192 1195 1196 1199\nf 1200 1201 1202 1203\nf 1204 1205 1206 1207\nf 1203 1202 1205 1204\nf 1202 1201 1206 1205\nf 1201 1200 1207 1206\nf 1200 1203 1204 1207\nf 1208 1209 1210 1211\nf 1212 1213 1214 1215\nf 1211 1210 1213 1212\nf 1210 1209 1214 1213\nf 1209 1208 1215 1214\nf 1208 1211 1212 1215\nf 1216 1217 1218 1219\nf 1220 1221 1222 1223\nf 1219 1218 1221 1220\nf 1218 1217 1222 1221\nf 1217 1216 1223 1222\nf 1216 1219 1220 1223\nf 1224 1225 1226 1227\nf 1228 1229 1230 1231\nf 1227 1226 1229 1228\nf 1226 1225 1230 1229\nf 1225 1224 1231 1230\nf 1224 1227 1228 1231\nf 1232 1233 1234 1235\nf 1236 1237 1238 1239\nf 1235 1234 1237 1236\nf 1234 1233 1238 1237\nf 1233 1232 1239 1238\nf 1232 1235 1236 1239\nf 1240 1241 1242 1243\nf 1244 1245 1246 1247\nf 1243 1242 1245 1244\nf 1242 1241 1246 1245\nf 1241 1240 1247 1246\nf 1240 1243 1244 1247\nf 1248 1249 1250 1251\nf 1252 1253 1254 1255\nf 1251 1250 1253 1252\nf 1250 1249 1254 1253\nf 1249 1248 1255 1254\nf 1248 1251 1252 1255\nf 1256 1257 1258 1259\nf 1260 1261 1262 1263\nf 1259 1258 1261 1260\nf 1258 1257 1262 1261\nf 1257 1256 1263 1262\nf 1256 1259 1260 1263\nf 1264 1265 1266 1267\nf 1268 1269 1270 1271\nf 1267 1266 1269 1268\nf 1266 1265 1270 1269\nf 1265 1264 1271 1270\nf 1264 1267 1268 1271\nf 1272 1273 1274 1275\nf 1276 1277 1278 1279\nf 1275 1274 1277 1276\nf 1274 1273 1278 1277\nf 1273 1272 1279 1278\nf 1272 1275 1276 1279\nf 1280 1281 1282 1283\nf 1284 1285 1286 1287\nf 1283 1282 1285 1284\nf 1282 1281 1286 1285\nf 1281 1280 1287 1286\nf 1280 1283 1284 1287\nf 1288 1289 1290 1291\nf 1292 1293 1294 1295\nf 1291 1290 1293 1292\nf 1290 1289 1294 1293\nf 1289 1288 1295 1294\nf 1288 1291 1292 1295\nf 1296 1297 1298 1299\nf 1300 1301 1302 1303\nf 1299 1298 1301 1300\nf 1298 1297 1302 1301\nf 1297 1296 1303 1302\nf 1296 1299 1300 1303\nf 1304 1305 1306 1307\nf 1308 1309 1310 1311\nf 1307 1306 1309 1308\nf 1306 1305 1310 1309\nf 1305 1304 1311 1310\nf 1304 1307 1308 1311\nf 1312 1313 1314 1315\nf 1316 1317 1318 1319\nf 1315 1314 1317 1316\nf 1314 1313 1318 1317\nf 1313 1312 1319 1318\nf 1312 1315 1316 1319\nf 1320 1321 1322 1323\nf 1324 1325 1326 1327\nf 1323 1322 1325 1324\nf 1322 1321 1326 1325\nf 1321 1320 1327 1326\nf 1320 1323 1324 1327\nf 1328 1329 1330 1331\nf 1332 1333 1334 1335\nf 1331 1330 1333 1332\nf 1330 1329 1334 1333\nf 1329 1328 1335 1334\nf 1328 1331 1332 1335\nf 1336 1337 1338 1339\nf 1340 1341 1342 1343\nf 1339 1338 1341 1340\nf 1338 1337 1342 1341\nf 1337 1336 1343 1342\nf 1336 1339 1340 1343\nf 1344 1345 1346 1347\nf 1348 1349 1350 1351\nf 1347 1346 1349 1348\nf 1346 1345 1350 1349\nf 1345 1344 1351 1350\nf 1344 1347 1348 1351\nf 1352 1353 1354 1355\nf 1356 1357 1358 1359\nf 1355 1354 1357 1356\nf 1354 1353 1358 1357\nf 1353 1352 1359 1358\nf 1352 1355 1356 1359\nf 1360 1361 1362 1363\nf 1364 1365 1366 1367\nf 1363 1362 1365 1364\nf 1362 1361 1366 1365\nf 1361 1360 1367 1366\nf 1360 1363 1364 1367\nf 1368 1369 1370 1371\nf 1372 1373 1374 1375\nf 1371 1370 1373 1372\nf 1370 1369 1374 1373\nf 1369 1368 1375 1374\nf 1368 1371 1372 1375\nf 1376 1377 1378 1379\nf 1380 1381 1382 1383\nf 1379 1378 1381 1380\nf 1378 1377 1382 1381\nf 1377 1376 1383 1382\nf 1376 1379 1380 1383\nf 1384 1385 1386 1387\nf 1388 1389 1390 1391\nf 1387 1386 1389 1388\nf 1386 1385 1390 1389\nf 1385 1384 1391 1390\nf 1384 1387 1388 1391\nf 1392 1393 1394 1395\nf 1396 1397 1398 1399\nf 1395 1394 1397 1396\nf 1394 1393 1398 1397\nf 1393 1392 1399 1398\nf 1392 1395 1396 1399\nf 1400 1401 1402 1403\nf 1404 1405 1406 1407\nf 1403 1402 1405 1404\nf 1402 1401 1406 1405\nf 1401 1400 1407 1406\nf 1400 1403 1404 1407\nf 1408 1409 1410 1411\nf 1412 1413 1414 1415\nf 1411 1410 1413 1412\nf 1410 1409 1414 1413\nf 1409 1408 1415 1414\nf 1408 1411 1412 1415\nf 1416 1417 1418 1419\nf 1420 1421 1422 1423\nf 1419 1418 1421 1420\nf 1418 1417 1422 1421\nf 1417 1416 1423 1422\nf 1416 1419 1420 1423\nf 1424 1425 1426 1427\nf 1428 1429 1430 1431\nf 1427 1426 1429 1428\nf 1426 1425 1430 1429\nf 1425 1424 1431 1430\nf 1424 1427 1428 1431\nf 1432 1433 1434 1435\nf 1436 1437 1438 1439\nf 1435 1434 1437 1436\nf 1434 1433 1438 1437\nf 1433 1432 1439 1438\nf 1432 1435 1436 1439\nf 1440 1441 1442 1443\nf 1444 1445 1446 1447\nf 1443 1442 1445 1444\nf 1442 1441 1446 1445\nf 1441 1440 1447 1446\nf 1440 1443 1444 1447\nf 1448 1449 1450 1451\nf 1452 1453 1454 1455\nf 1451 1450 1453 1452\nf 1450 1449 1454 1453\nf 1449 1448 1455 1454\nf 1448 1451 1452 1455\nf 1456 1457 1458 1459\nf 1460 1461 1462 1463\nf 1459 1458 1461 1460\nf 1458 1457 1462 1461\nf 1457 1456 1463 1462\nf 1456 1459 1460 1463\nf 1464 1465 1466 1467\nf 1468 1469 1470 1471\nf 1467 1466 1469 1468\nf 1466 1465 1470 1469\nf 1465 1464 1471 1470\nf 1464 1467 1468 1471\nf 1472 1473 1474 1475\nf 1476 1477 1478 1479\nf 1475 1474 1477 1476\nf 1474 1473 1478 1477\nf 1473 1472 1479 1478\nf 1472 1475 1476 1479\nf 1480 1481 1482 1483\nf 1484 1485 1486 1487\nf 1483 1482 1485 1484\nf 1482 1481 1486 1485\nf 1481 1480 1487 1486\nf 1480 1483 1484 1487\nf 1488 1489 1490 1491\nf 1492 1493 1494 1495\nf 1491 1490 1493 1492\nf 1490 1489 1494 1493\nf 1489 1488 1495 1494\nf 1488 1491 1492 1495\nf 1496 1497 1498 1499\nf 1500 1501 1502 1503\nf 1499 1498 1501 1500\nf 1498 1497 1502 1501\nf 1497 1496 1503 1502\nf 1496 1499 1500 1503\nf 1504 1505 1506 1507\nf 1508 1509 1510 1511\nf 1507 1506 1509 1508\nf 1506 1505 1510 1509\nf 1505 1504 1511 1510\nf 1504 1507 1508 1511\nf 1512 1513 1514 1515\nf 1516 1517 1518 1519\nf 1515 1514 1517 1516\nf 1514 1513 1518 1517\nf 1513 1512 1519 1518\nf 1512 1515 1516 1519\nf 1520 1521 1522 1523\nf 1524 1525 1526 1527\nf 1523 1522 1525 1524\nf 1522 1521 1526 1525\nf 1521 1520 1527 1526\nf 1520 1523 1524 1527\nf 1528 1529 1530 1531\nf 1532 1533 1534 1535\nf 1531 1530 1533 1532\nf 1530 1529 1534 1533\nf 1529 1528 1535 1534\nf 1528 1531 1532 1535\nf 1536 1537 1538 1539\nf 1540 1541 1542 1543\nf 1539 1538 1541 1540\nf 1538 1537 1542 1541\nf 1537 1536 1543 1542\nf 1536 1539 1540 1543\nf 1544 1545 1546 1547\nf 1548 1549 1550 1551\nf 1547 1546 1549 1548\nf 1546 1545 1550 1549\nf 1545 1544 1551 1550\nf 1544 1547 1548 1551\nf 1552 1553 1554 1555\nf 1556 1557 1558 1559\nf 1555 1554 1557 1556\nf 1554 1553 1558 1557\nf 1553 1552 1559 1558\nf 1552 1555 1556 1559\nf 1560 1561 1562 1563\nf 1564 1565 1566 1567\nf 1563 1562 1565 1564\nf 1562 1561 1566 1565\nf 1561 1560 1567 1566\nf 1560 1563 1564 1567\nf 1568 1569 1570 1571\nf 1572 1573 1574 1575\nf 1571 1570 1573 1572\nf 1570 1569 1574 1573\nf 1569 1568 1575 1574\nf 1568 1571 1572 1575\nf 1576 1577 1578 1579\nf 1580 1581 1582 1583\nf 1579 1578 1581 1580\nf 1578 1577 1582 1581\nf 1577 1576 1583 1582\nf 1576 1579 1580 1583\nf 1584 1585 1586 1587\nf 1588 1589 1590 1591\nf 1587 1586 1589 1588\nf 1586 1585 1590 1589\nf 1585 1584 1591 1590\nf 1584 1587 1588 1591\nf 1592 1593 1594 1595\nf 1596 1597 1598 1599\nf 1595 1594 1597 1596\nf 1594 1593 1598 1597\nf 1593 1592 1599 1598\nf 1592 1595 1596 1599\nf 1600 1601 1602 1603\nf 1604 1605 1606 1607\nf 1603 1602 1605 1604\nf 1602 1601 1606 1605\nf 1601 1600 1607 1606\nf 1600 1603 1604 1607\nf 1608 1609 1610 1611\nf 1612 1613 1614 1615\nf 1611 1610 1613 1612\nf 1610 1609 1614 1613\nf 1609 1608 1615 1614\nf 1608 1611 1612 1615\nf 1616 1617 1618 1619\nf 1620 1621 1622 1623\nf 1619 1618 1621 1620\nf 1618 1617 1622 1621\nf 1617 1616 1623 1622\nf 1616 1619 1620 1623\nf 1624 1625 1626 1627\nf 1628 1629 1630 1631\nf 1627 1626 1629 1628\nf 1626 1625 1630 1629\nf 1625 1624 1631 1630\nf 1624 1627 1628 1631\nf 1632 1633 1634 1635\nf 1636 1637 1638 1639\nf 1635 1634 1637 1636\nf 1634 1633 1638 1637\nf 1633 1632 1639 1638\nf 1632 1635 1636 1639\nf 1640 1641 1642 1643\nf 1644 1645 1646 1647\nf 1643 1642 1645 1644\nf 1642 1641 1646 1645\nf 1641 1640 1647 1646\nf 1640 1643 1644 1647\nf 1648 1649 1650 1651\nf 1652 1653 1654 1655\nf 1651 1650 1653 1652\nf 1650 1649 1654 1653\nf 1649 1648 1655 1654\nf 1648 1651 1652 1655\nf 1656 1657 1658 1659\nf 1660 1661 1662 1663\nf 1659 1658 1661 1660\nf 1658 1657 1662 1661\nf 1657 1656 1663 1662\nf 1656 1659 1660 1663\nf 1664 1665 1666 1667\nf 1668 1669 1670 1671\nf 1667 1666 1669 1668\nf 1666 1665 1670 1669\nf 1665 1664 1671 1670\nf 1664 1667 1668 1671\nf 1672 1673 1674 1675\nf 1676 1677 1678 1679\nf 1675 1674 1677 1676\nf 1674 1673 1678 1677\nf 1673 1672 1679 1678\nf 1672 1675 1676 1679\nf 1680 1681 1682 1683\nf 1684 1685 1686 1687\nf 1683 1682 1685 1684\nf 1682 1681 1686 1685\nf 1681 1680 1687 1686\nf 1680 1683 1684 1687\nf 1688 1689 1690 1691\nf 1692 1693 1694 1695\nf 1691 1690 1693 1692\nf 1690 1689 1694 1693\nf 1689 1688 1695 1694\nf 1688 1691 1692 1695\nf 1696 1697 1698 1699\nf 1700 1701 1702 1703\nf 1699 1698 1701 1700\nf 1698 1697 1702 1701\nf 1697 1696 1703 1702\nf 1696 1699 1700 1703\nf 1704 1705 1706 1707\nf 1708 1709 1710 1711\nf 1707 1706 1709 1708\nf 1706 1705 1710 1709\nf 1705 1704 1711 1710\nf 1704 1707 1708 1711\nf 1712 1713 1714 1715\nf 1716 1717 1718 1719\nf 1715 1714 1717 1716\nf 1714 1713 1718 1717\nf 1713 1712 1719 1718\nf 1712 1715 1716 1719\nf 1720 1721 1722 1723\nf 1724 1725 1726 1727\nf 1723 1722 1725 1724\nf 1722 1721 1726 1725\nf 1721 1720 1727 1726\nf 1720 1723 1724 1727\nf 1728 1729 1730 1731\nf 1732 1733 1734 1735\nf 1731 1730 1733 1732\nf 1730 1729 1734 1733\nf 1729 1728 1735 1734\nf 1728 1731 1732 1735\no pvc\nusemtl pvc\nf 1736 1737 1738 1739\nf 1740 1741 1742 1743\nf 1739 1738 1741 1740\nf 1738 1737 1742 1741\nf 1737 1736 1743 1742\nf 1736 1739 1740 1743\nf 1743 1742 1741 1740\nf 1744 1745 1746 1747\nf 1740 1741 1745 1744\nf 1741 1742 1746 1745\nf 1742 1743 1747 1746\nf 1743 1740 1744 1747\nf 1747 1746 1745 1744\nf 1748 1749 1750 1751\nf 1744 1745 1749 1748\nf 1745 1746 1750 1749\nf 1746 1747 1751 1750\nf 1747 1744 1748 1751\nf 1751 1750 1749 1748\nf 1752 1753 1754 1755\nf 1748 1749 1753 1752\nf 1749 1750 1754 1753\nf 1750 1751 1755 1754\nf 1751 1748 1752 1755\nf 1755 1754 1753 1752\nf 1756 1757 1758 1759\nf 1752 1753 1757 1756\nf 1753 1754 1758 1757\nf 1754 1755 1759 1758\nf 1755 1752 1756 1759\nf 1760 1761 1762 1763\nf 1764 1765 1766 1767\nf 1763 1762 1765 1764\nf 1762 1761 1766 1765\nf 1761 1760 1767 1766\nf 1760 1763 1764 1767\nf 1767 1766 1765 1764\nf 1768 1769 1770 1771\nf 1764 1765 1769 1768\nf 1765 1766 1770 1769\nf 1766 1767 1771 1770\nf 1767 1764 1768 1771\nf 1771 1770 1769 1768\nf 1772 1773 1774 1775\nf 1768 1769 1773 1772\nf 1769 1770 1774 1773\nf 1770 1771 1775 1774\nf 1771 1768 1772 1775\nf 1775 1774 1773 1772\nf 1776 1777 1778 1779\nf 1772 1773 1777 1776\nf 1773 1774 1778 1777\nf 1774 1775 1779 1778\nf 1775 1772 1776 1779\nf 1779 1778 1777 1776\nf 1780 1781 1782 1783\nf 1776 1777 1781 1780\nf 1777 1778 1782 1781\nf 1778 1779 1783 1782\nf 1779 1776 1780 1783\no sietka\nusemtl sietka\nf 1107 1784 1785 1786\nf 1784 1787 1788 1785\nf 1787 1789 1790 1788\nf 1789 1791 1792 1790\nf 1791 1793 1794 1792\nf 1793 1795 1796 1794\nf 1795 1797 1798 1796\nf 1797 1799 1800 1798\nf 1799 1801 1802 1800\nf 1801 1150 1803 1802\nf 1150 1804 1803\nf 1150 1805 1804\nf 1150 1806 1805\nf 1150 1807 1806\nf 1086 1808 1809 1810\nf 1808 1811 1812 1809\nf 1811 1813 1814 1812\nf 1813 1815 1816 1814\nf 1815 1817 1818 1816\nf 1817 1819 1820 1818\nf 1819 1821 1822 1820\nf 1821 1823 1824 1822\nf 1823 1825 1826 1824\nf 1825 1827 1828 1826\nf 1827 1829 1828\nf 1827 1830 1829\nf 1827 1831 1830\nf 1827 1832 1831\nf 1086 1089 1833 1810\nf 1827 1834 1835 1832\nf 1089 1091 1836 1833\nf 1834 1837 1838 1835\nf 1091 1093 1839 1836\nf 1837 1840 1841 1838\nf 1093 1095 1842 1839\nf 1840 1843 1844 1841\nf 1095 1097 1845 1842\nf 1843 1140 1846 1844\nf 1097 1099 1847 1845\nf 1140 1142 1848 1846\nf 1099 1101 1849 1847\nf 1142 1144 1850 1848\nf 1101 1103 1851 1849\nf 1144 1146 1852 1850\nf 1103 1105 1853 1851\nf 1146 1148 1854 1852\nf 1105 1107 1786 1853\nf 1148 1150 1807 1854\n";
const plan={"jednotky":"metre, kilogramy, stupne","poznamka":"Vypočítané, nie odskúšané.","rozmery":{"dlzka":4.7,"sirka":1.35,"sirka_s_kanistrami":2.15,"ponor_plny":0.1533133380511608,"volny_bok":0.274},"hmotnost":{"spolu":504,"prazdny_trup":110,"polozky":{"trup":110,"zadak":90,"stred":90,"hacik":90,"motor a palivo":27,"kotva a laná":22,"výbava":35,"strieška a kanistre":20,"plachty":20}},"sedadla_x_od_zrkadla":{"zadak":0.32,"stred":1.75,"hacik":3},"objem_l":{"zadna_komora":169,"predna_komora":135,"pena":141},"zaplavenie_pri_naklone":{"bez_kanistrov":25,"s_kanistrami":28},"plachta":{"plocha_m2":6.1,"zmensena_m2":3.7,"max_vietor_kmh":22,"zmensit_od_kmh":16},"stabilita":[{"naklon":0,"bez_kanistrov":0,"s_kanistrami":0},{"naklon":1,"bez_kanistrov":26,"s_kanistrami":26},{"naklon":2,"bez_kanistrov":51,"s_kanistrami":51},{"naklon":3,"bez_kanistrov":77,"s_kanistrami":79},{"naklon":4,"bez_kanistrov":103,"s_kanistrami":134},{"naklon":5,"bez_kanistrov":129,"s_kanistrami":198},{"naklon":6,"bez_kanistrov":155,"s_kanistrami":263},{"naklon":7,"bez_kanistrov":182,"s_kanistrami":329},{"naklon":8,"bez_kanistrov":209,"s_kanistrami":394},{"naklon":9,"bez_kanistrov":236,"s_kanistrami":459},{"naklon":10,"bez_kanistrov":264,"s_kanistrami":525},{"naklon":11,"bez_kanistrov":293,"s_kanistrami":591},{"naklon":12,"bez_kanistrov":322,"s_kanistrami":657},{"naklon":13,"bez_kanistrov":352,"s_kanistrami":724},{"naklon":14,"bez_kanistrov":383,"s_kanistrami":792},{"naklon":15,"bez_kanistrov":415,"s_kanistrami":858},{"naklon":16,"bez_kanistrov":447,"s_kanistrami":921},{"naklon":17,"bez_kanistrov":477,"s_kanistrami":977},{"naklon":18,"bez_kanistrov":505,"s_kanistrami":1023},{"naklon":19,"bez_kanistrov":529,"s_kanistrami":1058},{"naklon":20,"bez_kanistrov":550,"s_kanistrami":1086},{"naklon":21,"bez_kanistrov":569,"s_kanistrami":1106},{"naklon":22,"bez_kanistrov":585,"s_kanistrami":1121},{"naklon":23,"bez_kanistrov":600,"s_kanistrami":1132},{"naklon":24,"bez_kanistrov":613,"s_kanistrami":1138},{"naklon":25,"bez_kanistrov":624,"s_kanistrami":1141},{"naklon":26,"bez_kanistrov":633,"s_kanistrami":1142},{"naklon":27,"bez_kanistrov":639,"s_kanistrami":1140},{"naklon":28,"bez_kanistrov":641,"s_kanistrami":1136},{"naklon":29,"bez_kanistrov":641,"s_kanistrami":1130},{"naklon":30,"bez_kanistrov":638,"s_kanistrami":1121}],"stabilita_jednotka":"N·m"};
const {buildCrew}=m.crew;
const {Parts}=m.parts;

const {sin, cos, PI, abs, sign} = Math;
const tau = PI * 2, center = plan.rozmery.dlzka / 2 - .07;
const draft = plan.rozmery.ponor_plny;
const local = ([x,y,z]) => [z, y - draft, center - x];
const blend = (a,b,f) => a.map((v,i)=>v+(b[i]-v)*f);
const paint = (color,k) => new T.Color(color).multiplyScalar(k);

// The reference exports use OBJ polygons, in metres with the bow on +X.
// Retain the named parts so each rig can share the same boat and crew.
function readParts(text) {
  const vertices = [null], parts = {};
  let list;
  for (const l of text.split('\n')) {
    if (l.startsWith('v ')) vertices.push(l.slice(2).trim().split(/\s+/).map(Number));
    if (l.startsWith('o ')) list = parts[l.slice(2).trim()] = [];
    if (l.startsWith('f ')) list.push(l.slice(2).trim().split(/\s+/).map(i=>vertices[parseInt(i,10)]));
  }
  return parts;
}

// Small offline decal sheet. No external fonts or network requests.
function paintSheet(){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=512;
  const c=canvas.getContext('2d');
  if(!c)return null;
  let seed=809;
  function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
  const rect=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  rect('#fff',0,0,1024,512);
  for(let i=0;i<2;i++){
    const y=i*84;
    const l=c.createLinearGradient(0,y,0,y+82);
    l.addColorStop(0,'#846146');l.addColorStop(.21,'#f1e7cf');l.addColorStop(.6,'#ebdfc4');l.addColorStop(1,'#96897c');
    rect(l,0,y,1024,83);
    rect('#3d3128',0,y+6,1024,2);rect('#523724',0,y+9,1024,1);
    rect('#243944',0,y+61,1024,4);rect('#af4826',0,y+66,1024,3);
    for(let k=0;k<2000;k++){
      rect(k%3?'#5c38221c':'#f9ffe82b',rand()*1024,y+rand()*74,1+rand()*rand()*42,rand()>.94?1.5:.6);
    }
    for(let x=14;x<1024;x+=46){
      rect('#543f2e',x,y+13,2,2);
      rect('#efddbc',x,y+15,2,1);
    }
    c.save();
    c.translate(i?231:793,y+50);
    c.transform(1,0,-.16,1,0,0);
    c.fillStyle='#192d30';c.textAlign='center';c.font='900 34px Arial, sans-serif';
    c.fillText('ČLNOTA',0,0,172);
    for(let j=0;j<3;j++)rect('#bd4523',-106+j*7,-24,5,24);
    c.restore();
    for(let k=0;k<230;k++)rect('#e3d5bd85',rand()*1024,y+rand()*62,rand()*12,rand());
  }
  c.save();
  c.translate(5,178);
  const W=297,H=198;
  ['#fffdf5','#11468e','#e32c28'].forEach((col,i)=>rect(col,0,i*H/3,W,H/3));
  c.beginPath();c.moveTo(60,39);c.lineTo(150,39);
  c.bezierCurveTo(154,111,150,126,105,154);
  c.bezierCurveTo(60,126,56,111,60,39);
  c.closePath();c.fillStyle='#d92324';c.fill();
  c.strokeStyle='#fffcf4';c.lineWidth=7;c.stroke();
  c.save();c.clip();rect('#fffdf5',100,48,10,75);
  for(const [w,y] of [[22,67],[32,87]]){
    c.fillStyle='#fffdf5';c.beginPath();c.moveTo(105-w,y-7);
    c.quadraticCurveTo(105,y-2,105+w,y-7);
    c.lineTo(105+w,y+7);c.quadraticCurveTo(105,y+2,105-w,y+7);c.fill();
  }
  c.fillStyle='#12498f';
  for(let i=-1;i<=1;i++){c.beginPath();c.ellipse(105+i*29,141,19,i?24:35,0,0,2*PI);c.fill();}
  c.restore();c.restore();
  rect('#1f2c30',315,180,118,116);
  c.fillStyle='#fff6dc';c.font='italic 900 106px Arial';c.textAlign='center';c.fillText('5',371,275);
  rect('#ee5929',326,284,95,5);
  // Fabric print shared between the full sail and its reefed form.
  rect('#f16d34',469,179,491,324);
  rect('#eb5b21',469,179,491,58);
  rect('#ffb754',469,237,491,7);
  rect('#fff3cb',469,244,491,133);
  rect('#ffd57e',469,377,491,7);
  c.save();c.translate(714,322);c.scale(1,.402);
  c.fillStyle='#202e32';
  c.beginPath();c.moveTo(-124,30);c.lineTo(-53,-63);c.lineTo(-30,-34);
  c.lineTo(15,-110);c.lineTo(66,-40);c.lineTo(82,-60);c.lineTo(141,30);c.fill();
  c.fillStyle='#fff3cb';
  c.beginPath();c.moveTo(-14,-39);c.lineTo(15,-89);c.lineTo(43,-48);c.lineTo(19,-62);c.lineTo(18,-45);c.lineTo(10,-53);c.fill();
  c.strokeStyle='#202e32';c.lineWidth=13;
  for(let j=0;j<2;j++){
    c.beginPath();for(let x=-118;x<124;x++)c.lineTo(x,56+j*23+sin(x*.09)*6);c.stroke();
  }
  c.restore();
  for(let k=0;k<6800;k++)rect(k%2?'#ffffff19':'#532b2414',470+rand()*486,180+rand()*316,1+rand()*3,rand()*1.7);
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;
  return tex;
}

function floatTanks(g,faces){
  const strap=0x202929;
  // Each exported canister is four planes. Follow its real bounds, replacing
  // the open planes with closed moulded shells, screw caps and lashings.
  for(let i=0;i<faces.length;i+=4){
    const pts=faces.slice(i,i+4).flat().map(local);
    const bounds=[0,1,2].map(n=>[Math.min(...pts.map(p=>p[n])),Math.max(...pts.map(p=>p[n]))]);
    const [x,y,z]=bounds.map(([a,b])=>(a+b)*.5);
    const [w,h,d]=bounds.map(([a,b])=>(b-a)*.5);
    const side=sign(x);
    g.loft([
      [y-h,w-.02,d-.02,x,z,0x195177],
      [y-h+.025,w,d,x,z,0x2a7196],
      [y+.065,w,d,x,z,0x4299bc],
      [y+h-.009,w-.022,d-.018,x,z,0x5ca7c5],
      [y+h,w-.04,d-.03,x,z,0x4291b5],
    ],0x31789f,12,.34);
    const lid=x+side*.079;
    g.rod([lid,y+h-.006,z],[lid,y+h+.021,z],.05,0x16385c,10);
    g.rod([lid,y+h+.018,z],[lid,y+h+.028,z],.046,0x275782,10);
    for(const j of [-1,1]){
      g.block([x+side*w,y-.008,z+j*.085],[.012,h*1.16,.019],0x246e90);
    }
    g.block([x-.053*side,y+h+.014,z],[.072,.022,.03],0x287293);
    for(const xo of [-.081,-.024])g.block([x+xo*side,y+h+.004,z],[.015,.026,.03],0x2e80a6);
    const a=[x+side*(w+.008),y-.003,z];
    g.block(a,[.016,.031,d*2+.016],strap);
    g.block([a[0]+side*.009,a[1]+.005,z],[.003,.004,d*2+.016],0x946636);
    const tie=z+.064;
    g.block([x+side*(w+.01),y-.002,tie],[.018,h*1.5,.026],strap);
    g.rod([x+side*(w+.01),y+h-.04,tie],[x+side*(w-.027),y+h+.004,tie],.015,strap,5);
    g.block([x-.050*side,y+h+.006,tie],[.425,.012,.026],strap);
    g.block([x-.262*side,y+h-.014,tie],[.013,.044,.026],strap);
    g.block([x-.241*side,y+h+.012,tie],[.027,.007,.041],0x5e5c4d);
    g.rod([x-.283*side,y-.057,tie],[x+.026*side,y-.095,tie],.012,strap,5);
    g.block([x+side*(w+.016),y+.033,tie],[.012,.025,.039],0x95836b);
  }
}

function luggage(g,x,y,z,w,d,col){
  g.loft([
    [y,w*.92,d*.9,x,z,0x373a2e],
    [y+.042,w,d,x,z,col],
    [y+.176,w*.95,d*.95,x+.008,z,col],
    [y+.224,w*.8,d*.76,x,z-.01,paint(col,1.1)]
  ],col,10,.42);
  for(const q of [-1,1]){
    const b=x+w*.54*q;
    const pts=[[b,y+.035,z+d],[b,y+.178,z+d*.928],[b,y+.225,z+d*.70-.01],
      [b,y+.225,z-d*.7-.01],[b,y+.17,z-d*.94],[b,y+.03,z-d]];
    for(let i=1;i<pts.length;i++)g.rod(pts[i-1],pts[i],.014,0x252b28,5);
    g.block([b,y+.229,z+.012],[.035,.016,.045],0x141d20);
  }
  g.rod([x-.07,y+.221,z],[x+.07,y+.221,z],.015,0x353628,6);
}

// Intersect the imported side panels with transverse sections of the boat.
// The inserts must follow the narrowing bow, especially when seen from above.
function hullWidths(parts) {
  const edges=parts.trup.filter(f=>f[0][2]>0&&f[0][1]===.152&&f[3][1]>.19);
  const stations=[...edges.map(f=>[f[0],f[3]]),[edges.at(-1)[1],edges.at(-1)[2]]];
  return (z,y)=>{
    let last;
    for(const [a,b] of stations) {
      const row=blend(a,b,(draft+y-a[1])/(b[1]-a[1]));
      if(row[0]>=center-z){
        if(!last)return row[2];
        const f=(center-z-last[0])/(row[0]-last[0]);
        return last[2]+(row[2]-last[2])*f;
      }
      last=row;
    }
    return last[2];
  };
}

function flooring(g,width){
  const divisions=11;
  const rails=[-1.422,-1.23,-1.04,-.83,-.57,-.27,.1,.51,.69,1.15,1.68];
  const colors=[0x724b2d,0x89613f,0x815439,0x845d39,0x805831,0x956945];
  for(let i=0;i<divisions;i++){
    const u=i/divisions,v=(i+1)/divisions;
    const c=colors[Math.min(i,divisions-1-i)];
    const p=(z,f)=>[width(z,.065)*.99*(f*2-1),.065,z];
    for(let k=1;k<rails.length;k++){
      const a=rails[k-1],b=rails[k];
      g.quad(p(a,u),p(a,v-.004),p(b,v-.004),p(b,u),c);
      g.quad(p(a,v-.004),p(a,v),p(b,v),p(b,v-.004),0x483120);
    }
  }
}

function hull(parts,mat,width){
  const g=new Parts();
  for(const points of parts.trup){
    if(points.every(p=>p[1]>.19)){
      g.face(points.map(local),0xc78849);
      continue;
    }
    const high=points.some(p=>p[1]>.19);
    const star=points.some(p=>p[2]>.01);
    const uv=high?points.map(([x,y])=>{
      const u=(x+.07)/4.7;
      return [5+1014*(star?u:1-u),(star?0:84)+(y>.19?1.5:80)];
    }):null;
    const q=points.map(local);
    g.face(q,high?0xffffff:0x263e40,uv);
    if(high&&points[0][0]<3.72){
      const inside=q.map(([x,y,z])=>[x*.98,y,z]);
      g.face(inside,0xb47845);
      g.quad(q[0],q[1],inside[1],inside[0],0x714327);
    }
  }
  for(const [id,col] of Object.entries({drevo_tmave:0x8c4c26,dno:0x502f21,
    zrkadlo:0xd9c4a0,lavice:0xc38b51,preglejka:0xb98043})){
    for(const f of parts[id]){
      const q=f.map(local);
      if(id==='lavice'||id==='preglejka'){
        for(const v of q){
          if(v[1]<.04)v[1]=.042;
          v[0]=sign(v[0])*width(v[2],v[1])*.99;
        }
      }
      g.face(q,col);
    }
  }
  g.block([0,.27,center+.070],[1.235,.051,.056],0x85451e);
  g.block([0,.027,center-.001],[.917,.18,.036],0x483225);
  // Brass corners and a second reinforcing strake on the transom.
  for(const s of [-1,1]){
    g.quad([s*.601,.265,2.353],[s*.57,.265,2.353],[s*.455,-.001,2.307],[s*.481,-.001,2.307],0x8e5732);
    g.rod([s*.497,.183,2.32],[s*.497,.183,2.35],.012,0x7d7462);
  }
  g.block([0,.191,center+.073],[.36,.213,.044],0x814729);
  // Longitudinal floor boards stand clear of ordinary wave crests.
  flooring(g,width);
  for(const station of [.32,1.75,3]){
    const high=station<1?.156:.106;
    const z=center-station;
    for(const side of [-1,1]){
      g.block([side*.4,high+.004,z],[.025,.008,.28],0x773f22);
      for(const offset of [-.111,.111])g.rod([side*.4,high,z+offset],[side*.4,high+.011,z+offset],.009,0xc0ad83,6);
    }
  }
  for(const s of [-1,1]){
    // stern handles and mooring ears
    g.block([s*.418,.3,2.351],[.138,.022,.047],0x243136);
    g.block([s*.418,.316,2.351],[.060,.019,.022],0x394147);
    g.block([s*.418,.331,2.351],[.132,.014,.025],0x938776);
    for(const k of [-1,1])g.rod([s*.421+k*.057,.236,2.338],[s*.421+k*.057,.236,2.36],.011,0x343435,7);
  }
  // Keep the vertex ranges so the offline GLB can unpack the fittings
  // without introducing draw calls in the game.
  const tankStart=g.pos.length/3;
  floatTanks(g,parts.kanistre);
  const tankEnd=g.pos.length/3;
  luggage(g,.353,.068,1.077,.127,.218,0x636749);
  luggage(g,-.356,.067,-.287,.124,.188,0x8e783e);
  // Transverse tarp roll, bound to the bow.
  g.rod([-.288,.495,-1.62],[.288,.495,-1.62],.118,0x545e48,11);
  for(const s of [-1,1]){
    g.rod([s*.138,.495,-1.62],[s*.176,.495,-1.62],.123,0x1e2b27,11);
    g.rod([s*.265,.495,-1.62],[s*.277,.495,-1.62],.118,0x333e32,11);
    g.rod([s*.162,.5,-1.5],[s*.32,.374,-1.523],.009,0x493d28,6);
  }
  g.block([0,.411,-2.059],[.135,.045,.099],0x273333);
  g.block([0,.449,-2.059],[.078,.04,.055],0x67675f);
  for(let k=0;k<2;k++){
    const y=.42+k*.014;
    for(let i=0;i<15;i++){
      const p=a=>[.102*sin(a),y-.037*cos(a),-1.865+.106*cos(a)];
      g.rod(p(i*tau/15),p((i+1)*tau/15),.009,0xcfac74,4);
    }
  }
  // Short, raked ensign staff. The cloth is animated separately.
  const staffStart=g.pos.length/3;
  g.rod([-.513,.167,2.19],[-.568,1.055,2.426],.014,0x86572d,7,.011);
  g.rod([-.55,.797,2.358],[-.57,1.053,2.426],.012,0xd3a85e,7);
  g.ball([-.57,1.059,2.427],[.023,.022,.023],0xe9b657,7,3);
  const mesh=g.mesh(mat,'Člnota • trup a výstroj');
  mesh.userData.fittings={tankStart,tankEnd,tankCount:parts.kanistre.length/4,staffStart};
  return mesh;
}

function motor(parts,mat) {
  const g=new Parts();
  const bounds=parts.motor.flat().map(local);
  const y0=Math.min(...bounds.map(p=>p[1]));
  const y1=Math.max(...bounds.map(p=>p[1]));
  const z=(Math.max(...bounds.map(p=>p[2]))+Math.min(...bounds.map(p=>p[2])))*.5;
  for(const f of parts.motor_noha)g.face(f.map(local),0x212b32);
  g.loft([[-.17,.029,.064,0,z,0x1a292b],[.124,.049,.051,0,z,0x2c363a],
    [.203,.067,.088,0,z-.01,0x232e33],[y0,.097,.117,0,z,0x1e272d],
    [y0+.032,.125,.132,0,z,0x333436],[y0+.048,.124,.147,0,z,0x811f1a],
    [y0+.064,.128,.145,0,z,0xb22920],[y1-.043,.123,.14,0,z-.005,0xda3823],
    [y1-.01,.105,.127,0,z-.01,0xea4b34],[y1,.082,.10,0,z-.01,0xd83722]],0x262b30,12,.42);
  g.block([0,y1-.077,z+.134],[.139,.058,.019],0x251e1d);
  g.block([0,y1-.077,z+.145],[.122,.009,.009],0x463935);
  g.block([0,y1-.171,z+.146],[.167,.077,.006],0x913022);
  const a=.048,b=y1-.178,d=z+.15;
  g.quad([-a,b+a,d],[a,b+a,d],[a,b-a,d],[-a,b-a,d],0xffffff,[[318,183],[430,183],[430,292],[318,292]]);
  for(const s of [-1,1]){
    g.block([s*.077,.213,2.371],[.038,.171,.089],0x212828);
    g.block([s*.119,y1-.133,z],[.013,.028,.205],0xecdcb6);
    g.block([s*.125,y1-.125,z],[.006,.007,.21],0x273437);
  }
  g.rod([0,.341,z-.03],[.248,.352,2.268],.021,0x1c2426,8);
  g.rod([.248,.352,2.268],[.302,.344,2.062],.024,0x272d2c,8);
  return g.mesh(mat,'Dvojtakt • 5 koní');
}

function fitRig(parts,roof,mat) {
  const g=new Parts();
  const colors={stoziar:0x9ea5a4,pvc:0x3e5557,laty_lana:0xe8c491,acka:0x606966};
  for(const [id,col] of Object.entries(colors)){
    for(const f of parts[id]||[]){
      if(roof&&id==='laty_lana'&&f.some(v=>v[0]>5))continue;
      g.face(f.map(local),col);
    }
  }
  if(!roof){
    for(const f of parts.drevo_tmave){
      if(f.some(v=>v[1]>1.1)||f.every(v=>abs(v[0]-2.8)<.065))g.face(f.map(local),0x965129);
    }
    for(const f of parts.preglejka){
      if(f.some(v=>v[0]<2.31))g.face(f.map(local),0x825131);
    }
    for(const y of [.302,1.608,3.019]){
      g.rod([0,y,center-2.8],[0,y+.045,center-2.8],.044,0x243338,8);
    }
  }
  for(const f of parts.plachta_a.concat(parts.plachta_b)){
    const uv=f.map(([x,y,z])=>{
      let u,v;
      if(roof){
        u=.5-z/1.52;
        v=(x-.02)/(3.3+.20*z/.76);
      }else{
        u=(.35-(x-2.8)*cos(-.6)+(z+.055)*sin(-.6))/1.86;
        v=(y-1.3)/(3.1+.4*u);
      }
      return [471+u*486,500-v*319];
    });
    g.face(f.map(local),0xffffff,uv);
  }
  const mesh=g.mesh(mat,roof?'Plachta nad táborom':'Plachta s latami');
  const attr=mesh.geometry.attributes.position;
  const xyz=attr.array.slice();
  let bend=-1,fold=1;
  function update(t,wind,reef,dt){
    const target=wind>0?1:-1;
    const turn=(target===bend?0:1-Math.exp(-dt*5));
    bend+=(target-bend)*turn;
    const fraction=reef?plan.plachta.zmensena_m2/plan.plachta.plocha_m2:1;
    fold+=(fraction-fold)*(1-Math.exp(-dt*9));
    const flex=.004+.018*Math.min(1,abs(wind)/22);
    const angle=(bend+1)*-.60;
    const cs=cos(angle),sn=sin(angle);
    const y0=1.3-draft;
    for(let i=0;i<xyz.length;i+=3){
      const x=xyz[i],y=xyz[i+1],z=xyz[i+2];
      if(y<.46){
        if(z>1.82&&x>.10&&x<.14) {
          attr.array[i]=x-.12+bend*.544;
          attr.array[i+1]=y-.05;
        }
        continue;
      }
      const l=z-(center-2.8);
      // Horizontal rotation about the mast, with a small billow in the leech.
      const gust=flex*Math.min(1,abs(l))*sin(t*3.1+z*2.82+y*1.16);
      attr.array[i]=x*cs-l*sn+gust;
      attr.array[i+1]=y>y0?y0+(y-y0)*fold:y;
      attr.array[i+2]=center-2.8+x*sn+l*cs;
    }
    attr.needsUpdate=true;
    mesh.geometry.computeVertexNormals();
  }
  return {mesh,update};
}

function ensign(mat) {
  const g=new Parts();
  const point=(u,v)=>[u,v,0];
  const uv=([u,v])=>[6+u*295,180+v*194];
  for(let i=0;i<17;i++)for(let j=0;j<5;j++){
    const f=[point(i/17,j/5),point((i+1)/17,j/5),point((i+1)/17,(j+1)/5),point(i/17,(j+1)/5)];
    g.face(f,0xffffff,f.map(uv));
  }
  const mesh=g.mesh(mat,'Slovenská vlajka');
  const position=mesh.geometry.attributes.position;
  const orig=position.array.slice();
  function update(t,speed,wind) {
    const power=Math.min(1,.035*speed+.021*abs(wind));
    const curl=.44+power*.22+.28*Math.min(1,wind/21);
    for(let i=0;i<orig.length;i+=3){
      const u=orig[i],v=orig[i+1],phase=13*u+1.6*v-8.3*t;
      const wave=(sin(phase)+.35*sin(phase*1.8))*(.012+.035*power)*u;
      position.array[i]=-.567+.019*v-u*.436*cos(curl)+wave*sin(curl);
      position.array[i+1]=1.034-.293*v-u*(.12-.081*power)+.018*u*sin(phase*.75);
      position.array[i+2]=2.421-.08*v+u*.44*sin(curl)+wave*cos(curl);
    }
    position.needsUpdate=true;
    mesh.geometry.computeVertexNormals();
  }
  return {mesh,update};
}

function bilge(width) {
  const g=new Parts();
  const rails=[-1.417,-1.12,-.915,-.58,-.32,.1,.374,.686,1.07,1.673];
  for(let i=1;i<rails.length;i++){
    const a=rails[i-1],b=rails[i];
    const r=width(a,.10)*.973,s=width(b,.10)*.973;
    g.quad([-r,0,a],[r,0,a],[s,0,b],[-s,0,b],0x508996);
  }
  // Blend on top of the opaque interior, before the river depth mask.
  const m=g.mesh(new T.MeshPhongMaterial({vertexColors:true,opacity:.8,depthWrite:false,side:T.DoubleSide,
    blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor}),'Voda v člne');
  m.castShadow=false;
  m.renderOrder=.5;
  return m;
}

function waterMask(width){
  // Close the opening just under the gunwales for the water pass only.
  // The river (order 2) can still wash over a submerged rail in a hard turn.
  const g=new Parts(),y=.244;
  const p=(s,z)=>[s*width(z,y)*.989,y,z];
  const rails=[-1.52,-1.34,-1.12,-.915,-.58,-.32,.1,.374,.686,1.07,1.673,2.104,2.284];
  for(let i=1;i<rails.length;i++){
    const a=rails[i-1],b=rails[i];
    g.quad(p(-1,a),p(1,a),p(1,b),p(-1,b),0xffffff);
  }
  const m=g.mesh(new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false}),'Prierez pod obrubou');
  m.castShadow=m.receiveShadow=false;
  m.renderOrder=1;
  return m;
}

// Equipment bought in port is visible on the actual model. Every fixed
// addition shares one geometry, with its index list changed only in port.
function fittedGear(mat,width){
  const g=new Parts(),ranges=[];
  const section=(name,draw)=>{
    const from=g.pos.length/3;
    draw();
    ranges.push({name,from,end:g.pos.length/3});
  };
  section('armor',()=>{
    for(const s of [-1,1]){
      g.block([s*.245,-.145,.362],[.041,.039,3.54],0x383c3e);
      g.rod([s*.245,-.145,-1.401],[s*.188,-.056,-1.662],.02,0x353c3e,5,.018);
      const runner=(z,y)=>[s*(width(z,y)+.006),y,z];
      for(let j=0;j<20;j++){
        const a=-1.988+j*.213,b=a+.213;
        g.quad(runner(a,.013),runner(a,.045),runner(b,.045),runner(b,.013),0x3c4748);
        if(j%2===0)g.rod(runner(a,.023),runner(a,.035),.008,0xdac194,5);
      }
      g.block([s*.388,.056,2.322],[.216,.064,.023],0x364043);
      g.rod([s*.423,.055,2.329],[s*.423,.055,2.341],.011,0xc0ad85,6);
    }
  });
  section('pump',()=>{
    g.rod([.364,.069,1.479],[.364,.115,1.479],.094,0x223337,10);
    g.rod([.364,.115,1.479],[.364,.221,1.479],.088,0xd7d5b9,10,.075);
    g.rod([.364,.221,1.479],[.364,.269,1.479],.074,0xe54422,10,.058);
    const pipe=[[.36,.157,1.48],[.468,.161,1.48],[.549,.315,1.48],
      [.602,.331,1.48],[.722,.329,1.48],[.768,.283,1.48]];
    for(let i=1;i<pipe.length;i++)g.rod(pipe[i-1],pipe[i],.023,0xd8d4b8,7);
    g.block([.627,.328,1.48],[.042,.059,.054],0x272d2e);
    g.rod([.752,.297,1.48],[.774,.274,1.48],.027,0x242a2c,7);
  });
  section('prop',()=>{
    // Brass propeller and the matching gold identification bands.
    g.rod([0,-.116,2.472],[0,-.116,2.592],.029,0xe0a44c,9,.022);
    for(let j=0;j<3;j++){
      const a=j*tau/3;
      const p=(r,t,z)=>[cos(a+t)*r,sin(a+t)*r-.116,z];
      g.quad(p(.01,0,2.527),p(.099,.106,2.521),p(.089,.72,2.56),p(.014,.94,2.551),0xe5a344);
    }
    for(const s of [-1,1]){
      g.block([s*.081,.359,2.595],[.013,.071,.011],0xffc241);
      g.block([s*.044,.537,2.437],[.026,.007,.176],0xffba39);
    }
    g.rod([0,.146,2.456],[0,.177,2.456],.063,0xd79c43,9);
  });
  section('rope',()=>{
    g.block([-.40,.092,1.154],[.178,.045,.244],0x263839);
    for(let k=0;k<4;k++){
      const a=1.094+k*.039;
      g.rod([-.402,.189,a],[-.402,.189,a+.043],.087,0xd7b375,10);
    }
    for(const z of [1.078,1.253])g.rod([-.402,.189,z],[-.402,.189,z+.015],.101,0x313a3d,10);
    g.rod([-.402,.189,1.055],[-.402,.189,1.275],.029,0xbb8344,8);
  });
  section('tackle',()=>{
    for(const y of [.394,1.072]){
      g.rod([.041,y,-.52],[.106,y,-.52],.052,0xefaf4b,10);
      g.rod([.104,y,-.52],[.114,y,-.52],.038,0x264445,10);
      g.rod([0,y,-.52],[.046,y,-.52],.024,0x485453,6);
    }
    for(const z of [-.566,-.491])g.rod([.086,.395,z],[.086,1.076,z],.007,0xd2a053,6);
  });
  const mesh=g.mesh(mat,'Výbava z prístavu');
  const geo=mesh.geometry;
  const index=new T.Uint16BufferAttribute(new Uint16Array(geo.attributes.position.count),1);
  geo.setIndex(index);
  let flags=-1;
  function update(gear,sailing){
    let mask=0;
    for(let i=0;i<ranges.length;i++){
      const {name}=ranges[i];
      if(name==='tackle'?sailing&&gear.includes('rope'):gear.includes(name))mask|=1<<i;
    }
    if(mask===flags)return;
    flags=mask;
    mesh.visible=mask!==0;
    let count=0;
    for(let i=0;i<ranges.length;i++){
      if(!(mask&(1<<i)))continue;
      const {from,end}=ranges[i];
      for(let v=from;v<end;v++)index.array[count++]=v;
    }
    geo.setDrawRange(0,count);
    index.needsUpdate=true;
  }
  return {mesh,update};
}

const NO_GEAR=[];
function makeBoat(){
  const root=new T.Group();
  root.name='Člnota';
  const base=readParts(shell),cloth=readParts(rig),cover=readParts(canopy);
  const texture=paintSheet();
  const solid=new T.MeshLambertMaterial({vertexColors:true,map:texture,side:T.DoubleSide});
  const width=hullWidths(base);
  const body=hull(base,solid,width),outboard=motor(base,solid),flag=ensign(solid),flood=bilge(width);
  const crew=buildCrew(new Parts(),base.padla,solid,plan,center);
  const sail=fitRig(cloth,false,solid),roof=fitRig(cover,true,solid);
  const upgrades=fittedGear(solid,width),mask=waterMask(width);
  root.add(body,outboard,flag.mesh,crew.mesh,sail.mesh,roof.mesh,flood,upgrades.mesh,mask);
  let prev='';
  function update({time=0,dt=0,mode='paddle',speed=0,steer=0,lean=0,wind=0,showCrew=true,water=0,stroke=.6,gear=NO_GEAR,bailing=0}={}){
    crew.mesh.visible=!!showCrew;
    sail.mesh.visible=mode==='sail'||mode==='reef';
    roof.mesh.visible=mode==='roof';
    flood.visible=water>1;
    if(flood.visible){
      flood.position.y=.068+water*.00142+.003*sin(time*4);
      flood.rotation.z=lean*.032;
    }
    upgrades.update(gear,sail.mesh.visible);
    if(crew.mesh.visible)crew.update(time,dt,mode,speed,steer,lean,stroke,bailing,gear.includes('paddle'));
    flag.update(time,speed,wind);
    if(sail.mesh.visible)sail.update(time,wind,mode==='reef',prev==='sail'||prev==='reef'?dt:1);
    outboard.position.y=mode==='motor'?.002*sin(time*72):0;
    prev=mode;
  }
  update();
  function dispose(){
    root.removeFromParent();
    root.traverse(m=>{m.geometry?.dispose();m.skeleton?.dispose();});
    texture?.dispose();solid.dispose();flood.material.dispose();mask.material.dispose();
    root.clear();
  }
  return {root,update,dispose};
}

return {makeBoat};})();
return {m,Sound:m.audio.Sound,makeBoat:kan=>(kan===false?m.boatBez:m.boat).makeBoat()};})();
