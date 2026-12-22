// The jump as something to watch: looking ahead for the moments that matter, and slowing down for
// them without changing what happens.
import { test, assert, BALANCE, Playback, cloneSim, hashState, isAlive, playVisit, runYears, createSim, yearOf } from './helpers.mjs';
import { scout, makePace, choose } from '../src/game/scout.js';
import { LINES } from '../src/game/lines.js';
import { IDOLS } from '../src/sim/decisions.js';

const ready = (seed) => {
  const st = createSim(seed);
  for (let i = 0; i < 2; i++) playVisit(st, 'practices + timber bridge', i);
  return st;
};
const play = (st, years, pace, frame = 16) => {
  const pb = new Playback(st, years, 0, undefined, pace);
  for (let t = 0; !pb.finished; t += frame) pb.advance(t);
  return pb;
};

test('looking ahead says what the jump will do, and leaves the valley alone', () => {
  for (const seed of [2, 5, 9]) {
    const st = ready(seed);
    const before = hashState(st);
    const plan = scout(st, 100);
    assert.equal(hashState(st), before, 'the valley itself is not touched');
    const c = cloneSim(st);
    runYears(c, 100);
    assert.equal(plan.died === null, isAlive(c), 'it knows whether anybody is left');
    if (plan.died !== null) {
      assert.equal(Math.floor((st.tick + plan.died) / 4), c.collapse.year, 'and in which year the last of them went');
      assert.ok(plan.last.length >= 1 && plan.last.every((p) => p.name && c.collapse.year - p.born >= 5), 'and who that was');
    }
    assert.ok(plan.moments.length <= 7);
    plan.moments.forEach((m, i) => assert.ok(i === 0 || m.tick >= plan.moments[i - 1].tick, 'moments come in order'));
  }
});

test('of moments close together only the weightier is kept', () => {
  const at = (tick, w) => ({ tick, w, type: 'x' });
  const { moments } = choose([at(10, 3), at(12, 9), at(200, 5), at(205, 5), at(390, 1)], 100);
  assert.deepEqual(moments.map((m) => m.tick), [12, 200, 390]);
});

test('a pace covers the whole jump, never runs backward, and slows at the moments', () => {
  const total = 400;
  const pace = makePace(total, { moments: [{ tick: 100, w: 9 }, { tick: 300, w: 5 }], died: null });
  assert.equal(pace(0), 0);
  assert.equal(pace(1), 1);
  let was = 0;
  for (let i = 0; i <= 3000; i++) {
    const p = pace(i / 3000);
    assert.ok(p >= was - 1e-12, 'time only goes forward');
    was = p;
  }
  const speed = (tick) => 1 / (pace.when(tick + 1) - pace.when(tick));
  assert.ok(speed(100) < speed(200) / 2, 'slow at the big moment');
  assert.ok(speed(300) < speed(200) / 1.5, 'and at the smaller one');
  for (const tick of [0, 57, 100, 399]) assert.ok(Math.abs(pace(pace.when(tick)) * total - tick) < 1e-6, 'when() undoes it');
  // An early end still gets most of the time.
  const short = makePace(total, { moments: [], died: 40 });
  assert.ok(short.when(41) >= 0.69, `the living get their time (${short.when(41).toFixed(2)})`);
  assert.equal(makePace(4, { moments: [], died: null })(0.3), 0.3, 'a single year keeps an even step');
});

test('a paced jump ends exactly where an unpaced one does, in the same thirty seconds', () => {
  for (const [seed, years] of [[2, 10], [5, 100], [9, 100], [3, 1000]]) {
    const st = ready(seed);
    const plan = scout(st, years);
    const even = cloneSim(st);
    const paced = cloneSim(st);
    play(even, years, null);
    const pb = play(paced, years, makePace(years * BALANCE.ticksPerYear, plan), 23);
    assert.equal(hashState(paced), hashState(even), `${years} years from seed ${seed}`);
    assert.equal(yearOf(paced), yearOf(st) + years);
    assert.equal(pb.durationMs, 30000);
  }
});

test('once nobody is left the rest can be hurried through, and still ends in the same place', () => {
  const st = createSim(4); // nothing done for them: they do not last
  const slow = cloneSim(st);
  play(slow, 100, null);
  assert.ok(!isAlive(slow), 'this valley dies out');
  const pb = new Playback(st, 100, 0, undefined, makePace(400, scout(st, 100)));
  let t = 0;
  while (isAlive(st)) pb.advance((t += 16));
  pb.hurry(t, 1500);
  pb.hurry(t + 700, 9000); // asking twice changes nothing
  const from = t;
  while (!pb.finished) pb.advance((t += 16));
  assert.ok(t - from >= 1490 && t - from < 1600, `took ${t - from} ms`);
  assert.equal(hashState(st), hashState(slow));
});

test('the mountain has a line for everything it is asked to say', () => {
  for (const i of IDOLS) if (i.id !== 'self') assert.ok(LINES[`idol-${i.id}`], `it remarks on ${i.name}`);
  const flat = Object.entries(LINES).flatMap(([k, l]) => l.flat().map((t) => [k, t]));
  const words = new Set(['years', 'pays', 'prize', 'k', 'of', 'streak', 'now', 'need', 'won']);
  for (const [k, t] of flat) {
    assert.ok(typeof t === 'string' && t.length > 0 && t.length <= 190, `${k}: a line that fits (${t.length})`);
    for (const [, w] of t.matchAll(/\{(\w+)\}/g)) assert.ok(words.has(w), `${k}: unknown word {${w}}`);
    assert.ok(!/[\u2013\u2014]/.test(t), `${k}: no dashes`);
  }
});
