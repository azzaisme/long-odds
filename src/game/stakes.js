// Stepping out. The mountain leans in with a price for each length of time, and the god decides what
// to put on it. Prices come from the valley as it stood when he arrived; his own feeling for a bet
// comes from the valley as it stands now, with the stake already out of it.
import { BALANCE as B } from '../sim/balance.js';
import { cloneSim, yearOf } from '../sim/sim.js';
import { offer, wins, placeBet, longReady, longOffer, purse } from '../sim/bets.js';
import { partOf } from '../sim/omens.js';
import { S } from './states.js';
import { $, esc, n0, belief } from './dom.js';

const SPANS = [1, 10, 100, 1000];
const span = (y) => (y === 1 ? '1 year' : `${n0(y)} years`);
const WORDS = [[0.05, 'next to no chance'], [0.25, 'long odds'], [0.45, 'poor odds'], [0.6, 'about even'], [0.85, 'good odds'], [2, 'as sure as it gets']];
const FEEL = { 1: 80, ...B.bets.feel };

export class Stakes {
  constructor(game) {
    this.g = game;
    this.el = $('stakes');
    this.pick = 100;
    this.share = 0; // of their belief, last time
    this.offers = {};
    this.feels = new Map();
    this.el.innerHTML = `
      <div id="slabs"></div>
      <div id="wager" class="box">
        <div class="line"><span id="wg-claim"></span><button data-act="another" id="wg-again"></button></div>
        <div class="gauge" id="wg-gauge">
          <span>never</span><div class="track"><i class="mine"></i><i class="its"></i></div><span>certain</span>
        </div>
        <div class="keyline"><span><i class="its"></i> the mountain’s guess</span><span><i class="mine"></i> <span id="wg-feel"></span></span></div>
        <div class="put" id="wg-put">
          <div class="quick"><button data-act="stake" data-arg="0">None</button><button data-act="stake" data-arg="0.25">Some</button><button data-act="stake" data-arg="0.5">Half</button><button data-act="stake" data-arg="1">Everything</button></div>
          <input type="range" id="wg-range" min="0" max="10" step="1" tabindex="-1" aria-label="How much belief to put on it">
        </div>
        <div class="sums" id="wg-sums"></div>
        <div class="row"><button data-act="close">Back <kbd>Esc</kbd></button><button class="danger" id="wg-go" data-act="commit"></button></div>
      </div>`;
    this.range = $('wg-range');
    this.range.addEventListener('input', () => this.put(Number(this.range.value)));
    this.range.addEventListener('change', () => this.range.blur());
  }

  // He has arrived: the mountain takes its one look.
  look(found, again = { 10: 0, 100: 0, 1000: 0 }) {
    this.found = found;
    this.again = again;
    this.futures = {};
    this.offers = {};
    this.feels = new Map();
    this.greeted = false;
    this.changed = false;
    if (found.asleep) for (const y of B.bets.years) this.offers[y] = { years: y, none: true, asleep: true };
    else for (const y of B.bets.years)
      this.g.odds.look(found, y, B.bets.trials[y], 'price', (list, done) => {
        if (!done || this.found !== found) return;
        this.futures[y] = list;
        this.offers[y] = offer(found, y, list, this.again[y]);
        if (this.g.state === S.STAKES) (this.g.sound.stone(), this.paint(), this.greet());
      });
  }
  get ready() { return B.bets.years.every((y) => this.offers[y]); }
  get long() { return longReady(this.g.sim); }
  // What is on the stone he is looking at: a bet, or null.
  get bet() {
    if (this.pick === 'long') return longOffer(this.g.sim);
    const o = this.offers[this.pick];
    return o && !o.none ? o : null;
  }
  get years() { return this.pick === 'long' ? B.long.years : this.pick; }

  open() {
    const g = this.g;
    if (g.tutorial || (g.state !== S.VISIT && g.state !== S.PLANNING)) return;
    g.setState(S.STAKES);
    this.safeT = 0;
    g.mountain.hush();
    g.sound.stir();
    this.g.view.face.wantLean = 1;
    this.feels.clear(); // something may have been done since
    if (this.pick === 'long' && !this.long) this.pick = 100;
    this.set(Math.round(this.share * g.sim.belief));
    this.paint();
    this.greet();
    if (!g.sim.asleep) g.hint('stakes', 'Pick a stone, then decide how much belief to put on it. The orange mark is how likely the mountain thinks it is. The blue haze is your own feeling, now that you have been down there. It pays in believers, out of its own purse, and the purse has a bottom.');
  }
  close() {
    if (this.wait) this.telling(false);
    const f = this.g.view.face;
    f.wantLean = 0;
    clearTimeout(this.feelT);
  }
  greet() {
    const m = this.g.mountain;
    if (this.g.sim.asleep) return;
    // The last bet is put to him before he sees any stones. Its stone is there afterwards, for him to pick or not.
    const broke = purse(this.g.sim) === 0;
    if (this.long && m.say(broke ? 'long-owed' : 'long-hold', { once: true, now: true, mood: 'wide', after: () => this.telling(false) })) {
      this.greeted = true;
      return this.telling(true);
    }
    if (this.greeted) return;
    if (!this.ready) return void (!m.busy && m.say('thinking', { mood: 'bored' }));
    this.greeted = true;
    const all = B.bets.years.map((y) => this.offers[y]);
    m.say(all.every((o) => o.none) ? 'price-none' : broke && Math.random() < 0.5 ? 'price-borrowed' : this.offers[100].alive === 0 ? 'price-hopeless' : 'price', { mood: 'open', now: !m.now });
  }

  telling(on) {
    this.wait = on;
    this.el.classList.toggle('wait', on);
    // Whoever was pressing keys to hurry it along has not chosen anything yet.
    this.safeT = on ? Infinity : performance.now() + 700;
    if (!on && this.g.state === S.STAKES) this.g.sound.stone();
  }

  key(k) {
    const st = this.g.sim;
    if (this.wait && k !== 'Escape') return this.g.mountain.skip();
    if (k === 'Escape' || k === 'j') return this.g.act('close');
    if (k === 'Enter') return this.commit();
    if (k === 'ArrowLeft' || k === 'a') return this.step(-1);
    if (k === 'ArrowRight' || k === 'd') return this.step(1);
    if (k === 'r') return this.another();
    if (SPANS[Number(k) - 1]) return this.choose(SPANS[Number(k) - 1]);
    if (k === '5' && this.long) return this.choose('long');
    const up = k === 'ArrowUp' || k === 'w' ? 1 : k === 'ArrowDown' || k === 's' ? -1 : 0;
    if (up) this.put(this.stake + up * Math.max(1, Math.round(st.belief / 24)));
  }
  // The mountain leans in over the stones: its face in the upper part of the frame, however the screen is turned.
  update(dt) {
    const { view, mountain, sim: st } = this.g;
    const { cw, ch } = view.viewRect;
    const tall = ch > cw;
    const low = ch < 520;
    const zoom = tall ? cw / 120 : low ? 2 : Math.max(2, Math.round(ch / 120) / 2);
    const eyes = tall ? 0.15 * ch : low ? 46 : 0.262 * ch;
    view.cam.tzoom = zoom;
    view.cam.ty = 119 + eyes / zoom - ch / zoom / 2;
    mountain.resting = st.asleep ? 'asleep' : 'open';
    view.watching = view.cam.x;
    view.updateActors(dt, st, {});
    view.updateChildren(dt, {});
    view.setMarkers(this.g.me(), null);
    return { ambient: true, deep: true, camRate: 5 };
  }

  // ---- choosing ------------------------------------------------------------------------------
  choose(pick, quiet) {
    this.pick = pick === 'long' ? 'long' : Number(pick);
    if (!quiet) this.g.sound.stone();
    this.set(this.pick === 'long' ? this.g.sim.belief : Math.round(this.share * this.g.sim.belief));
    this.paint();
    if (this.pick === 1 && !quiet) this.g.mountain.say('year', { once: true, mood: 'bored', now: true });
  }
  step(d) {
    const list = [...(this.long ? ['long'] : []), ...SPANS];
    this.choose(list[(list.indexOf(this.pick) + d + list.length) % list.length]);
  }
  another() {
    const g = this.g;
    const st = g.sim;
    const o = this.bet;
    if (!o || o.id === 'long') return;
    const cost = partOf(st, B.belief.again);
    if (!o.more) return g.mountain.say('again-out', { now: true, mood: 'bored' }), g.sound.deny();
    if (st.belief < cost) return g.toast('They do not believe in you enough for that.', true), g.sound.deny();
    st.belief -= cost;
    this.again[this.pick]++;
    this.offers[this.pick] = offer(this.found, this.pick, this.futures[this.pick], this.again[this.pick]);
    g.sound.stone();
    g.mountain.say('again', { now: true, mood: 'bored' });
    this.set(Math.min(this.stake, st.belief));
    g.keep();
    this.paint();
  }
  // How much. `quick` is a share of everything they have.
  quick(share) {
    this.put(Math.round(share * this.g.sim.belief));
  }
  put(n) {
    if (!this.bet || this.pick === 'long') return;
    const was = this.stake;
    this.set(n);
    this.share = this.g.sim.belief ? this.stake / this.g.sim.belief : 0;
    if (this.stake !== was) this.g.sound.coin(this.stake / Math.max(1, this.g.sim.belief), this.stake < was);
    this.paint(true);
  }
  set(n) { this.stake = this.bet ? Math.max(0, Math.min(this.g.sim.belief, n)) : 0; }

  // ---- his own feeling ------------------------------------------------------------------------
  // Futures of the valley as it is now, less the stake. Asked for once the hand has stopped moving.
  feel() {
    const id = `${this.pick}|${this.stake}`;
    const have = this.feels.get(id);
    if (have) return have.list;
    clearTimeout(this.feelT);
    this.feelT = setTimeout(() => {
      if (this.g.state !== S.STAKES || this.feels.has(id)) return;
      const c = cloneSim(this.g.sim);
      if (this.pick === 'long') placeBet(c, longOffer(c), c.belief, 'you');
      else c.belief -= this.stake;
      const got = { list: [] };
      this.feels.set(id, got);
      this.g.odds.look(c, this.years, FEEL[this.years], 'feel', (list) => {
        got.list = list.filter(Boolean);
        if (this.g.state === S.STAKES && `${this.pick}|${this.stake}` === id) this.gauge();
      }, true);
    }, 160);
    return null;
  }

  // ---- drawing ------------------------------------------------------------------------------
  paint(stakeOnly) {
    if (this.g.state !== S.STAKES) return;
    const st = this.g.sim;
    const year = yearOf(st);
    if (!stakeOnly) {
      const slab = (y) => {
        const o = this.offers[y];
        const on = this.pick === y;
        const top = st.asleep ? 'zzz' : y === 1 ? 'no bet' : !o ? '…' : o.none ? 'no bet' : `${o.pays}<small> to 1</small>`;
        const claim = st.asleep ? '' : y === 1 ? 'A pause, not a wager' : !o ? 'It is thinking' : o.none ? 'Too likely to bet on' : esc(o.claim);
        const says = y === 1 || !o || o.none ? '' : `“${esc(o.says)}”`;
        return `<button class="slab ${on ? 'on' : ''} ${y === 1 ? 'thin' : ''}" data-act="slab" data-arg="${y}"><span class="sp">${span(y)}</span><b>${top}</b><span class="cl">${claim}</span>${says ? `<em>${says}</em>` : ''}</button>`;
      };
      const l = this.long ? `<button class="slab gold ${this.pick === 'long' ? 'on' : ''}" data-act="slab" data-arg="long"><span class="sp">The Long Bet · 1,000 years</span><b>everything</b><span class="cl">Anyone at all, after it has done everything it can do. If you win, it sleeps.</span></button>` : '';
      const left = purse(st);
      const has = st.asleep ? '' : `<div class="purse">${!left ? 'The purse is empty. This is borrowed.' : `The mountain has ${belief(left)} ${st.won ? 'left to lose' : 'to lose'}`}</div>`;
      $('slabs').innerHTML = has + l + SPANS.map(slab).join('');
    }
    const o = this.bet;
    const to = `year ${n0(year + this.years)}`;
    $('wg-claim').innerHTML = o ? `<small>In ${to}</small> ${esc(o.claim)}` : `<small>Until ${to}</small> ${st.asleep ? 'Nobody to bet with' : this.pick === 1 || (this.offers[this.pick] && this.offers[this.pick].none) ? 'Nothing to bet on' : 'It is still thinking'}`;
    const again = $('wg-again');
    again.hidden = !o || o.id === 'long';
    if (o) again.innerHTML = o.more ? `Another <kbd>R</kbd> ${belief(partOf(st, B.belief.again))}` : 'No others';
    again.disabled = !o || !o.more;
    const can = !!o && o.id !== 'long' && st.belief > 0;
    $('wg-put').hidden = !can;
    this.range.max = st.belief;
    this.range.value = this.stake;
    this.range.style.setProperty('--at', `${st.belief ? (100 * this.stake) / st.belief : 0}%`);
    const left = st.belief - this.stake;
    const none = !o ? '' : o.id === 'long' ? `<span>On it <b>${belief(st.belief)}</b> all of it</span><span>If it comes off <b>quiet, for good</b></span><span>${st.belief >= st.people.length * 0.6 ? 'Most of them believe in you, and it will keep them brave' : `<b>${n0(st.belief)}</b> of ${n0(st.people.length)} believe in you. The more who do, the braver they will be`}</span>` : st.belief > 0
      ? `<span>On it <b>${belief(this.stake)}</b></span><span>If it comes off <b>${this.stake ? belief(this.stake * o.pays) : 'nothing'}</b>${this.stake * o.pays + st.belief > st.people.length ? ' <small>or everybody</small>' : ''}</span><span>Stays with them <b>${belief(left)}</b> <small>what keeps them brave</small></span>`
      : '<span>Nobody down there believes in you, so there is nothing to put on it.</span>';
    $('wg-sums').innerHTML = none;
    $('wg-go').innerHTML = `${this.pick === 'long' ? 'Take the Long Bet' : this.stake ? `Bet ${n0(this.stake)} and step out` : this.pick === 1 ? 'Step out for a year' : st.asleep ? 'Step out' : 'Step out, no bet'} <kbd>Enter</kbd>`;
    this.gauge();
  }
  gauge() {
    const o = this.bet;
    const offered = this.offers[this.pick];
    const its = this.el.querySelector('.track .its');
    const mine = this.el.querySelector('.track .mine');
    // The mountain does not say what it thinks of the Long Bet, or of a single year.
    const guess = o && o.of ? (o.k + 0.5) / (o.of + 1) : offered && offered.none && !offered.asleep ? 0.97 : null;
    its.hidden = guess === null;
    this.el.querySelector('.keyline .its').parentElement.style.visibility = guess === null ? 'hidden' : '';
    if (guess !== null) its.style.left = `${100 * guess}%`;
    const list = this.feel();
    const word = $('wg-feel');
    if (!list || list.length < 6) {
      mine.classList.add('dim');
      word.textContent = 'your feeling…';
      return;
    }
    const n = list.length;
    const k = o ? list.filter((x) => wins(o, x)).length : list.filter((x) => x.alive).length;
    const p = (k + 0.5) / (n + 1);
    const half = Math.max(0.035, 1.3 * Math.sqrt((p * (1 - p)) / n) + 0.02);
    const a = Math.max(0, p - half);
    const b = Math.min(1, p + half);
    mine.classList.remove('dim');
    mine.style.left = `${100 * a}%`;
    mine.style.width = `${100 * (b - a)}%`;
    word.textContent = `your feeling: ${WORDS.find(([x]) => k / n < x)[1]}${o ? '' : ' that anyone is left'}`;
    // Said once a visit, if what he did shows.
    if (o && o.of && n >= 40 && !this.changed && !this.g.mountain.busy && Math.abs(p - guess) > 0.28) {
      this.changed = true;
      this.g.mountain.say(p > guess ? 'price-better' : 'price-worse', { mood: p > guess ? 'wide' : 'bored' });
    }
  }

  // ---- done ----------------------------------------------------------------------------------
  commit() {
    const g = this.g;
    const st = g.sim;
    const o = this.bet;
    const years = this.years;
    if (years !== 1 && !this.offers[this.pick] && this.pick !== 'long') return; // still thinking
    if (performance.now() < (this.safeT || 0)) return;
    const all = this.stake > 0 && this.stake >= st.belief;
    let line = years === 1 ? null : years === 1000 && Math.random() < 0.5 ? 'go-thousand' : 'go-free';
    let staked = 0;
    if (o && (o.id === 'long' || this.stake > 0)) {
      staked = o.id === 'long' ? st.belief : this.stake;
      const r = placeBet(st, o, staked, 'you');
      if (!r.ok) return g.toast(r.text, true), g.sound.deny();
      st.bet.all = all;
      line = o.id === 'long' ? 'long-go' : all && staked >= 4 ? 'go-all' : o.pays >= 15 ? 'go-long-shot' : 'go-bet';
    }
    g.depart(years, { staked, line, words: o ? { pays: o.pays } : {} });
  }
}
