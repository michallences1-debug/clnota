import vah from '../assets/vah/map.json' with { type: 'json' };
import danube from '../assets/dunaj/route.json' with { type: 'json' };
import coast from '../assets/dunaj/water.json' with { type: 'json' };
import lower from '../assets/vah/water.json' with { type: 'json' };

const {abs,min,max,sin,cos,tan,hypot,sqrt,PI,log,atan,atan2,floor}=Math;
const clamp=(v,a=0,b=1)=>max(a,min(v,b));
const lerp=(a,b,f)=>a+(b-a)*f;
const radians=PI/180, a=6378137, e2=.0066943799901413165, e=sqrt(e2), ep=e2/(1-e2);
const confluence=[18.153643,47.7467902];

// UTM 33N on the original Šaľa grid. East of the confluence we smoothly
// switch to the two-standard-parallel projection of the Danube survey.
// The distance along the course is the source ellipsoidal chainage.
function utm(lon,lat){
  const phi=lat*radians,s=sin(phi),c=cos(phi),u=(lon-15)*radians*c;
  const n=a/sqrt(1-e2*s*s),t=(s/c)**2,q=ep*c*c;
  const m=a*((1-e2/4-3*e2**2/64-5*e2**3/256)*phi
    -(3*e2/8+3*e2**2/32+45*e2**3/1024)*sin(2*phi)
    +(15*e2**2/256+45*e2**3/1024)*sin(4*phi)
    -35*e2**3/3072*sin(6*phi));
  return [-214000+.9996*n*(u+(1-t+q)*u**3/6+(5-18*t+t*t+72*q-58*ep)*u**5/120),
    5337000-.9996*(m+n*(s/c)*(u*u/2+(5-t+9*q+4*q*q)*u**4/24+
      (61-58*t+t*t+600*q-330*ep)*u**6/720))];
}
const meridian=lat=>cos(lat)/sqrt(1-e2*sin(lat)**2);
const polar=lat=>tan(PI/4-lat/2)*((1+e*sin(lat))/(1-e*sin(lat)))**(e/2);
const p1=44*radians,p2=47*radians;
const cone=log(meridian(p1)/meridian(p2))/log(polar(p1)/polar(p2));
const factor=a*meridian(p1)/(cone*polar(p1)**cone);
const rho0=factor*polar(confluence[1]*radians)**cone;
const gridAngle=atan(tan((confluence[0]-15)*radians)*sin(confluence[1]*radians));
const cg=cos(gridAngle),sg=sin(gridAngle),[ox,oz]=utm(...confluence);
export function world(lon,lat){
  if(lon<=18.17)return utm(lon,lat);
  const rho=factor*polar(lat*radians)**cone,angle=cone*(lon-confluence[0])*radians;
  const east=rho*sin(angle),north=rho0-rho*cos(angle);
  const x=ox+cg*east-sg*north,z=oz-sg*east-cg*north;
  if(lon>=18.57)return [x,z];
  const [u,v]=utm(lon,lat),f=(lon-18.17)/.4;
  const t=f*f*(3-2*f);
  return [lerp(u,x,t),lerp(v,z,t)];
}
export function geo(x,z){
  const dx=x-ox,dz=z-oz;
  let lat=confluence[1]-(sg*dx+cg*dz)/111190;
  let lon=confluence[0]+(cg*dx-sg*dz)/(111300*cos(lat*radians));
  // Newton iteration includes the narrow blending strip at Komárno.
  for(let i=0;i<6;i++){
    const [u,v]=world(lon,lat),du=x-u,dv=z-v;
    if(abs(du)+abs(dv)<1e-5)break;
    const h=1e-5,[a,b]=world(lon+h,lat),[c,d]=world(lon,lat+h);
    const det=(a-u)*(d-v)-(b-v)*(c-u);
    lon+=h*((d-v)*du-(c-u)*dv)/det;
    lat+=h*((a-u)*dv-(b-v)*du)/det;
  }
  return [lon,lat];
}
// Add this angle to grid yaw to obtain a true compass bearing. In the
// conic region the meridian points directly at the projected pole.
const coneEdge=gridAngle+cone*(18.57-confluence[0])*radians;
export function convergence(x,z){
  const turn=atan2(x-ox+sg*rho0,z-oz+cg*rho0);
  if(turn>coneEdge)return turn;
  const [lon,lat]=geo(x,z);
  const [a,b]=world(lon,lat-.00001),[u,v]=world(lon,lat+.00001);
  return atan2(a-u,b-v);
}

const va=(x,z)=>[x*.1,z*.1];
const de=(x,y)=>world(x*danube.scale,y*danube.scale);
function pairs(line,convert){
  const result=[];
  for(let i=0;i<(line?.length||0);i+=2)result.push(convert(line[i],line[i+1]));
  return result;
}
const sqr=(x,z)=>x*x+z*z;
function distance2(x,z,u,v,dx,dz){
  const f=clamp(((x-u)*dx+(z-v)*dz)/(sqr(dx,dz)||1));
  return sqr(x-u-f*dx,z-v-f*dz);
}
const box=()=>[Infinity,Infinity,-Infinity,-Infinity];
function include(b,x,z){
  b[0]=min(b[0],x);b[1]=min(b[1],z);b[2]=max(b[2],x);b[3]=max(b[3],z);
}
const intersects=([a,b,c,d],x,z,r)=>a<=x+r&&b<=z+r&&c>=x-r&&d>=z-r;
const distBox=(b,x,z)=>sqr(max(0,b[0]-x,x-b[2]),max(0,b[1]-z,z-b[3]));

// A balanced hierarchy over consecutive reaches. Closest-point queries are
// exact also inside a bend and avoid a full scan of the 1,800 km route.
function block(center,lo,hi){
  const bounds=box();
  for(let i=lo;i<=hi;i++)include(bounds,center[i][0],center[i][1]);
  const node={bounds,lo,hi};
  if(hi-lo>20){
    const mid=(lo+hi)>>1;
    node.a=block(center,lo,mid);
    node.b=block(center,mid,hi);
  }
  return node;
}
class Course {
  constructor(){
    const center=pairs(vah.center,va),stations=vah.stations.slice(),widths=vah.widths.slice();
    this.join=vah.length;
    for(let i=3;i<danube.center.length;i+=3){
      center.push(de(danube.center[i],danube.center[i+1]));
      stations.push(this.join+danube.center[i+2]);
      widths.push(danube.widths[2*i/3],danube.widths[2*i/3+1]);
    }
    this.length=stations.at(-1);
    this.center=center;this.stations=stations;this.widths=widths;
    this.tree=block(center,0,center.length-1);
    this.bounds=this.tree.bounds;
    this.world=world;this.geo=geo;this.convergence=convergence;
  }
  sample(i,t,dist=0){
    const {center,stations,widths}=this;
    const [x,z]=center[i],[u,v]=center[i+1],dx=u-x,dz=v-z,l=hypot(dx,dz)||1;
    const s=lerp(stations[i],stations[i+1],t);
    return {i:i+t,x:x+dx*t,z:z+dz*t,s,dx:dx/l,dz:dz/l,dist,
      left:lerp(widths[2*i],widths[2*i+2],t),right:lerp(widths[2*i+1],widths[2*i+3],t),
      river:s>this.join?'Dunaj':'Váh'};
  }
  at(s){
    const d=this.stations;
    s=clamp(s,0,this.length);
    let lo=0,hi=d.length-1;
    while(hi-lo>1){
      const mid=(hi+lo)>>1;
      if(d[mid]<=s)lo=mid;else hi=mid;
    }
    return this.sample(lo,(s-d[lo])/(d[hi]-d[lo]));
  }
  nearest(x,z){
    const {center}=this;
    let index=0,frac=0,best=Infinity;
    function scan(node){
      if(node.a){
        const {a,b}=node,da=distBox(a.bounds,x,z),db=distBox(b.bounds,x,z);
        if(da<db){if(da<best)scan(a);if(db<best)scan(b);}
        else{if(db<best)scan(b);if(da<best)scan(a);}
        return;
      }
      for(let i=node.lo;i<node.hi;i++){
        const [u,v]=center[i],dx=center[i+1][0]-u,dz=center[i+1][1]-v;
        const t=clamp(((x-u)*dx+(z-v)*dz)/(sqr(dx,dz)||1));
        const d=sqr(x-u-t*dx,z-v-t*dz);
        if(d<best){best=d;index=i;frac=t;}
      }
    }
    scan(this.tree);
    const p=this.sample(index,frac,sqrt(best));
    p.offset=(x-p.x)*p.dz-(z-p.z)*p.dx;
    return p;
  }
}


// Tile edges that split one continuous water surface must never become
// collision walls. Real banks retain their original ordering for rendering.
const rowSize=72;
const tileCell=4096,gridKey=(x,z)=>floor(x/tileCell)+floor(z/tileCell)*4096;
function tileOf(id,data){
  const [col,row]=id.split(',').map(Number),{dx,dy,scale}=data;
  const toWorld=(x,z)=>world(x*scale,z*scale);
  const corners=[[col,row+1],[col+1,row+1],[col+1,row],[col,row]]
    .map(([u,v])=>toWorld(u*dx,v*dy));
  const bounds=box(),banks=[],rows=new Map();
  for(const [x,z] of corners)include(bounds,x,z);
  function ring(coords){
    const points=[];
    for(let i=0;i<coords.length;i+=2){
      const [x,z]=toWorld(coords[i],coords[i+1]);
      points.push(x,z);include(bounds,x,z);
    }
    let run=null;
    for(let i=0;i<coords.length;i+=2){
      const j=(i+2)%coords.length;
      const seam=(coords[i]===coords[j]&&coords[i]%dx===0)
        || (coords[i+1]===coords[j+1]&&coords[i+1]%dy===0);
      const x=points[i],z=points[i+1],u=points[j],v=points[j+1];
      if(seam)run=null;
      else{
        if(!run){run=[x,z];banks.push(run);}
        run.push(u,v);
      }
      const edge={x,z,u,v,dx:u-x,dz:v-z,seam};
      for(let k=floor((min(z,v)-5)/rowSize);k<=floor((max(z,v)+5)/rowSize);k++){
        if(!rows.has(k))rows.set(k,[]);
        rows.get(k).push(edge);
      }
    }
    return points;
  }
  const polygons=data.tiles[id].map(p=>p.map(ring));
  const tile={id,corners,bounds,banks,polygons};
  Object.defineProperty(tile,'rows',{value:rows});
  return tile;
}

class Banks extends Course {
  constructor(){
    super();
    this.allTiles=[];this.grid=new Map();
    for(const data of [lower,coast])for(const id in data.tiles){
      if(data===coast&&lower.tiles[id])continue;
      const tile=tileOf(id,data),[x,z,u,v]=tile.bounds;
      this.allTiles.push(tile);
      for(let i=floor((x-5)/tileCell);i<=floor((u+5)/tileCell);i++)
        for(let j=floor((z-5)/tileCell);j<=floor((v+5)/tileCell);j++){
          const key=i+4096*j;
          if(!this.grid.has(key))this.grid.set(key,[]);
          this.grid.get(key).push(tile);
        }
    }
  }
  tiles(x,z,radius=0){
    return this.allTiles.filter(t=>intersects(t.bounds,x,z,radius));
  }
  water(x,z,radius=0){
    return this.tiles(x,z,radius).flatMap(t=>t.polygons);
  }
  wet(x,z,radius=0){
    const list=this.grid.get(gridKey(x,z));
    if(!list)return false;
    const r=clamp(radius,0,5),r2=r*r;
    let wet=false;
    for(const tile of list){
      if(!intersects(tile.bounds,x,z,r))continue;
      const row=tile.rows.get(floor(z/rowSize));
      if(!row)continue;
      let inside=false;
      for(const edge of row){
        if((edge.z>z)!==(edge.v>z)&&x<edge.x+edge.dx*(z-edge.z)/edge.dz)inside=!inside;
        if(!edge.seam&&r>0&&abs(x-edge.x)<=abs(edge.dx)+r&&
            distance2(x,z,edge.x,edge.z,edge.dx,edge.dz)<=r2)return false;
      }
      wet||=inside;
    }
    return wet;
  }
}

function feature(item,join,prefix,index){
  const foreign=join>0, convert=foreign?de:va;
  const [x,z]=foreign?de(item.x,item.y):[item.x,item.z];
  const id=item.id||prefix+'-'+(item.osm||index);
  return {id,x,z,s:join+item.s,name:item.name,kind:item.kind||prefix,line:pairs(item.line,convert)};
}
function foreignPiers(item){
  const result=[];
  for(const estimated of [false,true]){
    const coords=estimated?item.modelPiers:item.piers;
    const sizes=estimated?item.modelPierSizes:item.pierSizes;
    for(let i=0;i<(coords?.length||0);i+=2){
      const [x,z]=de(coords[i],coords[i+1]);
      // Source axes are true east/south. Apply local meridian convergence.
      const turn=gridAngle+cone*(coords[i]*danube.scale-confluence[0])*radians;
      const c=cos(turn),s=sin(turn);
      const k=i*2,r=sizes[k]*.1,half=sizes[k+1]*.1,u=sizes[k+2],v=sizes[k+3];
      const l=hypot(u,v)||1;
      result.push({x,z,r,half,dx:(u*c+v*s)/l,dz:(v*c-u*s)/l,estimated});
    }
  }
  return result;
}
function domesticPiers(bridge,channel){
  const piers=[];
  const station=channel.at(bridge.s);
  const {id,line}=bridge;
  const [x,z]=line[0],[u,v]=line.at(-1),length=hypot(u-x,v-z);
  const dx=(u-x)/length,dz=(v-z)/length;
  function support(x,z,r,half,dx,dz){
    piers.push({x,z,r,half,dx,dz,estimated:true});
  }
  if(id==='sala'){
    for(const offset of [0,60])
      support((x+u)/2+dx*offset,(z+v)/2+dz*offset,1.324,4.19,-dz,dx);
  }else if(id==='sala-rail'){
    const a=1859.1,b=126.85,l=hypot(419,-202.35);
    for(let i=3;i<=6;i++){
      const s=(l-445.79)/2+i*445.79/14;
      support(a+s*419/l,b-s*202.35/l,1.793,3.71,202.35/l,419/l);
    }
  }else if(!bridge.work){
    const span=id==='kolarovo'?54:id==='komarno'?39:65;
    for(let sign of [-1,1])for(let n=.5;n*span<length;n++){
      const X=bridge.x+dx*sign*n*span,Z=bridge.z+dz*sign*n*span;
      if((X-x)*dx+(Z-z)*dz<0||(X-u)*dx+(Z-v)*dz>0||!channel.wet(X,Z))break;
      support(X,Z,1.9,4.1,station.dx,station.dz);
    }
  }
  return piers;
}

function nearLine(points,x,z,radius){
  for(let i=1;i<points.length;i++){
    const [u,v]=points[i-1],[a,b]=points[i];
    if(x<min(u,a)-radius||x>max(u,a)+radius||z<min(v,b)-radius||z>max(v,b)+radius)continue;
    if(distance2(x,z,u,v,a-u,b-v)<=radius*radius)return true;
  }
  return false;
}

function prepareLock(lock){
  const {gates}=lock;
  lock.half=lock.s<64093 ? 11.5 : 15;
  lock.length=0;
  for(let i=0;i<gates.length;i++){
    const g=gates[i],a=gates[max(0,i-1)],b=gates[min(i+1,gates.length-1)];
    const l=hypot(b.x-a.x,b.z-a.z);
    g.dx=(b.x-a.x)/l;g.dz=(b.z-a.z)/l;
    if(i>0)lock.length+=hypot(g.x-a.x,g.z-a.z);
    g.along=lock.length;
  }
}

// Local curvilinear coordinates measured from the upstream gate. The
// extension beyond each end lets the crew request transit from either bank.
function lockFrame(lock,x,z){
  let best=Infinity,frame;
  const gates=lock.gates;
  for(let i=1;i<gates.length;i++){
    const a=gates[i-1],b=gates[i],len=b.along-a.along;
    const dx=(b.x-a.x)/len,dz=(b.z-a.z)/len;
    const d=clamp((x-a.x)*dx+(z-a.z)*dz,i===1?-150:0,len+(i===gates.length-1?150:0));
    const u=a.x+d*dx,v=a.z+d*dz,d2=sqr(x-u,z-v);
    if(d2>=best)continue;
    best=d2;
    frame={lock,x:u,z:v,along:a.along+d,offset:(x-u)*dz-(z-v)*dx,dx,dz,dist:sqrt(d2)};
  }
  return frame;
}

class Network extends Banks {
  constructor(){
    super();
    this.bridges=[];this.barriers=[];this.locks=[];this.cities=[];this.ferries=[];
    const near=(o,i)=>feature(o,0,'local',i);
    for(const item of vah.crossings){
      const b=near(item);
      if(b.kind==='ferry'){this.ferries.push(b);continue;}
      if(b.kind==='dam'){
        b.wall=pairs(item.wall,va);
        this.barriers.push(b);continue;
      }
      b.work=b.kind==='work';
      if(b.work)b.kind='road';
      b.piers=domesticPiers(b,this);
      this.bridges.push(b);
    }
    for(const item of vah.locks){
      const lock=near(item);
      lock.kind='lock';
      lock.gates=item.gates.map(g=>({...g,line:pairs(g.line,va)}));
      lock.s0=lock.gates[0].s;lock.s1=lock.gates.at(-1).s;
      this.locks.push(lock);
    }
    for(const item of [...danube.bridges,...danube.construction]){
      const b=feature(item,this.join,'bridge');
      b.work=danube.construction.includes(item);
      b.piers=foreignPiers(item);
      this.bridges.push(b);
    }
    this.bridges.sort((a,b)=>a.s-b.s);
    for(const [index,item] of danube.barriers.entries()){
      const lock=feature(item,this.join,'iron',index+1);
      lock.s0=item.s0+this.join;lock.s1=item.s1+this.join;
      lock.gates=pairs(item.gates,de).map(([x,z])=>({x,z,s:this.nearest(x,z).s,line:[]}));
      this.locks.push(lock);
      this.barriers.push({...lock,kind:'dam',line:pairs(item.dam,de),wall:[]});
    }
    for(const [index,item] of vah.cities.entries()){
      this.cities.push(feature(item,0,'town',index));
    }
    for(const [index,item] of danube.cities.entries()){
      if(item.name!=='Komárno')this.cities.push(feature(item,this.join,'city',index));
    }
    this.cities.sort((a,b)=>a.s-b.s);
    this.groynes=vah.groynes.map(l=>pairs(l,va));
    this.piers=vah.piers.map(l=>pairs(l,va));
    for(const l of this.locks)prepareLock(l);
    for(const b of this.bridges){
      b.range=max(0,...b.piers.map(p=>hypot(p.x-b.x,p.z-b.z)+p.half+p.r));
    }
    for(const b of this.barriers){
      // At the Iron Gates the crossing road follows the crest, including
      // spans missing from the powerhouse footprint in the OSM extract.
      if(b.s>this.join)b.wall=this.bridges.find(q=>q.name===b.name)?.line||[];
      b.range=max(...[...b.line,...b.wall].map(([x,z])=>hypot(x-b.x,z-b.z)))+28;
    }
  }

  chamber(x,z){
    for(const lock of this.locks){
      const r=lock.length*.6+135;
      if(abs(x-lock.x)>r||abs(z-lock.z)>r)continue;
      const f=lockFrame(lock,x,z);
      if(f.dist<lock.half+22&&f.along>-112&&f.along<lock.length+112)return f;
    }
    return null;
  }

  bridgeHit(x,z,radius=1){
    for(const bridge of this.bridges){
      if(abs(x-bridge.x)>bridge.range+radius||abs(z-bridge.z)>bridge.range+radius)continue;
      for(const p of bridge.piers){
        const u=x-p.x,v=z-p.z;
        const d=clamp(u*p.dx+v*p.dz,-p.half,p.half);
        if(sqr(u-p.dx*d,v-p.dz*d)<=(p.r+radius)**2)return true;
      }
    }
    return false;
  }

  contact(x,z,radius=1,state=null){
    if(this.bridgeHit(x,z,radius))return 'Pilier mosta';
    const f=this.chamber(x,z);
    if(f){
      const {lock,along,dist}=f;
      if(along>=-35&&along<=lock.length+35&&dist<lock.half+radius+2){
        if(dist>lock.half-radius)return 'Stena komory';
        const open=state?.id===lock.id ? state.open : -1;
        if(lock.gates.some((g,i)=>i!==open && abs(along-g.along)<radius+1.6))
          return 'Zatvorené vráta';
        if(along>0&&along<lock.length&&state?.id!==lock.id)return 'Plavebná komora';
        // The sills of the open Kráľová gates interrupt the OSM water mask.
        // Only a request at that chamber can open those short dry seams.
        if((open>=0&&along>=-12&&along<=lock.length+12)||this.wet(x,z,radius))return null;
        return 'Zatvorené vráta';
      }
    }
    for(const b of this.barriers){
      if(abs(x-b.x)>b.range||abs(z-b.z)>b.range)continue;
      if(nearLine(b.line,x,z,4.7+radius)||nearLine(b.wall,x,z,1.3+radius))return b.name;
    }
    if(x<25000&&z<45000){
      for(const line of this.groynes)if(nearLine(line,x,z,1.8+radius))return 'Výhon v koryte';
      for(const line of this.piers)if(nearLine(line,x,z,.55+radius))return 'Mólo';
    }
    return this.wet(x,z,radius) ? null : 'Breh';
  }
}
export const channel=new Network();

