import test from 'node:test';
import assert from 'node:assert/strict';
import { createPortal, createSpots, memoryStore, redisStore, spotLive, today } from '../server/portal.mjs';

const PASS = 'a-long-test-password', env = { PORTAL_ADMIN_PASSWORD: PASS }, site = 'https://tipofftalk.test';
function person(portal, ip = '1.1.1.1') {
  let cookie = '';
  const send = async (body, extra = {}) => {
    const r = await portal.POST(new Request(site + '/api/portal', { method: 'POST', body: JSON.stringify(body), headers: { origin: site, host: 'tipofftalk.test', 'content-type': 'application/json', 'x-real-ip': ip, cookie, ...extra } }));
    const set = r.headers.get('set-cookie'); if (set) cookie = set.split(';')[0]; return { status: r.status, set, ...(await r.json()) };
  };
  return { send, cookie: () => cookie, look: async (q = '') => { const r = await portal.GET(new Request(site + '/api/portal' + q, { headers: { cookie } })); return { status: r.status, type: r.headers.get('content-type'), body: r.headers.get('content-type').includes('json') ? await r.json() : Buffer.from(await r.arrayBuffer()) }; } };
}
const PIC = 'data:image/png;base64,' + Buffer.from('fake picture').toString('base64');
async function setup() {
  const db = memoryStore(), portal = createPortal({ env, db }), jay = person(portal); await jay.send({ do: 'login', code: PASS });
  const add = async (name, team) => { const { done } = await jay.send({ do: 'savePartner', name, team, spotOn: true, spotText: 'A line', spotUrl: 'https://example.com/x?y=1' }); const c = await jay.send({ do: 'newCode', id: done.id }); return { id: done.id, code: c.done.code }; };
  const a = await add('Partner A', 'TOR'), b = await add('Partner B', 'PHX');
  const draft = async (more = {}) => (await jay.send({ do: 'savePost', partner: a.id, title: 'Recap', caption: 'Words', image: PIC, ...more })).done.id;
  return { db, portal, jay, a, b, draft };
}

test('the portal stays shut without a database or a long enough password', async () => {
  for (const o of [{ env, db: null }, { env: { PORTAL_ADMIN_PASSWORD: 'short' }, db: memoryStore() }, { env: {}, db: memoryStore() }]) { const p = person(createPortal(o)); assert.equal((await p.look()).body.ready, false); assert.equal((await p.send({ do: 'login', code: o.env.PORTAL_ADMIN_PASSWORD || '' })).status, 503); }
  assert.equal(redisStore({}), null);
});
test('logins: right code in, wrong code out, and guessing gets blocked', async () => {
  const { portal, a, db } = await setup(), p = person(portal, '2.2.2.2');
  assert.equal((await p.look()).body.role, 'out'); assert.equal((await p.send({ do: 'login', code: '' })).status, 401); assert.equal((await p.send({ do: 'login', code: 'TT-AAAA' })).status, 401);
  const ok = await p.send({ do: 'login', code: a.code.toLowerCase().replaceAll('-', ' ') }); assert.equal(ok.role, 'partner'); assert.match(ok.set, /HttpOnly; Secure; SameSite=Strict/);
  const g = person(portal, '3.3.3.3'); for (let i = 0; i < 10; i++) assert.equal((await g.send({ do: 'login', code: 'nope' + i })).status, 401);
  assert.equal((await g.send({ do: 'login', code: PASS })).status, 429);
  const stored = JSON.stringify([await db('HGETALL', 'partners')]); assert.ok(!stored.includes(a.code) && !stored.includes(a.code.replaceAll('-', '')));
});
test('a partner only ever sees and touches their own things', async () => {
  const { portal, a, b, draft } = await setup(), id = await draft(), pa = person(portal), pb = person(portal); await pa.send({ do: 'login', code: a.code }); await pb.send({ do: 'login', code: b.code });
  const seen = JSON.stringify((await pb.look()).body); assert.ok(!seen.includes('Partner A') && !seen.includes(id) && !seen.includes('"code"') && !seen.includes('hasCode'));
  assert.equal((await pa.look('?image=' + id)).body.toString(), 'fake picture');
  assert.equal((await pb.look(`?image=${id}&partner=${a.id}`)).status, 404); assert.equal((await person(portal).look(`?image=${id}&partner=${a.id}`)).status, 404);
  assert.equal((await pb.send({ do: 'answer', id, version: 1, ok: true })).status, 404);
  for (const job of ['savePartner', 'newCode', 'savePost', 'postLive', 'deletePartner', 'deletePost', 'constructor', '__proto__']) assert.equal((await pa.send({ do: job, id: a.id, partner: a.id })).status, 403, job);
  assert.equal((await person(portal).send({ do: 'savePartner', name: 'x' })).status, 401);
});
test('nothing goes up without an OK, and editing a draft cancels the OK', async () => {
  const { portal, jay, a, draft } = await setup(), id = await draft(), pa = person(portal); await pa.send({ do: 'login', code: a.code });
  const post = async () => (await pa.look()).body.partner.posts.find(x => x.id === id);
  assert.equal((await jay.send({ do: 'postLive', partner: a.id, id })).status, 400);
  assert.equal((await pa.send({ do: 'answer', id, version: 1, ok: false })).status, 400); // a change needs a note
  await pa.send({ do: 'answer', id, version: 1, ok: false, note: 'Bigger logo' }); assert.equal((await post()).status, 'changes');
  await draft({ id, caption: 'New words' }); assert.equal((await post()).status, 'waiting');
  assert.equal((await pa.send({ do: 'answer', id, version: 1, ok: true })).status, 409); // they were looking at the old one
  await pa.send({ do: 'answer', id, version: 2, ok: true }); assert.equal((await post()).status, 'approved');
  await draft({ id, caption: 'New words', image: '' }); assert.equal((await post()).status, 'approved'); // nothing changed
  await draft({ id, caption: 'Sneaky', image: '' }); assert.equal((await post()).status, 'waiting');
  await pa.send({ do: 'answer', id, version: 3, ok: true });
  assert.equal((await jay.send({ do: 'postLive', partner: a.id, id, views: '12.5' })).status, 400);
  await jay.send({ do: 'postLive', partner: a.id, id, url: 'https://www.instagram.com/p/x/', views: '1200', likes: '' }); const x = await post(); assert.equal(x.status, 'posted'); assert.deepEqual(x.numbers, { views: 1200 });
  assert.equal((await pa.send({ do: 'answer', id, version: 3, ok: false, note: 'no' })).status, 400);
});
test('new codes and logging out end old logins', async () => {
  const { portal, jay, a } = await setup(), pa = person(portal); await pa.send({ do: 'login', code: a.code }); assert.equal((await pa.look()).body.role, 'partner');
  await jay.send({ do: 'newCode', id: a.id }); assert.equal((await pa.look()).body.role, 'out'); assert.equal((await pa.send({ do: 'login', code: a.code })).status, 401);
  await jay.send({ do: 'logout' }); assert.equal((await jay.look()).body.role, 'out');
});
test('bad links, bad pictures and other websites are turned away', async () => {
  const { jay, a } = await setup(), save = more => jay.send({ do: 'savePartner', id: a.id, name: 'A', team: 'TOR', ...more });
  for (const url of ['javascript:alert(1)', 'http://example.com', 'nope']) assert.equal((await save({ spotUrl: url })).status, 400, url);
  assert.equal((await save({ pay: 'javascript:alert(1)' })).status, 400); assert.equal((await save({ team: 'XYZ' })).status, 400); assert.equal((await save({ team: 'PHX', spotOn: true, spotText: 'x', spotUrl: 'https://x.com' })).status, 400); // taken
  assert.equal((await jay.send({ do: 'savePost', partner: a.id, title: 'x', image: 'data:image/svg+xml;base64,PHN2Zz4=' })).status, 400);
  assert.equal((await jay.send({ do: 'savePartner', name: 'x' }, { origin: 'https://evil.test' })).status, 403); assert.equal((await jay.send({ do: 'savePartner', name: 'x' }, { 'content-type': 'text/plain' })).status, 403);
});
test('team page spots: right team, right dates, taps counted, bots ignored', async () => {
  const { db, jay, a } = await setup(), s = createSpots({ env, db }), ua = { 'user-agent': 'Mozilla/5.0 (iPhone)' }, go = (h = ua, id = a.id) => s.go(new Request(`${site}/api/go?p=${id}`, { headers: h }));
  const { spots } = await (await s.GET()).json(); assert.deepEqual(Object.keys(spots).sort(), ['PHX', 'TOR']); assert.equal(spots.TOR.url, '/api/go?p=' + a.id); assert.ok(!JSON.stringify(spots).includes('code'));
  assert.equal((await go()).headers.get('location'), 'https://example.com/x?y=1&utm_source=tipofftalk&utm_medium=partner'); await go({ 'user-agent': 'Googlebot' });
  await s.go(new Request(`${site}/api/go?p=${a.id}&again`, { headers: ua })); // a second tap the same day still opens the link, but isn't counted
  assert.equal((await go(ua, 'nope')).headers.get('location'), '/');
  await s.POST(new Request(`${site}/api/spots?p=${a.id}`, { method: 'POST', headers: ua }));
  const me = (await jay.look()).body.partners.find(p => p.id === a.id); assert.deepEqual([me.taps[today()], me.seen[today()]], ['1', '1']);
  const p = { team: 'TOR', spot: { on: true, text: 'x', url: 'https://x.com' } }; assert.equal(spotLive({ ...p, start: '2026-10-01', end: '2027-04-12' }, '2026-12-24'), true); assert.equal(spotLive({ ...p, end: '2026-12-23' }, '2026-12-24'), false); assert.equal(spotLive({ ...p, start: '2027-01-01' }, '2026-12-24'), false);
  assert.deepEqual(await (await createSpots({ env, db: null }).GET()).json(), { spots: {} });
});

test('a posted post is locked, numbers can have commas, and ending a deal keeps the history', async () => {
  const { jay, a, portal, draft } = await setup(), id = await draft(), pa = person(portal); await pa.send({ do: 'login', code: a.code }); await pa.send({ do: 'answer', id, version: 1, ok: true });
  await jay.send({ do: 'postLive', partner: a.id, id, views: '48,200', postedOn: '2026-12-20' });
  assert.equal((await jay.send({ do: 'savePost', partner: a.id, id, title: 'Recap', caption: 'Something else' })).status, 400);
  const mine = async () => (await pa.look()).body.partner; let p = await mine();
  assert.deepEqual([p.posts[0].numbers.views, p.posts[0].postedOn, p.posts[0].caption, p.posts[0].numbersOn], [48200, '2026-12-20', 'Words', today()]); assert.ok(!('lastLogin' in p));
  assert.equal((await jay.look()).body.partners.find(q => q.id === a.id).lastLogin, today());
  assert.equal((await jay.send({ do: 'deletePartner', id: a.id, name: 'wrong' })).status, 400);
  await jay.send({ do: 'endDeal', id: a.id }); p = await mine(); assert.deepEqual([p.end, p.spot.on, p.live, p.posts.length], [today(), false, false, 1]);
  assert.equal((await jay.send({ do: 'deletePartner', id: a.id, name: 'partner a' })).status, 200); assert.equal((await pa.look()).body.role, 'out');
});
test('links without https in front are fixed, and odd ones are still refused', async () => {
  const { jay, a } = await setup(), pay = v => jay.send({ do: 'savePartner', id: a.id, name: 'A', pay: v });
  assert.equal((await pay('pay.example.com/x')).partners.find(p => p.id === a.id).pay, 'https://pay.example.com/x');
  for (const bad of ['http://example.com', 'javascript:alert(1)', 'data:text/html,x', '//example.com']) assert.equal((await pay(bad)).status, 400, bad);
});

test('logging in with your own code does not reset the guess limit', async () => {
  const { portal, a } = await setup(), g = person(portal, '4.4.4.4'); let blocked = 0;
  for (let i = 0; i < 20; i++) if ((await g.send({ do: 'login', code: i % 5 === 4 ? a.code : 'nope' + i })).status === 429) blocked++;
  assert.equal(blocked, 10);
});
