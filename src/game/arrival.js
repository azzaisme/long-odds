// Coming back. The valley is dark. The mountain says to count, and the lamps come on one house at a
// time; then the sun, and whoever owes belief pays it. If nobody is left, no lamp comes on.
import { isAlive, yearOf } from '../sim/sim.js';
import { summary } from '../sim/risks.js';
import { arrive } from '../sim/visit.js';
import { BALANCE as B } from '../sim/balance.js';
import { purse } from '../sim/bets.js';
import { WORLD, groundHeight } from '../sim/world.js';
import { IDEA } from '../sim/decisions.js';
import { S } from './states.js';
import { because } from './because.js';
import { $, esc, n0, plural, cap, belief, small } from './dom.js';

export class Arrival {
  constructor(game) {
    this.g = game;
    this.el = $('count');
    this.t = 0;
    this.cues = [];
  }
  begin(j, watch) {
    const g = this.g;
    const st = g.sim;
    const { view, sound } = g;
    this.j = j;
    this.alive = isAlive(st);
    this.first = g.book.d.won === 0;
    const had = st.belief;
    const report = arrive(st, j.years, watch);
    this.report = report;
    this.years = this.alive ? yearOf(st) : st.collapse.year;
    this.news = g.tutorial ? { deeds: [], lands: [], statue: null, record: false }
      : g.book.mark({ st, alive: this.alive, year: yearOf(st), years: this.years, jump: j, settled: report.settled }, g.land, g.day);
    this.omens = g.tutorial ? [] : g.book.met(Object.keys(j.seen));
    g.setState(S.ARRIVAL);
    view.sync(st);
    view.syncActors(st, true);
    view.clearChildren();
    view.scenes.clear();
    view.removeActor(-1);
    view.weather = 'none';
    view.water.target = WORLD.waterLevels[0];
    view.setTint(1, 1, 1, 0);
    view.dark = 1;
    view.lampLimit = 0;
    view.dayT = 0.82;
    this.dayRate = 0;
    this.dusk = false;
    this.lift = false;
    this.done = false;
    this.shown = had;
    this.t = 0;
    this.cues = [];
    this.x = Math.max(WORLD.walkMin + 20, Math.min(WORLD.walkMax - 20, g.godX || 560));
    this.home = false;
    view.face.wantLean = view.face.lean = 1;
    view.face.front = true;
    this.frame();
    this.look(0);
    this.el.className = '';
    this.el.innerHTML = `<div id="ct-year">Year ${n0(yearOf(st))}</div><div id="ct-n"></div><div id="ct-bet" hidden></div>`;
    this.el.hidden = false;
    if (g.tutorial || !this.alive) this.nobody();
    else this.somebody();
    sound.low(true);
  }
  at(t, fn) { this.cues.push({ t, fn }); }

  // All the houses in one frame, if that leaves them big enough to see. Otherwise the camera goes
  // along the row as they are counted, and only the dark says how many are still to come.
  frame() {
    const { view } = this.g;
    const l = view.lampSpots;
    const base = view.baseZoom();
    const near = Math.max(1.5, Math.round(base * 1.4) / 2);
    const fit = l.length ? view.viewRect.cw / (l[l.length - 1][0] - l[0][0] + 180) : base;
    this.along = fit < near;
    view.cam.tzoom = this.along ? near : Math.min(base, Math.floor(fit * 2) / 2);
  }
  look(i) {
    const { view } = this.g;
    const l = view.lampSpots;
    const { cam } = view;
    cam.tx = !l.length ? this.x : this.along ? l[Math.min(i, l.length - 1)][0] + (view.viewRect.cw / cam.tzoom) * 0.1 : (l[0][0] + l[l.length - 1][0]) / 2;
    cam.ty = groundHeight(Math.max(WORLD.x0, Math.min(WORLD.x1 - 1, cam.tx))) + 44;
  }

  // ---- somebody is left -----------------------------------------------------------------------
  somebody() {
    const g = this.g;
    const st = g.sim;
    const { view, sound, mountain } = g;
    const n = st.households.length;
    const s = this.report.settled;
    this.at(0.35, () => !st.asleep && mountain.say('count', { mood: 'open', hold: 0.7, now: true }));
    let t = st.asleep ? 0.7 : 1.5;
    const gap = Math.max(0.045, Math.min(0.26, 2.6 / n));
    for (let i = 0; i < n; i++) {
      this.at(t, () => {
        view.lampLimit = i + 1;
        this.look(i + 1);
        sound.lamp(i);
        $('ct-n').textContent = i + 1;
        $('ct-n').classList.toggle('all', i === n - 1);
      });
      t += gap * (i > n - 4 ? 1.5 : 1);
    }
    t += 0.55;
    this.at(t, () => {
      $('ct-n').innerHTML = `${n}<small>${n === 1 ? 'household' : 'households'}, ${st.people.length} people</small>`;
      this.lift = true;
      this.home = true;
      this.dayRate = 30;
      view.addActor(-1, 'god', this.x);
      view.flash(this.x, true);
      view.seedErrands(st);
      sound.appear();
    });
    t += 1.0;
    if (s) {
      this.at(t, () => {
        const el = $('ct-bet');
        el.hidden = false;
        el.innerHTML = `<span>“${esc(s.bet.claim)}”</span>${s.need !== null ? `<span class="read"><b>${n0(s.now)}</b> of ${n0(s.need)} needed</span>` : ''}`;
      });
      t += s.need !== null ? 1.0 : 0.7;
      this.at(t, () => this.settle(s));
      t += s.won ? 2.6 : 2.0;
    }
    if (this.report.awe > 0) {
      this.at(t, () => {
        const to = st.belief;
        const from = to - this.report.awe;
        this.shown = from;
        this.motes(this.report.awe, view.scenes.doors(), () => [this.god().x, groundHeight(this.god().x) + 12], from, to, 'for coming back');
      });
      t += 1.3;
    }
    if (s && s.won && s.bet.id === 'long') return this.at(t + 0.4, () => g.ending.begin());
    this.at(t, () => this.card());
  }
  god() { return this.g.me() || { x: this.x }; }

  settle(s) {
    const g = this.g;
    const st = g.sim;
    const { view, sound, mountain } = g;
    const el = $('ct-bet');
    el.classList.add(s.won ? 'won' : 'lost');
    el.insertAdjacentHTML('beforeend', `<strong>${s.won ? 'Won' : 'Lost'}</strong>`);
    const me = () => [this.god().x, groundHeight(this.god().x) + 12];
    if (s.won) {
      sound.won();
      const to = st.belief - this.report.awe;
      const left = purse(st);
      const owed = s.bet.stake + s.prize;
      const why = s.paid < s.prize ? 'That is everybody. It pays no further' : `${n0(owed)} from the mountain`;
      if (s.bet.id !== 'long') this.motes(owed, () => view.face.mouthAt(), me, this.shown, to, why, left ? `It has ${n0(left)} left` : 'It has nothing left');
      const words = { prize: n0(s.prize), k: s.bet.k, of: s.bet.of, streak: st.bets.streak, pays: s.bet.pays };
      const full = to >= st.people.length;
      const key = s.bet.id === 'long' ? null : this.first ? 'won-first' : s.bet.pays >= 8 ? 'won-big' : st.bets.streak >= 3 ? 'won-streak' : full ? 'won-full' : 'won';
      if (key) mountain.say(key, { words, mood: s.bet.pays >= 8 ? 'wide' : 'open', now: true });
      // How its own purse is doing, as it passes a half, the last of it, and nothing.
      const had = Math.max(0, B.bets.purse - st.won + s.paid);
      const at = [[0, 'purse-none'], [B.bets.purse * 0.2, 'purse-low'], [B.bets.purse * 0.5, 'purse-half']].find(([x]) => left <= x);
      if (at && had > at[0] && s.bet.id !== 'long') mountain.say(at[1], { mood: at[0] ? 'bored' : 'wide' });
    } else {
      sound.lost();
      this.motes(Math.min(24, s.bet.stake), me, () => view.face.mouthAt(), null);
      mountain.say(s.need === null ? 'lost' : s.now >= s.need * 0.85 ? 'lost-close' : 'lost-count', { words: { now: n0(s.now), need: n0(s.need) }, mood: 'pleased', now: true });
    }
  }
  // Belief on its way, with the figure counting along.
  motes(n, from, to, a, b, why, more = '') {
    const { view, sound } = this.g;
    if (a !== null) {
      this.el.querySelector('#ct-bel')?.remove();
      this.el.insertAdjacentHTML('beforeend', `<div id="ct-bel">${belief(a)}<small>${esc(why)}</small>${more ? `<small>${esc(more)}</small>` : ''}</div>`);
    }
    view.scenes.fly(n, typeof from === 'function' ? from : () => from, to, {
      gap: Math.min(0.06, 1.1 / Math.min(40, Math.max(1, n))), time: 0.85,
      each: (share) => {
        sound[a === null ? 'swallow' : 'gather'](share);
        if (a === null) return;
        this.shown = Math.round(a + (b - a) * share);
        const el = this.el.querySelector('#ct-bel .bel');
        if (el) el.textContent = n0(this.shown);
      },
    });
  }

  // ---- nobody ---------------------------------------------------------------------------------
  nobody() {
    const g = this.g;
    const st = g.sim;
    const { view, sound, mountain } = g;
    const c = st.collapse;
    if (!g.tutorial) this.at(0.35, () => mountain.say('count', { mood: 'open', hold: 0.7, now: true }));
    this.at(g.tutorial ? 0.8 : 1.7, () => {
      sound.hollow();
      $('ct-n').innerHTML = '0<small>households</small>';
      $('ct-n').classList.add('none');
    });
    let t = g.tutorial ? 2.4 : 3.4;
    this.at(t, () => {
      this.lift = true;
      this.dusk = true;
      view.setTint(1, 1, 1, 0);
      view.clearActors();
      view.addActor(-1, 'god', this.x);
      view.flash(this.x, true);
      sound.appear();
      view.cam.tx = this.x;
      view.cam.ty = groundHeight(this.x) + 40;
      view.cam.tzoom = view.baseZoom() * (small() ? 1.2 : 1.35);
      this.el.hidden = true;
    });
    t += 1.1;
    const n = c.year;
    this.at(t, () => {
      g.say = { actor: g.me(), text: n < 1 ? 'Nope. Not like that. They didn’t even make it a year.' : `Nope. Not like that. They only made it ${n0(n)} year${n === 1 ? '' : 's'}.` };
      sound.bad();
    });
    t += 2.2;
    this.at(t, () => {
      g.say = null;
      if (g.tutorial) return mountain.say('taught', { mood: 'open', now: true });
      const s = this.report.settled;
      const key = s && s.bet.id === 'long' ? 'long-lost' : this.news.record && this.years >= 30 ? 'dead-record' : (Math.random() < 0.6 && deathOf(c.cause)) || (s ? 'dead' : 'dead-free');
      mountain.say(key, { words: { years: n0(this.years) }, mood: s ? 'pleased' : 'bored', now: true });
    });
    this.at(t + 0.8, () => this.epitaph());
  }

  // ---- what is said about it ------------------------------------------------------------------
  get lastOf() {
    const p = this.g.race.plan && this.g.race.plan.last;
    return p && p.length ? p[0] : null;
  }
  epitaphText() {
    const st = this.g.sim;
    const p = this.lastOf;
    if (!p) return '';
    const all = p.ideas.map((i) => IDEA[i].name.toLowerCase());
    const knew = all.length > 4 ? [...all.slice(0, 2), `${all.length - 2} other things`] : all;
    const list = knew.length > 1 ? `${knew.slice(0, -1).join(', ')} and ${knew[knew.length - 1]}` : knew[0];
    return `The last of them was ${p.name}, ${st.collapse.year - p.born}${list ? `, who knew ${list}` : ', who had been taught nothing in particular'}.`;
  }
  newsHtml() {
    const { deeds, lands, record } = this.news;
    const out = [];
    const names = (list) => list.map((x) => `<b>${esc(x.name)}</b>`).join(', ').replace(/, ([^,]*)$/, ' and $1');
    if (record) out.push('<li class="new">Your longest so far.</li>');
    if (deeds.length === 1) out.push(`<li class="new"><b>${esc(deeds[0].name)}.</b> ${esc(deeds[0].line)}</li>`);
    else if (deeds.length) out.push(`<li class="new">Written in the book: ${names(deeds)}.</li>`);
    if (lands.length === 1) out.push(`<li class="new">Another valley is open: <b>${esc(lands[0].name)}</b>. ${esc(lands[0].line)}</li>`);
    else if (lands.length) out.push(`<li class="new">Other valleys are open: ${names(lands)}.</li>`);
    return out.length ? `<ul class="news">${out.join('')}</ul>` : '';
  }
  // The short version, along the bottom, with the valley behind it.
  card() {
    const g = this.g;
    if (this.done) return;
    this.done = true;
    const st = g.sim;
    const s = summary(st);
    const why = because(st, this.j).slice(0, small() ? 1 : 2);
    const el = $('ruinbar');
    el.classList.remove('end');
    el.innerHTML = `<div class="txt"><b>Year ${n0(s.year)}: ${s.stage >= 4 ? 'the Hold' : `a ${esc(s.stageName.toLowerCase())}`} of ${plural(s.households, 'household')}.</b>${why.length ? `<ul>${why.map((l) => `<li class="${l.cls}">${l.html}</li>`).join('')}</ul>` : ' The seasons went round, and nothing much came of it.'}${this.newsHtml()}</div>
      <span class="btns"><button class="primary" data-act="next">Walk in <kbd>Enter</kbd></button><button data-act="details">What happened</button></span>`;
    el.hidden = false;
    if (g.sim.households.length && this.report.settled === null && !st.asleep && !g.mountain.busy) g.mountain.say(this.j.years === 1 ? 'year-alive' : 'free-alive', { mood: 'bored' });
  }
  epitaph() {
    const g = this.g;
    if (this.done) return;
    this.done = true;
    const c = g.sim.collapse;
    if (!g.tutorial) g.finish(this.years, this.epitaphText());
    const land = this.news.lands[0];
    $('ruinbar').classList.add('end');
    $('ruinbar').innerHTML = `<div class="txt"><b>${n0(c.year)} year${c.year === 1 ? '' : 's'}.</b> ${esc(c.cause)} ${esc(this.epitaphText())}${this.newsHtml()}</div>
      <span class="btns"><button class="primary" data-act="retry">${g.tutorial ? 'Begin for real' : 'Try again'} <kbd>Enter</kbd></button>${land ? `<button data-act="land" data-arg="${land.id}">${esc(land.name)}</button>` : ''}<button data-act="details">What happened</button><button data-act="look">Walk the ruins</button>${g.tutorial ? '' : '<button data-act="share">Copy the result</button><button data-act="title">Title</button>'}</span>`;
    $('ruinbar').hidden = false;
  }

  // ---- each frame -----------------------------------------------------------------------------
  // A key or a tap: on to the next thing.
  skip() {
    if (this.done) return false;
    const next = this.cues.find((c) => !c.did);
    if (next) this.t = Math.max(this.t, next.t);
    return true;
  }
  update(dt) {
    const { view, mountain } = this.g;
    this.t += dt;
    for (const c of this.cues) if (!c.did && c.t <= this.t) (c.did = true), c.fn();
    if (this.lift) {
      view.dark = Math.max(0, view.dark - dt * 0.9);
      if (view.dark === 0) (view.lampLimit = null), (view.face.front = false);
      // Night runs on into morning, and stops there.
      if (!this.dusk && view.dayT > 0.1 && view.dayT < 0.2) this.dayRate = 0.5;
    }
    mountain.resting = this.g.tutorial ? 'shut' : this.g.sim.asleep ? 'asleep' : 'bored';
    const me = this.g.me();
    view.watching = me ? me.x : view.cam.tx;
    // The figures are on the left, so the mountain stands to the right of them.
    const { cw, ch } = view.viewRect;
    view.face.aside = cw > ch ? (cw / view.cam.zoom) * 0.13 : 0;
    if (this.home && me) (view.cam.tx = me.x), (view.cam.ty = groundHeight(me.x) + 26), (view.cam.tzoom = view.baseZoom());
    return this.dusk ? { dusk: 1, sunAt: -0.12, noSmoke: true, camRate: 2 } : { ambient: true, dayRate: this.dayRate, camRate: this.t < 0.3 ? 40 : this.home ? 2 : 4 };
  }
  end() {
    const { view } = this.g;
    view.dark = 0;
    view.lampLimit = null;
    view.face.front = false;
    view.face.wantLean = 0;
    this.cues = [];
    this.el.hidden = true;
    this.g.say = null;
  }
}

const deathOf = (why) => (/eruption|mountain|ash/i.test(why) ? 'dead-eruption' : /flood|river/i.test(why) ? 'dead-flood' : /One thing after another/.test(why) ? 'dead-fear' : /seed|harvest|stores|hunger/i.test(why) ? 'dead-hunger' : null);

// The long version: the line of the bet, what changed, why, and everything that happened.
export function report(g) {
  const st = g.sim;
  const j = g.jump;
  const alive = isAlive(st);
  const a = summary(st);
  const b = j.before;
  const cell = (k, x, y) => `<div><small>${k}</small><b>${x} → ${y}</b></div>`;
  let turning = j.turning;
  let skipped = 0;
  if (turning.length > 12) {
    const weighty = turning.filter((e) => ['idea', 'stage', 'collapse', 'eruption', 'omen', 'thread', 'raid', 'fire', 'fever', 'feud', 'blight', 'age', 'bridge', 'bridge-lost'].includes(e.type));
    const every = Math.ceil(weighty.length / 9);
    const pick = new Set([...turning.slice(0, 2), ...weighty.filter((e, i) => i % every === 0), ...turning.slice(-2)]);
    skipped = turning.length - pick.size;
    turning = turning.filter((e) => pick.has(e));
  }
  const events = turning.length
    ? `<ul>${turning.map((e) => `<li class="ev" data-y="${n0(e.year)}">${esc(e.text)}</li>`).join('')}</ul>${skipped ? `<p class="note">And ${skipped} other things along the way.</p>` : ''}`
    : '<p class="note">Nothing turned the village’s course. The seasons simply went round.</p>';
  const why = [...because(st, j).map((l) => `<li class="${l.cls}">${l.html}</li>`), ...g.traceLines(j).map((l) => `<li class="good">${l}</li>`)];
  const s = g.arrival.report && g.arrival.report.settled;
  const bet = s ? `<p>${esc(cap(s.bet.claim))}${s.bet.pays ? `, at ${s.bet.pays} to 1, with ${belief(s.bet.stake)} on it` : ''}: <b class="${s.won ? 'good' : 'bad'}">${s.won ? 'won' : 'lost'}</b>${s.need !== null ? `. It needed ${n0(s.need)}, and there were ${n0(s.now)}` : ''}.</p>` : '';
  return `
    <h2>Year ${n0(j.from)} to year ${n0(j.to)}</h2>
    ${alive ? '' : `<p><b>Nobody is here.</b> ${esc(st.collapse.cause)} ${esc(g.arrival.epitaphText())}</p>`}${bet}
    <div class="chart"><canvas id="report-tape"></canvas><div id="report-read" class="note"><span class="keysonly">Point at the line to read it.</span><span class="tap">Slide a finger along the line to read it.</span></div></div>
    ${alive ? `<div class="grid">${cell('Households', b.households, a.households)}${cell('People', b.people, a.people)}${cell('Know seed saving', b.knowers, a.knowers)}${cell('Fields', b.fieldsLow + b.fieldsRidge, a.fieldsLow + a.fieldsRidge)}${cell('Seed', n0(b.seedLow + b.seedRidge), n0(a.seedLow + a.seedRidge))}</div>` : ''}
    ${why.length ? `<h3>Why it went this way</h3><ul>${why.join('')}</ul>` : ''}
    <h3>What happened</h3>${events}
    <div class="row"><button class="primary" data-act="undetails">Back <kbd>Esc</kbd></button></div>`;
}
