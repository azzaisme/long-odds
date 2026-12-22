// The controller: what state the game is in, what keys and buttons do, and the frame. The simulation
// is only ever advanced by Playback (during a jump) and only ever edited by what the god does (during
// a visit). What he can do in the valley is in visit.js, the panels are in panels.js, and each scene
// (stakes, race, arrival, ending, title) has a file of its own.
import { BALANCE as B } from '../sim/balance.js';
import { WORLD, groundHeight } from '../sim/world.js';
import * as Sim from '../sim/sim.js';
import { summary } from '../sim/risks.js';
import { startWatch } from '../sim/bets.js';
import { arrive, idolName } from '../sim/visit.js';
import { IDEA, LAND, OMEN, PRACTICES } from '../sim/decisions.js';
import { S } from './states.js';
import { $, esc, n0, plural, key, stored, store } from './dom.js';
import { Wipe } from './wipe.js';
import { Panels } from './panels.js';
import { Visit } from './visit.js';
import { Mountain } from './mountain.js';
import { Odds } from './odds.js';
import { Stakes } from './stakes.js';
import { Race } from './race.js';
import { Arrival, report } from './arrival.js';
import { Strip } from './strip.js';
import { Title } from './title.js';
import { Ending } from './ending.js';
import { Book, keepRun, loadRun, dropRun } from './book.js';

// The tutorial: one fixed valley, the floodplain only, and a century that cannot go well.
const TUTORIAL = B.tutorial;
const WALK = 104; // units a second, and at full stride
const RUN = 190;
const LONG_IDLE = 48; // seconds of quiet before the mountain says something to fill it

export class Game {
  constructor(view, sound) {
    this.view = view;
    this.sound = sound;
    this.keys = new Set();
    this.sim = Sim.createSim(1);
    this.toastT = 0;
    this.stepT = 0;
    this.stride = 0;
    this.lift = this.lifted = 0;
    this.inspect = null;
    this.askers = [];
    this.tips = [];
    this.tip = null;
    this.land = 'low';
    this.book = new Book();
    this.odds = new Odds();
    this.mountain = new Mountain(view, sound);
    this.race = new Race(this);
    this.stakes = new Stakes(this);
    this.arrival = new Arrival(this);
    this.strip = new Strip(this);
    this.title = new Title(this);
    this.ending = new Ending(this);
    view.sync(this.sim);
    view.syncActors(this.sim, true);
    this.bind();
    this.title.show();
    view.app.on('update', (dt) => this.update(Math.min(dt, 0.1)));
  }

  // ---- beginning, keeping and leaving a valley ------------------------------------------------
  // The common part of a new valley, a saved one and the tutorial's.
  setUp({ sim, seed, land = 'low', day = null, visit = 1, x = 470, tutorial = false }) {
    this.sim = sim;
    this.seed = seed;
    this.land = land;
    this.day = day;
    this.visit = visit;
    this.tutorial = tutorial;
    document.body.classList.toggle('tutorial', tutorial);
    this.jump = null;
    this.walled = false;
    this.lift = this.lifted = 0;
    this.picking = false;
    this.inspect = null;
    this.carrying = null;
    this.statueNew = false;
    this.say = null;
    this.after = null;
    this.idles = 0;
    this.tips = [];
    this.tip = null;
    this.changed = null;
    this.murmuring = null;
    this.race.pb = null;
    for (const id of ['speech', 'murmur', 'tip', 'count', 'ending', 'ruinbar']) $(id).hidden = true;
    this.odds.clear();
    this.mountain.reset();
    const { view } = this;
    view.scenes.clear();
    view.clearActors();
    view.dayT = 0.12;
    view.dark = 0;
    view.lampLimit = null;
    view.face.wantLean = view.face.lean = view.face.aside = 0;
    view.sync(sim);
    view.syncActors(sim, true);
    view.water.target = WORLD.waterLevels[0];
    view.setTint(1, 1, 1, 0);
    view.weather = 'none';
    view.addActor(-1, 'god', x);
    view.seedErrands(sim);
    view.cam.tzoom = view.baseZoom();
    this.askers = [];
  }
  get landName() { return this.tutorial ? 'The tutorial' : LAND[this.land].name; }

  newRun({ seed, land = 'low', day = null, tutorial = false }) {
    seed >>>= 0;
    const sim = Sim.createSim(seed, B, land);
    // The tutorial's valley is fated: whatever is done on the floodplain, the river comes over the
    // bank eight years running, and the village ends. (tools/fate.mjs shows that it always does.)
    if (tutorial) (sim.fate = { ...TUTORIAL.fate }), (sim.customs.fields = 0);
    this.setUp({ sim, seed, land, day, tutorial });
    this.guide = tutorial || !stored('long-odds-guided') ? { step: 0 } : null;
    if (!tutorial) {
      arrive(sim, 0, startWatch());
      this.stakes.look(Sim.cloneSim(sim));
      this.keep();
    }
    this.setState(S.VISIT);
    this.placeAskers();
    if (tutorial) return;
    this.card(LAND[land].name, day ? `Today’s valley. ${LAND[land].line}` : LAND[land].line);
    const { met, last } = this.book.d;
    const words = { years: last ? n0(last.years) : '' };
    const hello = !met ? 'intro' : day && Math.random() < 0.6 ? 'daily' : last && last.land !== land && Math.random() < 0.7 ? 'intro-land'
      : !last ? null : last.years < 2 ? 'again-none' : last.years < 80 ? 'again-short' : last.years < 500 ? 'again-middling' : 'again-long';
    if (!met) (this.book.d.met = true), this.book.save();
    // Once the name of the place has been read.
    if (hello) this.after = { t: 4, fn: () => this.mountain.say(hello, { words, mood: met ? 'bored' : 'open' }) };
    this.hint('belief', 'The blue figure is how many of them believe in you. It is what you bet with. They start out wary, and warm to you when you come back.');
  }
  // From the title or from a ruin: the frame is wiped, and another valley is behind it.
  wipeTo(fn, wait = 0) {
    if (this.wiping) return;
    this.wiping = true;
    this.sound.start();
    const wipe = (this.wipe = this.wipe || new Wipe($('wipe')));
    setTimeout(() => (wipe.run('in', 800), this.sound.wipe()), wait);
    setTimeout(() => {
      $('modal').hidden = true;
      fn();
      this.view.update(0.001, this.sim, { camSnap: true, ambient: true });
      const a = this.me();
      if (a && this.state === S.VISIT) (this.view.flash(a.x, true), this.sound.appear());
      wipe.run('out', 800);
      this.wiping = false;
    }, wait + 1050);
  }
  enter(run) { this.wipeTo(() => this.newRun(run)); }
  // "Maybe I could…": the scene wipes to black and a new world wipes in.
  retry(land = this.land) {
    if (this.wiping || (this.state !== S.ARRIVAL && this.state !== S.RUINS)) return;
    const was = this.tutorial;
    if (was) store('long-odds-tutorial');
    this.say = { text: 'Maybe I could…', actor: this.me() };
    $('modal').hidden = true;
    $('ruinbar').hidden = true;
    $('context').hidden = true;
    this.mountain.hush();
    if (was) (this.book.d.met = true), this.book.save();
    const again = this.day && land === this.land ? { seed: this.seed, land, day: this.day } : { seed: (Math.random() * 2 ** 31) >>> 0, land: was ? 'low' : land };
    this.wipeTo(() => this.newRun(again), 700);
  }
  resume() {
    const r = loadRun();
    if (!r || this.state !== S.TITLE) return;
    this.wipeTo(() => {
      this.setUp(r);
      this.guide = null;
      if (r.pending) return this.depart(r.pending.years);
      this.stakes.look(r.found || r.sim, r.again);
      this.setState(S.VISIT);
      this.placeAskers();
    });
  }
  toTitle() {
    if (this.state === S.PLAYBACK) return;
    this.flush();
    this.wipeTo(() => {
      this.arrival.end();
      this.ending.end();
      this.setUp({ sim: this.sim, seed: this.seed, land: this.land });
      this.view.removeActor(-1);
      this.guide = null;
      this.title.show();
    });
  }
  // The valley is kept as it stands, so the page can be closed at any time.
  keep(pending = null) {
    if (this.tutorial || !Sim.isAlive(this.sim)) return;
    this.pending = pending;
    this.unkept = 1.2;
    if (pending) this.flush();
  }
  flush() {
    if (!this.unkept) return;
    this.unkept = 0;
    const a = this.me();
    keepRun({ v: 1, sim: this.sim, found: this.pending ? null : this.stakes.found, again: this.stakes.again, seed: this.seed, land: this.land, day: this.day, visit: this.visit, x: a ? Math.round(a.x) : this.godX, pending: this.pending });
  }
  // The end of a village: written down, and no longer kept.
  finish(years, epitaph) {
    this.unkept = 0;
    this.book.close(years, this.land, epitaph);
    dropRun();
  }

  setState(s) {
    this.state = s;
    document.body.dataset.state = s;
    const visiting = s === S.VISIT || s === S.PLANNING;
    const walking = s === S.VISIT || s === S.RUINS;
    $('top').hidden = !(visiting || s === S.STAKES);
    $('menu').hidden = s !== S.TITLE;
    $('bar').hidden = s !== S.VISIT;
    $('strip').hidden = s !== S.VISIT || this.tutorial;
    $('pad').hidden = !walking;
    $('hint').hidden = s !== S.RUINS;
    $('playback').hidden = s !== S.PLAYBACK;
    $('stakes').hidden = s !== S.STAKES;
    if (s !== S.ARRIVAL && s !== S.RUINS && s !== S.ENDING) $('ruinbar').hidden = true;
    if (!walking) for (const id of ['context', 'prompt', 'arrow', 'guide', 'card']) $(id).hidden = true;
    if (s !== S.PLANNING) (this.tab = null), ($('modal').hidden = true);
    if (s !== S.STAKES && s !== S.PLAYBACK) this.view.face.wantLean = 0;
    this.touchDir = 0;
    for (const a of this.view.actors.values()) a.controlled = false;
    this.keys.clear();
    this.ctxHtml = null;
    this.strip.key = '';
    // Back in the valley after changing customs: the villagers act on the change where it can be seen.
    if (s === S.VISIT) {
      if (this.changed) {
        const god = this.me();
        for (const id of this.changed) this.view.errandBurst(this.sim, id, god ? god.x : 500);
        this.changed = null;
      }
      if (this.later) (this.remark(this.later), (this.later = null));
    }
    if (visiting || s === S.STAKES) this.refreshHud();
  }

  hh(id) { return this.sim.households.find((h) => h.id === id); }
  me() { return this.view.actors.get(-1); }

  // ---- input --------------------------------------------------------------------------------
  bind() {
    window.addEventListener('keydown', (e) => {
      const typing = e.target && e.target.tagName === 'INPUT' && e.target.type !== 'range';
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (typing) {
        if (k === 'Enter') (e.target.blur(), this.key('Enter'));
        else if (k === 'Escape') e.target.blur();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Tab', ' '].includes(k)) e.preventDefault();
      // Holding up or down keeps changing the stake; everything else is one press, one act.
      if (e.repeat && !(this.state === S.STAKES && (k === 'ArrowUp' || k === 'ArrowDown'))) return;
      this.keys.add(k);
      this.key(k);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
    window.addEventListener('blur', () => (this.keys.clear(), (this.touchDir = 0)));
    window.addEventListener('pagehide', () => this.flush());
    // The thirty seconds are thirty seconds of somebody watching.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) (this.flush(), (this.awayAt = performance.now()));
      else if (this.awayAt) {
        const pb = this.race.pb;
        const away = performance.now() - this.awayAt;
        if (pb) (pb.startMs += away), pb.rush && (pb.rush.at += away);
        this.awayAt = 0;
      }
    });
    // Touch: hold either arrow, or hold the valley itself to either side of the god, to walk.
    const touchy = () => document.body.classList.add('fingers');
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) touchy();
    window.addEventListener('touchstart', touchy, { once: true, passive: true });
    const stop = () => (this.touchDir = 0);
    for (const b of document.querySelectorAll('[data-walk]')) {
      b.addEventListener('pointerdown', (e) => (e.preventDefault(), this.sound.start(), (this.touchDir = Number(b.dataset.walk))));
      for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, stop);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    const canvas = $('game');
    // The further from him the finger, the faster he goes.
    const toward = (e) => {
      const a = this.me();
      if (!a || e.pointerType === 'mouse') return;
      const [sx] = this.view.toScreen(a.x, 0);
      const d = e.clientX - sx;
      this.touchDir = Math.abs(d) < 14 ? 0 : Math.sign(d) * (Math.abs(d) > window.innerWidth * 0.3 ? 2 : 1);
    };
    canvas.addEventListener('pointerdown', (e) => {
      this.sound.start();
      if (this.tapScene()) return;
      this.holding = e.pointerId;
      toward(e);
    });
    canvas.addEventListener('pointermove', (e) => this.holding === e.pointerId && toward(e));
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) canvas.addEventListener(ev, () => ((this.holding = null), stop()));
    document.addEventListener('contextmenu', (e) => document.body.classList.contains('fingers') && e.preventDefault());
    $('btn-sound').onclick = () => this.toggleSound();
    $('mountain').addEventListener('click', () => this.mountain.skip());
    // One delegated handler for every generated button.
    $('ui').addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (b && !b.disabled) return (b.blur(), this.act(b.dataset.act, b.dataset.arg));
      // No hover on a touch screen: tapping a figure in the top row says what it is.
      const chip = e.target.closest('.chip');
      if (chip && document.body.classList.contains('fingers')) return this.toast(chip.title);
      if (e.target.closest('#ending')) this.tapScene();
    });
  }
  // A tap or a key while something is being shown: on with it.
  tapScene() {
    if (this.state === S.ARRIVAL) return this.arrival.skip() || this.mountain.skip();
    if (this.state === S.ENDING) return this.ending.skip(), true;
    if (this.state === S.STAKES) return this.mountain.skip();
    return false;
  }
  toggleSound() {
    this.sound.start();
    this.sound.setMuted(!this.sound.muted);
    $('btn-sound').style.opacity = this.sound.muted ? 0.4 : 1;
    const b = document.querySelector('#menu [data-act="menu-sound"]');
    if (b) b.textContent = `Sound: ${this.sound.muted ? 'off' : 'on'}`;
  }
  key(k) {
    this.sound.start();
    if (this.wiping) return;
    const s = this.state;
    if (s === S.TITLE) return this.title.key(k);
    if (s === S.ENDING) return this.ending.done && k === 'Enter' ? this.act('next') : this.ending.skip();
    if (s === S.ARRIVAL || s === S.RUINS) {
      if (!$('modal').hidden) return (k === 'Escape' || k === 'Enter') && this.act('undetails');
      if (s === S.ARRIVAL && this.arrival.skip()) return;
      if (s === S.ARRIVAL && (k === 'Enter' || (Sim.isAlive(this.sim) && ['a', 'd', 'ArrowLeft', 'ArrowRight'].includes(k)))) {
        this.act(Sim.isAlive(this.sim) ? 'next' : 'retry');
        if (this.state === S.VISIT) this.keys.add(k); // and off he goes
        return;
      }
      if (k === ' ') return this.mountain.skip();
      if (k === 'Enter') return this.act('retry');
      return;
    }
    if (s === S.PLAYBACK) return (k === 'Enter' || k === ' ') && (this.sim.collapse ? this.race.hurry() : this.mountain.skip());
    if (k === ' ' && this.mountain.skip()) return;
    if (s === S.STAKES) return this.stakes.key(k);
    if (s === S.VISIT) {
      if (this.picking) {
        if (k === 'Escape') return (this.picking = false);
        const pr = PRACTICES[Number(k) - 1];
        if (pr) return this.act('teach', pr.id);
      }
      const open = { j: 'plan', b: 'bridge', h: 'help', '?': 'help', t: 'teach', c: 'customs', p: 'people', o: 'omens', v: 'village', n: 'next-thing', Tab: 'next-thing' }[k];
      if (open) return this.act(open);
      if (k === 'e' || k === '1') return this.act('site');
      if (k === '2') return this.act('crop');
      if (k === '3') return this.answerAsk(2);
    } else if (s === S.PLANNING) {
      if (k === 'Escape') return this.act(this.tab === 'report' ? 'village' : 'close');
      if (this.tab === 'plan' && k === 'Enter') return this.act('commit');
      const open = this.tab && { j: 'plan', b: 'bridge', h: 'help', c: 'customs', p: 'people', o: 'omens', v: 'village' }[k];
      if (open) return open === this.tab ? this.act('close') : this.act(open);
    }
  }
  act(name, arg) {
    this.sound.start();
    if (this.wiping) return;
    const s = this.state;
    switch (name) {
      // title
      case 'continue': return this.resume();
      case 'valleys': return this.title.valleys();
      case 'land': return s === S.TITLE ? this.title.begin(arg) : this.retry(arg);
      case 'daily': return this.title.daily();
      case 'instead': return s === S.TITLE && this.title.go && this.title.go();
      case 'book': return this.title.book();
      case 'shut': return this.title.close();
      case 'tutorial': return s === S.TITLE && this.enter({ seed: TUTORIAL.seed, tutorial: true });
      case 'menu-how': return ((document.querySelector('#menu .how').hidden = !document.querySelector('#menu .how').hidden), this.sound.click());
      case 'menu-sound': return this.toggleSound();
      case 'menu-full': return document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {});
      case 'menu': case 'title': return this.toTitle();
      // the valley
      case 'site': return this.siteAction();
      case 'answer': return this.answerAsk(Number(arg));
      case 'crop': return this.second();
      case 'teach': return this.teach(arg);
      case 'next-thing': return this.jumpNext();
      case 'skip-guide': return this.endGuide();
      case 'skip-tip': return void (this.tip && (this.tip.t = 0));
      // panels
      case 'village': return this.openVillage();
      case 'customs': return this.openCustoms();
      case 'custom': return this.setCustom(arg);
      case 'people': return this.openPeople();
      case 'house': return this.openHouse(Number(arg));
      case 'match': return this.openMatch(Number(arg));
      case 'promise': return this.promise(arg);
      case 'calling': return this.calling(arg);
      case 'move': return this.moveHouse(arg);
      case 'omens': return this.openOmens();
      case 'leave-omen': case 'take-omen': return this.omenAct(name, arg);
      case 'bridge': return this.openBridge();
      case 'plan-bridge': return this.planBridge(arg);
      case 'help': return this.openHelp();
      case 'details': return this.openReport();
      case 'undetails': return s === S.PLANNING ? this.openVillage() : (this.sound.click(), ($('modal').hidden = true));
      case 'close':
        if (s === S.PLANNING) (this.sound.click(), this.setState(S.VISIT));
        else if (s === S.STAKES) (this.sound.click(), this.stakes.close(), this.setState(S.VISIT));
        return;
      // stepping out
      case 'plan': return this.tutorial ? this.openPlan() : this.stakes.open();
      case 'slab': return this.stakes.choose(arg);
      case 'stake': return this.stakes.quick(Number(arg));
      case 'another': return this.stakes.another();
      case 'commit': return s === S.STAKES ? this.stakes.commit() : s === S.PLANNING && this.tab === 'plan' && this.depart(TUTORIAL.years);
      case 'hurry': return this.race.hurry();
      // coming back
      case 'next': return this.walkIn();
      case 'look': return this.walkRuins();
      case 'retry': return this.retry();
      case 'share': return this.share();
    }
  }

  // ---- stepping out ---------------------------------------------------------------------------
  depart(years, { staked = 0, line = null, words = {} } = {}) {
    const st = this.sim;
    const from = Sim.yearOf(st);
    const jump = (this.jump = { years, from, to: from + years, before: summary(st), turning: [], seen: {}, fired: [], recStart: st.recoveries.length });
    if (this.guide) this.endGuide();
    const body = this.me();
    this.godX = body ? body.x : 560;
    this.keep({ years, to: jump.to });
    for (const k of this.askers) if (k.actor) this.view.removeActor(k.actor.id);
    this.askers = [];
    this.view.scenes.marks([], []);
    this.stakes.close();
    this.setState(S.PLAYBACK);
    $('toast').hidden = true;
    this.race.begin(jump);
    if (line) this.mountain.say(line, { words, mood: 'open', now: true, hold: line === 'long-go' ? 1.4 : 1 });
    else this.mountain.hush();
    // What the god has put on it goes up to the mountain first.
    this.departT = staked ? 2.9 : 1.2;
    this.view.face.wantLean = staked ? 1 : 0;
    this.sealed = !staked;
    if (staked) this.view.scenes.fly(staked, this.view.scenes.doors(), () => this.view.face.mouthAt(), { gap: Math.min(0.05, 0.8 / staked), time: 0.7, lift: 30, each: (n) => this.sound.swallow(n), done: () => ((this.sealed = true), this.sound.sealed(), (this.view.shake = 0.4)) });
    this.sound.commit();
    // Meanwhile the years are looked at ahead of time, so the camera can be where things happen.
    this.plan = undefined;
    this.odds.clear();
    this.odds.scout(st, years, (plan) => this.jump === jump && (this.plan = plan));
  }
  departing(dt, now) {
    const { view } = this;
    const before = this.departT;
    this.departT -= dt;
    if (this.departT < 1.25) view.face.wantLean = 0;
    if (before > 0.45 && this.departT <= 0.45) (view.removeActor(-1), view.flash(this.godX, true), this.sound.vanish());
    // Thirty seconds start when there is something to show; the look ahead gets a moment's grace.
    if (this.departT <= 0 && this.sealed && (this.plan !== undefined || this.departT < -2.5)) this.race.start(this.plan || null, now);
    view.cam.tzoom = view.baseZoom();
    view.cam.tx = this.godX;
    view.cam.ty = groundHeight(this.godX) + (this.departT > 1.25 ? 50 : 26);
    view.updateActors(dt, this.sim, {});
    view.setMarkers(null, null);
    return { ambient: true };
  }

  // ---- coming back ----------------------------------------------------------------------------
  walkIn() {
    if (this.state === S.ENDING) return this.ending.end(), this.visitAgain();
    if (this.state !== S.ARRIVAL || !this.arrival.done || !Sim.isAlive(this.sim)) return;
    this.sound.click();
    const { news, omens, report: r } = this.arrival;
    this.visitAgain();
    if (r.idol) {
      this.statueNew = true;
      this.hint('statue', 'They have put up a statue of you, from memory. What they think you are changes how they live.');
      this.after = { t: 5, fn: () => this.mountain.say(`idol-${r.idol.shape}`, { mood: 'bored' }) };
    }
    for (const id of omens) this.toast(`You have seen what that does. There is a new omen: ${OMEN[id].name.toLowerCase()}.`);
    if (news.deeds.length === 0 && r.settled && r.settled.won) this.hint('omens', `Belief is good for something besides betting. You can leave omens: each waits, and goes off once, when it is wanted.${key('O', 'Tap Omens.')}`);
    this.hint('nerve', 'What you leave with them unspent keeps them brave while you are away. Frightened people walk out, whatever is in the store.');
  }
  visitAgain() {
    this.arrival.end();
    const { view } = this;
    this.picking = false;
    this.inspect = null;
    this.idles = 0;
    view.setTint(1, 1, 1, 0);
    view.cam.tzoom = view.baseZoom();
    if (!this.me()) view.addActor(-1, 'god', this.arrival.x || 560);
    this.setState(S.VISIT);
    this.placeAskers();
    this.keep();
  }
  // He is back: the valley is priced as it stands now, and kept.
  arrived() {
    this.visit++;
    if (!Sim.isAlive(this.sim)) return;
    this.stakes.look(Sim.cloneSim(this.sim));
    this.keep();
  }
  walkRuins() {
    if (this.state !== S.ARRIVAL) return;
    const st = this.sim;
    this.arrival.end();
    this.mountain.hush();
    this.inspect = null;
    this.view.cam.tzoom = this.view.baseZoom();
    if (!this.me()) this.view.addActor(-1, 'god', 560);
    this.setState(S.RUINS);
    this.view.setTint(1, 1, 1, 0);
    $('ruinbar').innerHTML = `<div class="txt"><b>Year ${n0(Sim.yearOf(st))}. They lasted ${plural(st.collapse.year, 'year')}.</b> ${esc(st.collapse.cause)}</div><span class="btns"><button class="primary" data-act="retry">${this.tutorial ? 'Begin for real' : 'Try again'} <kbd>Enter</kbd></button>${this.tutorial ? '' : '<button data-act="title">Title</button>'}</span>`;
    $('ruinbar').hidden = false;
  }
  // What came of the last jump, with the line to read off.
  openReport() {
    if (!this.jump || ![S.ARRIVAL, S.RUINS, S.VISIT, S.PLANNING].includes(this.state)) return;
    if (this.state === S.ARRIVAL && !this.arrival.done) return;
    if (this.state === S.VISIT || this.state === S.PLANNING) this.panel('report');
    this.sound.click();
    this.modal(report(this));
    const c = $('report-tape');
    const tape = this.race.tape;
    let at = null;
    const draw = () => {
      if (!c.isConnected) return tape.on($('tape'));
      tape.on(c);
      const p = tape.draw(1, at);
      if (at !== null && p) {
        const near = tape.marks.filter((m) => Math.abs(m.t - p[0]) <= Math.max(2, tape.ticks / 60)).sort((a, b) => Math.abs(a.t - p[0]) - Math.abs(b.t - p[0]))[0];
        $('report-read').textContent = `Year ${n0(this.jump.from + Math.floor(p[0] / 4))}: ${n0(p[1])} ${tape.m.unit}.${near ? ` ${near.text}` : ''}`;
      }
    };
    const point = (e) => ((at = tape.tickAt(e.clientX - c.getBoundingClientRect().left)), draw());
    c.addEventListener('pointermove', point);
    c.addEventListener('pointerdown', point);
    requestAnimationFrame(draw);
  }
  // Recoveries during this jump that go back to something the player did.
  traceLines(j) {
    const st = this.sim;
    const recs = st.recoveries.slice(j.recStart);
    const lines = [];
    const stores = recs.filter((r) => r.kind === 'ridge-seed' && r.storeBuiltBy && r.storeBuiltBy !== 'village');
    if (stores.length) lines.push(`${plural(stores.length, 'replanting')} after a flood used seed from the ridge store ${esc(stores[0].storeBuiltBy)} built in year ${stores[0].storeBuiltYear}.`);
    const demo = recs.filter((r) => r.practice && r.practice.root === 'demo');
    if (demo.length) {
      const p = demo[0].practice;
      lines.push(`${demo.length === 1 ? '1 recovery was' : `${demo.length} recoveries were`} carried out by households whose seed saving goes back to ${p.by === 'you' ? 'your' : `${esc(p.by)}'s`} demonstration in year ${p.year}.`);
    }
    for (const d of st.discoveries.filter((x) => x.year >= j.from)) {
      const made = st.actions.find((a) => a.type === 'betroth' && ((d.parents.includes(a.a) && d.parents.includes(a.b)) || d.pid === a.a || d.pid === a.b));
      const shown = d.from.filter((f) => st.actions.some((a) => a.type === 'demonstrate' && a.practice === f));
      if (made) lines.push(`${esc(IDEA[d.idea].name)} was worked out in year ${d.year} by ${esc(d.by)}, ${d.pid === made.a || d.pid === made.b ? 'one of the pair you promised to each other' : 'a child of the match you made'} in year ${made.year}.`);
      else if (shown.length) lines.push(`${esc(IDEA[d.idea].name)} (year ${d.year}, ${esc(d.by)}) grew out of ${esc(shown.map((f) => IDEA[f].name.toLowerCase()).join(' and '))}, which you demonstrated.`);
    }
    return lines;
  }
  // One line about how it went, for pasting somewhere.
  share() {
    const st = this.sim;
    const years = st.collapse ? st.collapse.year : Sim.yearOf(st);
    const b = st.bets;
    const bits = [`${this.day ? `Long Odds, ${this.day}` : 'Long Odds'}: ${n0(years)} year${years === 1 ? '' : 's'} in ${LAND[this.land].name}${st.asleep ? ', and the mountain is asleep' : ''}.`];
    if (b.made) bits.push(`Won ${b.won} of ${plural(b.made, 'bet')}${b.best ? `, the best at ${b.best} to 1` : ''}.`);
    if (st.collapse && this.arrival.epitaphText()) bits.push(this.arrival.epitaphText());
    if (st.idol.shape !== 'self') bits.push(`They thought I was ${idolName(st.idol)}.`);
    const text = bits.join(' ');
    const done = (ok) => this.toast(ok ? 'Copied.' : text, !ok);
    const byHand = () => {
      const t = document.createElement('textarea');
      t.value = text;
      t.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(t);
      t.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch { /* not allowed here */ }
      t.remove();
      done(ok);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => done(true), byHand);
    else byHand();
  }

  // ---- interface helpers ----------------------------------------------------------------------
  modal(html) {
    $('panel').innerHTML = html;
    $('modal').hidden = false;
    $('panel').scrollTop = 0;
  }
  toast(text, bad) {
    const t = $('toast');
    t.textContent = text;
    t.className = bad ? 'bad' : '';
    t.hidden = false;
    this.toastT = 2.6 + text.length * 0.035;
  }
  // The name of the valley, large, as he walks into it.
  card(name, line) {
    const el = $('card');
    el.innerHTML = `<b>${esc(name)}</b><span>${esc(line)}</span>`;
    el.hidden = false;
    this.cardT = 4.2;
  }
  // Something he did that the mountain has an opinion on. Once each, and not all at once.
  remark(id) {
    const m = this.mountain;
    if (this.tutorial || this.sim.asleep || m.said.has(id)) return;
    if (this.state === S.PLANNING) return void (this.later = id);
    if (m.busy || m.quietT < 9) return;
    m.say(id, { once: true, mood: 'open' });
  }
  speechAt(actor, text) {
    const el = $('speech');
    if (!actor) return (el.hidden = true);
    const [sx, sy] = this.view.toScreen(actor.x, groundHeight(actor.x) + 22);
    el.hidden = false;
    const w = el.offsetWidth / 2 + 8;
    el.style.left = `${Math.max(w, Math.min(window.innerWidth - w, sx))}px`;
    el.style.top = `${sy}px`;
    if (el.textContent !== text) el.textContent = text;
  }

  // ---- frame ----------------------------------------------------------------------------------
  walk(dt, opts) {
    const { view, sim: st } = this;
    const a = this.me();
    if (!a) return;
    if (this.carrying === a && a.target !== null) {
      view.carry.enabled = true;
      view.place(view.carry, Math.round(a.x) + a.dir * 4, groundHeight(a.x) + 7);
    } else {
      if (this.carrying === a) (this.carrying = null), view.emit('seed', a.x, groundHeight(a.x) + 12, 8);
      view.carry.enabled = false;
      a.controlled = true;
      const held = (this.keys.has('d') || this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('a') || this.keys.has('ArrowLeft') ? 1 : 0) + (this.touchDir || 0);
      const dir = Math.sign(held);
      a.moving = dir !== 0;
      // A step or two at a walk, then he gets on with it.
      this.stride = dir && dir === this.dirWas ? this.stride + dt : 0;
      this.dirWas = dir;
      if (dir) {
        a.dir = dir;
        const fast = this.keys.has('Shift') || Math.abs(held) > 1;
        const speed = fast ? RUN : WALK + (RUN - WALK) * Math.max(0, Math.min(1, (this.stride - 0.9) / 0.7));
        const far = this.edge(1);
        a.x = Math.max(this.edge(-1), Math.min(far, a.x + dir * speed * dt));
        if (a.x >= far && far === TUTORIAL.wall && !this.walled) (this.walled = true), this.toast('The hill can wait. This valley is only the tutorial.');
        if ((this.stepT -= dt) <= 0) (this.sound.step(), (this.stepT = 24 / speed));
        a.phase += dt * (speed / WALK - 1) * 9;
      }
    }
    view.cam.tx = a.x;
    view.cam.ty = groundHeight(a.x) + 26;
    if (this.blinkT > 0) (this.blinkT -= dt), (opts.camRate = 9);
    else opts.camRate = 4.2;
    view.watching = a.x;
    const godX = this.state === S.RUINS ? undefined : a.x;
    view.updateActors(dt, st, { gather: this.state === S.VISIT ? a.x : undefined, god: godX });
    if ((this.kidT = (this.kidT || 0) - dt) <= 0) (view.syncChildren(st), (this.kidT = 1));
    view.updateChildren(dt, { god: godX });
    view.setMarkers(this.state === S.VISIT ? a : null, null);
  }
  update(dt) {
    const { view, sim: st, state: s, mountain } = this;
    let opts = { showFloodLine: s === S.VISIT || s === S.PLANNING };
    if (this.toastT > 0 && (this.toastT -= dt) <= 0) $('toast').hidden = true;
    if (this.cardT > 0 && (this.cardT -= dt) <= 0) $('card').hidden = true;
    if (this.unkept > 0 && (this.unkept -= dt) <= 0) (this.unkept = 1), this.flush();
    this.odds.pump();

    if (s === S.VISIT || s === S.RUINS) {
      this.walk(dt, opts);
      const a = this.me();
      if (s === S.VISIT) {
        opts.ambient = true;
        this.updateAskers(dt);
        this.updateMurmur(dt, a && !this.picking ? a : null);
        this.strip.draw();
        mountain.resting = this.tutorial ? 'shut' : st.asleep ? 'asleep' : 'bored';
        if (this.after && (this.after.t -= dt) <= 0 && !mountain.busy) (this.after.fn(), (this.after = null));
        if (!this.tutorial && !st.asleep && !this.after && !mountain.busy && this.idles < 3 && mountain.quietT > LONG_IDLE * (1 + this.idles)) (this.idles++, mountain.say('idle', { mood: 'bored' }));
      } else {
        opts.dusk = 1;
        mountain.resting = this.tutorial ? 'shut' : 'bored';
      }
      this.sound.ambient(dt, view.night, s === S.VISIT);
      this.updateContext();
    } else if (s === S.PLANNING) {
      opts.ambient = true;
      this.updateMurmur(dt, null);
      view.updateChildren(dt, {});
      view.updateActors(dt, st, {});
      view.setMarkers(this.me(), null);
    } else if (s === S.STAKES) {
      opts = { ...opts, ...this.stakes.update(dt) };
      this.updateMurmur(dt, null);
    } else if (s === S.PLAYBACK) {
      const now = performance.now();
      opts = { ...opts, ...(this.race.pb ? this.race.update(dt, now) : this.departing(dt, now)) };
      if (this.jump.years > 1 || !this.race.pb) this.updateMurmur(dt, null);
      if (this.race.pb && this.race.pb.finished) {
        this.race.end();
        this.arrival.begin(this.jump, this.race.watch);
        this.arrived();
      }
    } else if (s === S.ARRIVAL) {
      view.updateActors(dt, st, {});
      view.setMarkers(null, null);
      opts = { ...opts, ...this.arrival.update(dt) };
    } else if (s === S.ENDING) {
      opts = { ...opts, ...this.ending.update(dt) };
    } else {
      // The title is seen at sunset, with the valley idling behind it.
      view.updateActors(dt, st, {});
      view.setMarkers(null, null);
      opts = { ...opts, ...this.title.update(dt) };
    }
    if (this.say) this.speechAt(this.say.actor, this.say.text);
    else $('speech').hidden = true;
    // The valley moves up out of the way of a card that would hide him (see updateContext).
    if (s !== S.VISIT && s !== S.RUINS && s !== S.PLANNING) this.lift = 0;
    this.lifted += (this.lift - this.lifted) * (1 - Math.exp(-dt * 6));
    opts.lift = this.lifted;
    view.update(dt, st, opts);
    this.updateTips(dt);
    mountain.update(dt); // after the camera, so its words keep up with its mouth
  }
}
Object.assign(Game.prototype, Panels, Visit);
