// The mountain as a character: picks what to say, opens its eyes, and speaks it a letter at a time.
import { fill } from '../sim/omens.js';
import { LINES } from './lines.js';

const $ = (id) => document.getElementById(id);
const SPEED = 34; // letters a second

export class Mountain {
  constructor(view, sound) {
    this.view = view;
    this.sound = sound;
    this.queue = [];
    this.now = null;
    this.heard = []; // what it has said lately, so it does not repeat itself
    this.said = new Set(); // things it says once in a run
    this.resting = 'shut'; // its look when it has nothing to say
    this.quietT = 0; // seconds since it last spoke
    this.el = $('mountain');
  }
  reset() {
    this.hush();
    this.said.clear();
    this.quietT = 0;
  }
  // One line from the bank, filled in. A few keys hold several lines to be said in a row.
  line(key, words = {}) {
    const all = LINES[key];
    if (!all) return null;
    const fresh = all.filter((l) => !this.heard.includes(l));
    const pick = (fresh.length ? fresh : all)[Math.floor(Math.random() * (fresh.length || all.length))];
    this.heard = [pick, ...this.heard].slice(0, 40);
    return Array.isArray(pick) ? pick.map((l) => fill(l, words)) : fill(pick, words);
  }
  // say('won', { words, mood, after, hold, now, once })
  say(key, o = {}) {
    if (o.once) {
      if (this.said.has(key)) return false;
      this.said.add(key);
    }
    const text = o.text || this.line(key, o.words);
    if (!text) return false;
    if (o.now) this.queue = [], (this.now = null);
    const list = Array.isArray(text) ? text : [text];
    list.forEach((t, i) => this.queue.push({ text: t, mood: o.mood || 'open', hold: o.hold, after: i === list.length - 1 ? o.after : null }));
    return true;
  }
  get busy() { return !!this.now || this.queue.length > 0; }
  hush() {
    this.queue = [];
    this.now = null;
    this.el.hidden = true;
  }
  // A tap or a key: finish the line, or go on to the next.
  skip() {
    if (!this.now) return false;
    if (this.now.shown < this.now.text.length) this.now.shown = this.now.text.length;
    else this.now.t = 0;
    return true;
  }
  update(dt) {
    this.quietT += dt;
    if (!this.now && this.queue.length) {
      const q = this.queue.shift();
      this.now = { ...q, shown: 0, t: q.hold === undefined ? 1.3 + q.text.length * 0.042 : q.hold, blip: 0 };
      this.el.innerHTML = '<p></p>';
      this.el.hidden = false;
      this.view.face.set(q.mood);
      this.sound.stir();
    }
    const n = this.now;
    if (!n) return this.view.face.set(this.resting);
    this.quietT = 0;
    if (n.shown < n.text.length) {
      const was = Math.floor(n.shown);
      n.shown = Math.min(n.text.length, n.shown + dt * SPEED * (/[.,?]/.test(n.text[was] || '') ? 0.22 : 1));
      const at = Math.floor(n.shown);
      if (at > was && /[a-z0-9]/i.test(n.text[at - 1] || '') && at >= n.blip) {
        n.blip = at + 3;
        this.view.face.talk = 0.5 + Math.random() * 0.5;
        this.sound.grumble();
      }
      // The rest of the line is there but unseen, so the box never changes size as it speaks.
      const p = this.el.firstChild;
      p.textContent = n.text.slice(0, at);
      const rest = document.createElement('span');
      rest.textContent = n.text.slice(at);
      p.appendChild(rest);
    } else if ((n.t -= dt) <= 0) {
      this.now = null;
      if (!this.queue.length) this.el.hidden = true;
      if (n.after) n.after();
    }
    this.place();
  }
  // Under its mouth where there is room, over its eyes where there is not, always inside the frame.
  place() {
    if (this.el.hidden) return;
    const face = this.view.face;
    const [sx, sy] = this.view.toScreen(...face.mouthAt());
    const [, ey] = this.view.toScreen(...face.eyesAt());
    const w = window.innerWidth;
    const h = window.innerHeight;
    const box = this.el.getBoundingClientRect();
    const x = Math.max(8 + box.width / 2, Math.min(w - 8 - box.width / 2, sx));
    const above = sy > h * 0.52;
    this.el.classList.toggle('above', above);
    this.el.style.left = `${x}px`;
    this.el.style.top = `${above ? Math.max(8, ey - 26 - box.height) : sy + 18}px`;
    this.el.style.setProperty('--tail', `${Math.max(12, Math.min(box.width - 12, sx - x + box.width / 2))}px`);
    this.el.classList.toggle('far', sx < -40 || sx > w + 40);
  }
}
