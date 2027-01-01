import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const read = f => readFileSync(new URL('../site/dist/' + f, import.meta.url), 'utf8');
const ctx = vm.createContext({ console }); vm.runInContext(read('cards.js'), ctx);
const W = 300, H = 300, paint = rgb => Uint8ClampedArray.from({ length: W * H * 4 }, (_, i) => i % 4 === 3 ? 255 : rgb[i % 4]);
const grained = rgb => { ctx.d = paint(rgb); vm.runInContext(`grainPixels(d, ${W})`, ctx); return ctx.d; };

test('grain breaks up a flat colour without changing how it looks', () => {
  const d = grained([0, 60, 100]); let sum = 0, most = 0, flat = 0;
  for (let y = 0; y < H; y++) { const row = new Set(); for (let x = 0; x < W; x++) { const v = d[(y * W + x) * 4 + 2]; sum += v; most = Math.max(most, Math.abs(v - 100)); row.add(v); } if (row.size < 3) flat++; }
  assert.equal(flat, 0); assert.ok(Math.abs(sum / (W * H) - 100) < .5); assert.ok(most <= 12);
  assert.ok(d.every((v, i) => i % 4 !== 3 || v === 255));
});
test('white words stay pure white', () => assert.ok(grained([255, 255, 255]).every(v => v === 255)));
test('every saved graphic gets it, and if it fails the plain graphic is saved', () => {
  assert.match(read('graphics.js'), /withGrain\(c\)\.toBlob\(done/); assert.equal((read('graphics.js').match(/toBlob\(/g) || []).length, 1);
  ctx.console = { warn() {} }; ctx.plain = { width: 1, height: 1 }; ctx.document = { createElement() { throw new Error('no'); } };
  assert.equal(vm.runInContext('withGrain(plain) === plain', ctx), true);
});
