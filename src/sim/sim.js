// Long Odds simulation. Plain JavaScript, no browser or engine dependencies.
// State is a plain JSON-compatible object: clone with cloneSim(), fingerprint with hashState().
// One call to step() advances one season. Jump length only decides how many times step() runs.
import { BALANCE } from './balance.js';
import { rngNext, hashSeed, makeRng } from './rng.js';
import { PLOT_SITES, HOUSE_SLOTS, FOREST_STANDS, householdName } from './world.js';
import { IDEA, PRACTICES, CUSTOMS, CROP, CROPS, BRIDGE, LAND, defaultCustoms, customValue, mod, landMod } from './decisions.js';
import { give, addFamily, addPerson, refreshHouseholds, removePeopleOf, peopleYear, teachEveryone, canBetroth, person, membersOf } from './people.js';
import { omen, omenText, idolFx } from './omens.js';
import { troubles, harvestIn, frighten, flight } from './troubles.js';
import { runThreads } from './asks.js'; // asks.js uses functions of this file in turn; both only at run time

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
export const FLOOD_NAMES = ['', 'High water', 'Flood', 'Great flood'];

// `land` names a valley from LANDS; without one it is the first valley.
export function createSim(seed, B = BALANCE, land = 'low') {
  const start = { ...B.start, ...LAND[land].start };
  const st = {
    seed: seed >>> 0,
    rng: { a: hashSeed('long-odds', seed >>> 0) },
    tick: 0,
    nextHid: 0,
    nextPid: 0,
    households: [],
    people: [],
    lines: [], // family lines, one per founding or arriving family
    discovered: {}, // idea id -> who first worked it out
    discoveries: [],
    plots: PLOT_SITES.map((s) => ({
      id: s.id, elev: s.elev, far: !!s.far, stand: s.stand === undefined ? null : s.stand, state: s.stand === undefined ? 'wild' : 'forest', stage: null, since: 0, lastWorked: -1,
      worker: null, workerKnows: false, builtBy: null, builtYear: null, crop: 'grain',
    })),
    houses: HOUSE_SLOTS.map((h) => ({ id: h.id, elev: h.elev, state: 'gone', hid: null, since: 0 })),
    stores: {
      low: { built: true, food: start.food, seed: start.seed },
      ridge: { built: false, food: 0, seed: 0, builtBy: null, builtYear: null },
    },
    river: { wet: 1, level: 0, drought: false, floods: [], lastFlood: null },
    floodMemory: 0,
    customs: defaultCustoms(),
    forest: {
      stands: FOREST_STANDS.map((f) => ({ id: f.id, side: f.side, wood: B.forest.standWood, cleared: false })),
      game: { west: B.forest.gameCap * B.forest.startGame, east: B.forest.gameCap * B.forest.startGame },
      wood: B.forest.startWood,
      cold: 0, // share of last winter's firewood that was missing
      bare: { west: false, east: false },
    },
    bridge: { plan: null, progress: 0, built: null, builtYear: null, lostYear: null, lost: 0 },
    sky: { rain: false, tornado: null, slide: false, erupted: false, rumble: 0, ash: 0, fertile: 0, lastEruption: null, lastSlide: null, lastTornado: null },
    civ: { stage: 0, progress: 0, reached: [0, null, null, null, null] },
    seedLostYear: null, // last year a flood destroyed stored lowland seed
    everPlanted: false,
    knowersGone: null, // year the last seed-saving household lost the practice
    year0: { planted: 0, harvest: 0, shortage: 0 }, // last completed farm year, for reporting
    collapse: null,
    chronicle: [], // turning points (priority 3)
    recoveries: [], // recoveries traceable to stored ridge seed or taught practice
    actions: [], // player interventions
    stats: { deaths: 0, firstDeath: null, felled: 0, hunted: 0, births: 0, weddings: 0, rains: 0, slides: 0, tornadoes: 0, eruptions: 0, peakStage: 0, floods: 0, greatFloods: 0, droughts: 0, peakHouseholds: start.households, peakPeople: 0, left: 0, settled: 0, blights: 0, fevers: 0, fires: 0, raids: 0, feuds: 0, ages: 0 },
    age: null, // a run of cold or dry decades: { kind, from, until }
    blight: null, // { crop, from, until }
    dread: 0, // what the last years have done to people's nerve
    // The god's side of things. None of it touches the valley until he acts.
    land,
    belief: B.belief.start, // what they will believe of him: bet with, or spent on omens
    omens: [], // ids of omens waiting
    omenUses: {}, // id -> times it has fired
    idol: { shape: 'self', year: 0, name: null, words: null }, // what they think he looks like
    asks: [], // what people want of him this visit
    asked: [], // ids asked in recent visits, so they do not repeat
    threads: [], // consequences still to come
    prophet: null, // { name, until }: somebody who speaks for him
    calm: null, // the mountain is holding the river back until this year
    bet: null, // the bet riding on this jump
    bets: { made: 0, won: 0, streak: 0, best: 0, recent: [] },
    won: 0, // belief won from the mountain, all told
    long: null, // the Long Bet: { year, struck, done }
    asleep: false, // the mountain, once it has lost everything
  };
  const rand = () => rngNext(st.rng);
  for (let i = 0; i < start.households; i++) {
    const h = addHousehold(st, false, B);
    const couple = addFamily(st, h, 0, rand, B);
    if (i < start.knowing) for (const p of couple) give(p, 'seed', { root: 'elder', year: 0, by: h.name });
  }
  refreshHouseholds(st, 0, B);
  st.stats.peakPeople = st.people.length;
  return st;
}

export const cloneSim = (st) => structuredClone(st);
export const yearOf = (st) => Math.floor(st.tick / 4);
export const seasonOf = (st) => st.tick % 4;
export const isAlive = (st) => st.households.length > 0;
export const knowers = (st) => st.households.reduce((n, h) => n + (h.knows ? 1 : 0), 0);
export const builtPlots = (st) => st.plots.filter((p) => p.state === 'fallow' || p.state === 'planted' || p.state === 'damaged');

export const forestCover = (st, side, B = BALANCE) => {
  let w = 0, n = 0;
  for (const f of st.forest.stands) if (f.side === side) (w += f.wood), n++;
  return w / (n * B.forest.standWood);
};
const forestReach = (st, side) => side === 'east' || !!st.bridge.built;

export function hashState(st) {
  // Fingerprint of everything that affects the future or the score.
  const { chronicle, recoveries, actions, ...core } = st;
  const s = JSON.stringify(core) + '#' + chronicle.length + '#' + recoveries.length;
  let h1 = 0x811c9dc5, h2 = 0x1b873593;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619);
    h2 = Math.imul(h2 + c, 0x85ebca6b) ^ (h2 >>> 13);
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}

export function addHousehold(st, preferRidge, B = BALANCE) {
  const order = preferRidge ? ['ridge', 'low'] : ['low', 'ridge'];
  let slot = null;
  const stage = st.civ.stage;
  if (st.households.length >= B.stages.capacity[stage]) return null;
  for (const elev of stage >= 4 ? [] : order) {
    for (const want of ['empty', 'ruin', 'gone', 'rubble']) {
      slot = st.houses.find((s) => s.elev === elev && s.state === want);
      if (slot) break;
    }
    if (slot) break;
  }
  if (!slot && stage < 2) return null; // from Town on, households without a house of their own live in shared blocks
  const id = st.nextHid++;
  const h = { id, name: householdName(id), knows: false, lineage: null, ideas: {}, mask: 0, lineSeen: 0, adults: 0, size: 0, lines: [], line: null, since: yearOf(st), house: slot ? slot.id : -1 };
  if (slot) {
    slot.state = 'home';
    slot.hid = id;
    slot.since = yearOf(st);
  }
  st.households.push(h);
  return h;
}

export function removeHousehold(st, h, year) {
  const slot = st.houses[h.house];
  if (slot) {
    slot.state = 'empty';
    slot.hid = null;
    slot.since = year;
  }
  st.households.splice(st.households.indexOf(h), 1);
  removePeopleOf(st, h.id);
}

const tracePractice = (lin) =>
  !lin ? '' : lin.root === 'demo' ? `practice shown by ${lin.by} in year ${lin.year}` : `practice kept from ${lin.by}'s household`;

// ---------------------------------------------------------------------------------------------
// One seasonal tick. Returns the events of this tick: { year, season, p, type, text, ... }.
// p is priority: 1 routine, 2 notable, 3 turning point (also kept in st.chronicle).
export function step(st, B = BALANCE) {
  const year = yearOf(st);
  const season = seasonOf(st);
  const ev = [];
  const say = (p, type, text, extra) => {
    const e = { year, season, p, type, text, ...extra };
    ev.push(e);
    if (p >= 3) {
      st.chronicle.push({ year, type, text });
      if (st.chronicle.length > 400) st.chronicle.splice(0, 100);
    }
  };
  const rand = () => rngNext(st.rng);

  if (season === 0) spring(st, B, year, say);
  else if (season === 1) summer(st, B, year, say, rand);
  else if (season === 2) autumn(st, B, year, say, rand);
  else winter(st, B, year, say, rand);

  st.tick++;
  return ev;
}

export function runYears(st, years, onEvents, B = BALANCE) {
  const n = years * 4;
  for (let i = 0; i < n; i++) {
    const ev = step(st, B);
    if (onEvents && ev.length) onEvents(ev);
  }
  return st;
}

function spring(st, B, year, say) {
  st.river.level = 0;
  st.river.drought = false;
  st.year0 = { planted: 0, harvest: 0, shortage: 0 };
  if (!isAlive(st)) return;

  // Labour slots: trained households first, so the best-kept fields get the seed-savers.
  const slots = [];
  const per = B.people.plotsPerAdult;
  for (const h of st.households) if (h.knows) for (let i = 0; i < h.adults * per; i++) slots.push(h);
  const trainedSlots = slots.length;
  for (const h of st.households) if (!h.knows) for (let i = 0; i < h.adults * per; i++) slots.push(h);
  let next = 0;

  // Repairs need a trained household: they know how to bring a silted plot back.
  let repaired = 0;
  let repairer = null;
  const seedStock = st.stores.low.seed + st.stores.ridge.seed;
  const reach = !!st.bridge.built; // the far bank can only be worked over a bridge
  for (const p of st.plots) {
    if (p.state !== 'damaged' || (p.far && !reach)) continue;
    if (next >= trainedSlots || repaired >= Math.floor(seedStock)) break;
    repairer = slots[next++];
    p.state = 'fallow';
    p.since = year;
    p.lastWorked = year;
    repaired++;
  }

  // Planting: lowland first (better yield), lowland seed first. Ridge seed is the reserve: it is
  // opened after a flood has taken the lowland seed, or when nothing else could be planted.
  const afterFlood = st.seedLostYear !== null && year - st.seedLostYear <= 1;
  let planted = 0;
  let fromRidge = 0;
  let ridgeWorker = null;
  let unplanted = 0;
  const first = customValue(st, 'plant');
  const order = st.plots.filter((p) => p.state === 'fallow' && (!p.far || reach)).sort((a, b) => (a.elev === b.elev ? a.id - b.id : a.elev === first ? -1 : 1));
  if (order.length && st.stores.low.seed + st.stores.ridge.seed < 1 && omen(st, 'seed')) {
    st.stores.low.seed += B.omen.seed;
    say(3, 'omen', omenText('seed'), { omen: 'seed' });
  }
  for (const p of order) {
    if (next >= slots.length) break;
    let ridgeSeed = false;
    if (st.stores.low.seed >= 1) st.stores.low.seed -= 1;
    else if (st.stores.ridge.seed >= 1 && (afterFlood || planted === 0 || st.stores.ridge.seed >= customValue(st, 'reserve') + 1)) {
      st.stores.ridge.seed -= 1;
      ridgeSeed = true;
    } else {
      unplanted++;
      continue;
    }
    const h = slots[next++];
    p.state = 'planted';
    p.stage = 'sprout';
    p.worker = h.id;
    p.workerKnows = h.knows;
    p.lastWorked = year;
    planted++;
    if (ridgeSeed) {
      fromRidge++;
      ridgeWorker = h;
    }
  }
  st.year0.planted = planted;
  if (planted > 0) st.everPlanted = true;

  if (fromRidge > 0 && afterFlood) {
    const store = st.stores.ridge;
    const who = store.builtBy === 'village' ? 'the village' : store.builtBy;
    const rec = {
      year, kind: 'ridge-seed', plots: fromRidge,
      storeBuiltBy: store.builtBy, storeBuiltYear: store.builtYear,
      practice: ridgeWorker && ridgeWorker.lineage ? { ...ridgeWorker.lineage } : null,
    };
    st.recoveries.push(rec);
    say(3, 'recovery', `Ridge seed replanted ${plural(fromRidge, 'field')} after the flood (store built by ${who}, year ${store.builtYear}).`, { rec });
  } else if (fromRidge > 0) {
    say(1, 'ridge-seed', `Ridge seed planted ${plural(fromRidge, 'field')}.`);
  }
  if (repaired > 0) {
    const lin = repairer.lineage;
    if (lin && lin.root === 'demo') st.recoveries.push({ year, kind: 'repair', plots: repaired, practice: { ...lin } });
    say(2, 'repair', `Seed-savers restored ${plural(repaired, 'damaged field')}${lin ? ' (' + tracePractice(lin) + ')' : ''}.`, { n: repaired });
  }
  if (planted === 0 && unplanted > 0) {
    say(st.everPlanted ? 3 : 2, 'no-seed', afterFlood ? 'No seed survived the flood. The fields stay bare.' : 'No seed left. The fields stay bare.');
  } else if (planted > 0) {
    say(1, 'plant', `${plural(planted, 'field')} planted.`, { n: planted });
  }
}

// A household destroyed outright (tornado, eruption): the house is left a ruin.
function destroyHousehold(st, h, year) {
  const slot = st.houses[h.house];
  removeHousehold(st, h, year);
  if (slot) slot.state = 'ruin';
  st.stats.left++;
}
function endIfEmpty(st, year, say, cause) {
  if (st.households.length > 0 || st.collapse) return;
  st.collapse = { year, cause };
  say(3, 'collapse', `Nobody is left in the valley. ${cause}`);
}

// The mountain goes up. `kind`: 'ash' starves the harvests; 'severe' also sends fire and mud down
// the valley; 'long' is what it does to win the Long Bet.
function erupt(st, B, year, say, rand, kind) {
  const Hz = B.hazards;
  const sky = st.sky;
  const alive = isAlive(st);
  const severe = kind !== 'ash';
  const hold = st.civ.stage >= 4;
  sky.erupted = severe ? 'severe' : 'ash';
  sky.ash = (kind === 'long' ? B.long.ash : Hz.ashYield).length;
  sky.fertile = Hz.fertileYears;
  sky.lastEruption = { year, severe };
  st.stats.eruptions++;
  frighten(st, B.dread.eruption[kind] * (1 - B.dread.warned * mod(st, 'eruptionSave')));
  if (!severe) {
    say(alive ? 3 : 2, 'eruption', 'The mountain erupted. Ash is falling on the fields and the river runs thick with mud.', { severe, n: 0 });
    return;
  }
  const chance = kind === 'long' ? (hold ? B.long.lossHold : B.long.loss) : hold ? Hz.severeLossHold : Hz.severeLoss;
  const lossChance = chance * (1 - mod(st, 'eruptionSave'));
  const lost = st.households.filter(() => rand() < lossChance);
  for (const h of lost) destroyHousehold(st, h, year);
  for (const p of st.plots) if (p.state === 'planted' || p.state === 'fallow') Object.assign(p, { state: 'damaged', stage: null, since: year });
  if (kind === 'long') for (const s of [st.stores.low, st.stores.ridge]) (s.food *= 1 - B.long.stores), (s.seed *= 1 - B.long.stores);
  const what = kind === 'long' ? ['The top came off the mountain.', 'It went up again.', 'And again.', 'And once more, for the look of it.'][Math.min(3, st.long.struck)] : 'The mountain erupted.';
  say(3, 'eruption', alive ? `${what} Fire and mud came down the valley: ${plural(lost.length, 'household')} lost, every field buried.` : `${what} It buried the empty valley in mud.`, { severe, n: lost.length, long: kind === 'long' ? st.long.struck + 1 : 0 });
  endIfEmpty(st, year, say, `The eruption of year ${year} destroyed the settlement.`);
}

function summer(st, B, year, say, rand) {
  const F = B.flood;
  const Hz = B.hazards;
  const sky = st.sky;
  const wet = st.river.wet;
  const r = rand();
  const rd = rand();
  const rRain = rand(), rSlide = rand(), rTor = rand(), rSide = rand(), rVol = rand(), rSev = rand();
  const alive = isAlive(st);
  const stage = st.civ.stage;
  Object.assign(sky, { rain: false, tornado: null, slide: false, erupted: false });
  if (sky.ash > 0) {
    sky.ash--;
    // The one thing the mountain gives back: wild grain, for whoever lasted long enough to see it.
    if (sky.ash === 0 && alive && st.long && st.long.done && !st.long.green) {
      st.long.green = true;
      st.stores.low.seed += B.long.green;
      say(3, 'recovery', 'The ash stopped. Something green came up through it that nobody had planted.');
    }
  } else if (sky.fertile > 0) sky.fertile--;

  // The volcano: smoke for a few years, then the eruption. In the Long Bet it goes up on the year
  // it has chosen, and again each summer until it has nothing left.
  let lahar = false;
  const long = st.long && !st.long.done ? st.long : null;
  if (long && year === long.year - Hz.rumbleYears) {
    sky.rumble = Hz.rumbleYears;
    if (alive) say(3, 'rumble', 'The mountain has started. It said it would.');
  } else if (sky.rumble > 0) {
    sky.rumble--;
    const blast = !!long && year >= long.year;
    if (sky.rumble === 0) {
      if (omen(st, 'quiet')) say(3, 'omen', blast ? 'The top of the mountain lifted, and settled again. That was one of the four. It would like it known that it was tired.' : omenText('quiet'), { omen: 'quiet' });
      else {
        lahar = true;
        erupt(st, B, year, say, rand, blast ? 'long' : rSev < Hz.severeShare ? 'severe' : 'ash');
      }
      if (blast) {
        long.struck++;
        if (long.struck < B.long.blasts) sky.rumble = 1; // again next summer
        else long.done = true;
      }
    } else if (alive) say(2, 'rumble', 'The mountain is smoking and the ground shakes.');
  } else if (!long && !st.asleep && rVol < Hz.eruptChance * landMod(st, 'erupt')) {
    sky.rumble = Hz.rumbleYears;
    if (alive) say(3, 'rumble', 'Smoke is rising from the mountain for the first time in living memory.');
  }

  const rain = rRain < Hz.rainChance * wet;
  if (rain) {
    sky.rain = true;
    st.stats.rains++;
  }
  const boost = (rain ? Hz.rainFloodBoost : 1) * (1 + B.forest.runoff * (1 - forestCover(st, 'west', B))); // bare ground sheds water
  const flows = wet * boost * landMod(st, 'flood');
  let level = 0;
  if (r < F.extremeChance * flows) level = 3;
  else if (r < (F.extremeChance + F.majorChance) * flows) level = 2;
  else if (r < (F.extremeChance + F.majorChance + F.minorChance) * flows) level = 1;
  if (level > 1 && st.calm !== null && year < st.calm) level = 1; // the mountain is leaning on it
  if (level > 1 && omen(st, 'river')) {
    level = 0;
    say(3, 'omen', omenText('river'), { omen: 'river' });
  }
  if (lahar) level = Math.max(level, 2);
  // A fated valley (the tutorial's): the river comes over the bank every year of a set span.
  if (st.fate && year >= st.fate.from && year <= st.fate.to) level = 3;
  if (rain && level === 0 && isAlive(st)) say(1, 'rain', 'Weeks of heavy rain. The floodplain is waterlogged.');

  // The bridge. High water, floods and mudflows can carry it away.
  const br = st.bridge;
  const rb = rand();
  if (br.built && level > 0) {
    const kind = BRIDGE[br.built];
    if (rb < kind.washout[level - 1] || (lahar && br.built !== 'stone')) {
      const hadCrops = st.plots.some((p) => p.far && p.state === 'planted');
      br.built = null;
      br.lostYear = year;
      br.lost++;
      if (br.plan === kind.id) br.progress = 0;
      say(alive ? 3 : 2, 'bridge-lost', `${level === 1 ? 'High water' : lahar ? 'The mudflow' : 'The flood'} carried away the ${kind.name.toLowerCase()}.${alive ? ` The far bank is cut off${hadCrops ? ' with this year\'s crop still standing on it' : ''}.` : ''}`);
    }
  }

  // Tornado: one elevation is in its path.
  if (rTor < Hz.tornadoChance * landMod(st, 'tornado')) {
    if (omen(st, 'wind')) say(3, 'omen', omenText('wind'), { omen: 'wind' });
    else tornado();
  }
  function tornado() {
    const side = rSide < 0.5 ? 'low' : 'ridge';
    sky.tornado = side;
    sky.lastTornado = { year, side };
    st.stats.tornadoes++;
    let lostCrops = 0;
    for (const p of st.plots) if (p.elev === side && p.state === 'planted' && rand() < Hz.tornadoCropLoss) (p.state = 'fallow'), (p.stage = null), lostCrops++;
    const inPath = stage >= 4 ? [] : st.households.filter((h) => (h.house >= 0 ? st.houses[h.house].elev : 'ridge') === side);
    const houseLoss = Hz.tornadoHouseLoss * (1 - mod(st, 'tornadoSave'));
    const lost = inPath.filter(() => rand() < houseLoss);
    for (const h of lost) destroyHousehold(st, h, year);
    const store = side === 'low' ? st.stores.low : st.stores.ridge;
    if (stage < 4) store.food *= 1 - Hz.tornadoStoreLoss;
    if (lost.length) frighten(st, B.dread.tornado);
    const where = side === 'low' ? 'the floodplain' : 'the ridge';
    if (lost.length || lostCrops) say(lost.length ? 3 : 2, 'tornado', `A tornado crossed ${where}: ${[lost.length ? `${plural(lost.length, 'house')} torn down` : '', lostCrops ? `${plural(lostCrops, 'field')} stripped` : ''].filter(Boolean).join(', ')}.`, { side, n: lost.length });
    else say(alive ? 2 : 1, 'tornado', `A tornado crossed ${where}${stage >= 4 && alive ? '; the Hold stood through it' : ''}.`, { side, n: 0 });
    endIfEmpty(st, year, say, `The tornado of year ${year} tore down the last houses.`);
  }

  // Landslide off the slope onto the nearest ridge fields and the ridge store.
  if (rSlide < Hz.slideChance * landMod(st, 'slide') * (rain ? Hz.slideRainBoost : 1) * (sky.erupted ? Hz.slideEruptBoost : 1) * (1 + B.forest.slides * (1 - forestCover(st, 'east', B)))) {
    sky.slide = true;
    sky.lastSlide = { year };
    frighten(st, B.dread.landslide);
    st.stats.slides++;
    let buried = 0;
    for (const p of st.plots.filter((q) => q.elev === 'ridge').slice(0, 2)) if (p.state === 'planted' || p.state === 'fallow') Object.assign(p, { state: 'damaged', stage: null, since: year }), buried++;
    let seedLost = 0;
    const rs = st.stores.ridge;
    if (rs.built && rand() < Hz.slideStoreHit) {
      const part = (Hz.slideStoreLoss[0] + rand() * (Hz.slideStoreLoss[1] - Hz.slideStoreLoss[0])) * (1 - mod(st, 'slideSave'));
      seedLost = rs.seed * part;
      rs.seed -= seedLost;
      rs.food *= 1 - part;
    }
    const bits = [buried ? `buried ${plural(buried, 'ridge field')}` : '', seedLost >= 0.5 ? `broke into the ridge store and took ${Math.round(seedLost)} seed` : ''].filter(Boolean);
    say(alive && bits.length ? 3 : 2, 'landslide', bits.length ? `A landslide ${bits.join(' and ')}.` : 'A landslide came down the slope.', { n: buried });
  }
  let drought = level === 0 && rd < B.drought.chance * (2 - wet) * landMod(st, 'drought') * (st.age && st.age.kind === 'dry' ? B.trouble.age.dry.drought : 1);
  if (drought && st.year0.planted > 0 && omen(st, 'rain')) {
    drought = false;
    say(3, 'omen', omenText('rain'), { omen: 'rain' });
  }
  st.river.level = level;
  st.river.drought = drought;

  if (level > 0) {
    const cropLoss = [0, stage >= B.stages.minorFloodProofFrom ? 0 : F.minorDamage, F.majorDamage, 1][level];
    let lost = 0;
    let lowPlanted = 0;
    let ridgeLost = 0;
    for (const p of st.plots) {
      if (p.elev === 'low') {
        if (p.state === 'planted') {
          lowPlanted++;
          if (rand() < (level === 1 ? cropLoss * CROP[p.crop].highWater * (1 - mod(st, 'highWaterSave')) : cropLoss)) {
            p.state = 'damaged';
            p.stage = null;
            p.since = year;
            lost++;
          }
        } else if (p.state === 'fallow' && level >= 2 && rand() < F.majorFallowDamage) {
          p.state = 'damaged';
          p.since = year;
        }
      } else if (level === 3 && p.state === 'planted' && rand() < F.extremeRidgeDamage) {
        p.state = 'damaged';
        p.stage = null;
        p.since = year;
        ridgeLost++;
      }
    }
    let seedLost = 0;
    let foodLost = 0;
    if (level >= 2) {
      const part = (level === 3 ? 1 : F.granaryLoss[0] + rand() * (F.granaryLoss[1] - F.granaryLoss[0])) * B.stages.granaryLoss[stage] * (1 - mod(st, 'granarySave'));
      const g = st.stores.low;
      seedLost = g.seed * part;
      foodLost = g.food * part;
      g.seed -= seedLost;
      g.food -= foodLost;
      if (seedLost >= 0.5) st.seedLostYear = year;
    }
    st.floodMemory += F.memoryGain[level];
    if (lost || seedLost >= 0.5) frighten(st, B.dread.flood[level]);
    st.river.floods.push({ year, level });
    st.river.floods = st.river.floods.filter((f) => year - f.year <= F.lineYears);
    st.river.lastFlood = { year, level };
    st.stats.floods++;
    if (level === 3) st.stats.greatFloods++;

    if (level === 1) {
      if (lost > 0) say(2, 'flood', `High water spoiled ${lost} of ${plural(lowPlanted, 'lowland field')}.`, { level, lost });
      else say(1, 'flood', 'The river ran high but the fields held.', { level, lost });
    } else {
      const bits = [];
      if (lost > 0) bits.push(lost === lowPlanted ? 'destroyed the lowland harvest' : `destroyed ${plural(lost, 'lowland field')}`);
      if (seedLost >= 0.5) bits.push(`ruined ${Math.round(seedLost)} seed in the granary`);
      if (ridgeLost > 0) bits.push(`reached ${plural(ridgeLost, 'ridge field')}`);
      const name = FLOOD_NAMES[level];
      const alive = isAlive(st);
      say(alive && (lost > 0 || seedLost >= 0.5) ? 3 : 2, 'flood', bits.length ? `${name} ${bits.join(' and ')}.` : `${name} covered the floodplain.`, { level, lost, seedLost });
    }
    if (level === 3 && rand() < F.erodeChance) {
      const p = st.plots.find((q) => q.elev === 'low' && q.state !== 'eroded');
      if (p) {
        p.state = 'eroded';
        p.stage = null;
        p.since = year;
        say(3, 'erode', 'The river cut a new bank and took the lowest field.');
      }
    }
  } else if (drought) {
    st.stats.droughts++;
    if (isAlive(st) && st.year0.planted > 0) say(2, 'drought', landMod(st, 'parch') > 1 ? 'Drought. The fields are parched, low and high.' : 'Drought. The ridge fields are parched.');
  }
  for (const p of st.plots) if (p.state === 'planted') p.stage = 'ripe';
  troubles(st, B, year, say, destroyHousehold, removeHousehold);
  endIfEmpty(st, year, say, 'What the years left, the last of it took.');
}

function autumn(st, B, year, say, rand) {
  const drought = st.river.drought;
  const Hz = B.hazards;
  const sky = st.sky;
  const ashes = st.long && st.long.struck ? B.long.ash : Hz.ashYield;
  const skyMult = sky.ash > 0 ? ashes[Math.max(0, ashes.length - sky.ash)] : sky.fertile > 0 ? Hz.fertileYield : 1;
  const terrace = 1 + mod(st, 'ridgeYield');
  const lowBonus = 1 + mod(st, 'lowYield');
  const allBonus = 1 + mod(st, 'yieldAll');
  const droughtSave = mod(st, 'droughtSave');
  const foodUp = customValue(st, 'uphillFood');
  let food = 0;
  let seed = 0;
  let n = 0;
  let trainedSeed = 0;
  const low = st.stores.low;
  const ridge = st.stores.ridge;
  let stranded = 0;
  for (const p of st.plots) {
    if (p.state !== 'planted') continue;
    const noise = 1 + (rand() * 2 - 1) * B.yieldNoise;
    if (p.far && !st.bridge.built) {
      p.state = 'fallow';
      p.stage = null;
      stranded++;
      continue;
    }
    const crop = CROP[p.crop];
    const dry = drought ? 1 - (1 - B.drought[p.elev]) * (p.elev === 'low' ? landMod(st, 'parch') : 1) * crop.drought * (1 - droughtSave) : 1;
    const mult = dry * skyMult * (sky.rain && p.elev === 'low' ? Hz.rainLowYield : 1);
    const f = B.yield[p.elev] * landMod(st, p.elev) * crop.yield * (p.far ? B.bridge.farYield : 1) * (p.elev === 'ridge' ? terrace : lowBonus) * allBonus * B.stages.yield[st.civ.stage] * mult * noise * harvestIn(st, p.crop, B);
    const s = (p.workerKnows ? B.seedSaved.trained : B.seedSaved.untrained) * Math.min(1, mult + 0.2);
    food += f;
    seed += s;
    n++;
    if (p.workerKnows) trainedSeed += s;
    low.seed += s;
    if (ridge.built) {
      ridge.food += f * foodUp;
      low.food += f * (1 - foodUp);
    } else low.food += f;
    p.state = 'fallow';
    p.stage = null;
  }
  // Trained households carry seed uphill, but only seed the lowland fields can spare next spring.
  if (ridge.built && trainedSeed > 0) {
    const spare = low.seed - (builtPlots(st).length + n + 1);
    const up = Math.max(0, Math.min(spare, trainedSeed)) * customValue(st, 'uphillSeed');
    low.seed -= up;
    ridge.seed += up;
  }
  low.seed = Math.min(low.seed, B.seedCap);
  ridge.seed = Math.min(ridge.seed, B.seedCap);
  st.year0.harvest = food;
  if (stranded && isAlive(st)) say(3, 'stranded', `Cut off: the crop on ${plural(stranded, 'far-bank field')} rotted where it stood, with no way across.`);
  if (n > 0) say(1, 'harvest', `Harvest: ${plural(n, 'field')} brought in, ${seed.toFixed(0)} seed saved.`, { n, food, seed });
  else if (isAlive(st) && st.everPlanted) say(2, 'no-harvest', 'No harvest this year.');
  st.river.level = 0;
}

function winter(st, B, year, say, rand) {
  const low = st.stores.low;
  const ridge = st.stores.ridge;
  const spoil = B.spoil.food * landMod(st, 'spoil') * (1 - mod(st, 'spoilCut', 0.8));
  const seedSpoil = B.spoil.seed * (1 - mod(st, 'seedKeep', 0.9));
  low.food *= 1 - spoil;
  ridge.food *= 1 - spoil;
  low.seed *= 1 - seedSpoil;
  ridge.seed *= 1 - seedSpoil;

  if (isAlive(st)) {
    const P = B.people;
    let need = 0;
    let adults = 0;
    for (const p of st.people) {
      const grown = year - p.born >= P.adultAge;
      need += grown ? P.eat.adult : P.eat.child;
      if (grown) adults++;
    }
    need = Math.max(need, 0.001);
    const hunted = hunt(st, B, year, say, adults);
    let left = Math.max(0, need - adults * P.forage - hunted);
    const take = (store, key) => {
      const t = Math.min(store[key], left);
      store[key] -= t;
      left -= t;
    };
    take(low, 'food');
    take(ridge, 'food');
    const rule = customValue(st, 'hunger');
    if (left > 0 && (rule === 'eat' || (rule === 'default' && knowers(st) === 0))) {
      take(low, 'seed'); // nobody to say why seed must be kept, or a village that has agreed to eat it
      if (rule === 'eat') take(ridge, 'seed');
    }
    if (left > 0 && st.bridge.built) left *= 1 - B.bridge.trade; // grain bought across the river
    if (left / need >= B.omen.winterFrom && omen(st, 'winter')) {
      left = 0;
      say(3, 'omen', omenText('winter'), { omen: 'winter' });
    }
    const shortage = left / need;
    st.year0.shortage = shortage;
    frighten(st, B.dread.hunger * shortage);

    if (shortage > 0.001) {
      const knew = knowers(st);
      const chance = Math.min(B.leaveMax, shortage * B.leaveFactor);
      const leaving = st.households.filter(() => rand() < chance);
      for (const h of leaving) removeHousehold(st, h, year);
      st.stats.left += leaving.length;
      if (leaving.length && st.households.length > 0) {
        say(leaving.length >= 3 ? 3 : 2, 'leave', `Hunger: ${plural(leaving.length, 'household')} left the valley.`, { n: leaving.length });
        if (knowers(st) === 0 && leaving.some((h) => h.knows)) {
          st.knowersGone = year;
          say(3, 'knowledge-lost', 'The last household that knew how to save seed has gone.');
        }
      }
      if (st.households.length === 0) {
        st.collapse = { year, cause: collapseCause(st, year, knew) };
        say(3, 'collapse', `The last household left the valley. ${st.collapse.cause}`);
      }
    }

    if (isAlive(st)) flight(st, B, year, say, removeHousehold);
    if (isAlive(st)) {
      // The people's year: deaths, learning, marriages between houses, births, new ideas.
      const stock = low.food + ridge.food;
      const pref = customValue(st, 'settle');
      const uphill = pref === 'ridge' || (pref === 'memory' && st.floodMemory >= B.uphillMemory);
      const roomy = () => shortage <= 0.001 && stock >= st.households.length * B.growthReserve;
      let founded = 0;
      const found = (a, b) => {
        if (!roomy()) return null;
        // Neither old house may be left without an adult.
        for (const p of [a, b]) if ((st.households.find((x) => x.id === p.hid) || { adults: 0 }).adults < 2) return null;
        if (st.forest.wood < B.forest.houseWood) return null; // no timber, no new house
        const h = addHousehold(st, uphill, B);
        if (!h) return null;
        st.forest.wood -= B.forest.houseWood;
        h.name = a.name;
        h.line = a.lines[0];
        founded++;
        return h;
      };
      const cold = woodYear(st, B, year, say);
      peopleYear(st, B, year, say, rand, shortage, found, cold * B.forest.coldDeaths);
      if (st.threads.length) runThreads(st, B, year, say);
      st.stats.peakPeople = Math.max(st.stats.peakPeople, st.people.length);

      // Houses with no adult left: children go to kin, the house stands empty.
      const grown = new Map();
      const count = new Map();
      for (const p of st.people) {
        count.set(p.hid, (count.get(p.hid) || 0) + 1);
        if (year - p.born >= P.adultAge) grown.set(p.hid, (grown.get(p.hid) || 0) + 1);
      }
      for (const h of [...st.households]) {
        if (grown.get(h.id)) continue;
        const kin = st.households.find((x) => x !== h && grown.get(x.id));
        if (count.get(h.id)) {
          if (kin) for (const c of st.people) if (c.hid === h.id) c.hid = kin.id;
          else st.people = st.people.filter((c) => c.hid !== h.id);
        }
        removeHousehold(st, h, year);
        if (st.households.length) say(1, 'house-ends', `${h.name}'s house stands empty: no adult of that household is left.`);
      }
      if (st.households.length === 0) {
        st.collapse = { year, cause: 'The last of them died, and nobody was left to keep a house.' };
        say(3, 'collapse', `Nobody is left in the valley. ${st.collapse.cause}`);
      }

      // Now and then a family arrives from elsewhere: a new line, sometimes with an idea.
      const rn = rand();
      const ri = rand();
      const rw = rand();
      const road = st.bridge.built ? B.bridge.newcomers : 1;
      if (isAlive(st) && roomy() && rn < P.newcomerChance * road) {
        const h = addHousehold(st, uphill, B);
        if (h) {
          const couple = addFamily(st, h, year, rand, B);
          let brought = '';
          if (ri < (st.bridge.built ? B.bridge.newcomerIdea : P.newcomerIdea)) {
            const idea = PRACTICES[Math.floor(rw * PRACTICES.length)];
            for (const p of couple) give(p, idea.id, { root: 'newcomer', year, by: h.name });
            brought = `, bringing ${idea.name.toLowerCase()} with them`;
          }
          founded++;
          say(2, 'newcomers', `${h.name}'s family arrived ${st.bridge.built ? 'over the bridge' : 'from downriver'} and settled${brought}. A new family line.`);
        }
      }
      if (isAlive(st) && st.households.length <= B.omen.roadAt && omen(st, 'road')) {
        for (let i = 0; i < 3; i++) {
          const h = addHousehold(st, uphill, B);
          if (h) addFamily(st, h, year, rand, B), founded++;
        }
        low.food += B.omen.roadFood;
        low.seed += B.omen.roadSeed;
        say(3, 'omen', omenText('road'), { omen: 'road' });
      }
      if (founded) {
        st.stats.settled += founded;
        st.stats.peakHouseholds = Math.max(st.stats.peakHouseholds, st.households.length);
        say(founded >= 3 ? 2 : 1, 'settle', founded === 1 ? 'A new household was founded.' : `${founded} new households were founded.`, { n: founded });
      }
      if (st.civ.stage >= 4) teachEveryone(st, year, B);
      refreshHouseholds(st, year, B);
      if (knowers(st) === 0 && st.knowersGone === null && isAlive(st)) st.knowersGone = year;
    }
    if (isAlive(st)) {
      // Customs slip back toward what villages do unprompted.
      const own = makeRng(hashSeed('drift', st.rng.a, year));
      for (const c of CUSTOMS) {
        const rdrift = c.own ? own() : rand();
        if (st.civ.stage >= 4 || st.customs[c.id] === c.base || rdrift >= B.customDrift || (st.prophet && year < st.prophet.until)) continue;
        st.customs[c.id] += st.customs[c.id] > c.base ? -1 : 1;
        say(2, 'custom-drift', `An old custom has slipped. ${c.name}: now "${c.options[st.customs[c.id]].label}".`);
      }

      buildBridge(st, B, year, say, rand, shortage);
      grow(st, B, year, say, shortage);
      adapt(st, B, year, say, rand);
    }
  }

  // Decay: runs whether or not anyone is left.
  for (const p of st.plots) {
    if (p.state === 'fallow' && year - p.lastWorked >= B.fallowYearsToOvergrow) {
      p.state = 'overgrown';
      p.since = year;
    } else if (p.state === 'damaged' && year - p.since >= B.damagedYearsToOvergrow) {
      p.state = 'overgrown';
      p.since = year;
    } else if (p.state === 'overgrown' && p.stand !== null && year - p.since >= B.forest.returns) {
      p.state = 'forest';
      p.since = year;
      const f = st.forest.stands[p.stand];
      f.cleared = false;
      f.wood = Math.max(f.wood, 1);
    } else if (p.state === 'eroded' && rand() < B.flood.siltChance) {
      p.state = 'wild';
      p.since = year;
      say(2, 'silt', 'The river shifted and left new silt where a field once stood.');
    }
  }
  for (const s of st.houses) {
    const age = year - s.since;
    if (s.state === 'empty' && age >= B.houseEmptyToRuin) (s.state = 'ruin'), (s.since = year);
    else if (s.state === 'ruin' && age >= B.houseRuinToRubble) (s.state = 'rubble'), (s.since = year);
    else if (s.state === 'rubble' && age >= B.houseRubbleToGone) (s.state = 'gone'), (s.since = year);
  }
  if (!isAlive(st)) {
    // Nobody left: the forest and its game are on their own.
    hunt(st, B, year, say, 0);
    woodYear(st, B, year, say);
  }
  for (const side of ['west', 'east']) {
    const bare = forestCover(st, side, B) === 0;
    if (bare && !st.forest.bare[side]) say(3, 'forest-gone', `The last trees of the ${side} forest are gone. Nothing is left to seed it.`);
    st.forest.bare[side] = bare;
  }
  st.floodMemory *= B.flood.memoryDecay;
  st.dread *= B.dread.fade;
  st.belief *= B.belief.fade; // they forget him a little every year
  const C = B.climate;
  st.river.wet = Math.max(C.min, Math.min(C.max, st.river.wet + (1 - st.river.wet) * C.revert + (rand() - 0.5) * C.drift));
}

// Hunting: game from every forest within reach. Returns the food brought home.
function hunt(st, B, year, say, adults) {
  const F = B.forest;
  const rate = customValue(st, 'hunt');
  let food = 0;
  for (const side of ['west', 'east']) {
    const g = st.forest.game[side];
    const cap = F.gameCap * forestCover(st, side, B);
    let take = 0;
    if (adults > 0 && rate > 0 && forestReach(st, side)) take = Math.min(g * rate, adults * F.huntPerAdult * (1 + idolFx(st, 'hunt')) - food, g);
    take = Math.max(0, take);
    let next = g - take;
    next += cap > 0 ? F.gameGrowth * next * (1 - next / cap) : -next; // logistic; no forest, no game
    if (next > cap) next -= (next - cap) * 0.5;
    if (next < 0.5) next = 0;
    // Game drifts back into standing forest: readily over a bridge from the other forest, rarely from beyond the valley.
    if (g === 0 && next === 0 && cap >= F.gameCap * 0.5) {
      const other = st.forest.game[side === 'west' ? 'east' : 'west'];
      const r = rngNext(st.rng);
      if (r < (other > 5 && st.bridge.built ? F.recolonise : F.wander)) (next = 2), say(2, 'game-back', `Game has come back to the ${side} forest.`);
    }
    if (g > 0 && next === 0) say(adults > 0 ? 3 : 2, 'game-gone', `The last game is gone from the ${side} forest${cap < 1 ? ', along with the trees' : ': hunted out'}.`);
    st.forest.game[side] = next;
    food += take;
  }
  st.stats.hunted += food;
  return food;
}

// Firewood and timber: what the village burns, what it cuts, and how the forest grows back.
// Returns the share of this winter's firewood that was missing.
function woodYear(st, B, year, say) {
  const F = B.forest;
  const forest = st.forest;
  const rule = customValue(st, 'woodcut');
  const need = st.people.length * F.fuel * landMod(st, 'fuel') * (st.age && st.age.kind === 'cold' ? B.trouble.age.cold.fuel : 1);
  // Cut toward two winters' fuel plus a house and a year of bridge work.
  const want = need * 2 + F.houseWood + (st.bridge.plan && st.bridge.plan !== st.bridge.built ? F.bridgeWood[st.bridge.plan] : 0);
  if (rule !== 'none') {
    const reach = forest.stands.filter((f) => forestReach(st, f.side) && f.wood > 0).sort((a, b) => (a.side === b.side ? a.id - b.id : a.side === 'east' ? -1 : 1));
    for (const f of reach) {
      if (forest.wood >= want) break;
      const take = rule === 'thin' ? Math.min(F.thinTake, f.wood - F.thinFloor) : f.wood;
      if (take <= 0) continue;
      const t = Math.min(take, want - forest.wood);
      f.wood -= t;
      forest.wood += t;
      st.stats.felled += t;
    }
  }
  const burned = Math.min(need, forest.wood);
  forest.wood -= burned;
  const cold = need > 0 ? 1 - burned / need : 0;
  if (cold > 0.2 && forest.cold <= 0.2) say(cold > 0.6 ? 3 : 2, 'cold', forest.stands.some((f) => f.wood > 0 && forestReach(st, f.side)) ? 'A cold winter: not enough firewood was cut.' : 'A cold winter with nothing to burn: there are no trees left within reach.');
  forest.cold = cold;
  // Regrowth: a stand grows while it has trees, or a neighbour has enough to seed it.
  const stands = forest.stands;
  const grown = stands.map((f, i) => {
    if (f.cleared || f.wood >= F.standWood) return f.wood;
    const seeded = f.wood > 0 || [stands[i - 1], stands[i + 1]].some((n) => n && n.side === f.side && n.wood >= F.seedFrom);
    // Fastest at half-grown; a bare stand starts from seedlings.
    return seeded ? Math.min(F.standWood, Math.max(F.seedling, f.wood + F.regrow * landMod(st, 'regrow') * f.wood * (1 - f.wood / F.standWood))) : 0;
  });
  stands.forEach((f, i) => (f.wood = grown[i]));
  return cold;
}

// One winter's work on the planned bridge, and the slow rot of the one that stands.
function buildBridge(st, B, year, say, rand, shortage) {
  const br = st.bridge;
  const rr = rand();
  if (br.built && rr < BRIDGE[br.built].rot && br.plan === br.built) {
    // Kept up while it is still the plan; otherwise it is left to go.
  } else if (br.built && rr < BRIDGE[br.built].rot) {
    const name = BRIDGE[br.built].name.toLowerCase();
    br.built = null;
    br.lostYear = year;
    br.lost++;
    say(3, 'bridge-lost', `Nobody kept it up: the ${name} has fallen into the river. The far bank is cut off.`);
  }
  if (!br.plan || br.plan === br.built) return;
  const kind = BRIDGE[br.plan];
  const food = st.stores.low.food + st.stores.ridge.food;
  const adults = st.households.reduce((n, h) => n + h.adults, 0);
  const knows = !kind.needs || st.households.some((h) => h.ideas[kind.needs]);
  // Nobody builds on an empty stomach: the stores must cover most of the coming year first.
  const size = st.households.reduce((n, h) => n + h.size, 0);
  const timber = B.forest.bridgeWood[kind.id];
  if (st.forest.wood < timber && knows && !br.noWood) say(2, 'bridge-stalled', `Work on the ${kind.name.toLowerCase()} has stopped: there is no timber for it.`);
  br.noWood = st.forest.wood < timber;
  if (shortage > 0.001 || br.noWood || food - kind.food < size * B.people.eat.adult * B.bridge.reserve || adults < B.bridge.hands + 2 || !knows) {
    if (!knows && !br.stalled) say(2, 'bridge-stalled', `Work on the ${kind.name.toLowerCase()} has stopped: nobody left knows ${IDEA[kind.needs].name.toLowerCase()}.`);
    br.stalled = !knows;
    return;
  }
  br.stalled = false;
  const a = Math.min(kind.food, st.stores.low.food);
  st.stores.low.food -= a;
  st.stores.ridge.food -= kind.food - a;
  st.forest.wood -= timber;
  br.progress++;
  if (br.progress >= kind.years) {
    br.built = kind.id;
    br.builtYear = year;
    br.progress = 0;
    say(3, 'bridge', `The ${kind.name.toLowerCase()} is finished${kind.years > 1 ? ` after ${kind.years} years of work` : ''}. The far bank can be farmed, and the road downriver is open.`);
  } else if (br.progress === 1 && kind.years > 1) say(2, 'bridge-start', `Work has begun on the ${kind.name.toLowerCase()}: ${kind.years} years, if the winters stay fed.`);
}

// Settlement stages: Hamlet -> Village -> Town -> City -> the Hold.
function grow(st, B, year, say, shortage) {
  const G = B.stages;
  const civ = st.civ;
  const H = st.households.length;
  if (civ.stage > 0 && civ.stage < 4 && H < G.households[civ.stage] * G.shrink) {
    civ.stage--;
    civ.progress = 0;
    say(3, 'stage-down', `Too few remain to keep it up: the ${G.names[civ.stage + 1].toLowerCase()} has shrunk back to a ${G.names[civ.stage].toLowerCase()}.`);
    return;
  }
  if (civ.stage >= 4) return;
  if (shortage > 0.001) civ.progress = Math.max(0, civ.progress - G.setback);
  else if (H >= G.households[civ.stage + 1] && stageBlock(st, B) === null) civ.progress++;
  if (civ.progress < G.years[civ.stage + 1]) return;
  civ.stage++;
  civ.progress = 0;
  if (civ.reached[civ.stage] === null) civ.reached[civ.stage] = year;
  st.stats.peakStage = Math.max(st.stats.peakStage, civ.stage);
  if (civ.stage === 4) {
    // Everyone moves into one structure on the ridge; the old houses are taken down for stone.
    for (const h of st.households) h.house = -1;
    for (const s of st.houses) Object.assign(s, { state: 'gone', hid: null, since: year });
    if (!st.stores.ridge.built) Object.assign(st.stores.ridge, { built: true, builtBy: 'village', builtYear: year });
    teachEveryone(st, year, B);
    refreshHouseholds(st, year, B);
    say(3, 'stage', `The Hold is finished: one great terraced house on the ridge, above every flood, with room for all ${H} households and its own seed vault.`, { stage: 4 });
  } else {
    const what = ['', `${H} households, a meeting hall and a shared threshing floor: the hamlet is a village.`, 'A levee along the bank and a market by the hall: the village is a town.', 'Stone blocks rise on the ridge and terraces climb behind them: the town is a city.'][civ.stage];
    say(3, 'stage', what, { stage: civ.stage });
  }
}

// What, apart from numbers and time, stops the settlement working toward its next stage.
export function stageBlock(st, B = BALANCE) {
  const G = B.stages;
  const next = st.civ.stage + 1;
  if (next > 4) return null;
  if (next >= G.needsRidgeStoreFrom && !st.stores.ridge.built) return 'no seed store on the ridge';
  const ridge = builtPlots(st).filter((p) => p.elev === 'ridge').length;
  if (ridge < G.needsRidgeFields[next]) return `only ${ridge} of the ${G.needsRidgeFields[next]} ridge fields it needs`;
  return null;
}

// The crop with the fewest fields.
function leastSown(st) {
  const n = (id) => builtPlots(st).filter((p) => p.crop === id).length;
  return CROPS.reduce((a, c) => (n(c.id) < n(a) ? c.id : a), 'grain');
}

function adapt(st, B, year, say, rand) {
  const r1 = rand();
  const r2 = rand();
  const r3 = rand();
  const built = builtPlots(st);
  if (built.length === 0) return; // no farming tradition to extend
  const mixed = customValue(st, 'sow') === 'mixed';
  if (mixed) {
    // One field a year is changed over, until no crop has much more than its share.
    const count = Object.fromEntries(CROPS.map((c) => [c.id, built.filter((p) => p.crop === c.id).length]));
    const most = CROPS.reduce((a, c) => (count[c.id] > count[a] ? c.id : a), 'grain');
    const least = leastSown(st);
    if (count[most] - count[least] > 1) built.find((p) => p.crop === most).crop = least;
  }
  const H = st.households.length;
  const seed = st.stores.low.seed + st.stores.ridge.seed;
  const food = st.stores.low.food + st.stores.ridge.food;
  const mayClear = customValue(st, 'clearing');
  const open = (elev) => st.plots.find((p) => p.elev === elev && (!p.far || st.bridge.built) && (p.state === 'wild' || p.state === 'overgrown'));
  // Forest is only cleared once no open ground is left anywhere within reach.
  const pressed = mayClear === 'always' || (mayClear === 'hungry' && st.year0.shortage > 0.001);
  const wooded = (elev) => (pressed && !open('low') && !open('ridge') ? st.plots.find((p) => p.elev === elev && (!p.far || st.bridge.built) && p.state === 'forest') : undefined);
  const free = (elev) => open(elev) || wooded(elev);
  const hands = st.households.reduce((a, h) => a + h.adults, 0) * B.people.plotsPerAdult;
  const pace = customValue(st, 'pace');
  const ridgeShare = customValue(st, 'fields');
  const clear = (p) => {
    const same = st.plots.filter((q) => q.elev === p.elev && q !== p && (q.state === 'fallow' || q.state === 'damaged'));
    const tally = {};
    for (const q of same) tally[q.crop] = (tally[q.crop] || 0) + 1;
    p.crop = mixed ? leastSown(st) : Object.keys(tally).sort((a, b) => tally[b] - tally[a] || (a < b ? -1 : 1))[0] || 'grain'; // villages plant what their neighbours plant
    if (p.state === 'forest') {
      const f = st.forest.stands[p.stand];
      st.forest.wood += f.wood;
      st.stats.felled += f.wood;
      f.wood = 0;
      f.cleared = true;
      say(2, 'forest-cleared', `With no open ground left, the village cleared a stand of the ${f.side} forest for a field.`);
    }
    p.state = 'fallow';
    p.since = year;
    p.lastWorked = year;
    p.builtBy = 'village';
    p.builtYear = year;
  };
  let cleared = 0;
  let uphill = 0;
  for (let i = 0; i < B.expandPerYear; i++) {
    const n = built.length + cleared;
    if (hands - n < 1 || seed < (n + 1) * pace.seed) break;
    const ridgeSite = free('ridge');
    const lowSite = free('low');
    // Villages copy what they see: once someone has farmed the ridge, they keep a share of fields there.
    const nRidge = st.plots.filter((p) => p.elev === 'ridge' && (p.state === 'fallow' || p.state === 'damaged')).length;
    const habit = nRidge > 0 && nRidge < (n + 1) * ridgeShare;
    if (st.floodMemory >= B.uphillMemory && ridgeSite) {
      clear(ridgeSite);
      uphill++;
    } else if (habit && ridgeSite && food >= H * B.expandFoodReserve && (i === 0 ? r1 : r3) < pace.chance) {
      clear(ridgeSite);
    } else if (food >= H * B.expandFoodReserve && (i === 0 ? r1 : r3) < pace.chance && (lowSite || ridgeSite)) {
      clear(lowSite || ridgeSite);
    } else break;
    cleared++;
  }
  if (uphill) say(2, 'uphill', `After the floods, households cleared ${plural(uphill, 'new field')} on the ridge.`, { n: uphill });
  else if (cleared) say(1, 'expand', `Households cleared ${plural(cleared, 'new field')}.`, { n: cleared });
  const ridge = st.stores.ridge;
  if (!ridge.built && st.floodMemory >= B.storeMemory && knowers(st) >= B.storeKnowers && r2 < B.storeChance) {
    ridge.built = true;
    ridge.builtBy = 'village';
    ridge.builtYear = year;
    say(3, 'store', 'Seed-saving households built a seed store on the ridge.');
  }
}

function collapseCause(st, year, knew) {
  if (!st.everPlanted) return 'No field was ever planted, and the opening stores ran out.';
  const flood = st.river.lastFlood;
  const e = st.sky.lastEruption;
  if (e && year - e.year <= 4) return `Ash from the eruption of year ${e.year} smothered the harvests.`;
  const t = st.sky.lastTornado;
  if (t && year - t.year <= 2) return `The village never recovered from the tornado of year ${t.year}.`;
  if (st.year0.planted === 0) {
    if (st.seedLostYear !== null && year - st.seedLostYear <= 3)
      return st.stores.ridge.built
        ? `The flood of year ${st.seedLostYear} took the lowland seed, and the ridge reserve was too small to replant with.`
        : `The flood of year ${st.seedLostYear} took the seed, and nothing was stored above the water to replant with.`;
    if (st.knowersGone !== null) return `Seed ran out: no household had known how to save it since year ${st.knowersGone}.`;
    if (knew === 0) return 'Seed ran out: no household knew how to save it.';
    return 'The seed ran out and the fields went unplanted.';
  }
  if (flood && flood.year === year && flood.level >= 2) return 'The flood took the harvest and the stores, and hunger did the rest.';
  if (st.river.drought) return 'Drought shrank the harvest below what the households needed.';
  if (flood && year - flood.year <= 3) return `The fields never recovered from the flood of year ${flood.year}.`;
  return 'The harvests could not feed the households that remained.';
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// ---------------------------------------------------------------------------------------------
// Player interventions. Each returns { ok, text } and records itself in st.actions.
// The game controller decides when they are allowed and what they cost.
function record(st, type, by, detail) {
  st.actions.push({ year: yearOf(st), type, by, ...detail });
}

// Work parties eat. Every piece of work costs food from the stores; there is no other limit.
export function canAfford(st, kind, B = BALANCE) {
  return st.stores.low.food + st.stores.ridge.food >= B.workCost[kind];
}
function pay(st, kind, B = BALANCE) {
  let c = B.workCost[kind];
  if (!canAfford(st, kind, B)) return false;
  const a = Math.min(c, st.stores.low.food);
  st.stores.low.food -= a;
  st.stores.ridge.food -= c - a;
  return true;
}
const HUNGRY = { ok: false, text: 'There is not enough food in store to feed the work.' };

export function canBuildPlot(st, id) {
  const p = st.plots[id];
  return p.state === 'wild' || p.state === 'overgrown';
}
export function buildPlot(st, id, by, B = BALANCE) {
  if (!canBuildPlot(st, id)) return { ok: false, text: 'Nothing to clear here.' };
  if (st.plots[id].far && !st.bridge.built) return { ok: false, text: 'There is no way across the river.' };
  if (!pay(st, 'build', B)) return HUNGRY;
  const p = st.plots[id];
  const year = yearOf(st);
  Object.assign(p, { state: 'fallow', since: year, lastWorked: year, builtBy: by, builtYear: year });
  record(st, 'build-plot', by, { plot: id, elev: p.elev });
  return { ok: true, text: `${by} cleared a ${p.elev === 'low' ? 'floodplain' : 'ridge'} field.` };
}
export function repairPlot(st, id, by, B = BALANCE) {
  const p = st.plots[id];
  if (p.state !== 'damaged') return { ok: false, text: 'This field is not damaged.' };
  if (!pay(st, 'repair', B)) return HUNGRY;
  const year = yearOf(st);
  Object.assign(p, { state: 'fallow', since: year, lastWorked: year });
  record(st, 'repair-plot', by, { plot: id });
  return { ok: true, text: `${by} dug the silt out of the field.` };
}
export function buildRidgeStore(st, by, B = BALANCE) {
  const s = st.stores.ridge;
  if (s.built) return { ok: false, text: 'The ridge store already stands.' };
  if (!pay(st, 'store', B)) return HUNGRY;
  Object.assign(s, { built: true, builtBy: by, builtYear: yearOf(st) });
  record(st, 'build-store', by, {});
  return { ok: true, text: `${by} built a seed store on the ridge.` };
}
export function carryAmount(st, B = BALANCE) {
  return st.stores.ridge.built ? Math.min(st.stores.low.seed, Math.max(1, Math.ceil(st.stores.low.seed * B.carryShare))) : 0;
}
export function carrySeedUphill(st, by, B = BALANCE) {
  const n = carryAmount(st, B);
  if (!st.stores.ridge.built) return { ok: false, text: 'There is no store on the ridge yet.' };
  if (n < 0.5) return { ok: false, text: 'The granary has no seed to carry.' };
  if (!pay(st, 'carry', B)) return HUNGRY;
  st.stores.low.seed -= n;
  st.stores.ridge.seed += n;
  record(st, 'carry-seed', by, { amount: n });
  return { ok: true, text: `${by} carried ${Math.round(n)} seed up to the ridge store.` };
}
// The god knows every base idea. Working through a villager, he shows it to whoever is watching:
// everyone old enough to learn in that villager's house and in the houses of the onlookers.
export function demonstrate(st, vesselHid, witnessHids, by, practice = 'seed', B = BALANCE) {
  const pr = IDEA[practice];
  if (!pr || !pr.base) return { ok: false, text: 'That cannot be shown; it has to be worked out by someone who holds both ideas it grows from.' };
  const year = yearOf(st);
  const houses = new Set([vesselHid, ...witnessHids]);
  const pupils = st.people.filter((p) => houses.has(p.hid) && !p.ideas[practice] && year - p.born >= B.people.learnFrom);
  if (!pupils.length) return { ok: false, text: 'Everybody here already knows this.' };
  if (!pay(st, 'teach', B)) return HUNGRY;
  for (const p of pupils) give(p, practice, { root: 'demo', year, by });
  refreshHouseholds(st, year, B);
  const learned = st.households.filter((h) => houses.has(h.id)).map((h) => h.name);
  record(st, 'demonstrate', by, { practice, learned, people: pupils.length });
  const whose = learned.length > 1 ? `the houses of ${learned.slice(0, -1).join(', ')} and ${learned[learned.length - 1]}` : `${learned[0]}'s house`;
  return { ok: true, text: `${pupils.length} ${pupils.length === 1 ? 'person' : 'people'} in ${whose} learned ${pr.name.toLowerCase()}.`, learned };
}
// Planning for people and houses.
export function betroth(st, aId, bId, by) {
  const a = person(st, aId);
  const b = person(st, bId);
  if (!a || !b || !canBetroth(a, b)) return { ok: false, text: 'Those two cannot be promised to each other.' };
  for (const p of st.people) if (p.betrothed === a.id || p.betrothed === b.id) p.betrothed = null;
  a.betrothed = b.id;
  b.betrothed = a.id;
  record(st, 'betroth', by, { a: a.id, b: b.id });
  return { ok: true, text: `${a.name} and ${b.name} are promised to each other.` };
}
export function setCalling(st, pid, calling, by) {
  const p = person(st, pid);
  if (!p) return { ok: false, text: 'Nobody by that name.' };
  p.calling = calling;
  record(st, 'calling', by, { pid, calling });
  return { ok: true, text: calling ? `${p.name} will be a teacher: they pass on what they know far more readily.` : `${p.name} goes back to ordinary work.` };
}
export function moveHousehold(st, hid, slotId, by, B = BALANCE) {
  const h = st.households.find((x) => x.id === hid);
  const slot = st.houses[slotId];
  if (!h || !slot || slot.state === 'home' || h.house < 0) return { ok: false, text: 'That house site is not free.' };
  if (st.stores.low.food + st.stores.ridge.food < B.people.moveCost) return HUNGRY;
  const a = Math.min(B.people.moveCost, st.stores.low.food);
  st.stores.low.food -= a;
  st.stores.ridge.food -= B.people.moveCost - a;
  const year = yearOf(st);
  Object.assign(st.houses[h.house], { state: 'empty', hid: null, since: year });
  Object.assign(slot, { state: 'home', hid: h.id, since: year });
  h.house = slot.id;
  record(st, 'move-house', by, { hid, slot: slotId });
  return { ok: true, text: `${h.name}'s household moved to ${slot.elev === 'ridge' ? 'the ridge' : 'the riverside'}.` };
}
export function fellStand(st, plotId, by, B = BALANCE) {
  const p = st.plots[plotId];
  const f = p && p.stand !== null ? st.forest.stands[p.stand] : null;
  if (!f || p.state !== 'forest' || f.wood < 0.5) return { ok: false, text: 'There is nothing here to fell.' };
  if (p.far && !st.bridge.built) return { ok: false, text: 'There is no way across the river.' };
  if (st.stores.low.food + st.stores.ridge.food < B.forest.fellCost) return HUNGRY;
  const a = Math.min(B.forest.fellCost, st.stores.low.food);
  st.stores.low.food -= a;
  st.stores.ridge.food -= B.forest.fellCost - a;
  const got = f.wood;
  st.forest.wood += got;
  st.stats.felled += got;
  f.wood = 0;
  record(st, 'fell', by, { stand: f.id, wood: got });
  return { ok: true, text: `${by} felled the stand: ${Math.round(got)} timber. It will grow back only if its neighbours still stand.` };
}
export function clearStand(st, plotId, by, B = BALANCE) {
  const p = st.plots[plotId];
  const f = p && p.stand !== null ? st.forest.stands[p.stand] : null;
  if (!f || p.state !== 'forest') return { ok: false, text: 'There is no forest here to clear.' };
  if (p.far && !st.bridge.built) return { ok: false, text: 'There is no way across the river.' };
  if (st.stores.low.food + st.stores.ridge.food < B.forest.clearCost) return HUNGRY;
  const a = Math.min(B.forest.clearCost, st.stores.low.food);
  st.stores.low.food -= a;
  st.stores.ridge.food -= B.forest.clearCost - a;
  const year = yearOf(st);
  st.forest.wood += f.wood;
  st.stats.felled += f.wood;
  f.wood = 0;
  f.cleared = true;
  Object.assign(p, { state: 'fallow', since: year, lastWorked: year, builtBy: by, builtYear: year });
  record(st, 'clear-forest', by, { stand: f.id, plot: plotId });
  return { ok: true, text: `${by} cleared the stand for a field. No trees will grow here while it is farmed.` };
}
export function planBridge(st, type, by) {
  const br = st.bridge;
  if (type !== null && !BRIDGE[type]) return { ok: false, text: 'No such bridge.' };
  if (br.plan === type) return { ok: false, text: 'That is already the plan.' };
  br.plan = type;
  br.progress = 0;
  br.stalled = false;
  record(st, 'plan-bridge', by, { bridge: type });
  if (type === null) return { ok: true, text: br.built ? 'No bridge is planned. The one that stands will not be kept up.' : 'No bridge is planned.' };
  const k = BRIDGE[type];
  return { ok: true, text: `Planned: a ${k.name.toLowerCase()}. The village will work on it each fed winter: ${k.years} year${k.years > 1 ? 's' : ''}, ${k.food} food a year.` };
}
export { membersOf, person };
// Free decisions: they cost nothing but the thought.
export function setCrop(st, id, crop, by) {
  const p = st.plots[id];
  if (!CROP[crop] || p.crop === crop) return { ok: false, text: 'No change.' };
  p.crop = crop;
  record(st, 'set-crop', by, { plot: id, crop });
  return { ok: true, text: `This field will be sown with ${CROP[crop].name.toLowerCase()}.` };
}
export function setCustom(st, id, option, by) {
  const c = CUSTOMS.find((x) => x.id === id);
  if (!c || !c.options[option] || st.customs[id] === option) return { ok: false, text: 'No change.' };
  st.customs[id] = option;
  record(st, 'set-custom', by, { custom: id, option });
  return { ok: true, text: `${c.name}: "${c.options[option].label}".` };
}
