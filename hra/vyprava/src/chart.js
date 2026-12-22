// Šaľa, the Váh and the Danube. +X is east and +Z is south, in metres.
// Sources and licences travel with the offline map, see assets/sala.
import {chartCourse} from './course.js';
import {channel} from './channel.js';
import land from '../assets/dunaj/land.json' with {type:'json'};
import outlines from '../assets/dunaj/regions.json' with {type:'json'};
import valleyMap from '../assets/vah/map.json' with {type:'json'};
import city from '../assets/sala/map.json' with {type:'json'};
import survey from '../assets/sala/buildings.json' with {type:'json'};
import canopy from '../assets/sala/trees.json' with {type:'json'};

const {PI, sin, cos, abs, atan2, hypot, min, max, floor, round} = Math;
const tau=2*PI, finite=Number.isFinite, clamp=(x,a,b)=>max(a,min(x,b));
const unit=city.scale, paper='#f8f6ea', ink='#263b38', destination='#b63e2a';
const textFace='"Barlow", Helvetica, Arial, sans-serif';
const halfWidths=[5.4,4.6,4.4,3.8,2.7,3.3,1.95,1.8,1.45,3.1];
const block=240;
const buildings=['#d1c9be','#c2b9ae','#c5c2c1','#baa99b'];
const fronts=['#ffcc7b','#ffe1a0','#fff2c9','#fffefa','#fffdf6','#eae0cb'];
const edges=['#b28557','#bc9867','#b8a689','#b9b8aa','#c9c7bc','#c4b397'];
const lines=[3.45,2.75,2.2,1.54,1.03,1.3];
const townLabels=[
  ['ŠAĽA',-646,-452],['VEČA',1380,-1670],['HETMÉŇ',2290,3114]
];

function sheet(w,h) {
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  return c;
}
function append(path,a,closed) {
  path.moveTo(a[0]*unit,a[1]*unit);
  for(let i=2;i<a.length;i+=2)path.lineTo(a[i]*unit,a[i+1]*unit);
  if(closed)path.closePath();
}
function polygon(rings) {
  const path=new Path2D();
  for(const a of rings)append(path,a,true);
  return path;
}
function stroke(c,path,color,width,dash) {
  c.strokeStyle=color;
  c.lineWidth=width;
  if(dash)c.setLineDash(dash);
  c.stroke(path);
  if(dash)c.setLineDash([]);
}
function nice(n) {
  const unit=10**floor(Math.log10(n)),v=n/unit;
  return unit*(v>=5?5:v>=2?2:1);
}

// A small raster holds the estimated tree cover for overviews, while on a
// street plan we can afford to print each tree at its actual position.
function woodland() {
  const step=10,w=922,h=1383;
  const image=sheet(w,h),c=image.getContext('2d'),pixels=c.createImageData(w,h);
  const a=canopy.trees;
  function dab(x,y,alpha) {
    if(x<0||x>=w||y<0||y>=h)return;
    const i=4*(y*w+x),p=pixels.data;
    p[i]=108;p[i+1]=160;p[i+2]=100;p[i+3]=min(185,p[i+3]+alpha);
  }
  for(let i=0;i<a.length;i+=3){
    const u=(a[i]*unit+4096)/step-.5,v=(a[i+1]*unit+5120)/step-.5;
    const x=floor(u),y=floor(v),fx=u-x,fy=v-y,k=a[i+2]*.94;
    dab(x,y,k*(1-fx)*(1-fy));dab(x+1,y,k*fx*(1-fy));
    dab(x,y+1,k*(1-fx)*fy);dab(x+1,y+1,k*fx*fy);
  }
  c.putImageData(pixels,0,0);
  return image;
}

function roadNames(list,type,name,line) {
  if(!name||type>5)return;
  // A road may be split into many OSM ways at junctions. Keep alternative
  // anchors along straight runs rather than labelling each way separately.
  const lengths=[];
  let length=0;
  for(let i=2;i<line.length;i+=2){
    length+=hypot(line[i]-line[i-2],line[i+1]-line[i-1])*unit;
    lengths.push(length);
  }
  if(length<15)return;
  const count=Math.ceil(length/50);
  let i=0;
  for(let j=0;j<count;j++){
    const d=(j+.5)*length/count;
    while(i+1<lengths.length&&lengths[i]<d)i++;
    const start=lengths[i-1]||0,t=(d-start)/(lengths[i]-start||1);
    const u=line[2*i+2]-line[2*i],v=line[2*i+3]-line[2*i+1];
    const angle=atan2(v,u)+(u<0?(v<0?PI:-PI):0);
    list.push({type,name,angle,length,x:(line[2*i]+t*u)*unit,z:(line[2*i+1]+t*v)*unit});
  }
}

// Index paths once. Repainting a small moving chart only requires the few
// blocks intersecting its padded extent. All Charts share the same atlas.
let atlas;
function makeAtlas() {
  const blocks=new Map(),names=[];
  function part(x,z){
    const key=floor(x/block)+floor(z/block)*256;
    let tile=blocks.get(key);
    if(!tile){
      tile={x0:x,x1:x,z0:z,z1:z,houses:[],roads:[],woods:[],cover:[]};
      blocks.set(key,tile);
    }
    return tile;
  }
  function pathFor(line,list,index) {
    const tile=part(line[0]*unit,line[1]*unit);
    for(let i=0;i<line.length;i+=2){
      const x=line[i]*unit,z=line[i+1]*unit;
      tile.x0=min(tile.x0,x);tile.x1=max(tile.x1,x);
      tile.z0=min(tile.z0,z);tile.z1=max(tile.z1,z);
    }
    return tile[list][index]??=new Path2D();
  }
  for(const pack of [survey.build,city.build])for(const [height,use,...rings] of pack) {
    const group=use===4||use===5?2:use===7||use===8?3:height>99?1:0;
    const path=pathFor(rings[0],'houses',group);
    for(const a of rings)append(path,a,true);
  }
  for(const [type,idx,flags,line] of city.roads){
    append(pathFor(line,'roads',type+(flags&1?10:0)),line,false);
    roadNames(names,type,city.names[idx],line);
  }
  // The regional survey and the town overlap. Buildings in the original
  // municipal district already have more precise cadastral footprints.
  function inTown(line){
    const x=line[0],z=line[1];
    if(x< -40560||x>50800||z< -50800||z>86600)return false;
    let active=false;
    for(const ring of city.boundary){
      for(let j=0,i=ring.length-2;j<ring.length;i=j,j+=2){
        const a=ring[j+1],b=ring[i+1];
        if((a>z)!==(b>z)&&x<ring[j]+(ring[i]-ring[j])*(z-a)/(b-a))active=!active;
      }
    }
    return active;
  }
  for(const [height,use,...rings] of valleyMap.build){
    if(inTown(rings[0]))continue;
    const index=use===4||use===5?2:use===7||use===8?3:height>99?1:0;
    const p=pathFor(rings[0],'houses',index);
    for(const ring of rings)append(p,ring,true);
  }
  for(const [type,idx,flags,line] of valleyMap.roads){
    if(inTown(line))continue;
    append(pathFor(line,'roads',type+(flags&1?10:0)),line,false);
    roadNames(names,type,valleyMap.names[idx],line);
  }
  for(const [type,...rings] of valleyMap.green){
    const p=pathFor(rings[0],'cover',type);
    for(const ring of rings)append(p,ring,true);
  }
  for(const key of ['levees','piers','groynes'])for(const line of valleyMap[key]){
    const tile=part(line[0]*unit,line[1]*unit);
    for(let i=0;i<line.length;i+=2){
      const x=line[i]*unit,z=line[i+1]*unit;
      tile.x0=min(tile.x0,x);tile.x1=max(tile.x1,x);
      tile.z0=min(tile.z0,z);tile.z1=max(tile.z1,z);
    }
    append(tile[key]??=new Path2D(),line,false);
  }
  names.sort((a,b)=>a.type-b.type||b.length-a.length);
  const a=canopy.trees;
  for(let i=0;i<a.length;i+=3){
    const x=a[i]*unit,z=a[i+1]*unit;
    const tile=part(x,z);
    tile.x0=min(tile.x0,x);tile.x1=max(tile.x1,x);
    tile.z0=min(tile.z0,z);tile.z1=max(tile.z1,z);
    tile.woods.push(x,z,a[i+2]*.046);
  }
  return {
    blocks:[...blocks.values()],names,
    stops:city.nodes.filter(a=>a[2]===2).map(([x,z])=>({x:x*unit,z:z*unit})),
    waters:city.water.map(polygon),boundary:polygon(city.boundary)
  };
}

function crossingMarks() {
  // Crossings are surveyed nodes. Match each to the nearest street
  // segment, so the marks run across the carriageway, even on bends.
  const zebra=new Path2D(),streets=city.roads.filter(row=>row[0]<5);
  for(const [a,b,type] of city.nodes){
    const x=a*unit,z=b*unit;
    if(type!==0)continue;
    let best=16,match;
    for(const road of streets){
      const p=road[3];
      for(let j=2;j<p.length;j+=2){
        if(a<min(p[j],p[j-2])-4||a>max(p[j],p[j-2])+4||
           b<min(p[j+1],p[j-1])-4||b>max(p[j+1],p[j-1])+4)continue;
        const vx=p[j]-p[j-2],vz=p[j+1]-p[j-1],len2=vx*vx+vz*vz;
        if(!len2)continue;
        const t=clamp(((a-p[j-2])*vx+(b-p[j-1])*vz)/(len2||1),0,1);
        const d=(a-p[j-2]-vx*t)**2+(b-p[j-1]-vz*t)**2;
        if(d<best){
          best=d;
          match={width:halfWidths[road[0]],dx:vx/Math.sqrt(len2),dz:vz/Math.sqrt(len2)};
        }
      }
    }
    if(!match)continue;
    const {width,dx,dz}=match;
    for(let v=-width+.65;v<width-.34;v+=1.02){
      zebra.moveTo(x-v*dz-1.6*dx,z+v*dx-1.6*dz);
      zebra.lineTo(x-v*dz+1.6*dx,z+v*dx+1.6*dz);
    }
  }
  return zebra;
}
function forest(c,visible,k) {
  if(k<.35&&c.getTransform().a<.54){
    c.drawImage(atlas.trees??=woodland(),-4096,-5120,9220,13830);
    return;
  }
  for(const tile of visible){
    if(!tile.woods.length)continue;
    if(!tile.grove) {
      const a=tile.woods;
      tile.grove=[new Path2D(),new Path2D()];
      for(let i=0;i<a.length;i+=3){
        const x=a[i],z=a[i+1],r=a[i+2];
        const p=tile.grove[(i/3)&1];
        p.moveTo(x+r,z);p.arc(x,z,r,0,tau);
      }
    }
    c.fillStyle='#bad3a9';c.fill(tile.grove[0]);
    c.fillStyle='#a7c89b';c.fill(tile.grove[1]);
  }
}
function tracks(c,path,k,bridge) {
  const u=1/k;
  const width=max(1.76*u,3.35);
  if(bridge)stroke(c,path,'#7f8481',width+5.1+2*u);
  stroke(c,path,'#626565',width);
  stroke(c,path,'#fbf8ef',width*.56,[max(4*u,4),max(3*u,4)]);
}
function roads(c,paths,k,mini) {
  const u=1/k;
  for(const offset of [0,10]){
    for(const type of [8,7,6,5,4,3,2,1,0,9]){
      const p=paths[type+offset];
      if(!p)continue;
      if(type===9){
        tracks(c,p,k,!!offset);
        continue;
      }
      if(type>=6){
        if(type===8&&k<(mini?.47:.28))continue;
        if(type===7&&k<.18)continue;
        const w=max((type===6?.9:.85)*u,halfWidths[type]*(type===8?.42:.69));
        if(offset)stroke(c,p,'#fcf8f1',w+1.5*u);
        stroke(c,p,type===7?'#529788':type===6?'#b8aa89':'#ad9986',w,
          type===8?[w,2.66*w]:type===6?[5*w,2*w]:null);
        continue;
      }
      if(type===4&&k<.105)continue;
      const w=max(lines[type]*u*(mini?1.13:1),2*halfWidths[type]);
      if(offset)stroke(c,p,'#747f7c',w+min(4.5,2.5*u)+1.4*u);
      if(type<=2||k>.22)stroke(c,p,edges[type],w+(mini?1:1.25)*u);
      stroke(c,p,fronts[type],w);
    }
  }
}

// Natural Earth country outlines anchor the river at regional scales.
// Navigation and collision surfaces always come from the surveyed tiles.
const countryInk={
  SVK:'#e2e7d8',AUT:'#ece7d9',HUN:'#f3ecd9',HRV:'#e4e6d8',SRB:'#eee7d8',
  BIH:'#f0eadb',ROU:'#eef0df',MDA:'#e9e4d2',UKR:'#e3e8d8',BGR:'#eee6d4',
  CZE:'#f0e9dc',POL:'#ece5d9',SVN:'#dfe5d6',GRC:'#e3e7d7',TUR:'#ecead9'
};
const nations=[
  ['SLOVENSKO',19.66,48.55],['MAĎARSKO',20.61,46.95],['CHORVÁTSKO',17.48,45.68],
  ['SRBSKO',20.72,44.01],['RUMUNSKO',24.59,45.9],['BULHARSKO',25.11,43.04],
  ['MOLDAVSKO',28.43,47.07],['UKRAJINA',26.29,48.92],['RAKÚSKO',15.11,47.53],
  ['ČESKO',15.79,49.88],['POĽSKO',20.6,51.25],['BOSNA A HERCEGOVINA',17.87,44.21],
  ['SEVERNÉ MACEDÓNSKO',21.7,41.55],['GRÉCKO',21.67,39.61],['TURECKO',31.36,40.13],
  ['Čierne more',29.6,44.18,true],['Jadranské more',16.43,42.59,true]
];
let regional;
function regionPaths(){
  if(!regional){
    regional=[];
    for(const [code,rings] of Object.entries(outlines.regions)){
      const path=new Path2D();
      for(const line of rings){
        // WGS84 delta pairs, quantised to 0.001° before packing.
        let lon=0,lat=0;
        for(let i=0;i<line.length;i+=2){
          lon+=line[i];lat+=line[i+1];
          const [x,z]=channel.world(lon*outlines.scale,lat*outlines.scale);
          if(i)path.lineTo(x,z);else path.moveTo(x,z);
        }
        path.closePath();
      }
      regional.push({path,code});
    }
    regional.sort((a,b)=>Number(b.code==='sea')-Number(a.code==='sea'));
  }
  return regional;
}
function regions(c,k){
  if(k>=.017)return;
  const regional=regionPaths();
  c.save();
  c.globalAlpha=clamp((.017-k)/.012,0,1);
  for(const {path,code} of regional){
    if(code==='sea'&&k>=.004)continue;
    c.fillStyle=code==='sea'?'#badce3':countryInk[code]||'#e9e8d9';
    c.fill(path,'evenodd');
  }
  for(const {path,code} of regional){
    if(code!=='sea')stroke(c,path,'rgba(118,109,91,.38)',.75/k,[4/k,3/k]);
  }
  c.restore();
}
function northAngle(x,z){
  const [lon,lat]=channel.geo(x,z);
  const [a,b]=channel.world(lon,lat+.001);
  return atan2(a-x,z-b);
}

// The same longitudinal stationing and projection drive the simulator,
// the inset and the chart. Never derive distances from screen coordinates.
let navigation;
const villageRank=new Map();
for(const [rank,names] of [
  [5,['Šaľa','Sulina']],
  [4,['Budapešť','Belehrad','Komárno','Galac','Ruse']],
  [3,['Nový Sad','Moháč','Vidin','Drobeta-Turnu Severin','Tulcea','Silistra','Vukovar']],
  [2,['Kolárovo','Ostrihom','Štúrovo','Pančevo','Smederevo','Calafat','Giurgiu',
    'Oltenica','Cernavodă','Brăila','Komárom','Vlčany','Kráľová nad Váhom']]
])for(const name of names)villageRank.set(name,rank);

function route() {
  if(navigation)return navigation;
  const {stations}=channel,center=chartCourse();
  const bounds={x0:Infinity,x1:-Infinity,z0:Infinity,z1:-Infinity};
  function expand(b,x,z){
    b.x0=min(x,b.x0);b.x1=max(x,b.x1);b.z0=min(z,b.z0);b.z1=max(z,b.z1);
  }
  const spans=[];
  for(let i=0;i+1<center.length;i+=96){
    const end=min(center.length-1,i+96);
    const part={start:i,end,x0:Infinity,x1:-Infinity,z0:Infinity,z1:-Infinity};
    for(let n=i;n<=end;n++){
      const [x,z]=center[n];
      expand(part,x,z);expand(bounds,x,z);
    }
    spans.push(part);
  }
  const towns=channel.cities.filter(p=>valid(p)&&p.name).map(feature=>({
    feature,rank:villageRank.get(feature.name)??(feature.kind==='city'?2:feature.kind==='town'?1:0)
  })).sort((a,b)=>b.rank-a.rank||a.feature.s-b.feature.s);
  const gates=[...channel.locks,...channel.barriers].filter(valid);
  const bridges=[...channel.bridges,...channel.ferries].filter(valid);
  const obstacles=[];
  for(const [type,features] of [['gate',gates],['bridge',bridges]]){
    for(const feature of features){
      const segment={feature,type,x0:feature.x,x1:feature.x,z0:feature.z,z1:feature.z};
      for(const [x,z] of feature.line||[])expand(segment,x,z);
      obstacles.push(segment);
    }
  }
  return navigation={center,stations,bounds,spans,towns,obstacles};
}

const intersects=(q,x0,z0,x1,z1)=>q.x0<=x1&&q.x1>=x0&&q.z0<=z1&&q.z1>=z0;
function trace(x0,z0,x1,z1,k) {
  const {center,spans}=route(),path=new Path2D();
  const skip2=(.48/k)**2;
  let last=-2;
  for(const q of spans){
    if(!intersects(q,x0,z0,x1,z1))continue;
    let [a,b]=center[q.start];
    if(q.start!==last)path.moveTo(a,b);
    for(let i=q.start+1;i<=q.end;i++){
      const [x,z]=center[i];
      if(i!==q.end&&(x-a)**2+(z-b)**2<skip2)continue;
      path.lineTo(x,z);a=x;b=z;
    }
    last=q.end;
  }
  return path;
}

// Shoreline tiles contain outer rings, islands and bank lines without the
// artificial clip edges. Retain only the tiles near the last few views.
const wetPaths=new Map();
function shore(tile) {
  let result=wetPaths.get(tile.id);
  if(result){
    wetPaths.delete(tile.id);wetPaths.set(tile.id,result);
    return result;
  }
  const water=[],banks=new Path2D();
  function add(p,line,closed){
    if(line.length<4)return;
    p.moveTo(line[0],line[1]);
    for(let i=2;i<line.length;i+=2)p.lineTo(line[i],line[i+1]);
    if(closed)p.closePath();
  }
  for(const rings of tile.polygons){
    const p=new Path2D();
    for(const ring of rings)add(p,ring,true);
    water.push(p);
  }
  for(const line of tile.banks||[])add(banks,line,false);
  result={water,banks};
  if(wetPaths.size>=112)wetPaths.delete(wetPaths.keys().next().value);
  wetPaths.set(tile.id,result);
  return result;
}

// The same indexed bank cover used by the scene is cheap to expand for
// the visible area only. Each cell has north first, then west to east.
const coverColor=[[231,232,216],[233,226,194],[210,226,189],[190,215,166],
  [185,216,207],[167,201,156],[236,222,193],[237,232,218],[218,214,207]];
const bankViews=new Map();
function riverBank(tile){
  const found=bankViews.get(tile.id);
  if(found){
    bankViews.delete(tile.id);bankViews.set(tile.id,found);
    return found;
  }
  const [cover,,build]=land.tiles[tile.id],n=land.n,side=n+1;
  const [nw,ne,se,sw]=tile.corners;
  const ex=ne[0]-nw[0],ez=ne[1]-nw[1],sx=sw[0]-nw[0],sz=sw[1]-nw[1];
  const bx=se[0]-ne[0]-sx,bz=se[1]-ne[1]-sz;
  const entry={build,n,nw,ex,ez,sx,sz,bx,bz};
  if(cover){
    const raster=entry.raster=sheet(side,side),ctx=raster.getContext('2d');
    const image=ctx.createImageData(side,side),bytes=atob(cover);
    let at=0;
    for(let i=0;i<bytes.length;i+=2){
      const repeat=bytes.charCodeAt(i)+1;
      const [r,g,b]=coverColor[bytes.charCodeAt(i+1)]||coverColor[0];
      for(let j=0;j<repeat;j++){
        image.data[at++]=r;image.data[at++]=g;image.data[at++]=b;image.data[at++]=255;
      }
    }
    ctx.putImageData(image,0,0);
  }
  if(bankViews.size>=64)bankViews.delete(bankViews.keys().next().value);
  bankViews.set(tile.id,entry);
  return entry;
}

function quayside({build,nw,ex,ez,sx,sz,bx,bz}){
  const groups=[];
  if(!build)return groups;
  const data=atob(build);
  const convergence=atan2(ez+bz*.5,ex+bx*.5);
  for(let i=0;i+8<data.length;i+=9){
    const u=(data.charCodeAt(i)+256*data.charCodeAt(i+1))/65535;
    const v=(data.charCodeAt(i+2)+256*data.charCodeAt(i+3))/65535;
    const x=nw[0]+u*ex+v*sx+u*v*bx,z=nw[1]+u*ez+v*sz+u*v*bz;
    // Above Komárno the actual OSM or cadastral footprint takes priority.
    if(x<24500&&z<45500){
      const p=channel.nearest(x,z);
      if(p.s<=channel.join&&p.dist<min(1010,max(p.left,p.right)+365))continue;
    }
    const a=convergence+data.charCodeAt(i+7)*PI/256;
    const w=data.charCodeAt(i+4)*.5,d=data.charCodeAt(i+5)*.5;
    const px=w*cos(a),pz=w*sin(a),qx=-d*sin(a),qz=d*cos(a);
    const kind=data.charCodeAt(i+8)&127;
    const path=groups[min(kind,3)]??=new Path2D();
    path.moveTo(x-px-qx,z-pz-qz);path.lineTo(x+px-qx,z+pz-qz);
    path.lineTo(x+px+qx,z+pz+qz);path.lineTo(x-px+qx,z-pz+qz);
    path.closePath();
  }
  return groups;
}

// The land survey also includes tiles without a channel polygon.
let landTiles;
function banks(){
  if(!landTiles)landTiles=Object.keys(land.tiles).map(id=>{
    const [i,j]=id.split(',').map(Number);
    const corners=[[i,j+1],[i+1,j+1],[i+1,j],[i,j]].map(([u,v])=>channel.world(u*.06,v*.04));
    const x=corners.map(p=>p[0]),z=corners.map(p=>p[1]);
    return {id,corners,bounds:[min(...x),min(...z),max(...x),max(...z)]};
  });
  return landTiles;
}
function bankCover(c,x0,z0,x1,z1,k){
  if(k<.015)return;
  const tiles=banks();
  const visible=[];
  c.save();
  c.imageSmoothingEnabled=true;
  for(const tile of tiles){
    const [a,b,d,e]=tile.bounds;
    if(d<x0||a>x1||e<z0||b>z1)continue;
    const entry=riverBank(tile);
    visible.push(entry);
    const {raster,n,nw,ex,ez,sx,sz,bx,bz}=entry;
    if(!raster)continue;
    // Centre an affine approximation on the geographic quadrangle. The
    // sub-cell overlap absorbs rasterisation seams at the common edge.
    c.save();
    c.transform((ex+.5*bx)/n,(ez+.5*bz)/n,(sx+.5*bx)/n,(sz+.5*bz)/n,
      nw[0]-.25*bx,nw[1]-.25*bz);
    const margin=min(.35,.03+1/(k*70));
    c.drawImage(raster,.5,.5,n,n,-margin,-margin,n+2*margin,n+2*margin);
    c.restore();
  }
  c.restore();
  if(k<.072)return;
  for(const tile of visible){
    const groups=tile.houses??=quayside(tile);
    groups.forEach((path,j)=>{
      c.fillStyle=buildings[j];c.fill(path);
      if(k>.52)stroke(c,path,j===2?'#a09e9c':'#a49d90',.7/k);
    });
  }
}

function riverLayer(c,x,z,w,h,k,mini){
  const u=1/k,hw=w*u*.5,hh=h*u*.5;
  const reach=trace(x-hw-40*u,z-hh-40*u,x+hw+40*u,z+hh+40*u,k);
  // At continental scale a true-width channel is narrower than one pixel.
  // Its blue casing still follows every visible meander of the measured line.
  if(k<.014){
    stroke(c,reach,'#fffdf3',6.9*u);
    stroke(c,reach,'#4286a2',4.15*u);
    stroke(c,reach,'#9ccfdd',2.45*u);
  }
  if(k>=.004){
    if(k<.09&&x+hw>channel.bounds[2]-35000){
      const sea=regionPaths().find(r=>r.code==='sea');
      if(sea){
        // Keep the high-resolution coastline and its small islands intact.
        // Match the envelope of tools/geo/dunaj_water.py.
        c.save();c.beginPath();c.rect(x-hw-1,z-hh-1,2*hw+2,2*hh+2);
        const lon=2*u/78000,lat=2*u/111000;
        c.moveTo(...channel.world(29.52+lon,45.018+lat));
        c.lineTo(...channel.world(29.995-lon,45.018+lat));
        c.lineTo(...channel.world(29.995-lon,45.228-lat));
        c.lineTo(...channel.world(29.52+lon,45.228-lat));c.closePath();c.clip('evenodd');
        c.fillStyle='#92cde1';c.fill(sea.path,'evenodd');
        c.restore();
      }
    }
    const near=channel.tiles(x,z,hypot(hw,hh)+5*u),shapes=[],wet=new Path2D();
    for(const tile of near){
      const [a,b,d,e]=tile.bounds;
      if(d<x-hw-4*u||a>x+hw+4*u||e<z-hh-4*u||b>z+hh+4*u)continue;
      const item=shore(tile);shapes.push(item);
      for(const path of item.water)wet.addPath(path);
    }
    c.fillStyle='#92cde1';c.fill(wet,'evenodd');
    for(const {banks} of shapes){
      stroke(c,banks,'#b4dce4',min(14,3.8*u));
      stroke(c,banks,'#578da2',min(4.5,.87*u));
    }
  }
  if(k>=.004&&k<.019)stroke(c,reach,'#3f87a4',1.45*u);
  if(k>=.019){
    const line=mini?1.18:1.04;
    stroke(c,reach,'rgba(239,254,252,.86)',line*u,[5*u,5*u]);
  }
}

function infrastructure(c,x0,z0,x1,z1,k,mini){
  if(k<.009)return;
  const u=1/k;
  for(const q of route().obstacles){
    if(!intersects(q,x0,z0,x1,z1))continue;
    const {feature,type}=q,{kind,line}=feature;
    if(!line?.length)continue;
    const path=new Path2D();
    path.moveTo(...line[0]);
    for(let j=1;j<line.length;j++)path.lineTo(...line[j]);
    if(type==='gate'){
      // A lock line follows the navigable approach, a weir crosses it.
      if(channel.locks.includes(feature)){
        stroke(c,path,'rgba(255,251,222,.95)',3.2*u);
        stroke(c,path,'#126e65',1.8*u,[5*u,3*u]);
      }else{
        stroke(c,path,'#785445',max(3*u,6));
        stroke(c,path,'#ebdfce',max(1.6*u,3),[3*u,2*u]);
      }
    }else if(kind==='ferry'){
      stroke(c,path,'#475e61',1.6*u,[4*u,3*u]);
    }else if(feature.work||kind==='work'||kind==='construction'){
      stroke(c,path,'#b4743e',max(2.4*u,4),[6*u,4*u]);
    }else if(kind==='rail'||kind==='railway'){
      tracks(c,path,k,true);
    }else{
      const width=max((mini?4.1:3.65)*u,7.6);
      stroke(c,path,'#576862',width+2*u);
      stroke(c,path,'#fff0c1',width);
    }
    if(k>.3)for(const {x,z,r,half,dx,dz,estimated} of feature.piers||[]){
      const deck=new Path2D();
      deck.moveTo(x-dx*half,z-dz*half);
      deck.lineTo(x+dx*half,z+dz*half);
      stroke(c,deck,estimated?'#927f6c':'#6d635b',max(2*r,1.55*u));
    }
    if(k>.06&&kind==='lock')for(const gate of feature.gates||[]){
      if(gate.line?.length){
        const door=new Path2D();
        door.moveTo(...gate.line[0]);
        for(let j=1;j<gate.line.length;j++)door.lineTo(...gate.line[j]);
        stroke(c,door,'#705a42',max(1.7*u,1.1));
      }else dot(c,gate.x,gate.z,2.4*u,'#806140',paper,u);
    }
  }
}

// Geographic graticule in the shared projection. Local detail retains an
// equally spaced metric grid suitable for measuring short river crossings.
function graticule(c,x0,z0,x1,z1,k){
  const u=1/k,grid=new Path2D();
  if(k>=.023){
    const step=nice(175*u);
    for(let a=Math.ceil(x0/step)*step;a<x1;a+=step){grid.moveTo(a,z0);grid.lineTo(a,z1)}
    for(let b=Math.ceil(z0/step)*step;b<z1;b+=step){grid.moveTo(x0,b);grid.lineTo(x1,b)}
  }else{
    const corners=[[x0,z0],[x0,z1],[x1,z0],[x1,z1]].map(([x,z])=>channel.geo(x,z));
    const dx=nice(212*u/78000),dy=nice(195*u/111000);
    const west=min(...corners.map(a=>a[0]))-dx,east=max(...corners.map(a=>a[0]))+dx;
    const north=min(...corners.map(a=>a[1]))-dy,south=max(...corners.map(a=>a[1]))+dy;
    const point=(i,lon,lat)=>{
      const [x,z]=channel.world(lon,lat);
      if(finite(x)&&finite(z))i?grid.lineTo(x,z):grid.moveTo(x,z);
    };
    for(let a=Math.ceil(west/dx)*dx;a<east;a+=dx)
      for(let j=0;j<=16;j++)point(j,a,north+(south-north)*j/16);
    for(let b=Math.ceil(north/dy)*dy;b<south;b+=dy)
      for(let j=0;j<=16;j++)point(j,west+(east-west)*j/16,b);
  }
  stroke(c,grid,'rgba(39,87,81,.13)',.64*u);
}

function paint(c,x,z,w,h,k,mini) {
  const hw=w/(2*k),hh=h/(2*k),u=1/k;
  const x0=x-hw,x1=x+hw,z0=z-hh,z1=z+hh;
  const nearTown=k>=.023&&x0<5200&&x1>-4200&&z0<8800&&z1>-5200;
  const valley=k>=.013&&x0<23500&&x1>-5400&&z0<45000&&z1>-6400;
  if(valley)atlas??=makeAtlas();
  const visible=valley?atlas.blocks.filter(p=>intersects(p,x0-18,z0-18,x1+18,z1+18)):[];
  c.fillStyle=k<.013?'#eeeee1':'#e7e8d8';c.fillRect(0,0,w,h);
  c.save();
  c.translate(w*.5,h*.5);c.scale(k,k);c.translate(-x,-z);
  c.lineCap=c.lineJoin='round';
  if(!mini)regions(c,k);
  bankCover(c,x0,z0,x1,z1,k);
  if(nearTown){c.fillStyle='#efeedf';c.fill(atlas.boundary,'evenodd')}
  const swatches=['#bbd4aa','#ccdbb7','#d6e0bf','#e8e4cb','#d0e0bb','#bedad2','#d8dfb2'];
  for(const p of visible){
    p.cover.forEach((v,i)=>{c.fillStyle=swatches[i];c.fill(v,'evenodd')});
    if(p.levees){
      stroke(c,p.levees,'#9baf8a',max(2*u,7));
      stroke(c,p.levees,'#e7dfb3',max(u,3));
    }
  }
  if(nearTown){
    forest(c,visible,k);
    if(!mini)stroke(c,atlas.boundary,'#ad94a4',1.2*u,[8*u,4*u,2*u,4*u]);
    for(const water of atlas.waters){
      c.fillStyle='#92cde1';c.fill(water,'evenodd');
      stroke(c,water,'#589bb4',.84*u);
    }
  }
  if(!mini)graticule(c,x0,z0,x1,z1,k);
  riverLayer(c,x,z,w,h,k,mini);
  if(k>=.085)for(const p of visible){
    p.houses.forEach((path,j)=>{
      c.fillStyle=buildings[j];c.fill(path,'evenodd');
      if(k>.51)stroke(c,path,j===2?'#a09e9c':'#a49d90',.7*u);
    });
  }
  if(k>=.024){
    const combined=[];
    for(const p of visible){
      p.roads.forEach((path,j)=>{(combined[j]??=new Path2D()).addPath(path)});
      if(p.groynes)stroke(c,p.groynes,'#7f8674',max(1.7*u,3.8));
      if(p.piers)stroke(c,p.piers,'#735d44',max(2.2*u,3.2));
    }
    roads(c,combined,k,mini);
  }
  infrastructure(c,x0,z0,x1,z1,k,mini);
  if(!mini&&nearTown&&k>1.8){
    c.lineCap='butt';
    stroke(c,atlas.zebra??=crossingMarks(),'#ada28d',.56);
  }
  c.restore();
}

// Keep a margin around the visible area. Motion within it is an image copy,
// and the moving arrow never invalidates the static buildings or streets.
function backdrop(ctx,cache,x,z,w,h,k,dpr,mini) {
  const pad=mini?76:round(min(115,w*.14));
  const dw=w+pad*2,dh=h+pad*2;
  if(cache.k!==k||cache.dw!==dw||cache.dh!==dh||cache.dpr!==dpr||
      abs(cache.x-x)*k>pad-2||abs(cache.z-z)*k>pad-2) {
    const off=cache.canvas??=sheet(1,1);
    const pw=round(dpr*dw),ph=round(dpr*dh);
    if(off.width!==pw)off.width=pw;
    if(off.height!==ph)off.height=ph;
    const c=off.getContext('2d',{alpha:false});
    c.setTransform(pw/dw,0,0,ph/dh,0,0);
    paint(c,x,z,dw,dh,k,mini);
    Object.assign(cache,{x,z,k,dw,dh,dpr});
  }
  ctx.drawImage(cache.canvas,(cache.x-x)*k-pad,(cache.z-z)*k-pad,dw,dh);
}

function dot(c,x,y,r,fill,border,weight=1) {
  c.beginPath();c.arc(x,y,r,0,tau);
  c.fillStyle=fill;c.fill();
  if(border){c.strokeStyle=border;c.lineWidth=weight;c.stroke()}
}
function shape(c,points,fill,border,width=1) {
  c.beginPath();
  for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  c.closePath();
  c.fillStyle=fill;c.fill();
  if(border){c.strokeStyle=border;c.lineWidth=width;c.stroke()}
}
function lettering(c,text,x,y,color,halo=paper,width=3,angle=0) {
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  if(width){
    c.strokeStyle=halo;c.lineWidth=width;c.strokeText(text,0,0);
  }
  c.fillStyle=color;c.fillText(text,0,0);
  c.restore();
}

function arrow(c,x,y,yaw,size) {
  c.save();
  c.translate(x,y);c.rotate(yaw||0);c.scale(size,size);
  const pts=[0,-14,9,10,0,6,-9,10];
  shape(c,pts,'#e96518','#fffdf7',4.4);
  shape(c,pts,'#f47721','#83320d',1.25);
  shape(c,[0,-11,0,5,-7,8],'#ff9b3b');
  c.restore();
}
function pin(c,x,y,size) {
  c.save();
  c.translate(x,y);c.scale(size,size);
  c.beginPath();c.moveTo(0,0);
  c.bezierCurveTo(-3,-6,-9,-11,-9,-15);
  c.arc(0,-15,9,PI,tau);c.bezierCurveTo(9,-11,3,-6,0,0);
  c.fillStyle=destination;c.fill();
  c.strokeStyle='#fffef5';c.lineWidth=1.6;c.stroke();
  dot(c,0,-15,3.8,'#fffef5');
  c.restore();
}
function marker(c,p,x,y,visited,mini) {
  const r=p.stamp?(mini?3.7:5.2):(mini?2.45:3.55);
  const fill=visited?'#36845d':p.stamp?'#f4b545':'#55767d';
  const rim=visited?'#175139':p.stamp?'#896223':'#334f55';
  dot(c,x,y,r+1.55,'#fffef5');
  dot(c,x,y,r,fill,rim,1);
  if(visited&&!mini){
    c.beginPath();
    c.moveTo(x-2.6,y-.05);c.lineTo(x-.55,y+1.96);c.lineTo(x+2.56,y-1.96);
    c.strokeStyle='#fff';c.lineWidth=1.55;c.stroke();
  }
}
function compass(c,x,y,mini,angle=0) {
  c.save();
  c.translate(x,y);
  if(!mini) {
    c.rotate(angle);
    dot(c,0,0,21,'rgba(255,254,246,.90)','#979c8e',.9);
    shape(c,[-5,9,0,-8,5,9,0,5],'#fdfaf0',ink,1.05);
    shape(c,[0,5,0,-8,-5,9],ink);
    c.font='700 11px Arial, sans-serif';
    lettering(c,'S',0,-13,ink,paper,0);
  }else{
    c.font='700 11px Arial, sans-serif';
    lettering(c,'S',0,0,ink,paper,3.5);
  }
  c.restore();
}
function marginalia(c,w,h,k,x,z) {
  const left=14,y=h-15,dist=nice(min(118,w*.29)/k);
  const span=dist*k,legend=dist>=1000?(dist/1000).toLocaleString('sk-SK')+' km':dist+' m';
  c.font='bold 11px Arial, sans-serif';
  c.textAlign='left';
  lettering(c,legend,left,y-8,ink,paper,3);
  c.fillStyle=paper;c.fillRect(left-1,y-1,span+2,7);
  c.fillStyle=ink;c.fillRect(left,y,span*.5,4.5);
  c.lineWidth=1;c.strokeStyle=ink;c.strokeRect(left,y,span,4.5);
  c.textAlign='right';
  const nearTown=k>=.023&&abs(x)<w/(2*k)+5200&&abs(z)<h/(2*k)+8800;
  const source=k<.017||k<.09&&x+w/(2*k)>channel.bounds[2]-35000?'Natural Earth':
    nearTown?'GKÚ Bratislava, NLC':'';
  const notice='© OpenStreetMap contributors';
  c.font='10px Arial, sans-serif';
  if(w>410||!source)lettering(c,notice+(source?' · '+source:''),w-11,h-13,'#364746',paper,3);
  else{
    lettering(c,notice,w-9,h-22,'#364746',paper,3);
    lettering(c,source,w-9,h-10,'#364746',paper,3);
  }
  c.textAlign='center';
  compass(c,w-36,36,false,northAngle(x,z));
}

const rect=(x,y,r)=>({l:x-r,t:y-r,r:x+r,b:y+r});
function lockIcon(c,x,y,mini){
  c.save();c.translate(x,y);
  if(mini)c.scale(.75,.75);
  c.fillStyle='#fbfbf2';c.fillRect(-7,-6,14,12);
  c.fillStyle='#176e61';c.fillRect(-6,-5,12,10);
  c.strokeStyle='#fffef5';c.lineWidth=1.35;
  c.beginPath();
  for(const d of [-3,1]){c.moveTo(d,-3);c.lineTo(d+2,0);c.lineTo(d,3)}
  c.stroke();c.restore();
}

function routeLabels(c,chart,fit,seen,player) {
  const {w,h,k,x,z}=chart;
  const {towns,obstacles,spans,stations}=route();
  const screen=p=>project(p,x,z,k,w/2,h/2);
  const visible=p=>p.x>3&&p.x<w-3&&p.y>4&&p.y<h-4;
  const coarse=k<.008;
  const avoid=[];
  if(k<.021){
    const step=5/k;
    const minX=x-w/(2*k),minZ=z-h/(2*k),maxX=minX+w/k,maxZ=minZ+h/k;
    for(const q of spans){
      if(!intersects(q,minX,minZ,maxX,maxZ))continue;
      for(let d=Math.ceil(stations[q.start]/step)*step;d<=stations[q.end];d+=step){
        const p=screen(channel.at(d));
        if(visible(p))avoid.push(p);
      }
    }
  }
  const across=(u,v,width,size)=>avoid.some(p=>abs(u-p.x)<width*.5+3&&abs(v-p.y)<size*.5+3);
  function label(feature,title,p,size,color,weight,space=9){
    if(!title||seen.has(title))return false;
    c.font=weight+' '+size+'px '+textFace;
    const width=c.measureText(title).width,d=space+width*.5;
    const step=size*.5+space;
    const offsets=[[d,0],[-d,0],[0,-step],[0,step],[-d,-step],[d,step],
      [d,-step],[-d,step],[0,-step*1.65],[0,step*1.65]];
    for(let i=0;i<(coarse?2:1);i++)for(const [dx,dy] of offsets){
      if(!i&&across(p.x+dx,p.y+dy,width,size))continue;
      const box=fit(p.x+dx,p.y+dy,width,size);
      if(!box)continue;
      lettering(c,title,p.x+dx,p.y+dy,color,paper,3.8);
      chart.hits.push({...box,feature});
      seen.add(title);return true;
    }
    return false;
  }
  function symbol(p,feature,r){
    chart.hits.push({...rect(p.x,p.y,r),feature});
  }
  // Give endpoints and transit cities precedence over small settlements
  // and do not duplicate labels already written in the town's street map.
  for(const {feature,rank} of towns){
    if(rank<3&&k<.0016||rank<2&&k<.004||rank<1&&k<.016)continue;
    if(min(w,h)<370&&k<.001&&rank<4)continue;
    if(k>=.045&&['Šaľa','Veča','Hetmín'].includes(feature.name))continue;
    const p=screen(feature);
    if(!visible(p)||seen.has(feature.name))continue;
    const close=hypot(p.x-player.x,p.y-player.y)<16;
    const size=rank>=5?15:rank>=4?14:rank>=2?13:12;
    const text=feature.name;
    const ok=label(feature,text,p,size,rank>2?'#233c3c':'#49564e',
      rank>2?700:rank>0?600:500,close?18:8);
    if(!ok||close)continue;
    dot(c,p.x,p.y,rank>2?3.5:2.55,rank>=5?'#133e51':'#536b64',paper,1.5);
    symbol(p,feature,6);
  }
  const onsite=[];
  for(const {type,feature} of obstacles){
    const gate=type==='gate';
    const iron=feature.name?.startsWith('Železné vráta');
    if(gate?k<.0011&&!(iron&&w>=700):k<.033)continue;
    if((feature.id==='sala'||feature.id==='sala-rail')&&k>=.045&&
      chart.places.some(p=>p.id===(feature.id==='sala'?'most':'zeleznica')))continue;
    if(feature.kind==='dam'&&iron)continue;
    const p=screen(feature);
    if(!visible(p))continue;
    const close=hypot(player.x-p.x,player.y-p.y)<17;
    if(gate&&onsite.some(a=>hypot(a.x-p.x,a.y-p.y)<24))continue;
    if(!close&&gate){lockIcon(c,p.x,p.y,false);onsite.push(p)}
    if(!close)symbol(p,feature,8);
    if(k>.008||iron){
      const title=iron&&k<.002?'Železné vráta':feature.name;
      label(feature,title,p,gate?12.5:11.5,gate?'#155f54':'#494c48',600,close?17:11);
    }
  }
  if(k<.009){
    for(const [name,lon,lat,sea] of nations){
      const [a,b]=channel.world(lon,lat);
      const p=screen({x:a,z:b});
      if(!visible(p))continue;
      const size=clamp(9+1400*k,10.5,14),title=[...name].join(' ');
      c.font=sea?'italic 600 '+(size+1)+'px Georgia, serif':'600 '+size+'px '+textFace;
      const width=c.measureText(title).width;
      for(const [dx,dy] of [[0,0],[0,-18],[0,18],[-13,0],[13,0]]){
        if(across(p.x+dx,p.y+dy,width,size)||!fit(p.x+dx,p.y+dy,width,size+2))continue;
        lettering(c,title,p.x+dx,p.y+dy,sea?'#387388':'#777865',sea?'#c3e1e6':paper,1.5);
        break;
      }
    }
  }
  const x0=x-w/(2*k),x1=x+w/(2*k),z0=z-h/(2*k),z1=z+h/(2*k);
  if(k>=.003&&x1>channel.bounds[2]){
    // The projected course ends between the protective piers at Sulina.
    // Label the open water to the east independently of the river course.
    const tip=channel.center.at(-1),q=screen({x:tip[0],z:tip[1]});
    const title='Č i e r n e   m o r e';
    c.font='italic 600 14px Georgia, serif';
    const width=c.measureText(title).width,px=max(w/2,q.x+width*.5+22);
    const py=clamp(q.y,34,h-54);
    if(abs(z-tip[1])<h/(2*k)+10500&&fit(px,py,width,18))
      lettering(c,title,px,py,'#245d79','#bae1eb',2.4);
  }
  const spacing=190/k,drawn=[];
  c.font='italic 600 '+(coarse?14:k>.22?16:14)+'px Georgia, serif';
  // Sample by station within the visible reaches only. A 150 m close-up
  // should take the same amount of work near Sulina as near Šaľa.
  let previous=-Infinity;
  for(const span of spans){
    if(!intersects(span,x0,z0,x1,z1))continue;
    const start=stations[span.start],end=stations[span.end];
    for(let n=(Math.ceil(start/spacing-.5)+.5)*spacing;n<=end;n+=spacing){
      if(n<=previous)continue;
      previous=n;
      const q=channel.at(n),p=screen(q);
      if(!visible(p))continue;
      const name=n<=channel.join?'Váh':'Dunaj';
      if(drawn.some(a=>a.name===name&&hypot(a.x-p.x,a.y-p.y)<310))continue;
      const a=channel.at(max(0,n-26/k)),b=channel.at(min(channel.length,n+26/k));
      const ux=b.x-a.x,uz=b.z-a.z;
      const angle=atan2(uz,ux)+(ux<0?(uz<0?PI:-PI):0);
      const title=[...name].join(' ');
      const width=c.measureText(title).width;
      const sides=coarse?[-17,17]:[0,-17,17];
      for(const d of sides){
        const sx=p.x-sin(angle)*d,sy=p.y+cos(angle)*d;
        if(!fit(sx,sy,width,17,angle))continue;
        lettering(c,title,sx,sy,'#245d79',d===0?'#bae1eb':paper,2.4,angle);
        drawn.push({x:p.x,y:p.y,name});break;
      }
    }
  }
}

function labels(c,chart,items,player,goal) {
  const {w,h,k,x,z}=chart;
  const blocked=[{l:w-63,t:0,r:w,b:62},{l:0,t:h-41,r:145,b:h},
    {l:w-(w>410?266:156),t:h-(w>410?25:38),r:w,b:h}];
  blocked.push(rect(player.x,player.y,13));
  if(goal)blocked.push({l:goal.x-11,t:goal.y-26,r:goal.x+11,b:goal.y+4});
  for(const a of items)blocked.push(rect(a.x,a.y,a.place.stamp?6.6:5));
  function fit(cx,cy,width,height,angle=0) {
    const u=abs(cos(angle)),v=abs(sin(angle));
    const a=(width*u+height*v)*.5+3,b=(height*u+width*v)*.5+2;
    const l=cx-a,r=cx+a,t=cy-b,bottom=cy+b;
    if(l<6||t<6||r>w-6||bottom>h-6||blocked.some(q=>q.r>l&&q.l<r&&q.t<bottom&&q.b>t))return;
    const box={l,r,t,b:bottom};
    blocked.push(box);
    return box;
  }
  const seen=new Set();
  function placeLabel(a) {
    const p=a.place,title=p.name.replace(/^Veča · /,'');
    c.font=p.stamp?'bold 12px Arial, sans-serif':'500 12px '+textFace;
    const width=c.measureText(title).width;
    const focused=(goal&&hypot(goal.x-a.x,goal.y-a.y)<9)||hypot(player.x-a.x,player.y-a.y)<15;
    const d=width/2+(focused?18:10);
    for(const [dx,dy] of [[d,0],[-d,0],[0,-16],[0,16],[d,-12],[-d,-12],[d,12],[-d,12],[0,-25],[0,25]]){
      const box=fit(a.x+dx,a.y+dy,width,13);
      if(!box)continue;
      lettering(c,title,a.x+dx,a.y+dy,ink,'#fcfbf2',3.3);
      chart.hits.push({...box,place:p});
      seen.add(title);
      break;
    }
  }
  const selected=goal&&items.find(a=>hypot(a.x-goal.x,a.y-goal.y)<2);
  if(selected)placeLabel(selected);
  if(k>.125)for(const a of items)if(a.place.stamp&&a!==selected)placeLabel(a);
  if(k>=.045&&k<.55){
    for(const [name,px,pz] of townLabels) {
      const sx=(px-x)*k+w*.5,sy=(pz-z)*k+h*.5;
      const title=[...name].join(' ');
      const size=name==='ŠAĽA'?18:15;
      c.font='700 '+size+'px Arial, sans-serif';
      for(const [dx,dy] of [[0,0],[0,-19],[0,19],[0,-37],[0,37],[-44,0],[44,0]]){
        if(!fit(sx+dx,sy+dy,c.measureText(title).width,size+2))continue;
        lettering(c,title,sx+dx,sy+dy,'#2f403d',paper,4);
        break;
      }
    }
  }
  for(const a of items){
    if(a===selected)continue;
    if(a.place.stamp?k<=.125:k>.22)placeLabel(a);
  }
  routeLabels(c,chart,fit,seen,player);
  if(!atlas||k<.13||x+w/(2*k)< -5400||x-w/(2*k)>23500||z+h/(2*k)< -6400||z-h/(2*k)>45000)return;
  if(k>.92)for(const p of atlas.stops){
    const sx=(p.x-x)*k+w*.5,sy=(p.z-z)*k+h*.5;
    if(!fit(sx,sy,12,12))continue;
    c.fillStyle='#387092';c.fillRect(sx-6,sy-6,12,12);
    c.fillStyle='white';c.fillRect(sx-4,sy-4,8,7);
    c.fillRect(sx-3,sy+2,1.5,2.5);c.fillRect(sx+1.5,sy+2,1.5,2.5);
    c.fillStyle='#387092';c.fillRect(sx-3,sy-2.8,6,2.8);
    c.fillRect(sx-3,sy+1,1.4,1);c.fillRect(sx+1.6,sy+1,1.4,1);
  }
  for(const p of atlas.names) {
    const primary=p.type<=2;
    if((!primary&&k<.42)||k<.135||seen.has(p.name))continue;
    const sx=(p.x-x)*k+w*.5,sy=(p.z-z)*k+h*.5;
    if(sx<10||sx>w-10||sy<9||sy>h-9)continue;
    if(!primary&&p.length*k<25)continue;
    const size=primary?(k>.42?13:11.5):(k>.74?12:11);
    c.font='500 '+size+'px '+textFace;
    if(!fit(sx,sy,c.measureText(p.name).width+7,size+3,p.angle))continue;
    lettering(c,p.name,sx,sy,primary?'#453a2c':'#41423e','#fffdf3',3,p.angle);
    seen.add(p.name);
  }
}

function setup(canvas,mini) {
  const w=canvas.clientWidth||(mini?160:800),h=canvas.clientHeight||(mini?160:550);
  const dpr=min(window.devicePixelRatio||1,3,2400/max(w,h));
  const pw=round(dpr*w),ph=round(dpr*h);
  const changed=canvas.width!==pw||canvas.height!==ph;
  if(changed){
    canvas.width=pw;canvas.height=ph;
    // A standalone canvas without a CSS size must not grow with each call.
    if(canvas.clientWidth===pw&&pw!==w)canvas.style.width=w+'px';
    if(canvas.clientHeight===ph&&ph!==h)canvas.style.height=h+'px';
  }
  const c=canvas.getContext('2d');
  c.setTransform(pw/w,0,0,ph/h,0,0);
  c.textAlign='center';c.textBaseline='middle';
  c.lineCap=c.lineJoin='round';
  return {c,w,h,dpr,changed};
}
function valid(p){return p&&finite(p.x)&&finite(p.z)}
function project(p,x,z,k,cx,cy) {
  return {x:(p.x-x)*k+cx,y:(p.z-z)*k+cy};
}

function edgePosition(c,player,w,h){
  const dx=player.x-w/2,dy=player.y-h/2;
  const scale=min((w/2-26)/abs(dx||.001),(h/2-49)/abs(dy||.001));
  c.save();
  c.translate(w/2+dx*scale,h/2+dy*scale);
  c.rotate(atan2(dx,-dy));
  shape(c,[0,-11,8,7,0,3,-8,7],'#f47721',paper,3);
  c.restore();
}

export class Chart {
  constructor(places=[]) {
    this.places=places;
    this.w=800;
    this.h=550;
    this.x=0;this.z=0;
    this.metres=0;
    this.hits=[];
    this.fitted=false;this.following=false;
    this.overview={};this.local={};
  }
  get k(){return this.w/(this.metres||4000)}
  routeWidth(){
    const {x0,x1,z0,z1}=route().bounds;
    return max(12000,(x1-x0)*this.w/max(this.w*.6,this.w-104),
      (z1-z0)*this.w/max(this.h*.6,this.h-116));
  }
  setView(x,z,metresWide){
    if(!finite(x)||!finite(z)||!finite(metresWide))return;
    if(this.x===x&&this.z===z&&this.metres===metresWide&&this.metres>0)return;
    const {x0,x1,z0,z1}=route().bounds;
    this.x=clamp(x,x0-8500,x1+8500);
    this.z=clamp(z,z0-8500,z1+8500);
    this.metres=clamp(metresWide,72,this.routeWidth()*1.45);
    this.hits.length=0;
    this.last=null;
  }
  center(x,z,metresWide=this.metres||4000) {
    if(!finite(x)||!finite(z)||!finite(metresWide))return;
    this.following=false;this.fitted=false;
    this.setView(x,z,metresWide);
  }
  fitRoute() {
    this.fitted=true;this.following=false;
    const {x0,x1,z0,z1}=route().bounds;
    this.setView((x0+x1)/2,(z0+z1)/2,this.routeWidth());
  }
  follow(metresWide=1800) {
    this.following=true;this.fitted=false;
    const p=this.player||this;
    this.setView(p.x,p.z,metresWide);
  }
  move(dx,dy) {
    if(dx||dy)this.center(this.x-dx/this.k,this.z-dy/this.k);
  }
  zoom(factor,px,py) {
    if(!finite(factor)||factor<=0||factor===1)return;
    const k=this.k;
    const width=(this.metres||4000)/factor;
    if(!finite(px)||!finite(py)){
      if(this.following||this.fitted&&factor>1){this.follow(width);return}
      px=this.w*.5;py=this.h*.5;
    }
    this.center(this.x,this.z,width);
    const shift=1/k-1/this.k;
    this.center(this.x+(px-this.w*.5)*shift,this.z+(py-this.h*.5)*shift);
  }
  point(px,py) {
    const x=this.x+(px-this.w*.5)/this.k,z=this.z+(py-this.h*.5)/this.k;
    let place=null,nearest=13;
    if(this.k>=.045)for(const p of this.places){
      const d=hypot(p.x-x,p.z-z)*this.k;
      if(d<nearest){place=p;nearest=d}
    }
    const hit=this.hits.find(a=>px>=a.l&&px<=a.r&&py>=a.t&&py<=a.b);
    if(nearest>7&&hit?.place&&this.places.includes(hit.place))place=hit.place;
    const feature=place?null:hit?.feature;
    // A town mark can be kilometres inland. Its label points to the
    // corresponding station on the water, not to the buildings in town.
    if(feature&&finite(feature.s)){
      const p=channel.at(feature.s);
      return {x:p.x,z:p.z,place:null,feature};
    }
    if(!place&&this.k<.022){
      const p=channel.nearest(x,z);
      if(p.dist*this.k<12)return {x:p.x,z:p.z,place:null};
    }
    return {x,z,place};
  }

  big(canvas,town,t=0) {
    const {c,w,h,dpr,changed}=setup(canvas,false);
    this.w=w;this.h=h;
    this.player={x:town.x,z:town.z};
    if(this.fitted)this.fitRoute();
    else if(this.following)this.setView(town.x,town.z,this.metres);
    else if(!this.metres&&hypot(town.x,town.z)>10500)this.follow();
    else if(!this.metres) {
      // Fit the points of interest plus the current position if the caller
      // hasn't selected a specific street or viewport.
      const fit=[town,...this.places.filter(p=>p.stamp)];
      const xs=fit.map(p=>p.x),zs=fit.map(p=>p.z);
      const west=min(...xs),east=max(...xs),north=min(...zs),south=max(...zs);
      this.center((west+east)/2,(north+south)/2,
        max(2300,(east-west)*1.32,(south-north)*1.31*w/h));
    }
    const {x,z,k,places}=this,visited=town.visited||[];
    const key=[w,h,dpr,x,z,k,town.x,town.z,town.yaw,town.target?.x,town.target?.z,
      visited.join(','),places.map(p=>p.id).join(','),document.fonts?.status].join('|');
    if(!changed&&this.last===key&&this.canvas===canvas)return;
    this.hits.length=0;
    backdrop(c,this.overview,x,z,w,h,k,dpr,false);
    const screen=p=>project(p,x,z,k,w/2,h/2);
    const player=screen(town),goal=valid(town.target)?screen(town.target):null;
    const pins=k<.045?[]:places.map(place=>({place,...screen(place)})).filter(a=>a.x>-9&&a.x<w+9&&a.y>-9&&a.y<h+9);
    if(goal){
      const hit=pins.find(a=>hypot(a.x-goal.x,a.y-goal.y)<1);
      if(hit)this.hits.push({...rect(goal.x,goal.y-15,10),place:hit.place});
    }
    labels(c,this,pins,player,goal);
    for(const stamp of [false,true])for(const a of pins)if(!!a.place.stamp===stamp)
      marker(c,a.place,a.x,a.y,visited.includes(a.place.id),false);
    if(goal&&goal.x> -14&&goal.x<w+14&&goal.y>0&&goal.y<h+28)pin(c,goal.x,goal.y,1);
    if(player.x>=0&&player.y>=0&&player.x<=w&&player.y<=h)arrow(c,player.x,player.y,town.yaw,1.08);
    else edgePosition(c,player,w,h);
    marginalia(c,w,h,k,x,z);
    this.last=key;this.canvas=canvas;
  }

  mini(canvas,town,t=0) {
    const {c,w,h,dpr}=setup(canvas,true);
    const {x,z,mode}=town,cx=w/2,cy=h/2,r=min(cx,cy)-2;
    if(r<=2)return;
    if(mode==='boat'&&(!this.scaleAt||hypot(this.scaleAt.x-x,this.scaleAt.z-z)>70)){
      const p=channel.nearest(x,z),span=p.left+p.right;
      this.scaleAt={x,z,metres:span>1350?3500:span>850?2400:span>570?1700:span>280?1180:655};
    }
    const metres=mode==='walk'?235:mode==='boat'?this.scaleAt.metres:mode==='fly'?
      (town.y>550?2900:town.y>190?1550:830):495;
    const k=r*2/metres,scale=clamp(r/77,.74,1.24);
    c.clearRect(0,0,w,h);
    c.save();
    c.beginPath();c.arc(cx,cy,r,0,tau);c.clip();
    backdrop(c,this.local,x,z,w,h,k,dpr,true);
    for(const p of this.places) {
      const px=(p.x-x)*k,py=(p.z-z)*k,d=hypot(px,py);
      if(d>r-4||d<12*scale)continue;
      marker(c,p,cx+px,cy+py,town.visited?.includes(p.id),true);
    }
    for(const gate of channel.locks){
      const a=(gate.x-x)*k,b=(gate.z-z)*k,d=hypot(a,b);
      if(d<r-9&&d>15*scale)lockIcon(c,cx+a,cy+b,true);
    }
    const dueNorth=valid(town.target)&&abs(town.target.x-x)*k<13&&(z-town.target.z)*k>r-35;
    if(!this.north||hypot(this.north.x-x,this.north.z-z)>300)this.north={x,z,a:northAngle(x,z)};
    const direction=this.north.a+(dueNorth?.25:0);
    compass(c,cx+(r-11)*sin(direction),cy-(r-11)*cos(direction),true);
    if(valid(town.target)){
      const dx=(town.target.x-x)*k,dy=(town.target.z-z)*k,d=hypot(dx,dy);
      if(d>r-13*scale) {
        c.save();c.translate(cx,cy);c.rotate(atan2(dx,-dy));
        c.translate(0,-r+10*scale);c.scale(scale,scale);
        shape(c,[0,-6,7,5,0,2,-7,5],destination,paper,1.8);
        c.restore();
      }else if(d>8*scale){
        const px=cx+dx,py=cy+dy;
        if(hypot(dx,dy-14*scale)<r-5)pin(c,px,py,.69*scale);
        else dot(c,px,py,4.7*scale,destination,paper,1.7);
      }
    }
    arrow(c,cx,cy,town.yaw,.86*scale);
    c.restore();
    c.beginPath();c.arc(cx,cy,r-1,0,tau);
    c.lineWidth=3.5;c.strokeStyle='#fffef6';c.stroke();
    c.beginPath();c.arc(cx,cy,r+.3,0,tau);
    c.lineWidth=1.5;c.strokeStyle='rgba(29,48,42,.88)';c.stroke();
  }
}
