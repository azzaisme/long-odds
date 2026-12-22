// Thirty-second jump playback: wall-clock time in, simulation ticks out.
import { BALANCE } from './balance.js';
import { step } from './sim.js';

export class Playback {
  // `pace` maps the share of time gone to the share of the jump gone. Without one they are the same.
  constructor(st, jumpYears, startMs, durationMs = BALANCE.playbackMs, pace = null) {
    this.st = st;
    this.jumpYears = jumpYears;
    this.startMs = startMs;
    this.durationMs = durationMs;
    this.totalTicks = jumpYears * BALANCE.ticksPerYear;
    this.ticksDone = 0;
    this.startYear = Math.floor(st.tick / 4);
    this.destYear = this.startYear + jumpYears;
    this.finished = false;
    this.pace = pace;
    this.rush = null;
  }

  targetTick(nowMs) {
    const t = this.progress(nowMs);
    return Math.floor((this.pace ? this.pace(t) : t) * this.totalTicks + 1e-9);
  }

  // Runs every due tick in order. Returns the events of the ticks run this frame.
  advance(nowMs, onTick) {
    if (this.finished) return 0;
    const target = this.targetTick(nowMs);
    let ran = 0;
    while (this.ticksDone < target) {
      const ev = step(this.st);
      this.ticksDone++;
      ran++;
      if (onTick) onTick(ev, this.st);
    }
    if (this.progress(nowMs) >= 1 && this.ticksDone === this.totalTicks) this.finished = true;
    return ran;
  }
  // Nobody is left to watch: play whatever remains in `ms`.
  hurry(nowMs, ms) {
    if (this.rush || nowMs - this.startMs >= this.durationMs - ms) return;
    this.rush = { at: nowMs, from: this.progress(nowMs), ms };
  }

  progress(nowMs) {
    const share = (x) => Math.max(0, Math.min(1, x));
    if (this.rush) return share(this.rush.from + (1 - this.rush.from) * share((nowMs - this.rush.at) / this.rush.ms));
    return share((nowMs - this.startMs) / this.durationMs);
  }
}
