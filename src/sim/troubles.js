// Troubles that come with size and with time. A hamlet is spared most of them. Each has a cause
// that can be seen beforehand and an answer among the things the god can arrange: mixed crops,
// mixed families, stone, a store uphill, somebody who knows herbs, an omen.
//
// They roll on dice of their own, derived from the valley's but never drawn from them, so a valley
// too small for trouble lives exactly the life it would have lived without this file.
import { hashSeed, makeRng } from './rng.js';
import { CROP, CROPS, mod, share } from './decisions.js';
import { bury } from './people.js';
import { omen, omenText } from './omens.js';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const adults = (st) => st.households.reduce((n, h) => n + h.adults, 0);

// The crop in most of the fields, and its share of them.
export function mainCrop(st) {
  const count = {};
  let n = 0;
  for (const p of st.plots) if (p.state === 'planted' || p.state === 'fallow') (count[p.crop] = (count[p.crop] || 0) + 1), n++;
  let crop = null;
  for (const c of CROPS) if (count[c.id] && (!crop || count[c.id] > count[crop])) crop = c.id;
  return { crop, share: n ? count[crop] / n : 0, fields: n };
}
// The family line most households share, and the households outside it.
export function mainLine(st) {
  const count = new Map();
  for (const h of st.households) for (const l of h.lines) count.set(l, (count.get(l) || 0) + 1);
  let line = null;
  for (const [l, n] of count) if (line === null || n > count.get(line)) line = l;
  return { line, share: st.households.length ? (count.get(line) || 0) / st.households.length : 1, others: st.households.filter((h) => !h.lines.includes(line)) };
}
// Years of food in store for the people there are.
export const yearsOfFood = (st, B) => {
  let need = 0;
  for (const h of st.households) need += h.adults * B.people.eat.adult + (h.size - h.adults) * B.people.eat.child;
  return need > 0 ? (st.stores.low.food + st.stores.ridge.food) / need : 0;
};

// Chances this year, before the dice. Also what the condition report warns about.
export function threats(st, B) {
  const T = B.trouble;
  const n = st.people.length;
  const stage = st.civ.stage;
  const road = (x) => (st.bridge.built ? x : 1);
  const crops = mainCrop(st);
  const kin = st.households.length >= T.feud.from && stage < 4 ? mainLine(st) : null;
  const rich = yearsOfFood(st, B) - T.raid.rich;
  return {
    blight: crops.fields >= T.blight.fields && crops.share > T.blight.from && !st.blight ? (T.blight.chance * (crops.share - T.blight.from)) / (1 - T.blight.from) : 0,
    fever: n >= T.fever.from ? (T.fever.chance + T.fever.each * (n - T.fever.from)) * road(T.fever.road) : 0,
    fire: T.fire.stages.includes(stage) ? T.fire.chance * (1 - 0.8 * share(st, 'stone')) : 0,
    raid: stage >= 1 && rich > 0 ? T.raid.chance * Math.min(T.raid.most, rich) * road(T.raid.road) : 0,
    feud: kin && kin.share < T.feud.mixed && kin.others.length >= 2 ? T.feud.chance * (1 - kin.share) : 0,
    crops, kin,
  };
}

export function troubles(st, B, year, say, destroy, remove) {
  if (st.fate) return;
  const T = B.trouble;
  // An age of cold or drought comes to every valley old enough, whoever lives there.
  if (st.age && year >= st.age.until) {
    if (st.households.length) say(2, 'age-ends', st.age.kind === 'cold' ? 'The summers are as long as the old songs say they were.' : 'It has rained every month this year. Nobody has complained yet.');
    st.age = null;
  }
  const rand = makeRng(hashSeed('trouble', st.rng.a, st.tick));
  const rAge = rand(), rKind = rand(), rLong = rand(), rBlight = rand(), rFever = rand(), rFire = rand(), rRaid = rand(), rFeud = rand();
  if (!st.age && year >= T.age.from && rAge < T.age.chance) {
    const kind = rKind < 0.5 ? 'cold' : 'dry';
    st.age = { kind, from: year, until: year + Math.round(T.age.years[0] + rLong * (T.age.years[1] - T.age.years[0])) };
    st.stats.ages++;
    if (st.households.length) say(3, 'age', kind === 'cold' ? 'Snow in the summer. The old people say it will pass. It does not pass.' : 'The river is showing its stones. It has not done that before.', { kind });
  }
  if (st.age) frighten(st, B.dread.age[st.age.kind]);
  if (st.blight && year >= st.blight.until) st.blight = null;
  if (!st.households.length) return;
  const at = threats(st, B);

  if (rBlight < at.blight) {
    st.blight = { crop: at.crops.crop, from: year, until: year + T.blight.years };
    st.stats.blights++;
    frighten(st, B.dread.blight);
    say(3, 'blight', `The ${CROP[at.crops.crop].name.toLowerCase()} has gone black in the fields, and ${at.crops.share > 0.95 ? 'there is nothing else in them' : 'most of them are sown with it'}.`, { crop: at.crops.crop });
  }
  if (rFever < at.fever) {
    if (omen(st, 'fever')) say(3, 'omen', omenText('fever'), { omen: 'fever' });
    else {
      const take = (T.fever.take[0] + rand() * (T.fever.take[1] - T.fever.take[0])) * (1 - mod(st, 'feverSave'));
      const dead = new Set();
      for (const p of st.people) {
        const age = year - p.born;
        if (rand() < take * (age < 6 || age > 50 ? T.fever.weak : 1)) dead.add(p.id);
      }
      st.stats.fevers++;
      frighten(st, (B.dread.fever * dead.size) / Math.max(1, st.people.length));
      bury(st, dead, year, say, B);
      say(3, 'fever', dead.size ? `Fever${st.bridge.built ? ' came over the bridge' : ''}. ${plural(dead.size, 'person')} dead by the harvest.`.replace('persons', 'people') : 'Fever came, and found nobody to take.', { n: dead.size });
    }
  }
  if (rFire < at.fire) {
    const lost = st.households.filter(() => rand() < T.fire.houses * (1 - 0.7 * share(st, 'stone')));
    for (const h of lost) destroy(st, h, year);
    st.stores.low.food *= 1 - T.fire.stores;
    st.stores.low.seed *= 1 - T.fire.stores;
    st.stats.fires++;
    frighten(st, B.dread.fire);
    say(3, 'fire', `Fire in the thatch. ${lost.length ? `${plural(lost.length, 'house')} and half` : 'Half'} the granary, in one night.`, { n: lost.length });
  }
  if (rRaid < at.raid && adults(st) > 0) {
    const refuge = 1 - 0.6 * share(st, 'refuge');
    const hold = st.civ.stage >= 4 ? T.raid.hold : 1;
    const { low, ridge } = st.stores;
    const took = low.food * T.raid.low * refuge * hold + ridge.food * T.raid.ridge * refuge * hold;
    low.food *= 1 - T.raid.low * refuge * hold;
    ridge.food *= 1 - T.raid.ridge * refuge * hold;
    const lost = st.civ.stage >= 4 ? [] : st.households.filter(() => rand() < T.raid.houses * refuge);
    for (const h of lost) destroy(st, h, year);
    st.stats.raids++;
    frighten(st, B.dread.raid);
    say(3, 'raid', `Men came down the valley. They had heard about the granary. They took ${Math.round(took)} food${lost.length ? ` and burned ${plural(lost.length, 'house')}` : ''}.`, { n: lost.length, took });
  }
  if (rFeud < at.feud) {
    const { line, others } = at.kin;
    const gone = others.filter((h) => st.households.includes(h) && rand() < T.feud.leave);
    if (gone.length && gone.length < st.households.length) {
      const part = gone.length / st.households.length;
      st.stores.low.food *= 1 - part;
      st.stores.low.seed *= 1 - part * 0.5;
      const name = st.lines[gone[0].lines[0]] ? st.lines[gone[0].lines[0]].name : gone[0].name;
      for (const h of gone) remove(st, h, year);
      st.stats.left += gone.length;
      st.stats.feuds++;
      frighten(st, B.dread.feud);
      say(3, 'feud', `The ${st.lines[line].name} families and the ${name} families stopped speaking, over a goat. ${plural(gone.length, 'house')} emptied before the snow.`, { n: gone.length });
    }
  }
}

// Something bad happened. It adds to what happened before.
export function frighten(st, amount) {
  st.dread += amount;
}
// What was put on the Long Bet still counts: they know what it is for.
const faith = (st) => Math.max(st.people.length ? Math.min(1, st.belief / st.people.length) : 0, (st.long && !st.asleep && st.long.faith) || 0);
export const courage = (st, B) => B.dread.courage + B.dread.belief * faith(st) + (st.idol.shape === 'self' ? B.dread.known : 0);
// Each winter: past their courage, households pack up. The last few follow each other out.
export function flight(st, B, year, say, remove) {
  const D = B.dread;
  if (st.stats.peakStage < 1 || st.fate) return;
  const past = st.dread - courage(st, B);
  if (past <= 0) return;
  const few = st.households.length <= D.few;
  const p = Math.min(D.most, past * D.flight + (few ? D.lonely : 0));
  const rand = makeRng(hashSeed('flight', st.rng.a, st.tick));
  const gone = st.households.filter(() => rand() < p);
  if (!gone.length) return;
  st.dread *= 1 - (D.relief * gone.length) / st.households.length; // the frightened go first
  for (const h of gone) remove(st, h, year);
  st.stats.left += gone.length;
  if (st.households.length) say(gone.length >= 3 ? 3 : 2, 'flight', few ? `${gone.length === 1 ? 'Another house' : `${plural(gone.length, 'more house')}`} empty. There are ${st.households.length} left, and they can hear each other at night.`.replace('are 1 left, and they can hear each other', 'is one left. It is quiet') : `${plural(gone.length, 'family').replace('familys', 'families')} left. It was one thing after another, they said.`, { n: gone.length });
  else {
    st.collapse = { year, cause: 'One thing after another, until nobody could think of a reason to stay.' };
    say(3, 'collapse', `The last of them locked the door, and then left it open. ${st.collapse.cause}`);
  }
}

// What a cold age, a dry one or a blight does to one field's harvest.
export const harvestIn = (st, crop, B) => (st.age ? B.trouble.age[st.age.kind].yield : 1) * (st.blight && st.blight.crop === crop ? B.trouble.blight.left : 1);
