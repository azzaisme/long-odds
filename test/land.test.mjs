import { test, assert, BALANCE, BRIDGE, EAST, FAR, LOW, RIDGE, WEST, buildPlot, clearStand, createSim, demonstrate, fellStand, forestCover, isAlive,
  planBridge, playVisit, prepared, runYears, setCustom } from './helpers.mjs';

test('a bridge is planned at once but built over years; bigger bridges take longer', () => {
  const finished = { rope: [], timber: [], stone: [] };
  for (const type of ['rope', 'timber', 'stone']) {
    for (let seed = 1; seed <= 40; seed++) {
      const st = prepared(seed);
      demonstrate(st, 0, [1, 2], 'Ama');
      demonstrate(st, 0, [1, 2], 'Ama', 'stone');
      const food = st.stores.low.food;
      assert.ok(planBridge(st, type, 'Ama').ok);
      assert.equal(st.stores.low.food, food, 'planning is free');
      assert.equal(st.bridge.built, null, 'nothing stands the moment it is planned');
      assert.equal(buildPlot(st, FAR[0], 'Ama').ok, false, 'no way across yet');
      st.stores.low.food = 400; // well fed, so the work is never put off
      let at = null;
      runYears(st, 60, (ev) => ev.forEach((e) => { if (e.type === 'bridge' && at === null) at = e.year; }));
      if (at !== null) finished[type].push(at + 1);
    }
  }
  const first = (t) => Math.min(...finished[t]);
  assert.equal(first('rope'), BRIDGE.rope.years);
  assert.equal(first('timber'), BRIDGE.timber.years);
  assert.ok(finished.stone.length === 0 || first('stone') >= BRIDGE.stone.years);
  assert.ok(finished.rope.length > finished.timber.length && finished.timber.length >= finished.stone.length, JSON.stringify(Object.fromEntries(Object.entries(finished).map(([k, v]) => [k, v.length]))));
});

test('a small bridge is lost far more often, and losing it strands the far-bank crop', () => {
  const tally = {};
  for (const type of ['rope', 'timber', 'stone']) {
    let lost = 0, stranded = 0, harvested = 0, standingYears = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const st = prepared(seed);
      demonstrate(st, 0, [1, 2, 3, 4, 5], 'Ama');
      st.stores.low.food = 200; // well fed, so only the river decides
      st.stores.low.seed = 40;
      st.bridge.built = type; // already standing
      st.bridge.plan = type;
      assert.ok(buildPlot(st, FAR[0], 'Ama').ok, 'the far bank can be cleared over a bridge');
      runYears(st, 80, (ev) => ev.forEach((e) => { if (e.type === 'stranded') stranded++; }));
      lost += st.bridge.lost;
    }
    tally[type] = { lost, stranded };
  }
  assert.ok(tally.rope.lost > tally.timber.lost * 2 && tally.timber.lost > tally.stone.lost * 2, JSON.stringify(tally));
  assert.ok(tally.rope.stranded > tally.timber.stranded && tally.rope.stranded > 10, JSON.stringify(tally));
});

test('a stone bridge stalls when nobody knows building in stone', () => {
  const st = prepared(3);
  demonstrate(st, 0, [1, 2, 3, 4, 5], 'Ama');
  st.stores.low.food = 300;
  planBridge(st, 'stone', 'Ama');
  let stalled = false;
  runYears(st, 5, (ev) => ev.forEach((e) => { if (e.type === 'bridge-stalled') stalled = true; }));
  assert.equal(st.bridge.progress, 0);
  assert.ok(stalled);
  st.stores.low.food = 300;
  demonstrate(st, st.households[0].id, st.households.slice(1).map((h) => h.id), 'Ama', 'stone');
  st.stores.low.food = 300;
  runYears(st, 2);
  assert.ok(st.bridge.progress >= 1, 'work starts once someone knows stone');
});

test('a hungry village puts bridge work off rather than starve for it', () => {
  let builtHungry = 0, builtFed = 0;
  for (let seed = 1; seed <= 30; seed++) {
    for (const fed of [false, true]) {
      const st = prepared(seed);
      demonstrate(st, 0, [1, 2], 'Ama');
      planBridge(st, 'timber', 'Ama');
      st.stores.low.food = fed ? 400 : 8;
      runYears(st, 1);
      if (st.bridge.progress > 0) fed ? builtFed++ : builtHungry++;
    }
  }
  assert.equal(builtHungry, 0, 'no work on the bridge in a year the stores cannot cover');
  assert.equal(builtFed, 30);
});

test('forest stands can be felled or cleared; the west forest needs a bridge', () => {
  const st = createSim(1);
  assert.equal(forestCover(st, 'east'), 1);
  const wood = st.forest.wood, food = st.stores.low.food;
  assert.ok(fellStand(st, EAST[0], 'you').ok);
  assert.equal(st.forest.wood, wood + BALANCE.forest.standWood);
  assert.equal(st.stores.low.food, food - BALANCE.forest.fellCost);
  assert.equal(st.plots[EAST[0]].state, 'forest', 'felled ground is still forest ground');
  assert.equal(fellStand(st, EAST[0], 'you').ok, false, 'nothing left to fell');
  assert.ok(clearStand(st, EAST[1], 'you').ok);
  assert.equal(st.plots[EAST[1]].state, 'fallow', 'cleared ground is a field');
  assert.ok(forestCover(st, 'east') < 0.8);
  assert.equal(fellStand(st, WEST[0], 'you').ok, false, 'no way across');
  assert.equal(clearStand(st, WEST[0], 'you').ok, false);
  st.bridge.built = 'timber';
  assert.ok(fellStand(st, WEST[0], 'you').ok);
});

test('a felled stand grows back beside standing neighbours; a forest cut to nothing does not', () => {
  const one = createSim(1);
  fellStand(one, EAST[3], 'you');
  setCustom(one, 'woodcut', 0, 'you'); // nobody cuts
  runYears(one, 60);
  assert.ok(one.forest.stands[13].wood > 8, `regrown to ${one.forest.stands[13].wood}`);
  const all = createSim(1);
  all.stores.low.food = 100;
  for (const id of EAST) assert.ok(fellStand(all, id, 'you').ok);
  setCustom(all, 'woodcut', 0, 'you');
  let gone = 0;
  runYears(all, 200, (ev) => ev.forEach((e) => { if (e.type === 'forest-gone' && /east/.test(e.text)) gone++; }));
  assert.equal(forestCover(all, 'east'), 0, 'nothing left to seed it');
  assert.equal(gone, 1, 'reported once');
  assert.equal(all.forest.game.east, 0, 'no forest, no game');
  assert.equal(forestCover(all, 'west'), 1, 'the west forest, out of reach, is untouched');
});

test('customs decide what becomes of trees and game over the centuries', () => {
  const run = (set) => {
    const out = { cover: 0, game: 0, gone: 0, alive: 0, cold: 0 };
    for (let seed = 1; seed <= 40; seed++) {
      const st = createSim(seed);
      const sched = [1, 10, 100, 100, 100];
      for (let v = 0; v < 5 && isAlive(st); v++) {
        playVisit(st, 'mixed + store + practices', v);
        if (v === 0) set(st);
        runYears(st, sched[v], (ev) => ev.forEach((e) => { if (e.type === 'game-gone') out.gone++; if (e.type === 'cold') out.cold++; }));
      }
      if (!isAlive(st)) continue;
      out.alive++;
      out.cover += forestCover(st, 'east');
      out.game += st.forest.game.east;
    }
    out.cover /= Math.max(1, out.alive);
    out.game /= Math.max(1, out.alive);
    return out;
  };
  const dflt = run(() => {});
  const greedy = run((st) => { setCustom(st, 'woodcut', 2, 'you'); setCustom(st, 'hunt', 3, 'you'); setCustom(st, 'clearing', 2, 'you'); });
  const careful = run((st) => { setCustom(st, 'hunt', 1, 'you'); setCustom(st, 'clearing', 0, 'you'); });
  assert.ok(greedy.cover < dflt.cover - 0.1, `east forest standing: greedy ${greedy.cover.toFixed(2)} vs default ${dflt.cover.toFixed(2)}`);
  assert.ok(greedy.gone > dflt.gone, `game hunted out: greedy ${greedy.gone} vs default ${dflt.gone}`);
  assert.ok(careful.game > dflt.game, `game left: careful ${careful.game.toFixed(1)} vs default ${dflt.game.toFixed(1)}`);
  assert.ok(careful.cover >= dflt.cover - 0.02);
});

test('no timber means no new houses, and no firewood means a deadlier winter', () => {
  let withWood = 0, without = 0;
  const cold = { deaths: 0, years: 0 }, warm = { deaths: 0, years: 0 };
  for (let seed = 1; seed <= 30; seed++) {
    for (const bare of [false, true]) {
      const st = prepared(seed);
      demonstrate(st, 0, [1, 2, 3, 4, 5], 'Ama');
      st.stores.low.food = 500;
      st.stores.low.seed = 40;
      for (const id of [...LOW, ...RIDGE]) buildPlot(st, id, 'Ama');
      if (bare) {
        setCustom(st, 'woodcut', 0, 'you');
        st.forest.wood = 0;
      }
      const houses = st.households.length;
      const sum = bare ? cold : warm;
      for (let y = 0; y < 25; y++) (sum.years += st.people.length), runYears(st, 1);
      sum.deaths += st.stats.deaths;
      (bare ? (without += st.households.length - houses) : (withWood += st.households.length - houses));
    }
  }
  // Families from downriver bring their own; nobody else can found a house.
  assert.ok(withWood > 20 && without < withWood / 10, `houses founded with timber ${withWood}, without ${without}`);
  const rate = (s) => s.deaths / s.years;
  assert.ok(rate(cold) > rate(warm) * 1.2, `deaths a year for each person: cold ${rate(cold).toFixed(4)}, warm ${rate(warm).toFixed(4)}`);
});
