// Small helpers for building the interface.
export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const n0 = (v) => Math.round(v).toLocaleString('en');
export const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

// What a decision touches, as small tags: "harvest ▲", "forest ▼". No numbers, no verdict.
export const touch = (list) => (list && list.length ? `<span class="touch">${list.map((t) => { const d = t.slice(-1); return d === '+' || d === '-' ? `<i>${esc(t.slice(0, -1))} <b class="${d === '+' ? 'up' : 'dn'}">${d === '+' ? '▲' : '▼'}</b></i>` : `<i>${esc(t)}</i>`; }).join('')}</span>` : '');
// An amount of belief, with its mark.
export const belief = (n) => `<span class="bel">${n === '' ? '' : n0(n)}</span>`;

export const stored = (k) => { try { return localStorage.getItem(k) === '1'; } catch { return false; } };
export const store = (k) => { try { localStorage.setItem(k, '1'); } catch { /* private window */ } };
export const small = () => window.matchMedia('(max-height: 520px), (max-width: 620px)').matches;
export const low = () => window.innerHeight <= 520; // a phone held sideways
// A key on a desk, a word on a phone.
export const key = (k, tap) => `<span class="keysonly"> <kbd>${k}</kbd></span><span class="tap"> ${tap}</span>`;
