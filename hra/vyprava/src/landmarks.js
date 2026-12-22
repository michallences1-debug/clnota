import * as THREE from 'three'

// Model units are metres. Along the quay the front faces -X. Only the two
// piers below a bridge break the passage, at ±0.68 of the channel half-width.
const TAU = Math.PI * 2
const sides = [-1, 1]
const pairs = (n, fn) => { for (let i = 0; i < n; ++i) fn(i, i / n) }
const iron = 0x233d44, umber = 0x573f34, windowBlue = 0x29414a
const limestone = 0xe7d2ab, copper = 0x477975, gold = 0xe7aa4d
const brick = 0xa9452f, ivory = 0xffedd0
const add = (a,b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]]
const mul = (a,b) => [a[0]*b, a[1]*b, a[2]*b]
const fromTo = (a,b) => [b[0]-a[0], b[1]-a[1], b[2]-a[2]]
const unit = a => mul(a, 1 / (Math.hypot(...a) || 1))
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]

// Model directly into indexed face buffers. One opaque draw and optionally
// one unlit draw per site, including every individual stone and window.
export function workshop(night=false, paint=null) {
  // Šaľa combines surface tags and lit panes in the same pass. The generic
  // route workshops still use their original untextured, two-pass batches.
  let finishType = paint?.base ?? 0
  function coat(value) {
    const previous = finishType
    finishType = value
    return previous
  }
  const fresh = () => [0,1].map(() => ({p:[], c:[], i:[], surface:paint ? [] : null}))
  let buffers = fresh()
  const parts = []
  let seed = 39163
  const rand = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296)
  const pick = arr => arr[Math.floor(rand()*arr.length)]
  const colorCache = new Map()
  const lit = rgb => rgb + 0x1000000
  const glass = (p=.66) => night && rand() < p ? lit(pick([0xffc15e,0xffa64a,0xffe6a3])) : pick([windowBlue,0x354956,0x20343b])+(paint?0x2000000:0)
  const light = (col=0xffd18a) => night ? lit(col) : ivory
  // Point order on a face is anticlockwise seen from the outside.
  function face(col, vertices, shade=1) {
    const glaze = !!paint && col >= 0x2000000
    const glow = !glaze && col >= 0x1000000
    const {p,c,i,surface} = buffers[+(!paint && glow)]
    const skin = glow ? 11 : glaze ? 15 : finishType
    let color = colorCache.get(col)
    if (!color) colorCache.set(col, color = new THREE.Color(col & 0xffffff))
    const offset = p.length / 3
    for (let j = 0; j < vertices.length; j++) {
      const v = vertices[j]
      p.push(v[0],v[1],v[2])
      if (surface) surface.push(skin, v[4] ? Math.round(v[4]*1000) : 0)
      const s = glow ? 1 : shade*(v[3] ?? 1)
      c.push(color.r*s,color.g*s,color.b*s)
      if (j >= 2) i.push(offset, offset+j-1, offset+j)
    }
  }
  function extrude(col, bottom, top, shade=1, open=false) {
    const n = bottom.length
    for (let i=0; i<n; i++) {
      const j = (i+1)%n
      face(col, [bottom[i],bottom[j],top[j],top[i]], shade)
    }
    if (!open) {
      face(col, top, shade)
      face(col, [...bottom].reverse(), shade*.65)
    }
  }
  const rectangle = (x,y,z,w,d,a) => [
    [x-w/2,y,z+d/2,a],[x+w/2,y,z+d/2,a],[x+w/2,y,z-d/2,a],[x-w/2,y,z-d/2,a]
  ]
  function hip(x,y,z,w,h,d,tw,td,col,shade=1) {
    extrude(col,rectangle(x,y,z,w,d,.81),rectangle(x,y+h,z,tw,td,1),shade)
  }
  function box(x,y,z,w,h,d,col,shade=1) {
    const ao = h > .4 ? .88 : 1
    extrude(col,rectangle(x,y-h/2,z,w,d,ao),rectangle(x,y+h/2,z,w,d,1),shade)
  }
  // Square-section strut aligned between two points. For a beam in the XY
  // plane thickness runs in that plane and depth along Z.
  function beam(a,b,thick,col,depth=thick,shade=1) {
    const axis = unit(fromTo(a,b))
    const u = mul(unit(cross(axis, Math.abs(axis[2]) < .999 ? [0,0,1] : [0,1,0])),thick/2)
    const v = mul(cross(axis,unit(u)),depth/2)
    const ring = origin => [[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j]) =>
      add(origin,add(mul(u,i),mul(v,j))))
    extrude(col,ring(a),ring(b),shade)
  }
  // Lathed tower or conical roof, with flat facets. A is the base elevation.
  function drum(x,a,z,r,h,R,col,n=10,rot=0,shade=1) {
    const circle = (y,r,s) => Array.from({length:n}, (_,i) => {
      const theta = rot + TAU*i/n
      return [x+r*Math.cos(theta),y,z-r*Math.sin(theta),s]
    })
    extrude(col,circle(a,r,.84),circle(a+h,Math.max(R,.012),1),shade)
  }
  // Thin stone, glass or markings let into a wall facing the river.
  function panel(x,y,z,w,h,col,shade=1) {
    face(col,[[x,y-h/2,z-w/2],[x,y-h/2,z+w/2],[x,y+h/2,z+w/2],[x,y+h/2,z-w/2]],shade)
  }
  // A separate batch only for rigid assemblies which move together.
  function moving(name,origin,draw,tick) {
    const parent = buffers
    buffers = fresh()
    draw()
    const node = batch(name,origin)
    parts.push({node,tick})
    buffers = parent
  }
  function batch(name,origin) {
    const root = new THREE.Group()
    root.name = name
    if (origin) root.position.set(...origin)
    buffers.forEach(({p,c,i,surface},pass) => {
      if (!p.length) return
      const geo = new THREE.BufferGeometry()
      geo.setIndex(i)
      geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3))
      geo.setAttribute('color',new THREE.Float32BufferAttribute(c,3))
      if (surface) geo.setAttribute('clnSurface', new THREE.Uint16BufferAttribute(surface,2))
      if (origin) geo.translate(-origin[0],-origin[1],-origin[2])
      geo.computeVertexNormals()
      geo.computeBoundingSphere()
      const mat = paint?.material ?? (pass ? new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false})
                       : new THREE.MeshLambertMaterial({vertexColors:true}))
      const mesh = new THREE.Mesh(geo,mat)
      mesh.name = name + (pass ? '-lights' : '-stonework')
      mesh.castShadow = mesh.receiveShadow = !pass
      root.add(mesh)
    })
    return root
  }
  function finish(name,side=1) {
    const root = batch(name)
    root.scale.x = side < 0 ? -1 : 1
    if (parts.length) {
      for (const {node} of parts) root.add(node)
      root.userData.tick = time => {
        for (const {node,tick} of parts) tick(node,time)
      }
    }
    // Tick callbacks only need the finished meshes.
    buffers = null
    return root
  }
  return {night,rand,pick,lit,glass,light,coat,face,extrude,hip,box,beam,drum,panel,moving,finish}
}

function bridgeBase(b,width,kind) {
  const {box,beam,hip,rand,pick,light,lit} = b
  const rail = kind === 'rail', chain = kind === 'chain'
  const span = width*.68, d = rail ? 4.4 : 5.2, reach = width+5
  const rim = rail ? copper : chain ? 0x4a7569 : 0xb53824
  const deck = 7.72
  // Beam soffits, stringers and bridge deck.
  box(0,deck-.46,0,reach*2,.64,d-.25,iron)
  box(0,deck-.095,0,reach*2,.19,d,0x675f53)
  for (const sign of sides) {
    const x = sign*span
    hip(x,-.78,0,2.38,1.66,6.8,2.22,6.58,0x605e53)
    hip(x,.88,0,2.11,5.55,6.35,1.78,5.76,chain ? 0xcbb693 : 0x9a927f)
    box(x,.87,0,2.3,.19,6.55,0x837967)
    box(x,6.5,0,2.28,.34,6.43,chain ? limestone : 0xbeb39a)
    box(x,6.72,0,2.35,.14,6.5,0x595951)
    box(x,6.86,0,1.67,.2,5.4,0x403f38)
    // Mottled masonry, blackened waterline, stone courses.
    for (const f of sides) {
      pairs(11,i => {
        const y = 1.08+i*.485, dz = f*(3.174-(y-.88)*.05315)
        box(x,y,dz,1.97-i*.026,.035,.038,0x6d695d)
        box(x+(rand()-.5),y+.21,dz-.004*f,.23+rand()*.46,.34,.029,pick([0xb4a38c,0x9b8d78,0xccc1a3]),.85)
      })
      box(x,1.62,3.24*f,.21,2.85,.11,ivory)
      pairs(5,i => box(x,.42+i*.56,3.31*f,.21,.23,.05,brick))
      for (const edge of sides) {
        box(x+.75*edge,5.99,2.92*f,.1,.48,.12,0x656355)
        box(x+.75*edge,6.25,2.92*f,.15,.13,.14,light())
      }
    }
    box(sign*(width+2.64),3.1,0,4.95,7.88,6.8,0x948c76)
    box(sign*(width+2.64),6.64,0,5.16,.45,7,0xbfb8a4)
    // The abutment is keyed into the bank. Chain bridge piers also carry
    // horizontal string courses on their long faces, visible in the fairway.
    const shore = sign*(width+2.64)
    box(shore,.51,0,5.08,1.08,6.93,0x59645f)
    box(shore,1.11,0,5.14,.24,7.01,0x83796b)
    pairs(9,i => {
      const y = 1.61+i*.54
      box(shore,y,0,4.99,.049,6.85,0x6d6659)
      box(x,y,0,2.1-.032*i,.045,5.69,0x716955)
      for (const edge of sides) {
        const c = pick([0xa19882,0xb6aa95,0x857a66])
        box(shore+(rand()-.5)*3.58,y+.27,edge*3.403,1.19,.44,.03,c,.96)
        box(shore-2.476*sign,y+.27,edge*(.41+rand()*2.2),.03,.44,1.15,c,.91)
        box(x-sign*(1.027-.016*i),y+.21,edge*(.37+rand()*1.76),.044,.36,.95,c,.9)
      }
    })
    for (const f of sides) {
      box(shore+2.11*f,3.8,0,.39,5.41,7.08,0xb4a38c)
      box(shore+2.11*f,6.19,0,.61,.41,7.25,limestone)
      box(shore-2.46*sign,3.8,2.84*f,.14,5.36,.41,0xa6987c)
    }
    box(0,6.79,sign*d*.28,reach*2,.31,.29,iron,.87)
    for (let i=0;i<Math.floor(reach/2);i++)
      box(sign*(2*i+.88),6.86,0,.22,.33,d*.88,iron)
    const z = sign*d*.5
    box(0,7.23,z,reach*2,.66,.17,rim)
    box(0,6.94,z,reach*2,.11,.21,0x2d4346)
    box(0,7.6,z,reach*2,.13,.24,chain ? gold : 0xe0c599)
    box(0,8.36,z,reach*2,.082,.08,rim)
    box(0,8.03,z,reach*2,.046,.048,rim)
    const nr = Math.ceil(reach*1.35)
    pairs(nr+1,i => {
      const px = reach*(2*i/nr-1)
      box(px,7.95,z,.075,.88,.079,rim)
      box(px,7.26,z,.085,.54,.22,rim,.78)
      if (i%2===0) box(px,7.2,0,.24,.53,d-.15,iron)
    })
    // A diamond navigation mark on the upstream and downstream faces.
    for (const [i,j] of [[1,1], [1,-1], [-1,1],[-1,-1]]) {
      beam([.52*i,7.2,z+sign*.16],[0,7.2+.52*j,z+sign*.16],.14,iron,.07)
    }
    beam([-.19,7.01,z+sign*.17],[.19,7.39,z+sign*.17],.525,lit(0xffcb38),.08)
    box(0,6.79,z,.17,.26,.23,iron)
    box(0,6.62,z,.34,.12,.17,lit(0xffdd97))
  }
  return {reach,span,d,deck,rim}
}

function railBridge(b,width) {
  const {box,beam,glass,light} = b
  const {reach,span,d,deck,rim} = bridgeBase(b,width,'rail')
  const track = 0x766555
  const half = d*.5-.27
  // Three independent lattice spans and their overhead lateral bracing.
  for (const [a,end,count] of [[-reach,-span,4],[-span,span,10],[span,reach,4]]) {
    const pitch = (end-a)/count, height = count === 10 ? 5.3 : 4.2
    const station = i => a+pitch*i
    const y = i => deck+3.4+(height-3.4)*Math.min(1,i*.91,(count-i)*.91)
    pairs(count+1,i => {
      const x = station(i), h = y(i)
      box(x,h,0,.15,.16,half*2,rim)
      for (const f of sides) {
        const z = half*f
        box(x,(h+deck)/2,z,.17,h-deck,.19,rim)
        box(x,h,z,.42,.29,.26,rim,.85)
        box(x,deck+.14,z,.46,.38,.28,rim,.72)
        if (i===count) continue
        const nx = station(i+1), next = y(i+1)
        beam([x,h,z],[nx,next,z],.28,rim,.24)
        beam([x,h+.14,z],[nx,next+.14,z],.065,0x669584,.28)
        beam([x,i%2 ? h : deck,z],[nx,i%2 ? deck : next,z],.175,0x3e6663,.18)
        if (i>0 && i<count-1) beam([x,h,z],[nx,next,-z],.084,0x3b655d)
      }
    })
  }
  for (const z of [-.69,.69]) box(0,deck+.11,z,reach*2,.12,.11,0x594a40)
  const ties = Math.ceil(reach*2.35)
  pairs(ties,i => box((2*i/ties-1)*reach,deck+.042,0,.21,.082,2.2,track))
  for (const x of [-reach+1,-span,0,span,reach-1]) {
    box(x,deck+3.65,-1.7,.095,7.3,.1,iron)
    box(x,deck+7.13,-.68,.11,.09,2.8,iron)
    beam([x,deck+6.02,-1.7],[x,deck+7.13,.34],.052,iron)
    box(x,deck+6.9,.34,.14,.42,.14,0x4c5d55)
  }
  box(0,deck+6.8,.34,reach*2,.036,.036,iron)
  // Two covered approaches occlude the reset of the passing commuter train.
  for (const f of sides) {
    const x = f*(reach+8.19)
    b.hip(x,0,0,16.54,7.65,14.41,16.54,6.61,0x79745c)
    box(x,7.64,0,16.54,.15,6.41,0x887568)
    for (const z of sides) {
      box(x,9.52,z*2.35,16.54,3.69,1.49,0x65705e)
      box(f*(reach+.16),9.56,z*2.13,.37,4.18,1.21,0x9a8d75)
      box(f*(reach+.16),11.14,z*2.13,.58,.23,1.32,0xc0ad8e)
      for (let i=0;i<5;i++) {
        const u=f*(reach+1.93+i*3.1)
        oak(b,u,4.86,z*4.26,6.03+b.rand()*3.88)
      }
    }
    b.hip(x,11.31,0,16.62,1.18,6.93,16.32,4.13,0x586840)
    box(f*(reach+.16),11.51,0,.38,.54,5.69,0x9a8d75)
    box(f*(reach+.16),11.92,0,.52,.28,5.78,limestone)
  }
  // A red commuter train breaks the cool silhouette.
  b.moving('vlak',[0,0,0],()=>{
    const engineX = -3.95
    for (let car=0;car<2;car++) {
      const x = engineX+car*7.9, base = deck+.18
      box(x,base+.24,0,7.41,.4,2.14,iron)
      box(x,base+.99,0,7.5,1.22,2.48,0xb43421)
      box(x,base+2.02,0,7.5,.87,2.48,0xe9dfbd)
      box(x,base+1.39,0,7.52,.15,2.5,ivory)
      b.hip(x,base+2.45,0,7.52,.31,2.52,7.21,2.12,0x6e766d)
      box(x,base+2.87,0,2.45,.29,1.35,0x475354)
      for (const f of sides) {
        pairs(6,i => box(x-3+i*1.19,base+2.04,f*1.25,.88,.62,.034,glass()))
        for (const end of sides) box(x+end*2.37,base+.22,f*1,.64,.42,.27,0x262b29)
        if (!car) {
          box(x-3.77,base+2,f*.54,.038,.61,.89,windowBlue)
          box(x-3.78,base+1.14,f*.92,.047,.18,.18,light())
        }
      }
    }
  },(node,time) => {
    const end = reach+8.23
    node.position.x = end-((time*4.79+end)%(end*2))
  })
}

// Stone towers straddling a roadway. The arch barrel consists of voussoirs
// rather than a texture so it reads from the water and during a flyby.
function chainBridge(b,width) {
  const {box,beam,drum,face,light,rand} = b
  const {reach,span,d,deck} = bridgeBase(b,width,'chain')
  const chain = 0x3b625b
  for (const sign of sides) {
    const x = sign*span
    for (const f of sides) {
      const z = f*2.06
      box(x,10.05,z,2.1,5.62,1.41,limestone)
      box(x,7.99,z,2.28,.62,1.58,0xc3b192)
      pairs(10,i => box(x,8.46+i*.38,z,2.12,.032,1.45,0xbaa98c))
      box(x,12.41,z,2.30,.25,1.58,ivory)
      for (const edge of sides) {
        box(x+.8*edge,10.38,f*2.795,.25,4.01,.18,0xeddfbf)
        box(x+.8*edge,12.15,f*2.798,.32,.15,.23,0xcbab82)
      }
      box(x,10.24,2.789*f,1.1,3.05,.065,0xb6ab8e)
      box(x,10.25,2.84*f,.88,2.76,.05,0xdac6a2)
    }
    const arch = (theta,v,y) => [x+v,12.47+y,1.367*Math.cos(theta)]
    pairs(14,i => {
      const t = i*Math.PI/14, u = (i+1)*Math.PI/14
      const a = 1.37*Math.sin(t), c = 1.37*Math.sin(u), top = 14.54-12.47
      const shade = .86+.16*rand()
      const lo = [arch(t,-1.05,a),arch(t,1.05,a),arch(u,1.05,c),arch(u,-1.05,c)]
      const hi = [arch(t,-1.05,top),arch(t,1.05,top),arch(u,1.05,top),arch(u,-1.05,top)]
      face(0x807d6d,[...lo].reverse())
      face(limestone,[lo[1],lo[2],hi[2],hi[1]],shade)
      face(limestone,[lo[3],lo[0],hi[0],hi[3]],shade)
    })
    for (const f of sides) {
      box(x,13.69,f*2.05,2.11,1.76,1.43,0xe2cfa9)
      box(x,14.71,f*2.82,1.31,.5,.13,0x9e8259)
      drum(x,14.9,f*2.18,.19,.68,.19,0xc9ae83)
    }
    box(x,14.64,0,2.37,.28,5.96,ivory)
    box(x,15.03,0,2.14,.55,5.55,0xd5c4a4)
    box(x,15.37,0,2.38,.14,5.94,ivory)
    b.hip(x,15.44,0,2.08,.38,5.48,1.78,5.13,0xc2ab8b)
    for (const f of sides) {
      box(x,15.07,f*2.8,1.64,.26,.06,0x6d624e)
      pairs(5,i => box(x-.71+.354*i,15.08,f*2.86,.18,.18,.11,gold))
      box(x,10.1,f*2.944,.49,.59,.15,0x866032)
      box(x,10.5,f*2.98,.61,.17,.19,gold)
    }
  }
  for (const f of sides) {
    const z = f*(d*.5-.15)
    for (const [left,right,n,yAt] of [
      [-span,span,22,t => 9.18+6.2*Math.pow(2*t-1,2)],
      [span,reach,8,t => 8.19+7.18*(1-t)**1.68],
      [-span,-reach,8,t => 8.19+7.18*(1-t)**1.68]
    ]) {
      const xAt = t => left+(right-left)*t
      pairs(n,(i,t) => {
        const x = xAt(t), y = yAt(t), xn = xAt(t+1/n), yn = yAt(t+1/n)
        for (const dy of [0,.24]) beam([x,y+dy,z],[xn,yn+dy,z],.125,chain,.19)
        if (i) {
          box(x,(y+deck)/2,z,.066,y-deck,.073,chain)
          box(x,y+.13,z,.16,.4,.24,chain)
          box(x,y+.14,z+f*.139,.12,.12,.06,light())
        }
        if (i%3===1) {
          box(x,8.91,z+.32*f,.084,2.44,.093,iron)
          box(x,8.02,z+.17*f,.13,.16,.48,chain)
          box(x,10.19,z+.32*f,.205,.41,.19,light())
          box(x,10.41,z+.32*f,.28,.092,.29,chain)
        }
      })
    }
    box(0,7.45,z+.3*f,reach*2,.06,.062,light(0xe4a75d))
  }
}

function steelBridge(b,width) {
  const {box,beam,light} = b
  const {span,d,deck} = bridgeBase(b,width,'steel')
  const red = 0xc13e25
  const height = Math.min(10.3,span*.58)
  const point = (t,f,y=0) => {
    const arch = 4*t*(1-t)
    return [(t*2-1)*span,deck+.15+arch*height+y,f*(d*.48-arch*.47)]
  }
  pairs(24,(i,t) => {
    const u = t+1/24
    for (const f of sides) {
      const a = point(t,f), c = point(u,f)
      beam(a,c,.52,red,.44)
      beam(point(t,f,.29),point(u,f,.29),.093,0xe25b37,.46)
      if (i>0) {
        beam([a[0],deck,f*d*.48],a,.066,0x8b3c2c)
        if (i%2 === 0) {
          for (const j of sides) {
            beam([a[0]+j*span/12,deck,f*d*.48],a,.053,0xae6447)
          }
          box(a[0],a[1],a[2]+f*.235,.18,.16,.09,light(0xff8245))
        }
      }
      if (i>=4 && i<20 && i%2===0) beam(a,point(t+2/24,-f),.14,0xa12f1c)
    }
    if (i>=4 && i<=20 && i%2===0) beam(point(t,1),point(t,-1),.24,red)
  })
}

function dam(b,width) {
  const {box,beam,hip,light,lit,glass,pick,rand} = b
  const length = width+3.4, count = Math.max(4,Math.round(length*.38))
  const span = 2*length/count, concrete = 0xb6ad95
  pairs(count+1,i => {
    const x = span*i-length
    hip(x,-.78,0,1.38,6.57,5.72,1.15,3.9,concrete)
    box(x,5.9,0,1.46,.31,4.1,0x857e70)
    box(x,6.82,0,1.06,1.57,2.3,0x657771)
    box(x,7.64,0,1.26,.19,2.56,0x353d3c)
    box(x,.25,2.67,1.47,.66,.4,0x475959)
    pairs(8,j => {
      const y = 1.34+.42*j
      box(x-.28,y,2.864-(y+.78)*.139,.47,.3,.045,j%2 ? 0xe9dfbb : 0xbd4024)
    })
    if (i===count) return
    const c = x+span/2
    box(c,1.37,0,span-.84,4.94,1.4,0x38504d)
    pairs(7,j => box(c,.21+.52*j,.81,span-1.11,.36,.25,pick([0x387470,0x417273,0x396662])))
    for (const f of sides) {
      box(c+f*(span/2-.85),2.72,1,.21,5.85,.26,0x273c3e)
      box(c+f*(span/2-.82),2.74,1.21,.09,5.34,.12,0xc29550)
      beam([c,1.61,1.1],[c+f*(span/2-.79),3.1,1.1],.17,0x224242)
    }
    box(c,3.72,.84,span-1.2,.2,.9,iron)
    box(c,5.1,1.44,.079,.52,.081,iron)
    box(c,4.55,1.47,.82,.79,.09,0xae2e20)
    box(c,4.55,1.53,.61,.14,.08,lit(0xfff0cc))
    box(c,5.18,1.97,.28,.2,.27,lit(0xf43e22))
    box(c,5.45,1.5,.091,.76,1.19,iron)
    // Visible water staining down the face of the gate.
    pairs(6,j => box(c+(j-2.5)*(span-2)/6,2.98,1.004,.04+.1*rand(),.69+rand()*.55,.062,0x7d5539))
  })
  box(0,5.77,0,length*2,.49,3.7,0x88816f)
  box(0,5.93,1.86,length*2,.23,.14,ivory)
  for (const z of [-1.76,1.76]) {
    const posts = Math.round(length*1.4)
    pairs(posts+1,i => box((2*i/posts-1)*length,6.45,z,.08,1.02,.08,gold))
    for (const y of [6.45,6.93]) box(0,y,z,length*2,.073,.082,gold)
  }
  // A gantry straddles the deck opposite the control cabin.
  const x = length*.43, s = span*.62
  for (const f of sides) {
    for (const e of sides) {
      box(x+s*f,8.55,e*1.35,.29,5.18,.34,0xd56b2c)
      box(x+s*f,6.12,e*1.35,.77,.31,.52,iron)
      beam([x+s*f,9,e*1.35],[x+s*f*.5,11,e*1.35],.15,0xe5a445)
    }
    box(x,11.1,f*1.35,2*s+.73,.58,.45,0xf09f35)
    box(x+s*f,11.1,0,.29,.58,2.69,0xb96d37)
  }
  box(x,10.54,0,1.98,.69,3.26,0xca6729)
  box(x,10.48,1.68,1.22,.44,.17,glass())
  const house = -length*.81
  box(house,7.93,0,5.36,3.81,3.94,concrete)
  box(house,9.96,0,5.96,.29,4.55,0x424e4a)
  box(house,8.22,1.99,5.52,.18,.29,iron)
  pairs(5,i => box(house+(i-2)*.98,8.91,2,.87,1.1,.12,glass()))
  box(house-1.68,11.41,0,.085,2.6,.085,iron)
  box(house-1.68,12.81,0,.12,.16,.12,light(0xff5634))
}

// Riverfront stonework, arches and rose windows.
function stoneWall(b,x,y,z,width,height,count,col) {
  const {panel,pick,rand} = b
  pairs(count,() => {
    const w = Math.min(width*.12,.25+rand()*.63), h = Math.min(height*.14,.12+rand()*.24)
    panel(x,y+(rand()-.5)*(height-h),z+(rand()-.5)*(width-w),w,h,pick(col),.86+.25*rand())
  })
}

function archWindow(b,x,y,z,w,h,col,trim=false) {
  const {face,panel,box} = b
  function arch(x,y,width,height,material) {
    const a=width*.5, edge=y+height*.71
    face(material,[[x,y,z-a],[x,y,z+a],[x,edge,z+a],[x,edge+(y+height-edge)*.47,z+a*.69],
      [x,y+height,z],[x,edge+(y+height-edge)*.47,z-a*.69],[x,edge,z-a]])
  }
  if (trim) {
    arch(x,y-.07,w+.25,h+.29,0x92745b)
    arch(x-.018,y-.03,w+.137,h+.18,ivory)
    box(x-.08,y-.07,z,.23,.14,w+.32,limestone)
  }
  arch(x-.037,y,w,h,col)
  if (trim) {
    panel(x-.054,y+h*.45,z,.078,h*.92,0xb99770)
    panel(x-.055,y+h*.69,z,w,.071,limestone)
  }
}

function rose(b,x,y,z,r,col) {
  function disc(rad,a,x) {
    const points = []
    pairs(12,(_,t) => points.push([x,y+Math.sin(t*TAU)*rad,z+Math.cos(t*TAU)*rad]))
    b.face(a,points)
  }
  disc(r,0x936b52,x)
  disc(r*.91,ivory,x-.01)
  disc(r*.77,col,x-.022)
  pairs(6,(_,t) => b.beam([x-.056,y,z],[x-.056,y+Math.sin(TAU*t)*r*.78,z+Math.cos(TAU*t)*r*.78],.055,limestone))
  disc(r*.24,0xd4a468,x-.1)
}

function gothicSpire(b,x,y,z,r,h) {
  const {drum,box} = b
  drum(x,y,z,r,h*.3,r*.96,limestone,8,Math.PI/8)
  drum(x,y+h*.28,z,r*1.14,h*.04,r*1.14,ivory,8,Math.PI/8)
  drum(x,y+h*.32,z,r*.95,h*.13,r*.68,0xceb492,8,Math.PI/8)
  drum(x,y+h*.45,z,r*.84,h*.5,.02,0xae865f,8,Math.PI/8)
  box(x,y+h*.96,z,r*.12,h*.126,r*.12,gold)
  if (r > .39) {
    for (const f of sides) {
      box(x+r*.96*f,y+h*.16,z,.09,h*.18,r*.42,0x705349)
      box(x,y+h*.16,z+r*.96*f,r*.42,h*.18,.09,0x705349)
    }
  }
}

function waterfront(b,depth,length) {
  const {box,rand} = b
  box(depth/2,.27,0,depth,2,length,0x867c66)
  box(depth/2,.13,0,depth+.1,.33,length+.08,0x515e55)
  box(depth/2,1.31,0,depth+.24,.22,length+.21,0xc0ad8e)
  stoneWall(b,-.011,.75,0,length,.82,Math.floor(length*1.1),[0xa9977a,0x746e60,0x6a695d])
  const n = Math.round(length/4.2)
  pairs(n,i => {
    const z = (i+.5-n/2)*length/n
    box(.27,1.59,z,.3,.36,.33,iron)
    box(.27,1.77,z,.41,.13,.47,0x455b59)
    if (rand()<.52) box(-.102,.69,z,.18,.89,.26,0x3e4543)
  })
}

function parliament(b) {
  const {box,face,hip,drum,beam,panel,glass,light,night} = b
  waterfront(b,15,68)
  const wall = 0xe9d5b3, tile = 0x9b3024
  // The Palace's two symmetrical wings and recessed arcades.
  box(8.7,5.25,0,10.06,7.65,61,wall)
  hip(8.7,9.054,0,10.42,3.33,61.42,2.1,58,tile)
  box(8.7,12.41,0,2.28,.12,58.4,0xc97a49)
  box(3.54,2.12,0,.53,1.46,61.15,0xc7ab83)
  box(3.59,4.41,0,.65,.3,61.18,0xc7af91)
  box(3.59,4.64,0,.76,.14,61.18,ivory)
  box(3.59,8.05,0,.66,.17,61.18,limestone)
  box(3.57,8.91,0,.85,.29,61.25,ivory)
  box(3.56,9.12,0,.94,.13,61.28,0xc19364)
  for (const f of sides) {
    const end = f*30.52
    pairs(7,i => {
      const x=4.32+i*1.39
      box(x,6.51,end,.72,2.78,.075,glass())
      box(x,3.23,end,.74,1.7,.075,glass())
      box(x+.58,5.21,end,.19,7.72,.23,ivory)
      gothicSpire(b,x+.58,8.88,end,.23,2.37)
    })
    for (const [y,h] of [[4.39,.31],[8.93,.23]]) box(8.7,y,end,10.39,h,.53,limestone)
    pairs(14,i => {
      const z = f*(4.88+i*1.83)
      archWindow(b,3.638,2.82,z,1.17,1.55,glass(.54))
      archWindow(b,3.632,5.14,z,.99,2.71,glass(.72),true)
      panel(3.636,8.46,z,1,.41,0x805242)
      for (const s of sides) panel(3.624,8.45,z+.26*s,.11,.44,ivory)
      const edge = z+.915*f
      box(3.48,5.53,edge,.49,6.86,.31,wall)
      box(3.43,2.47,edge,.68,1.63,.43,0xcbb28a)
      box(3.48,8.57,edge,.57,.21,.49,0xc29462)
      gothicSpire(b,3.48,9.03,edge,.23,2.16)
      if (night) box(3.267,4.707,z,.073,.055,1.27,light())
    })
  }
  function gable(x,z,width,y,h) {
    const left = [x,y,z-width/2], right = [x,y,z+width/2], top = [x,y+h,z]
    face(wall,[left,right,top])
    beam(left,top,.24,ivory,.23)
    beam(right,top,.24,ivory,.23)
    rose(b,x-.05,y+h*.35,z,width*.123,glass(.84))
    gothicSpire(b,x,y+h-.05,z,.22,2.62)
  }
  // Projecting transepts with tiled ridge roofs and paired pinnacles.
  for (const z of [-25.6,-11.92,0,11.92,25.6]) {
    const centre = !z
    const width = centre ? 8.44 : 5.61
    const x = centre ? 1.77 : 2.69
    const eave = centre ? 10.77 : 9.69
    box(x+3.19,(eave+1.43)/2,z,6.38,eave-1.43,width,wall)
    hip(x+4.41,eave,z,8.9,3.59,width+.14,8.65,.18,tile)
    gable(x-.076,z,width,eave,3.61)
    for (const y of [2.26,4.35,4.57,eave-.27,eave-.12])
      box(x+1.04,y,z,2.53,.145,width+.47,y===4.57?ivory:0xc9a982)
    const n = centre ? 5 : 3
    pairs(n,i => {
      const t = z+(i-(n-1)/2)*(width-1.12)/n
      archWindow(b,x-.031,2.43,t,.91,1.85,glass(.71))
      archWindow(b,x-.032,5.15,t,.93,eave-5.77,glass(.8),true)
      if (i<n-1) box(x-.107,7,t+(width-1.12)/n*.5,.31,eave-4.39,.17,ivory)
    })
    for (const f of sides) {
      const t = z+f*(width*.5-.099)
      box(x-.09,eave*.58,t,.78,eave-.84,.66,wall)
      box(x-.09,2.19,t,.94,1.45,.89,0xc4a782)
      box(x-.09,4.6,t,1.05,.23,.86,limestone)
      gothicSpire(b,x-.08,eave-.057,t,centre ? .83 : .68,centre ? 7.92 : 6.85)
    }
  }
  // The red, ribbed sixteen-sided dome.
  const cx = 7.06, radius=4.76
  drum(cx,9.19,0,radius,4.67,radius,wall,16,Math.PI/16)
  drum(cx,13.66,0,radius+.17,.33,radius+.17,limestone,16,Math.PI/16)
  drum(cx,13.99,0,radius,.92,radius-.47,tile,16,Math.PI/16)
  const rings = [[14.91,4.29],[16.27,4.07],[17.71,3.59],[19.01,2.83],[20.07,1.82],[20.72,.74]]
  for (let i=1;i<rings.length;++i) {
    const [y,r] = rings[i-1], [top,R] = rings[i]
    drum(cx,y,0,r,top-y,R,tile,16,Math.PI/16,1.06+i*.056)
  }
  pairs(16,(i,t) => {
    const a=TAU*t, u=Math.cos(a), v=Math.sin(a)
    const x=cx+u*4.68, z=v*4.68
    const p=(r,y)=>[cx+r*u,y,r*v]
    beam(p(4.65,10.99),p(4.65,13.51),.49,glass(.82))
    drum(x,13.59,z,.16,1.2,.09,ivory,5)
    if (!(i%2)) gothicSpire(b,x,13.55,z,.31,3.4)
    for (let j=1;j<rings.length;j++) {
      const [y,r] = rings[j-1], [Y,R] = rings[j]
      beam(p(r+.02,y),p(R+.02,Y),.123,0xd0974c)
    }
    const a1 = a+Math.PI/16
    drum(cx+4.82*Math.cos(a1),10.23,4.82*Math.sin(a1),.115,3.46,.09,ivory,6)
  })
  drum(cx,20.68,0,.91,.29,.88,0xe29d4b,12)
  drum(cx,20.97,0,.54,1.23,.54,limestone,10)
  drum(cx,22.2,0,.69,1.32,.19,0xcc8140,10)
  drum(cx,23.52,0,.074,1.38,.05,gold,6)
  for (const s of sides) {
    const z=s*5.36
    gothicSpire(b,7.76,10.63,z,1.05,9.93)
    for (const t of sides) {
      const cap = s*30.12
      gothicSpire(b,8.28+t*4.35,8.74,cap,.66,5.84)
    }
    for (const i of [3.36,8.83,16.3,21.5,29.3]) {
      box(.88,2.79,i*s,.087,2.74,.087,iron)
      box(.88,4.31,i*s,.24,.49,.28,light())
      hip(.88,4.56,i*s,.41,.23,.45,.04,.04,iron)
    }
  }
}

// Faceted river bluffs with an asymmetric crown, inset rock shelves and
// grass near the top. Clamp the river edge of each foundation to the quay.
function bluff(b,x,z,rx,rz,h,top=0x788047,roughness=.21) {
  const {rand,pick,face} = b
  const n = Math.round(7+Math.min(rx,rz)*.71)
  const base=[],ledge=[],peak=[],crown=[]
  pairs(n,(_,t) => {
    const a=TAU*t, u=Math.cos(a)*rx, v=-Math.sin(a)*rz
    const point = (r,y,s) => [Math.max(-.37,x+r*u),y,z+r*v,s]
    base.push(point(.87+rand()*.16,-.67,.43))
    ledge.push(point(.79+rand()*.15,h*(.35+rand()*.23),.77))
    peak.push(point(.68+rand()*.11,h*(1-roughness*rand()),.98))
    crown.push(point(.58+rand()*.052,h,1))
  })
  const stone = [0x80766b,0x645f58,0x94816a,0x756854,0x626765]
  const cliff = (bottom,high,col) => {
    pairs(n,i => {
      const j = (i+1)%n, tone=pick(col)
      face(tone,[bottom[i],bottom[j],high[j]],.88+.24*rand())
      face(tone,[bottom[i],high[j],high[i]],.87+.34*rand())
    })
  }
  cliff(base,ledge,stone)
  cliff(ledge,peak,stone)
  cliff(peak,crown,[top,0x66703b,0x64623c])
  face(top,crown)
}

function oak(b,x,y,z,h) {
  const {drum,pick,rand} = b
  const r = h*.32, mid = y+h*.72
  const col = pick([0x345341,0x536835,0x557039,0x405e35,0x265143,0x435f39])
  drum(x,y,z,.097*h,h*.64,.034*h,0x513f2f,5)
  drum(x,y+h*.32,z,.1*h,h*.4,r,col,7,0,.79)
  drum(x,mid,z,r,h*.28,r*.44,col,7)
  const dx = x+r*(rand()-.5), dz = z+r*.67
  drum(dx,mid-r*.65,dz,r*.33,r*.39,r*.58,col,6,0,.89)
  drum(dx,mid-r*.26,dz,r*.58,r*.52,r*.3,col,6)
}

function fortressWall(b,start,end,thick,col) {
  const {box,beam,rand,pick} = b
  const [x,y,z] = start, [X,Y,Z] = end
  const count = Math.ceil(Math.hypot(X-x,Z-z)/1.36)
  const at = (t,h) => [x+t*(X-x), h, z+t*(Z-z)]
  // A thin panel with proper inward-facing edges follows the sloping rock.
  const vector = unit([X-x,0,Z-z])
  const shift = mul(cross(vector,[0,1,0]),thick*.5)
  const strip = (a,y1,c,y2) => [add(at(a,y1),shift), add(at(c,y2),shift), add(at(c,y2),mul(shift,-1)), add(at(a,y1),mul(shift,-1))]
  b.extrude(col,strip(0,-.52,1,-.52),strip(0,y,1,Y))
  beam(start,end,.22,limestone,thick*1.12)
  const N = Math.ceil(count*1.08)
  pairs(N,(i,t) => {
    const ya = y+(Y-y)*t, yb = y+(Y-y)*(t+.56/N)
    beam(at(t,ya+.38),at(t+.56/N,yb+.38),.75,col,thick)
    const p = at(t,ya)
    if (i%2===0) box(p[0],p[1]-1.29,p[2],thick*1.04,.52,.16,0x372f27)
    for (const f of sides) {
      pairs(3,() => {
        const a=t+rand()*.49/N, c=a+(.11+rand()*.43)/N
        const base=ya-.48-rand()*Math.min(3.43,ya*.65), n=mul(shift,1.015*f)
        const A=add(at(a,base),n), B=add(at(c,base),n)
        const rise=[0,.12+rand()*.14,0]
        const vertices=[A,B,add(B,rise),add(A,rise)]
        b.face(pick([0xafa083,0x7d705c,0xa88e6f,col]),f>0 ? vertices : vertices.reverse())
      })
    }
  })
}

function golubac(b) {
  const {box,hip,drum,beam,pick,glass,rand} = b
  bluff(b,13,1,12.41,19.77,10.48)
  bluff(b,16,-7,8.52,12.56,17.41)
  bluff(b,6.34,9.42,6.03,9.21,4.87)
  bluff(b,5.51,-4.24,5.73,11.02,6.55)
  bluff(b,9.17,-14.53,7.37,7.47,9.54)
  // The wall and towers climb from the river battery to the keep.
  const wall = 0xc3ac85
  const towers = [
    // x, height at wall walk, z, width, tower above wall, cap
    [2.41,5.32,15.77,3.98,2.13,'round'],
    [3.71,7.75,8.87,3.99,2.93,'square'],
    [5.66,11.08,1.41,4.23,2.84,'flat'],
    [8.14,13.43,-6.54,4.57,3.57,'square'],
    [12.69,17.03,-12.24,3.97,3.34,'square'],
    [17.12,21.04,-6.15,4.46,3.79,'round'],
    [16.12,16.58,.89,3.85,3.48,'flat'],
    [11.88,12.66,10.1,4.21,3.42,'square']
  ]
  for (const [a,c] of [[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,1],[2,7],[3,6]]) {
    fortressWall(b,towers[a],towers[c],1.46,wall)
  }
  for (const [x,y,z,w,h,cap] of towers) {
    const top = y+h, edge = x-w*.5
    if (cap==='round') {
      drum(x,-.45,z,w*.57,top+.45,w*.465,wall,10)
      drum(x,top-.87,z,w*.49,.28,w*.538,limestone,10)
      drum(x,top-.59,z,w*.538,.63,w*.538,0xb5a681,10)
      drum(x,top,z,w*.585,h*1.36,.1,0x454947,10)
      pairs(10,(_,t) => {
        const a = TAU*t, px = x+Math.cos(a)*w*.471, pz = z+Math.sin(a)*w*.471
        box(px,top-1.92,pz,.19,.88,.19,0x3e382e)
      })
    } else {
      hip(x,-.41,z,w*1.11,top+.41,w*1.11,w,w,wall)
      box(x,top-1.04,z,w+.22,.18,w+.22,0x887859)
      box(x,top-.87,z,w+.29,.2,w+.29,limestone)
      box(x,top-.39,z,w+.28,.77,w+.28,0xbba481)
      // Slight batter makes the tower feet wider. Recesses have enough
      // depth to remain visible against the sloping face from a low camera.
      for (const f of sides) {
        const scale = w*1.006
        for (const offset of [-.24,0,.24]) {
          const s = offset*w
          box(x+f*scale*.5,top-1.92,z+s,.17,.98,.27,glass(.13))
          box(x+s,top-1.92,z+f*scale*.5,.27,.98,.17,glass(.13))
          box(x+f*w*.52,top-1.32,z+s,.22,.11,.43,0xcfba93)
          box(x+s,top-1.32,z+f*w*.52,.43,.11,.22,0xcfba93)
        }
        box(x+f*w*.513,top-4.59,z,.19,.97,.16,0x4e3b2b)
        box(x,top-4.59,z+f*w*.513,.16,.97,.19,0x4e3b2b)
      }
      if (cap==='flat') {
        for (const f of sides) for (const n of [-1,0,1]) {
          box(x+f*w*.45,top+.39,z+n*w*.436,.67,.91,.67,wall)
          box(x,top+.39,z+f*w*.45,.67,.91,.67,wall)
        }
      } else {
        const H = h*1.41
        hip(x,top,z,w+.72,H,w+.72,.37,.37,pick([0x564f42,0x484745,0x5b5850]))
        for (const i of sides) for (const j of sides) {
          beam([x+i*(w+.74)*.5,top,z+j*(w+.74)*.5],[x+i*.185,top+H,z+j*.185],.083,0x9c7d57)
        }
        box(x,top+H+.29,z,.078,.77,.081,gold)
      }
      stoneWall(b,edge-.087,top-5.31,z,w*.94,6.37,19,[0xad9575,0x847058,0xd7bf99])
    }
  }
  pairs(15,() => {
    const z=rand()*32-16, x=10.63+rand()*9.17
    oak(b,x,z < -9 ? 8.44 : 6.05,z,3.06+rand()*4.1)
  })
  // Serbian tricolor above the highest keep.
  box(17.12,30.54,-6.15,.087,2.17,.087,umber)
  for (const f of [-1,0,1]) box(17.12,31+f*.33,-5.24,.048,.33,1.87,[ivory,0x274876,brick][f+1])
}

function belgrade(b) {
  const {box,drum,hip,beam,rand,glass} = b
  const oldBrick = 0xb7764b, stone = 0xb69b77
  bluff(b,8.1,0,8.32,21.16,4.12)
  bluff(b,12.8,-1,8.6,20.36,9.11)
  const lower = [[7.49,5.13,19.47],[2.55,5.1,14.55],[4.28,5.38,4.35],[1.84,5.27,-1.37],[4.25,5.16,-12.02],[7.27,5.21,-19.1]]
  const upper = [[13.38,10.42,18.42],[8.49,10.46,11.27],[9.11,10.37,3.09],[6.88,10.58,-5.7],[10.61,10.57,-13.45],[15.22,10.32,-18.48]]
  for (const [line,col] of [[lower,oldBrick],[upper,stone]]) {
    for (let i=1;i<line.length;i++) fortressWall(b,line[i-1],line[i],1.34,col)
    for (const [x,y,z] of line) {
      drum(x,-.72,z,2.27,y+.7,1.75,col,8)
      drum(x,y-.04,z,1.8,.22,1.86,limestone,8)
      drum(x,y+.18,z,1.78,.27,1.65,0x6d813d,8)
    }
  }
  // White clock tower and steep copper crown.
  const cx=13.7, cz=5.17
  box(cx,12.01,cz,3.69,9.04,3.69,0xe2cfa6)
  for (const y of [10.33,13.28,16.09,16.5]) box(cx,y,cz,4.08,.24,4.08,limestone)
  for (const f of sides) {
    box(cx+f*1.864,14.74,cz,.113,1.51,1.49,iron)
    box(cx,14.74,cz+f*1.864,1.51,1.49,.113,iron)
    box(cx+f*1.933,14.74,cz,.051,1.29,1.29,ivory)
    box(cx,14.74,cz+f*1.933,1.29,1.29,.051,ivory)
    box(cx+f*1.98,15,cz,.049,.52,.08,iron)
    box(cx,15,cz+f*1.98,.08,.52,.049,iron)
    box(cx+f*1.98,14.74,cz+.18,.051,.08,.37,iron)
    box(cx+.18,14.74,cz+f*1.98,.37,.08,.051,iron)
    for (const t of sides) {
      box(cx+1.86*f,12,cz+.54*t,.096,1.51,.44,glass())
      box(cx+.54*t,12,cz+1.86*f,.44,1.51,.096,glass())
    }
  }
  hip(cx,16.61,cz,4.23,1.42,4.23,1.8,1.8,0x436c60)
  drum(cx,18.03,cz,1,.95,1,0x6c967c,8)
  drum(cx,18.98,cz,1.16,1.68,.22,0x3d635b,8)
  drum(cx,20.63,cz,.12,1.14,.043,gold,6)
  // Pobednik, the bronze figure on a tall stone column.
  const x = 9.84, z = -6.73
  box(x,9.71,z,2.79,1.79,2.79,stone)
  box(x,10.61,z,2.27,.41,2.27,limestone)
  drum(x,10.8,z,.73,7.64,.52,0xe4c593,14)
  drum(x,18.44,z,.59,.31,.89,limestone,12)
  box(x,18.85,z,1.63,.24,1.63,0xc3a17b)
  const bronze=0x41695c
  for (const f of sides) beam([x+.11*f,18.96,z+.25*f],[x,20.2,z+.12*f],.215,bronze)
  drum(x,19.99,z,.207,1.1,.36,bronze,7)
  drum(x-.05,21.13,z,.16,.41,.19,bronze,7)
  beam([x,20.96,z-.26],[x-.78,21.03,z-.43],.16,bronze)
  beam([x,20.96,z+.26],[x-.3,20.17,z+.54],.15,bronze)
  beam([x-.31,20.24,z+.53],[x-.48,19.07,z+.91],.074,bronze)
  drum(x-.75,21.08,z-.45,.11,.49,.16,bronze,6)
  pairs(30,() => {
    const back = rand()>.48, z = rand()*32-16
    const start = back? 9:3.26
    oak(b,(back ? 11.6+rand()*5.28 : 5.38+rand()*2.2),start,z,2.67+rand()*3.05)
  })
}

function mill(b) {
  const {box,beam,hip,drum,glass,light,pick,rand} = b
  const pine=0x9a623a, oakColor=0x754626, slate=0x574b3e
  // Pontoon hulls, with transverse rafters supporting the mill house.
  for (const x of [.46,5.51]) {
    hip(x,-.51,0,1.08,1.48,11.39,1.48,14.18,0x594032)
    box(x,.88,0,1.59,.18,14.23,0xbf8546)
    box(x,1,0,1.49,.07,14.1,0x7f4e2f)
  }
  for (const z of [-5.59,-4.41,4.41,5.59]) box(3.2,1.03,z,7.35,.36,.33,umber)
  box(5.85,1.23,0,5.72,.34,12.42,0x885738)
  box(5.96,3.52,-.12,5.01,4.17,10.64,oakColor)
  for (const s of sides) {
    const z=s*5.36-.12
    pairs(16,j => {
      const col=pick([0x955c32,0xad6d3e,0x9b6239,0x88502e])
      box(5.93,1.56+j*.26,z,5.1,.23,.16,col)
      if (s>0) box(3.41,1.56+j*.26,-.12,.15,.23,10.75,col)
    })
    for (const x of [3.45,5.96,8.48]) box(x,3.52,z,.23,4.36,.27,umber)
    for (const x of [4.67,7.21]) {
      box(x,3.93,z+s*.133,1.29,1.37,.19,umber)
      box(x,3.93,z+s*.244,1.05,1.14,.085,glass())
      box(x,3.93,z+s*.303,.083,1.16,.065,pine)
      box(x,3.93,z+s*.308,1.12,.09,.062,pine)
    }
  }
  for (const z of [-4.18,-1.62,1.45,3.91]) {
    box(3.26,3.56,z-.08,.21,4.42,.19,umber)
    box(3.25,4.11,z+1,.18,1.26,1.19,umber)
    box(3.15,4.11,z+1,.105,1.03,.96,glass())
    box(3.08,4.11,z+1,.071,1.09,.086,pine)
    box(3.08,4.11,z+1,.071,.085,.99,pine)
  }
  box(5.98,5.64,-.12,5.39,.24,11.23,umber)
  hip(5.95,5.76,-.12,6.41,2.78,12.29,.17,10.23,slate)
  box(5.95,8.56,-.12,.26,.23,10.53,oakColor)
  for (const f of sides) {
    beam([5.95,8.56,5.08*f-.12],[2.72,5.75,6.14*f-.12],.16,umber)
    beam([5.95,8.56,5.08*f-.12],[9.18,5.75,6.14*f-.12],.16,umber)
    box(5.95,5.75,6.03*f-.12,6.39,.21,.23,oakColor)
  }
  pairs(17,i => beam([5.95,8.55,(i-8)*.595-.12],[2.73,5.79,(i-8)*.595-.12],.068,0x73604b))
  // Undershot paddle wheel, seen broadside from the channel.
  const centre = 2.26, r=2.61
  const pt=(x,t,R)=>[x,centre+R*Math.cos(t*TAU),R*Math.sin(t*TAU)]
  box(1.48,centre,0,3.92,.47,.47,0x453731)
  for (const x of [-.23,3.075]) {
    for (const f of sides) beam([x,1.01,1.6*f],[x,centre,0],.25,umber)
    box(x,centre-.28,0,.49,.21,.78,pine)
  }
  b.moving('mlynske-koleso',[1.42,centre,0],()=>{
    for (const x of [.04,2.81]) {
      pairs(16,(i,t) => {
        for (const R of [r*.86,r*.68]) beam(pt(x,t,R),pt(x,t+1/16,R),.17,0x3e3228)
        if (i%2===0) beam(pt(x,t,0),pt(x,t,r*.934),.19,0xb17b47)
        const [_,y,z] = pt(x,t,r*.86)
        box(x-.094,y,z,.17,.13,.13,0xc0ad8e)
      })
    }
    pairs(16,(i,t) => {
      const [,y,z]=pt(0,t,r*.93)
      // Each paddle is a radial bar, broad across the axle.
      beam(pt(1.42,t,r*.8),pt(1.42,t,r*1.04),2.85,pick([pine,oakColor,0x875033]),.12)
      box(1.43,y,z,2.86,.076,.094,umber)
    })
  },(node,time) => {node.rotation.x = time*.52})
  // Covered footbridge leading to the boats.
  const x = 4.93
  box(x,1.42,13.43,2.6,.29,14.46,oakColor)
  for (const s of sides) {
    const u = x+1.13*s
    box(u,2.49,13.46,.14,.15,14.49,pine)
    box(u,4.14,13.46,.19,.23,14.54,umber)
    pairs(6,i => {
      const z=6.38+i*2.83
      box(u,1.78,z,.18,4.98,.2,umber)
      if (i<5) {
        beam([u,1.55,z],[u,2.51,z+2.83],.092,pine)
        beam([u,2.51,z],[u,1.55,z+2.83],.092,pine)
        beam([u,3.24,z],[u,4.13,z+.77],.13,oakColor)
        beam([u,4.13,z+2.07],[u,3.24,z+2.83],.13,oakColor)
      }
      beam([x,5.35,z],[u,4.17,z],.15,oakColor)
      if (i%2===0) box(u,3.47,z,.26,.41,.26,light())
    })
  }
  hip(x,4.27,13.48,3.01,1.31,15.31,.1,15.31,slate)
  box(x,5.59,13.48,.21,.14,15.44,umber)
  for (const z of [-6.31,6.31]) {
    drum(.31,-.34,z,.15,2.24,.15,umber,7)
    drum(.31,1.71,z,.18,.11,.18,0x676056,7)
  }
  pairs(10,() => oak(b,9.48+rand()*2.91,.37,rand()*30-14,4.51+rand()*4.73))
}

function lighthouse(b) {
  const {box,drum,beam,hip,lit,glass,rand,pick} = b
  // The breakwater is narrower than a normal river bank.
  const x=4.88, z=-8.05, vermilion=0xc23c25
  box(5.1,.35,0,6.18,2.25,36.64,0x7b7f73)
  box(5.1,1.56,0,6.48,.28,36.91,0xaaa18a)
  pairs(36,i => {
    const s = i%2 ? 1 : -1
    const px=5.1+s*(2.76+rand()*.21)
    const pz= -17.48+(i>>1)*2.12
    const h=.98+rand()*.97
    drum(px,-.57,pz,1.31+rand()*.67,h+.53,.31+rand()*.76,pick([0x62685f,0x77796a,0x626361,0x968975]),5,rand())
  })
  for (const s of sides) {
    pairs(9,() => {
      const px=2+rand()*5.28, pz=s*(17.14+rand()*1.48)
      drum(px,-.61,pz,1.45,.82+rand()*1.42,.61,0x6f7362,6,rand())
    })
  }
  drum(x,1.65,z,3.24,1.07,2.94,0x8e876f,12)
  drum(x,2.72,z,3.03,.24,2.95,0xc9bb9e,12)
  const segments = 5, h=3.62
  const radius = i => 2.54-i*.217
  pairs(segments,i => {
    const y = 2.96+h*i, R=radius(i+.56)
    drum(x,y,z,radius(i),h,radius(i+1),i%2 ? vermilion : 0xf3ebd5,16)
    const angle = (i%3-1)*Math.PI/8
    for (const a of [angle,angle+Math.PI*.5]) {
      const px=x-Math.cos(a)*R, pz=z+Math.sin(a)*R
      box(px,y+1.71,pz,.47,1.34,.47,iron)
      box(px-.05,y+1.71,pz+.05,.41,1.13,.41,glass(.71))
      box(px,y+1.09,pz,.64,.15,.64,0xd4c19e)
    }
  })
  box(x-2.46,4.12,z,.37,2.38,1.38,iron)
  box(x-2.69,4.07,z,.17,2.21,1.06,0x764736)
  for (let i=0;i<5;i++) box(x-2.77-i*.274,2.79-i*.25,z,.53,.26,1.55,0xb0a38b)
  const deck = 21.87
  drum(x,21.06,z,1.5,.57,2.28,0x484739,16)
  drum(x,21.63,z,2.47,.24,2.47,iron,16)
  const radial=(t,y,r)=>[x+r*Math.cos(TAU*t),y,z+r*Math.sin(TAU*t)]
  pairs(16,(i,t) => {
    const [px,,pz]=radial(t,0,2.34)
    box(px,deck+.48,pz,.062,.96,.062,iron)
    for (const y of [deck+.44,deck+.96]) beam(radial(t,y,2.34),radial(t+1/16,y,2.34),.066,iron)
    beam(radial(t,deck,1.38),radial(t,deck+2.86,1.38),.117,iron)
    if (i%2===0) beam(radial(t,deck-.24,2.27),radial(t,deck-1.42,1.42),.11,iron)
  })
  drum(x,deck,z,1.44,.73,1.44,vermilion,16)
  drum(x,deck+.73,z,1.32,1.98,1.32,lit(0xffde83),16)
  drum(x,deck+1.74,z,1.44,.086,1.44,iron,16)
  drum(x,deck+2.7,z,1.61,.21,1.61,iron,16)
  drum(x,deck+2.91,z,1.74,.94,.33,vermilion,16)
  drum(x,deck+3.85,z,.19,1.54,.069,iron,8)
  drum(x,deck+5.39,z,.14,.24,.14,lit(0xff6935),7)
  box(4.87,3.48,4.14,4.77,3.56,7.43,0xefe1c0)
  hip(4.87,5.26,4.14,5.21,1.69,7.9,.18,6.74,0xad4631)
  for (const u of [1.71,4.11,6.49]) {
    box(2.46,3.73,u,.17,1.45,1.23,iron)
    box(2.35,3.73,u,.11,1.26,1.04,glass())
    box(2.26,3.73,u,.082,1.33,.091,ivory)
  }
  box(4.87,3.02,7.92,1.33,2.64,.12,0x2d514e)
  for (const u of [10.33,13.47,16.58]) {
    drum(2.44,1.69,u,.18,.64,.18,iron,7)
    drum(2.44,2.29,u,.26,.14,.26,vermilion,7)
  }
}

function crane(b) {
  const {box,beam,drum,hip,rand,pick,glass,light} = b
  const safety=0xe58230, highlight=0xf5ae43, underside=0x9b4524
  waterfront(b,16,43.89)
  const paints=[0x336875,0xb34227,0xd29741,0x275365,0x51806c,0x914a38,0xc1bba4]
  function shipping(x,y,z,col) {
    box(x,y+1.22,z,2.4,2.44,6.04,col)
    for (const f of sides) {
      box(x+1.22*f,y+1.24,z,.095,2.43,5.94,col,.73)
      pairs(12,i => box(x+f*1.28,y+1.25,z+(i-5.5)*.466,.1,2.17,.23,col))
      box(x,y+1.23,z+f*3.06,2.3,2.34,.082,col,.73)
      for (const s of sides) {
        box(x+s*.89,y+1.22,z+f*3.13,.061,2.21,.06,0xc2b28f)
        box(x+s*.21,y+1.22,z+f*3.14,.067,2.21,.065,0x83775f)
      }
    }
    box(x-1.36,y+1.97,z+1.65,.054,.36,1.49,0xecdcb4)
    for (const f of sides) box(x-1.402,y+1.965,z+1.68+f*.42,.055,.17,.48,col)
  }
  for (const s of sides) {
    const x=4.68+s*2.14
    box(x,1.51,0,.16,.17,42,iron)
    for (const f of sides) {
      const z=-3.27+f*2.61
      box(x,1.87,z,1.05,.56,2.32,0x3c3934)
      beam([x,2.09,z],[4.68+s*1.41,7.74,-3.27+f*1.71],.63,safety,.7)
      beam([x,4.19,z-.36*f],[4.68-s*1.41,7.5,-3.27+f*1.71],.18,underside)
    }
    box(x-.33*s,4.19,-3.27,.41,.45,4.97,highlight)
  }
  box(4.68,7.79,-3.27,5.24,.67,5.41,underside)
  drum(4.68,8.13,-3.27,2.51,.79,2.51,iron,14)
  box(4.68,9.21,-3.27,4.67,.65,6.24,safety)
  box(5.07,10.93,-3.92,3.33,2.81,4.22,0xc2642e)
  box(2.43,11.02,-1.14,2.01,2.76,2.32,highlight)
  for (const u of [-1.77,-.54]) box(1.39,11.49,u,.12,1.24,1.02,glass(.86))
  box(2.42,11.49,.064,1.78,1.24,.11,glass())
  box(2.43,12.51,-1.14,2.34,.21,2.62,safety)
  hip(5.07,12.34,-3.92,3.58,.33,4.57,3.34,4.29,iron)
  // Lattice jib with a triangulated backstay and offset counterweight.
  const station = (t,s,face=0) => [4.86-2.76*t+face*(.82-.43*t),10.09+13.67*t,-1.33+11.82*t+s*(.93-.54*t)]
  for (const s of sides) {
    for (const f of sides) {
      beam(station(0,s,f),station(1,s,f),.19,safety)
      pairs(11,(i,t) => beam(station(t,s*(i%2?1:-1),f),station(t+1/11,s*(i%2?-1:1),f),.11,highlight))
    }
    pairs(11,(i,t) => beam(station(t,s,i%2?1:-1),station(t+1/11,s,i%2?-1:1),.093,highlight))
    beam([4.86+s,10.23,-4.28],[4.68+.46*s,19.67,-6.61],.32,safety)
    beam([4.68+.46*s,19.67,-6.61],station(1,s),.059,iron)
    beam([4.68+.46*s,19.67,-6.61],[5+s,10.4,-9.41],.068,iron)
    beam([5+s,10.4,-9.41],[4.86+s,10.23,-4.28],.47,safety)
    beam([5+s,10.41,-9.35],[4.93+s,12.62,-5.64],.19,highlight)
  }
  pairs(6,i => box(4.68,18.48-i*1.23,-6.31+i*.304,1.08+i*.13,.13,.13,safety))
  box(4.68,19.69,-6.61,1.61,.46,.74,highlight)
  box(4.68,20.07,-6.61,.19,.28,.19,light(0xff2e14))
  box(5,9.77,-9.41,3.16,2.16,2.22,0x455657)
  box(2.12,23.75,10.49,1.31,.7,1.21,safety)
  b.moving('naklad',[2.12,23.75,10.49],()=>{
    for (const s of sides) {
      beam(station(1,s),[2.12,13.36,10.42+s*.29],.049,iron)
      beam([2.12,13.31,10.42+s*.29],[2.09,11.02,10.42+s*2.57],.06,iron)
    }
    box(2.12,13.42,10.42,.59,.79,.78,0x3e4140)
    box(2.12,11,10.42,2.51,.26,6.11,safety)
    shipping(2.12,8.37,10.42,0x236673)
  },(node,t) => {
    node.rotation.x = .041*Math.sin(1.13*t)
    node.rotation.z = .027*Math.sin(.82*t+.61)
  })
  for (const [x,z,max] of [[2.34,-16.52,2],[5.41,-16.52,2],[8.46,-16.52,3],[11.52,-16.52,3],[7.32,16.76,2],[10.23,16.76,3],[12.12,9.99,2],[10.43,3.27,2]]) {
    const count=Math.floor(1+rand()*max)
    pairs(count,i => shipping(x,1.45+2.48*i,z,pick(paints)))
  }
}

const sites = {rail:railBridge,chain:chainBridge,steel:steelBridge,dam,parliament,golubac,belgrade,mill,lighthouse,crane}

export function landmark(kind,{width=18,night=false,side=1}={}) {
  if (!Object.hasOwn(sites,kind)) throw new RangeError('Neznáma pamiatka: '+kind)
  const b = workshop(night)
  sites[kind](b,width)
  return b.finish(kind,side)
}

// An extra material ID and an optional distance around curved piers (mm)
// live alongside each vertex. Category 11 is the workshop's lit colour.
export const skin = Object.freeze({
  plain:0, concrete:1, pier:2, masonry:3, steel:4, asphalt:5,
  earth:6, paint:7, plaster:8, tiles:9, sheet:10, reeds:12, timber:13,
  cobble:14, thatch:16
})

// Small repeating atlas generated locally. Independent octaves for mottling,
// pores in the aggregate, gravity-driven streaks and chipped paint. Repeat
// every octave over the edges to keep seams out of the texture derivatives.
function weatherMap() {
  const size=256, data=new Uint8Array(size*size*4)
  let state=138503
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
  const smooth=x=>x*x*(3-2*x)
  function layer(nx,ny) {
    const grid=Float32Array.from({length:nx*ny},rand)
    return (u,v)=>{
      const x=u*nx/size,y=v*ny/size,i=x|0,j=y|0
      const a=smooth(x-i),b=smooth(y-j)
      const l=j*nx,r=(j+1)%ny*nx,k=(i+1)%nx
      return (grid[l+i]*(1-a)+grid[l+k]*a)*(1-b)+(grid[r+i]*(1-a)+grid[r+k]*a)*b
    }
  }
  const broad=layer(4,4),fleck=layer(11,11),patch=layer(32,32),chip=layer(77,77)
  const seep=layer(27,4),stain=layer(95,5),wash=layer(7,3)
  for (let y=0,k=0;y<size;y++) for (let x=0;x<size;x++) {
    const f=patch(x,y),c=chip(x,y),g=rand()
    data[k++]=255*(.45*broad(x,y)+.26*fleck(x,y)+.16*f+.08*c+.05*g)
    data[k++]=255*g
    data[k++]=255*(.36*wash(x,y)+.3*seep(x,y)+.27*stain(x,y)+.05*f+.02*c)
    data[k++]=255*(.41*f+.38*c+.21*g)
  }
  const t=new THREE.DataTexture(data,size,size)
  t.name='Váh · škvrny, kamenivo, stekance a odreniny'
  t.wrapS=t.wrapT=THREE.RepeatWrapping
  t.generateMipmaps=true
  t.magFilter=THREE.LinearFilter
  t.minFilter=THREE.LinearMipmapLinearFilter
  t.anisotropy=4
  t.needsUpdate=true
  return t
}

const envelope = /* glsl */ `
  varying vec2 vSkin;
  varying vec3 vSurfaceP;
  varying vec3 vSurfaceN;
`
const weatherVertex = /* glsl */ `
  vec2 axis=clnAxis.zw;
  vec2 side=vec2(-axis.y,axis.x);
  vec2 xy=position.xz-clnAxis.xy;
  vSurfaceP=vec3(dot(xy,axis),position.y,dot(xy,side));
  vSurfaceN=vec3(dot(normal.xz,axis),normal.y,dot(normal.xz,side));
  vSkin=vec2(clnSurface.x,clnSurface.y*.001);
`
const weatherFunctions = /* glsl */ `
  uniform sampler2D clnWeather;
  uniform float clnNight;
  float clnRand(vec2 p) {
    vec3 n=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    n+=dot(n,n.yzx+33.33);
    return fract((n.x+n.y)*n.z);
  }
  // Fade surface detail before chips and pointing fall below screen resolution.
  float clnJoint(float dist,float width,float footprint) {
    return 1.-smoothstep(width*.33,width+footprint*.38,dist);
  }
`
const weatherColour = /* glsl */ `
  vec3 P=vSurfaceP, N=abs(normalize(vSurfaceN));
  float tag=floor(vSkin.x+.5);
  vec2 plane=N.y>.72 ? P.xz : (N.x>N.z ? P.zy : P.xy);
  if ((tag==2. || tag==3.) && N.y<.6) plane=vec2(vSkin.y,P.y);
  vec4 dust=texture2D(clnWeather,plane*.68);
  vec4 wash=texture2D(clnWeather,plane*.139);
  vec4 rain=texture2D(clnWeather,plane*vec2(.237,.087)+.34);
  float small=dust.g-.5;
  float broad=wash.r-.5;
  float chip=dust.a-.5;
  float localScale=max(.00001,max(length(dFdx(P)),length(dFdy(P))));
  float detail=1.-smoothstep(.026,.26,localScale);
  float run=smoothstep(.57,.81,rain.b+chip*.073);
  float damp=1.-smoothstep(-1.43,-.77,P.y+broad*.46+chip*.105);
  float relief=0.;
  float patina=.87;
  float alloy=.0;
  vec3 dirt=vec3(1.);
  #ifdef CLN_TOWN
    if (tag==11. || tag==15.) {
      // The emissive colour stored on a selected pane is only visible after
      // sundown. During the day all glazing reflects the same sky gradient.
      float angle=1.-abs(dot(normalize(vNormal),normalize(vViewPosition)));
      vec3 sky=mix(vec3(.035,.073,.098),vec3(.295,.425,.505),pow(angle,2.4));
      vec3 glass=sky*(.87+.34*wash.r+.13*sin(P.y*.9+P.z*.15));
      if (tag==11.) totalEmissiveRadiance+=diffuseColor.rgb*(.43+.31*wash.r)*clnNight;
      diffuseColor.rgb=glass;
      patina=.27;
      alloy=.17;
    } else if (tag==8.) {
      float foot=1.-smoothstep(.06,1.59,P.y+chip*.14+broad*.51);
      dirt=vec3(1.+broad*.26+small*.13+chip*.09-run*.13);
      dirt*=mix(vec3(1.),vec3(.59,.53,.45),foot*.52);
      relief=(small*.0016+chip*.0021)*detail;
      // Warm spill from the pedestrian lighting at the bases of facades.
      float lit=exp(-max(0.,P.y)*.27)*(.26+.74*pow(.5+.5*cos((P.x+P.z)*.761),3.));
      totalEmissiveRadiance+=diffuseColor.rgb*vec3(.186,.122,.054)*lit*clnNight;
    } else if (tag==14.) {
      // Rounded setts in the manor courtyard and at the folk house.
      vec2 uv=plane+vec2(broad,chip)*.021;
      float row=floor(uv.y/.176);
      vec2 grid=vec2(uv.x/(.233+.041*clnRand(vec2(row,6.)))+mod(row,2.)*.5,uv.y/.176);
      vec2 tile=abs(fract(grid)-.5);
      float rim=clnJoint(.5-max(tile.x,tile.y),.064,localScale*.75);
      float shade=clnRand(floor(grid))-.5;
      relief=detail*(.007*shade-.011*rim+.003*small);
      dirt=vec3(1.+detail*(shade*.33-.48*rim)+.58*broad+.29*small);
    } else if (tag==16.) {
      // Thatch follows the roof gradient.
      vec2 roof=N.x>N.z ? vec2(P.z,P.y) : P.xy;
      float straw=texture2D(clnWeather,roof*vec2(1.46,.21)).b-.5;
      dirt=vec3(.76+straw*.79+.63*broad+.22*chip);
      relief=(.011*straw+.003*chip)*detail;
    } else if (tag==9. || tag==10.) {
      bool metalRoof=tag==10.;
      vec2 roof=N.x>N.z ? vec2(P.z,P.y) : P.xy;
      float row=floor(roof.y/.205);
      vec2 tile=vec2(roof.x/(metalRoof?.52:.179)+.5*mod(row,2.)*float(!metalRoof),roof.y/.205);
      vec2 t=fract(tile);
      float rim=clnJoint(min(t.x,1.-t.x),metalRoof?.031:.053,localScale*1.2);
      float joint=clnJoint(min(t.y,1.-t.y),.056,localScale);
      float aging=clnRand(floor(tile))-.5;
      float tileRidge=.5+.5*cos(t.x*6.2831853);
      if (metalRoof) {
        dirt=vec3(1.+detail*(rim*.23-.072)+.33*broad-.14*run+.06*small);
        relief=detail*(rim*.019+small*.0006);
        patina=.57;
        alloy=.24;
      } else {
        dirt=vec3(1.+detail*(.27*aging-.31*joint-.29*rim-.11*tileRidge)+.36*broad+.13*small);
        relief=detail*(tileRidge*.012-joint*.008-rim*.004+small*.0008);
      }
    }
  #else
    if (tag==1. || tag==2. || tag==3.) {
      // Cement laitance, joints in the formwork and efflorescence. Heavy
      // mineral stains form under the cap rather than over the entire pier.
      float leak=clamp(.83*run+.65*smoothstep(.59,.79,wash.b),0.,1.);
      float salt=smoothstep(.59,.8,dust.r*.25+rain.r*.35+wash.b*.4);
      float pores=smoothstep(.32,.44,chip*.6+small*.4);
      dirt=vec3(1.+broad*.64+small*.29+chip*.27-pores*.34+salt*.23);
      relief=(small*.0027+chip*.0044-pores*.0018)*detail;
      if (N.y<.66) {
        if (tag==3.) {
          // Continuous stretcher bond wraps around each round cutwater.
          // Course joints stay horizontal even where face normals change.
          float y=(plane.y+.43+chip*.023+broad*.016)/.406;
          float row=floor(y);
          float cell=.71+.53*clnRand(vec2(row,14.));
          float x=(plane.x+broad*.055+chip*.021)/cell+.5*mod(row,2.)+clnRand(vec2(row,2.));
          vec2 offset=abs(fract(vec2(x,y))-.5);
          float d=min((.5-offset.x)*cell,(.5-offset.y)*.406);
          float grout=clnJoint(d,.021,localScale);
          float bevel=clnJoint(d,.045,localScale);
          float shade=clnRand(floor(vec2(x,y)))-.5;
          float bond=1.-smoothstep(.11,.46,localScale);
          dirt*=1.+bond*(vec3(.42,.43,.46)*shade-.42*grout-.116*bevel);
          relief+=bond*(.006*shade-.006*grout-.009*bevel);
          leak*=.55+.45*smoothstep(-.4,2.87,P.y+rain.b);
          dirt*=.93-.21*smoothstep(1.43,3.21,P.y+broad*.46);
        } else {
          vec2 lines=abs(fract(plane/vec2(2.82,1.242))-.5);
          float seam=clnJoint(min(.5-lines.x,.5-lines.y),.006,.32*localScale);
          dirt*=1.-detail*.18*seam;
          relief-=seam*.0034*detail;
          if (tag==2.) {
            leak*=.51+.49*smoothstep(-1.,4.38,P.y+.72*rain.r);
            dirt*=.93-.16*smoothstep(2.07,4.23,P.y+broad*.7);
          }
        }
        dirt*=mix(vec3(1.),vec3(.45,.38,.32),leak);
        dirt*=vec3(1.-smoothstep(.72,.88,rain.b)*.26);
      }
      if (tag>1.) {
        dirt*=mix(vec3(1.),vec3(.334,.401,.262),damp);
        dirt*=1.-.43*(1.-smoothstep(-1.78,-1.47,P.y+chip*.15));
        patina-=damp*.5;
      }
    } else if (tag==4.) {
      // Galvanised and painted steel, including rusty drain paths.
      float rust=smoothstep(.68,.81,rain.b*.63+wash.a*.27+dust.g*.1);
      dirt=vec3(1.+.21*broad+.08*chip+.085*small-.067*run);
      dirt*=mix(vec3(1.),vec3(.85,.51,.25),rust);
      relief=(chip*.0011+rust*.0012)*detail;
      patina=.54+rust*.35;
      alloy=.32-rust*.22;
    } else if (tag==5. || tag==7.) {
      float wear=clamp(.25+1.6*chip+.56*broad,0.,1.);
      float crack=1.-smoothstep(.0007,.009,abs(wash.r+.032*chip-.425));
      crack*=smoothstep(.36,.66,rain.r)*detail;
      dirt=vec3(1.+.39*broad+.41*small+.17*chip-.44*crack);
      if (tag==7.) dirt*=1.-wear*.38;
      patina=.82-.13*dust.g;
      relief=(.0028*small+.002*chip-.004*crack)*detail;
    } else if (tag==11.) {
      totalEmissiveRadiance+=diffuseColor.rgb*clnNight*3.25;
      diffuseColor.rgb=vec3(.71,.74,.72);
      patina=.31;
    }
  #endif
  if (tag==12.) {
    // Uneven blades, leaning along the drip texture. The top of each
    // crossed leaf card is clipped more heavily than its shaded base.
    float stem=texture2D(clnWeather,vec2(plane.x*.83+.03*vSkin.y,P.y*.088)).b;
    if (vSkin.y>.227+.793*smoothstep(.23,.71,stem+.16*chip)) discard;
  }
  if (tag==6. || tag==12.) {
    dirt=vec3(1.+broad*1.34+.67*chip+.57*small);
    dirt*=mix(vec3(.78,.89,.82),vec3(1.09,.92,.79),wash.a);
    relief=detail*(.011*chip+.004*small);
  }
  if (tag==13.) {
    dirt=vec3(1.+.65*broad+.71*(rain.b-.5)+.2*chip);
    relief=(chip*.0032+small*.001)*detail;
  }
  diffuseColor.rgb*=max(vec3(.12),dirt);
  #ifdef CLN_ROAD
    // Alternating 23.72 m spacing, measured along the actual road axis.
    // Pools of light stay on the deck, never projected onto the river.
    if (clnNight>.001 && P.y>-.12 && (N.y>.58 || tag==4.)) {
      float lamp=floor((P.x-16.)/23.72+.5);
      vec2 q=vec2(P.x-(16.+23.72*lamp),P.z-(1.-2.*mod(lamp,2.))*4.41);
      float spill=exp(-dot(q,q)*.0139);
      totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.674,.32)*clnNight*spill*.89;
    }
  #endif
`

// Convert the object-space relief in metres to a gradient in the tangent
// plane. No tangent buffers or external normal textures are required.
const weatherNormal = /* glsl */ `
  vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition);
  vec3 rx=cross(sy,normal), ry=cross(normal,sx);
  float det=dot(sx,rx);
  vec3 grad=(rx*dFdx(relief)+ry*dFdy(relief))*sign(det)/max(1.e-10,abs(det));
  normal=normalize(normal-grad*min(1.,.46/max(.0001,length(grad))));
  roughnessFactor=patina;
  metalnessFactor=alloy;
`

export function weathering(group,night=false) {
  const map=weatherMap()
  const darkness={value:night?1:0}
  group.userData.setNight=value=>{darkness.value=Math.min(1,Math.max(0,+value||0))}
  group.userData.dispose=()=>map.dispose()
  function layer(kind,axis=[0,0,1,0]) {
    const base=kind==='TOWN' ? skin.plaster : skin.plain
    const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.89})
    material.name='Šaľa · '+kind
    material.defines={['CLN_'+kind]:1}
    material.customProgramCacheKey=()=>'cln-weather-2-'+kind
    material.onBeforeCompile=shader=>{
      shader.uniforms.clnAxis={value:new THREE.Vector4(...axis)}
      shader.uniforms.clnNight=darkness
      shader.uniforms.clnWeather={value:map}
      shader.vertexShader='attribute vec2 clnSurface; uniform vec4 clnAxis;\n'+envelope+shader.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\n'+weatherVertex)
      shader.fragmentShader=envelope+weatherFunctions+shader.fragmentShader
        .replace('#include <color_fragment>','#include <color_fragment>\n'+weatherColour)
        .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+weatherNormal)
    }
    return {base,material}
  }
  return {layer,darkness}
}
