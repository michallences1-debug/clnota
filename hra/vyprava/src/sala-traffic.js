import * as T from 'three';
import {Batch} from './geometry.js';
import {railSpeed} from './rail-grade.js';
import {bridgeHeight} from './sala-bridges.js';

const {abs,atan2,ceil,cos,floor,hypot,max,min,PI,sin,sqrt}=Math;
const clamp=(x,low,high)=>min(high,max(low,x));
const rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const key=(x,z)=>z*131072+x;

// The two signalised junctions share the same SNP axis. A short all-red
// interval separates the two directions. Durations are illustrative.
export function signalAxis(junction,dx,dz){
  return 2*junction+(abs(.66*dx-.751*dz)>.69?0:1);
}
export function signalState(axis,t){
  const local=((t+(axis>=2?17:0))%54+54)%54;
  if((axis&1)===0)return local<28?2:local<31?1:0;
  return local<33?0:local<49?2:local<52?1:0;
}

// Keep turns on the directed graph and move the wheels to the right-hand
// lane before rounding a corner. Speed changes are in metres per second.
export function trafficRoutes(map,data,widths){
  const links=new Map(data.links.map(([id,flags,limit,lanes])=>[id,{flags,limit,lanes}]));
  const signals=new Map(map.nodes.filter(p=>p[2]===1).map(([x,z],i)=>[key(x,z),i]));
  const priority=new Map(data.props.filter(p=>p[2]===7||p[2]===8)
    .map(([x,z,id,direction])=>[key(x,z),{id,direction}]));
  return data.routes.map(route=>{
    const legs=[],points=[],controls=[];
    for(const [id,first,last] of route){
      const [type,,,xy]=map.roads[id],q=first<last?1:-1;
      const link=links.get(id),single=(link?.flags&3)&&(link.lanes||1)===1;
      // A one-way branch can meet its oncoming twin at the very same node.
      // Keep a small offset until the splitter island opens out.
      const side=single?(link.flags&2?0:.98):widths[type]*.474;
      const limit=link?.flags&2?6.24:min(type===3?34:52,link?.limit||[50,48,44,32][type])/3.6;
      for(let j=first;j!==last;j+=q){
        const x=xy[j*2],z=xy[j*2+1],u=xy[(j+q)*2]-x,v=xy[(j+q)*2+1]-z;
        const length=hypot(u,v);
        if(length<.1)continue;
        legs.push({x:x*.1,z:z*.1,dx:u/length,dz:v/length,side,limit,length:length*.1,
          bridge:type===0,sign:priority.get(key(x,z)),signal:signals.get(key(x,z)),q});
      }
    }
    const offset=(leg,t)=>[leg.x+leg.dx*t-leg.dz*leg.side,leg.z+leg.dz*t+leg.dx*leg.side];
    let length=0;
    function put([x,z],limit,bridge){
      // Hviezdoslavova narrows beside the surveyed corner of building 3731.
      // Ease both lanes together while preserving clearance between them.
      if(abs(x-37)<21&&abs(z+540)<21){
        const f=clamp((20-hypot(x-37.2,z+540.4))/12,0,1);
        x+=.94*f;z-=.64*f;
      }
      const prev=points.at(-1);
      if(prev){
        const d=hypot(x-prev.x,z-prev.z);
        if(d<.006)return;
        prev.dx=(x-prev.x)/d;prev.dz=(z-prev.z)/d;
        length+=d;
      }
      points.push({x,z,s:length,limit,bridge});
    }
    put(offset(legs[0],0),legs[0].limit,legs[0].bridge);
    for(let i=1;i<legs.length;i++){
      const a=legs[i-1],b=legs[i];
      const dot=a.dx*b.dx+a.dz*b.dz;
      // On an acute inside turn the right-hand offset can lie beyond the
      // intersection. Take a longer tangent instead of doubling back.
      const turn=dot<.86,inside=a.dx*b.dz>a.dz*b.dx;
      const arm=turn?6.1+(inside?max(0,.39-dot)*5.5:0):dot<.987?3.5:1.75;
      const l=min(arm,a.length*.462),r=min(arm,b.length*.462);
      const A=offset(a,a.length-l),B=offset(b,r);
      const limit=min(a.limit,b.limit,turn?4.7:dot<.964?7.3:40);
      const bridge=a.bridge||b.bridge;
      put(A,limit,bridge);
      const at=length+max(0,l-a.side*.42);
      if(b.signal!==undefined){
        controls.push({s:at-11.45,axis:signalAxis(b.signal,a.dx,a.dz)});
      }else if(b.sign&&!(b.sign.direction===-1&&a.q>0||b.sign.direction===-2&&a.q<0)){
        controls.push({s:at-2.7,axis:-1,stop:b.sign.id===8});
      }
      if(dot>.9998&&abs(b.side-a.side)<.1)continue;
      // Cubic control points lie on the incoming and outgoing lane tangents.
      const distance=hypot(B[0]-A[0],B[1]-A[1]);
      const size=min(distance*.471,arm*.8);
      const P=[A[0]+a.dx*size,A[1]+a.dz*size],Q=[B[0]-b.dx*size,B[1]-b.dz*size];
      const count=turn?8:4;
      for(let j=1;j<=count;j++){
        const w=j/count,t=1-w;
        const sample=k=>t*t*t*A[k]+3*t*t*w*P[k]+3*t*w*w*Q[k]+w*w*w*B[k];
        put([sample(0),sample(1)],limit,bridge);
      }
    }
    const tail=legs.at(-1);
    put(offset(tail,tail.length),tail.limit,tail.bridge);
    // Brake ahead of sharp bends. Linear interpolation over a kilometre-long
    // approach would leave an otherwise empty country road at walking pace.
    for(let j=points.length-2;j>=0;j--){
      const p=points[j],q=points[j+1];
      p.limit=min(p.limit,sqrt(q.limit**2+4.18*(q.s-p.s)));
    }
    return {points,length,controls};
  });
}

function axlePoint(points,i,s){
  while(i>0&&points[i].s>s)i--;
  while(i<points.length-2&&points[i+1].s<s)i++;
  const p=points[i],d=s-p.s;
  return {x:p.x+d*p.dx,z:p.z+d*p.dz};
}
function locate(v){
  const points=v.route.points;
  let i=v.index;
  while(i<points.length-2&&v.s>points[i+1].s)i++;
  const a=points[i],b=points[i+1],d=v.s-a.s;
  v.index=i;v.x=a.x+d*a.dx;v.z=a.z+d*a.dz;
  v.dx=a.dx;v.dz=a.dz;v.bridge=a.bridge||b.bridge;
  if(d<1.17||b.s-v.s<1.17){
    const front=axlePoint(points,i,v.s+1.17),rear=axlePoint(points,i,v.s-1.17);
    const dx=front.x-rear.x,dz=front.z-rear.z,len=hypot(dx,dz);
    if(len>.1){v.dx=dx/len;v.dz=dz/len}
  }
  v.limit=min(a.limit,sqrt(b.limit**2+4.18*max(0,b.s-v.s)))*v.factor;
  const h=v.bridge?bridgeHeight(v.x,v.z):null;
  v.y=max(.017,h||0);
  if(h>0){
    const l=bridgeHeight(v.x+v.dx*1.68,v.z+v.dz*1.68)??h;
    const r=bridgeHeight(v.x-v.dx*1.68,v.z-v.dz*1.68)??h;
    v.pitch=atan2(l-r,3.36);
  }else v.pitch=0;
}

const paints=[0xefece5,0xa7adb2,0xdfdcd4,0x3c474e,0x31343b,0x3f617d,
  0x983f35,0x8e9798,0x525659,0x606666,0xf2f1e9,0x9eaeaf,0x7f8b96,
  0x35526c,0x7e3335,0x46534a,0x525e7a,0xab9d80,0x35586a,0x244565];

function vehicle(rand,parked=false){
  const type=rand()<.11&&!parked?2:rand()<.36?1:0;
  const paint=type===2&&rand()<.69?0xf8f2e7:paints[floor(rand()*paints.length)];
  const width=.951+.061*rand(),stretch=.927+.08*rand();
  return {type,paint:new T.Color(paint),width,stretch,half:(type===2?2.36:2.15)*stretch,
    radius:(type===2?.948:.887)*width,factor:.82+.175*rand(),
    parked,y:parked?.008:.017,pitch:0,speed:0,index:0,waiting:0,lastStop:-1,braking:false,near:[]};
}

function reset(v,s){
  v.s=s;v.index=0;v.waiting=0;v.lastStop=-1;v.braking=false;
  locate(v);v.speed=min(v.limit,9.43);
}

function targetSpeed(v,cars,town,t,dt){
  let limit=v.limit;
  for(let i=0;i<v.route.controls.length;i++){
    const control=v.route.controls[i],d=control.s-v.s;
    if(d<-.45||d>42||v.lastStop===i)continue;
    if(control.axis>=0){
      const phase=signalState(control.axis,t);
      if(phase===2||phase===1&&d<v.speed*.81)continue;
    }else if(!control.stop){
      limit=min(limit,sqrt(3.04**2+3.32*max(0,d-.5)));continue;
    }else if(d<.9&&v.speed<.39){
      v.waiting+=dt;
      if(v.waiting>.89){v.lastStop=i;v.waiting=0;continue}
    }
    limit=min(limit,sqrt(5.04*max(0,d-.33)));
  }
  function avoid(x,z,vx,vz,gap,onFoot=false){
    const u=x-v.x,w=z-v.z;
    if(abs(u)>30||abs(w)>30)return;
    const ahead=u*v.dx+w*v.dz;
    if(ahead<0||ahead>30)return;
    const lateral=w*v.dx-u*v.dz,side=abs(lateral);
    const speed=vx*v.dx+vz*v.dz;
    if(side<(onFoot?1.32:1.99)&&speed>-.8){
      limit=min(limit,max(0,speed*.86+(ahead-gap)*.82));
      if(ahead<gap-.37)limit=min(limit,max(0,(ahead-gap+.82)*.66));
    }else if(lateral>0&&lateral<9&&ahead<13){
      const across=vz*v.dx-vx*v.dz;
      if(across<-1.8){
        const arrive=lateral/-across;
        if(arrive<1.78&&abs(ahead+(speed-v.speed)*arrive)<4.22)
          limit=min(limit,max(0,(ahead-4.18)*.74));
      }
    }
  }
  for(const other of cars){
    if(other===v||abs(other.x-v.x)>30||abs(other.z-v.z)>30||abs(other.y-v.y)>1.65)continue;
    if(v.dx*other.dx+v.dz*other.dz>.8)
      avoid(other.x,other.z,other.speed*other.dx,other.speed*other.dz,6.85);
  }
  if(town&&(town.mode==='car'||town.mode==='walk')&&abs(town.y-v.y)<2.1){
    const walk=town.mode==='walk',speed=town.speed||0;
    avoid(town.x,town.z,sin(town.yaw)*speed,-cos(town.yaw)*speed,walk?4.38:7.02,walk);
  }
  return limit;
}

// A lane can curve into another one well before the two headings are
// parallel. Sample both real lane paths so that a merging car yields at
// the conflict point, even when its nose still faces across the junction.
const scanStep=1.48;
function preview(v,frame){
  if(v.frame===frame)return v.path;
  const path=v.path??=new Float64Array(72);
  v.frame=frame;
  const n=min(17,ceil((v.speed*2.55+7)/scanStep));
  let i=v.index;
  const points=v.route.points;
  for(let k=0;k<=n;k++){
    const s=min(v.s+k*scanStep,v.route.length);
    while(i<points.length-2&&points[i+1].s<s)i++;
    const p=points[i];
    path[k*2]=p.x+p.dx*(s-p.s);path[k*2+1]=p.z+p.dz*(s-p.s);
  }
  v.pathEnd=n*2;
  for(let i=0;i<=v.pathEnd;i+=2){
    const l=max(i-2,0),r=min(i+2,v.pathEnd);
    const dx=path[r]-path[l],dz=path[r+1]-path[l+1],len=hypot(dx,dz);
    path[i+36]=len>.01?dx/len:v.dx;path[i+37]=len>.01?dz/len:v.dz;
  }
  return path;
}
function neighbours(cars){
  for(const a of cars)a.near.length=0;
  for(let i=0;i<cars.length;i++){
    const a=cars[i];
    for(let j=i+1;j<cars.length;j++){
      const b=cars[j];
      if(abs(a.x-b.x)>31||abs(a.z-b.z)>31||abs(a.y-b.y)>1.9)continue;
      a.near.push(b);b.near.push(a);
    }
  }
}

function junctions(cars,frame){
  for(const a of cars){
    for(const b of a.near){
      if(a.id>=b.id)continue;
      const u=a.x-b.x;
      if(abs(u)>27||abs(a.z-b.z)>27||abs(a.y-b.y)>1.65)continue;
      const v=a.z-b.z,align=a.dx*b.dx+a.dz*b.dz;
      if(align>.80&&abs(a.dx*v-a.dz*u)<1.96)continue;
      if(a.dx*u+a.dz*v>1.3&&b.dx*u+b.dz*v< -1.3)continue;
      const p=preview(a,frame),q=preview(b,frame);
      let score=Infinity,da=0,db=0;
      for(let m=0;m<=a.pathEnd;m+=2){
        for(let n=0;n<=b.pathEnd;n+=2){
          const dx=p[m]-q[n],dz=p[m+1]-q[n+1],d=dx*dx+dz*dz;
          const s=m+n+d*.51;
          if(d>27.2||s>=score||!intersect(a,b,dx,dz,p[m+36],p[m+37],q[n+36],q[n+37],.15))continue;
          score=s;da=m*scanStep*.5;db=n*scanStep*.5;
        }
      }
      if(score===Infinity||a.goal<.14&&da>2.2||b.goal<.14&&db>2.2)continue;
      const ta=da/max(2.85,a.speed),tb=db/max(2.85,b.speed);
      if(abs(ta-tb)>2.38)continue;
      const first=abs(da-db)>2.5?da<db:ta<=tb;
      const yieldCar=first?b:a;
      yieldCar.goal=min(yieldCar.goal,sqrt(6.51*max(0,(first?db:da)-7.35)));
    }
  }
}

// Separating axes of the two vehicle rectangles. The height check keeps a
// car on the overpass independent of a pedestrian passing underneath it.
function overlap(a,b){
  const u=b.x-a.x,v=b.z-a.z;
  if(abs(u)>5.29||abs(v)>5.29||abs(a.y-b.y)>1.77)return false;
  return intersect(a,b,u,v,a.dx,a.dz,b.dx,b.dz,0);
}
function intersect(a,b,u,v,ax,az,bx,bz,margin){
  const along=abs(ax*bx+az*bz),side=abs(ax*bz-az*bx);
  return abs(u*ax+v*az)<a.half+b.half*along+b.radius*side+margin&&
    abs(v*ax-u*az)<a.radius+b.half*side+b.radius*along+margin&&
    abs(u*bx+v*bz)<b.half+a.half*along+a.radius*side+margin&&
    abs(v*bx-u*bz)<b.radius+a.half*side+a.radius*along+margin;
}
function footprintAt(x,z,y,yaw,mode){
  const walk=mode==='walk';
  return {x,z,y,dx:sin(yaw),dz:-cos(yaw),half:walk?.31:2.16,radius:walk?.31:.89};
}
function roadContact(cars,town,x,z,y,yaw,mode){
  const player=footprintAt(x,z,y,yaw,mode);
  for(const a of cars){
    if(abs(a.x-x)>5.4||abs(a.z-z)>5.4||!overlap(player,a))continue;
    // Allow backing out of a space occupied while the scene loaded.
    if(abs(town.x-x)<1&&abs(town.z-z)<1&&
       (town.x-a.x)**2+(town.z-a.z)**2<(x-a.x)**2+(z-a.z)**2)continue;
    return true;
  }
  return false;
}
function safeSpeed(cars,town,dt){
  if(!town.speed)return 0;
  const direction=Math.sign(town.speed),dx=direction*sin(town.yaw),dz=-direction*cos(town.yaw);
  let speed=abs(town.speed);
  for(const a of cars){
    const u=a.x-town.x,v=a.z-town.z;
    if(abs(u)>46||abs(v)>46||abs(town.y-a.y)>1.79)continue;
    const ahead=dx*u+dz*v;
    if(ahead<0||abs(dx*v-dz*u)>1.78)continue;
    const align=dx*a.dx+dz*a.dz;
    const along=max(0,align*a.speed);
    const gap=max(0,ahead-2.81-a.half*abs(align)-a.radius*abs(dx*a.dz-dz*a.dx));
    speed=min(speed,max(0,sqrt(along*along+2*6.28*gap)-6.28*dt));
  }
  return direction*speed;
}

function advance(cars,town,t,dt){
  // Read every car before writing the next time step, keeping the result
  // independent of draw order and of which street cells are visible.
  neighbours(cars);
  for(const v of cars)v.goal=targetSpeed(v,v.near,town,t,dt);
  junctions(cars,t);
  const player=town&&(town.mode==='car'||town.mode==='walk')?
    footprintAt(town.x,town.z,town.y,town.yaw,town.mode):null;
  let wrapped=false;
  for(const v of cars){
    const speed=v.speed,s=v.s,index=v.index;
    const a=clamp((v.goal-speed)*3.75,-5.27,v.type===2?1.55:2.17);
    v.speed=max(0,speed+a*dt);
    if(town?.railTraffic)v.speed=railSpeed({railTraffic:town.railTraffic,speed:v.speed,
      x:v.x,z:v.z,yaw:atan2(v.dx,-v.dz)},dt);
    v.braking=v.speed<speed-dt*.96||v.speed<.26;
    if(!v.speed&&!speed)continue;
    v.s+=(speed+v.speed)*dt*.5;
    if(v.s>=v.route.length){reset(v,v.s-v.route.length);wrapped=true}
    else locate(v);
    let blocked=player&&overlap(v,player);
    if(!blocked)for(const other of wrapped?cars:v.near){
      if(other!==v&&abs(other.x-v.x)<5.4&&abs(other.z-v.z)<5.4&&overlap(v,other)){
        blocked=true;break;
      }
    }
    if(blocked){
      v.s=s;v.index=index;v.speed=0;v.braking=true;
      locate(v);
    }
  }
}

// Positions use +X on the passenger side and -Z through the bonnet.
// One instance carries its paint, brake state and headlight switch.
const paint=-1,head=-2,tail=-3;
class Shell extends Batch {
  constructor(){super();this.finish=[]}
  t(a,b,c,tone,f=1){
    const tag=tone<0?-tone:0;
    this.finish.push(tag,tag,tag);
    super.t(a,b,c,tag===1?0xffffff:tag===2?0xe5e8dc:tag===3?0xb32421:tone,f);
  }
  output(mat){
    const mesh=this.mesh(mat);
    mesh.geometry.setAttribute('finish',new T.Uint8BufferAttribute(this.finish,1));
    return mesh.geometry;
  }
}

function chassis(type,mat,fine){
  const g=new Shell(),estate=type===1,van=type===2;
  const nose=van?-2.36:-2.114,back=van?2.36:estate?2.172:2.079;
  const w=van?.941:.883,shoulder=van?1.046:.892,top=van?2.15:estate?1.551:1.482;
  const A=van?-1.139:-.569,D=van?2.235:estate?1.64:.877;
  const hood=van?-1.856:-1.271,trunk=van?2.307:estate?1.988:1.65;
  const dark=0x20272a,glass=0x344a54,sky=0x668694,steel=0xa9adaf;
  const p=(s,y,z,width=w)=>[s*width,y,z];
  const band=(y0,y1,z0,z1,width0,width1,tone,light=1)=>
    g.q(p(-1,y0,z0,width0),p(1,y0,z0,width0),p(1,y1,z1,width1),p(-1,y1,z1,width1),tone,light);
  const c0=w-.175,c1=w-.034;
  const profile=[
    [nose,.592,w-.119],[nose+.20,shoulder-.19,w-.036],
    [hood,shoulder,w],[trunk,shoulder+.026,w],[back,shoulder-.085,w-.063]];
  // A continuous belt line, tapered roof, sloping windscreen and boot lid.
  for(let i=1;i<profile.length;i++){
    const [z0,y0,u0]=profile[i-1],[z1,y1,u1]=profile[i];
    band(y0,y1,z0,z1,u0,u1,paint,1.08);
    for(const s of [-1,1]){
      g.q(p(s,.216,z0,u0-.06),p(s,.216,z1,u1-.06),p(s,y1,z1,u1),p(s,y0,z0,u0),paint,.91);
    }
  }
  band(.216,.592,nose,nose,w-.179,w-.119,paint,.88);
  band(.216,shoulder-.085,back,back,w-.123,w-.063,paint,.84);
  band(shoulder,top,hood,A,c1,c0,sky,.87);
  band(top,top,A,D,c0,c0,paint,1.12);
  band(top,shoulder+.026,D,trunk,c0,c1,van?paint:glass);
  g.box(0,.255,.027,2*w-.141,.156,back-nose-.292,dark);
  for(const s of [-1,1]){
    const p0=p(s,shoulder,hood,c1),p1=p(s,top,A,c0),p2=p(s,top,D,c0),p3=p(s,shoulder+.026,trunk,c1);
    // Door glass and the sloped bodywork behind the rear quarter window.
    g.q(p0,p1,p2,p3,glass);
    g.q(p0,p3,p(s,shoulder+.025,trunk),p(s,shoulder,hood),dark);
    const rearRoof=van?.22:D-(estate?.226:.144),rearDeck=van?.24:trunk-(estate?.209:.216);
    g.q(p(s,top,rearRoof,c0+.004),p(s,top,D,c0+.004),p(s,shoulder+.026,trunk,c1+.004),
      p(s,shoulder+.026,rearDeck,c1+.004),paint);
    g.q(p(s,top,A,c0+.005),p(s,top,A+.114,c0+.005),p(s,shoulder,hood+.142,c1+.007),
      p(s,shoulder,hood,c1+.007),paint);
    const pillar=(a,half)=>g.q(p(s,shoulder,a-half,c1+.018),p(s,top,a-half,c0+.012),
      p(s,top,a+half,c0+.011),p(s,shoulder,a+half,c1+.019),dark);
    pillar(van?.227:.13,.061);
    if(estate)pillar(1.039,.044);
    for(const z of [nose+.756,back-.742]){
      if(fine){
        const radius=van?.334:.311;
        g.beam(p(s,radius,z,w-.193),p(s,radius,z,w+.023),radius,0x15191a,10);
        const point=(k,r,d)=>p(s,radius+sin(k*PI/5)*r,z+cos(k*PI/5)*r,w+d);
        for(let i=0;i<10;i++){
          g.t(point(0,0,.026),point(i,.193,.026),point(i+1,.193,.026),i%2?steel:0x626c70);
        }
      }else{
        const q=(i,r)=>p(s,.311+sin(i*PI/4)*r,z+cos(i*PI/4)*r,w+.019);
        for(let i=0;i<8;i++)g.t(q(0,0),q(i,.311),q(i+1,.311),dark);
      }
    }
    const lens=(z,y0,y1,u,v,material)=>g.q(p(s,y0,z,u),p(s,y0,z,v),p(s,y1,z,v),p(s,y1-.017,z,u-.017),material);
    lens(nose-.007,.44,.574,.414,w-.15,head);
    lens(back+.009,.55,.72,.44,w-.085,tail);
    if(fine){
      g.box(s*(w+.068),shoulder+.067,hood+.162,.199,.12,.171,paint);
      g.box(s*(w+.058),shoulder+.071,hood+.25,.176,.085,.011,glass);
      for(const z of van?[-.078]:[-.075,.92])
        g.box(s*(w+.009),shoulder-.144,z,.028,.042,.177,steel);
      g.box(s*(w-.036),.319,0,.038,.058,2.117,dark);
      if(estate)g.box(s*.594,top+.036,.474,.045,.066,1.755,0x6a7071);
      const seam=(z,h)=>g.q(p(s,.353,z,w-.034),p(s,h,z,w+.001),p(s,h,z+.011,w+.001),p(s,.353,z+.011,w-.034),dark);
      seam(.103,shoulder-.045);
      if(van){seam(.413,shoulder-.02);g.box(s*(w+.006),.885,1.219,.018,.039,1.529,dark)}
    }
  }
  band(.385,.576,nose-.006,nose-.006,.37,.407,0x242b2c);
  if(fine){
    band(.245,.336,nose-.009,nose-.009,.545,.591,0x22282b);
    for(let i=0;i<3;i++)band(.41+.051*i,.424+.051*i,nose-.009,nose-.009,.38,.38,0x73797b);
    for(const z of [nose-.012,back+.013]){
      const y=z<0?.394:.567;
      band(y,y+.107,z,z,.257,.257,0xf2f1e2);
      band(y+.034,y+.078,z+Math.sign(z)*.004,z+Math.sign(z)*.004,.172,.172,0x717777);
    }
    if(!van)band(top-.003,top+.042,D-.175,D+.045,c0+.021,c0+.013,paint);
  }
  return g.output(mat);
}

function coachwork(night){
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.night=night;
    shader.vertexShader='attribute float finish;attribute vec2 controls;varying vec2 beam;\n'+shader.vertexShader
      .replace('#include <color_vertex>',`
        vColor=color;
        if(finish==1.)vColor*=instanceColor;
        beam=vec2(finish==2.?controls.x:0.,finish==3.?controls.y:0.);
      `);
    shader.fragmentShader='varying vec2 beam;uniform float night;\n'+shader.fragmentShader
      .replace('#include <emissivemap_fragment>',`
        totalEmissiveRadiance+=vec3(1.,.945,.794)*beam.x*(.09+night*1.95);
        totalEmissiveRadiance+=vec3(1.,.032,.016)*beam.y*(.55+night*.6);
      `);
  };
  mat.customProgramCacheKey=()=> 'sala-traffic-1';
  return mat;
}

function fleet(root,mat,maxCount,type,fine){
  const geometry=chassis(type,mat,fine);
  const switches=new T.InstancedBufferAttribute(new Float32Array(maxCount*2),2);
  switches.setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('controls',switches);
  const mesh=new T.InstancedMesh(geometry,mat,maxCount);
  mesh.name=['Šaľa • osobné autá','Šaľa • kombi','Šaľa • dodávky'][type];
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.castShadow=fine;
  mesh.count=0;root.add(mesh);
  const push=(v,matrix)=>{
    const i=mesh.count++;
    mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,v.paint);
    switches.setXY(i,v.parked?0:1,v.parked?0:v.braking?1:.18);
  };
  return {mesh,push,finish(){
    mesh.visible=mesh.count>0;
    if(!mesh.visible)return;
    mesh.instanceMatrix.needsUpdate=true;
    mesh.instanceColor.needsUpdate=true;
    switches.needsUpdate=true;
  }};
}

function footprint(root,count,beam){
  const n=48,pixels=new Uint8Array(n*n*4);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const u=(i+.5)*2/n-1,v=(j+.5)*2/n-1;
    const r=beam?((abs(u)-.284)/(.41-.174*v))**2+v*v:u**6+v**6;
    const a=clamp(1-r,0,1);
    pixels.set([255,255,255,floor(255*a*(beam?.73:.80))],(j*n+i)*4);
  }
  const map=new T.DataTexture(pixels,n,n);
  map.needsUpdate=true;map.magFilter=map.minFilter=T.LinearFilter;
  const mat=new T.MeshBasicMaterial({map,color:beam?0xffdda6:0x241d1c,transparent:true,
    depthWrite:false,polygonOffset:true,polygonOffsetUnits:-2,polygonOffsetFactor:-1,
    blending:beam?T.AdditiveBlending:T.NormalBlending});
  const geo=new T.PlaneGeometry(beam?5.4:2.43,beam?9.5:5.09);
  geo.rotateX(-PI*.5);geo.translate(0,.009,beam?-5.84:0);
  const mesh=new T.InstancedMesh(geo,mat,count);
  mesh.frustumCulled=false;mesh.name=beam?'Šaľa • stretávacie svetlá':'Šaľa • kontaktné tiene';
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.count=0;root.add(mesh);return mesh;
}

export function makeTraffic(map,data,widths){
  const routes=trafficRoutes(map,data,widths),cars=[],parked=[],random=rng(584306);
  for(const route of routes){
    const count=max(1,ceil(route.length/735));
    for(let i=0;i<count;i++){
      const v=vehicle(random);v.route=route;v.id=cars.length;
      reset(v,(i+.1+.8*random())*route.length/count);
      if(!cars.some(q=>(q.x-v.x)**2+(q.z-v.z)**2<6.9**2))cars.push(v);
    }
  }
  for(const [x,z,angle] of data.stalls){
    if(random()>.537)continue;
    const a=angle*.001+(random()<.58?0:PI),v=vehicle(random,true);
    v.dx=cos(a);v.dz=sin(a);v.x=x*.1;v.z=z*.1;
    if(!parked.some(q=>overlap(q,v)))parked.push(v);
  }
  const night={value:0},mat=coachwork(night);
  const root=new T.Group();
  root.name='Šaľa • miestna premávka';
  const all=[...parked,...cars],capacity=all.length;
  const groups=Array.from({length:6},(_,i)=>fleet(root,mat,capacity,i%3,i<3));
  const contact=footprint(root,capacity,false),beams=footprint(root,cars.length,true);
  const matrix=new T.Matrix4(),rotation=new T.Euler(0,0,0,'YXZ');
  const quaternion=new T.Quaternion(),scale=new T.Vector3(),position=new T.Vector3();
  let elapsed=null,owner=null;
  const safety={
    blocked:(town,x,z,y,yaw,mode)=>roadContact(all,town,x,z,y,yaw,mode),
    safeSpeed:(town,dt)=>safeSpeed(all,town,dt)
  };
  root.userData.moving=cars.length;
  root.userData.parked=parked.length;
  root.userData.setNight=f=>night.value=clamp(f||0,0,1);
  root.userData.tick=(camera,quality='high',time=0,town)=>{
    if(town&&owner!==town){
      if(owner?.roadTraffic===safety)delete owner.roadTraffic;
      owner=town;
      Object.defineProperty(town,'roadTraffic',{configurable:true,writable:true,value:safety});
    }
    const p=camera.position||camera;
    const dt=elapsed===null?0:clamp(time-elapsed,0,.25);
    elapsed=time;
    const high=quality==='high',low=quality==='low';
    const radius=high?284:low?137:204,close=high?76:low?33:51;
    const nearby=p.y<=radius&&abs(p.x)<5500&&p.z>=-5800&&p.z<=8100;
    if(nearby&&dt>0){
      const steps=ceil(dt/.072);
      for(let j=0;j<steps;j++)advance(cars,town,time-(steps-j-1)*dt/steps,dt/steps);
    }
    for(let i=0;i<groups.length;i++){
      const mesh=groups[i].mesh;mesh.count=0;mesh.castShadow=!low&&i<3;
    }
    beams.count=contact.count=0;
    if(nearby)for(const v of all){
      const d=(p.x-v.x)**2+(p.z-v.z)**2+(p.y-v.y)**2;
      if(d>radius*radius)continue;
      position.set(v.x,v.y,v.z);
      rotation.set(v.pitch,atan2(-v.dx,-v.dz),0,'YXZ');quaternion.setFromEuler(rotation);
      scale.set(v.width,1,v.stretch);
      matrix.compose(position,quaternion,scale);
      groups[(d<close*close?0:3)+v.type].push(v,matrix);
      contact.setMatrixAt(contact.count++,matrix);
      if(!v.parked&&night.value>.015)beams.setMatrixAt(beams.count++,matrix);
    }
    for(const f of groups)f.finish();
    for(const m of [beams,contact]){
      m.visible=m.count>0;if(m.visible)m.instanceMatrix.needsUpdate=true;
    }
    root.userData.visible=contact.count;
    beams.material.opacity=night.value*.41;
  };
  root.userData.dispose=()=>{
    for(const {mesh} of groups){mesh.dispose();mesh.geometry.dispose()}
    for(const a of [beams,contact]){a.dispose();a.geometry.dispose();a.material.map.dispose();a.material.dispose()}
    if(owner?.roadTraffic===safety)delete owner.roadTraffic;
    mat.dispose();root.clear();root.removeFromParent();
  };
  return root;
}
