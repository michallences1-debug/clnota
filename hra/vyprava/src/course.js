// Dashed line on the simulation chart. Kilometres still refer to the river
// centre-line. Keep that survey geometry intact when drawing a lock approach.
import {channel} from './channel.js';
import {smooth} from './route.js';
const approaches=channel.locks.filter(lock=>lock.s<channel.join).map(lock=>{
 const path=lock.line.map(([x,z])=>({x,z,s:channel.nearest(x,z).s}));
 return {path,a:path[0].s,b:path.at(-1).s};
});
const rail=channel.bridges.find(b=>b.id==='sala-rail');
export function courseAt(s){
 const p=channel.at(s);
 for(const {a,b,path} of approaches)if(s>=a&&s<b){
  for(let n=1;n<path.length;n++)if(path[n].s>s){
   const u=path[n-1],v=path[n],f=(s-u.s)/(v.s-u.s);
   p.x=u.x+(v.x-u.x)*f;p.z=u.z+(v.z-u.z)*f;break;
  }
 }
 // The surveyed axis of the Váh passes directly through a railway support.
 // Draw a smooth approach in the adjacent span of the simulated bridge.
 if(rail&&Math.abs(s-rail.s)<140){
   const d=15.5*(1-smooth(24,140,Math.abs(s-rail.s)));
   p.x-=p.dz*d;p.z+=p.dx*d;
 }
 return p;
}
export function chartCourse(){
 return channel.center.map(([x,z],i)=>{
  const s=channel.stations[i];
  if(s>21000)return [x,z];
  const p=courseAt(s);
  return [p.x,p.z];
 });
}

// The centre of a reservoir can be hundreds of metres from the lock channel.
// Project locally onto its entrance/exit line and advance by metres *on that line*.
// Asking the river axis for station + N can put the target behind the stern.
export function aheadOnCourse(x,z,cur,metres){
 for(const {a,b,path} of approaches){
   if(cur.s<a-2||cur.s>b+2)continue;
   let closest=Infinity,index=0,fraction=0;
   for(let i=1;i<path.length;i++){
     const u=path[i-1],v=path[i],dx=v.x-u.x,dz=v.z-u.z;
     const l2=dx*dx+dz*dz;
     if(!l2)continue;
     const f=Math.max(0,Math.min(1,((x-u.x)*dx+(z-u.z)*dz)/l2));
     const d=(x-u.x-f*dx)**2+(z-u.z-f*dz)**2;
     if(d<closest){closest=d;index=i;fraction=f}
   }
   if(!index)break;
   let rest=metres;
   for(let i=index;i<path.length;i++){
     const u=path[i-1],v=path[i],dx=v.x-u.x,dz=v.z-u.z;
     const len=Math.hypot(dx,dz),offset=i===index?fraction:0;
     if(!len)continue;
     if(rest<=len*(1-offset)){
       const f=offset+rest/len;
       return {x:u.x+dx*f,z:u.z+dz*f};
     }
     rest-=len*(1-offset);
   }
   return courseAt(b+rest);
 }
 return courseAt(cur.s+metres);
}
