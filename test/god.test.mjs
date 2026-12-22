import { test, assert, ASKS, BALANCE, IDEA, IDOLS, OMENS, LOW, RIDGE, answer, arrive, buildPlot, buildRidgeStore, createSim, demonstrate, hashState, isAlive, leaveOmen, makeAsks,
  omenCost, playVisit, prepared, runYears, showFace, startWatch, takeOmen, yearOf } from './helpers.mjs';

const rich = (seed) => {
  const st = prepared(seed);
  for (const id of [...LOW.slice(1, 4), ...RIDGE.slice(1, 3)]) { st.stores.low.food += 2; buildPlot(st, id, 'you'); }
  st.stores.low.food += 40;
  st.stores.low.seed += 10;
  demonstrate(st, null, st.households.map((h) => h.id), 'you', 'seed');
  st.belief = 60;
  return st;
};

test('an omen costs belief, waits, happens once, and can be taken back in the same visit only', () => {
  const st = rich(4);
  const cost = omenCost(st, 'winter');
  assert.ok(leaveOmen(st, 'winter', 'you').ok);
  assert.equal(st.belief, 60 - cost);
  assert.equal(leaveOmen(st, 'winter', 'you').ok, false, 'already waiting');
  assert.ok(takeOmen(st, 'winter').ok);
  assert.equal(st.belief, 60);
  for (const id of ['winter', 'river', 'rain']) assert.ok(leaveOmen(st, id, 'you').ok);
  assert.equal(leaveOmen(st, 'wind', 'you').ok, false, 'only three wait at once');
  runYears(st, 1);
  assert.equal(takeOmen(st, 'winter').ok, false);
});

test('each omen comes at its moment, once', () => {
  const fired = {};
  for (let seed = 1; seed <= 90; seed++) {
    for (const id of OMENS.map((o) => o.id)) {
      if (fired[id] >= 3) continue;
      const st = rich(seed);
      if (id === 'quiet') st.sky.rumble = 2;
      if (id === 'wind') st.land = 'wind';
      if (id === 'road') for (const h of st.households) if (h.id > 2) st.people = st.people.filter((p) => p.hid !== h.id);
      if (id === 'fever') for (let i = 0; i < 40; i++) st.people.push({ ...st.people[i % 20], id: 1000 + i, ideas: {}, mask: 0, spouse: null });
      if (id === 'dream') Object.assign(st.people[0], { born: -75, ideas: { ...st.people[0].ideas, stone: { root: 'elder' } }, mask: st.people[0].mask | IDEA.stone.bit });
      if (id === 'seed') st.customs.hunger = 2;
      st.omens = [id];
      let n = 0;
      runYears(st, id === 'fever' ? 60 : 40, (ev) => { for (const e of ev) if (e.omen) (n++, assert.equal(e.omen, id), assert.ok(!/[{}]|undefined/.test(e.text), e.text)); });
      assert.ok(n <= 1, `${id} fired ${n} times`);
      assert.equal(st.omens.length, 1 - n);
      if (n) {
        assert.ok(omenCost({ ...st, people: Array(100) }, id) > omenCost({ ...st, omenUses: {}, people: Array(100) }, id), 'dearer now they have seen it');
        fired[id] = (fired[id] || 0) + 1;
      }
    }
  }
  for (const o of OMENS) assert.ok(fired[o.id], `${o.id} never fired: ${JSON.stringify(fired)}`);
});

test('leaving omens changes nothing until one is needed', () => {
  for (const seed of [3, 6, 12]) {
    const a = rich(seed);
    const b = rich(seed);
    b.omens = ['wind', 'quiet'];
    let first = null;
    for (let i = 0; i < 60 && first === null; i++) {
      runYears(a, 1);
      runYears(b, 1, (ev) => { if (ev.some((e) => e.omen)) first = i; });
      const strip = (st) => hashState({ ...st, omens: [], omenUses: {} });
      if (first === null) assert.equal(strip(a), strip(b), `year ${i}`);
    }
  }
});

test('people ask for things: at most two, about real people, and every answer can be given', () => {
  const seen = new Map();
  for (let seed = 1; seed <= 70; seed++) {
    const st = createSim(seed);
    for (const [v, y] of [10, 100, 100, 100].entries()) {
      if (!isAlive(st)) break;
      playVisit(st, 'practices + timber bridge', v);
      playVisit(st, 'practices + timber bridge', Math.max(1, v));
      st.asks = [];
      runYears(st, y);
      if (!isAlive(st)) break;
      const before = hashState({ ...st, asks: [], asked: [] });
      const asks = (st.asks = makeAsks(st, y));
      assert.equal(hashState({ ...st, asks: [], asked: [] }), before, 'asking changes nothing');
      assert.ok(asks.length <= BALANCE.asks.most);
      asks.forEach((a, i) => {
        assert.ok(!/[{}]|undefined|NaN/.test([a.title, a.ask, ...a.labels].join(' ')), JSON.stringify(a));
        if (a.pid !== null) assert.ok(st.people.some((p) => p.id === a.pid), `${a.id}: nobody is asking`);
        for (let o = 0; o < a.labels.length; o++) {
          const c = structuredClone(st);
          c.belief = c.people.length;
          const r = answer(c, i, o, 'you');
          assert.ok(r.ok && r.text && !/[{}]|undefined|NaN/.test(r.text), `${a.id}/${o}: ${r.text}`);
          assert.equal(answer(c, i, o, 'you').ok, false, 'answered once');
          assert.ok(c.belief >= 0 && c.belief <= c.people.length && c.stores.low.food >= 0 && c.stores.low.seed >= 0);
          runYears(c, 30);
          const k = `${a.id}/${o}`;
          seen.set(k, (seen.get(k) || 0) + 1);
        }
      });
    }
  }
  for (const a of ASKS) for (let o = 0; o < a.options.length; o++) assert.ok(seen.get(`${a.id}/${o}`), `never came up: ${a.id}/${o}`);
});

test('somebody who was let go may come back, years later, and not alone', () => {
  let back = 0, trader = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const st = rich(seed);
    st.threads.push({ kind: 'wander', name: 'Bram', lines: [0], left: 0, due: 20 });
    runYears(st, 26, (ev) => { for (const e of ev) if (e.type === 'thread') (e.good ? back++ : trader++), assert.ok(!/[{}]|undefined/.test(e.text)); });
    if (isAlive(st)) assert.equal(st.threads.length, 0);
  }
  assert.ok(back > 5 && trader > 2, `back ${back}, trader ${trader}`);
});

test('the longer he is away the worse they remember him, and it can be put right for a price', () => {
  let changed = 0, words = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const st = rich(seed);
    demonstrate(st, null, [0, 1], 'you', 'marks');
    runYears(st, 1);
    if (!isAlive(st)) continue;
    arrive(st, 1, startWatch());
    assert.equal(st.idol.shape, 'self', 'a year is not long enough to forget');
    runYears(st, 100);
    if (!isAlive(st)) continue;
    arrive(st, 100, startWatch());
    assert.notEqual(st.idol.shape, 'self');
    changed++;
    if (st.idol.words) words++;
    st.belief = 0;
    assert.equal(showFace(st, 'you').ok, false);
    st.belief = st.people.length;
    assert.ok(showFace(st, 'you').ok);
    assert.equal(st.idol.shape, 'self');
    assert.ok(st.belief < st.people.length);
  }
  assert.ok(changed >= 5 && words === changed, `${changed} statues, ${words} with words`);
  assert.equal(IDOLS[0].id, 'self');
  assert.ok(yearOf(createSim(1)) === 0 && IDEA.physic.from.length === 2);
});
void buildRidgeStore;
