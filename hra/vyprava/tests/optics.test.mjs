import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lens,candela,lightOutput,illuminance,nominalCandela,nominalLumens} from '../src/optics.js';
import {makeRoom} from '../tools/room.mjs';
import {metrics} from '../src/readings.js';

test('Energy integrated over the beam stays constant as the lens changes',()=>{
 for(const degrees of [16,36,60,90]){
   const cone=lens(degrees);
   let flux=0;
   for(let i=0;i<1000;i++){
    const cos=1-(1-cone.outer)*(i+.5)/1000;
    const lux=illuminance(nominalLumens,degrees,10,Math.acos(cos)*180/Math.PI);
    flux+=lux*100*2*Math.PI*(1-cone.outer)/1000;
   }
   assert.ok(Math.abs(flux-nominalLumens)<.01);
   assert.equal(illuminance(nominalLumens,degrees,20,degrees*.5+1),0);
 }
 assert.ok(candela(11500,36)>candela(11500,90));
 assert.ok(Math.abs(nominalCandela-51071.44)<.005);
 assert.equal(illuminance(11500,36,0),null);
});

test('Inverse-square axial falloff including beyond 180 metres without a cutoff',()=>{
 for(const d of [50,100,150,180,200,250,450,700]){
  assert.ok(Math.abs(illuminance(11500,36,d)-51071.43772/d**2)<1e-8);
 }
 assert.equal(lightOutput(108),11500);
 assert.equal(lightOutput(200),11500);
 assert.ok(Math.abs(lightOutput(35)-3726.852)<.001);
 assert.equal(lightOutput(0),0);
});

test('LED controls in a paused shared room agree with the load, graphs and remaining energy',async()=>{
 const r=await makeRoom();r.presence(0,true);
 const get=k=>r.sim.record.last[metrics[k].index];
 const set=(key,value)=>r.handle(0,{type:'set',key,value});
 set('lightbar','bow');set('lampW',35);set('batteryAh',10);set('lampAngle',36);
 r.advance(.2);r.handle(0,{type:'action',name:'lights'});
 assert.equal(r.town.drawW,35);assert.equal(r.town.beam,true);
 assert.ok(Math.abs(get('lumens')-lightOutput(35))<.001);
 assert.ok(Math.abs(get('runtime')-128/35)<.0001);
 set('lampW',108);r.advance(.2);
 assert.ok(Math.abs(get('lx100')-5.1071)<.0001);
 assert.ok(Math.abs(get('candela')-nominalCandela)<.0001);
 assert.equal(get('lumens'),11500);
 assert.equal(r.snapshot().boat.lumens,11500);
 set('lampAngle',90);r.advance(.2);
 assert.ok(Math.abs(get('candela')-candela(11500,90))<.0001);
 assert.equal(get('lumens'),11500);
 r.sim.electrics(6000);r.sim.readout();
 assert.equal(get('lumens'),0);assert.equal(get('candela'),0);assert.equal(get('runtime'),null);
});
