import * as T from 'three';
import shell from '../../../model/cln-padla.obj';
import rig from '../../../model/cln-plachta.obj';
import canopy from '../../../model/cln-strecha.obj';
import plan from '../../../model/cln-data.json' with {type:'json'};
import { buildCrew } from './crew.js';
import { Parts } from './parts.js';

const {sin, cos, PI, abs, sign} = Math;
const tau = PI * 2, center = plan.rozmery.dlzka / 2 - .07;
const draft = plan.rozmery.ponor_plny;
const local = ([x,y,z]) => [z, y - draft, center - x];
const blend = (a,b,f) => a.map((v,i)=>v+(b[i]-v)*f);
const paint = (color,k) => new T.Color(color).multiplyScalar(k);

// The reference exports use OBJ polygons, in metres with the bow on +X.
// Retain the named parts so each rig can share the same boat and crew.
function readParts(text) {
  const vertices = [null], parts = {};
  let list;
  for (const l of text.split('\n')) {
    if (l.startsWith('v ')) vertices.push(l.slice(2).trim().split(/\s+/).map(Number));
    if (l.startsWith('o ')) list = parts[l.slice(2).trim()] = [];
    if (l.startsWith('f ')) list.push(l.slice(2).trim().split(/\s+/).map(i=>vertices[parseInt(i,10)]));
  }
  return parts;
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
  // Fabric print shared between the full sail and its reefed form.
  rect('#f16d34',469,179,491,324);
  rect('#eb5b21',469,179,491,58);
  rect('#ffb754',469,237,491,7);
  rect('#fff3cb',469,244,491,133);
  rect('#ffd57e',469,377,491,7);
  c.save();c.translate(714,322);c.scale(1,.402);
  c.fillStyle='#202e32';
  c.beginPath();c.moveTo(-124,30);c.lineTo(-53,-63);c.lineTo(-30,-34);
  c.lineTo(15,-110);c.lineTo(66,-40);c.lineTo(82,-60);c.lineTo(141,30);c.fill();
  c.fillStyle='#fff3cb';
  c.beginPath();c.moveTo(-14,-39);c.lineTo(15,-89);c.lineTo(43,-48);c.lineTo(19,-62);c.lineTo(18,-45);c.lineTo(10,-53);c.fill();
  c.strokeStyle='#202e32';c.lineWidth=13;
  for(let j=0;j<2;j++){
    c.beginPath();for(let x=-118;x<124;x++)c.lineTo(x,56+j*23+sin(x*.09)*6);c.stroke();
  }
  c.restore();
  for(let k=0;k<6800;k++)rect(k%2?'#ffffff19':'#532b2414',470+rand()*486,180+rand()*316,1+rand()*3,rand()*1.7);
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;
  return tex;
}

function floatTanks(g,faces){
  const strap=0x202929;
  // Each exported canister is four planes. Follow its real bounds, replacing
  // the open planes with closed moulded shells, screw caps and lashings.
  for(let i=0;i<faces.length;i+=4){
    const pts=faces.slice(i,i+4).flat().map(local);
    const bounds=[0,1,2].map(n=>[Math.min(...pts.map(p=>p[n])),Math.max(...pts.map(p=>p[n]))]);
    const [x,y,z]=bounds.map(([a,b])=>(a+b)*.5);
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

function luggage(g,x,y,z,w,d,col){
  g.loft([
    [y,w*.92,d*.9,x,z,0x373a2e],
    [y+.042,w,d,x,z,col],
    [y+.176,w*.95,d*.95,x+.008,z,col],
    [y+.224,w*.8,d*.76,x,z-.01,paint(col,1.1)]
  ],col,10,.42);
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
      g.quad(p(a,u),p(a,v-.004),p(b,v-.004),p(b,u),c);
      g.quad(p(a,v-.004),p(a,v),p(b,v),p(b,v-.004),0x483120);
    }
  }
}

function hull(parts,mat,width){
  const g=new Parts();
  for(const points of parts.trup){
    if(points.every(p=>p[1]>.19)){
      g.face(points.map(local),0xc78849);
      continue;
    }
    const high=points.some(p=>p[1]>.19);
    const star=points.some(p=>p[2]>.01);
    const uv=high?points.map(([x,y])=>{
      const u=(x+.07)/4.7;
      return [5+1014*(star?u:1-u),(star?0:84)+(y>.19?1.5:80)];
    }):null;
    const q=points.map(local);
    g.face(q,high?0xffffff:0x263e40,uv);
    if(high&&points[0][0]<3.72){
      const inside=q.map(([x,y,z])=>[x*.98,y,z]);
      g.face(inside,0xb47845);
      g.quad(q[0],q[1],inside[1],inside[0],0x714327);
    }
  }
  for(const [id,col] of Object.entries({drevo_tmave:0x8c4c26,dno:0x502f21,
    zrkadlo:0xd9c4a0,lavice:0xc38b51,preglejka:0xb98043})){
    for(const f of parts[id]){
      const q=f.map(local);
      if(id==='lavice'||id==='preglejka'){
        for(const v of q){
          if(v[1]<.04)v[1]=.042;
          v[0]=sign(v[0])*width(v[2],v[1])*.99;
        }
      }
      g.face(q,col);
    }
  }
  g.block([0,.27,center+.070],[1.235,.051,.056],0x85451e);
  g.block([0,.027,center-.001],[.917,.18,.036],0x483225);
  // Brass corners and a second reinforcing strake on the transom.
  for(const s of [-1,1]){
    g.quad([s*.601,.265,2.353],[s*.57,.265,2.353],[s*.455,-.001,2.307],[s*.481,-.001,2.307],0x8e5732);
    g.rod([s*.497,.183,2.32],[s*.497,.183,2.35],.012,0x7d7462);
  }
  g.block([0,.191,center+.073],[.36,.213,.044],0x814729);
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
  for(const s of [-1,1]){
    // stern handles and mooring ears
    g.block([s*.418,.3,2.351],[.138,.022,.047],0x243136);
    g.block([s*.418,.316,2.351],[.060,.019,.022],0x394147);
    g.block([s*.418,.331,2.351],[.132,.014,.025],0x938776);
    for(const k of [-1,1])g.rod([s*.421+k*.057,.236,2.338],[s*.421+k*.057,.236,2.36],.011,0x343435,7);
  }
  // Keep the vertex ranges so the offline GLB can unpack the fittings
  // without introducing draw calls in the game.
  const tankStart=g.pos.length/3;
  floatTanks(g,parts.kanistre);
  const tankEnd=g.pos.length/3;
  luggage(g,.353,.068,1.077,.127,.218,0x636749);
  luggage(g,-.356,.067,-.287,.124,.188,0x8e783e);
  // Transverse tarp roll, bound to the bow.
  g.rod([-.288,.495,-1.62],[.288,.495,-1.62],.118,0x545e48,11);
  for(const s of [-1,1]){
    g.rod([s*.138,.495,-1.62],[s*.176,.495,-1.62],.123,0x1e2b27,11);
    g.rod([s*.265,.495,-1.62],[s*.277,.495,-1.62],.118,0x333e32,11);
    g.rod([s*.162,.5,-1.5],[s*.32,.374,-1.523],.009,0x493d28,6);
  }
  g.block([0,.411,-2.059],[.135,.045,.099],0x273333);
  g.block([0,.449,-2.059],[.078,.04,.055],0x67675f);
  for(let k=0;k<2;k++){
    const y=.42+k*.014;
    for(let i=0;i<15;i++){
      const p=a=>[.102*sin(a),y-.037*cos(a),-1.865+.106*cos(a)];
      g.rod(p(i*tau/15),p((i+1)*tau/15),.009,0xcfac74,4);
    }
  }
  // Short, raked ensign staff. The cloth is animated separately.
  const staffStart=g.pos.length/3;
  g.rod([-.513,.167,2.19],[-.568,1.055,2.426],.014,0x86572d,7,.011);
  g.rod([-.55,.797,2.358],[-.57,1.053,2.426],.012,0xd3a85e,7);
  g.ball([-.57,1.059,2.427],[.023,.022,.023],0xe9b657,7,3);
  const mesh=g.mesh(mat,'Člnota • trup a výstroj');
  mesh.userData.fittings={tankStart,tankEnd,tankCount:parts.kanistre.length/4,staffStart};
  return mesh;
}

function motor(parts,mat) {
  const g=new Parts();
  const bounds=parts.motor.flat().map(local);
  const y0=Math.min(...bounds.map(p=>p[1]));
  const y1=Math.max(...bounds.map(p=>p[1]));
  const z=(Math.max(...bounds.map(p=>p[2]))+Math.min(...bounds.map(p=>p[2])))*.5;
  for(const f of parts.motor_noha)g.face(f.map(local),0x212b32);
  g.loft([[-.17,.029,.064,0,z,0x1a292b],[.124,.049,.051,0,z,0x2c363a],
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
  return g.mesh(mat,'Dvojtakt • 5 koní');
}

function fitRig(parts,roof,mat) {
  const g=new Parts();
  const colors={stoziar:0x9ea5a4,pvc:0x3e5557,laty_lana:0xe8c491,acka:0x606966};
  for(const [id,col] of Object.entries(colors)){
    for(const f of parts[id]||[]){
      if(roof&&id==='laty_lana'&&f.some(v=>v[0]>5))continue;
      g.face(f.map(local),col);
    }
  }
  if(!roof){
    for(const f of parts.drevo_tmave){
      if(f.some(v=>v[1]>1.1)||f.every(v=>abs(v[0]-2.8)<.065))g.face(f.map(local),0x965129);
    }
    for(const f of parts.preglejka){
      if(f.some(v=>v[0]<2.31))g.face(f.map(local),0x825131);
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
  let bend=-1,fold=1;
  function update(t,wind,reef,dt){
    const target=wind>0?1:-1;
    const turn=(target===bend?0:1-Math.exp(-dt*5));
    bend+=(target-bend)*turn;
    const fraction=reef?plan.plachta.zmensena_m2/plan.plachta.plocha_m2:1;
    fold+=(fraction-fold)*(1-Math.exp(-dt*9));
    const flex=.004+.018*Math.min(1,abs(wind)/22);
    const angle=(bend+1)*-.60;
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
      const l=z-(center-2.8);
      // Horizontal rotation about the mast, with a small billow in the leech.
      const gust=flex*Math.min(1,abs(l))*sin(t*3.1+z*2.82+y*1.16);
      attr.array[i]=x*cs-l*sn+gust;
      attr.array[i+1]=y>y0?y0+(y-y0)*fold:y;
      attr.array[i+2]=center-2.8+x*sn+l*cs;
    }
    attr.needsUpdate=true;
    mesh.geometry.computeVertexNormals();
  }
  return {mesh,update};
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

function bilge(width) {
  const g=new Parts();
  const rails=[-1.417,-1.12,-.915,-.58,-.32,.1,.374,.686,1.07,1.673];
  for(let i=1;i<rails.length;i++){
    const a=rails[i-1],b=rails[i];
    const r=width(a,.10)*.973,s=width(b,.10)*.973;
    g.quad([-r,0,a],[r,0,a],[s,0,b],[-s,0,b],0x508996);
  }
  // Blend on top of the opaque interior, before the river depth mask.
  const m=g.mesh(new T.MeshPhongMaterial({vertexColors:true,opacity:.8,depthWrite:false,side:T.DoubleSide,
    blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor}),'Voda v člne');
  m.castShadow=false;
  m.renderOrder=.5;
  return m;
}

function waterMask(width){
  // Close the opening just under the gunwales for the water pass only.
  // The river (order 2) can still wash over a submerged rail in a hard turn.
  const g=new Parts(),y=.244;
  const p=(s,z)=>[s*width(z,y)*.989,y,z];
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
function fittedGear(mat,width){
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
    for(let i=1;i<pipe.length;i++)g.rod(pipe[i-1],pipe[i],.023,0xd8d4b8,7);
    g.block([.627,.328,1.48],[.042,.059,.054],0x272d2e);
    g.rod([.752,.297,1.48],[.774,.274,1.48],.027,0x242a2c,7);
  });
  section('prop',()=>{
    // Brass propeller and the matching gold identification bands.
    g.rod([0,-.116,2.472],[0,-.116,2.592],.029,0xe0a44c,9,.022);
    for(let j=0;j<3;j++){
      const a=j*tau/3;
      const p=(r,t,z)=>[cos(a+t)*r,sin(a+t)*r-.116,z];
      g.quad(p(.01,0,2.527),p(.099,.106,2.521),p(.089,.72,2.56),p(.014,.94,2.551),0xe5a344);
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
  function update(gear,sailing){
    let mask=0;
    for(let i=0;i<ranges.length;i++){
      const {name}=ranges[i];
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

const NO_GEAR=[];
export function makeBoat(){
  const root=new T.Group();
  root.name='Člnota';
  const base=readParts(shell),cloth=readParts(rig),cover=readParts(canopy);
  const texture=paintSheet();
  const solid=new T.MeshLambertMaterial({vertexColors:true,map:texture,side:T.DoubleSide});
  const width=hullWidths(base);
  const body=hull(base,solid,width),outboard=motor(base,solid),flag=ensign(solid),flood=bilge(width);
  const crew=buildCrew(new Parts(),base.padla,solid,plan,center);
  const sail=fitRig(cloth,false,solid),roof=fitRig(cover,true,solid);
  const upgrades=fittedGear(solid,width),mask=waterMask(width);
  root.add(body,outboard,flag.mesh,crew.mesh,sail.mesh,roof.mesh,flood,upgrades.mesh,mask);
  let prev='';
  function update({time=0,dt=0,mode='paddle',speed=0,steer=0,lean=0,wind=0,showCrew=true,water=0,stroke=.6,gear=NO_GEAR,bailing=0}={}){
    crew.mesh.visible=!!showCrew;
    sail.mesh.visible=mode==='sail'||mode==='reef';
    roof.mesh.visible=mode==='roof';
    flood.visible=water>1;
    if(flood.visible){
      flood.position.y=.068+water*.00142+.003*sin(time*4);
      flood.rotation.z=lean*.032;
    }
    upgrades.update(gear,sail.mesh.visible);
    if(crew.mesh.visible)crew.update(time,dt,mode,speed,steer,lean,stroke,bailing,gear.includes('paddle'));
    flag.update(time,speed,wind);
    if(sail.mesh.visible)sail.update(time,wind,mode==='reef',prev==='sail'||prev==='reef'?dt:1);
    outboard.position.y=mode==='motor'?.002*sin(time*72):0;
    prev=mode;
  }
  update();
  function dispose(){
    root.removeFromParent();
    root.traverse(m=>{m.geometry?.dispose();m.skeleton?.dispose();});
    texture?.dispose();solid.dispose();flood.material.dispose();mask.material.dispose();
    root.clear();
  }
  return {root,update,dispose};
}
