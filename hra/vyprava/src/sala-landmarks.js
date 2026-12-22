import * as THREE from 'three'
import { workshop, weathering, skin } from './landmarks.js'

// Visual references (no photo textures): municipal heritage survey,
// https://www.sala.sk/data/component_file/100/11263/f6807.pdf#page=14
// https://www.avk.sk/projekt/pesiazonasala and https://www.muzeumnitra.sk/expozitury/dom-ludoveho-byvania-a-architektury-v-sala/
//
// Metres in the town map's local UTM 33N frame (east, south). The control
// points sit in the INSPIRE buildings, including a wing of the open château.
export const replaceBuildings = [
  [-69.42, -154.09], [-1.86, -237.6], [-188.65, -122.41], [-256.52, -233.88],
  [1078.98, -2018.8], [837.92, -1414.86], [-402.98, -483.13], [802.0891695612809, 1295.6695644557476],
]

const {PI, sin, cos, hypot} = Math
const turns = [-1,1]
const axes = [[0,1],[1,0],[0,-1],[-1,0]]
const repeat = (n, fn) => { for (let i=0; i<n; i++) fn(i,i/n) }
const ink=0x2a292c, iron=0x42464a, gold=0xe6b446, brass=0xb47c31, slate=0x48515a
const marble=0xfff3d9, limestone=0xd4c4a8, cream=0xf2e5cb, stone=0x928370
const walnut=0x513124, red=0xad4327, putty=0xc6bbae, white=0xece9df

// Local facade coordinates: U runs to the viewer's right, V out of the wall.
// This also handles the non-parallel wings and curved apses.
function facade(b,x,z,nx=0,nz=1) {
  function pt(u,y,v=0) { return [x+u*nz+v*nx, y, z-u*nx+v*nz] }
  // Inset glazing and reveals project beyond the flat wall into the trim.
  function reveal(u,y,v,w,h,depth,col) {
    for (const sign of turns) {
      const a=u+sign*w/2, z=sign>0 ? .73 : .83
      const jamb=[pt(a,y-h/2,v),pt(a,y+h/2,v),pt(a,y+h/2,v+depth),pt(a,y-h/2,v+depth)]
      b.face(col,sign>0?jamb.reverse():jamb,z)
    }
    const lintel=[pt(u-w/2,y+h/2,v),pt(u+w/2,y+h/2,v),
                  pt(u+w/2,y+h/2,v+depth),pt(u-w/2,y+h/2,v+depth)]
    b.face(col,lintel,.59)
  }
  function poly(points,d,col) { b.face(col,points.map(([u,y]) => pt(u,y,d))) }
  function pane(u,y,v,w,h,col) {
    b.face(col,[pt(u-w/2,y-h/2,v),pt(u+w/2,y-h/2,v),
                pt(u+w/2,y+h/2,v),pt(u-w/2,y+h/2,v)])
  }
  function block(u,y,v,w,h,d,col) {
    const ring = h => [pt(u-w/2,h,v+d/2),pt(u+w/2,h,v+d/2),
                       pt(u+w/2,h,v-d/2),pt(u-w/2,h,v-d/2)]
    b.extrude(col,ring(y-h/2),ring(y+h/2))
  }
  function line(a,h,c,k,v,w,col) {
    const inv = w/(2*(hypot(c-a,k-h)||1)), dx=(k-h)*inv, dy=(a-c)*inv
    b.face(col,[pt(a+dx,h+dy,v),pt(c+dx,k+dy,v),pt(c-dx,k-dy,v),pt(a-dx,h-dy,v)])
  }
  function disc(u,y,v,r,col,n=16,ry=r) {
    const points=[]
    repeat(n,(_,t) => points.push(pt(u+r*cos(t*PI*2),y+ry*sin(t*PI*2),v)))
    b.face(col,points)
  }
  function arch(u,base,v,w,h,col,rise=w/2) {
    const pts=[pt(u-w/2,base,v),pt(u+w/2,base,v)]
    repeat(13,i => pts.push(pt(u+w/2*cos(i*PI/12),base+h-rise+rise*sin(i*PI/12),v)))
    b.face(col,pts)
  }
  return {pt,poly,pane,block,line,disc,arch,reveal}
}

function cross(b,x,y,z,height,color=brass,double=false) {
  const d=height*.046
  b.box(x,y+height/2,z,d,height,d,color)
  b.box(x,y+height*.56,z,height*.66,d,d,color)
  if (double) b.box(x,y+height*.79,z,height*.45,d,d,color)
  for (const s of turns) {
    b.drum(x+s*height*.33,y+height*.56-d,z,d*1.1,2*d,d*.82,gold,6)
    if (double) b.drum(x+s*height*.226,y+height*.79-d,z,d,2*d,d,gold,6)
  }
  b.drum(x,y+height-d,z,d,2*d,.24*d,gold,6)
}
function clock(f,u,y,r,base=0) {
  f.disc(u,y,base+.026,r*1.1,stone,24)
  f.disc(u,y,base+.047,r,cream,24)
  repeat(60,(i,t)=>{
    if (i%5===0) return
    const a=PI*t*2, x=cos(a)*r,z=sin(a)*r
    f.line(u+.874*x,y+.874*z,u+.924*x,y+.924*z,base+.058,.0147*r,iron)
  })
  repeat(12,(i,t) => {
    const a=PI*t*2
    for (const offset of i%3 ? [0] : [-.05,.05]) {
      const c=cos(a+offset)*r, s=sin(a+offset)*r
      f.line(u+.72*c,y+.72*s,u+.93*c,y+.93*s,base+.06,r*.063,ink)
    }
  })
  f.line(u+.1*r,y-.07*r,u-.49*r,y+.36*r,base+.08,r*.088,ink)
  f.line(u-.1*r,y-.06*r,u+.71*r,y+.39*r,base+.09,r*.056,ink)
  f.disc(u,y,base+.1,r*.103,brass,8)
}
function louvres(f,u,base,w,h) {
  f.arch(u,base-.17,.04,w+.5,h+.38,marble)
  f.arch(u,base-.02,.07,w+.2,h+.08,stone)
  f.arch(u,base,.095,w,h,ink)
  for (let y=.21; y<h-.09; y+=.275) {
    const over=Math.max(y-h+w/2,0)
    const span=Math.sqrt(w*w-4*over*over)*.97
    f.block(u,base+y,.17,span,.078,.15,iron)
  }
  f.block(u,base-.1,.13,w+.49,.16,.33,limestone)
}
function panelDoor(f,u,y,w,h) {
  f.block(u,y+h/2,.055,w+.44,h+.44,.23,limestone)
  f.pane(u,y+h/2,.18,w,h,ink)
  f.reveal(u,y+h/2,.202,w,h,.102,0x92745a)
  for (const s of turns) {
    const x=u+s*w*.236
    f.pane(x,y+h/2,.204,w*.455,h-.09,walnut)
    for (let i=0; i<3; i++) {
      f.pane(x,y+h*(i+.5)/3,.217,w*.35,h*.26,0x855338)
      f.pane(x,y+h*(i+.5)/3,.23,w*.285,h*.221,0x683923)
    }
    f.block(u+s*.1,y+h*.45,.275,.058,.25,.085,gold)
    f.disc(u+s*.101,y+h*.499,.248,.055,brass,12)
    f.disc(u+s*.101,y+h*.41,.248,.055,brass,12)
    for (const t of [.18,.52,.86]) {
      f.block(u+s*w*.463,y+h*t,.261,.075,.144,.069,iron)
      f.pane(u+s*w*.421,y+h*t,.252,.129,.041,iron)
    }
  }
}

// A tin or tile roof with seams following both main pitches.
function roof(b,x,y,z,w,h,d,hip,col,seam,pitch) {
  const finish=b.coat(col===0x5e686b ? skin.sheet : skin.tiles)
  b.hip(x,y,z,w,h,d,.14,d-2*hip,col)
  b.coat(finish)
  b.box(x,y+h+.06,z,.22,.15,d-2*hip+.08,seam)
  for (const s of turns) {
    b.box(x+s*w/2,y,z,.16,.19,d,seam)
    for (const t of turns) {
      b.beam([x+s*w/2,y+.05,z+t*d/2],[x+s*.065,y+h+.06,z+t*(d/2-hip)],.112,seam)
    }
    if (pitch) {
      for (let dz=0; dz<d/2-.2; dz+=pitch) {
        const f=hip ? Math.min(1,(d/2-dz)/hip) : 1
        for (const t of dz ? turns : [1]) {
          b.beam([x+s*w/2,y+.035,z+t*dz],[x+s*(w/2*(1-f)+.07*f),y+h*f+.038,z+t*dz],.034,seam)
        }
      }
    }
  }
}

function margita(b) {
  const {box,drum,beam,hip,glass}=b
  const x=-1.495, z=4.91, yellow=0xf6d88c, zinc=0x5e686b, leaf=0x373f45
  const front=facade(b,x,20.72)
  // The downpipes return to the eaves just above the stepped cornice.
  function pipe(u,d) {
    const xx=x+7.809*u
    drum(xx,.128,d,.104,.843,.097,0x545353,8)
    drum(xx,.947,d,.078,11.38,.078,leaf,8)
    for (let y=.95;y<12.36;y+=2.79) {
      drum(xx,y,d,.098,.084,.098,zinc,8)
      box(x+7.677*u,y,d,.239,.045,.056,iron)
    }
    beam([xx,12.284,d],[xx+.278*u,12.699,d],.144,leaf)
    beam([xx+.278*u,12.699,d],[xx+.278*u,13.119,d],.144,leaf)
  }
  // The colonnade is recessed into the footprint. Its four Doric columns
  // carry a deep pediment, with a gilt eye over the tripartite window.
  box(x,6.42,z-1.11,15.19,13.04,33.84,yellow)
  box(x,.66,z-1.11,15.29,1.56,33.92,limestone)
  box(x,1,21.82,14.96,.6,2.24,limestone)
  repeat(8,i => {
    const y=1.26-.16*i,z=23.12+i*.38
    box(x,y,z,8.35,.2,.39,putty)
    box(x,y+.089,z+.188,8.362,.042,.063,limestone)
  })
  // Thin steel rails cast diagonal shadows across the entrance steps.
  for (const lateral of [-2.476,0,2.476]) {
    const px=x+lateral
    for (const n of [0,3.55,7]) {
      const dz=23.12+n*.38, h=1.332-n*.16
      drum(px,h-.083,dz,.026,.978,.026,iron,7)
      drum(px,h,dz,.064,.043,.064,zinc,7)
    }
    beam([px,2.225,22.94],[px,1.022,25.902],.047,zinc)
    beam([px,1.681,23.114],[px,.547,25.777],.032,iron)
  }
  box(x,1.324,21.82,2.02,.04,1.12,0x823331)
  for (const s of turns) {
    beam([x+s*4.29,1.42,22.94],[x+s*4.29,.15,26.06],.24,limestone)
    box(x+s*6.79,6.4,21.73,1.57,12.67,2.42,yellow)
    for (const a of [2.4,5.25]) {
      const u=x+s*a
      box(u,1.91,22.1,1.65,1.45,1.65,limestone)
      box(u,2.63,22.1,1.77,.16,1.77,cream)
      drum(u,2.71,22.1,.77,.23,.68,marble,12)
      drum(u,2.94,22.1,.635,7.89,.56,cream,14)
      drum(u,10.83,22.1,.64,.31,.815,marble,12)
      box(u,11.2,22.1,1.64,.21,1.64,cream)
    }
  }
  for (const [y,w,h,d,col] of [[11.4,15.72,.24,2.63,marble],[11.96,15.41,.89,2.57,yellow],
      [12.42,15.6,.15,2.62,limestone],[12.68,16.01,.35,2.87,cream],[12.97,16.27,.18,2.98,marble]]) {
    box(x,y,21.72,w,h,d,col)
  }
  const pediment=facade(b,x,23.13)
  pediment.poly([[-7.91,13.04],[7.91,13.04],[0,16.13]],0,cream)
  pediment.poly([[-6.85,13.24],[6.85,13.24],[0,15.87]],.022,yellow)
  for (const s of turns) {
    beam([x+s*8.15,13,23.12],[x,16.22,23.12],.26,cream,.6)
    beam([x+s*8.23,13.14,23.12],[x,16.37,23.12],.075,stone,.68)
    const pitch=[[x+s*8.1,13.1,23.15],[x+s*8.1,13.1,17.1],[x,16.33,17.1],[x,16.33,23.15]]
    b.face(leaf,s>0 ? pitch : pitch.reverse())
  }
  repeat(19,i=>{
    const a=PI*i/18
    pediment.line(.78*cos(a),13.56+.52*sin(a),1.71*cos(a),13.56+1.27*sin(a),.046,.075,brass)
  })
  pediment.poly([[-.95,13.43],[.95,13.43],[0,14.63]],.066,iron)
  pediment.disc(0,13.83,.08,.42,marble,12,.19)
  pediment.disc(0,13.83,.093,.162,ink,10)
  panelDoor(front,0,1.34,2.12,3.8)
  front.arch(0,7,.035,5.6,2.84,cream,2.8)
  front.arch(0,7.16,.06,4.78,2.49,glass(.19),2.39)
  for (const s of turns) front.block(s*.94,8.27,.11,.265,2.36,.27,cream)
  front.block(0,7.09,.12,5.77,.18,.38,marble)
  for (const i of [-1,0,1]) {
    const u=i*.532
    front.disc(u,8.103,.085,.169,0xa27b59,9)
    front.poly([[u-.21,7.216],[u+.21,7.216],[u+.127,7.916],[u-.113,7.916]],.091,i===0 ? 0x7d5551 : 0x617c83)
  }
  for (const s of turns) front.block(s*1.257,3.361,.125,.158,4.091,.262,marble)
  front.block(0,5.367,.138,2.829,.19,.276,marble)
  // Side aisles, raised choir, two sacristies with independent roof lines.
  for (const s of turns) {
    const fx=x+s*7.595
    const wall=facade(b,fx,3.82,s,0)
    for (const u of [-15.9,-11,-4.8,1.4,7.6,13.8,16.48]) {
      wall.block(u,6.92,.05,.79,11.34,.22,cream)
      wall.block(u,1.17,.08,1.07,1.85,.3,limestone)
      wall.block(u,12.15,.12,1.05,.35,.32,limestone)
    }
    for (const u of [-7.9,-1.7,4.5,10.7]) {
      wall.arch(u,5.38,.05,2.72,5.55,cream)
      wall.arch(u,5.58,.075,2.25,5.12,stone)
      wall.arch(u,5.72,.09,2.04,4.89,glass(.25))
      wall.block(u,5.5,.1,2.83,.16,.3,limestone)
      wall.pane(u,8.13,.124,.08,4.82,iron)
      for (const y of [6.97,8.17,9.37]) wall.pane(u,y,.125,2.02,.08,iron)
    }
    for (const u of [-14.04,15.15]) wall.disc(u,9.84,.045,.36,slate)
    for (const dz of [-12.66,18.3]) pipe(s,dz)
  }
  for (const [y,w,h,c] of [[12.38,15.42,.23,limestone],[12.68,15.63,.37,cream],[12.94,15.87,.17,marble]]) {
    box(x,y,3.82,w,h,34.07,c)
  }
  // The principal gable ends against the belfry and steps down at the apse.
  roof(b,x,13.02,3.52,16.1,5.67,36.16,4.05,zinc,leaf,1.32)
  box(-1.67,6.08,-17.67,13.1,12.29,10.5,yellow)
  box(-1.67,12.16,-17.67,13.42,.34,10.68,cream)
  b.coat(skin.sheet)
  hip(-1.67,12.35,-17.8,13.77,4.32,10.92,.14,4.36,zinc)
  b.coat(skin.plaster)
  box(6.76,3.62,-18.61,4.68,7.47,8.62,cream)
  b.coat(skin.sheet)
  hip(6.76,7.35,-18.59,5.35,1.49,9.22,.19,4.15,slate)
  b.coat(skin.plaster)
  for (const u of [-4,0,4]) {
    const back=facade(b,-1.67,-22.92,0,-1)
    back.arch(u,5.7,.04,1.77,4.45,cream)
    back.arch(u,5.84,.069,1.45,4.14,glass(.24))
    back.pane(u,7.85,.08,.08,4,iron)
  }
  for (const dz of [-21.31,-18.57,-15.86]) {
    const f=facade(b,9.1,dz,1,0)
    f.pane(0,4.21,.025,1.32,2.08,marble)
    f.pane(0,4.21,.05,1.08,1.86,glass(.35))
  }
  const tz=18.81
  box(x,20.4,tz,6.48,14.83,6.48,yellow)
  for (const [y,w,h,c] of [[19.05,6.73,.34,limestone],[19.31,6.89,.19,cream],
      [27.64,6.76,.29,limestone],[27.91,6.92,.29,cream],[28.17,7.26,.22,marble],[28.37,7.38,.18,leaf]]) {
    box(x,y,tz,w,h,w,c)
  }
  for (const [a,c] of axes) {
    const f=facade(b,x+3.24*a,tz+3.24*c,a,c)
    for (const s of turns) {
      f.block(2.81*s,23.46,.049,.85,8.13,.17,cream)
      f.block(2.81*s,27.23,.08,1.03,.28,.25,limestone)
    }
    louvres(f,0,20.29,2.15,4.75)
    clock(f,0,26.38,.94)
  }
  // Curved pavilion roof of the bell tower. The corners round into an octagon.
  let previous
  b.coat(skin.sheet)
  for (const [y,w,r] of [[28.45,3.35,.36],[28.82,3.21,.38],[29.21,3.07,.42],
      [29.73,2.71,.56],[30.19,2.06,.76],[30.51,1.11,.48],[30.55,.62,.3]]) {
    const ring=[[r-w,w],[w-r,w],[w,w-r],[w,r-w],[w-r,-w],[r-w,-w],[-w,r-w],[-w,w-r]]
      .map(([u,v])=>[x+u,y,tz+v])
    if (previous) b.extrude(zinc,previous,ring,1,true)
    previous=ring
  }
  drum(x,30.5,tz,.74,.15,.61,leaf,8)
  drum(x,30.65,tz,.46,.79,.43,0x35463f,8)
  drum(x,31.43,tz,.65,.38,.16,slate,8)
  b.coat(skin.plaster)
  drum(x,31.81,tz,.19,.3,.19,gold,8)
  cross(b,x,32.1,tz,2.57,iron,true)
}

function casement(f,u,y,w,h,light,trim=cream,offset=0) {
  const d=offset
  f.pane(u,y,d+.02,w+.32,h+.27,trim)
  f.reveal(u,y,d+.057,w-.071,h-.087,.087,trim)
  for (const s of turns) f.pane(u+s*(w/2+.033),y,d+.144,.135,h+.183,trim)
  f.pane(u,y+h/2+.016,d+.144,w+.207,.124,trim)
  f.pane(u,y,d+.04,w+.09,h+.08,walnut)
  f.pane(u,y,d+.057,w-.095,h-.11,light)
  f.pane(u,y,d+.072,.074,h-.02,walnut)
  f.pane(u,y+.165*h,d+.076,w,.083,walnut)
  f.block(u,y-h/2-.062,d+.082,w+.21,.106,.23,limestone)
  if (y<3 && w>1.17) {
    // The ground floor of the château has wrought-iron window guards.
    for (const t of [-1,1]) {
      const halfW=w/2-.05, halfH=h/2-.06
      for (let x=-halfW-halfH+.181;x<halfW+halfH;x+=.282) {
        const a=Math.max(-halfH,-halfW-x), c=Math.min(halfH,halfW-x)
        if (c-a>.01) f.line(u+x+a,y+a*t,u+x+c,y+c*t,d+.119,.017,iron)
      }
    }
  }
}
function castle(b) {
  const {face,box,beam,drum,glass}=b
  // The angle between the two side wings is real. Follow the measured
  // trapezoidal courtyard so the gate and all four turrets line up.
  const outer=[[-15.46,24.49],[21.4,23.14],[23.25,-21.89],[-21.08,-24.28]]
  const inner=[[-5.3,13.54],[11,13.3],[12.72,-10.99],[-8.04,-12]]
  const mix=([x,z],[a,c],t,y) => [x+(a-x)*t,y,z+(c-z)*t]
  const at=([x,z],y) => [x,y,z]
  const ridge=outer.map((p,i)=>mix(p,inner[i],.5,13.67))
  const plaster=0xefe9d7, tiles=0xc15932, border=0xe0d5be
  const side=(a,c) => {
    const dx=c[0]-a[0], dz=c[1]-a[1], w=hypot(dx,dz)
    return [facade(b,(a[0]+c[0])/2,(a[1]+c[1])/2,-dz/w,dx/w),w]
  }
  b.coat(skin.cobble)
  face(putty,inner.map(p=>at(p,.067)))
  b.coat(skin.plaster)
  repeat(4,i=>{
    const j=(i+1)%4
    const a=outer[i], c=outer[j], d=inner[j], e=inner[i]
    const bottom=[a,c,d,e]
    b.extrude(plaster,bottom.map(p=>at(p,-.16)),bottom.map(p=>at(p,9.43)))
    const p=mix(a,e,-.039,9.46), q=mix(c,d,-.039,9.46)
    const r=mix(c,d,1.04,9.46), s=mix(a,e,1.04,9.46)
    const roofCol=i%2 ? 0xb64c2b : tiles
    b.coat(skin.tiles)
    face(roofCol,[p,q,ridge[j],ridge[i]])
    face(roofCol,[r,s,ridge[i],ridge[j]])
    b.coat(skin.plaster)
    beam(p,q,.17,iron)
    beam(r,s,.17,iron)
    beam(ridge[i],ridge[j],.18,red)
    beam(p,ridge[i],.15,red)
    beam(ridge[i],s,.15,red)
    const [f,w]=side(a,c), [g,v]=side(d,e)
    for (const [wall,span] of [[f,w],[g,v]]) {
      wall.block(0,.27,.043,span,.76,.14,putty)
      wall.block(0,8.94,.075,span,.18,.23,border)
      wall.block(0,9.19,.166,span,.32,.35,cream)
      for (const sign of turns) {
        const u=sign*(span/2-3.85), [x,,z]=wall.pt(u,0,.148)
        drum(x,.063,z,.072,8.796,.072,iron,8)
        for (const h of [.366,2.9,5.51,8.2]) drum(x,h,z,.089,.073,.089,0x62615e,8)
        beam(wall.pt(u,8.784,.148),wall.pt(u,9.071,.388),.129,iron)
        beam(wall.pt(u,9.051,.388),wall.pt(u,9.496,.388),.129,iron)
      }
    }
    const bays=[9,10,11,10][i]
    repeat(bays,n=>{
      const u=(n-(bays-1)/2)*(w-9.76)/(bays-1)
      if (i===0 && Math.abs(u)<4.2) return
      casement(f,u,6.86,1.4,2.23,glass(.28),border)
      if (i===2 && Math.abs(u)<2) {
        f.arch(u,.06,.025,3.98,3.85,border)
        f.arch(u,.08,.04,3.67,3.64,walnut)
        f.pane(u,1.83,.055,.1,3.53,ink)
      } else if (i || n%2===0) {
        casement(f,u,2.22,1.22,1.88,glass(.16),border)
      }
    })
    const baysIn=i%2 ? 6 : 5
    repeat(baysIn,k=>{
      const u=v*((k+.5)/baysIn-.5)
      casement(g,u,6.77,1.34,2,glass(.34),border)
      if (i%2===0 && k===2) {
        g.arch(u,.02,.025,3.43,3.82,stone)
        g.arch(u,.08,.065,3.12,3.58,walnut)
      } else casement(g,u,2.31,1.32,1.9,glass(.2),border)
      const sky=(du,up)=>{
        const along=(u+du)/v+.5
        const base=(n)=>r[n]*(1-along)+s[n]*along
        const top=(n)=>ridge[j][n]*(1-along)+ridge[i][n]*along
        return [0,1,2].map(n=>base(n)*(1-up)+top(n)*up+(n===1 ? .06 : 0))
      }
      const left=sky(-.45,.22), right=sky(.45,.22), l=sky(-.45,.4), t=sky(.45,.4)
      face(slate,[left,right,t,l])
      beam(left,right,.076,cream)
      beam(left,l,.07,cream)
      beam(right,t,.07,cream)
      beam(t,l,.07,cream)
    })
    for (let k=0;k<3;k++) {
      const t=[.18,.42,.77][k]
      if (i===0 && k===1) continue
      const x=ridge[i][0]*(1-t)+ridge[j][0]*t, z=ridge[i][2]*(1-t)+ridge[j][2]*t
      box(x,13.97,z,.83,2.22,.71,k===0?red:0xb17454)
      box(x,15.11,z,.99,.23,.92,0x84462e)
      box(x,15.24,z,.58,.075,.46,iron)
    }
  })
  // Round corner towers with 16 bent sheet-metal roof ribs.
  for (const [x,z,r] of [[-15.06,24.34,3.03],[21.09,22.72,3.12],[22.69,-22.95,3.19],[-20.9,-25.15,3.4]]) {
    drum(x,-.1,z,r+.1,.82,r+.1,putty,16)
    drum(x,.71,z,r,8.76,r,plaster,16)
    drum(x,9.11,z,r+.1,.26,r+.24,border,16)
    drum(x,9.37,z,r+.32,.2,r+.32,cream,16)
    drum(x,9.57,z,r+.43,.13,r+.41,iron,16)
    b.coat(skin.sheet)
    drum(x,9.7,z,r+.4,1.96,.28,tiles,16)
    b.coat(skin.plaster)
    drum(x,11.66,z,.274,.14,.12,ink,8)
    drum(x,11.8,z,.055,.5,.055,iron,6)
    drum(x,12.12,z,.114,.19,.08,brass,8)
    repeat(16,(i,t)=>{
      const a=t*2*PI
      beam([x+(r+.43)*cos(a),9.74,z+(r+.43)*sin(a)],
           [x+.24*cos(a),11.7,z+.24*sin(a)],.064,red)
      if (i%4) return
      const theta=a+PI/16, dx=cos(theta), dz=sin(theta)
      const f=facade(b,x+dx*r*cos(PI/16),z+dz*r*cos(PI/16),dx,dz)
      casement(f,0,6.77,1.23,1.99,glass(.31),cream)
      if (z>0 && dz>.5) casement(f,0,2.2,1.12,1.81,glass(.12),cream)
    })
  }
  const [gate]=side(outer[0],outer[1])
  gate.block(0,6.31,-3.22,8.57,12.88,7.83,plaster)
  gate.block(0,12.58,-3.22,8.98,.33,8.11,cream)
  gate.block(0,12.83,-3.22,9.17,.17,8.29,iron)
  const rect=(y,w,d)=>[gate.pt(-w,y,-3.22+d),gate.pt(w,y,-3.22+d),
                        gate.pt(w,y,-3.22-d),gate.pt(-w,y,-3.22-d)]
  b.coat(skin.tiles)
  b.extrude(tiles,rect(12.91,4.66,4.23),rect(16.38,.54,.07))
  b.coat(skin.plaster)
  for (const a of turns) for (const s of turns) {
    beam(gate.pt(a*4.68,12.94,-3.22+s*4.25),gate.pt(a*.54,16.42,-3.22+.07*s),.114,red)
  }
  gate.block(0,2.58,.78,4.96,5.08,.32,limestone)
  gate.arch(0,.06,.96,4.18,4.78,stone)
  gate.arch(0,.09,.99,3.82,4.54,ink)
  gate.arch(0,.12,1.011,3.62,4.38,0x48291f)
  for (const s of turns) {
    gate.block(2.28*s,2.02,.985,.37,4.04,.28,cream)
    gate.block(2.28*s,3.94,1.03,.54,.25,.38,border)
    gate.block(2.28*s,.44,.98,.53,.88,.38,border)
    gate.block(1.81*s,1.51,1.03,.11,2.84,.14,iron)
    b.coat(skin.timber)
    gate.pane(s*.89,1.77,1.024,1.58,3.19,walnut)
    b.coat(skin.plaster)
    repeat(8,i=>gate.pane(s*(.19+i*.195),1.772,1.035,.013,3.162,ink))
    for (const h of [.437,2.831]) {
      gate.pane(s*.88,h,1.04,1.54,.063,iron)
      repeat(6,i=>gate.disc(s*(.255+i*.249),h,1.05,.021,stone,6))
    }
    gate.disc(s*.19,1.47,1.067,.088,gold,8)
  }
  gate.block(0,5.14,.91,5.26,.24,.42,cream)
  gate.block(0,4.68,1.07,.51,.63,.24,border)
  casement(gate,0,7.12,1.38,2.28,glass(),border,.72)
  gate.block(0,10.9,.749,1.86,.47,.12,slate)
  gate.pane(0,10.9,.817,1.49,.082,cream)
}

// Small carved figures. Each plinth, robe, pair of arms, mantle and crown
// is built in the same stone batch as its monument.
function figure(b,x,y,z,h,angle,royal=false,seated=false) {
  const {drum,beam}=b
  const p=(u,v,w=0)=>[x+h*(u*cos(angle)+w*sin(angle)),y+v*h,z+h*(w*cos(angle)-u*sin(angle))]
  const band=(u,v,w,r,dy,t,c=limestone,n=7)=>drum(...p(u,v,w),r*h,dy*h,t*h,c,n,angle)
  const join=(a,c,r,col)=>beam(p(...a),p(...c),r*h,col)
  const fold=seated ? .34 : .24
  for (const sign of turns) {
    const s=sign*.07
    band(s,.016,seated ? .15 : .04,.061,.14,.046,stone)
    join([s,.11,seated ? .15 : .035],[s,fold,seated ? .18 : 0],.083,limestone)
    if (seated) join([s,fold,.18],[s,.36,0],.117,cream)
  }
  band(0,.085,-.068,.183,.624,.134,limestone)
  band(0,fold,.028,.157,.29,.098,cream)
  band(0,fold+.29,.023,.1,.708-fold-.29,.154,cream)
  band(0,.692,.02,.154,.088,.058,limestone)
  band(0,.772,.023,.069,.061,.092,cream)
  band(0,.819,.022,.103,.109,.089,limestone,8)
  band(0,.91,.01,.095,.044,.058,stone)
  band(0,.84,.116,.016,.047,.009,cream,4)
  if (royal) {
    band(0,.918,.021,.113,.029,.114,brass)
    band(0,.947,.022,.1,.061,.115,limestone,7)
    join([-.17,.35,.16],[-.26,.825,.16],.018,brass)
  }
  for (const s of turns) {
    join([s*.143,.712,.02],[s*.188,.471,.046],.088,cream)
    join([s*.188,.471,.046],[s*.1,.59+s*.055,.142],.069,limestone)
    band(s*.1,.578+s*.055,.147,.049,.063,.029,cream)
    join([s*.084,.476,.089],[s*.103,fold,.148],.019,limestone)
  }
}
function trinity(b) {
  const {box,hip,drum,beam}=b
  const ash=0xb3a38b
  for (const [y,w,h,c] of [[.11,4.27,.28,stone],[.34,3.98,.2,ash],[.62,3.54,.37,limestone],
      [.95,3.15,.42,ash],[1.23,2.95,.18,cream],[1.52,2.6,.47,limestone],
      [2.4,1.92,1.29,limestone],[3.1,2.55,.18,ash],[3.24,2.79,.15,cream]]) box(0,y,0,w,h,w,c)
  hip(0,1.71,0,2.73,.27,2.73,2,2,ash)
  hip(0,2.76,0,1.99,.29,1.99,2.63,2.63,limestone)
  for (const [x,z] of axes) {
    const f=facade(b,.96*x,.96*z,x,z)
    f.disc(0,2.39,.031,.531,ash,16,.655)
    f.disc(0,2.39,.047,.47,cream,16,.574)
    f.disc(0,2.39,.065,.393,limestone,16,.513)
    for (const s of turns) {
      f.disc(s*.427,2.025,.073,.12,cream,8)
      f.disc(s*.427,2.773,.073,.12,cream,8)
    }
    repeat(5,i=>f.pane(0,2.19+i*.096,.092,i===4 ? .35 : .564,.021,ash))
  }
  for (const a of turns) for (const c of turns) {
    const ang=Math.atan2(a,c)
    const f=facade(b,a*.854,c*.854,a/Math.SQRT2,c/Math.SQRT2)
    drum(a*.879,1.74,c*.879,.396,.672,.242,limestone)
    drum(a*.879,2.41,c*.879,.242,.556,.41,ash)
    f.disc(0,2.017,.462,.232,cream,12)
    f.disc(0,2.017,.481,.136,stone,10)
    f.disc(0,2.017,.498,.078,limestone,8)
    drum(a*1.019,2.93,c*1.019,.271,.265,.406,limestone,8)
    drum(a*1.019,3.195,c*1.019,.405,.176,.393,cream,8)
    figure(b,a*1.019,3.35,c*1.019,1.42,ang,true)
  }
  for (const [y,r,h,t,c] of [[3.31,.692,.29,.65,ash],[3.6,.656,.11,.603,cream],
      [3.71,.535,3.27,.42,limestone],[6.98,.508,.116,.508,ash],[7.09,.472,.475,.743,limestone],
      [7.56,.773,.182,.793,cream],[7.74,.876,.163,.83,ash]]) drum(0,y,0,r,h,t,c,16)
  repeat(10,(_,t)=>{
    const a=2*PI*t
    const f=facade(b,.7*cos(a),.7*sin(a),cos(a),sin(a))
    f.disc(0,7.53,.036,.188,ash,9)
    f.disc(0,7.53,.055,.132,cream,9)
    f.disc(0,7.53,.067,.077,stone,8)
    beam([.427*cos(a),7.04,.427*sin(a)],[.718*cos(a),7.42,.718*sin(a)],.116,cream)
  })
  for (const s of turns) {
    figure(b,s*.325,7.87,.043,1.235,s*.31,false,true)
    drum(s*.337,9.102,.021,.138,.049,.12,brass,8)
  }
  // Sunburst over the two figures.
  const halo=facade(b,0,-.09)
  for (const side of turns) {
    const h=side<0 ? facade(b,0,-.125,0,-1) : halo
    repeat(25,(i,t)=>{
      const a=PI*2*t,r=i%2 ? .452 : .378
      h.line(0,9.588,r*cos(a),9.588+.92*r*sin(a),0,.042,gold)
    })
    h.disc(0,9.588,.013,.204,brass)
    h.poly([[-.235,9.686],[0,9.514],[.235,9.686],[0,9.612]],.025,marble)
  }
  beam([0,8.94,-.106],[0,9.61,-.106],.048,brass)
  const v=facade(b,0,1.598)
  v.disc(0,.941,.018,.172,stone,12)
  v.line(-.13,.94,.13,.94,.037,.043,gold)
  v.line(0,.806,0,1.08,.04,.043,gold)
}

function saint(b,angle,helmet) {
  b.box(0,.113,0,1.34,.3,1.32,stone)
  b.hip(0,.243,0,1.24,.35,1.24,.88,.88,limestone)
  b.box(0,1,0,.814,.85,.814,limestone)
  b.box(0,1.44,0,1.055,.16,1.055,cream)
  figure(b,0,1.53,0,1.82,angle)
  if (helmet) {
    b.drum(0,3.19,0,.216,.12,.143,stone,8)
    b.drum(0,3.31,0,.074,.21,.023,stone,6)
    b.beam([.42,1.56,.07],[.42,3.5,.07],.057,stone)
    b.box(.613,3.21,.07,.39,.42,.07,limestone)
  } else {
    b.drum(0,3.19,0,.224,.098,.21,stone,8)
    b.beam([-.13,2.26,.31],[.15,2.97,.31],.05,stone)
    b.beam([-.081,2.89,.31],[.264,2.754,.31],.05,stone)
  }
}

function cottage(b) {
  const {box,beam,hip,glass,pick,rand}=b
  const straw=0x9a7951, eaves=0x493122, wash=0xf8f2e3
  // Mud walls, deep thatched eaves and a shaded working yard.
  box(0,1.144,0,6.03,2.48,27.93,wash)
  box(0,.095,0,6.141,.267,28,putty)
  box(0,2.29,0,6.3,.24,28.28,eaves)
  b.coat(skin.cobble)
  box(3.887,.068,0,1.72,.092,28.34,limestone)
  b.coat(skin.plaster)
  for (const s of turns) {
    const f=facade(b,s*3.015,0,s,0)
    const windows=s>0 ? [-11.87,-5.27,5.91,11.44] : [-11,7]
    for (const u of windows) {
      f.pane(u,1.323,.036,.94,1.052,ink)
      f.pane(u,1.323,.052,.77,.897,glass(.33))
      f.pane(u,1.323,.07,.06,.925,walnut)
      for (const y of [1.17,1.484]) f.pane(u,y,.075,.797,.061,walnut)
      f.block(u,.802,.082,1.019,.08,.19,eaves)
    }
    repeat(15,i=>f.block(i*1.94-13.58,2.211,.28,.18,.193,.77,eaves))
    if (s<0) continue
    for (const u of [-8.7,-2.36,3.411,8.914]) {
      const w=u>8 ? 1.76 : .946
      f.pane(u,1,.04,w+.13,2.01,walnut)
      f.pane(u,.965,.058,w,1.938,ink)
      if (u>3) {
        repeat(5,i=>f.pane(u+w*(i-2)/5,.989,.073,w*.18,1.91,pick([0x493127,0x56352a,0x68412d])))
        for (const y of [.37,1.6]) f.block(u,y,.106,w,.074,.048,iron)
      }
      f.block(u,.091,.2,w+.15,.128,.382,putty)
    }
  }
  const front=facade(b,0,13.965)
  for (const s of turns) {
    casement(front,1.34*s,1.28,.884,.953,glass(.34),limestone)
    front.block(s*2.792,1.35,.124,.147,2.716,.2,walnut)
  }
  front.block(0,2.29,.165,5.84,.184,.314,eaves)
  b.coat(skin.thatch)
  hip(0,2.366,0,7.71,2.987,29.24,.47,24.54,straw)
  b.coat(skin.plaster)
  box(0,2.374,0,7.72,.304,29.24,0x6a4e34)
  box(0,5.35,0,.52,.248,24.55,0x866342)
  for (const s of turns) {
    const colors=[0xb3905d,0x795834,0x92704a,0xa37e55,0xc0a575]
    repeat(123,(i,t)=>{
      const z=28.99*(t-.5)
      const height=Math.min((14.61-Math.abs(z))/2.35,.32+rand()*.65)
      const x=s*3.876, xx=s*(3.876-3.639*height)
      beam([x,2.368,z],[xx,2.395+2.982*height,z+.054*rand()],.032+rand()*.048,pick(colors))
      box(x,2.296-rand()*.037,z,.065,.11+rand()*.134,.24,pick(colors))
    })
    repeat(36,(i,t)=>{
      const a=(t-.5)*7.41
      beam([a,2.369,s*14.633],[a*.12,5.29,s*12.335],.046,pick(colors))
    })
  }
  box(1.37,4.643,-5.413,.591,1.709,.56,wash)
  box(1.37,5.49,-5.413,.758,.233,.738,red)
  box(1.37,5.609,-5.413,.526,.054,.494,iron)
  // Side table and small bench on the cobbled strip.
  for (const z of [-8.73,2.37,9.56]) {
    const h=z<0 ? .8 : .47
    box(4.036,h,z,.592,.113,1.68,walnut)
    for (const s of turns) box(4.036,h/2,z+.634*s,.41,h,.084,walnut)
  }
}

// Stroke lettering for the actual bilingual town hall signs. Decals share
// the facade geometry and remain legible even with texture filtering off.
const glyphs = {
  A:'00 25 40/11 31', B:'00 05 35 44 43 32.5 02.5/32.5 42 41 30 00',
  D:'00 05 25 44 41 20 00', E:'45 05 00 40/02.5 32.5', H:'00 05/40 45/02.5 42.5',
  I:'20 25', K:'00 05/45 02 40', L:'05 00 40', M:'00 05 22 45 40',
  N:'00 05 40 45', O:'10 01 04 15 35 44 41 30 10', R:'00 05 35 44 43 32 02/22 40',
  S:'44 35 15 04 03 42 41 30 10 01', T:'05 45/25 20', U:'05 01 10 30 41 45',
  V:'05 20 45', Y:'05 22 45/22 20', Z:'05 45 00 40',
}
function inscription(f,u,y,v,h,text,col) {
  const scale=h/5
  for (let i=0;i<text.length;i++) {
    const x=u+(i-text.length/2+.5)*h*1.08-h*.34
    const [letter,accent]=text[i].normalize('NFD')
    const draw=(s)=>{
      const pts=s.split(' ').map(p=>[x+Number(p[0])*scale*.85,y+Number(p.slice(1))*scale])
      for (let j=1; j<pts.length; j++) f.line(...pts[j-1],...pts[j],v,scale*.735,col)
    }
    if (!glyphs[letter]) continue
    for (const stroke of glyphs[letter].split('/')) draw(stroke)
    if (accent==='\u0301') draw('25.6 36.6')
    if (accent==='\u030c') draw(letter==='L' ? '26 25 14' : '06.4 25.6 46.4')
  }
}
function coat(f,x,y,d,s,sk=false) {
  const p=(u,v)=>[x+u*s,y+v*s]
  for (const k of [1,.916]) {
    const pts=[[-.42,.51],[-.42,.013],[-.332,-.298],[0,-.55],[.332,-.298],[.42,.013],[.42,.51]]
    f.poly(pts.map(([u,v])=>p(u*k,v*k)),d+(1-k)*.15,k===1 ? ink : 0xad2228)
  }
  if (sk) {
    for (const i of [-1,0,1]) f.disc(...p(.205*i,i ? -.23 : -.296),d+.023,.151*s,0x243b84,8,.164*s)
    for (const [a,b,c,k] of [[0,-.103,0,.4],[-.201,.048,.201,.048],[-.148,.237,.148,.237]]) {
      f.line(...p(a,b),...p(c,k),d+.038,s*.082,white)
    }
  } else {
    f.poly([p(-.158,.346),p(-.158,-.123),p(0,-.365),p(.164,-.123),p(.164,.346)],d+.032,gold)
    for (const i of turns) {
      f.line(...p(i*.309,-.09),...p(i*.282,.27),d+.04,.078*s,gold)
      f.disc(...p(i*.404,.446),d+.042,s*.113,iron,9)
      f.disc(...p(i*.404,.446),d+.05,s*.062,putty,7)
    }
    for (const i of [-1,0,1]) f.disc(...p(i*.224,.55),d+.035,.124*s,brass,8)
  }
}
function curtain(b,f,u,y,v,w,h,count,blinds=false) {
  f.pane(u,y,v,w,h,ink)
  const dx=w/count
  repeat(count,(i,t)=>{
    const x=u-w/2+(t+.5/count)*w
    const shade=b.night ? b.glass(.28) : b.pick([0x4c636f,0x486778,0x516776,0x677c81,0x40525d])
    f.pane(x,y,v+.018,dx-.102,h-.13,shade)
    f.pane(x-dx/2+.049,y,v+.028,.056,h-.069,iron)
    if (blinds && b.rand()<.3) {
      repeat(6,j=>f.pane(x,y+h*(.432-j*.092),v+.043,dx-.086,.074,ink))
    }
  })
  f.block(u,y-h/2-.022,v+.04,w,.082,.177,iron)
}
function roofPlant(b,x,z,h,n=3) {
  const {box}=b
  repeat(n,i=>{
    const a=x+.982*i
    box(a,h+.42,z,.891,.844,1.52,0x9ca5a6)
    box(a,h+.862,z,.918,.063,1.544,iron)
    for (const s of turns) box(a,h+.423,z+.77*s,.686,.574,.035,slate)
    for (let j=0;j<4;j++) box(a,h+.208+.135*j,z+.795,.648,.048,.014,0x99a29e)
  })
}
function civicFlags(b) {
  const {drum,face}=b
  const palettes=[[white,0x203f9c,0xaf1b2c],[white,gold,0xbb3324],[0xffec6a,0xe03c2c,0xc43228],[0x243e95,0x213b92,0x213c8d]]
  repeat(4,i=>{
    const x=13.28,z=8.99-i*2.9
    drum(x,.02,z,.165,.255,.145,iron,8)
    drum(x,.27,z,.049,7.99,.031,0x9fa6a9,6)
    drum(x,8.24,z,.095,.104,.09,brass,6)
    const p=(u,v)=>[x+.27*sin(u*5+v*.49),8.14-v-.073*u-.086*sin(u*4),z-u]
    repeat(5,j=>{
      repeat(3,n=>{
        const u=.246*j,v=n*.844
        const stripe=[p(u,v+.844),p(u+.246,v+.844),p(u+.246,v),p(u,v)]
        face(palettes[i][n],stripe)
        face(palettes[i][n],stripe.reverse())
      })
    })
    // Emblems sit on the same piecewise ruled cloth as the coloured stripes.
    const emblem=(col,pts,depth)=>{
      for (const sign of turns) {
        const verts=pts.map(([u,v])=>{
          const a=Math.floor(u/.246)*.246, lo=p(a,v), hi=p(a+.246,v)
          return [lo[0]+(hi[0]-lo[0])*(u-a)/.246+sign*depth,lo[1]-.073*(u-a),z-u]
        })
        face(col,sign<0 ? verts : verts.reverse())
      }
    }
    if (i===0) {
      emblem(white,[[.341,.709],[.862,.709],[.863,1.072],[.78,1.197],[.6,1.315],[.434,1.197],[.341,1.072]],.035)
      emblem(0xaf1b2c,[[.377,.744],[.834,.744],[.834,1.069],[.6,1.269],[.377,1.069]],.059)
      for (const [w,h,a] of [[.039,.306,.794],[.177,.036,.853],[.251,.039,.968]]) {
        emblem(white,[[.6-w/2,a],[.6+w/2,a],[.6+w/2,a+h],[.6-w/2,a+h]],.092)
      }
    }
    if (i===3) repeat(12,(_,t)=>{
      const u=.601+.321*cos(2*t*PI),v=1.255+.363*sin(2*t*PI)
      emblem(gold,[[u-.042,v],[u,v-.055],[u+.042,v],[u,v+.055]],.036)
    })
  })
}

function townhall(b) {
  const {box,beam,drum}=b
  const honey=0xdbaf6c, joint=0xaf8951, grey=0x6a6d70, panels=0xe6e1d8
  const front=facade(b,10.43,0,1,0)
  // Two office wings, a recessed entrance, a stair tower, green roofs on
  // both wedding hall wings. Window bands align across all three floors.
  box(4.48,6.136,-3.15,11.9,12.524,26.67,panels)
  box(4.137,6.136,19.22,11.847,12.524,18.16,panels)
  box(4.56,6.136,10.7,11.211,12.524,1.31,grey)
  box(4.48,12.432,-3.15,12.034,.14,26.82,iron)
  box(4.137,12.432,19.22,11.956,.14,18.269,iron)
  box(4.48,12.534,-3.15,11.94,.075,26.57,putty)
  box(4.137,12.534,19.22,11.75,.075,18.04,putty)
  const entry=facade(b,10.061,0,1,0)
  front.pane(3,7.294,.035,25.9,7.636,grey)
  entry.pane(-21.29,6.072,.03,12.87,12.125,grey)
  for (const y of [4.57,7.55,10.53]) {
    curtain(b,front,2.77,y,.065,25.626,1.474,18)
    curtain(b,entry,-20.908,y,.065,12.324,1.574,9)
    curtain(b,facade(b,-1.47,0,-1,0),-7.5,y,.04,15.292,1.527,11)
    curtain(b,facade(b,-1.79,0,-1,0),20.633,y,.04,14.425,1.534,10)
    if (y===10.53) continue
    repeat(8,i=>front.pane(-9.67+i*3.195,y+1.47,.063,.039,1.504,iron))
  }
  // Slim lift core clad in ochre panels.
  box(13.328,7.122,12.39,7.004,14.463,4.74,honey)
  box(13.328,14.396,12.39,7.127,.116,4.88,iron)
  const lift=facade(b,16.83,12.39,1,0)
  const side=facade(b,13.328,10.02,0,-1)
  repeat(22,i=>{
    lift.pane(0,.614+i*.622,.04,4.702,.027,joint)
    side.pane(0,.614+i*.622,.03,6.92,.025,joint)
  })
  lift.pane(-1.27,6.88,.059,.986,13.412,ink)
  for (const h of [3.34,6.21,9.12,12.26]) lift.pane(-1.27,h,.071,.963,.37,grey)
  coat(lift,.524,11.89,.084,1.405)
  // Street signs are vector geometry, including the two coats of arms.
  curtain(b,entry,-20.99,1.286,.051,9.584,2.51,7)
  entry.block(-20.938,3.124,.126,10.32,1.236,.206,white)
  entry.block(-20.938,2.498,.823,10.39,.093,1.686,0x718992)
  inscription(entry,-20.937,3.23,.25,.342,'MESTSKÝ ÚRAD',ink)
  inscription(entry,-20.937,2.707,.25,.304,'VÁROSI HIVATAL',iron)
  coat(entry,-23.918,3.096,.263,.911,true)
  coat(entry,-17.895,3.11,.263,.858)
  for (const sign of turns) {
    beam([10.3,3.281,20.938+sign*4.85],[11.643,2.533,20.938+sign*4.85],.042,iron)
  }
  const end=facade(b,4.484,-16.49,0,-1)
  coat(end,2.551,10.282,.02,1.743)
  // Low pavilions with planted terraces. Keep the notch in the plan.
  function pavilion(left,right,back,forward,height) {
    const x=(left+right)/2,z=(back+forward)/2,w=right-left,d=forward-back
    box(x,height/2-.05,z,w,height+.1,d,honey)
    box(x,height,z,w+.097,.175,d+.091,iron)
    box(x,height+.102,z,w-.26,.118,d-.26,cream)
    box(x,height+.171,z,w-.803,.146,d-.803,0x66793b)
    const long=facade(b,right,z,1,0), short=facade(b,x,back,0,-1)
    for (let y=.586;y<height;y+=.623) {
      long.pane(0,y,.014,d-.016,.024,joint)
      short.pane(0,y,.016,w-.021,.024,joint)
    }
    for (const s of turns) {
      for (let u=-d/2+.68;u<d/2-.67;u+=.938) {
        drum(x+s*(w/2-.614),height+.223,z+u,.293,.177+b.rand()*.29,.104,b.pick([0x637b31,0x879344,0x567236]),5)
      }
      for (let u=-w/2+1.49;u<w/2-.878;u+=.938) {
        drum(x+u,height+.223,z+s*(d/2-.638),.26,.152+b.rand()*.193,.161,0x617835,5)
      }
    }
  }
  pavilion(-3.49,13.22,-28.3,-16.37,4.39)
  pavilion(12.68,20.25,-16.37,-2.29,3.82)
  box(11.57,1.88,-12.595,2.384,3.832,7.55,honey)
  curtain(b,facade(b,20.25,-9.33,1,0),0,1.647,.036,10.525,1.882,7,true)
  curtain(b,facade(b,13.22,-22.33,1,0),0,2.826,.041,8.55,.803,6)
  curtain(b,facade(b,4.86,-28.3,0,-1),.761,2.76,.04,11.96,.687,8)
  const hall=facade(b,16.465,-16.37,0,-1)
  hall.pane(-1.57,1.657,.043,4.326,1.881,iron)
  // Smaller entrance to the wedding hall on the right, with a glazed canopy.
  const ceremonial=facade(b,13.43,-17.938,1,0)
  ceremonial.block(0,1.941,-.012,3.257,3.991,.484,white)
  curtain(b,ceremonial,0,1.452,.25,2.788,2.861,3)
  ceremonial.block(0,2.928,.925,3.165,.078,1.547,0x829fa5)
  inscription(ceremonial,0,3.272,.291,.154,'OBRADNÁ MIESTNOSŤ',ink)
  for (const s of turns) {
    ceremonial.block(.209*s,1.268,.302,.038,.864,.078,cream)
    entry.block(-20.938+.183*s,1.199,.181,.067,.979,.122,putty)
    entry.block(-20.938+1.661*s,1.244,.098,.077,2.483,.153,ink)
  }
  entry.block(-18.018,1.374,.141,1.225,2.284,.216,iron)
  entry.pane(-18.018,2.286,.266,1.049,.045,white)
  entry.pane(-18.018,2.176,.266,.715,.033,white)
  // Council chamber to the rear, antennae and mechanical services.
  box(-10.95,3.951,6.74,18.561,8.11,29.571,white)
  box(-14.079,3.951,-8.806,12.304,8.11,1.614,honey)
  box(-10.95,8.042,6.74,18.71,.19,29.694,grey)
  box(-10.95,8.151,6.74,17.92,.106,29.014,putty)
  const rear=facade(b,-20.234,6.634,-1,0)
  for (const y of [2.364,5.917]) curtain(b,rear,0,y,.062,25.815,1.864,13,true)
  roofPlant(b,4.58,4.55,12.58,4)
  roofPlant(b,-17.37,-4.06,8.21,3)
  for (const z of [8.894,11.92,23.65]) {
    drum(6.76,12.55,z,.064,4.732,.037,iron,6)
    for (const y of [14.44,15.428,16.417]) box(6.76,y,z,.056,.043,1.373,iron)
  }
  drum(14.61,14.411,12.43,.088,1.627,.061,iron,8)
  for (const s of turns) box(14.61,16.034,12.43+.164*s,.36,.63,.1,iron)
  civicFlags(b)
}

function oldVeca(b) {
  const {box,beam,drum,hip,glass}=b
  const plaster=0xe6d6b7, tile=0xa03327, rib=0x822a1c
  const x=-.242, tz=9.95
  box(x,4.683,3.126,9.082,9.585,17.688,plaster)
  box(x,.419,3.126,9.169,1.022,17.75,putty)
  box(x,9.296,3.126,9.387,.281,17.928,cream)
  roof(b,x,9.46,2.915,9.673,3.453,17.956,.23,tile,rib,1.029)
  const front=facade(b,x,11.97)
  front.block(0,9.477,.084,9.568,.284,.347,marble)
  front.block(0,9.152,.061,9.387,.136,.261,limestone)
  panelDoor(front,0,.135,1.945,3.12)
  front.arch(0,3.462,.063,1.266,2.155,cream)
  front.arch(0,3.614,.082,.975,1.851,stone)
  front.disc(0,7.23,.051,.994,cream)
  front.disc(0,7.23,.073,.823,0x775949)
  front.disc(0,7.23,.094,.712,0x987367)
  for (const s of turns) {
    front.block(s*4.043,4.689,.068,.784,9.118,.25,cream)
    front.block(s*4.043,.555,.102,1.048,1.269,.314,putty)
    front.block(s*4.043,8.981,.102,1.089,.323,.34,limestone)
    // Stepped Baroque wings, punctuated by a volute on each end.
    const curve=[[1.747,12.919],[2.143,12.064],[2.613,11.272],[3.093,10.725],
      [3.719,10.458],[4.129,10.48],[4.389,10.415],[4.512,10.152]]
    for (let i=1;i<curve.length;i++) {
      const [u,h]=curve[i-1], [v,k]=curve[i]
      const pts=[[u*s,9.56],[v*s,9.56],[v*s,k],[u*s,h]]
      front.poly(s>0 ? pts : pts.reverse(),.187,cream)
      beam(front.pt(s*u,h,.128),front.pt(s*v,k,.128),.111,limestone,.478)
    }
    front.disc(4.136*s,10.034,.221,.442,limestone)
    front.disc(4.136*s,10.034,.237,.361,cream)
    front.disc(4.136*s,10.034,.256,.208,stone)
    const f=facade(b,x+s*4.541,3.326,s,0)
    for (const u of [-8.168,-3.123,2.313,7.97]) {
      f.block(u,4.795,.071,.541,9.146,.212,cream)
      f.block(u,9.005,.139,.838,.34,.335,limestone)
    }
    for (const u of [-5.496,-.296,5.25]) {
      f.arch(u,3.916,.054,1.549,3.494,cream)
      f.arch(u,4.062,.083,1.236,3.2,glass(.18))
      f.pane(u,5.643,.098,.062,3.036,iron)
      for (const y of [5.109,6.097]) f.pane(u,y,.117,1.224,.062,iron)
    }
  }
  // Polygonal sanctuary and twin low annexes on either side of the choir.
  drum(.16,-.088,-7.88,4.151,9.496,4.151,plaster,12)
  drum(.16,9.227,-7.88,4.303,.239,4.34,cream,12)
  drum(.16,9.466,-7.88,4.598,3.432,.102,tile,12)
  for (const angle of [-PI/4,PI/4]) {
    const f=facade(b,.16+sin(angle)*4.025,-7.88-cos(angle)*4.025,sin(angle),-cos(angle))
    f.arch(0,4.237,.028,1.039,2.861,glass(.42))
  }
  drum(.16,12.895,-7.88,.085,.549,.065,iron,6)
  cross(b,.16,13.418,-7.88,.916,brass)
  for (const sign of turns) {
    const u=sign*6.096, z=sign>0 ? -5.76 : -6.96
    box(u,4.263,z,4.389,8.672,5.586,plaster)
    box(u,8.557,z,4.66,.294,5.851,cream)
    hip(u,8.718,z,5.087,2.808,6.178,.143,.143,tile)
    for (const [a,c] of [[sign,0],[0,1],[0,-1]]) {
      const f=facade(b,u+2.194*a,z+2.793*c,a,c)
      f.pane(0,6.117,.04,1.422,1.923,cream)
      f.pane(0,6.117,.066,1.191,1.764,glass(.33))
      f.pane(0,6.117,.08,.063,1.73,iron)
      f.pane(0,2.29,.048,.542,.888,walnut)
    }
  }
  box(x,12.981,tz,4.124,7.644,4.124,plaster)
  for (const [dx,dz] of axes) {
    const f=facade(b,x+dx*2.062,tz+dz*2.062,dx,dz)
    for (const sign of turns) f.block(sign*1.78,13.09,.035,.545,7.296,.204,cream)
    louvres(f,0,13.119,1.434,2.862)
    f.poly([[-2.054,16.75],[2.054,16.75],[0,18.632]],.04,cream)
    f.poly([[-1.71,16.909],[1.71,16.909],[0,18.409]],.065,plaster)
    f.disc(0,17.48,.078,.405,limestone)
    f.disc(0,17.48,.099,.302,slate)
    for (const s of turns) {
      beam(f.pt(s*2.28,16.741,.121),f.pt(0,18.824,.121),.152,cream)
      beam(f.pt(s*2.28,16.826,.121),f.pt(0,18.911,.121),.078,rib)
      const gable=[f.pt(0,18.801,.094),f.pt(2.236*s,16.75,.094),f.pt(0,16.75,-2.083)]
      b.face(tile,s>0 ? gable.reverse() : gable)
    }
  }
  const top=facade(b,x,tz+2.08)
  top.arch(0,10.084,.055,1.02,1.799,cream)
  top.arch(0,10.162,.089,.784,1.63,stone)
  top.disc(0,11.233,.107,.296,limestone)
  box(x,16.703,tz,4.449,.23,4.449,cream)
  drum(x,16.744,tz,2.116,1.871,1.586,tile,8)
  drum(x,18.609,tz,1.596,5.018,.086,0xb02723,8)
  repeat(8,(_,t)=>beam([x+1.605*cos(t*PI*2),18.607,tz+1.605*sin(t*PI*2)],[x,23.69,tz],.052,rib))
  drum(x,23.652,tz,.228,.341,.135,gold,9)
  cross(b,x,23.984,tz,1.394,brass)
}
function newVeca(b) {
  const {box,face,beam,extrude}=b
  const base=[
    [19.69,4.72],[19.1,5.88],[16.21,5.81],[14.38,8.85],[11.3,11.86],
    [7.1,13.87],[.89,14.44],[-4.44,13.21],[-9.33,10.71],[-13.42,6.41],
    [-14.49,3.18],[-14.59,-.9],[-13.22,-4.17],[-17.77,-4.6],[-17.03,-9.42],
    [-14.81,-13.73],[-12.26,-17.49],[-8.55,-20.47],[.48,-12.04],[5.15,-11.79],
    [9.22,-10.77],[13.03,-8.22],[15.73,-5.56],[17.06,-2.34],[17.49,.47],[16.78,1.7]
  ]
  const rotunda=(h,s=1)=>Array.from({length:36},(_,i)=>{
    const a=PI*i/18
    return [1.435+16.07*s*cos(a),h,1.196-13.294*s*sin(a)]
  })
  // White drum around the worship space. Recessed strip glazing at ground
  // level and a raised skylight along the long axis.
  extrude(0x9b9c9b,rotunda(-.18,.97),rotunda(.48,.97))
  extrude(0xf0f0eb,rotunda(.48,.97),rotunda(3.43,.97))
  extrude(white,rotunda(3.43),rotunda(10.49))
  extrude(putty,rotunda(10.49,1.006),rotunda(10.691,1.006))
  extrude(white,rotunda(10.691,1.003),rotunda(10.856,1.003))
  extrude(0xd0d0ca,rotunda(10.856,.978),rotunda(10.89,.978))
  const ring=rotunda(.24)
  for (let i=0;i<36;i++) {
    const [x,,z]=ring[i], [u,,v]=ring[(i+1)%36]
    const w=hypot(u-x,v-z)
    const f=facade(b,(x+u)/2,(z+v)/2,(z-v)/w,(u-x)/w)
    if (i<2 || i>=31 || (i>=16 && i<=26)) {
      curtain(b,f,0,1.94,.014,w-.013,2.819,2)
      if (i%2===0) box(x,1.724,z,.327,3.523,.295,white)
    }
    if (i%3===0) f.block(w/2,6.972,.013,.046,6.933,.056,0xd1cdc2)
  }
  box(-3.331,11.045,1.196,22.352,.306,3.934,white)
  for (const s of turns) {
    const pts=[[-14.45,11.185,1.196+s*1.843],[7.718,11.185,1.196+s*1.843],
               [7.718,11.736,1.196],[-14.45,11.736,1.196]]
    face(0x92b7c8,s>0 ? pts : pts.reverse())
    repeat(13,i=>beam([-14.446+i*1.844,11.21,1.196+s*1.866],[-14.446+i*1.844,11.773,1.196],.095,white))
  }
  box(-3.338,11.716,1.196,22.388,.132,.093,white)
  // North-west crescent of the side chapel.
  const wing=base.slice(12,19).reverse()
  for (const [h,r,c] of [[-.12,6.553,white],[6.553,6.754,putty],[6.754,6.898,white]]) {
    extrude(c,wing.map(([x,z])=>[x,h,z]),wing.map(([x,z])=>[x,r,z]))
  }
  for (const j of [13,14,15,16]) {
    const [x,z]=base[j], [u,v]=base[j+1]
    const w=hypot(u-x,v-z)
    const f=facade(b,(x+u)*.5,(z+v)*.5,(v-z)/w,(x-u)/w)
    curtain(b,f,0,5.342,.04,w-.63,.823,3)
  }
  const screen=base.slice(0,3).reverse()
  screen.push([15.061,-.027])
  const footprint=screen.map(([x,z])=>[x,.017,z])
  extrude(white,footprint,screen.map(([x,z])=>[x,13.612,z]))
  // Light through a narrow glass wedge at the entrance.
  const [x,z]=base[0], dx=3.463, dz=3.601, w=hypot(dx,dz)
  const f=facade(b,x-dx/2,z-dz/2,dz/w,-dx/w)
  f.block(0,6.873,.042,w,13.786,.285,white)
  f.block(-1.152,6.197,.188,2.165,12.424,.108,0x486873)
  for (const y of [2.83,6.33,9.522]) f.block(-1.152,y,.259,2.155,.187,.136,white)
  f.block(1.03,12.39,.327,.15,9.345,.233,iron)
  f.block(1.03,15.224,.327,3.234,.167,.233,iron)
  for (const y of [8.52,10.14,12.427]) f.block(1.03,y,.213,.6,.11,.375,putty)
  box(17.442,.134,2.11,4.509,.245,6.78,putty)
}

function culture(b) {
  const {box,beam,drum}=b
  const pale=0xdedbd2, cladding=0x9ca1a5, lintel=0x535960
  // Main hall, lobby and offices, taller fly tower above the rear of the stage.
  box(0,5.386,0,43.86,10.972,43.84,pale)
  box(0,10.91,0,43.97,.176,43.94,iron)
  box(0,11.02,0,43.533,.09,43.54,putty)
  box(2.42,11.384,.39,38.316,.926,22.591,0xa9a89f)
  box(2.42,11.888,.39,38.419,.149,22.719,slate)
  box(-9.45,14.284,-12.68,13.893,6.918,12.673,cream)
  box(-9.45,17.738,-12.68,14.061,.144,12.881,iron)
  box(-9.45,17.84,-12.68,13.52,.092,12.26,slate)
  for (const s of turns) {
    for (const z of [-16.866,-10.65]) {
      box(-9.45+s*5.36,17.932,z,.74,.18,.88,white)
    }
  }
  roofPlant(b,1.58,-4.881,11.938,3)
  roofPlant(b,8.17,14.491,11.052,3)
  const front=facade(b,0,21.92)
  front.block(4.079,5.5,.034,35.36,10.69,.13,cladding)
  for (const y of [2.26,3.994,5.661,7.364,9.034,10.54]) {
    front.pane(0,y,.126,43.78,.036,0x787c7e)
  }
  for (let x=-21.45; x<21.7; x+=1.731) front.pane(x,5.534,.137,.025,10.6,0x7d848a)
  for (let i=0;i<5;i++) {
    const x=-10.028+6.981*i
    curtain(b,front,x,8.637,.159,6.414,1.761,5,true)
    curtain(b,front,x,i<3 ? 5.231 : 5.872,.163,6.444,i<3 ? 3.292 : 2.048,5,true)
    if (i<3) {
      front.pane(x,2.097,.164,6.349,.994,lintel)
      repeat(6,j=>front.pane(x,1.705+.144*j,.184,6.245,.071,iron))
    } else curtain(b,front,x,2.872,.161,6.421,2.966,5)
  }
  coat(front,-17.895,7.26,.158,1.667)
  inscription(front,-17.852,5.788,.224,.492,'DOM KULTÚRY',ink)
  for (const s of turns) {
    const f=facade(b,s*21.93,0,s,0)
    for (let u=-20.54;u<21.87;u+=2.162) f.pane(u,5.516,.03,.024,10.819,0x9a9990)
    for (const y of [2.093,5.116,8.551]) {
      curtain(b,f,-15.962*s,y,.059,10.177,1.86,8,true)
      curtain(b,f,15.87*s,y,.063,9.739,1.73,7,true)
    }
    for (const u of [-7.37,7.37]) f.pane(u,1.517,.059,2.441,3.064,iron)
  }
  for (const y of [2.1,5.313,8.528]) {
    const f=facade(b,0,-21.92,0,-1)
    curtain(b,f,0,y,.05,41.58,1.766,29,true)
  }
  // Sleek dark entrance frame, stainless rails and access ramp.
  box(13.658,4.413,23.023,12.757,.594,2.284,lintel)
  for (const s of turns) box(13.658+6.037*s,2.068,23.023,.668,4.322,2.284,lintel)
  box(13.658,.611,23.451,13.821,1.296,3.294,white)
  repeat(7,i=>box(13.558,1.114-.164*i,25.137+i*.321,12.894,.201,.351,putty))
  for (const x of [7.28,10.48,16.851,20.051]) {
    for (const z of [25.027,27.218]) box(x,z>26 ? .515 : 1.659,z,.069,1.032,.069,iron)
    for (const h of [1.507,1.812,2.166]) beam([x,h,25.014],[x,h-1.144,27.241],.057,iron)
  }
  beam([-12.373,.017,23.25],[7.176,1.183,23.25],.213,pale,2.064)
  for (const s of turns) {
    const z=23.25+s*.949
    for (const h of [.561,.94]) beam([-12.373,h, z],[7.176,1.175+h,z],.05,iron)
    repeat(10,i=>box(-12.29+i*2.15,.539+i*.128,z,.062,.987,.062,iron))
  }
  box(-10.842,.247,29.571,17.281,.494,3.491,limestone)
  box(-10.842,.511,29.571,16.995,.081,3.201,0x554435)
  repeat(29,i=>{
    const x=-18.82+16.021*b.rand(),z=28.578+1.93*b.rand()
    drum(x,.546,z,.664,.451+b.rand()*.618,.323,b.pick([0x586938,0x759039,0x546633,0x914946]),6)
  })
}

function waterTower(b) {
  const {drum,beam}=b
  const grey=0x9ca4a7,rust=0x8e5033
  drum(0,-.165,0,1.84,.622,1.804,stone,12)
  drum(0,.451,0,1.23,.929,.71,grey,12)
  drum(0,1.361,0,.686,29.59,.66,white,12)
  for (let y=2;y<30;y+=4.68) drum(0,y,0,.707,.099,.707,grey,12)
  drum(0,29.976,0,.848,1.634,1.574,grey,12)
  // Hydrosphere tank with welds, service hatch and circular guard rail.
  const R=3.921, center=34.42
  repeat(13,i=>{
    const a=PI*(i/13-.5), c=PI*((i+1)/13-.5)
    drum(0,center+R*sin(a),0,Math.max(R*cos(a),.018),R*(sin(c)-sin(a)),R*cos(c),i<3 ? 0xbfc6c4 : 0xe7e7e1,20)
  })
  for (const a of [-PI*.19,.003,PI*.19]) {
    const r=R*cos(a)+.045
    drum(0,center+R*sin(a),0,r,.059,r,grey,20)
  }
  drum(0,38.166,0,1.076,.221,1.051,rust,14)
  drum(0,38.39,0,.463,.198,.463,grey,10)
  repeat(12,i=>{
    const point=(n,h)=>[1.037*cos(n*PI/6),h,1.037*sin(n*PI/6)]
    for (const y of [38.717,39.057]) beam(point(i,y),point(i+1,y),.042,rust)
    if (!(i%2)) beam(point(i,38.297),point(i,39.067),.053,rust)
  })
}
function avenue(b,index) {
  const {box}=b
  const colors=[0xbab9ad,0xb38a51,0x939998]
  const height=[3.78,3.57,3.413][index]
  box(0,.136,0,.717,.292,.717,iron)
  box(0,height/2+.065,0,.737,height,.737,stone)
  const h=height/6
  repeat(6,i=>box(0,.091+h*(i+.5),0,.757,h-.012,.757,colors[index]))
  if (index!==0) return
  const f=facade(b,0,.379)
  f.disc(0,height-.229,.014,.28,iron)
  f.disc(0,height-.229,.025,.253,putty)
  coat(f,0,height-.246,.036,.298)
  inscription(f,0,height-.925,.039,.127,'ŠAĽA',ink)
  f.line(-.373,1.522,.352,1.95,.016,.029,ink)
  f.line(-.373,1.522,.352,1.307,.016,.029,ink)
  f.line(.352,1.95,.352,1.307,.016,.029,ink)
}

// Centroids and footprints follow ÚGKK SR / INSPIRE. Standalone monuments
// follow OSM nodes. Keeping each site separate lets Three frustum-cull a
// distant neighbourhood without issuing its draw call.
export function salaLandmarks({night=false}={}) {
  const town=new THREE.Group()
  town.name='Šaľa'
  const surface=weathering(town,night).layer('TOWN')
  function place(name,x,z,azimuth,draw) {
    const b=workshop(true,surface)
    draw(b)
    const site=b.finish(name)
    site.position.set(x,0,z)
    site.rotation.y=-azimuth*PI/180
    town.add(site)
  }
  place('Kostol sv. Margity Antiochijskej',-66.26,-155.02,46.59,margita)
  place('Renesančný kaštieľ',-23.44,-236.28,46.9,castle)
  place('Trojičný stĺp',-109.78,-117.47,44.76,trinity)
  place('Mestský úrad Šaľa',-193.47,-122.18,-46.94,townhall)
  place('Dom ľudového bývania',-259.26,-231.66,50.88,cottage)
  place('Kostol Svätej rodiny',1078.54,-2019.72,-39.54,oldVeca)
  place('Kostol Panny Márie Pomocnice kresťanov',836.38,-1411.6,0,newVeca)
  place('Dom kultúry Šaľa',-402.98,-483.13,-48.1355,culture)
  place('Vodojem',...replaceBuildings[7],0,waterTower)
  place('Sv. Florián',-89.88,-127.81,46.59,b=>saint(b,-.124,true))
  place('Sv. Ján Nepomucký',-96.92,-135.54,46.59,b=>saint(b,.124,false))
  place('Pešia zóna I',-150.4,-123.94,-46.44,b=>avenue(b,0))
  place('Pešia zóna II',-146.03,-128.55,-46.44,b=>avenue(b,1))
  place('Pešia zóna III',-141.87,-132.93,-46.44,b=>avenue(b,2))
  return town
}
