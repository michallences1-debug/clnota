import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {validDesign} from '../src/config.js';
import {planCheck,planConditions,planLimits,planRank,planVariants} from '../src/plan-check.js';

const local={};
for(const name of ['data','fyzika']){
  const text=readFileSync(new URL('../../'+name+'.js',import.meta.url),'utf8');
  new Function('window',text)(local);
}
const vah=Object.freeze({F:local.FYZ,D:local.VAH});
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,actual+' ≠ '+expected);
// Same display precision and column order as plan/optimalizacia.md at 32c52ae.
function row(r){
  return [r.dry,r.mean,r.wind,r.heel,r.margin,r.water,r.rib50*100,r.rib100*100,r.bottom100*100]
    .map((x,i)=>Number(x.toFixed(i===1?1:0)));
}

test('Referenčný výpočet drží rovnaký náklad a nemení živé nastavenia',()=>{
  const geometry=JSON.stringify(vah.D.cln.tvar);
  const a=planCheck(vah);
  const p=Object.freeze({people:1,hullMass:100,adjustHull:false,cargo:50,cargoHeight:.14,
    motor:true,canopy:true,impactFactor:15,skinRef:13,ribRef:31,wind:2,angle:180});
  assert.deepEqual(planCheck(vah,p),a);
  assert.deepEqual(planCheck(vah,{skin:NaN,ribWidth:0,widthExtra:Infinity},{cargo:-1}),a);
  assert.equal(JSON.stringify(vah.D.cln.tvar),geometry);
  assert.deepEqual(row(a),[110,6.7,28,14,5,0,201,266,92]);
  assert.equal(a.mass,504);
  assert.equal(a.mean,a.baselineSpeed);
  close(a.mean,6.71225114017725);
  close(a.margin,5.076899115753031);
  close(a.angle,17.74717368379226);
  assert.deepEqual(a.runs.map(r=>r.bearing),planConditions.angles);
  assert.ok(a.runs.every(r=>r.elapsed===90&&!r.loss));
  assert.equal(a.passes,false);
  assert.deepEqual(a.violations,['rib100']);
});

test('T-prierez, uloženie lát a smer dyhy sa počítajú nezávisle',()=>{
  const a=planCheck(vah),fixed=planCheck(vah,{fixed:true});
  const three=planCheck(vah,{plies:3}),solid=planCheck(vah,{plies:0});
  close(a.plyFactor,75/26);
  close(three.plyFactor,9);
  close(three.bottom100,solid.bottom100*9);
  close(a.bottom100,solid.bottom100*75/26);
  close(a.rib100,three.rib100);
  close(fixed.rib100,a.rib100*2/3);
  close(fixed.bottom100,a.bottom100);
  close(a.pressure50,12.536518298889527);
  close(a.pressure100,16.619020088092736);
  close(a.rib100,2.664635020807977);
  close(a.bottom100,.9247585073947612);
  assert.deepEqual(three.violations,['rib100','bottom100']);
});

test('Všetkých 13 jednotlivých úprav sa zhoduje s tabuľkou 32c52ae',()=>{
  const cases=[
    [{ribWidth:20,ribHeight:45},[110,6.7,28,14,5,0,117,155,92]],
    [{ribHeight:30},[112,6.7,28,14,5,0,111,147,93]],
    [{ribHeight:40},[115,6.7,28,14,4,0,70,93,93]],
    [{plies:3},[110,6.7,28,14,5,0,201,266,289]],
    [{skin:12},[118,6.7,28,14,4,0,164,217,52]],
    [{widthExtra:.1},[114,6.6,31,11,7,0,201,267,93]],
    [{widthExtra:.2},[118,6.5,33,9,6,0,201,267,93]],
    [{heightExtra:.05},[112,6.7,28,14,10,0,201,267,93]],
    [{heightExtra:.1},[114,6.7,27,14,15,0,201,267,93]],
    [{tankOffset:.1},[110,6.7,29,12,5,0,201,266,92]],
    [{tanks:false},[110,6.7,20,90,5,0,201,266,92]],
    [{},[110,6.7,29,13,5,0,201,266,92],{cargoHeight:.2}],
    [{},[110,6.8,27,14,7,0,198,263,91],{cargo:84}]
  ];
  for(const [p,expected,q] of cases){
    assert.deepEqual(row(planCheck(vah,p,q)),expected,JSON.stringify([p,q]));
  }
});

test('Prejde desať zo 144, poradie aj hodnoty prvej päťky sú zhodné s plánom',()=>{
  const proposals=[...planVariants()];
  assert.equal(new Set(proposals.map(p=>JSON.stringify(p))).size,144);
  assert.ok(proposals.every(validDesign));
  const all=proposals.map(p=>planCheck(vah,p)).sort(planRank);
  assert.equal(all.length,144);
  assert.equal(all.filter(r=>r.passes).length,10);
  for(const [index,r] of all.entries()){
    assert.equal(r.passes,index<10);
    assert.equal(r.passes,!r.violations.length);
    assert.equal(r.passes,!r.loss&&r.dry<=planLimits.dry&&r.mean>=r.baselineSpeed*.95&&
      r.rib100<=1&&r.bottom100<=1&&r.water<=40);
    assert.ok(Number.isFinite(r.score));
  }
  assert.deepEqual(all.slice(0,5).map(({design:p})=>
    [p.widthExtra,p.heightExtra,p.tankOffset,p.ribWidth,p.ribHeight,p.skin]),[
    [0,.1,.1,45,40,9],[0,.1,0,45,40,9],[.1,.05,.1,45,40,9],
    [.1,.05,0,45,40,9],[0,.05,.1,45,40,9]
  ]);
  assert.deepEqual(all.slice(0,5).map(row),[
    [118,6.7,28,13,15,0,70,93,93],[118,6.7,27,14,15,0,70,93,93],
    [120,6.6,31,10,11,0,70,93,93],[120,6.6,30,11,11,0,70,93,93],
    [116,6.7,29,13,9,0,70,93,93]
  ]);
});

test('Extrém mimo porovnávacej tabuľky spustí zaliatie a zastaví prevrátenú jazdu',()=>{
  const r=planCheck(vah,{tanks:false},{cargo:400,cargoHeight:1.3});
  assert.equal(r.loss,'prevrátený');
  assert.ok(r.runs.some(s=>s.elapsed<90&&s.angle>65));
  assert.ok(r.water>40&&r.margin<0);
  assert.deepEqual(r.violations,['loss','speed','rib100','water']);
  close(r.score,r.wind-30);
});

test('Búrka na grafe je skutočný priebeh jednotlivých behov. CSV má každý variant.',async()=>{
 const {stormCSV}=await import('../src/storm-view.js');
 const detailed=planCheck(vah,{}, {trace:true}),plain=planCheck(vah);
 for(const [i,r] of detailed.runs.entries()){
   const {sample,...summary}=r;
   assert.deepEqual(summary,plain.runs[i]);
   assert.ok(sample.length>=900);
   assert.equal(sample.at(-1)[0],r.elapsed);
   assert.ok(sample.every((row,j)=>row.length===5&&row.every(Number.isFinite)&&(!j||row[0]>sample[j-1][0])));
   assert.ok(Math.max(...sample.map(row=>Math.abs(row[1])))<=r.angle);
   assert.ok(Math.min(...sample.map(row=>row[2]))>=r.margin-1e-10);
 }
 const rows=stormCSV([plain,detailed]).trim().split('\r\n');
 assert.equal(rows.length,3);assert.ok(rows[0].includes('Tlak pri vlne 1 m'));
 assert.equal(rows[1].split(';').length,rows[0].split(';').length);
 assert.equal(rows[1].substring(1),rows[2].substring(1));
});
