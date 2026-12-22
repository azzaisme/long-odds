import { test, assert, BALANCE, BETS, RIDGE, arrive, buildPlot, buildRidgeStore, createSim, demonstrate, future, hashState, isAlive, leaveOmen, longOffer, longReady, purse,
  note, offer, outcome, placeBet, playVisit, prepared, price, runYears, settle, standing, startWatch, wins, yearOf } from './helpers.mjs';

const look = (st, years, n = 24, tag = 'price') => Array.from({ length: n }, (_, i) => future(st, years, i, tag));

test('pricing a jump leaves the valley untouched, and the same valley gets the same bet', () => {
  for (const seed of [2, 5, 9]) {
    const st = prepared(seed);
    playVisit(st, 'mixed + store + practices', 0);
    runYears(st, 10);
    if (!isAlive(st)) continue;
    const before = hashState(st);
    const a = offer(st, 10, look(st, 10));
    const b = offer(st, 10, look(st, 10));
    assert.deepEqual(a, b);
    assert.equal(hashState(st), before);
    const futures = look(st, 10);
    const heard = new Set([a.claim]);
    for (let i = 1, last = a; !last.none && last.more; i++) {
      const next = offer(st, 10, futures, i);
      assert.ok(!heard.has(next.claim) && next.more < last.more, `asking again brings something else, not ${next.claim}`);
      heard.add(next.claim);
      last = next;
    }
  }
});

test('every bet offered can be read aloud, pays more than nothing, and was not a certainty', () => {
  const kinds = new Set();
  for (let seed = 1; seed <= 24; seed++) {
    const st = createSim(seed);
    for (const [v, y] of [10, 100].entries()) if (isAlive(st)) { playVisit(st, 'practices + timber bridge', v); playVisit(st, 'practices + timber bridge', 1); runYears(st, y); }
    if (!isAlive(st)) continue;
    const futures = look(st, 10, 30);
    for (let again = 0; again < 5; again++) {
      const o = offer(st, 10, futures, again);
      if (o.none) continue;
      kinds.add(o.id);
      assert.ok(!/[{}]|undefined|NaN/.test(o.claim + o.says), `${o.claim} / ${o.says}`);
      assert.ok(BALANCE.bets.ladder.includes(o.pays) || o.pays === BALANCE.bets.hopeless[10]);
      assert.ok(o.k / o.of <= BALANCE.bets.likely + 0.03);
      if (o.alive) assert.equal(futures.filter((f) => wins(o, f)).length, o.k);
    }
  }
  assert.ok(kinds.size >= 8, `kinds of bet seen: ${[...kinds].join(', ')}`);
  assert.equal(new Set(BETS.map((b) => b.id)).size, BETS.length);
});

test('longer odds for rarer things, and worse ones for a god who keeps winning', () => {
  const steps = [2, 5, 10, 20, 40, 60].map((k) => price(k, 120));
  for (let i = 1; i < steps.length; i++) assert.ok(steps[i] <= steps[i - 1], steps.join(' '));
  assert.ok(steps[0] > 20 && steps[5] === 1);
  assert.ok(price(12, 120, 5) < price(12, 120, 0));
});

test('a bet is paid at its price, a lost one costs the stake, and people can only believe so much', () => {
  const st = prepared(3);
  st.belief = 10;
  const bet = { id: 'homes', n: 1, years: 1, pays: 4, claim: 'x', says: 'y' };
  assert.ok(placeBet(st, bet, 6, 'you').ok);
  assert.equal(st.belief, 4);
  assert.equal(placeBet(st, bet, 1, 'you').ok, false, 'one bet at a time');
  const r = settle(st, startWatch());
  assert.equal(r.won, true);
  assert.equal(r.prize, 24);
  assert.equal(st.belief, Math.min(st.people.length, 4 + 6 + 24));
  assert.deepEqual([r.paid, st.won], [st.belief - 4 - 6, st.belief - 4 - 6], 'the mountain is out by what they could hold');
  placeBet(st, { ...bet, n: 99 }, 5, 'you');
  const had = st.belief;
  const lost = settle(st, startWatch());
  assert.deepEqual([lost.won, lost.now, lost.need, st.belief, st.bets.streak], [false, st.households.length, 99, had, 0]);
  assert.equal(settle(st, startWatch()), null);
});

test('the line shown during a jump agrees with the verdict at the end of it', () => {
  let n = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const st = prepared(seed);
    playVisit(st, 'practices + timber bridge', 0);
    const o = offer(st, 10, look(st, 10, 20));
    if (o.none) continue;
    st.belief = 5;
    placeBet(st, o, 5, 'you');
    const watch = startWatch();
    runYears(st, 10, (ev) => note(watch, ev));
    const before = standing(st.bet, outcome(st, watch)).ok;
    assert.equal(settle(st, watch).won, before);
    n++;
  }
  assert.ok(n > 15);
});

test('coming back brings belief, once per house, and never more than there are people', () => {
  const st = prepared(11);
  playVisit(st, 'practices + timber bridge', 0);
  st.idol.shape = 'self';
  const s2 = structuredClone(st);
  assert.equal(arrive(s2, 1, startWatch()).awe, 0, 'a year is not long enough to be missed');
  const s3 = structuredClone(st);
  s3.belief = 0;
  const r = arrive(s3, 100, startWatch());
  assert.equal(r.awe, Math.round(s3.households.length * BALANCE.belief.perHouse[100]));
  s3.belief = 9999;
  arrive(s3, 100, startWatch());
  assert.equal(s3.belief, s3.people.length);
});

test('the Long Bet takes everything, sends the mountain up four summers running, and can be won', () => {
  let won = 0, lost = 0;
  for (let seed = 1; seed <= 24; seed++) {
    const st = createSim(seed);
    for (const [v, y] of [10, 100, 200].entries()) if (isAlive(st)) {
      playVisit(st, 'practices + timber bridge', v);
      playVisit(st, 'practices + timber bridge', Math.max(1, v));
      for (const idea of ['watch', 'stone', 'dry', 'marks']) demonstrate(st, null, st.households.map((h) => h.id), 'you', idea);
      runYears(st, y);
    }
    if (!isAlive(st)) continue;
    assert.equal(purse(st), Math.max(0, BALANCE.bets.purse - st.won));
    assert.equal(longReady(st), st.civ.stage >= 4 || purse(st) === 0);
    st.won = BALANCE.bets.purse;
    assert.equal(longReady(st), true);
    st.belief = st.people.length;
    for (const id of ['winter', 'road']) leaveOmen(st, id, 'you');
    const from = yearOf(st);
    assert.ok(placeBet(st, longOffer(st), 1, 'you').ok);
    assert.equal(st.belief, 0, 'everything');
    const blasts = [];
    runYears(st, 1000, (ev) => { for (const e of ev) if (e.type === 'eruption' && e.long) blasts.push(e.year); });
    const Lg = BALANCE.long;
    if (blasts.length) assert.ok(blasts[0] >= from + Lg.from && blasts[0] < from + Lg.to, `first blast ${blasts[0]} after ${from}`);
    if (isAlive(st)) assert.deepEqual(blasts, [0, 1, 2, 3].map((i) => blasts[0] + i), 'four summers in a row');
    const r = settle(st, startWatch());
    assert.equal(r.won, isAlive(st));
    assert.equal(st.asleep, r.won);
    r.won ? won++ : lost++;
    if (r.won) {
      const quiet = [];
      runYears(st, 300, (ev) => { for (const e of ev) if (e.type === 'eruption' || e.type === 'rumble') quiet.push(e); });
      assert.equal(quiet.length, 0, 'it does not wake again');
      assert.equal(longReady(st), false);
    }
  }
  assert.ok(won >= 2 && lost >= 4, `won ${won}, lost ${lost}`);
});
void RIDGE; void buildPlot; void buildRidgeStore;
