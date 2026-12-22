// Shared by the test files: everything they import, plot lists, and a few starting positions.
export { default as test } from 'node:test';
export { default as assert } from 'node:assert/strict';
export { BALANCE } from '../src/sim/balance.js';
export { createSim, step, runYears, hashState, cloneSim, yearOf, isAlive, buildPlot, buildRidgeStore, carrySeedUphill, demonstrate, knowers } from '../src/sim/sim.js';
export { Playback } from '../src/sim/playback.js';
export { assessRisks } from '../src/sim/risks.js';
export { future, offer, price, placeBet, settle, startWatch, note, wins, standing, outcome, longReady, longOffer, purse } from '../src/sim/bets.js';
export { leaveOmen, takeOmen, omenCost, partOf } from '../src/sim/omens.js';
export { arrive, showFace } from '../src/sim/visit.js';
export { makeAsks, answer } from '../src/sim/asks.js';
export { threats, courage, mainLine } from '../src/sim/troubles.js';
export { playVisit } from '../src/sim/strategies.js';
export { PLOT_SITES } from '../src/sim/world.js';
export { PRACTICES, CUSTOMS, CROPS, holders, decisionCount } from '../src/sim/decisions.js';
export { setCrop, setCustom, canAfford, betroth, setCalling, moveHousehold } from '../src/sim/sim.js';
export { IDEAS, IDEA, possibleIdeas } from '../src/sim/decisions.js';
export { canBetroth, give } from '../src/sim/people.js';
export { planBridge, fellStand, clearStand, forestCover } from '../src/sim/sim.js';
export { BRIDGE, BRIDGES, WORK_TOUCH, OMENS, IDOLS, ASKS, LANDS, BETS } from '../src/sim/decisions.js';
import { createSim, buildPlot, buildRidgeStore, yearOf } from '../src/sim/sim.js';
import { Playback } from '../src/sim/playback.js';
import { PLOT_SITES } from '../src/sim/world.js';

export const LOW = PLOT_SITES.filter((p) => p.elev === 'low' && !p.far).map((p) => p.id);
export const FAR = PLOT_SITES.filter((p) => p.far).map((p) => p.id);
export const RIDGE = PLOT_SITES.filter((p) => p.elev === 'ridge' && p.stand === undefined).map((p) => p.id);
export const EAST = PLOT_SITES.filter((p) => p.stand !== undefined && !p.far).map((p) => p.id);
export const WEST = PLOT_SITES.filter((p) => p.stand !== undefined && p.far).map((p) => p.id);

export function prepared(seed) {
  const st = createSim(seed);
  buildPlot(st, LOW[0], 'Ama');
  buildPlot(st, RIDGE[0], 'Ama');
  buildRidgeStore(st, 'Ama');
  return st;
}

// Drives a Playback with a synthetic frame clock, as the game loop would.
export function playAt(st, years, frameMs) {
  const pb = new Playback(st, years, 1000);
  let now = 1000;
  let frames = 0;
  while (!pb.finished) {
    now += typeof frameMs === 'function' ? frameMs(frames) : frameMs;
    pb.advance(now);
    frames++;
  }
  return { pb, now, frames };
}
