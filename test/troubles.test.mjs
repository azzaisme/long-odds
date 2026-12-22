import { test, assert, ASKS, BALANCE, BRIDGES, IDOLS, LANDS, OMENS, buildPlot, courage, createSim, hashState, isAlive, mainLine, playVisit, runYears, setCustom, threats, LOW, RIDGE } from './helpers.mjs';

const grown = (seed, more = () => {}) => {
  const st = createSim(seed);
  for (const [v, y] of [10, 60].entries()) if (isAlive(st)) { playVisit(st, 'practices + timber bridge', v); playVisit(st, 'practices + timber bridge', Math.max(1, v)); more(st); runYears(st, y); }
  return st;
};

test('a hamlet is spared the troubles of size', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const st = createSim(seed);
    for (const id of [...LOW.slice(0, 2), ...RIDGE.slice(0, 2)]) buildPlot(st, id, 'you');
    const t = threats(st, BALANCE);
    assert.deepEqual([t.blight, t.fever, t.fire, t.raid, t.feud], [0, 0, 0, 0, 0]);
    let seen = 0;
    runYears(st, 12, (ev) => { for (const e of ev) if (['blight', 'fever', 'fire', 'raid', 'feud', 'flight', 'age'].includes(e.type)) seen++; });
    assert.equal(seen, 0);
  }
});

test('each trouble has a cause, and answering the cause makes it rarer', () => {
  const count = { blight: 0, mixed: 0, fever: 0, fire: 0, raid: 0, feud: 0, age: 0, flight: 0 };
  for (let seed = 1; seed <= 44; seed++) {
    for (const mixed of [false, true]) {
      const st = grown(seed, (s) => mixed && setCustom(s, 'sow', 1, 'you'));
      if (!isAlive(st)) continue;
      runYears(st, 200, (ev) => { for (const e of ev) if (e.type === 'blight' && mixed) count.mixed++; else if (!mixed && count[e.type] !== undefined) count[e.type]++; });
    }
  }
  for (const k of ['blight', 'fever', 'fire', 'raid', 'feud', 'age', 'flight']) assert.ok(count[k] > 0, `${k} never came: ${JSON.stringify(count)}`);
  assert.ok(count.mixed < count.blight * 0.35, `blight with mixed fields ${count.mixed}, with one crop ${count.blight}`);
});

test('fear empties houses, belief holds them, and the frightened leave first', () => {
  let left = 0, held = 0, eased = 0, n = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const base = grown(seed);
    if (!isAlive(base) || base.households.length < 8) continue;
    for (const belief of [0, 1]) {
      const st = structuredClone(base);
      st.stats.peakStage = Math.max(1, st.stats.peakStage);
      st.belief = belief * st.people.length;
      st.dread = 2.4;
      assert.ok(courage(st, BALANCE) > 1);
      let gone = 0;
      runYears(st, 1, (ev) => { for (const e of ev) if (e.type === 'flight') gone += e.n; });
      belief ? (held += gone) : (left += gone);
      if (gone && st.dread < 2.4 * BALANCE.dread.fade) eased++;
      n++;
    }
  }
  assert.ok(n > 10 && left > held * 1.5 && eased > 0, `left ${left}, held ${held}, eased ${eased}, of ${n}`);
});

test('families that marry into each other stop being two families', () => {
  const st = createSim(2);
  const apart = mainLine(st);
  assert.ok(apart.share < 0.5 && apart.others.length >= 4);
  for (const h of st.households) h.lines = [...new Set([0, h.lines[0]])];
  assert.equal(mainLine(st).share, 1);
});

test('every valley can be lived in, and none of them plays like another', () => {
  const prints = new Set();
  for (const land of LANDS) {
    let lived = 0;
    for (let seed = 1; seed <= 14; seed++) {
      const st = createSim(seed, BALANCE, land.id);
      assert.equal(st.land, land.id);
      if (land.start && land.start.households) assert.equal(st.households.length, land.start.households);
      playVisit(st, 'practices + timber bridge', 0);
      playVisit(st, 'practices + timber bridge', 1);
      runYears(st, 10);
      if (isAlive(st)) lived++;
      if (seed === 1) prints.add(hashState(st));
    }
    assert.ok(lived >= 3, `${land.name}: ${lived} of 14 valleys last ten years`);
  }
  assert.equal(prints.size, LANDS.length);
});

test('everything the god can choose between says what it touches, without numbers', () => {
  const lists = [...OMENS.map((o) => [o.name, o.t]), ...IDOLS.filter((i) => i.id !== 'self').map((i) => [i.name, i.t]), ...ASKS.filter((a) => a.id !== 'grandmother').flatMap((a) => a.options.map((o) => [`${a.id}: ${o.label}`, o.t]))];
  for (const [name, t] of lists) {
    assert.ok(t.length > 0, name);
    for (const tag of t) assert.ok(/^[a-z][a-z ]+[+-]$/.test(tag), `${name}: "${tag}"`);
  }
  void BRIDGES;
});
