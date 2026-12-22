// Omens left behind by the god. Each waits for its moment; the first one it answers to spends it.
import { BALANCE } from './balance.js';
import { OMEN, IDOL } from './decisions.js';

// Is this omen waiting? If so it is spent now, and the caller makes it happen.
export function omen(st, id) {
  const i = st.omens.indexOf(id);
  if (i < 0 || !st.households.length) return false;
  st.omens.splice(i, 1);
  st.omenUses[id] = (st.omenUses[id] || 0) + 1;
  return true;
}
export const omenText = (id, words = {}) => fill(OMEN[id].fired, words);
export const fill = (text, words) => text.replace(/\{(\w+)\}/g, (all, k) => (words[k] === undefined ? all : words[k]));

// What it costs to leave one. An omen they have seen before takes more to impress them.
// Prices are a share of the people, so a town takes more to impress than a hamlet.
export const partOf = (st, share) => Math.max(1, Math.round(st.people.length * share));
export const omenCost = (st, id, B = BALANCE) => partOf(st, B.belief.omens[id] + (st.omenUses[id] || 0) * B.belief.dearer);
export function leaveOmen(st, id, by, B = BALANCE) {
  if (!OMEN[id] || st.omens.includes(id)) return { ok: false, text: 'That one is already waiting.' };
  if (st.omens.length >= B.belief.slots) return { ok: false, text: `Only ${B.belief.slots} can wait at once.` };
  const cost = omenCost(st, id, B);
  if (st.belief < cost) return { ok: false, text: 'They do not believe in you enough for that.' };
  st.belief -= cost;
  st.omens.push(id);
  st.actions.push({ year: Math.floor(st.tick / 4), type: 'omen', by, omen: id, cost });
  return { ok: true, text: `${OMEN[id].name}. It will wait.` };
}
// Taking one back in the same visit returns what was paid.
export function takeOmen(st, id, B = BALANCE) {
  const year = Math.floor(st.tick / 4);
  const i = st.omens.indexOf(id);
  const k = st.actions.findLastIndex((a) => a.type === 'omen' && a.omen === id && a.year === year);
  if (i < 0 || k < 0) return { ok: false, text: 'It has been waiting too long to call back.' };
  st.omens.splice(i, 1);
  st.belief += st.actions[k].cost;
  st.actions.splice(k, 1);
  return { ok: true, text: `${OMEN[id].name}: not this time.` };
}

// How the shape they give the god bends one kind of number (0 when it does not).
export const idolFx = (st, key) => (st.idol && IDOL[st.idol.shape].fx[key]) || 0;
