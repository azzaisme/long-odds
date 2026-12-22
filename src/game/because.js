// After a jump: what happened, tied back to what the god decided (or left alone).
// Reads the simulation and the jump's record; never changes either. Returns [{ cls, html }].
// `j.seen[type]` counts one kind of event: { n, sum, first, last, ev } (sum of e.n; ev = the first).
import { CUSTOM, BRIDGE, CROP, OMEN } from '../sim/decisions.js';

const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);

export function because(st, j) {
  const seen = j.seen || {};
  const acts = st.actions;
  const during = (y) => y !== null && y !== undefined && y >= j.from && y <= j.to;
  const last = (type, test = () => true) => [...acts].reverse().find((a) => a.type === type && test(a));
  // "the custom you set in year 3 (“Most”)" or "the village's own habit (“Most”)"
  const custom = (id) => {
    const label = CUSTOM[id].options[st.customs[id]].label;
    const set = last('set-custom', (a) => a.custom === id);
    const kept = set && set.option === st.customs[id];
    return kept ? `the custom you set in year ${set.year} (“${esc(label)}”)` : set ? `a custom that has slipped since you set it (now “${esc(label)}”)` : `the village’s own habit (“${esc(label)}”), which you left alone`;
  };
  const planned = last('plan-bridge');
  const out = [];
  const bad = (html) => out.push({ cls: 'danger', html });
  const good = (html) => out.push({ cls: 'good', html });
  const note = (html) => out.push({ cls: '', html });

  // Seed and floods.
  if (during(st.seedLostYear)) {
    const store = last('build-store');
    if (!st.stores.ridge.built) bad(`The flood of year ${st.seedLostYear} took the seed in the granary. Nothing was kept above the water: no ridge store was ever built.`);
    else if (CUSTOM.uphillSeed.options[st.customs.uphillSeed].v === 0) bad(`The flood of year ${st.seedLostYear} took the seed in the granary. There was a ridge store, but none was carried up to it: ${custom('uphillSeed')}.`);
    else note(`The flood of year ${st.seedLostYear} took the seed in the granary. What was on the ridge${store ? `, in the store you built in year ${store.year},` : ''} was out of its reach, thanks to ${custom('uphillSeed')}.`);
  }
  // Knowledge.
  if (during(st.knowersGone)) {
    const shown = acts.filter((a) => a.type === 'demonstrate' && a.practice === 'seed');
    bad(shown.length
      ? `Seed saving died out in year ${st.knowersGone}. You showed it ${times(shown.length)}, ${shown.length > 1 ? 'last ' : ''}in year ${shown[shown.length - 1].year}; it did not outlast the people who learned it.`
      : `Seed saving died out in year ${st.knowersGone}. Only one house ever knew it, and you never showed it to another.`);
  }
  // Years without rain, and what was in the ground.
  if (seen.drought && seen.drought.n >= Math.max(2, (j.to - j.from) * 0.12)) {
    const sown = st.plots.filter((p) => ['planted', 'fallow', 'damaged', 'overgrown'].includes(p.state)).reduce((m, p) => ((m[p.crop] = (m[p.crop] || 0) + 1), m), {});
    const [crop, k] = Object.entries(sown).sort((a, b) => b[1] - a[1])[0] || [];
    const n = Object.values(sown).reduce((a, b) => a + b, 0);
    const what = `${plural(seen.drought.n, 'dry year')}, the last of them year ${seen.drought.last}.`;
    if (!crop) note(what);
    else if (CROP[crop].drought >= 1) bad(`${what} ${k === n ? 'Every field was' : `${k} of ${n} fields were`} in ${CROP[crop].name.toLowerCase()}, which takes a drought badly.`);
    else note(`${what} Most of what was sown was ${CROP[crop].name.toLowerCase()}, which ${CROP[crop].drought ? 'half minded' : 'did not mind'}.`);
  }
  // Omens that found their moment.
  for (const id of j.fired || []) {
    const left = last('omen', (a) => a.omen === id);
    good(`${esc(OMEN[id].name)}: the omen you left${left ? ` in year ${left.year}` : ''} was needed.`);
  }
  // Troubles of a bigger place.
  if (seen.blight) bad(`Blight took the ${CROP[seen.blight.ev.crop].name.toLowerCase()} in year ${seen.blight.first}. There was little else in the fields: ${custom('sow')}.`);
  if (seen.feud) {
    const pairs = acts.filter((a) => a.type === 'betroth').length;
    bad(`The families split in year ${seen.feud.first}. ${pairs ? `You promised ${plural(pairs, 'couple')} to each other; it was not enough to make them one family.` : 'You never married one of them into the other.'}`);
  }
  if (seen.raid) bad(`Raiders came for the granary in year ${seen.raid.first}. What was uphill was harder to reach: ${custom('uphillFood')}.`);
  if (seen.fire) bad(`The thatch burned in year ${seen.fire.first}. ${last('demonstrate', (a) => a.practice === 'stone') ? 'You had shown some of them how to build in stone. Some.' : 'Nobody had been shown how to build in stone.'}`);
  if (seen.fever) bad(`Fever in year ${seen.fever.first}${planned && BRIDGE[planned.bridge] && st.bridge.lost + (st.bridge.built ? 1 : 0) ? `, by way of the bridge you planned in year ${planned.year}` : ''}.${st.discovered.physic ? '' : ' Nobody had put drying and watching together and planted a physic garden.'}`);
  if (seen.flight && seen.flight.sum) bad(`${plural(seen.flight.sum, 'household')} left because it was one thing after another. There was food.`);
  // Forest and game.
  if (seen['forest-gone']) {
    const fells = acts.filter((a) => a.type === 'fell' || a.type === 'clear-forest').length;
    bad(`The forest within reach was cut out by year ${seen['forest-gone'].first}, under ${custom('woodcut')}${fells ? `, after you felled or cleared ${plural(fells, 'stand')} yourself` : ''}.`);
  } else if (seen.cold && CUSTOM.woodcut.options[st.customs.woodcut].v === 'none') bad(`${plural(seen.cold.n, 'cold winter')} without enough firewood: ${custom('woodcut')}.`);
  if (seen['game-gone']) bad(`The game was hunted out by year ${seen['game-gone'].first}, under ${custom('hunt')}.`);
  // Bridges.
  if (planned && BRIDGE[planned.bridge]) {
    const name = BRIDGE[planned.bridge].name.toLowerCase();
    if (seen['bridge-lost']) bad(`The ${esc(name)} you planned in year ${planned.year} was carried away in year ${seen['bridge-lost'].last}${seen.stranded ? ', and the far bank was cut off' : ''}.`);
    else if (seen.bridge) good(`The ${esc(name)} you planned in year ${planned.year} was finished in year ${seen.bridge.last}.`);
    else if (seen['bridge-stalled']) note(`Work on the ${esc(name)} you planned in year ${planned.year} stopped for want of food, hands or timber.`);
  }
  // What the village did with the land on its own.
  const cleared = (seen.expand ? seen.expand.n : 0) + (seen.uphill ? seen.uphill.n : 0);
  if (cleared && !st.fate) note(`The village cleared new ground ${times(cleared)} on its own${seen.uphill ? `, ${seen.uphill.n} of them on the ridge` : ''}, following ${custom('fields')}.`);
  if (seen['forest-cleared']) note(`Forest was turned into fields ${times(seen['forest-cleared'].n)}: ${custom('clearing')}.`);
  // The fields the god built by hand.
  const mine = [...new Set(acts.filter((a) => a.type === 'build-plot').map((a) => a.plot))];
  if (mine.length) {
    const worked = mine.filter((id) => st.plots[id].state === 'planted' || st.plots[id].state === 'fallow').length;
    if (mine.length === 1) (worked ? good : bad)(`The field you cleared by hand is ${worked ? 'still worked' : 'no longer worked'}.`);
    else (worked ? good : bad)(`Of the ${mine.length} fields you cleared by hand, ${worked ? `${worked} ${worked === 1 ? 'is' : 'are'} still worked` : 'none is still worked'}.`);
  }
  // Customs slipping back.
  if (seen['custom-drift']) note(`${plural(seen['custom-drift'].n, 'custom')} slipped back toward old habits while you were away.`);
  return out.slice(0, 8);
}
