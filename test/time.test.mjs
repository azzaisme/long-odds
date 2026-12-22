import { test, assert, BALANCE, BRIDGES, CROPS, CUSTOMS, IDEAS, LOW, PRACTICES, Playback, RIDGE, WORK_TOUCH, assessRisks, buildPlot, buildRidgeStore,
  canAfford, carrySeedUphill, cloneSim, createSim, demonstrate, future, hashState, isAlive, knowers, playAt, playVisit, prepared, runYears,
  setCrop, setCustom, step, yearOf } from './helpers.mjs';

test('every jump length lands on the exact year after 30 s, at any frame rate', () => {
  for (const years of BALANCE.jumpChoices) {
    const direct = prepared(7);
    runYears(direct, years);
    for (const frame of [1000 / 144, 1000 / 60, 1000 / 24, 250, (i) => 3 + ((i * 7919) % 90)]) {
      const st = prepared(7);
      const { pb, now } = playAt(st, years, frame);
      assert.equal(yearOf(st), years);
      assert.equal(st.tick, years * 4);
      assert.equal(pb.ticksDone, years * 4);
      assert.ok(now - 1000 >= 30000 && now - 1000 < 30000 + 260, 'finishes on the first frame at or after 30 s');
      assert.equal(hashState(st), hashState(direct));
    }
  }
});

test('playback never runs ahead of the clock and never finishes early', () => {
  const st = prepared(3);
  const pb = new Playback(st, 1000, 0);
  pb.advance(14999);
  assert.equal(pb.ticksDone, Math.floor((14999 / 30000) * 4000));
  assert.equal(pb.finished, false);
  pb.advance(29999);
  assert.equal(pb.finished, false);
  assert.ok(pb.ticksDone < 4000);
  pb.advance(90000); // tab was hidden; first frame back
  assert.equal(pb.finished, true);
  assert.equal(yearOf(st), 1000);
});

test('split jumps equal one uninterrupted jump when nothing is done in between', () => {
  for (const seed of [1, 2, 3, 11, 42]) {
    const a = prepared(seed);
    runYears(a, 111);
    const b = prepared(seed);
    for (const y of [1, 10, 100]) playAt(b, y, 16.7);
    const c = prepared(seed);
    for (const y of [100, 10, 1]) runYears(c, y);
    assert.equal(hashState(a), hashState(b));
    assert.equal(hashState(a), hashState(c));
  }
});

test('same seed and same actions give the same result; different seeds differ', () => {
  const run = (seed) => {
    const st = createSim(seed);
    const sched = [1, 10, 100, 100, 1000];
    for (let v = 0; v < 5 && isAlive(st); v++) { playVisit(st, 'mixed + ridge seed store', v); runYears(st, sched[v]); }
    return hashState(st);
  };
  assert.equal(run(5), run(5));
  assert.notEqual(run(5), run(6));
});

test('odds estimates leave the live simulation and its random sequence untouched', () => {
  const st = prepared(9);
  demonstrate(st, 0, [1, 2, 3, 4, 5], 'you');
  runYears(st, 3);
  const before = hashState(st);
  const rngBefore = st.rng.a;
  const seen = Array.from({ length: 40 }, (_, i) => future(st, 5, i, 'price'));
  assert.ok(new Set(seen.map((o) => `${o.food} ${o.people}`)).size > 5, 'the futures differ from each other');
  assert.deepEqual(future(st, 5, 7, 'price'), seen[7], 'and each can be looked at again');
  assert.equal(hashState(st), before);
  assert.equal(st.rng.a, rngBefore);
  const twin = prepared(9);
  demonstrate(twin, 0, [1, 2, 3, 4, 5], 'you');
  runYears(twin, 3);
  runYears(st, 50);
  runYears(twin, 50);
  assert.equal(hashState(st), hashState(twin));
});

test('cloneSim is independent of the original', () => {
  const st = prepared(4);
  const c = cloneSim(st);
  runYears(c, 20);
  assert.equal(yearOf(st), 0);
  assert.notEqual(hashState(st), hashState(c));
});

test('an unfarmed village runs out of supplies and collapses early', () => {
  const years = [];
  for (let seed = 1; seed <= 200; seed++) {
    const st = createSim(seed);
    runYears(st, 30);
    assert.ok(st.collapse, 'collapsed');
    assert.match(st.collapse.cause, /No field was ever planted|last of them died|tornado|eruption/);
    years.push(st.collapse.year);
  }
  assert.ok(Math.max(...years) <= 20 && years.sort((a, b) => a - b)[100] <= 6 && years[190] <= 12, `latest unfarmed collapse: year ${Math.max(...years)}`);
});

test('collapse year and cause are recorded once and decay continues to the destination', () => {
  let found = null;
  for (let seed = 1; seed <= 300 && !found; seed++) {
    const st = createSim(seed);
    for (const id of LOW.slice(0, 3)) buildPlot(st, id, 'Ama');
    const first = [];
    runYears(st, 1000, (ev) => ev.forEach((e) => e.type === 'collapse' && first.push(e)));
    if (st.collapse && st.collapse.year > 5) found = { st, first };
  }
  assert.ok(found, 'found a lowland-only run that collapses during the jump');
  const { st, first } = found;
  assert.equal(first.length, 1);
  assert.equal(first[0].year, st.collapse.year);
  assert.equal(yearOf(st), 1000);
  assert.equal(st.households.length, 0);
  assert.ok(st.plots.every((p) => p.state !== 'planted' && p.state !== 'fallow'), 'fields have grown over');
  assert.ok(st.houses.every((h) => h.state !== 'home' && h.state !== 'empty'), 'houses have fallen in');
  const frozen = { ...st.collapse };
  runYears(st, 100);
  assert.deepEqual(st.collapse, frozen);
});

test('a recovery can be traced back to ridge seed storage and a demonstration', () => {
  let traced = null;
  for (let seed = 1; seed <= 200 && !traced; seed++) {
    const st = createSim(seed);
    buildPlot(st, LOW[0], 'Ama');
    buildRidgeStore(st, 'Ama');
    assert.ok(demonstrate(st, 0, [1], 'Ama').ok);
    runYears(st, 1);
    if (!isAlive(st)) continue;
    carrySeedUphill(st, 'Tobi');
    runYears(st, 100);
    const r = st.recoveries.find((x) => x.kind === 'ridge-seed' && x.storeBuiltBy === 'Ama' && x.practice && x.practice.root === 'demo');
    if (r) traced = { r, st };
  }
  assert.ok(traced, 'ridge-seed recovery worked by a household taught by demonstration');
  assert.equal(traced.r.practice.by, 'Ama');
  assert.equal(traced.r.storeBuiltYear, 0);
  assert.ok(traced.st.actions.some((a) => a.type === 'build-store') && traced.st.actions.some((a) => a.type === 'demonstrate'));
});

test('demonstration teaches witnesses and risks read in plain language', () => {
  const st = createSim(1);
  assert.equal(knowers(st), 1);
  let texts = assessRisks(st).map((r) => r.text).join(' ');
  assert.match(texts, /No working farms/);
  assert.match(texts, /Only one household knows how to save seed/);
  buildPlot(st, LOW[0], 'Ama');
  assert.match(assessRisks(st).map((r) => r.text).join(' '), /Every farm is .*flood/);
  assert.ok(demonstrate(st, 0, [1, 2], 'Ama').ok);
  assert.equal(knowers(st), 3);
  assert.equal(st.households[1].lineage.root, 'demo');
  // The god knows every practice: shown through an untrained villager, that villager learns it too.
  assert.ok(demonstrate(st, 3, [4], 'Renn').ok);
  assert.equal(knowers(st), 5);
  assert.equal(demonstrate(st, 0, [1], 'Ama').ok, false, 'nothing to teach when everyone present knows it');
});

test('work has no count limit but is paid for in food', () => {
  const st = createSim(1);
  const food0 = st.stores.low.food;
  let built = 0;
  for (const id of [...LOW, ...RIDGE]) if (buildPlot(st, id, 'Ama').ok) built++;
  assert.ok(built > 3, `built ${built} fields in one visit`);
  assert.ok(Math.abs(food0 - st.stores.low.food - built * BALANCE.workCost.build) < 1e-9);
  assert.equal(buildRidgeStore(st, 'Ama').ok, false, 'not enough food left for the store');
  assert.equal(canAfford(st, 'store'), false);
  assert.ok(setCrop(st, LOW[0], 'roots', 'Ama').ok, 'free decisions still work');
});

test('every decision says what it touches, without numbers', () => {
  const lists = [
    ...CUSTOMS.flatMap((c) => c.options.map((o) => [`${c.id}: ${o.label}`, o.t])),
    ...CROPS.map((c) => [c.name, c.t]),
    ...BRIDGES.map((b) => [b.name, b.t]),
    ...IDEAS.map((i) => [i.name, i.t]),
    ...Object.entries(WORK_TOUCH).flatMap(([k, v]) => (Array.isArray(v) ? [[k, v]] : Object.entries(v).map(([k2, v2]) => [`${k}.${k2}`, v2]))),
  ];
  for (const [name, t] of lists) {
    assert.ok(Array.isArray(t), `${name} has a list`);
    for (const tag of t) assert.ok(!/\d/.test(tag) && tag.length > 3, `${name}: "${tag}" carries no number`);
  }
  // A custom's default may be neutral, but every other setting must say what it changes.
  for (const c of CUSTOMS) c.options.forEach((o, i) => { if (i !== c.base) assert.ok(o.t.length > 0, `${c.id}: ${o.label}`); });
  for (const x of [...CROPS, ...BRIDGES, ...IDEAS]) assert.ok(x.t.length > 0, x.name);
});

test('the tutorial valley always ends in collapse within its century, whatever is done on the floodplain', () => {
  const T = BALANCE.tutorial;
  let s = 12345;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const variants = [{ fields: [0], ideas: ['seed'], customs: [['hunt', 0]] }, { fields: [], ideas: [], customs: [] }, { fields: [0, 1, 2, 3, 4, 5, 6, 7, 8], ideas: PRACTICES.map((p) => p.id), customs: [] }];
  for (let i = 0; i < 40; i++)
    variants.push({
      fields: [0, 1, 2, 3, 4, 5, 6, 7, 8].filter(() => rnd() < 0.6),
      ideas: PRACTICES.filter(() => rnd() < 0.5).map((p) => p.id),
      customs: CUSTOMS.filter((c) => c.id !== 'fields' && c.id !== 'plant' && rnd() < 0.4).map((c) => [c.id, Math.floor(rnd() * c.options.length)]),
    });
  for (const v of variants) {
    const st = createSim(T.seed);
    st.fate = { ...T.fate };
    st.customs.fields = 0;
    for (const id of v.fields) buildPlot(st, id, 'you');
    for (const idea of v.ideas) demonstrate(st, null, st.households.map((h) => h.id), 'you', idea);
    for (const [c, o] of v.customs) setCustom(st, c, o, 'you');
    runYears(st, T.years);
    assert.ok(!isAlive(st) && st.collapse.year <= T.years, `survived: ${JSON.stringify(v)}`);
  }
  // Without the fate the same valley is an ordinary one: the flag is what decides it.
  const free = createSim(T.seed);
  assert.equal(free.fate, undefined);
});

test('floodplain and ridge plots differ in yield and flood exposure', () => {
  let lowFood = 0, ridgeFood = 0, lowHarvests = 0, ridgeHarvests = 0, lowLost = 0, ridgeLost = 0, lowPlanted = 0, ridgePlanted = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const st = prepared(seed);
    st.stores.low.seed = 40;
    for (let t = 0; t < 40; t++) {
      const season = st.tick % 4;
      const before = st.plots.map((p) => p.state);
      const ev = step(st);
      if (season === 0) { lowPlanted += st.plots[LOW[0]].state === 'planted'; ridgePlanted += st.plots[RIDGE[0]].state === 'planted'; }
      if (season === 1) { lowLost += before[LOW[0]] === 'planted' && st.plots[LOW[0]].state === 'damaged'; ridgeLost += before[RIDGE[0]] === 'planted' && st.plots[RIDGE[0]].state === 'damaged'; }
      if (season === 2) { lowHarvests += before[LOW[0]] === 'planted'; ridgeHarvests += before[RIDGE[0]] === 'planted'; }
      void ev;
    }
  }
  assert.ok(BALANCE.yield.low > BALANCE.yield.ridge);
  assert.ok(lowLost / lowPlanted > 0.08, `lowland loss rate ${lowLost / lowPlanted}`);
  assert.ok(ridgeLost / ridgePlanted < 0.01, `ridge loss rate ${ridgeLost / ridgePlanted}`);
  assert.ok(lowPlanted > 500 && ridgePlanted > 500);
});

test('mixed elevation with ridge seed storage outlasts lowland-only farming across seeds', () => {
  const standing = (name) => {
    let n = 0;
    for (let seed = 1; seed <= 80; seed++) {
      const st = createSim(seed);
      const sch = [1, 10, 100];
      for (let v = 0; v < 3 && isAlive(st); v++) { playVisit(st, name, v); runYears(st, sch[v]); }
      if ((st.collapse ? st.collapse.year : yearOf(st)) >= 100) n++;
    }
    return n / 80;
  };
  const mixed = standing('mixed + ridge seed store');
  const low = standing('lowland + teaching');
  const lowOnly = standing('lowland only');
  assert.ok(mixed > low + 0.08 && mixed > lowOnly + 0.15, `mixed ${mixed} vs lowland+teaching ${low} vs lowland only ${lowOnly}`);
  assert.ok(low >= lowOnly);
});
