// Reproduces the game comparison in michallences1-debug/clnota at 32c52ae.
// See hra/fyzika.js, nastroje/optimalizuj.js and plan/optimalizacia.md.
// Keep this reference scenario independent of live conditions, current,
// crew inputs and the real-time pressure diagnostic. Units are in docs/porovnanie.md.
import {valid,design,dryHull} from './config.js';
import {plyFactor} from './loads.js';

const {abs,atan,cos,exp,floor,max,min,PI,round,sin,sqrt}=Math;
const degree=PI/180,gravity=9.81,rho=1000;
const crew=3,person=90,thrust=crew*27;
const standardHull=110,standardCargo=124,standardKg=standardHull+crew*person+standardCargo;
const dt=1/40,slice=dt/2;

export const planLimits=Object.freeze({
  dry:122,speedRatio:.95,rib100:1,bottom100:1,water:40
});
export const planConditions=Object.freeze({
  source:'32c52ae',people:crew,person,cargo:standardCargo,cargoHeight:.41,
  thrust,wind:12,gust:.45,seconds:90,height:.8,period:3.2,
  angles:Object.freeze([45,90,135]),fetch:400,checkSpeed:1.8,
  woodFraction:.8,skinRef:20,ribRef:22
});

// The planning script widens the wetted-surface friction term only.
// Its quoted paddling speed is the equilibrium at a steady 81 N.
function resistance(mass,extra){
  const skin=16*(mass/standardKg)**.6*(1+extra/1.3);
  const waves=mass*gravity*.035,c=sqrt(gravity*4.2);
  return u=>Math.sign(u)*(skin*u*u+waves*(abs(u)/c/.4)**6);
}
function equilibrium(drag){
  let a=0,b=6;
  for(let i=0;i<30;i++){
    const u=(a+b)*.5;
    if(drag(u)<thrust)a=u;
    else b=u;
  }
  return 3.6*a;
}
const originalSpeed=equilibrium(resistance(standardKg,0));

// Parallel-axis theorem for a batten with one tributary strip of skin.
// The plan assumes perfect shear transfer and the same elastic modulus.
function section(p){
  const t=p.skin*.001,w=p.ribWidth*.001,h=p.ribHeight*.001,b=p.ribSpace*.001;
  const skin=b*t,batten=w*h;
  const arm=(t+h)*.5;
  const centre=t*.5+arm*batten/(skin+batten);
  const inertia=(skin*t*t+batten*h*h)/12+arm*arm*skin*batten/(skin+batten);
  const ribModulus=inertia/(t+h-centre);
  const ply=plyFactor(p.plies,p.outerAcross);
  // Transverse sheet moment uses /12 even on freely supported battens.
  const bottomPerPa=b*b*ply/(2*t*t*planConditions.skinRef*1e6);
  const ribPerPa=b*p.ribSpan**2/((p.fixed?12:8)*ribModulus*planConditions.ribRef*1e6);
  return {ply,centre,inertia,ribModulus,bottomPerPa,ribPerPa};
}
function loadAt(section,mass,draft,H){
  const head=1.5*rho*gravity*draft;
  const factor=min(.75,.1+.52*sqrt(H));
  const wave=500*(2.4*mass**.33+20)*factor*(1+.06*planConditions.checkSpeed);
  // Apply the 20 % reduction in assumed wood strength exactly once.
  const pressure=max(head,wave)/planConditions.woodFraction;
  return {pressure:pressure/1000,bottom:pressure*section.bottomPerPa,rib:pressure*section.ribPerPa};
}

// Local FYZ and 32c52ae use the same station polygons and displacement
// solver. Give a fresh hull the desired displacement, then correct its
// centres of gravity and righting curve without changing the live models.
function hullAt(vah,p,dry,cargo,cargoHeight,litres){
  const mass=dry+crew*person+cargo+litres;
  const kg=(dry*.24+crew*person*.56+cargo*cargoHeight+litres*.12)/mass;
  const hull=vah.F.cln(vah.D.cln.tvar,{
    ludia:crew,naklad:mass-crew*person-standardHull,plachta:0,lano:1,
    sirka:p.widthExtra,vyska:p.heightExtra,kanVon:p.tankOffset,kanistre:p.tanks,
    trupKg:standardHull,voda:0,nakladZ:.41
  });
  const shift=mass*gravity*(hull.KG-kg);
  hull.KG=kg;hull.odpor=resistance(mass,p.widthExtra);
  for(let i=0;i<hull.krivka.length;i++){
    const theta=i*degree;
    const free=litres>1?min(.33,.26*Math.tan(theta)/(litres/rho)):0;
    hull.krivka[i].M+=shift*sin(theta)-litres*gravity*free*cos(theta);
  }
  const curve=hull.krivka;
  hull.moment=angle=>{
    const heel=abs(angle)/degree,deg=min(39.99,heel),i=floor(deg);
    const m=curve[i].M+(curve[i+1].M-curve[i].M)*(deg-i);
    return Math.sign(angle)*m*(heel>40?max(-.4,1-(heel-40)/32):1);
  };
  return hull;
}

function condition(t){
  const g=.55*sin(.47*t)+.3*sin(1.13*t+1)+.15*sin(2.3*t+2);
  return planConditions.wind*(1+planConditions.gust*(max(0,(1+g)*.5))**1.6);
}

const stations=[[0,.60,.42],[1.5,.675,.433],[2.9,.62,.471],[4.4,.15,.566]];
const rim=stations.flatMap(([x,y,z])=>[1,-1].map(side=>({
  x:x-2.15,y:y*side,z,span:x===4.4?.35:.9
})));
const probes=[[2,0],[-2,0],[0,0],[0,.6],[0,-.6],...rim.map(({x,y})=>[x,y])];
const harmonics=[
  [.76,.55,.16,0],[.91,.95,-.22,2.1],[1.04,1,.04,4.4],
  [1.20,.7,.34,1.2],[1.46,.42,-.42,5.3]
];
const norm=planConditions.height/(4*sqrt(harmonics.reduce((sum,h)=>sum+h[1]**2,0)/2));

// The reference keeps heading zero and starts at zero yaw rate. Its yaw
// controller therefore stays at zero. Probe offsets can be precomputed.
function sea(direction){
  const dx=cos(direction*degree),dz=sin(direction*degree);
  const waves=harmonics.map(([frequency,weight,offset,phase])=>{
    const w=2*PI/planConditions.period*frequency,k=w*w/gravity;
    const kx=k*(dx*cos(offset)-dz*sin(offset)),kz=k*(dx*sin(offset)+dz*cos(offset));
    const a=norm*weight;
    return {w,kx,kz,phase,probe:probes.map(([x,z])=>{
      const angle=kx*x+kz*z;
      return [a*cos(angle),-a*sin(angle)];
    })};
  });
  return {dx,dz,waves};
}
const seas=planConditions.angles.map(sea);
const rise=1-exp(-dt/.14),lean=1-exp(-dt/.22);
function heights(waves,x,z,t,out,start,end){
  out.fill(0,start,end);
  for(const w of waves){
    const angle=w.kx*x+w.kz*z-w.w*t+w.phase;
    const c=cos(angle),s=sin(angle);
    for(let i=start;i<end;i++)out[i]+=c*w.probe[i][0]+s*w.probe[i][1];
  }
}

// Heading is held along +X. The two 12.5 ms steps evaluate apparent wind,
// then forward, sideways and roll acceleration in that order. Unlike the
// live skiff, this particular benchmark applies a constant paddle thrust.
function storm(F,model,{dx,dz,waves},index,trace){
  const sample=trace?[]:undefined;let frame=0;
  let x=0,z=0,u=0,s=0,roll=0,rate=0,heave=0,pitch=0,litres=0;
  let margin=Infinity,angle=0,water=0,loss='',elapsed=0;
  const surface=new Float64Array(probes.length);
  for(let t=0;t<planConditions.seconds;t+=dt){
    const B=model(litres),wind=condition(t);
    heights(waves,x,z,t,surface,0,5);
    const average=(surface[0]+surface[1]+surface[2]+surface[3]+surface[4])*.2;
    heave+=(average-heave)*rise;
    pitch+=(atan((surface[0]-surface[1])*.25)-pitch)*lean;
    const slope=atan((surface[4]-surface[3])/1.2);
    for(let sub=0;sub<2;sub++){
      const load=F.vietorNaCln(B,wind*dx-u,wind*dz-s);
      x+=u*slice;
      z+=s*slice;
      u+=(thrust+load.X-B.odpor(u))/(B.m*1.05)*slice;
      s+=(load.Y+F.bocny(B,u,s))/(B.m*1.6)*slice;
      rate+=(load.naklon-B.moment(roll-slope)-260*rate)/(B.m*.3)*slice;
      roll+=rate*slice;
    }
    heights(waves,x,z,t,surface,5,probes.length);
    const cp=cos(roll),sp=sin(roll),tilt=sin(pitch);
    let flow=0,localMargin=Infinity;
    for(let i=0;i<rim.length;i++){
      const r=rim[i];
      const free=heave+(r.z+B.vyska-B.ponor)*cp-r.y*sp+r.x*tilt-surface[5+i];
      margin=min(margin,free);localMargin=min(localMargin,free);
      if(free<0)flow+=1.7*min(.4,-free)**1.5*r.span;
    }
    litres=max(0,litres+(rho*flow-(litres>12?.9:0))*dt);
    angle=max(angle,abs(roll)/degree);
    water=max(water,litres);
    elapsed=min(planConditions.seconds,t+dt);
    if(abs(roll)>65*degree)loss='prevrátený';
    else if(litres>420)loss='zaplavený';
    if(trace&&(frame++%4===0||loss||elapsed===planConditions.seconds)){
      sample.push([elapsed,roll/degree,localMargin*100,litres,wind*3.6]);
    }
    if(loss)break;
  }
  return {bearing:planConditions.angles[index],angle,water,margin:margin*100,elapsed,loss,...(trace?{sample}:{})};
}

// Freeze the plan inputs even when the defaults for a new game change.
const baseline=Object.freeze({
  widthExtra:0,heightExtra:0,tanks:true,tankOffset:0,adjustHull:true,
  skin:9,plies:5,outerAcross:false,ribWidth:45,ribHeight:20,
  ribSpace:250,ribSpan:1,fixed:false
});

export function* planVariants(){
  for(const widthExtra of [0,.1,.2])
    for(const heightExtra of [0,.05,.1])
      for(const tankOffset of [0,.1])
        for(const [ribWidth,ribHeight] of [[45,20],[20,45],[45,30],[45,40]])
          for(const skin of [9,12])
            yield {...baseline,widthExtra,heightExtra,tankOffset,ribWidth,ribHeight,skin};
}

export function planRank(a,b){
  return Number(b.passes)-Number(a.passes)||b.score-a.score;
}

// Only the optional third argument may alter the benchmark payload, for
// the two isolated load changes at the end of plan/optimalizacia.md.
export function planCheck(vah,proposal={},payload={}){
  const p={...baseline,hullMass:standardHull};
  for(const key of Object.keys(baseline)){
    if(key!=='adjustHull'&&valid(key,proposal?.[key]))p[key]=proposal[key];
  }
  const cargo=valid('cargo',payload?.cargo)?payload.cargo:standardCargo;
  const cargoHeight=valid('cargoHeight',payload?.cargoHeight)?payload.cargoHeight:planConditions.cargoHeight;
  const dry=dryHull(p),states=[];
  const model=litres=>{
    const i=min(14,round(litres/30));
    return states[i]??=hullAt(vah,p,dry,cargo,cargoHeight,i*30);
  };
  const B=model(0),F=vah.F;
  const mean=equilibrium(B.odpor);
  const wind=F.hranica({...B,plachta:2},planConditions.gust,U=>F.vlny(U,planConditions.fetch).H)*3.6;
  const heel=B.naklon(2*person*gravity*.45);
  const runs=seas.map((s,i)=>storm(F,model,s,i,!!payload.trace));
  const margin=min(...runs.map(r=>r.margin));
  const water=max(...runs.map(r=>r.water));
  const angle=max(...runs.map(r=>r.angle));
  const loss=runs.find(r=>r.loss)?.loss??'';
  const beam=section(p);
  const half=loadAt(beam,B.m,B.ponor,.5),full=loadAt(beam,B.m,B.ponor,1);
  const violations=[];
  if(loss)violations.push('loss');
  if(dry>planLimits.dry)violations.push('dry');
  if(mean<originalSpeed*planLimits.speedRatio)violations.push('speed');
  if(full.rib>planLimits.rib100)violations.push('rib100');
  if(full.bottom>planLimits.bottom100)violations.push('bottom100');
  if(water>planLimits.water)violations.push('water');
  const score=wind+max(-30,margin)-.5*(dry-standardHull);
  return {
    design:design(p),dry,mass:B.m,cargo,cargoHeight,draft:100*B.ponor,free:100*B.volny,
    mean,wind,heel,margin,water,angle,loss,runs,plyFactor:beam.ply,
    rib50:half.rib,rib100:full.rib,bottom50:half.bottom,bottom100:full.bottom,
    pressure50:half.pressure,pressure100:full.pressure,baselineSpeed:originalSpeed,
    passes:!violations.length,violations,score
  };
}
