import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const read = f => readFileSync(new URL('../site/dist/' + f, import.meta.url), 'utf8'), noop = () => {};
const ctx = vm.createContext({ document: { addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], fonts: { ready: { then: noop } } }, addEventListener: noop, requestAnimationFrame: noop, localStorage: { getItem: () => null, setItem: noop }, Intl, URL, console, state: { page: '' }, location: {} });
for (const f of ['core.js', 'game.js', 'reels.js', 'video.js']) vm.runInContext(read(f), ctx);
const run = code => vm.runInContext(code, ctx);

/* A chunk of made-up video, wrapped, then opened again the way a phone would. */
const wrap = order => { ctx.order = order; return Uint8Array.from(run('wrapVideo(order.map((at, i) => ({ at, key: i % 30 === 0, data: new Uint8Array(100 + i).fill(i) })), { width: 1080, height: 1920, avcC: new Uint8Array([1, 100, 0, 40]) }).flatMap(p => [...p])')); };
const bytesOf = b => new DataView(b.buffer), find = (b, name) => { const at = Buffer.from(b).indexOf(name); return at < 0 ? null : at + 4; };

test('a finished video is a plain MP4: contents first, steady frames, every size and place right', () => {
  const b = wrap([...Array(60).keys()]), v = bytesOf(b), name = at => Buffer.from(b.subarray(at + 4, at + 8)).toString(), tops = [];
  for (let at = 0; at < b.length; at += v.getUint32(at)) tops.push(name(at));
  assert.deepEqual(tops, ['ftyp', 'moov', 'mdat']);
  const stts = find(b, 'stts'), mvhd = find(b, 'mvhd'), stsz = find(b, 'stsz'), stco = find(b, 'stco');
  assert.deepEqual([v.getUint32(stts + 8), v.getUint32(stts + 12)], [60, 3000]); // 60 frames, 1/30 of a second each
  assert.equal(v.getUint32(mvhd + 16) / v.getUint32(mvhd + 12), 2);
  assert.deepEqual([v.getUint32(stsz + 8), v.getUint32(stsz + 12), v.getUint32(stsz + 12 + 59 * 4)], [60, 100, 159]);
  assert.equal(v.getUint32(stco + 8), find(b, 'mdat'));
  assert.equal(find(b, 'ctts'), null);
});
test('frames that come out of order are put back in order', () => {
  const b = wrap([0, 2, 1, 4, 3]), v = bytesOf(b), at = find(b, 'ctts') + 8, shown = [0, 1, 2, 3, 4].map(i => i * 3000 + v.getUint32(at + i * 8 + 4));
  assert.deepEqual(shown.map(t => t / 3000 - 1), [0, 2, 1, 4, 3]);
});
test('only H.264 inside an MP4 counts as something Instagram takes', () => {
  ctx.good = wrap([0, 1, 2]); assert.equal(run('videoInside(good)'), 'avc1');
  ctx.vp9 = Uint8Array.from(Buffer.from(Buffer.from(ctx.good).toString('latin1').replace('avc1mp41', 'mp41mp41').replace('avc1', 'vp09'), 'latin1')); assert.equal(run('videoInside(vp9)'), '');
  ctx.webm = Uint8Array.from([0x1a, 0x45, 0xdf, 0xa3, ...Array(60).fill(0)]); assert.equal(run('videoInside(webm)'), '');
  assert.equal(run('videoInside(new Uint8Array(0))'), '');
});
test('a browser with no way to make one gets no button, and is told why in the window', () => {
  assert.equal(run('canMakeVideo()'), false); assert.equal(run("videoButton('flow', { id: '1' })"), '');
  assert.equal(run('videoMaker({})'), ''); assert.match(run('videoMaker({ video: () => 1 })'), /Try this page in Safari or Chrome/);
});
test('the running score lines up with the lead chart, even when a basket is taken back', () => {
  const scores = [[0, 0], [2, 0], [2, 0], [2, 3], [4, 3], [2, 3], [2, 5]]; while (scores.length < 40) scores.push([2, 5]);
  ctx.data = { plays: scores.map(([homeScore, awayScore], i) => ({ homeScore, awayScore, period: { number: 1 }, clock: { displayValue: `11:${String(59 - i).padStart(2, '0')}` } })) };
  const f = run('flowPoints(data)'), tape = run('leadTape(data)');
  assert.deepEqual(JSON.parse(JSON.stringify(tape)).map(r => r.slice(1)), [[0, 0], [2, 0], [2, 3], [4, 3], [2, 3], [2, 5]]);
  tape.slice(1).forEach(([t, h, a]) => assert.ok(f.points.some(p => p[0] === t && p[1] === h - a)));
});
