// Playout of authoritative snapshots. Time on the wire is measured in *simulation*
// seconds. Delay, clock correction and the prediction budget use wall milliseconds.
const {min,max,abs,atan2,cos,sin,hypot}=Math;
const clamp=(x,lo,hi)=>min(hi,max(lo,x));
const turn=(x,y)=>atan2(sin(y-x),cos(y-x));
const mix=(x,y,f)=>x+(y-x)*f;
const blendKeys=['x','z','y','roll','pitch','speed','steer','boom','lean','stroke','draft','freeboard','margin','throttle','splash','station'];
const predictionBudget=125;
const newSpeed=m=>clamp(Number(m.config?.speed)||1,1,10);
export class Playback{
 constructor(){this.frames=[];this.reset()}
 reset(){
  this.frames.length=0;this.samples=[];this.cursor=null;this.last=null;this.predict=0;
  this.delay=164;this.jitter=0;this.origin=0;this.lastAt=null;this.speed=1;this.correction=null;
 }
 push(m,at){
  const next=newSpeed(m);
  const old=this.frames.at(-1)?.data;
  if(!old||!old.running||!m.running||old.epoch!==m.epoch||old.config?.people!==m.config?.people||next!==this.speed||
     m.elapsed<old.elapsed-1e-8||at-this.lastAt>1250||(m.elapsed-old.elapsed)/next>1.25){
    this.reset();this.speed=next;this.origin=at-m.elapsed*1000/next;
  }
  this.lastAt=at;
  if(m.running){
   // Recent lower envelope gives the least-delayed arrival without relying on
   // clock synchronisation between the machines. A late frame cannot rewind time.
   const offset=at-m.elapsed*1000/next;
   this.samples.push({at,offset});
   while(this.samples.length>90||at-this.samples[0].at>5000)this.samples.shift();
   if(this.samples.length>=4){
    const list=this.samples.map(v=>v.offset).sort((a,b)=>a-b);
    this.origin=list[0];this.jitter=list[Math.floor((list.length-1)*.95)]-list[0];
    const wanted=clamp(99+this.jitter*1.12,108,245);
    this.delay+=clamp(wanted-this.delay,-1.7,14);
   }
  }
  if(m.elapsed===this.frames.at(-1)?.data.elapsed)this.frames.pop();
  this.frames.push({at,data:m});
  if(this.frames.length>32)this.frames.shift();
 }
 sample(now){
  const frames=this.frames,last=frames.at(-1)?.data;
  if(!last)return null;
  if(!last.running)return {a:last,b:last,f:0,time:last.elapsed,lead:0};
  const real=now-this.origin-this.delay,goal=real*this.speed/1000;
  const dt=this.last==null?0:max(0,now-this.last);
  if(this.cursor==null||dt>900)this.cursor=goal;
  else{
   const expected=this.cursor+dt*this.speed/1000;
   // Ease corrections over several refreshes. Snap only after returning from
   // a suspended page, never on a single late or coalesced packet.
   const skew=(goal-expected)*1000/this.speed;
   this.cursor=expected+clamp(skew,-dt*.13,dt*.20)*this.speed/1000;
  }
  this.last=now;
  const maxLead=frames.length>=2&&!last.boat.lock?.active?predictionBudget*this.speed/1000:0;
  this.cursor=min(this.cursor,last.elapsed+maxLead);
  const time=max(frames[0].data.elapsed,this.cursor);
  while(frames.length>2&&frames[1].data.elapsed<=time)frames.shift();
  const a=frames[0].data,b=frames[1]?.data||a;
  const lead=max(0,time-b.elapsed);
  this.predict=lead*1000/this.speed;
  const f=a===b?0:clamp((time-a.elapsed)/(b.elapsed-a.elapsed),0,1);
  return {a,b,f,time,lead};
 }
}
// Apply animation only to the local draw state. Predicted samples must never be
// inserted into CSV/recording, impact calculations, settings, or server inputs.
export function animateBoat(s,{a,b,f,lead}){
 if(a===b)return;
 const x=a.boat,y=b.boat;
 for(const k of blendKeys)if(Number.isFinite(x[k])&&Number.isFinite(y[k]))s[k]=mix(x[k],y[k],f);
 const angle=turn(x.yaw,y.yaw);
 s.yaw=x.yaw+angle*f;
 if(x.hydro&&y.hydro)s.hydro={...s.hydro,pitch:mix(x.hydro.pitch,y.hydro.pitch,f),heave:mix(x.hydro.heave,y.hydro.heave,f)};
 if(x.crewInput&&y.crewInput&&x.crewInput.length===y.crewInput.length)s.crewInput=x.crewInput.map((p,i)=>{
  const next=y.crewInput[i],delta=next.phase-p.phase;
  return {...p,phase:(p.phase+(delta<-.5?delta+1:delta)*f+1)%1,stroke:mix(p.stroke,next.stroke,f),lean:mix(p.lean,next.lean,f)};
 });
 if(lead<=0||x.lock?.active||y.lock?.active||b.loss||y.arrived)return;
 const dt=b.elapsed-a.elapsed,dx=y.x-x.x,dz=y.z-x.z;
 if(dt<.001||hypot(dx,dz)>25*dt||abs(angle)>3*dt)return;
 s.x+=dx*lead/dt;s.z+=dz*lead/dt;s.yaw+=angle*lead/dt;
}
