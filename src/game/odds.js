// Asks for futures of the valley and gets them back a few at a time. The work is done by a couple of
// workers; where there are none (an old browser, a page opened from disk) it is done here in slices.
import { cloneSim } from '../sim/sim.js';
import { glimpse } from '../sim/bets.js';
import { scout } from './scout.js';

const CHUNK = { 1: 40, 10: 20, 100: 4, 1000: 1 }; // futures to a message, by length of jump
const SLICE = 6; // ms of a frame spent on futures when there are no workers

export class Odds {
  constructor() {
    this.jobs = [];
    this.next = 0;
    this.workers = [];
    try {
      const n = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1));
      for (let i = 0; i < n; i++) {
        const w = new Worker(new URL('./odds.worker.js', import.meta.url), { type: 'module' });
        const seat = { w, job: -1, busy: null };
        w.onmessage = (e) => this.back(seat, e.data);
        w.onerror = () => this.fall();
        this.workers.push(seat);
      }
    } catch {
      this.fall();
    }
  }
  // No workers after all: whatever they were doing is done here instead.
  fall() {
    if (!this.workers) return;
    for (const s of this.workers) {
      s.w.terminate();
      if (s.busy) s.busy.job.todo.unshift(s.busy);
    }
    this.workers = null;
  }

  // `n` futures of `st` as it stands now. `part(list, done)` is called as they come in; the list is
  // in order and has holes until it is done, so the end result never depends on who finished first.
  look(st, years, n, tag, part, first = false) {
    const job = { id: this.next++, st: cloneSim(st), years, tag, part, out: new Array(n), left: n, todo: [], first };
    for (let i = 0; i < n; i += CHUNK[years] || 1) job.todo.push({ job, from: i, to: Math.min(n, i + (CHUNK[years] || 1)) });
    return this.add(job);
  }
  // The jump itself, run ahead on a copy: what will happen and when. `done(moments)` or nothing.
  scout(st, years, done) {
    const job = { id: this.next++, st: cloneSim(st), years, part: done, todo: [], scout: true, first: true };
    job.todo.push({ job, scout: true });
    return this.add(job);
  }
  add(job) {
    if (job.first) this.jobs.unshift(job);
    else this.jobs.push(job);
    this.hand();
    return { cancel: () => ((job.dead = true), (this.jobs = this.jobs.filter((j) => j !== job))) };
  }
  clear() {
    for (const j of this.jobs) j.dead = true;
    this.jobs = [];
  }

  // Give every idle worker the next piece of the first job that has one.
  hand() {
    if (!this.workers) return;
    for (const s of this.workers) {
      if (s.busy) continue;
      const job = this.jobs.find((j) => j.todo.length);
      if (!job) return;
      const bit = (s.busy = job.todo.shift());
      s.w.postMessage({ job: job.id, st: s.job === job.id ? undefined : job.st, years: job.years, tag: job.tag, from: bit.from, to: bit.to, scout: bit.scout });
      s.job = job.id;
    }
  }
  back(seat, { from, out }) {
    const { job } = seat.busy;
    seat.busy = null;
    this.take(job, from, out);
    this.hand();
  }
  take(job, from, out) {
    if (job.dead) return;
    if (!job.scout) {
      out.forEach((o, i) => (job.out[from + i] = o));
      job.left -= out.length;
    }
    const done = job.scout || job.left <= 0;
    if (done) this.jobs = this.jobs.filter((j) => j !== job);
    job.part(job.scout ? out : job.out, done);
  }

  // Called every frame. Does nothing while there are workers.
  pump() {
    if (this.workers) return;
    const t0 = performance.now();
    while (performance.now() - t0 < SLICE) {
      if (!this.now || this.now.job.dead) {
        const job = this.jobs.find((j) => j.todo.length);
        if (!job) return (this.now = null);
        const bit = job.todo.shift();
        if (bit.scout) {
          this.take(job, 0, scout(job.st, job.years));
          continue;
        }
        this.now = { job, i: bit.from, to: bit.to, run: null };
      }
      const n = this.now;
      n.run = n.run || glimpse(n.job.st, n.job.years, n.i, n.job.tag);
      const r = n.run.next();
      if (!r.done) continue;
      n.run = null;
      this.take(n.job, n.i, [r.value]);
      if (++n.i >= n.to) this.now = null;
    }
  }
}
