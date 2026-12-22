import {equipment} from './config.js';
// Michal's ten-kilometre reach uses a local tangent chart. Reproject it to
// the town grid (UTM 33N). Quadratic fitted to EPSG:32633 with pyproj on a
// 200 m grid, residual below 1 mm on that grid, well below map resolution.
import {clamp} from './route.js';
import {channel} from './channel.js';
import {loadedHull} from './hydro.js';
import {updateTurn} from './yaw.js';
import {boardDemand,boardEffect,fullBoardForce} from './board.js';
const {cos,sin,abs,min,max,hypot}=Math;
export function townPoint([x,z]){
 return [-190.39815+1.001319567*x+.03738646145*z-6.49548e-10*x*x-2.64951e-9*z*z+1.753722e-7*x*z,
 -114.03908-.03745649560*x+.9994470996*z-8.783799e-8*x*x-5.8884e-10*z*z-1.29685e-9*x*z];
}
function chartPoint(x,z){
 let u=(x+190.39815)*.9973-(z+114.03908)*.03730;
 let v=(x+190.39815)*.03738+(z+114.03908)*.99915;
 const [a,b]=townPoint([u,v]);const dx=x-a,dz=z-b;
 return [u+dx*.9973-dz*.0373,v+dx*.03738+dz*.99915];
}
export function linePoint(line,x,z){
 let d2=Infinity,bx=0,bz=0,a=0,b=0,i=0;
 for(let j=1;j<line.length;j++){
  const [u,v]=line[j-1],du=line[j][0]-u,dv=line[j][1]-v,l=du*du+dv*dv;
  if(l<1e-10)continue;
  const f=clamp(((x-u)*du+(z-v)*dv)/l),u0=u+f*du,v0=v+f*dv;
  const d=(x-u0)**2+(z-v0)**2;
  if(d<d2){
   d2=d;bx=u0;bz=v0;a=du/Math.sqrt(l);b=dv/Math.sqrt(l);i=j-1+f;
  }
 }
 return {x:bx,z:bz,dx:a,dz:b,i,dist:Math.sqrt(d2)};
}
export function riverBed(D,cm){
 const {x0,z0,bunka:k,sirka:w,vyska:h}=D.mriezka;
 if(cm.length!==w*h)throw new Error('Údaje koryta nie sú úplné.');
 const sample=(i,j)=>cm[clamp(j,0,h-1)*w+clamp(i,0,w-1)]*.01;
 return (x,z)=>{
   const u=(x-x0)/k,v=(z-z0)/k,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
   return (1-b)*((1-a)*sample(i,j)+a*sample(i+1,j))+b*((1-a)*sample(i,j+1)+a*sample(i+1,j+1));
 };
}
export async function expandVah(D,F){
 const bytes=Uint8Array.from(atob(D.vysky),x=>x.charCodeAt(0));
 const s=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
 const cm=new Int16Array(await new Response(s).arrayBuffer());
 return new LocalVah(D,F,riverBed(D,cm));
}

// Outside the supplied depth grid there are only plan-view bank outlines.
// These cross sections and current profiles are game estimates in SI units.
// Keep them separate from the local Manning calculation and expose the
// distinction with every sample, including the slow water in a lock lane.
function approximate(x,z,n,river){
  const chamber=channel.chamber(x,z);
  if(chamber&&chamber.dist<chamber.lock.half+2){
    const {x,z,dx,dz,dist}=chamber;
    return {...n,x,z,dx,dz,dist,km:null,depth:3.6,speed:.025,estimated:true};
  }
  const vah=n.s<=channel.join;
  const bank=max(2,n.offset>=0?n.left:n.right);
  const fraction=clamp(abs(n.offset)/bank);
  const profile=max(.06,1-fraction*fraction);
  const width=max(25,n.left+n.right);
  const delta=channel.length-n.s;
  const discharge=clamp(river.Q/150,.22,2.6);
  let speed,depth;
  if(vah){
    speed=clamp(.65*(120/width)**.42*discharge**.58,.1,1.66);
    depth=clamp(3.12*(116/width)**.17+river.hladina,1.3,5.7);
    if(n.s<918)speed*=.32;
  }else{
    const arm=clamp((87000-delta)/15000);
    const relative=(590-430*arm)/width;
    speed=clamp((1.12-.37*arm)*relative**.3,.24,1.87);
    depth=clamp((6.5+1.6*arm)*relative**.16,4.2,12.8);
    // Impounded reaches slow upstream of each crest. The final jet loses
    // its river current as the boat clears the breakwaters at Sulina.
    for(const l of channel.locks){
      if(l.s<=channel.join||l.s<n.s)continue;
      const pond=clamp(1-(l.s-n.s)/38000);
      speed*=1-.63*pond;
      depth+=7.5*pond;
    }
    speed*=clamp((delta+60)/960,.035,1);
  }
  const before=channel.at(n.s-32),after=channel.at(n.s+32);
  const dx=after.x-before.x,dz=after.z-before.z,l=hypot(dx,dz)||1;
  return {...n,dx:dx/l,dz:dz/l,km:null,speed:speed*profile**.54,
    depth:max(.27,depth*profile**.65),estimated:true};
}

// Do not write tuning into the shared depth grid or the channel index.
// In X/Z (east/south) a positive angle turns the current clockwise.
export function adjustedFlow(sample,config){
  if(!config)return sample;
  const {currentAngle,currentScale,depthOffset}=config;
  const a=Number.isFinite(currentAngle)?currentAngle*Math.PI/180:0;
  const scale=Number.isFinite(currentScale)?max(0,currentScale):1;
  const offset=Number.isFinite(depthOffset)?depthOffset:0;
  if(!a&&scale===1&&!offset)return sample;
  const {dx,dz,depth}=sample;
  return {...sample,dx:dx*cos(a)-dz*sin(a),dz:dx*sin(a)+dz*cos(a),
    speed:sample.speed*scale,depth:depth===null?null:max(0,depth+offset)};
}

export class LocalVah {
 constructor(D,F,bed){
   this.F=F;this.D=D;this.bed=bed;this.os=D.os_rieky.map(townPoint);
   this.river=F.rieka(D.os_rieky,bed);
   this.dam=D.hradza_kralova.map(townPoint);
   const shapes={paddle:{},reef:{plachta:1},sail:{plachta:2},motor:{motor:true}};
   this.models=Object.fromEntries(Object.entries(shapes).map(([m,p])=>[m,F.cln(D.cln.tvar,p)]));
 }
 flow(x,z,line,config){
  const track=channel.nearest(x,z);
  if(track.s<11600 && track.dist<230){
   const n=linePoint(this.os,x,z);
   if(n.dist<=140 && n.i>0 && n.i<this.os.length-1){
    const h=this.bed(...chartPoint(x,z)),km=n.i*.025;
    return adjustedFlow({...track,...n,km,speed:this.river.rychlost(km,h),
      depth:max(0,this.river.hladina-h),estimated:false},config);
   }
  }
  return adjustedFlow(approximate(x,z,track,this.river),config);
 }
 sail(s,keys,ctx,dt){
   let b=loadedHull(s,this.models[s.power]);
   const azimuth=(s.windBearing??310)*Math.PI/180-(s.convergence||0);
   const wind=s.wind/3.6;
   s.current=ctx.speed;s.depth=ctx.depth;
   const input={tah:keys.throttle ?? (keys.brake?-.6:keys.boost?1:0),otoc:0,bok:keys.bok??(keys.lean||0)*.35,
    prudX:ctx.dx*ctx.speed,prudZ:ctx.dz*ctx.speed,vietorX:-wind*sin(azimuth),vietorZ:wind*cos(azimuth)};
   if(s.config?.white||s.config?.lightbar&&s.config.lightbar!=='off')input.bok+=equipment(s.config).offset/(this.F.CLOVEK*b.ludia);
   // The original integrator accepts one normalized thrust. Scale its
   // force for this timestep, with the full signed sum and no clipping.
   if(Number.isFinite(keys.paddleN)){
     const force=keys.paddleN+(keys.motorN||0),limit=Math.max(1,Math.abs(force)*2);
     b={...b,tah:limit};input.tah=force/limit;
   }
   const a=s.ship.a,wX=input.vietorX-input.prudX,wZ=input.vietorZ-input.prudZ;
   const wx=wX*cos(a)-wZ*sin(a)-s.ship.u,wy=wX*sin(a)+wZ*cos(a)-s.ship.s;
   const oldRate=-s.ship.w,oldDrift=s.ship.s;
   const v=this.F.krokClna(b,s.ship,input,dt);
   v.motorN=keys.motorN||0;v.paddleN=keys.paddleN||0;
   const bare=b.plachta?this.F.vietorNaCln(loadedHull(s,this.models.paddle),wx,wy):v.vietor;
   v.hullY=bare.Y;
   v.sailN=v.vietor.X-bare.X;v.sailY=v.vietor.Y-bare.Y;
   if(b.plachta){
     v.boardDemand=boardDemand(this.F,b,wx,wy,v.sailY);
     // Shared FYZ includes the full leeboard force, evaluated at the new
     // forward speed and the incoming drift. Remove only its lifted share.
     const full=fullBoardForce(this.F,b,s.ship.u,oldDrift);
     const effect=boardEffect(b,s.hydro?.board);
     s.ship.s+=(effect-1)*full*dt/(b.m*1.6);
   }
   const turn=updateTurn(s,b,keys,v,wx,wy,oldRate,dt);
   // A Town substep is at most 1/60 s, exactly one FYZ step. Position and
   // apparent wind use its initial heading. Correct only the three outputs
   // depending on the new yaw rate: heading, heel velocity and heel.
   // In FYZ the roll moment m*.3*w*u is divided by the inertia m*.3.
   const delta=(-turn.rate-s.ship.w)*s.ship.u*dt;
   s.ship.w=-turn.rate;s.ship.a=a+s.ship.w*dt;
   s.ship.rw+=delta;s.ship.r+=delta*dt;
   v.drive=b.tah*clamp(input.tah,-.6,1);v.bok=input.bok;s.forces=v;
   s.speed=hypot(v.vx,v.vz);s.boom=v.vietor?.rahno||0;
   s.roll=clamp(s.ship.r,-1.57,1.57);
   if(!s.manualSail&&abs(s.roll)>.51&&s.power==='sail')s.power='reef';
 }
}
