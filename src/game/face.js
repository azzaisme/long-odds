// The mountain's face: two eyes that open when it takes an interest, and a crack that glows when it
// talks. It has no eyebrows, so everything is done with the lids.
const EYES = 119; // height of the eyes above the valley floor
const MOUTH = 99;
const APART = 21;
// How far open each mood is (0 shut, 1 a slit, 2 half, 3 open, 4 wide). Shut is only a mountain;
// asleep is somebody with their eyes closed.
const LIDS = { shut: 0, asleep: 0, slit: 1, bored: 2, open: 3, wide: 4, pleased: 3 };

export class Face {
  constructor(view, z) {
    this.v = view;
    this.z = z;
    view.mats.glow_eye = view.mats.soft_glow.clone();
    view.sizes.glow_eye = view.sizes.soft_glow;
    this.eyes = [-1, 1].map((side) => ({
      side,
      glow: view.sprite('glow_eye', 0, 0, z + 0.05),
      e: view.sprite('eye0', 0, 0, z + 0.1),
      pupil: view.sprite('pupil', 0, 0, z + 0.15),
    }));
    this.mouth = view.sprite('mouth0', 0, 0, z + 0.1);
    this.mood = 'shut';
    this.level = 0;
    this.blink = 4;
    this.shutT = 0;
    this.talk = 0; // 0..1, how loud it is speaking this instant
    this.x = 0;
    this.gaze = 0;
    this.lean = 0; // 1 when it has come to stand in the middle of the frame
    this.wantLean = 0;
    this.aside = 0; // how far to the side of the middle it stands while it leans
    this.front = false; // its eyes show through the dark
    this.snore = 1;
  }
  set(mood) {
    if (this.mood === mood) return;
    this.mood = mood;
    this.blink = 1.5 + Math.random() * 3;
  }
  // `home` is where the mountain stands by itself, `cx` the middle of the frame, `look` what it watches.
  stand(dt, home, cx) {
    this.lean += (this.wantLean - this.lean) * (1 - Math.exp(-dt * 4));
    if (Math.abs(this.wantLean - this.lean) < 0.004) this.lean = this.wantLean;
    return home + (cx + this.aside - home) * this.lean;
  }
  update(dt, x, look, night) {
    this.x = x;
    const z = this.front ? 3.5 : this.z;
    if ((this.blink -= dt) <= 0) (this.shutT = 0.13), (this.blink = 2.5 + Math.random() * 5);
    this.shutT -= dt;
    const want = this.shutT > 0 && LIDS[this.mood] > 1 ? 0.7 : LIDS[this.mood];
    const nod = this.mood === 'asleep';
    this.level += (want - this.level) * (1 - Math.exp(-dt * (nod ? 1.1 : want < this.level ? 22 : 9)));
    const l = this.level;
    const shown = l > 0.35 || nod;
    const frame = nod && l < 0.7 ? 5 : l < 1.4 ? 0 : l < 2.4 ? 1 : this.mood === 'pleased' ? 4 : l < 3.5 ? 2 : 3;
    // It watches whatever matters, slowly.
    const aim = Math.max(-3, Math.min(3, (look - x) / 70));
    this.gaze += (aim - this.gaze) * (1 - Math.exp(-dt * 3));
    const flicker = 0.9 + 0.1 * Math.sin(this.v.time * 7) * Math.sin(this.v.time * 2.3);
    const m = this.v.mats.glow_eye;
    m.emissive.set(1, 0.42, 0.14);
    m.opacity = Math.min(0.75, l * 0.16 + this.talk * 0.25) * flicker * (0.7 + 0.3 * night);
    m.update();
    for (const eye of this.eyes) {
      const ex = Math.round(x + eye.side * APART);
      eye.e.enabled = shown;
      eye.glow.enabled = shown && frame < 5;
      eye.pupil.enabled = shown && (frame === 1 || frame === 2 || frame === 3);
      if (!shown) continue;
      const s = 34 + l * 8;
      eye.glow.setLocalScale(s * 1.3, 1, s);
      eye.e._z = z + 0.1;
      this.v.setTex(eye.e, `eye${frame}`, eye.side > 0);
      this.v.place(eye.e, ex, EYES - 5);
      eye.glow.setLocalPosition(ex, EYES, z + 0.05);
      if (eye.pupil.enabled) {
        const h = frame === 1 ? 3 : 5;
        eye.pupil.setLocalScale(3, 1, h);
        eye.pupil.setLocalPosition(ex + Math.round(this.gaze) - eye.side * 0.5, EYES + (frame === 1 ? -1.5 : frame === 3 ? 0 : -0.5), z + 0.15);
      }
    }
    if (nod && l < 0.7 && (this.snore -= dt) <= 0) {
      this.snore = 2.8;
      this.v.scenes.fly(1, () => [this.x + 30, EYES + 6], () => [this.x + 62, EYES + 58], { tex: 'zed', time: 4, lift: 0 });
    }
    this.mouth.enabled = l > 1.6 || nod || this.talk > 0.05;
    if (this.mouth.enabled) {
      this.v.setTex(this.mouth, this.talk > 0.6 ? 'mouth2' : this.talk > 0.15 ? 'mouth1' : this.mood === 'pleased' ? 'mouth_smile' : 'mouth0');
      this.mouth._z = z + 0.1;
      this.v.place(this.mouth, Math.round(x), MOUTH - 4);
    }
    this.talk = Math.max(0, this.talk - dt * 7);
  }
  // Where its words come from.
  mouthAt() { return [this.x, MOUTH]; }
  eyesAt() { return [this.x, EYES]; }
}
