// The Long Bet, won. The mountain shuts its eyes, and the valley's own history goes by.
import { S } from './states.js';
import { WORLD, groundHeight } from '../sim/world.js';
import { yearOf } from '../sim/sim.js';
import { idolName } from '../sim/visit.js';
import { $, esc, n0, plural } from './dom.js';

const WEIGHT = { stage: 9, idea: 6, eruption: 8, omen: 8, thread: 7, raid: 6, fire: 6, fever: 6, feud: 6, blight: 6, age: 6, bridge: 5, 'bridge-lost': 4, flood: 4, 'knowledge-lost': 5, recovery: 3, store: 3, tornado: 5 };
const LINES = 24;

export class Ending {
  constructor(game) {
    this.g = game;
    this.el = $('ending');
  }
  begin() {
    const g = this.g;
    const st = g.sim;
    g.arrival.end();
    g.setState(S.ENDING);
    this.t = 0;
    this.asleep = false;
    this.rolling = false;
    this.done = false;
    this.el.hidden = true;
    g.mountain.resting = 'open';
    g.mountain.say('long-won', { mood: 'wide', now: true, after: () => {
      this.asleep = true;
      this.t = 0;
      g.sound.sleep();
    } });
    // The valley's history: its weightiest moments, spread over all of its years.
    const all = st.chronicle.filter((e) => e.type !== 'collapse');
    const span = Math.max(1, yearOf(st) / LINES);
    const best = new Map();
    for (const e of all) {
      const k = Math.floor(e.year / span);
      const w = WEIGHT[e.type] || 1;
      if (!best.has(k) || w > best.get(k).w) best.set(k, { e, w });
    }
    this.lines = [...best.values()].map((x) => x.e).sort((a, b) => a.year - b.year);
  }
  roll() {
    const g = this.g;
    const st = g.sim;
    this.rolling = true;
    this.t = 0;
    const s = st.stats;
    this.el.innerHTML = `<div class="roll">
      <h1>The mountain sleeps</h1>
      <p class="sub">${esc(g.landName)}, year 0 to year ${n0(yearOf(st))}</p>
      ${this.lines.map((e) => `<p><i>${n0(e.year)}</i>${esc(e.text)}</p>`).join('')}
      <p class="sub">${n0(s.births)} people were born here and ${n0(s.deaths)} are buried on the hill. ${plural(s.floods + s.greatFloods, 'flood')}, ${plural(s.eruptions, 'eruption')}, ${plural(st.bets.won, 'bet')} won out of ${n0(st.bets.made)}.</p>
      <p class="sub">${esc(st.idol.shape === 'self' ? 'They carved a good likeness of you.' : `They still think you are ${idolName(st.idol)}.`)}</p>
      <p class="sub">Tonight there are ${plural(st.households.length, 'house')} with a light in the window.</p>
      <h2>Long Odds</h2>
      <p class="sub">There is nobody left to bet with. You can stay as long as you like.</p>
    </div>`;
    this.el.hidden = false;
    this.el.scrollTop = 0;
  }
  buttons() {
    if (this.done) return;
    this.done = true;
    $('ruinbar').innerHTML = '<div class="txt"><b>It is asleep.</b> The years are yours now. Nothing you do from here on is a bet.</div><span class="btns"><button class="primary" data-act="next">Stay <kbd>Enter</kbd></button><button data-act="share">Copy the result</button><button data-act="title">Title</button></span>';
    $('ruinbar').hidden = false;
  }
  update(dt) {
    const { view, mountain } = this.g;
    this.t += dt;
    view.updateActors(dt, this.g.sim, {});
    view.setMarkers(null, null);
    if (this.asleep) mountain.resting = 'asleep';
    if (this.asleep && !this.rolling && this.t > 5) this.roll();
    if (!this.rolling) {
      view.cam.tx = view.crater[0];
      view.cam.ty = 84;
      view.cam.tzoom = view.baseZoom();
      return { ambient: true, dayRate: 0 };
    }
    // From the river up to the last house, once, while the names go by.
    const roll = this.el.firstElementChild;
    const far = roll ? roll.scrollHeight + this.el.clientHeight * 0.2 : 1;
    const speed = this.fast ? 260 : 44;
    this.y = this.t === dt ? 0 : (this.y || 0) + speed * dt;
    if (roll) roll.style.transform = `translateY(${Math.round(this.el.clientHeight * 0.86 - this.y)}px)`;
    const u = Math.min(1, this.y / far);
    const x = 300 + (WORLD.x1 - 480 - 300) * u;
    view.cam.tx = x;
    view.cam.ty = groundHeight(x) + 44;
    view.cam.tzoom = Math.max(1.5, view.baseZoom() * 0.75);
    view.watching = x;
    if (u >= 1) this.buttons();
    return { ambient: true, dayRate: 5, camRate: 1.2 };
  }
  skip() {
    if (this.done) return;
    if (this.rolling) this.fast = true;
    else if (!this.g.mountain.skip() && this.asleep) this.t = 9;
  }
  end() {
    this.el.hidden = true;
    this.fast = false;
  }
}
