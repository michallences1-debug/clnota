import city from '../assets/sala/map.json' with { type: 'json' };
import official from '../assets/sala/buildings.json' with { type: 'json' };
import { bridgeHeight } from './sala-bridges.js';
import { channel } from './channel.js';
import { clamp } from './route.js';

const {abs, min, max, hypot, sin, cos, tan, atan2, floor, PI} = Math;
const finite = Number.isFinite;
const modes = ['car', 'walk', 'fly', 'boat'];
const powers = ['paddle', 'motor', 'sail', 'reef'];
const waterY = -1.7;
const frame = 1/60;
const sign = Math.sign;
const heading = (dx,dz) => atan2(dx,-dz);
const approach = (v,goal,amount) => v+clamp(goal-v,-amount,amount);
const axis = n => finite(n) ? clamp(n,-1,1) : 0;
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
  { id:'stanica', name:'Železničná stanica', x:-1124, z:349, mode:'car', stamp:false },
  { id:'stadion', name:'Štadión Šaľa', x:211, z:-1599, mode:'fly', stamp:false },
  { id:'pomocnica', name:'Veča · Kostol Panny Márie', x:863, z:-1401, mode:'walk', stamp:false },
  { id:'vodojem', name:'Vodojem', x:778, z:1303, mode:'fly', stamp:false },
  { id:'hetmen', name:'Hetméň', x:2318, z:3172, mode:'walk', stamp:false },
];
const stamps = places.filter(p=>p.stamp);
const beach = places.find(p=>p.id==='plaz');
const lookAt = {
  centrum:[-125.6,-123.1], margita:[-82,-140], kastiel:[-39,-218],
  radnica:[-172,-117], dom:[-264,-224], kultura:[-403,-483],
  pomocnica:[836,-1411], hetmen:[2333,3193], vodojem:[802,1296]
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
  [1084.74,-2011.86,2.91,25.5],[854.4,-1407.88,2.7,17.1]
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
    let h=0;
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


export class Town {
  constructor(vah,visited=[]) {
    district ??= new District();
    this.world=district;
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
    if(!inTown(w,x,z))return null;
    const h=bridgeHeight(x,z);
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
          if(bridgeHeight(a,c)===null)return null;
        }
        // Keep a car between the steel barriers instead of letting it
        // travel along the pedestrian path on the other side of a rail.
        if(car){
          const lane=nearest(w.roads.at(u,v),u,v,e=>e.type===0);
          if(lane && lane.d2<9**2 && lane.d2>4.22**2)return null;
        }
      } else if(w.water.intersects(u,v,3.073+radius))return null;
    }
    return raised ? h : 0;
  }

  boatBlock(x,z,yaw,state=this.lock) {
    const dx=sin(yaw)*1.568,dz=-cos(yaw)*1.568;
    for(let i=-1;i<=1;i++){
      const u=x+i*dx,v=z+i*dz;
      const hit=channel.contact(u,v,.928,state);
      if(hit)return hit;
    }
    return null;
  }

  launch(x,z){
    const w=this.world;
    const valid=(u,v,direction=1)=>{
      if(!channel.wet(u,v,.96))return null;
      const ctx=this.vah.flow(u,v,w.line);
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
    const deck=bridgeHeight(x,z);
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
      const alt=this.mode==='fly' ? this.y : 32;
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
      this.boatReadout(this.vah.flow(x,z,w.line));
      this.lockPosition(noop);
      return;
    }
    const track=channel.nearest(x,z);
    this.station=track.s;this.river=track.river;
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
      const front=bridgeHeight(x+dx*1.355,z+dz*1.355) ?? 0;
      const rear=bridgeHeight(x-dx*1.323,z-dz*1.323) ?? 0;
      this.pitch=this.y>0 ? atan2(front-rear,2.678) : 0;
    }
    if(this.y>.21 && this.mode!=='fly' && bridgeHeight(x,z)!==null){
      this.street=x>1300 ? 'Železničný most' : z<-957 ? 'Most do Veče' : 'SNP';
      this.onRoad=x<=1300;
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
    this.ship.u=0;this.ship.s=0;this.ship.w=0;
    if(this.power==='sail'||this.power==='reef')this.power='paddle';
  }

  // Only the gate machinery is timed. The player always steers into,
  // between and out of chambers. The mooring never changes coordinates.
  passLock(){
    const q=this.lock;
    if(this.mode!=='boat'||q?.phase!=='ready')return false;
    q.phase='waiting';q.label='Čakanie na otvorenie vrát';
    q.duration=q.remaining=20;q.active=true;
    this.moor();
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
        if(passed>min(32,abs(l.gates[target].along-from.along)*.26)){
          this.moor();
          q.phase='filling';q.label='Vyrovnávanie hladiny';
          q.open=-1;q.next=target;q.active=true;
          // Modelled cycle times in simulation seconds, independent of FPS.
          q.duration=q.remaining=l.id==='selice' ? 35 : l.gates.length>2 ? 75 : 60;
          emit('info',q.label);
        }
      }
      return;
    }
    const direction=along<=0 ? 1 : -1;
    const distance=direction>0 ? -along : along-l.length;
    if(distance<0||distance>55||dist>l.half+10){this.lock=null;return;}
    if(q?.id===l.id&&q.direction===direction)return;
    this.lock={id:l.id,name:l.name,direction,phase:'ready',label:'Požiadať o preplavenie',
      duration:0,remaining:0,open:-1,next:direction>0?0:l.gates.length-1,active:false};
  }

  lockStep(dt,emit){
    const q=this.lock;
    this.moor();
    this.ship.r*=Math.exp(-2.2*dt);this.ship.rw=0;this.roll=this.ship.r;
    q.remaining=max(0,q.remaining-dt);
    if(q.remaining>1e-8)return;
    const l=channel.locks.find(l=>l.id===q.id);
    q.active=false;q.remaining=0;q.open=q.next;
    const exit=q.direction>0 ? l.gates.length-1 : 0;
    const enter=q.phase==='waiting';
    q.phase=q.open===exit ? 'exit' : 'enter';
    q.label=q.phase==='exit' ? 'Vyplávaj z komory' : enter ? 'Vojdi do komory' : 'Prejdi do ďalšej komory';
    emit('info','Vráta otvorené · '+q.label);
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

  paddle(keys,dt,emit) {
    if(keys.action&&!this.actionDown)this.passLock();
    this.actionDown=!!keys.action;
    if(this.lock?.active){this.lockStep(dt,emit);return;}
    // FYZ uses a mathematical angle from +X. The chase camera and all
    // other town modes use a compass angle from north.
    const ship=this.ship,w=this.world;
    const ctx=this.vah.flow(this.x,this.z,w.line);
    ship.x=this.x;ship.z=this.z;ship.a=PI/2-this.yaw;
    let thrust=0, helm=this.steer;
    if(this.power!=='motor')this.throttle=0;
    if(keys.hand&&!this.handDown){
      if(this.power==='sail'){
        this.power='reef';
        emit('info','Plachta skrátená');
      }else if(this.power==='reef'){
        this.power='paddle';
        emit('info','Plachta stiahnutá');
      }
    }
    this.handDown=!!keys.hand;
    if(this.power==='motor'){
      if(keys.hand)this.throttle=0;
      else this.throttle+=(Number(!!keys.boost)-Number(!!keys.brake))*.635*dt;
      thrust=this.throttle;
      // Steering at low speed comes from propeller wash. Without thrust
      // the boat can steer only while it still moves through the water.
      const reverse=ship.u<-.125 || (ship.u<=.125 && thrust<0);
      helm*=clamp(abs(ship.u)*.646+Math.sqrt(abs(thrust))*.781)*(reverse ? -1 : 1);
    }else if(this.power==='paddle'){
      const drive=keys.hand ? 0 : keys.brake ? -.6 : keys.boost ? 1 : 0;
      this.stroke=approach(this.stroke,max(abs(drive),abs(this.steer)),dt*5);
      this.strokePhase=(this.strokePhase+dt*(.62+this.stroke*.49))%2;
      const catchPhase=cos(this.strokePhase*PI*2);
      thrust=drive*(.782+.218*catchPhase);
      // A sweep stroke on one side also lets the crew pivot from rest.
      helm=helm*(.764+.218*catchPhase)+.045*drive*sin(this.strokePhase*PI);
    }else{
      // The sail model resolves apparent wind, boom angle and heel.
      // No auxiliary paddle thrust is applied while the sail is up.
      helm*=clamp(abs(ship.u)*.845);
    }
    if(this.power!=='paddle')this.stroke=0;
    const before=this.power;
    this.vah.sail(this,{throttle:thrust,steer:clamp(helm,-1,1),lean:axis(keys.lean)},ctx,dt);
    if(before==='sail'&&this.power==='reef')emit('info','Silný náklon. Posádka skrátila plachtu.');
    const yaw=PI/2-ship.a;
    let blocked=this.boatBlock(ship.x,ship.z,yaw);
    // The bathymetry covers the surveyed ten-kilometre reach only. Near
    // a shoal, let the crew back out towards deeper water after grounding.
    if(!blocked && ctx.depth!==null && ctx.depth<.4){
      const depth=this.vah.flow(ship.x,ship.z,w.line).depth;
      const draft=this.vah.models?.[this.power]?.ponor ?? .153;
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
      this.steer=approach(this.steer,axis(keys.steer),h*(this.mode==='car'?5.65:9.55));
      if(this.mode==='boat')this.paddle(keys,h,emit);
      else if(this.mode==='fly')this.fly(keys,h,emit);
      else this.drive(keys,h,emit);
      this.distance+=hypot(x-this.x,z-this.z);
      if(this.mode!=='boat')this.refresh();
      this.collect(emit);
    }
  }
}
