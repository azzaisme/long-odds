// Every decision the player can leave behind is data in this file: practices that households
// learn and pass on, customs the whole village keeps, and the crop grown on each field.
// The simulation reads these tables; adding a row adds a decision.

// Ideas live in individual people. The six base ideas can be demonstrated by the god. Every
// other idea has two parents (`from`) and can only be worked out by a person who holds both,
// which usually means the child of a marriage between families that each kept one of them.
// `fx` are effects on the simulation, each scaled by the share of households that hold the idea.
export const IDEAS = [
  { id: 'seed', name: 'Seed saving', base: true, does: 'Keeps 1.5 seed from each field instead of 0.3, restores silted fields, and carries spare seed uphill.', fx: {} },
  { id: 'dry', name: 'Drying and smoking food', base: true, does: 'Stored food spoils up to half as fast.', fx: { spoilCut: 0.5 } },
  { id: 'terrace', name: 'Terracing', base: true, does: 'Ridge fields yield up to 30% more.', fx: { ridgeYield: 0.3 } },
  { id: 'marks', name: 'Flood marks', base: true, does: 'Stock is hauled up before a flood: up to 60% less lost from the lowland granary.', fx: { granarySave: 0.6 } },
  { id: 'watch', name: 'Watching the mountain', base: true, does: 'In a killing eruption, up to 60% of those who would have died get out in time.', fx: { eruptionSave: 0.6 } },
  { id: 'stone', name: 'Building in stone', base: true, does: 'Up to 50% fewer houses lost to a tornado; a landslide takes less from the ridge store.', fx: { tornadoSave: 0.5, slideSave: 0.4 } },

  { id: 'jars', name: 'Seed jars', from: ['seed', 'dry'], does: 'Dried seed sealed in clay: stored seed spoils up to 60% slower.', fx: { seedKeep: 0.6 } },
  { id: 'selection', name: 'Seed selection', from: ['seed', 'terrace'], does: 'Sowing only from the best plants: every field yields up to 12% more.', fx: { yieldAll: 0.12 } },
  { id: 'sealed', name: 'Sealed granary', from: ['dry', 'stone'], does: 'A stone granary: less spoilage and up to 30% less lost to floods.', fx: { spoilCut: 0.2, granarySave: 0.3 } },
  { id: 'levee', name: 'Levee', from: ['marks', 'stone'], does: 'A bank along the river: up to 80% of high-water crop losses avoided.', fx: { highWaterSave: 0.8 } },
  { id: 'walls', name: 'Retaining walls', from: ['terrace', 'stone'], does: 'The slope is held: landslides do far less, ridge fields yield a little more.', fx: { slideSave: 0.6, ridgeYield: 0.1 } },
  { id: 'irrigation', name: 'Irrigation channels', from: ['terrace', 'marks'], does: 'Water led to the fields: up to 70% of drought losses avoided.', fx: { droughtSave: 0.7 } },
  { id: 'almanac', name: 'Almanac', from: ['watch', 'marks'], does: 'Years of sky and river written down: floodplain fields yield up to 10% more and warnings come sooner.', fx: { lowYield: 0.1, eruptionSave: 0.2, granarySave: 0.1 } },
  { id: 'refuge', name: 'Refuge on the ridge', from: ['watch', 'stone'], does: 'A strong house to run to: fewer lost to tornadoes and eruptions.', fx: { tornadoSave: 0.3, eruptionSave: 0.2 } },

  { id: 'canals', name: 'Canals', from: ['levee', 'irrigation'], does: 'The river put to work: floodplain fields yield up to 25% more.', fx: { lowYield: 0.25 } },
  { id: 'vault', name: 'Seed vault', from: ['jars', 'sealed'], does: 'Seed kept for generations, and safe from water.', fx: { seedKeep: 0.4, granarySave: 0.2 } },
  { id: 'school', name: 'School', from: ['almanac', 'jars'], does: 'Children are taught what the village knows, not only what their parents know.', fx: { schooling: 1 } },
  { id: 'physic', name: 'Physic garden', from: ['dry', 'watch'], does: 'Herbs hung to dry, and somebody who counts the days: a fever takes up to half as many.', fx: { feverSave: 0.5 } },
  { id: 'guild', name: 'Masons’ guild', from: ['walls', 'levee'], does: 'Built to last: everything yields a little more and storms break less.', fx: { yieldAll: 0.1, tornadoSave: 0.2 } },
];
IDEAS.forEach((idea, i) => (idea.bit = 1 << i));
export const IDEA = Object.fromEntries(IDEAS.map((p) => [p.id, p]));
for (const idea of IDEAS) idea.need = idea.from ? IDEA[idea.from[0]].bit | IDEA[idea.from[1]].bit : 0;
export const DERIVED = IDEAS.filter((i) => i.from);
export const PRACTICES = IDEAS.filter((p) => p.base); // what the god can demonstrate
export const PRACTICE = IDEA;

// Customs: one setting each for the whole village. `base` is what a village does when nobody
// has told it otherwise; over the centuries a custom drifts back toward it one step at a time.
export const CUSTOMS = [
  { id: 'reserve', name: 'Ridge seed reserve', ask: 'How much ridge seed is left untouched in an ordinary spring?', base: 1,
    options: [{ label: 'None', v: 0, t: ['fields planted+', 'seed kept safe-'] }, { label: '4 seed', v: 4, t: ['seed kept safe+'] }, { label: '8 seed', v: 8, t: ['seed kept safe+', 'fields planted-'] }, { label: '12 seed', v: 12, t: ['seed kept safe+', 'fields planted-'] }] },
  { id: 'uphillSeed', name: 'Seed carried uphill', ask: 'How much of the spare seed do seed-savers carry to the ridge store?', base: 2,
    options: [{ label: 'None', v: 0, t: ['flood losses+', 'landslide losses-'] }, { label: 'A third', v: 0.3, t: ['flood losses-', 'landslide losses+'] }, { label: 'Most', v: 0.6, t: ['flood losses-', 'landslide losses+'] }, { label: 'Nearly all', v: 0.9, t: ['flood losses-', 'landslide losses+'] }] },
  { id: 'uphillFood', name: 'Food stored uphill', ask: 'How much of each harvest is stored on the ridge, safe from floods but in the path of landslides?', base: 1,
    options: [{ label: 'None', v: 0, t: ['flood losses+', 'landslide losses-', 'storm losses-'] }, { label: 'A third', v: 0.3, t: ['flood losses-', 'landslide losses+'] }, { label: 'Half', v: 0.5, t: ['flood losses-', 'landslide losses+', 'storm losses+'] }, { label: 'Most', v: 0.7, t: ['flood losses-', 'landslide losses+', 'storm losses+'] }] },
  { id: 'fields', name: 'Where new fields go', ask: 'When the village clears a field on its own, where?', base: 2,
    options: [{ label: 'Floodplain only', v: 0, t: ['harvest+', 'flood losses+', 'drought losses-'] }, { label: 'Mostly floodplain', v: 0.25, t: ['harvest+', 'flood losses+'] }, { label: 'Balanced', v: 0.4, t: ['harvest-', 'flood losses-'] }, { label: 'Mostly ridge', v: 0.7, t: ['harvest-', 'flood losses-', 'drought losses+'] }] },
  { id: 'pace', name: 'Pace of clearing', ask: 'How readily does the village clear new fields?', base: 1,
    options: [{ label: 'Cautious', v: { seed: 2.0, chance: 0.3 }, t: ['seed in store+', 'fields-'] }, { label: 'Steady', v: { seed: 1.4, chance: 0.6 }, t: [] }, { label: 'Eager', v: { seed: 1.0, chance: 0.9 }, t: ['fields+', 'seed in store-', 'forest-'] }] },
  { id: 'settle', name: 'Where newcomers build', ask: 'Where do new households put their houses?', base: 1,
    options: [{ label: 'By the river', v: 'low', t: ['storm losses+'] }, { label: 'Uphill after floods', v: 'memory', t: ['storm losses-'] }, { label: 'On the ridge', v: 'ridge', t: ['storm losses+'] }] },
  { id: 'plant', name: 'Planting order', ask: 'When seed or hands are short, which fields are planted first?', base: 0,
    options: [{ label: 'Floodplain first', v: 'low', t: ['harvest+', 'flood losses+'] }, { label: 'Ridge first', v: 'ridge', t: ['harvest-', 'flood losses-', 'drought losses+'] }] },
  { id: 'hunger', name: 'Seed in a hungry winter', ask: 'When food runs out, is the seed eaten?', base: 0,
    options: [{ label: 'Only if nobody knows better', v: 'default', t: [] }, { label: 'Never touch the seed', v: 'never', t: ['seed in store+', 'people leaving+'] }, { label: 'Eat seed before anyone leaves', v: 'eat', t: ['seed in store-', 'people leaving-'] }] },
  { id: 'woodcut', name: 'Cutting wood', ask: 'How does the village take its firewood and timber?', base: 1,
    options: [{ label: 'Leave the forest alone', v: 'none', t: ['forest+', 'timber-', 'new houses-', 'winter deaths+'] }, { label: 'Thin it: never the last trees of a stand', v: 'thin', t: ['timber+', 'forest-'] }, { label: 'Fell whatever is nearest', v: 'clear', t: ['timber+', 'forest-', 'game-', 'flood risk+', 'landslide risk+'] }] },
  { id: 'hunt', name: 'Hunting', ask: 'How hard is the game in the forests hunted?', base: 2,
    options: [{ label: 'Never', v: 0, t: ['game+', 'food-'] }, { label: 'Lightly', v: 0.08, t: ['game+', 'food-'] }, { label: 'As the pot needs', v: 0.2, t: ['food+', 'game-'] }, { label: 'All that can be caught', v: 0.45, t: ['food+', 'game-'] }] },
  { id: 'clearing', name: 'Forest into fields', ask: 'When the open ground is all taken, does the village clear forest for fields?', base: 1,
    options: [{ label: 'Never', v: 'never', t: ['forest+', 'game+', 'fields-'] }, { label: 'Only in a hungry year', v: 'hungry', t: ['fields+', 'forest-'] }, { label: 'Whenever land runs out', v: 'always', t: ['fields+', 'forest-', 'game-', 'flood risk+', 'landslide risk+'] }] },
  { id: 'sow', name: 'What goes in a field', ask: 'When nobody has said otherwise, what does the village sow?', base: 0, own: true,
    options: [{ label: 'What the neighbours sow', v: 'same', t: [] }, { label: 'Whatever there is least of', v: 'mixed', t: ['blight losses-', 'drought losses-', 'harvest-'] }] },
];
export const CUSTOM = Object.fromEntries(CUSTOMS.map((c) => [c.id, c]));

// Crops: chosen field by field. Multipliers apply to that field's harvest and losses.
export const CROPS = [
  { id: 'grain', name: 'Grain', does: 'The full harvest in a good year.', yield: 1, highWater: 1, drought: 1, t: ['harvest+', 'flood losses+', 'drought losses+'] },
  { id: 'roots', name: 'Roots', does: 'Three-quarters of the harvest, but high water does not spoil it and drought hurts it less.', yield: 0.75, highWater: 0, drought: 0.4, t: ['harvest-', 'flood losses-', 'drought losses-'] },
  { id: 'millet', name: 'Millet', does: 'Slightly less than grain; shrugs off drought, rots twice as readily in high water.', yield: 0.85, highWater: 2, drought: 0, t: ['harvest-', 'drought losses-', 'flood losses+'] },
];
export const CROP = Object.fromEntries(CROPS.map((c) => [c.id, c]));

// Bridges: planned by the god, built by the village over years of fed winters. `washout` is the
// chance each kind is carried away by high water, a flood, and a great flood.
export const BRIDGES = [
  { id: 'rope', name: 'Footbridge', years: 1, food: 2, washout: [0.5, 1, 1], rot: 0.08, does: 'Rope and planks. Up in a year. Any high water may take it, and a real flood will.', t: ['far-bank fields+', 'west forest+', 'newcomers+', 'timber-', 'cut-off risk+'] },
  { id: 'timber', name: 'Timber bridge', years: 6, food: 2, washout: [0.03, 0.5, 1], rot: 0.01, does: 'Trestles driven into the bed. Six years of work. Stands through high water; a flood takes it half the time.', t: ['far-bank fields+', 'west forest+', 'newcomers+', 'timber-', 'food-'] },
  { id: 'stone', name: 'Stone bridge', years: 25, food: 3, washout: [0, 0.04, 0.4], rot: 0, needs: 'stone', does: 'Arches on stone piers. Twenty-five years, and only while somebody knows building in stone. Almost nothing moves it.', t: ['far-bank fields+', 'west forest+', 'newcomers+', 'food-', 'cut-off risk-'] },
];
export const BRIDGE = Object.fromEntries(BRIDGES.map((b) => [b.id, b]));

// What each decision touches, and which way it pushes: "harvest+" reads "harvest up". These are
// shown beside every choice. They carry no numbers and no verdict; the weighing is the player's.
const FX_TOUCH = {
  spoilCut: 'food spoilage-', ridgeYield: 'ridge harvest+', granarySave: 'flood losses-', eruptionSave: 'eruption deaths-',
  tornadoSave: 'storm losses-', slideSave: 'landslide losses-', seedKeep: 'seed spoilage-', yieldAll: 'harvest+',
  highWaterSave: 'flood losses-', droughtSave: 'drought losses-', feverSave: 'fever deaths-', lowYield: 'floodplain harvest+', schooling: 'ideas kept+',
};
for (const idea of IDEAS) idea.t = idea.id === 'seed' ? ['seed in store+', 'fields restored+', 'seed kept safe+'] : [...new Set(Object.keys(idea.fx).map((k) => FX_TOUCH[k]))];
// Work done on the ground.
export const WORK_TOUCH = {
  'field-low': ['harvest+', 'flood losses+', 'seed needed+'],
  'field-ridge': ['harvest+', 'drought losses+', 'seed needed+'],
  'field-far': ['harvest+', 'flood losses+', 'cut-off risk+'],
  store: ['seed kept safe+', 'flood losses-', 'landslide losses+'],
  carry: ['seed kept safe+', 'landslide losses+'],
  fell: ['timber+', 'forest-', 'game-'],
  'clear-west': ['fields+', 'timber+', 'forest-', 'game-', 'flood risk+'],
  'clear-east': ['fields+', 'timber+', 'forest-', 'game-', 'landslide risk+'],
  move: { ridge: ['flood losses-', 'storm losses'], low: ['storm losses'] },
};

export const defaultCustoms = () => Object.fromEntries(CUSTOMS.map((c) => [c.id, c.base]));
export const customValue = (st, id) => CUSTOM[id].options[st.customs[id]].v;
export const holds = (h, id) => !!h.ideas[id];
export const holders = (st, id) => st.households.reduce((n, h) => n + (h.ideas[id] ? 1 : 0), 0);
export const share = (st, id) => (st.households.length ? holders(st, id) / st.households.length : 0);
// Total effect of every idea that touches `key`, capped at `cap`. A household's `mask` has one bit
// for each idea it holds.
const TOUCHING = {};
for (const idea of IDEAS) for (const key in idea.fx) (TOUCHING[key] ||= []).push([idea.bit, idea.fx[key]]);
export function mod(st, key, cap = 0.95) {
  const H = st.households.length;
  if (!H) return 0;
  let v = 0;
  for (const [bit, f] of TOUCHING[key] || []) {
    let n = 0;
    for (const h of st.households) if (h.mask & bit) n++;
    v += (f * n) / H;
  }
  if (st.idol) v += IDOL[st.idol.shape].fx[key] || 0;
  return Math.min(cap, v);
}
// Ideas that only this pairing brings within reach: each needs something from both sides.
export function possibleIdeas(a, b) {
  const have = { ...a.ideas, ...b.ideas };
  const alone = (p, i) => p.ideas[i.from[0]] && p.ideas[i.from[1]];
  return IDEAS.filter((i) => i.from && !a.ideas[i.id] && !b.ideas[i.id] && have[i.from[0]] && have[i.from[1]] && !alone(a, i) && !alone(b, i));
}

// Number of distinct settings a player can choose between, for the record.
export function decisionCount(households, fields) {
  return {
    ideas: IDEAS.length,
    practices: PRACTICES.length * households,
    customs: CUSTOMS.reduce((n, c) => n + c.options.length, 0),
    crops: CROPS.length * fields,
  };
}

// ---------------------------------------------------------------------------------------------
// The bet. The mountain prices three jumps from the valley as it finds it. The god may back one of
// them with belief. `claim` is the god's side of it and `says` is the mountain's; {n}, {name} and
// so on are filled in when the bet is made. What each one tests is in bets.js.
export const BETS = [
  { id: 'alive', claim: 'Anyone at all', says: {
    10: ['Ten winters. They have {roofs}.', 'Ten years is a long time for people who leave the granary open.', 'I give them until the second bad harvest.', 'They will be gone before the paint dries. They do not have paint.', 'Somebody will eat the seed in March. That is usually how it goes.'],
    100: ['There will not be a soul.', 'A hundred years. None of these people can swim.', 'I will be here. That makes one of us.', 'Grass. I can nearly see it from here.', 'Their grandchildren will be somebody else’s neighbours, in some other valley.'],
    1000: ['I will have forgotten there was a valley.', 'The river will have moved twice by then. They will have moved once.', 'A thousand years is an afternoon. They do not do well in afternoons.', 'It will be gravel by then. I am looking forward to the gravel.'] } },
  { id: 'homes', claim: '{n} households', says: ['They will never fill {n} houses.', '{n} chimneys. I would have to see the smoke.', 'They cannot agree where to put the next door.'] },
  { id: 'people', claim: '{n} people', says: ['{n} of them? They cannot stand each other.', '{n} mouths. Have you looked in the granary?', 'I have counted this lot before. It goes down.'] },
  { id: 'stage', claim: 'A {stage}, or better', says: ['A {stage}. From this lot.', 'Somebody would have to be in charge, and they will all say no.', 'They would need a second well, and a second idea.'] },
  { id: 'food', claim: '{n} food in store', says: ['The granary will be mice, wall to wall.', 'They will have a feast. They always have a feast.', 'Food in a box, with hungry people living next to it.'] },
  { id: 'seed', claim: '{n} seed in the ridge store', says: ['They will eat it. Seed is made of food.', 'Somebody has to carry that up a hill. Every autumn. On purpose.'] },
  { id: 'idea', claim: 'Somebody who still knows {idea}', says: ['Gone by the second funeral.', 'The old ones take it with them. They think it is theirs.', 'Ask one of the children what {idea} is. Go on.'] },
  { id: 'line', claim: 'The line of {name}, unbroken', says: ['{name}’s people. I have seen better prospects in moss.', '{name} will have a son who wants to see the sea.', 'Names go quickly down there. I have stopped learning them.'] },
  { id: 'lines', claim: '{n} family lines, unbroken', says: ['Families end. Give them time and they all end.', 'They will all be cousins first, and then nobody.', '{n} is a lot of weddings.'] },
  { id: 'trees', claim: 'Half the {side} forest, standing', says: ['They will burn the lot and complain of the cold.', 'They look at a forest and see doors.', 'I liked that wood. I have said goodbye to it already.'] },
  { id: 'game', claim: 'Deer in the {side} forest', says: ['They will eat the last one and ask where the deer went.', 'The deer have met them. The deer are leaving.'] },
  { id: 'bridge', claim: 'A bridge you can walk over', says: ['Rivers eat bridges. I have watched.', 'Nobody has asked the river about this.'] },
  { id: 'fields', claim: '{n} fields in use', says: ['Thistles. Nothing but thistles.', 'Somebody has to get up in the morning for that.', '{n} fields. They lose a spade a week.'] },
  { id: 'ridge', claim: '{n} houses up on the ridge', says: ['They like it by the water. So does the water.', 'It is a climb. They do not care for a climb.'] },
  { id: 'old', claim: 'Somebody aged {n} or more', says: ['Nobody down there gets old.', '{n}. With those knees.', 'Something will have fallen on them by then.'] },
  { id: 'fed', claim: 'Nobody driven out by hunger', says: ['Somebody will leave hungry. Somebody always does.', 'One bad winter and you will hear the carts.'] },
  { id: 'spark', claim: 'An idea nobody has had yet', says: ['They will think of nothing. They have had years.', 'They have had one idea between them, and it was yours.'] },
  { id: 'long', claim: 'Anyone at all, after I am finished', says: ['Everything I have, against everything you have.'] },
];
export const BET = Object.fromEntries(BETS.map((b) => [b.id, b]));

// Omens. Bought with belief during a visit; each waits until its moment comes, fires once by
// itself while the god is away, and is gone. `t` is what it touches, `fired` is what they saw.
export const OMENS = [
  { id: 'river', name: 'The river stops', does: 'The first flood that would top the bank does not.', t: ['flood losses-'], fired: 'The river rose to the top of the bank, stood there a while, and went down again.' },
  { id: 'winter', name: 'The pot stays full', does: 'In the first hungry winter there is enough to eat.', t: ['people leaving-'], fired: 'The stores were empty by midwinter. The pot was not.' },
  { id: 'seed', name: 'A jar in the wall', does: 'The first spring with no seed, somebody finds enough for five fields.', t: ['seed in store+'], fired: 'Behind a loose stone in the granary: a jar, and in it enough seed for five fields.' },
  { id: 'road', name: 'Carts on the road', does: 'When three houses or fewer are left, three families arrive.', t: ['people+'], fired: 'Three families came over the hill with carts. They said a blue light had pointed.' },
  { id: 'rain', name: 'Rain on the third day', does: 'The first drought breaks.', t: ['drought losses-'], fired: 'Nothing for ten weeks. On the third day of asking, it rained.' },
  { id: 'dream', name: 'A dream', does: 'The first idea to die with its last keeper comes back to a child.', t: ['ideas kept+'], fired: '{name}, who is {n}, woke up knowing {idea}.' },
  { id: 'wind', name: 'The wind turns', does: 'The first tornado goes round.', t: ['storm losses-'], fired: 'A tornado came up the valley, thought about it, and went round.' },
  { id: 'fever', name: 'A mark on every door', does: 'The first fever goes past.', t: ['fever deaths-'], fired: 'There was fever all down the valley that year. It stopped at the first door.' },
  { id: 'quiet', name: 'The mountain holds its breath', does: 'The first eruption is only smoke. The mountain will not like this.', t: ['eruption deaths-'], fired: 'The mountain smoked for three years and then stopped, like somebody who has forgotten what they came in for.' },
];
export const OMEN = Object.fromEntries(OMENS.map((o) => [o.id, o]));

// What they think the god looks like. The longer he stays away the worse they remember him, and
// whatever they carve is what they live by. `fx` uses the same keys as ideas, plus `birth`,
// `invent`, `hunt` and `awe` (belief on arrival).
export const IDOLS = [
  { id: 'self', name: 'yourself', sees: 'A fair likeness. They got the light right.', fx: {} },
  { id: 'goat', name: 'a goat', sees: 'Horns, beard, an expression of contempt. They farm the slopes as if you were up there watching.', fx: { ridgeYield: 0.25, lowYield: -0.1 } },
  { id: 'heron', name: 'a heron', sees: 'One leg, long neck. They keep an eye on the water, as you would.', fx: { highWaterSave: 0.4, granarySave: 0.2, droughtSave: -0.2 } },
  { id: 'jar', name: 'a jar', sees: 'You showed them how to keep seed. Somebody remembered the packaging.', fx: { seedKeep: 0.5, spoilCut: 0.15 } },
  { id: 'owl', name: 'an owl', sees: 'Everybody here asks why. It holds up the ploughing.', fx: { invent: 1, yieldAll: -0.05 } },
  { id: 'sheaf', name: 'a sheaf of grain', sees: 'They bow to it, and then they eat it.', fx: { yieldAll: 0.1, seedKeep: -0.4 } },
  { id: 'fish', name: 'a fish', sees: 'Somebody once saw you standing near the river.', fx: { lowYield: 0.15, ridgeYield: -0.15 } },
  { id: 'gran', name: 'somebody’s grandmother', sees: 'Shawl, stick, opinions. There are children everywhere.', fx: { birth: 0.3, spoilCut: -0.1 } },
  { id: 'bear', name: 'a bear', sees: 'You were taller each time they told it. They hunt as if it were expected.', fx: { hunt: 0.6 } },
  { id: 'mountain', name: 'the mountain', sees: 'They have been praying in the wrong direction.', fx: { eruptionSave: 0.5, awe: -0.5 } },
  { id: 'heads', name: 'a man with two heads', sees: 'Two families disagreed about your face. This was the compromise.', fx: { awe: 0.25 } },
  { id: 'prophet', name: '{name}', sees: 'Your robe, {name}’s nose.', fx: { awe: 0.5, invent: -0.5 } },
];
export const IDOL = Object.fromEntries(IDOLS.map((i) => [i.id, i]));
Object.assign(FX_TOUCH, { birth: 'births+', invent: 'new ideas+', hunt: 'food from hunting+', awe: 'belief on your return+' });
const flip = (tag) => (tag.endsWith('+') ? tag.slice(0, -1) + '-' : tag.slice(0, -1) + '+');
for (const i of IDOLS) i.t = [...new Set(Object.entries(i.fx).map(([k, v]) => (v > 0 ? FX_TOUCH[k] : flip(FX_TOUCH[k]))))];

// What they carve under the statue: the god's last visit, as they understood it.
export const CARVED = {
  'build-plot': ['HE POINTED AT THE GROUND. SO WE DUG.', 'HE LIKES IT WHEN WE DIG.'],
  'repair-plot': ['HE CLEANS UP AFTER THE RIVER.'],
  'build-store': ['HE HID SOMETHING ON THE HILL.', 'THERE IS A ROOM UP THERE. DO NOT ASK.'],
  'carry-seed': ['HE CARRIED A BAG UPHILL. WE DO IT EVERY SPRING. THE BAG IS EMPTY.'],
  seed: ['THE LAST ONE IS NOT FOR EATING.', 'HE COUNTS THEM.'],
  dry: ['HANG IT UP.', 'SMOKE EVERYTHING.'],
  terrace: ['HE WANTS THE HILL TO HAVE STAIRS.'],
  marks: ['SCRATCH THE POST. NOBODY KNOWS WHY.'],
  watch: ['DO NOT TURN YOUR BACK ON IT.'],
  stone: ['ROCKS, BUT TIDY.'],
  betroth: ['HE DECIDES WHO.'],
  calling: ['HE CHOSE ONE OF US TO DO THE TALKING.'],
  'move-house': ['HE SAID MOVE. WE MOVED.'],
  fell: ['THE TREES HAD OFFENDED HIM.'],
  'clear-forest': ['THERE WAS A WOOD HERE. HE HAD OTHER IDEAS.'],
  'plan-bridge': ['HE WILL NOT GET HIS FEET WET.'],
  'set-crop': ['HE HAS OPINIONS ABOUT ROOTS.'],
  'set-custom': ['HE CHANGED A RULE. WE FORGET WHICH.'],
  omen: ['HE SAID WAIT.', 'SOMETHING WILL HAPPEN. ACT SURPRISED.'],
  bet: ['HE TALKS TO THE MOUNTAIN. IT ANSWERS.'],
  ask: ['WE ASKED. HE SAID SOMETHING.'],
  none: ['HE CAME. HE LOOKED. HE LEFT.', 'HE STOOD HERE FOR SOME TIME.'],
};

// Things people ask for. `who` speaks, the options are the god's answers. When each comes up and
// what the answers do is in asks.js; everything here is words and what the answer touches.
export const ASKS = [
  { id: 'wander', title: '{name} wants to go', ask: 'There is a road past the hills. I want to know where it stops.',
    options: [{ label: 'Go and see', t: ['people-', 'somebody may come back+'] }, { label: 'You are needed here', t: ['ideas kept+'] }] },
  { id: 'last', title: '{name}, the last who knows {idea}', ask: 'I am the last who knows {idea}. The young ones nod, and then they go fishing.',
    options: [{ label: 'Make them sit down', belief: 'teach', t: ['ideas kept+'] }, { label: 'Some things are finished', t: ['ideas kept-'] }] },
  { id: 'jar', title: '{name} at the seed jar', ask: 'There is seed in the jar, and my children are thin.',
    options: [{ label: 'Open it', t: ['food+', 'seed in store-'] }, { label: 'Never the seed', t: ['seed in store+', 'people leaving+'] }] },
  { id: 'feast', title: '{name} and the full granary', ask: 'The store is full. Nobody here has ever been drunk, and we would like to look into it.',
    options: [{ label: 'Look into it', t: ['belief+', 'births+', 'food-'] }, { label: 'Keep it for a bad year', t: ['food+'] }] },
  { id: 'suitors', title: '{name} has two offers', ask: '{a} knows {idea}. {b} knows nothing and makes me laugh. Which?',
    options: [{ label: 'Marry {a}', t: ['ideas kept+'] }, { label: 'Marry {b}', t: ['births+', 'belief+'] }] },
  { id: 'prophet', title: '{name} speaks for you', ask: 'When you are away I tell them what you meant. Somebody has to.',
    options: [{ label: 'Carry on', t: ['customs kept+', 'new ideas-'] }, { label: 'I speak for myself', t: ['belief+'] }] },
  { id: 'kitchen', title: '{name}’s wet floor', ask: 'The river came into the kitchen and ate the dinner.',
    options: [{ label: 'Move up the hill', t: ['flood losses-', 'storm losses+'] }, { label: 'That is good soil. Stay', t: ['fields+', 'flood losses+'] }] },
  { id: 'strangers', title: 'Strangers, says {name}', ask: 'There are five people on the far bank with a cart and nothing in it.',
    options: [{ label: 'Bring them over', t: ['people+', 'food-'] }, { label: 'The store will not stretch', t: ['food+'] }] },
  { id: 'crowded', title: '{n} under {name}’s roof', ask: 'There are {n} of us in one room, and my uncle sings.',
    options: [{ label: 'Build another house', t: ['people+', 'timber-'] }, { label: 'Let him sing', t: ['belief+'] }] },
  { id: 'dreamer', title: '{name}’s daughter', ask: '{a} stacks stones all day and will not say why. She is {n}.',
    options: [{ label: 'Leave her to it', t: ['new ideas+'] }, { label: 'Give her a hoe', t: ['food+'] }] },
  { id: 'thief', title: '{name}, caught', ask: 'I took seed in the winter. The boy was ill. He is better now.',
    options: [{ label: 'Let it go', t: ['people leaving-', 'seed in store-'] }, { label: 'Send them away', t: ['seed in store+', 'people-'] }] },
  { id: 'grandmother', title: '{name}’s grandmother met you', ask: 'She said you showed her something, a long time ago. What was it?',
    options: [{ label: '{a}', t: [] }, { label: '{b}', t: [] }, { label: '{c}', t: [] }] },
  { id: 'deer', title: '{name}, back from the wood', ask: 'Two days out, and one thin deer. There used to be more.',
    options: [{ label: 'Let them be a while', t: ['game+', 'food-'] }, { label: 'Bring me the thin one', t: ['food+', 'game-'] }] },
  { id: 'bargain', mountain: true, title: 'A private offer', ask: 'I can lean on the river. Forty years, no floods. I would want one family for it. {name}’s would do. They would not come back.',
    options: [{ label: 'Take them', t: ['flood losses-', 'people-'] }, { label: 'No', t: ['belief+'] }] },
];
export const ASK = Object.fromEntries(ASKS.map((a) => [a.id, a]));

// Valleys. Each bends a few of the numbers; anything not named is as in the first valley.
export const LANDS = [
  { id: 'low', name: 'The Low Valley', line: 'Six families, one river, no excuses.', mods: {} },
  { id: 'wide', name: 'Wide Water', line: 'The best soil there is. Some years you can see it.', mods: { flood: 1.5, low: 1.25 }, open: 'Keep a valley alive for 100 years' },
  { id: 'dry', name: 'Thirst', line: 'It rains when it remembers.', mods: { drought: 4.5, parch: 3.5, flood: 0.4, regrow: 0.8, low: 0.92, ridge: 0.92 }, open: 'Win 4 bets running' },
  { id: 'cold', name: 'Short Summers', line: 'The wood runs out before the winter does.', mods: { fuel: 2.2, low: 0.92, ridge: 0.9, spoil: 0.7 }, open: 'Grow a village' },
  { id: 'two', name: 'Two Houses', line: 'Two families. Each is sure the other started it.', mods: {}, start: { households: 2, food: 15, seed: 5, knowing: 1 }, open: 'Win a bet at 8 to 1 or longer' },
  { id: 'crowd', name: 'The Crowd', line: 'Fourteen families, all talking, and nobody who can save seed.', mods: {}, start: { households: 14, food: 44, seed: 5, knowing: 0 }, open: 'Lose a valley of 40 people or more' },
  { id: 'wind', name: 'The Long Wind', line: 'Nobody here owns a hat.', mods: { tornado: 9, low: 1.08, ridge: 1.08 }, open: 'Grow a town' },
  { id: 'restless', name: 'Restless Ground', line: 'The mountain sleeps badly here.', mods: { erupt: 7, slide: 2, low: 1.12, ridge: 1.12 }, open: 'Outlive an eruption' },
];
export const LAND = Object.fromEntries(LANDS.map((l) => [l.id, l]));
export const landMod = (st, key) => (st.land && LAND[st.land].mods[key]) || 1;
