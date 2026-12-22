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
