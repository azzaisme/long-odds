// A method defined twice in one class, or in two of the pieces that are poured into Game, replaces
// the first without a word. Nothing else here would notice: these files need a browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const DIR = new URL('../src/game/', import.meta.url);
const KEYWORD = new Set(['if', 'for', 'while', 'switch', 'catch', 'function']);
const pieces = {};
for (const file of readdirSync(DIR).filter((f) => f.endsWith('.js'))) {
  const code = readFileSync(new URL(file, DIR), 'utf8');
  for (const [, cls, obj, body] of code.matchAll(/^(?:export )?(?:class (\w+)[^\n]*|const (\w+) = )\{\n([\s\S]*?)^\}/gm)) {
    const names = [...body.matchAll(/^  (?:async |static )?(?:(get|set) )?(\w+)\(.*\) \{/gm)].filter((m) => !KEYWORD.has(m[2])).map((m) => (m[1] ? `${m[1]} ` : '') + m[2]);
    if (names.length) pieces[`${file} ${cls || obj}`] = names;
  }
}
const twice = (list) => list.filter((n, i) => list.indexOf(n) !== i);

test('no class in the game defines a method twice', () => {
  assert.ok(pieces['view.js View'].length > 30 && pieces['game.js Game'].length > 30, 'the methods are being read');
  for (const [where, names] of Object.entries(pieces)) assert.deepEqual(twice(names), [], where);
});

test('the pieces of Game do not overwrite each other', () => {
  const poured = readFileSync(new URL('game.js', DIR), 'utf8').match(/Object\.assign\(Game\.prototype, ([\w, ]+)\)/)[1].split(', ');
  const names = ['Game', ...poured].flatMap((n) => {
    const key = Object.keys(pieces).find((k) => k.endsWith(` ${n}`));
    assert.ok(key, `${n} was found`);
    return pieces[key];
  });
  assert.deepEqual(twice(names), []);
});
