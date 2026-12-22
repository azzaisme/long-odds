// The thirty seconds of a jump, as something to watch: how the bet stands, what is happening and to
// whom, what the mountain thinks of it, and a tune made of how many of them there are.
import { BALANCE as B } from '../sim/balance.js';
import { WORLD, groundHeight } from '../sim/world.js';
import { yearOf, isAlive, builtPlots, SEASONS } from '../sim/sim.js';
import { Playback } from '../sim/playback.js';
import { startWatch, note } from '../sim/bets.js';
import { courage } from '../sim/troubles.js';
import { IDEA, OMEN } from '../sim/decisions.js';
import { makePace } from './scout.js';
import { Director } from './director.js';
import { Tape } from './tape.js';
import { murmur } from './murmurs.js';
import { $, esc, n0, plural, belief, small } from './dom.js';

const SECONDS = B.playbackMs / 1000;
const GOOD = new Set(['stage', 'idea', 'bridge', 'recovery', 'store', 'newcomers', 'omen', 'age-ends']);
const isGood = (e) => (e.type === 'thread' ? !!e.good : GOOD.has(e.type));
const HEAD = {
  flood: (e) => (e.level === 3 ? 'The great flood' : null),
  eruption: (e) => (e.severe ? 'The mountain' : 'Ash'),
  tornado: () => 'Wind', landslide: () => 'The hill comes down', fire: () => 'Fire', raid: () => 'Raiders', fever: () => 'Fever', feud: () => 'A feud',
  flight: () => 'They have had enough', blight: () => 'Blight', age: (e) => (e.kind === 'cold' ? 'The cold' : 'The dry'),
  stage: (e) => ['', 'A village', 'A town', 'A city', 'The Hold'][e.stage || 1], 'stage-down': () => 'Smaller again',
  idea: (e) => IDEA[e.idea] && IDEA[e.idea].name, bridge: () => 'A bridge', 'bridge-lost': () => 'The bridge goes',
  omen: (e) => OMEN[e.omen].name, thread: (e) => (e.good ? 'Somebody came back' : null), 'knowledge-lost': () => 'Forgotten',
  'forest-gone': () => 'The last tree', collapse: () => 'Nobody',
};
const RANK = { collapse: 9, stage: 7, eruption: 7, omen: 8, thread: 6, idea: 6, raid: 6, fire: 6, fever: 6, feud: 6, blight: 6, age: 6, flight: 5, bridge: 5, 'bridge-lost': 5 };

export class Race {
  constructor(game) {
    this.g = game;
    this.director = new Director(game.view);
    this.tape = new Tape($('tape'));
  }
  // He has stepped out. The clock starts once the years ahead have been scouted.
  begin(jump) {
    const st = this.g.sim;
    this.j = jump;
    this.pb = null;
    this.watch = startWatch();
    this.queue = [];
    this.told = new Set();
    this.capT = 0;
    this.bigT = 0;
    this.tuneT = 0.3;
    this.lowT = 0;
    this.said = 0;
    this.sayT = 0;
    this.cool = {};
    this.silent = this.g.tutorial || st.asleep; // the mountain has not woken yet, or is not going to
    this.peak = Math.max(6, st.households.length);
    this.rate = 0;
    $('captions').innerHTML = '';
    $('pb-head').hidden = true;
    $('pb-big').hidden = true;
    $('pb-hurry').hidden = true;
    $('pb-year').textContent = `Year ${n0(jump.from)}`;
    $('pb-dest').textContent = `→ ${n0(jump.to)}`;
    const bet = st.bet;
    this.bet = bet;
    $('pb-claim').innerHTML = bet ? `${belief(bet.stake)} on <b>${esc(bet.claim.charAt(0).toLowerCase() + bet.claim.slice(1))}</b>${bet.pays ? ` at ${bet.pays} to 1` : ''}<i id="pb-stand"></i>` : '<span class="none">No bet. You are only watching.</span>';
    $('tape').hidden = jump.years === 1; // four seasons make no line
    this.near = null;
    this.tape.begin(st, bet, jump.years * B.ticksPerYear, this.watch);
    this.tape.draw(0);
    this.phase('You step out of the world');
  }
  start(plan, now) {
    const st = this.g.sim;
    const total = this.j.years * B.ticksPerYear;
    const pace = plan ? makePace(total, plan) : null;
    this.plan = plan;
    this.pb = new Playback(st, this.j.years, now, undefined, pace);
    this.director.begin(this.j.years, plan, pace && pace.when ? (tick) => pace.when(tick) * SECONDS : (tick) => (tick / total) * SECONDS);
    // Moments by season, so that the event can be known for one when it comes.
    this.moments = new Map((plan ? plan.moments : []).map((m) => [`${m.tick}|${m.type}`, m]));
    this.startTick = st.tick;
    $('pb-head').hidden = false;
  }
  phase(text) {
    const el = $('pb-phase');
    if (el.textContent !== text) el.textContent = text;
  }
  // The mountain keeps its remarks short and few.
  remark(key, force) {
    const m = this.g.mountain;
    if (this.silent || m.busy || (!force && (this.said >= 3 || this.sayT > 0))) return;
    if (m.say(key, { mood: key === 'race-omen' || key === 'race-good' ? 'wide' : 'open', hold: 1.7 })) (this.said++, (this.sayT = 6));
  }

  onTick(ev, st) {
    const j = this.j;
    const g = this.g;
    note(this.watch, ev);
    const tick = st.tick - 1 - this.startTick;
    for (const e of ev) {
      const k = (j.seen[e.type] = j.seen[e.type] || { n: 0, sum: 0, first: e.year, last: e.year, ev: e });
      k.n++;
      k.sum += e.n || 0;
      k.last = e.year;
      if (e.type === 'omen') j.fired.push(e.omen);
      if (e.p >= 3) j.turning.push(e);
      const m = this.moments.get(`${tick}|${e.type}`);
      const title = (m || e.type === 'collapse') && this.headline(e);
      // The same words are worth hearing once in a jump, unless it is something large.
      if (!title && (m || e.p >= { 1: 1, 10: 1, 100: 2, 1000: 3 }[j.years]) && (e.p >= 3 || !this.told.has(e.text))) this.told.add(e.text), (e.shown = g.view.time), this.queue.push(e);
      if (m) this.tape.mark(st.tick, e.year, e.text, isGood(e));
      this.show(e, st, !!m);
      if (m) this.react(e, m);
    }
    this.tape.sample(st, this.watch);
  }
  react(e, m) {
    if (e.type === 'collapse') return this.remark('race-end', true);
    if (e.type === 'omen') return this.remark(e.omen === 'quiet' ? 'race-quiet' : 'race-omen', true);
    if (e.type === 'eruption') return e.long && !this.silent ? this.g.mountain.say(e.long === 1 ? 'long-first' : e.long === B.long.blasts ? 'long-last' : 'race-me', { hold: 1.6, mood: 'wide' }) : this.remark('race-me');
    if (e.type === 'flood') return this.remark('race-flood');
    if (m.w >= 5) this.remark(isGood(e) ? 'race-good' : 'race-bad');
  }

  // What an event looks and sounds like. In the long jumps the small ones pass without a sign.
  show(e, st, big) {
    const { view, sound } = this.g;
    const sc = view.scenes;
    const now = view.time;
    const long = this.j.years >= 100;
    const ready = (key, gap) => (this.cool[key] === undefined || now - this.cool[key] > gap ? ((this.cool[key] = now), true) : false);
    const homes = () => view.lampSpots.map(([x]) => x);
    switch (e.type) {
      case 'eruption':
        if (big || ready('eruption', 3)) (view.erupt(e.severe || e.long), sound.erupt());
        return;
      case 'rumble': return void (ready('rumble', 3) && ((view.shake = Math.max(view.shake, 0.6)), sound.slide()));
      case 'tornado': return void ((big || ready('tornado', 2)) && (view.tornado(e.side), sound.tornado()));
      case 'landslide': return void ((big || ready('slide', 2)) && (view.landslide(), sound.slide()));
      case 'flood':
        if (e.level >= 2 && (big || ready('flood', 1.6))) (sound.flood(e.level), (view.shake = Math.max(view.shake, e.level === 3 ? 1.6 : 0.6)));
        return;
      case 'collapse': return (sc.empty(), sound.collapse());
      case 'omen': return (sc.sign(e.omen), sound.omen());
      case 'fire': {
        const near = homes().filter((x) => Math.abs(x - this.g.view.cam.tx) < 320);
        const xs = near.length ? near : homes();
        sc.burn(Array.from({ length: Math.min(4, 1 + (e.n || 1)) }, (_, i) => xs[(i * 3) % Math.max(1, xs.length)] || 540), 3);
        return sound.fire();
      }
      case 'raid': return (sc.raid(), sound.raid());
      case 'fever': return (sc.souls(e.n || 4), sound.bell(3));
      case 'feud': case 'flight': return void ((big || ready('go', 1.2)) && (sc.leave(e.n || 2), sound.cart()));
      case 'leave': return void (ready('go', long ? 2 : 0.8) && (sc.leave(e.n || 1), sound.cart()));
      case 'settle': case 'newcomers': return void (ready('come', long ? 2.5 : 1) && (sc.come(e.n || 1, !!st.bridge.built), sound.cart()));
      case 'thread': if (e.good) (sc.cart(1500, 620, 150), sound.arrive(true)); return;
      case 'idea': return void ((big || ready('idea', 1.5)) && (sound.thought(), homes().length && view.emit('gold', homes()[Math.floor(homes().length * 0.4)], groundHeight(560) + 26, 12)));
      case 'stage': return sound.milestone();
      case 'recovery': return void (ready('recovery', 2.5) && sound.good());
      case 'harvest': return void (this.j.years <= 10 && sound.harvest());
      case 'blight': return sound.low(true);
      default:
    }
  }

  // ---- words ----------------------------------------------------------------------------------
  headline(e) {
    const title = HEAD[e.type] && HEAD[e.type](e);
    if (!title) return false;
    const el = $('pb-big');
    let sub = '';
    if (e.type === 'collapse' && this.plan && this.plan.last && this.plan.last.length) {
      const p = this.plan.last[0];
      sub = `Year ${n0(e.year)}. The last of them ${this.plan.last.length > 1 ? `were ${this.plan.last.map((q) => esc(q.name)).join(' and ').replace(/ and (?=.* and )/, ', ')}` : `was ${esc(p.name)}, ${e.year - p.born}`}.`;
    }
    el.innerHTML = `<b>${esc(title)}</b><span>${sub}</span>`;
    el.className = isGood(e) ? 'good' : e.type === 'collapse' ? 'end' : 'bad';
    el.hidden = false;
    // Start the entrance over.
    void el.offsetWidth;
    el.classList.add('in');
    this.bigT = e.type === 'collapse' ? 3.4 : 2.4;
    // Its own words go with it, whatever else was waiting.
    this.queue = [];
    if (e.type === 'collapse') $('captions').innerHTML = '';
    else this.caption(e);
    return true;
  }
  caption(e) {
    const { years } = this.j;
    $('captions').innerHTML = `<li class="${e.p >= 3 ? (isGood(e) ? 'good' : 'bad') : ''}"><i>${n0(e.year)}</i>${esc(e.text)}</li>`;
    this.capT = Math.min(2.6, 0.9 + e.text.length * 0.014) * (years === 1 ? 1.4 : 1);
    this.capLife = 3.2;
  }
  captions(dt) {
    const rank = (e) => (RANK[e.type] || 0) + e.p;
    if (this.queue.length > 2) this.queue = [...this.queue].sort((a, b) => rank(b) - rank(a) || b.year - a.year).slice(0, 2).sort((a, b) => a.year - b.year);
    this.capT -= dt;
    if (this.capT > 0 || this.bigT > 0) return;
    // What happened a while ago is no longer worth saying.
    this.queue = this.queue.filter((e) => this.g.view.time - e.shown < 2.2);
    const e = this.queue.shift();
    if (e) this.caption(e);
    else if ((this.capLife = (this.capLife || 0) - dt) <= 0) $('captions').innerHTML = '';
  }

  // A single year is four seasons and four people. The camera keeps to one of them at a time, and
  // hears what they have to say.
  neighbours(dt, t, st) {
    const view = this.g.view;
    const el = $('murmur');
    const turn = Math.min(3, Math.floor(t / (SECONDS / 4)));
    let n = this.near;
    if (!n || n.turn !== turn || !view.actors.has(n.id)) {
      const all = [...view.actors.entries()].filter(([id, a]) => id >= 0 && !a.leaving);
      const other = all.filter(([id]) => !this.met || !this.met.includes(id));
      const list = other.length ? other : all;
      if (!list.length) return (this.director.follow(null), (el.hidden = true));
      const [id] = list[Math.floor(Math.random() * list.length)];
      this.met = [...(n ? this.met : []), id];
      n = this.near = { turn, id, t: 0, said: 0, until: 0, text: null };
      this.director.follow(() => { const a = view.actors.get(id); return a ? a.x : view.cam.tx; });
      el.hidden = true;
    }
    n.t += dt;
    const a = view.actors.get(n.id);
    // Two things each, with a pause between them.
    if (!n.text && n.said < 2 && n.t > 1.5 + n.said * 0.9 && n.t > n.until + 0.9) {
      const h = st.households.find((q) => q.id === n.id);
      const text = h && murmur(st, h, 0, true);
      n.said++;
      if (text && text !== n.last) (n.text = n.last = text), (n.until = n.t + 1.3 + text.length * 0.035), (el.textContent = text);
    }
    if (n.text && n.t > n.until) n.text = null;
    el.hidden = !n.text;
    if (!n.text) return;
    const [sx, sy] = view.toScreen(a.x, view.surface(a.x) + a.e._h + 8);
    const w = el.offsetWidth / 2 + 6;
    el.style.left = `${Math.max(w, Math.min(window.innerWidth - w, sx))}px`;
    el.style.top = `${sy}px`;
  }

  // ---- each frame -----------------------------------------------------------------------------
  update(dt, now) {
    const g = this.g;
    const view = g.view;
    const st = g.sim;
    const j = this.j;
    const pb = this.pb;
    const before = st.tick;
    pb.advance(now, (ev, sim) => this.onTick(ev, sim));
    const t = Math.min(SECONDS, (now - pb.startMs) / 1000);
    // Years a second, smoothed: how fast people should seem to move.
    this.rate += ((st.tick - before) / 4 / Math.max(dt, 0.001) - this.rate) * (1 - Math.exp(-dt * 3));
    view.sync(st);
    const fast = j.years >= 100;
    view.syncActors(st, fast);
    if (fast) view.clearChildren();
    else if ((this.kidT = (this.kidT || 0) - dt) <= 0) (view.syncChildren(st), (this.kidT = 0.5));
    view.updateChildren(dt, {});
    view.updateActors(dt, st, { speed: Math.max(34, Math.min(150, 34 + 24 * Math.log2(1 + this.rate))) });
    view.setMarkers(null, null);
    view.carry.enabled = false;

    this.sayT -= dt;
    this.captions(dt);
    if (this.bigT > 0 && (this.bigT -= dt) <= 0) $('pb-big').hidden = true;
    const year = yearOf(st);
    $('pb-year').textContent = `Year ${n0(year)}`;
    const H = st.households.length;
    this.peak = Math.max(this.peak, H);
    // The last of it is not shown: that is what the counting is for.
    const hold = !st.collapse && st.tick - this.startTick > this.tape.ticks * 0.965 && j.years > 1;
    this.tape.hold = hold;
    this.tape.draw(dt);
    const stand = $('pb-stand');
    if (stand && this.tape.now) {
      const ok = this.tape.ok;
      stand.className = hold ? '' : ok ? 'ok' : 'no';
      stand.textContent = hold ? '' : ok ? 'as it stands, yes' : 'as it stands, no';
    }
    if (hold) this.phase('Nearly there');
    else if (st.collapse) this.phase(`Empty since year ${n0(st.collapse.year)}. ${decay(st)}`);
    else this.phase(`${B.stages.names[st.civ.stage]} · ${plural(H, 'household')} · ${st.people.length} people${small() ? '' : ` · ${plural(builtPlots(st).length, 'field')}`}${j.years <= 10 ? ` · ${SEASONS[st.tick % 4]}` : ''}`);
    $('pb-hurry').hidden = !st.collapse || !!pb.rush || t > SECONDS - 3;

    // The tune.
    const dark = !!st.collapse || !!st.age || st.year0.shortage > 0.05 || st.dread > courage(st, B) * 0.65;
    if (isAlive(st)) {
      if ((this.tuneT -= dt) <= 0) (g.sound.years(H / this.peak, dark), (this.tuneT = 0.34 + 0.3 * (1 - Math.min(1, H / 14))));
      if ((this.lowT -= dt) <= 0) (g.sound.low(dark), (this.lowT = 2.7));
    } else if (!this.empty) (this.empty = true), g.sound.hollow();
    if (isAlive(st)) this.empty = false;

    if (j.years === 1) this.neighbours(dt, t, st);
    const opts = this.director.update(dt, t, st);
    this.weather(st, opts);
    g.mountain.resting = st.asleep ? 'asleep' : this.silent ? 'shut' : this.director.shot ? 'open' : 'bored';
    view.watching = this.director.shot ? view.cam.tx : view.lampSpots.length ? view.lampSpots[Math.floor(view.lampSpots.length / 2)][0] : 560;
    return opts;
  }
  weather(st, opts) {
    const { view } = this.g;
    const j = this.j;
    const level = st.river.level;
    const sky = st.sky;
    const season = st.tick % 4;
    const cold = st.age && st.age.kind === 'cold';
    const dry = st.age && st.age.kind === 'dry';
    const w = view.wash;
    const wash = (r, g, b, a) => Object.assign(w, { r, g, b, a });
    view.water.target = WORLD.waterLevels[level] + (j.years === 1 && season === 1 ? 3 : 0);
    view.rainPower = level >= 3 ? 3 : level >= 2 ? 2 : 1;
    opts.ambient = true;
    opts.waterRate = { 1: 0.7, 10: 5, 100: 14, 1000: 22 }[j.years];
    opts.spreadRate = { 1: 120, 10: 900, 100: 5000, 1000: 9000 }[j.years];
    opts.cloudSpeed = { 1: 6, 10: 30, 100: 90, 1000: 200 }[j.years];
    opts.snow = cold ? 0.8 : season === 3 ? { 1: 1, 10: 0.36 }[j.years] || 0 : 0;
    view.weather = 'none';
    if (sky.ash > 0) (wash(0.2, 0.17, 0.17, j.years <= 10 ? 0.42 : 0.3), (view.weather = 'ash'));
    else if (st.collapse) wash(0.5, 0.56, 0.72, 0.18);
    else if (level >= 1 || sky.rain) (wash(0.35, 0.45, 0.6, sky.rain ? 0.3 : 0.2), (view.weather = j.years <= 10 || level >= 2 || sky.rain ? 'rain' : 'none'));
    else if (cold) (wash(0.86, 0.92, 1, 0.14), (view.weather = 'snow'));
    else if (dry || (st.river.drought && season === 2)) (wash(1, 0.8, 0.35, 0.16), (view.weather = 'dust'));
    else if (j.years <= 10 && season === 3) (wash(0.95, 0.97, 1, 0.1), (view.weather = 'snow'));
    else if (j.years <= 10 && season === 2) wash(1, 0.7, 0.35, 0.07);
    else wash(1, 1, 1, 0);
  }
  hurry() {
    if (this.pb && this.g.sim.collapse) this.pb.hurry(performance.now(), 1600);
  }
  end() {
    const v = this.g.view;
    v.weather = 'none';
    Object.assign(v.wash, { r: 1, g: 1, b: 1, a: 0 });
    v.water.target = WORLD.waterLevels[0];
    v.setTint(1, 1, 1, 0);
    $('pb-big').hidden = true;
    $('murmur').hidden = true;
    this.tape.hold = false;
  }
}

export function decay(st) {
  const empty = st.houses.filter((h) => h.state === 'empty').length;
  const ruins = st.houses.filter((h) => h.state === 'ruin').length;
  const rubble = st.houses.filter((h) => h.state === 'rubble').length;
  const wood = st.plots.filter((p) => p.state === 'overgrown').length;
  return empty ? `${plural(empty, 'house')} with the door open.` : ruins ? `${plural(ruins, 'roof')} fallen in, ${plural(wood, 'field')} gone to scrub.` : rubble ? `Rubble where ${plural(rubble, 'house')} stood; trees in the old fields.` : 'The valley keeps no sign of them.';
}
