import {nominalCandela,penumbra,lens} from './optics.js';
import * as T from 'three';
import rig from '../../../model/cln-plachta.obj';
import canopy from '../../../model/cln-strecha.obj';
import mosquitoNet from '../assets/nature/sietka.obj';
import plan from '../../../model/cln-data.json' with {type:'json'};
import { buildCrew } from './crew.js';
import {boardShape,motorShape} from './board.js';
import { readParts, standardDimensions, dimensions, adjustedHull,
  hullProfile, hullSection, motorNotch, timberProfiles } from './inspection.js';
import { Parts, selectParts, wood, cloth } from './parts.js';

const {sin, cos, PI, abs, sign} = Math;
const tau = PI * 2, center = plan.rozmery.dlzka / 2 - .07;
const draft = plan.rozmery.ponor_plny;
const local = ([x,y,z]) => [z, y - draft, center - x];
const blend = (a,b,f) => a.map((v,i)=>v+(b[i]-v)*f);
const paint = (color,k) => new T.Color(color).multiplyScalar(k);

// The grain runs along the plank, then bends around a pair of small
// knots. The same veneer is mapped lengthwise onto thwarts and blades.
function materialSwatches(c,rand){
  const w=462,h=128,map=c.createImageData(w,h);
  function knot(u,v,a,b){
    const x=(u-a)*.266,y=v-b;
    return Math.exp(-(x*x+y*y)*.017);
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const a=knot(x,y,104,75),b=knot(x,y,327,26),d=knot(x,y,249,124);
    const bend=1.6*sin(.022*x+y*.051)+.42*sin(.046*x-.045*y)+.24*sin(.002*x*y);
    const z=y+bend+(y-75)*a*2.7+(y-26)*b*3+(y-124)*d*4;
    const ring=sin(z*1.41+.38*sin(z*.79)+.42*sin(x*.018));
    const grain=sin(z*3.1+.36*sin(x*.074));
    const pore=rand()<.012?rand()*60:0;
    const v=224+ring*13+grain*6+sin(z*.37)*7+sin(.029*x+z*.096)*5+rand()*11
      -pore-21*Math.pow(Math.max(0,ring),8)-54*Math.pow(a+b+d,4);
    const i=4*(x+y*w);
    map.data[i]=v+6;
    map.data[i+1]=v;
    map.data[i+2]=v-9;
    map.data[i+3]=255;
  }
  c.putImageData(map,0,384);
  for(let k=0;k<980;k++){
    c.fillStyle=k%2?'#fff5e32c':'#65442c1a';
    c.fillRect(4+rand()*396,386+122*rand(),.5+57*rand()*rand(),.28+rand()*.63);
  }
  // Woven nylon with a fine sewn hem. Reused for all three vests.
  c.fillStyle='#ebe9e8';c.fillRect(307,300,155,78);
  const weave=c.createImageData(153,77);
  for(let y=0;y<77;y++)for(let x=0;x<153;x++){
    const v=232+4*sin(3.12*x+3.03*y)+rand()*14+2*sin(.37*x+.06*y)
      +2*sin(.98*x-.05*y)-7*Math.pow(cos(y*.38+sin(x*.07)),6);
    const i=4*(x+y*153);
    weave.data[i]=weave.data[i+1]=weave.data[i+2]=v;
    weave.data[i+3]=255;
  }
  c.putImageData(weave,308,301);
  for(const y of [309,310,367]){
    c.fillStyle='#53433e47';c.fillRect(310,y,146,1);
    c.fillStyle='#fff9e898';for(let x=310;x<457;x+=4)c.fillRect(x,y,2,1);
  }
}

// Small offline decal sheet. No external fonts or network requests.
function paintSheet(){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=512;
  const c=canvas.getContext('2d');
  if(!c)return null;
  let seed=809;
  function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
  const rect=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  rect('#fff',0,0,1024,512);
  for(let i=0;i<2;i++){
    const y=i*84;
    const l=c.createLinearGradient(0,y,0,y+82);
    l.addColorStop(0,'#846146');l.addColorStop(.21,'#f1e7cf');l.addColorStop(.6,'#ebdfc4');l.addColorStop(1,'#96897c');
    rect(l,0,y,1024,83);
    rect('#3d3128',0,y+6,1024,2);rect('#523724',0,y+9,1024,1);
    rect('#243944',0,y+61,1024,4);rect('#af4826',0,y+66,1024,3);
    for(let k=0;k<2000;k++){
      rect(k%3?'#5c38221c':'#f9ffe82b',rand()*1024,y+rand()*74,1+rand()*rand()*42,rand()>.94?1.5:.6);
    }
    for(let x=14;x<1024;x+=46){
      rect('#543f2e',x,y+13,2,2);
      rect('#efddbc',x,y+15,2,1);
    }
    c.save();
    c.translate(i?231:793,y+50);
    c.transform(1,0,-.16,1,0,0);
    c.fillStyle='#192d30';c.textAlign='center';c.font='900 34px Arial, sans-serif';
    c.fillText('ČLNOTA',0,0,172);
    for(let j=0;j<3;j++)rect('#bd4523',-106+j*7,-24,5,24);
    c.restore();
    for(let k=0;k<230;k++)rect('#e3d5bd85',rand()*1024,y+rand()*62,rand()*12,rand());
  }
  c.save();
  c.translate(5,178);
  const W=297,H=198;
  ['#fffdf5','#11468e','#e32c28'].forEach((col,i)=>rect(col,0,i*H/3,W,H/3));
  c.beginPath();c.moveTo(60,39);c.lineTo(150,39);
  c.bezierCurveTo(154,111,150,126,105,154);
  c.bezierCurveTo(60,126,56,111,60,39);
  c.closePath();c.fillStyle='#d92324';c.fill();
  c.strokeStyle='#fffcf4';c.lineWidth=7;c.stroke();
  c.save();c.clip();rect('#fffdf5',100,48,10,75);
  for(const [w,y] of [[22,67],[32,87]]){
    c.fillStyle='#fffdf5';c.beginPath();c.moveTo(105-w,y-7);
    c.quadraticCurveTo(105,y-2,105+w,y-7);
    c.lineTo(105+w,y+7);c.quadraticCurveTo(105,y+2,105-w,y+7);c.fill();
  }
  c.fillStyle='#12498f';
  for(let i=-1;i<=1;i++){c.beginPath();c.ellipse(105+i*29,141,19,i?24:35,0,0,2*PI);c.fill();}
  c.restore();c.restore();
  rect('#1f2c30',315,180,118,116);
  c.fillStyle='#fff6dc';c.font='italic 900 106px Arial';c.textAlign='center';c.fillText('5',371,275);
  rect('#ee5929',326,284,95,5);
  // Batten pockets, a reinforced leech and double seams on sun-faded
  // salmon cloth, following the original alternating material colours.
  rect('#ee8471',469,179,491,324);
  const shade=c.createLinearGradient(0,179,0,503);
  shade.addColorStop(0,'#ffe4bf6c');shade.addColorStop(.24,'#ffb89827');
  shade.addColorStop(.72,'#e4784921');shade.addColorStop(1,'#993b313b');
  rect(shade,469,179,491,324);
  for(let k=0;k<5;k++){
    const y=179+k*64;
    if(k%2===0)rect('#fad7974f',469,y,491,64);
    rect('#8c38264a',469,y,491,2.1);
    rect('#fbe8c194',469,y+2,491,1.3);
    for(let i=472;i<957;i+=4)rect('#af614786',i,y+4,2,.8);
  }
  for(const x of [477,536,593,653,716,774,832,890,951]){
    rect('#a441334b',x,179,2.46,324);rect('#f8dfc571',x+2.6,179,2,324);
  }
  for(let k=0;k<4900;k++)rect(k%2?'#ffede124':'#71382f16',470+rand()*463,179+rand()*317,1+rand()*24,rand()*.8);
  rect('#f5e2c8',469,179,9,324);rect('#f5e2c8',948,179,12,324);
  rect('#eeb899',469,179,491,6);rect('#ebbd9d',469,496,491,7);
  for(const x of [474,954]){
    for(let y=186;y<498;y+=19){
      c.beginPath();c.ellipse(x,y,3.8,1.8,0,0,tau);c.fillStyle='#827165';c.fill();
    }
  }
  materialSwatches(c,rand);
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;
  return tex;
}

function floatTanks(g,faces,half){
  const strap=0x202929;
  // Each exported canister is four planes. Follow its real bounds, replacing
  // the open planes with closed moulded shells, screw caps and lashings.
  for(let i=0;i<faces.length;i+=4){
    const pts=faces.slice(i,i+4).flat().map(local);
    const bounds=[0,1,2].map(n=>[Math.min(...pts.map(p=>p[n])),Math.max(...pts.map(p=>p[n]))]);
    const [original,y,z]=bounds.map(([a,b])=>(a+b)*.5);
    const x=original+sign(original)*half;
    const [w,h,d]=bounds.map(([a,b])=>(b-a)*.5);
    const side=sign(x);
    g.loft([
      [y-h,w-.02,d-.02,x,z,0x195177],
      [y-h+.025,w,d,x,z,0x2a7196],
      [y+.065,w,d,x,z,0x4299bc],
      [y+h-.009,w-.022,d-.018,x,z,0x5ca7c5],
      [y+h,w-.04,d-.03,x,z,0x4291b5],
    ],0x31789f,12,.34);
    const lid=x+side*.079;
    g.rod([lid,y+h-.006,z],[lid,y+h+.021,z],.05,0x16385c,10);
    g.rod([lid,y+h+.018,z],[lid,y+h+.028,z],.046,0x275782,10);
    for(const j of [-1,1]){
      g.block([x+side*w,y-.008,z+j*.085],[.012,h*1.16,.019],0x246e90);
    }
    g.block([x-.053*side,y+h+.014,z],[.072,.022,.03],0x287293);
    for(const xo of [-.081,-.024])g.block([x+xo*side,y+h+.004,z],[.015,.026,.03],0x2e80a6);
    const a=[x+side*(w+.008),y-.003,z];
    g.block(a,[.016,.031,d*2+.016],strap);
    g.block([a[0]+side*.009,a[1]+.005,z],[.003,.004,d*2+.016],0x946636);
    const tie=z+.064;
    g.block([x+side*(w+.01),y-.002,tie],[.018,h*1.5,.026],strap);
    g.rod([x+side*(w+.01),y+h-.04,tie],[x+side*(w-.027),y+h+.004,tie],.015,strap,5);
    g.block([x-.050*side,y+h+.006,tie],[.425,.012,.026],strap);
    g.block([x-.262*side,y+h-.014,tie],[.013,.044,.026],strap);
    g.block([x-.241*side,y+h+.012,tie],[.027,.007,.041],0x5e5c4d);
    g.rod([x-.283*side,y-.057,tie],[x+.026*side,y-.095,tie],.012,strap,5);
    g.block([x+side*(w+.016),y+.033,tie],[.012,.025,.039],0x95836b);
  }
}

// Move the moulded shells, lids and their webbing together. The original
// tank vertices are immutable references so repeated slider changes never
// accumulate roundoff. Crossbars grow only in the span between boat and can.
function slidingFloats(hull,mat,half){
  const {tankStart,tankEnd}=hull.userData.fittings;
  const pos=hull.geometry.attributes.position;
  const x=new Float32Array(tankEnd-tankStart);
  for(let i=0;i<x.length;i++)x[i]=pos.getX(tankStart+i);
  const arms=new Parts();
  for(const s of [-1,1])for(const z of [-.535,-.24,.845,1.14]){
    const c=z+.064;
    arms.block([s*.64,.252,c],[.166,.032,.031],0x384548);
    arms.block([s*.64,.128,c],[.18,.023,.024],0x626e70);
    arms.block([s*.598,.206,c],[.03,.171,.042],0x4c5756);
    arms.rod([s*.598,.291,c],[s*.598,.299,c],.012,0xc0ad83,6);
  }
  for(let i=0;i<arms.pos.length;i+=3)arms.pos[i]+=sign(arms.pos[i])*half;
  const mesh=arms.mesh(mat,'Priečne nosníky kanistrov');
  const geo=mesh.geometry,bar=geo.attributes.position;
  const span=bar.array.slice();
  let shifted=0;
  function update(fitted,offset){
    const value=Math.min(.4,Math.max(0,offset));
    mesh.visible=fitted&&value>0;
    if(!fitted||value===shifted)return;
    shifted=value;
    for(let i=0;i<x.length;i++)pos.setX(tankStart+i,x[i]+sign(x[i])*value);
    pos.clearUpdateRanges();pos.addUpdateRange(tankStart*3,x.length*3);pos.needsUpdate=true;
    hull.geometry.computeBoundingSphere();
    for(let i=0;i<span.length;i+=3)
      if(abs(span[i])>.69+half)bar.array[i]=span[i]+sign(span[i])*value;
    bar.needsUpdate=true;
    geo.computeBoundingSphere();
  }
  return {mesh,update};
}

function luggage(g,x,y,z,w,d,col){
  const start=g.pos.length/3;
  g.loft([
    [y,w*.92,d*.9,x,z,0x373a2e],
    [y+.042,w,d,x,z,col],
    [y+.176,w*.95,d*.95,x+.008,z,col],
    [y+.224,w*.8,d*.76,x,z-.01,paint(col,1.1)]
  ],col,10,.42);
  g.project(start,(a,b,c)=>cloth(.51+(a-x+c-z)*.2/d,(b-y)/.235));
  for(const q of [-1,1]){
    const b=x+w*.54*q;
    const pts=[[b,y+.035,z+d],[b,y+.178,z+d*.928],[b,y+.225,z+d*.70-.01],
      [b,y+.225,z-d*.7-.01],[b,y+.17,z-d*.94],[b,y+.03,z-d]];
    for(let i=1;i<pts.length;i++)g.rod(pts[i-1],pts[i],.014,0x252b28,5);
    g.block([b,y+.229,z+.012],[.035,.016,.045],0x141d20);
  }
  g.rod([x-.07,y+.221,z],[x+.07,y+.221,z],.015,0x353628,6);
}

// Intersect the imported side panels with transverse sections of the boat.
// The inserts must follow the narrowing bow, especially when seen from above.
function hullWidths(parts) {
  const edges=parts.trup.filter(f=>f[0][2]>0&&f[0][1]===.152&&f[3][1]>.19);
  const stations=[...edges.map(f=>[f[0],f[3]]),[edges.at(-1)[1],edges.at(-1)[2]]];
  return (z,y)=>{
    let last;
    for(const [a,b] of stations) {
      const row=blend(a,b,(draft+y-a[1])/(b[1]-a[1]));
      if(row[0]>=center-z){
        if(!last)return row[2];
        const f=(center-z-last[0])/(row[0]-last[0]);
        return last[2]+(row[2]-last[2])*f;
      }
      last=row;
    }
    return last[2];
  };
}

function flooring(g,width){
  const divisions=11;
  const rails=[-1.422,-1.23,-1.04,-.83,-.57,-.27,.1,.51,.69,1.15,1.68];
  const colors=[0x724b2d,0x89613f,0x815439,0x845d39,0x805831,0x956945];
  for(let i=0;i<divisions;i++){
    const u=i/divisions,v=(i+1)/divisions;
    const c=colors[Math.min(i,divisions-1-i)];
    const p=(z,f)=>[width(z,.065)*.99*(f*2-1),.065,z];
    for(let k=1;k<rails.length;k++){
      const a=rails[k-1],b=rails[k];
      const region=(i*17)%90;
      const uv=(z,t)=>wood((z+1.422)/3.102,(region+t*23)/114);
      const shade=i===0||i===divisions-1?.89:1.16;
      g.quad(p(a,u),p(a,v-.004),p(b,v-.004),p(b,u),paint(c,shade),
        [uv(a,0),uv(a,1),uv(b,1),uv(b,0)]);
      g.quad(p(a,v-.004),p(a,v),p(b,v),p(b,v-.004),0x483120);
    }
  }
}

// These members are inside the hull, below the removable floorboards.
// Outer face at the original datum, with added thickness directed inward.
// All dimensions are taken from the same reference curves as Inspection.
function reinforcedBottom(g,dims){
  const sections=hullProfile(dims).chine;
  const thickness=dims.skin*.001;
  const cut=(s,d,t)=>[s*d[2],d[1]-draft+t,center-d[0]];
  for(let i=1;i<sections.length;i++){
    const a=sections[i-1],b=sections[i];
    for(const y of [0,thickness]){
      const q=[cut(1,a,y),cut(1,b,y),cut(-1,b,y),cut(-1,a,y)];
      // The unexpanded chine ends in a point.
      if(!b[2])q.splice(2,1);
      if(y)q.reverse();
      g.face(q,y?0x997149:0x502f21,q.map(([x,,z])=>wood((z+2.35)/4.7,.5+x*.76)));
    }
    for(const side of [-1,1]){
      g.quad(cut(side,a,0),cut(side,a,thickness),cut(side,b,thickness),cut(side,b,0),0xa17749);
    }
  }
  // Each member follows the vertical rocker and is clipped to the two
  // chines. A large spacing can leave no supported outer lath at all.
  for(const rows of timberProfiles(dims)){
    const {runner,offset}=rows[0],from=g.pos.length/3;
    const ring=({x,y,base,height,lo,hi})=>{
      const a=y-draft+base,b=a+height,z=center-x;
      return [[lo,a,z],[hi,a,z],[hi,b,z],[lo,b,z]];
    };
    const tint=runner?0x3e4038:0xac7746;
    let end;
    for(let i=1;i<rows.length;i++){
      const a=rows[i-1],b=rows[i];
      const first=a.hi-a.lo>1e-7,last=b.hi-b.lo>1e-7;
      if(!first&&!last)continue;
      const A=ring(a),B=ring(b);
      if(!end&&first)g.face(A,tint);
      // The open face is bonded against the plywood. Omit it to avoid
      // coplanar surfaces. End tapers use one triangle at a sharp corner.
      for(let j=0;j<4;j++){
        if(j===(runner?2:0))continue;
        const k=(j+1)%4;
        if(j%2||last)g.face([A[j],B[j],B[k]],tint);
        if(j%2||first)g.face([A[j],B[k],A[k]],tint);
      }
      end=last?B:null;
    }
    if(end)g.face(end.reverse(),tint);
    g.project(from,(x,y,z)=>wood((center-z)/3.7,.45+1.6*(x-offset)+y));
  }

}

// The higher sides taper towards the bow. Preserve the stowed equipment
// as rigid bodies, each resting on the deck at its own station.
const deckRise=(x,d)=>d.planV2?hullSection(x,d).edge-hullSection(x).edge:d.heightExtra;
function transomFittings(g,dims){
  const [x,h,w]=hullProfile(dims).rail[0];
  const {half,level,x:seat}=motorNotch;
  const y=h-draft,z=center-x;
  // Keep the entire notch clear, including the end grain of both caps.
  for(const s of [-1,1]){
    const end=w-.01;
    g.block([s*(end+half)/2,y-.019,z-.009],[end-half,.038,.045],0x874c24);
    for(const a of [half+.032,end-.059]){
      g.rod([s*a,y-.019,z+.013],[s*a,y-.019,z+.017],.009,0xb7a078,9);
    }
  }
  // The 620 × 200 × 25 mm hardwood pad follows the original rake.
  // The top stays flush with the sill and the motor keeps its old pivot.
  const drop=.2*.385/Math.hypot(.385,seat);
  const pad=(s,dy,thick)=>[s*.31,level-draft-dy,center-seat*(1-dy/.385)+thick];
  const outline=t=>[pad(-1,0,t),pad(1,0,t),pad(1,drop,t),pad(-1,drop,t)];
  const open=outline(0),back=outline(.025);
  g.face(back,0x814729);
  g.bridge(open,back,0x754126);
  for(const s of [-1,1])for(const dy of [.036,.161]){
    const [,height,depth]=pad(s,dy,.025);
    g.rod([s*.246,height,depth],[s*.246,height,depth+.005],.009,0x958163,9);
  }
}

function hull(parts,mat,width,dims,sternHalf,sternLift){
  const wider=dims.widthExtra,lift=dims.heightExtra,half=wider*.5;
  const g=new Parts(true);
  const lengthwise=([x,y,z])=>wood((z+2.4)/4.8,.5+.18*x+y*.7);
  for(const points of parts.trup){
    if(points.every(p=>p[1]>.19)){
      const q=points.map(local);
      g.face(q,0xd1995e,q.map(([x,y,z])=>wood((z+2.37)/1.01,.5+x*.91)));
      continue;
    }
    const high=points.some(p=>p[1]>.19);
    const star=points.some(p=>p[2]>.01);
    const uv=high?points.map(([x,y])=>{
      const u=(x+.07)/4.7;
      return [5+1014*(star?u:1-u),(star?0:84)+(y>.19?1.5:80)];
    }):null;
    const q=points.map(local);
    if(high&&lift&&points[0][1]===.152){
      // A scarphed upper strake makes the added freeboard visible. Keep
      // the boat name and waterline stripe at their original print scale.
      const seam=(a,b)=>blend(a,b,1-lift/(b[1]-a[1]));
      const f=seam(q[1],q[2]),a=seam(q[0],q[3]);
      const lower=[q[0],q[1],f,a], upper=[a,f,q[2],q[3]];
      g.face(lower,0xffffff,uv);
      g.face(upper,0xe5bd88,upper.map(([x,y,z])=>wood((z+2.4)/4.8,.12+(y-.2)*1.69)));
      if(lift>.007){
        const edge=(p,dy)=>[p[0]+sign(p[0])*.002,p[1]+dy,p[2]];
        g.quad(edge(a,0),edge(f,0),edge(f,.005),edge(a,.005),0x7d562e);
      }
    }else g.face(q,high?0xffffff:0x263e40,uv);
    if(high&&points[0][0]<3.72){
      const inside=q.map(([x,y,z])=>[x*.98,y,z]);
      g.face(inside,0xbe824e,inside.map(([x,y,z])=>wood((z+2.4)/4.8,.91-y*2.32)));
      g.quad(q[0],q[1],inside[1],inside[0],0x714327);
    }
  }
  reinforcedBottom(g,dims);
  if(wider>.012){
    // Widen the inwale underneath the original feet of the canopy frame
    // and the mosquito-net hem. The canvas and the A-frames stay rigid.
    const {rail}=hullProfile(dims),ref=hullProfile().rail;
    const inset=Math.min(.012,half*.45);
    for(const side of [-1,1]){
      const shelf=(i,rim)=>{
        const [x,h,w]=rail[i];
        const inner=dims.planV2?hullSection(x).top:ref[i][2];
        return [side*((rim?w:inner)-inset),h-draft,center-x];
      };
      for(let i=1;i<rail.length&&rail[i-1][0]<3.7;i++){
        const upper=[shelf(i-1,false),shelf(i-1,true),shelf(i,true),shelf(i,false)];
        const lower=upper.map(([x,y,z])=>[x,y-.017,z]);
        g.face(upper,0xbc8451,upper.map(lengthwise));
        g.face(lower.reverse(),0x784832);
        g.quad(upper[0],upper[3],lower[0],lower[3],0x835630);
      }
    }
  }
  for(const [id,col] of Object.entries({drevo_tmave:0x8c4c26,
    zrkadlo:0xd9c4a0,lavice:0xc38b51,preglejka:0xb98043})){
    for(const f of parts[id]){
      const q=f.map(local);
      if(id==='zrkadlo'&&lift&&!dims.planV2){
        // The motor stays on the original transom saddle. Add only the
        // outboard shoulders to avoid raising the propeller above water.
        const top=.42-draft;
        const seat=q.slice(2).map((p,i)=>blend(q[1-i],p,(top-q[1-i][1])/(p[1]-q[1-i][1])));
        g.quad(q[0],q[1],seat[0],seat[1],0xdac6a0);
        for(let i=0;i<2;i++){
          const a=seat[i],b=q[i+2],x=sign(a[0])*.179;
          const panel=[a,b,[x,b[1],b[2]],[x,a[1],a[2]]];
          g.face(panel,0xd3a666,panel.map(([x,y])=>wood(.5+x*.633,.1+y*1.4)));
          g.block([x,.282+lift*.5,2.337],[.025,lift+.024,.036],0x814729);
        }
        continue;
      }
      if(id==='lavice'||(id==='preglejka'&&!dims.planV2)){
        for(const v of q){
          if(v[1]<.04)v[1]=.042;
          v[0]=sign(v[0])*width(v[2],v[1])*.99;
        }
      }
      const across=id==='lavice'||id==='preglejka'||id==='zrkadlo';
      const z0=Math.min(...q.map(p=>p[2])),off=.23+.19*sin(z0*3);
      const uv=across?q.map(([x,y,z])=>wood(.5+x*.735,off+(z-z0)*.95+y*1.25)):q.map(lengthwise);
      g.face(q,paint(col,1.22),uv);
    }
  }
  const framing=g.pos.length/3;
  if(dims.planV2)transomFittings(g,dims);
  else if(lift){
    for(const side of [-1,1]){
      const outer=.6175+half;
      g.block([side*(outer+.174)*.5,.27+lift,center+.070],[outer-.174,.051,.056],0x85451e);
    }
  }else g.block([0,.27,center+.070],[1.235+wider,.051,.056],0x85451e);
  g.block([0,.027,center-.001],[.917+wider,.18,.036],0x483225);
  // Brass corners and a second reinforcing strake on the transom.
  if(!dims.planV2)for(const s of [-1,1]){
    g.quad([s*(.601+half),.265+lift,2.353],[s*(.57+half),.265+lift,2.353],
      [s*(.455+half),-.001,2.307],[s*(.481+half),-.001,2.307],0x8e5732);
    g.rod([s*(.497+half),.183+lift*.68,2.32],[s*(.497+half),.183+lift*.68,2.35],.012,0x7d7462);
  }
  if(!dims.planV2)g.block([0,.191,center+.073],[.36,.213,.044],0x814729);
  g.project(framing,(x,y,z)=>wood(.5+x*.76,y*2.47+.13),1.2);
  // Longitudinal floor boards stand clear of ordinary wave crests.
  flooring(g,width);
  for(const station of [.32,1.75,3]){
    const high=station<1?.156:.106;
    const z=center-station;
    for(const side of [-1,1]){
      g.block([side*.4,high+.004,z],[.025,.008,.28],0x773f22);
      for(const offset of [-.111,.111])g.rod([side*.4,high,z+offset],[side*.4,high+.011,z+offset],.009,0xc0ad83,6);
    }
  }
  const handles=g.pos.length;
  for(const s of [-1,1]){
    // stern handles and mooring ears
    g.block([s*.418,.3,2.351],[.138,.022,.047],0x243136);
    g.block([s*.418,.316,2.351],[.060,.019,.022],0x394147);
    g.block([s*.418,.331,2.351],[.132,.014,.025],0x938776);
    for(const k of [-1,1])g.rod([s*.421+k*.057,.236,2.338],[s*.421+k*.057,.236,2.36],.011,0x343435,7);
  }
  for(let i=handles;i<g.pos.length;i+=3){
    g.pos[i]+=sign(g.pos[i])*sternHalf;
    g.pos[i+1]+=sternLift;
    if(dims.planV2){
      g.pos[i+1]-=.028;
      g.pos[i+2]+=.0091;
    }
  }
  // Keep the vertex ranges so the offline GLB can unpack the fittings
  // without introducing draw calls in the game.
  const tankStart=g.pos.length/3;
  floatTanks(g,parts.kanistre,half);
  const tankEnd=g.pos.length/3;
  luggage(g,.353,.068,1.077,.127,.218,0x636749);
  luggage(g,-.356,.067,-.287,.124,.188,0x8e783e);
  const foredeck=g.pos.length;
  // Transverse tarp roll, bound to the bow.
  g.rod([-.288,.495,-1.62],[.288,.495,-1.62],.118,0x545e48,11);
  for(const s of [-1,1]){
    g.rod([s*.138,.495,-1.62],[s*.176,.495,-1.62],.123,0x1e2b27,11);
    g.rod([s*.265,.495,-1.62],[s*.277,.495,-1.62],.118,0x333e32,11);
    g.rod([s*.162,.5,-1.5],[s*.32,.374,-1.523],.009,0x493d28,6);
  }
  const cleat=g.pos.length;
  g.block([0,.411,-2.059],[.135,.045,.099],0x273333);
  g.block([0,.449,-2.059],[.078,.04,.055],0x67675f);
  const coil=g.pos.length;
  for(let k=0;k<2;k++){
    const y=.42+k*.014;
    for(let i=0;i<15;i++){
      const p=a=>[.102*sin(a),y-.037*cos(a),-1.865+.106*cos(a)];
      g.rod(p(i*tau/15),p((i+1)*tau/15),.009,0xcfac74,4);
    }
  }
  const bagLift=deckRise(3.90,dims),cleatLift=deckRise(4.339,dims),ropeLift=deckRise(4.145,dims);
  for(let i=foredeck+1;i<g.pos.length;i+=3)g.pos[i]+=i<cleat?bagLift:i<coil?cleatLift:ropeLift;
  // Short, raked ensign staff. The cloth is animated separately.
  const staffStart=g.pos.length/3;
  g.rod([-.513,.167,2.19],[-.568,1.055,2.426],.014,0x86572d,7,.011);
  g.rod([-.55,.797,2.358],[-.57,1.053,2.426],.012,0xd3a85e,7);
  g.ball([-.57,1.059,2.427],[.023,.022,.023],0xe9b657,7,3);
  for(let i=staffStart*3;i<g.pos.length;i+=3){
    g.pos[i]-=sternHalf;g.pos[i+1]+=sternLift;
  }
  const mesh=g.mesh(mat,'Člnota • trup a výstroj');
  mesh.userData.fittings={tankStart,tankEnd,tankCount:parts.kanistre.length/4,staffStart};
  return mesh;
}

function motor(parts,mat) {
  const g=new Parts(true);
  const bounds=parts.motor.flat().map(local);
  const y0=Math.min(...bounds.map(p=>p[1]));
  const y1=Math.max(...bounds.map(p=>p[1]));
  const z=(Math.max(...bounds.map(p=>p[2]))+Math.min(...bounds.map(p=>p[2])))*.5;
  for(const f of parts.motor_noha)g.face(f.map(local),0x212b32);
  const M=motorShape,hub=M.hubY-draft,prop=center-M.hubX;
  const leg=side=>M.leg.map(([x,y,w])=>[side*w,y-draft,center-x]);
  const aLeg=leg(-1),bLeg=leg(1);
  g.face(aLeg.slice().reverse(),0x1a292b);
  g.face(bLeg,0x1a292b);
  g.bridge(aLeg,bLeg,0x1a292b);
  g.loft([[-.029,.029,.044,0,z,0x1a292b],[.124,.049,.051,0,z,0x2c363a],
    [.203,.067,.088,0,z-.01,0x232e33],[y0,.097,.117,0,z,0x1e272d],
    [y0+.032,.125,.132,0,z,0x333436],[y0+.048,.124,.147,0,z,0x811f1a],
    [y0+.064,.128,.145,0,z,0xb22920],[y1-.043,.123,.14,0,z-.005,0xda3823],
    [y1-.01,.105,.127,0,z-.01,0xea4b34],[y1,.082,.10,0,z-.01,0xd83722]],0x262b30,12,.42);
  g.block([0,y1-.077,z+.134],[.139,.058,.019],0x251e1d);
  g.block([0,y1-.077,z+.145],[.122,.009,.009],0x463935);
  g.block([0,y1-.171,z+.146],[.167,.077,.006],0x913022);
  const a=.048,b=y1-.178,d=z+.15;
  g.quad([-a,b+a,d],[a,b+a,d],[a,b-a,d],[-a,b-a,d],0xffffff,[[318,183],[430,183],[430,292],[318,292]]);
  for(const s of [-1,1]){
    g.block([s*.077,.213,2.371],[.038,.171,.089],0x212828);
    g.block([s*.119,y1-.133,z],[.013,.028,.205],0xecdcb6);
    g.block([s*.125,y1-.125,z],[.006,.007,.21],0x273437);
  }
  g.rod([0,.341,z-.03],[.248,.352,2.268],.021,0x1c2426,8);
  g.rod([.248,.352,2.268],[.302,.344,2.062],.024,0x272d2c,8);
  for(let i=0;i<6;i++)g.rod([.297-i*.004,.345,2.073+i*.014],
    [.3-i*.004,.345,2.063+i*.014],.0255,0x101818,8);
  g.ball([0,hub,2.466],[.042,.044,.074],0x293439,10,5);
  g.block([0,.034-draft,2.479],[.133,.008,.153],0x252f35);
  g.rod([0,hub,2.468],[0,hub,prop+.034],.023,0x202c2e,9,.016);
  for(let i=0;i<3;i++){
    const a=tau*i/3;
    const p=(r,t,z)=>[cos(a+t)*r,sin(a+t)*r+hub,prop+z];
    g.quad(p(.01,0,-.015),p(M.radius,.102,0),p(.066,.73,.02),p(.014,.95,.014),0x445257);
  }
  return g.mesh(mat,'Dvojtakt • 5 koní');
}

// The OBJ shows the plywood only down to the drawn waterline at 152 mm.
// Rebuild its entire 1.00 m trapezoid about the M12 pin so the visible
// tip follows the same hinge and contact envelope as the river simulation.
function leeboard(mat){
  const g=new Parts(),d=boardShape;
  const edge=(x)=>[[x,d.head,-d.top/2],[x,d.head,d.top/2],
    [x,-d.foot,d.bottom/2],[x,-d.foot,-d.bottom/2]];
  const a=edge(-d.thickness/2),b=edge(d.thickness/2);
  for(const [i,points] of [a,b].entries()){
    const face=i?points:points.slice().reverse();
    g.face(face,0xd3a16a,face.map(([,y,z])=>wood(d.head-y,.5+z/d.top)));
  }
  g.bridge(a,b,0x96623b);
  for(const k of [-1,1]){
    g.rod([k*.012,0,0],[k*.015,0,0],.024,0xc0c0b9,12);
    g.rod([k*.015,0,0],[k*.024,0,0],.0105,0x55574e,6);
  }
  g.rod([-.056,0,0],[.056,0,0],.006,0x81867d,8);
  const mesh=g.mesh(mat,'Bočná doska • čap M12');
  mesh.visible=false;
  return {mesh,update(board,half,boom,wind){
    const side=board?.side??(sign(boom||wind)||-1);
    mesh.visible=side===-1||side===1;
    mesh.position.set(side*(d.across+half),d.y-draft,center-d.x);
    mesh.rotation.x=-Math.max(0,Math.min(PI/2,board?.angle||0));
  }};
}

function fitRig(parts,roof,mat) {
  const g=new Parts();
  const beam=[],ends=[];
  const colors={stoziar:0x9ea5a4,pvc:0x3e5557,laty_lana:0xe8c491,acka:0x606966};
  for(const [id,col] of Object.entries(colors)){
    for(const f of parts[id]||[]){
      if(roof&&id==='laty_lana'&&f.some(v=>v[0]>5))continue;
      g.face(f.map(local),col);
    }
  }
  if(!roof){
    for(const f of parts.drevo_tmave){
      if(f.some(v=>v[1]>1.1))g.face(f.map(local),0x965129);
      else if(f.every(v=>abs(v[0]-2.8)<.065)){
        const start=g.pos.length;
        g.face(f.map(local),0x965129);
        const target=f.every(v=>abs(v[0]-2.8)<.046)?beam:ends;
        for(let i=start;i<g.pos.length;i+=3)target.push(i);
      }
    }
    for(const y of [.302,1.608,3.019]){
      g.rod([0,y,center-2.8],[0,y+.045,center-2.8],.044,0x243338,8);
    }
  }
  for(const f of parts.plachta_a.concat(parts.plachta_b)){
    const uv=f.map(([x,y,z])=>{
      let u,v;
      if(roof){
        u=.5-z/1.52;
        v=(x-.02)/(3.3+.20*z/.76);
      }else{
        u=(.35-(x-2.8)*cos(-.6)+(z+.055)*sin(-.6))/1.86;
        v=(y-1.3)/(3.1+.4*u);
      }
      return [471+u*486,500-v*319];
    });
    g.face(f.map(local),0xffffff,uv);
  }
  const mesh=g.mesh(mat,roof?'Plachta nad táborom':'Plachta s latami');
  const attr=mesh.geometry.attributes.position;
  const xyz=attr.array.slice();
  if(roof)return {mesh};
  // The drawing has the boom 0.6 rad to port, with its foot on the
  // mast at the 2.8 m station. Put each point in that spar's own frame.
  const spar=xyz.slice(),mastZ=center-2.8,ca=cos(-.6),sa=sin(-.6);
  // The spruce thwart remains at station 2800 and elevation 455. Fit the
  // 45 × 95 member to the new rails without moving the mast or the boom.
  function fit(d){
    const half=hullSection(2.8,d).top;
    for(const i of beam){
      attr.array[i]=d.planV2?sign(xyz[i])*half:xyz[i];
      attr.array[i+1]=d.planV2 ? .455-draft+sign(xyz[i+1]+draft-.455)*.0475 : xyz[i+1];
      attr.array[i+2]=d.planV2?mastZ+sign(xyz[i+2]-mastZ)*.0225:xyz[i+2];
    }
    // The source OBJ includes two pairs of end caps from the old inwales.
    const shift=hullSection(2.75,d).top-hullSection(2.75).top;
    const rise=deckRise(2.75,d);
    for(const i of ends){
      attr.array[i]=xyz[i]+(d.planV2?sign(xyz[i])*shift:0);
      attr.array[i+1]=xyz[i+1]+(d.planV2?rise:0);
    }
    attr.needsUpdate=true;
  }
  const profile=Array.from({length:9},()=>({edge:Infinity,body:0}));
  const station=l=>Math.max(0,Math.min(8,(l+.319)*8/1.86));
  for(const face of [...parts.plachta_a,...parts.plachta_b]){
    for(const [a,,x] of face){
      const z=2.8-a,l=x*sa+z*ca,d=abs(x*ca-z*sa);
      const q=profile[Math.round(station(l))];
      q.edge=Math.min(q.edge,d);q.body=Math.max(q.body,d);
    }
  }
  for(let i=0;i<xyz.length;i+=3){
    const x=xyz[i],l=xyz[i+2]-mastZ,y=xyz[i+1]+draft;
    spar[i]=x*ca-l*sa;
    spar[i+2]=x*sa+l*ca;
    const u=station(spar[i+2]),j=Math.min(7,Math.floor(u));
    const top=4.4+.05*u;
    const k=Math.max(0,Math.min(1,Math.min(y-1.3,top-y)/(.589+.0095*u)));
    const camber=q=>q.edge+(q.body-q.edge)*k;
    spar[i+1]=camber(profile[j])*(j+1-u)+camber(profile[j+1])*(u-j);
  }
  mesh.boundingSphere=new T.Sphere(new T.Vector3(0,2.34,mastZ),3.7);
  let bend=-1,fold=1;
  function update(t,wind,reef,dt,boom,mast){
    const lift=Math.max(-.5,Math.min(.5,mast));
    const simulated=Number.isFinite(boom);
    const target=simulated?Math.max(-1,Math.min(1,boom*7.5)):wind>0?1:-1;
    bend+=simulated?target-bend:(target-bend)*(1-Math.exp(-dt*5));
    const fraction=reef?plan.plachta.zmensena_m2/plan.plachta.plocha_m2:1;
    fold+=(fraction-fold)*(1-Math.exp(-dt*9));
    const flex=.003+.015*Math.min(1,abs(wind)/22);
    const angle=simulated?boom:.6*bend;
    const cs=cos(angle),sn=sin(angle);
    const y0=1.3-draft;
    for(let i=0;i<xyz.length;i+=3){
      const x=xyz[i],y=xyz[i+1],z=xyz[i+2];
      if(y<.46){
        if(z>1.82&&x>.10&&x<.14) {
          attr.array[i]=x-.12+bend*.544;
          attr.array[i+1]=y-.05;
        }
        continue;
      }
      const l=spar[i+2];
      // FYZ raises the centre of pressure by the mast adjustment without
      // changing sail area. The foot stays in its socket and the spars,
      // battens and sail are translated together above the mast step.
      if(abs(x)<.053&&abs(z-mastZ)<.053){
        attr.array[i+1]=y+lift;
        continue;
      }
      // Reverse the fabric camber on the other tack. A slack sail lies
      // along the boom, with the thickness of the spars left intact.
      const gust=flex*Math.min(1,abs(l))*sin(t*3.1+z*2.82+y*1.16);
      const cross=spar[i]+(bend+1)*spar[i+1]-.0454*(1-abs(bend))+gust;
      attr.array[i]=sn*l+cs*cross;
      attr.array[i+1]=(y>y0?y0+(y-y0)*fold:y)+lift;
      attr.array[i+2]=mastZ+cs*l-sn*cross;
    }
    attr.needsUpdate=true;
    mesh.geometry.computeVertexNormals();
  }
  return {mesh,update,fit};
}

function ensign(mat) {
  const g=new Parts();
  const point=(u,v)=>[u,v,0];
  const uv=([u,v])=>[6+u*295,180+v*194];
  for(let i=0;i<17;i++)for(let j=0;j<5;j++){
    const f=[point(i/17,j/5),point((i+1)/17,j/5),point((i+1)/17,(j+1)/5),point(i/17,(j+1)/5)];
    g.face(f,0xffffff,f.map(uv));
  }
  const mesh=g.mesh(mat,'Slovenská vlajka');
  const position=mesh.geometry.attributes.position;
  const orig=position.array.slice();
  function update(t,speed,wind) {
    const power=Math.min(1,.035*speed+.021*abs(wind));
    const curl=.44+power*.22+.28*Math.min(1,wind/21);
    for(let i=0;i<orig.length;i+=3){
      const u=orig[i],v=orig[i+1],phase=13*u+1.6*v-8.3*t;
      const wave=(sin(phase)+.35*sin(phase*1.8))*(.012+.035*power)*u;
      position.array[i]=-.567+.019*v-u*.436*cos(curl)+wave*sin(curl);
      position.array[i+1]=1.034-.293*v-u*(.12-.081*power)+.018*u*sin(phase*.75);
      position.array[i+2]=2.421-.08*v+u*.44*sin(curl)+wave*cos(curl);
    }
    position.needsUpdate=true;
    mesh.geometry.computeVertexNormals();
  }
  return {mesh,update};
}

function bilge(width,lift) {
  const limit=.19+lift;
  const g=new Parts(),floor=.065;
  const rails=[-1.417,-1.12,-.915,-.58,-.32,.1,.374,.686,1.07,1.673];
  const frames=rails.map(z=>{
    const w=width(z,floor)*.978;
    return {z,w,taper:(width(z,.25)*.978-w)/(.25-floor),
      left:[-w,floor,z],right:[w,floor,z]};
  });
  const points=[];
  for(let i=1;i<frames.length;i++){
    const a=frames[i-1],b=frames[i];
    g.quad(a.left,a.right,b.right,b.left,0x508996);
    points.push(a.left,a.right,b.right,a.left,b.right,b.left);
  }
  // Blend on top of the opaque interior, before the river depth mask.
  const mesh=g.mesh(new T.MeshPhongMaterial({vertexColors:true,opacity:.8,depthWrite:false,side:T.DoubleSide,
    shininess:42,specular:0x9ca5a3,blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,
    blendDst:T.OneMinusSrcAlphaFactor}),'Voda v člne');
  mesh.castShadow=false;
  mesh.renderOrder=.5;
  const up=new T.Vector3(),inverse=new T.Quaternion();
  const {position,normal}=mesh.geometry.attributes;
  function update(t,water,rotation,litres,slosh){
    const physical=Number.isFinite(litres);
    mesh.visible=physical?litres>.1:water>1;
    if(!mesh.visible)return;
    // The free surface is horizontal in world space. Work in the boat's
    // frame to intersect the plane with the sloped sides at each station.
    up.set(0,1,0).applyQuaternion(inverse.copy(rotation).invert());
    if(up.y<.15){mesh.visible=false;return;}
    const slopeX=Number.isFinite(slosh)?slosh:-up.x/up.y,slopeZ=-up.z/up.y;
    // The hydro model uses a 2.8 × 1 m sole. Use the same volume and
    // triangular wet wedge but measure depth above the rendered floorboards.
    // Pitch and the narrowing hull sides are visual corrections only.
    const depth=physical?litres/2800:.003+Math.min(100,water)*.00142;
    const slope=physical?.5*abs(slopeX):.555*abs(slopeX)+.79*abs(slopeZ);
    const mean=slope>depth?2*Math.sqrt(slope*depth)-slope:depth;
    let level=physical?mean:mean+.0019*sin(t*4);
    up.set(-slopeX,1,-slopeZ).normalize();
    // Anything higher than the lowest gunwale is already spilling out.
    // Lower the whole plane together instead of bending it at that edge.
    for(const f of frames){
      level=Math.min(level,limit-(f.z-.1)*slopeZ-(f.w+f.taper*limit)*abs(slopeX));
    }
    for(const f of frames){
      const h=level+(f.z-.1)*slopeZ;
      const radius=Math.max(.02,f.w+f.taper*h);
      let left=-radius/Math.max(.15,1+f.taper*slopeX);
      let right=radius/Math.max(.15,1-f.taper*slopeX);
      if(slopeX>1e-5)left=Math.max(left,-h/slopeX);
      if(slopeX< -1e-5)right=Math.min(right,-h/slopeX);
      const maximum=f.w+f.taper*limit;
      if(left>=right){
        left=right=slopeX>0?f.w:-f.w;
      }
      f.left[0]=Math.max(-maximum,Math.min(maximum,left));
      f.right[0]=Math.max(-maximum,Math.min(maximum,right));
      f.left[1]=Math.min(.255+lift,floor+h+f.left[0]*slopeX);
      f.right[1]=Math.min(.255+lift,floor+h+f.right[0]*slopeX);
    }
    for(let i=0;i<points.length;i++){
      const p=points[i];
      position.setXYZ(i,p[0],Math.max(floor-.002,p[1]),p[2]);
      normal.setXYZ(i,-up.x,-up.y,-up.z);
    }
    position.needsUpdate=normal.needsUpdate=true;
  }
  return {mesh,update};
}

function waterMask(width,lift,notched){
  // Close the opening just under the gunwales for the water pass only.
  // The river (order 2) can still wash over a submerged rail in a hard turn.
  const g=new Parts(),y=.244+lift;
  const p=(s,z)=>{
    const level=notched&&z>2.104 ? .244 : y;
    return [s*width(z,level)*.989,level,z];
  };
  const rails=[-1.52,-1.34,-1.12,-.915,-.58,-.32,.1,.374,.686,1.07,1.673,2.104,2.284];
  for(let i=1;i<rails.length;i++){
    const a=rails[i-1],b=rails[i];
    g.quad(p(-1,a),p(1,a),p(1,b),p(-1,b),0xffffff);
  }
  const m=g.mesh(new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false}),'Prierez pod obrubou');
  m.castShadow=m.receiveShadow=false;
  m.renderOrder=1;
  return m;
}

// Equipment bought in port is visible on the actual model. Every fixed
// addition shares one geometry, with its index list changed only in port.
function fittedGear(mat,width,dims){
  const g=new Parts(),ranges=[];
  const section=(name,draw)=>{
    const from=g.pos.length/3;
    draw();
    ranges.push({name,from,end:g.pos.length/3});
  };
  section('armor',()=>{
    for(const s of [-1,1]){
      g.block([s*.245,-.145,.362],[.041,.039,3.54],0x383c3e);
      g.rod([s*.245,-.145,-1.401],[s*.188,-.056,-1.662],.02,0x353c3e,5,.018);
      const runner=(z,y)=>[s*(width(z,y)+.006),y,z];
      for(let j=0;j<20;j++){
        const a=-1.988+j*.213,b=a+.213;
        g.quad(runner(a,.013),runner(a,.045),runner(b,.045),runner(b,.013),0x3c4748);
        if(j%2===0)g.rod(runner(a,.023),runner(a,.035),.008,0xdac194,5);
      }
      g.block([s*.388,.056,2.322],[.216,.064,.023],0x364043);
      g.rod([s*.423,.055,2.329],[s*.423,.055,2.341],.011,0xc0ad85,6);
    }
  });
  section('pump',()=>{
    g.rod([.364,.069,1.479],[.364,.115,1.479],.094,0x223337,10);
    g.rod([.364,.115,1.479],[.364,.221,1.479],.088,0xd7d5b9,10,.075);
    g.rod([.364,.221,1.479],[.364,.269,1.479],.074,0xe54422,10,.058);
    const pipe=[[.36,.157,1.48],[.468,.161,1.48],[.549,.315,1.48],
      [.602,.331,1.48],[.722,.329,1.48],[.768,.283,1.48]];
    const dx=dims.planV2?hullSection(.8,dims).top-hullSection(.8).top:dims.widthExtra/2;
    const dy=deckRise(.8,dims);
    for(let i=2;i<pipe.length;i++){pipe[i][0]+=dx;pipe[i][1]+=dy}
    for(let i=1;i<pipe.length;i++)g.rod(pipe[i-1],pipe[i],.023,0xd8d4b8,7);
    g.block([.627+dx,.328+dy,1.48],[.042,.059,.054],0x272d2e);
    g.rod([.752+dx,.297+dy,1.48],[.774+dx,.274+dy,1.48],.027,0x242a2c,7);
  });
  section('prop',()=>{
    // Brass propeller and the matching gold identification bands.
    const hub=motorShape.hubY-draft;
    g.rod([0,hub,2.472],[0,hub,2.612],.029,0xe0a44c,9,.022);
    for(let j=0;j<3;j++){
      const a=j*tau/3;
      const p=(r,t,z)=>[cos(a+t)*r,sin(a+t)*r+hub,z];
      g.quad(p(.01,0,2.552),p(.092,.106,2.565),p(.089,.72,2.59),p(.014,.94,2.575),0xe5a344);
    }
    for(const s of [-1,1]){
      g.block([s*.081,.359,2.595],[.013,.071,.011],0xffc241);
      g.block([s*.044,.537,2.437],[.026,.007,.176],0xffba39);
    }
    g.rod([0,.146,2.456],[0,.177,2.456],.063,0xd79c43,9);
  });
  section('rope',()=>{
    g.block([-.40,.092,1.154],[.178,.045,.244],0x263839);
    for(let k=0;k<4;k++){
      const a=1.094+k*.039;
      g.rod([-.402,.189,a],[-.402,.189,a+.043],.087,0xd7b375,10);
    }
    for(const z of [1.078,1.253])g.rod([-.402,.189,z],[-.402,.189,z+.015],.101,0x313a3d,10);
    g.rod([-.402,.189,1.055],[-.402,.189,1.275],.029,0xbb8344,8);
  });
  section('tackle',()=>{
    for(const y of [.394,1.072]){
      g.rod([.041,y,-.52],[.106,y,-.52],.052,0xefaf4b,10);
      g.rod([.104,y,-.52],[.114,y,-.52],.038,0x264445,10);
      g.rod([0,y,-.52],[.046,y,-.52],.024,0x485453,6);
    }
    for(const z of [-.566,-.491])g.rod([.086,.395,z],[.086,1.076,z],.007,0xd2a053,6);
  });
  const mesh=g.mesh(mat,'Výbava z prístavu');
  const geo=mesh.geometry;
  const index=new T.Uint16BufferAttribute(new Uint16Array(geo.attributes.position.count),1);
  geo.setIndex(index);
  let flags=-1;
  function update(gear,sailing,motorFitted){
    let mask=0;
    for(let i=0;i<ranges.length;i++){
      const {name}=ranges[i];
      if(name==='prop'&&!motorFitted)continue;
      if(name==='tackle'?sailing&&gear.includes('rope'):gear.includes(name))mask|=1<<i;
    }
    if(mask===flags)return;
    flags=mask;
    mesh.visible=mask!==0;
    let count=0;
    for(let i=0;i<ranges.length;i++){
      if(!(mask&(1<<i)))continue;
      const {from,end}=ranges[i];
      for(let v=from;v<end;v++)index.array[count++]=v;
    }
    geo.setDrawRange(0,count);
    index.needsUpdate=true;
  }
  return {mesh,update};
}

// The 48 panels are the original "sietka" object from cln-strecha.obj,
// revision 47c719c, with just its independent vertex numbering compacted.
function canopyNet(mat){
  const g=new Parts(),seams=new Parts();
  const panels=readParts(mosquitoNet).sietka;
  const border=new Map();
  for(const panel of panels){
    const points=panel.map(local);
    g.face(points,0xe3e9e3,panel.map(([x,y,z])=>[(x+z)*14*1024,y*14*512]));
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length];
      const key=[a.join(','),b.join(',')].sort().join('|');
      if(border.has(key))border.delete(key);else border.set(key,[a,b]);
    }
  }
  const bundle=new Parts();
  for(const [a,b] of border.values()){
    seams.rod(a,b,.006,0x535e50,5);
    if(Math.min(a[1],b[1])<.8)continue;
    bundle.rod(a,b,.020,0xa9aea0,7);
    bundle.rod(blend(a,b,.46),blend(a,b,.54),.022,0x49584c,7);
  }
  const rolled=bundle.mesh(mat,'Vyhrnutá sieťka');
  // A filtered woven alpha mask keeps individual threads visible near the
  // eye and blends into a light neutral screen at cruising distance.
  const bytes=new Uint8Array(32*32*4);
  for(let y=0;y<32;y++)for(let x=0;x<32;x++){
    const i=4*(x+y*32);
    const vertical=x%8===0,horizontal=y%8===0;
    bytes[i]=bytes[i+1]=bytes[i+2]=vertical?218:240;
    bytes[i+3]=vertical&&horizontal?179:vertical||horizontal?125:18;
  }
  const cloth=new T.DataTexture(bytes,32,32);
  cloth.wrapS=cloth.wrapT=T.RepeatWrapping;
  cloth.generateMipmaps=true;
  cloth.minFilter=T.LinearMipmapLinearFilter;cloth.magFilter=T.LinearFilter;
  cloth.colorSpace=T.SRGBColorSpace;cloth.needsUpdate=true;
  const material=new T.MeshBasicMaterial({map:cloth,transparent:true,side:T.DoubleSide,
    vertexColors:true,depthWrite:false,forceSinglePass:true});
  const mesh=g.mesh(material,'Sieť proti komárom');
  mesh.castShadow=mesh.receiveShadow=false;
  mesh.renderOrder=4;
  mesh.add(seams.mesh(mat,'Obšitie sieťky'));
  function dispose(){cloth.dispose();material.dispose();}
  return {mesh,rolled,dispose};
}

// Nominal 11 500 lm at the lens. Three's spotlight intensity is in cd.
// Integrate the smoothstep falloff over solid angle (uniform in cos θ)
// so the two mounting heights use the same total modelled light output.
function navigationLights(mat){
  const mesh=new T.Group();
  mesh.name='Nočná výstroj';
  const beamOrigin=new T.Group(),beamTarget=new T.Object3D();
  beamOrigin.name='Stred šošoviek LED';beamTarget.name='Os svetlometu';
  // Three uses inverse-square falloff for distance 0, without a far cutoff.
  const spot=new T.SpotLight(0xfff4e3,nominalCandela,0,lens().half,penumbra,2);
  spot.name='LED 11 500 lm';spot.position.set(0,0,0);spot.target=beamTarget;
  const dark=0x1d2529,steel=0x9ca5a5,rubber=0x13181b;
  const body=new Parts(),diodes=new Parts();
  // Finned aluminium housing and two rows of individual reflector cups.
  // Local -Z is the optical axis. The lens face is the photometric origin.
  body.block([0,0,.043],[.448,.080,.067],dark);
  body.block([0,0,.009],[.431,.068,.009],rubber);
  for(let i=-3;i<=3;i++)
    body.block([0,i*.011,.086],[.396,.004,.023],0x293337);
  for(const s of [-1,1]){
    body.block([s*.22,0,.044],[.016,.085,.077],0x2d3539);
    body.rod([s*.219,0,.046],[s*.243,0,.046],.013,steel,8);
    body.rod([s*.24,0,.046],[s*.247,0,.046],.009,dark,6);
    for(const y of [-.027,.027])
      body.rod([s*.22,y,.002],[s*.22,y,.007],.0035,steel,6);
    for(let i=0;i<12;i++){
      const x=(i-5.5)*.0348,y=s*.016;
      body.rod([x,y,.0015],[x,y,.006],.0145,i<2||i>9?0x9dacab:0xc2cbca,8,.011);
      body.rod([x,y,.001],[x,y,.002],.008,0xffdb89,8);
      const points=Array.from({length:8},(_,j)=>[x+.0134*sin(j*PI/4),y+.0134*cos(j*PI/4),0]);
      diodes.face(points,0xfff4e3);
    }
  }
  const lampMaterial=new T.MeshBasicMaterial({color:0xffffff,vertexColors:true,toneMapped:false});
  const light=diodes.mesh(lampMaterial,'Rozsvietené LED');
  light.castShadow=light.receiveShadow=false;
  beamOrigin.add(body.mesh(mat,'Dvojradová LED rampa'),light);

  const support=new Parts(),runs=[];
  const cable=(path,r=.005,col=rubber)=>{
    for(let i=1;i<path.length;i++)support.rod(path[i-1],path[i],r,col,6);
  };
  // Compact 12.8 V box on a rubber mat, strapped just ahead of the
  // aft thwart, with covered terminals and an inline fuse.
  const x=-.355,z=1.51;
  support.block([x,.071,z],[.2,.012,.242],rubber);
  support.block([x,.148,z],[.175,.148,.218],0x293e47);
  support.block([x,.222,z],[.182,.025,.225],dark);
  support.block([x,.162,z+.110],[.133,.075,.002],0xe4e4ca);
  support.block([x,.182,z+.112],[.132,.022,.002],0x287777);
  for(const s of [-1,1]){
    const post=z+s*.075;
    support.rod([x-.051,.232,post],[x-.051,.25,post],.014,steel,8);
    support.block([x-.051,.251,post],[.034,.021,.036],s>0?0xc63822:rubber);
    support.block([x+.093*s,.159,z],[.008,.175,.038],rubber);
  }
  support.block([x,.243,z],[.194,.01,.038],rubber);
  support.block([x+.039,.251,z],[.032,.009,.043],steel);
  cable([[x-.065,.249,z+.075],[x-.122,.232,z+.075],[-.508,.19,1.475]],.005,0xa63321);
  cable([[x-.065,.249,z-.075],[-.492,.201,1.382],[-.512,.175,1.382]]);
  support.block([-.51,.183,1.433],[.024,.033,.086],0x333837);
  support.block([-.51,.2,1.433],[.018,.006,.053],0xb5522c);
  cable([[-.51,.18,1.41],[-.521,.167,.63],[-.519,.171,-.33],[-.475,.197,-.98],[-.39,.366,-1.45]],.006);
  runs.push([support.pos.length/3,3]);
  // Low foot on the foredeck. In the OBJ the local half-width here is
  // 171 mm, with a deck height of 409 mm and a centreline mooring cleat.
  for(const s of [-1,1]){
    support.block([s*.117,.414,-2.07],[.049,.017,.087],steel);
    support.block([s*.117,.459,-2.07],[.019,.083,.045],dark);
    support.block([s*.231,.531,-2.07],[.009,.061,.039],dark);
  }
  support.block([0,.498,-2.07],[.471,.012,.045],dark);
  cable([[-.39,.366,-1.45],[-.341,.392,-1.653],[-.187,.415,-1.944],
    [-.117,.431,-2.046],[-.116,.494,-2.03],[-.164,.544,-2.019]]);
  runs.push([support.pos.length/3,1]);
  // A freestanding arch forward of the canopy also works with no fabric.
  for(const s of [-1,1]){
    const foot=s*.357;
    support.block([foot,.371,-1.46],[.085,.019,.082],steel);
    support.rod([foot,.373,-1.46],[s*.32,1.419,-1.46],.014,steel,9);
    support.rod([s*.318,.394,-1.751],[s*.344,.771,-1.46],.009,steel,7);
    support.rod([foot,.373,-1.46],[s*.354,.45,-1.46],.02,dark,8);
    support.rod([s*.321,1.38,-1.46],[s*.32,1.43,-1.46],.021,dark,8);
    support.block([s*.231,1.449,-1.46],[.009,.076,.039],dark);
  }
  support.rod([-.326,1.417,-1.46],[.326,1.417,-1.46],.014,steel,9);
  cable([[-.39,.366,-1.45],[-.36,.43,-1.445],[-.321,1.409,-1.445],
    [-.225,1.422,-1.43],[-.172,1.467,-1.41]]);
  runs.push([support.pos.length/3,2]);
  const frame=support.mesh(mat,'Akumulátor a držiak svetlometu');
  const select=selectParts(frame,runs);

  // Independent all-round white light, behind the trailing edge of the
  // canvas. It can remain on with the searchlight switched off or removed.
  const post=new Parts(),diffuser=new Parts();
  post.block([.52,.279,2.21],[.059,.063,.071],dark);
  post.rod([.52,.18,2.19],[.52,1.625,2.399],.012,steel,9,.009);
  post.rod([.52,1.582,2.392],[.52,1.634,2.399],.02,dark,10,.034);
  const diffuserRing=(y,r)=>[y,r,r,.52,2.399];
  diffuser.loft([diffuserRing(1.633,.031),diffuserRing(1.638,.034),diffuserRing(1.684,.034),
    diffuserRing(1.688,.031)],0xfffbec,12);
  post.rod([.52,1.687,2.399],[.52,1.703,2.399],.035,dark,12,.028);
  const mast=post.mesh(mat,'Žrď bieleho svetla');
  const white=diffuser.mesh(lampMaterial,'Biele svetlo 360°');
  white.castShadow=white.receiveShadow=false;
  mast.add(white);
  mesh.add(frame,beamOrigin,beamTarget,mast);
  let last,lastTilt,lastLift=0;
  const supportPoints=frame.geometry.attributes.position;
  const original=supportPoints.array.slice();
  function update(mount,beam,whiteLight,sternLift,half,angleDeg,tilt,flux,bowLift,archLift){
    const lift=mount==='bow'?bowLift:archLift;
    if(lift!==lastLift){
      // The battery stays on the floor. The long cable runs up to the
      // new deck, then both lamp frames move with it as rigid bodies.
      for(let i=0;i<supportPoints.count;i++){
        const z=original[3*i+2],f=Math.min(1,Math.max(0,(-z-.98)/.44));
        supportPoints.setY(i,original[3*i+1]+lift*f);
      }
      supportPoints.needsUpdate=true;
      frame.geometry.computeBoundingSphere();
      lastLift=lift;
      last=undefined;
    }
    mast.position.set(half,sternLift,0);
    const type=mount==='bow'?1:mount==='roof'?2:0;
    if(type!==last||tilt!==lastTilt){
      const high=type===2,angle=((high?3:2)+tilt)*PI/180;
      lastTilt=tilt;
      beamOrigin.position.set(0,(high?1.48:.554)+lift,high?-1.506:-2.116);
      beamOrigin.rotation.x=-angle;
      beamTarget.position.set(0,-65*sin(angle),-65*cos(angle)).add(beamOrigin.position);
      select(type);last=type;
    }
    mesh.visible=!!(type||whiteLight);
    mast.visible=!!whiteLight;
    beamOrigin.visible=type!==0;
    light.visible=!!(type&&beam);
    const optics=lens(angleDeg);
    spot.angle=optics.half;
    spot.intensity=flux/optics.solid;
    if(light.visible&&!spot.parent)beamOrigin.add(spot);
    else if(!light.visible&&spot.parent)spot.removeFromParent();
  }
  function dispose(){
    spot.removeFromParent();spot.dispose();lampMaterial.dispose();
  }
  return {mesh,update,dispose,beamOrigin,beamTarget};
}

const NO_GEAR=[];
export function makeBoat(){
  const root=new T.Group();
  root.name='Člnota';
  const base=readParts(),cloth=readParts(rig),cover=readParts(canopy);
  const texture=paintSheet();
  const solid=new T.MeshStandardMaterial({vertexColors:true,map:texture,side:T.DoubleSide,
    roughness:.74,metalness:.015});
  const outboard=motor(base,solid),flag=ensign(solid);
  const crew=buildCrew(new Parts(true),base.padla,solid,plan,center);
  const tiller=new T.Vector3(),pivot=new T.Vector3(0,0,center-motorShape.swivel);
  const sail=fitRig(cloth,false,solid),roof=fitRig(cover,true,solid);
  const blade=leeboard(solid);sail.mesh.add(blade.mesh);
  const navigation=navigationLights(solid),screen=canopyNet(solid);
  roof.mesh.add(screen.mesh,screen.rolled);
  const surface={normal:new T.Vector3(),offset:0};
  const inverse=new T.Quaternion();
  let body,flood,upgrades,mask,floats,hullSelect,dims;
  let sternLift,sternHalf,bowLift,archLift;
  // Only rebuild the affected batches when one of the workshop controls
  // actually changes. Keep the rig, crew, lights and motor throughout.
  function installHull(d){
    const changed=Object.keys(standardDimensions).some(k=>d[k]!==standardDimensions[k]);
    dims=changed?d:standardDimensions;
    const shape=adjustedHull(base,dims);
    const width=hullWidths(shape);
    const old=body?[body,flood.mesh,upgrades.mesh,floats.mesh,mask]:null;
    const half=dims.widthExtra*.5,lift=dims.heightExtra;
    sternHalf=half;sternLift=lift;
    if(dims.planV2){
      const [,edge,w]=hullProfile(dims).rail[0];
      sternHalf=w-.6;sternLift=edge-motorNotch.level;
    }
    bowLift=deckRise(4.35,dims);archLift=deckRise(3.74,dims);
    body=hull(shape,solid,width,dims,sternHalf,sternLift);
    const {tankStart,tankEnd}=body.userData.fittings;
    hullSelect=selectParts(body,[[tankStart,1],[tankEnd,2],[body.geometry.attributes.position.count,1]]);
    floats=slidingFloats(body,solid,half);
    upgrades=fittedGear(solid,width,dims);
    flood=bilge(width,sternLift);
    mask=waterMask(width,sternLift,dims.planV2);
    roof.mesh.position.y=sternLift;
    sail.fit(dims);
    flag.mesh.position.set(-sternHalf,sternLift,0);
    surface.planV2=dims.planV2;
    surface.widthExtra=dims.widthExtra;
    surface.heightExtra=lift;
    if(old){
      const next=[body,flood.mesh,upgrades.mesh,floats.mesh,mask];
      for(let i=0;i<old.length;i++){
        const mesh=old[i],index=root.children.indexOf(mesh);
        root.remove(mesh);root.add(next[i]);
        if(index!==-1)root.children.splice(index,0,root.children.pop());
        mesh.geometry.dispose();
        if(mesh.material!==solid)mesh.material.dispose();
      }
    }else root.add(body,outboard,flag.mesh,crew.mesh,sail.mesh,roof.mesh,flood.mesh,upgrades.mesh,navigation.mesh,floats.mesh,mask);
  }
  installHull(standardDimensions);
  let prev='';
  function update({time=0,dt=0,mode='paddle',speed=0,steer=0,lean=0,wind=0,
    showCrew=true,people=3,firstPerson=false,resting=false,reverse=false,
    seat=0,crewInput=null,trimA=0,trimB=0,trimC=0,canopy=false,net=false,
    lightbar=null,beam=false,whiteLight=false,lampAngle=36,lampTilt=0,lumens=11500,
    planV2=false,widthExtra=0,heightExtra=0,ribHeight=20,skin=9,ribWidth=45,ribSpace=250,
    draft:loadedDraft,litres,slope,mast=0,tankOffset=0,leftWave=0,rightWave=0,bowWave,middleWave,
    motorOn=mode==='motor',paddleOn=mode==='paddle',
    tanks=true,motorFitted=true,boom,board,water=0,stroke=.6,gear=NO_GEAR,bailing=0}={}){
    if((planV2===true)!==dims.planV2||widthExtra!==dims.widthExtra||heightExtra!==dims.heightExtra||skin!==dims.skin||
       ribHeight!==dims.ribHeight||ribWidth!==dims.ribWidth||ribSpace!==dims.ribSpace){
      const next=dimensions({planV2,widthExtra,heightExtra,skin,ribHeight,ribWidth,ribSpace});
      if(Object.keys(next).some(k=>next[k]!==dims[k]))installHull(next);
    }
    hullSelect(tanks?3:1);
    floats.update(tanks,tankOffset);
    outboard.visible=!!motorFitted;
    const running=!!(motorOn&&motorFitted);
    // Motor and sail do not preclude paddling. Only the helmsman has to
    // stow his own blade when his right hand is needed at the tiller.
    const rowing=!!paddleOn&&people>Number(running);
    // Rotate around the clamp, then solve the helmsman's elbow to the grip.
    outboard.rotation.y=running?steer*motorShape.steering:0;
    outboard.position.copy(pivot).applyQuaternion(outboard.quaternion).negate().add(pivot);
    outboard.position.y=running&&!resting?.0017*sin(time*72):0;
    tiller.set(.289,.344,2.101).applyQuaternion(outboard.quaternion).add(outboard.position);
    sail.mesh.visible=mode==='sail'||mode==='reef';
    roof.mesh.visible=mode==='roof'||(canopy&&!sail.mesh.visible);
    // Keep the side panels tied up while arms or a bailer cross the rail.
    // In neutral the blades are parked inside before the screen is lowered.
    let open=showCrew&&people>0&&(bailing>0||(!crewInput&&rowing&&!resting));
    if(showCrew&&crewInput)for(let i=0;i<people;i++){
      const p=crewInput[i];
      if(p?.bailing>0||(rowing&&(i!==0||!running)&&p?.stroke>.014))open=true;
    }
    screen.mesh.visible=!!(roof.mesh.visible&&net&&!open);
    screen.rolled.visible=!!(roof.mesh.visible&&net&&open);
    navigation.update(lightbar,beam,whiteLight,sternLift,sternHalf,lampAngle,lampTilt,lumens,bowLift,archLift);
    flood.update(time,water,root.quaternion,litres,slope);
    upgrades.update(gear,sail.mesh.visible,motorFitted);
    // A calm, level water surface in world axes is a tilted plane in the
    // boat's coordinates. The reference OBJ origin sits at full-load draft.
    // The caller can supply instantaneous draft including local wave heave.
    surface.normal.set(0,1,0).applyQuaternion(inverse.copy(root.quaternion).invert());
    surface.offset=Number.isFinite(loadedDraft)?loadedDraft-draft:0;
    surface.leftWave=leftWave;surface.rightWave=rightWave;
    surface.bowWave=bowWave;surface.middleWave=middleWave;
    const inactive=mode==='motor'||mode==='paddle'?'neutral':mode;
    const motion=rowing&&!screen.mesh.visible?'paddle':inactive;
    crew.update(time,dt,motion,speed,steer,lean,stroke,bailing,
      gear.includes('paddle'),showCrew?people:0,firstPerson,resting,reverse,tiller,
      seat,crewInput,trimA,trimB,surface,running,trimC);
    flag.update(time,abs(speed),wind);
    if(sail.mesh.visible){
      sail.update(time,wind,mode==='reef',prev==='sail'||prev==='reef'?dt:1,boom,mast);
      blade.update(board,dims.widthExtra*.5,boom,wind);
    }
    prev=mode;
  }
  update();
  function dispose(){
    root.removeFromParent();
    root.traverse(m=>{m.geometry?.dispose();m.skeleton?.dispose();});
    screen.dispose();navigation.dispose();texture?.dispose();solid.dispose();flood.mesh.material.dispose();mask.material.dispose();
    root.clear();
  }
  return {root,update,dispose,eye:crew.eye,paddleTips:crew.tips,paddleDepths:crew.depths,
    beamOrigin:navigation.beamOrigin,beamTarget:navigation.beamTarget};
}
