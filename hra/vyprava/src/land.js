import * as T from 'three';
import {axis,breadth,slope,bridge} from './voyage.js';
import {rng,clamp,smooth,mix} from './route.js';
import {Batch,shade,choose,tree,stones,signPanel,opaque,unlit} from './geometry.js';
import {landmark} from './landmarks.js';
const {sin,cos,abs,PI}=Math;
const autumn=[2,5,6,9,12];
const forest=[0x24493d,0x27513a,0x4d693d,0x385944,0x486541,0x5c713b,0x364732];
const rock=[0x606360,0x676056,0x84806b,0x7d7a6c,0x575958,0x635f56,0x99927e];
const paint=[0xd5c4a0,0xcebba0,0xa9b8ab,0xe6cf9c,0xbb9577,0xbda78a];
function cottage(b,glass,x,z,h,side,r,night,town=false){
 const w=h*(town?.65:1.55),l=h*(town?.85:1.8);
 const wall=choose(paint,r),roof=choose([0xa96040,0x793f2f,0x643e34,0x43535c],r);
 b.box(x,h*.5,z,w,h,l,wall);
 b.box(x,h+.07,z,w+.36,.24,l+.3,0x635a51);
 if(town){
   b.box(x,h+.52,z,w*.54,.95,l*.50,0x808689);
   b.box(x,h+.06,z,w+.15,.4,l+.18,roof);
 }else{
   const a=[x-w*.5-.24,h+.17,z-l*.5-.26],d=[x-w*.5-.24,h+.17,z+l*.5+.26],e=[x+w*.5+.24,h+.17,z+l*.5+.26],f=[x+w*.5+.24,h+.17,z-l*.5-.26];
   const p=[x,h*1.41,z-l*.5-.26],q=[x,h*1.41,z+l*.5+.26];
   b.q(a,p,q,d,roof);b.q(p,f,e,q,shade(roof,.9));b.t(d,q,e,wall);b.t(a,p,f,wall);
   b.box(x+.25*w,h*1.26,z-.21*l,.42,.3*h,.43,0x7f5a46);
 }
 const dir=-side;
 for(let j=0;j<h-1.6;j+=3.05){
   for(let i=1.35;i<l-.8;i+=town?2.45:2.92){
     const glow=night&&r()>.40;
     (glow?glass:b).q([x+dir*(w/2+.03),j+1,z+i-l/2-.55],[x+dir*(w/2+.03),j+2.25,z+i-l/2-.55],[x+dir*(w/2+.03),j+2.25,z+i-l/2+.55],[x+dir*(w/2+.03),j+1,z+i-l/2+.55],glow?0xffbe61:0x3f5154);
   }
   for(let i=1.35;i<w-.7;i+=2.66){
      const zz=z+l/2+.032,xx=x+i-w/2;
      const glow=night&&r()>.4;
      (glow?glass:b).q([xx-.52,j+1,zz],[xx+.52,j+1,zz],[xx+.52,j+2.25,zz],[xx-.52,j+2.25,zz],glow?0xffc97e:0x455662);
   }
 }
}
function dock(b,lamp,x,z,side,n=5){
 const board=0x9d7751;
 for(let i=0;i<n;i++){
   const xx=x-side*i*.46;
   b.box(xx,.55,z,.441,.16,3,shade(board,1.08-(i%3)*.10));
   if(i%4===0)for(const dz of [-1.57,1.57]){
      b.pole(xx,z+dz,.12,2.1,0x4b372a,-.67);b.pole(xx,z+dz,.128,.16,0xd4c19b,1.22);
   }
 }
 const xx=x-side*(n-1)*.46;
 b.pole(xx,z-1.5,.07,2.2,0x3b4141,.88);
 lamp.box(xx,3.10,z-1.5,.26,.42,.26,0xffd385);
}
function reed(b,x,z,h,r,side){
 const c=choose([0x73853d,0x8c913d,0xa19a41,0x545e2e,0x6a7641],r);
 for(let i=0;i<8;i++){
   const a=x+r()*.62,l=z+.88*r(),d=h*(.55+r()*.58);
   b.t([a,-.07,l],[a+.15,.02,l+.10],[a-side*r()*.62,d,l+(.5-r())*.75],c,.77+r()*.53);
   if(i===2)b.pole(a,l,.027,d*1.14,0x745228,.05,.024,3);
 }
}
function ridge(b,side,d,x0,y0,height,step,r,back=false){
 const w=step*(.77+.28*r()),h=height;
 const col=choose(back?forest:rock,r);
 const a=[x0,y0,-d-w*.12],p=[x0+side*(4+r()*6),y0+h*.55,-d+.25*step],c=[x0+side*(9+r()*12),y0+h,-d-.1*step];
 const e=[a[0]+side*r()*4,y0,-d-step*1.5],f=[p[0]+side*(r()-.5)*8,y0+h*(.38+r()*.3),-d-step*1.32],g=[c[0]+side*(r()-.5)*8,y0+h*.9,-d-step*1.15];
 b.t(a,p,e,col,.77);b.t(p,f,e,col,.93);b.t(p,c,g,col);b.t(g,f,p,col,.82);
 for(let j=0;j<4;j++){
    const dx=r()*6,xx=x0+side*(dx+2.3),zz=-d-r()*step,yy=y0+h*(.30+r()*.18);
    b.blob(xx,yy,zz,2.5+r()*4,yy-y0+2.8,w*.41,choose(rock,r),r,5,.24);
 }
}
function mountainBackdrop(s,b,side,r){
 const gorge=s.biome==='gorge',bluff=s.biome==='bluff';
 if(['coast','delta'].includes(s.biome))return;
 for(let i=0;i<3;i++){
    let last;
    for(let d=-220;d<s.len+320;d+=13){
      const x=side*(88+i*57+sin(.055*d+side*2)*16+r()*5);
      const h=(gorge?64:bluff?35:s.biome==='city'?20:9)*(1+i*.36);
      const next=[x,h*(.58+.22*sin(.063*d+side*3+i*8)+.39*r()),-d];
      const base=[x-side*36,-4,-d];
      if(last){
        b.t(last.base,last.next,next,i?0x46656a:0x364f41);
        b.t(last.base,next,base,i?0x546d72:0x3d5a48);
      }
      last={base,next};
    }
 }
}
function getBank(s,d,side,r){
 const w=breadth(s,d),x=axis(s,d)+w*side;
 const Y=(v,h)=>[x+side*v,h,-d];
 const low=['delta','coast','wetland'].includes(s.biome);
 const high=s.biome==='gorge'||s.biome==='bluff';
 let hill=(.42+.4*sin(d*.031+side)+.18*sin(d*.12))*2;
 if(high)hill*=s.biome==='gorge'?19.6:9.1;
 const land=high?hill+9:low?.43:1.2+hill;
 return [Y(-1.6,-1.23),Y(-.05,.08),Y(1.38+r()*.66,low?.40:.72),Y(4.4,low?.83:1.35),Y(10,high?4.6:low?.85:1.75),Y(21,land),Y(46,land*1.52),Y(84,land*1.88),Y(127,land*1.92)];
}
function postAt(s,d,side,offset){return axis(s,d)+side*(breadth(s,d)+offset)}
export function shoreSign(group,s,text,d,side,w=5,h=1.45){
 const angle=-Math.atan(slope(s,d))-.32*side;
 const panel=signPanel(text,w,h,{bg:'#173b3d',color:'#f9e6b5',pad:44,size:83,border:true});
 panel.rotation.y=angle;
 const x=postAt(s,d,side,1.04);
 panel.position.set(x,2.49,-d);group.add(panel);
 const b=new Batch();
 for(const a of [-1,1])b.pole(x+cos(angle)*a*w*.33,-d-sin(angle)*a*w*.33,.079,3,0x5b4632,-.12);
 group.add(b.mesh());
}
export function generateBanks(course){
 const {s,marks}=course, group=new T.Group();
 const a=new Batch(),r=rng(1134+s.i*193);
 const landMat=opaque(),litMat=unlit();
 const gorge=s.biome==='gorge',low=['delta','coast','wetland'].includes(s.biome),city=s.biome==='city',industry=s.biome==='industry';
 const end=s.biome==='coast'?s.len+60:s.len+260;
 for(const side of [-1,1]){
   mountainBackdrop(s,a,side,r);
   let last=null;
   for(let start=-114;start<end;start+=90){
     const b=new Batch(),glass=new Batch(),soil=new Batch();
     for(let k=0;k<30;k++){
       const d=start+k*3;
       if(d>end)break;
       const next=getBank(s,d,side,r),w=breadth(s,d);
       const free=(pad)=>!marks.some(m=>m.side===side&&abs(m.d-d)<(m.kind==='parliament'?40:m.kind==='golubac'?26:19)+pad&&!bridge(m.kind));
       const beach=s.biome==='coast'&&d>s.len*.75;
       if(last)for(let j=0;j<next.length-1;j++){
         const col=beach?0xd4bc8e:j===0?0x7a8677:j===1?(gorge?0x716c5c:0xb8a47a):j===2?(low?0x828746:0x778040):
          (gorge&&j>3?choose(rock,r):j<5?0x637b43:0x496334);
         soil.t(last[j],next[j],next[j+1],col,.96+.10*r());
         soil.t(last[j],next[j+1],last[j+1],col,.94+.15*r());
       }
       last=next;
       const x=axis(s,d)+side*w;
       if(r()<.66&&!beach)stones(b,x+side*r()*1.5,.03,-d,r()*.67+.22,r);
       if(gorge&&d%9===0&&free(3)){
         const h=13+10*(1+sin(.073*d+side)) + 14*r();
         ridge(b,side,d,x+side*(4.5+r()*2),-.6,h,10,r);
         if(r()<.75)tree(b,x+side*13,h*.81,-d,5.5+r()*5,r,'pine');
       }
       if(!beach&&r()<(low?.89:.39))for(let j=0;j<(low?3:1);j++)reed(b,x+side*(r()*1.2-.41),-d+j,low?1.55:.93,r,side);
       const urban=((city&&d>s.len*.40)||industry&&d>s.len*.6);
       if(!beach){
        if(!gorge&&r()<(urban?.13:.61)&&free(2)){
          const h=3.35+r()*(low?7.2:10.1);
          const kind=r()<.36?'poplar':'broad';
          tree(b,x+side*(2.5+r()*4),low?.59:1,-d,h,r,kind,autumn.includes(s.i)&&r()<.52);
        }
        if(!urban&&free(0)&&r()<.73&&!gorge){
          const c=choose(forest,r);
          b.blob(x+side*2.85,.99,-d,1.44,.63+r()*1.27,1.9,c,r,5);
        }
        for(let band=0;band<3;band++){
          if(urban||gorge||band===0&&!free(0)||r()>.64)continue;
          const dx=9+r()*9+13*band;
          const px=x+dx*side;
          if(band===0&&d%27===0&&r()<.5)cottage(b,glass,px,-d,3+r()*3,side,r,s.night);
          else{
           const h=low?3+r()*6:6+r()*11;
           b.blob(px,low?h*.41+1:h*.5+2,-d,h*.45,h*.55,4.7,choose(forest,r),r,5);
           if(r()<.16)tree(b,px,1,-d,h*1.3,r,'poplar');
          }
        }
        if(urban&&d%12===0){
          if(free(6))cottage(b,glass,x+side*13,-d,6+r()*10,side,r,s.night,true);
          cottage(b,glass,x+side*(35+r()*15),-d,12+r()*24,side,r,s.night,true);
        }
        if(urban&&free(1)){
           b.box(x+side*2.8,.58,-d,4,1.45,3.03,0x857663);
           b.box(x+side*2.8,1.35,-d,4.15,.14,3.08,0xb9ac9c);
           if(d%15===0){
             b.pole(x+side*1.66,-d,.097,3.86,0x284142,1.2);
             glass.pole(x+side*1.66,-d,.22,.52,0xffd682,5.06);
           }
        }
        if(d>45&&d%87===0&&free(6)&&!gorge&&r()<.35)dock(b,glass,x+side*1,-d,side,4);
       }
     }
     if(b.count)group.add(b.mesh(landMat));
     if(soil.count)group.add(soil.mesh(landMat,false,true));
     if(glass.count)group.add(glass.mesh(litMat,false,false));
   }
 }
 if(a.count)group.add(a.mesh(landMat,false,false));
 const camp=new Batch(),glow=new Batch();
 dock(camp,glow,postAt(s,3,-1,1.33),-3,-1,7);
 if(s.biome!=='coast')dock(camp,glow,postAt(s,s.len-.8,1,.84),-s.len+.8,1,7);
 group.add(camp.mesh(landMat),glow.mesh(litMat,false,false));
 shoreSign(group,s,s.from.toLocaleUpperCase('sk'),22,-1,clamp(s.from.length*.62,4.9,10.5),1.75);
 if(s.biome!=='coast')shoreSign(group,s,s.to.toLocaleUpperCase('sk'),s.len-9,1,clamp(s.to.length*.62,5.35,11.4),1.75);
 const ticks=[];
 for(const m of marks){
    const g=landmark(m.kind,{width:m.w,night:s.night,side:m.side});
    const across=bridge(m.kind)||m.kind==='dam';
    g.position.set(axis(s,m.d)+(across?0:m.side*(m.w+.03)),0,-m.d);
    if(!across)g.rotation.y=-Math.atan(slope(s,m.d));
    group.add(g);
    if(g.userData.tick)ticks.push(g.userData.tick);
 }
 group.userData.tick=t=>{for(const tick of ticks)tick(t)};
 return group;
}
