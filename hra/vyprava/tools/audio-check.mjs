// Run from the repository with node tools/audio-check.mjs. No server,
// screen, speaker or microphone. Chrome only renders into private buffers.
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {Euler, Matrix4, Vector3} from 'three';
import {Town} from '../src/town.js';
import {Skipper} from '../src/skipper.js';
import {expandVah} from '../src/vah.js';
import {paddleStroke} from '../src/paddle.js';

const fps = 60;
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const env = {};
for (const id of ['data', 'fyzika']) new Function('window', read('../../' + id + '.js'))(env);
const s = new Town(await expandVah(env.VAH, env.FYZ));
assert.ok(s.jump(105, -1225, 'boat'));
const sim = new Skipper(s, {people:2, forceA:82, forceB:92, rateA:52, rateB:61, wind:9,
  motor:true, autoReef:false, rain:0, flow:100});
sim.select({motor:false,paddle:true,sail:null});
sim.running = true;
const frames = [];
for (let i=0; i<17*fps; i++) {
  const events = [], t = i / fps;
  if (t === 6) sim.select({motor:true,paddle:true,sail:null});
  if (t === 10) {
    sim.select({motor:true,paddle:true,sail:'sail'});
    sim.configure({...s.config, rain:1, wind:16});
  }
  if (t === 12) {
    // Controlled bucket trial with a known initial volume.
    s.litres = 8;
    assert.ok(sim.bail());
    events.push(['bail']);
  }
  const boat = {paddleDepths:[0,0,0], paddleTips:[null,null,null]};
  sim.step({boost:t>=0.2, gas:t>6&&t<7.7?1:0}, 1/fps,
    (id, arg) => events.push([id,arg]));
  assert.ok(!sim.loss, sim.loss);
  const crew = s.soloInput.map(({phase,pull,stroke,bailing}) => ({phase,pull,stroke,bailing}));
  // Use the simulator's blade constraint, without building meshes or WebGL.
  for (let seat=0; seat<2; seat++) {
    const rower = s.soloInput[seat];
    if (!rower.stroke || rower.bailing || (seat===0 && s.motorOn)) continue;
    const p = paddleStroke({...rower, seat, roll:s.roll, pitch:s.hydro.pitch + 0.004*s.ship.u,
      heave:s.hydro.heave, draft:s.draft, leftWave:s.hydro.leftWave, rightWave:s.hydro.rightWave});
    boat.paddleDepths[seat*2] = p.depth;
    boat.paddleTips[seat*2] = {x:p.bx,y:p.by,z:p.bz};
  }
  const state = {ship:{u:s.ship.u, s:s.ship.s}, reactions:{...s.reactions}, hydro:{...s.hydro},
    config:{bailSize:s.config.bailSize,forceA:s.config.forceA,forceB:s.config.forceB},
    litres:s.litres, throttle:s.throttle, depth:s.depth, draft:s.draft, wave:s.wave, boom:s.boom};
  // Only metre transforms, no renderer. Hold the head over the stern seat
  // and damp its pitch and roll in the same proportions as the game camera.
  const pitch = s.hydro.pitch + 0.004*s.ship.u;
  const root = new Matrix4().makeRotationFromEuler(new Euler(pitch,-s.yaw,-s.roll,'YXZ'));
  root.setPosition(s.x, -1.7+s.hydro.heave, s.z);
  const eye = new Vector3(-0.12,1.07,1.92).applyMatrix4(root);
  const view = new Matrix4().makeRotationFromEuler(new Euler(-0.115+pitch*0.41,-s.yaw,-s.roll*0.41,'YXZ'));
  view.setPosition(eye);
  boat.root = {matrixWorld:{elements:root.elements}};
  const camera = {matrixWorld:{elements:view.elements}};
  frames.push({scene:'river',dt:1/fps,state,boat,camera,crew,people:2,drive:s.power,speed:Math.abs(s.speed),
    throttle:Math.abs(s.throttle),effort:s.stroke,motorOn:s.motorOn,paddleOn:s.paddleOn,
    wind:s.wind,rain:s.config.rain,events});
}

// For the last two seconds before muting, combine deliberately extreme
// conditions and repeated impacts. These samples test headroom only.
for (let i=14*fps; i<16*fps; i++) {
  const f = frames[i];
  Object.assign(f.state.reactions, {apparent:171, impact:2.1, motorN:1250});
  Object.assign(f.state.hydro, {inflow:63, impact:51, slosh:0.23, slopeRate:2});
  f.state.litres = 128;
  f.state.wave = 1.4;
  if (i%24 === 0) f.events.push(['crash','Pilier mosta'], ['splash','Voda cez bok'], ['horn']);
}

const paths = [process.env.BROWSER_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/chromium', '/usr/bin/google-chrome', '/usr/bin/chromium-browser', chromium.executablePath()];
const executablePath = paths.find(p => p && existsSync(p));
if (!executablePath) throw Error('Nastav BROWSER_PATH na spustiteľný súbor prehliadača Chromium.');
const browser = await chromium.launch({executablePath, headless:true, args:[
  '--mute-audio', '--disable-gpu', '--disable-webgl', '--disable-software-rasterizer',
  '--disable-gpu-compositing', '--disable-background-networking', '--renderer-process-limit=1',
  '--disable-extensions', '--no-first-run', '--disable-sync',
]});
try {
  const page = await browser.newPage({offline:true});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const moduleUrl = 'data:text/javascript;base64,' + Buffer.from(read('../src/audio.js')).toString('base64');
  const results = await page.evaluate(async ({frames,fps,moduleUrl}) => {
    // Replace both constructors before importing any game code. All sound
    // nodes are connected exclusively to an OfflineAudioContext destination.
    let sink;
    window.AudioContext = window.webkitAudioContext = class {
      constructor() { return sink; }
    };
    const {Sound} = await import(moduleUrl);
    const rows = [], timings = [];
    async function render(seconds, sampleRate, isolate) {
      const ctx = new OfflineAudioContext(2, seconds*sampleRate, sampleRate);
      sink = new Proxy(ctx, {get(obj,key) {
        if (key === 'state') return 'running';
        if (['suspend','resume','close'].includes(key)) return () => Promise.resolve();
        const p = obj[key];
        return typeof p === 'function' ? p.bind(obj) : p;
      }});
      const a = new Sound();
      a.init();
      if (a.ctx !== sink) throw Error('Offline audio setup failed');
      // Stop the renderer on real audio-block boundaries so ramp values are
      // read back at their true time instead of being scheduled in one batch.
      let rendered;
      const n = Math.round(seconds*fps);
      for (let i=0; i<n; i++) {
        const f = frames[i];
        if (isolate) {
          if (!i) a.set({muted:false,volume:1});
          // Listen to just one real blade at a time. In the gap both tips
          // are dry, while the stroke inputs and phases continue to advance.
          if (i < 3*fps || i >= 5*fps) f.boat.paddleDepths[2] = 0;
          if (i >= 2*fps) f.boat.paddleDepths[0] = 0;
          a._rowing(ctx.currentTime, f, true);
        } else {
          if (i === fps) a.set({muted:false,volume:0.63});
          if (i === 14*fps) a.set({volume:1});
          if (i === 16*fps) a.set({muted:true});
          const start = performance.now();
          for (const [type,arg] of f.events) a.fx(type,0,arg);
          a.update(f);
          timings.push(performance.now()-start);
        }
        const stopped = i+1 < n && ctx.suspend((i+1)/fps);
        if (!i) rendered = ctx.startRendering();
        else await ctx.resume();
        if (stopped) await stopped;
      }
      const out = await rendered;
      a.dispose();
      const left = out.getChannelData(0), right = out.getChannelData(1);
      return (name,start,end) => {
        let l=0,r=0,peak=0;
        const lo = Math.round(start*sampleRate), hi = Math.round(end*sampleRate);
        for (let i=lo; i<hi; i++) {
          l += left[i]**2; r += right[i]**2;
          peak = Math.max(peak,Math.abs(left[i]),Math.abs(right[i]));
        }
        if (!Number.isFinite(peak)) throw Error('Non-finite samples');
        const db = x => Math.round(100*Math.max(-180,10*Math.log10(x/(hi-lo))))/100;
        const row = {name,peak:+peak.toFixed(5),leftDB:db(l),rightDB:db(r)};
        rows.push(row);
        return {...row, peak};
      };
    }
    const full = await render(17,48000,false);
    const silence = full('Tichý štart', 0, 0.99);
    const paddle = full('Zábery', 1.1, 6);
    const motor = full('Motor a pádla', 6, 10);
    const mixed = full('Plachta, motor, dážď a vedro', 10, 14);
    const stress = full('Záťažová skúška', 14, 16.1);
    const muted = full('Po vypnutí', 16.15, 17);
    const single = await render(6,44100,true);
    const port = single('Iba zadák', 0.2, 1.99);
    const dry = single('Listy vo vzduchu', 2.76, 2.99);
    const starboard = single('Iba háčik', 3.1, 4.99);
    timings.sort((u,v)=>u-v);
    return {rows, silence, muted, paddle, motor, mixed, stress, port, dry, starboard,
      p99:timings[Math.floor(0.99*timings.length)]};
  }, {frames, fps, moduleUrl});
  console.table(results.rows);
  console.log('99. percentil volania zvuku', results.p99.toFixed(2), 'ms');
  assert.deepEqual(errors, []);
  assert.equal(results.silence.peak,0);
  assert.equal(results.muted.peak,0);
  assert.ok(results.dry.peak < 1e-5);
  assert.ok(results.port.leftDB > results.port.rightDB + 4);
  assert.ok(results.starboard.rightDB > results.starboard.leftDB + 4);
  for (const row of [results.paddle,results.motor,results.mixed,results.stress]) {
    assert.ok(row.peak > 0.01 && row.peak < 0.861, row.name);
  }
} finally {
  await browser.close();
}
