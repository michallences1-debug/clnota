import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {channel} from '../src/channel.js';
import {aheadOnCourse,courseAt} from '../src/course.js';

test('Po vyplávaní z Kráľovej ďalší bod neleží za kormou',()=>{
 const x=-3710.825,z=-4123.544,cur=channel.nearest(x,z);
 const exit=channel.locks.find(l=>l.id==='kralova').gates.at(-1);
 assert.ok(cur.dist>190);
 const target=aheadOnCourse(x,z,cur,14);
 assert.ok((target.x-x)*exit.dx+(target.z-z)*exit.dz>9);
 assert.ok(channel.wet(target.x,target.z,1));
});
test('Mimo prístupového kanála sa nemení pôvodná trasa ani smer',()=>{
 for(const s of [5000,20100,200000,1050000]){
  const p=courseAt(s),cur=channel.nearest(p.x,p.z);
  assert.deepEqual(aheadOnCourse(p.x,p.z,cur,20),courseAt(cur.s+20));
 }
});
