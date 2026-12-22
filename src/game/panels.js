// The panels that open over the valley: the village, its people, customs, omens, the bridge, help.
// These are methods of Game, kept apart from it for length.
import { BALANCE as B } from '../sim/balance.js';
import * as Sim from '../sim/sim.js';
import { summary, assessRisks } from '../sim/risks.js';
import { IDEAS, IDEA, CUSTOMS, BRIDGES, OMENS, holders, possibleIdeas } from '../sim/decisions.js';
import { canBetroth } from '../sim/people.js';
import { leaveOmen, takeOmen, omenCost } from '../sim/omens.js';
import { courage } from '../sim/troubles.js';
import { S } from './states.js';
import { $, esc, n0, plural, touch, belief } from './dom.js';

const TABS = [['village', 'V', 'Village'], ['people', 'P', 'People'], ['customs', 'C', 'Customs'], ['omens', 'O', 'Omens'], ['bridge', 'B', 'Bridge'], ['help', 'H', 'Help']];
// How an omen not yet available is hinted at: the trouble that would teach it.
const LEARN = { rain: 'after a drought', dream: 'after an idea has died out', wind: 'after a tornado', fever: 'after a fever', quiet: 'after the mountain has smoked' };

export const Panels = {
  // Every panel opens the same way. Returns false if this is no time for one.
  panel(tab) {
    if (this.state !== S.VISIT && this.state !== S.PLANNING) return false;
    if (this.state === S.VISIT) (this.toastT = 0), ($('toast').hidden = true);
    this.setState(S.PLANNING);
    this.tab = tab;
    return true;
  },
  tabs(active) {
    const list = this.tutorial ? [['plan', 'J', 'Step out'], ...TABS.filter(([id]) => ['people', 'customs', 'help'].includes(id))] : TABS;
    return `<div class="tabs">${list.map(([id, k, label]) => `<button data-act="${id}" class="${id === active ? 'on' : ''}"><kbd>${k}</kbd> ${label}</button>`).join('')}<button data-act="close" class="x" title="Close (Esc)">✕</button></div>`;
  },

  // ---- the village -------------------------------------------------------------------------
  conditionHtml() {
    const s = summary(this.sim);
    const cell = (k, v) => `<div><small>${k}</small><b>${v}</b></div>`;
    return `<div class="grid">
      ${cell('Settlement', esc(s.stageName))}${cell('People', s.people)}${cell('Households', s.households)}${cell('Know seed saving', s.knowers)}
      ${cell('Food in store', n0(s.food))}${cell('Seed: granary', n0(s.seedLow))}${cell('Seed: ridge', s.ridgeStore ? n0(s.seedRidge) : 'no store')}
      ${cell('Timber', n0(s.wood))}${cell('Forest west, east', `${Math.round(s.coverWest * 100)}, ${Math.round(s.coverEast * 100)}%`)}${cell('Game', n0(s.game))}${cell('Floodplain fields', s.fieldsLow)}${cell('Ridge fields', s.fieldsRidge)}${s.damaged ? cell('Flood-damaged', s.damaged) : ''}
    </div>
    <ul>${assessRisks(this.sim).map((r) => `<li class="${r.level}">${esc(r.text)}</li>`).join('')}</ul>`;
  },
  openVillage() {
    if (!this.panel('village')) return;
    const st = this.sim;
    const nerve = st.dread / courage(st, B);
    const word = nerve >= 1 ? 'They are packing.' : nerve >= 0.65 ? 'Frightened. One more bad year would do it.' : nerve >= 0.3 ? 'Uneasy.' : 'Steady.';
    this.modal(`${this.tabs('village')}
      <h2>Year ${n0(Sim.yearOf(st))}: how the settlement stands</h2>
      ${this.conditionHtml()}
      <h3>Belief and nerve</h3>
      <p>${belief(st.belief)} of ${st.people.length} people believe in you. ${esc(word)}</p>
      <p class="note">Belief is what you bet with and what you leave omens with. What you leave behind unspent keeps their nerve up while you are gone: frightened people walk out over the hill, food or no food.</p>`);
  },

  // ---- people --------------------------------------------------------------------------------
  lineNames(lines) {
    return lines.length ? lines.map((l) => this.sim.lines[l].name).join(' · ') : 'no';
  },
  personLine(p) {
    const st = this.sim;
    const age = Sim.yearOf(st) - p.born;
    const ideas = Object.keys(p.ideas).map((id) => IDEA[id].name).join(', ') || 'no ideas yet';
    const sp = p.spouse !== null ? st.people.find((q) => q.id === p.spouse) : null;
    const be = p.betrothed !== null ? st.people.find((q) => q.id === p.betrothed) : null;
    const status = sp ? `married to ${sp.name}` : be ? `promised to ${be.name}` : age < B.people.adultAge ? 'child' : 'unmarried';
    return { age, ideas, status, sp, be };
  },
  openHouse(hid) {
    const st = this.sim;
    const h = this.hh(hid);
    if (!h || !this.panel(null)) return;
    this.sound.click();
    const slot = h.house >= 0 ? st.houses[h.house] : null;
    const rows = st.people.filter((p) => p.hid === hid).sort((a, b) => a.born - b.born).map((p) => {
      const d = this.personLine(p);
      const grown = d.age >= B.people.adultAge;
      const acts = [];
      if (!d.sp && (d.be || this.matches(p).length)) acts.push(`<button data-act="match" data-arg="${p.id}">${d.be ? 'Change match' : 'Find a match'}</button>`);
      if (grown) acts.push(`<button data-act="calling" data-arg="${p.id}">${p.calling === 'teacher' ? 'Teacher ✓' : 'Make teacher'}</button>`);
      return `<tr><td><b>${esc(p.name)}</b><small>${d.age}, ${p.sex === 'f' ? 'woman' : 'man'}${grown ? '' : ' (child)'} · ${esc(this.lineNames(p.lines))}</small></td><td>${esc(d.ideas)}<small>${esc(d.status)}${p.calling ? ` · ${esc(p.calling)}` : ''}</small></td><td>${acts.join('')}</td></tr>`;
    });
    const free = (elev) => st.houses.find((x) => x.elev === elev && x.state !== 'home');
    const other = slot ? (slot.elev === 'low' ? 'ridge' : 'low') : null;
    const move = other && free(other) ? `<button data-act="move" data-arg="${hid}:${free(other).id}" ${st.stores.low.food + st.stores.ridge.food >= B.people.moveCost ? '' : 'disabled'}>Move this household to ${other === 'ridge' ? 'the ridge' : 'the riverside'} · costs ${B.people.moveCost} food</button>` : '';
    this.modal(`
      <h2>${esc(h.name)}'s household</h2>
      <p class="note">${slot ? (slot.elev === 'ridge' ? 'A house on the ridge' : 'A house by the river, below the flood line') : 'Living in shared quarters'} · family line${h.lines.length > 1 ? 's' : ''}: ${esc(this.lineNames(h.lines))}. Children pick up whatever the grown people of their own house know. A marriage joins two lines, and a child who holds two ideas may work out a third.</p>
      <table class="people">${rows.join('')}</table>
      <div class="row">${move}<button data-act="people">The whole village <kbd>P</kbd></button><button data-act="close">Done <kbd>Esc</kbd></button></div>`);
  },
  matches(a) { return this.sim.people.filter((b) => canBetroth(a, b) && Math.abs(a.born - b.born) <= 15); },
  openMatch(pid) {
    const st = this.sim;
    const a = st.people.find((p) => p.id === pid);
    if (this.state !== S.PLANNING || !a) return;
    const year = Sim.yearOf(st);
    const options = this.matches(a).map((b) => ({ b, could: possibleIdeas(a, b), fresh: b.lines.filter((l) => !a.lines.includes(l)).length }));
    options.sort((x, y) => y.could.length - x.could.length || y.fresh - x.fresh || Math.abs(a.born - x.b.born) - Math.abs(a.born - y.b.born));
    const rows = options.slice(0, 14).map(({ b, could }) => {
      const d = this.personLine(b);
      return `<tr><td><b>${esc(b.name)}</b><small>${d.age} · ${esc(this.hh(b.hid).name)}'s house · ${esc(this.lineNames(b.lines))}</small></td><td>${esc(d.ideas)}<small>${could.length ? `their children could work out: <i>${esc(could.map((i) => i.name).join(', '))}</i>` : 'no new idea in reach from this pairing'}${d.be ? ` · already promised to ${esc(d.be.name)}` : ''}</small></td><td><button class="${could.length ? 'primary' : ''}" data-act="promise" data-arg="${a.id}:${b.id}">Promise</button></td></tr>`;
    });
    const mine = this.personLine(a);
    this.tab = null;
    this.modal(`
      <h2>A match for ${esc(a.name)}</h2>
      <p class="note">${esc(a.name)}, ${year - a.born}, of the ${esc(this.lineNames(a.lines))} line${a.lines.length > 1 ? 's' : ''}, knows: ${esc(mine.ideas)}. A promise costs nothing and is kept when both are of age (${B.people.marryFrom}) and still free. Matches with the most new ideas in reach come first.</p>
      ${rows.length ? `<table class="people">${rows.join('')}</table>` : '<p>There is nobody free, unrelated and near enough in age in any other house.</p>'}
      <div class="row"><button data-act="house" data-arg="${a.hid}">Back</button></div>`);
  },
  promise(arg) {
    if (this.state !== S.PLANNING) return;
    const [a, b] = arg.split(':').map(Number);
    const r = Sim.betroth(this.sim, a, b, 'you');
    this.toast(r.text, !r.ok);
    if (r.ok) (this.sound.good(), this.remark('did-wed'));
    this.openHouse(this.sim.people.find((p) => p.id === a).hid);
  },
  calling(arg) {
    const p = this.sim.people.find((q) => q.id === Number(arg));
    if (this.state !== S.PLANNING || !p) return;
    const r = Sim.setCalling(this.sim, p.id, p.calling === 'teacher' ? null : 'teacher', 'you');
    this.toast(r.text);
    if (p.calling === 'teacher') this.remark('did-teacher');
    this.openHouse(p.hid);
  },
  moveHouse(arg) {
    if (this.state !== S.PLANNING) return;
    const [hid, slot] = arg.split(':').map(Number);
    const r = Sim.moveHousehold(this.sim, hid, slot, 'you');
    this.toast(r.text, !r.ok);
    if (r.ok) {
      this.sound.build();
      this.view.sync(this.sim);
      this.view.syncActors(this.sim, true);
    }
    this.openHouse(hid);
  },
  openPeople() {
    if (!this.panel('people')) return;
    const st = this.sim;
    const year = Sim.yearOf(st);
    const grown = st.people.filter((p) => year - p.born >= B.people.adultAge);
    const lines = st.lines.map((l) => ({ l, n: st.people.filter((p) => p.lines.includes(l.id)).length })).filter((x) => x.n > 0);
    const ideaRow = (i) => {
      const n = st.people.filter((p) => p.ideas[i.id]).length;
      const hn = holders(st, i.id);
      const d = st.discovered[i.id];
      if (n) return `<li class="good"><b>${esc(i.name)}</b> · ${n} people in ${plural(hn, 'house')}${d ? ` · worked out by ${esc(d.by)} (${esc(this.lineNames(d.lines))}) in year ${d.year}` : ''}<br><span class="note">${esc(i.does)}</span> ${touch(i.t)}</li>`;
      if (i.base) return `<li class="warn"><b>${esc(i.name)}</b> · nobody keeps it. You can teach it (T).<br><span class="note">${esc(i.does)}</span> ${touch(i.t)}</li>`;
      const both = grown.filter((p) => p.ideas[i.from[0]] && p.ideas[i.from[1]]).length;
      const have = i.from.map((f) => `${IDEA[f].name}${st.people.some((p) => p.ideas[f]) ? '' : ' (unknown)'}`).join(' + ');
      return `<li class="note"><b>${esc(i.name)}</b> · not yet. Grows from ${esc(have)}${both ? `; ${both} ${both === 1 ? 'person holds' : 'people hold'} both` : '; nobody holds both'}.<br><span class="note">${esc(i.does)}</span> ${touch(i.t)}</li>`;
    };
    this.modal(`${this.tabs('people')}
      <h2>The people of the valley</h2>
      <div class="grid"><div><small>People</small><b>${st.people.length}</b></div><div><small>Grown</small><b>${grown.length}</b></div><div><small>Houses</small><b>${st.households.length}</b></div><div><small>Family lines</small><b>${lines.length}</b></div><div><small>Ideas known</small><b>${IDEAS.filter((i) => st.people.some((p) => p.ideas[i.id])).length} of ${IDEAS.length}</b></div></div>
      <h3>Family lines</h3>
      <p>${lines.map(({ l, n }) => `<b>${esc(l.name)}</b> <span class="note">${n}${l.year ? `, arrived year ${l.year}` : ''}</span>`).join(' · ')}</p>
      <h3>Houses</h3>
      <div class="opts">${st.households.map((h) => `<button data-act="house" data-arg="${h.id}">${esc(h.name)} <small>${h.size}</small></button>`).join('')}</div>
      <h3>Ideas</h3>
      <ul>${IDEAS.map(ideaRow).join('')}</ul>`);
  },

  // ---- omens ---------------------------------------------------------------------------------
  openOmens() {
    if (this.tutorial || !this.panel('omens')) return;
    const st = this.sim;
    const free = B.belief.slots - st.omens.length;
    const year = Sim.yearOf(st);
    const row = (o) => {
      const waiting = st.omens.includes(o.id);
      if (!waiting && !this.book.omenOpen(o.id)) return `<div class="omen shut"><b>?</b><span class="note">You will think of this one ${LEARN[o.id]}.</span></div>`;
      const cost = omenCost(st, o.id);
      const fresh = st.actions.some((a) => a.type === 'omen' && a.omen === o.id && a.year === year);
      const used = st.omenUses[o.id];
      const act = waiting
        ? `<button data-act="take-omen" data-arg="${o.id}" ${fresh ? '' : 'disabled'}>${fresh ? 'Take it back' : 'Waiting'}</button>`
        : `<button class="primary" data-act="leave-omen" data-arg="${o.id}" ${free > 0 && st.belief >= cost ? '' : 'disabled'}>Leave it · ${belief(cost)}</button>`;
      return `<div class="omen ${waiting ? 'on' : ''}"><div><b>${esc(o.name)}</b><span class="note">${esc(o.does)}${used ? ` They have seen it ${used === 1 ? 'once' : `${used} times`}; it takes more to impress them.` : ''}</span>${touch(o.t)}</div>${act}</div>`;
    };
    this.modal(`${this.tabs('omens')}
      <h2>Omens</h2>
      <p class="note">Leave something behind that waits for its moment. Each goes off once, by itself, the first time it is wanted. Three can wait at a time, for as long as it takes.</p>
      <div class="grid"><div><small>They believe</small><b>${belief(st.belief)} of ${st.people.length}</b></div><div><small>Waiting</small><b>${st.omens.length} of ${B.belief.slots}</b></div></div>
      ${OMENS.map(row).join('')}`);
  },
  omenAct(name, id) {
    if (this.state !== S.PLANNING) return;
    const top = $('panel').scrollTop;
    const r = name === 'leave-omen' ? leaveOmen(this.sim, id, 'you') : takeOmen(this.sim, id);
    this.toast(r.text, !r.ok);
    if (r.ok) {
      this.sound[name === 'leave-omen' ? 'omen' : 'click']();
      if (name === 'leave-omen') this.remark(id === 'quiet' ? 'did-quiet' : 'did-omen');
      this.refreshHud();
      this.keep();
    } else this.sound.deny();
    this.openOmens();
    $('panel').scrollTop = top;
  },

  // ---- the bridge ----------------------------------------------------------------------------
  openBridge() {
    if (this.tutorial || !this.panel('bridge')) return;
    const st = this.sim;
    const br = st.bridge;
    const pct = (v) => (v >= 1 ? 'certain' : v <= 0 ? 'never' : `${Math.round(v * 100)}%`);
    this.modal(`${this.tabs('bridge')}
      <h2>Plan a bridge</h2>
      <p class="note">You decide what is to be built; the village builds it, one fed winter at a time, while you are away. Planning costs nothing. A bridge opens two far-bank fields (10% richer soil), brings new families ${B.bridge.newcomers}× as often, and lets the village trade for ${Math.round(B.bridge.trade * 100)}% of what it lacks in a hungry winter. If it goes while a crop stands across the river, that crop is lost. The old bridge stays in use while a bigger one is built.</p>
      ${BRIDGES.map((k) => `<div class="custom"><b>${esc(k.name)}${br.built === k.id ? ' · standing' : ''}${br.plan === k.id && br.built !== k.id ? ` · planned, ${br.progress}/${k.years} years` : ''}</b><span class="note">${esc(k.does)}</span>${touch(k.t)}<div class="note">${plural(k.years, 'year')} · ${k.food} food a year · carried away by high water: ${pct(k.washout[0])}, flood: ${pct(k.washout[1])}, great flood: ${pct(k.washout[2])}${k.rot ? ` · rots ${pct(k.rot)} a year if it is no longer the plan` : ''}${k.needs ? ` · needs someone who knows ${IDEA[k.needs].name.toLowerCase()} (${holders(st, k.needs)} houses do)` : ''}</div><div class="opts"><button data-act="plan-bridge" data-arg="${k.id}" class="${br.plan === k.id ? 'primary' : ''}" ${br.plan === k.id ? 'disabled' : ''}>${br.plan === k.id ? 'This is the plan' : `Plan a ${esc(k.name.toLowerCase())}`}</button></div></div>`).join('')}
      <div class="row"><button data-act="plan-bridge" data-arg="none" ${br.plan ? '' : 'disabled'}>Plan no bridge</button></div>`);
  },
  planBridge(arg) {
    if (this.state !== S.PLANNING) return;
    const r = Sim.planBridge(this.sim, arg === 'none' ? null : arg, 'you');
    this.toast(r.text, !r.ok);
    if (r.ok) {
      this.sound.click();
      if (arg !== 'none') this.remark('did-bridge');
    }
    this.view.sync(this.sim);
    this.keep();
    this.openBridge();
  },

  // ---- customs -------------------------------------------------------------------------------
  openCustoms() {
    if (!this.panel('customs')) return;
    const st = this.sim;
    this.modal(`${this.tabs('customs')}
      <h2>Customs of the village</h2>
      <p class="note">What the whole village does while you are away. Changing a custom costs nothing. Over the centuries each one slips back, a step at a time, toward what villages do unprompted (marked ·). The tags under each choice say what it pushes up ▲ or down ▼, not by how much.</p>
      ${CUSTOMS.filter((c) => !this.tutorial || (c.id !== 'fields' && c.id !== 'plant')).map((c) => `<div class="custom"><b>${esc(c.name)}</b><span class="note">${esc(c.ask)}</span><div class="opts cols">${c.options.map((o, i) => `<div><button data-act="custom" data-arg="${c.id}:${i}" class="${st.customs[c.id] === i ? 'primary' : ''}">${esc(o.label)}${i === c.base ? ' ·' : ''}</button>${touch(o.t)}</div>`).join('')}</div></div>`).join('')}`);
  },
  setCustom(arg) {
    if (this.state !== S.PLANNING) return;
    const [id, i] = arg.split(':');
    const top = $('panel').scrollTop;
    if (Sim.setCustom(this.sim, id, Number(i), 'you').ok) {
      this.sound.click();
      (this.changed = this.changed || new Set()).add(id);
      this.keep();
    }
    this.openCustoms();
    $('panel').scrollTop = top;
  },

  // ---- stepping out, in the tutorial: one century and no bet ---------------------------------
  openPlan() {
    if (!this.panel('plan')) return;
    this.sound.click();
    const year = Sim.yearOf(this.sim);
    const years = B.tutorial.years;
    this.modal(`${this.tabs('plan')}
      <h2>Year ${n0(year)}: how the settlement stands</h2>
      ${this.conditionHtml()}
      <p>In the tutorial you step out for a century. The village lives through every season of it on its own, and you watch for thirty seconds. You cannot act or turn back until it lands.</p>
      <div class="row"><button class="danger" data-act="commit">Step out for ${years} years <kbd>Enter</kbd></button><button data-act="close">Not yet <kbd>Esc</kbd></button></div>`);
  },

  // ---- help ----------------------------------------------------------------------------------
  openHelp() {
    if (!this.panel('help')) return;
    const bet = this.tutorial ? '' : `
      <h3>The bet</h3>
      <p>The mountain looks at the valley once, when you arrive, and names a price for each jump. It does not look again. Whatever you do before you leave is something it has not counted.</p>
      <h3>Belief</h3>
      <p>Everyone who believes in you is one ${belief('')} to bet with, or to spend on omens. They cannot believe more than there are of them. What you leave unspent keeps them brave while you are away.</p>`;
    this.modal(`${this.tabs('help')}
      <h2>Controls</h2>
      <p class="touchonly">Hold ◀ ▶, or hold the valley to either side of you, to walk; keep holding to go faster. ${this.tutorial ? '' : 'Tap the strip above the buttons to be somewhere else. '}A card appears for whatever you are standing at, with its actions on it. Tap a figure in the top row to read what it counts.</p>
      <div class="keys keysonly">
        <span><kbd>A</kbd><kbd>D</kbd> or <kbd>←</kbd><kbd>→</kbd></span><span>Walk; keep holding, or hold <kbd>Shift</kbd>, to go faster. A card appears for whatever you are standing at.</span>
        <span><kbd>E</kbd></span><span>Do the main thing on the card: clear a field, build, carry seed, meet a household, answer somebody</span>
        <span><kbd>2</kbd></span><span>The other thing on the card, such as the crop of a field</span>
        <span><kbd>T</kbd> then <kbd>1</kbd> to <kbd>6</kbd></span><span>Teach an idea to the houses of the three nearest villagers</span>
        ${this.tutorial ? '' : '<span><kbd>N</kbd></span><span>Go to the next person or thing that is waiting for you. The strip above the buttons does the same with a click.</span>'}
        <span><kbd>P</kbd> <kbd>C</kbd>${this.tutorial ? '' : ' <kbd>V</kbd> <kbd>O</kbd> <kbd>B</kbd>'}</span><span>${this.tutorial ? 'People and customs' : 'People, customs, the village, omens, the bridge'}</span>
        <span><kbd>J</kbd></span><span>${this.tutorial ? 'Step out of the world for a century' : 'Talk to the mountain: place a bet, or not, and step out of the world'}</span>
        <span><kbd>Space</kbd></span><span>Hurry the mountain along when it is talking</span>
        <span><kbd>Esc</kbd></span><span>Close a panel</span>
      </div>
      <p class="note">Work is paid for in food from the stores. Matches, callings, customs, crops and bridge plans cost nothing to set.</p>${bet}
      <div class="row"><button data-act="menu">Leave for the title</button><span class="note">${this.tutorial ? '' : 'The valley is kept where you left it.'}</span></div>`);
  },
};
