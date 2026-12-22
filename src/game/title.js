// The title: carry on, begin somewhere, the valley of the day, and the book of what has happened.
import { S } from './states.js';
import { LANDS, LAND, IDOLS } from '../sim/decisions.js';
import { hashSeed } from '../sim/rng.js';
import { yearOf } from '../sim/sim.js';
import { DEEDS, STATUES, loadRun, today } from './book.js';
import { $, esc, n0, plural, cap, stored } from './dom.js';

export class Title {
  constructor(game) { this.g = game; }
  show() {
    const g = this.g;
    const b = g.book.d;
    g.setState(S.TITLE);
    const run = loadRun();
    const done = stored('long-odds-tutorial') || b.runs > 0;
    const items = [];
    if (run) items.push(['continue', `Carry on<small>${esc(LAND[run.land].name)}, year ${n0(run.pending ? run.pending.to : yearOf(run.sim))}</small>`]);
    if (done) items.push(['valleys', run ? 'Begin again' : 'Begin'], ['daily', `Today’s valley<small>${b.daily[today()] ? `your best: ${plural(b.daily[today()], 'year')}` : 'the same one for everybody'}</small>`], ['tutorial', 'Tutorial']);
    else items.push(['tutorial', 'Begin'], ['valleys', 'Skip the tutorial']);
    if (b.runs > 0) items.push(['book', `The book<small>${n0(b.deeds.length)} of ${DEEDS.length} written</small>`]);
    items.push(['menu-how', 'How to play'], ['menu-sound', `Sound: ${g.sound.muted ? 'off' : 'on'}`]);
    if (document.fullscreenEnabled) items.push(['menu-full', 'Fullscreen']);
    $('menu').innerHTML = `
      <div class="logo"><span>LONG</span><span>ODDS</span></div>
      <div class="tag">Plant a field. Bet a century.</div>
      <nav>${items.map(([act, label], i) => `<button data-act="${act}" class="${i ? '' : 'on'}">${label}</button>`).join('')}</nav>
      <div class="how" hidden>
        <p>You are a god with one small valley. Go down and build, teach and arrange things. Then bet the mountain that they will still be there in 10, 100 or 1,000 years, step out of the world, and watch.</p>
        <p>What you bet is their belief in you. The mountain names its price when you arrive, and does not look again. Whatever you do after that is your advantage.</p>
        <p class="keysonly"><kbd>A</kbd><kbd>D</kbd> walk · <kbd>E</kbd> act · <kbd>T</kbd> teach · <kbd>N</kbd> next thing waiting · <kbd>J</kbd> talk to the mountain · <kbd>H</kbd> all the controls</p>
        <p class="touchonly">Hold ◀ ▶, or the valley to either side of you, to walk. Everything else is a button.</p>
      </div>`;
    g.view.face.lean = 1;
    this.sayT = 7;
  }
  update(dt) {
    const { view, mountain, book } = this.g;
    // The mountain keeps clear of the words: to the right of them, or over them on a phone held upright.
    const { cw, ch, x0, x1 } = view.viewRect || { cw: 16, ch: 9, x0: 0, x1: 420 };
    const wide = cw > ch;
    const zoom = wide ? view.baseZoom() : cw / 165;
    view.cam.tzoom = zoom;
    view.cam.tx = 660 + Math.sin(view.time * 0.05) * 200;
    view.cam.ty = wide ? 48 : 119 + (0.15 * ch - ch / 2) / zoom;
    view.face.wantLean = 1;
    view.face.aside = wide ? (x1 - x0) * 0.26 : 0.01;
    view.watching = view.cam.x + (wide ? (x1 - x0) * -0.2 : 0);
    mountain.resting = 'bored';
    if ((this.sayT -= dt) <= 0 && $('modal').hidden) {
      this.sayT = 34 + Math.random() * 20;
      mountain.say(book.d.runs && !this.spoke ? 'title-again' : 'title', { mood: 'open' });
      this.spoke = true;
    }
    return { dusk: 1, sunAt: wide ? 0.05 : 0.22, floor: wide ? 0 : 200 };
  }
  key(k) {
    const g = this.g;
    if (!$('modal').hidden) {
      if (k === 'Escape') return this.close();
      const all = [...document.querySelectorAll('#panel [data-pick]')];
      if (!all.length) return;
      const i = all.findIndex((b) => b.classList.contains('on'));
      const across = k === 'ArrowRight' || k === 'd' ? 1 : k === 'ArrowLeft' || k === 'a' ? -1 : 0;
      const down = k === 'ArrowDown' || k === 's' ? 1 : k === 'ArrowUp' || k === 'w' ? -1 : 0;
      if (across || down) {
        const cols = Math.max(1, all.filter((b) => b.offsetTop === all[0].offsetTop).length);
        const to = Math.max(0, Math.min(all.length - 1, i + across + down * cols));
        if (i >= 0) all[i].classList.remove('on');
        all[to].classList.add('on');
        all[to].scrollIntoView({ block: 'nearest' });
        g.sound.click();
      } else if (k === 'Enter' && i >= 0 && !all[i].disabled) g.act(all[i].dataset.act, all[i].dataset.arg);
      return;
    }
    const items = [...document.querySelectorAll('#menu nav button')];
    const i = Math.max(0, items.findIndex((b) => b.classList.contains('on')));
    const move = k === 'ArrowDown' || k === 's' ? 1 : k === 'ArrowUp' || k === 'w' ? -1 : 0;
    if (move && items.length) {
      items[i].classList.remove('on');
      items[(i + move + items.length) % items.length].classList.add('on');
      g.sound.click();
    } else if (k === 'Enter' && items[i]) g.act(items[i].dataset.act);
  }
  close() {
    this.g.sound.click();
    $('modal').hidden = true;
  }

  // ---- which valley -----------------------------------------------------------------------
  valleys() {
    const g = this.g;
    const b = g.book.d;
    // With only one valley open there is nothing to choose.
    if (b.lands.length < 2) return this.begin('low');
    g.sound.click();
    const last = b.last && b.lands.includes(b.last.land) ? b.last.land : 'low';
    const q = new URLSearchParams(location.search).get('seed') || '';
    g.modal(`
      <h2>Which valley?</h2>
      <div class="lands">${LANDS.map((l) => {
        const open = b.lands.includes(l.id);
        const best = b.best[l.id];
        return `<button data-pick data-act="land" data-arg="${l.id}" class="${l.id === last ? 'on' : ''}" ${open ? '' : 'disabled'}><b>${open ? esc(l.name) : 'Not yet'}</b><span>${esc(open ? l.line : `${l.open}.`)}</span>${open ? `<small>${best ? `best: ${plural(best, 'year')}` : 'never tried'}</small>` : ''}</button>`;
      }).join('')}</div>
      <div class="row"><button data-act="shut">Back <kbd>Esc</kbd></button><label class="seed">Valley seed <input id="seed" value="${esc(q)}" placeholder="random" maxlength="12"></label></div>`);
  }
  begin(land) {
    const g = this.g;
    const raw = ($('seed') && $('seed').value.trim()) || new URLSearchParams(location.search).get('seed') || '';
    const seed = raw === '' ? (Math.random() * 2 ** 31) >>> 0 : seedOf(raw);
    this.instead(() => g.enter({ seed, land }));
  }
  // One valley is kept at a time. Once it is old enough to miss, beginning another is asked about.
  instead(go) {
    const g = this.g;
    const run = loadRun();
    const year = run ? (run.pending ? run.pending.to : yearOf(run.sim)) : 0;
    if (year < 10) return go();
    this.go = go;
    g.sound.click();
    g.modal(`
      <h2>And the other one?</h2>
      <p>There are ${plural(run.sim.people.length, 'person').replace('persons', 'people')} in ${esc(LAND[run.land].name)}, in year ${n0(year)}. Only one valley is kept at a time, so if you begin another you will not see them again.</p>
      <div class="row"><button data-pick class="on" data-act="continue">Go back to them</button><button data-pick data-act="instead">Begin another</button></div>`);
  }
  daily() {
    const g = this.g;
    const day = today();
    const h = hashSeed('daily', day);
    // The day decides the valley as well as its dice; one not yet opened can be played this way.
    this.instead(() => g.enter({ seed: h, land: LANDS[(h >>> 8) % LANDS.length].id, day }));
  }

  // ---- the book ---------------------------------------------------------------------------
  book() {
    const g = this.g;
    const b = g.book.d;
    g.sound.click();
    const pic = (id) => {
      const have = b.statues.includes(id);
      const c = g.view.pictures[id === 'self' ? 'shrine_bare' : `statue_${id}_bare`];
      const name = IDOLS.find((i) => i.id === id).name.replace('{name}', 'somebody’s cousin');
      return c ? `<figure class="${have ? '' : 'shut'}" title="${esc(have ? cap(name) : 'Not seen yet')}"><img src="${c.toDataURL()}" width="${c.width * 2}" height="${c.height * 2}" alt=""><figcaption>${have ? esc(name) : '?'}</figcaption></figure>` : '';
    };
    g.modal(`
      <h2>The book</h2>
      <div class="grid"><div><small>Longest</small><b>${plural(g.book.longest, 'year')}</b></div><div><small>Villages</small><b>${n0(b.runs)}</b></div><div><small>Bets won</small><b>${n0(b.won)} of ${n0(b.won + b.lost)}</b></div><div><small>Written down</small><b>${b.deeds.length} of ${DEEDS.length}</b></div></div>
      ${b.last && b.last.epitaph ? `<p class="note">${esc(b.last.epitaph)}</p>` : ''}
      <h3>Valleys</h3>
      <ul class="best">${LANDS.map((l) => `<li><span>${b.lands.includes(l.id) ? esc(l.name) : 'Not yet'}</span><i></i><b>${b.best[l.id] ? plural(b.best[l.id], 'year') : b.lands.includes(l.id) ? 'never tried' : esc(l.open.toLowerCase())}</b></li>`).join('')}</ul>
      <h3>What has happened</h3>
      <div class="deeds">${DEEDS.map((d) => { const have = b.deeds.includes(d.id); return `<div class="${have ? '' : 'shut'}"><b>${have || d.id !== 'long' ? esc(d.name) : '…'}</b><span>${have ? esc(d.line) : ''}</span></div>`; }).join('')}</div>
      <h3>What they have thought you were</h3>
      <div class="statues">${STATUES.map(pic).join('')}</div>
      <div class="row"><button class="primary" data-act="shut">Back <kbd>Esc</kbd></button></div>`);
  }
}
export const seedOf = (raw) => (/^\d+$/.test(raw) ? Number(raw) >>> 0 : hashSeed(raw));
