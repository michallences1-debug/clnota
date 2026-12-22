import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {makeRoom} from '../tools/room.mjs';
import {catalog,metrics,Recorder,reading,csv} from '../src/readings.js';

test('Merania v grafoch sú z rovnakej vzorky výpočtu a majú čitateľné slovenské CSV',async()=>{
 const room=await makeRoom(),s=room.town;
 room.presence(0,true);room.presence(1,true);
 room.handle(1,{type:'action',name:'start'});
 room.handle(1,{type:'input',boost:true});
 room.advance(.2);
 const row=reading(s,.2),read=k=>row[metrics[k].index];
 assert.equal(row.length,catalog.length+1);assert.equal(catalog.length,Object.keys(metrics).length);
 assert.ok(row.every(n=>n===null||Number.isFinite(n)));
 assert.ok(read('mass')>=414);assert.ok(read('margin')<40);
 assert.ok(read('pullB')>0);assert.equal(read('pullA'),0);
 assert.equal(read('drive'),read('pullB'));
 assert.ok(Math.abs(read('peak')-100*s.structure.peak)<1e-3);
 assert.ok(Math.abs(read('net')-s.reactions.rollM)<1e-3);
 assert.ok(Math.abs(read('lateral')-s.reactions.lateral)<1e-3);
 assert.ok(Math.abs(read('draft')-100*s.draft)<1e-3);
 const lines=csv([row]).trim().split('\r\n');
 assert.ok(lines[1].startsWith('0,2;'));
 assert.ok(lines[0].includes('Ponor [cm]'));assert.ok(lines[0].includes('Pádlo vzadu [N]'));
 assert.equal(lines[1].split(';').length,lines[0].split(';').length);
});
test('Záznam sleduje čas simulácie, pozastavenie, presun aj opätovné pripojenie',async()=>{
 const room=await makeRoom();
 room.presence(0,true);
 room.handle(0,{type:'set',key:'speed',value:5});
 room.handle(0,{type:'action',name:'start'});
 const rec=new Recorder(1000);
 for(const row of room.snapshot(true).samples)rec.push(row);
 for(let i=0;i<55;i++){
   room.advance(.2);
   for(const r of room.snapshot(true).samples||[])rec.push(r);
 }
 assert.equal(rec.rows.length,551);assert.equal(rec.rows.at(-1)[0],55);
 const history=room.history();
 assert.equal(history.rows.length,300);
 assert.deepEqual(history.rows,rec.rows.slice(-300));
 room.pause();room.advance(.2);
 assert.equal(room.snapshot(true).samples,undefined);
 room.handle(0,{type:'set',key:'wind',value:22});room.advance(.2);
 const sampled=room.snapshot(true).samples;
 assert.equal(sampled.length,1);rec.push(sampled[0]);assert.equal(rec.rows.length,551);
 assert.equal(rec.last[0],55);
 room.handle(0,{type:'action',name:'reset'});
 assert.notEqual(room.epoch,history.epoch);
 assert.equal(room.history().rows.length,1);assert.equal(room.history().rows[0][0],0);
});

