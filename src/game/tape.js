// The line under the year: how the thing he bet on has stood, season by season, against the number it
// has to reach. It draws only what has happened. Afterwards the whole of it can be read with the pointer.
import { outcome, standing } from '../sim/bets.js';
import { IDEA } from '../sim/decisions.js';

const LINE = '#3f93d8';
const TEXT = '#f4ecd8';
const DIM = '#b4ad9c';
const HAIR = '#ffffff22';
const SURFACE = '#0d111c';
const GOOD = '#9bd864';
const BAD = '#ef7a60';
const FONT = "'IBM Plex Mono', ui-monospace, monospace";

// What to draw for each bet: the number, what it counts, and the number needed.
const holding = (id) => (st) => st.people.reduce((n, p) => n + (p.mask & IDEA[id].bit ? 1 : 0), 0);
const COUNT = {
  homes: ['households', (st, o) => o.homes], people: ['people', (st, o) => o.people], food: ['food', (st, o) => o.food], seed: ['ridge seed', (st, o) => o.seed],
  fields: ['fields', (st, o) => o.fields], ridge: ['ridge houses', (st, o) => o.ridge], old: ['oldest', (st, o) => o.old],
  stage: ['households', (st, o) => o.homes],
};
export function measure(bet) {
  if (!bet) return { unit: 'households', of: (st, o) => o.homes, need: null };
  if (COUNT[bet.id]) return { unit: COUNT[bet.id][0], of: COUNT[bet.id][1], need: bet.id === 'stage' ? null : bet.n };
  if (bet.id === 'lines') return { unit: 'family lines', of: (st, o) => bet.lines.filter((l) => o.lines.has(l)).length, need: bet.n };
  if (bet.id === 'line') return { unit: 'of that line', of: (st) => st.people.reduce((n, p) => n + (p.lines.includes(bet.line) ? 1 : 0), 0), need: 1 };
  if (bet.id === 'idea') return { unit: 'who know it', of: holding(bet.idea), need: 1 };
  if (bet.id === 'trees') return { unit: '% standing', of: (st, o) => o[bet.side] * 100, need: 50 };
  if (bet.id === 'game') return { unit: 'game', of: (st, o) => (bet.side === 'west' ? o.gameWest : o.gameEast), need: 1 };
  return { unit: 'households', of: (st, o) => o.homes, need: null };
}

export class Tape {
  constructor(canvas) {
    this.c = canvas;
    this.g = canvas.getContext('2d');
    this.bet = null;
    this.points = [];
    this.marks = [];
    this.top = 1;
  }
  // Drawn on another canvas from now on: the one in the report, or the one over the valley.
  on(canvas) {
    this.c = canvas;
    this.g = canvas.getContext('2d');
  }
  begin(st, bet, ticks, watch) {
    this.bet = bet;
    this.hold = false; // the last of the line kept back, for the count
    this.cut = null;
    this.m = measure(bet);
    this.from = st.tick;
    this.ticks = ticks;
    this.every = ticks > 1200 ? 4 : 1;
    this.points = [];
    this.marks = [];
    this.top = 1;
    this.ok = null;
    this.sample(st, watch);
    this.top = this.want();
  }
  want(pts = this.points) { return Math.max(4, (this.m.need || 0) * 1.35, pts.reduce((a, p) => Math.max(a, p[1]), 0) * 1.12); }
  sample(st, watch) {
    const t = st.tick - this.from;
    if (t % this.every && t !== this.ticks) return;
    const o = outcome(st, watch);
    this.points.push([t, this.m.of(st, o)]);
    this.now = this.bet ? standing(this.bet, o) : { ok: o.alive, now: null, need: null };
    this.ok = this.now.ok;
  }
  // Something happened: a small mark under the line, up for good, down for bad.
  mark(tick, year, text, good) { this.marks.push({ t: tick - this.from, year, text, good }); }

  size() {
    const w = Math.max(200, this.c.clientWidth);
    const h = Math.max(40, this.c.clientHeight);
    const k = Math.min(2, window.devicePixelRatio || 1);
    if (this.c.width !== Math.round(w * k) || this.c.height !== Math.round(h * k)) (this.c.width = Math.round(w * k)), (this.c.height = Math.round(h * k));
    this.g.setTransform(k, 0, 0, k, 0, 0);
    return [w, h];
  }
  // `at`: a tick to read off, when somebody points at the finished line.
  draw(dt, at = null) {
    const g = this.g;
    const [w, h] = this.size();
    g.clearRect(0, 0, w, h);
    if (!this.points.length) return;
    if (!this.hold) this.cut = null;
    else if (this.cut === null) this.cut = this.points.length;
    const pts = this.cut === null ? this.points : this.points.slice(0, this.cut);
    this.top += (this.want(pts) - this.top) * (1 - Math.exp(-dt * 4));
    const L = 10, R = w - 10, T = 20, D = h - 13;
    const x = (t) => L + (t / this.ticks) * (R - L);
    const y = (v) => D - (Math.min(v, this.top) / this.top) * (D - T);
    g.lineWidth = 1;
    g.strokeStyle = HAIR;
    line(g, L, D + 0.5, R, D + 0.5);
    const last = pts[pts.length - 1];
    const { need, unit } = this.m;
    if (need !== null) {
      g.save();
      g.lineWidth = 1.5;
      g.strokeStyle = DIM;
      g.setLineDash([6, 4]);
      line(g, L, y(need), R, y(need));
      g.restore();
    }
    g.beginPath();
    pts.forEach(([t, v], i) => (i ? g.lineTo(x(t), y(v)) : g.moveTo(x(t), y(v))));
    g.lineTo(x(last[0]), D);
    g.lineTo(x(0), D);
    g.closePath();
    g.fillStyle = LINE + '26';
    g.fill();
    g.beginPath();
    pts.forEach(([t, v], i) => (i ? g.lineTo(x(t), y(v)) : g.moveTo(x(t), y(v))));
    g.lineWidth = 2;
    g.lineJoin = g.lineCap = 'round';
    g.strokeStyle = LINE;
    g.stroke();
    for (const m of this.marks) {
      g.fillStyle = m.good ? GOOD : BAD;
      const mx = x(m.t);
      g.beginPath();
      if (m.good) g.moveTo(mx, D + 3), g.lineTo(mx + 4, D + 10), g.lineTo(mx - 4, D + 10);
      else g.moveTo(mx, D + 10), g.lineTo(mx + 4, D + 3), g.lineTo(mx - 4, D + 3);
      g.fill();
    }
    let read = last;
    if (at !== null) {
      read = pts.reduce((a, p) => (Math.abs(p[0] - at) < Math.abs(a[0] - at) ? p : a));
      g.lineWidth = 1;
      g.strokeStyle = '#ffffff66';
      line(g, x(read[0]), T - 4, x(read[0]), D);
    }
    g.fillStyle = SURFACE;
    dot(g, x(read[0]), y(read[1]), 6);
    g.fillStyle = LINE;
    dot(g, x(read[0]), y(read[1]), 4);
    // The number now, and the number needed.
    g.textBaseline = 'alphabetic';
    g.font = `600 14px ${FONT}`;
    g.fillStyle = TEXT;
    g.textAlign = 'left';
    const n = this.hold ? '…' : String(Math.floor(read[1]));
    g.fillText(n, L, 13);
    const nw = g.measureText(n).width;
    g.font = `11px ${FONT}`;
    g.fillStyle = DIM;
    g.fillText(unit, L + nw + 6, 13);
    if (need !== null) {
      g.textAlign = 'right';
      g.fillText(`needs ${Math.round(need)}`, R, 13);
    }
    return read;
  }
  tickAt(px) {
    const w = this.c.clientWidth;
    return Math.max(0, Math.min(1, (px - 10) / (w - 20))) * this.ticks;
  }
}
const line = (g, x0, y0, x1, y1) => (g.beginPath(), g.moveTo(x0, y0), g.lineTo(x1, y1), g.stroke());
const dot = (g, x, y, r) => (g.beginPath(), g.arc(x, y, r, 0, Math.PI * 2), g.fill());
