// What people ask of the god when he comes back, what his answers do, and what comes of them
// years later. The words are in decisions.js. Nothing here draws from the valley's own dice.
import { BALANCE } from './balance.js';
import { hashSeed, makeRng } from './rng.js';
import { ASK, ASKS, IDEAS, IDEA } from './decisions.js';
import { addFamily, addPerson, bits, canBetroth, give, refreshHouseholds } from './people.js';
import { fill, partOf } from './omens.js';
import { addHousehold, removeHousehold, betroth, setCalling, yearOf } from './sim.js';

const ageIn = (year) => (p) => year - p.born;
const lower = (id) => IDEA[id].name.toLowerCase();
const freeSlot = (st, elev) => st.houses.find((s) => s.elev === elev && s.state !== 'home');
const room = (st, B) => st.households.length < B.stages.capacity[st.civ.stage] && (st.civ.stage >= 2 || !!freeSlot(st, 'low') || !!freeSlot(st, 'ridge'));
const foodIn = (st) => st.stores.low.food + st.stores.ridge.food;
const seedIn = (st) => st.stores.low.seed + st.stores.ridge.seed;
const needOf = (st, year, B) => st.people.reduce((n, p) => n + (year - p.born >= B.people.adultAge ? B.people.eat.adult : B.people.eat.child), 0);
const elderOf = (st, h, year) => st.people.filter((p) => p.hid === h.id).sort((a, b) => a.born - b.born)[0];

// When each request can come up. Returns who asks and the words to fill in, or null.
const FIND = {
  wander(st, { age, pick }) {
    if (st.people.length < 14) return null;
    const p = pick(st.people.filter((q) => age(q) >= 15 && age(q) <= 24 && q.spouse === null && q.betrothed === null));
    return p && { pid: p.id, words: { name: p.name } };
  },
  last(st, { age, pick }) {
    const found = [];
    for (const i of IDEAS) {
      const who = st.people.filter((p) => p.mask & i.bit);
      if (who.length && who.length <= 3 && who.every((p) => age(p) >= 30)) found.push([who.sort((a, b) => a.born - b.born)[0], i.id]);
    }
    const f = pick(found);
    return f && { pid: f[0].id, idea: f[1], words: { name: f[0].name, idea: lower(f[1]) } };
  },
  jar(st, { age, pick, year, B }) {
    if (seedIn(st) < 5 || foodIn(st) > needOf(st, year, B) * 0.8) return null;
    const p = pick(st.people.filter((q) => age(q) >= 20 && st.people.some((c) => c.mother === q.id || c.father === q.id)));
    return p && { pid: p.id, words: { name: p.name } };
  },
  feast(st, { age, pick, year, B }) {
    if (st.households.length < 5 || foodIn(st) < needOf(st, year, B) * 1.5) return null;
    const p = pick(st.people.filter((q) => age(q) >= 18 && age(q) <= 60));
    return p && { pid: p.id, words: { name: p.name } };
  },
  suitors(st, { age, pick }) {
    const free = st.people.filter((p) => p.spouse === null && p.betrothed === null && age(p) >= 14 && age(p) <= 34);
    for (const p of shuffled(free, pick)) {
      const others = free.filter((q) => canBetroth(p, q) && Math.abs(p.born - q.born) <= 12);
      const wise = pick(others.filter((q) => q.mask & ~p.mask));
      const merry = wise && pick(others.filter((q) => q !== wise && q.hid !== wise.hid && bits(q.mask) < bits(wise.mask)));
      if (!merry) continue;
      const idea = IDEAS.find((i) => i.bit & wise.mask & ~p.mask).id;
      return { pid: p.id, a: wise.id, b: merry.id, words: { name: p.name, a: wise.name, b: merry.name, idea: lower(idea) } };
    }
    return null;
  },
  prophet(st, { age, pick, year }) {
    if (year < 10 || (st.prophet && year < st.prophet.until)) return null;
    const p = pick(st.people.filter((q) => age(q) >= 25));
    return p && { pid: p.id, words: { name: p.name } };
  },
  kitchen(st, { pick, year }) {
    const f = st.river.lastFlood;
    if (!f || year - f.year > 12 || st.civ.stage >= 4 || !freeSlot(st, 'ridge') || !st.plots.some((p) => p.elev === 'low' && !p.far && (p.state === 'wild' || p.state === 'overgrown'))) return null;
    const h = pick(st.households.filter((x) => x.house >= 0 && st.houses[x.house].elev === 'low'));
    const p = h && elderOf(st, h, year);
    return p && { pid: p.id, hid: h.id, words: { name: p.name } };
  },
  strangers(st, { age, pick, year, B }) {
    if (year < 5 || !room(st, B)) return null;
    const p = pick(st.people.filter((q) => age(q) >= 16));
    return p && { pid: p.id, words: { name: p.name } };
  },
  crowded(st, { pick, year, B }) {
    if (!room(st, B) || st.forest.wood < B.forest.houseWood) return null;
    const h = pick(st.households.filter((x) => x.size >= 6 && x.adults >= 4 && couplesIn(st, x.id).length));
    const p = h && elderOf(st, h, year);
    return p && { pid: p.id, hid: h.id, words: { name: p.name, n: numeral(h.size) } };
  },
  dreamer(st, { age, pick }) {
    const p = pick(st.people.filter((q) => q.sex === 'f' && age(q) >= 7 && age(q) <= 13 && st.people.some((m) => m.id === q.mother || m.id === q.father)));
    const parent = p && st.people.find((m) => m.id === p.mother || m.id === p.father);
    return parent && { pid: parent.id, a: p.id, words: { name: parent.name, a: p.name, n: numeral(age(p)) } };
  },
  thief(st, { age, pick }) {
    if (st.households.length < 5 || seedIn(st) < 4) return null;
    const p = pick(st.people.filter((q) => age(q) >= 20 && st.people.some((c) => (c.mother === q.id || c.father === q.id) && c.sex === 'm' && age(c) < 14)));
    return p && { pid: p.id, hid: p.hid, words: { name: p.name } };
  },
  grandmother(st, { age, pick, year, rand }) {
    const old = st.actions.filter((a) => year - a.year >= 35 && year - a.year <= 160).map(factOf).filter(Boolean);
    if (!old.length) return null;
    const ever = new Set(st.actions.map(factOf).filter(Boolean));
    const never = shuffled(FACTS.filter((f) => !ever.has(f)), pick).slice(0, 2);
    const p = pick(st.people.filter((q) => age(q) >= 16));
    if (never.length < 2 || !p) return null;
    const truth = pick(old);
    const at = Math.floor(rand() * 3);
    const three = [...never];
    three.splice(at, 0, truth);
    return { pid: p.id, right: at, words: { name: p.name, a: three[0], b: three[1], c: three[2] } };
  },
  deer(st, { age, pick }) {
    const g = st.forest.game;
    if (st.customs.hunt < 2 || g.east + g.west < 1 || g.east > 9) return null;
    const p = pick(st.people.filter((q) => age(q) >= 16 && age(q) <= 50));
    return p && { pid: p.id, words: { name: p.name } };
  },
  bargain(st, { pick, year }) {
    if (year < 60 || st.households.length < 7 || st.asleep || st.calm !== null || st.actions.some((a) => a.ask === 'bargain')) return null;
    const h = pick(st.households);
    return h && { pid: null, hid: h.id, words: { name: h.name } };
  },
};
const couplesIn = (st, hid) => st.people.filter((p) => p.hid === hid && p.sex === 'f' && p.spouse !== null && st.people.some((q) => q.id === p.spouse && q.hid === hid));
const numeral = (n) => ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen'][n] || String(n);
function shuffled(list, pick) {
  const rest = [...list];
  const out = [];
  while (rest.length) out.push(rest.splice(rest.indexOf(pick(rest)), 1)[0]);
  return out;
}

// Things the god may once have done, as a grandchild would put it.
const FACT = { seed: 'How to save seed', dry: 'How to dry fish', terrace: 'How to cut a terrace', marks: 'How to mark a flood', watch: 'How to watch the mountain', stone: 'How to lay stone', store: 'The store on the ridge', river: 'A field by the river', ridge: 'A field on the ridge', bridge: 'Where the bridge should go', fell: 'Which trees to fell', wed: 'Who to marry' };
const FACTS = Object.values(FACT);
const factOf = (a) => FACT[a.type === 'demonstrate' ? a.practice : a.type === 'build-store' ? 'store' : a.type === 'build-plot' ? (a.elev === 'low' ? 'river' : 'ridge') : a.type === 'plan-bridge' ? 'bridge' : a.type === 'fell' ? 'fell' : a.type === 'betroth' ? 'wed' : ''];

const dice = (st, tag, ...more) => {
  const rand = makeRng(hashSeed(tag, st.seed, st.tick, ...more));
  return { rand, pick: (list) => (list.length ? list[Math.floor(rand() * list.length)] : undefined) };
};
const ctx = (st, d, B) => ({ ...d, B, year: yearOf(st), age: ageIn(yearOf(st)) });

// Who wants something this time.
export function makeAsks(st, away, B = BALANCE) {
  if (st.fate || !st.households.length) return [];
  const d = dice(st, 'asks');
  const want = away >= 100 ? B.asks.most : away >= 10 ? (d.rand() < 0.5 ? 2 : 1) : d.rand() < B.asks.rare ? 1 : 0;
  const out = [];
  const taken = new Set();
  for (const a of shuffled(ASKS, d.pick)) {
    if (out.length >= want) break;
    if (st.asked.includes(a.id) || (a.id === 'bargain' && d.rand() > 0.3)) continue;
    const f = FIND[a.id](st, ctx(st, d, B));
    if (!f || (f.pid !== null && taken.has(f.pid))) continue;
    taken.add(f.pid);
    const { words, ...rest } = f;
    out.push({ id: a.id, ...rest, title: cap(fill(a.title, words)), ask: cap(fill(a.ask, words)), labels: a.options.map((o) => cap(fill(o.label, words))), name: words.name, words, done: null });
  }
  st.asked = [...out.map((a) => a.id), ...st.asked].slice(0, 5);
  return out;
}
const cap = (s) => s[0].toUpperCase() + s.slice(1);

function eat(st, n) {
  const a = Math.min(n, st.stores.low.food);
  st.stores.low.food -= a;
  st.stores.ridge.food = Math.max(0, st.stores.ridge.food - (n - a));
}
const believe = (st, n) => (st.belief = Math.max(0, Math.min(st.people.length, st.belief + n)));

// What each answer does. Returns what is seen to happen.
const DO = {
  wander: [
    (st, a, c) => {
      const p = c.who;
      st.threads.push({ kind: 'wander', name: p.name, lines: p.lines, left: c.year, due: c.year + Math.round(c.B.asks.away[0] + c.rand() * (c.B.asks.away[1] - c.B.asks.away[0])) });
      st.people.splice(st.people.indexOf(p), 1);
      return `${p.name} took a blanket and half a loaf, and did not look back until the top of the hill.`;
    },
    (st, a, c) => (setCalling(st, c.who.id, 'teacher', 'you'), `${c.who.name} stayed, and teaches the children. All the songs are about roads.`),
  ],
  last: [
    (st, a, c) => {
      for (const p of st.people) if (c.age(p) >= 6 && c.age(p) <= 25) give(p, a.idea, { root: 'demo', year: c.year, by: c.who.name });
      return 'They sat down. Two of them were even awake.';
    },
    (st, a, c) => `${c.who.name} nodded, and went home.`,
  ],
  jar: [
    (st) => {
      const s = st.stores.low.seed >= 2 ? st.stores.low : st.stores.ridge;
      const n = s.seed / 2;
      s.seed -= n;
      st.stores.low.food += n * 2;
      return 'They ate. It tasted of next year.';
    },
    (st) => ((st.customs.hunger = 1), 'The jar stayed shut. Nobody said good night.'),
  ],
  feast: [
    (st, a, c) => {
      eat(st, foodIn(st) * c.B.asks.feastFood);
      believe(st, partOf(st, c.B.asks.much));
      let born = 0;
      for (const m of [...st.people]) {
        const f = m.sex === 'f' && m.spouse !== null && c.age(m) < c.B.people.birthTo && st.people.find((q) => q.id === m.spouse);
        if (f && c.rand() < 0.35) addPerson(st, m.hid, c.year, c.rand() < 0.5 ? 'f' : 'm', [...new Set([...m.lines, ...f.lines])], m.id, f.id), born++;
      }
      return born ? `It went on for two days. There were ${born === 1 ? 'was one more of them' : `${numeral(born)} more of them`} by the autumn.`.replace('There were was', 'There was') : 'It went on for two days. Nobody will say who fell in the river.';
    },
    () => 'They put the lid back on, slowly.',
  ],
  suitors: [
    (st, a) => (betroth(st, a.pid, a.a, 'you'), `A quiet wedding, come winter. They will talk about ${a.words.idea}.`),
    (st, a, c) => (betroth(st, a.pid, a.b, 'you'), believe(st, partOf(st, c.B.asks.little)), 'A loud wedding, come winter. People are already looking forward to it.'),
  ],
  prophet: [
    (st, a, c) => ((st.prophet = { name: c.who.name, until: c.year + c.B.asks.prophet }), `${c.who.name} goes on telling them. Some of it is even right.`),
    (st, a, c) => (believe(st, partOf(st, c.B.asks.little)), `${c.who.name} sat down, looking relieved.`),
  ],
  kitchen: [
    (st, a, c) => {
      const h = st.households.find((x) => x.id === a.hid);
      const slot = freeSlot(st, 'ridge');
      if (!h || !slot) return 'There was nowhere left to go.';
      Object.assign(st.houses[h.house], { state: 'empty', hid: null, since: c.year });
      Object.assign(slot, { state: 'home', hid: h.id, since: c.year });
      h.house = slot.id;
      return 'They carried the table up the hill. The cat went ahead.';
    },
    (st, a, c) => {
      const p = st.plots.find((q) => q.elev === 'low' && !q.far && (q.state === 'wild' || q.state === 'overgrown'));
      if (p) Object.assign(p, { state: 'fallow', since: c.year, lastWorked: c.year, builtBy: c.who.name, builtYear: c.year });
      return 'They put a field where the yard had been, and a shelf for the dinner.';
    },
  ],
  strangers: [
    (st, a, c) => {
      const h = addHousehold(st, false, c.B);
      if (!h) return 'There was no room after all.';
      const couple = addFamily(st, h, c.year, c.rand, c.B);
      eat(st, Math.min(3, foodIn(st)));
      const known = st.people.reduce((m, p) => m | p.mask, 0);
      const idea = c.rand() < 0.5 && c.pick(IDEAS.filter((i) => i.base && !(known & i.bit)));
      if (idea) for (const p of couple) give(p, idea.id, { root: 'newcomer', year: c.year, by: h.name });
      return idea ? `They ate for two days, slept for three, and then asked why nobody here knew ${lower(idea.id)}.` : `They ate for two days and slept for three. The eldest is called ${h.name}.`;
    },
    () => 'They stood there until evening. In the morning there was only the cart.',
  ],
  crowded: [
    (st, a, c) => {
      const w = couplesIn(st, a.hid).sort((x, y) => y.born - x.born)[0];
      const h = w && addHousehold(st, false, c.B);
      if (!h) return 'There was nowhere to put it.';
      st.forest.wood -= c.B.forest.houseWood;
      h.name = w.name;
      h.line = w.lines[0];
      for (const p of st.people) if (p.id === w.id || p.id === w.spouse || (p.mother === w.id && c.age(p) < c.B.people.adultAge)) p.hid = h.id;
      return 'They were cutting beams before you had finished the sentence.';
    },
    (st, a, c) => (believe(st, partOf(st, c.B.asks.little)), 'He has a good voice, if you are not in the room.'),
  ],
  dreamer: [
    (st, a) => (setCalling(st, a.a, 'dreamer', 'you'), 'Nobody mentions the stones now. There are more of them.'),
    (st, a) => ((st.stores.low.food += 2), `${a.words.a} is good with a hoe. She does not say much.`),
  ],
  thief: [
    (st) => ((st.customs.hunger = 2), 'Word got round. In a bad winter the seed belongs to whoever is hungriest.'),
    (st, a, c) => {
      const h = st.households.find((x) => x.id === a.hid);
      if (h && st.households.length > 1) removeHousehold(st, h, c.year), st.stats.left++;
      st.customs.hunger = 1;
      return 'They were gone before it was light. Nobody has touched the seed since.';
    },
  ],
  grandmother: [0, 1, 2].map((i) => (st, a, c) =>
    i === a.right ? (believe(st, partOf(st, c.B.asks.much)), 'That is what she said you would say.') : (believe(st, -1), `"No," says ${a.words.name}, and looks at you for some time.`)),
  deer: [
    (st) => ((st.customs.hunt = 1), 'The bows went up on the wall. Supper is roots.'),
    (st) => {
      for (const side of ['east', 'west']) st.forest.game[side] *= 0.8;
      st.stores.low.food += 2;
      return 'It was thin. It was good.';
    },
  ],
  bargain: [
    (st, a, c) => {
      const h = st.households.find((x) => x.id === a.hid);
      if (h && st.households.length > 1) removeHousehold(st, h, c.year), st.stats.left++;
      st.calm = c.year + c.B.asks.calm;
      return `${a.words.name}’s family walked up the mountain on a clear morning. The river is very quiet.`;
    },
    (st, a, c) => (believe(st, partOf(st, c.B.asks.much)), '"Suit yourself." It was not a private conversation. People heard you say no.'),
  ],
};

// Answer request `i` with option `o`.
export function answer(st, i, o, by, B = BALANCE) {
  const a = st.asks[i];
  const option = a && ASK[a.id].options[o];
  if (!option || a.done !== null) return { ok: false, text: 'That has been settled.' };
  const cost = option.belief ? partOf(st, B.asks[option.belief]) : 0;
  if (st.belief < cost) return { ok: false, text: 'They do not believe in you enough for that.' };
  st.belief -= cost;
  const c = { ...ctx(st, dice(st, 'answer', a.id, o), B), who: st.people.find((p) => p.id === a.pid) };
  a.done = o;
  st.actions.push({ year: c.year, type: 'ask', by, ask: a.id, option: o });
  if (a.pid !== null && !c.who) return { ok: true, text: `${a.name} is not here any more.` };
  const text = DO[a.id][o](st, a, c);
  refreshHouseholds(st, c.year, B);
  st.belief = Math.min(st.belief, st.people.length);
  return { ok: true, text };
}

// Consequences that come due, once a winter.
export function runThreads(st, B, year, say) {
  const due = st.threads.filter((t) => t.due <= year);
  if (!due.length) return;
  st.threads = st.threads.filter((t) => t.due > year);
  for (const t of due) {
    const rand = makeRng(hashSeed('thread', st.seed, t.name, t.left));
    if (t.kind !== 'wander') continue;
    const h = rand() < B.asks.back ? addHousehold(st, false, B) : null;
    if (!h) {
      say(2, 'thread', `A trader came through. He had met ${t.name} once, he said. He would not say where.`);
      continue;
    }
    const [f, m] = addFamily(st, h, year, rand, B);
    f.name = h.name = t.name; // back, with whoever they found out there
    f.born = m.born = year - 38;
    f.lines = [...new Set([...t.lines, ...f.lines])].sort((a, b) => a - b);
    const known = st.people.reduce((k, p) => k | p.mask, 0);
    const fresh = IDEAS.filter((i) => !(known & i.bit));
    const idea = fresh.length ? fresh[Math.floor(rand() * fresh.length)] : null;
    if (idea) {
      for (const p of [f, m]) give(p, idea.id, { root: 'road', year, by: t.name });
      if (idea.from && !st.discovered[idea.id]) {
        const d = { idea: idea.id, year, by: t.name, pid: f.id, lines: [...f.lines], from: idea.from, parents: [null, null] };
        st.discovered[idea.id] = d;
        st.discoveries.push(d);
      }
    }
    say(3, 'thread', `After ${year - t.left} years ${t.name} came back over the hill with a family${idea ? ` and ${lower(idea.id)}` : ''}, and would not be drawn on the rest.`, { good: true });
  }
}
