// The mountain's bets. It looks at futures of the valley as the god finds it on arrival, sets a
// price for each jump, and does not look again: whatever the god does in the visit is his edge.
// Futures are clones with their own dice, so pricing never touches the valley itself.
import { BALANCE } from './balance.js';
import { hashSeed, makeRng } from './rng.js';
import { BET, IDEAS, IDEA } from './decisions.js';
import { cloneSim, runYears, yearOf, isAlive, builtPlots, forestCover } from './sim.js';
import { fill } from './omens.js';

// --- what a jump is judged by ---------------------------------------------------------------
// Some bets turn on what happened along the way. `watch` keeps count from the events.
export const startWatch = () => ({ left: 0, sparks: 0 });
export function note(watch, events) {
  for (const e of events) {
    if (e.type === 'leave') watch.left += e.n;
    else if (e.type === 'idea') watch.sparks++;
  }
}
export function outcome(st, watch, B = BALANCE) {
  const year = yearOf(st);
  let mask = 0;
  let born = Infinity;
  const lines = new Set();
  for (const p of st.people) {
    mask |= p.mask;
    if (p.born < born) born = p.born;
    for (const l of p.lines) lines.add(l);
  }
  return {
    alive: isAlive(st), homes: st.households.length, people: st.people.length, stage: st.civ.stage,
    food: st.stores.low.food + st.stores.ridge.food, seed: st.stores.ridge.seed, mask, lines,
    west: forestCover(st, 'west', B), east: forestCover(st, 'east', B), gameWest: st.forest.game.west, gameEast: st.forest.game.east,
    bridge: !!st.bridge.built, fields: builtPlots(st).filter((p) => p.state !== 'damaged').length,
    ridge: st.civ.stage >= 4 ? 0 : st.households.filter((h) => h.house >= 0 && st.houses[h.house].elev === 'ridge').length,
    old: st.people.length ? year - born : 0, left: watch.left, sparks: watch.sparks,
  };
}

// Each test reads one outcome. `n` tests can be met by any number, so the mountain picks one.
const T = {
  alive: { ok: (o) => o.alive },
  long: { ok: (o) => o.alive },
  homes: { of: (o) => o.homes, min: 3 },
  people: { of: (o) => o.people, min: 12, round: 5 },
  stage: { of: (o) => o.stage, min: 1 },
  food: { of: (o) => o.food, min: 10, round: 5 },
  seed: { of: (o) => o.seed, min: 3, when: (st) => st.stores.ridge.built },
  fields: { of: (o) => o.fields, min: 3 },
  ridge: { of: (o) => o.ridge, min: 1, when: (st) => st.civ.stage < 3 },
  old: { of: (o) => o.old, min: 70, round: 5 },
  lines: { of: (o, bet) => bet.lines.filter((l) => o.lines.has(l)).length, min: 2 },
  line: { ok: (o, bet) => o.alive && o.lines.has(bet.line) },
  idea: { ok: (o, bet) => o.alive && (o.mask & IDEA[bet.idea].bit) !== 0 },
  trees: { ok: (o, bet) => o.alive && o[bet.side] >= 0.5 },
  game: { ok: (o, bet) => o.alive && (bet.side === 'west' ? o.gameWest : o.gameEast) >= 1 },
  bridge: { ok: (o) => o.alive && o.bridge, when: (st) => st.bridge.built || st.bridge.plan },
  fed: { ok: (o) => o.alive && o.left === 0 },
  spark: { ok: (o) => o.alive && o.sparks > 0, when: (st) => st.discoveries.length < IDEAS.length - 6 },
};
export const wins = (bet, o) => (T[bet.id].ok ? T[bet.id].ok(o, bet) : o.alive && T[bet.id].of(o, bet) >= bet.n);
// How a bet stands at this moment, for the line shown during a jump: { ok, now, need }.
export function standing(bet, o) {
  const t = T[bet.id];
  return t.ok ? { ok: t.ok(o, bet), now: null, need: null } : { ok: wins(bet, o), now: Math.floor(t.of(o, bet)), need: bet.n };
}

// --- futures --------------------------------------------------------------------------------
// A few years at a time, for a page that has no other thread to do it on.
export function* glimpse(st, years, i, tag, B = BALANCE) {
  const c = cloneSim(st);
  c.rng.a = hashSeed(tag, st.seed, st.tick, years, i);
  c.bet = null;
  const watch = startWatch();
  for (let y = 0; y < years; y += 5) {
    runYears(c, Math.min(5, years - y), (ev) => note(watch, ev), B);
    yield;
  }
  return outcome(c, watch, B);
}
export function future(st, years, i, tag, B = BALANCE) {
  const g = glimpse(st, years, i, tag, B);
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// --- pricing --------------------------------------------------------------------------------
// N to 1 for something that happened in `k` of `n` futures.
export function price(k, n, streak = 0, B = BALANCE) {
  const p = (k + 0.5) / (n + 1);
  const pays = ((1 - p) / p) * (B.bets.share - B.bets.sour * Math.min(5, streak));
  return B.bets.ladder.reduce((best, x) => (Math.abs(Math.log(x / pays)) < Math.abs(Math.log(best / pays)) ? x : best));
}

const STAGE = ['hamlet', 'village', 'town', 'city', 'Hold'];
const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const roofs = (n) => `${COUNT[n] || n} roof${n === 1 ? '' : 's'}`;
const words = (st, bet) => ({
  n: bet.n >= 1000 ? `${Math.floor(bet.n / 1000)},${String(bet.n % 1000).padStart(3, '0')}` : bet.n, name: bet.line === undefined ? '' : st.lines[bet.line].name, idea: bet.idea ? IDEA[bet.idea].name.toLowerCase() : '', side: bet.side, stage: STAGE[bet.n] || '', roofs: roofs(st.households.length),
});

// Every bet worth making on this set of futures, with how often it came off.
function candidates(st, futures, B) {
  const n = futures.length;
  const alive = futures.filter((o) => o.alive).length;
  const out = [];
  const add = (bet) => {
    const k = futures.filter((o) => wins(bet, o)).length;
    // Something true of nearly every future with anyone in it is only a wordy way to say "anyone".
    if (bet.id !== 'alive' && (k > alive * 0.9 || !k)) return;
    if ((k + 0.5) / (n + 1) <= B.bets.likely) out.push({ ...bet, k });
  };
  add({ id: 'alive' });
  const living = [...new Set(st.people.flatMap((p) => p.lines))].sort((a, b) => a - b);
  for (const id of Object.keys(T)) {
    const t = T[id];
    if (id === 'alive' || id === 'long' || (t.when && !t.when(st))) continue;
    if (t.of) {
      const lines = id === 'lines' ? living : undefined;
      const seen = futures.map((o) => (o.alive ? t.of(o, { lines }) : 0)).sort((a, b) => b - a);
      // The number reached in about one future in fourteen, a fifth, a third and two fifths of them.
      for (const share of [0.07, 0.18, 0.3, 0.42]) {
        let v = Math.floor(seen[Math.floor(share * n)] + 1e-9);
        if (t.round) v = Math.ceil(v / t.round) * t.round;
        if (v >= t.min && (id !== 'stage' || v > 0) && !out.some((b) => b.id === id && b.n === v)) add({ id, n: v, lines });
      }
    } else if (id === 'line') for (const line of living) add({ id, line });
    else if (id === 'idea') for (const idea of IDEAS) { if (st.people.some((p) => p.mask & idea.bit)) add({ id, idea: idea.id }); }
    else if (id === 'trees' || id === 'game') for (const side of ['west', 'east']) add({ id, side });
    else add({ id });
  }
  return out;
}

// Of the three stones on a visit one is steady, one middling and one a long shot, and which is which
// is up to the valley's own dice.
const BANDS = [[0.33, 1], [0.14, 0.33], [0, 0.14]];
const band = (st, years, B) => {
  const at = B.bets.years.indexOf(years);
  const h = hashSeed('stones', st.seed, st.tick);
  const order = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]][h % 6];
  return BANDS[order[at]] || BANDS[1];
};

// One bet on a jump of `years`, chosen by the valley's own dice: likelier to be something it has
// not offered lately. `again` counts how often the god has asked for another; each time it is one
// not yet heard this visit. `more` says how many of those are left.
export function offer(st, years, futures, again = 0, B = BALANCE) {
  const n = futures.length;
  const [lo, hi] = band(st, years, B);
  const list = candidates(st, futures, B).map((b) => {
    const p = b.k / n;
    const w = (p >= lo && p < hi ? 1 : 0.06) * (p < 0.03 ? 0.3 : 1) * (b.id === 'alive' ? 3 : b.id === 'line' || b.id === 'idea' || b.n !== undefined ? 0.45 : 1) * (st.bets.recent.includes(b.id) ? 0.12 : 1);
    return { b, w };
  });
  const alive = futures.filter((o) => o.alive).length;
  if (!list.length) return { years, none: true, alive, of: n };
  const rand = makeRng(hashSeed('bet', st.seed, st.tick, years, again));
  let pick = null;
  for (let i = 0; i <= again && list.length; i++) {
    let r = rand() * list.reduce((a, x) => a + x.w, 0);
    pick = list.find((x) => (r -= x.w) < 0) || list[0];
    // Set aside the whole kind, so that asking again never brings "31 people" after "32 people".
    for (let j = list.length - 1; j >= 0; j--) if (list[j] === pick || (list[j].b.id === pick.b.id && pick.b.n !== undefined)) list.splice(j, 1);
  }
  const { k, ...bet } = pick.b;
  // Nobody left in any future it looked at: a flat price for each length, whatever the count.
  return dress(st, { ...bet, years, k, of: n, alive, more: list.length, pays: alive ? price(k, n, st.bets.streak, B) : B.bets.hopeless[years] });
}
// What the mountain has left to pay with. It goes on betting after that, with what it can borrow.
export const purse = (st, B = BALANCE) => Math.max(0, B.bets.purse - st.won);
// The Long Bet: offered once the Hold stands, or once the mountain has nothing left to lose.
export const longReady = (st, B = BALANCE) => !st.asleep && !st.fate && (st.civ.stage >= 4 || purse(st, B) === 0);
export const longOffer = (st, B = BALANCE) => dress(st, { id: 'long', years: B.long.years, k: null, of: null, pays: null });

export function dress(st, bet, B = BALANCE) {
  const w = words(st, bet);
  const { claim, says } = BET[bet.id];
  // Its remark is one of a few. The same kind of bet on two stones never gets the same one.
  const list = Array.isArray(says) ? says : says[bet.years];
  const remark = list[(hashSeed('says', st.seed, st.tick, bet.id) + Math.max(0, B.bets.years.indexOf(bet.years))) % list.length];
  return { ...bet, claim: capital(fill(claim, w)), says: capital(fill(remark, w)) };
}
const capital = (s) => s[0].toUpperCase() + s.slice(1);

// --- placing and settling -------------------------------------------------------------------
export function placeBet(st, bet, stake, by, B = BALANCE) {
  if (st.bet) return { ok: false, text: 'There is a bet on already.' };
  const long = bet.id === 'long';
  const put = long ? st.belief : Math.max(0, Math.min(st.belief, Math.round(stake)));
  if (put < 1 && !long) return { ok: false, text: 'There is nothing to put on it.' };
  st.belief -= put;
  st.bet = { ...bet, stake: put, from: yearOf(st) };
  st.bets.made++;
  st.bets.recent = [bet.id, ...st.bets.recent].slice(0, 3);
  if (long) {
    const span = B.long.to - B.long.from;
    st.long = { year: yearOf(st) + B.long.from + Math.floor(makeRng(hashSeed('long', st.seed, st.tick))() * span), struck: 0, done: false, faith: Math.min(1, put / Math.max(1, st.people.length)) };
  }
  st.actions.push({ year: yearOf(st), type: 'bet', by, bet: bet.id, stake: put, pays: bet.pays, years: bet.years });
  return { ok: true, text: `${put} on it.` };
}
// One person can hold one belief: what they cannot hold is not paid.
export function gain(st, n) {
  st.belief = Math.round(st.belief);
  const room = Math.max(0, st.people.length - st.belief);
  const got = Math.min(room, n);
  st.belief += got;
  return got;
}
export function settle(st, watch, B = BALANCE) {
  const bet = st.bet;
  if (!bet) return null;
  st.bet = null;
  const o = outcome(st, watch, B);
  const won = wins(bet, o);
  const prize = won && bet.pays ? bet.stake * bet.pays : 0;
  let paid = 0;
  if (won) {
    st.bets.won++;
    st.bets.streak++;
    st.bets.best = Math.max(st.bets.best, bet.pays || 0);
    // It pays in believers, and is only out by as many as there turned out to be room for.
    paid = Math.max(0, gain(st, bet.stake + prize) - bet.stake);
    st.won += paid;
    if (bet.id === 'long') st.asleep = true;
  } else st.bets.streak = 0;
  return { bet, won, prize, paid, ...standing(bet, o) };
}
