import test from 'node:test';
import assert from 'node:assert/strict';
import plan from '../../../model/cln-data.json' with {type:'json'};
import {stages, stops, total, clamp} from '../src/route.js';
import {
  freshRun, validRun, mileage, makeCourse, voyageStep, restartLeg, drive, bail,
  windAt, targetAt, position, breadth, sailOn, heel, shorten, drop, full, reef, flooded,
  activityStep, sweetSpot, tryActivity, fishGame, shop, buy, rest, depart
} from '../src/voyage.js';

const dt = 1 / 60;
const item = id => shop.find(o => o.id === id);
function resume(run) {
  const saved = JSON.parse(JSON.stringify(run));
  assert.ok(validRun(saved), 'the saved game must load in phase ' + run.phase);
  assert.equal(mileage(saved), mileage(run));
  return saved;
}

// Keyboard-only pilot. Five decisions per second, with no direct changes to
// position, speed, inventory, weather or progress. Aim between the last gate
// and the next one and turn a little early to account for lateral inertia.
function keys(run, course) {
  const {leg, stage} = run, {s, gates, objects} = course;
  const wind = windAt(s, leg.d, leg.time);
  let mode = 'paddle';
  if (s.goal === 'sail' && wind.speed <= drop) mode = wind.speed >= shorten ? 'reef' : 'sail';
  if ((s.goal === 'time' || stage === 3 || stage === 10) && run.fuel > 2) mode = 'motor';
  if (run.mode !== mode) drive(run, mode);
  if (run.water > 3 && bail(run)) assert.equal(bail(run), false, 'bucket cooldown');

  const prev = gates.findLast(g => g.d <= leg.d) ?? {d:0, x:0};
  const next = gates.find(g => g.d > leg.d) ?? course.final;
  const look = clamp(leg.speed * 0.79 + 2, 6, 15);
  const fraction = clamp((leg.d + look - prev.d) / (next.d - prev.d));
  let aim = prev.x + fraction * (next.x - prev.x);
  const target = targetAt(course, run);
  if (target?.type === 'rescue' && target.d - leg.d < 22) aim = position(target, leg.time).x;
  const error = aim - leg.x - 0.27 * leg.vx;
  const steer = Math.abs(error) > 0.48 ? Math.sign(error) : 0;
  const wave = objects.find(o => o.type === 'wave' && !leg.done[o.id] && o.d - leg.d < 13);
  const lean = wave ? -wave.side : sailOn(mode) && Math.abs(leg.roll) > 7 ? -Math.sign(leg.roll) : 0;
  const brake = !!wave && wave.d - leg.d < 8;
  return {steer, lean, brake, boost: !brake};
}

// A press is allowed every tenth of a second. Only the visible marker and
// the limits of the timing window determine whether to press.
function playActivity(run, wantHit = true) {
  for (let frame = 0; run.activity && frame < 60 * 30; frame++) {
    activityStep(run, dt);
    if (frame % 6) continue;
    const a = run.activity, {left,right} = sweetSpot(a);
    const press = wantHit ? a.slide >= left + 0.035 && a.slide <= right - 0.035 :
      a.slide < left - 0.03 || a.slide > right + 0.03;
    if (press && !a.cool) {
      assert.equal(tryActivity(run), wantHit);
      assert.equal(tryActivity(run), undefined, 'a repeated press is ignored');
    }
  }
  assert.equal(run.activity, null, 'the activity must finish');
}

function provision(run) {
  // Buy supplies when needed, then save up for one upgrade at a time.
  const shopping = [];
  if (run.hull < 68) shopping.push('repair');
  if (run.fuel < 55) shopping.push('fuel');
  if (run.energy < 60) shopping.push('meal');
  const upgrade = ['armor','paddle','prop','rope','pump'].find(id => !run.upgrades.includes(id));
  if (upgrade) shopping.push(upgrade);
  let spent = 0;
  for (const id of shopping) {
    const offer = item(id), before = run.cash;
    assert.equal(buy(run, offer), before >= offer.price, 'affordability of ' + id);
    if (before >= offer.price) {
      spent += offer.price;
      assert.equal(run.cash, before - offer.price);
      if (!offer.stat) assert.equal(buy(run, offer), false, 'no duplicate upgrade');
    } else assert.equal(run.cash, before);
  }
  return spent;
}

for (const [mode, seed] of [['expedition', 759220], ['lock', 106]]) {
  test(mode + ' • a full voyage from Šaľa to the sea using the controls', t => {
    let run = freshRun(mode, 0, seed);
    const openingCash = run.cash, drives = new Set(), events = new Map();
    const emit = type => events.set(type, (events.get(type) ?? 0) + 1);
    let spent = 0, carries = 0, bails = 0, gateCount = 0;
    for (const s of stages) {
      assert.equal(run.stage, s.i);
      assert.equal(run.phase, 'river');
      assert.equal(mileage(run), s.start);
      assert.equal(run.leg.d, 0);
      assert.equal(buy(run, item('fuel')), false);
      let course = makeCourse(run), input = {}, restored = false;
      gateCount += course.gates.length;
      for (let frame = 0; run.phase === 'river' && frame < 60 * 240; frame++) {
        if (frame % 12 === 0) {
          input = keys(run, course);
          if (run.leg.draining > 0) bails++;
          drives.add(run.mode);
        }
        const previous = run.leg.d;
        voyageStep(run, course, input, dt, emit);
        const delta = run.leg.d - previous;
        if (!(delta >= 0 && delta < 1)) assert.fail('invalid progress on ' + s.name);
        if (!restored && run.leg.d >= s.len / 2) {
          run = resume(run);
          const regenerated = makeCourse(run);
          assert.deepEqual(regenerated.objects, course.objects, 'reload preserves the course');
          course = regenerated;
          restored = true;
        }
      }
      assert.ok(restored, 'failed before halfway on ' + s.name + ' ' + run.loss);
      assert.equal(run.phase, s.i === stages.length - 1 ? 'win' : s.carry ? 'carry' : 'camp', s.name);
      assert.equal(mileage(run), s.end);
      assert.equal(run.summary.length, s.i + 1);
      assert.equal(run.leg.gates + run.leg.missed, course.gates.length);
      assert.ok(run.hull > 0 && run.hull <= 100 && run.water < 100);
      assert.ok(run.fuel >= 0 && run.fuel <= 100 && run.energy >= 0 && run.energy <= 100);
      if (run.phase === 'win') break;
      if (s.carry) {
        assert.equal(depart(run), false);
        run = resume(run);
        playActivity(run);
        assert.equal(run.camp.carry, 'done');
        carries++;
      }
      assert.equal(run.phase, 'camp');
      if (s.i % 2 === 0) {
        run.activity = fishGame(run.stage); // same action as the camp's fishing button
        assert.equal(depart(run), false);
        assert.equal(buy(run, item('fuel')), false);
        run = resume(run);
        playActivity(run);
        assert.equal(run.camp.fish, 'caught');
      }
      rest(run);
      assert.equal(run.water, 0);
      const rested = JSON.stringify(run);
      rest(run);
      assert.equal(JSON.stringify(run), rested, 'rest is limited to once per camp');
      spent += provision(run);
      run = resume(run);
      assert.equal(depart(run), true);
    }
    const stars = run.summary.reduce((sum, s) => sum + s.stars, 0);
    assert.deepEqual(drives, new Set(['paddle','motor','sail','reef']));
    assert.equal(run.phase, 'win');
    assert.equal(mileage(run), total);
    assert.equal(carries, 3);
    assert.ok(bails > 0 && run.fish > 0 && run.upgrades.length >= 3);
    assert.equal(run.rescues, stages.filter(s => s.goal === 'rescue').length);
    assert.equal(run.totalGates + run.misses, gateCount);
    assert.ok(run.totalGates >= 0.7 * gateCount);
    assert.equal(events.get('win'), 1);
    assert.equal(events.get('arrival'), stages.length - 1);
    assert.equal(events.get('gate'), run.totalGates);
    assert.equal(run.score, run.summary.reduce((sum, s) => sum + s.score, 0));
    assert.equal(run.cash + spent, openingCash + run.summary.reduce((sum, s) => sum + s.cash, 0));
    assert.equal(run.retries, 0);
    assert.equal(depart(run), false);
    assert.equal(restartLeg(run), false);
    t.diagnostic(mode + ' • ' + Math.round(run.clock) + ' s, ' + stars + '/' + 3 * stages.length +
      ' stars, ' + run.totalGates + '/' + gateCount + ' gates, ' + run.crashes + ' impacts, ' +
      run.upgrades.length + ' upgrades, ' + run.cash + ' € left');
  });
}

test('the 13 legs are continuous and the generated gates fit the banks', () => {
  assert.equal(stages.length, 13);
  assert.equal(stops[0][0], 'Šaľa');
  assert.equal(stops.at(-1)[0], 'Sulina');
  for (const s of stages) {
    assert.equal(s.start, stops[s.i][1]);
    assert.equal(s.end, stops[s.i+1][1]);
    assert.ok(s.end > s.start);
    for (const seed of [0, 1, 106, 759220, 0xffffffff]) {
      const course = makeCourse(freshRun('lock', s.i, seed));
      let before = 0;
      for (const g of course.gates) {
        assert.ok(g.d > before && g.d < s.len);
        assert.ok(Math.abs(g.x) + g.hw <= breadth(s, g.d));
        before = g.d;
      }
      assert.equal(course.objects.filter(o => o.type === 'rescue').length, s.goal === 'rescue' ? 1 : 0);
    }
  }
});

test('the boat responds to reefing, bad balance and flooding', () => {
  assert.equal(full, plan.plachta.plocha_m2);
  assert.equal(reef, plan.plachta.zmensena_m2);
  assert.equal(flooded, plan.zaplavenie_pri_naklone.s_kanistrami);
  for (const row of plan.stabilita.slice(0, 25)) {
    assert.equal(heel(row.s_kanistrami), row.naklon);
    assert.ok(Math.abs(heel(-row.s_kanistrami) + row.naklon) < 1e-8);
  }
  const run = freshRun('lock', stages.findIndex(s => s.sky === 'storm'));
  const c = makeCourse(run);
  drive(run,'sail');
  drive(run,'sail');
  assert.equal(run.mode,'reef');
  drive(run,'sail');
  assert.equal(run.mode,'sail');
  for (let frame=0; frame<900 && run.phase==='river'; frame++) {
    const wind = windAt(c.s, run.leg.d, run.leg.time);
    voyageStep(run, c, {lean:Math.sign(wind.cross),brake:true}, dt);
  }
  assert.equal(run.phase,'fail');
  assert.equal(run.water,100);
  assert.ok(run.hull > 0);
});

test('a wreck rolls back to the checkpoint only in expedition mode', () => {
  for (const kind of ['expedition','lock']) {
    let run = freshRun(kind);
    const c = makeCourse(run);
    const start = JSON.stringify(run);
    for (let i=0; i<60*90 && run.phase==='river'; i++) voyageStep(run,c,{boost:true,steer:1},dt);
    assert.equal(run.phase,'fail');
    assert.ok(run.crashes > 0);
    run = resume(run);
    const end = JSON.stringify(run);
    voyageStep(run,c,{},dt);
    assert.equal(JSON.stringify(run),end);
    assert.equal(restartLeg(run),kind === 'expedition');
    if (kind === 'lock') assert.equal(JSON.stringify(run),end);
    else assert.deepEqual({...run,retries:0}, JSON.parse(start));
  }
});

test('carrying and fishing can be lost without blocking a departure', () => {
  const run = freshRun('expedition'), c = makeCourse(run);
  for (let i=0; i<60*120 && run.phase==='river'; i++) voyageStep(run,c,{},dt);
  assert.equal(run.phase,'carry');
  playActivity(run,false);
  assert.equal(run.camp.carry,'help');
  const cash = run.cash;
  run.activity = fishGame(run.stage);
  playActivity(run,false);
  assert.equal(run.camp.fish,'lost');
  assert.equal(run.cash,cash);
  assert.equal(run.fish,0);
  assert.equal(depart(run),true);
});

test('free play tolerates repeated collisions and does not drain fuel', () => {
  const run = freshRun('free'), c = makeCourse(run);
  drive(run,'motor');
  for (let i=0; i<60*45 && run.phase==='river'; i++) voyageStep(run,c,{boost:true,steer:1},dt);
  assert.ok(run.crashes > 1);
  assert.equal(run.hull,100);
  assert.equal(run.water,0);
  assert.equal(run.fuel,100);
  assert.notEqual(run.phase,'fail');
});

test('an incompatible or incomplete save is rejected', () => {
  const run = freshRun();
  assert.ok(validRun(run));
  for (const value of [null, {}, {...run, v:-1}, {...run, stage:stages.length},
      {...run, fuel:NaN}, {...run, phase:'unknown'}, {...run, leg:null}]) {
    assert.ok(!validRun(value));
  }
});

test('running out of petrol switches to paddles and a refill works at camp', () => {
  // A full-throttle run towards Budapest, without steering towards fuel boxes.
  const run = freshRun('expedition', 2, 759220), c = makeCourse(run);
  let empty = 0;
  const emit = type => { if (type === 'empty') empty++; };
  drive(run,'motor');
  for (let i=0; i<60*90 && run.phase==='river' && run.mode==='motor'; i++) {
    voyageStep(run,c,{boost:true},dt,emit);
  }
  assert.equal(empty,1);
  assert.equal(run.fuel,0);
  assert.equal(run.mode,'paddle');
  drive(run,'motor',emit);
  assert.equal(empty,2);
  assert.equal(run.mode,'paddle');
  for (let i=0; i<60*60 && run.phase==='river'; i++) voyageStep(run,c,{},dt);
  assert.equal(run.phase,'camp');
  const before = run.fuel;
  assert.ok(buy(run,item('fuel')));
  assert.equal(run.fuel,Math.min(100,before + item('fuel').value));
  assert.ok(depart(run));
  drive(run,'motor');
  assert.equal(run.mode,'motor');
});
