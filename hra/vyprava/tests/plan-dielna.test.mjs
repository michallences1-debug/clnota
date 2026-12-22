import test from 'node:test';
import assert from 'node:assert/strict';
import {makeRoom} from '../tools/room.mjs';
import {defaults,validDesign,dryHull,design,loadout} from '../src/config.js';
import {catalog,metrics} from '../src/readings.js';
import {planCheck,planVariants} from '../src/plan-check.js';
import {trial,original,revisionTwo} from '../src/trials.js';
import {stormCSV} from '../src/storm-view.js';
import {paddleStroke} from '../src/paddle.js';
import plan from '../assets/navrh/plan-v2.json' with {type:'json'};

test('Tvar, hmotnosť a prierez druhého plánu sa započítajú raz',()=>{
 assert.equal(validDesign(original),true);
 assert.equal(validDesign(revisionTwo),true);
 assert.equal(validDesign({...revisionTwo,planV2:'true'}),false);
 const p={...defaults,...revisionTwo};
 assert.equal(dryHull(p),116);
 assert.equal(dryHull({...p,adjustHull:false,hullMass:117}),117);
 assert.ok(dryHull({...p,ribHeight:20})<112);
 assert.equal(loadout(p).mass,420);
 assert.equal(loadout({...p,people:3}).mass,510);
 assert.equal(dryHull(defaults),110);
 assert.equal(Math.round(Math.max(...plan.S.map(a=>a[1]))*2),1391);
});

test('V2 sa použije na spoločný čln bez pridania tretej osoby, zmeny trasy či počasia',async()=>{
 const room=await makeRoom(),s=room.town,n=room.sim;
 room.presence(0,true);
 room.handle(0,{type:'set',key:'wind',value:22});room.advance(.2);
 const before=room.snapshot();
 const set=(base,values)=>room.handle(0,{type:'action',name:'design',base,values});
 set(design(s.config),revisionTwo);
 assert.equal(n.boat.tvar,plan);
 assert.equal(s.config.people,2);assert.equal(s.config.wind,22);
 assert.equal(room.snapshot().mass,420);
 assert.ok(s.hydro.transomMargin>.26&&s.hydro.transomMargin<.32);
 assert.equal(n.record.last[metrics.transomIngress.index],0);
 for(const k of ['x','z','yaw'])assert.equal(s[k],before.boat[k]);
 assert.equal(room.tick,before.tick);
 const stale=set(original,original);assert.ok(stale);
 assert.equal(s.config.planV2,true);
 room.setMiddle(true);
 assert.equal(room.snapshot().mass,510);
 const copy=await makeRoom(room.checkpoint());
 assert.equal(copy.snapshot().mass,420);
 assert.equal(copy.town.config.planV2,true);
 assert.equal(copy.town.config.people,2);
 room.handle(0,{type:'action',name:'defaults'});
 assert.equal(s.config.people,3);assert.equal(s.config.planV2,false);
 assert.equal(s.hydro.transomMargin,null);assert.equal(room.snapshot().mass,504);
 assert.equal(n.record.last[metrics.transomIngress.index],null);
 assert.equal(n.record.last[metrics.transomMargin.index],null);
});

test('Porovnanie plánu 2 pri náklade 510 kg a samostatný dynamický výpočet vlny',async()=>{
 const {town:s}=await makeRoom();
 const b=planCheck(s.vah,revisionTwo,{trace:true});
 assert.equal(b.dry,116);assert.equal(b.mass,510);
 assert.equal(b.draft.toFixed(1),'15.4');assert.equal(b.free.toFixed(1),'31.6');
 assert.equal(b.transom.toFixed(1),'26.6');
 assert.ok(b.runs.every(r=>Number.isFinite(r.transomMargin)&&r.transomMargin>=r.margin-1e-8));
 assert.equal(b.transomMargin,Math.min(...b.runs.map(r=>r.transomMargin)));
 assert.equal(b.transomWater,Math.max(...b.runs.map(r=>r.transomWater)));
 assert.equal(planCheck(s.vah,original).transom,null);
 const higher=planCheck(s.vah,{...revisionTwo,heightExtra:.1});
 assert.ok(higher.free>b.free+9);
 assert.ok(higher.transom<b.transom);
 const csv=stormCSV([b,planCheck(s.vah,original)]).trim().split('\r\n').map(row=>row.split(';'));
 assert.ok(csv.every(r=>r.length===csv[0].length));
 const k=csv[0].findIndex(x=>x.startsWith('Výrez nad'));
 assert.ok(k>0);assert.ok(csv[1][k]);assert.equal(csv[2][k],'');
 const options=[...planVariants(true)];assert.equal(options.length,144);
 assert.ok(options.every(v=>v.planV2&&validDesign(v)));
 const q=trial(s.vah,{...defaults,...revisionTwo,people:3,manualSea:true,height:0,wind:0},{drive:'drift',seconds:1});
 assert.ok(Math.abs(q.transom-b.transom)<1e-6);
 assert.ok(Math.abs(q.transomMargin-q.transom)<1e-6);
 assert.equal(q.transomWater,0);
 assert.equal(s.config.planV2,false);
});

test('Staršia história ostáva čitateľná a v nových kanáloch sú iba medzery',async()=>{
 const old=(await makeRoom()).checkpoint();
 for(const length of [70,83]){
  const row=old.record.at(-1).slice(0,length);
  const loaded=await makeRoom({...old,record:[row]});
  const now=loaded.sim.record.last;
  assert.equal(now.length,catalog.length+1);
  assert.deepEqual(now.slice(0,length),row);
  assert.ok(now.slice(length).every(x=>x===null));
 }
});

test('Pádlo sa s vyšším bokom posunie na všetkých troch pozíciách',()=>{
 for(const seat of [0,1,2]){
  const input={seat,people:3,stroke:1,phase:.25};
  const a=paddleStroke(input),b=paddleStroke({...input,planV2:true});
  assert.ok(Math.abs(a.tilt-b.tilt)>.02);
  assert.ok([a,b].every(v=>Number.isFinite(v.depth)&&Number.isFinite(v.efficiency)));
 }
});
