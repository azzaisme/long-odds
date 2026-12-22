// Short scenes over the valley: belief flying from hand to hand, carts on the road, men with torches,
// fire in the thatch, and the small marks that say something is waiting. Nothing here touches the
// simulation; it only shows what happened there.
import { WORLD, groundHeight } from '../sim/world.js';

const rnd = Math.random;
const ROAD = 1500; // where the road out of the valley leaves the fields
// Where each omen waits.
const RUNE_AT = { river: 284, winter: 486, seed: 526, road: 1474, rain: 404, dream: 636, wind: 1010, fever: 562, quiet: 846 };
export const omenAt = (id) => RUNE_AT[id] || 560;

export class Scenes {
  constructor(view, z) {
    this.v = view;
    this.z = z;
    this.flies = [];
    this.later = [];
    this.walkers = [];
    this.fires = [];
    this.asks = [0, 1, 2].map(() => this.hidden('ask', z.badge + 0.2));
    this.runes = [0, 1, 2].map(() => this.hidden('rune', z.badge - 0.3));
    this.want = { asks: [], runes: [] };
  }
  hidden(tex, z) {
    const e = this.v.sprite(tex, 0, -500, z);
    e.enabled = false;
    return e;
  }
  clear() {
    for (const f of this.flies) f.e.destroy();
    for (const w of this.walkers) for (const p of w.parts) p.e.destroy();
    for (const f of this.fires) f.e.destroy();
    this.flies = [];
    this.later = [];
    this.walkers = [];
    this.fires = [];
    this.want = { asks: [], runes: [] };
  }
  // Everybody off the road: there is nobody left to come or go.
  empty() {
    for (const w of this.walkers) for (const p of w.parts) p.e.destroy();
    this.walkers = [];
    this.later = [];
  }
  after(t, fn) { this.later.push({ t, fn }); }

  // `n` motes leave `from(i)` one behind the other and land at `to()`. However many there are, no
  // more than forty are drawn; `each(share)` is called with how much of the whole has landed.
  fly(n, from, to, { gap = 0.06, time = 0.75, tex = 'mote', lift = 60, each, done } = {}) {
    const shown = Math.min(40, Math.max(0, Math.round(n)));
    if (!shown) return done && done();
    let landed = 0;
    for (let i = 0; i < shown; i++) {
      this.after(i * gap, () => {
        const [x0, y0] = from(i);
        const e = this.v.sprite(tex, x0, y0, this.z.fx - 0.2);
        this.flies.push({ e, x0, y0, to, t: 0, time: time * (0.85 + rnd() * 0.3), bend: (rnd() - 0.5) * 70, lift: lift * (0.6 + rnd() * 0.8), land: () => {
          landed++;
          if (each) each(landed / shown);
          if (landed === shown && done) done();
        } });
      });
    }
  }
  // From the doors of the houses, taken in turn.
  doors() {
    const at = this.v.lampSpots.length ? this.v.lampSpots : [[560, groundHeight(560) + 6]];
    return (i) => at[i % at.length];
  }
  // The dead go up and out.
  souls(n) {
    const door = this.doors();
    const spots = Array.from({ length: Math.min(24, n) }, () => door(Math.floor(rnd() * 99)));
    spots.forEach(([x, y], i) => this.after(i * 0.08, () => {
      const e = this.v.sprite('soul', x, y, this.z.fx - 0.2);
      this.flies.push({ e, x0: x, y0: y, to: () => [x + (rnd() - 0.5) * 4, y + 90], t: 0, time: 2.2, bend: 14 * (i % 2 ? 1 : -1), lift: 0, land: () => {} });
    }));
  }

  // A cart with its people walking beside it.
  cart(from, to, speed = 90) {
    const dir = Math.sign(to - from) || 1;
    const v = this.v;
    const skin = () => `v${Math.floor(rnd() * 8)}`;
    this.walkers.push({
      x: from, to, dir, speed,
      parts: [
        { e: v.sprite('cart', from, 0, this.z.actor + 0.2), dx: 0, tex: 'cart' },
        { e: v.sprite('v0_idle', from, 0, this.z.actor + 0.3), dx: 19, skin: skin() },
        { e: v.sprite('v0_idle', from, 0, this.z.actor + 0.1), dx: -18, skin: skin() },
      ],
    });
  }
  leave(n) {
    const door = this.doors();
    for (let i = 0; i < Math.min(5, n); i++) this.after(i * 0.35, () => this.cart(door(Math.floor(rnd() * 99))[0], ROAD, 120 + rnd() * 30));
  }
  come(n, bridge) {
    for (let i = 0; i < Math.min(4, n); i++) this.after(i * 0.4, () => this.cart((bridge ? WORLD.bridge.x0 - 30 : 900) + (bridge ? -1 : 1) * i * 30, 560 - i * 40, 130));
  }
  // Men with torches: in from the dark, a while at the granary, and away again with what they came for.
  raid(ms = 1.3) {
    for (let i = 0; i < 6; i++) {
      const v = this.v;
      const from = WORLD.granaryX + 230 + i * 17;
      const to = WORLD.granaryX + 16 + i * 8;
      const e = v.sprite('raider_idle', from, 0, this.z.actor + 0.3 + i * 0.01);
      const torch = v.sprite('torch0', from, 0, this.z.actor + 0.35 + i * 0.01);
      this.walkers.push({ x: from, to, dir: -1, speed: 170, hold: 0.5 + rnd() * 0.5, back: from + 520, parts: [{ e, dx: 0, skin: 'raider' }, { e: torch, dx: 5, torch: true }] });
    }
    this.after(ms, () => this.burn([WORLD.granaryX], 2.2));
  }
  // Flames over the given places for a while.
  burn(xs, time = 3) {
    for (const x of xs)
      for (let i = 0; i < 3; i++) {
        const e = this.v.sprite(`flame${i}`, x - 9 + i * 9, 0, this.z.actor + 0.5);
        this.fires.push({ e, x: x - 9 + i * 9, y: groundHeight(x) + 14 + (i % 2) * 4, t: time + rnd() * 0.6, phase: rnd() * 3 });
      }
  }
  // What an omen looks like as it comes true.
  sign(id) {
    const x = omenAt(id);
    this.v.flash(x, true);
    this.v.emit('spark', x, groundHeight(x) + 20, 30);
  }

  // Marks: `asks` is [{ id, x(), hot }], `runes` the ids of the omens waiting.
  marks(asks, runes) {
    this.want = { asks, runes };
  }

  update(dt) {
    for (let i = this.later.length - 1; i >= 0; i--) {
      const l = this.later[i];
      if ((l.t -= dt) <= 0) (this.later.splice(i, 1), l.fn());
    }
    for (let i = this.flies.length - 1; i >= 0; i--) {
      const f = this.flies[i];
      f.t += dt / f.time;
      const u = Math.min(1, f.t);
      const k = u * u * (3 - 2 * u);
      const [x1, y1] = f.to();
      const arc = 4 * k * (1 - k);
      const x = f.x0 + (x1 - f.x0) * k + arc * f.bend;
      const y = f.y0 + (y1 - f.y0) * k + arc * f.lift;
      f.e.setLocalPosition(Math.round(x), Math.round(y), f.e._z);
      if (rnd() < 0.3 && f.lift) this.v.emit('trail', x, y);
      if (u >= 1) {
        f.e.destroy();
        this.flies.splice(i, 1);
        f.land();
      }
    }
    for (let i = this.walkers.length - 1; i >= 0; i--) {
      const w = this.walkers[i];
      const d = w.to - w.x;
      if (Math.abs(d) > 1) (w.x += Math.sign(d) * Math.min(Math.abs(d), w.speed * dt)), (w.dir = Math.sign(d));
      else if (w.hold > 0) w.hold -= dt;
      else if (w.back) (w.to = w.back), (w.back = null), (w.speed *= 1.1);
      else {
        for (const p of w.parts) p.e.destroy();
        this.walkers.splice(i, 1);
        continue;
      }
      const moving = Math.abs(w.to - w.x) > 1;
      for (const p of w.parts) {
        const x = w.x + p.dx * w.dir;
        if (p.skin) this.v.setTex(p.e, `${p.skin}_${moving ? (Math.floor(this.v.time * 11 + p.dx) % 2 ? 'walk1' : 'walk2') : 'idle'}`, w.dir < 0);
        else if (p.torch) this.v.setTex(p.e, `torch${Math.floor(this.v.time * 9 + w.x) % 2}`);
        else this.v.setTex(p.e, p.tex, w.dir < 0);
        this.v.place(p.e, Math.round(x), Math.round(this.v.surface(x)) + (p.torch ? 6 : 0));
      }
    }
    for (let i = this.fires.length - 1; i >= 0; i--) {
      const f = this.fires[i];
      if ((f.t -= dt) <= 0) {
        f.e.destroy();
        this.fires.splice(i, 1);
        continue;
      }
      this.v.setTex(f.e, `flame${Math.floor(this.v.time * 10 + f.phase) % 3}`);
      this.v.place(f.e, f.x, f.y);
      if (rnd() < 0.25) this.v.emit('smoke', f.x, f.y + 14);
      if (rnd() < 0.12) this.v.emit('cinder', f.x, f.y + 10);
    }
    const bob = Math.round(Math.sin(this.v.time * 4) * 1.4);
    this.asks.forEach((e, i) => {
      const a = this.want.asks[i];
      const x = a && a.x();
      e.enabled = x !== null && x !== undefined && x !== false;
      if (!e.enabled) return;
      this.v.setTex(e, a.hot ? 'ask_hot' : 'ask');
      this.v.place(e, Math.round(x), Math.round(this.v.surface(x)) + (a.hot ? 24 : 17) + bob);
    });
    this.runes.forEach((e, i) => {
      const id = this.want.runes[i];
      e.enabled = !!id;
      if (!id) return;
      const x = omenAt(id);
      this.v.place(e, x, Math.round(this.v.surface(x)) + 27 + Math.round(Math.sin(this.v.time * 2 + i * 2) * 1.5));
      if (rnd() < dt * 1.2) this.v.emit('trail', x + (rnd() - 0.5) * 8, this.v.surface(x) + 30);
    });
  }
}
