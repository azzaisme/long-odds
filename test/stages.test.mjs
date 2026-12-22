import { test, assert, createSim, isAlive, playVisit, runYears, yearOf } from './helpers.mjs';

test('a thriving settlement grows through the stages into the Hold, which houses everyone', () => {
  let holds = 0, lowHolds = 0;
  for (let seed = 1; seed <= 60; seed++) {
    for (const name of ['practices + stone bridge', 'lowland only']) {
      const st = createSim(seed);
      for (const [v, y] of [1, 10, 100, 100].entries()) if (isAlive(st)) { playVisit(st, name, v); runYears(st, y); }
      for (let y = 0; y < 1000 && isAlive(st) && st.civ.stage < 4; y += 20) runYears(st, 20);
      if (st.civ.reached[4] === null) continue;
      if (name === 'lowland only') { lowHolds++; continue; }
      if (!isAlive(st) || st.civ.stage < 4) continue;
      holds++;
      assert.ok(st.civ.reached[3] <= st.civ.reached[4]);
      runYears(st, 25);
      if (!isAlive(st)) continue;
      assert.ok(st.households.every((h) => h.house === -1 && h.knows), 'every household lives in the Hold and keeps seed');
      const known = new Set(st.people.flatMap((p) => Object.keys(p.ideas)));
      assert.ok(st.people.filter((p) => yearOf(st) - p.born >= 16).every((p) => Object.keys(p.ideas).length === known.size), 'everyone grown in the Hold is taught everything it knows');
      assert.ok(st.houses.every((h) => h.state !== 'home'));
      assert.ok(st.stats.peakHouseholds > 24, 'more households than the old houses could hold');
    }
  }
  assert.ok(holds >= 4, `Holds: ${holds}`);
  assert.ok(lowHolds < holds / 4, `lowland-only Holds: ${lowHolds}`);
});
