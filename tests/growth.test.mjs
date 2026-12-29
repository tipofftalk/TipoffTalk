import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createGrowth } from '../server/growth.mjs';

const PASS = 'a long test password: ok', read = async name => `secret ${name}`, wait = async () => {};
const ask = (login, { env = { GROWTH_PASSWORD: PASS }, file, reader = read } = {}) => createGrowth({ env, read: reader, wait }).GET(new Request('https://x.test/api/growth' + (file === undefined ? '' : `?file=${encodeURIComponent(file)}`), { headers: login === undefined ? {} : { authorization: login } }));
const basic = (pass, name = 'jay') => 'Basic ' + Buffer.from(`${name}:${pass}`).toString('base64');

test('the growth page never opens without the right password', async () => {
  for (const login of [undefined, '', 'Basic', 'Basic !!!', 'Bearer ' + PASS, basic(''), basic('wrong'), basic(PASS + ' '), basic(PASS.toUpperCase()), 'Basic ' + Buffer.from(PASS).toString('base64')])
    for (const file of [undefined, 'index.html', 'plan.js', 'labels.js']) {
      const r = await ask(login, { file });
      assert.equal(r.status, 401); assert.match(r.headers.get('www-authenticate'), /^Basic/); assert.doesNotMatch(await r.text(), /secret/);
    }
});
test('no password, or a short one, keeps it shut for everyone', async () => {
  for (const GROWTH_PASSWORD of [undefined, '', 'short']) { const r = await ask(basic(GROWTH_PASSWORD ?? ''), { env: { GROWTH_PASSWORD } }); assert.equal(r.status, 503); assert.doesNotMatch(await r.text(), /secret/); }
});
test('the right password opens the page and its two files, and nothing else', async () => {
  for (const [file, type] of [[undefined, 'text/html'], ['', 'text/html'], ['plan.js', 'text/javascript'], ['labels.js', 'text/javascript']]) {
    const r = await ask(basic(PASS, ''), { file }); assert.equal(r.status, 200); assert.ok(r.headers.get('content-type').startsWith(type));
    assert.match(r.headers.get('cache-control'), /private, no-store/); assert.match(r.headers.get('x-robots-tag'), /noindex/);
  }
  for (const file of ['../portal.mjs', '../../package.json', '/etc/passwd', 'constructor', '__proto__', 'plan.js/..']) assert.equal((await ask(basic(PASS), { file })).status, 404);
  assert.equal((await ask(basic(PASS), { reader: async () => { throw new Error('gone'); } })).status, 404);
});
test('the plan is never in the public site folder, and nothing links to it', async () => {
  assert.ok(!existsSync(new URL('../site/dist/growth', import.meta.url)));
  for (const f of ['index.html', 'app.js', 'core.js', 'home.js', 'parts.js']) { const u = new URL('../site/dist/' + f, import.meta.url); if (existsSync(u)) assert.doesNotMatch(await readFile(u, 'utf8'), /["'/]growth["'/]/); }
  const v = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
  assert.ok(v.rewrites.some(r => r.source === '/growth') && v.rewrites.every(r => r.destination.startsWith('/api/growth')));
});
