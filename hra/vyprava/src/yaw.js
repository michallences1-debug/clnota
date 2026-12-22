// Plan coordinates in metres: x forward from the transom, y to starboard.
// Positive torque rotates the bow to starboard (clockwise on the chart).
// The shared FYZ angle is mathematical, hence the minus sign on ship.w.
import plan from '../../../model/cln-data.json' with {type:'json'};
import {paddleLength} from './paddle.js';
import {boardEffect,boardShape,fullBoardForce} from './board.js';

const {abs,min,max,sin,cos,sqrt,hypot}=Math;
const numeric=(v,defaultValue=0)=>Number.isFinite(v)?v:defaultValue;
const limit=(v,a,b)=>max(a,min(v,b));
const stations=plan.sedadla_x_od_zrkadla;

const cache=new WeakMap();

export function freshTurn(){
  return {rate:0,accel:0,paddle:0,wind:0,sail:0,water:0,steering:0,damping:0,net:0,centre:0,inertia:0,capacity:0,required:0};
}

export function yawMoment(x,y,forward,starboard,centre=0){
  return (x-centre)*starboard-y*forward;
}

// Approximate the pressure centre by the middle of the immersed blade,
// limited to the wooden blade's 38 cm length from the tip. Submergence and
// feather/recovery are accounted for in the caller's signed force.
export function bladeLoad(p,forward,side,surface,out={}){
  const n=surface;
  const vertical=n.x*(p.ax-p.bx)+n.y*(p.ay-p.by)+n.z*(p.az-p.bz);
  const fraction=.5*min(.38/paddleLength,max(0,p.depth)/max(.001,vertical));
  const x=p.station+fraction*(p.bz-p.az);
  const y=p.across+fraction*(p.ax-p.bx);
  out.station=x;out.across=y;out.side=side;
  out.moment=yawMoment(x,y,forward,side);
  return out;
}

// Cached on the dry hull object, which is replaced on a geometry/load edit.
// A new dry draft or additional centimetres of bilge water change the immersed
// silhouette. Do not copy the full hydrostatic table into a network packet.
function sectionHeight(line,x){
  let j=1;
  while(j<line.length-1&&line[j][0]<x)j++;
  const a=line[j-1],b=line[j],f=limit((x-a[0])/(b[0]-a[0]),0,1);
  return (a[2]+f*(b[2]-a[2]))*.001;
}

function hullData(s,b){
  const base=s.vah.models[s.power],p=s.config||{};
  const prior=cache.get(base),board=s.hydro?.board;
  const effect=boardEffect(b,board),station=numeric(board?.station,boardShape.x);
  if(prior&&prior.mass===b.m&&prior.draft===b.ponor&&prior.trimA===p.trimA&&prior.trimB===p.trimB&&prior.trimC===p.trimC&&
    prior.effect===effect&&prior.station===station)return prior;
  const G=base.tvar??s.vah.D.cln.tvar,depth=b.ponor;
  // Same 10 cm longitudinal stations as FYZ.cln. Accumulate first area
  // moments separately above and below the waterline.
  let wet=0,wetX=0,dry=0,dryX=0;
  const strips=[];
  function append(x,area){
    wet+=area;wetX+=area*x;
    strips.push([x,area]);
  }
  for(let i=0;i<46;i++){
    const x=(i+.5)*.1;
    const floor=x<4.34?sectionHeight(G.C,x*1000):.14+1.53*(x-4.34);
    const rail=sectionHeight(G.S,x*1000)+numeric(b.vyska);
    const above=.1*max(0,rail-max(floor,depth));
    dry+=above;dryX+=above*x;
    append(x,.1*max(0,min(rail,depth)-floor));
  }
  // The paired 40 mm runners share a projected silhouette. The board in
  // the sailing plan spans 1.81 to 2.15 m, with a 30 cm foot at -0.48 m.
  for(let i=0;i<36;i++)append((i+.5)*.1,.04*.1);
  if(effect)append(station,.32*limit(depth+boardShape.foot-boardShape.y,0,1)*effect);
  const centre=wetX/wet;
  const n=b.ludia;
  const sideArea=4.7*max(.1,b.volny),can=b.kanistre?.25:0;
  const seats=stations.zadak+(n>1?stations.hacik:0)+(n>2?stations.stred:0);
  const air=(sideArea*dryX/max(.01,dry)+.42*seats+can*1.98)/(sideArea+.42*n+can);
  let second=0;
  for(const [x,area] of strips){
    const d=abs(x-centre),m=area*d*d;
    second+=m;
  }
  const density=numeric(p.density,1000);
  // Parallel-axis sum. The crew and outboard live on known stations, other
  // cargo is distributed under the benches, and entrained water adds inertia.
  const length=4.7,width=1.35+numeric(b.sirka);
  const crewA=numeric(p.massA,90),crewB=n>1?numeric(p.massB,90):0,thirdSeat=n===3?numeric(p.massC,90):0;
  const motor=p.motor===false?0:numeric(p.motorMass,b.motor?27:0);
  const floats=b.kanistre?numeric(p.tankMass,8):0;
  const flood=max(0,b.m-base.m);
  const cargo=numeric(p.cargo,89);
  const structure=max(1,b.m-crewA-crewB-thirdSeat-motor-floats-flood-cargo);
  const point=(m,x,y=0)=>m*((centre-x)**2+y*y);
  const inertia=structure*(length*length+width*width)/12+point(structure,2.1)+
    point(crewA,stations.zadak,numeric(p.trimA))+point(crewB,stations.hacik,numeric(p.trimB))+
    point(thirdSeat,stations.stred,numeric(p.trimC))+point(motor,-.115)+point(floats,1.98,.885+numeric(b.kanVon)+numeric(b.sirka)*.5)+
    (cargo+flood)*(2.8**2+1)/12+point(cargo+flood,2.03)+.55*b.m*second/wet;
  const data={centre,air,inertia,density,draft:b.ponor,mass:b.m,trimA:p.trimA,trimB:p.trimB,trimC:p.trimC,effect,station};
  cache.set(base,data);
  return data;
}

// One backward Euler step for I dr/dt = torque - d1*r - d2*|r|*r.
// This form of the quadratic root avoids cancellation close to rest. A
// freely rotating hull decays monotonically even with strong damping.
export function yawStep(rate,torque,inertia,d1,d2,dt){
  if(!(dt>0)||!(inertia>0))return rate;
  const a=inertia+dt*d1,c=inertia*rate+dt*torque;
  return 2*c/(a+sqrt(a*a+4*dt*d2*abs(c)));
}

// Reference estimates from project 732e6d1, hra/fyzika.js, with signed
// astern thrust and no stationary rudder torque from a neutral outboard.
// The effective turn input and all results here are positive to starboard.
export function steeringCapacity(speed,motorN=0,motor=false,sweeps=1){
  const blade=60*min(9,speed*speed);
  if(!motor)return 110*sweeps+blade;
  const wash=motorN*sin(35*Math.PI/180)*1.87;
  const foil=Math.sign(speed)*(blade+110*min(1,abs(speed)));
  return wash+foil;
}

// Add only moments. Translation, aerodynamic forces, heel and propulsion
// stay in the shared project integrator. Each call spans at most 1/60 s.
export function updateTurn(s,b,keys,v,wx,wy,oldRate,dt){
  const t=s.turn??(s.turn=freshTurn());
  const h=hullData(s,b),c=h.centre;
  const ship=s.ship,u=ship.u,drift=ship.s;
  t.centre=c;t.inertia=h.inertia;
  t.paddle=(keys.paddleMoment||0)-c*(keys.paddleSide||0);
  // A positive lateral force forward of the resistance centre pushes
  // the bow right. The same side force at the transom pushes it left.
  t.wind=(h.air-c)*v.hullY;
  t.sail=0;
  if(b.plachta&&v.vietor.plachta){
    // Mast station 2.80, centre of effort 2.22 with the boom centred.
    // The aft offset rotates with the signed boom. Include the horizontal
    // lever of the driving force as well as that of the side force.
    const a=v.vietor.rahno,arm=2.80-2.22;
    const z=s.vah.F.PLACHTA[b.plachta].z+b.stoziar;
    const x=2.80-arm*cos(a),y=arm*sin(a)+z*sin(s.roll);
    // Trim can choose either tack in exactly axial wind. Bearing controls
    // resolve whole degrees. Keep the first degree centred, then interpolate
    // smoothly over the next six instead of jumping to either side.
    const side=limit((abs(wy)/max(.001,hypot(wx,wy))-.01745)/.10453,0,1);
    t.sail=yawMoment(x,y,v.sailN,v.sailY,c)*side*side*(3-2*side);
  }
  // Hull drag, board lift and the moment due to oblique flow are distinct
  // from yaw damping. The 2.2 m hull pressure station and 0.35 factor are
  // estimates in the project reference, not measured hydrodynamic data.
  const fullBoard=fullBoardForce(s.vah.F,b,u,drift);
  const hull=s.vah.F.bocny(b,u,drift)-fullBoard;
  t.water=(2.20-c)*hull+(h.station-c)*h.effect*fullBoard-.35*.55*b.m*u*drift;
  // Legacy saves without seat controls use a paired bow-and-stern pivot.
  const paired=keys.blades&&keys.paddleN===undefined&&b.ludia>1;
  const full=steeringCapacity(u,v.motorN,keys.motor,paired?2:1);
  const control=numeric(keys.steer);
  let authority=0;
  if(keys.motor||b.plachta&&!keys.blades){
    authority=full;
  }else if(keys.blades){
    // A real crew's 110 Nm steering stroke is already included with
    // the individual blade loads. Add only a trailing blade's drag here.
    authority=keys.paddleN===undefined?full:full-110;
  }
  t.capacity=keys.motor||b.plachta||keys.blades?abs(full):0;
  t.steering=control*authority;
  const passive=t.paddle+t.wind+t.sail+t.water;
  t.required=abs(passive)<1e-8?0:t.capacity?limit(-passive/full,-9,9):-9*Math.sign(passive);
  const density=h.density*.001;
  const d1=density*(120+4600*b.ponor*abs(u)),d2=density*4900*b.ponor;
  const drive=passive+t.steering;
  t.rate=yawStep(oldRate,drive,h.inertia,d1,d2,dt);
  t.damping=-(d1+d2*abs(t.rate))*t.rate;
  t.net=drive+t.damping;
  t.accel=t.net/h.inertia;
  return t;
}
