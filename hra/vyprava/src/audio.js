// Člnota • Od Váhu k moru. Every sound, including the instruments, is made here.
// No timers drive the soundtrack. Short lookahead on the audio clock preserves
// the groove across changes in rendering frame rate.
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, Number.isFinite(x) ? x : a));
const value = (x, fallback = 0) => Number.isFinite(x) ? x : fallback;
const seats = [0, 2, 1];  // Physics order (stern, bow, middle) to boat mesh order.
const stations = [1.96, -0.72, 0.53]; // Metres aft of the boat origin.

// Project a local source onto camera right. Subtract the translations first
// so that centimetres remain significant even at the far end of the Danube.
// Soften distance loss for the chase camera and the bird's-eye view.
function source(frame, x, z, y = 0) {
  const b = frame.boat?.root?.matrixWorld?.elements;
  const c = frame.camera?.matrixWorld?.elements;
  if (!b || !c) return {side: clamp(x * 0.72, -0.9, 0.9), level: 1};
  const dx = (b[12] - c[12]) + b[0]*x + b[4]*y + b[8]*z;
  const dy = (b[13] - c[13]) + b[1]*x + b[5]*y + b[9]*z;
  const dz = (b[14] - c[14]) + b[2]*x + b[6]*y + b[10]*z;
  const r = Math.hypot(dx, dy, dz), right = dx*c[0] + dy*c[1] + dz*c[2];
  return {
    side: 0.92 * Math.tanh(right / (0.61 + 0.38*r)),
    level: 1 / Math.sqrt(1 + 0.18 * Math.max(0, r - 1.1)),
  };
}

function oarState() {
  return {phase:0, depth:0, wet:false, next:0, mix:0, load:0, pan:0, volume:0, remaining:0, stage:0};
}
const hz = note => 440 * 2 ** ((note - 69) / 12);
const rng = seed => () => {
  seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
  return (seed >>> 0) / 4294967296;
};

function gain(ctx, output, level = 1) {
  const g = ctx.createGain();
  g.gain.value = level;
  g.connect(output);
  return g;
}

function filter(ctx, output, type, frequency, q = 0.7) {
  const f = ctx.createBiquadFilter();
  f.type = type; f.frequency.value = frequency; f.Q.value = q;
  f.connect(output);
  return f;
}

function pan(ctx, output, x) {
  if (!ctx.createStereoPanner || !x) return output;
  const p = ctx.createStereoPanner();
  p.pan.value = clamp(x, -1, 1);
  p.connect(output);
  return p;
}

function peakNormalise(data, level = 1) {
  let peak = 0.0001;
  for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]));
  const k = level / peak;
  for (let i = 0; i < data.length; i++) data[i] *= k;
}

// One steel string with bridge/body resonances. The partials are very slightly
// inharmonic and damp independently. Notes are cached, never decoded from disk.
function stringNote(ctx, midi) {
  const sr = 24000, f = hz(midi), random = rng(midi * 318123);
  const buffer = ctx.createBuffer(1, sr * 3, sr), data = buffer.getChannelData(0);
  const pick = 0.178 + random() * 0.053;
  const decay = 0.89 * (144 / f) ** 0.24;
  const body = (h, peak, width) => 1 / (1 + ((h - peak) / width) ** 2);
  for (let n = 1; n <= 35; n++) {
    const h = n * f * Math.sqrt(1 + 0.000044 * (n * n - 1));
    if (h > 8400) break;
    const power = 0.59 + 0.46 * body(h, 108, 24) + 0.51 * body(h, 201, 49) +
      0.26 * body(h, 410, 65) + 0.18 * body(h, 810, 260);
    const amp = power * Math.sin(n * Math.PI * pick) * (0.93 + 0.1 * random()) / n ** 1.17;
    const length = decay / (1 + 0.04 * (n - 1) ** 1.59 + 0.00015 * h);
    const w = TAU * h / sr, r = Math.exp(-1 / (sr * length));
    const a = 2 * r * Math.cos(w), b = r * r;
    const phase = random() * 0.45;
    let x = amp * Math.sin(phase), y = amp * Math.sin(phase - w) / r;
    const end = Math.min(data.length, Math.floor(7.5 * length * sr));
    for (let i = 0; i < end; i++) {
      data[i] += x;
      const next = a * x - b * y; y = x; x = next;
    }
  }
  // Fingertip brushing the winding, then a short pick noise.
  let grain = 0;
  for (let i = 0; i < 1440; i++) {
    grain += 0.72 * (random() - 0.5 - grain);
    data[i] = (data[i] + grain * 0.37 * Math.exp(-i / 294)) * Math.min(1, i / 56);
  }
  for (let i = 1; i < 1200; i++) data[data.length - i] *= i / 1200;
  peakNormalise(data);
  return buffer;
}

// Combustion pressure pulses. Outboard: single cylinder firing once per turn.
// Car: four cylinders firing in pairs per revolution, with a warmer muffler.
// Three reusable impulse responses avoid doing costly per-sample trig on load.
function engine(ctx, car) {
  const sr = 24000, cycles = car ? 200 : 128;
  const buffer = ctx.createBuffer(1, sr * 2, sr);
  const data = buffer.getChannelData(0), random = rng(car ? 131497 : 90117);
  const impulses = [];
  for (let k = 0; k < 3; k++) {
    const wave = new Float32Array(1380);
    for (let s = 0; s < wave.length; s++) {
      const t = s / sr, p = TAU * t;
      wave[s] = car ?
        Math.sin(p * (82 + k * 1.5)) * Math.exp(-t * 64) +
        Math.sin(p * 159) * 0.51 * Math.exp(-t * 137) +
        Math.sin(p * 301) * 0.34 * Math.exp(-t * 180) +
        Math.sin(p * 473) * 0.16 * Math.exp(-t * 245) +
        Math.sin(p * 720) * 0.11 * Math.exp(-t * 313) :
        Math.sin(p * (108 + k * 2.3 + 36 * Math.exp(-t * 440))) * Math.exp(-t * 89) +
        Math.sin(p * 216) * 0.49 * Math.exp(-t * 129) +
        Math.sin(p * 307) * 0.33 * Math.exp(-t * 165) +
        Math.sin(p * 563) * 0.19 * Math.exp(-t * 257) +
        Math.sin(p * 1080) * 0.125 * Math.exp(-t * 387);
    }
    impulses.push(wave);
  }
  let drift = 0;
  for (let i = 0; i < cycles; i++) {
    drift = drift * 0.76 + (random() - 0.5) * (car ? 1.4 : 3.9);
    const start = Math.round(i * data.length / cycles + drift + (car ? 2 : 5) * Math.sin(i * TAU * 4 / cycles));
    const strength = car ? [1,0.93,0.98,0.89][i % 4] * (0.95 + 0.093 * random()) :
      (0.78 + 0.36 * random()) * (i % 2 ? 0.93 : 1);
    const wave = impulses[Math.floor(random() * 3)];
    for (let s = 0; s < wave.length; s++) {
      const slap = s < 64 ? (1 - s / 64) * (random() - 0.5) * (car ? 0.062 : 0.27) : 0;
      data[(start + s + data.length) % data.length] += strength * (wave[s] + slap);
    }
  }
  let dc = 0;
  for (let i = 0; i < data.length; i++) {
    dc += (data[i] - dc) * 0.008;
    data[i] = Math.tanh((data[i] - dc) * (car ? 1.28 : 0.98));
  }
  peakNormalise(data);
  return buffer;
}

// Tiny trapped air bubbles ringing at different frequencies as they rise.
// Overlap the chirps in a common texture, then play different sections at
// different rates for drops, the bow wave and the scoop of each paddle.
function water(ctx) {
  const sr = 24000, buffer = ctx.createBuffer(1, sr * 2, sr);
  const data = buffer.getChannelData(0), random = rng(228173);
  for (let i = 0; i < 720; i++) {
    const start = Math.floor(random() * data.length);
    const f = 265 + 3170 * random() ** 2.3, duration = 0.073 * (495 / f) ** 0.49;
    const amp = (0.25 + 0.72 * random()) / (1 + f * 0.00069);
    const decay = Math.exp(-6 / (duration * sr));
    const w = TAU * f / sr;
    let a = 0, d = amp;
    for (let j = 0; j < duration * sr; j++) {
      a += w * (1 + 0.28 * j / (duration * sr));
      data[(start + j) % data.length] += d * Math.sin(a) * Math.min(j / 26, 1);
      d *= decay;
    }
  }
  peakNormalise(data);
  return buffer;
}

// Drop D voicings. Each bar has twelve sixteenths (6/8). Played by two
// guitars with separate picks and a bowed bass, not a random note generator.
const CHORDS = [
  [38,45,50,53,57,62,64], [34,41,46,50,53,57,62], [41,48,53,57,60,65,67],
  [36,43,48,52,55,60,62], [43,50,55,58,62,65,69], [38,45,50,57,62,64,69],
  [33,40,45,52,55,61,64], [38,45,50,54,57,62,64],
];
const JOURNEY = [
  0,1,2,3, 0,1,4,5, 0,2,3,4, 1,3,5,5,
  1,2,0,3, 1,4,6,6, 0,1,2,3, 4,1,6,5
];
const STORM = [0,5,1,4,0,3,1,6];
const LAND = [7,4,1,3,7,3,4,7];
const PICKS = [
  [[0,0],[2,2],[4,4],[6,1],[9,3],[10,2]],
  [[0,0],[3,3],[4,4],[6,1],[8,2],[10,4]],
  [[0,0],[2,2],[4,3],[6,1],[8,5],[10,4]],
  [[0,0],[2,2],[4,4],[7,1],[8,3]],
];
// [start, note, duration in sixteenths]. The opening rise returns at the sea.
const THEME = [
  [[0,62,3],[3,65,2.4],[6,69,5.8]],
  [[0,65,5],[6,64,2],[8,62,4]],
  [[0,60,5],[5,62,1.3],[6,65,6]],
  [[0,64,7.5],[8,60,2],[10,57,2]],
  [[0,62,9],[10,57,1.6]],
  [[0,58,4.7],[5,60,1.3],[6,62,6]],
  [[0,55,3],[3,58,2],[6,60,3.8],[10,57,1.9]],
  [[0,50,10]],
  [[1,57,4],[6,62,3.6],[10,64,2]],
  [[0,65,7.4],[8,60,2],[10,57,2]],
  [[0,55,5],[6,60,5],[11,62,1]],
  [[0,58,3.2],[4,57,1.7],[6,55,5]],
  [[0,53,6],[6,58,3.5],[10,62,2]],
  [[0,60,4.5],[6,55,5]],
  [[0,57,6],[6,52,5]],
  [[0,50,10]],
];


const INTERVAL = {
  click:0.03, carhorn:0.28, horn:1.55, thunder:0.55, bail:0.26,
  splash:0.11, mode:0.08, fish:0.21, upgrade:0.1, fail:0.9, win:0.9,
};
const FOCUS = {
  gate:0.35, pickup:0.29, rescue:0.67, crash:0.33, horn:1.06, miss:0.23,
  good:0.195, bad:0.22, upgrade:0.36, arrival:0.86, win:1.4, fail:1.39,
};

export class Sound {
  constructor() {
    this.ctx = null;
    this.opts = {volume: 0.82, music: 0, muted: true};
    this.frame = {scene: 'menu'};
    this.hidden = false;
    this.blades = [oarState(), oarState(), oarState()];
    this._hide = () => this._visibility(true);
    this._show = () => this._visibility(!!globalThis.document?.hidden);
  }

  init() {
    // Must run in a user gesture, including the first click after a blocked
    // autoplay attempt on iOS. The game also works with no AudioContext.
    const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Ctx || this.failed) return;
    if (!this.ctx) {
      try {
        this.ctx = new Ctx({latencyHint: 'interactive'});
        this._setup();
        globalThis.document?.addEventListener('visibilitychange', this._show);
        globalThis.addEventListener?.('pagehide', this._hide);
        globalThis.addEventListener?.('pageshow', this._show);
        this._show();
      } catch {
        this.dispose();
        this.failed = true;
        return;
      }
    }
    if (!this.hidden && this.ctx.state !== 'running') {
      try { this.ctx.resume()?.catch(() => {}); } catch { /* gesture required */ }
    }
  }

  set(options = {}) {
    const o = this.opts;
    const {volume, music, muted} = o;
    if (Number.isFinite(options.volume)) o.volume = clamp(options.volume);
    if (Number.isFinite(options.music)) o.music = clamp(options.music);
    if ('muted' in options) o.muted = !!options.muted;
    if (volume !== o.volume || music !== o.music || muted !== o.muted) this._levels();
  }

  _levels() {
    if (!this.master) return;
    const t = this.ctx.currentTime;
    const target = this.hidden || this.opts.muted ? 0 : this.opts.volume;
    for (const [param, value] of [[this.master.gain, target], [this.music.gain, this.opts.music]]) {
      const current = param.value;
      param.cancelScheduledValues(t);
      param.setValueAtTime(current, t);
      param.linearRampToValueAtTime(value, t + 0.031);
    }
  }

  _visibility(hidden) {
    this.hidden = hidden;
    this._levels();
    clearTimeout(this.sleep);
    // Fading comes before suspend so switching windows cannot produce a click.
    if (hidden) {
      this.sleep = setTimeout(() => {
        if (this.ctx && this.hidden) this.ctx.suspend().catch(() => {});
      }, 75);
    } else if (this.ctx?.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  dispose() {
    clearTimeout(this.sleep);
    globalThis.document?.removeEventListener('visibilitychange', this._show);
    globalThis.removeEventListener?.('pagehide', this._hide);
    globalThis.removeEventListener?.('pageshow', this._show);
    if (this.ctx) {
      try { this.ctx.close()?.catch(() => {}); } catch { /* already closed */ }
    }
    this.ctx = this.master = this.surf = this.music = this.cues = this.focus = null;
    this.score = this.ambience = this.steel = null;
    this.loops = this.strings = this.noise = this.liquid = this.notes = null;
    this.frame = {scene:'menu'};
  }

  _setup() {
    const c = this.ctx;
    this.random = rng(47831);
    this.strings = new Map();
    this.notes = []; this.foot = 0; this.gear = 0; this.shift = 0;
    this.loops = {};
    this.clocks = {}; this.cueTimes = Object.create(null);
    this.nextBar = 0; this.bar = 0; this.lastScene = '';
    this.gateStep = 0; this.lastGate = -10; this.lastHit = -10;
    this.nextMix = 0; this.lastDrive = '';
    this.blades = [oarState(), oarState(), oarState()];

    // The soft ceiling remains strictly below full scale even during a
    // collision, a thunderclap and a horn at once.
    this.master = gain(c, c.destination, 0);
    const safety = c.createWaveShaper();
    const curve = new Float32Array(4097);
    for (let i = 0; i < curve.length; i++) {
      const x = i / 2048 - 1, a = Math.abs(x);
      curve[i] = a < 0.58 ? x : Math.sign(x) * (0.58 + 0.28 * Math.tanh((a - 0.58) / 0.28));
    }
    safety.curve = curve;
    safety.connect(this.master);
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -13;
    comp.knee.value = 6;
    comp.ratio.value = 3.4;
    comp.attack.value = 0.004;
    comp.release.value = 0.16;
    comp.connect(safety);
    const mix = filter(c, comp, 'highpass', 28);
    this.cues = gain(c, mix);
    this.focus = gain(c, mix);
    this.surf = gain(c, this.focus);
    this.music = gain(c, this.focus, this.opts.music);
    this.score = gain(c, this.music);
    this.ambience = gain(c, this.surf);

    // Low-pass return from two sides of the bank; a long, quiet, asymmetric
    // tail. Send just the score here so that 'Hudba 0' also mutes its echoes.
    for (const dir of [-1, 1]) {
      const delay = c.createDelay(1);
      delay.delayTime.value = dir < 0 ? 0.238 : 0.393;
      const back = filter(c, delay, 'lowpass', dir < 0 ? 3300 : 2400);
      this.score.connect(back);
      delay.connect(gain(c, pan(c, this.music, dir * 0.73), dir < 0 ? 0.145 : 0.105));
      delay.connect(gain(c, back, 0.28));
    }

    this.noise = c.createBuffer(1, c.sampleRate * 4, c.sampleRate);
    const arr = this.noise.getChannelData(0);
    for (let i = 0; i < arr.length; i++) arr[i] = 2 * this.random() - 1;
    this._loop('left', this.noise, 'bandpass', 465, 0.8, -0.75, 0.871);
    this._loop('right', this.noise, 'bandpass', 685, 0.76, 0.7, 0.929);
    this._loop('foam', this.noise, 'bandpass', 2650, 0.87, 0.12, 0.961);
    this._loop('wind', this.noise, 'bandpass', 240, 1.24, -0.28, 0.713);
    this._loop('gust', this.noise, 'bandpass', 960, 1.05, 0.49, 0.891);
    this._loop('rainL', this.noise, 'bandpass', 4700, 0.66, -0.9, 0.797);
    this._loop('rainR', this.noise, 'bandpass', 5800, 0.71, 0.93, 0.982);
    this.liquid = water(c);
    this._loop('prop', this.noise, 'bandpass', 515, 1, 0.04, 0.754);
    this._loop('rippleL', this.liquid, 'lowpass', 2920, 0.67, -0.66, 0.621);
    this._loop('rippleR', this.liquid, 'lowpass', 3260, 0.67, 0.76, 0.863);
  }

  _loop(id, buffer, type, frequency, q, side, rate) {
    const c = this.ctx, src = c.createBufferSource();
    const stereo = pan(c, this.ambience, side);
    const level = gain(c, stereo, 0);
    const tone = filter(c, level, type, frequency, q);
    src.buffer = buffer; src.loop = true; src.playbackRate.value = rate;
    src.connect(tone);
    src.start(c.currentTime, this.random() * buffer.duration);
    this.loops[id] = {level: level.gain, freq: tone.frequency, rate: src.playbackRate, pan: stereo.pan};
  }

  _layer(t, id, amount, frequency, smoothing = 0.14, side) {
    const o = this.loops[id];
    if (amount !== o.val) {
      o.level.setTargetAtTime(amount, t, smoothing);
      o.val = amount;
    }
    if (frequency && Math.abs(frequency - (o.f || 0)) > 1) {
      o.freq.setTargetAtTime(frequency, t, smoothing); o.f = frequency;
    }
    if (o.pan && Number.isFinite(side) && (o.side == null || Math.abs(side - o.side) > 0.012)) {
      o.pan.setTargetAtTime(side, t, smoothing);
      o.side = side;
    }
  }

  // Shared transient envelope for percussion, water and short acoustic cues.
  _env(bus, t, length, amp, side, attack, hold = 0) {
    const g = gain(this.ctx, pan(this.ctx, bus, side), 0), env = g.gain;
    env.setValueAtTime(0, t);
    env.linearRampToValueAtTime(amp, t + attack);
    if (hold) env.setValueAtTime(amp, t + attack + hold);
    env.exponentialRampToValueAtTime(Math.max(0.00001, amp * 0.006), t + length);
    env.linearRampToValueAtTime(0, t + length + 0.004);
    return g;
  }

  _hiss(bus, t, length, start, end, amp, side = 0, q = 0.85, attack = 0.007) {
    const c = this.ctx;
    const output = this._env(bus, t, length, amp, side, attack);
    const color = filter(c, output, 'bandpass', start, q);
    color.frequency.setValueAtTime(start, t);
    color.frequency.exponentialRampToValueAtTime(end, t + length);
    const src = c.createBufferSource();
    src.buffer = this.noise; src.loop = true;
    src.connect(color);
    src.start(t, this.random() * this.noise.duration);
    src.stop(t + length + 0.01);
  }

  _tone(bus, t, length, start, end, amp, side = 0, attack = 0.004, wave = 'sine', hold = 0) {
    const c = this.ctx;
    const src = c.createOscillator();
    src.type = wave;
    src.frequency.setValueAtTime(start, t);
    src.frequency.exponentialRampToValueAtTime(end, t + length);
    src.connect(this._env(bus, t, length, amp, side, attack, hold));
    src.start(t);
    src.stop(t + length + 0.01);
  }

  _pluck(t, note, length, amp, side, bus = this.score) {
    // Defer second and subsequent beats. An entire first bar of brand new
    // instrument samples should never be synthesized in a single render frame.
    if (t > this.ctx.currentTime + 0.13) {
      this.notes.push({t, note, length, amp, side, bus});
      return;
    }
    this._pick(t, note, length, amp, side, bus);
  }

  _flush(t) {
    for (let i = this.notes.length - 1; i >= 0; i--) {
      const n = this.notes[i];
      if (n.t > t + 0.13) continue;
      if (n.t >= t - 0.1) this._pick(Math.max(t + 0.002, n.t), n.note, n.length, n.amp, n.side, n.bus);
      this.notes.splice(i, 1);
    }
  }

  _pick(t, note, length, amp, side, bus) {
    if (!this.strings.has(note)) this.strings.set(note, stringNote(this.ctx, note));
    const src = this.ctx.createBufferSource();
    src.buffer = this.strings.get(note);
    src.playbackRate.value = 0.9988 + 0.0024 * this.random();
    src.connect(this._env(bus, t, length, amp, side, 0.0015, length * 0.76));
    src.start(t);
    src.stop(t + length + 0.01);
  }

  _wood(bus, t, amp, side = 0, f = 265) {
    this._tone(bus, t, 0.108, f * 1.13, f, amp, side, 0.0015);
    this._tone(bus, t, 0.064, f * 2.64, f * 2.4, amp * 0.43, side, 0.001);
    this._hiss(bus, t, 0.059, 3200, 590, amp * 1.56, side, 0.72, 0.001);
  }

  _bell(t, note, amp, side = 0) {
    const f = hz(note);
    for (const [ratio, length, level] of [[1,1.3,1],[2.001,0.78,0.28],[2.71,0.38,0.11],[4.12,0.22,0.068]]) {
      this._tone(this.cues, t, length, f * ratio * 1.002, f * ratio, amp * level, side, 0.003);
    }
  }

  _bubbles(bus, t, length, rate, amp, side) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.liquid; src.loop = true;
    src.playbackRate.setValueAtTime(rate, t);
    src.playbackRate.linearRampToValueAtTime(rate * 1.65, t + length);
    src.connect(this._env(bus, t, length, amp, side, 0.026));
    src.start(t, this.random() * this.liquid.duration);
    src.stop(t + length + 0.01);
  }

  _splash(t, amp, side, bus = this.surf) {
    const f = 0.78 + 0.4 * this.random();
    this._hiss(bus, t, 0.49, 549 * f, 236, amp * 0.74, side, 0.65, 0.024);
    this._hiss(bus, t + 0.025, 0.53, 1470, 3180, amp * 0.19, side, 1.05, 0.091);
    this._bubbles(bus, t, 0.49, 0.56 * f, amp * 0.92, side);
    this._bubbles(bus, t + 0.13, 0.61, 0.97 * f, amp * 0.29, side);
  }

  _drum(t, amp, f = 75) {
    this._tone(this.score, t, 0.55, f + 23, f * 0.74, amp, 0, 0.008);
    this._tone(this.score, t, 0.31, f * 1.94, f * 1.61, amp * 0.38, -0.1);
    this._hiss(this.score, t, 0.164, 990, 180, amp * 1.15, 0.1, 0.8, 0.005);
  }

  // Sustained slide guitar, played only in gaps in the picked melody.
  _slide(t, from, to, length, amp, side) {
    const c = this.ctx;
    if (!this.steel) {
      this.steel = c.createPeriodicWave(new Float32Array(10),
        new Float32Array([0,1,0.43,0.31,0.063,0.108,0.091,0.039,0.027,0.009]));
    }
    const tone = c.createOscillator();
    tone.setPeriodicWave(this.steel);
    tone.frequency.setValueAtTime(hz(from) * 0.994, t);
    tone.frequency.exponentialRampToValueAtTime(hz(to), t + 0.28);
    // Fretless pitch settles first, then the player's hand starts to move.
    const cents = new Float32Array(56);
    for (let i = 0; i < cents.length; i++) {
      const dt = length * i / (cents.length - 1);
      cents[i] = Math.sin(TAU * 4.65 * dt) * clamp((dt - 0.29) / 0.44) * 11;
    }
    tone.detune.setValueCurveAtTime(cents, t, length);
    tone.connect(this._env(this.score, t, length, amp, side, 0.27, length * 0.38));
    tone.start(t);
    tone.stop(t + length + 0.01);
  }

  _measure(t, scene, storm, danger, night) {
    const b = this.bar++ % 32, k = b % 8;
    const river = scene === 'river', city = ['car','walk','fly'].includes(scene), landing = scene === 'win';
    const quiet = river && night && storm < 0.35 || scene === 'camp' || scene === 'fish' || scene === 'walk' || scene === 'fly';
    const hauling = scene === 'portage';
    const tense = (river && (storm > 0.43 || danger)) || hauling;
    const step = tense ? 0.118 : quiet ? 0.169 : landing ? 0.136 : river ? 0.143 : 0.15;
    const dt = 12 * step;
    this.nextBar = t + dt;
    if (scene === 'fail' || (!tense && river && b >= 12 && b < 16)) return;
    if (quiet && b % 16 >= 13) return;

    const chord = CHORDS[tense ? STORM[k] : landing ? LAND[k] : JOURNEY[b]];
    const amp = city ? (scene === 'car' ? 0.58 : 0.48) : river ? (tense ? 0.84 : 0.64) : quiet ? 0.84 : 1;
    const swing = x => t + x * step + (x % 2 ? 0.011 : 0) + this.random() * 0.007;
    const play = (pos, note, dur, level, side) =>
      this._pluck(swing(pos), note, Math.min(2.98, dur * step), level * amp, side);
    const sparse = !tense && (b >= 8 && b < 16 || quiet && b % 4 === 3);
    const pattern = PICKS[[0,1,2,3,1,0,2,3][k]];
    for (const [pos, index] of pattern) {
      if (sparse && pos && pos !== 6) continue;
      const duration = index === 0 ? 11.6 : tense ? 2.45 : 5.3;
      const level = index === 0 ? 0.247 : index === 1 ? 0.151 : 0.116;
      play(pos, chord[index], duration, level * (0.9 + this.random() * 0.15), -0.32);
    }

    if (!quiet && (tense || landing || b % 16 >= 4)) {
      // Bowed low D string beneath the thumb-picked bass line.
      const f = hz(chord[0]);
      this._tone(this.score, t, dt * 1.1, f * 0.994, f * 1.001, amp * 0.056, 0, 0.41, 'triangle', dt * 0.28);
      this._tone(this.score, t, dt, f * 2.02, f * 2.006, amp * 0.019, 0.21, 0.4, 'sine', dt * 0.21);
    }
    if (!tense && !landing && (b < 16 || b > 23)) {
      const phrase = b === 30 ? [[0,61,3.8],[5,64,2],[8,57,3]] : THEME[b >= 24 ? b - 24 : b % 16];
      if (!river || b % 16 < 8) for (const [pos, note, length] of phrase) {
        play(pos, note, length * 1.09, quiet ? 0.162 : 0.197, 0.34);
      }
    } else if (tense) {
      const level = hauling ? 0.131 : 0.169;
      for (const n of [0,3,6,9]) play(n, chord[n === 0 ? 1 : n === 9 ? 4 : 2], 1.9, level, 0.3);
      if (k === 3 || k === 7) play(10, chord[4], 1.4, level, 0.32);
    } else {
      // A wide, brushed strum. The notes deliberately do not start together.
      for (let n = 2; n <= 6; n++) play((n - 2) * 0.138, chord[n], 10.5, 0.087, 0.43);
      play(6, chord[5], 5.5, 0.16, 0.15);
    }
    if (!tense && !landing && !city) {
      if (b === 8 || b === 11 || b === 20 || b === 23) {
        this._slide(swing(4), chord[5] - 2, chord[5], dt * 0.91, amp * 0.069, 0.44);
      } else if (b === 17 || b === 19 || b === 21) {
        this._slide(swing(1), chord[6] + 2, chord[6], dt * 0.76, amp * 0.063, 0.27);
      }
      if (b % 4 === 3) {
        this._hiss(this.score, swing(11), 0.12, 810, 2020, amp * 0.04, -0.51, 2.45, 0.029);
      }
    }
    if (quiet || sparse) return;
    const full = tense || landing || b >= 16;
    if (full || (b >= 4 && !river)) {
      this._drum(t, (full ? 0.135 : 0.079) * amp);
      if (full || k % 2) this._drum(swing(6), 0.085 * amp, 97);
      if (full && k % 2) this._drum(swing(10), 0.069 * amp, 87);
      if (k !== 7) this._wood(this.score, swing(6), 0.047 * amp, 0.46, 183);
      for (const n of [0,2,4,6,8,10]) {
        const level = (n % 6 === 0 ? 0.053 : 0.031) * amp;
        this._hiss(this.score, swing(n), 0.14, 6400, 3800, level, -0.52, 1.05, 0.021);
      }
    }
  }

  _birds(t, night) {
    const side = this.random() * 1.8 - 0.9;
    if (night) {
      // Chirps in short trains, well away from the player.
      const f = 3360 + this.random() * 1140;
      for (let n = 0; n < 4; n++) {
        const a = t + n * 0.089;
        this._tone(this.ambience, a, 0.071, f, f * 0.972, 0.0057, side, 0.013);
        this._hiss(this.ambience, a, 0.082, f, f * 0.95, 0.031, side, 8, 0.013);
      }
    } else {
      const f = 1290 + this.random() * 1100;
      const count = this.random() > 0.6 ? 4 : 2;
      for (let n = 0; n < count; n++) {
        const a = t + n * 0.147;
        const b = f * (n === 1 ? 1.26 : 1);
        this._tone(this.ambience, a, 0.099, b * 0.84, b * 1.22, 0.011, side, 0.038);
        this._tone(this.ambience, a + 0.034, 0.114, b * 1.01, b * 0.66, 0.009, side, 0.02);
      }
    }
  }

  _gull(t) {
    const side = this.random() * 1.4 - 0.7;
    const f = 810 + this.random() * 123;
    for (let i = 0; i < 2; i++) {
      const a = t + i * 0.75;
      const b = f + i * 64;
      this._tone(this.ambience, a, 0.319, b * 0.67, b, 0.027, side, 0.18, 'triangle', 0.076);
      this._tone(this.ambience, a + 0.247, 0.39, b * 0.97, b * 0.66, 0.024, side + 0.072, 0.028, 'triangle', 0.087);
      this._hiss(this.ambience, a + 0.093, 0.48, b * 1.3, b * 1.8, 0.041, side, 3.4, 0.102);
    }
  }

  // Separate nearby impacts from the continuous, wide stereo rain bed.
  // Rain on glass or a roof sounds shorter and darker than on open water.
  _drops(t, {scene, rain, covered}) {
    if (rain < 0.008 || t < this.clocks.drop) return;
    this.clocks.drop = t + (0.36 + this.random() * 1.33) / (0.37 + rain * 7.3);
    const inside = scene === 'car' || covered;
    const side = (this.random() * 2 - 1) * (inside ? 0.68 : 0.97);
    const pitch = (inside ? 510 : 1470) * (0.74 + this.random() * 1.22);
    const level = Math.sqrt(rain) * (0.047 + this.random() * 0.083);
    const length = 0.044 + this.random() * 0.047;
    this._hiss(this.ambience, t, length, pitch * 2.8, pitch, level, side, 1, 0.001);
    if (inside) {
      this._tone(this.ambience, t, length * 1.83, pitch * 0.51, pitch * 0.29, level * 0.178, side, 0.001);
    } else if (scene === 'river' && this.random() > 0.49) {
      this._tone(this.ambience, t, length * 0.76, pitch * 0.52, pitch, level * 0.103, side, 0.002);
    }
  }

  _water(t, state) {
    const {scene, drive, storm, rain, wind, night, flow, waves, impact} = state;
    const river = scene === 'river';
    const due = (key, min, max) => {
      if (this.clocks[key] > t) return false;
      this.clocks[key] = t + min + this.random() * (max - min);
      return true;
    };
    if (scene === 'win') {
      if (due('surf', 3.7, 5.2)) {
        const side = this.random() > 0.5 ? 0.68 : -0.68;
        this._hiss(this.ambience, t, 3.9, 386, 1720, 0.19, side, 0.84, 1.29);
        this._hiss(this.ambience, t + 0.64, 3.8, 730, 2750, 0.12, -side, 0.93, 1.05);
      }
      if (due('gull', 8, 14)) this._gull(t + 1.64);
    }
    if (due('wash', river ? 0.56 - 0.31 * flow : 0.92, river ? 2.25 - 1.08 * flow : 2.49)) {
      const side = this.random() * 1.74 - 0.87;
      const p = river ? source(state, side, -1.87) : {level:1, side};
      const level = river ? 0.044 + flow * 0.139 + waves * 0.101 : 0.087;
      this._splash(t, (level + storm * 0.048) * p.level, p.side, this.ambience);
    }
    if (Math.max(storm, rain) < 0.28 && wind < 39 && scene !== 'fail' && scene !== 'win' && due('birds', night ? 1.5 : 6, night ? 4 : 14)) {
      this._birds(t + 0.35, night);
    }
    if (scene === 'camp' && due('fire', 0.09, 0.56)) {
      this._hiss(this.ambience, t, 0.092, 1900, 480, 0.072 + this.random() * 0.12, -0.58, 0.8, 0.001);
    }
    if (!river) return;
    if (impact > 0.11 && due('wave', 0.29, 0.49)) {
      const h = state.state?.hydro;
      const side = Math.sign(value(h?.rightWave) - value(h?.leftWave));
      const p = source(state, side * 0.54, -2.13);
      this._wood(this.ambience, t, 0.087 * impact * p.level, p.side, 81 + this.random() * 32);
      this._splash(t + 0.025, 0.47 * impact * p.level, p.side, this.ambience);
    }
    if (state.grounded && flow > 0.04 && due('gravel', 0.063, 0.243)) {
      const p = source(state, (this.random() - 0.5) * 0.62, -0.65);
      const k = p.level * state.shallow * Math.sqrt(flow);
      this._wood(this.ambience, t, 0.078 * k, p.side, 113 + 130 * this.random());
      this._hiss(this.ambience, t, 0.235, 891, 198, 0.21 * k, p.side);
    }
    if (drive === 'sail' || drive === 'reef' || state.covered) {
      if (wind > 0.9 && due('canvas', 0.51, Math.max(0.82, 2.4 - wind * 0.037))) {
        const boat = state.state, tension = clamp(Math.abs(boat?.reactions?.sail) / 160);
        const rig = source(state, Math.sin(value(boat?.boom)) * 0.64, -0.27, 1.68);
        const strength = (state.breeze + 0.14) * (drive === 'reef' ? 0.69 : 1) *
          rig.level * (state.covered ? 0.36 : 1 - 0.47 * tension);
        const side = rig.side + (this.random() - 0.5) * 0.28;
        this._hiss(this.ambience, t, 0.324, 500, 2170, 0.37 * strength, side, 1, 0.052);
        this._hiss(this.ambience, t + 0.113, 0.203, 265, 147, 0.58 * strength, side, 0.71);
        this._wood(this.ambience, t + 0.146, 0.045 * strength, side, 133);
      }
    }
    this._rowing(t, state, true);
    this._bailing(t, state, true);
  }

  _rowing(t, frame, audible) {
    const {paddleOn, motorOn, crew, people, effort, boat, dt, state} = frame;
    const cfg = state?.config;
    for (let i = 0; i < 3; i++) {
      const oar = this.blades[i], rower = crew?.[i], mesh = seats[i];
      const strength = clamp(crew ? rower?.stroke : effort);
      const seated = i < people && (!crew || !!rower);
      const active = seated && paddleOn && !(motorOn && i === 0) &&
        strength > 0.014 && !rower?.bailing;
      // Only extrapolate the cadence if a replay lacks the measured phase.
      const rate = i === 0 ? cfg?.rateA : i === 1 ? cfg?.rateB : cfg?.rateC;
      const cadence = Number.isFinite(rate) ? clamp(rate, 0, 110) / 60 : 0.62 + strength * 0.49;
      oar.phase = active ? value(rower?.phase, (oar.phase + dt * cadence) % 1) : 0;
      // The tip plane in crew.js includes the actual reach, heel, pitch,
      // draft and the wave under this side. Never sound a stroke in air.
      const depth = active ? clamp(value(boat?.paddleDepths?.[mesh],
        0.24 * Math.sin(TAU * oar.phase)), 0, 0.75) : 0;
      const wet = depth > (oar.wet ? 0.003 : 0.012);
      if (audible && seated && (wet || oar.wet)) {
        const tip = boat?.paddleTips?.[mesh];
        const port = i === 0 || (i === 1 && people === 3);
        const {side, level} = source(frame, tip?.x ?? (port ? -1 : 1), tip?.z ?? stations[i], tip?.y);
        const nominal = value(i === 0 ? cfg?.forceA : i === 1 ? cfg?.forceB : cfg?.forceC, 85);
        const pull = Math.abs(value(rower?.pull, nominal * strength * Math.max(0, Math.sin(TAU * oar.phase))));
        const force = Math.sqrt(clamp(pull / 85, 0, 2.8));
        const speed = clamp((depth - oar.depth) / Math.max(dt, 0.012) / 1.32);
        const id = 'blade' + i;
        if (wet && !oar.wet && t >= oar.next) {
          const splash = 0.047 + 0.112 * speed + 0.093 * force + 0.037 * strength;
          this._splash(t, splash * level, side, this.ambience);
          oar.next = t + 0.126;
        }
        // Keep the wash in the pull proportional to the instantaneous
        // newtons. A trailing blade in the water can be almost silent.
        if (wet && (t >= oar.mix || !oar.wet)) {
          if (!this.loops[id]) this._loop(id, this.liquid, 'lowpass', 1600, 0.79, 0.01, 0.72 + i * 0.037);
          const power = clamp(depth / 0.151) * (0.036 + 0.208 * force);
          this._layer(t, id, power * level, 1180 + 1570 * force, 0.032, side);
          oar.mix = t + 0.042;
          oar.load = Math.max(oar.load, power);
          oar.pan = side;
        }
        if (!wet) {
          if (this.loops[id]) this._layer(t, id, 0, null, 0.026);
          const amount = (0.025 + 0.48 * oar.load) * level;
          this._bubbles(this.ambience, t, 0.3, 0.94 + i * 0.041, amount, oar.pan);
          this._hiss(this.ambience, t + 0.042, 0.215, 984, 2890, 0.5 * amount, oar.pan, 0.89, 0.037);
          oar.load = 0;
        }
      } else if (this.loops['blade' + i]?.val && !wet) {
        this._layer(t, 'blade' + i, 0, null, 0.025);
      }
      if (!seated) oar.load = oar.next = oar.mix = 0;
      oar.depth = depth;
      oar.wet = wet;
    }
  }

  _bailing(t, frame, audible) {
    const {state, crew, people} = frame;
    if (!state) return;
    const size = value(state.config?.bailSize, 4);
    // The animation lasts 0.86 simulation seconds. Follow its progress
    // directly so accelerated time and independent buckets stay in sync.
    for (let i = 0; i < 3; i++) {
      const pail = this.blades[i];
      if (i >= people || crew && !crew[i]) {
        pail.remaining = 0;
        continue;
      }
      const fallback = !crew && i === people - 1 ? state.bailing : 0;
      const remaining = clamp(crew?.[i]?.bailing ?? fallback, 0, 0.86);
      const previous = pail.remaining;
      pail.remaining = remaining;
      if (!remaining && !previous) continue;
      const start = remaining > 0 && (!previous || remaining > previous + 0.24);
      if (start) {
        const amount = Math.max(0, frame.previousLitres - frame.litres);
        pail.stage = 0;
        pail.volume = Math.sqrt(clamp(Math.min(amount || size, size) / 4, 0.008, 2.75));
      }
      if (!audible) {
        pail.stage = remaining <= 0.274 ? 2 : remaining <= 0.493 ? 1 : 0;
        continue;
      }
      const sign = i === 0 ? -1 : 1;
      const z = stations[i] - (i === 0 ? 0.19 : 0.384);
      const cfg = state.config;
      const trim = sign * value(i === 0 ? cfg?.trimA : i === 1 ? cfg?.trimB : cfg?.trimC);
      const rim = 0.752 + Math.min(0, trim) * 0.54;
      if (start) {
        const p = source(frame, sign * (0.355 + trim * 0.48), z, 0.15);
        this._wood(this.ambience, t, 0.065 * p.level, p.side, 157);
        this._bubbles(this.ambience, t, 0.246, 0.63, 0.21 * pail.volume * p.level, p.side);
        this._hiss(this.ambience, t, 0.244, 238, 1410, 0.27 * pail.volume * p.level, p.side, 0.78, 0.053);
      }
      // The bucket tips at f=0.423. The first droplets strike the river
      // at f≈0.7 (crew.js). The stern pours to port, the others to starboard.
      if (pail.stage < 1 && remaining <= 0.493) {
        pail.stage = 1;
        const p = source(frame, sign * (rim + 0.08), z + 0.097, 0.56);
        this._hiss(this.ambience, t, 0.309, 1440, 492, 0.33 * pail.volume * p.level, p.side, 0.79, 0.054);
      }
      if (pail.stage < 2 && remaining <= 0.274) {
        pail.stage = 2;
        const p = source(frame, sign * (rim + 0.54), z + 0.097);
        this._splash(t, 0.48 * pail.volume * p.level, p.side, this.ambience);
      }
    }
  }

  _city(t, state) {
    const {scene, speed, dt, night, storm} = state;
    if (scene === 'walk' && speed > 0.18) {
      // Stride length grows into a run, rather than replaying a fixed footstep.
      this.foot += speed * dt / (0.54 + 0.19 * speed);
      if (this.foot >= 1) {
        this.foot %= 1;
        this.rightFoot = !this.rightFoot;
        const side = this.rightFoot ? 0.24 : -0.24;
        const strength = (0.74 + this.random() * 0.24) * (0.52 + speed * 0.096);
        const pitch = 119 + this.random() * 36;
        this._tone(this.ambience, t, 0.203, pitch, 52, 0.176 * strength, side, 0.009);
        this._hiss(this.ambience, t, 0.221, 370, 86, 0.57 * strength, side, 0.86);
        this._hiss(this.ambience, t + 0.03, 0.171, 2350, 960, 0.184 * strength, side, 1, 0.012);
        this._hiss(this.ambience, t + 0.104, 0.124, 1010, 329, 0.157 * strength, side, 0.72, 0.022);
      }
    } else this.foot = 0.74;
    if (scene !== 'car' && Math.max(storm, state.rain) < 0.28 && state.wind < 39 && (this.clocks.birds || 0) <= t) {
      this.clocks.birds = t + (night ? 2 : 5) + this.random() * (night ? 3 : 8);
      this._birds(t + 0.25, night);
    }
    if ((this.clocks.traffic || 0) < t) {
      this.clocks.traffic = t + 4.5 + this.random() * 9;
      const side = this.random() > 0.5 ? 0.75 : -0.75;
      const level = scene === 'walk' ? 1 : 0.42;
      this._hiss(this.ambience, t, 3.64, 385, 760, 0.09 * level, side, 1, 1.4);
      this._hiss(this.ambience, t + 1.31, 3.46, 729, 248, 0.08 * level, -side, 1.22, 0.6);
      this._tone(this.ambience, t + 0.48, 3.8, 151, 110, 0.014 * level, side, 1.24, 'triangle', 0.26);
    }
  }

  _car(t, speed, throttle, layer) {
    if (!this.loops.car) this._loop('car', engine(this.ctx, true), 'lowpass', 990, 0.69, 0.09, 0.27);
    // Effective engine rpm per m/s for a five-speed family estate. Hysteresis,
    // a short lift and a lockout avoid hunting around the shift points.
    const ratios = [425, 251, 167, 127, 98];
    if (this.lastDrive !== 'car') {
      this.gear = 0;
      while (this.gear < 4 && speed * ratios[this.gear] > 3580) this.gear++;
      this.shift = 0;
      this._tone(this.ambience, t, 0.38, 113, 56, 0.104, 0.04);
      this._wood(this.ambience, t, 0.084, -0.1, 127);
    }
    let rpm = speed * ratios[this.gear];
    if (this.shift <= t) {
      const was = this.gear;
      if (rpm > 2750 + throttle * 2170 && this.gear < 4) this.gear++;
      else if (rpm < 1190 + throttle * 611 && this.gear > 0) this.gear--;
      if (was !== this.gear) {
        this.shift = t + 0.41;
        rpm = speed * ratios[this.gear];
        this._wood(this.ambience, t + 0.086, 0.042, 0.16, 94);
      }
    }
    const shifting = this.shift - t > 0.24;
    const load = shifting ? 0.23 : throttle;
    const crank = Math.max(827 + 680 * load, rpm) * (1 + 0.008 * Math.sin(t * 3.61) + 0.003 * Math.sin(t * 11.6));
    this.loops.car.rate.setTargetAtTime(clamp(crank / 3000, 0.24, 2.03), t, shifting ? 0.087 : 0.103);
    layer('car', 0.079 + load * 0.067 + Math.min(crank / 146000, 0.042), 580 + crank * 0.138 + load * 825, 0.078);
  }

  _outboard(t, s, active) {
    if (!active) {
      if (this.loops.motor) this._layer(t, 'motor', 0, null, 0.075);
      this._layer(t, 'prop', 0, null, 0.11);
      return;
    }
    const boat = s.state, p = source(s, 0.106, 2.46, 0.14);
    if (!this.loops.motor) this._loop('motor', engine(this.ctx, false), 'lowpass', 1450, 0.7, -0.1, 0.45);
    const motor = this.loops.motor;
    if (this.lastDrive !== 'motor') {
      this._wood(this.ambience, t, 0.11 * p.level, p.side, 119);
      this._hiss(this.ambience, t, 0.39, 670, 230, 0.39 * p.level, p.side);
      motor.rate.setValueAtTime(0.35, t);
    }
    // Estimate greater load while starting from rest. As the hull picks
    // up speed at the same throttle, the propeller gradually unloads.
    // Motor thrust is separate from the sail and paddles.
    const gas = boat?.lock?.active ? 0 : s.throttle;
    const thrust = gas ? value(boat?.reactions?.motorN, gas * value(boat?.config?.motorThrust, 400)) : 0;
    const direction = Math.sign(value(boat?.throttle, thrust));
    const advance = direction * value(boat?.ship?.u, s.speed);
    const slip = clamp(1 - advance / (0.65 + 4.7 * Math.sqrt(gas)), 0, 1.35);
    const load = clamp(Math.sqrt(Math.abs(thrust) / 400) * (0.24 + 0.76 * slip), 0, 1.45);
    // The sample has 64 combustion pulses per second at unity playback.
    const rev = 0.3 + 1.12 * gas ** 0.81 * (1 - 0.118 * load);
    const ripple = 0.01 * Math.sin(4.6*t) + 0.014 * Math.sin(1.91*t);
    const rate = rev * (1 + ripple * (1 - 0.58 * gas));
    motor.rate.setTargetAtTime(rate, t, gas > (motor.gas || 0) ? 0.21 : 0.134);
    motor.gas = gas;
    this._layer(t, 'motor', (0.071 + rev * 0.041 + load * 0.029) * p.level,
      819 + rev * 825 + 295 * load, 0.093, p.side);
    this._layer(t, 'prop', (0.009 + gas * 0.115 + load * 0.092) * p.level,
      276 + rev * 234 + load * 178, 0.113, p.side);
  }

  _mix(t, s) {
    // Smooth sustained layers at 20 Hz. Transients follow blade and water
    // contact on the render frame even between these updates.
    const {scene, storm, rain, breeze, speed, effort, hull, waves} = s;
    const river = scene === 'river', menu = scene === 'menu', car = scene === 'car';
    const fly = scene === 'fly', city = car || fly || scene === 'walk';
    const v = river ? s.flow : (car || fly) ? speed / 31 : 0;
    const u = river ? breeze : fly ? 0.17 + v * 0.41 + 0.42 * breeze :
      car ? 0.085 + 0.14 * breeze + 0.19 * v : 0.085 + 0.48 * breeze;
    const ambient = scene === 'pause' ? 0.11 : scene === 'fail' ? 0.27 : 1;
    this.ambience.gain.setTargetAtTime(ambient, t, 0.08);
    this.score.gain.setTargetAtTime(scene === 'pause' ? 0.26 : scene === 'fail' ? 0.09 : 1, t, 0.1);
    const gust = 0.8 + 0.13 * Math.sin(t * 0.72) + 0.12 * Math.sin(t * 1.87 + 1.3);
    const swell = 0.87 + 0.17 * Math.sin(t * 1.4) + 0.09 * Math.sin(t * 2.19);
    const flow = city ? 0.064 + v * (car ? 0.134 : 0.046) :
      (river ? 0.044 + 0.057 * waves : menu ? 0.067 : 0.066) + v * 0.129 + storm * 0.051;
    const layer = (id, amount, frequency, smoothing, side) => this._layer(t, id, amount, frequency, smoothing, side);
    layer('left', flow * swell, (city ? 164 : 315) + 128 * swell + 132 * v);
    layer('right', flow * (1.7 - 0.87 * swell), (city ? 406 : 665) - 154 * swell + 171 * v);
    layer('foam', ((city ? 0.006 : 0.009) + v * (car ? 0.055 : 0.047)) * swell, 2240 + v * 570);
    const from = s.windPan;
    layer('wind', (0.056 + u * 0.263 + storm * 0.17) * gust, 141 + gust * 126 + u * 95, 0.17, -0.23 + from * 0.43);
    layer('gust', (0.011 + u * 0.057 + storm * 0.056) * gust, 527 + gust * 557, 0.17, 0.34 + from * 0.51);
    const wet = rain ** 0.82 * (car ? 0.047 : 0.065);
    layer('rainL', wet * (0.89 + 0.13 * gust), (car ? 1180 : s.covered ? 2670 : 4170) + 580 * rain);
    layer('rainR', wet * (1.11 - 0.15 * gust), (car ? 1840 : s.covered ? 3330 : 5330) + 480 * rain);
    const wash = city ? 0 : (0.028 + v * (0.093 + 0.029 * s.shallow) + rain * 0.043 + storm * 0.022 + waves * 0.026);
    layer('rippleL', wash * swell, 2260 + 998 * v);
    layer('rippleR', wash * (1.7 - 0.82 * swell), 3240 + 991 * v);
    if (river) {
      const h = s.state?.hydro;
      const stream = Math.sqrt(clamp(value(h?.inflow) / 23));
      const slosh = clamp(s.litres / 25) * clamp(Math.abs(value(h?.slopeRate)) * 0.51);
      if (stream > 0 || this.loops.intake) {
        if (!this.loops.intake) this._loop('intake', this.liquid, 'lowpass', 1990, 0.68, 0.11, 0.84);
        const p = source(s, 0.73 * Math.sign(value(h?.impact)), -0.46);
        layer('intake', 0.205 * stream * p.level, 1250 + 1400 * stream, 0.055, p.side);
      }
      if (slosh > 0 || this.loops.bilge) {
        if (!this.loops.bilge) this._loop('bilge', this.liquid, 'lowpass', 915, 0.91, -0.1, 0.405);
        const p = source(s, value(h?.slosh), 0.26);
        layer('bilge', 0.167 * slosh * p.level, 619 + 402 * slosh, 0.087, p.side);
      }
    } else {
      for (const id of ['intake', 'bilge', 'blade0', 'blade1', 'blade2']) {
        if (this.loops[id]?.val) layer(id, 0, null, 0.046);
      }
    }
    if (car) this._car(t, speed, effort, layer);
    else if (this.loops.car) layer('car', 0);
    const motor = river && s.motorOn;
    this._outboard(t, s, motor);
    if (scene !== 'pause') this.lastDrive = motor ? 'motor' : car ? 'car' : '';
    if (river && hull < 25 && this.clocks.leak < t) {
      this._wood(this.ambience, t, 0.081, -0.49, 94);
      this._wood(this.ambience, t + 0.163, 0.045, -0.41, 79);
      this.clocks.leak = t + 2.6;
    }
  }

  update({scene = 'menu', dt = 0, speed = 0, drive = 'paddle', wind = 0,
          storm = 0, rain, night = false, effort = 0, hull = 100,
          motorOn, paddleOn, throttle, crew, people, state, boat, camera} = {}) {
    const s = this.frame;
    s.state = state; s.boat = boat; s.camera = camera;
    s.scene = scene; s.drive = drive; s.night = !!night;
    s.dt = clamp(dt, 0, 0.25); s.speed = clamp(Math.abs(speed), 0, scene === 'walk' ? 7 : scene === 'river' ? 18 : 31);
    const river = scene === 'river', h = state?.hydro, forces = state?.reactions;
    // Speed relative to water (m/s) suppresses a fictitious wake while
    // drifting with the current. Apparent wind includes the boat motion.
    const relative = Math.hypot(value(state?.ship?.u, s.speed), value(state?.ship?.s));
    s.flow = river ? clamp(Math.log1p(relative) / Math.log(7)) : 0;
    s.waves = river ? clamp(value(state?.wave) * 1.24 + Math.abs(value(h?.heaveRate)) * 0.31) : 0;
    s.impact = river ? clamp(value(forces?.impact) / 1.49) : 0;
    const clearance = value(state?.depth, 10) - value(h?.groundDraft, value(state?.draft, 0.15));
    s.shallow = river ? clamp(1 - clearance / 0.16) : 0;
    s.grounded = river && clearance <= 0;
    s.previousLitres = value(s.litres);
    s.litres = river ? clamp(state?.litres, 0, 1500) : 0;
    s.covered = river && (drive === 'roof' || !!state?.config?.canopy && drive !== 'sail' && drive !== 'reef');
    s.wind = clamp(river ? value(forces?.apparent, Math.abs(wind)) : Math.abs(wind), 0, 171);
    const angle = value(forces?.apparentSide, value(forces?.rel)) * Math.PI / 180;
    const m = boat?.root?.matrixWorld?.elements, c = camera?.matrixWorld?.elements;
    const across = Math.sin(angle), fore = -Math.cos(angle);
    s.windPan = !river ? 0 : m && c ?
      (m[0]*across + m[8]*fore)*c[0] + (m[1]*across + m[9]*fore)*c[1] + (m[2]*across + m[10]*fore)*c[2] : across;
    s.breeze = Math.min(1, s.wind / 32) + 0.22 * Math.log1p(Math.max(0, s.wind - 32) / 23);
    s.storm = clamp(storm); s.rain = clamp(rain ?? storm);
    s.effort = clamp(effort); s.hull = clamp(hull, 0, 100);
    s.motorOn = motorOn ?? drive === 'motor';
    s.paddleOn = paddleOn ?? drive === 'paddle';
    s.throttle = throttle == null ? clamp(s.speed / 24 + s.effort * 0.36) : clamp(Math.abs(throttle));
    s.crew = Array.isArray(crew) ? crew : null;
    s.people = Math.floor(clamp(people ?? state?.config?.people ?? s.crew?.length ?? 3, 0, 3));
    if (!this.ctx || this.hidden || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    if (scene !== this.lastScene) {
      if (scene !== 'river' && scene !== 'pause') {
        this.blades = [oarState(), oarState(), oarState()];
      }
      if (scene === 'win' || scene === 'menu' && this.lastScene !== 'pause') {
        this.bar = 0;
        this.nextBar = t + (scene === 'win' ? 1.8 : 0.08);
      }
      this.nextMix = 0;
      if (scene === 'fail' || scene === 'win' || scene === 'menu') this.notes = this.notes.filter(n => n.bus !== this.score);
      this.clocks.leak = t + 1.2;
      this.lastScene = scene;
    }
    if (this.opts.muted || !this.opts.volume) {
      // Continue the rowing phase even with the sound off.
      if (river) {
        this._rowing(t, s, false);
        this._bailing(t, s, false);
      }
      return;
    }
    this._flush(t);
    if (t >= this.nextMix) {
      this._mix(t, s);
      this.nextMix = t + 0.05;
    }
    if (scene !== 'pause') this._drops(t, s);
    if (scene === 'car' || scene === 'walk' || scene === 'fly') this._city(t, s);
    else if (scene !== 'pause') this._water(t, s);
    if (this.opts.music && scene !== 'pause' && t + 0.17 >= this.nextBar) {
      this._measure(Math.max(t + 0.03, this.nextBar), scene, s.storm, s.hull < 23, s.night);
    }
  }

  fx(type, side = 0, detail) {
    if (!this.ctx || this.hidden || this.opts.muted || !this.opts.volume) return;
    // The animation carries a separate timer for each bucket. The event
    // is still used for callers without simulation state.
    if (type === 'bail' && this.frame.state) return;
    const t = this.ctx.currentTime + 0.003, bus = this.cues, p = clamp(side, -1, 1);
    if (t < this.cueTimes[type]) return;
    this.cueTimes[type] = t + (INTERVAL[type] || 0.035);
    // Briefly clear space for game feedback even at full throttle.
    if (FOCUS[type]) {
      const g = this.focus.gain;
      const now = g.value;
      g.cancelScheduledValues(t);
      g.setValueAtTime(now, t);
      g.linearRampToValueAtTime(0.65, t + 0.031);
      g.setTargetAtTime(1, t + FOCUS[type] * 0.47, 0.115);
    }
    switch (type) {
      case 'click':
        this._wood(bus, t, 0.078, p, 426);
        break;
      case 'mode':
        this._wood(bus, t, 0.091, p, 272);
        this._wood(bus, t + 0.068, 0.104, p, 359);
        this._hiss(bus, t, 0.19, 597, 1560, 0.18, p, 1.1, 0.04);
        break;
      case 'start':
        this._hiss(bus, t, 0.75, 120, 1320, 0.73, p, 0.98, 0.184);
        this._tone(bus, t + 0.15, 0.8, 118, 49, 0.204, p, 0.019);
        this._splash(t + 0.18, 0.49, 0.64);
        this._splash(t + 0.27, 0.41, -0.73);
        break;
      case 'gate': {
        this.gateStep = t - this.lastGate < 11 ? (this.gateStep + 1) % 6 : 0;
        this.lastGate = t;
        const note = [62,65,67,69,72,74][this.gateStep];
        this._wood(bus, t, 0.082, p, 471);
        this._bell(t + 0.014, note, 0.103, p);
        this._bell(t + 0.116, note + 12, 0.066, p * 0.65);
        break;
      }
      case 'miss':
        this.gateStep = 0; this.lastGate = -10;
        this._wood(bus, t, 0.11, p, 172);
        this._hiss(bus, t, 0.255, 978, 181, 0.28, p);
        break;
      case 'pickup':
        this._wood(bus, t, 0.076, p, 531);
        this._bell(t + 0.041, 69, 0.084, p);
        this._bell(t + 0.138, 76, 0.067, p * 0.6);
        break;
      case 'crash':
      case 'scrape': {
        if (t - this.lastHit < 0.19) return;
        this.lastHit = t;
        const frame = this.frame, s = frame.state;
        const river = frame.scene === 'river', car = frame.scene === 'car';
        const gravel = type === 'scrape' || detail === 'Plytčina' || detail === 'Dno';
        const bank = detail === 'Breh';
        const speed = Math.max(value(frame.speed), Math.abs(value(s?.speed)));
        const mass = river ? value(s?.hydro?.mass, 310) : 310;
        const k = frame.scene === 'menu' ? 1 :
          clamp(0.13 + Math.sqrt(Math.max(0, mass) / 310) * speed / (car ? 11 : 4.1), 0.13, 1.13);
        const point = river ? source(frame, Math.tanh(value(s?.ship?.s)) * 0.65,
          value(s?.ship?.u) < 0 ? 1.96 : -2.13) : {side:0, level:1};
        const direction = p || point.side, amount = k * point.level;
        if (gravel) {
          this._hiss(bus, t, 0.58, 580, 188, 0.71 * amount, direction, 0.7);
          this._hiss(bus, t + 0.061, 0.43, 2820, 620, 0.37 * amount, direction, 1.6);
          for (let i = 0; i < 5; i++) this._wood(bus, t + i * 0.063 + this.random() * 0.038,
            (0.081 + this.random() * 0.052) * amount, direction, 112 + this.random() * 131);
        } else {
          this._tone(bus, t, 0.54, bank ? 106 : 158, 44, 0.31 * amount, direction, 0.003);
          this._hiss(bus, t, bank ? 0.53 : 0.32, bank ? 728 : 1860, 96,
            (bank ? 0.58 : 0.78) * amount, direction, 0.55, 0.002);
          this._wood(bus, t + 0.033, 0.206 * amount, direction, bank ? 121 : 225);
          if (!bank) {
            this._tone(bus, t + 0.014, 0.28, 297, 189, 0.085 * amount, direction, 0.005);
            this._wood(bus, t + 0.104, 0.136 * amount, direction, 174);
          }
        }
        if (river) this._splash(t + 0.049, amount * (gravel ? 0.36 : bank ? 0.85 : 0.64), direction);
        break;
      }
      case 'bail':
        this._wood(bus, t, 0.097, -0.13, 118);
        this._hiss(bus, t, 0.39, 258, 1670, 0.53, -0.15, 0.78, 0.117);
        this._splash(t + 0.57, 0.54, p || 0.83);
        break;
      case 'splash': {
        const s = this.frame.state, h = s?.hydro;
        if (s && detail === 'Voda cez bok') {
          const point = source(this.frame, Math.sign(value(h?.impact, s.roll)) * 0.73, -0.51);
          const level = Math.sqrt(clamp(value(h?.inflow) / 19));
          this._splash(t, point.level * (0.105 + 0.49 * level), p || point.side);
        } else this._splash(t, 0.62, p);
        break;
      }
      case 'rescue':
        this._splash(t, 0.56, p);
        for (const [i,n] of [62,69,74].entries()) this._bell(t + i * 0.165, n, 0.093, p * (1 - 0.4 * i));
        break;
      case 'carhorn':
        for (const f of [405, 508]) {
          this._tone(bus, t, 0.46, f, f * 0.98, 0.106, p, 0.013, 'sawtooth', 0.23);
          this._tone(bus, t, 0.46, f * 1.004, f * 0.985, 0.062, p, 0.016, 'sine', 0.24);
          this._tone(bus, t + 0.153, 0.51, f, f * 0.97, 0.021, -p, 0.058, 'triangle', 0.21);
        }
        this._wood(bus, t, 0.053, 0, 281);
        break;
      case 'horn':
        for (const [f,a] of [[121,0.12],[152.1,0.076],[181.1,0.04],[241.4,0.027],[365,0.014]]) {
          this._tone(bus, t, 1.92, f * 1.009, f * 0.978, a, p, 0.17, 'triangle', 0.81);
          this._tone(bus, t + 0.46, 1.93, f, f * 0.984, a * 0.27, -p, 0.22, 'sine', 0.36);
        }
        this._hiss(bus, t, 1.31, 431, 271, 0.172, p, 2, 0.172);
        break;
      case 'thunder':
        this._hiss(bus, t, 0.73, 2310, 73, 0.59, p, 0.51, 0.012);
        this._hiss(bus, t + 0.075, 2.8, 233, 47, 1.52, p * 0.48, 0.87, 0.052);
        this._hiss(bus, t + 0.34, 3.28, 142, 60, 1.31, -p || -0.43, 0.57, 0.268);
        this._hiss(bus, t + 0.96, 3.97, 119, 43, 1.17, 0.48, 0.83, 0.26);
        break;
      case 'arrival':
        for (const [i,n] of [50,57,62,65,69].entries()) this._pluck(t + [0,0.07,0.14,0.34,0.52][i], n,
          1.82, 0.182, -0.36 + i * 0.17, bus);
        this._bell(t + 0.54, 74, 0.086);
        break;
      case 'upgrade':
        this._wood(bus, t, 0.12, -0.23, 167);
        this._wood(bus, t + 0.086, 0.102, 0.31, 371);
        this._bell(t + 0.17, 74, 0.089, 0.3);
        break;
      case 'fish':
        for (let n = 0; n < 8; n++) this._wood(bus, t + n * 0.034, 0.05, p, 540 + n * 51);
        this._splash(t + 0.17, 0.6, p);
        break;
      case 'good':
        this._wood(bus, t, 0.09, p, 350);
        this._bell(t + 0.039, 74, 0.074, p);
        break;
      case 'bad':
        this._wood(bus, t, 0.122, p, 213);
        this._wood(bus, t + 0.13, 0.106, p, 149);
        break;
      case 'fail':
        this._tone(bus, t, 1.48, 104, 35, 0.226, p, 0.018);
        this._hiss(bus, t + 0.046, 1.39, 305, 69, 0.74, p);
        for (const [i,n] of [53,52,50,38].entries()) this._pluck(t + 0.21 + i * 0.311, n, 2.59, 0.21, 0.15, bus);
        break;
      case 'win':
        this._tone(bus, t, 1.13, 101, 43, 0.211, p, 0.012);
        for (const [i,n] of [38,45,50,54,57,62,69,74].entries()) {
          this._pluck(t + [0,0.054,0.109,0.21,0.35,0.49,0.8,1.1][i], n, 2.37, 0.193, i * 0.13 - 0.42, bus);
        }
        this._bell(t + 1.08, 74, 0.081);
        break;
    }
  }
}
