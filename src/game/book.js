// What this browser remembers between runs: how long each valley has lasted, what has been seen and
// done, which valleys are open, and the run that was going on when the page was closed.
import { IDOLS, LANDS } from '../sim/decisions.js';
import { purse } from '../sim/bets.js';

const BOOK = 'long-odds-book';
const RUN = 'long-odds-run';
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const remove = (k) => { try { localStorage.removeItem(k); } catch { /* private window */ } };

// Things that have happened. `is` reads the valley as he comes back to it; `open` names the valleys
// it opens. `c` holds { st, alive, year, jump, settled }.
export const DEEDS = [
  { id: 'century', name: 'A hundred years', line: 'They got to a hundred. Nobody down there noticed.', is: (c) => c.years >= 100, open: ['wide'] },
  { id: 'village', name: 'A village', line: 'Enough houses for gossip.', is: (c) => c.st.stats.peakStage >= 1, open: ['cold'] },
  { id: 'eight', name: '8 to 1', line: 'You won a bet you should not have made.', is: (c) => won(c) && c.settled.bet.pays >= 8, open: ['two'] },
  { id: 'crowd', name: 'Forty at once', line: 'It takes some doing to lose that many people.', is: (c) => !c.alive && c.jump && c.jump.before.people >= 40, open: ['crowd'] },
  { id: 'town', name: 'A town', line: 'There is a street, and an argument about its name.', is: (c) => c.st.stats.peakStage >= 2, open: ['wind'] },
  { id: 'eruption', name: 'Outlived an eruption', line: 'It was not aiming.', is: (c) => c.alive && c.st.sky.lastEruption, open: ['restless'] },
  { id: 'stone', name: 'A bridge that stayed', line: 'Twenty-five years of carrying rocks into a river, on purpose.', is: (c) => c.st.bridge.built === 'stone' },
  { id: 'half', name: 'Half of everything', line: 'Ten ideas alive in one valley.', is: (c) => c.alive && known(c.st) >= 10 },
  { id: 'all-in', name: 'Everything, and won', line: 'All they had, on one stone.', is: (c) => won(c) && c.settled.bet.all },
  { id: 'streak', name: 'Four running', line: 'It has started looking at your hands.', is: (c) => c.st.bets.streak >= 4, open: ['dry'] },
  { id: 'long-shot', name: '25 to 1', line: 'It paid. It is still talking about it.', is: (c) => won(c) && c.settled.bet.pays >= 25 },
  { id: 'back', name: 'Somebody came back', line: 'They had been past the hills. They would not say.', is: (c) => c.jump && c.jump.seen.thread && c.jump.seen.thread.ev.good },
  { id: 'bargain', name: 'A private arrangement', line: 'One family, forty dry years.', is: (c) => c.st.actions.some((a) => a.ask === 'bargain' && a.option === 0) },
  { id: 'bank', name: 'Nothing left to lose', line: 'It turned the purse upside down. There was a beetle in it.', is: (c) => won(c) && c.settled.bet.id !== 'long' && purse(c.st) === 0 },
  { id: 'city', name: 'A city', line: 'People who have never met, all in one place.', is: (c) => c.st.stats.peakStage >= 3 },
  { id: 'millennium', name: 'A thousand years', line: 'Nobody you met is anybody they have heard of.', is: (c) => c.years >= 1000 },
  { id: 'hold', name: 'The Hold', line: 'One roof. Everybody. The meetings are terrible.', is: (c) => c.st.stats.peakStage >= 4 },
  { id: 'long', name: 'The mountain sleeps', line: 'It paid in full.', is: (c) => c.st.asleep },
];
const won = (c) => c.settled && c.settled.won;
const known = (st) => new Set(st.people.flatMap((p) => Object.keys(p.ideas))).size;

export class Book {
  constructor() {
    const b = read(BOOK);
    this.d = Object.assign({ v: 1, runs: 0, last: null, best: {}, lands: ['low'], deeds: [], seen: [], statues: [], hints: [], met: false, daily: {}, won: 0, lost: 0 }, b && b.v === 1 ? b : {});
  }
  save() { write(BOOK, this.d); }
  has(list, id) { return this.d[list].includes(id); }
  // Returns true the first time.
  add(list, id) {
    if (this.d[list].includes(id)) return false;
    this.d[list].push(id);
    this.save();
    return true;
  }
  get longest() { return Object.values(this.d.best).reduce((a, b) => Math.max(a, b), 0); }
  // An omen can be left once the trouble it answers has been met, in this valley or an earlier one.
  met(events) {
    const teach = { drought: 'rain', 'knowledge-lost': 'dream', tornado: 'wind', fever: 'fever', eruption: 'quiet', rumble: 'quiet', age: 'rain' };
    const fresh = [];
    for (const type of events) if (teach[type] && this.add('seen', teach[type])) fresh.push(teach[type]);
    return fresh;
  }
  omenOpen(id) { return ['river', 'winter', 'seed', 'road'].includes(id) || this.has('seen', id); }

  // He is back in the valley, or in what is left of it. Returns what is new: { deeds, lands, statue, record }.
  mark(c, landId, day) {
    const d = this.d;
    const out = { deeds: [], lands: [], statue: null, record: false };
    for (const deed of DEEDS) {
      if (d.deeds.includes(deed.id) || !deed.is(c)) continue;
      d.deeds.push(deed.id);
      out.deeds.push(deed);
      for (const l of deed.open || []) if (!d.lands.includes(l)) d.lands.push(l), out.lands.push(LANDS.find((x) => x.id === l));
    }
    if (c.alive && !d.statues.includes(c.st.idol.shape) && c.year > 0) d.statues.push(c.st.idol.shape), (out.statue = c.st.idol.shape);
    if (c.settled) c.settled.won ? d.won++ : d.lost++;
    if (c.years > (d.best[landId] || 0)) (out.record = c.years > this.longest && this.longest > 0), (d.best[landId] = c.years);
    if (day && c.years > (d.daily[day] || 0)) d.daily = { [day]: c.years };
    this.save();
    return out;
  }
  // A valley is finished with.
  close(years, landId, epitaph) {
    this.d.runs++;
    this.d.last = { years, land: landId, epitaph };
    this.save();
  }
}
export const STATUES = IDOLS.map((i) => i.id);

// The run in progress, kept as plain data. A jump that was under way is played again from its start:
// the same valley and the same dice give the same years.
export const keepRun = (run) => write(RUN, run);
export const loadRun = () => { const r = read(RUN); return r && r.v === 1 && r.sim ? r : null; };
export const dropRun = () => remove(RUN);

// Everybody who opens the game on the same day gets the same valley.
export const today = () => new Date().toISOString().slice(0, 10);
