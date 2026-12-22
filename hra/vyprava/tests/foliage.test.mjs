import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import * as T from 'three';
import {foliageMaterial,foliageNormals} from '../src/foliage-light.js';

test('Naklonené krížové koruny majú spoločný smer k oblohe a mäkké okraje',()=>{
  const geometry=new T.BufferGeometry();
  const positions=[];
  for(const angle of [0,Math.PI/3,Math.PI*2/3]){
    for(const [x,y] of [[-1,0],[1,0],[1,1],[-1,1]]){
      positions.push(.48*x*Math.cos(angle)+.07*y,y-.015,.48*x*Math.sin(angle)-.13*y);
    }
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  assert.equal(foliageNormals(geometry),geometry);
  const p=geometry.getAttribute('position'),n=geometry.getAttribute('normal');
  assert.equal(n.count,12);
  for(let i=0;i<n.count;i+=2){
    const l=new T.Vector3().fromBufferAttribute(n,i);
    const r=new T.Vector3().fromBufferAttribute(n,i+1);
    const axis=new T.Vector3().fromBufferAttribute(p,i).sub(new T.Vector3().fromBufferAttribute(p,i+1));
    assert.ok(l.dot(axis)>0&&r.dot(axis)<0);
    assert.ok(Math.abs(l.length()-1)<1e-6&&Math.abs(r.length()-1)<1e-6);
    assert.ok(l.y>.72&&r.y>.72);
    assert.ok(l.add(r).normalize().distanceTo(new T.Vector3(0,1,0))<1e-6);
    if(i%4===2)assert.ok(n.getY(i)>n.getY(i-2));
  }
  // An existing normal buffer (the corridor geometry) can be filled in place.
  assert.equal(foliageNormals(geometry).getAttribute('normal'),n);
  geometry.dispose();
});

test('Koruny i podrast používajú svetlá, hmlu a alfa masku bez ďalšej vrstvy',()=>{
  const map=new T.Texture();
  const shaders=[];
  for(const cut of [.32,.34,.36]){
    const m=foliageMaterial(map,cut);
    assert.ok(m.isMeshLambertMaterial&&m.vertexColors&&m.fog);
    assert.equal(m.transparent,false);
    assert.equal(m.map,map);
    assert.equal(m.side,T.DoubleSide);
    assert.equal(m.alphaTest,cut);
    assert.equal(m.alphaToCoverage,true);
    assert.equal(m.emissive.getHex(),0);
    const s={...T.ShaderLib.lambert};
    m.onBeforeCompile(s);
    assert.match(s.fragmentShader,/#include <alphatest_fragment>/);
    assert.match(s.fragmentShader,/#include <fog_fragment>/);
    assert.match(s.fragmentShader,/#include <normal_fragment_begin>\s+#ifdef DOUBLE_SIDED\s+normal\s*\*=\s*faceDirection/);
    assert.match(s.fragmentShader,/#define RE_Direct RE_Direct_Foliage/);
    assert.match(s.fragmentShader,/#include <lights_fragment_begin>/);
    assert.doesNotMatch(s.fragmentShader,/\b(night|daylight|darkness)\b/);
    shaders.push([m.customProgramCacheKey(),s.fragmentShader]);
    m.dispose();
  }
  // A freshly loaded river patch takes the same light path as trees in Šaľa.
  assert.deepEqual(shaders[0],shaders[2]);
  assert.match(T.ShaderChunk.lights_fragment_begin,/getSpotLightInfo\([^;]+;[\s\S]+RE_Direct\(/);
  assert.match(T.ShaderChunk.lights_fragment_begin,/getHemisphereLightIrradiance/);
  map.dispose();
});
