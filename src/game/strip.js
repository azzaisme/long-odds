// The valley drawn small, above the buttons: the ground, the houses, the fields, where he is, and
// what is waiting for him. Being somewhere else is a click.
import { WORLD, PLOT_SITES, HOUSE_SLOTS, FOREST_STANDS, groundHeight } from '../sim/world.js';
import { $ } from './dom.js';

const EARTH = '#4a3f38', TURF = '#7d9a4e', RIVER = '#4c87a3', DIM = '#8f8798', HOME = '#e8c07a', FIELD = '#c9a44a', TREE = '#5b7a3c', STONE = '#a9a3a0', GOD = '#7cc4ff', GOLD = '#f0c35a', HOT = '#ef7a3c';

export class Strip {
  constructor(game) {
    this.g = game;
    this.c = $('strip');
    this.ctx = this.c.getContext('2d');
    this.key = '';
    this.c.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const r = this.c.getBoundingClientRect();
      this.go(this.world(((e.clientX - r.left) / r.width) * this.w));
    });
  }
  // The stretch he can walk: across the river only when something crosses it.
  get span() {
    return this.g.sim.bridge.built ? [WORLD.x0, WORLD.x1 - 90] : [196, WORLD.x1 - 90];
  }
  px(x) { const [a, b] = this.span; return ((x - a) / (b - a)) * this.w; }
  world(px) { const [a, b] = this.span; return a + (px / this.w) * (b - a); }

  // A click near something that waits lands beside it; anywhere else, there.
  go(x) {
    const near = this.g.wants().map((w) => ({ w, d: Math.abs(this.px(w.x) - this.px(x)) })).sort((a, b) => a.d - b.d)[0];
    this.g.blink(near && near.d < 12 ? near.w.x : x);
  }

  draw() {
    const g = this.g;
    const st = g.sim;
    const me = g.me();
    const w = Math.round(this.c.clientWidth);
    const h = Math.round(this.c.clientHeight);
    if (!w || !me) return;
    const k = Math.min(2, window.devicePixelRatio || 1);
    const wants = g.wants();
    const blink = Math.floor(g.view.time * 2.4) % 2;
    const v = g.view.viewRect;
    const key = [w, h, st.tick, st.actions.length, Math.round(me.x / 4), wants.map((a) => Math.round(a.x)).join(), blink, v && Math.round(v.x0 / 6)].join('|');
    if (key === this.key) return;
    this.key = key;
    this.w = w;
    if (this.c.width !== w * k || this.c.height !== h * k) (this.c.width = w * k), (this.c.height = h * k);
    const c = this.ctx;
    c.setTransform(k, 0, 0, k, 0, 0);
    c.clearRect(0, 0, w, h);
    const base = h - 5;
    const y = (x) => Math.round(base - groundHeight(Math.max(WORLD.x0, Math.min(WORLD.x1 - 1, x))) * 0.075);
    const box = (color, x, top, bw, bh) => ((c.fillStyle = color), c.fillRect(Math.round(this.px(x) - bw / 2), Math.round(top), bw, bh));
    // What he can see just now.
    if (v) (c.fillStyle = '#ffffff12'), c.fillRect(this.px(v.x0), 0, (this.px(v.x1) - this.px(v.x0)), h);
    for (let i = 0; i < w; i++) {
      const x = this.world(i);
      if (x > WORLD.bridge.x0 + 14 && x < WORLD.bridge.x1 - 14) {
        c.fillStyle = RIVER;
        c.fillRect(i, base - 1, 1, h - base + 1);
        continue;
      }
      c.fillStyle = EARTH;
      c.fillRect(i, y(x), 1, h - y(x));
      c.fillStyle = TURF;
      c.fillRect(i, y(x), 1, 1);
    }
    for (const f of FOREST_STANDS) {
      const s = st.forest.stands[f.id];
      if (s.cleared) continue;
      const t = 1 + Math.round(Math.min(1, s.wood / 10) * 6);
      box(TREE, f.x - 8, y(f.x) - t, 2, t);
      box(TREE, f.x + 8, y(f.x) - t + 1, 2, t - 1);
    }
    for (const p of PLOT_SITES) {
      const s = st.plots[p.id].state;
      if (s === 'fallow' || s === 'planted') box(FIELD, p.x, y(p.x) - 1, Math.max(3, Math.round(w / 70)), 2);
      else if (s === 'damaged') box(DIM, p.x, y(p.x) - 1, 4, 1);
    }
    for (const s of HOUSE_SLOTS) {
      const t = st.houses[s.id].state;
      if (t === 'home') box(HOME, s.x, y(s.x) - 5, 3, 4);
      else if (t !== 'gone') box(DIM, s.x, y(s.x) - 3, 3, 2);
    }
    box(STONE, WORLD.granaryX, y(WORLD.granaryX) - 7, 4, 6);
    if (st.stores.ridge.built) box(STONE, WORLD.ridgeStoreX, y(WORLD.ridgeStoreX) - 6, 4, 5);
    if (st.civ.stage >= 3) box(HOME, 1240, y(1240) - 9, Math.round(w / 9), 8);
    if (g.view.shrine.enabled) box(STONE, 950, y(950) - 5, 2, 4);
    if (st.bridge.built) (c.fillStyle = STONE), c.fillRect(this.px(WORLD.bridge.x0), base - 3, this.px(WORLD.bridge.x1) - this.px(WORLD.bridge.x0), 1);
    for (const a of wants) {
      const x = Math.round(this.px(a.x));
      c.fillStyle = a.hot ? HOT : GOLD;
      if (blink || a.quiet) (c.fillRect(x - 1, 1, 2, 5), c.fillRect(x - 1, 7, 2, 2));
      else (c.fillRect(x - 1, 2, 2, 5), c.fillRect(x - 1, 8, 2, 2));
    }
    // Himself.
    const gx = Math.round(this.px(me.x));
    const gy = y(me.x) - 5;
    c.fillStyle = '#0d111c';
    c.fillRect(gx - 3, gy - 4, 6, 8);
    c.fillStyle = GOD;
    c.fillRect(gx - 1, gy - 3, 2, 6);
    c.fillRect(gx - 2, gy - 1, 4, 2);
  }
}
