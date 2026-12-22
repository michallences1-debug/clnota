import hullSource from '../../../model/cln-padla.obj';
import planV2 from '../assets/navrh/plan-v2.json' with {type:'json'};
import {pitchFactor,taperStart,taperEnd} from './board.js';

// Drawing axes in metres: x from the transom towards the bow, y above
// the floor datum, z to starboard. Keep this module independent of Three.
export function readParts(text=hullSource) {
  const vertices=[null],parts={};
  let list;
  for(const l of text.split('\n')){
    if(l.startsWith('v '))vertices.push(l.slice(2).trim().split(/\s+/).map(Number));
    if(l.startsWith('o '))list=parts[l.slice(2).trim()]=[];
    if(l.startsWith('f '))list.push(l.slice(2).trim().split(/\s+/).map(i=>vertices[parseInt(i,10)]));
  }
  return parts;
}

const {abs,min,max,round}=Math;
const clamp=(v,lo,hi)=>max(lo,min(hi,v));
const valid=(v,ref,lo,hi)=>Number.isFinite(v)?clamp(v,lo,hi):ref;
const mix=(a,b,t)=>a+(b-a)*t;
const order=(a,b)=>a[0]-b[0];
export const standardDimensions=Object.freeze({
  planV2:false,widthExtra:0,heightExtra:0,skin:9,ribWidth:45,ribHeight:20,ribSpace:250
});

export function dimensions(cfg={}){
  return {
    planV2:cfg.planV2===true,
    widthExtra:valid(cfg.widthExtra,0,0,.2),
    heightExtra:valid(cfg.heightExtra,0,0,.15),
    skin:valid(cfg.skin,9,4,22),
    ribWidth:valid(cfg.ribWidth,45,15,120),
    ribHeight:valid(cfg.ribHeight,20,10,90),
    ribSpace:valid(cfg.ribSpace,250,100,650)
  };
}

// Michal's plan lists [station, half-breadth, elevation] in millimetres.
// The sides are ruled between C[i] and S[i]. The two ends of each rule
// have different stations, so extending the side moves the gunwale in X too.
const metres=([x,w,h])=>[x/1000,h/1000,w/1000];
const second={bottom:planV2.C.map(metres),top:planV2.S.map(metres)};
export const motorNotch=Object.freeze({x:-.07,level:.42,half:.21});
const notch=motorNotch;
let measurements;
function reference(dims){
  if(dims?.planV2===true)return second;
  if(measurements)return measurements;
  const {trup}=readParts();
  // Only take starboard side faces, excluding the raised foredeck. The
  // upper and lower boundaries have DIFFERENT x values at the same index.
  const side=trup.filter(f=>f.length===4&&f[0][2]>0&&f[0][1]===.152);
  const low=trup.filter(f=>f.length===4&&f[0][2]>0&&f[0][1]<.152);
  const top=[...side.map(f=>f[3]),side.at(-1)[2]].sort(order);
  const bottom=[...low.map(f=>f[0]),low.at(-1)[1]].sort(order);
  const stripe=[...side.map(f=>f[0]),side.at(-1)[1]].sort(order);
  measurements={top,bottom,stripe};
  return measurements;
}

function at(path,x){
  if(x<=path[0][0])return path[0];
  let hi=path.length-1,lo=0;
  if(x>=path[hi][0])return path[hi];
  while(hi-lo>1){
    const j=(lo+hi)>>1;
    if(path[j][0]<x)lo=j; else hi=j;
  }
  const a=path[lo],b=path[hi],t=(x-a[0])/(b[0]-a[0]);
  return [x,mix(a[1],b[1],t),mix(a[2],b[2],t)];
}

// Same taper and transverse sections as FYZ.cln. It integrates on a 10 cm
// grid, while the drawing can evaluate the station at any real x.
export const halfGain=(x,dims)=>.5*dims.widthExtra*clamp((4.63-x)/1.2,0,1);
export function hullSection(x,dims=standardDimensions){
  const {bottom,top}=reference(dims),c=at(bottom,x),s=at(top,x);
  const shift=halfGain(x,dims);
  if(dims.planV2===true){
    const foot=bottom.at(-1),stem=top.at(-1);
    const u=clamp((x-foot[0])/(stem[0]-foot[0]),0,1);
    return {x,base:mix(c[1],stem[1]+dims.heightExtra,u),edge:s[1]+dims.heightExtra,
      bottom:u?mix(halfGain(foot[0],dims),stem[2],u):c[2]+shift,top:s[2]+shift};
  }
  const base=x<4.34?c[1]:.14+(x-4.34)*1.53;
  return {x,base,edge:s[1]+dims.heightExtra,
          bottom:max(.002,(x<4.34?c[2]:0)+shift),top:s[2]+shift};
}
export function hullProfile(dims=standardDimensions){
  let {top,bottom}=reference(dims);
  if(dims.planV2===true&&dims.widthExtra){
    // The width slider tapers over the original 1.2 metres. Split both
    // members of a ruling at each break, or the mesh will shave a few
    // millimetres off the selected section around x=3.43.
    const upper=[top[0]],lower=[bottom[0]];
    for(let i=1;i<top.length;i++){
      const cuts=[1];
      for(const row of [top,bottom])for(const x of [3.43,4.63]){
        const a=row[i-1][0],b=row[i][0];
        if(a<x&&x<b)cuts.push((x-a)/(b-a));
      }
      for(const t of cuts.sort((a,b)=>a-b)){
        upper.push(t===1?top[i]:along(top[i-1],top[i],t));
        lower.push(t===1?bottom[i]:along(bottom[i-1],bottom[i],t));
      }
    }
    top=upper;bottom=lower;
  }
  const rail=top.map(([x,y,w])=>[x,y+dims.heightExtra,w+halfGain(x,dims)]);
  const chine=bottom.map(([x,y,w])=>[x,y,w+halfGain(x,dims)]);
  return {rail,chine};
}
// Plan cln.html, cross section and bill of materials. The three inner laths
// and two 40 x 40 mm runners are longitudinal. All five members are laid out
// from transverse centres. Input dimensions are mm, geometry is in metres.
// The plan view in plan/cln.html draws each outer centreline from
// 3.16 m to 3.69 m at 80% of its original spacing. Use the same
// projected centreline under the plywood for the paired runners.
export function ribStations(dims=standardDimensions,x=0){
  const pitch=dims.ribSpace*.001*pitchFactor(x);
  return [-pitch,0,pitch];
}
export function timbers(dims=standardDimensions){
  const centres=ribStations(dims);
  const piece=(offset,runner)=>({
    runner,offset,half:runner?.020:dims.ribWidth*.0005,
    from:runner?0:.60,to:runner?3.60:3.70,
    base:runner?-.04:dims.skin*.001,
    height:runner?.04:dims.ribHeight*.001
  });
  return [...centres.map(y=>piece(y,false)),piece(centres[0],true),piece(centres[2],true)];
}
function fitted(piece,section){
  const {half,runner}=piece;
  const offset=piece.offset*pitchFactor(section.x);
  const left=offset-half,right=offset+half;
  const edge=section.bottom;
  // Show nominal edges in the drawing. In 3D only material with actual
  // support on the plywood is modelled. Trim a colliding outer lath too.
  const lo=clamp(!runner&&offset>0?max(half,left):left,-edge,edge);
  const hi=clamp(!runner&&offset<0?min(-half,right):right,-edge,edge);
  return {...piece,offset,x:section.x,y:section.base,left,right,lo,hi,
    over:max(0,abs(offset)+half-edge),
    overlap:runner||!offset?0:max(0,half*2-abs(offset))};
}
export function bottomMembers(section,dims=standardDimensions){
  return timbers(dims).filter(m=>section.x>=m.from&&section.x<=m.to)
    .map(m=>fitted(m,section));
}
export function timberProfiles(dims=standardDimensions){
  const xs=reference(dims).bottom.map(a=>a[0]);
  return timbers(dims).map(piece=>{
    // Every change of slope needs a ring in the mesh, including the
    // point where a wide outer lath would start to overlap the middle one.
    const knots=[...xs,taperStart,taperEnd];
    if(dims.widthExtra)knots.push(3.43);
    const pitch=abs(piece.offset),half=piece.half;
    if(!piece.runner&&pitch>2*half&&.8*pitch<2*half){
      knots.push(taperStart+(1-2*half/pitch)*(taperEnd-taperStart)/.2);
    }
    const axis=[piece.from,...knots.filter(x=>x>piece.from&&x<piece.to),piece.to];
    axis.sort((a,b)=>a-b);
    const sections=axis.filter((x,i)=>!i||x-axis[i-1]>1e-9).map(x=>hullSection(x,dims));
    const run=[];
    // On each interval the chine and both sides of the timber are linear.
    // Insert the exact roots of their signed gaps. This keeps the 3D
    // profile and the section drawing identical between sampled stations.
    const gap=(s,inner)=>{
      const d=pitch*pitchFactor(s.x);
      return s.bottom-(inner?max(d-half,piece.runner?0:half):d+half);
    };
    for(let i=0;i<sections.length;i++){
      const a=sections[i-1],b=sections[i];
      if(i&&pitch){
        const cuts=[];
        for(const inner of [false,true]){
          const ga=gap(a,inner),gb=gap(b,inner);
          if(ga*gb>=0)continue;
          const x=mix(a.x,b.x,ga/(ga-gb));
          if(x-a.x>1e-9&&b.x-x>1e-9)cuts.push(x);
        }
        for(const x of cuts.sort((u,v)=>u-v))run.push(fitted(piece,hullSection(x,dims)));
      }
      run.push(fitted(piece,b));
    }
    return run;
  });
}
// The notch is measured vertically from the datum. The 420 mm elevation
// is distinct from its 420 mm span. Preserve the original motor seat even
// if the workshop lifts the shoulders farther than the 50 mm in plan 2.
function stern(rail,chine){
  const [x,edge,top]=rail[0],[,base,bottom]=chine[0];
  const depth=edge-notch.level;
  return {x:0,base,edge,bottom,top,notch:{...notch,depth,along:Math.hypot(depth,x-notch.x)}};
}
const reflect=([x,h,w])=>[x,h,-w];
function along(a,b,t){return a.map((v,i)=>mix(v,b[i],t))}
function transom(c,s,stripe){
  const faces=[],inside=([x,h,w])=>[x+.024,h,w];
  const outer=[c,stripe,along(c,s,(notch.level-c[1])/(s[1]-c[1])),s];
  const inner=outer.map(([x,h],i)=>[
    i===3?x:notch.x*(h-c[1])/(notch.level-c[1]),h,notch.half
  ]);
  // Tile the U with convex faces. A fan triangulated across the whole
  // notched polygon would quietly fill the space reserved for the motor.
  const panel=(...face)=>faces.push(face,face.map(inside).reverse());
  const rim=(a,b)=>faces.push([a,b,inside(b),inside(a)]);
  for(let i=0;i<3;i++){
    const a=inner[i],b=inner[i+1],p=outer[i],q=outer[i+1];
    panel(a,p,q,b);
    panel(...[b,q,p,a].map(reflect));
    if(i<2)panel(reflect(a),a,b,reflect(b));
    else {
      rim(reflect(a),a);
      rim(a,b);rim(reflect(b),reflect(a));
      rim(b,q);rim(reflect(q),reflect(b));
    }
  }
  return faces;
}

function secondHull(base,dims){
  const {rail,chine}=hullProfile(dims),trup=[],drevo_tmave=[];
  const stripe=chine.map((p,i)=>along(p,rail[i],(.152-p[1])/(rail[i][1]-p[1])));
  // Give the paint line a bit-exact datum for the width and decal code.
  for(const p of stripe)p[1]=.152;
  for(const side of [-1,1]){
    const mirror=p=>side>0?p:reflect(p);
    // The 46 mm gunwale follows the measured upper edge, with one shared
    // section at each station. Mitre the inside corners at the narrow stem.
    const rails=rail.map(([x,h,w])=>{
      const a=side*max(0,w-.023),b=side*(w+.023);
      return [[x,h-.023,a],[x,h-.023,b],[x,h+.023,b],[x,h+.023,a]];
    });
    drevo_tmave.push(rails[0],rails.at(-1).slice().reverse());
    for(let i=1;i<rail.length;i++){
      const a=i-1;
      trup.push([stripe[a],stripe[i],rail[i],rail[a]].map(mirror),
        [chine[a],chine[i],stripe[i],stripe[a]].map(mirror));
      for(let j=0;j<4;j++){
        const k=(j+1)%4;
        drevo_tmave.push([rails[a][j],rails[a][k],rails[i][k],rails[i][j]]);
      }
    }
  }
  const tip=rail.at(-1),end=chine.at(-1);
  trup.push(end[2]?[end,reflect(end),reflect(tip),tip]:[end,reflect(tip),tip]);
  // The forward bulkhead is vertical at x=3700. Its lower and upper
  // corners have to be interpolated independently before fitting the deck.
  const {base:height,edge,bottom,top}=hullSection(3.7,dims);
  const low=[3.7,height,bottom],high=[3.7,edge,top];
  const preglejka=[[low,reflect(low),reflect(high),high]];
  let prev=high;
  for(const p of rail)if(p[0]>3.7){
    trup.push([prev,p,reflect(p),reflect(prev)]);
    prev=p;
  }
  return {...base,trup,drevo_tmave,preglejka,zrkadlo:transom(chine[0],rail[0],stripe[0])};
}

// Recut only the timber shell. Seats retain their elevation, the outboard
// its clamp height, the tanks their volume and all equipment its own scale.
export function adjustedHull(base,dims){
  if(dims.planV2===true)return secondHull(base,dims);
  if(!dims.widthExtra&&!dims.heightExtra)return base;
  const {rail,chine}=hullProfile(dims);
  const {stripe}=reference();
  // Keep the 152 mm paint line level even when the sides are heightened.
  // Its intersections follow the individual ruled surfaces of the OBJ.
  const line=new Map(stripe.map(([x],i)=>{
    const a=chine[i],b=rail[i],t=(.152-a[1])/(b[1]-a[1]);
    return [x,[mix(a[0],b[0],t),.152,mix(a[2],b[2],t)]];
  }));
  function point([x,y,z],sign){
    if(y===.152&&line.has(x)){
      const [u,h,w]=line.get(x);
      return [u,h,w*sign];
    }
    return [x,y+(y>.19?dims.heightExtra:0),z+sign*halfGain(x,dims)];
  }
  const shaped={...base};
  shaped.trup=base.trup.map(f=>{
    const side=Math.sign(f[0][2]);
    return f.map(p=>point(p,Math.sign(p[2])||side));
  });
  for(const name of ['zrkadlo','preglejka','drevo_tmave']){
    shaped[name]=base[name].map(f=>f.map(p=>point(p,Math.sign(p[2]))));
  }
  // With the maximum widening, the 4.34 m chine is no longer a point. Use
  // a narrow closing panel and retain both corners at the foot of the stem.
  if(dims.widthExtra){
    const end=chine.at(-1),tip=rail.at(-1);
    const mirror=([x,y,z])=>[x,y,-z];
    shaped.trup.push([end,mirror(end),mirror(tip),tip]);
  }
  return shaped;
}

const colors={
  ink:'#e1edf0',dim:'#9eb3bd',ref:'#96cde0',accent:'#ffbd71',
  guide:'#40545c',faint:'#a9c1cb27',fill:'#f7a94b22',wood:'#dd985b70'
};
const sk=(n,d=2)=>n.toFixed(d).replace('.',',');
const mm=m=>round(1000*m);
const delta=(a,b)=>a===b?String(a):a+' → '+b;

// True orthographic profiles, with a second, enlarged view for the small
// thicknesses. Magnification labels relate to the transverse section.
export function drawInspection(ctx,W,H,dims,station=1.75) {
  const c=colors;
  const wide=W>=398,pad=wide?15:11,small=wide?11:10;
  const large=wide?13:11.5;
  const split=round(W*.59)+.5;
  const bodyW=W-pad*2;
  const ref=hullProfile(),mod=hullProfile(dims);
  const v2=dims.planV2===true;
  const xmin=mod.rail[0][0],xmax=mod.rail.at(-1)[0],length=xmax-xmin;
  const high=max(.735,mod.rail.at(-1)[1]);
  const scale=min(bodyW/length,(H*.278)/high);
  const x0=(W-length*scale)/2-xmin*scale;
  const floor=29+high*scale,sep=round(floor+22)+.5;
  // At zero show the actual raked transom projected from astern. A
  // vertical cut there would be in front of the notch by 70 mm.
  const plate=v2&&station===0;
  const current=plate?stern(mod.rail,mod.chine):hullSection(station,dims);
  const original=plate?stern(ref.rail,ref.chine):hullSection(station);
  const X=x=>x0+x*scale,Y=y=>floor-y*scale;
  const point=([x,y])=>[X(x),Y(y)];
  const dark=c.guide;
  function text(str,x,y,size=small,col=c.ink,align='left',bold=500,maxWidth){
    ctx.textAlign=align;
    ctx.fillStyle=col;
    ctx.font=bold+' '+size+'px system-ui, -apple-system, "Segoe UI", sans-serif';
    if(maxWidth&&ctx.measureText(str).width>maxWidth)ctx.fillText(str,x,y,maxWidth);
    else ctx.fillText(str,x,y);
  }
  function path(points,col,width=1,fill=null,dashed=false,closed=false){
    ctx.beginPath();
    for(let i=0;i<points.length;i++){
      const p=points[i];
      if(i)ctx.lineTo(...p); else ctx.moveTo(...p);
    }
    if(closed)ctx.closePath();
    if(fill){ctx.fillStyle=fill;ctx.fill()}
    if(!col)return;
    ctx.setLineDash(dashed?[4,3]:[]);
    ctx.lineWidth=width;ctx.strokeStyle=col;ctx.stroke();
  }
  const line=(x,y,u,v,col=dark,w=1,dash=false)=>path([[x,y],[u,v]],col,w,null,dash);
  function circle(x,y,r,col){
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=col;ctx.fill()
  }
  const rect=(x,y,w,h,fill)=>{ctx.fillStyle=fill;ctx.fillRect(x,y,w,h)};
  function hatch(x,y,w,h,color,step=5){
    if(w<.1||h<.1)return;
    ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
    for(let n=-h;n<w;n+=step)line(x+n,y+h,x+n+h,y,color,.7);
    ctx.restore();
  }
  const value=(label,str,left,right,y)=>{
    text(label,left,y,small,c.dim);
    const space=right-left-ctx.measureText(label).width-5;
    text(str,right,y,large,c.ink,'right',610,space);
  };
  ctx.save();
  ctx.clearRect(0,0,W,H);
  ctx.lineCap='round';ctx.lineJoin='round';ctx.textBaseline='middle';

  // A single longitudinal datum and metre graduations for both boats.
  line(pad,13,pad+20,13,c.ref,1.35,true);
  text('Pôvodný',pad+27,13,large,c.ref,'left',560);
  const changeX=pad+(wide?107:94);
  line(changeX,13,changeX+20,13,c.accent,2);
  text(v2?'Plán 2':'Úprava',changeX+27,13,large,c.accent,'left',640);
  text(sk(length)+' m',W-pad,13,large,c.ink,'right',640);
  for(let n=0;n<=45;n++){
    const x=X(n/10),whole=n%10===0;
    line(x,floor+(whole?6:n%5===0?4:2),x,whole?26:floor,whole?c.guide:c.faint,whole?.9:.75);
    if(whole)text(n===40?'4 m':String(n/10),x,floor+13,small,c.dim,'center');
  }
  const shell=({rail,chine})=>[...rail,...chine.slice().reverse()].map(point);
  path(shell(mod),null,0,c.fill,false,true);
  if(v2||dims.heightExtra)path([...mod.rail,...ref.rail.slice().reverse()].map(point),null,0,'#ffb0533e',false,true);
  line(X(xmin),floor,X(xmax),floor,c.guide);
  for(const [a,b,y] of [[.02,.6,.309],[1.6,1.9,.259],[2.85,3.15,.259]]) {
    rect(X(a),Y(y),X(b)-X(a),Y(.05)-Y(y),'#ced5b518');
    path([[X(a),Y(.052)],[X(a),Y(y)],[X(b),Y(y)],[X(b),Y(.052)]],'#cfc7ab83',.85);
  }
  line(X(3.7),Y(.063),X(3.7),Y(hullSection(3.7,dims).edge),'#cead87a3');
  // The side view superimposes all three inner laths. Show the middle
  // one over the whole floor and the actual supported length of a skid.
  const profiles=timberProfiles(dims);
  const woodSide=(run,paint)=>{
    const rows=run.filter((p,i)=>p.hi-p.lo>1e-7||
      (i&&run[i-1].hi-run[i-1].lo>1e-7)||
      (i+1<run.length&&run[i+1].hi-run[i+1].lo>1e-7));
    if(rows.length<2)return;
    const edge=(p,up)=>[X(p.x),Y(p.y+p.base+(up?p.height:0))];
    path([...rows.map(p=>edge(p,0)),...rows.reverse().map(p=>edge(p,1))],
      paint,.67,paint,false,true);
  };
  woodSide(profiles[1],'#eeab61bd');
  woodSide(profiles[4],'#a2bfc3ad');
  path(shell(mod),c.accent,1.85,null,false,true);
  path(shell(ref),c.ref,1.12,null,true,true);
  if(v2){
    line(X(notch.x),Y(notch.level),X(.23),Y(notch.level),c.ink,1.2,true);
    circle(X(notch.x),Y(notch.level),2.2,c.ink);
  }
  const mark=X(station);
  line(mark,25,mark,floor+4,c.ink,1.2,true);
  const midY=(Y(current.edge)+Y(current.base))/2;
  for(const s of [-1,1]){
    if(station<=0&&s<0||station>=4.34&&s>0)continue;
    path([[mark+s*5,midY-3],[mark+s*8,midY],[mark+s*5,midY+3]],c.accent,1.4);
  }
  for(const h of [current.edge,current.base]){
    circle(mark,Y(h),3.7,'#162731');circle(mark,Y(h),2.42,c.accent);
  }
  line(pad,sep,W-pad,sep,dark);
  line(split,sep+10,split,H-7,dark);

  // The chosen station can be translated with a finger or the arrow keys.
  const titleY=sep+15,low=H-(wide?50:46),top=titleY+12;
  const first=(H-low)*.38+low,second=H-10;
  const drawW=split-2*pad-12;
  const frontScale=min(drawW/(v2?1.594:1.557),(low-top-10)/.744);
  const cx=pad+drawW*.5,cy=low-3;
  const cut=s=>{
    const a=frontScale*s.top,b=frontScale*s.bottom,y=cy-frontScale*(s.edge-s.base);
    return [[cx-a,y],[cx-b,cy],[cx+b,cy],[cx+a,y]];
  };
  text(plate?'Zrkadlo':'Rez',pad,titleY,large,c.ink,'left',660);
  text(sk(station)+' m',split-pad,titleY,large,c.accent,'right',620);
  const A=cut(original),B=cut(current);
  const [left,y]=B[0],right=B[3][0];
  const dimY=y-7;
  line(cx,top-1,cx,cy+3,c.guide,.85,true);
  line(left,dimY,right,dimY,c.dim,.82);
  for(const x of [left,right])line(x-2.2,dimY+2.2,x+2.2,dimY-2.2,c.dim,.82);
  const dimX=right+7;
  line(dimX,y,dimX,cy,c.dim,.82);
  for(const v of [cy,y])line(dimX-2.2,v+2.2,dimX+2.2,v-2.2,c.dim,.82);
  if(plate){
    const r=notch.half*frontScale,bottom=y+current.notch.depth*frontScale;
    path([...B,[cx+r,y],[cx+r,bottom],[cx-r,bottom],[cx-r,y]],c.accent,1.8,c.fill,false,true);
  }else path(B,c.accent,2.1,c.fill);
  line(B[1][0],cy-dims.skin*.001*frontScale,B[2][0],cy-dims.skin*.001*frontScale,c.wood,1);
  path(A,c.ref,1.25,null,true);
  const members=bottomMembers(current,dims);
  const warn='#ff8567',wood='#ffb863',runner='#accdd1';
  const over=max(0,...members.map(p=>p.over)),overlap=max(0,...members.map(p=>p.overlap));
  // True transverse section including all three laths, both runners and
  // the unsupported part of an outboard member in coral.
  const cross=x=>cx+x*frontScale;
  for(const p of members){
    const base=cy-(p.base+p.height)*frontScale,thick=max(1.3,p.height*frontScale);
    const shade=p.runner?runner:wood;
    if(p.hi>p.lo)rect(cross(p.lo),base,(p.hi-p.lo)*frontScale,thick,shade);
    for(const [a,b] of [[p.left,p.lo],[p.hi,p.right]]){
      const lo=max(p.left,a),hi=min(p.right,b);
      if(hi>lo+.00001)rect(cross(lo),base,(hi-lo)*frontScale,thick,warn);
    }
    if(p.over>1e-6&&p.offset>0){
      const x0=cross(current.bottom),x1=cross(p.right);
      line(x0,cy-13,x0,cy+4,warn,.92,true);
      line(x0,cy-11,x1,cy-11,warn,1.3);
      line(x1,cy-14,x1,cy-8,warn);
    }
  }
  for(const i of [0,3])circle(...B[i],2.42,c.accent);
  value('Šírka',delta(mm(original.top*2),mm(current.top*2))+' mm',pad,split-pad,first);
  value('Výška',delta(mm(original.edge-original.base),mm(current.edge-current.base))+' mm',pad,split-pad,second);

  // The detail is aligned to the outer starboard pair. This puts a
  // 45 × 20 lath, the plywood and the fixed 40 × 40 runner on the same axis.
  const start=split+pad,end=W-pad,mid=(start+end)/2;
  if(plate){
    const {half,depth,along,level}=current.notch;
    const zoom=min((end-start)/.66,(low-top-30)/.20),r=half*zoom;
    const a=mid-r,b=mid+r,f=top+3+depth*zoom;
    text('Výrez na motor',start,titleY,large,c.ink,'left',660,end-start);
    const outline=[[start,top+3],[a,top+3],[a,f],[b,f],[b,top+3],[end,top+3]];
    path([...outline,[end,low-4],[start,low-4]],null,0,c.fill,false,true);
    path(outline,c.accent,1.9);
    for(const x of [a,b])line(x,f+2,x,f+12,c.dim,.9);
    line(a,f+8,b,f+8,c.dim,1);
    text(mm(half*2)+' × '+mm(depth)+' mm',mid,f+17,small,c.ink,'center',620,end-start);
    value('Kóta',mm(level)+' mm',start,end,first);
    value('Po doske',mm(along)+' mm',start,end,second);
    ctx.restore();
    return {x0,scale,sep,station,section:current,members,over,overlap};
  }
  const zoom=min((end-start)/.171,(low-top-19)/.156);
  const slip=over>.0001||overlap>.0001;
  const centreOffset=abs(members[0]?.offset||0);
  const leftEdge=max(start,mid-(centreOffset+current.bottom)*zoom);
  const rightEdge=mid+(current.bottom-centreOffset)*zoom;
  const supported=clamp(rightEdge,start,end);
  const base=(top+low-16)/2+.035*zoom;
  const label=over>.0001?'Mimo dna '+mm(over)+' mm':overlap>.0001?
    'Prekrytie '+mm(overlap)+' mm':members.length?'Rozstup '+mm(centreOffset)+' mm':'Mimo výstuh';
  text('Dno',start,titleY,large,c.ink,'left',660);
  text(sk(zoom/frontScale,1)+'×',end,titleY,small,c.dim,'right',560);
  const outline=(a,b,y,h,stroke,fill,dashed=false)=>{
    if(b>a+.01)path([[a,y],[b,y],[b,y+h],[a,y+h]],stroke,1.18,fill,dashed,true);
  };
  const board=base-dims.skin*.001*zoom;
  if(supported>leftEdge){
    outline(leftEdge,supported,board,base-board,c.accent,c.fill);
    for(let i=1;i<dims.skin/3;i++)line(leftEdge,base-i*zoom*.003,supported,base-i*zoom*.003,c.wood,.78);
  }
  for(const p of members){
    if(p.offset<=0)continue;
    const shade=p.runner?runner:wood,y=base-(p.height+p.base)*zoom,h=p.height*zoom;
    const toX=x=>mid+(x-p.offset)*zoom;
    const a=toX(p.lo),b=toX(p.hi);
    if(b>a+.01){outline(a,b,y,h,shade,p.runner?'#95b3b73c':c.fill);hatch(a,y,b-a,h,shade)}
    const left=mid-p.half*zoom,right=mid+p.half*zoom;
    for(const [from,to] of [[left,min(a,right)],[max(b,left),right]]){
      if(to>from+.01){
        outline(from,to,y,h,warn,'#ff836137',true);
        hatch(from,y,to-from,h,warn);
      }
    }
  }
  if(members.length&&rightEdge<=end){
    const limit=max(start+1,rightEdge);
    line(limit,top-1,limit,low-15,over>.0001?warn:c.dim,.9,true);
  }
  const refMembers=bottomMembers(original,standardDimensions);
  const oldCentre=abs(refMembers[0]?.offset||0);
  const refEdge=clamp(mid+(original.bottom-oldCentre)*zoom,start,end);
  outline(max(start,mid-(oldCentre+original.bottom)*zoom),refEdge,base-.009*zoom,.009*zoom,c.ref,null,true);
  for(const p of refMembers){
    if(p.offset>0)outline(mid+(p.lo-p.offset)*zoom,mid+(p.hi-p.offset)*zoom,
       base-(p.height+p.base)*zoom,p.height*zoom,c.ref,null,true);
  }
  text(label,mid,low-4,small,slip?warn:c.dim,'center',slip?620:500,end-start);
  value('Lata',dims.ribWidth+' × '+dims.ribHeight+' mm',start,end,first);
  value('Doska',delta(9,dims.skin)+' mm',start,end,second);
  ctx.restore();
  return {x0,scale,sep,station,section:current,members,over,overlap};
}

// One 2D context. No WebGL renderer, requestAnimationFrame or idle redraw.
// show() starts observing after the workshop first becomes visible.
export class Inspection {
  constructor(canvas){
    this.canvas=canvas;
    this.ctx=canvas.getContext('2d');
    this.station=1.75;
    this.pick=e=>{
      if(!this.drawing)return;
      const r=canvas.getBoundingClientRect();
      if(!r.width||!r.height)return;
      const x=(e.clientX-r.left)*this.W/r.width,y=(e.clientY-r.top)*this.H/r.height;
      if(e.type==='pointerdown'){
        if(y>this.drawing.sep||y<21||e.button>0)return;
        this.drag=e.pointerId;
        canvas.setPointerCapture?.(e.pointerId);
      }
      if(e.pointerId!==this.drag)return;
      this.inspect((x-this.drawing.x0)/this.drawing.scale);
    };
    this.release=e=>{if(e.pointerId===this.drag)this.drag=null};
    this.key=e=>{
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
        e.preventDefault();
        this.inspect(this.station+(e.key==='ArrowRight'?1:-1)*(e.shiftKey?.01:.05));
      }
    };
  }
  show(config={}){
    if(!this.canvas)return;
    const canvas=this.canvas;
    if(!this.config){
      for(const type of ['pointerdown','pointermove'])canvas.addEventListener?.(type,this.pick);
      for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener?.(type,this.release);
      canvas.addEventListener?.('keydown',this.key);
      if(typeof ResizeObserver!=='undefined'){
        this.observer=new ResizeObserver(()=>this.resize());
        this.observer.observe(canvas);
      }
    }
    const next=dimensions(config);
    if(!this.config||Object.keys(next).some(k=>next[k]!==this.config[k]))this.dirty=true;
    this.config=next;
    this.resize();
  }
  inspect(x){
    if(!this.canvas||!Number.isFinite(x))return;
    const next=round(clamp(x,0,4.34)*100)/100;
    if(next===this.station)return;
    this.station=next;this.dirty=true;this.resize();
  }
  resize(){
    const c=this.canvas;
    if(!this.config||!this.ctx||!c)return;
    const rect=c.getBoundingClientRect?.()||c;
    if(!(rect.width>0&&rect.height>0))return;
    const w=round(rect.width),h=round(rect.height);
    if(w<=0||h<=0)return;
    const dpr=min(2.5,max(1,globalThis.devicePixelRatio||1));
    if(!this.dirty&&w===this.w&&h===this.h&&this.dpr===dpr)return;
    this.dirty=false;this.w=w;this.h=h;this.dpr=dpr;
    // In a bare intrinsic-size canvas changing the backing dimensions
    // also changes its layout. Leave such an element at native resolution.
    if(this.intrinsic===undefined)this.intrinsic=c.width===w&&c.height===h;
    if(this.intrinsic&&(c.width!==w||c.height!==h))this.intrinsic=false;
    const ratio=this.intrinsic?1:dpr;
    const cw=round(w*ratio),ch=round(h*ratio);
    if(c.width!==cw)c.width=cw;
    if(c.height!==ch)c.height=ch;
    const fit=min(1,w/304,h/244);
    this.W=w/fit;this.H=h/fit;
    this.ctx.setTransform(cw/this.W,0,0,ch/this.H,0,0);
    this.drawing=drawInspection(this.ctx,this.W,this.H,this.config,this.station);
    const s=this.drawing.section;
    const cut=s.notch?'Výrez na motor má šírku '+mm(2*s.notch.half)+' mm a jeho hrana leží na kóte '+mm(s.notch.level)+' mm. ':'';
    c.setAttribute?.('aria-label','Člnota, priečny rez '+sk(this.station)+' m od zrkadla. Šírka '+
      mm(s.top*2)+' mm, výška '+mm(s.edge-s.base)+' mm. '+cut+'Rez posuniete šípkami alebo dotykom na bočný pohľad.');
  }
  dispose(){
    const c=this.canvas;
    if(!c)return;
    this.observer?.disconnect();
    for(const type of ['pointerdown','pointermove'])c.removeEventListener?.(type,this.pick);
    for(const type of ['pointerup','pointercancel','lostpointercapture'])c.removeEventListener?.(type,this.release);
    c.removeEventListener?.('keydown',this.key);
    this.ctx=this.canvas=this.observer=this.pick=this.key=this.release=null;
  }
}
