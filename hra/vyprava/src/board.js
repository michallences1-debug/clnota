// Plan coordinates in metres. This file is shared by the independent
// Node simulator, the depth gauge and the moving Three.js leeboard.
import plan from '../../../model/cln-data.json' with {type:'json'};

const {abs,cos,sin,PI,min,max,sign}=Math;
const clip=(x,l,h)=>max(l,min(h,x));
const num=(x,otherwise=0)=>Number.isFinite(x)?x:otherwise;
const pivot=plan.rozmery.dlzka*.5-.07,datum=plan.rozmery.ponor_plny;
export const boardShape=Object.freeze({
  x:1.98,y:.400,across:.715,thickness:.024,head:.120,foot:.880,top:.340,bottom:.300
});
// Both plan drawings put the skeg 150 mm below the hull, with a
// propeller spanning +20 to -130 mm. The OBJ ends at the waterline.
export const motorShape=Object.freeze({
  hubX:-.285,hubY:-.055,radius:.075,swivel:-.153,steering:.226,
  // X, Y, estimated half-thickness at each vertex of the side view.
  leg:[[-.215,-.04,.028],[-.270,-.110,.010],[-.190,-.150,.005],
       [-.110,-.060,.016],[-.110,.152,.04],[-.190,.152,.04]]
});
export const taperStart=3.16,taperEnd=3.69;
export const pitchFactor=x=>1-.2*clip((x-taperStart)/(taperEnd-taperStart),0,1);
const B=boardShape;
const raised=PI/2;

// The sail drawing calls for a leeward board when the transverse sail
// coefficient exceeds .25. Use apparent wind at the same height as FYZ.
export function boardDemand(F,b,wx,wy,sailY){
  if(!b.plachta||!(b.lano>0))return 0;
  const sail=F.PLACHTA[b.plachta];
  const q=.5*F.AIR*(wx*wx+wy*wy)*F.VYS(sail.z+b.stoziar)**2*sail.S*b.lano;
  return q>1e-5?sign(wy)*abs(sailY)/q:0;
}

// A settings preview has no previous propulsion step. Compute the same
// apparent wind without advancing the clock or reusing a stale sail.
function previewDemand(s,b){
  const F=s.vah.F,a=PI/2-s.yaw;
  const direction=num(s.windBearing,310)*PI/180-num(s.convergence);
  const c=s.vah.flow(s.x,s.z,s.world.line,s.config);
  const x=-s.wind/3.6*sin(direction)-c.dx*c.speed;
  const z=s.wind/3.6*cos(direction)-c.dz*c.speed;
  const wx=x*cos(a)-z*sin(a)-s.ship.u,wy=x*sin(a)+z*cos(a)-s.ship.s;
  const bare=F.vietorNaCln(s.vah.models.paddle,wx,wy);
  return boardDemand(F,b,wx,wy,F.vietorNaCln(b,wx,wy).Y-bare.Y);
}

// This is the board component alone in FYZ.bocny. The stationary hull
// drag and the side force on the sails do not scale with board position.
export function fullBoardForce(F,b,u,drift){
  return b.plachta?-.5*F.RHO*.22*3.2*max(.3,abs(u))*drift:0;
}
export function boardEffect(b,state){
  return b.plachta?clip(num(state?.effect,1),0,1):0;
}
export function lateralForce(F,b,u,drift,state){
  return F.bocny(b,u,drift)+(boardEffect(b,state)-1)*fullBoardForce(F,b,u,drift);
}

const supports=new WeakMap();
// Each profile stores triples of (half-beam, height above bottom, aft of
// the rig). Sample the actual chine and upper rim. For the two runners,
// trim unsupported overhang as the workshop drawing and 3D hull do.
function hullSupports(s,b){
  const pitch=.001*num(s.config?.ribSpace,250),base=s.vah.models[s.power];
  const known=supports.get(base);
  if(known&&known.pitch===pitch)return known;
  const hull=[],runners=[],g=base.tvar??s.vah.D.cln.tvar;
  const gain=x=>.5*b.sirka*clip((4.63-x)/1.20,0,1);
  for(const [x,w,y] of g.S)hull.push(w*.001+gain(.001*x),y*.001+b.vyska,pivot-.001*x);
  for(const [x,w,y] of g.C)hull.push(w*.001+gain(.001*x),y*.001,pivot-.001*x);
  const knots=[...g.C.map(p=>p[0]*.001).filter(x=>x<3.6),taperStart,3.43,3.6].sort((a,b)=>a-b);
  function point(x){
    let j=1;
    while(j<g.C.length-1&&g.C[j][0]<x*1000)j++;
    const a=g.C[j-1],z=g.C[j],f=(x*1000-a[0])/(z[0]-a[0]);
    const edge=(a[1]+f*(z[1]-a[1]))*.001+gain(x);
    const y=(a[2]+f*(z[2]-a[2]))*.001-.04;
    const axis=pitch*pitchFactor(x);
    return {x,y,w:min(edge,axis+.020),margin:edge-axis};
  }
  let prev;
  for(const x of knots){
    const p=point(x);
    if(prev)for(const d of [-.02,.02]){
      if((prev.margin-d)*(p.margin-d)>=0)continue;
      const cut=point(prev.x+(x-prev.x)*(d-prev.margin)/(p.margin-prev.margin));
      runners.push(cut.w,cut.y,pivot-cut.x);
    }
    if(p.margin>-.02)runners.push(p.w,p.y,pivot-x);
    prev=p;
  }
  const value={hull,runners,pitch};
  supports.set(base,value);
  return value;
}
function deepest(points,across,up,aft){
  let d=-Infinity;
  for(let i=0;i<points.length;i+=3)d=max(d,across*points[i]-up*points[i+1]+aft*points[i+2]);
  return d;
}

function stow(q){
  q.side=0;q.angle=raised;q.effect=0;q.contact=false;q.tankConflict=false;q.draft=0;
  q.clearance=null;q.freeDraft=0;q.requiredClearance=null;q.station=B.x;
}

// For 0..90° the lower forward corner of the rear tank is the first
// possible obstruction to the aft edge. Check that corner in the blade
// frame. Neither the give of the lashings nor a release stop is specified.
function tankConflict(b,angle){
  if(!b.kanistre||.695+b.kanVon>=B.across+B.thickness*.5)return false;
  const c=cos(angle),s=sin(angle),aft=B.x-1.575,up=.202-B.y;
  const y=up*c-aft*s,z=aft*c+up*s;
  const width=B.bottom+(B.top-B.bottom)*(B.foot+y)/(B.head+B.foot);
  return z<=.5*width;
}

// A section corner's vertical projection as the board kicks aft about
// its M12 pin. Compare both bottom corners AND the wider top corners.
// Near vertical, the trailing rectangle's leading edge can dip a little
// before it rises. Solve on the rising branch by bracketing the first
// admissible position beyond an actual intersection.
function boardDepth(pin,up,aft,angle){
  const c=cos(angle),s=sin(angle);
  const down=up*c+aft*s,edge=abs(aft*c-up*s);
  return max(0,pin+max(B.foot*down+.5*B.bottom*edge,-B.head*down+.5*B.top*edge));
}

function lowerBoard(s,b,h,dt,level,lateral,up,aft){
  const q=h.board??(h.board={});
  if(!b.plachta){stow(q);return;}
  const demand=dt&&Number.isFinite(s.forces?.boardDemand)?s.forces.boardDemand:previewDemand(s,b);
  const old=q.side===1||q.side===-1?q.side:0;
  const threshold=old===sign(demand)?.22:.25;
  const wanted=abs(demand)>threshold?sign(demand):0;
  if(!old&&!wanted){stow(q);return;}
  let side=old||wanted,angle=clip(num(q.angle,raised),0,raised);
  // A selected rig starts in working position. During a live tack lift
  // the board on the old side before lowering it on the new one.
  if(!old&&!dt)angle=0;
  if(side!==wanted){
    angle=min(raised,angle+dt*PI);
    if(angle>=raised){
      if(!wanted){stow(q);return;}
      side=wanted;
    }
  }else angle=max(0,angle-dt*1.65);
  const pin=level+(side*(B.across+b.sirka*.5)*lateral+.5*B.thickness*abs(lateral))-
    B.y*up+(pivot-B.x)*aft;
  const depth=Number.isFinite(s.depth)?max(0,s.depth):null;
  const free=boardDepth(pin,up,aft,0);
  let d=boardDepth(pin,up,aft,angle);
  const contact=depth!==null&&d>0&&d>=depth-1e-6;
  if(contact&&d>depth){
    let lo=angle,hi=raised;
    for(let i=0;i<23;i++){
      const mid=(lo+hi)*.5;
      if(boardDepth(pin,up,aft,mid)>depth)lo=mid;else hi=mid;
    }
    angle=hi;
    d=boardDepth(pin,up,aft,angle);
  }
  // Estimate the remaining side force from the immersed vertical span
  // and the loss of efficiency when swept back. The coefficient is not
  // a measured lift polar. At full depth this preserves FYZ unchanged.
  const effective=clip(d/max(.01,free),0,1)*cos(angle);
  const wetLength=clip(free/max(.2,up),0,B.foot+B.head);
  q.side=side;q.angle=angle;q.contact=contact;
  q.tankConflict=tankConflict(b,angle);
  q.draft=d;q.freeDraft=free;
  q.clearance=depth===null?null:depth-d;
  q.requiredClearance=depth===null?null:depth-free;
  q.effect=effective<1e-6?0:effective;
  q.station=B.x-(B.foot-wetLength*.5)*sin(angle);
}

// Exactly the same pitch, roll, heave, datum and YXZ order as the boat.
// The bed is approximated by a horizontal plane at the local sounding.
// Only rigid parts may stop the hull. A hinged board can touch first.
export function updateGround(s,b,h,roll,dt){
  const pitch=h.pitch+.004*s.ship.u,cp=cos(pitch);
  const lateral=sin(roll)*cp,across=abs(lateral),up=cos(roll)*cp,aft=sin(pitch);
  const level=s.draft-h.heave-datum*(1-up);
  const shape=hullSupports(s,b);
  let hard=deepest(shape.hull,across,up,aft),part='hull';
  const runners=deepest(shape.runners,across,up,aft);
  if(runners>hard){hard=runners;part='runner';}
  if(b.kanistre){
    const tank=across*(b.kanVon+b.sirka*.5)-up*.202+
      max(across*1.075+aft*(pivot-(aft>=0?1:1.575)),
          across*1.062+aft*(pivot-(aft>=0?2.38:2.955)));
    if(tank>hard){hard=tank;part='tank';}
  }
  if(s.config?.motor??b.motor){
    const M=motorShape;
    const steer=(s.motorOn??s.power==='motor')?num(s.steer)*M.steering:0;
    const along=lateral*sin(steer)+aft*cos(steer);
    const radial=lateral*cos(steer)-aft*sin(steer);
    const hinge=aft*(pivot-M.swivel);
    let tip=hinge-M.hubY*up+along*(M.swivel-M.hubX)+M.radius*Math.hypot(up,radial);
    for(let i=0;i<M.leg.length;i++){
      const p=M.leg[i];
      tip=max(tip,hinge-p[1]*up+along*(M.swivel-p[0])+abs(radial)*p[2]);
    }
    if(tip>hard){hard=tip;part='motor';}
  }
  h.hardDraft=max(0,level+hard);
  h.hardPart=part;
  lowerBoard(s,b,h,dt,level,lateral,up,aft);
  h.groundDraft=max(h.hardDraft,h.board.draft);
}
