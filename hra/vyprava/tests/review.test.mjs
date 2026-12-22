import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog,metrics,Recorder} from '../src/readings.js';
import {cutTrip,parseTrip,Review,tracePath,landmarks,nearestRow} from '../src/review.js';
import {makeRoom} from '../tools/room.mjs';
function row(t,values={}){
 const row=[t,...catalog.map(()=>null)];
 for(const [k,v] of Object.entries(values))row[metrics[k].index]=v;
 return row;
}
test('Záznam posledných 30 s zachová medzery, predchádzajúce hodnoty a správne udalosti',()=>{
 const r=new Recorder();
 assert.equal(cutTrip(r),null);
 for(const t of [0,.5,1,1.1,1.2,29.8,30.9,31])r.push(row(t,{heel:t,peak:95}));
 const q=cutTrip(r,{events:[{at:.9,msg:'pred'},{at:1.04,msg:'po'},{at:31.1,msg:'neskôr'}]});
 assert.deepEqual(q.log,[{at:1.04,msg:'po'}]);
 assert.equal(q.rows.length,6);
 assert.equal(q.rows[0][0],1);
 assert.equal(q.rows.at(-1)[0],31);
 r.push(row(31,{heel:0}));r.reset();
 assert.equal(q.rows.at(-1)[metrics.heel.index],31);
 assert.equal(nearestRow(q.rows,1.17),2);
 assert.equal(nearestRow(q.rows,-30),0);
 assert.equal(nearestRow(q.rows,180),5);
 assert.equal(tracePath(q.rows,metrics.heel).path.match(/M/g).length,3);
 assert.equal(tracePath(q.rows,metrics.transomIngress),null);
 assert.deepEqual(parseTrip(JSON.stringify(q)),q);
 assert.equal(parseTrip('neplatný formát'),null);
 for(const change of [{columns:'staré'},{rows:[row(0),row(32)]},{rows:[row(0),row(0)]},{rows:[row(0),row(1,{water:'text'})]},{log:[0]}]){
   assert.equal(parseTrip(JSON.stringify({...q,...change})),null);
 }
});
test('Vyhľadá najväčší náklon v oboch smeroch, prvý prítok a maximá zo spoločného času',()=>{
 const rows=[row(0,{peak:3}),row(.1,{heel:-9,margin:4,inflow:0,peak:110}),row(.2,{heel:2,margin:-1,peak:93,inflow:2}),row(.3,{heel:8,margin:-3,inflow:6})];
 assert.deepEqual(landmarks(rows).map(q=>[q.key,q.index]),[['heel',1],['margin',3],['peak',1],['inflow',2]]);
 assert.ok(!tracePath(rows,metrics.heel).path.includes('NaN'));
 assert.deepEqual(landmarks([row(0),row(1)]),[]);
});
test('Nová skúška ani reštart v rovnakej chvíli neprepíšu predchádzajúcu jazdu nulovou vzorkou',async()=>{
 const room=await makeRoom(),{sim,town}=room;
 const app={sim,town,net:{},instruments:{events:[]}},review=new Review(app);
 room.presence(0,true);
 room.handle(0,{type:'action',name:'start'});
 room.handle(0,{type:'input',boost:true});
 for(let i=0;i<5;i++)room.advance(.1);
 const before=room.snapshot();
 review.finish();
 assert.deepEqual(room.snapshot(),before);
 const q=review.previous;
 assert.equal(q.shared,true);
 assert.equal(q.people,2);
 assert.ok(q.rows.length>=5);
 room.handle(0,{type:'action',name:'reset'});review.finish();
 assert.equal(review.previous,q);
 assert.equal(review.current(),null);
});
