import * as T from 'three';

const {PI,sin,cos,abs,sign}=Math;
const V=p=>new T.Vector3(...p);
const tau=2*PI;
const sq=(n,p)=>sign(n)*Math.pow(abs(n),p);
const flatUV=[1000,492];

// Merge painted components when building the model. The same geometry
// builder handles one opaque assembly or a rig of independently posed parts.
export class Parts {
  pos=[]; col=[]; uv=[]; joints=[]; bones=[]; id=-1;
  bone(label) {
    const bone = new T.Bone();
    bone.name = label;
    this.id = this.bones.push(bone)-1;
    return bone;
  }
  vertex(p,c,uv=flatUV) {
    this.pos.push(...p);
    this.col.push(c.r,c.g,c.b);
    this.uv.push(uv[0]/1024, 1-uv[1]/512);
    if(this.id>=0)this.joints.push(this.id,0,0,0);
  }
  face(points,color,uv) {
    const c = new T.Color(color);
    for(let i=1;i<points.length-1;i++){
      this.vertex(points[0],c,uv?.[0]);
      this.vertex(points[i],c,uv?.[i]);
      this.vertex(points[i+1],c,uv?.[i+1]);
    }
  }
  quad(a,b,c,d,color,uv){ this.face([a,b,c,d],color,uv); }
  bridge(r,q,color) {
    for(let i=0;i<r.length;i++) {
      const j = (i+1)%r.length;
      this.quad(r[i],q[i],q[j],r[j],color);
    }
  }
  // [elevation, half-width, half-depth, x, z, colour up to next ring]
  loft(rows,color,n=10,power=1,phase=0) {
    let last;
    rows.forEach(([y,w,d,x=0,z=0],k)=>{
      const ring = Array.from({length:n},(_,i)=>{
        const a = i*tau/n+phase;
        return [x+sq(sin(a),power)*w,y,z-sq(cos(a),power)*d];
      });
      if(k===0)this.face(ring,color);
      else this.bridge(last,ring,rows[k-1][5]??color);
      if(k===rows.length-1)this.face(ring.slice().reverse(),rows[k][5]??color);
      last=ring;
    });
  }
  ball([x,y,z],[w,h,d],col,n=8,steps=5,power=1) {
    this.loft(Array.from({length:steps+1},(_,i)=>{
      const a = PI*((i+.28)/(steps+.56)-.5);
      return [y+h*sin(a), w*cos(a), d*cos(a),x,z];
    }),col,n,power);
  }
  block([x,y,z],[w,h,d],c) {
    w/=2;h/=2;d/=2;
    const ring = t => [[x-w,t,z-d],[x+w,t,z-d],[x+w,t,z+d],[x-w,t,z+d]];
    const a=ring(y-h),b=ring(y+h);
    this.bridge(a,b,c);
    this.face(a,c);this.face(b.reverse(),c);
  }
  rod(a,b,r,c,n=7,s=r) {
    const dir=V(b).sub(V(a)).normalize();
    const u = new T.Vector3(0,1,0);
    if(abs(dir.y)>.9)u.set(0,0,1);
    u.cross(dir).normalize();
    const v=new T.Vector3().crossVectors(dir,u);
    const ring=(q,m)=>Array.from({length:n},(_,k)=>{
      const t=k*tau/n;
      return V(q).addScaledVector(u,m*sin(t)).addScaledVector(v,m*cos(t)).toArray();
    });
    const l=ring(a,r),h=ring(b,s);
    this.bridge(l,h,c);
    this.face(l,c);this.face(h.reverse(),c);
  }
  geometry(){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(this.col,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    if(this.bones.length){
      const weights=new Float32Array(this.joints.length);
      for(let i=0;i<weights.length;i+=4)weights[i]=1;
      geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(this.joints,4));
      geo.setAttribute('skinWeight',new T.BufferAttribute(weights,4));
    }
    geo.computeVertexNormals();
    return geo;
  }
  mesh(mat,label) {
    const m = this.bones.length ? new T.SkinnedMesh(this.geometry(),mat) : new T.Mesh(this.geometry(),mat);
    if(this.bones.length){
      m.add(...this.bones);
      m.bind(new T.Skeleton(this.bones));
      // Include the full range of the animation without a per-vertex scan
      // of the first frame, which can be a stowed or seated pose.
      m.boundingSphere=new T.Sphere(new T.Vector3(0,.35,0),3.7);
    }
    m.name=label;
    m.receiveShadow=m.castShadow=true;
    return m;
  }
}

