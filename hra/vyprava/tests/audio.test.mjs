import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Sound} from '../src/audio.js';
import {paddleStroke} from '../src/paddle.js';

// No live AudioContext in the test runner. Inspect the requested automation
// here and verify actual samples separately with tools/audio-check.mjs.
function probe(muted = false) {
  function param() {
    function set(n) {
      assert.ok(Number.isFinite(n));
      this.value = n;
    }
    return {value:0, setTargetAtTime:set, setValueAtTime:set, linearRampToValueAtTime:set,
      exponentialRampToValueAtTime:set, cancelScheduledValues() {}};
  }
  function node() {
    return {connect() {}, start() {}, stop() {}, gain:param(), frequency:param(), Q:param(), pan:param(),
      playbackRate:param(), delayTime:param(), threshold:param(), knee:param(), ratio:param(),
      attack:param(), release:param()};
  }
  const a = new Sound();
  a.ctx = {state:'running', currentTime:0, sampleRate:24000, createGain:node, createBiquadFilter:node,
    createBufferSource:node, createStereoPanner:node, createWaveShaper:node, createDelay:node,
    createDynamicsCompressor:node, createOscillator:node,
    createBuffer(_, length, rate) {
      const data = new Float32Array(length);
      return {duration:length / rate, getChannelData:() => data};
    }};
  a._setup();
  if (!muted) a.set({muted:false});
  const events = [];
  for (const id of ['_wood', '_splash', '_bubbles', '_tone', '_hiss']) {
    a[id] = (...args) => events.push([id, ...args]);
  }
  // Suppress unrelated random ambience when inspecting individual contacts.
  a.clocks = {wash:Infinity, birds:Infinity, canvas:Infinity};
  function step(options, t) {
    a.ctx.currentTime = t;
    a.update({scene:'river', dt:1/60, ...options});
  }
  return {a, events, step};
}

const pose = (x, y, z, sign = 1) =>
  ({matrixWorld:{elements:[sign,0,0,0, 0,1,0,0, 0,0,sign,0, x,y,z,1]}});

function input(count = 2, roll = 0, x = 0) {
  const people = Array.from({length:count}, (_, seat) => ({phase:0.25, stroke:1, pull:seat ? 120 : 42}));
  const boat = {root:pose(x,0,0), paddleDepths:[0,0,0], paddleTips:[]};
  for (const [seat, rower] of people.entries()) {
    const blade = paddleStroke({...rower, seat, roll, side:seat === 1 && count === 3 ? -1 : undefined});
    const mesh = [0,2,1][seat];
    boat.paddleTips[mesh] = {x:blade.bx,y:blade.by,z:blade.bz};
    boat.paddleDepths[mesh] = blade.depth;
  }
  return {state:{ship:{u:0,s:0},config:{}}, people:count, crew:people, boat,
    camera:pose(x,1,1.9), effort:1, paddleOn:true, motorOn:false};
}

test('the initial mixer, muted effects and disabled output are silent', () => {
  const {a, step, events} = probe(true);
  step(input(), 0);
  a.fx('crash', 0, 'Breh');
  assert.equal(a.master.gain.value, 0);
  assert.deepEqual(events, []);
  a.set({muted:false});
  step(input(), 0.1);
  assert.ok(a.master.gain.value > 0);
  assert.ok(a.loops.blade0.val > 0);
  a.set({volume:0});
  assert.equal(a.master.gain.value, 0);
  const none = new Sound();
  none.set({muted:false});
  assert.doesNotThrow(() => { none.update(input()); none.fx('crash'); none.dispose(); });
});

test('a raised blade is silent even during a full power stroke', () => {
  const {a, events, step} = probe();
  const data = input(2, 0.5);
  assert.equal(data.boat.paddleDepths[0], 0);
  assert.ok(data.boat.paddleDepths[2] > 0.16);
  step(data, 0);
  assert.equal(a.loops.blade0, undefined);
  assert.ok(a.loops.blade1.val > 0);
  for (let i=1; i<=12; i++) step(data, i / 60);
  assert.equal(events.filter(([id]) => id === '_splash').length, 1);
  data.boat.paddleDepths[2] = 0;
  step(data, 0.25);
  assert.equal(a.loops.blade1.val, 0);
  assert.equal(events.filter(([id]) => id === '_bubbles').length, 1);
});

test('actual tip position, seat order and camera yaw set the stereo image', () => {
  const {a, step} = probe();
  const data = input(3, 0, 1_731_736);
  step(data, 0);
  const {blade0, blade1, blade2} = a.loops;
  assert.ok(blade0.side < blade1.side && blade1.side < 0 && blade2.side > 0);
  data.camera = pose(1_731_736, 1, -3, -1);
  step(data, 0.1);
  assert.ok(blade0.side > 0 && blade1.side > 0 && blade2.side < 0);
  data.crew[1].pull = 0;
  step(data, 0.2);
  assert.ok(blade1.val < blade2.val / 3);
  data.motorOn = true;
  step(data, 0.3);
  assert.equal(blade0.val, 0);
  assert.ok(blade2.val > 0);
  data.scene = 'walk';
  step(data, 0.4);
  assert.equal(blade2.val, 0);
});

test('independent bailers tip on opposite sides in simulation time', () => {
  const {a, step, events} = probe();
  const data = input();
  data.paddleOn = false;
  data.state.litres = 12;
  step(data, 0);
  a.fx('bail');
  data.state.litres = 4;
  for (const t of [0.01, 0.25, 0.43, 0.51, 0.68, 0.76, 0.83, 0.86]) {
    data.crew[0].bailing = data.crew[1].bailing = 0.86 - t;
    step(data, t);
    if (t <= 0.51) assert.equal(events.filter(([id]) => id === '_splash').length, 0);
  }
  const pours = events.filter(([id]) => id === '_splash');
  assert.equal(pours.length, 2);
  assert.ok(pours[0][3] < 0 && pours[1][3] > 0);
});

test('overtopping, bilge and shore contact follow water and collision state', () => {
  const {a, events, step} = probe();
  const data = input();
  data.paddleOn = false;
  data.speed = 3;
  data.state.litres = 33;
  const h = data.state.hydro = {inflow:10, impact:4, slopeRate:-1, slosh:-0.24};
  step(data, 0);
  assert.ok(a.loops.intake.val > 0 && a.loops.intake.side > 0);
  assert.ok(a.loops.bilge.val > 0 && a.loops.bilge.side < 0);
  a.fx('splash', 0, 'Voda cez bok');
  assert.ok(events.some(([id,,,pan]) => id === '_splash' && pan > 0));
  data.state.litres = h.inflow = 0;
  step(data, 1);
  assert.equal(a.loops.intake.val, 0);
  assert.equal(a.loops.bilge.val, 0);
  events.length = 0;
  a.fx('crash', 0, 'Plytčina');
  assert.equal(events.filter(([id]) => id === '_wood').length, 5);
  step(data, 2);
  events.length = 0;
  a.fx('crash', 0, 'Breh');
  assert.equal(events.filter(([id]) => id === '_wood').length, 1);
  const soft = events.find(([id]) => id === '_hiss')[4];
  step(data, 3);
  events.length = 0;
  a.fx('crash', 0, 'Pilier mosta');
  assert.ok(events.find(([id]) => id === '_hiss')[4] > soft);
});

test('shallow water increases the wash and actual contact starts the scrape', () => {
  const {a, events, step} = probe();
  const data = input();
  data.paddleOn = false;
  data.state.ship.u = 1.4;
  data.state.hydro = {groundDraft:0.19};
  data.state.depth = 1.5;
  step(data, 0);
  const deep = a.loops.rippleL.val;
  data.state.depth = 0.21;
  step(data, 0.06);
  assert.ok(a.loops.rippleL.val > deep);
  assert.ok(!events.some(([id]) => id === '_wood'));
  data.state.depth = 0.18;
  step(data, 0.12);
  assert.ok(events.some(([id]) => id === '_wood'));
  events.length = 0;
  data.state.ship.u = 0;
  step(data, 0.6);
  assert.ok(!events.some(([id]) => id === '_wood'));
});

test('relative velocity, engine load, wind and rain vary independently', () => {
  const {a, step} = probe();
  const data = input();
  Object.assign(data, {speed:5, motorOn:true, throttle:0.83, drive:'sail', wind:21});
  data.state.reactions = {motorN:332, apparent:8, apparentSide:90};
  step(data, 0);
  const loops = a.loops;
  const loaded = loops.motor.rate.value, loud = loops.prop.val;
  const drift = loops.left.val, breeze = loops.wind.val;
  assert.equal(a.frame.flow, 0);
  assert.ok(loops.wind.side > 0);
  data.state.ship.u = 4.1;
  data.state.reactions.apparent = 54;
  data.state.reactions.apparentSide = -90;
  data.rain = 0.75;
  step(data, 0.1);
  assert.ok(loops.motor.rate.value > loaded && loops.prop.val < loud);
  assert.ok(loops.left.val > drift && loops.rainL.val > 0);
  assert.ok(loops.wind.val > breeze && loops.wind.side < 0);
  data.throttle = 0;
  data.state.reactions.motorN = 0;
  step(data, 0.2);
  assert.ok(loops.motor.rate.value < 0.33);
  data.motorOn = false;
  data.rain = 0;
  step(data, 0.3);
  assert.equal(loops.motor.val, 0);
  assert.equal(loops.prop.val, 0);
  assert.equal(loops.rainL.val, 0);
});
