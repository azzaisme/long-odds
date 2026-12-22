import { test, assert, BALANCE, LOW, RIDGE, betroth, buildPlot, buildRidgeStore, canBetroth, createSim, demonstrate, give, holders, isAlive,
  moveHousehold, possibleIdeas, prepared, runYears, setCalling, yearOf } from './helpers.mjs';

test('people are born, marry between houses and die; family lines mix', () => {
  const st = prepared(8);
  demonstrate(st, 0, [1, 2], 'Ama');
  assert.equal(st.lines.length, 6);
  assert.ok(st.people.length >= 18);
  assert.ok(st.people.every((p) => p.lines.length === 1 && st.households.some((h) => h.id === p.hid)));
  let mixed = 0, alive = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const s2 = prepared(seed);
    demonstrate(s2, 0, [1, 2], 'Ama');
    runYears(s2, 80);
    if (!isAlive(s2)) continue;
    alive++;
    const year = yearOf(s2);
    assert.ok(s2.stats.births > 0 && s2.stats.weddings > 0);
    assert.ok(s2.people.every((p) => year - p.born < 110), 'nobody lives for ever');
    assert.ok(s2.people.every((p) => s2.households.some((h) => h.id === p.hid)), 'everyone lives in a house');
    for (const p of s2.people) if (p.spouse !== null) assert.equal(s2.people.find((q) => q.id === p.spouse).spouse, p.id);
    for (const h of s2.households) assert.equal(h.size, s2.people.filter((p) => p.hid === h.id).length);
    if (s2.people.some((p) => p.lines.length >= 2)) mixed++;
  }
  assert.ok(alive >= 8 && mixed >= alive - 1, `alive ${alive}, with mixed lines ${mixed}`);
});

test('a planned match joins two lines and their child can work out a new idea, traceably', () => {
  let traced = 0, kept = 0, tried = 0;
  for (let seed = 1; seed <= 60 && traced < 3; seed++) {
    const st = createSim(seed);
    buildPlot(st, LOW[0], 'Ama'); buildPlot(st, LOW[1], 'Ama'); buildPlot(st, RIDGE[0], 'Ama'); buildRidgeStore(st, 'Ama');
    demonstrate(st, 0, [1, 2], 'Ama', 'seed');
    demonstrate(st, 0, [], 'Ama', 'dry'); // house 0 keeps drying
    demonstrate(st, 3, [], 'Renn', 'stone'); // house 3 keeps stone
    // Find a child of house 0 and a child of house 3 who can be promised to each other.
    const a = st.people.find((p) => p.hid === 0 && p.spouse === null && p.ideas.dry);
    const b = a && st.people.find((p) => p.hid === 3 && p.ideas.stone && canBetroth(a, p));
    if (!a || !b) continue;
    tried++;
    assert.ok(possibleIdeas(a, b).some((i) => i.id === 'sealed'), 'drying + stone could become a sealed granary');
    assert.ok(!possibleIdeas(a, a).some((i) => i.id === 'sealed'), 'not within one line alone');
    assert.ok(betroth(st, a.id, b.id, 'Ama').ok);
    assert.equal(demonstrate(st, 0, [], 'Ama', 'sealed').ok, false, 'a derived idea cannot be demonstrated');
    runYears(st, 60);
    const married = st.people.some((p) => p.id === a.id && p.spouse === b.id) || st.people.some((p) => p.mother !== null && [p.mother, p.father].includes(a.id) && [p.mother, p.father].includes(b.id));
    if (married) kept++;
    const d = st.discovered.sealed;
    const theirs = d && (d.pid === a.id || d.pid === b.id || (d.parents.includes(a.id) && d.parents.includes(b.id)));
    if (theirs) {
      traced++;
      if (d.pid !== a.id && d.pid !== b.id) assert.ok(d.lines.includes(a.lines[0]) && d.lines.includes(b.lines[0]), 'their child belongs to both lines');
      assert.ok(st.actions.some((x) => x.type === 'betroth' && x.a === a.id && x.b === b.id));
    }
  }
  assert.ok(tried >= 3 && kept >= 1 && traced >= 1, `tried ${tried}, matches kept ${kept}, sealed granary traced to the match ${traced}`);
});

test('ideas die with the last person who holds them; teachers spread them; houses can be moved', () => {
  // One old person is the only keeper of an idea.
  let died = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const st = prepared(seed);
    demonstrate(st, 0, [1, 2, 3, 4, 5], 'Ama');
    const elder = st.people.find((p) => p.hid === 5 && p.spouse !== null);
    elder.born = -72;
    give(elder, 'watch', { root: 'demo', year: 0, by: 'Ama' });
    let lostEvent = false;
    runYears(st, 15, (ev) => ev.forEach((e) => {
      if (e.type !== 'knowledge-lost' || !/Watching/.test(e.text) || lostEvent) return;
      lostEvent = true;
      assert.equal(st.people.filter((p) => p.ideas.watch).length, 0, 'nobody holds it when it is reported lost');
      assert.ok(!st.people.some((p) => p.id === elder.id), 'its keeper has died');
    }));
    if (lostEvent) died++;
  }
  assert.ok(died >= 3, `died with its last keeper in ${died} of 20 runs`);
  const spread = { plain: 0, teacher: 0 };
  for (let seed = 1; seed <= 40; seed++) {
    for (const mode of ['plain', 'teacher']) {
      const st = prepared(seed);
      demonstrate(st, 0, [1, 2], 'Ama');
      demonstrate(st, 0, [], 'Ama', 'watch');
      if (mode === 'teacher') for (const p of st.people.filter((q) => q.hid === 0 && q.ideas.watch)) setCalling(st, p.id, 'teacher', 'Ama');
      runYears(st, 40);
      if (isAlive(st)) spread[mode] += st.people.filter((p) => p.ideas.watch).length;
    }
  }
  assert.ok(spread.teacher > spread.plain, `holders after 40 years: teacher ${spread.teacher} vs ${spread.plain}`);
  const st = createSim(2);
  const slot = st.houses.find((h) => h.elev === 'ridge');
  const food = st.stores.low.food;
  assert.ok(moveHousehold(st, 0, slot.id, 'Ama').ok);
  assert.equal(st.houses[slot.id].hid, 0);
  assert.equal(st.stores.low.food, food - BALANCE.people.moveCost);
});
