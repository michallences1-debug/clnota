import * as THREE from 'three'
import { workshop, weathering, skin } from './landmarks.js'

// Reference proportions only, all textures and meshes are generated here.
// I/75, bridge inspection 2024: https://sala.sk/data/component_file/100/10382/f5386.pdf
// Šaľa and Veča, cycle survey pp. 140–143: https://visitnitra.eu/wp-content/uploads/2021/01/Strategia-rozvoja-cyklotras-v-NSK-na-roky-2021-2027.pdf
// ŽSR, bearings and contrasting truss / plate girder sections, pictures
// 022087, 022090, 022094: https://www.vlaky.net/zeleznice/spravy/001450-Trnovec-nad-Vahom-most-cez-Vah/
//
// Metres east and south in the town's UTM frame. Positive station follows
// the crossing from Šaľa. The datum for water is -1.7 m and for land 0 m.
const {hypot, abs, min, max, cos, sin, PI} = Math
const signs=[-1,1]
const clamp=(x,lo=0,hi=1)=>max(lo,min(hi,x))
const lerp=(a,b,t)=>a+(b-a)*t
const smooth=x=>x*x*(3-2*x)
const water=-1.7, eps=1e-6
const asphalt=0x515256, shoulder=0x797977, zinc=0xc0c1bf
const guard=0x1e6098, iron=0x363f42, rust=0x87523b, steel=0x6e8385
const concrete=0xbab5a8, concreteDark=0x858074, curb=0xc4c1b6, white=0xe6e1d3
const roadHalf=7.55, laneEdge=5.25, railHalf=5.07, railLevel=6.88

// A station and a transverse offset uniquely identify a point on a deck.
// The section edges are mitred, including the bend on SNP, so the same
// inverse map works for cars and pedestrians without holes at the joins.
function alignment(points,halfWidth) {
  const segments=[], stations=[0]
  let length=0
  for (let i=1;i<points.length;i++) {
    const [x,z]=points[i-1], [xx,zz]=points[i]
    const len=hypot(xx-x,zz-z), dx=(xx-x)/len,dz=(zz-z)/len
    const a=length, end=a+len
    segments.push({a,end,x,z,dx,dz,len})
    length=end
    stations.push(end)
  }
  for (let i=0;i<segments.length;i++) {
    const seg=segments[i]
    // Tangential shift of one metre of lateral offset on a joint.
    const miter=other=>other ? (seg.dz*other.dx-seg.dx*other.dz)/(1+seg.dx*other.dx+seg.dz*other.dz) : 0
    seg.before=miter(segments[i-1])
    seg.after=miter(segments[i+1])
  }
  const xs=points.map(p=>p[0]), zs=points.map(p=>p[1]), margin=halfWidth+1
  const west=min(...xs)-margin,east=max(...xs)+margin,north=min(...zs)-margin,south=max(...zs)+margin
  function section(s) {
    const seg=segments.find(seg=>s<=seg.end) || segments[segments.length-1]
    const {x,z,dx,dz,a,len,before,after}=seg
    const along=s-a, shear=lerp(before,after,along/len)
    const mx=-dz+dx*shear, mz=dx+dz*shear
    return {x:x+along*dx,z:z+along*dz,dx,dz,mx,mz}
  }
  function point(s,v,h) {
    const f=section(s)
    return [f.x+v*f.mx,h,f.z+v*f.mz]
  }
  function height(x,z) {
    if (x<west||x>east||z<north||z>south) return null
    for (const seg of segments) {
      const px=x-seg.x,pz=z-seg.z
      const offset=pz*seg.dx-px*seg.dz
      if (abs(offset)>halfWidth+eps) continue
      const begin=seg.before*offset,end=seg.len+seg.after*offset
      const u=px*seg.dx+pz*seg.dz
      if (u<begin-eps||u>end+eps) continue
      const s=seg.a+clamp((u-begin)/(end-begin))*seg.len
      return deck.profile(s)+deck.edge(s,abs(offset))
    }
    return null
  }
  const deck={stations,length,halfWidth,section,point,height,edge:()=>0}
  return deck
}

// OSM ways packed in assets/sala/map.json. The two rail centre lines are
// averaged at the abutments. Only the approaches extend past those ways.
const road=alignment([
  [-113.2,-729.9],[-41.5,-810.7],[-18.4,-837.5],[5.2,-866.6],[13.1,-877.2],
  [30.2,-902.2],[60.3,-949.7],[87.9,-994.5],[245.8,-1271.9],
  [265.4,-1304.2],[285.8,-1334.8]
],roadHalf)
const flyA=road.stations[1],flyB=road.stations[3]
const roadA=road.stations[7],roadB=road.stations[8],crest=(roadA+roadB)/2
const cornerHeight=7.9-(roadA-crest)**2/17000
const cornerGrade=(crest-roadA)/8500
// M6115: six spans, two 29.48 m end spans and four 60 m main spans.
const roadPiers=Array.from({length:5},(_,i)=>crest+60*(i-2))
const roadStart=crest-149.48,roadEnd=crest+149.48
function cubic(h0,h1,g0,g1,span,t) {
  return lerp(h0,h1,smooth(t))+span*t*(1-t)*((1-t)*g0-t*g1)
}
road.profile=s=>{
  if (s<=0 || s>=road.length) return 0
  if (s<=flyA) return 5.86*smooth(s/flyA)
  if (s<=flyB) return 5.86+.125*smooth((s-flyA)/(flyB-flyA))
  if (s<roadA) {
    const exponent=cornerGrade*(roadA-flyB)/(cornerHeight-5.985)
    return lerp(5.985,cornerHeight,((s-flyB)/(roadA-flyB))**exponent)
  }
  if (s<=roadB) return 7.9-(s-crest)**2/17000
  return cubic(cornerHeight,0,-cornerGrade,0,road.length-roadB,(s-roadB)/(road.length-roadB))
}
const sidewalkHeight=s=>.148*clamp(min(s,road.length-s)/7)
road.edge=(s,offset)=>sidewalkHeight(s)*clamp((offset-laneEdge)/.11)

const railOrigin=[1859.1,126.85],railExit=[2278.1,-75.5]
const axisLength=hypot(railExit[0]-railOrigin[0],railExit[1]-railOrigin[1])
const railDx=(railExit[0]-railOrigin[0])/axisLength,railDz=(railExit[1]-railOrigin[1])/axisLength
const railRamp=100
const rail=alignment([
  [railOrigin[0]-railRamp*railDx,railOrigin[1]-railRamp*railDz],railOrigin,railExit,
  [railExit[0]+railRamp*railDx,railExit[1]+railRamp*railDz]
],railHalf)
const railA=rail.stations[1],railB=rail.stations[2]
const railStart=(railA+railB-445.79)/2, railSpan=445.79/14
const railPiers=Array.from({length:13},(_,i)=>railStart+(i+1)*railSpan)
rail.profile=s=>railLevel*smooth(clamp(min(s,rail.length-s)/railRamp))

// A rounded cutwater is a capsule in plan. Use the same dimensions when
// creating the waterline courses and testing the hull, even before rendering.
const roadFoot={r:1.324,half:4.19},railFoot={r:1.793,half:3.71}
const underwater=[]
function register(deck,stations,foot) {
  for (const s of stations) underwater.push({...deck.section(s),...foot})
}
// River limits along the centre lines are 106.9–258.1 and 86.3–209.0 m.
register(road,roadPiers.slice(2,4),roadFoot)
register(rail,railPiers.slice(2,6),railFoot)

export function bridgeHit(x,z,radius=1) {
  for (const p of underwater) {
    const a=x-p.x,c=z-p.z
    const along=a*p.dx+c*p.dz, across=max(abs(c*p.dx-a*p.dz)-p.half,0)
    if (along*along+across*across<=(p.r+max(0,radius))**2) return true
  }
  return false
}
export function bridgeHeight(x,z) {
  return road.height(x,z) ?? rail.height(x,z)
}

// Faces between adjacent transverse sections. The two offset/height pairs
// define one edge of the cross-section, traversed clockwise seen from +X.
function strip(b,d,a,c,col,u,h,v,k,H=h,K=k) {
  const p=d.point
  b.face(col,[p(a,u,h),p(c,u,H),p(c,v,K),p(a,v,k)])
}
function topBand(b,d,a,c,u,v,level,col) {
  const h=d.profile(a)+level,k=d.profile(c)+level
  strip(b,d,a,c,col,v,h,u,h,k,k)
}
function ranges(d,start,end,maxStep,fn,extra=[]) {
  const at=[start,...d.stations.filter(x=>x>start&&x<end),...extra.filter(x=>x>start&&x<end),end]
    .sort((a,b)=>a-b)
  for (let i=1;i<at.length;i++) {
    const a=at[i-1],c=at[i]
    if (c-a<eps) continue
    const count=Math.ceil((c-a)/maxStep)
    for (let j=0;j<count;j++) fn(lerp(a,c,j/count),lerp(a,c,(j+1)/count))
  }
}
// Carry cumulative arc length around the cutwater for the courses of stone
// and vertical weathering. Duplicate one edge at the wrapped texture seam.
function foundation(b,d,s,r,half,y,top,col,n=10,taper=0) {
  function oval(h,rad,shade) {
    const pts=[]
    for (const side of signs) for (let i=0;i<=n;i++) {
      const a=i*PI/n
      const pt=d.point(s+side*rad*cos(a),side*(half+rad*sin(a)),h)
      pt[3]=shade
      pts.push(pt)
    }
    return pts.reverse()
  }
  const tall=top-y>1.3
  const lo=oval(y,r,tall?.89:.73), hi=oval(top,r-taper,tall?.5:.84)
  const shoulder=oval(top-.34,r-taper*.94,.9)
  const waist=oval(y+.34,r-taper*.06,.97)
  let distance=.001
  for (let i=0;i<lo.length;i++) {
    const j=(i+1)%lo.length
    const width=hypot(lo[i][0]-lo[j][0],lo[i][2]-lo[j][2])
    if (!j) for (const ring of [lo,hi,shoulder,waist]) ring.push(ring[0].slice())
    for (const ring of [lo,hi,shoulder,waist]) {
      ring[i][4]=distance
      ring[i+1][4]=distance+width
    }
    const panel=(a,c)=>b.face(col,[a[i],a[i+1],c[i+1],c[i]])
    if (tall) {
      panel(lo,waist)
      panel(waist,shoulder)
      panel(shoulder,hi)
    } else panel(lo,hi)
    distance+=width
    if (!j) break
  }
  b.face(col,hi.slice(0,-1))
  b.face(col,lo.slice(0,-1).reverse(),.65)
}

function bent(b,d,s,w,depth,bottom,height,col) {
  const rect=y=>[
    d.point(s-w/2,depth/2,y),d.point(s+w/2,depth/2,y),
    d.point(s+w/2,-depth/2,y),d.point(s-w/2,-depth/2,y)
  ]
  b.extrude(col,rect(bottom),rect(bottom+height))
}
function bankFill(b,d,a,c,width,soil) {
  const prev=b.coat(skin.earth)
  const h=max(.04,d.profile(a)-.32),k=max(.04,d.profile(c)-.32)
  for (const side of signs) {
    const edge=side*width
    const points=[d.point(a,edge,h),d.point(c,edge,k),
                  d.point(c,edge+side*(k*.73+.44),-.124),d.point(a,edge+side*(h*.73+.44),-.124)]
    b.face(soil,side<0 ? points : points.reverse(),side<0 ? .82 : .95)
  }
  strip(b,d,a,c,soil,width,h,-width,h,k,k)
  b.coat(prev)
}


function roadBody(b,a,c) {
  const d=road, p=d.point
  const h=d.profile(a), k=d.profile(c), u=sidewalkHeight(a),v=sidewalkHeight(c)
  const m=(a+c)*.5
  const flying=m>flyA && m<flyB,main=m>roadA && m<roadB
  // Asphalt, two narrow drains at the edges, raised sidewalks. The same
  // cross-section is used in bridgeHeight, including the 11 cm curb bevel.
  b.coat(skin.asphalt)
  topBand(b,d,a,c,-laneEdge,laneEdge,0,asphalt)
  b.coat(skin.concrete)
  strip(b,d,a,c,concreteDark,-roadHalf,h-.538,roadHalf,h-.538,k-.538,k-.538)
  for (const sign of signs) {
    const side=sign*roadHalf, gutter=sign*laneEdge, foot=gutter+sign*.11
    const cap=gutter+sign*.463,outer=side-sign*.254
    function edge(color,q,f,t,g,F,G) {
      if (sign>0) strip(b,d,a,c,color,q,h+f,t,h+g,k+F,k+G)
      else strip(b,d,a,c,color,t,h+g,q,h+f,k+G,k+F)
    }
    edge(curb,foot,u,gutter,0,v,0)
    edge(curb,cap,u,foot,u,v,v)
    b.coat(skin.asphalt)
    edge(shoulder,outer,u,cap,u,v,v)
    b.coat(skin.concrete)
    edge(curb,side,u,outer,u,v,v)
    edge(concrete,side,-.491,side,u,-.491,v)
    edge(concreteDark,side,-.538,side,-.491,-.538,-.491)
    b.coat(skin.paint)
    const line=4.36*sign
    topBand(b,d,a,c,line-.076,line+.076,.012,0xd3cfc5)
    b.coat(skin.asphalt)
    topBand(b,d,a,c,sign*4.911-.19,sign*4.911+.19,.007,0x646360)
    for (const track of [1.32,3.126]) {
      topBand(b,d,a,c,sign*track-.161,sign*track+.161,.005,0x4e5154)
    }
    b.coat(skin.concrete)
    if (!flying && !main) continue
    // Variable-depth prestressed concrete box girders. Both beam lines
    // deepen continuously towards the five piers.
    const bottom=s=>{
      if (flying) return -1.279
      const gap=abs(s-crest-60*Math.round((s-crest)/60))
      return -1.462-1.42*(1-clamp(gap/22))**2
    }
    const da=bottom(a),dc=bottom(c)
    const near=sign*1.094,far=sign*5.227
    // Sloping webs have a dark fillet where they meet the cantilever.
    edge(0xb1ac9e,far-.197*sign,da,far,-.808,dc,-.808)
    edge(0x887f73,far,-.808,far,-.534,-.808,-.534)
    edge(0x7d786c,near,-.534,near+.19*sign,da,-.534,dc)
    edge(0x827d72,near+.19*sign,da,far-.197*sign,da,dc,dc)
    // Drip groove and narrow joint, visible from the river.
    edge(0x4f4f4b,far-.214*sign,da-.009,far-.157*sign,da-.009,dc-.009,dc-.009)
    edge(0x79776d,side-sign*.254,-.539,side-sign*.254,-.608,-.539,-.608)
    edge(0x74736b,side-sign*.254,-.608,side-sign*.112,-.608,-.608,-.608)
    edge(0xaca99f,side-sign*.112,-.608,side-sign*.112,-.539,-.608,-.539)
    edge(0x837d71,far,-.791,far+.357*sign,-.536,-.791,-.536)
    // Formwork joints and worn sockets along the parapet edge.
    if (main) {
      const o=sign*(roadHalf+.008)
      const band=[p(a,o,h-.446),p(a+.043,o,h-.446),p(a+.043,o,h+.123),p(a,o,h+.123)]
      b.face(0x837e72,sign>0 ? band : band.reverse())
      for (const y of [-.333,.023]) {
        const recess=[p(a+.11,o,h+y-.022),p(a+.159,o,h+y-.022),
                      p(a+.159,o,h+y+.022),p(a+.11,o,h+y+.022)]
        b.face(0x5d5c56,sign>0 ? recess : recess.reverse())
      }
    }
  }
  if (!flying && !main) bankFill(b,d,a,c,roadHalf-.186,b.pick([0x777e47,0x808452,0x737b4d]))
}

function roadRailings(b) {
  const {face,beam}=b
  b.coat(skin.steel)
  const {point:p,profile:y}=road
  const start=5,end=road.length-5
  for (const side of signs) {
    // Bridge crash rail. The pedestrian's blue screen behind it has its
    // characteristic vertical infill and long expansion joints.
    const guardZ=5.544*side,blueZ=7.389*side
    ranges(road,start,end,4.35,(a,c)=>{
      const h=y(a)+sidewalkHeight(a),k=y(c)+sidewalkHeight(c)
      // Two rolled waves in the galvanised crash barrier. An actual profile
      // casts more convincing highlights in the driver's grazing view.
      const w=[[-.009,.357],[.013,.405],[.104,.458],[.027,.525],[.105,.607],[.016,.674],[-.003,.703]]
      for (let j=1;j<w.length;j++) {
        const [u,r]=w[j-1],[v,t]=w[j]
        const q=guardZ-u*side,z=guardZ-v*side
        const part=[p(a,q,h+r),p(c,q,k+r),p(c,z,k+t),p(a,z,h+t)]
        face(j%2?zinc:0x9ca5a6,side>0?part.reverse():part)
      }
      const back=[p(a,guardZ+side*.012,h+.363),p(c,guardZ+side*.012,k+.363),
                  p(c,guardZ+side*.012,k+.697),p(a,guardZ+side*.012,h+.697)]
      face(0x8f9696,side>0?back:back.reverse())
      beam(p(a,blueZ,h+1.062),p(c,blueZ,k+1.062),.088,guard)
      beam(p(a,blueZ,h+.152),p(c,blueZ,k+.152),.08,guard)
      beam(p(a,blueZ,h+.031),p(a,blueZ,h+1.078),.105,guard)
      for (let j=0;j<2;j++) {
        const s=lerp(a,c,j/2),base=y(s)+sidewalkHeight(s)
        beam(p(s,guardZ+.085*side,base),p(s,guardZ+.085*side,base+.568),.112,0x878988,.135)
      }
      // Delineator studs on the traffic side of selected steel columns.
      if (c-a>2.7 && Math.floor(a/4.28)%3===0) {
        const marker=[p(a-.043,guardZ-.123*side,h+.544),p(a+.043,guardZ-.123*side,h+.544),
                      p(a+.043,guardZ-.123*side,h+.651),p(a-.043,guardZ-.123*side,h+.651)]
        face(side>0?0xe69449:0xebeada,side>0?marker.reverse():marker)
      }
      const n=Math.max(2,Math.round((c-a)/.184))
      for (let j=1;j<n;j++) {
        const t=j/n,s=lerp(a,c,t),u=lerp(h,k,t)
        const bar=[p(s-.017,blueZ,u+.143),p(s+.017,blueZ,u+.143),
                   p(s+.017,blueZ,u+1.059),p(s-.017,blueZ,u+1.059)]
        face(0x206194,bar)
        face(0x1c5488,bar.reverse())
      }
    })
  }
  // Patch repairs, lane markings and expansion joints.
  for (let s=.6; s<road.length; s+=8.8) {
    b.coat(skin.paint)
    ranges(road,s,min(s+3.68,road.length),1.85,(a,c)=>topBand(b,road,a,c,-.072,.072,.016,white))
    if (b.rand()>.34 || s>road.length-3) continue
    b.coat(skin.asphalt)
    const z=(b.rand()-.5)*8.4
    topBand(b,road,s+.34,s+1.03+b.rand()*1.34,z-.344,z+.344,.009,0x5c5b5b)
  }
  b.coat(skin.steel)
  for (const s of [flyA,flyB,roadStart,roadEnd]) {
    topBand(b,road,s-.16,s+.16,-laneEdge,laneEdge,.021,iron)
    for (const t of signs) topBand(b,road,s+t*.13-.024,s+t*.13+.024,-laneEdge,laneEdge,.026,zinc)
  }
  const spans=[roadStart,...roadPiers,roadEnd]
  for (let i=1;i<spans.length;i++) {
    // Two pairs of drains on each short span and five on the long ones.
    const count=(i===1 || i===6) ? 2 : 5
    for (let j=0;j<count;j++) for (const side of signs) {
      const s=lerp(spans[i-1],spans[i],(j+.5)/count)
      const h=y(s),z=5.029*side
      topBand(b,road,s-.291,s+.291,z-.15,z+.15,.018,iron)
      for (let n=-3;n<=3;n++) topBand(b,road,s+.075*n-.013,s+.075*n+.013,z-.144,z+.144,.023,0x818076)
      beam(p(s,z,h-.535),p(s,z+.46*side,h-1.016),.142,0x525451)
      const [x,,w]=p(s,z+.46*side,h)
      b.drum(x,h-1.48,w,.086,.491,.076,0x5a5a52,8)
      for (const y of [-1.46,-1.16]) b.drum(x,h+y,w,.101,.048,.101,0x664c39,8)
    }
  }
}

function lamppost(b,s,sign) {
  const {drum,beam,light}=b
  b.coat(skin.steel)
  const p=road.point, side=sign*6.949,h=road.profile(s)+sidewalkHeight(s)
  const [x,,z]=p(s,side,h)
  drum(x,h,z,.168,.246,.138,iron,8)
  drum(x,h+.22,z,.112,8.781,.073,0x999d9e,8)
  drum(x,h+1.667,z,.119,.237,.119,white,8)
  let prev=p(s,side,h+9)
  for (let i=1;i<=5;i++) {
    const t=i*PI/10
    const next=p(s,side-sign*(1-cos(t)),h+9+sin(t))
    beam(prev,next,.117,0xaaaeb0)
    prev=next
  }
  beam(prev,p(s,side-sign*1.592,h+10.024),.092,0x9ca5ac)
  const u=side-sign*1.51,v=side-sign*2.365
  beam(p(s,u,h+10.035),p(s,v,h+10.051),.181,slateLamp,.358)
  beam(p(s,u,h+9.907),p(s,v,h+9.925),.093,light(0xffcf84),.334)
}
const slateLamp=0x5e656a

function roadSupports(b) {
  const d=road
  // Twin cells rest on a common rounded pier cap and bearing plates.
  for (let i=0;i<roadPiers.length;i++) {
    const s=roadPiers[i], h=d.profile(s)-2.884
    const river=i===2||i===3, base=river ? water+.335 : .156
    b.coat(skin.pier)
    foundation(b,d,s,roadFoot.r,roadFoot.half,water-.75,base,0x6f7267)
    foundation(b,d,s,1.016,4.096,base,h-.861,0xaea99c,14,.061)
    foundation(b,d,s,1.087,4.132,base,base+.256,0x7b7869)
    b.coat(skin.concrete)
    foundation(b,d,s,1.234,4.341,h-.9,h-.191,concreteDark)
    foundation(b,d,s,1.25,4.351,h-.293,h-.191,concrete)
    b.coat(skin.steel)
    for (const side of signs) {
      for (const w of [1.844,4.441]) {
        const [x,,z]=d.point(s,w*side,h)
        b.drum(x,h-.202,z,.358,.208,.344,iron,10)
        b.drum(x,h-.182,z,.453,.033,.448,0x594a41,10)
        b.drum(x,h-.061,z,.419,.063,.425,0x5f5e56,10)
      }
      const p=d.point(s,side*5.154,base+.271)
      b.drum(...p,.136,1.79,.138,curb,6)
      for (let n=0;n<3;n++) b.drum(p[0],p[1]+.315+.51*n,p[2],.146,.212,.146,0xa83729,6)
      // Steel caps on the red and white gauge posts.
      b.drum(p[0],p[1]+1.78,p[2],.155,.054,.092,iron,8)
    }
  }
  b.coat(skin.concrete)
  // SNP crosses the lower road before it reaches the main river bridge.
  for (const s of [flyA+14.2,flyB-14.2]) {
    const h=d.profile(s)-1.24
    for (const v of [-4.12,0,4.12]) {
      const [x,,z]=d.point(s,v,h)
      b.drum(x,-.247,z,.724,h-.325,.626,concrete,10)
    }
    bent(b,d,s,1.972,11.948,h-.613,.676,concreteDark)
  }
  for (const s of [flyA,flyB,roadA,roadB]) {
    bent(b,d,s,2.088,15.053,-.32,d.profile(s)-.262,concrete)
    bent(b,d,s,2.331,15.16,d.profile(s)-1.416,.631,concreteDark)
  }
}

function roadCrossing(b) {
  const boundaries=[flyA,flyB,roadA,roadStart,...roadPiers,roadEnd,roadB]
  ranges(road,0,road.length,3.24,(a,c)=>roadBody(b,a,c),boundaries)
  roadRailings(b)
  roadSupports(b)
  for (let i=0,s=16;s<road.length-6;s+=23.72,i++) lamppost(b,s,i%2 ? -1 : 1)
}

function railSurface(b) {
  const d=rail, p=d.point, y=d.profile
  // The actual rail heads are on 1435 mm gauge. The central plate is split
  // into two decks supported by four independent longitudinal trusses.
  ranges(d,0,d.length,26,(a,c)=>{
    const h=y(a),k=y(c),ramp=a<railA||c>railB
    if (ramp) bankFill(b,d,a,c,railHalf-.071,b.pick([0x737647,0x666e46,0x737842]))
    for (const sign of signs) {
      const centre=2.044*sign
      topBand(b,d,a,c,centre-1.955,centre+1.955,-.204,ramp?0x665c4e:0x403931)
      strip(b,d,a,c,iron,centre-1.937,h-.378,centre+1.937,h-.378,k-.378,k-.378)
      for (const edge of signs) {
        const offset=centre+.7175*edge
        // Rail web and bright running surface.
        b.beam(p(a,offset,h-.097),p(c,offset,k-.097),.177,iron,.096)
        topBand(b,d,a,c,offset-.056,offset+.056,0,0xabb2ad)
        b.beam(p(a,centre+1.881*edge,h-.184),p(c,centre+1.881*edge,k-.184),.162,rust,.109)
      }
      const border=sign*railHalf, inside=sign*3.776
      topBand(b,d,a,c,min(inside,border),max(inside,border),-.074,ramp?0x90897b:0x535e5d)
      const outer=sign*4.922
      if (sign>0) strip(b,d,a,c,steel,border,h-.382,border,h-.075,k-.382,k-.075)
      else strip(b,d,a,c,steel,border,h-.075,border,h-.382,k-.075,k-.382)
      if (ramp) continue
      b.beam(p(a,outer,h+1.027),p(c,outer,k+1.027),.075,zinc)
      b.beam(p(a,outer,h+.515),p(c,outer,k+.515),.061,steel)
    }
  },Array.from({length:26},(_,i)=>i<13 ? (i+1)*railRamp/14 : d.length-(i-12)*railRamp/14))
  ranges(d,railA,railB,3.86,(a,c)=>{
    for (const sign of signs) {
      const outer=4.922*sign
      b.beam(p(a,outer,railLevel-.096),p(a,outer,railLevel+1.046),.094,steel)
      b.beam(p(a,sign*3.344,railLevel-.653),p(a,sign*railHalf,railLevel-.183),.142,steel)
    }
  })
  // Flush timber tops, including the 752 bridge ties per track.
  const beams=(start,end,count)=>{
    const step=(end-start)/count
    for (let i=0;i<count;i++) {
      const s=start+(i+.5)*step
      for (const t of signs) {
        const z=2.044*t
        topBand(b,d,s-.129,s+.129,z-1.368,z+1.368,-.194,b.pick([0x725441,0x664c39,0x795b43,0x806149]))
      }
    }
  }
  const last=railStart+14*railSpan
  beams(0,railStart,174)
  beams(railStart,last,752)
  beams(last,d.length,174)
}
function railTruss(b,index) {
  const {beam,face}=b, p=rail.point
  const s=railStart+railSpan*index
  const rise=railLevel-.412,low=railLevel-3.108
  const start=s+(railSpan-31.3)/2,end=start+31.3
  const chord=i=>lerp(start,end,i/10)
  const bottom=i=>i===0||i===10 ? low+.382 : low
  const light=0x9caea8
  for (const side of signs) {
    const center=2.044*side
    for (const inner of signs) {
      const outer=inner===side, v=center+inner*1.301
      const color=outer ? 0x829e99 : 0x476665
      beam(p(start,v,rise),p(end,v,rise),.313,color,.346)
      beam(p(start,v,bottom(0)),p(chord(1),v,low),.287,color,.283)
      beam(p(chord(1),v,low),p(chord(9),v,low),.287,color,.283)
      beam(p(chord(9),v,low),p(end,v,bottom(10)),.287,color,.283)
      for (let i=0;i<=10;i++) {
        const x=chord(i),bot=bottom(i)
        beam(p(x,v,bot),p(x,v,rise),i%2 ? .119 : .159,color)
        if (i===10) continue
        const base=i%2 ? bot : rise,top=i%2 ? rise : bottom(i+1)
        beam(p(x,v,base),p(chord(i+1),v,top),.195,color,.189)
        if (outer) {
          const outward=v+side*.151
          const joint=[p(x-.328,outward,bot-.089),p(x+.328,outward,bot-.089),
                       p(x+.14,outward,bot+.281),p(x-.146,outward,bot+.281)]
          face(light,side>0 ? joint : joint.reverse())
        }
      }
    }
    // X bracing is visible from a skiff passing under the bridge.
    for (let i=0;i<10;i+=2) {
      const a=chord(i),c=chord(i+2)
      const z=center-1.273,zz=center+1.273
      beam(p(a,z,bottom(i)),p(c,zz,bottom(i+2)),.147,0x416061)
      beam(p(a,zz,bottom(i)),p(c,z,bottom(i+2)),.147,0x425d5c)
      beam(p(a,z,bottom(i)),p(a,zz,bottom(i)),.207,steel)
    }
  }
}

function railSupports(b) {
  const d=rail,p=d.point
  const cap=railLevel-2.938
  for (let i=0;i<railPiers.length;i++) {
    const s=railPiers[i],river=i>=2&&i<=5
    const base=river ? water+.426 : .133
    foundation(b,d,s,railFoot.r,railFoot.half,water-.601,base,0x696b58)
    foundation(b,d,s,1.094,3.613,base,cap-.793,0xbab19d)
    foundation(b,d,s,1.21,3.682,cap-.793,cap-.223,0x827a6a)
    foundation(b,d,s,1.235,3.686,cap-.261,cap-.183,0xb2a490)
    for (const sign of signs) {
      for (const v of [-3.34,-.744,.744,3.34]) {
        const [x,,z]=p(s+.329*sign,v,cap)
        b.drum(x,cap-.188,z,.163,.418,.159,iron,6)
      }
      if (!river) continue
      for (let j=0; j<10; j++) {
        const h=base+.234+j*.429
        const side=sign*1.099
        const slab=[p(s+side,-3.608,h),p(s+side,-3.608,h+.032),
                    p(s+side,3.608,h+.032),p(s+side,3.608,h)]
        b.face(0x807d70,sign>0 ? slab : slab.reverse())
        const front=p(s,4.729*sign,h)
        b.beam(p(s-.415,sign*4.639,h),front,.033,concreteDark)
        b.beam(front,p(s+.415,sign*4.639,h),.033,concreteDark)
        for (let k=0;k<4;k++) {
          const v=-3.361+.975*b.rand()+k*1.567
          const block=[p(s+side,v,h+.057),p(s+side,v,h+.407),
                       p(s+side,v+.579,h+.407),p(s+side,v+.579,h+.057)]
          b.face(b.pick([0x9d957d,0xb4a68f,0xc0b89f,0xc7b99f]),sign>0 ? block : block.reverse())
        }
      }
      // Rushes around the cutwater, inside the collision envelope.
      for (let k=0;k<14;k++) {
        const [x,,z]=p(s+b.rand()*1.753-.88,sign*(3.46+b.rand()*1.291),base)
        b.drum(x,base-.127,z,.28,.218+b.rand()*.435,.052,b.pick([0x515e37,0x817538,0x777346]),5)
      }
    }
  }
  for (const s of [railA,railB]) bent(b,d,s,2.067,10.278,-.227,railLevel-.142,concreteDark)
  for (const sign of signs) {
    const s=sign>0 ? railStart : railStart+14*railSpan
    bent(b,d,s,1.877,9.835,-.239,cap+.249,concrete)
    const a=sign>0 ? railA : s, c=sign>0 ? s : railB
    for (const side of signs) {
      b.beam(p(a,side*2.08,railLevel-1.126),p(c,side*2.08,railLevel-1.126),1.566,steel,2.914)
    }
  }
  // Navigation diamonds over the channel, one on the upstream and one on
  // the downstream face. Their orientation follows the bridge, not world X.
  for (const sign of signs) {
    const v=3.622*sign
    for (const i of [3,4,5]) {
      const s=railStart+(i+.5)*railSpan,y=railLevel-2.183
      const a=p(s,v,y+.837),c=p(s,v,y-.837)
      for (const side of signs) {
        const tri=[a,c,p(s+side*.837,v,y)]
        b.face(side<0 ? 0xf0f0d7 : i===4 ? 0x139068 : 0xe7ab2f,side===sign ? tri : tri.reverse())
      }
    }
  }
}
function catenary(b) {
  const d=rail,p=d.point,level=s=>d.profile(s)+5.637
  const supports=[2,52,railStart]
  for (let i=2;i<=14;i+=2) supports.push(railStart+i*railSpan)
  supports.push(d.length-52,d.length-2)
  for (const side of signs) {
    const z=4.752*side,wire=2.044*side
    for (let i=0;i<supports.length;i++) {
      const s=supports[i],h=d.profile(s)
      const [x,,w]=p(s,z,h)
      b.drum(x,h-.16,w,.161,7.754,.089,0x555853,7)
      b.drum(x,h-.15,w,.214,.58,.192,concreteDark,7)
      b.beam(p(s,z,h+6.903),p(s,wire-.476*side,h+6.993),.084,iron)
      b.beam(p(s,z,h+6.015),p(s,wire-.068*side,h+6.951),.069,iron)
      b.beam(p(s,z,h+5.661),p(s,wire,h+5.644),.077,iron)
      b.beam(p(s,wire,h+5.61),p(s,wire,h+7),.056,iron)
      for (const y of [5.676,6.928]) b.beam(p(s,z-.17*side,h+y),p(s,z-.607*side,h+y),.141,0x654331)
      if (!i) continue
      const start=supports[i-1]
      ranges(d,start,s,9.56,(a,c)=>{
        const lift=q=>{
          const t=(q-start)/(s-start)
          return level(q)+1.346-3.286*t*(1-t)
        }
        b.beam(p(a,wire,level(a)),p(c,wire,level(c)),.037,iron)
        b.beam(p(a,wire,lift(a)),p(c,wire,lift(c)),.031,iron)
        if (a>start) b.beam(p(a,wire,level(a)),p(a,wire,lift(a)),.021,iron)
      })
    }
  }
}

function railCrossing(b) {
  railSurface(b)
  for (let i=0;i<14;i++) railTruss(b,i)
  railSupports(b)
  catenary(b)
}

// From the far side of town a two-pixel truss is just its silhouette. Keep
// the alignment, river openings and ramps while skipping the rail infill,
// catenary hardware, sleepers and detailed bearing plates in the far mesh.
function distantBridge(d) {
  const b=workshop(),isRoad=d===road
  const piers=isRoad ? roadPiers : railPiers
  const p=d.point,w=d.halfWidth
  const col=isRoad ? concrete : steel
  ranges(d,0,d.length,12,(a,c)=>{
    const h=d.profile(a),k=d.profile(c)
    const elevated=isRoad ? a>=roadA && c<=roadB || a>=flyA && c<=flyB : a>=railA && c<=railB
    const depth=elevated ? isRoad ? 1.537 : 2.43 : .312
    topBand(b,d,a,c,-w,w,0,isRoad ? asphalt : 0x5c5144)
    for (const sign of signs) {
      const v=w*sign
      const side=[p(a,v,h-depth),p(c,v,k-depth),p(c,v,k+.184),p(a,v,h+.184)]
      b.face(col,sign>0 ? side : side.reverse())
      if (isRoad) topBand(b,d,a,c,min(v,v*.74),max(v,v*.74),.116,concrete)
    }
    if (!elevated) bankFill(b,d,a,c,w,0x747c4d)
  })
  for (const s of piers) bent(b,d,s,2.218,isRoad ? 10.37 : 9.18,water-.206,d.profile(s)-water-1.11,concrete)
  if (isRoad) for (const s of [flyA,flyA+14.2,flyB-14.2,flyB]) bent(b,d,s,1.477,12.192,-.12,d.profile(s)-.81,concrete)
  return b.finish('Obrys')
}

function crossing(d,name,night,draw) {
  const b=workshop(night)
  draw(b)
  const detail=b.finish(name), outline=distantBridge(d)
  const lod=new THREE.LOD()
  lod.name=name
  const {x,z}=d.section(d.length/2)
  lod.position.set(x,0,z)
  for (const level of [detail,outline]) {
    level.position.set(-x,0,-z)
    for (const mesh of level.children) {
      // Vertex colours and flat normals take six bytes per vertex.
      const geo=mesh.geometry,colors=geo.getAttribute('color'),normals=geo.getAttribute('normal')
      geo.setAttribute('color',new THREE.Uint8BufferAttribute(Uint8Array.from(colors.array,x=>Math.round(clamp(x)*255)),3,true))
      geo.setAttribute('normal',new THREE.Int8BufferAttribute(Int8Array.from(normals.array,x=>Math.round(x*127)),3,true))
    }
  }
  lod.addLevel(detail,0)
  lod.addLevel(outline,560,.055)
  return lod
}

export function salaBridges({night=false}={}) {
  const group=new THREE.Group()
  group.name='Šaľa · mosty cez Váh'
  group.add(crossing(road,'I/75 · Šaľa – Veča',night,roadCrossing))
  group.add(crossing(rail,'ŽSR · Šaľa – Trnovec nad Váhom',night,railCrossing))
  return group
}
