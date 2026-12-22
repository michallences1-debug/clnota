import { engine, paddles, rig, paddleFactor } from './drives.js';
import city from '../assets/sala/map.json' with { type: 'json' };
import official from '../assets/sala/buildings.json' with { type: 'json' };
import waterfront from '../assets/dunaj/nabrezie.json' with { type: 'json' };
import { bridgeHeight } from './sala-bridges.js';
import { busObstacle } from './sala-bus-layout.js';
import { railGrade, railSpeed, railBlocked } from './rail-grade.js';
import { channel } from './channel.js';
import { paddleStroke, paddleSide, crewMoment } from './paddle.js';
import { freshTurn, bladeLoad } from './yaw.js';
import { clamp, damp } from './route.js';

const {abs, min, max, hypot, sin, cos, tan, atan2, floor, PI} = Math;
const finite = Number.isFinite;
const modes = ['car', 'walk', 'fly', 'boat'];
const powers = ['paddle', 'motor', 'sail', 'reef'];
const waterY = -1.7;
const frame = 1/60;
// Longitudinal stations relative to the 2.28 m rig pivot, measured from
// the stern. The bow narrows and the two pairs of floats sit farther aft.
const hullStations=[[-1.714,.637,1],[-.92,.671,1],[-.46,.6756,1],[.14,.654,1],
  [.769,.596,1],[1.339,.48,.843],[1.783,.32,.475],[2.116,.153,.207],[2.297,.055,.05]];
const floatStations=[-1.14,-.845,.24,.535];
const sign = Math.sign;
const heading = (dx,dz) => atan2(dx,-dz);
const approach = (v,goal,amount) => v+clamp(goal-v,-amount,amount);
const axis = n => finite(n) ? clamp(n,-1,1) : 0;
const setting = (n,fallback) => finite(n) ? n : fallback;
const noop = () => {};

// The pin is a usable spot in front of a landmark, never inside its walls.
// A downstream boat and a car on the bridge can share XZ but only the
// appropriate surface earns a stamp.
export const places = [
  { id:'centrum', name:'Hlavná', x:-136, z:-115, mode:'car', stamp:false },
  { id:'margita', name:'Kostol sv. Margity', x:-103, z:-132, mode:'walk', stamp:true },
  { id:'kastiel', name:'Renesančný kaštieľ', x:-50, z:-215, mode:'walk', stamp:true },
  { id:'most', name:'Most do Veče', x:178.4, z:-1153.5, mode:'car', stamp:true },
  { id:'veca', name:'Veča · Kostol Svätej rodiny', x:1100, z:-1998, mode:'car', stamp:true },
  { id:'plaz', name:'Veľká pláž', x:477, z:-855, mode:'boat', stamp:true },
  { id:'zeleznica', name:'Železničný most', x:1996.4, z:60.9, mode:'boat', stamp:true },
  { id:'radnica', name:'Mestský úrad', x:-154, z:-132, mode:'walk', stamp:false },
  { id:'dom', name:'Dom ľudového bývania', x:-273, z:-213, mode:'walk', stamp:false },
  { id:'kultura', name:'Dom kultúry', x:-387, z:-459, mode:'walk', stamp:false },
  { id:'stanica', name:'Železničná stanica', x:-1102.56, z:351.59, mode:'walk', stamp:false },
  { id:'autobusy', name:'Autobusová stanica', x:-1110.09, z:335.03, mode:'walk', stamp:false },
  { id:'stadion', name:'Štadión Šaľa', x:211, z:-1599, y:67, mode:'fly', stamp:false },
  { id:'pomocnica', name:'Veča · Kostol Panny Márie', x:863, z:-1401, mode:'walk', stamp:false },
  { id:'vodojem', name:'Vodojem', x:778, z:1303, mode:'fly', stamp:false },
  { id:'hetmen', name:'Hetméň', x:2318, z:3172, mode:'walk', stamp:false },
  { id:'kilic', name:'Kilič', x:912.6, z:7303.32, mode:'walk', stamp:false },
  { id:'trojica', name:'Námestie sv. Trojice', x:-137.8, z:-143.8, mode:'walk', stamp:false },
  { id:'juraj', name:'Námestie sv. Juraja', x:-514, z:190.2, mode:'walk', stamp:false },
  { id:'novorodenci', name:'Park novorodencov', x:31.2, z:-25.9, mode:'walk', stamp:false },
  { id:'lesopark', name:'Lesopark', x:213.8, z:-727, mode:'walk', stamp:false },
  { id:'kupalisko', name:'Park pri kúpalisku', x:-613.1, z:-880.9, mode:'walk', stamp:false },
  { id:'zimny', name:'Zimný štadión', x:-555.1, z:-1107.4, mode:'walk', stamp:false },
  { id:'lodenica', name:'Areál Lodenica', x:1231, z:-872, y:72, mode:'fly', stamp:false },
  { id:'marina', name:'Prístav pri Váhu', x:-673, z:-1580, y:69, mode:'fly', stamp:false },
  { id:'duslo', name:'Duslo · priemyselný areál', x:4137.4, z:-3517.5, y:213, mode:'fly', stamp:false },
  { id:'kralova', name:'Vodné dielo Kráľová', x:-3564, z:-4186, y:142, mode:'fly', stamp:false },
];
const stamps = places.filter(p=>p.stamp);
const beach = places.find(p=>p.id==='plaz');
const lookAt = {
  centrum:[-125.6,-123.1], margita:[-82,-140], kastiel:[-39,-218],
  radnica:[-172,-117], dom:[-264,-224], kultura:[-403,-483],
  pomocnica:[836,-1411], hetmen:[2333,3193], vodojem:[802,1296],
  stanica:[-1121.12,363.28], autobusy:[-1140.83,323.04], kilic:[924.89,7292.04],
  trojica:[-109.78,-117.47], juraj:[-515.7,187.1], novorodenci:[36.5,-23.2],
  lesopark:[217.2,-722.1], kupalisko:[-711,-965], zimny:[-564,-1118],
  lodenica:[1324,-817], marina:[-610,-1672], duslo:[4339.27,-3733.66],
  kralova:[-3727.2,-4431.4], stadion:[225,-1641]
};

// One grid for point queries. Expand the indexed rectangles by the query
// radius at construction so adjacent cells never need scanning per frame.
const tileSize=48;
const tileKey=(x,z)=>floor(x/tileSize)+floor(z/tileSize)*1024;
class Grid {
  cells=new Map();
  add(obj,x0,z0,x1,z1,pad) {
    for(let i=floor((x0-pad)/tileSize);i<=floor((x1+pad)/tileSize);i++)
      for(let j=floor((z0-pad)/tileSize);j<=floor((z1+pad)/tileSize);j++){
        const key=i+1024*j;
        if(!this.cells.has(key)) this.cells.set(key,[]);
        this.cells.get(key).push(obj);
      }
  }
  at(x,z) { return this.cells.get(tileKey(x,z)) || empty; }
}
const empty=[];
function segment(x,z,u,v) {
  const dx=u-x,dz=v-z;
  return {x,z,dx,dz,inv:1/(dx*dx+dz*dz||1)};
}
function fraction(e,x,z) {
  return clamp(((x-e.x)*e.dx+(z-e.z)*e.dz)*e.inv);
}
function distanceSq(e,x,z) {
  const t=fraction(e,x,z);
  return (x-e.x-e.dx*t)**2 + (z-e.z-e.dz*t)**2;
}
function nearest(edges,x,z,filter=null) {
  let best=null,dist=Infinity;
  for(const e of edges){
    if(filter&&!filter(e))continue;
    const d=distanceSq(e,x,z);
    if(d<dist){best=e;dist=d;}
  }
  if(!best)return null;
  const t=fraction(best,x,z);
  return {x:best.x+best.dx*t,z:best.z+best.dz*t,edge:best,d2:dist};
}
const metres = ring => ring.map(v=>v*city.scale);
function edges(ring,closed) {
  const result=[];
  let i=closed ? ring.length-2 : 0;
  for(let j=closed ? 0 : 2;j<ring.length;j+=2){
    if(ring[i]!==ring[j] || ring[i+1]!==ring[j+1])
      result.push(segment(ring[i],ring[i+1],ring[j],ring[j+1]));
    i=j;
  }
  return result;
}
function inside(list,x,z) {
  let contained=false;
  for(const e of list){
    if((e.z>z)!==(e.z+e.dz>z) && x<e.x+e.dx*(z-e.z)/e.dz) contained=!contained;
  }
  return contained;
}
function touches(list,x,z,r) {
  for(const e of list)if(distanceSq(e,x,z)<=r*r)return true;
  return false;
}
// The Váh spans most of the pack. Indexing the outline by horizontal
// strips lets an even-odd test handle islands and ponds in a few edges.
class Area {
  constructor(polygons,pad) {
    this.rows=new Map();
    this.edges=[];
    for(const rings of polygons)for(const ring of rings)for(const e of edges(metres(ring),true)){
      this.edges.push(e);
      const lo=floor((min(e.z,e.z+e.dz)-pad)/tileSize);
      const hi=floor((max(e.z,e.z+e.dz)+pad)/tileSize);
      for(let j=lo;j<=hi;j++){
        if(!this.rows.has(j))this.rows.set(j,[]);
        this.rows.get(j).push(e);
      }
    }
  }
  at(z) {return this.rows.get(floor(z/tileSize)) || empty;}
  intersects(x,z,r=0) {
    const row=this.at(z);
    return inside(row,x,z) || touches(row,x,z,r);
  }
  contains(x,z,r=0) {
    const row=this.at(z);
    return inside(row,x,z) && !touches(row,x,z,r);
  }
}

const roadWidths=[5.4,4.6,4.4,3.8,2.7,3.3,1.95,1.8,1.45,3.1];
const drivable=e=>e.type<=4||e.type===6;
const street=e=>e.type!==9;
const named=e=>e.name && e.type!==9;
const overpass=e=>e.bridge;
function areaName(x,z) {
  if(hypot(x-2333,z-3193)<1120) return 'Hetméň';
  if(hypot(x-921,z-7270)<810) return 'Kilič';
  if(hypot(x-4400,z+3518)<1190) return 'Duslo';
  if(hypot(x+3727,z+4431)<645) return 'Vodné dielo Kráľová';
  if(x>350 && z<-1020) return 'Veča';
  if(z>1950) return 'Južný chotár';
  return 'Šaľa';
}

// The few smaller standalone monuments and the tower roofs are not
// fully covered by the measured building heights.
const monuments=[
  [-109.78,-117.47,2.19,10],[-89.88,-127.81,.765,3.52],[-96.92,-135.54,.765,3.38],
  [-150.4,-123.94,.485,3.86],[-146.03,-128.55,.485,3.65],[-141.87,-132.93,.485,3.51],
  [802.09,1295.67,1.748,39.1],[-80.95,-143.17,4.167,34.9],
  [1084.74,-2011.86,2.91,25.5],[854.4,-1407.88,2.7,17.1],
  ...waterfront.stacks
];
class District {
  constructor(){
    this.boundary=new Area([city.boundary],221);
    this.water=new Area(city.water,6);
    this.river=new Area(city.rivers,6);
    this.line=[];
    for(let i=0;i<city.center.length;i+=2)this.line.push([city.center[i]*city.scale,city.center[i+1]*city.scale]);
    this.walls=new Grid();
    for(const data of [official.build,city.build])for(const [height,,...rings] of data){
      const shape=rings.flatMap(ring=>edges(metres(ring),true));
      let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
      for(const e of shape){x0=min(x0,e.x);z0=min(z0,e.z);x1=max(x1,e.x);z1=max(z1,e.z);}
      this.walls.add({height:height*.1,shape,x0,x1,z0,z1},x0,z0,x1,z1,4.8);
    }
    this.roads=new Grid();
    this.routes=[];
    for(const [type,idx,flags,line] of city.roads){
      for(const e of edges(metres(line),false)){
        const u=e.x+e.dx,v=e.z+e.dz;
        const obj={...e,type,name:city.names[idx],bridge:!!(flags&1),width:roadWidths[type]};
        this.roads.add(obj,min(e.x,u),min(e.z,v),max(e.x,u),max(e.z,v),37);
        if(drivable(obj))this.routes.push(obj);
      }
    }
  }
  obstacle(x,z,r=0) {
    let h=busObstacle(x,z,r);
    for(const b of this.walls.at(x,z)){
      if(x<b.x0-r||z<b.z0-r||x>b.x1+r||z>b.z1+r)continue;
      if(inside(b.shape,x,z)||touches(b.shape,x,z,r)) h=max(h,b.height);
    }
    for(const [u,v,w,height] of monuments) if((x-u)**2+(z-v)**2<=(w+r)**2)h=max(h,height);
    return h;
  }
  location(x,z) {
    const list=this.roads.at(x,z);
    const lane=nearest(list,x,z,street);
    const nearby=lane?.edge.name ? lane : nearest(list,x,z,named);
    const label=nearby && nearby.d2<30**2 ? nearby.edge.name : areaName(x,z);
    return {lane,label};
  }
}
let district;
const inMap=(x,z)=>x>=-4052 && x<=5076 && z>=-5076 && z<=8656;
const inTown=(world,x,z)=>inMap(x,z) && world.boundary.intersects(x,z,218);
const withinPack=(x,z)=>{
  const [a,b,c,d]=channel.bounds;
  return x>a-9000 && x<c+9000 && z>b-9000 && z<d+9000;
};
function flightPoint(x,z){
  if(inMap(x,z))return [x,z];
  const n=channel.nearest(x,z);
  if(n.dist<=3800)return [x,z];
  return [n.x+(x-n.x)*3800/n.dist,n.z+(z-n.z)*3800/n.dist];
}
function groundPoint(world,x,z) {
  if(inTown(world,x,z))return [x,z];
  const a=nearest(world.boundary.edges,x,z);
  const t=min(1,182/(Math.sqrt(a.d2)||1));
  return [a.x+t*(x-a.x),a.z+t*(z-a.z)];
}
function shipState(x,z,yaw) {
  return {x,z,a:PI/2-yaw,u:0,s:0,w:0,r:0,rw:0};
}
function paddler(){
  return {stroke:0,phase:0,lean:0,steer:0,reverse:false,bailing:0,pull:0,drive:0};
}

// FYZ multiplies crew displacement by a reference mass of 90 kg per seat.
// Preserve each person's actual transverse moment, including a fixed trim.
function crewOffset(config,crew,lean){
  return crewMoment(config,crew,lean)/(90*(config?.people??2));
}
// A permanent bench offset already enters the moment. Keep it out of
// the live control signal, especially when starting solo after a reset.
function crewLean(config,offset){
  return clamp((offset-crewOffset(config,null))/.35,-1,1);
}

// next indexes the gate that opens at the end of the current cycle.
// In a moving phase the same gate is open and remains behind the boat.
function lockState(l,direction,phase,next){
  const entrance=direction>0?0:l.gates.length-1;
  const label={
    ready:'Požiadať o preplavenie', waiting:'Čakanie na otvorenie vrát',
    enter:next===entrance ? 'Vojdi do komory' : 'Prejdi do ďalšej komory',
    filling:'Vyrovnávanie hladiny', exit:'Vyplávaj z komory'
  }[phase];
  // Modelled cycle times in simulation seconds, independent of FPS.
  const duration=phase==='waiting'?20:phase==='filling'?
    (l.id==='selice'?35:l.gates.length>2?75:60):0;
  const open=phase==='enter'||phase==='exit'?next:-1;
  return {id:l.id,name:l.name,direction,phase,label,duration,remaining:duration,
    open,next,active:duration>0};
}

export class Town {
  constructor(vah,visited=[]) {
    district ??= new District();
    this.world=district;
    this.blade={};this.bladeForce={};this.waterNormal={};
    this.vah=vah;
    this.visited=Array.isArray(visited) ? [...new Set(visited.filter(id=>stamps.some(p=>p.id===id)))] : [];
    this.mode='car';
    this.power='paddle';
    this.wind=13;
    this.yaw=0;
    this.y=0;
    this.jump(places[0].x,places[0].z,'car');
  }

  get throttle() {return this._throttle;}
  set throttle(value) {this._throttle=finite(value) ? clamp(value,-.6,1) : 0;}

  obstacle(x,z) {
    return finite(x)&&finite(z) ? this.world.obstacle(x,z) : 0;
  }

  // A capsule with separate nose, centre and tail tests stops a car from
  // cutting corners. The prior elevation selects a deck or the street below.
  groundHeight(x,z,yaw,mode,prior=null) {
    const car=mode==='car', radius=car ? .987 : .343;
    const w=this.world;
    if(!inTown(w,x,z)||railBlocked(this,x,z,radius,mode))return null;
    const h=bridgeHeight(x,z)??railGrade(x,z,prior);
    const raised=h!==null && (prior===null || abs(prior-h)<.36);
    if(!raised && prior>.36)return null;
    if(!raised && h!==null){
      const cross=nearest(w.roads.at(x,z),x,z,overpass);
      if(h<3.51 || !cross || cross.d2>8**2)return null; // sloping embankment
    }
    const dx=sin(yaw),dz=-cos(yaw);
    for(let i=car ? -1 : 0;i<=(car ? 1 : 0);i++){
      const u=x+i*1.314*dx,v=z+i*1.314*dz;
      if(w.obstacle(u,v,radius))return null;
      if(raised && h>.257){
        for(const side of [-1,1]){
          const a=u-side*dz*radius,c=v+side*dx*radius;
          if((bridgeHeight(a,c)??railGrade(a,c,prior))===null)return null;
        }
        // Keep a car between the steel barriers instead of letting it
        // travel along the pedestrian path on the other side of a rail.
        if(car){
          const lane=nearest(w.roads.at(u,v),u,v,e=>e.type===0);
          if(lane && lane.d2<9**2 && lane.d2>4.22**2)return null;
        }
      } else if(w.water.intersects(u,v,3.073+radius))return null;
    }
    const level=raised?h:0;
    if(this.roadTraffic?.blocked(this,x,z,level,yaw,mode))return null;
    return level;
  }

  boatDimensions(){
    const b=this.vah?.models?.[this.power],p=this.config;
    const spread=.5*clamp(setting(p?.widthExtra,setting(b?.sirka,0)),0,.2);
    const offset=clamp(setting(p?.tankOffset,setting(b?.kanVon,0)),0,.4);
    const floats=p?.tanks??b?.kanistre??true;
    // Plan 2 widens the gunwale but retains the original float mounts.
    const extra=p?.planV2?.020:0;
    return {spread:spread+extra,floats,half:spread+(floats?1.075+offset:.6756+extra)};
  }

  boatBlock(x,z,yaw,state=this.lock) {
    // All supported loadouts fit into this broad-phase disc. In open water
    // this is the only GIS lookup. Near a bank use the actual beam instead.
    if(!channel.contact(x,z,2.57,state))return null;
    const {spread,floats,half}=this.boatDimensions();
    const dx=sin(yaw),dz=-cos(yaw);
    for(const [d,r,k] of hullStations){
      const hit=channel.contact(x+d*dx,z+d*dz,r+spread*k+.012,state);
      if(hit)return hit;
    }
    if(floats){
      const reach=half-.19;
      for(const d of floatStations){
        const u=x+d*dx,v=z+d*dz;
        // The extra 22 mm cover the outer straps on a 380 mm canister.
        const hit=channel.contact(u-reach*dz,v+reach*dx,.212,state)||
          channel.contact(u+reach*dz,v-reach*dx,.212,state);
        if(hit)return hit;
      }
    }
    return null;
  }

  launch(x,z){
    const w=this.world,{half}=this.boatDimensions();
    const valid=(u,v,direction=1)=>{
      if(!channel.wet(u,v,half+.022))return null;
      const ctx=this.vah.flow(u,v,w.line,this.config);
      // Push off at a shallow angle to the current. At Veľká pláž the
      // shoreline curves inwards after 50 m, straight into a parallel bow.
      const inward=clamp((ctx.dist-18)/175,0,.26)/(ctx.dist||1);
      const yaw=heading(ctx.dx*direction+inward*(ctx.x-u),ctx.dz*direction+inward*(ctx.z-v));
      if(this.boatBlock(u,v,yaw,null) || (ctx.depth!==null && ctx.depth<.26))return null;
      return {x:u,z:v,y:waterY,yaw};
    };
    const c=channel.nearest(x,z), f=channel.chamber(x,z);
    // A pin inside a gated structure means waiting outside its upper gate.
    // Never use map travel to put a boat inside an unrequested chamber.
    for(const l of channel.locks){
      if((f?.lock===l&&f.along>=0&&f.along<=l.length)||
          hypot(l.x-x,l.z-z)<12||channel.barriers.some(b=>b.id===l.id&&hypot(b.x-x,b.z-z)<12)){
        const g=l.gates[0];
        for(const d of [29,21,17,42,55]){
          const spot=valid(g.x-d*g.dx,g.z-d*g.dz);
          if(spot)return spot;
        }
      }
    }
    const local=inMap(x,z);
    const nearWater=f||c.dist<=(c.offset>0?c.left:c.right)+22;
    const onRiver=local ? w.river.intersects(x,z)||f : nearWater && channel.wet(x,z);
    if(onRiver){
      const direction=f&&f.along>f.lock.length ? -1 : 1;
      const spot=valid(x,z,direction);
      if(spot)return spot;
    }
    // At a pier, find a clear opening before falling back to the bank.
    if(onRiver){
      for(const r of [2.4,4.8,7.2,11,16])for(let i=0;i<12;i++){
        const a=i*PI/6,spot=valid(x+r*sin(a),z+r*cos(a));
        if(spot)return spot;
      }
    }
    if(local){
      const bank=nearest(w.river.edges,x,z);
      const aim=channel.nearest(bank.x,bank.z);
      const l=hypot(aim.x-bank.x,aim.z-bank.z)||1;
      for(const d of [5.8,8,12,17,24,33,46,63,82,115,148]){
        const t=min(1,d/l);
        const spot=valid(bank.x+t*(aim.x-bank.x),bank.z+t*(aim.z-bank.z));
        if(spot)return spot;
      }
    }
    for(const ds of [0,9,-9,21,-21,48,-48,85,-85,164,-164,-380,380,-500,500]){
      const p=channel.at(c.s+ds);
      for(const lateral of [0,-12,12,-24,24]){
        const spot=valid(p.x+lateral*p.dz,p.z-lateral*p.dx);
        if(spot)return spot;
      }
    }
    return null;
  }

  park(x,z,mode,yaw,keep) {
    const w=this.world;
    [x,z]=groundPoint(w,x,z);
    const free=(u,v,a,prior=null)=>{
      const y=this.groundHeight(u,v,a,mode,prior);
      return y===null ? null : {x:u,z:v,y,yaw:a};
    };
    if(keep || mode==='walk'){
      // Keep the correct level when getting out of the car on Váhová,
      // underneath the elevated section of SNP.
      const prior=keep&&(this.mode==='car'||this.mode==='walk') ? this.y : null;
      const spot=free(x,z,yaw,prior);
      if(spot)return spot;
    }
    if(mode==='walk'){
      // Prefer disembarking on the closest bank, also inside concave bends.
      if(w.water.intersects(x,z,4)){
        const bank=nearest(w.water.edges,x,z);
        const angle=heading(bank.x-x,bank.z-z);
        for(const r of [4.625,7.29,11.43])for(let i=0;i<16;i++){
          const a=angle+i*PI/8;
          const spot=free(bank.x+r*sin(a),bank.z-r*cos(a),yaw);
          if(spot)return spot;
        }
      }
      for(const r of [1,2.1,3.5,5,7.5,10,14,19,25,32,41,53,68,85,110]){
        for(let i=0;i<24;i++){
          const a=i*PI/12;
          const spot=free(x+r*sin(a),z-r*cos(a),yaw);
          if(spot)return spot;
        }
      }
    }
    // Search all drivable ways only on explicit travel/reset. A snapped
    // point might be in a wall (survey offsets), so try the next road too.
    let best=null,minimum=Infinity;
    for(const e of w.routes){
      const t=fraction(e,x,z),u=e.x+t*e.dx,v=e.z+t*e.dz;
      const d=(x-u)**2+(z-v)**2;
      if(d>=minimum)continue;
      const a=mode==='car' ? heading(e.dx,e.dz) : yaw;
      const spot=free(u,v,a,e.type>0&&!e.bridge ? 0 : null);
      if(spot){best=spot;minimum=d;}
    }
    return best;
  }

  flightFloor(x,z){
    const building=this.world.obstacle(x,z,3.14);
    const deck=bridgeHeight(x,z)??railGrade(x,z);
    return max(3.62,building+2.7,deck===null ? 0 : deck+11.72);
  }

  relocate(x,z,mode,keep=false) {
    if(!modes.includes(mode)||!finite(x)||!finite(z)||!withinPack(x,z))return false;
    if(mode!=='fly'&&mode!=='boat'&&!inMap(x,z))return false;
    const place=places.find(p=>abs(p.x-x)<.05&&abs(p.z-z)<.05);
    const aim=place && lookAt[place.id];
    let yaw=finite(this.yaw) ? this.yaw : 0;
    if(aim && !keep)yaw=heading(aim[0]-x,aim[1]-z);
    let pos;
    if(mode==='fly'){
      [x,z]=flightPoint(x,z);
      const alt=!keep&&finite(place?.y) ? place.y : this.mode==='fly' ? this.y : 32;
      pos={x,z,y:max(this.flightFloor(x,z),finite(alt) ? alt : 32),yaw};
    } else if(mode==='boat'){
      if(!this.vah?.flow || !this.vah?.sail)return false;
      pos=this.launch(x,z);
    } else pos=this.park(x,z,mode,yaw,keep);
    if(!pos)return false;
    if(mode==='car'&&place?.id==='centrum'&&!keep)pos.yaw=yaw;
    Object.assign(this,pos);
    this.mode=mode;
    this.roll=0;
    this.pitch=0;
    this.speed=0;
    this.throttle=0;
    this.pedal=0;
    this.boom=0;
    this.stroke=0;
    this.strokePhase=0;
    this.crewInput=null;
    this.soloInput=null;
    this.forces=null;
    this.handDown=false;
    this.steer=0;
    this.lift=0;
    this.drift=0;
    this.km=null;
    this.distance=0;
    this.lock=null;
    this.clearedLock=null;
    this.actionDown=false;
    this.arrived=false;
    this.collisionTimer=0;
    this.ship=shipState(this.x,this.z,this.yaw);
    this.turn=freshTurn();
    this.refresh();
    return true;
  }
  jump(x,z,mode=this.mode) {
    return this.relocate(x,z,mode);
  }
  switchMode(mode) {
    if(mode===this.mode)return true;
    return this.relocate(this.x,this.z,mode,true);
  }
  reset() {
    const {x,z,mode}=this;
    if(mode==='boat'&&finite(x)&&finite(z)){
      const c=channel.nearest(x,z);
      if(this.lock){
        const l=channel.locks.find(l=>l.id===this.lock.id);
        if(l)return this.jump(l.x,l.z,'boat');
      }
      // Avoid resetting directly into the next pillar in the current.
      for(const side of [0,-14,14,-26,26]){
        const u=c.x+side*c.dz,v=c.z-side*c.dx;
        if([0,5,10,15,20].some(d=>this.boatBlock(u+d*c.dx,v+d*c.dz,heading(c.dx,c.dz),null)))continue;
        if(this.jump(u,v,'boat'))return true;
      }
      return this.jump(c.x,c.z,'boat');
    }
    if(mode==='walk'&&finite(x)&&finite(z)){
      const road=nearest(this.world.routes,x,z);
      return this.jump(road.x,road.z,'walk');
    }
    if(this.jump(x,z,mode))return true;
    return this.jump(places[0].x,places[0].z,'car');
  }

  refresh() {
    const {x,z,world:w}=this;
    if(this.mode==='boat'){
      this.boatReadout(this.vah.flow(x,z,w.line,this.config));
      this.lockPosition(noop);
      return;
    }
    const track=channel.nearest(x,z);
    this.station=track.s;this.river=track.river;
    this.convergence=channel.convergence(x,z);
    this.estimated=false;
    this.km=null;
    if(this.mode==='fly'&&!inMap(x,z)){
      this.street=this.riverName();
      this.onRoad=false;
      return;
    }
    const {lane,label}=w.location(x,z);
    this.onRoad=!!lane && lane.d2<=(lane.edge.width+.41)**2 && drivable(lane.edge);
    if(this.mode==='car'){
      // Sample at the axles of the rendered wagon, forward along local -Z.
      // A street under the viaduct stays level even with a deck overhead.
      const dx=sin(this.yaw),dz=-cos(this.yaw);
      const level=(u,v)=>bridgeHeight(u,v)??railGrade(u,v,this.y)??0;
      const front=level(x+dx*1.355,z+dz*1.355);
      const rear=level(x-dx*1.323,z-dz*1.323);
      this.pitch=this.y>0 ? atan2(front-rear,2.678) : 0;
    }
    if(this.y>.21 && this.mode!=='fly' && bridgeHeight(x,z)!==null){
      this.street=x>1300 ? 'Železničný most' : z<-957 ? 'Most do Veče' : 'SNP';
      this.onRoad=x<=1300;
    } else if(this.y>.21&&this.mode!=='fly'&&railGrade(x,z,this.y)!==null){
      this.street='Železničný násyp';this.onRoad=false;
    } else this.street=label;
  }

  riverName(){
    if(hypot(this.x-beach.x,this.z-beach.z)<72)return 'Váh · Veľká pláž';
    if(this.arrived)return 'Čierne more · Sulina';
    let nearest=null,distance=4300**2;
    for(const place of channel.cities){
      if(abs(place.s-this.station)>6500)continue;
      const d=(this.x-place.x)**2+(this.z-place.z)**2;
      if(d<distance){nearest=place;distance=d;}
    }
    return nearest ? this.river+' · '+nearest.name : this.river;
  }

  boatReadout(ctx,emit){
    this.convergence=channel.convergence(this.x,this.z);
    this.km=finite(ctx.km) ? ctx.km : null;
    this.station=ctx.s;
    this.river=ctx.river;
    this.estimated=!!ctx.estimated;
    this.current=ctx.speed;
    this.depth=ctx.depth;
    if(emit&&!this.arrived&&ctx.s>channel.length-80){
      const [x,z]=channel.center.at(-1);
      if(hypot(this.x-x,this.z-z)<95||(ctx.s>=channel.length-.1&&ctx.dist<620)){
        this.arrived=true;
        emit('arrive','Čierne more · Sulina');
      }
    }
    this.street=this.riverName();
  }

  moor(){
    this.throttle=0;this.speed=0;this.stroke=0;this.steer=0;this.boom=0;
    this.forces=null;
    for(const seats of [this.crewInput,this.soloInput])if(seats)for(const member of seats){
      member.stroke=member.phase=member.pull=member.drive=member.steer=0;
      member.reverse=false;
    }
    this.strokePhase=0;
    this.ship.u=0;this.ship.s=0;this.ship.w=0;
    this.turn=freshTurn();
    if(rig(this))this.power=engine(this)?'motor':'paddle';
  }

  // Only the gate machinery is timed. The player always steers into,
  // between and out of chambers. The mooring never changes coordinates.
  passLock(){
    const q=this.lock;
    if(this.mode!=='boat'||q?.phase!=='ready')return false;
    const l=channel.locks.find(l=>l.id===q.id);
    this.lock=lockState(l,q.direction,'waiting',q.next);
    this.moor();
    return true;
  }

  // Ordinary map travel never drops a boat inside a lock. A saved game may
  // resume there if the position, travel direction and gate cycle agree.
  restoreLock(x,z,yaw,data){
    if(this.mode!=='boat'||!data||![x,z,yaw,data.remaining].every(finite))return false;
    const f=channel.chamber(x,z);
    if(!f||f.lock.id!==data.id)return false;
    const {lock:l,along,dist}=f,{phase,direction,next}=data;
    const last=l.gates.length-1;
    if((direction!==1&&direction!==-1)||!Number.isInteger(next)||next<0||next>last)return false;
    const entrance=direction>0?0:last,exit=last-entrance;
    const relative=(along-l.gates[next].along)*direction;
    if(phase==='ready'||phase==='waiting'){
      if(next!==entrance||relative>0||relative< -55||dist>l.half+10)return false;
    }else if(phase==='filling'||phase==='exit'||phase==='enter'){
      if(phase==='filling'&&next===entrance)return false;
      if(phase==='exit'&&next!==exit||phase==='enter'&&next===exit)return false;
      if(next!==entrance&&(along-l.gates[next-direction].along)*direction<0)return false;
      if(relative>(phase==='enter'?32.01:phase==='exit'?9:0))return false;
    }else return false;
    const state=lockState(l,direction,phase,next);
    if(data.open!==state.open||data.remaining<0||data.remaining>state.duration||
       this.boatBlock(x,z,yaw,state))return false;
    state.remaining=data.remaining;
    this.lock=state;this.clearedLock=null;
    this.x=this.ship.x=x;this.z=this.ship.z=z;this.yaw=yaw;this.ship.a=PI/2-yaw;
    if(state.active)this.moor();
    this.boatReadout(this.vah.flow(x,z,this.world.line,this.config));
    return true;
  }

  lockPosition(emit){
    const f=channel.chamber(this.x,this.z);
    if(!f){this.lock=null;this.clearedLock=null;return;}
    const {lock:l,along,dist}=f;
    if(this.clearedLock===l.id){
      if(along < -65||along>l.length+65)this.clearedLock=null;
      else return;
    }
    const q=this.lock;
    if(q&&q.id===l.id&&q.phase!=='ready'){
      const direction=q.direction;
      const end=direction>0 ? l.length : 0;
      if(q.phase==='exit'&&(along-end)*direction>9){
        this.lock=null;
        this.clearedLock=l.id;
        emit('info',l.name+' · preplavené');
        return;
      }
      if(q.phase==='enter'){
        const from=l.gates[q.open];
        const target=q.open+direction;
        const passed=(along-from.along)*direction;
        if((q.open===0||q.open===l.gates.length-1)&&passed< -65){this.lock=null;return;}
        if(passed>min(32,abs(l.gates[target].along-from.along)*.26)){
          this.moor();
          this.lock=lockState(l,direction,'filling',target);
          emit('info',this.lock.label);
        }
      }
      return;
    }
    const direction=along<=0 ? 1 : -1;
    const distance=direction>0 ? -along : along-l.length;
    if(distance<0||distance>55||dist>l.half+10){this.lock=null;return;}
    if(q?.id===l.id&&q.direction===direction)return;
    this.lock=lockState(l,direction,'ready',direction>0?0:l.gates.length-1);
  }

  lockStep(dt,emit){
    const q=this.lock;
    this.moor();
    this.ship.r*=Math.exp(-2.2*dt);this.ship.rw=0;this.roll=this.ship.r;
    q.remaining=max(0,q.remaining-dt);
    if(q.remaining>1e-8)return;
    const l=channel.locks.find(l=>l.id===q.id);
    const exit=q.direction>0 ? l.gates.length-1 : 0;
    this.lock=lockState(l,q.direction,q.next===exit?'exit':'enter',q.next);
    emit('info','Vráta otvorené · '+this.lock.label);
  }

  impact(reason,emit) {
    if(this.collisionTimer>0)return;
    this.collisionTimer=.88;
    emit('crash',reason);
  }

  drive(keys,dt,emit) {
    const car=this.mode==='car';
    const {boost,brake,hand,sprint}=keys;
    let yaw=this.yaw,side=0;
    if(car){
      const v=this.speed, speed=abs(v);
      const limit=this.onRoad ? sprint ? 36 : 24 : sprint ? 15.3 : 10.4;
      this.pedal=approach(this.pedal,boost&&!brake&&!hand ? 1 : 0,dt*4.22);
      // Engine torque fades with speed. Coasting, braking and changing
      // direction have distinct time scales. The wagon's axle spacing is
      // 2.678 m, with lateral acceleration limited by available tyre grip.
      const traction=(sprint ? 4.12 : 3.275)/(1+.026*speed);
      const gravity=9.81*sin(this.pitch);
      if(hand || (boost && brake))this.speed=approach(v,0,9.34*dt);
      else if(boost)this.speed=approach(v,limit,max(0,(v<0 ? 8.44 : traction*this.pedal)-gravity)*dt);
      else if(brake)this.speed=approach(v,-6.2,(v>0 ? 8.68+gravity : max(0,2.44+gravity))*dt);
      else this.speed=sign(v)*max(0,speed-(.449+.0031*v*v+sign(v)*gravity)*dt);
      this.speed=railSpeed(this,dt);
      if(this.roadTraffic)this.speed=this.roadTraffic.safeSpeed(this,dt);
      let turn=tan(this.steer*.478)*this.speed/2.678;
      const grip=(this.onRoad ? 7.38 : 4.52)/max(1,speed);
      turn=clamp(turn,-grip,grip);
      yaw+=turn*(hand?1.49:1)*dt;
      side=hand ? -.117*this.speed*this.steer : 0;
      this.roll=approach(this.roll,clamp(-turn*this.speed*.0071,-.078,.078),dt*.29);
    } else {
      this.speed=approach(this.speed,hand ? 0 : boost ? sprint ? 4.84 : 1.59 : brake ? -1.13 : 0,dt*5.36);
      yaw+=this.steer*2.35*dt;
      side=axis(keys.lean)*1.32;
    }
    const dx=(this.speed*sin(yaw)+side*cos(yaw))*dt;
    const dz=(-this.speed*cos(yaw)+side*sin(yaw))*dt;
    const move=(u,v,a)=>{
      const x=this.x+u,z=this.z+v,y=this.groundHeight(x,z,a,this.mode,this.y);
      if(y===null)return false;
      this.x=x;this.z=z;this.y=y;this.yaw=a;
      return true;
    };
    if(move(dx,dz,yaw))return;
    if(!car){
      // Slide along the unobstructed component at a corner.
      if(abs(dx)>abs(dz)){
        if(dx&&move(dx,0,yaw))return;
        if(dz&&move(0,dz,yaw))return;
      } else {
        if(dz&&move(0,dz,yaw))return;
        if(dx&&move(dx,0,yaw))return;
      }
      this.yaw=yaw;
      this.speed=0;
      return;
    }
    if(abs(this.speed)>1.24){
      const x=this.x+sin(yaw)*2.48*sign(this.speed);
      const z=this.z-cos(yaw)*2.48*sign(this.speed);
      const reason=this.y>.35 ? 'Zvodidlá mosta' : !inTown(this.world,x,z) ? 'Okraj mesta' :
        this.world.water.intersects(x,z,4.5) ? 'Breh' : 'Prekážka';
      this.impact(reason,emit);
    }
    // A brief rebound leaves enough turning room to reverse out.
    this.speed*=-.155;
    this.roll*=.43;
    const back=.075*sign(this.speed);
    move(back*sin(this.yaw),-back*cos(this.yaw),this.yaw);
  }

  fly(keys,dt,emit) {
    this.yaw+=this.steer*1.77*dt;
    const maxSpeed=keys.sprint ? 58 : 22;
    const thrust=keys.hand ? 38 : keys.sprint ? 28 : 13;
    this.speed=approach(this.speed,keys.hand ? 0 : keys.boost ? maxSpeed : keys.brake ? -.65*maxSpeed : 0,
      thrust*dt);
    // The keyboard maps Q/E to lean on the boat and altitude on the
    // drone. Only a separate lateral axis should cause sideways flight.
    const side=keys.hand||keys.up||keys.down ? 0 : axis(keys.lean)*maxSpeed*.66;
    this.drift=approach(this.drift,side,thrust*dt);
    const vx=this.speed*sin(this.yaw)+this.drift*cos(this.yaw);
    const vz=-this.speed*cos(this.yaw)+this.drift*sin(this.yaw);
    const u=this.x+vx*dt,v=this.z+vz*dt;
    const [x,z]=flightPoint(u,v);
    if(u!==x||v!==z){
      this.speed=0;this.drift=0;
      if(this.collisionTimer<=0){emit('info','Okraj mapy');this.collisionTimer=2;}
    }
    const rate=keys.sprint?26:13;
    let climb=(Number(!!keys.up)-Number(!!keys.down))*rate;
    const floorHere=this.flightFloor(this.x,this.z),floorNext=this.flightFloor(x,z);
    // Look ahead in short spatial increments so that church towers and
    // bridge trusses lead to a climb rather than a single-frame height jump.
    const velocity=hypot(vx,vz);
    if(velocity>.05){
      const desired=keys.hand ? 0 : keys.boost ? maxSpeed : keys.brake ? maxSpeed*.65 : 0;
      const ahead=min(velocity+.75*thrust,max(velocity,desired));
      for(let t=0;t<2.1;t+=min(.35,3.2/ahead)){
        const lead=t*ahead/velocity;
        const h=this.flightFloor(x+vx*lead,z+vz*lead);
        const diff=h-this.y;
        if(diff>0)climb=max(climb,min(rate,diff/max(.12,t-.34)));
        else if(t>0&&climb<0)climb=max(climb,diff/(t+.08));
      }
    }
    this.lift=approach(this.lift,climb,dt*rate*2.7);
    const alt=this.y+this.lift*dt;
    if(floorNext>alt && floorNext>floorHere+.01){
      // When starting immediately against a wall, hover until clear.
      this.speed=0;this.drift=0;
      this.y=clamp(alt,floorHere,420);
    }else{
      this.x=x;this.z=z;
      this.y=clamp(alt,floorNext,420);
    }
    if(this.y!==alt)this.lift=0;
  }

  // Keep the retained players' lean, buckets and blade phases. A blade
  // moving to the opposite rail must leave the water first. Never reuse
  // the departing player's stroke, nor mutate a previous network snapshot.
  resizeCrew(previous,count){
    const resize=(seats,size)=>Array.from({length:size},(_,i)=>{
      if(i>=min(previous,count)||!seats?.[i])return paddler();
      const state=seats[i];
      if(paddleSide(i,previous)===paddleSide(i,count))return {...state};
      return {...paddler(),lean:state.lean,bailing:state.bailing};
    });
    if(this.soloInput)this.soloInput=resize(this.soloInput,3);
    if(this.crewInput||!this.soloInput){
      this.crewInput=resize(this.crewInput,count);
      this.bailing=max(...this.crewInput.map(p=>p.bailing));
      this.lean=crewLean(this.config,crewOffset(this.config,this.crewInput));
    }
    const active=this.crewInput??this.soloInput;
    this.stroke=max(...active.map(p=>p.stroke));this.strokePhase=active[0].phase;
    this.forces=null;
  }

  // Seats 0, 1, 2 are stern, bow, middle. In a pair the opposing moments
  // can cancel. With three paddlers two blades pull to port. On recovery
  // a blade exerts no thrust. A null input is a zero-time settings preview.
  crewDrive(inputs,dt,solo=false){
    const config=this.config || {};
    const count=clamp(config.people??2,1,3),preview=inputs===null;
    if(!solo&&this.crewInput&&this.crewInput.length!==count)this.resizeCrew(this.crewInput.length,count);
    const crew=solo ? (this.soloInput ??= [paddler(),paddler(),paddler()]) :
      (this.crewInput ??= Array.from({length:count},paddler));
    const paddling=paddles(this)&&!this.lock?.active;
    let thrust=0,helm=0,total=0,paddleMoment=0,sideTotal=0,portArm=0;
    const gain=setting(config.steering,1);
    const pitch=(this.hydro?.pitch||0)+.004*this.ship.u,normal=this.waterNormal;
    normal.x=-sin(this.roll)*cos(pitch);normal.y=cos(this.roll)*cos(pitch);normal.z=-sin(pitch);
    for(let i=0;i<count;i++){
      const state=crew[i],keys=preview?state:solo?inputs:inputs[i]||{};
      const side=paddleSide(i,count);
      const force=max(0,setting(i===0?config.forceA:i===1?config.forceB:config.forceC,85));
      const rate=max(0,setting(i===0?config.rateA:i===1?config.rateB:config.rateC,55));
      total+=force;
      state.lean=solo ? axis(keys.lean) : damp(state.lean,axis(keys.lean),4.8,dt);
      state.bailing=clamp(setting(solo?(i===0?this.bailing:0):keys.bailing,0),0,.86);
      const ready=paddling&&!(i===0&&engine(this))&&!keys.hand&&!state.bailing&&rate>0&&force>0;
      const turn=ready?axis(keys.steer):0;
      state.steer=paddling ? turn : i===0 ? axis(keys.steer) : 0;
      const drive=!ready?0:preview?setting(state.drive,0):
        !!keys.boost!==!!keys.brake?(keys.boost?1:-.6):0;
      state.drive=drive;
      const target=drive?1:abs(turn);
      // A sweep without a forward command works in opposite directions
      // on the two sides. A pair of sweeps can turn the hull in place.
      const axial=drive ? drive*(1-.23*abs(turn)) : solo?0:-.51*side*turn;
      state.stroke=ready?approach(state.stroke,target,dt*7.5):0;
      if(state.stroke===0){state.phase=0;state.pull=0;state.reverse=false;continue;}
      if(target)state.reverse=axial<0;
      state.phase=(state.phase+rate*dt/60)%1;
      // Configured newtons are peak values. A half-sine pull followed
      // by the recovery averages 85/π ≈ 27 N per person at steady pace.
      const {efficiency}=paddleStroke({
        planV2:config.planV2,widthExtra:config.widthExtra,heightExtra:config.heightExtra,
        seat:i,side,phase:state.phase,stroke:state.stroke,
        lean:state.lean,trim:i===0?config.trimA:i===1?config.trimB:config.trimC,
        reverse:state.reverse,steer:turn,draft:this.draft??this.vah.models.paddle.ponor,
        roll:this.roll,pitch,
        heave:this.hydro?.heave,leftWave:this.hydro?.leftWave,rightWave:this.hydro?.rightWave,
        bowWave:this.hydro?.bowWave,middleWave:this.hydro?.middleWave
      },this.blade);
      const pull=force*state.stroke*max(0,sin(2*PI*state.phase))*efficiency*(axial>0?paddleFactor(this.ship.u):1);
      state.pull=axial*pull;
      thrust+=state.pull;
      // A sweep pushes the bow and stern in opposite transverse directions.
      // Total blade force cannot exceed the immersed force of the stroke.
      const sweep=clamp(turn*gain,-1,1)*.62;
      // The middle blade passes close to the resistance centre. Blend
      // its transverse push through zero there instead of inventing a
      // full steering stroke with a reversed moment at mid-pull.
      const arm=i===0?-1:i===1?1:clamp((this.blade.station-(this.turn?.centre||1.98))/.75,-1,1);
      const sideForce=arm*pull*sign(sweep)*
        min(abs(sweep),Math.sqrt(max(0,1-axial*axial)));
      const load=bladeLoad(this.blade,state.pull,sideForce,normal,this.bladeForce);
      paddleMoment+=load.moment;sideTotal+=load.side;
      if(i===0)portArm=load.across;
      if(i===1&&count===2&&crew[0].pull*state.pull>0&&
        abs(state.phase-crew[0].phase)<1e-8&&turn===0&&!crew[0].steer){
        // In calm water, a synchronised pair can balance a small reach
        // difference by moving pressure within the two 15 cm blades.
        // Never cancel unequal effort, loss of a blade, waves or heel.
        const a=crew[0],margin=.075*(abs(a.pull)+abs(state.pull));
        const matched=force===setting(config.forceA,85)&&a.stroke===state.stroke&&
          abs(a.lean+state.lean)<1e-8&&abs((config.trimA||0)+(config.trimB||0))<1e-8&&
          abs(this.roll)<1e-8&&abs((this.hydro?.leftWave||0)-(this.hydro?.rightWave||0))<1e-8;
        if(matched)paddleMoment-=clamp(paddleMoment,-margin,margin);
        else{
          const paired=sign(state.pull)*min(abs(a.pull),abs(state.pull));
          paddleMoment+=paired*clamp(portArm+load.across,-.15,.15);
        }
      }
      helm+=turn*force;
    }
    const bok=crewOffset(config,crew);
    if(!solo)this.lean=crewLean(config,bok);
    this.stroke=max(crew[0].stroke,count>1?crew[1].stroke:0,count>2?crew[2].stroke:0);
    this.strokePhase=crew[0].phase;
    return {bok,newtons:thrust,paddleMoment,paddleSide:sideTotal,thrust:thrust/(total||1),helm:helm/(total||1)};
  }

  // A configuration change can occur between ticks, including during a
  // pause. Recompute the instantaneous pulls, yaw and roll moments with
  // the same integrator at dt=0 on a copy. Preserve the actual course,
  // velocity, lock, time, heave, bilge and controls of the voyage.
  previewCrew(){
    if(this.mode!=='boat'||!this.ship||this.lock?.active||(!this.crewInput&&!this.soloInput))return false;
    const crew=this.crewDrive(null,0,!this.crewInput);
    const motor=engine(this),blades=paddles(this);
    if(!motor&&blades)this.steer=clamp(crew.helm,-1,1);
    const steer=clamp(this.steer*setting(this.config?.steering,1),-1,1);
    const probe=Object.create(this);
    probe.ship={...this.ship,a:PI/2-this.yaw};
    probe.turn=freshTurn();probe.manualSail=true;
    const ctx=this.vah.flow(this.x,this.z,this.world.line,this.config);
    this.vah.sail(probe,{steer,bok:crew.bok,motor,blades,paddleN:crew.newtons,
      motorN:motor?this.throttle*this.config.motorThrust:0,
      paddleMoment:crew.paddleMoment,paddleSide:crew.paddleSide},ctx,0);
    this.turn=probe.turn;this.forces=probe.forces;
    return true;
  }

  paddle(keys,dt,emit) {
    if(keys.action&&!this.actionDown)this.passLock();
    this.actionDown=!!keys.action;
    const inputs=Array.isArray(keys.crew)?keys.crew:null;
    const crew=inputs ? this.crewDrive(inputs,dt) :
      finite(this.config?.forceA) ? this.crewDrive(keys,dt,true) : null;
    if(!inputs)this.crewInput=null;
    const controls=inputs ? inputs[0]||{} : keys;
    if(this.lock?.active){this.lockStep(dt,emit);return;}
    // FYZ uses a mathematical angle from +X. The chase camera and all
    // other town modes use a compass angle from north.
    const ship=this.ship,w=this.world;
    const ctx=this.vah.flow(this.x,this.z,w.line,this.config);
    ship.x=this.x;ship.z=this.z;ship.a=PI/2-this.yaw;
    let thrust=0, helm=this.steer;
    const motor=engine(this),blades=paddles(this);
    if(!motor)this.throttle=0;
    if(controls.hand&&!this.handDown&&!motor){
      if(this.power==='sail'){
        this.power='reef';
        emit('info','Plachta skrátená');
      }else if(this.power==='reef'){
        this.power='paddle';
        emit('info','Plachta stiahnutá');
      }
    }
    this.handDown=!!controls.hand;
    if(motor){
      if(controls.hand)this.throttle=0;
      else {
        const axisInput=axis(controls.gas);
        const drive=axisInput||(!blades||inputs?Number(!!controls.boost)-Number(!!controls.brake):0);
        this.throttle+=drive*.635*dt;
      }
      thrust=this.throttle;
      // The motor and paddle moments now have separate signed force arms.
      // Do not feed the front paddler's stroke into the outboard twice.
    }else if(blades&&crew){
      thrust=crew.thrust;helm=crew.helm;
      this.steer=clamp(helm,-1,1);
    }else if(blades){
      const drive=keys.hand ? 0 : keys.brake ? -.6 : keys.boost ? 1 : 0;
      this.stroke=approach(this.stroke,max(abs(drive),abs(this.steer)),dt*5);
      this.strokePhase=(this.strokePhase+dt*(.62+this.stroke*.49))%2;
      const catchPhase=cos(this.strokePhase*PI*2);
      thrust=drive*(.782+.218*catchPhase);
      // A sweep stroke on one side also lets the crew pivot from rest.
      helm*=.764+.218*catchPhase;
    }
    if(!blades)this.stroke=0;
    const before=this.power;
    const steer=clamp(helm*setting(this.config?.steering,1),-1,1);
    const bok=crew?.bok??crewOffset(this.config,null,axis(keys.lean));
    const motorN=motor?this.throttle*(this.config?.motorThrust??400):0;
    const paddleN=crew?crew.newtons:undefined;
    this.vah.sail(this,{throttle:thrust,steer,bok,paddleN,motorN,motor,blades,
      paddleMoment:crew?.paddleMoment,paddleSide:crew?.paddleSide},ctx,dt);
    if(before==='sail'&&this.power==='reef')emit('info','Silný náklon. Posádka skrátila plachtu.');
    const yaw=PI/2-ship.a;
    let blocked=this.boatBlock(ship.x,ship.z,yaw);
    // The bathymetry covers the surveyed ten-kilometre reach only. Near
    // a shoal, let the crew back out towards deeper water after grounding.
    // The pivoting leeboard kicks up and must not trigger a hull collision.
    const draft=this.hydro?.hardDraft??this.hydro?.groundDraft??this.vah.models?.[this.power]?.ponor??.153;
    if(!blocked && ctx.depth!==null && ctx.depth<max(.4,draft+.15)){
      const depth=this.vah.flow(ship.x,ship.z,w.line,this.config).depth;
      if(depth!==null && depth<draft && depth<=ctx.depth)blocked='Plytčina';
    }
    if(!blocked){
      if((ship.x-this.x)*sin(yaw)-(ship.z-this.z)*cos(yaw)<0)this.speed=-this.speed;
      this.x=ship.x;this.z=ship.z;this.yaw=yaw;
    } else {
      // Preserve the physics integrator's roll and yaw rate but reject
      // movement through a bank. Push gently away from a jammed bow.
      if(abs(this.speed)>.53)this.impact(blocked,emit);
      const dx=ship.x-this.x,dz=ship.z-this.z;
      const length=hypot(dx,dz);
      if(length>1e-8){
        const x=this.x-.126*dx/length,z=this.z-.126*dz/length;
        if(!this.boatBlock(x,z,yaw)){this.x=x;this.z=z;}
      }
      if(!this.boatBlock(this.x,this.z,yaw))this.yaw=yaw;
      ship.x=this.x;ship.z=this.z;ship.a=PI/2-this.yaw;
      ship.u*=-.21;ship.s*=-.28;
      this.speed=hypot(ship.u,ship.s);
    }
    this.y=waterY;
    this.boatReadout(ctx,emit);
    this.lockPosition(emit);
  }

  collect(emit){
    if(this.mode==='fly'||this.distance<3 || this.visited.length===stamps.length)return;
    for(const place of stamps){
      if(this.visited.includes(place.id))continue;
      if((place.mode==='boat')!==(this.mode==='boat'))continue;
      if(place.id==='most' && this.y<1)continue;
      const radius=place.mode==='boat'?27:22;
      if((this.x-place.x)**2+(this.z-place.z)**2>radius*radius)continue;
      this.visited.push(place.id);
      emit('stamp',place);
    }
  }

  step(keys,dt,emit=noop) {
    if(!finite(dt)||dt<=0)return;
    if(!keys || typeof keys!=='object')keys={};
    if(typeof emit!=='function')emit=noop;
    if(!powers.includes(this.power))this.power='paddle';
    // Skipper's 90 km/h steady wind can have gusts up to 90% above it.
    this.wind=finite(this.wind)?clamp(this.wind,0,171):13;
    this.windBearing=finite(this.windBearing) ? this.windBearing : 310;
    if(!finite(this.x)||!finite(this.z)||!finite(this.yaw)||!finite(this.y)||!finite(this.speed)){
      this.reset();
      return;
    }
    // Bound a long background-tab pause and keep the hull and car probes
    // closer together than the narrowest obstacle.
    const time=min(dt,.25),steps=max(1,Math.ceil(time/frame-1e-8)),h=time/steps;
    for(let i=0;i<steps;i++){
      const x=this.x,z=this.z;
      this.collisionTimer=max(0,this.collisionTimer-h);
      const steer=this.mode==='boat'&&Array.isArray(keys.crew)?keys.crew[0]?.steer:keys.steer;
      this.steer=approach(this.steer,axis(steer),h*(this.mode==='car'?5.65:9.55));
      if(this.mode==='boat')this.paddle(keys,h,emit);
      else if(this.mode==='fly')this.fly(keys,h,emit);
      else this.drive(keys,h,emit);
      this.distance+=hypot(x-this.x,z-this.z);
      if(this.mode!=='boat')this.refresh();
      this.collect(emit);
    }
  }
}
