import test from 'node:test';
import assert from 'node:assert/strict';
import { createHandler } from '../server/instagram.mjs';

const SECRET = 'IGAA-super-secret', DAY = 86_400_000;
const post = (id, extra = {}) => ({ id, caption: 'Hi', media_type: 'IMAGE', media_url: 'https://cdn.test/a.jpg', permalink: `https://www.instagram.com/p/${id}/`, timestamp: '2026-12-20T00:00:00+0000', ...extra });

function mock(t, routes) {
  const calls = [], logs = [], store = {};
  t.mock.method(console, 'error', (...a) => logs.push(a.join(' ')));
  t.mock.method(globalThis, 'fetch', async (input, options) => {
    const url = new URL(input); calls.push(url);
    if (url.host === 'redis.test') {
      const [cmd, key, value] = JSON.parse(options.body);
      if (cmd === 'SET') store[key] = value;
      return Response.json({ result: cmd === 'GET' ? store[key] ?? null : 'OK' });
    }
    const name = Object.keys(routes).find(k => (url.host + url.pathname).endsWith(k));
    const out = routes[name]?.(url);
    if (!out) throw new Error('fetch failed ' + url);
    return out instanceof Response ? out : Response.json(out);
  });
  return { calls, logs, store };
}
const me = () => ({ user_id: '123' });

test('returns posts, picks still images for videos, and never leaks the token', async t => {
  const { logs } = mock(t, { '/me': me, '/123/media': () => ({ data: [
    post('A'),
    post('B', { media_type: 'VIDEO', media_url: undefined, thumbnail_url: 'https://cdn.test/thumb.jpg' }),
    post('C', { media_type: 'CAROUSEL_ALBUM', media_url: 'https://cdn.test/v.mp4', children: { data: [{ media_type: 'VIDEO', media_url: 'https://cdn.test/v.mp4', thumbnail_url: 'https://cdn.test/c.jpg' }] } }),
    post('D', { permalink: 'javascript:alert(1)' }),
  ], paging: { next: 'https://graph.instagram.com/x?access_token=' + SECRET, cursors: {} } }) });
  const res = await createHandler({ INSTAGRAM_ACCESS_TOKEN: SECRET })();
  const text = await res.text(), body = JSON.parse(text);
  assert.equal(res.status, 200);
  assert.deepEqual(body.posts.map(p => p.image), ['https://cdn.test/a.jpg', 'https://cdn.test/thumb.jpg', 'https://cdn.test/c.jpg']);
  assert.ok(!text.includes(SECRET) && !logs.join().includes(SECRET));
});

test('a failure gives a plain error without the token, in the answer or the logs', async t => {
  const { logs } = mock(t, {});
  const res = await createHandler({ INSTAGRAM_ACCESS_TOKEN: SECRET })();
  assert.equal(res.status, 503);
  assert.ok(!(await res.text()).includes(SECRET) && !logs.join().includes(SECRET));
});

test('says not_configured when no key is set', async () => {
  assert.deepEqual(await (await createHandler({})()).json(), { error: 'not_configured' });
});

test('repeat visits reuse the last answer, and an outage keeps showing it', async t => {
  let up = true, now = 0;
  const { calls } = mock(t, { '/me': me, '/123/media': () => up ? { data: [post('A')] } : new Response('{}', { status: 500 }) });
  const get = createHandler({ INSTAGRAM_ACCESS_TOKEN: SECRET }, () => now);
  await Promise.all([get(), get(), get()]); await get();
  assert.equal(calls.length, 2);
  up = false; now = 11 * 60_000;
  const res = await get();
  assert.equal(res.status, 200);
  assert.equal((await res.json()).posts.length, 1);
});

test('falls back to Behold if Instagram fails', async t => {
  mock(t, { '/me': () => new Response('{"error":{"code":190}}', { status: 400 }), 'feeds.behold.so/abc': () => ({ posts: [{ id: '9', caption: 'x', mediaType: 'VIDEO', mediaUrl: null, permalink: 'https://www.instagram.com/reel/Z/', timestamp: '2026-12-20', sizes: { large: { mediaUrl: 'https://behold.pictures/z.webp' } } }] }) });
  const body = await (await createHandler({ INSTAGRAM_ACCESS_TOKEN: SECRET, BEHOLD_FEED_URL: 'https://feeds.behold.so/abc' })()).json();
  assert.equal(body.source, 'behold');
  assert.equal(body.posts[0].image, 'https://behold.pictures/z.webp');
});

test('renews the token after a week, and a newly pasted token replaces the stored one', async t => {
  let now = DAY; const used = [];
  const { calls, store } = mock(t, { '/me': u => (used.push(u.searchParams.get('access_token')), me()), '/123/media': () => ({ data: [post('A')] }), '/refresh_access_token': () => ({ access_token: 'RENEWED' }) });
  const env = { INSTAGRAM_ACCESS_TOKEN: 'FIRST', KV_REST_API_URL: 'https://redis.test', KV_REST_API_TOKEN: 'r' };
  const get = createHandler(env, () => now);
  await get(); now += 8 * DAY; await get(); now += DAY; await get();
  env.INSTAGRAM_ACCESS_TOKEN = 'PASTED'; now += DAY; await get();
  assert.deepEqual(used, ['FIRST', 'RENEWED', 'RENEWED', 'PASTED']);
  assert.equal(calls.filter(u => u.pathname === '/refresh_access_token').length, 1);
  assert.ok(Object.values(store)[0].includes('PASTED'));
});
