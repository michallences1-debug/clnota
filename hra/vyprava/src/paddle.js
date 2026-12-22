// Shared by the simulation server and the animated crew. SI throughout.
// The drawing measures +X from the transom towards the bow and +Z to
// starboard. The boat renderer is centred at station 2.28, +Y up, -Z bow.
import plan from '../../../model/cln-data.json' with {type:'json'};

const {sin,cos,sqrt,PI,min,max,abs}=Math;
const reference=plan.rozmery.ponor_plny;
const centre=plan.rozmery.dlzka/2-.07;
const {zadak,hacik,stred}=plan.sedadla_x_od_zrkadla;
export const paddleLength=1.381;
const lengthSq=paddleLength**2;

// Logical seats are stern, bow, optional middle. In a pair the bow
// paddles to starboard. With three, the middle takes that side and the
// bow changes to port. The rail clearance includes the
// shaft radius and a small gap. Sweeps stay between the flotation tanks.
// Per side, in metres at the shaft crossing on each bench (S profile
// of plan 2 minus plan 1 at x = .58, 3.32, 2.00 m respectively).
const raisedRail=[[.02093,.05001],[.02305,.04892],[.02004,.04978]];
const benches=[
  {x:zadak,side:-1,base:.309,reach:.216,sweep:.348,railX:.688,railY:.300},
  {x:hacik,side: 1,base:.259,reach:.318,sweep:.242,railX:.656,railY:.357},
  {x:stred,side: 1,base:.259,reach:.255,sweep:.282,railX:.716,railY:.322},
];

export function paddleSide(seat,people=2){
  return seat===1&&people===3?-1:(benches[seat]||benches[0]).side;
}

// In a three-seat boat the two port blades are almost three metres
// apart. Do not copy the instantaneous stern wave to the bow. Legacy
// snapshots without the extra samples still have both side readings.
export function paddleWave(seat,side,water){
  if(seat===2&&Number.isFinite(water.middleWave))return water.middleWave;
  if(seat===1&&side<0&&Number.isFinite(water.bowWave))return water.bowWave;
  return (side<0?water.leftWave:water.rightWave)??0;
}

// Signed transverse first moment in kg m. Positive to starboard.
export function crewMoment(config,crew,lean=0){
  const people=config?.people??2;
  const a=(config?.massA??90)*(.35*(crew?.[0]?.lean??lean)+(config?.trimA??0));
  const b=people>1?(config?.massB??90)*(.35*(crew?.[1]?.lean??lean)+(config?.trimB??0)):0;
  const c=people===3?(config?.massC??90)*(.35*(crew?.[2]?.lean??lean)+(config?.trimC??0)):0;
  return a+b+c;
}

// Solve the reachable upper grip using the same Z-X-Y shoulder rotation
// as the rig. The grip can slide back towards the chest when the rower
// leans away. No idle animation or wall clock affects the propulsive force.
function grip(out,s,x,y,z){
  const u=cos(out.twist),v=sin(out.twist),c=cos(out.pitch),d=sin(out.pitch);
  const a=cos(out.tilt),b=sin(out.tilt);
  const dx=-.205*s*u-.001*v,dz=.205*s*v-.001*u,dy=.479*c-dz*d;
  const sx=out.torsoX+a*dx-b*dy,sy=out.torsoY+b*dx+a*dy,sz=out.torsoZ+.479*d+dz*c;
  const r2=(x-sx)**2+(y-sy)**2+(z-sz)**2;
  const f=r2>.651**2?.651/sqrt(r2):1;
  out.ax=sx+(x-sx)*f;
  out.ay=sy+(y-sy)*f;
  out.az=sz+(z-sz)*f;
}

// Intersect the sphere swept out by the rigid paddle with the desired
// depth plane at a prescribed station. In calm water, a full drive aims
// for 25.5 cm of vertical tip immersion on an inclined 38 cm blade.
// At extreme heel, trim or freeboard the rail is a hard stop, so the tip
// may miss the water even during a nominal power stroke.
function immerse(out,s,z,depth,bench,nx,ny,nz,level,halfGain,rise){
  const {ax,ay,az}=out;
  const radius=sqrt(max(0,lengthSq-(z-az)**2));
  const norm=max(.001,sqrt(nx*nx+ny*ny));
  const tx=s*nx/norm,ty=ny/norm;
  const travel=(level-depth-nx*ax-ny*ay-nz*z)/norm;
  const along=min(radius,max(-radius,travel));
  const across=sqrt(max(0,radius*radius-along*along));
  let dx=tx*along+ty*across;
  let down=tx*across-ty*along;
  // All three seats are aft of the 1.20 m bow taper. Use the actual
  // gunwale displacement at the seat, retaining the original clearance.
  const edge=max(.01,bench.railX+halfGain-s*ax),height=max(.01,ay-bench.railY-rise);
  if(dx*height<edge*down||dx<0){
    const scale=radius/sqrt(edge*edge+height*height);
    dx=scale*edge;down=scale*height;
  }
  out.bx=ax+s*dx;
  out.by=ay-down;
  out.bz=z;
  out.station=centre-z;
  out.across=out.bx;
  out.targetDepth=max(0,depth);
  out.depth=max(0,level-nx*out.bx-ny*out.by-nz*z);
  // A nominal stroke curve already accounts for entry and recovery.
  // This factor applies only the fractional loss of contact due to reach.
  out.efficiency=depth>1e-6?min(1,out.depth/depth):0;
  return out;
}

// phase is an unsigned cycle, 0 at entry and .5 at release. Reverse
// swaps the direction of travel only. Positive roll lowers the starboard
// rail, positive pitch raises the bow. Heave and wave heights are up.
// The renderer can supply its local water plane directly via surface.
export function paddleStroke({
  seat=0,phase=0,stroke=1,lean=0,trim=0,reverse=false,steer=0,
  draft=reference,roll=0,pitch=0,heave=0,leftWave=0,rightWave=0,
  planV2=false,widthExtra=0,heightExtra=0,people=2,bowWave,middleWave,
  mode='paddle',side,effort,direction,stretch=0,release=0,surface
}={},out={}){
  const bench=benches[seat]||benches[0];
  const s=side??paddleSide(seat,people),source=seat===0?-1:1;
  const row=mode==='paddle',cycle=phase*2*PI;
  const active=effort??Number(stroke>.014);
  const drive=row?active*sin(cycle)-(1-active)*.73:0;
  const reach=row?active*cos(cycle)*(direction??(reverse?-1:1)):0;
  const inside=max(0,s*steer),work=(.68+.32*stroke)*(1-.57*inside);
  const opposing=row&&s*lean<0,pull=max(0,drive);
  const brace=row?max(0,-s*trim)*(.4+.47*pull):0;
  const motor=seat===0&&mode==='motor';
  out.drive=drive;out.reach=reach;
  out.tilt=(-lean*(opposing?.234:.375)-steer*.039-s*(drive*.065*work+.078*pull+brace))*
    (1-stretch)-stretch*.451*source;
  out.pitch=-.118-.097*reach*work*(1-release)+(motor?.102:0);
  out.twist=-s*.136*reach*(1-release)-steer*.062-.413*stretch*source;
  out.torsoX=trim+lean*(opposing?.039:.071)*(1-stretch)+stretch*.063*source;
  if(motor)out.torsoX+=max(0,-trim)*.53*(1-stretch);
  out.torsoY=bench.base-reference+.023;
  out.torsoZ=centre-bench.x;
  if(!row){
    out.station=bench.x;out.across=trim;
    out.depth=out.targetDepth=out.efficiency=0;
    return out;
  }
  const rail=(surface?.planV2??planV2)?raisedRail[seat]:null;
  const halfGain=.5*min(.2,max(0,surface?.widthExtra??widthExtra))+(rail?.[0]??0);
  const rise=min(.15,max(0,surface?.heightExtra??heightExtra))+(rail?.[1]??0);
  // A wider, taller side calls for more outward lean and a higher grip.
  // Limit the reach with the same shoulder sphere, then let the rail stop
  // the shaft if a short paddle can no longer reach the desired depth.
  const clear=1-stretch;
  out.tilt-=s*(.55*halfGain+.41*rise)*clear;
  const lateral=lean*(opposing?.056:.126)+trim*.75+s*(.82*halfGain+.54*rise)*clear;
  const height=(seat===0?.801:.781)-.035*drive-.075*(1-active);
  grip(out,s,s*(.261+.018*reach+.039*pull)+lateral,height+.06*s*lean+(.45*rise+.08*halfGain)*clear,
    out.torsoZ-(seat===2?.282:.362)-.047*reach+.041*abs(lean));
  const depth=drive>0?drive*(.185+.07*stroke)*(1-.53*inside):.35*drive;
  const z=out.torsoZ-bench.reach-bench.sweep*reach*work+.014*steer*pull;
  if(surface){
    const n=surface.normal;
    const level=surface.offset+paddleWave(seat,s,surface);
    return immerse(out,s,z,depth,bench,n.x,n.y,n.z,level,halfGain,rise);
  }
  const level=draft-reference-heave+paddleWave(seat,s,{leftWave,rightWave,bowWave,middleWave});
  const c=cos(pitch);
  return immerse(out,s,z,depth,bench,-sin(roll)*c,cos(roll)*c,-sin(pitch),level,halfGain,rise);
}
