// Additional hydrostatics for the skiff. SI throughout except litres,
// degrees in the tabulated curve and wind bearings. Positive heel and
// transverse displacement point to starboard. Positive pitch raises the bow.
import {updateGround} from './board.js';
import plan from '../../../model/cln-data.json' with {type:'json'};
const {PI,abs,sin,cos,tan,atan,sqrt,tanh,exp,min,max,floor,ceil,sign}=Math;
const rad=PI/180, tau=2*PI;
const limit=(v,a,b)=>max(a,min(b,v));
const finite=(v,f=0)=>Number.isFinite(v)?v:f;
const mix=(a,b,t)=>a+(b-a)*t;
const bodyLength=4.6, floorLength=2.8, floorWidth=1, sole=.05;
const shapes=new WeakMap(),loads=new WeakMap(),scratch=new WeakMap();

// Plán V2, výrez na krátku nohu motora. Rozmer 51 mm je dĺžka
// na sklonenej doske. Medzi (-79,1; 470) a (-70; 420) je zvisle
// iba 50 mm. Výška prahu ostáva rovnaká aj pri zvýšení bokov.
const halfCut=.210,cutHeight=.420,cutX=-.070-2.28;
const datum=plan.rozmery.ponor_plny,cutSegments=64,dy=2*halfCut/cutSegments;

// The drawing is in mm. Sample the same transverse frames and buoyancy
// cans as FYZ.cln. No new hull equilibrium solve is needed during a stroke.
function dim(line,x,j){
  let i=1;
  while(i<line.length-1&&line[i][0]<x)i++;
  const p=line[i-1],q=line[i];
  return mix(p[j],q[j],limit((x-p[0])/(q[0]-p[0]),0,1))*.001;
}
function geometry(g,b){
  let cache=shapes.get(g);
  if(!cache){cache=new Map();shapes.set(g,cache);}
  const spread=finite(b.sirka),extra=finite(b.kanVon);
  const key=[b.kanistre,spread,extra,finite(b.vyska)].join('/');
  if(cache.has(key))return cache.get(key);
  const sections=[],rail=[];
  function frame(length,left,right,base,port,stbd,top){
    sections.push({length,v:[[left,base],[right,base],[stbd,top],[port,top]]});
  }
  for(let i=0;i<46;i++){
    const x=(i+.5)*.1,X=x*1000;
    const widen=.5*spread*min(1,(4.63-x)/1.2);
    const base=X<4340?dim(g.C,X,2):.14+(x-4.34)*1.53;
    const bottom=max(.002,(X<4340?dim(g.C,X,1):0)+widen);
    const width=dim(g.S,X,1)+widen,top=dim(g.S,X,2)+finite(b.vyska);
    frame(.1,-bottom,bottom,base,-width,width,top);
    if(i===0||i===45||i%4===2)rail.push({x:x-2.15,width,top});
  }
  if(b.kanistre){
    const inner=.695+extra+spread/2,outer=inner+.38;
    for(const y of [inner,-outer])frame(1.12*.77,y,y+.38,.202,y,y+.38,.447);
  }
  for(let i=0;i<rail.length;i++){
    const left=i===0?-2.15:(rail[i].x+rail[i-1].x)*.5;
    const right=i===rail.length-1?bodyLength-2.15:(rail[i].x+rail[i+1].x)*.5;
    rail[i].span=right-left;
  }
  // Weighted least squares over the waterplane at the two side rails.
  const area=rail.reduce((a,p)=>a+2*p.width*p.span,0);
  const pivot=rail.reduce((a,p)=>a+2*p.width*p.span*p.x,0)/area;
  let iy=0,ix=0;
  for(const p of rail){
    p.x-=pivot;
    p.weight=2*p.width*p.span;
    iy+=p.weight*p.x*p.x;
    ix+=p.weight*p.width*p.width;
  }
  const shape={sections,rail,area,iy,ix,rows:[]};
  if(cache.size>=14)cache.delete(cache.keys().next().value);
  cache.set(key,shape);
  return shape;
}

// Integrate horizontal strips through the actual rotated sections, once per
// degree and shape. Signed edge contributions give submerged volume and its
// first transverse moment. The dry curve remains the equilibrium reference.
const dz=.001, low=-.85, count=1820;
function sectionTable(shape,i){
  if(shape.rows[i])return shape.rows[i];
  const volume=new Float64Array(count+1),first=new Float64Array(count+1);
  const c=cos(i*rad),s=sin(i*rad);
  for(const {length,v} of shape.sections){
    const q=v.map(([y,z])=>[y*c+z*s,z*c-y*s]);
    for(let k=0;k<4;k++){
      const [u,h]=q[k],[w,t]=q[(k+1)%4];
      if(t===h)continue;
      const start=max(0,ceil((min(h,t)-low)/dz-.5));
      const end=min(count,ceil((max(h,t)-low)/dz-.5));
      const dx=length*sign(t-h),slope=(w-u)/(t-h);
      let y=u+(low+(start+.5)*dz-h)*slope;
      for(let j=start;j<end;j++,y+=dz*slope){
        volume[j+1]+=dx*y*dz;
        first[j+1]+=.5*dx*y*y*dz;
      }
    }
  }
  for(let j=1;j<=count;j++){
    volume[j]=volume[j-1]+max(0,volume[j]);
    first[j]+=first[j-1];
  }
  return shape.rows[i]={volume,first};
}
function atHeight(table,h){
  const i=limit((h-low)/dz,0,count-1e-8),j=floor(i);
  return mix(table[j],table[j+1],i-j);
}
function atVolume(table,v){
  let a=0,b=count;
  while(b-a>1){
    const mid=(a+b)>>1;
    if(table[mid]<v)a=mid;else b=mid;
  }
  return low+dz*(a+limit((v-table[a])/(table[b]-table[a]||1),0,1));
}
function reference(s,b){
  const cut=s.config?.planV2===true;
  const profile=cut&&b.tvar?b.tvar:s.vah.D.cln.tvar;
  const known=loads.get(b);
  if(known&&known.cut===cut&&known.profile===profile)return known;
  const shape=geometry(profile,b),rho=finite(s.config?.density,s.vah.F.RHO);
  const flat=sectionTable(shape,0),deck=b.krivka[0].zw+b.krivka[0].fb;
  const volume=atHeight(flat.volume,deck)-atHeight(flat.volume,b.krivka[0].zw);
  const space=floorLength*floorWidth*(deck-sole);
  const ref={shape,profile,cut,rho,g:s.vah.F.g,curve:b.krivka,capacity:1000*max(0,min(volume,space))};
  loads.set(b,ref);
  return ref;
}
function added(ref,i,litres){
  if(litres<=0)return {sink:0,first:0};
  const row=sectionTable(ref.shape,i),h=ref.curve[i].zw;
  const wet=atVolume(row.volume,atHeight(row.volume,h)+.001*litres);
  return {sink:max(0,wet-h),first:atHeight(row.first,wet)-atHeight(row.first,h)};
}
function hydrostatics(ref,angle,litres){
  const d=limit(abs(angle)/rad,0,40),i=min(39,floor(d)),a=d-i;
  const p=ref.curve[i],q=ref.curve[i+1];
  const w=added(ref,i,litres),v=added(ref,i+1,litres);
  const sink=mix(w.sink,v.sink,a);
  const first=sign(angle)*mix(w.first,v.first,a);
  return {sink,first,zw:mix(p.zw,q.zw,a)+sink,fb:mix(p.fb,q.fb,a)-sink};
}
function floodingAngle(ref,litres,wave){
  // Statická rezerva pri polovici Hs. Lokálne vlny a pozdĺžny
  // sklon vstupujú samostatne do okamžitej rezervy a prítoku.
  const clearance=i=>{
    const r=ref.curve[i];
    let free=r.fb;
    if(ref.cut)free=min(free,datum+(cutHeight-datum)*cos(i*rad)-halfCut*sin(i*rad)-r.zw);
    return free-added(ref,i,litres).sink-wave*.5;
  };
  let a=0,b=40;
  if(clearance(0)<=0)return 0;
  if(clearance(40)>0)return 40;
  while(b-a>1){
    const i=(a+b)>>1;
    if(clearance(i)>0)a=i;else b=i;
  }
  const m=clearance(a);
  return a+m/(m-clearance(b));
}

// Non-uniform JONSWAP bins, normalised so the unbroken sea has variance
// Hs²/16. Directions spread around the downwind axis. Phase offsets are
// deterministic, and the encounter phases are part of the saved game.
function spectrum(){
  const ratios=[.647,.757,.839,.905,.958,.993,1.036,1.092,1.189,1.317,1.477,1.693,1.937,2.273];
  const angles=[11,-19,24,-8,17,-4,4,-18,8,-24,14,-31,30,-12];
  const bins=ratios.map((r,i)=>{
    const sigma=r<1?.07:.09;
    const peak=exp(-.5*((r-1)/sigma)**2);
    const width=((ratios[i+1]??2.65)-(ratios[i-1]??.54))*.5;
    const density=r**-5*exp(-1.25*r**-4)*3.3**peak;
    return {ratio:r,angle:angles[i]*rad,weight:width*density,phase:tau*((.179+i*i*.13771+i*.4932)%1)};
  });
  const sum=bins.reduce((a,b)=>a+b.weight,0);
  for(const b of bins)b.scale=sqrt(b.weight/(8*sum));
  return bins;
}
const bins=spectrum();
function waveNumber(omega,d,g){
  const k0=omega*omega/g;
  if(k0*d>7)return k0;
  let k=max(k0,sqrt(k0/d));
  for(let i=0;i<4;i++){
    const t=tanh(k*d);
    k-=(k*t-k0)/(t+k*d*(1-t*t));
  }
  return k;
}
const sinc=x=>abs(x)<1e-5?1:sin(x)/x;
function waveFrame(s,g){
  const depth=limit(finite(s.depth,6),.08,100);
  const period=limit(finite(s.period,1),.2,15);
  const height=limit(finite(s.wave),0,min(.55*depth,.12*g*period**2/tau));
  const yaw=finite(s.yaw),from=finite(s.windBearing,310)*rad-yaw-finite(s.convergence);
  return {depth,period,height,from,yaw,g};
}

function component(frame,bin,s,dt){
  const omega=tau*bin.ratio/frame.period,k=waveNumber(omega,frame.depth,frame.g);
  const kx=-k*cos(frame.from+bin.angle),ky=-k*sin(frame.from+bin.angle);
  const advance=dt*(omega-kx*finite(s.ship?.u)-ky*finite(s.ship?.s));
  const amplitude=frame.height*bin.scale*sinc(advance*.5);
  return {k,kx,ky,advance,amplitude};
}

// At a point displaced by (dx,dz) from the skiff, sum
// w * cos(z - x * dx - y * dz). State and encounter phases are read-only.
export function renderWaves(s,out=[]){
  const frame=waveFrame(s,finite(s.vah?.F?.g,9.81));
  const h=s.hydro,dt=finite(h?.waveStep),forward=sin(frame.yaw),right=cos(frame.yaw);
  for(let i=0;i<bins.length;i++){
    const bin=bins[i],v=out[i]??(out[i]={});
    const {kx,ky,amplitude}=component(frame,bin,s,dt);
    v.x=kx*forward+ky*right;
    v.y=-kx*right+ky*forward;
    v.z=finite(h?.phases?.[i],bin.phase);
    v.w=amplitude;
  }
  return out;
}

function sea(s,b,h,ref,dt){
  const {rail,area,ix,iy}=ref.shape;
  let samples=scratch.get(s);
  if(!samples||samples.water.length!==2*rail.length){
    samples={water:new Float64Array(2*rail.length)};
    scratch.set(s,samples);
  }
  const water=samples.water;
  water.fill(0);
  const frame=waveFrame(s,ref.g);
  const transom=ref.cut&&frame.height>0?(samples.transom??={
    bins:new Float64Array(3*bins.length),levels:new Float64Array(cutSegments+1)
  }):null;
  // An edit between two ticks must not change the encounter filter or
  // advance the phase. The new seat samples the same wave train.
  h.waveStep=dt||finite(h.waveStep);
  const three=b.ludia===3;
  let eta=0,heave=0,pitch=0,heel=0,leftWave=0,rightWave=0,bowWave=0,middleWave=0;
  if(frame.height>0){
    for(let i=0;i<bins.length;i++){
      const {k,kx,ky,advance,amplitude}=component(frame,bins[i],s,h.waveStep);
      if(transom){
        const q=transom.bins;
        q[3*i]=kx;q[3*i+1]=ky;q[3*i+2]=amplitude;
      }
      if(dt)h.phases[i]=(h.phases[i]+advance)%tau;
      const phase=h.phases[i];
      const pressure=exp(-.35*k*b.ponor);
      eta+=amplitude*cos(phase);
      // Mean blade-tip stations during a pull, relative to the rig pivot.
      leftWave+=amplitude*cos(phase-kx*(.536-2.28)+ky*1.218);
      rightWave+=amplitude*cos(phase-kx*(3.318-2.28)-ky*1.20);
      if(three){
        // The extra blade sits 1.75 + .255 m from the transom. Its mean
        // reach during a full neutral-trim half cycle is 1.301 m.
        bowWave+=amplitude*cos(phase-kx*(3.318-2.28)+ky*1.301);
        middleWave+=amplitude*cos(phase-kx*(2.005-2.28)-ky*1.301);
      }
      for(let j=0;j<rail.length;j++){
        const p=rail[j],f=phase-kx*p.x,across=ky*p.width;
        const a=amplitude*sinc(.5*kx*p.span);
        const port=a*cos(f+across),stbd=a*cos(f-across);
        water[2*j]+=port;water[2*j+1]+=stbd;
        const mean=.5*(port+stbd)*p.weight*pressure;
        heave+=mean;
        pitch+=mean*p.x;
        heel+=.5*(port-stbd)*p.width*p.weight*pressure;
      }
    }
  }
  h.eta=eta;
  h.leftWave=leftWave;h.rightWave=rightWave;
  h.bowWave=three?bowWave:rightWave;h.middleWave=middleWave;
  h.seaRoll=atan(heel/ix);
  return {water,transom,heave:heave/area,pitch:atan(pitch/iy)};
}
// Second-order responses keep the pitch, heave and bilge water continuous
// while heading, wind and encounter frequency change.
function respond(h,key,speed,goal,frequency,damping,dt){
  h[speed]+=dt*frequency*(frequency*(goal-h[key])-2*damping*h[speed]);
  h[key]+=dt*h[speed];
}

// A tilted free surface can expose the high side of the sole. In that case
// the section is a triangle rather than a full-width trapezoid.
function bilge(litres,slope){
  const a=litres*.001/floorLength,d=a/floorWidth,t=abs(slope);
  if(!litres)return {y:0,z:sole,width:floorWidth,depth:0};
  if(t*floorWidth<=2*d)return {
    y:floorWidth**2*slope/(12*d),z:sole+d*.5+floorWidth**2*t*t/(24*d),
    width:floorWidth,depth:d
  };
  const width=sqrt(2*a/t);
  return {y:sign(slope)*(floorWidth*.5-width/3),z:sole+width*t/3,width,depth:a/width};
}
function slosh(s,h,ref,roll,dt){
  if(!(s.litres>0)){h.slope=h.slopeRate=h.slosh=0;h.lateral=s.ship.s;return;}
  const w=bilge(s.litres,h.slope);
  const accel=limit((s.ship.s-h.lateral)/dt-s.ship.w*s.ship.u,-3,3);
  h.lateral=s.ship.s;
  const target=tan(roll)-accel/(ref.g*cos(roll));
  const k=PI/max(.12,w.width);
  const omega=sqrt(ref.g*k*tanh(k*w.depth));
  respond(h,'slope','slopeRate',target,omega,.44,dt);
  h.slope=limit(h.slope,-1.7,1.7);
}

// Hladina na 65 bodoch výrezu po aktuálnom zdvihu a sklonení
// člna. Frekvencie, smery aj fázy sú tie isté ako v sea a renderWaves.
// Po dĺžke prahu sa fáza každej zložky mení lineárne.
function cutWaves(h,transom,c,u,cp,sp){
  if(!transom)return null;
  const {bins:q,levels}=transom;
  levels.fill(0);
  const z=cutHeight-datum;
  const x0=cutX*cp-z*c*sp, y0=z*u;
  for(let i=0;i<bins.length;i++){
    const kx=q[3*i],ky=q[3*i+1],amplitude=q[3*i+2];
    const across=kx*u*sp+ky*c;
    const phase=h.phases[i]-kx*x0-ky*y0+halfCut*across;
    const dc=cos(dy*across),ds=sin(dy*across);
    let x=amplitude*cos(phase),y=amplitude*sin(phase);
    for(let j=0;j<=cutSegments;j++){
      levels[j]+=x;
      const next=x*dc+y*ds;
      y=y*dc-x*ds;x=next;
    }
  }
  return levels;
}

// Voľný prepad s rovnakým odhadom súčiniteľa 0,6 ako na bokoch.
// Integrujeme iba mokrú časť každého úseku. Pri lineárnej hladine
// sú prietok aj priečny moment v rámci úseku integrované analyticky.
function transomFlow(s,h,ref,waves,c,u,draft,weir){
  const pitch=h.pitch+.004*finite(s.ship?.u),cp=cos(pitch),sp=sin(pitch);
  const levels=cutWaves(h,waves.transom,c,u,cp,sp);
  const mid=datum+(cutHeight-datum)*c*cp+cutX*sp-draft+h.heave;
  const tilt=u*cp,projection=sqrt(max(0,1-tilt*tilt));
  // Na rovnej hladine stačí jedna úsečka aj pri veľkom náklone.
  const n=levels?cutSegments:1,step=levels?dy:2*halfCut;
  let head=(levels?.[0]??0)-mid-halfCut*tilt;
  let highest=head,flow=0,moment=0;
  for(let i=1;i<=n;i++){
    const y=-halfCut+i*step,prior=head;
    head=(levels?.[i]??0)-mid+y*tilt;
    highest=max(highest,head);
    if(prior<=0&&head<=0)continue;
    const a=max(0,prior),b=max(0,head);
    const start=prior<0?-prior/(head-prior):0;
    const end=head<0?prior/(prior-head):1;
    const width=step*(end-start),left=y-step+start*step;
    const span=width*projection,ra=sqrt(a),rb=sqrt(b);
    // (b^2.5-a^2.5)/(b-a) bez odčítania takmer rovnakých hodnôt.
    const mean=.4*(a*a+a*b+b*b+ra*rb*(a+b))/(ra+rb);
    flow+=span*mean;
    moment+=span*(left*(a*a+a*b+b*b)/3+width*(a*a+2*a*b+3*b*b)/12);
  }
  h.transomMargin=-highest;
  h.transomIngress=1000*weir*flow;
  h.impact+=ref.rho*weir*sqrt(2*ref.g)*moment;
}

// Integrate flow over both gunwales, including the raised bow. The lowest
// margin and the impact moment use the same local water elevations.
function overtopping(s,h,ref,waves,roll,draft){
  const {rail}=ref.shape;
  const c=cos(roll),u=sin(roll),pitch=sin(h.pitch);
  const weir=2/3*.6*sqrt(2*ref.g);
  let margin=Infinity,flow=0,impact=0;
  for(let j=0;j<rail.length;j++){
    const p=rail[j],level=p.top*c-draft+h.heave+p.x*pitch;
    for(let side=0;side<2;side++){
      const y=side===0?-p.width:p.width;
      const free=level-y*u-waves.water[2*j+side];
      margin=min(margin,free);
      if(free>=0)continue;
      const q=weir*p.span*(-free)**1.5;
      flow+=q;
      impact+=y*ref.rho*q*sqrt(-2*ref.g*free);
    }
  }
  s.margin=margin;
  h.inflow=flow*1000;
  h.impact=impact;
  if(ref.cut){
    transomFlow(s,h,ref,waves,c,u,draft,weir);
    s.margin=min(s.margin,h.transomMargin);
    h.inflow+=h.transomIngress;
  }else{
    h.transomMargin=null;h.transomIngress=0;
  }
}

function initial(){
  return {
    heave:0,heaveRate:0,pitch:0,pitchRate:0,seaRoll:0,eta:0,
    slosh:0,slope:0,slopeRate:0,lateral:0,inflow:0,impact:0,moment:0,
    mass:0,capacity:0,groundDraft:0,sink:0,loss:'',nextSplash:0,
    phases:bins.map(b=>b.phase)
  };
}
function state(s){
  if(!s.hydro||typeof s.hydro!=='object')s.hydro=initial();
  const h=s.hydro;
  if(!Array.isArray(h.phases)||h.phases.length!==bins.length||!h.phases.every(Number.isFinite))
    h.phases=bins.map(b=>b.phase);
  for(const key of ['heave','heaveRate','pitch','pitchRate','slope','slopeRate','lateral','nextSplash']){
    if(!Number.isFinite(h[key]))h[key]=0;
  }
  if(typeof h.loss!=='string')h.loss='';
  s.litres=max(0,finite(s.litres));
  return h;
}

function sample(s,h,dt,elapsed,emit){
  const b=s.vah.models[s.power],ref=reference(s,b);
  const roll=limit(finite(s.roll),-40*rad,40*rad);
  const waves=sea(s,b,h,ref,dt);
  const mass=b.m+s.litres*.001*ref.rho;
  if(dt>0){
    // Added water inertia is represented by 60% of the displaced mass.
    const restoring=ref.g*ref.rho/(1.6*mass);
    respond(h,'heave','heaveRate',waves.heave,sqrt(restoring*ref.shape.area),.58,dt);
    respond(h,'pitch','pitchRate',waves.pitch,sqrt(restoring*ref.shape.iy*12/bodyLength**2),.53,dt);
    slosh(s,h,ref,roll,dt);
  }
  h.capacity=ref.capacity;
  let wet=hydrostatics(ref,roll,s.litres);
  overtopping(s,h,ref,waves,roll,wet.zw);
  if(dt>0&&h.inflow>0){
    const intake=min(max(0,h.capacity-s.litres),h.inflow*dt);
    s.litres+=intake;
    s.splash=max(finite(s.splash),min(1,sqrt(h.inflow/16)));
    if(h.inflow>.2&&elapsed>=h.nextSplash){
      h.nextSplash=elapsed+.85;
      if(typeof emit==='function')emit('splash',h.transomIngress>h.inflow*.5?'Voda cez výrez zrkadla':'Voda cez bok');
    }
    const before=wet.zw;
    wet=hydrostatics(ref,roll,s.litres);
    s.margin-=wet.zw-before;
    if(ref.cut)h.transomMargin-=wet.zw-before;
  }
  h.mass=b.m+s.litres*.001*ref.rho;
  h.sink=added(ref,0,s.litres).sink;
  const water=bilge(s.litres,h.slope);
  h.slosh=water.y;
  // Replace only the *difference* from FYZ's dry restoring moment.
  const effective=roll-h.seaRoll;
  const lever=water.y*cos(roll)+water.z*sin(roll);
  const freeSurface=(h.mass-b.m)*ref.g*lever;
  const buoyancy=ref.rho*ref.g*wet.first;
  h.moment=b.moment(roll)-b.moment(effective)+freeSurface-buoyancy+h.impact;
  s.draft=wet.zw;
  s.freeboard=wet.fb;
  s.limit=floodingAngle(ref,s.litres,max(0,finite(s.wave)));
  updateGround(s,b,h,roll,dt);
  if(!h.loss){
    if(abs(roll)>=40*rad)h.loss='Náklon prekročil rozsah výpočtu';
    else if(s.litres>=h.capacity)h.loss='Čln je plný vody';
  }
  return h;
}

export function hydroReset(s){
  s.litres=0;s.splash=0;s.hydro=initial();
  return hydroReadout(s);
}
export function hydroReadout(s){
  return sample(s,state(s),0,0,null);
}
export function hydroStep(s,dt,elapsed,emit){
  const h=state(s);
  if(!Number.isFinite(dt)||dt<=0||h.loss)return h;
  const seconds=min(dt,.25),steps=ceil(seconds*60-1e-8)||1;
  for(let i=0;i<steps&&!h.loss;i++)
    sample(s,h,seconds/steps,finite(elapsed)-seconds*(steps-i-1)/steps,emit);
  return h;
}

// Use a transient view of the dry hull for the existing motion integrator.
// No changes to the shared FYZ code, the dry model or its stability curve.
export function loadedHull(s,base){
  const h=s.hydro;
  if(!h||(!s.litres&&!h.moment))return base;
  const m=base.m+finite(s.config?.density,s.vah.F.RHO)*.001*max(0,finite(s.litres));
  const load=m/base.m,sink=finite(h.sink),torque=finite(h.moment);
  return {...base,m,ponor:base.ponor+sink,volny:base.volny-sink,
    moment:angle=>base.moment(angle)-torque,
    odpor:speed=>base.odpor(speed)*load**.76};
}

