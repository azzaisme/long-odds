import { Worker } from 'node:worker_threads';
import { test, assert, CROPS, CUSTOMS, LOW, PRACTICES, RIDGE, buildPlot, buildRidgeStore, createSim, decisionCount, demonstrate, hashState, holders,
  isAlive, runYears, setCustom } from './helpers.mjs';

test('each practice, custom and crop changes outcomes across seeds', async () => {
  const changes = [
    ['none'],
    ...PRACTICES.filter((x) => x.id !== 'seed').map((p) => ['practice', p.id]),
    ...CUSTOMS.flatMap((c) => c.options.flatMap((_, i) => (i === c.base ? [] : [['custom', c.id, i]]))),
    ...CROPS.filter((x) => x.id !== 'grain').map((c) => ['crop', c.id]),
  ];
  // Half the changes on each of two threads.
  const half = (n) => new Promise((done, fail) => new Worker(new URL('./futures-worker.mjs', import.meta.url), { workerData: changes.filter((_, i) => i % 2 === n) }).on('message', done).on('error', fail));
  const outcomes = new Set((await Promise.all([half(0), half(1)])).flat());
  assert.equal(outcomes.size, changes.length, 'every single decision produced a different set of futures');
  const n = decisionCount(6, 16);
  assert.ok(n.practices + n.customs + n.crops >= 100);
});

test('practices spread and can be lost; customs drift back; the same decisions replay identically', () => {
  let lost = 0, spread = 0, drifted = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const make = () => {
      const st = createSim(seed);
      buildPlot(st, LOW[0], 'Ama'); buildPlot(st, RIDGE[0], 'Ama'); buildRidgeStore(st, 'Ama');
      demonstrate(st, 0, [1, 2], 'Ama');
      demonstrate(st, 0, [], 'Ama', 'dry');
      setCustom(st, 'reserve', 3, 'Ama');
      setCustom(st, 'fields', 3, 'Ama');
      return st;
    };
    const st = make();
    runYears(st, 300, (ev) => ev.forEach((e) => { if (e.type === 'custom-drift') drifted++; }));
    const twin = make();
    runYears(twin, 300);
    assert.equal(hashState(st), hashState(twin));
    if (!isAlive(st)) continue;
    const n = holders(st, 'dry');
    if (n === 0) lost++;
    if (n > 1) spread++;
  }
  assert.ok(lost > 1 && spread > 3 && drifted > 5, `lost ${lost}, spread ${spread}, drifted ${drifted}`);
});
