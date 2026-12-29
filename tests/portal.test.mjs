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
/* A database that answers a little late, in any order, like the real one does. */
const slow = db => async (...a) => { await new Promise(r => setTimeout(r, Math.random() * 3)); const v = await db(...a); await new Promise(r => setTimeout(r, Math.random() * 3)); return v; };
test('saves that land at the same time all count', async () => {
  const { db, a, b, draft } = await setup(), portal = createPortal({ env, db: slow(db) }), jay = person(portal, '5.5.5.5'), pa = person(portal, '5.5.5.6'); await jay.send({ do: 'login', code: PASS });
  const save = more => jay.send({ do: 'savePartner', id: a.id, ...more }), mine = async () => (await jay.look()).body.partners.find(p => p.id === a.id);
  // Two phones editing different boxes, and a new code, all at once.
  const [, , code] = await Promise.all([save({ deal: 'Full season' }), save({ terms: 'Two posts a month' }), jay.send({ do: 'newCode', id: a.id }), save({ promised: '12' }), save({ paid: true })]);
  let p = await mine(); assert.deepEqual([p.deal, p.terms, p.promised, p.paid, p.name, p.spot.on], ['Full season', 'Two posts a month', 12, true, 'Partner A', true]);
  await Promise.all([pa.send({ do: 'login', code: code.done.code }), save({ deal: 'Half season' })]); p = await mine(); assert.deepEqual([p.deal, p.lastLogin, (await pa.look()).body.role], ['Half season', today(), 'partner']);
  // Two people answering one draft: both notes are kept.
  const id = await draft(); await Promise.all([pa.send({ do: 'answer', id, version: 1, ok: false, note: 'One' }), pa.send({ do: 'answer', id, version: 1, ok: false, note: 'Two' })]);
  assert.deepEqual((await mine()).posts.find(x => x.id === id).notes.map(n => n.text).sort(), ['One', 'Two']);
  // An OK and an edit at once: the OK never sticks to words they didn't see.
  for (let i = 0; i < 8; i++) { const d = await draft(), [ok] = await Promise.all([pa.send({ do: 'answer', id: d, version: 1, ok: true }), jay.send({ do: 'savePost', partner: a.id, id: d, caption: 'Changed ' + i })]), x = (await mine()).posts.find(y => y.id === d); assert.deepEqual([x.caption, x.status, x.version], ['Changed ' + i, 'waiting', 2]); assert.ok([200, 409].includes(ok.status)); }
  // Two partners can't both take one team page.
  await save({ spotOn: false }); await jay.send({ do: 'savePartner', id: b.id, team: 'TOR', spotOn: false });
  await Promise.all([save({ spotOn: true }), jay.send({ do: 'savePartner', id: b.id, spotOn: true })]); assert.ok((await jay.look()).body.partners.filter(x => x.live).length <= 1);
  // Deleting wins. A late save doesn't bring half a partner back.
  await Promise.all([jay.send({ do: 'deletePartner', id: a.id, name: 'Partner A' }), save({ deal: 'Late' }), pa.send({ do: 'login', code: code.done.code })]);
  await save({ deal: 'Later' }); assert.equal((await jay.look()).body.partners.some(x => x.id === a.id), false);
});
test('a new picture replaces the old one everywhere', async () => {
  const { db, jay, a, draft } = await setup(), id = await draft(), key = async () => { const x = (await jay.look()).body.partners.find(p => p.id === a.id).posts.find(p => p.id === id); return `image:${id}:${x.pic}`; }, first = await key();
  await draft({ id, image: 'data:image/png;base64,' + Buffer.from('second').toString('base64') }); assert.equal(await db('GET', first), null);
  assert.equal((await jay.look(`?image=${id}&partner=${a.id}`)).body.toString(), 'second');
  const second = await key(); await jay.send({ do: 'deletePost', partner: a.id, id }); assert.equal(await db('GET', second), null);
});
test("opening a partner's link keeps TipoffTalk logged in", async () => {
  const { portal, jay, a, b } = await setup(), before = jay.cookie();
  const r = await jay.send({ do: 'login', code: a.code }); assert.deepEqual([r.status, r.role, r.preview, r.set], [200, 'admin', a.id, null]);
  assert.equal(jay.cookie(), before); assert.equal((await jay.look()).body.role, 'admin'); assert.equal((await jay.look()).body.partners.find(p => p.id === a.id).lastLogin, ''); // looking isn't them logging in
  assert.equal((await jay.send({ do: 'answer', id: 'x', version: 1, ok: true })).status, 403); // and can't answer for them
  // A partner opening another link still just switches, and is never handed the admin side.
  const p = person(portal); await p.send({ do: 'login', code: a.code }); const q = await p.send({ do: 'login', code: b.code }); assert.deepEqual([q.role, q.partner.name, q.preview], ['partner', 'Partner B', undefined]);
});
test('a brand can write in, only TipoffTalk can read it, and "sent" always means saved', async () => {
  const { portal, jay, a, db } = await setup(), note = { do: 'ask', name: 'Sam', brand: 'Your brand', contact: 'sam@example.com', want: 'team', team: 'TOR', note: 'Hello <b>there</b>' }, s = person(portal, '6.6.6.6'), look = async () => (await jay.look()).body.asks;
  const r = await s.send(note); assert.deepEqual([r.status, r.sent, r.set, r.role], [200, true, null, undefined]);
  const [x] = await look(); assert.deepEqual([x.brand, x.contact, x.want, x.team, x.note], ['Your brand', 'sam@example.com', 'team', 'TOR', 'Hello <b>there</b>']);
  const pa = person(portal); await pa.send({ do: 'login', code: a.code }); for (const p of [s, pa]) assert.ok(!JSON.stringify((await p.look()).body).includes('sam@')); for (const p of [s, pa]) assert.ok([401, 403].includes((await p.send({ do: 'deleteAsk', id: x.id })).status));
  // Wrong or missing things are turned away out loud, and so is anything in the box people can't see.
  for (const bad of [{ name: '' }, { brand: ' ' }, { note: '' }, { contact: '' }, { contact: 'not a contact' }, { contact: 'a@b.com?bcc=c@d.com' }, { note: 'x'.repeat(1001) }, { name: 'x'.repeat(61) }, { website: 'https://spam.test' }]) { const q = await s.send({ ...note, ...bad }); assert.equal(q.status, 400, JSON.stringify(bad)); assert.ok(q.error && !q.sent); }
  assert.equal((await s.send(note, { origin: 'https://evil.test' })).status, 403); assert.equal((await look()).length, 1);
  await s.send({ ...note, contact: 'https://www.instagram.com/some.brand/?hl=en', want: 'nope', team: 'XYZ' }); const y = (await look()).find(q => q.id !== x.id); assert.deepEqual([y.contact, y.want, y.team], ['@some.brand', '', '']);
  // Five an hour from one place, then it says so.
  for (let i = 0; i < 3; i++) assert.equal((await s.send(note)).status, 200); const no = await s.send(note); assert.equal(no.status, 429); assert.match(no.error, /Instagram/); assert.equal((await look()).length, 5); assert.equal((await person(portal, '6.6.6.7').send(note)).status, 200);
  await jay.send({ do: 'deleteAsk', id: x.id }); assert.ok(!(await look()).some(q => q.id === x.id));
  // No database, a broken one, or a full inbox never answers "sent".
  const none = await person(createPortal({ env, db: null })).send(note); assert.equal(none.status, 503); assert.match(none.error, /can't send messages yet.*Instagram/);
  const lost = await person(createPortal({ env, db: async (c, ...v) => (c === 'HSET' ? 1 : db(c, ...v)) }), '6.6.6.8').send(note); assert.ok(lost.status === 502 && !lost.sent);
  for (let i = 0; i < 300; i++) await db('HSET', 'asks', 'f' + i, JSON.stringify({ at: '' })); const full = await person(portal, '6.6.6.9').send(note); assert.equal(full.status, 503); assert.match(full.error, /full/);
});
test('audience numbers are only what was typed, with the day it was typed', async () => {
  const { portal, jay, a } = await setup(), s = person(portal), seen = async () => (await s.look()).body;
  assert.deepEqual(await seen(), { ready: true, role: 'out', audience: [] }); // nothing about partners either
  await jay.send({ do: 'saveAudience', followers: '12,345', story: '', price: '9' }); assert.deepEqual((await seen()).audience, [{ k: 'followers', n: 12345, on: today() }]);
  assert.equal((await jay.send({ do: 'saveAudience', reach: 'lots' })).status, 400);
  await Promise.all([jay.send({ do: 'saveAudience', views: '10' }), jay.send({ do: 'saveAudience', reach: '20' })]); assert.deepEqual((await seen()).audience.map(x => x.k), ['followers', 'reach', 'views']);
  await jay.send({ do: 'saveAudience', followers: '' }); assert.deepEqual((await seen()).audience.map(x => x.k), ['reach', 'views']);
  const pa = person(portal); await pa.send({ do: 'login', code: a.code }); assert.equal((await pa.send({ do: 'saveAudience', followers: 1 })).status, 403); assert.equal((await s.send({ do: 'saveAudience', followers: 1 })).status, 401);
});
test('a paid spot can carry an offer and a code', async () => {
  const { db, jay, a } = await setup(), save = more => jay.send({ do: 'savePartner', id: a.id, ...more });
  await save({ spotOffer: '15% off your first order', spotPromo: 'YOURCODE-15' }); assert.equal((await save({ spotPromo: 'two words' })).status, 400); assert.equal((await save({ spotOffer: 'x'.repeat(81) })).status, 400);
  const { spots } = await (await createSpots({ env, db }).GET()).json(); assert.deepEqual([spots.TOR.offer, spots.TOR.promo, spots.PHX.offer], ['15% off your first order', 'YOURCODE-15', '']);
});
test('the public page never makes up a number, a price or a partner, and paid spots say so', async () => {
  const { readFile } = await import('node:fs/promises'), read = f => readFile(new URL('../site/dist/' + f, import.meta.url), 'utf8'), sell = await read('partners/sell.js');
  assert.ok(!/\$\s?\d|\d[\d,.]*\s?[KM]?\+?\s*(followers|views|fans|brands|partners)/i.test(sell)); assert.ok(!/partners\.map|ME\.partners/.test(sell));
  assert.match((await read('team.js')).match(/const spotBand = .*/)[0], /Paid partnership/); assert.match(sell, /const paid = '<small>Paid partnership<\/small>'/);
});
