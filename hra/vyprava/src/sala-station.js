import * as T from 'three';
import rails from '../assets/sala/rail.json' with {type:'json'};
import {skin,workshop} from './landmarks.js';
import {busFinish,parkedBuses} from './sala-bus.js';
import {busSize,busStands,standLength,stationYaw} from './sala-bus-layout.js';

// Local X follows the railway towards Trnovec. +Z faces the trains.
// The single transform at the bottom of the file also places the bus bays.
const {abs,cos,sin,hypot,PI}=Math;
const signs=[-1,1],zinc=0xb9bdbb,iron=0x3e4444,cream=0xe6e4d7;
const cornflower=0x6485b6,gutter=0x3463a1,blue=0x244d8a,white=0xf5f3e7;
const timber=17,lit=18,pavers=19,lane=20,locator=21;

// Extend the existing station pass. Extra surfaces share the town's noise
// atlas and night uniform. No web fonts, transparent passes or point lights.
const stationFinish=/* glsl */ `
  if (tag==17.) {
    // Individual boards with a rubbed seam on the timber soffit.
    float board=P.x/.104;
    float seam=clnJoint(.5-abs(fract(board)-.5),.041,localScale*.9);
    float knots=texture2D(clnWeather,P.xz*vec2(1.11,.145)).b-.5;
    float timberDetail=1.-smoothstep(.017,.105,localScale);
    float shade=clnRand(vec2(floor(board),4.))-.5;
    diffuseColor.rgb*=1.+knots*.37+timberDetail*(shade*.24-seam*.69);
    relief+=timberDetail*(knots*.0012-seam*.003);
    float bar=abs(fract((P.x+40.71)/12.5+.5)-.5)*12.5;
    totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.79,.52)*clnNight*(.53+.87*exp(-bar*bar*.43));
  } else if (tag==18. || tag==21.) {
    totalEmissiveRadiance+=diffuseColor.rgb*clnNight*(tag==18.?2.65:.53);
    patina=.43;
  } else if (tag==19. || tag==20.) {
    bool road=tag==20.;
    vec2 grid=road?vec2(3.72,4.52):vec2(.204,.121);
    vec2 coord=P.xz/grid;
    coord.x+=road?0.:.5*mod(floor(coord.y),2.);
    vec2 edge=(.5-abs(fract(coord)-.5))*grid;
    float seam=clnJoint(min(edge.x,edge.y),.0047,localScale*.56);
    float tile=clnRand(floor(coord))-.5;
    float fade=road?1.-smoothstep(.076,.48,localScale):detail;
    float q=min(abs(P.z+30.2),abs(P.z+45.74));
    float track=exp(-pow(abs(q-2.59),2.)*.62);
    float stem=abs(fract((P.x+59.42)/12.5+.5)-.5)*12.5;
    float row=min(min(abs(P.z+21.94),abs(P.z+37.8)),abs(P.z+55.24));
    float zone=1.-smoothstep(20.8,23.5,abs(P.x+40.72));
    float shadow=zone*exp(-row*row*.107);
    float contact=zone*exp(-1.56*(row*row+stem*stem));
    float weather=.37*small+.51*broad+chip*.35;
    diffuseColor.rgb*=1.+weather+fade*(tile*(road?.068:.21)-.38*seam);
    diffuseColor.rgb*=1.-(road?.145*track:0.)-.19*shadow-.29*contact;
    relief+=fade*(tile*.0027-.0052*seam)+chip*.0015;
    totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.79,.52)*clnNight*shadow*(.49-.028*stem);
  }
`;
function stationPaint(surface){
  const mat=surface.material;
  const compile=mat.onBeforeCompile;
  mat.side=T.DoubleSide;
  mat.customProgramCacheKey=()=> 'sala-station-v2';
  mat.onBeforeCompile=function(shader,renderer){
    compile.call(this,shader,renderer);
    const hook='#include <alphamap_fragment>';
    shader.fragmentShader=shader.fragmentShader.replace(hook,stationFinish+busFinish+'\n'+hook);
  };
  return workshop(true,surface);
}

// Upright railway lettering. Local glyph units are sixths of one capital.
// Stroke quads are batched alongside the supporting plate and remain legible
// at oblique angles. Their normals point outwards on either end of a canopy.
const letters={
  A:['06203056','1444'], E:['50000656','0343'], G:['51401001051646555333'],
  L:['000656'], R:['06004051524303','2356'], S:['514010010213435455461605'],
  V:['00263650'], Y:['002350','2326'], Z:['00500656'],
  1:['022026','0646'],2:['01104051520656'],3:['004051524323','435455461606'],
  4:['4046','400444'],5:['500003435455461605'],6:['50100105164655544303'],
  7:['005016'],8:['104051524313020110','134354554616050413']
};
const accent={Š:'S',Ľ:'L',Á:'A',Ž:'Z'};
function lettering(b,x,y,z,nx,nz,text,height,tone,tag=skin.paint,d=.468){
  const k=height/6;
  const left=-(7*text.length-2)*.5;
  const point=(u,v)=>[x+nz*u*k,y+(3-v)*k,z-nx*u*k];
  const previous=b.coat(tag);
  for(let i=0;i<text.length;i++){
    const char=text[i],glyph=letters[accent[char]??char];
    if(!glyph)continue;
    const origin=left+7*i;
    const mark=(a,h,c,j)=>{
      const m=d/(hypot(c-a,j-h)||1),du=(c-a)*m,dv=(j-h)*m;
      a+=origin-du*.38;c+=origin+du*.38;
      h-=dv*.38;j+=dv*.38;
      b.face(tone,[point(a-dv,h+du),point(c-dv,j+du),point(c+dv,j-du),point(a+dv,h-du)]);
    };
    for(const line of glyph){
      for(let j=2;j<line.length;j+=2)mark(+line[j-2],+line[j-1],+line[j],+line[j+1]);
    }
    if(char==='Š'||char==='Ž'){
      mark(.94,-2.14,2.52,-1.02);mark(2.52,-1.02,4.1,-2.14);
    }
    if(char==='Ľ')mark(2.98,-.25,2.11,1.63);
    if(char==='Á')mark(3.34,-2.27,1.99,-1.14);
  }
  b.coat(previous);
}
function townPlate(b,x,y,z,nx,nz,scale=1){
  const prev=b.coat(skin.paint);
  const plate=(Y,w,h,text,size)=>{
    b.box(x,Y,z,nx?.067:w,h,nz?.067:w,blue);
    lettering(b,x+.041*nx,Y-.047*scale,z+.041*nz,nx,nz,text,size,white,locator);
  };
  plate(y,2.36*scale,.82*scale,'ŠAĽA',.476*scale);
  plate(y-.77*scale,3.98*scale,.636*scale,'VÁGSELLYE',.348*scale);
  b.coat(prev);
}

const asphalt=0x57595b,granite=0x737675;
const graphite=0x303338,steel=0x4c5055,redwood=0xb57b46;
const aisle=-40.71;
const bays=[
  // row centre, island edges, eave projection, codes on the four posts
  [-21.94,-23.91,-20.99,3.54,[0,1,0,2]],
  [-37.80,-39.65,-35.92,4.87,[4,5,3,6]],
  [-55.24,-57.18,-51.76,3.54,[8,0,7,0]]
];
function ground(b,x0,x1,z0,z1,h,tone,tag){
  b.coat(tag);
  b.face(tone,[[x0,h,z1],[x1,h,z1],[x1,h,z0],[x0,h,z0]]);
}
function island(b,z,lo,hi){
  // Leave the central footway step-free. The walkway is shared by the
  // forecourt and all three platforms. Its centre follows the OSM footway.
  const west=-61.57,east=-20.54;
  b.coat(pavers);
  for(const [a,c,y,v] of [
    [west,aisle-2.58,.116,.116],[aisle-2.58,aisle-1.89,.116,.038],
    [aisle-1.89,aisle+1.89,.038,.038],[aisle+1.89,aisle+2.58,.038,.116],
    [aisle+2.58,east,.116,.116]
  ]){
    const row=(x,h,d)=>[x,h,d];
    b.face(0xc3b69e,[row(a,y,hi),row(c,v,hi),row(c,v,lo),row(a,y,lo)]);
    for(const q of signs){
      const edge=q<0?lo:hi;
      b.face(0x858280,[[a,.027,edge],[a,y,edge],[c,v,edge],[c,.027,edge]]);
      const stripe=(offset,width,tone)=>{
        const u=edge-q*offset,w=u-q*width;
        b.face(tone,[[a,y+.003,u],[c,v+.003,u],[c,v+.003,w],[a,y+.003,w]]);
      };
      stripe(.002,.158,0xd3cfc6);
      if(z!==-21.94||q<0)stripe(.37,.218,granite);
    }
    if(a===west||c===east){
      const x=a===west?a:c;
      b.face(0x98948b,[[x,.012,lo],[x,.116,lo],[x,.116,hi],[x,.012,hi]]);
    }
  }
  ground(b,aisle-.28,aisle+.28,lo,hi,.045,granite,pavers);
  for(const d of [lo+.48,hi-.48])
    ground(b,aisle-1.86,aisle+1.86,d-.16,d+.16,.047,granite,pavers);
}
function crossing(b,a,c){
  const n=Math.floor((c-a)/.86);
  for(let i=0;i<n;i++){
    const z=a+(i+.5)*(c-a)/n;
    for(const q of signs)ground(b,aisle+.272*q,aisle+1.7*q,z-.212,z+.212,.038,white,skin.paint);
  }
  for(const q of signs)for(const d of [.07,.184])
    ground(b,aisle+d*q-.024,aisle+d*q+.024,a,c,.041,white,skin.paint);
}
function roadway(b){
  ground(b,-76.13,-10.65,-57.49,-20.94,busSize.road,0x9a9794,lane);
  ground(b,-61.68,-20.39,-57.53,-56.91,.039,0xaeaa9c,pavers);
  ground(b,-76.13,-10.65,-20.95,-15.27,.028,asphalt,lane);
  ground(b,-76.13,-10.65,-15.28,-7.77,.032,0xbbb7ac,pavers);
  ground(b,-10.67,15.23,-19.8,-7.51,.031,0xc1bcb1,pavers);
  ground(b,-19.42,15.27,-7.79,-3.84,.034,0xb7b4a8,pavers);
  ground(b,-10.74,.19,-56.88,-19.79,.038,0xb9b4a9,pavers);
  for(const [z,lo,hi] of bays)island(b,z,lo,hi);
  crossing(b,-35.92,-23.91);
  crossing(b,-51.76,-39.65);
  crossing(b,-20.94,-15.27);
  const mark=0xe6e1d6;
  for(const [edge,sign] of [[-23.91,-1],[-35.92,1],[-39.65,-1],[-51.76,1]]){
    const z=edge+sign*3.35;
    for(const x of busStands){
      ground(b,x,x+standLength,z-.066,z+.066,.034,mark,skin.paint);
      for(const q of [x,x+standLength]){
        ground(b,q-.069,q+.069,z,z-sign*1.35,.034,mark,skin.paint);
      }
    }
  }
  // Taxi and short-stop lane south of the platforms, pointing east.
  for(const x of [-69,-62,-55,-48,-33,-26,-19]){
    ground(b,x-.066,x+.066,-20.63,-18.48,.036,mark,skin.paint);
    ground(b,x,x+1.3,-18.53,-18.42,.036,mark,skin.paint);
  }
  const X=-35.6,Z=-16.83;
  ground(b,X-2.16,X+.67,Z-.13,Z+.13,.036,mark,skin.paint);
  b.face(mark,[[X+.66,.036,Z+.53],[X+1.91,.036,Z],[X+.66,.036,Z-.53]]);
}
function bayNumber(b,x,z,number,side){
  b.coat(skin.paint);
  const y=2.451;
  b.box(x,y,z,.395,.779,.737,graphite);
  for(const q of signs){
    b.coat(locator);
    b.box(x+q*.207,y,z,.022,.715,.676,0xe9ebe9);
    b.coat(skin.paint);
    lettering(b,x+q*.223,y,z,q,0,String(number),.497,0x18202d);
  }
  // Shallow frame and paper schedule on the passenger side of the post.
  b.box(x,1.56,z+side*.253,.381,.472,.05,graphite);
  b.box(x,1.56,z+side*.284,.329,.411,.02,0xf1eddc);
  for(let j=0;j<7;j++){
    const X=x+(j%3)*.008,Y=1.727-j*.049,Z=z+side*.298;
    b.face(j===0?0x316598:0x848582,[[X-.137,Y,Z],[X+.134,Y,Z],[X+.134,Y-.018,Z],[X-.137,Y-.018,Z]]);
  }
}
function shelter(b,row){
  const [z,,,depth,numbers]=bays[row];
  const xmin=-62.0,xmax=-19.41;
  const eave=5.39,centre=4.46;
  const soffit=d=>centre+abs(d)*(eave-centre)/depth;
  for(const q of signs){
    const edge=z+q*depth;
    b.coat(timber);
    b.face(redwood,[[xmin,centre,z],[xmax,centre,z],[xmax,eave,edge],[xmin,eave,edge]]);
    b.coat(skin.sheet);
    b.face(0x848a8f,[[xmin,centre+.244,z],[xmax,centre+.244,z],
      [xmax,eave+.244,edge],[xmin,eave+.244,edge]]);
    b.coat(skin.paint);
    b.box(aisle,eave+.109,edge,42.68,.288,.088,steel);
    for(const x of [xmin,xmax]){
      b.face(steel,[[x,centre-.029,z],[x,centre+.263,z],[x,eave+.263,edge],[x,eave-.029,edge]]);
    }
    for(const x of [-53.17,aisle,-28.2]){
      for(const tag of [skin.steel,lit]){
        const v=tag===lit?.119:.072;
        b.coat(tag);
        const a=.33*depth,c=.33*depth+1.14;
        b.beam([x,soffit(a)-v,z+q*a],[x,soffit(c)-v,z+q*c],.105,
          tag===lit?0xffefbf:graphite,.079);
      }
    }
  }
  b.coat(skin.paint);
  for(let i=0;i<4;i++){
    const x=-59.42+12.47*i;
    b.box(x,.146,z,.53,.106,.611,steel);
    b.box(x,1.654,z,.316,3.078,.443,graphite);
    for(const q of signs){
      b.box(x+q*.163,1.61,z,.029,2.845,.224,redwood);
      b.box(x,1.643,z+q*.207,.351,3.005,.074,graphite);
      b.beam([x,3.08,z+q*.055],[x,soffit(depth*.587),z+q*depth*.587],.208,graphite,.238);
      b.beam([x,centre-.079,z],[x,eave-.063,z+q*depth],.218,steel,.134);
    }
    if(numbers[i])bayNumber(b,x,z,numbers[i],row===0?-1:row===2?1:i%2?-1:1);
  }
  if(row===1){
    const x=xmax-.14;
    b.coat(skin.paint);
    b.box(x,5.324,z,.091,.092,2.87,steel);
    for(const o of [-.85,.85])b.box(x,5.111,z+o,.079,.88,.059,steel);
    // Dark returns behind the white faces keep the letters distinct
    // against a bright sky without putting a solid plaque across the sign.
    lettering(b,x+.064,5.76,z,1,0,'ŠAĽA',.679,0x293641,skin.paint,.66);
    lettering(b,x+.088,5.76,z,1,0,'ŠAĽA',.679,0xf8f8ed,lit);
  }
}

function stationWindow(b,x,y,z,w,h,side,columns,ornament=false){
  const face=z+side*.074;
  b.coat(skin.plaster);
  b.box(x,y,face,w+.19,h+.189,.125,0xe3e1cf);
  b.box(x,y,face+side*.076,w,h,.032,b.glass(.64));
  b.box(x,y-h*.5-.108,face,w+.314,.122,.28,0xadaea0);
  b.coat(skin.paint);
  for(let i=1;i<columns;i++)b.box(x+w*(i/columns-.5),y,face+side*.107,.069,h+.062,.073,cream);
  b.box(x,y+h*(ornament?.24:.05),face+side*.107,w+.045,.079,.077,cream);
  if(!ornament)return;
  // Fan of blue voussoirs over the windows and raised centre keystone.
  const Y=y+h*.5+.17,Z=face+side*.097;
  const point=(u,top)=>[x+u*(w*.5+(top?.245:.101)),Y+.093*(1-u*u)+(top?.258:0),Z];
  for(let i=0;i<5;i++){
    const a=i*.4-.994,c=a+.388;
    b.face(i===2?0x5377ad:cornflower,[point(a,false),point(c,false),point(c,true),point(a,true)]);
  }
}
function gable(b,a,c,z,depth,base,h,sideGable=false){
  b.coat(skin.tiles);
  const tile=0xa8583c;
  for(const q of signs){
    const u=z+q*(depth*.5+.33);
    b.face(tile,[[a-.33,base,u],[c+.33,base,u],[c+.33,h,z],[a-.33,h,z]]);
    b.coat(skin.paint);
    b.beam([a-.38,base-.035,u],[c+.38,base-.035,u],.17,gutter);
    b.coat(skin.tiles);
  }
  b.beam([a-.36,h,z],[c+.36,h,z],.137,0x97472e);
  for(const u of [a,c]){
    const facing=u===a?-1:1;
    b.coat(skin.plaster);
    b.face(0xc9d9e8,[[u,base-.08,z-depth*.5],[u,h-.092,z],[u,base-.08,z+depth*.5]]);
    for(const q of signs){
      b.beam([u,base-.164,z+q*depth*.5],[u,h-.23,z],.243,cornflower);
      if(sideGable&&facing<0){
        b.box(u,base+.58,z+q*.87,.104,1.12,.719,0xdddcca);
        b.box(u-.08,base+.58,z+q*.87,.031,.96,.584,b.glass(.4));
      }
    }
  }
  b.coat(skin.paint);
  for(const q of signs){
    const x=q<0?a+.26:c-.26;
    for(const k of signs){
      const v=z+k*depth*.5,edge=v+k*.33;
      b.beam([x,base,edge],[x,base-.51,edge],.093,gutter);
      b.beam([x,base-.51,edge],[x,base-.79,v+k*.146],.093,gutter);
      b.beam([x,base-.79,v+k*.146],[x,.16,v+k*.146],.093,gutter);
    }
  }
}
function barrel(b,a,c,z,depth,wall,arch,end=false){
  const width=c-a,mid=(a+c)*.5;
  b.coat(skin.plaster);
  b.box(mid,wall*.5,z,width,wall,depth,0xc0d3e6);
  b.box(mid,.434,z,width+.13,.7,depth+.13,0x797d80);
  if(!end)for(const q of signs){
    const edge=z+q*depth*.5;
    const narrow=(q<0&&a<0)||(q>0&&a>0);
    const middle=narrow&&q<0?3.11:2.377;
    const wh=narrow&&q<0?.824:1.824;
    b.coat(skin.plaster);
    b.box(mid,middle,edge,width,wh+.24,.095,0x92acd3);
    const count=4;
    for(let i=0;i<count;i++){
      const X=mid+((i+.5)/count-.5)*(width-1.42);
      stationWindow(b,X,middle,edge,narrow?1.26:2.54,wh,q,narrow?1:2);
      if(narrow&&q>0)for(let k=-2;k<=2;k++)
        b.box(X+k*.223,middle,edge+q*.213,.029,wh,.034,0x646e77);
    }
    for(let j=0;j<3;j++)b.box(a+.099+j*(width-.198)/2,wall*.5,edge,.24,wall,.29,cornflower);
    b.box(mid,wall-.043,edge,width,.162,.204,gutter);
  }
  const R=depth*.5+.25;
  for(let j=0;j<13;j++){
    const path=(x,t)=>[x,wall+arch*(1-t*t),z+R*t];
    const v=j*2/13-1,w=(j+1)*2/13-1;
    b.coat(skin.sheet);
    b.face(0x687782,[path(a-.114,v),path(c+.114,v),path(c+.114,w),path(a-.114,w)]);
    b.coat(skin.plaster);
    for(const u of [a,c]){
      b.beam(path(u,v),path(u,w),.105,gutter);
      b.face(0xabc4de,[[u,wall-.07,z+R*v],path(u,v),path(u,w),[u,wall-.07,z+R*w]]);
    }
  }
}

// A striped metal pole with an arc terminating in a flared shade.
// All four lamps stand behind the edge of the station apron.
function platformLight(b,x,z,side){
  b.coat(skin.paint);
  b.drum(x,.345,z,.102,2.426,.099,0x282926,8);
  for(let k=0;k<5;k++)for(let n=0;n<8;n++){
    const p=(u,v)=>{
      const a=PI*u/4;
      return [x+.104*cos(a),.475+k*.451+.114*cos(a)+v,z+.104*sin(a)];
    };
    b.face(0xe4c457,[p(n,0),p(n+1,0),p(n+1,.196),p(n,.196)]);
  }
  b.drum(x,2.763,z,.098,5.045,.049,0x767a77,8);
  for(let i=0;i<13;i++)b.box(x,3.027+.341*i,z,.361,.036,.038,steel);
  const arc=i=>[x+side*.449*(1-cos(i*PI/9)),7.794+.422*sin(i*PI/9),z];
  for(let i=0;i<9;i++)b.beam(arc(i),arc(i+1),.072,0x666c67);
  const u=x+side*.898;
  b.drum(u,7.53,z,.186,.266,.078,steel,9);
  b.drum(u,7.441,z,.224,.103,.194,zinc,9);
  b.coat(lit);
  b.drum(u,7.346,z,.084,.111,.19,0xffedc4,8);
}
function verandah(b){
  b.coat(pavers);
  b.box(-1.32,.174,7.63,98,.349,4.73,0xb7b5ae);
  b.coat(skin.concrete);
  b.box(-1.32,.316,10.011,98,.106,.235,cream);
  b.box(-6.48,10.94,-1.69,.75,1.581,.71,0xd3c6a9);
  b.box(-6.48,11.761,-1.69,.915,.137,.865,0x7d776d);
  b.coat(skin.sheet);
  b.face(0x95745d,[[-18.61,4.384,5.25],[15.65,4.384,5.25],[15.65,3.755,9.51],[-18.61,3.755,9.51]]);
  b.coat(skin.paint);
  b.beam([-18.62,3.682,9.535],[15.65,3.682,9.535],.147,zinc);
  const rail=0x8db3aa;
  for(let i=0;i<=7;i++){
    const u=-18.51+4.86*i;
    b.beam([u,.318,9.22],[u,3.791,9.22],.101,0x53766b);
    b.beam([u,3.11,9.22],[u,4.133,6.81],.084,0x456456);
    b.beam([u,4.373,5.215],[u,3.74,9.5],.131,0x69736e);
    if(i===7)continue;
    b.coat(lit);
    b.box(u+2.42,3.91,8.168,1.47,.085,.173,0xffecb9);
    b.coat(skin.paint);
    if(i===3||i===0||i===6)continue;
    for(const y of [.57,1.26])b.box(u+2.43,y,9.22,4.86,.049,.067,rail);
    for(let j=1;j<29;j++){
      const x=u+j*4.86/29;
      // Thin flat pickets, double-sided under the canopy.
      b.face(rail,[[x-.016,.574,9.22],[x+.016,.574,9.22],[x+.016,1.242,9.22],[x-.016,1.242,9.22]]);
    }
  }
  for(const x of [-10.87,7.97]){
    b.coat(skin.timber);
    for(let k=0;k<4;k++)b.box(x,.794,8.516+.116*k,2.214,.062,.098,0x75624b);
    for(let k=0;k<3;k++)b.box(x,.942+k*.129,8.452,2.21,.097,.067,0x75624b);
    b.coat(skin.steel);
    for(const q of signs)b.box(x+q*.862,.583,8.651,.091,.451,.387,iron);
  }
  for(const [x,side] of [[-36.19,-1],[-13.43,-1],[11.68,1],[37.94,1]])
    platformLight(b,x,9.594,side);
  townPlate(b,-4.15,3.92,9.62,0,1,.97);
  townPlate(b,-13.457,8.39,2.25,-1,0,.78);
}

export function stationModel(material){
  const [x,z,height]=rails.station,b=stationPaint(material);
  const yaw=stationYaw,c=cos(yaw),s=sin(yaw);
  const outline=[];
  for(let i=0;i<rails.outline.length;i+=2){
    const a=rails.outline[i]*.1-x,d=rails.outline[i+1]*.1-z;
    outline.push(new T.Vector2(c*a-s*d,s*a+c*d));
  }
  b.coat(skin.concrete);
  for(const indices of T.ShapeUtils.triangulateShape(outline,[])){
    b.face(0x8e8d80,indices.map(i=>[outline[i].x,.191,outline[i].y]));
  }
  for(let i=0;i<outline.length;i++){
    const p=outline[i],q=outline[(i+1)%outline.length];
    b.face(0x797969,[[p.x,0,p.y],[q.x,0,q.y],[q.x,.19,q.y],[p.x,.19,p.y]]);
  }
  roadway(b);
  for(let i=0;i<bays.length;i++)shelter(b,i);
  barrel(b,-38.06,-34.42,.16,8.1,3.44,1.17,true);
  barrel(b,-34.4,-18.54,.6,9.79,4.52,1.379);
  barrel(b,15.71,30.96,1.02,10.43,4.51,1.39);
  barrel(b,31,37.46,.65,9.17,3.45,1.12,true);
  b.coat(skin.plaster);
  const core=0xc4d4e8,detail=0x5074a5,slate=cornflower;
  b.box(-5.71,4.33,-.699,15.35,8.66,11.948,core);
  b.box(-4.071,4.45,-.74,6.795,8.90,13.21,0xcedced);
  for(const [a,d] of [[-18.54,-13.37],[1.967,15.7]]){
    const p=(a+d)*.5;
    b.coat(skin.plaster);
    b.box(p,2.23,-.52,d-a,4.46,11.681,0xc0d3e2);
    gable(b,a,d,-.52,11.681,4.46,6.83);
    for(const side of signs){
      const y=-.52+side*5.841;
      for(let j=0;j<(d-a>6?4:1);j++){
        stationWindow(b,d-a>6?a+1.73+3.44*j:p,2.37,y,1.56,2,side,2);
      }
    }
  }
  gable(b,-13.368,1.97,-.699,11.948,8.66,height,true);
  for(const side of signs){
    const Z=-.74+side*6.605;
    b.coat(skin.plaster);
    b.face(core,[[-7.46,8.864,Z],[-4.071,height-.127,Z],[-.673,8.864,Z]]);
    for(const dir of signs){
      const x=-4.071+dir*3.686;
      b.coat(skin.tiles);
      b.face(0xa34b35,[[x,8.86,Z+side*.265],[-4.071,height,Z+side*.265],[-4.071,height,-.69],[x,8.86,-.69]]);
      b.beam([x,8.86,Z+side*.287],[-4.071,height,Z+side*.287],.136,0x673c30);
    }
    for(const dir of signs)stationWindow(b,-4.071+dir*.813,9.332,Z,.699,1.203,side,1,true);
    b.coat(skin.plaster);
    const front=-.699+side*5.975;
    for(const X of [-13.134,-7.41,-.712,1.76]){
      const v=X> -8&&X<0?Z:front;
      b.box(X,4.34,v,.285,8.68,.243,slate);
      b.box(X,8.483,v,.437,.243,.35,detail);
      b.box(X,.48,v,.463,.96,.38,0x747c7c);
    }
    for(const X of [-11.195,-9.455,-5.27,-2.899,.683]){
      const v=X> -8&&X<0?Z:front;
      stationWindow(b,X,6.51,v,1.011,1.959,side,1,true);
      if(v===Z)continue;
      stationWindow(b,X,2.17,v,1.014,2.174,side,1,true);
    }
    for(const dir of signs){
      const X=-4.071+dir*.728;
      b.box(X,1.68,Z+side*.061,1.44,2.937,.157,detail);
      b.box(X,2.055,Z+side*.152,1.23,1.802,.061,b.glass(.84));
      b.box(X-dir*.39,1.38,Z+side*.207,.063,.389,.072,zinc);
    }
    if(side<0){
      b.box(-4.071,3.573,Z-side*.15,5.08,.285,1.31,slate);
      b.coat(skin.paint);
      b.box(8.886,3.911,-6.519,7.639,.836,.1,blue);
      b.box(12.224,3.911,-6.579,.91,.836,.027,white);
      lettering(b,12.224,3.884,-6.603,0,-1,'ŽSR',.205,blue);
      lettering(b,10.655,3.86,-6.579,0,-1,'ŠAĽA',.448,white,locator);
      b.box(9.428,3.911,-6.585,.039,.784,.033,white);
      lettering(b,7.229,3.86,-6.579,0,-1,'VÁGSELLYE',.392,white,locator);
    }
  }
  b.coat(skin.concrete);
  for(let i=0;i<2;i++)b.box(-4.071,.078+i*.037,-7.76+i*.191,4.57-i*.246,.076+i*.063,.49,0x93938a);
  verandah(b);
  const station=b.finish('Šaľa · výpravná budova');
  station.children[0].add(parkedBuses(material));
  station.position.set(x,0,z);
  station.rotation.y=yaw;
  return station;
}
