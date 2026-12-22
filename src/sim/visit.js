// What waits for the god when he steps back into the valley: the bet settled, belief for having
// come back at all, a statue that may no longer look like him, and people who want things.
import { BALANCE } from './balance.js';
import { hashSeed, makeRng } from './rng.js';
import { CARVED, IDOL, IDOLS } from './decisions.js';
import { yearOf, isAlive } from './sim.js';
import { gain, settle } from './bets.js';
import { makeAsks } from './asks.js';
import { fill, idolFx, partOf } from './omens.js';

// Steps between the listed jump lengths are read as the longest one reached.
const byYears = (table, years) => table[Object.keys(table).map(Number).filter((y) => y <= years).pop()] || 0;

export function arrive(st, years, watch, B = BALANCE) {
  const settled = settle(st, watch, B);
  const report = { settled, awe: 0, idol: null };
  st.asks = [];
  if (!isAlive(st)) return report;
  st.belief = Math.min(Math.round(st.belief), st.people.length);
  report.awe = gain(st, Math.round(st.households.length * byYears(B.belief.perHouse, years) * (1 + idolFx(st, 'awe'))));
  if (!st.fate) {
    const rand = makeRng(hashSeed('idol', st.seed, st.tick));
    if (rand() < byYears(B.idol.chance, years)) report.idol = remember(st, years, rand);
  }
  st.asks = makeAsks(st, years, B);
  return report;
}

function remember(st, years, rand) {
  const left = yearOf(st) - years; // the year he was last here
  const spoken = st.prophet && st.prophet.until >= left && rand() < 0.6;
  const shapes = IDOLS.filter((i) => i.id !== 'self' && i.id !== 'prophet' && i.id !== st.idol.shape);
  const shape = spoken ? 'prophet' : shapes[Math.floor(rand() * shapes.length)].id;
  const did = [...new Set(st.actions.filter((a) => a.year === left).map((a) => (a.type === 'demonstrate' ? a.practice : a.type)))];
  const lines = CARVED[did.length ? did[Math.floor(rand() * did.length)] : 'none'] || CARVED.none;
  st.idol = { shape, year: yearOf(st), name: spoken ? st.prophet.name : null, words: lines[Math.floor(rand() * lines.length)] };
  return st.idol;
}
export const idolName = (idol) => fill(IDOL[idol.shape].name, { name: idol.name });
export const idolSees = (idol) => fill(IDOL[idol.shape].sees, { name: idol.name });

// The god stands beside the statue until they see it.
export function showFace(st, by, B = BALANCE) {
  if (st.idol.shape === 'self') return { ok: false, text: 'It is already a fair likeness.' };
  const cost = partOf(st, B.belief.face);
  if (st.belief < cost) return { ok: false, text: 'They do not believe in you enough for that.' };
  st.belief -= cost;
  const was = idolName(st.idol);
  st.idol = { shape: 'self', year: yearOf(st), name: null, words: st.idol.words };
  st.actions.push({ year: yearOf(st), type: 'face', by });
  return { ok: true, text: `You stood beside it until they saw it. Somebody took down ${was}.` };
}
