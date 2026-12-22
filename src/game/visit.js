// Being in the valley: what the god is standing at, what he can do there, who wants a word with him,
// and the card, hints and figures around it. Methods of Game, kept apart from it for length.
import { BALANCE as B } from '../sim/balance.js';
import { WORLD, PLOT_SITES, HOUSE_SLOTS, groundHeight } from '../sim/world.js';
import * as Sim from '../sim/sim.js';
import { summary } from '../sim/risks.js';
import { IDEAS, PRACTICES, CROPS, CROP, BRIDGE, WORK_TOUCH, ASK, IDOL, holds, holders } from '../sim/decisions.js';
import { answer } from '../sim/asks.js';
import { partOf } from '../sim/omens.js';
import { showFace, idolName, idolSees } from '../sim/visit.js';
import { murmur } from './murmurs.js';
import { S } from './states.js';
import { LIFT } from './sprites.js';
import { $, esc, n0, plural, cap, touch, belief, store, small, low, key } from './dom.js';

const TUTORIAL = B.tutorial;
// Where people stand who are waiting for him: between two fields, clear of the granary.
const SPOTS = { low: [322, 374, 426, 582, 634, 686], ridge: [1082, 1142, 1202, 1262, 1322, 1382] };
const LEDGE = 700; // where the mountain can be spoken to in private
const STATUE = 950;

export const Visit = {
  // ---- what he is standing at -----------------------------------------------------------------
  nearest() {
    const a = this.me();
    if (!a) return null;
    let best = null;
    const consider = (x, t) => {
      const d = Math.abs(a.x - x);
      if (d < t.reach && (!best || d + t.bias < best.d)) best = { x, ...t, d: d + t.bias };
    };
    if (this.state === S.VISIT) for (const k of this.askers) if (k.here) consider(k.x, { kind: 'ask', id: k.i, top: k.hot ? 34 : 27, reach: 18, bias: -40 });
    for (const s of PLOT_SITES) consider(s.x, { kind: 'plot', id: s.id, top: 14, reach: 25, bias: 0 });
    if (this.view.graves[0].enabled) consider(866, { kind: 'graves', id: 0, top: 16, reach: 66, bias: 30 });
    if (this.view.floodStone.enabled) consider(280, { kind: 'floodstone', id: 0, top: 20, reach: 9, bias: -10 });
    if (this.view.shrine.enabled) consider(STATUE, { kind: 'shrine', id: 0, top: 30, reach: 16, bias: -8 });
    consider(268, { kind: 'bridge', id: 0, x: 262, top: 22, reach: 16, bias: -8 });
    consider(WORLD.granaryX, { kind: 'granary', id: 0, top: 36, reach: 20, bias: -6 });
    consider(WORLD.ridgeStoreX, { kind: 'store', id: 0, top: 24, reach: 18, bias: -6 });
    for (const s of HOUSE_SLOTS) if (this.sim.houses[s.id].state !== 'gone') consider(s.x, { kind: 'house', id: s.id, top: 28, reach: 13, bias: 14 });
    const stage = Sim.isAlive(this.sim) ? this.sim.civ.stage : this.sim.stats.peakStage;
    if (stage >= 3) consider(1240, { kind: 'civic', id: stage, top: stage >= 4 ? 150 : 80, reach: 190, bias: 40 });
    if (best) best.key = best.kind + best.id;
    return best;
  },

  describe(t) {
    const st = this.sim;
    const year = Sim.yearOf(st);
    const ago = (y) => (year - y <= 0 ? 'this year' : `${plural(year - y, 'year')} ago`);
    if (t.kind === 'plot') {
      const p = st.plots[t.id];
      const low = p.elev === 'low';
      const place = low ? 'Floodplain' : 'Ridge';
      const trait = low
        ? `Rich river silt: about ${B.yield.low} food a year. Every flood reaches it.`
        : `Thin soil: about ${B.yield.ridge} food a year. Ordinary floods never climb this far; drought bites harder.`;
      const by = p.builtBy ? ` Cleared by ${p.builtBy === 'village' ? 'the village' : p.builtBy} in year ${p.builtYear}.` : '';
      if (p.state === 'forest') {
        const f = st.forest.stands[p.stand];
        const side = f.side;
        const game = st.forest.game[side];
        const cover = Math.round(Sim.forestCover(st, side) * 100);
        const how = f.wood >= 7.5 ? 'Old trees, never cut.' : f.wood >= 2 ? 'Thinned, and growing back.' : f.wood > 0 ? 'Seedlings among the stumps.' : 'Stumps. It will only grow back if a neighbouring stand still has trees to seed it.';
        const cut = !p.far || st.bridge.built;
        return {
          kind: 'fell', forest: true, title: `Stand of the ${side} forest`,
          text: `${how} ${Math.round(f.wood)} timber here; ${cover}% of the ${side} forest still stands. ${game < 1 ? 'There is no game left in it.' : game < 8 ? 'Game is scarce.' : 'There is game under the trees.'}`,
          action: cut && f.wood >= 0.5 ? `Fell for timber (${Math.round(f.wood)})` : null,
          action2: cut ? 'Clear it for a field' : null,
          note: cut ? '' : 'There is no way across the river.',
        };
      }
      const cropLine = ` Sown with ${CROP[p.crop].name.toLowerCase()}: ${CROP[p.crop].does.toLowerCase()}`;
      if (p.state === 'wild') return { kind: 'build', title: `${place} site`, text: `Open ground. ${trait}`, action: 'Clear a field here' };
      if (p.state === 'overgrown') return { title: `Overgrown ${place.toLowerCase()} field`, text: `Abandoned ${ago(p.since)}; last worked in year ${Math.max(0, p.lastWorked)}.${by} ${trait}`, action: 'Clear this field again', kind: 'build' };
      if (p.state === 'damaged') return { title: `Flood-damaged ${place.toLowerCase()} field`, text: `Buried in silt since year ${p.since}. Seed-saving households can restore it in spring; nobody else knows how.${by}`, action: 'Dig out and repair this field', kind: 'repair' };
      if (p.state === 'eroded') return { title: 'Lost to the river', text: `The river cut this bank away in year ${p.since}.` };
      return { title: `${place} field`, text: `${trait}${by}${cropLine}` };
    }
    if (t.kind === 'graves') {
      const n = st.stats.deaths;
      return { title: 'The burying ground', text: `${n0(n)} ${n === 1 ? 'person lies' : 'people lie'} on this hill. The first was buried in year ${st.stats.firstDeath}${Sim.isAlive(st) ? '' : '; nobody is left to tend the stones'}.` };
    }
    if (t.kind === 'floodstone') {
      const marks = st.river.floods.filter((f) => f.level >= 1);
      const big = marks.filter((f) => f.level >= 2).map((f) => f.year);
      return { title: 'The flood stone', text: `A standing stone by the bank, with a notch cut for each time the river came over. ${marks.length ? `${marks.length === 1 ? '1 notch' : `${marks.length} notches`} in living memory${big.length ? `; the deep ones are for year ${big.join(', ')}` : ''}.` : `The last notch is for year ${st.river.lastFlood.year}, older than anyone here.`}` };
    }
    if (t.kind === 'shrine') {
      const idol = st.idol;
      const own = idol.shape === 'self';
      const alive = Sim.isAlive(st);
      const tended = alive && st.year0.shortage <= 0.001;
      const bowl = !alive ? ' Nobody is left to say who it was.' : tended ? ' There is grain in the bowl this year.' : ' The bowl is empty this year.';
      const words = idol.words ? ` Under it is cut: “${idol.words}”` : '';
      return {
        kind: 'face', title: own ? 'A statue of you' : `They think you are ${idolName(idol)}`,
        text: `${own ? 'It is a fair likeness, apart from the chin.' : idolSees(idol)}${words}${bowl}`,
        tags: own ? null : IDOL[idol.shape].t,
        action: !own && alive && !this.tutorial ? 'Stand here until they see your face' : null,
      };
    }
    if (t.kind === 'bridge') {
      const br = st.bridge;
      const far = st.plots.filter((p) => p.far && p.state !== 'wild' && p.state !== 'eroded').length;
      const stands = br.built ? `A ${BRIDGE[br.built].name.toLowerCase()} has stood here since year ${br.builtYear}.` : br.lostYear !== null ? `The last bridge was lost in year ${br.lostYear}.` : 'Nothing crosses the river here yet.';
      const plan = br.plan && br.plan !== br.built ? ` Planned: a ${BRIDGE[br.plan].name.toLowerCase()}, ${br.progress} of ${BRIDGE[br.plan].years} years built.` : br.plan ? ' The village keeps it up.' : '';
      return { kind: 'open', title: 'The crossing', text: `${stands}${plan} Across the water lie two fields of unworked soil${far ? ` (${far} cleared)` : ''} and the road downriver, where new families and their ideas come from.`, action: this.tutorial ? null : 'Plan a bridge' };
    }
    if (t.kind === 'granary') {
      const g = st.stores.low;
      const n = Sim.carryAmount(st);
      return {
        kind: 'carry',
        title: 'Lowland granary',
        text: `Holds ${n0(g.food)} food and ${n0(g.seed)} seed. It stands on the floodplain: a big flood ruins most of what is inside.`,
        action: st.stores.ridge.built ? (n >= 0.5 ? `Carry ${n0(n)} seed up to the ridge store` : null) : null,
        note: st.stores.ridge.built ? (n >= 0.5 ? '' : 'There is no seed here to carry.') : 'Build a store on the ridge and seed can be carried up from here.',
      };
    }
    if (t.kind === 'store') {
      const r = st.stores.ridge;
      if (!r.built) return { title: 'Dry shelf on the ridge', text: 'Stone footings and a marker stake. A seed store here would sit above any ordinary flood.', action: 'Build a seed store here', kind: 'store' };
      return { title: 'Ridge seed store', text: `Built by ${r.builtBy === 'village' ? 'the village' : r.builtBy} in year ${r.builtYear}. Holds ${n0(r.seed)} seed and ${n0(r.food)} food. Households that know seed saving carry part of each harvest's seed up here.` };
    }
    if (t.kind === 'civic') {
      const alive = Sim.isAlive(st);
      const yr = st.civ.reached[t.id];
      if (t.id >= 4) return alive
        ? { title: 'The Hold', text: `Finished in year ${yr}. Seven garden terraces against the cliff, a seed vault at the foot, and every one of the ${st.households.length} households under one roof, above any flood.` }
        : { title: 'The Hold, empty', text: `Finished in year ${yr}, abandoned in year ${st.collapse.year}. The terraces have gone to scrub and the vault door stands open.` };
      return alive ? { title: 'City blocks', text: `Stone houses of several storeys, raised from year ${yr}. Households without a house of their own live here.` } : { title: 'Ruined city blocks', text: `Raised from year ${yr}, empty since year ${st.collapse.year}.` };
    }
    const s = st.houses[t.id];
    if (s.state === 'home') {
      const h = this.hh(s.hid);
      const lin = h.lineage;
      const how = !h.knows ? 'They do not know how to save seed.' : lin && lin.root === 'demo' ? `They save seed, a practice ${lin.by} demonstrated in year ${lin.year}.` : `They save seed${lin ? `, as ${lin.by}'s household always has` : ''}.`;
      const also = IDEAS.filter((p) => p.id !== 'seed' && holds(h, p.id)).map((p) => p.name.toLowerCase());
      return { kind: 'open', hid: h.id, title: `${h.name}'s household`, text: `${h.size} people, ${h.adults} grown. Of the ${this.lineNames(h.lines)} line${h.lines.length > 1 ? 's' : ''}. Here since year ${h.since}. ${how}${also.length ? ` They also keep: ${also.join(', ')}.` : ''}`, action: 'Meet the household' };
    }
    const what = { empty: 'An empty house', ruin: 'A ruin', rubble: 'Rubble' }[s.state];
    return { title: what, text: s.state === 'empty' ? `The household left ${ago(s.since)}.` : s.state === 'ruin' ? `The roof fell in ${ago(s.since)}.` : `Only the footings are left. It has lain like this for ${plural(year - s.since, 'year')}.` };
  },

  // The nearest villagers within reach who do not yet hold the practice.
  // The houses of the nearest villagers who could still learn it (null: of anybody near).
  witnesses(practice = 'seed') {
    const a = this.me();
    if (!a) return [];
    const out = [];
    for (const [id, v] of this.view.actors) {
      if (id < 0 || v.leaving) continue;
      const h = this.hh(id);
      if (h && (practice === null || !holds(h, practice)) && Math.abs(v.x - a.x) <= B.teachRadius) out.push({ h, d: Math.abs(v.x - a.x) });
    }
    return out.sort((p, q) => p.d - q.d).slice(0, B.teachWitnesses).map((o) => o.h);
  },

  // ---- doing things ---------------------------------------------------------------------------
  spend(result, sound) {
    if (!result.ok) {
      this.toast(cap(result.text), true);
      this.sound.deny();
      return false;
    }
    this.toast(cap(result.text));
    this.sound[sound]();
    this.view.sync(this.sim);
    this.view.syncActors(this.sim, true);
    this.refreshHud();
    this.keep();
    return true;
  },
  siteAction() {
    const t = this.nearest();
    if (this.state !== S.VISIT || !t || t.key !== this.inspect) return;
    if (t.kind === 'ask') return this.answerAsk(0);
    if (!this.describe(t).action) return;
    this.picking = false;
    const st = this.sim;
    const a = this.me();
    const dust = (up, n) => this.view.emit('dust', t.x, groundHeight(t.x) + up, n);
    if (t.kind === 'house') return this.openHouse(st.houses[t.id].hid);
    if (t.kind === 'bridge') return this.openBridge();
    if (t.kind === 'shrine') {
      if (this.spend(showFace(st, 'you'), 'teach')) (this.view.flash(STATUE, true), this.remark('did-face'));
    } else if (t.kind === 'plot' && st.plots[t.id].state === 'forest') {
      if (this.spend(Sim.fellStand(st, t.id, 'you'), 'build')) (dust(6, 18), this.remark('did-fell'));
    } else if (t.kind === 'plot') {
      const p = st.plots[t.id];
      if (this.spend(p.state === 'damaged' ? Sim.repairPlot(st, t.id, 'you') : Sim.buildPlot(st, t.id, 'you'), 'build')) (dust(2, 14), this.remark(p.elev === 'low' ? 'did-low' : 'did-ridge'));
    } else if (t.kind === 'store') {
      if (this.spend(Sim.buildRidgeStore(st, 'you'), 'build')) (dust(4, 16), this.remark('did-store'));
    } else if (t.kind === 'granary') {
      if (this.spend(Sim.carrySeedUphill(st, 'you'), 'carry')) {
        this.view.emit('seed', a.x, groundHeight(a.x) + 12, 8);
        // The walk itself is shown: he makes the climb with the sack.
        a.controlled = false;
        a.target = WORLD.ridgeStoreX + 10;
        this.carrying = a;
      }
    }
  },
  // T opens the list of ideas the god can show; a number picks one.
  teach(id) {
    if (this.state !== S.VISIT) return;
    if (!id) {
      this.picking = !this.picking;
      this.inspect = null;
      return this.sound.click();
    }
    const ws = this.witnesses(id);
    const a = this.me();
    if (!ws.length) return this.toast('Nobody close enough still needs to learn that. Walk up to some villagers first.', true), this.sound.deny();
    if (this.spend(Sim.demonstrate(this.sim, null, ws.map((h) => h.id), 'you', id), 'teach')) {
      this.picking = false;
      this.view.emit('seed', a.x, groundHeight(a.x) + 10, 16);
      this.view.flash(a.x, false);
      this.remark(`did-${id}`);
      for (const h of ws) {
        const v = this.view.actors.get(h.id);
        v.target = null;
        v.wait = 3;
        v.dir = Math.sign(a.x - v.x) || 1;
      }
    }
  },
  // The other thing on the card.
  second() {
    const t = this.nearest();
    if (this.state !== S.VISIT || !t || t.key !== this.inspect) return;
    if (t.kind === 'ask') return this.answerAsk(1);
    if (t.kind !== 'plot') return;
    const p = this.sim.plots[t.id];
    if (p.state === 'forest') {
      if (this.spend(Sim.clearStand(this.sim, t.id, 'you'), 'build')) (this.view.emit('dust', t.x, groundHeight(t.x) + 6, 22), this.remark('did-fell'));
      return;
    }
    if (p.state === 'eroded') return;
    const next = CROPS[(CROPS.findIndex((c) => c.id === p.crop) + 1) % CROPS.length];
    const r = Sim.setCrop(this.sim, t.id, next.id, 'you');
    if (r.ok) (this.toast(`${r.text} ${next.does}`), this.sound.click(), this.keep());
    if (new Set(Sim.builtPlots(this.sim).map((q) => q.crop)).size > 1) this.remark('did-crops');
    this.ctxHtml = null;
  },

  // ---- people who want a word -----------------------------------------------------------------
  placeAskers() {
    const st = this.sim;
    const me = this.me();
    const spots = (me.x > 900 ? SPOTS.ridge : SPOTS.low).filter((x) => Math.abs(x - me.x) > 44).sort((p, q) => Math.abs(p - me.x) - Math.abs(q - me.x));
    for (const k of this.askers || []) if (k.actor) this.view.removeActor(k.actor.id);
    this.askers = st.asks.map((ask, i) => {
      const hot = ask.pid === null;
      const k = { i, ask, hot, x: hot ? LEDGE : spots.shift(), here: ask.done === null, text: null, actor: null };
      if (!hot && k.here) {
        const p = st.people.find((q) => q.id === ask.pid);
        k.actor = this.view.addActor(-10 - i, p ? `v${p.hid % 8}` : 'v0', k.x);
        k.actor.dir = Math.sign(me.x - k.x) || 1;
      }
      return k;
    });
    if (this.askers.some((k) => k.here)) this.hint('asks', 'Somebody is waiting to talk to you.<span class="keysonly"> <kbd>N</kbd> takes you to whatever is waiting.</span><span class="tap"> Tap their mark on the strip to go there.</span>');
  },
  answerAsk(o) {
    const t = this.nearest();
    if (this.state !== S.VISIT || !t || t.kind !== 'ask' || t.key !== this.inspect) return;
    const k = this.askers[t.id];
    if (k.ask.done !== null || !k.ask.labels[o]) return;
    const r = answer(this.sim, k.i, o, 'you');
    if (!r.ok) return this.toast(r.text, true), this.sound.deny();
    k.text = r.text;
    k.choice = k.ask.labels[o];
    if (this.tip && this.tip.id === 'asks') this.tip.t = 0;
    this.sound.good();
    this.view.sync(this.sim);
    this.view.syncActors(this.sim, false);
    this.refreshHud();
    this.keep();
    if (k.hot && o === 0) (this.sound.sealed(), (this.view.shake = 0.5));
    if (k.actor && k.ask.id === 'wander' && o === 0) (k.road = true), (k.t = 1.2);
  },
  updateAskers(dt) {
    const me = this.me();
    for (const k of this.askers) {
      if (!k.here) continue;
      const near = Math.abs(me.x - k.x) < 60;
      if (k.hot) {
        // The mountain has something to say, to whoever comes close. What it is stands on the card.
        if (near && !k.spoken && !this.mountain.busy) (k.spoken = true), this.mountain.say('offer', { mood: 'open' });
        if (k.ask.done !== null && !near) k.here = false;
        continue;
      }
      const a = k.actor;
      if (a.target === null) {
        if (near) a.dir = Math.sign(me.x - a.x) || a.dir;
        if (k.gone) (this.view.removeActor(a.id), (k.here = false));
        else if (k.ask.done !== null && ((k.t = (k.t === undefined ? 1e9 : k.t) - dt) <= 0 || !near)) {
          k.gone = true;
          const h = this.hh(Number.isInteger(k.ask.hid) ? k.ask.hid : (this.sim.people.find((p) => p.id === k.ask.pid) || {}).hid);
          a.target = k.road || !h ? WORLD.x1 - 10 : this.view.homeX(h);
        }
      } else k.x = a.x;
    }
    this.view.scenes.marks(this.askers.filter((k) => k.here && k.ask.done === null).slice(0, 3).map((k) => ({ x: () => k.x, hot: k.hot })), this.sim.omens);
  },
  // What is waiting for him, and where.
  wants() {
    if (this.state !== S.VISIT || !this.askers) return [];
    const out = this.askers.filter((k) => k.here && k.ask.done === null).map((k) => ({ x: k.hot ? k.x : k.x + (k.x < 900 ? 9 : -9), hot: k.hot }));
    if (this.statueNew) out.push({ x: STATUE - 6 });
    return out;
  },
  jumpNext() {
    const a = this.me();
    if (this.state !== S.VISIT || !a) return;
    const list = this.wants();
    const all = (list.length ? list.map((w) => w.x) : [WORLD.granaryX, STATUE, WORLD.ridgeStoreX, 1240, 330].filter((x) => !this.tutorial || x < TUTORIAL.wall)).sort((p, q) => p - q);
    this.blink(all.find((x) => x > a.x + 20) || all[0]);
  },
  // Being somewhere else.
  blink(x) {
    const a = this.me();
    if (!a || this.picking || this.carrying || (this.state !== S.VISIT && this.state !== S.RUINS)) return;
    const to = Math.round(Math.max(this.edge(-1), Math.min(this.edge(1), x)));
    if (Math.abs(to - a.x) < 14) return;
    this.view.emit('spark', a.x, groundHeight(a.x) + 9, 16);
    a.dir = Math.sign(to - a.x);
    a.x = to;
    this.view.flash(to, false);
    this.view.emit('rise', to, groundHeight(to) + 4, 12);
    this.sound.blink();
    this.blinkT = 0.5;
  },
  edge(side) {
    if (side < 0) return this.sim.bridge.built ? WORLD.farWalkMin : WORLD.walkMin;
    return this.tutorial && this.state === S.VISIT ? TUTORIAL.wall : WORLD.walkMax;
  },

  // ---- hints ----------------------------------------------------------------------------------
  // Each is given once, the first time it could be of use. They say what can be done, never what is wise.
  hint(id, text) {
    if (this.tutorial || this.book.has('hints', id) || this.tips.some((t) => t.id === id)) return;
    this.tips.push({ id, text });
  },
  updateTips(dt) {
    const el = $('tip');
    const betting = this.state === S.STAKES;
    // A hint never lies over what the mountain is saying. On a small screen there is no room for both.
    const clash = this.mountain.busy && (small() || this.mountain.el.getBoundingClientRect().left < el.parentNode.getBoundingClientRect().right);
    const may = ((this.state === S.VISIT && !this.guide && !this.picking && !(this.cardT > 0)) || betting) && !clash;
    const mine = this.tip && (this.tip.id === 'stakes') === betting;
    if (this.tip && ((may && mine && (this.tip.t -= dt) <= 0) || (this.tip.id === 'stakes' && !betting))) (this.tip = null), (el.hidden = true);
    if (!this.tip && may && this.tips.length && !this.mountain.busy) {
      const i = this.tips.findIndex((t) => (t.id === 'stakes') === betting);
      if (i < 0) return;
      this.tip = { ...this.tips.splice(i, 1)[0] };
      this.tip.t = 7 + this.tip.text.replace(/<[^>]*>/g, '').length * 0.06;
      this.book.add('hints', this.tip.id);
      el.innerHTML = `<div class="guide"><span>${this.tip.text}</span><button data-act="skip-tip" title="Close">✕</button></div>`;
    }
    el.hidden = !this.tip || !may || (this.tip.id === 'stakes') !== betting;
  },
  // The first visit: one thing at a time, in the valley itself.
  endGuide() {
    this.guide = null;
    this.ctxHtml = null;
    $('arrow').hidden = true;
    $('guide').hidden = true;
    store('long-odds-guided');
  },
  // The current step: what to say, and where in the valley to point (if anywhere).
  guideStep(t) {
    const g = this.guide;
    if (!g || this.state !== S.VISIT) return null;
    const st = this.sim;
    const a = this.me();
    const did = (type) => st.actions.some((x) => x.type === type);
    const wild = (id) => st.plots[id] && st.plots[id].state === 'wild';
    // The first step is a walk, so the site pointed at is never the one he starts on.
    if (g.x0 === undefined) g.x0 = a.x;
    const away = (x) => g.step > 0 || Math.abs(x - g.x0) > 40;
    const site = () => PLOT_SITES.filter((p) => p.elev === 'low' && !p.far && p.stand === undefined && wild(p.id) && away(p.x)).sort((p, q) => Math.abs(p.x - a.x) - Math.abs(q.x - a.x))[0];
    const at = t && t.kind === 'plot' && wild(t.id) && away(t.x);
    if (g.step === 0 && (at || did('build-plot'))) g.step = 1;
    if (g.step === 1 && did('build-plot')) g.step = 2;
    if (g.step === 2 && did('demonstrate')) g.step = 3;
    if (g.step === 3 && did('set-custom')) g.step = 4;
    if (g.step === 0) return { text: `Six families, a little food, and no farms. Walk to the staked ground.${key('A</kbd><kbd>D', 'Hold ◀ ▶.')}`, x: site() && site().x };
    if (g.step === 1) return { text: `Clear a field here. Work is paid for in food from their store.${key('E', 'Tap the gold button.')}`, x: at ? null : site() && site().x };
    if (g.step === 2) {
      const folk = [...this.view.actors.values()].filter((v) => v.id >= 0).sort((p, q) => Math.abs(p.x - a.x) - Math.abs(q.x - a.x))[0];
      return { text: `They will farm it. What they know dies with them unless it is passed on: stand among them and teach.${key('T', 'Tap Teach.')}`, x: folk && Math.abs(folk.x - a.x) > 40 ? folk.x : null };
    }
    if (g.step === 3) return { text: `While you are gone they live by their customs. Change one, then watch what they do.${key('C', 'Tap Customs.')}` };
    return { text: `${this.tutorial ? 'That is the work: build, teach, set customs. Do as much as you like, then step out of the world for a century.' : 'Do as much as you like. When you are ready to step out of the world, tell the mountain how long for.'}${key('J', 'Tap Step out.')}` };
  },

  // Now and then a villager near the god says what is on their mind.
  updateMurmur(dt, god) {
    const el = $('murmur');
    const m = this.murmuring;
    if (m) {
      m.t -= dt;
      const a = this.view.actors.get(m.id);
      if (m.t <= 0 || !a || !god) {
        this.murmuring = null;
        el.hidden = true;
      } else {
        const [sx, sy] = this.view.toScreen(a.x, this.view.surface(a.x) + a.e._h + 8);
        const w = el.offsetWidth / 2 + 6;
        el.style.left = `${Math.max(w, Math.min(window.innerWidth - w, sx))}px`;
        el.style.top = `${sy}px`;
      }
      return;
    }
    if (!god) return (el.hidden = true);
    if (low() && !$('tip').hidden) return; // no room for both
    // Nobody talks over the mountain.
    this.murmurT = this.mountain.busy ? Math.max(2.5, this.murmurT || 0) : (this.murmurT === undefined ? 4 : this.murmurT) - dt;
    if (this.murmurT > 0) return;
    this.murmurT = 6 + Math.random() * 6;
    const near = [...this.view.actors.entries()].filter(([id, a]) => id >= 0 && !a.leaving && Math.abs(a.x - god.x) < 130);
    if (!near.length) return;
    const [id] = near[Math.floor(Math.random() * near.length)];
    const h = this.hh(id);
    const text = h && murmur(this.sim, h, this.visit);
    if (!text) return;
    this.murmuring = { id, t: 4.2 + text.length * 0.04 };
    el.textContent = text;
    el.hidden = false;
  },

  // ---- the figures along the top ----------------------------------------------------------------
  refreshHud() {
    const st = this.sim;
    const s = summary(st);
    const best = this.book.longest;
    $('year').textContent = `Year ${n0(s.year)}`;
    $('visit').textContent = this.tutorial ? `Tutorial · ${s.stageName}` : `${s.stageName}${best > 0 ? (s.year > best ? ' · your longest' : ` · longest ${n0(best)}`) : ''}`;
    const known = IDEAS.filter((i) => holders(st, i.id)).length;
    const tight = window.innerWidth <= 620;
    const chip = (cls, value, label, tip) => `<div class="chip ${cls}" title="${esc(tip)}"><i class="ico ${cls}"></i><b>${value}</b><small>${label}</small></div>`;
    $('stats').innerHTML =
      (this.tutorial ? '' : chip('belief', n0(st.belief), tight ? 'belief' : 'believe in you', `${n0(st.belief)} of ${st.people.length} people believe in you. It is what you bet with and what omens cost. What you leave unspent keeps them brave.`)) +
      chip('people', s.people, tight ? plural(s.households, 'house') : `in ${plural(s.households, 'house')}`, `${s.people} people in ${s.households} houses, of ${st.lines.filter((l) => st.people.some((p) => p.lines.includes(l.id))).length} family lines`) +
      chip('food', n0(s.food), 'food', `Food in store: ${n0(s.food - s.foodRidge)} in the granary, ${n0(s.foodRidge)} on the ridge. Work is paid for out of this.`) +
      chip('seed', `${n0(s.seedLow)}${s.ridgeStore ? `<u>+${n0(s.seedRidge)}▲</u>` : ''}`, 'seed', s.ridgeStore ? `${n0(s.seedLow)} seed in the lowland granary, ${n0(s.seedRidge)} in the ridge store` : `${n0(s.seedLow)} seed, all in the lowland granary. There is no ridge store.`) +
      chip('fields', `${s.fieldsLow}<u>+${s.fieldsRidge}▲</u>`, s.damaged && !tight ? `fields · ${s.damaged} silted` : 'fields', `${s.fieldsLow} floodplain fields and ${s.fieldsRidge} ridge fields${s.damaged ? `; ${s.damaged} buried in flood silt` : ''}`) +
      chip('wood', n0(s.wood), tight ? 'wood' : `wood · ${Math.round((s.coverWest + s.coverEast) * 50)}% forest`, `${n0(s.wood)} cut timber. The west forest is ${Math.round(s.coverWest * 100)}% standing, the east ${Math.round(s.coverEast * 100)}%. Game: ${n0(st.forest.game.west)} west, ${n0(st.forest.game.east)} east.`) +
      chip('ideas', `${known}<u>/${IDEAS.length}</u>`, 'ideas', `${known} of ${IDEAS.length} ideas are kept by someone. ${s.knowers} houses know how to save seed.`);
  },

  // The card for whatever the god is standing at. It appears on its own; E does the main thing.
  updateContext() {
    const t = this.nearest();
    const a = this.me();
    const prompt = $('prompt');
    const box = $('context');
    const st = this.sim;
    const visit = this.state === S.VISIT;
    this.inspect = t ? t.key : null;
    const price = (kind) => (kind === 'fell' ? B.forest.fellCost : kind === 'clear' ? B.forest.clearCost : B.workCost[kind] || 0);
    const afford = (kind) => kind === 'open' || (kind === 'face' ? st.belief >= partOf(st, B.belief.face) : st.stores.low.food + st.stores.ridge.food >= price(kind));
    const cost = (kind) => (kind === 'open' ? '' : kind === 'face' ? ` ${belief(partOf(st, B.belief.face))}` : price(kind) ? ` · ${price(kind)} food` : ' · free');
    let html = '';
    if (visit && a && this.picking) {
      prompt.hidden = true;
      const near = this.witnesses(null).length;
      html = `<h3>Teach an idea</h3><p>${near ? 'You know all six. Everyone old enough in the houses of the three nearest villagers learns it.' : '<b>Nobody is close enough to hear you.</b> Walk up to some villagers.'} Each lesson costs ${B.workCost.teach} food. <button data-act="teach" class="cancel">Cancel <kbd>Esc</kbd></button></p><div class="plist">${PRACTICES.map((p, i) => {
        const who = this.witnesses(p.id);
        return `<button data-act="teach" data-arg="${p.id}" ${who.length && afford('teach') ? '' : 'disabled'}><kbd>${i + 1}</kbd> <b>${esc(p.name)}</b> <small>${holders(st, p.id)}/${st.households.length} houses keep it${who.length ? ` · would teach ${esc(who.map((h) => h.name).join(', '))}` : near ? ' · everyone near you knows it' : ''}</small><span>${esc(p.does)}</span>${touch(p.t)}</button>`;
      }).join('')}</div>`;
    } else if (t) {
      const k = t.kind === 'ask' ? this.askers[t.id] : null;
      const d = k ? { title: k.ask.title } : this.describe(t);
      if (t.kind === 'shrine') this.statueNew = false;
      const [sx, sy] = this.view.toScreen(t.x, groundHeight(t.x) + t.top);
      prompt.hidden = !!k;
      prompt.style.left = `${sx}px`;
      prompt.style.top = `${sy - 4}px`;
      if (prompt.dataset.k !== d.title) (prompt.dataset.k = d.title), (prompt.textContent = d.title);
      if (k) {
        // Somebody wants something. Every answer looks as good as the next.
        const keys = ['E', '2', '3'];
        const acts = k.ask.done !== null ? '' : k.ask.labels.map((l, o) => {
          const opt = ASK[k.ask.id].options[o];
          const c = opt.belief ? partOf(st, B.asks[opt.belief]) : 0;
          return `<div><button data-act="answer" data-arg="${o}" ${st.belief >= c ? '' : 'disabled'}><kbd>${keys[o]}</kbd> ${esc(l)}${c ? ` ${belief(c)}` : ''}</button>${touch(opt.t)}</div>`;
        }).join('');
        html = `<div class="card ask ${k.hot ? 'hot' : ''}"><div class="txt"><h3>${esc(k.ask.title)}</h3><p class="says">“${esc(k.ask.ask)}”</p>${k.text ? `<p class="out"><b>${esc(k.choice)}.</b> ${esc(k.text)}</p>` : ''}</div>${acts ? `<div class="acts">${acts}</div>` : ''}</div>`;
      } else {
        // Each button carries, underneath, what doing it would touch.
        const p = t.kind === 'plot' ? st.plots[t.id] : null;
        let mainTags = null;
        if (p && p.state === 'forest') mainTags = WORK_TOUCH.fell;
        else if (p && p.state !== 'damaged') mainTags = WORK_TOUCH[p.far ? 'field-far' : p.elev === 'low' ? 'field-low' : 'field-ridge'];
        else if (t.kind === 'store') mainTags = WORK_TOUCH.store;
        else if (t.kind === 'granary') mainTags = WORK_TOUCH.carry;
        let acts = '';
        if (visit && d.action) acts += `<div><button class="primary" data-act="site" ${afford(d.kind) ? '' : 'disabled'}><kbd>E</kbd> ${esc(d.action)}${cost(d.kind)}</button>${touch(mainTags)}</div>`;
        if (visit && d.forest && d.action2) acts += `<div><button data-act="crop" ${afford('clear') ? '' : 'disabled'}><kbd>2</kbd> ${esc(d.action2)}${cost('clear')}</button>${touch(WORK_TOUCH[`clear-${st.forest.stands[p.stand].side}`])}</div>`;
        else if (visit && p && !['wild', 'overgrown', 'eroded'].includes(p.state)) acts += `<div><button data-act="crop"><kbd>2</kbd> Sown with ${esc(CROP[p.crop].name.toLowerCase())}: change</button>${touch(CROP[p.crop].t)}</div>`;
        if (visit && d.action && !afford(d.kind)) acts += `<span class="more">${d.kind === 'face' ? 'They do not believe in you enough for this.' : 'Not enough food in store for this.'}</span>`;
        html = `<div class="card"><div class="txt"><h3>${esc(d.title)}</h3><p>${esc(d.text)}</p>${touch(d.tags)}${!acts && d.note && visit ? `<div class="more">${esc(d.note)}</div>` : ''}</div>${acts ? `<div class="acts">${acts}</div>` : ''}</div>`;
      }
    } else prompt.hidden = true;
    const step = !this.picking ? this.guideStep(t) : null;
    const arrow = $('arrow');
    // On a phone held sideways there is no corner to spare, so the guide leads the card.
    const gHtml = step ? `<div class="guide"><span>${step.text}</span><button data-act="skip-guide" title="Stop the hints">✕</button></div>` : '';
    const joined = low();
    if (joined) html = gHtml + html;
    const strip = joined ? '' : gHtml;
    if (strip !== this.guideHtml) (this.guideHtml = strip), ($('guide').innerHTML = strip);
    $('guide').hidden = !strip;
    if (step && step.x !== null && step.x !== undefined) {
      const [sx, sy] = this.view.toScreen(step.x, groundHeight(step.x) + 30);
      const w = window.innerWidth;
      const off = sx < 24 ? -1 : sx > w - 24 ? 1 : 0;
      arrow.hidden = false;
      arrow.textContent = off < 0 ? '◀' : off > 0 ? '▶' : '▼';
      arrow.className = off ? 'side' : '';
      arrow.style.left = `${off < 0 ? 24 : off > 0 ? w - 24 : sx}px`;
      arrow.style.top = `${off ? Math.min(sy, window.innerHeight * 0.6) : sy}px`;
    } else arrow.hidden = true;
    if (html !== this.ctxHtml) {
      this.ctxHtml = html;
      box.innerHTML = html;
    }
    box.hidden = !html;
    // Notices stand on top of the card, wherever its top is, unless that would hide him.
    if (!a) return;
    const top = (html ? box : $('strip').hidden ? $('bar') : $('strip')).getBoundingClientRect().top;
    const [, feet] = this.view.toScreen(a.x, groundHeight(a.x));
    if (top !== this.noteTop) (this.noteTop = top), document.body.style.setProperty('--notes', `${Math.round(window.innerHeight - top + 8)}px`);
    $('notes').classList.toggle('high', top - $('notes').offsetHeight - 10 < feet);
    if (html && !joined && !this.picking) this.lift = Math.min(LIFT, Math.max(this.lift, (this.view.settled(groundHeight(a.x)) + 10 - top) / this.view.cam.tzoom));
  },
};
