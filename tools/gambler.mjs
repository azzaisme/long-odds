// A scripted god who bets. Two uses:
//   node tools/gambler.mjs story 3          one valley told visit by visit
//   node tools/gambler.mjs sweep 24         many valleys at once: how the bets, belief and omens balance
// Options after that: land=wide  omens=0  bets=0  asks=0  visits=12  quick=1 (fewer futures per price)
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { BALANCE as B } from '../src/sim/balance.js';
import { createSim, runYears, isAlive, yearOf } from '../src/sim/sim.js';
import { playVisit } from '../src/sim/strategies.js';
import { future, offer, placeBet, longReady, longOffer, startWatch, note, wins } from '../src/sim/bets.js';
import { arrive, idolName } from '../src/sim/visit.js';
import { answer } from '../src/sim/asks.js';
import { leaveOmen, omenCost } from '../src/sim/omens.js';
import { makeRng, hashSeed } from '../src/sim/rng.js';
import { OMENS } from '../src/sim/decisions.js';

const args = isMainThread ? process.argv.slice(2) : workerData.args;
const opt = Object.fromEntries(args.filter((a) => a.includes('=')).map((a) => a.split('=')));
const mode = args[0] || 'story';
const n = Number(args[1] || (mode === 'story' ? 3 : 24));
const quick = opt.quick !== '0' && (mode === 'sweep' || opt.quick === '1');
const TRIALS = quick ? { 10: 50, 100: 24, 1000: 8 } : B.bets.trials;

export function run(seed, log = () => {}) {
  const st = createSim(seed, B, opt.land || 'low');
  const out = { seed, visits: 0, bets: [], fired: [], idle: 0, belief: [], asks: [], long: null, years: 0 };
  const rand = makeRng(hashSeed('gambler', seed));
  arrive(st, 0, startWatch());
  for (let v = 0; v < Number(opt.visits || 14) && isAlive(st); v++) {
    out.visits++;
    log(`\n== visit ${v + 1}, year ${yearOf(st)}: ${st.households.length} houses, ${st.people.length} people, ${B.stages.names[st.civ.stage]}, food ${(st.stores.low.food + st.stores.ridge.food).toFixed(0)}, belief ${st.belief}, idol: ${idolName(st.idol)}${st.idol.words ? ` "${st.idol.words}"` : ''}`);
    const futures = Object.fromEntries(B.bets.years.map((y) => [y, Array.from({ length: TRIALS[y] }, (_, i) => future(st, y, i, 'price'))]));
    const offers = B.bets.years.map((y) => offer(st, y, futures[y]));
    for (const o of offers) log(`   ${String(o.years).padStart(4)} years: ${o.none ? 'no bet' : `${o.claim}, ${o.pays} to 1   ("${o.says}")   [${o.k}/${o.of}, alive ${o.alive}]`}`);
    for (let i = 0; i < 2; i++) playVisit(st, 'practices + timber bridge', i ? Math.max(1, v) : v); // about six pieces of work
    if (opt.asks !== '0') st.asks.forEach((a, i) => {
      const o = Math.floor(rand() * a.labels.length);
      const r = answer(st, i, o, 'you');
      out.asks.push(a.id);
      log(`   ASK ${a.title}: "${a.ask}" > ${a.labels[o]} > ${r.text}`);
    });
    if (opt.omens !== '0') for (const id of ['winter', 'river', 'seed', 'dream', 'rain', 'road', 'wind']) {
      if (st.belief - omenCost(st, id) >= (v ? 4 : 1) && leaveOmen(st, id, 'you').ok) log(`   omen: ${OMENS.find((x) => x.id === id).name} (${st.belief} left)`);
    }
    // Survival as he feels it now; the longest jump he thinks is a fair risk.
    const feel = Object.fromEntries(B.bets.years.map((y, i) => {
      const f = Array.from({ length: TRIALS[y] }, (_, j) => future(st, y, j, 'feel'));
      return [y, { live: f.filter((o) => o.alive).length / f.length, bet: offers[i].none ? 0 : f.filter((o) => wins(offers[i], o)).length / f.length }];
    }));
    const long = longReady(st) && opt.long !== '0';
    let years = feel[1000].live >= 0.7 ? 1000 : feel[100].live >= 0.6 ? 100 : 10;
    if (long) years = B.long.years;
    const bet = long ? longOffer(st) : offers[B.bets.years.indexOf(years)];
    const p = long ? null : feel[years].bet;
    const edge = long ? 2 : bet.none ? 0 : p * (bet.pays + 1);
    if (opt.bets !== '0' && edge > 1.1 && (st.belief > 0 || long)) placeBet(st, bet, edge > 2 ? st.belief : Math.ceil(st.belief / 2), 'you');
    log(`   steps out for ${years}. ${st.bet ? `BET ${st.bet.stake} at ${st.bet.pays} to 1 on "${st.bet.claim}" (he gives it ${p === null ? '?' : p.toFixed(2)}, price said ${bet.k === null ? '?' : (bet.k / bet.of).toFixed(2)})` : 'No bet.'} living: ${feel[years].live.toFixed(2)}`);
    const watch = startWatch();
    const from = yearOf(st);
    runYears(st, years, (ev) => {
      note(watch, ev);
      for (const e of ev) {
        if (e.omen) out.fired.push(e.omen);
        if (e.type === 'omen' || e.type === 'thread' || e.type === 'collapse' || e.type === 'stage' || (e.type === 'eruption' && e.p > 2)) log(`      ${e.year}: ${e.text}`);
      }
    });
    const had = st.bet;
    const r = arrive(st, years, watch);
    if (r.settled) {
      out.bets.push({ id: had.id, pays: had.pays, p, price: had.k === null ? null : had.k / had.of, won: r.settled.won, stake: had.stake, years });
      if (had.id === 'long') out.long = r.settled.won;
      log(`   ${r.settled.won ? `WON ${r.settled.prize}` : 'LOST'} on "${had.claim}"${r.settled.now === null ? '' : ` (${r.settled.now} of ${r.settled.need})`}. Belief ${st.belief}, awe ${r.awe}, won so far ${st.won}`);
    }
    out.idle += st.omens.length;
    out.belief.push(st.belief);
    out.years = st.collapse ? st.collapse.year : yearOf(st);
    if (out.long) break;
  }
  if (st.collapse) log(`\nGone in year ${st.collapse.year}: ${st.collapse.cause}`);
  out.stage = st.stats.peakStage;
  out.won = st.won;
  out.alive = isAlive(st);
  return out;
}

if (!isMainThread) parentPort.on('message', (s) => (s === null ? parentPort.close() : parentPort.postMessage(run(s))));
else if (mode === 'story') run(n, console.log);
else {
  const t0 = performance.now();
  const all = [];
  let next = 1;
  await Promise.all(Array.from({ length: Math.min(n, availableParallelism()) }, () => new Promise((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { args } });
    const give = () => (next <= n ? w.postMessage(next++) : (w.postMessage(null), done()));
    w.on('error', fail);
    w.on('message', (r) => (all.push(r), give()));
    give();
  })));
  const mean = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
  const pct = (l) => `${Math.round(100 * mean(l))}%`;
  const bets = all.flatMap((r) => r.bets).filter((b) => b.id !== 'long');
  const years = all.map((r) => r.years).sort((a, b) => a - b);
  console.log(`${n} valleys${opt.land ? ` (${opt.land})` : ''}: median ${years[n >> 1]} years, 100+ ${pct(years.map((y) => +(y >= 100)))}, 1000+ ${pct(years.map((y) => +(y >= 1000)))}; visits ${mean(all.map((r) => r.visits)).toFixed(1)}; peak stage ${[0, 1, 2, 3, 4].map((k) => all.filter((r) => r.stage === k).length).join('/')}`);
  console.log(`bets ${bets.length}: won ${pct(bets.map((b) => +b.won))}; the price gave them ${pct(bets.map((b) => b.price))}, he gave them ${pct(bets.map((b) => b.p))}; mean odds ${mean(bets.map((b) => b.pays)).toFixed(1)} to 1; return per belief staked ${(bets.reduce((a, b) => a + (b.won ? b.stake * (b.pays + 1) : 0), 0) / bets.reduce((a, b) => a + b.stake, 0)).toFixed(2)}`);
  const kinds = {};
  for (const b of bets) (kinds[b.id] ||= []).push(b);
  console.log('  ' + Object.entries(kinds).sort((a, b) => b[1].length - a[1].length).map(([k, l]) => `${k} ${l.filter((b) => b.won).length}/${l.length}`).join(', '));
  const count = (l) => Object.entries(l.reduce((m, x) => ((m[x] = (m[x] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ');
  console.log(`belief on arrival ${mean(all.flatMap((r) => r.belief)).toFixed(1)}; won in all ${mean(all.map((r) => r.won)).toFixed(0)} (best ${Math.max(...all.map((r) => r.won))}); omens fired ${mean(all.map((r) => r.fired.length)).toFixed(1)} a run: ${count(all.flatMap((r) => r.fired))}`);
  console.log(`asks: ${count(all.flatMap((r) => r.asks))}`);
  const longs = all.filter((r) => r.long !== null);
  console.log(`Long Bets taken ${longs.length}, won ${longs.filter((r) => r.long).length}   (${((performance.now() - t0) / 1000).toFixed(0)}s)`);
}
