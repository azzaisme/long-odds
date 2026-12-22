// Runs a jump ahead on a copy and picks out the moments worth slowing down for, then turns them
// into a pace: which season it is at each point of the thirty seconds. No browser code here.
import { cloneSim, isAlive, step, yearOf } from '../sim/sim.js';

// How much each kind of event matters to somebody watching, 0 to 10.
const WEIGHT = {
  collapse: 10, eruption: 9, omen: 9, stage: 8, thread: 6, raid: 7, fire: 7, fever: 7, feud: 6, flight: 5, blight: 6, age: 6, idea: 5,
  bridge: 5, 'bridge-lost': 5, stranded: 2, 'knowledge-lost': 5, 'stage-down': 5, tornado: 6, landslide: 4, rumble: 5, erode: 4, recovery: 4, store: 4,
  'forest-gone': 4, 'game-gone': 3, newcomers: 2, settle: 0,
};
const weigh = (e) => {
  if (e.type === 'flood') return [0, 0, 3.5, 7][e.level];
  if (e.type === 'flight') return Math.min(7, 2 + e.n);
  if (e.type === 'leave') return Math.min(6, e.n);
  if (e.type === 'eruption' && !e.severe && !e.long) return 6;
  return WEIGHT[e.type] || 0;
};
const MOST = { 1: 0, 10: 5, 100: 7, 1000: 8 }; // moments to a jump

export function scout(st, years) {
  const c = cloneSim(st);
  const from = c.tick;
  const all = [];
  let died = null;
  let last = null;
  for (let t = 0; t < years * 4; t++) {
    if (isAlive(c)) last = c.people.filter((p) => yearOf(c) - p.born >= 6).sort((a, b) => a.born - b.born).map((p) => ({ name: p.name, sex: p.sex, born: p.born, ideas: Object.keys(p.ideas) }));
    for (const e of step(c)) {
      const w = weigh(e);
      if (w > 0) all.push({ tick: t, type: e.type, year: e.year, w, omen: e.omen, side: e.side, level: e.level, stage: e.stage, n: e.n });
    }
    if (!isAlive(c)) {
      died = t;
      break;
    }
  }
  return { ...choose(all, years), died, last: died === null ? null : last.slice(0, 3), from };
}

// The best few, never two in the same breath: of neighbours only the weightier is kept.
export function choose(all, years) {
  const apart = { 1: 1, 10: 3, 100: 14, 1000: 90 }[years] || 1;
  const picked = [];
  for (const m of [...all].sort((a, b) => b.w - a.w || a.tick - b.tick)) {
    if (picked.length >= (MOST[years] || 0)) break;
    if (picked.every((p) => Math.abs(p.tick - m.tick) >= apart)) picked.push(m);
  }
  return { moments: picked.sort((a, b) => a.tick - b.tick) };
}

// A share of the thirty seconds (0 to 1) in, a share of the jump out. Seasons near a moment last
// longer; the years after everyone has gone are hurried through; the last stretch slows again.
export function makePace(total, plan) {
  if (total <= 4 || !plan) return (u) => u;
  const w = new Float64Array(total).fill(1);
  const { moments, died } = plan;
  const live = died === null ? total : died + 1;
  // However early the end comes, the living get at least seven tenths of the time.
  if (live < total) w.fill(Math.min(1, (live * 0.42) / (total - live)), live);
  const base = w.reduce((a, b) => a + b, 0);
  const wide = Math.max(1, Math.min(10, Math.round(total / 60)));
  const slow = (tick, share) => {
    const lo = Math.max(0, tick - wide);
    const hi = Math.min(total - 1, tick + wide);
    let sum = 0;
    for (let i = lo; i <= hi; i++) sum += 1 - Math.abs(i - tick) / (wide + 1);
    for (let i = lo; i <= hi; i++) w[i] += ((1 - Math.abs(i - tick) / (wide + 1)) / sum) * share * base;
  };
  for (const m of moments) slow(m.tick, 0.055 + 0.011 * m.w);
  if (died === null) slow(total - 1, 0.09);
  // Time at which each season starts, as a share of the whole.
  const at = new Float64Array(total + 1);
  for (let i = 0; i < total; i++) at[i + 1] = at[i] + w[i];
  const all = at[total];
  const pace = (u) => {
    if (u <= 0) return 0;
    if (u >= 1) return 1;
    const x = u * all;
    let lo = 0;
    let hi = total;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (at[mid] <= x) lo = mid;
      else hi = mid;
    }
    return Math.min(1, (lo + (x - at[lo]) / w[lo]) / total);
  };
  pace.when = (tick) => at[Math.max(0, Math.min(total, tick))] / all; // and back: the share of time at which a season comes
  return pace;
}
