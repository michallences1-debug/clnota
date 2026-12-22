// Diagnostic estimates, in SI. These compare a simplified section with user-selected
// reference stresses. They are NOT failure criteria, material certificates or a load rating.
import {engine} from './drives.js';
import {loadedHull} from './hydro.js';
import {lateralForce} from './board.js';
import {crewMoment} from './paddle.js';
import {equipment} from './config.js';
import {clamp} from './route.js';
const {cos,sin,PI,hypot,max,abs,atan2}=Math;
export function section(q,span,width,height,limit,fixity){
 // Uniform line load, simple supports (1/8) or fully restrained ends (1/12).
 const bending=q*span*span/(fixity?12:8);
 const stress=bending*6/(width*height*height)/1e6;
 return {stress,ratio:stress/limit,moment:bending};
}
// Three battens run lengthwise. Between them the plywood spans the beam.
// Equal, alternating veneers, ignoring the stiffness of cross-grain layers.
// Ratio = (section modulus of a solid plate)/(modulus of the selected plies).
export function plyFactor(n,across){
 if(!n)return 1;
 let inertia=0,edge=0;
 for(let i=across?0:1;i<n;i+=2){
   const z=i-(n-1)/2;
   inertia+=1/12+z*z;edge=max(edge,abs(z)+.5);
 }
 return n*n*edge/(6*inertia);
}
export function structural(p,head,impactSpeed,force,height){
 const pressure=p.density*9.81*max(0,head);
 const slam=.5*p.density*max(0,impactSpeed)**2*(p.impactFactor??8);
 const q=pressure+slam,span=p.ribSpace/1000;
 const bottom=section(q,span,1,p.skin/1000,p.skinRef,p.fixed);
 bottom.fullStress=bottom.stress;
 bottom.factor=plyFactor(p.plies,p.outerAcross);
 bottom.stress*=bottom.factor;bottom.ratio=bottom.stress/p.skinRef;
 const rib=section(q*span,p.ribSpan,p.ribWidth/1000,p.ribHeight/1000,p.ribRef,p.fixed);
 rib.simple=rib.stress*(p.fixed?1.5:1);
 rib.fixed=rib.stress*(p.fixed?1:2/3);
 const d=p.mastDiameter/1000,t=p.mastWall/1000;
 const inertia=PI*(d**4-(d-2*t)**4)/64;
 const moment=max(0,force)*max(0,height);
 const stress=moment*d/(2*inertia)/1e6;
 const mast={stress,ratio:stress/p.mastRef,moment};
 const peak=max(bottom.ratio,rib.ratio,mast.ratio);
 return {bottom,rib,mast,pressure,slam,peak};
}
export function fromWind(s){
 const a=s.windBearing*PI/180-s.yaw-(s.convergence||0);
 return atan2(sin(a),cos(a))*180/PI;
}
export function sailingRule(speed){
 return speed>22?'paddle':speed>=16?'reef':'sail';
}
export function planWarning(s){
 if(s.power!=='sail'&&s.power!=='reef')return '';
 const rule=sailingRule(s.wind);
 return rule==='paddle'?'Plán nad 22 km/h · stiahnuť plachtu':rule==='reef'&&s.power==='sail'?'Plán od 16 km/h · skrátiť plachtu':'';
}
export function readLoads(s,dt=0,preview=false){
 const h=s.hydro,u=s.ship;
 if(!h||!u||!s.config)return;
 const p=s.config,F=s.vah.F,b=s.vah.models[s.power];
 const v=s.forces||{},draft=s.draft||0;
 const rel=fromWind(s),angle=rel*PI/180;
 const c=s.vah.flow(s.x,s.z,s.world.line,p);
 const cx=c.dx*c.speed,cz=c.dz*c.speed;
 const appX=-s.wind/3.6*cos(angle)-u.u-cx*sin(s.yaw)+cz*cos(s.yaw);
 const appY=-s.wind/3.6*sin(angle)-u.s-cx*cos(s.yaw)-cz*sin(s.yaw);
 const ready=(dt>0||preview)&&!s.lock?.active;
 const wind=(ready&&v.vietor)?v.vietor:F.vietorNaCln(b,appX,appY);
 const sail=F.PLACHTA[b.plachta];
 const delta=h.eta-h.heave;
 const prior=Number.isFinite(s.lastDelta)?s.lastDelta:delta;
 // Ignore discontinuities from editing waves, a restore or a teleport.
 const impact=dt>0&&Math.abs(delta-prior)<dt*12?max(0,(delta-prior)/dt):0;
 s.lastDelta=delta;
 const structure=s.structure=structural(p,draft+delta,impact,wind.plachta,sail?sail.z+p.mast:0);
 const crew=ready&&Number.isFinite(v.bok)?v.bok*p.people*90:
   crewMoment(p,s.crewInput??s.soloInput)+equipment(p).offset;
 const roll=u.r,weight=h.mass*F.g;
 const restore=b.moment(roll),crewM=crew*F.g*cos(roll);
 const thrust=s.lock?.active?0:ready&&Number.isFinite(v.drive)?v.drive:engine(s)?p.motorThrust*clamp(s.throttle,-.6,1):0;
 const wet=loadedHull(s,b),drag=wet.odpor(u.u),turn=h.mass*u.w*u.u*.3;
 const motorN=ready?v.motorN||0:engine(s)&&!s.lock?.active?p.motorThrust*s.throttle:0;
 const paddleN=ready?v.paddleN||0:0;
 const sailN=ready?v.sailN||0:b.plachta?wind.X-F.vietorNaCln(s.vah.models.paddle,appX,appY).X:0;
 s.reactions={motorN,paddleN,sailN,propulsion:motorN+paddleN+sailN,x:wind.X,y:wind.Y,windM:wind.naklon,sail:wind.plachta,thrust,drag,restore,
   crewM,turn,waveM:h.moment,damping:260*u.rw,
   rollM:wind.naklon+crewM+turn+h.moment-restore-260*u.rw,
   lateral:lateralForce(F,wet,u.u,u.s,h.board),kg:b.KG,gz:weight?restore/(b.m*F.g):0,
   apparent:hypot(appX,appY)*3.6,apparentSide:atan2(-appY,-appX)*180/PI,
   rel,impact,accel:(thrust+wind.X-drag)/(h.mass*1.05)};
 return structure;
}
