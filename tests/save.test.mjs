// Which way of saving each phone and app gets, and that we never claim a picture was saved.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const code = readFileSync(new URL('../site/dist/save.js', import.meta.url), 'utf8');
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)', ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Mobile Safari/537.36', IN_ANDROID = ANDROID.replace('Pixel 8', 'Pixel 8; wv');
const UA = {
  safari: IPHONE + ' Version/18.5 Mobile/15E148 Safari/604.1', chromeOnIphone: IPHONE + ' CriOS/137.0 Mobile/15E148 Safari/604.1', instagramIphone: IPHONE + ' Mobile/15E148 Instagram 390.0.0.28.85 (iPhone15,4; iOS 18_5)', facebookIphone: IPHONE + ' Mobile/15E148 [FBAN/FBIOS;FBAV/520.0]', tiktokIphone: IPHONE + ' Mobile/15E148 musical_ly_39.0.0 BytedanceWebview/d8a21c6', noNameIphone: IPHONE + ' Mobile/15E148',
  chrome: ANDROID, instagramAndroid: IN_ANDROID + ' Instagram 390.0.0.43.81 Android', noNameAndroid: IN_ANDROID, mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15', windows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36',
};
function load(ua, share, more = {}) {
  const clicks = [], sent = [], navigator = { userAgent: ua, maxTouchPoints: 0, ...more, ...(share && { canShare: () => true, share: d => { sent.push(d.files); return share(); } }) };
  class Link { constructor() { this.href = ''; this.download = ''; } click() { clicks.push(this.download); } }
  const ctx = vm.createContext({ navigator, Blob, File, Date, setTimeout: f => { f(); }, URL: { createObjectURL: () => 'blob:x', revokeObjectURL() {} }, document: { createElement: () => new Link() } });
  vm.runInContext(code + ';globalThis.holds = []; holdPicture = (files, why) => holds.push([files.length, why || ""]);', ctx);
  return { ctx, clicks, sent, run: x => vm.runInContext(x, ctx) };
}
const yes = () => Promise.resolve(), no = name => () => Promise.reject(Object.assign(new Error(name), { name }));
const three = "[1, 2, 3].map(n => new File(['x'], `tipofftalk-${n}.png`, { type: 'image/png' }))";

for (const [name, canShare, how, app, more] of [
  ['safari', true, 'share', ''], ['safari', false, 'hold', ''], ['chromeOnIphone', true, 'share', ''], ['mac', true, 'share', '', { maxTouchPoints: 5 }], ['noNameIphone', true, 'share', '', { standalone: true }],
  ['instagramIphone', true, 'share', 'Instagram'], ['instagramIphone', false, 'hold', 'Instagram'], ['facebookIphone', false, 'hold', 'Facebook'], ['tiktokIphone', false, 'hold', 'TikTok'], ['noNameIphone', false, 'hold', 'this app'],
  ['chrome', true, 'download', ''], ['chrome', false, 'download', ''], ['instagramAndroid', false, 'hold', 'Instagram'], ['noNameAndroid', false, 'hold', 'this app'], ['mac', true, 'download', ''], ['windows', true, 'download', ''],
]) test(`${name}${more ? ' ' + Object.keys(more) : ''} ${canShare ? 'with' : 'without'} sharing: ${how}`, () => { const can = load(UA[name], canShare && yes, more).run('canSave()'); assert.equal(can.how, how); assert.equal(can.app, app); });

test('every ending says only what the browser told us', async () => {
  for (const ua of Object.values(UA)) for (const share of [null, yes, no('AbortError'), no('NotAllowedError'), no('InvalidStateError')]) for (const way of ['', 'share', 'hold']) {
    if (way === 'share' && !share) continue;
    const r = await load(ua, share).run(`savePicture(${three}, '', { way: '${way}' })`);
    assert.doesNotMatch(r.say, /\bsaved\b/i); assert.ok(['sent', 'closed', 'started', 'holding', 'refused'].includes(r.state), r.state);
  }
});
test('a closed menu stays closed, a broken one shows the picture', async () => {
  let at = load(UA.instagramIphone, no('AbortError')); assert.equal((await at.run(`savePicture(${three})`)).state, 'closed'); assert.equal(at.run('holds.length'), 0);
  at = load(UA.instagramIphone, no('NotAllowedError')); assert.equal((await at.run(`savePicture(${three})`)).state, 'holding'); assert.equal(at.run('holds[0][0]'), 3); assert.equal(at.clicks.length, 0);
});
test('a carousel goes to the share menu together, or downloads in order', async () => {
  let at = load(UA.safari, yes); await at.run(`savePicture(${three})`); assert.equal(at.sent[0].map(f => f.name).join(), ['tipofftalk-1.png', 'tipofftalk-2.png', 'tipofftalk-3.png'].join());
  at = load(UA.windows); await at.run(`savePicture(${three})`); assert.deepEqual(at.clicks, ['tipofftalk-1.png', 'tipofftalk-2.png', 'tipofftalk-3.png']);
  assert.equal(at.run(`canSave(${three}).button`), 'Save all 3'); assert.equal(at.run("canSave(new Blob([], { type: 'video/mp4' })).button"), 'Save video');
});
test('links out keep the page you were on, and only show where they are known to work', () => {
  const go = (phone, app) => load(UA.safari).run(`outsideLink('https://tipofftalk.com/#player/1', { phone: '${phone}', app: '${app}' })`);
  assert.equal(go('iphone', 'Instagram'), 'instagram://extbrowser/?url=https%3A%2F%2Ftipofftalk.com%2F%23player%2F1');
  assert.equal(go('android', 'Instagram'), 'intent://tipofftalk.com/#player/1#Intent;scheme=https;end');
  assert.equal(go('iphone', 'Facebook'), 'x-safari-https://tipofftalk.com/#player/1');
  assert.equal(go('iphone', 'TikTok'), ''); assert.equal(go('android', 'TikTok'), '');
});
