// The graphics check: covered logos, words on faces, overlaps, cut-off words, tiny type, stretched logos and empty space.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ctx = vm.createContext({ console }), read = f => readFileSync(new URL('../site/dist/' + f, import.meta.url), 'utf8');
vm.runInContext("const CARD = { W: 1080, H: 1440, L: 96, R: 984, MID: 540, ROOM: 888, BOTTOM: 1244, NOTE: 1338, MIN: 26 }, FOOT = 1272;" + read('card-check.js'), ctx);
/* A solid rectangle drawn at x, y, w, h */
const area = (x, y, w, h, strong = 255) => ({ l: x / 4, t: y / 4, w: w / 4, h: h / 4, at: new Uint8Array(w * h / 16).fill(strong) });
const drew = (what, x, y, w, h, more = {}) => ({ what, box: [x, y, w, h], area: area(x, y, w, h, more.strong), ...more });
const logo = (x, y, w, h, more) => drew('logo', x, y, w, h, { name: 'Hornets', stretch: 1, all: 255 * w * h / 16, ...more }), text = (words, x, y, w, h, more) => drew('text', x, y, w, h, { words, size: 60, ...more });
// Enough on the page that it never counts as empty
const page = [300, 600, 1000, 1180].map(y => drew('shape', 100, y, 800, 40));
const types = (seen, wide) => { ctx.seen = [...page, ...seen]; ctx.wide = wide; return vm.runInContext('checkCard(seen, wide).map(p => p.type)', ctx).join(' '); };

test('a clean graphic has no problems', () => assert.equal(types([logo(200, 400, 120, 120), text('Down 22', 400, 400, 400, 80)]), ''));
test('a logo with a chart, words or our own logo on it is caught', () => {
  assert.equal(types([logo(200, 400, 120, 120), drew('shape', 280, 400, 400, 120)]), 'logo');
  assert.equal(types([logo(200, 400, 120, 120), text('Down 22', 300, 400, 400, 80)]), 'logo');
  assert.equal(types([logo(200, 400, 400, 120, { strong: 56, faded: true }), drew('mark', 200, 400, 120, 120)]), 'logo');
});
test('what is drawn before a logo is fine', () => assert.equal(types([drew('shape', 200, 400, 400, 120), logo(200, 400, 120, 120)]), ''));
test('words on a face, but not on the chest', () => {
  const man = drew('photo', 300, 700, 400, 280, { face: [500, 800, 50, 70] });
  assert.equal(types([man, text('Wemby', 420, 780, 200, 40)]), 'face'); assert.equal(types([man, text('Wemby', 420, 920, 200, 40)]), '');
});
test('words outside the safe area, except the source line and trade designs', () => {
  assert.equal(types([text('Wolves', 40, 400, 200, 40)]), 'edge'); assert.equal(types([text('Wolves', 200, 1240, 200, 40)]), 'edge');
  assert.equal(types([text('Wolves', 40, 400, 200, 40)], true), ''); assert.equal(types([text('Stats: ESPN', 300, 1312, 400, 28)]), '');
});
test('two lines in the same place, but not a drop shadow', () => {
  assert.equal(types([text('Shai', 200, 400, 200, 80), text('MVP', 300, 440, 200, 80)]), 'overlap'); assert.equal(types([text('Shai', 200, 400, 200, 80), text('Shai', 204, 404, 200, 80)]), '');
});
test('tiny, cut off, hidden and stretched', () => {
  assert.equal(types([text('at', 200, 400, 40, 20, { size: 24 })]), 'small');
  assert.equal(types([text('Shai', 200, 400, 200, 80, { all: 255 * 200 * 80 / 16 * 1.2 })]), 'cut');
  assert.equal(types([text('Shai', 200, 400, 200, 80), drew('block', 200, 440, 200, 80)]), 'cut');
  assert.equal(types([logo(200, 400, 120, 120, { stretch: 1.2 })]), 'stretched');
});
test('a big hole on the page', () => { ctx.seen = [text('Final scores', 100, 100, 800, 80)]; assert.equal(vm.runInContext('checkCard(seen).map(p => p.type)', ctx).join(' '), 'empty'); });
