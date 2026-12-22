import * as T from 'three';

// Each atlas card consists of a lower pair followed by an upper pair.
// Neighbouring cards represent the same canopy. Tip their normals outwards
// at the sides, towards the sky at the top. The pair midpoint cancels lean.
// Three applies the inverse scale and rotation for each individual tree.
export function foliageNormals(geometry){
  const p=geometry.getAttribute('position');
  const normals=geometry.getAttribute('normal')??new T.BufferAttribute(new Float32Array(p.count*3),3);
  for(let i=0;i<p.count;i+=2){
    const dx=p.getX(i)-p.getX(i+1),dz=p.getZ(i)-p.getZ(i+1);
    const length=Math.hypot(dx,dz);
    const radius=length>0?(i%4===0?.65:.34):0;
    const k=radius/(length||1),up=Math.sqrt(1-radius*radius);
    normals.setXYZ(i,dx*k,up,dz*k);
    normals.setXYZ(i+1,-dx*k,up,-dz*k);
  }
  geometry.setAttribute('normal',normals);
  return geometry;
}

// A card shows many small leaves at different angles. A wrapped diffuse
// response approximates that variation, with weaker rear transmission.
// All terms multiply incident light, so an unlit tree emits nothing.
const leafResponse=/* glsl */ `
#include <lights_lambert_pars_fragment>
void RE_Direct_Foliage(
  const in IncidentLight light, const in vec3 positionVS, const in vec3 crownNormal,
  const in vec3 viewDir, const in vec3 coatNormal, const in LambertMaterial material,
  inout ReflectedLight reflectedLight
){
  float cosine=dot(crownNormal,light.direction);
  float projected=.39+.58*max(cosine,0.)+.14*max(-cosine,0.);
  reflectedLight.directDiffuse+=light.color*projected*BRDF_Lambert(material.diffuseColor);
}
#undef RE_Direct
#define RE_Direct RE_Direct_Foliage
`;

// Both faces describe the same clump. Undo the flat card's face flip, so
// crossing a plane with the camera cannot swap sky and ground illumination.
const crownNormal=/* glsl */ `
#include <normal_fragment_begin>
#ifdef DOUBLE_SIDED
  normal*=faceDirection;
#endif
`;

export function foliageMaterial(map,alphaTest){
  const material=new T.MeshLambertMaterial({
    map,vertexColors:true,side:T.DoubleSide,alphaTest,alphaToCoverage:true
  });
  // Keep the standard light loop, spot cone, distance decay and fog. Weather
  // already drives the sun, moon and hemisphere, including for newly loaded cells.
  material.customProgramCacheKey=()=> 'clnota-foliage-1';
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <lights_lambert_pars_fragment>',leafResponse)
      .replace('#include <normal_fragment_begin>',crownNormal);
  };
  return material;
}
