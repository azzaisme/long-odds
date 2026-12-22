// The valley drawn small, above the buttons: the ground, the houses, the fields, where he is, and
// what is waiting for him. Being somewhere else is a click.
import { WORLD, PLOT_SITES, HOUSE_SLOTS, FOREST_STANDS, groundHeight } from '../sim/world.js';
import { $ } from './dom.js';

const C = {
  g: '#8fb457', e: '#4a3f38', r: '#4c87a3', // turf, earth, river
  R: '#e0a54a', W: '#f3dcae', D: '#6b4a2f', L: '#ffe9a0', // roof, wall, door, a lit window
  S: '#b9b3b0', s: '#8f8a90', // stone
  T: '#5f8a3f', t: '#456a31', K: '#6b4a2f', // leaves, their shade, trunk
  F: '#d9b24c', f: '#8a7433', // a field
  x: '#7d7686', // what is left of something
  B: '#7cc4ff', b: '#e9fbff', o: '#0d111c', // himself
};
// Small pictures, one letter to a dot. The second of each pair is for narrow screens.
const PIC = {
  home: [['...R...', '..RRR..', '.RRRRR.', 'RRRRRRR', '.WWWWW.', '.WLDWW.', '.WWDWW.'], ['..R..', '.RRR.', 'RRRRR', '.WDW.', '.WDW.']],
  ruin: [['.......', '.......', '.x...x.', '.xx.xx.', '.xx.xx.'], ['.....', '.x...', '.xx.x']],
  tree: [['...T...', '..TTT..', '..TTt..', '.TTTTt.', '.TTTtt.', 'TTTTTtt', '...K...', '...K...'], ['..T..', '.TTt.', '.TTt.', 'TTTtt', '..K..']],
  sapling: [['..T..', '.TTt.', '..K..'], ['.T.', 'TTt']],
  store: [['..RRRR..', '.RRRRRR.', 'RRRRRRRR', '.SSSSSS.', '.SSDDSS.', '.SSDDSS.', '.s....s.', '.s....s.'], ['.RRRR.', 'RRRRRR', '.SDDS.', '.s..s.']],
  city: [['.S.......SS....', '.SS..SS..SS.SS.', 'SSS.SSSS.SS.SS.', 'SLS.SLSS.LS.SLS', 'SSS.SSLS.SS.SSS', 'SLSSSLSSSLSSSLS', 'SSSSSSSSSSSSSSS'], ['..S...SS.', 'S.SS.SSS.', 'SLSS.SLSS', 'SSSSSSSSS']],
  stone: [['.S.', 'SSS', '.S.', '.S.', 'sss'], ['.S.', 'SS.', 'ss.']],
  god: [['.ooooo.', '.obbbo.', '.oboBo.', 'ooBBBoo', 'oBBBBBo', 'oBBBBBo', 'oBBBBBo', 'ooBBBoo', '.oBBBo.', '.oooooo'], ['.ooo.', '.obo.', 'oBBBo', 'oBBBo', 'oBBBo', '.ooo.']],
};
const stamps = {};
function stamp(id, small) {
  const key = id + small;
  if (stamps[key]) return stamps[key];
  const rows = PIC[id][small];
  const c = document.createElement('canvas');
  c.width = Math.max(...rows.map((r) => r.length));
  c.height = rows.length;
  const g = c.getContext('2d');
  rows.forEach((r, y) => [...r].forEach((k, x) => C[k] && ((g.fillStyle = C[k]), g.fillRect(x, y, 1, 1))));
  return (stamps[key] = c);
}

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
    const key = [w, h, st.tick, st.actions.length, Math.round(me.x / 3), wants.map((a) => Math.round(a.x)).join(), blink, v && Math.round(v.x0 / 6)].join('|');
    if (key === this.key) return;
    this.key = key;
    this.w = w;
    if (this.c.width !== w * k || this.c.height !== h * k) (this.c.width = w * k), (this.c.height = h * k);
    const c = this.ctx;
    const small = +(w < 560);
    c.setTransform(k, 0, 0, k, 0, 0);
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, w, h);
    const base = h - 6;
    const y = (x) => Math.round(base - groundHeight(Math.max(WORLD.x0, Math.min(WORLD.x1 - 1, x))) * (small ? 0.05 : 0.085));
    const put = (id, x, lift = 0) => { const p = stamp(id, small); c.drawImage(p, Math.round(this.px(x) - p.width / 2), y(x) - p.height - lift); };
    // What he can see just now.
    if (v) (c.fillStyle = '#ffffff17'), c.fillRect(this.px(v.x0), 0, this.px(v.x1) - this.px(v.x0), h);
    for (let i = 0; i < w; i++) {
      const x = this.world(i);
      const river = x > WORLD.bridge.x0 + 14 && x < WORLD.bridge.x1 - 14;
      const top = river ? base + 1 : y(x);
      c.fillStyle = river ? C.r : C.e;
      c.fillRect(i, top, 1, h - top);
      if (!river) (c.fillStyle = C.g), c.fillRect(i, top, 1, 1);
    }
    for (const f of FOREST_STANDS) {
      const s = st.forest.stands[f.id];
      if (!s.cleared) put(s.wood > 3 ? 'tree' : 'sapling', f.x);
    }
    const wide = Math.max(4, Math.round((this.px(40) - this.px(0))));
    for (const p of PLOT_SITES) {
      const s = st.plots[p.id].state;
      const x = Math.round(this.px(p.x) - wide / 2);
      if (s === 'fallow' || s === 'planted') for (let i = 0; i < wide; i++) (c.fillStyle = i % 3 === 2 ? C.f : C.F), c.fillRect(x + i, y(p.x), 1, 2);
      else if (s === 'damaged') (c.fillStyle = C.x), c.fillRect(x, y(p.x), wide, 1);
    }
    if (st.bridge.built) (c.fillStyle = C.S), c.fillRect(this.px(WORLD.bridge.x0), base - 1, this.px(WORLD.bridge.x1) - this.px(WORLD.bridge.x0), 2);
    if (st.civ.stage >= 3) put('city', 1240, 1);
    for (const s of HOUSE_SLOTS) {
      const t = st.houses[s.id].state;
      if (t !== 'gone') put(t === 'home' ? 'home' : 'ruin', s.x);
    }
    put('store', WORLD.granaryX);
    if (st.stores.ridge.built) put('store', WORLD.ridgeStoreX);
    if (g.view.shrine.enabled) put('stone', 950);
    put('god', me.x);
    // Whoever, or whatever, is waiting.
    for (const a of wants) {
      const x = Math.round(this.px(a.x));
      const d = blink && !a.quiet ? 1 : 0;
      c.fillStyle = C.o;
      c.fillRect(x - 3, d, 6, small ? 9 : 12);
      c.fillStyle = a.hot ? '#ff8a4c' : '#ffd368';
      c.fillRect(x - 1, d + 1, 2, small ? 4 : 6);
      c.fillRect(x - 1, d + (small ? 6 : 8), 2, 2);
    }
  }
}
