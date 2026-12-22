import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {buildSync} from 'esbuild';

// Use the same OBJ loader as the game, with no files on disk and no WebGL.
const bundle=buildSync({
  entryPoints:[fileURLToPath(new URL('../src/inspection.js',import.meta.url))],
  bundle:true,format:'esm',write:false,loader:{'.obj':'text'}
});
const url='data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64');
const {dimensions,hullSection,ribStations,timberProfiles,bottomMembers,drawInspection}=await import(url);
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-8,`${x} ≉ ${y}`);
const members=(x,d)=>bottomMembers(hullSection(x,d),d);

test('the three longitudinal laths taper to 80 percent in the 3.16–3.69 m plan segment',()=>{
  const d=dimensions();
  for(const [x,pitch] of [[.6,.25],[1.75,.25],[3.16,.25],[3.425,.225],[3.69,.2],[3.7,.2]]){
    const cuts=members(x,d);
    for(const [j,z] of [-pitch,0,pitch].entries()){
      near(ribStations(d,x)[j],z);near(cuts[j].offset,z);
      near(cuts[j].hi-cuts[j].lo,.045);near(cuts[j].over,0);
    }
    if(x<=3.60){
      near(cuts[3].offset,-pitch);near(cuts[4].offset,pitch);
      near(cuts[4].hi-cuts[4].lo,.04);
    }else assert.equal(cuts.length,3);
  }
  assert.equal(members(.599,d).length,2);
  assert.equal(members(3.701,d).length,0);
  assert.ok(members(3.7,d)[2].right<hullSection(3.7).bottom);
  near(members(3.69,dimensions({ribSpace:400}))[2].offset,.32);
});

test('the interpolated 3D timber and runner edges match the section, including clipping and overlap',()=>{
  for(const widthExtra of [0,.2])for(const ribSpace of [100,125,250,375,500,650]){
    for(const ribWidth of [15,45,120]){
      const d=dimensions({widthExtra,ribSpace,ribWidth});
      const runs=timberProfiles(d);
      assert.equal(runs.length,5);
      for(const row of runs){
        const first=row[0];
        near(row.at(-1).x-first.x,first.runner?3.6:3.1);
        for(let i=1;i<row.length;i++){
          const a=row[i-1],b=row[i];
          assert.ok(a.x<b.x);
          const x=(a.x+b.x)*.5;
          const part=members(x,d).find(p=>p.runner===a.runner&&Math.sign(p.offset)===Math.sign(a.offset));
          for(const k of ['offset','lo','hi','y'])near(part[k],(a[k]+b[k])*.5);
          const edge=hullSection(x,d).bottom;
          assert.ok(part.lo<=part.hi&&part.lo>=-edge&&part.hi<=edge);
        }
      }
    }
  }
  const thick=dimensions({ribSpace:125,ribWidth:120});
  near(members(3.16,thick)[2].overlap,0);
  near(members(3.69,thick)[2].overlap,.020);
  const wide=dimensions({ribSpace:650,ribWidth:120});
  const end=members(3.69,wide)[2];
  near(end.over,.52+.060-hullSection(3.69,wide).bottom);near(end.lo,end.hi);
});

test('workshop label uses the local pitch and flags an overhang at the bow',()=>{
  const labels=[];
  const ctx=new Proxy({measureText:()=>({width:42}),fillText:s=>labels.push(s)},
    {get:(target,k)=>target[k]??(()=>{})});
  const q=drawInspection(ctx,320,255,dimensions(),3.69);
  near(q.over,0);assert.ok(labels.includes('Rozstup 200 mm'));
  const r=drawInspection(ctx,410,300,dimensions({ribSpace:475,ribWidth:60}),3.52);
  assert.ok(r.over>.15&&labels.includes('Mimo dna '+Math.round(r.over*1000)+' mm'));
});
