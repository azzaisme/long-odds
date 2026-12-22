// Runs a list of single changes to one fixed opening over many seeds, on its own thread.
import { parentPort, workerData } from 'node:worker_threads';
import { createSim, buildPlot, buildRidgeStore, demonstrate, setCustom, setCrop, runYears, isAlive, LOW, RIDGE } from './helpers.mjs';

const apply = {
  none: () => {},
  practice: (st, id) => demonstrate(st, 0, [1, 2], 'Ama', id),
  custom: (st, id, i) => setCustom(st, id, i, 'Ama'),
  crop: (st, id) => (setCrop(st, LOW[0], id, 'Ama'), setCrop(st, RIDGE[0], id, 'Ama')),
};
// Survival to year 311 with one extra decision added to a fixed opening.
function run([kind, id, i]) {
  let alive = 0, food = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const st = createSim(seed);
    buildPlot(st, LOW[0], 'Ama'); buildPlot(st, RIDGE[0], 'Ama'); buildRidgeStore(st, 'Ama');
    demonstrate(st, 0, [1, 2], 'Ama');
    apply[kind](st, id, i);
    let harvest = 0;
    for (const y of [1, 10, 100, 200]) runYears(st, y, (ev) => ev.forEach((e) => { if (e.type === 'harvest') harvest += e.food; }));
    if (isAlive(st)) alive++;
    food += harvest;
  }
  return JSON.stringify({ alive, food });
}
parentPort.postMessage(workerData.map(run));
