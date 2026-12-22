import data from '../assets/sala/rail.json' with {type:'json'};

// Local terrain queries for the railway. This module has no scene or DOM
// dependency. Upper bridge decks and the roads below are distinct layers.
const {abs,min,max,sin,cos,sqrt,floor,hypot,sign}=Math;
const cells=new Map(),cellSize=62;
const key=(x,z)=>floor(x/cellSize)+floor(z/cellSize)*1024;
for(const [flags,path,spans] of data.paths){
  for(let i=3;i<path.length;i+=3){
    const a=path[i-1]*.01,b=path[i+2]*.01;
    if(max(a,b)<=.31)continue;
    const x=path[i-3]*.01,z=path[i-2]*.01;
    const endX=path[i]*.01,endZ=path[i+1]*.01;
    const len=hypot(endX-x,endZ-z),dx=(endX-x)/len,dz=(endZ-z)/len;
    const bridge=spans.some(([u,v,type])=>type===1&&i>u*3&&i<=v*3);
    const edge=flags&2?1.95:1.75;
    const part={x,z,a,b,dx,dz,len,bridge,edge};
    for(let j=floor((min(x,endX)-10)/cellSize);j<=floor((max(x,endX)+10)/cellSize);j++){
      for(let k=floor((min(z,endZ)-10)/cellSize);k<=floor((max(z,endZ)+10)/cellSize);k++){
        const id=j+k*1024;
        if(!cells.has(id))cells.set(id,[]);
        cells.get(id).push(part);
      }
    }
  }
}

export function railGrade(x,z,prior=null){
  const local=cells.get(key(x,z));
  if(!local)return null;
  let height=null;
  for(const p of local){
    const u=(x-p.x)*p.dx+(z-p.z)*p.dz;
    if(u<-.045||u>p.len+.045)continue;
    const v=abs((z-p.z)*p.dx-(x-p.x)*p.dz);
    const h=p.a+(p.b-p.a)*max(0,min(1,u/p.len));
    if(p.bridge){
      if(v>p.edge+.19||(prior!==null&&prior<1&&h>3.5))continue;
    }else if(v>p.edge+.19+max(0,h-.31)*.92)continue;
    const slope=p.bridge?0:max(0,v-p.edge)/(.19+max(0,h-.31)*.92);
    const top=max(0,h-.31)*min(1,(h-.31)*2.6)+min(.31,max(0,h-.31)*.8);
    const y=top*(1-slope);
    if(y>.002&&(height===null||height<y))height=y;
  }
  return height;
}

export function crossingSpace(g,x,z){
  const u=(x-g.x)*g.dx+(z-g.z)*g.dz;
  const v=(z-g.z)*g.dx-(x-g.x)*g.dz;
  return {u,v};
}

// Limit the signed car speed using the remaining stopping distance. Keep
// reversing away and exiting an already occupied crossing possible.
export function railSpeed(town,dt){
  const traffic=town.railTraffic;
  if(!traffic||!town.speed)return town.speed;
  const direction=sign(town.speed),dx=direction*sin(town.yaw),dz=-direction*cos(town.yaw);
  let speed=abs(town.speed);
  for(const g of traffic.gates){
    if(!g.warn)continue;
    const {u,v}=crossingSpace(g,town.x,town.z);
    const closing=-sign(u)*(dx*g.dx+dz*g.dz);
    if(closing<=.2||abs(u)<g.spacing+1.81)continue;
    const gap=max(0,abs(u)-g.spacing-3.13);
    const side=v+(dz*g.dx-dx*g.dz)*gap/closing;
    if(abs(side)>g.width+2.16)continue;
    const distance=gap/closing;
    const cap=max(0,sqrt(2*5.36*distance)-5.36*dt);
    speed=min(speed,cap);
  }
  return direction*speed;
}
function separation(coach,x,z){
  const u=(x-coach.x)*coach.dx+(z-coach.z)*coach.dz;
  const v=(z-coach.z)*coach.dx-(x-coach.x)*coach.dz;
  return max(0,abs(u)-13.2)**2+v*v;
}

export function railBlocked(town,x,z,radius,mode){
  const traffic=town.railTraffic;
  if(!traffic||mode!=='walk'&&mode!=='car')return false;
  const car=mode==='car';
  for(const g of traffic.gates){
    if(!g.warn)continue;
    const p=crossingSpace(g,x,z);
    if(abs(p.v)>g.width+1.22)continue;
    const old=crossingSpace(g,town.x,town.z);
    const stop=g.spacing+(car?2.36:.52);
    if(abs(p.u)<stop&&abs(old.u)>=stop)return true;
  }
  for(const carbody of traffic.coaches){
    if(abs(carbody.y-(town.y||0))>2.9)continue;
    const d2=separation(carbody,x,z);
    const width=1.48+radius+(car?1.314*abs(cos(town.yaw)*carbody.dx+sin(town.yaw)*carbody.dz):0);
    if(d2<width*width&&d2<separation(carbody,town.x,town.z))return true;
  }
  return false;
}
