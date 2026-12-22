// The camera of a jump. It has been told what is coming and when, so it can be there a breath before.
// Between those moments it wanders over wherever people live, while the days go round.
import { WORLD, groundHeight } from '../sim/world.js';
import { omenAt } from './scenes.js';

const MORNING = 0.14, NOON = 0.27, DUSK = 0.52, NIGHT = 0.8;
const ROAD = 1400;
const side = (s, low, ridge) => (s === 'low' ? low : ridge);
// Where to look for each kind of moment: the middle of the frame, its width in the valley's units,
// how far up to look, and the hour it is best seen at.
const SHOT = {
  flood: () => ({ x: 340, w: 640, hour: NOON }),
  eruption: () => ({ face: true, w: 640, up: 70, hour: DUSK }),
  rumble: () => ({ face: true, w: 640, up: 60 }),
  tornado: (m) => ({ x: side(m.side, 520, 1200), w: 700, hour: NOON }),
  landslide: () => ({ x: 880, w: 560 }),
  erode: () => ({ x: 330, w: 520 }),
  fire: (m, city) => ({ x: city ? 1240 : 540, w: 600, hour: NIGHT }),
  raid: () => ({ x: WORLD.granaryX + 40, w: 480, hour: NIGHT }),
  fever: (m, city) => ({ x: city ? 1240 : 520, w: 600, hour: DUSK }),
  feud: () => ({ x: 640, w: 700 }),
  flight: () => ({ x: 1120, w: 760, hour: DUSK }),
  leave: () => ({ x: 1120, w: 760 }),
  blight: () => ({ x: 440, w: 620, hour: NOON }),
  age: () => ({ x: 640, w: 1280 }),
  stage: (m) => ({ x: [560, 790, 760, 1240, 1236][m.stage || 1], w: [600, 520, 560, 700, 900][m.stage || 1], up: m.stage >= 3 ? 40 : 0, hour: MORNING }),
  'stage-down': () => ({ x: 760, w: 760, hour: DUSK }),
  idea: () => ({ home: true, w: 460, hour: MORNING }),
  bridge: () => ({ x: 190, w: 560, hour: MORNING }),
  'bridge-lost': () => ({ x: 200, w: 560 }),
  omen: (m) => ({ x: omenAt(m.omen), w: 460 }),
  thread: () => ({ x: ROAD, w: 700, hour: DUSK }),
  newcomers: () => ({ x: ROAD - 200, w: 800 }),
  recovery: () => ({ x: 480, w: 620, hour: MORNING }),
  store: () => ({ x: WORLD.ridgeStoreX, w: 520 }),
  'knowledge-lost': () => ({ home: true, w: 460, hour: DUSK }),
  'forest-gone': () => ({ x: 1650, w: 700 }),
  'game-gone': () => ({ x: 1600, w: 700 }),
  collapse: () => ({ last: true, w: 420, hour: DUSK }),
};
const LEAD = 1.0; // seconds before a moment that the camera is on its way

export class Director {
  constructor(view) {
    this.v = view;
    this.shots = [];
  }
  // `when(tick)` says how many seconds into the thirty a season falls.
  begin(years, plan, when) {
    this.years = years;
    this.shots = [];
    this.shot = null;
    this.who = null;
    this.phase = Math.random() * 6;
    this.lastHome = [560, groundHeight(560)];
    if (!plan || !when) return;
    for (const m of plan.moments) {
      if (!SHOT[m.type]) continue;
      const at = when(m.tick);
      this.shots.push({ m, at, from: at - LEAD, to: at + 1.1 + m.w * 0.16 });
    }
    this.shots.forEach((s, i) => { const n = this.shots[i + 1]; if (n) s.to = Math.min(s.to, n.from); });
  }
  // Half steps, so that pixels stay even when the camera rests, and never so far off that a house is a dot.
  zoom(width, high = 620) {
    const { cw, ch } = this.v.viewRect || { cw: 1280, ch: 720 };
    return Math.max(1, Math.round(Math.max(cw / width, ch / high) * 2) / 2);
  }
  current(t) {
    let s = null;
    for (const x of this.shots) if (t >= x.from && t < x.to) s = x;
    return s;
  }
  // Everyone's houses, as the span from the first lamp to the last.
  homes() {
    const l = this.v.lampSpots;
    if (l.length) this.lastHome = l[l.length - 1];
    return l.length ? [l[0][0], l[l.length - 1][0]] : [this.lastHome[0] - 60, this.lastHome[0] + 60];
  }
  // Stay with somebody: a function giving where they are, or null.
  follow(who) { this.who = who; }
  // Returns the options for View.update that belong to the camera and the hour.
  update(dt, t, st) {
    const cam = this.v.cam;
    const [a, b] = this.homes();
    const s = this.current(t);
    const o = {};
    if (s !== this.shot) {
      this.shot = s;
      if (s) {
        const f = SHOT[s.m.type](s.m, st.civ.stage >= 3);
        s.f = f;
        if (f.home) { const l = this.v.lampSpots; s.x = l.length ? l[Math.floor(l.length * 0.4)][0] : 560; }
        if (f.last) s.x = this.lastHome[0];
      }
    }
    if (s) {
      const f = s.f;
      const x = f.face ? this.v.crater[0] : s.x !== undefined ? s.x : f.x;
      const inside = Math.max(0, t - s.at);
      cam.tzoom = this.zoom(f.w);
      cam.tx = x + (f.last ? 0 : Math.sin(t * 0.5 + this.phase) * 8);
      cam.ty = groundHeight(Math.max(WORLD.x0, Math.min(WORLD.x1 - 1, x))) + 40 + (f.up || 0) + (f.last ? inside * 2 : 0);
      o.camRate = 4.2;
    } else if (this.who) {
      cam.tzoom = this.zoom(460, 330);
      cam.tx = this.who();
      cam.ty = groundHeight(Math.max(WORLD.x0, Math.min(WORLD.x1 - 1, cam.tx))) + 40;
      o.camRate = 2.2;
    } else {
      // A slow walk up and down past the houses, wider the faster the years go.
      const w = { 1: 520, 10: 700, 100: 900, 1000: 1200 }[this.years];
      const mid = (a + b) / 2;
      const swing = Math.max(80, (b - a) / 2 + 120);
      cam.tzoom = this.zoom(w);
      cam.tx = mid + Math.sin(t * 0.34 + this.phase) * swing;
      cam.ty = groundHeight(Math.max(WORLD.x0, Math.min(WORLD.x1 - 1, cam.tx))) + 40;
      o.camRate = t < 2.5 ? 3.5 : 1.5;
    }
    // The hour. A moment may ask for one; the sun hurries round to it and waits.
    const v = this.v;
    const hour = s && s.f.hour;
    if (hour !== undefined && hour !== null && s) {
      const ahead = (hour - v.dayT + 1) % 1;
      const near = Math.min(ahead, 1 - ahead);
      if (near > 0.012) v.dayT = (v.dayT + (ahead < 0.5 ? 1 : -1) * Math.min(near, dt * 0.55) + 1) % 1;
      o.dayRate = 0;
    } else o.dayRate = { 1: 12, 10: 19, 100: 27, 1000: 30 }[this.years];
    return o;
  }
}
