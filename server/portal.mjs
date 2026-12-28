/* The partner portal. Everything here runs privately on Vercel; the page in site/dist/partners/ only sees what this sends back.
   Two kinds of login share one box: TipoffTalk's own password (PORTAL_ADMIN_PASSWORD) and a private code for each partner.
   Codes and login tokens are only ever stored scrambled (SHA-256), so the database never holds one that works. */
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

const sha = s => createHash('sha256').update(String(s)).digest('hex');
const same = (a, b) => timingSafeEqual(Buffer.from(sha(a)), Buffer.from(sha(b)));
const DAY = 86400, SESSION_DAYS = 30, MAX_IMAGE = 1_500_000, COOKIE = 'tt_portal';
export const today = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);

/* Upstash Redis over HTTPS. Vercel fills in these two settings when the database is connected. */
export function redisStore(env = process.env) {
  const url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL, token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return async (...cmd) => {
    const r = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(cmd.map(String)), signal: AbortSignal.timeout(8000) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d.error) throw new Error('Database error');
    return d.result;
  };
}
/* The same commands kept in memory, for tests and for trying the portal on your own computer. */
export function memoryStore() {
  const m = new Map(), live = k => { const v = m.get(k); if (v?.until && v.until <= Date.now()) { m.delete(k); return undefined; } return v; };
  const hash = k => { if (!live(k)) m.set(k, { v: new Map() }); return m.get(k).v; };
  const run = {
    GET: k => live(k)?.v ?? null, SET: (k, v, ex, s) => { m.set(k, { v, until: ex === 'EX' ? Date.now() + s * 1000 : 0 }); return 'OK'; },
    DEL: (...ks) => ks.filter(k => m.delete(k)).length, INCR: k => { const o = live(k) || { v: '0' }; o.v = String(Number(o.v) + 1); m.set(k, o); return Number(o.v); },
    EXPIRE: (k, s) => { const o = live(k); if (o) o.until = Date.now() + s * 1000; return o ? 1 : 0; },
    HSET: (k, f, v) => { hash(k).set(f, v); return 1; }, HGET: (k, f) => hash(k).get(f) ?? null, HDEL: (k, f) => (hash(k).delete(f) ? 1 : 0),
    HINCRBY: (k, f, n) => { const v = Number(hash(k).get(f) || 0) + Number(n); hash(k).set(f, String(v)); return v; }, HGETALL: k => [...hash(k)].flat(),
  };
  return async (cmd, ...args) => run[cmd](...args.map(String));
}

class Stop extends Error { constructor(status, text) { super(text); this.status = status; } }
const text = (v, max, name, need) => { const s = String(v ?? '').trim(); if (need && !s) throw new Stop(400, `Add ${name}.`); if (s.length > max) throw new Stop(400, `${name[0].toUpperCase() + name.slice(1)} is too long. Keep it under ${max} characters.`); return s; };
const link = (v, name) => { let s = text(v, 500, name); if (!s) return ''; if (/^[a-z0-9-]+(\.[a-z0-9-]+)+([/?#]|$)/i.test(s)) s = 'https://' + s; // people leave off the https://
  let u; try { u = new URL(s); } catch {} if (u?.protocol !== 'https:') throw new Stop(400, `${name[0].toUpperCase() + name.slice(1)} has to start with https://`); return u.href; };
const date = (v, name) => { const s = String(v ?? '').trim(); if (s && (!/^\d{4}-\d\d-\d\d$/.test(s) || Number.isNaN(Date.parse(s)))) throw new Stop(400, `Check ${name}.`); return s; };
const count = v => { if (v === '' || v === null || v === undefined) return null; const n = Number(String(v).replace(/[,\s]/g, '')); if (!Number.isInteger(n) || n < 0 || n > 1e10) throw new Stop(400, 'Type whole numbers, like 48200.'); return n; };
const newCode = () => { const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let s = ''; while (s.length < 16) for (const b of randomBytes(24)) if (b < 248 && s.length < 16) s += abc[b % 31]; return 'TT-' + s.match(/.{4}/g).join('-'); };
const cleanCode = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const TEAMS = new Set('ATL BOS BKN CHA CHI CLE DAL DEN DET GS HOU IND LAC LAL MEM MIA MIL MIN NO NY OKC ORL PHI PHX POR SAC SA TOR UTAH WSH'.split(' '));
export const POST_NUMBERS = ['views', 'likes', 'comments', 'shares', 'saves', 'taps'];

export const pairs = l => Object.fromEntries(Array.from({ length: (l || []).length / 2 }, (_, i) => [l[2 * i], l[2 * i + 1]]));
const all = async (db, key) => Object.values(pairs(await db('HGETALL', key))).map(v => JSON.parse(v));
export const partners = db => all(db, 'partners');
/* A partner's spot shows only while it's switched on and inside the dates of the deal. */
export const spotLive = (p, now = today()) => !!(p.spot?.on && p.team && p.spot.text && p.spot.url && (!p.start || p.start <= now) && (!p.end || p.end >= now));

export function createPortal({ env = process.env, db = redisStore(env) } = {}) {
  const admin = env.PORTAL_ADMIN_PASSWORD || '', ready = !!db && admin.length >= 12;
  const reply = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', ...headers } });
  const cookie = (v, age) => `${COOKIE}=${v}; Path=/api/portal; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`;
  const tokenOf = req => (req.headers.get('cookie') || '').match(/(?:^|;\s*)tt_portal=([a-f0-9]{64})(?:;|$)/)?.[1];

  async function whoIs(req) {
    const token = tokenOf(req), s = token && await db('GET', 'login:' + sha(token));
    if (!s) return null;
    const who = JSON.parse(s);
    // Changing the password, or giving a partner a new code, logs the old one out everywhere.
    if (who.admin) return who.mark === sha('mark' + admin) ? who : null;
    const p = await getPartner(who.id);
    return p && p.code === who.mark ? { id: p.id } : null;
  }
  const getPartner = async id => { const v = id && await db('HGET', 'partners', id); return v ? JSON.parse(v) : null; };
  const putPartner = p => db('HSET', 'partners', p.id, JSON.stringify(p));
  const getPost = async (pid, id) => { const v = id && await db('HGET', 'posts:' + pid, id); if (!v) throw new Stop(404, 'That post is gone.'); return JSON.parse(v); };
  const putPost = (pid, x) => db('HSET', 'posts:' + pid, x.id, JSON.stringify({ ...x, at: new Date().toISOString() }));

  async function login(req, { code }) {
    const ip = req.headers.get('x-real-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown', key = 'tries:' + sha(ip);
    const n = await db('INCR', key); if (n === 1) await db('EXPIRE', key, 900);
    if (n > 10) throw new Stop(429, 'Too many tries. Wait 15 minutes.');
    let who = null;
    if (same(code ?? '', admin)) who = { admin: true, mark: sha('mark' + admin) };
    else { const mark = sha(cleanCode(code)), p = (await partners(db)).find(x => x.code && x.code === mark); if (p) { who = { id: p.id, mark }; await putPartner({ ...p, lastLogin: today() }); } }
    if (!who) throw new Stop(401, "That code didn't work.");
    // The count is never cleared by a good login, or a partner could use their own code to keep guessing at someone else's.
    const token = randomBytes(32).toString('hex');
    await db('SET', 'login:' + sha(token), JSON.stringify(who), 'EX', SESSION_DAYS * DAY);
    return [who, cookie(token, SESSION_DAYS * DAY)];
  }

  /* What one partner's page needs. Never includes the scrambled code, or anything about another partner. */
  async function partnerView(p, forAdmin) {
    const [posts, taps, views] = await Promise.all([all(db, 'posts:' + p.id), db('HGETALL', 'taps:' + p.id), db('HGETALL', 'seen:' + p.id)]);
    const { code, lastLogin, ...open } = p;
    return { ...open, ...(forAdmin && { hasCode: !!code, lastLogin: lastLogin || '' }), live: spotLive(p), posts: posts.sort((a, b) => (b.when || b.at).localeCompare(a.when || a.at)), taps: pairs(taps), seen: pairs(views) };
  }
  async function view(who) {
    if (!who) return { ready, role: 'out' };
    if (who.admin) return { ready, role: 'admin', partners: await Promise.all((await partners(db)).sort((a, b) => a.name.localeCompare(b.name)).map(p => partnerView(p, true))) };
    return { ready, role: 'partner', partner: await partnerView(await getPartner(who.id)) };
  }

  const ownerOnly = {
    async savePartner(b) {
      const old = b.id ? await getPartner(b.id) : null; if (b.id && !old) throw new Stop(404, 'That partner is gone.');
      const team = b.team ? String(b.team) : ''; if (team && !TEAMS.has(team)) throw new Stop(400, 'Pick a team.');
      const p = { id: old?.id || randomBytes(8).toString('hex'), code: old?.code || '', lastLogin: old?.lastLogin || '', name: text(b.name, 60, 'a name', true), team, deal: text(b.deal, 80, 'the deal'), start: date(b.start, 'the start date'), end: date(b.end, 'the end date'), terms: text(b.terms, 600, 'the terms'), pay: link(b.pay, 'the payment link'), paid: !!b.paid, promised: count(b.promised), spot: { on: !!b.spotOn, button: text(b.spotButton, 28, 'the button'), text: text(b.spotText, 120, 'the line on the team page'), url: link(b.spotUrl, 'the partner link') } };
      if (p.start && p.end && p.end < p.start) throw new Stop(400, 'The deal ends before it starts.');
      if (p.spot.on && !(team && p.spot.text && p.spot.url)) throw new Stop(400, 'To show them on a team page, pick a team and add a line and a link.');
      if (p.spot.on && (await partners(db)).some(x => x.id !== p.id && x.team === team && x.spot?.on)) throw new Stop(400, 'Another partner already has that team page. Switch theirs off first.');
      await putPartner(p); return { id: p.id };
    },
    async newCode(b) { const p = await getPartner(b.id); if (!p) throw new Stop(404, 'That partner is gone.'); const code = newCode(); p.code = sha(cleanCode(code)); await putPartner(p); return { code }; },
    /* Ending a deal keeps every post and number. Deleting wipes them, so the name has to be typed out. */
    async endDeal(b) { const p = await getPartner(b.id); if (!p) throw new Stop(404, 'That partner is gone.'); if (!p.end || p.end > today()) p.end = p.start && p.start > today() ? p.start : today(); p.spot = { ...p.spot, on: false }; await putPartner(p); return {}; },
    async deletePartner(b) { const p = await getPartner(b.id); if (!p) throw new Stop(404, 'That partner is gone.'); if (String(b.name ?? '').trim().toLowerCase() !== p.name.toLowerCase()) throw new Stop(400, "That name doesn't match, so nothing was deleted."); for (const x of await all(db, 'posts:' + p.id)) await db('DEL', 'image:' + x.id); await db('HDEL', 'partners', p.id); await db('DEL', 'posts:' + p.id, 'taps:' + p.id, 'seen:' + p.id); return {}; },
    /* A changed draft always goes back to "waiting", so nobody's OK covers something they haven't seen. */
    async savePost(b) {
      const p = await getPartner(b.partner); if (!p) throw new Stop(404, 'That partner is gone.');
      const old = b.id ? await getPost(p.id, b.id) : null, id = old?.id || randomBytes(8).toString('hex');
      if (old?.status === 'posted') throw new Stop(400, "This one is already up, so what they approved can't be changed.");
      const x = { id, version: (old?.version || 0) + 1, status: 'waiting', notes: old?.notes || [], title: text(b.title, 100, 'a title', true), caption: text(b.caption, 2200, 'the caption'), when: date(b.when, 'the post date'), link: link(b.link, 'the video link'), image: old?.image || '', url: old?.url || '', numbers: {} };
      if (b.image) {
        const m = String(b.image).match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+=*)$/);
        if (!m) throw new Stop(400, 'Use a JPG, PNG or WebP picture.'); if (m[2].length > MAX_IMAGE) throw new Stop(400, 'That picture is too big.');
        await db('SET', 'image:' + id, `${m[1]};${m[2]}`); x.image = m[1];
      }
      if (old && !b.image && ['title', 'caption', 'when', 'link'].every(k => x[k] === old[k])) { x.version = old.version; x.status = old.status; }
      await putPost(p.id, x); return { id };
    },
    async postLive(b) {
      const x = await getPost(b.partner, b.id); if (!['approved', 'posted'].includes(x.status)) throw new Stop(400, "They haven't approved this one yet.");
      x.url = link(b.url, 'the Instagram link'); x.numbers = Object.fromEntries(POST_NUMBERS.map(k => [k, count(b[k])]).filter(([, v]) => v !== null)); x.numbersOn = Object.keys(x.numbers).length ? today() : ''; x.postedOn = date(b.postedOn, 'the day it went up') || x.postedOn || today(); x.status = 'posted'; await putPost(b.partner, x); return {};
    },
    async deletePost(b) { await getPost(b.partner, b.id); await db('HDEL', 'posts:' + b.partner, b.id); await db('DEL', 'image:' + b.id); return {}; },
  };
  const partnerOnly = {
    async answer(b, who) {
      const x = await getPost(who.id, b.id);
      if (x.status === 'posted') throw new Stop(400, 'This one is already up.');
      if (Number(b.version) !== x.version) throw new Stop(409, 'This draft just changed. Take another look first.');
      const note = text(b.note, 1000, 'your note', !b.ok);
      x.status = b.ok ? 'approved' : 'changes'; x.notes = [...x.notes, { ok: !!b.ok, text: note, at: new Date().toISOString(), version: x.version }].slice(-50); await putPost(who.id, x); return {};
    },
  };

  async function GET(req) {
    try {
      const image = new URL(req.url).searchParams.get('image');
      if (!ready) return reply({ ready, role: 'out' });
      const who = await whoIs(req);
      if (image === null) return reply(await view(who));
      const owner = new URL(req.url).searchParams.get('partner') || '', pid = who?.admin ? owner : who?.id;
      if (!pid || !/^[a-f0-9]{16}$/.test(image)) return reply({ error: 'Not found' }, 404);
      await getPost(pid, image); // only works if the post belongs to them
      const [type, data] = String(await db('GET', 'image:' + image) || '').split(';');
      return data ? new Response(Buffer.from(data, 'base64'), { headers: { 'Content-Type': type, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } }) : reply({ error: 'Not found' }, 404);
    } catch (e) { return e instanceof Stop ? reply({ error: e.message }, e.status) : reply({ error: "The portal isn't answering. Try again in a minute." }, 502); }
  }
  async function POST(req) {
    try {
      if (!ready) throw new Stop(503, "The portal isn't open yet.");
      // Only this site's own page may send changes.
      const from = req.headers.get('origin'), host = req.headers.get('x-forwarded-host') || req.headers.get('host');
      if (!from || new URL(from).host !== host || !/^application\/json/.test(req.headers.get('content-type') || '')) throw new Stop(403, 'Not allowed.');
      const raw = await req.text(); if (raw.length > MAX_IMAGE + 50_000) throw new Stop(413, 'That picture is too big.');
      let b; try { b = JSON.parse(raw); } catch {} if (!b || typeof b !== 'object') throw new Stop(400, 'Try that again.');
      if (b.do === 'login') { const [who, set] = await login(req, b); return reply(await view(who), 200, { 'Set-Cookie': set }); }
      const who = await whoIs(req), token = tokenOf(req);
      if (b.do === 'logout') { if (token) await db('DEL', 'login:' + sha(token)); return reply({ ready, role: 'out' }, 200, { 'Set-Cookie': cookie('', 0) }); }
      if (!who) throw new Stop(401, 'Log in again.');
      const jobs = who.admin ? ownerOnly : partnerOnly; if (!Object.hasOwn(jobs, b.do)) throw new Stop(403, 'Not allowed.');
      const done = await jobs[b.do](b, who);
      return reply({ ...(await view(who)), done });
    } catch (e) { return e instanceof Stop ? reply({ error: e.message }, e.status) : reply({ error: "The portal isn't answering. Try again in a minute." }, 502); }
  }
  return { GET, POST };
}

/* Public side: which partner shows on which team page, plus simple counts. No cookies, no tracking of people. */
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|curl|wget|python|monitor/i;
/* Partners trust these numbers, so one connection can only add 20 a day to each. Phones already count themselves once a day,
   and lots of people can share one mobile connection, which is why it isn't 1. The address is scrambled and forgotten after a day. */
const DAILY_CAP = 20;
const underCap = async (db, req, kind, id) => {
  const ip = req.headers.get('x-real-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown', key = `cap:${kind}:${id}:${today()}:${sha(id + ip)}`, n = await db('INCR', key);
  if (n === 1) await db('EXPIRE', key, 86400);
  return n <= DAILY_CAP;
};
export function createSpots({ env = process.env, db = redisStore(env) } = {}) {
  const live = async () => (await partners(db)).filter(p => spotLive(p));
  return {
    async GET() {
      let spots = {};
      try { if (db) spots = Object.fromEntries((await live()).map(p => [p.team, { id: p.id, name: p.name, text: p.spot.text, button: p.spot.button || '', url: `/api/go?p=${p.id}` }])); } catch { return Response.json({ spots }, { status: 502, headers: { 'Cache-Control': 'no-store' } }); }
      return Response.json({ spots }, { headers: { 'Cache-Control': 'public, max-age=0, s-maxage=60' } });
    },
    async POST(req) {
      try { const id = new URL(req.url).searchParams.get('p') || ''; if (db && /^[a-f0-9]{16}$/.test(id) && !BOT.test(req.headers.get('user-agent') || 'bot') && (await live()).some(p => p.id === id) && await underCap(db, req, 'seen', id)) await db('HINCRBY', 'seen:' + id, today(), 1); } catch {}
      return new Response(null, { status: 204 });
    },
    async go(req) {
      const home = new Response(null, { status: 302, headers: { Location: '/', 'Cache-Control': 'no-store' } });
      try {
        const q = new URL(req.url).searchParams, id = q.get('p') || '', p = db && (await live()).find(x => x.id === id); if (!p) return home;
        if (!q.has('again') && !BOT.test(req.headers.get('user-agent') || 'bot')) try { if (await underCap(db, req, 'taps', id)) await db('HINCRBY', 'taps:' + id, today(), 1); } catch {}
        const to = new URL(p.spot.url); for (const [k, v] of [['utm_source', 'tipofftalk'], ['utm_medium', 'partner']]) if (!to.searchParams.has(k)) to.searchParams.set(k, v);
        return new Response(null, { status: 302, headers: { Location: to.href, 'Cache-Control': 'no-store', 'Referrer-Policy': 'origin' } });
      } catch { return home; }
    },
  };
}
