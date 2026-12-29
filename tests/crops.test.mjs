// Where a head is in a photo, and where the photo goes so a name stays off his chin.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = f => readFileSync(new URL('../site/dist/' + f, import.meta.url), 'utf8');
/* Drawn player: hair from `top`, chin at `chin`, a neck and shoulders, with a beard darker than his neck. */
function player({ top = .05, chin = .66, hair = 0, beard = 0, W = 260, H = 190 }) {
  const d = new Uint8ClampedArray(W * H * 4), put = (x, y, v) => { const i = (y * W + x) * 4; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = y / H, off = Math.abs(x - 130), middle = (top + chin) / 2, half = Math.sqrt(Math.max(0, 1 - ((v - middle) / ((chin - top) / 2)) ** 2)) * 36;
    if (v >= .74 && off < 30 + (v - .74) * 420 && (off > 28 || v > .86)) put(x, y, 90); else if (v > .5 && off < 28) put(x, y, 170);
    if (v >= top && v <= .45 && off < 36 + hair && half) put(x, y, 30);
    if (off < half) put(x, y, v < top + .12 ? 30 : v > chin - beard ? 35 : v > chin - .012 ? 60 : 190);
  }
  return [d, W, H];
}
const ctx = vm.createContext({ console, WeakMap });
vm.runInContext(read('crops.js'), ctx);
const place = o => ctx.findFace(...player(o)), near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} is not near ${b}`);

test('finds the hair, the chin and the sides of the head', () => {
  for (const chin of [.58, .62, .66, .7]) for (const beard of [0, .1]) { const f = place({ chin, beard }); near(f.chin, chin, .035, `chin at ${chin}, beard ${beard}`); near(f.top, .05, .02, 'hair'); assert.ok(f.sure); }
  const small = place({}), big = place({ hair: 30 }); assert.ok(big.right - big.left > small.right - small.left + .1); near(big.chin, small.chin, .02, 'big hair moves nothing'); near(small.middle, .5, .02, 'middle');
});
test('a photo that is not a cutout, or that the browser will not let us read, gets the safe guess', () => {
  const solid = new Uint8ClampedArray(260 * 190 * 4).fill(255); assert.equal(ctx.findFace(solid, 260, 190), null); assert.equal(ctx.findFace(new Uint8ClampedArray(260 * 190 * 4), 260, 190), null);
  ctx.document = { createElement: () => ({ getContext: () => ({ drawImage() {}, getImageData() { throw new Error('SecurityError'); } }) }) };
  const f = vm.runInContext('facePlace({ width: 1040, height: 760 })', ctx); assert.equal(f.sure, false); assert.equal(f.chin, .7); assert.equal(vm.runInContext('facePlace(null).sure', ctx), false);
});
const seen = (faces, words) => { ctx.faces = faces; ctx.words = words; return vm.runInContext('{ const images = faces.map(f => { if (!f) return null; const i = { width: 1040, height: 760, src: f.src }; facesSeen.set(i, { src: i.src || "", face: f }); return i; }); faceSpots(images, words); }', ctx); };
const giannis = { top: .02, chin: .68, left: .33, right: .67, middle: .5, sure: true }, caruso = { ...giannis, top: .03, chin: .55 }, harden = { ...giannis, chin: .76 };
test('a name clears the chin by 24 even when the chin is measured 3% too high, and hair stays on the graphic', () => {
  for (const f of [giannis, caruso, harden]) for (const name of [440, 600, 900]) {
    const [s] = seen([f], [{ name, height: 760, roof: 30 }]); assert.ok(name - (s.top + (f.chin + .03) * s.height) >= 23.9); assert.ok(s.top + f.top * s.height >= 29.9); near(s.left + f.middle * s.width, 540, 1, 'middle');
  }
});
test('two players get one size and one chin line, and ESPN photos are brought up to match', () => {
  const both = [{ name: 520, height: 468, center: 304 }, { name: 520, height: 468, center: 776 }], [a, b] = seen([giannis, caruso], both);
  assert.equal(a.height, b.height); near(a.top + giannis.chin * a.height, b.top + caruso.chin * b.height, .01, 'chins');
  const [c, d] = seen([giannis, { ...giannis, src: 'https://a.espncdn.com/x.png' }], both); near(d.height / c.height, 1.15, .001, 'ESPN'); assert.equal(seen([null, giannis], both)[0], null);
  assert.ok(seen([giannis], [{ name: 700, height: 700, wide: 173 }])[0].width * .34 <= 173.1);
  assert.ok(seen([{ ...giannis, left: .25, right: .75 }], [{ name: 531, height: 690, center: 800, clear: 730 }])[0].center + .25 * 1040 / 760 * 690 <= 1073);
});
