// Original synthesised sound. No samples: everything is oscillators and filtered noise.
export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }
  start() {
    if (this.ctx) return this.ctx.resume();
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);
    const len = ctx.sampleRate * 2;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // River and wind bed.
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 420;
    this.bed = ctx.createGain();
    this.bed.gain.value = 0.05;
    src.connect(f).connect(this.bed).connect(this.master);
    src.start();
  }
  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  }
  tone(freq, dur, type = 'triangle', vol = 0.15, when = 0, slide = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  noise(dur, freq, vol = 0.2, type = 'lowpass', when = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.3, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.master);
    s.start(t, Math.random());
    s.stop(t + dur + 0.05);
  }
  // Background life: birdsong by day, crickets at night, and a slow tune that never quite repeats.
  ambient(dt, night, on) {
    if (!this.ctx || !on) return;
    this.chirpT = (this.chirpT === undefined ? 2 : this.chirpT) - dt;
    this.tuneT = (this.tuneT === undefined ? 4 : this.tuneT) - dt;
    if (this.chirpT <= 0) {
      if (night > 0.5) {
        for (let i = 0; i < 4; i++) this.tone(4200, 0.03, 'sine', 0.012, i * 0.06);
        this.chirpT = 0.5 + Math.random() * 0.9;
      } else {
        const f = 2200 + Math.random() * 1400;
        const n = 2 + Math.floor(Math.random() * 3);
        for (let i = 0; i < n; i++) this.tone(f + i * 180 * (Math.random() < 0.5 ? 1 : -1), 0.07, 'sine', 0.022, i * 0.09, 300);
        this.chirpT = 1.5 + Math.random() * 5;
      }
    }
    if (this.tuneT <= 0) {
      const scale = night > 0.5 ? [196, 220, 261.6, 293.7, 349.2] : [261.6, 293.7, 329.6, 392, 440, 523.3];
      const i = Math.floor(Math.random() * scale.length);
      this.tone(scale[i], 1.6, 'triangle', 0.035);
      if (Math.random() < 0.45) this.tone(scale[(i + 2) % scale.length] * (Math.random() < 0.3 ? 0.5 : 1), 1.8, 'sine', 0.025, 0.4);
      this.tuneT = 2.6 + Math.random() * 3.4;
    }
  }
  // The mountain: a stir before it speaks, and something like syllables while it does.
  stir() { this.noise(0.7, 70, 0.3); this.tone(41, 0.9, 'sawtooth', 0.05, 0, -8); }
  grumble() { this.tone(46 + Math.random() * 26, 0.09, 'sawtooth', 0.085, 0, -12); this.noise(0.07, 130, 0.12); }
  // The stones and the stake.
  stone() { this.noise(0.14, 240, 0.3); this.tone(82, 0.16, 'triangle', 0.18, 0, -20); }
  coin(share, down) { this.tone((down ? 420 : 520) + 620 * share, 0.07, 'triangle', 0.07); }
  sealed() { this.noise(0.5, 110, 0.5); this.tone(58, 0.8, 'sawtooth', 0.12, 0, -18); this.tone(116, 0.5, 'triangle', 0.1, 0.02, -30); }
  // The count: one note to a lamp, climbing, so the ear knows how many before the eye does.
  lamp(i) {
    const scale = [0, 2, 4, 7, 9];
    const f = 261.6 * 2 ** ((scale[i % 5] + 12 * Math.floor(i / 5)) / 12);
    this.tone(Math.min(f, 3200), 0.5, 'triangle', 0.1);
    this.tone(Math.min(f * 2, 4200), 0.25, 'sine', 0.035, 0.02);
  }
  hollow() { this.noise(3, 260, 0.1); this.tone(73, 2.6, 'sine', 0.12, 0, -14); }
  won() { [392, 494, 587, 784, 988].forEach((f, i) => { this.tone(f, 0.7, 'triangle', 0.1, i * 0.09); this.tone(f / 2, 0.7, 'sine', 0.06, i * 0.09); }); }
  lost() { this.noise(0.6, 90, 0.5); [147, 139, 98].forEach((f, i) => this.tone(f, 0.7, 'triangle', 0.13, i * 0.16, -16)); }
  gather(share) { this.tone(700 + 700 * share, 0.12, 'sine', 0.045); }
  swallow(share) { this.tone(150 - 60 * share, 0.1, 'sawtooth', 0.045, 0, -30); }
  // What happens while the years go by.
  omen() { [784, 1175, 1568, 2349].forEach((f, i) => this.tone(f, 0.9, 'sine', 0.07, i * 0.08)); this.noise(0.8, 4000, 0.04, 'highpass'); }
  fire() { this.noise(2.2, 1400, 0.16, 'bandpass'); this.noise(1.8, 300, 0.14); this.tone(196, 1.2, 'sawtooth', 0.035, 0, -50); }
  raid() { [98, 98, 131, 98].forEach((f, i) => this.tone(f, 0.22, 'sawtooth', 0.09, i * 0.2)); this.noise(0.6, 200, 0.2, 'lowpass', 0.3); }
  bell(n = 3) { for (let i = 0; i < n; i++) { this.tone(311, 1.5, 'sine', 0.12, i * 0.62); this.tone(622 * 1.19, 0.9, 'sine', 0.045, i * 0.62); } }
  cart() { this.noise(0.5, 420, 0.07, 'bandpass'); this.tone(174, 0.12, 'triangle', 0.05, 0.1, -20); }
  thought() { [659, 880, 1109, 1319].forEach((f, i) => this.tone(f, 0.45, 'triangle', 0.075, i * 0.07)); }
  milestone() { [262, 330, 392, 523, 659].forEach((f, i) => { this.tone(f, 0.9, 'triangle', 0.09, i * 0.1); }); this.tone(131, 1.4, 'sine', 0.12); }
  tick() { this.tone(1400, 0.03, 'square', 0.018); }
  // A tune made of how many there are: high and close together when the valley is full, low and
  // alone when it is not, and in a darker scale when they are hungry or afraid.
  years(share, dark) {
    const scale = dark ? [0, 3, 5, 7, 10, 12, 15] : [0, 2, 4, 7, 9, 12, 16];
    const i = Math.max(0, Math.min(6, Math.round(share * 6 + (Math.random() - 0.5) * 2.2)));
    const f = (dark ? 196 : 220) * 2 ** (scale[i] / 12);
    this.tone(f, 0.55, 'triangle', 0.045);
    if (Math.random() < 0.3 + share * 0.4) this.tone(f * (Math.random() < 0.5 ? 1.5 : 2), 0.4, 'sine', 0.022, 0.1);
  }
  low(dark) { this.tone(dark ? 65.4 : 73.4, 2.2, 'sine', 0.09); }
  step() { this.noise(0.05, 900, 0.035, 'bandpass'); }
  click() { this.tone(660, 0.06, 'square', 0.05); }
  deny() { this.tone(160, 0.14, 'square', 0.06, 0, -40); }
  build() { this.noise(0.12, 300, 0.25); this.tone(110, 0.16, 'triangle', 0.2, 0.02, -40); this.noise(0.1, 500, 0.2, 'lowpass', 0.18); this.tone(130, 0.14, 'triangle', 0.18, 0.2, -40); }
  carry() { [392, 440, 523].forEach((f, i) => this.tone(f, 0.12, 'triangle', 0.1, i * 0.09)); }
  teach() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.22, 'sine', 0.11, i * 0.11)); }
  swap() { this.tone(440, 0.07, 'triangle', 0.09); this.tone(587, 0.09, 'triangle', 0.09, 0.07); }
  commit() { [196, 147, 98].forEach((f, i) => this.tone(f, 0.5, 'sawtooth', 0.07, i * 0.16)); }
  flood(level) { this.noise(1.2 + level * 0.6, 240 + level * 60, 0.12 + level * 0.07); }
  vanish() { this.tone(330, 0.7, 'sine', 0.16, 0, 1400); this.tone(660, 0.6, 'triangle', 0.08, 0.05, 1800); this.noise(0.5, 3000, 0.08, 'highpass', 0.1); }
  appear() { this.tone(1800, 0.6, 'sine', 0.14, 0, -1400); this.tone(990, 0.5, 'triangle', 0.08, 0.05, -500); this.noise(0.3, 2500, 0.07, 'highpass'); }
  // Somewhere else, all at once.
  blink() { this.tone(520, 0.16, 'sine', 0.1, 0, 900); this.tone(1400, 0.2, 'sine', 0.07, 0.07, -500); this.noise(0.12, 3500, 0.05, 'highpass'); }
  // Two eyes shutting, a long way up.
  sleep() { this.tone(110, 3.2, 'sine', 0.12, 0, -40); this.tone(165, 2.8, 'triangle', 0.05, 0.3, -50); this.noise(2.6, 90, 0.18, 'lowpass', 0.2); }
  wipe() { this.noise(1.0, 400, 0.14); this.tone(220, 0.9, 'sine', 0.08, 0, -120); }
  erupt() { this.noise(3.5, 120, 0.45); this.tone(55, 2.5, 'sawtooth', 0.14, 0, -20); this.noise(1.5, 900, 0.12, 'bandpass', 0.3); }
  tornado() { this.noise(2.4, 500, 0.22, 'bandpass'); this.tone(90, 2.2, 'sawtooth', 0.05, 0, 60); }
  slide() { this.noise(1.6, 180, 0.35); }
  harvest() { [659, 784, 988].forEach((f, i) => this.tone(f, 0.18, 'sine', 0.07, i * 0.07)); }
  good() { [523, 784].forEach((f, i) => this.tone(f, 0.25, 'sine', 0.08, i * 0.12)); }
  bad() { this.tone(196, 0.5, 'triangle', 0.1, 0, -60); }
  collapse() { [110, 104, 82].forEach((f, i) => this.tone(f, 1.6, 'sawtooth', 0.07, i * 0.5, -10)); this.noise(2.5, 200, 0.1); }
  arrive(ok) { (ok ? [392, 494, 587, 784] : [294, 277, 220]).forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.09, i * 0.14)); }
}
