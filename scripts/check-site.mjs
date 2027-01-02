// Is it safe to send the link? Opens every page and tab on a phone-size screen and prints one plain line per problem.
//
//   npm run check-site               start a check (saved feeds, no internet needed). Stops itself after 50 seconds.
//   npm run check-site -- --more     carry on where it stopped. Repeat until it says "Finished".
//   npm run check-site -- --all      do all of it in one go, however long it takes
//   npm run check-site -- --only game         just the pages whose address contains "game"
//   npm run check-site -- --scene quiet       one kind of day: night (games on), quiet (no games) or summer (off-season)
//   npm run check-site -- --live     real feeds and photos instead of the saved ones
//   npm run check-site -- --url https://...   a link that's already up (add --live for its real data)
//   npm run check-site -- --save     keep a copy of any feed the site asks for that isn't saved yet (needs the internet)
//   --out FOLDER  where the contact sheet goes    --seconds N  how long one part may take
//
// It ends with 0 when everything passed, 1 when something is broken and 2 when there is more to check.
// The page list comes from the site itself: every page in app.js, then every kind of link found on those pages.
// It never sends anything: form posts and view counts are stopped before they leave the browser.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { answer as everAnswer, askFrom } from '../server/ever.mjs';
import { EXAMPLES, SCENES, feedAnswer, feedName, instagram, league, months, nightFeed, recent, save } from './check-site-feeds.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url)), PHONE = { width: 390, height: 844 }, TABS = 3;
const words = process.argv.slice(2), flag = n => words.includes('--' + n), value = (n, d) => (flag(n) ? words[words.indexOf('--' + n) + 1] : d);
const live = flag('live'), out = value('out', join(tmpdir(), 'check-site-' + createHash('sha1').update(ROOT).digest('hex').slice(0, 8)));
const only = value('only', ''), scenes = live ? ['live'] : value('scene') ? [value('scene')] : Object.keys(SCENES);
const seconds = flag('all') ? Infinity : Number(value('seconds', 50)), began = Date.now(), timeLeft = () => seconds * 1000 - (Date.now() - began);
if (!live && !scenes.every(s => SCENES[s])) stop(`There is no scene called ${scenes[0]}. Use ${Object.keys(SCENES).join(', ')}.`);
function stop(text) { console.log(text); process.exit(1); }

let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { stop("Playwright isn't installed on this computer, so nothing was checked."); }

/* What has been checked so far is kept between parts, and thrown away when the site's files change. */
const stamp = (dir, all = []) => { for (const f of readdirSync(dir, { withFileTypes: true })) f.isDirectory() ? stamp(join(dir, f.name), all) : all.push(f.name + statSync(join(dir, f.name)).mtimeMs); return all; };
const version = createHash('sha1').update(JSON.stringify([stamp(join(ROOT, 'site/dist')), stamp(join(ROOT, 'scripts')), only, scenes, live, value('url')])).digest('hex');
const book = join(out, 'progress.json');
let work = { version, todo: scenes.flatMap(s => [{ scene: s, hash: 'home' }, { scene: s, hash: 'home', fan: true }]), seen: {}, done: [], tapped: {}, paths: {} };
if (flag('more')) {
  const old = existsSync(book) ? JSON.parse(readFileSync(book, 'utf8')) : null;
  if (old?.version === version) work = old; else console.log('The site changed since the last part, so this starts again from the top.');
}
if (!work.done.length) rmSync(join(out, 'shots'), { recursive: true, force: true });
mkdirSync(join(out, 'shots'), { recursive: true });

/* The site, served the way the real one is, with the same safety headers. */
let site = value('url', '').replace(/[/#]+$/, ''), server;
if (!site) {
  const port = Number(process.env.PORT) || await new Promise(done => { const s = createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)); }); });
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/PORTAL|KV_|REDIS|INSTAGRAM/.test(k)));
  server = spawn(process.execPath, [join(ROOT, 'dev-server.mjs')], { cwd: out, env: { ...env, PORT: port }, stdio: ['ignore', 'pipe', 'pipe'] });
  let said = ''; server.stderr.on('data', d => { said += d; });
  await new Promise(ok => { server.stdout.once('data', ok); server.once('exit', () => stop(`The site didn't start.\n${said.trim().split('\n').slice(0, 6).join('\n')}`)); });
  server.removeAllListeners('exit'); process.on('exit', () => server.kill()); for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1)); site = `http://localhost:${port}`;
}
const browser = await chromium.launch(), missing = new Set(), hidden = new Map();

/* Runs before the site's own code: sets the clock, and makes "random" come out the same every time. */
const dayZero = ({ clock, fan }) => {
  if (clock) {
    const Real = Date, off = clock - Real.now();
    window.Date = new Proxy(Real, { construct: (t, a, n) => (a.length ? Reflect.construct(t, a, n) : new t(Real.now() + off)), apply: () => new Real(Real.now() + off).toString(), get: (t, k) => (k === 'now' ? () => Real.now() + off : Reflect.get(t, k)) });
    let seed = 7; Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  }
  if (fan) try { localStorage.setItem('tt-favorite-teams', '["TOR","BOS"]'); localStorage.setItem('tt-saved-stories', JSON.stringify([{ id: '1', title: 'A story saved last week', date: '2026-12-20T12:00:00Z', url: 'https://www.espn.com/nba/', team: 'TOR', player: '', photo: '', credit: '' }])); } catch {}
};
const PHOTO = (w, h) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 100 100"><circle cx="50" cy="38" r="20" fill="#8a8a8a"/><path d="M14 100a36 36 0 0 1 72 0z" fill="#8a8a8a"/></svg>`;

async function answer(route, scene) {
  const r = route.request(), url = r.url(), u = new URL(url), own = url.startsWith(site + '/');
  const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  if (r.method() !== 'GET') return json({});
  if (own && !u.pathname.startsWith('/api/')) return route.continue();
  if (live) return route.continue();
  if (u.pathname === '/api/league') return json(league());
  if (u.pathname === '/api/instagram') { const d = instagram(scene); return d ? json(d) : json({ error: 'off' }, 503); }
  if (u.pathname === '/api/months') return json(months());
  if (u.pathname === '/api/recent') return json(recent());
  if (u.pathname === '/api/night') return json(nightFeed(u.searchParams.get('day')));
  if (u.pathname === '/api/ever') return json(JSON.stringify(everAnswer(askFrom(u.searchParams))));
  if (u.pathname === '/api/spots') return json({ spots: {} });
  if (u.pathname === '/api/portal') return json({ ready: false, role: 'out' });
  if (r.resourceType() === 'image' || u.pathname === '/api/headshot' || /\.(png|jpe?g|webp|svg)$|combiner/.test(u.pathname)) return route.fulfill({ contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: /teamlogos/.test(url) ? PHOTO(500, 500) : PHOTO(1040, 760) });
  if (/espn\.com$/.test(u.hostname)) {
    let d = feedAnswer(url, scene);
    if (d === undefined && flag('save')) { const got = await fetch(url).then(x => (x.ok ? x.json() : null)).catch(() => null); if (got) { save(feedName(url), got); d = feedAnswer(url, scene); } }
    if (d !== undefined) return json(d);
  }
  if (!/\/summary$/.test(u.pathname)) missing.add(own ? u.pathname : /espn\.com$/.test(u.hostname) ? feedName(url) : u.hostname);
  return json({}, 404);
}

/* Everything that can be judged from inside the page. Runs in the browser. */
const inspect = () => {
  const bad = [], main = document.querySelector('#main') || document.body, show = el => el.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  const junk = /undefined|NaN|\[object |Invalid Date|\bnull\b|\bInfinity\b/, near = (s, m) => s.slice(Math.max(0, m.index - 30), m.index + 40).trim();
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let text = '';
  while (walk.nextNode()) {
    const n = walk.currentNode, s = n.data.replace(/\s+/g, ' '), el = n.parentElement; if (!s.trim() || /^(SCRIPT|STYLE|TEMPLATE)$/.test(el.tagName) || !show(el)) continue;
    const m = junk.exec(s); if (m) bad.push(`"${m[0].trim()}" on screen: "${near(el.textContent.replace(/\s+/g, ' '), junk.exec(el.textContent.replace(/\s+/g, ' ')) || m)}"`);
    if (main.contains(el)) text += s + ' ';
  }
  for (const el of document.querySelectorAll('body [aria-label], body [alt], body [placeholder], body [title], body input, body textarea, body a[href], body img[src]')) for (const k of ['aria-label', 'alt', 'placeholder', 'title', 'value', 'href', 'src']) {
    const v = k === 'value' ? el.value : el.getAttribute(k), m = typeof v === 'string' && !v.startsWith('data:') && junk.exec(v); if (m) bad.push(`"${m[0]}" in the ${{ href: 'address of a link', src: 'address of a picture', alt: 'description of a picture' }[k] || 'label of a control'}: "${near(v, m)}"`);
  }
  const wide = document.documentElement; scrollTo({ left: 60, top: scrollY, behavior: 'instant' }); const slid = scrollX; scrollTo({ left: 0, top: scrollY, behavior: 'instant' });
  if (slid > 1 || (wide.scrollWidth > innerWidth + 1 && getComputedStyle(wide).overflowX === 'visible' && getComputedStyle(document.body).overflowX === 'visible')) {
    const inRow = el => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowX !== 'visible') return true; return false; };
    const who = [...document.body.querySelectorAll('*')].filter(el => el.getBoundingClientRect().right > innerWidth + 1 && show(el) && !inRow(el)).pop();
    bad.push(`the page scrolls sideways${who ? `, pushed out by <${who.tagName.toLowerCase()}${who.className && typeof who.className === 'string' ? ` class="${who.className.trim().slice(0, 40)}"` : ''}> "${who.textContent.trim().replace(/\s+/g, ' ').slice(0, 30)}"` : ''}`);
  }
  let photos = 0;
  for (const i of document.images) if (i.complete && !i.naturalWidth && i.getAttribute('src')) { if (show(i)) bad.push(`broken picture: ${i.getAttribute('src').slice(0, 90)}`); else if (i.style.visibility === 'hidden') photos++; }
  for (const b of main.querySelectorAll('[data-make], .make')) {
    const name = `graphic button "${b.textContent.trim()}"`, box = b.getBoundingClientRect();
    if (!show(b) || box.width < 8 || box.height < 8) { bad.push(`${name} is in the page but hidden on phones`); continue; }
    if (main.inert || document.querySelector('dialog[open]')) continue;
    b.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
    const r = b.getBoundingClientRect(), at = document.elementFromPoint(Math.min(r.left + r.width / 2, innerWidth - 2), r.top + r.height / 2);
    if (r.left < -1 || r.right > innerWidth + 1) bad.push(`${name} runs off the side of the screen`); else if (at && !b.contains(at)) bad.push(`${name} is covered by <${at.tagName.toLowerCase()}${at.id ? ` id="${at.id}"` : ''}>`);
  }
  return { bad: [...new Set(bad)], text: text.trim(), photos };
};
const waiting = () => { const main = document.querySelector('#main'); return !main ? '' : [...main.querySelectorAll('.wait, .loading, .say, p')].filter(e => e.checkVisibility() && !/n[’']t /.test(e.textContent) && (e.matches('.wait, .loading') || /^(Loading|Reading last)/.test(e.textContent))).map(e => e.textContent.trim().slice(0, 50) || 'an empty loading box')[0] || ''; };

/* Addresses that differ only by which team, player or game they name are one kind of page. All-timers have ids like wlarrybird. */
const shape = hash => hash.split('/').map(p => (/^w[a-z]{6,}$/.test(p) ? 'ID' : /^[a-z]+$/.test(p) ? p : /^[A-Z]{2,4}$/.test(p) ? 'TEAM' : /^\d+$/.test(p) ? 'ID' : /^\w*-\w*$/.test(p) ? 'TWO' : 'CODE')).join('/');
const rank = h => { const i = EXAMPLES.findIndex(x => h.includes(x)); return i < 0 ? 99 : i; };

async function visit(tab, job) {
  const { scene, hash, fan } = job, path = hash.startsWith('/'), found = [], say = x => { if (!found.includes(x)) found.push(x); };
  const context = await browser.newContext({ viewport: PHONE, isMobile: true, hasTouch: true, timezoneId: 'America/Toronto', locale: 'en-US', reducedMotion: 'reduce', serviceWorkers: 'block' });
  await context.route(/^https?:/, r => answer(r, scene).catch(() => {}));
  await context.addInitScript(dayZero, { clock: SCENES[scene]?.clock, fan });
  const page = await context.newPage(), busy = new Set(); let quietAt = Date.now(), now = '';
  const over = r => { busy.delete(r); quietAt = Date.now(); };
  page.on('request', r => { busy.add(r); quietAt = Date.now(); }); page.on('requestfinished', over);
  page.on('requestfailed', r => { over(r); if (r.url().startsWith(site) && !/ABORTED/.test(r.failure()?.errorText)) say(`file didn't load: ${r.url().replace(site, '')}`); });
  page.on('response', r => { const own = r.url().startsWith(site + '/'); if (r.status() < 400) return; if (own && !r.url().includes('/api/')) say(`missing file: ${r.url().replace(site, '')}`); else if (live && r.request().resourceType() === 'fetch' && !r.url().includes('/api/instagram')) /* the site just hides those rows when Instagram isn't connected */ say(`feed answered ${r.status()}: ${r.url().replace(site, '').slice(0, 110)}`); });
  page.on('pageerror', e => say(`script error${now}: ${String(e.message || e).split('\n')[0]}${/\/([\w-]+\.js):(\d+)/.exec(e.stack || '') ? ` (${RegExp.$1} line ${RegExp.$2})` : ''}`));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) say(`error in the console${now}: ${m.text().split('\n')[0].slice(0, 160)}`); });
  page.on('crash', () => say('the browser tab crashed'));
  const settle = async (limit, still = 120) => { const start = Date.now(); let w = ''; for (;;) { w = await page.evaluate(waiting); if (!busy.size && Date.now() - quietAt > still && !w) return ''; if (Date.now() - start > limit) return w || `${busy.size} files`; await page.waitForTimeout(40); } };
  const look = async () => { const r = await page.evaluate(inspect); for (const b of r.bad) say(b + (now && !found.includes(b) ? now : '')); return r; };
  const result = { ...job, id: `${scene}-${work.done.length}-${tab}`, found };
  try {
    await page.goto(site + (path ? hash : '/#' + hash), { waitUntil: 'load', timeout: 20000 });
    const slow = await settle(live ? 15000 : 9000);
    if (slow) say(`still waiting after ${live ? 15 : 9} seconds: ${slow}`);
    // Down the page and back, so pictures that only load when you reach them do.
    await page.evaluate(async () => { for (let y = 0; y < Math.min(document.documentElement.scrollHeight, 16000); y += 700) { scrollTo({ top: y, behavior: 'instant' }); await new Promise(r => setTimeout(r, 12)); } scrollTo({ top: 0, behavior: 'instant' }); });
    await settle(live ? 8000 : 3000, 80);
    const got = await look(); await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    const about = await page.evaluate(() => { const list = (q, f) => [...document.querySelectorAll(q)].map(f); let names = null, landed = ''; try { names = Object.keys(pages); landed = state.page; } catch {} return { names, landed, title: document.title, h1: !!document.querySelector('h1'), hashes: list('a[href]', a => (a.origin === location.origin && a.pathname === location.pathname && !document.getElementById(a.hash.slice(1)) ? decodeURIComponent(a.hash.slice(1)) || '(nothing)' : '')).filter(Boolean), paths: list('a[href]', a => (a.origin === location.origin && a.pathname !== location.pathname ? a.pathname + a.search : '')).filter(Boolean), here: !!document.querySelector(`#main a[href="${CSS.escape(location.hash).replace(/\\/g, '\\\\')}"][aria-current]`) }; });
    Object.assign(result, { text: createHash('sha1').update(got.text).digest('hex'), landed: about.landed, here: about.here, links: [...new Set(about.hashes)] });
    if (got.photos) hidden.set(hash, got.photos);
    const shot = await page.screenshot({ type: 'jpeg', quality: 60, fullPage: true, clip: { x: 0, y: 0, width: PHONE.width, height: Math.min(await page.evaluate(() => document.documentElement.scrollHeight), 12000) } });
    writeFileSync(join(out, 'shots', result.id + '.jpg'), shot);
    const ink = await page.evaluate(async b64 => {
      const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), i = await createImageBitmap(new Blob([bytes], { type: 'image/jpeg' })), w = 98, h = Math.round(i.height / 4), c = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
      c.drawImage(i, 0, 0, w, h); const d = c.getImageData(0, 0, w, h).data; let lit = 0, first = 0, run = 0, most = 0, at = 0;
      for (let y = 0; y < h; y++) { let n = 0; for (let x = 0; x < w; x++) { const p = (y * w + x) * 4; if (d[p] + d[p + 1] + d[p + 2] > 110) n++; } lit += n; if (y < 211) first += n; if (n) run = 0; else if (++run > most) { most = run; at = y - run; } }
      return { first: first / (w * Math.min(h, 211)), gap: most * 4, at: at * 4 };
    }, shot.toString('base64'));
    if (got.text.length < 15 || ink.first < .004) say(got.text.length < 15 ? 'the page is blank' : 'the first screen is black'); else if (ink.gap > PHONE.height) say(`a whole screen of empty black, ${ink.at} pixels down`);
    if (!about.title.trim()) say('no page title'); else if (!path && about.landed !== 'home' && about.title === 'TipoffTalk') say('no page title of its own, it just says TipoffTalk'); else if (/undefined|null|NaN/.test(about.title)) say(`page title reads "${about.title}"`);
    if (!about.h1) say('no main heading on the page');

    // A link to a spot on the same page has to stay on that page.
    if (about.landed) for (const id of await page.evaluate(() => [...new Set([...document.querySelectorAll('a[href^="#"]')].map(a => a.hash.slice(1)).filter(h => h && document.getElementById(h)))])) {
      const went = await page.evaluate(async id => { const was = [state.page, state.arg].join(); document.querySelector(`a[href="#${CSS.escape(id)}"]`).click(); await new Promise(r => setTimeout(r, 120)); return [state.page, state.arg].join() === was ? '' : state.page; }, id);
      if (went) { say(`dead link: #${id} should move down the page, but it opens the ${went} page`); await page.evaluate(h => { location.hash = h; }, hash); await settle(4000); }
    }

    // Every tab and filter on the page gets a tap. One already tapped on the same kind of page is skipped.
    if (!path && !fan) {
      const tabs = await page.evaluate(() => { const count = new Map(); return [...document.querySelectorAll('#main .pick button[aria-pressed="false"]:not([disabled]), #main [role="tab"][aria-selected="false"]')].filter(b => b.checkVisibility()).flatMap(b => { const n = (count.get(b.parentElement) || 0) + 1; count.set(b.parentElement, n); const at = [...b.attributes].filter(a => a.name.startsWith('data-')).map(a => `[${a.name}="${CSS.escape(a.value)}"]`).join(''); return at && n <= 7 ? [{ at, label: b.textContent.trim() }] : []; }); });
      for (const t of tabs) {
        const key = [scene, about.landed, t.at].join(' '); if (work.tapped[key]) continue; work.tapped[key] = hash; now = `, after tapping "${t.label}"`;
        if (!await page.evaluate(at => { const b = document.querySelector('#main ' + at); b?.click(); return !!b; }, t.at)) continue;
        const stuck = await settle(live ? 12000 : 5000, 60); if (stuck) say(`still waiting${now}: ${stuck}`);
        if ((await look()).text.length < 15) say('the page is blank' + now);
      }
      if (hash === 'home') { // the menu and the search box
        now = ', with the menu open'; if (await page.evaluate(() => { const m = document.querySelector('#menu'); if (!m?.checkVisibility()) return false; m.click(); return true; })) { await page.waitForTimeout(150); await look(); await page.goBack().catch(() => {}); await page.waitForTimeout(150); }
        now = ', with search open'; if (await page.evaluate(() => { const b = [...document.querySelectorAll('#search-top, #search-open')].find(x => x.checkVisibility()); b?.click(); return !!b; })) { await page.waitForTimeout(200); for (const q of ['tor', 'lebron', 'zzzz']) { await page.evaluate(v => { const i = document.querySelector('dialog[open] input'); if (i) { i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); } }, q); await settle(4000); await look(); } }
      }
    }
    return { result, about };
  } catch (e) { say(`the page didn't open: ${String(e.message).split('\n')[0]}`); return { result }; } finally { await context.close(); }
}

/* All 30 teams, every tab, in one go: the salaries and picks behind them are different for each. */
async function everyTeam(tab, job) {
  const found = [], context = await browser.newContext({ viewport: PHONE, isMobile: true, timezoneId: 'America/Toronto', locale: 'en-US', reducedMotion: 'reduce' });
  await context.route(/^https?:/, r => answer(r, job.scene).catch(() => {})); await context.addInitScript(dayZero, { clock: SCENES[job.scene]?.clock });
  const page = await context.newPage(); let where = ''; page.on('pageerror', e => found.push(`script error on ${where}: ${String(e.message).split('\n')[0]}`));
  try {
    await page.goto(site + '/#team/' + job.codes[0], { waitUntil: 'load' }); await page.waitForTimeout(700);
    for (const code of job.codes) for (const t of job.tabs) {
      where = `team/${code}${t}`; await page.evaluate(h => { location.hash = h; }, where);
      for (let i = 0; i < 40; i++) { await page.waitForTimeout(i ? 50 : 70); if (!await page.evaluate(waiting)) break; }
      const r = await page.evaluate(inspect); for (const b of r.bad) found.push(`${b} (${where})`); if (r.text.length < 60) found.push(`almost nothing on ${where}`);
    }
  } catch (e) { found.push(`${where} didn't open: ${String(e.message).split('\n')[0]}`); } finally { await context.close(); }
  return { result: { ...job, id: `${job.scene}-${work.done.length}-${tab}`, found } };
}

const add = (scene, hash, more = {}) => { if (!value('scene') && SCENES[scene]?.skip?.includes(hash.split('/')[0])) return; const key = `${scene} ${more.fan ? 'fan ' : ''}${more.open ? hash : shape(hash)}`; if (work.seen[key] || (only && !hash.includes(only) && (!work.pages || work.pages.includes(hash.split('/')[0]) || hash.startsWith('/')))) return; work.seen[key] = 1; work.todo.push({ scene, hash, ...more }); };
if (!work.done.length) for (const t of work.todo) work.seen[`${t.scene} ${t.fan ? 'fan ' : ''}home`] = 1;
async function next(job, { result, about }) {
  // A busy computer can make a good page look slow, so a page that ran out of time gets a second try before it counts.
  if (!job.again && result.found.some(f => /^still waiting|didn't open/.test(f))) { work.todo.push({ ...job, again: true }); for (const k of Object.keys(work.tapped)) if (work.tapped[k] === job.hash) delete work.tapped[k]; return; }
  work.done.push(result);
  if (!about) return;
  if (job.hash === 'home' && !job.fan) {
    if (about.names) work.pages = about.names; else result.found.push("couldn't read the list of pages out of app.js, so most of the site wasn't checked");
    for (const n of about.names || []) if (!['game', 'team'].includes(n)) add(job.scene, n);
    for (const h of SCENES[job.scene]?.open || []) add(job.scene, h, { open: true });
    for (const h of ['saved', 'teams', 'play/picks', 'play']) add(job.scene, h, { fan: true });
    if (job.scene !== 'quiet' && !only) for (let i = 0; i < 30; i += 10) work.todo.push({ scene: job.scene, hash: `teams ${i + 1} to ${i + 10}`, first: i });
    add(job.scene, '/partners/');
  }
  for (const h of [...about.hashes].sort((a, b) => rank(a) - rank(b))) if (h !== '(nothing)') add(job.scene, h);
  for (const p of about.paths) if (!p.startsWith('/api/') && !(p in work.paths)) { work.paths[p] = 0; const r = await fetch(site + p).catch(() => null); if (!r?.ok) result.found.push(`dead link: ${p}`); }
}
let codes = null; const TEAM_TABS = [];
/* A page stuck in an endless loop never answers, so give up on it and move on. */
const orFrozen = (run, job) => { let t; return Promise.race([run, new Promise(done => { t = setTimeout(() => done({ result: { ...job, id: 'frozen', found: ['the page froze'] } }), 40000); })]).finally(() => clearTimeout(t)); };
async function worker(tab) {
  while (work.todo.length && timeLeft() > 4000) {
    const job = work.todo.shift(); running++;
    try {
      if (job.first !== undefined) {
        if (!codes) { const c = await browser.newContext(), p = await c.newPage(); await c.route(/^https?:/, r => answer(r, job.scene).catch(() => {})); await p.goto(site); [codes] = [await p.evaluate(() => { try { return { all: teams.map(t => t[0]), tabs: TEAM_TABS.map(t => (t[0] ? '/' + t[0] : '')) }; } catch { return { all: [], tabs: [''] }; } })]; await c.close(); }
        await next(job, await orFrozen(everyTeam(tab, { ...job, codes: codes.all.slice(job.first, job.first + 10), tabs: codes.tabs }), job));
      } else await next(job, await orFrozen(visit(tab, job), job));
    } finally { running--; }
  }
}
let running = 0;
// The first page tells the others what there is to open, so workers with nothing to do wait for it.
await Promise.all(Array.from({ length: TABS }, async (_, i) => { do { await worker(i); if (running) await new Promise(r => setTimeout(r, 100)); } while ((work.todo.length || running) && timeLeft() > 4000); }));

/* Links that fall through to the home page, or open the same thing as the page above them. */
const lines = [], line = (r, text) => lines.push({ r, text });
for (const r of work.done) {
  for (const f of r.found) line(r, f);
  if (r.first !== undefined || r.hash.startsWith('/') || !r.landed) continue;
  const asked = r.hash.split('/')[0], up = work.done.find(x => x.scene === r.scene && !x.fan && !r.fan && x.hash === r.hash.split('/').slice(0, -1).join('/'));
  const dead = (r.landed === 'home' && asked !== 'home') || (['team', 'game', 'savant'].includes(asked) && r.landed !== asked), same = up && up.text === r.text && !r.here && /^[a-z]+$/.test(r.hash.split('/').pop());
  if (dead || same) line(work.done.find(x => x.scene === r.scene && x.links?.includes(r.hash)) || r, `dead link: #${r.hash} opens ${dead ? `the ${r.landed} page` : `the same thing as #${up.hash}`}`);
  if (r.links?.includes('(nothing)')) line(r, 'a link that goes nowhere');
}
// A problem that's on nearly every page gets a line but no red edge, or the whole picture would be red.
const often = Object.fromEntries([...Map.groupBy(lines, l => l.text)].map(([t, l]) => [t, l.length]));
for (const r of work.done) r.bad = lines.some(l => l.r === r && (often[l.text] <= 8 || often[l.text] < work.done.length / 3));
writeFileSync(book, JSON.stringify(work));

/* One picture of everything, broken pages first with a red edge. */
const shown = work.done.filter(r => existsSync(join(out, 'shots', r.id + '.jpg'))).sort((a, b) => b.bad - a.bad), sheet = join(out, 'contact-sheet.jpg');
if (shown.length) {
  const c = await browser.newContext({ viewport: { width: 2000, height: 900 } }), p = await c.newPage(); await c.route('http://sheet/**', r => { const f = new URL(r.request().url()).pathname; return f === '/' ? r.fulfill({ contentType: 'text/html', body: html }) : r.fulfill({ path: join(out, 'shots', f) }); });
  const safe = s => s.replace(/[<&]/g, x => ({ '<': '&lt;', '&': '&amp;' }[x])), html = `<style>body{margin:16px;background:#fff;font:13px/1.25 sans-serif;display:grid;grid-template-columns:repeat(12,1fr);gap:14px}div{aspect-ratio:390/844;overflow:hidden;border:4px solid #bbb;background:#000}.bad div{border-color:#e00}img{width:100%;display:block}figure{margin:0}figcaption{overflow-wrap:anywhere;padding-top:4px;height:34px;overflow:hidden}.bad figcaption{color:#c00;font-weight:700}</style>${shown.map(r => `<figure class="${r.bad ? 'bad' : ''}"><div><img src="/${r.id}.jpg"></div><figcaption>${safe(r.hash.slice(0, 40))}${r.fan ? ' (follows Toronto)' : ''}<br>${SCENES[r.scene]?.name || 'Live'}</figcaption></figure>`).join('')}`;
  await p.goto('http://sheet/', { waitUntil: 'load' }); await p.screenshot({ path: sheet, type: 'jpeg', quality: 72, fullPage: true }); await c.close();
}
await Promise.race([browser.close(), new Promise(r => setTimeout(r, 3000))]);

/* The answer. The same problem on many pages is one line. */
const groups = Map.groupBy(lines, l => l.text), names = l => { const n = [...new Set(l.map(x => (x.r.hash.startsWith('/') ? '' : '#') + x.r.hash + (x.r.fan ? ' (follows a team)' : '')))], days = [...new Set(l.map(x => x.r.scene))]; return n.slice(0, 3).join(', ') + (n.length > 3 ? ` and ${n.length - 3} more` : '') + (days.length < scenes.length ? ` [${days.map(d => SCENES[d]?.name || d).join(', ')}]` : ''); };
for (const [text, l] of [...groups].sort((a, b) => b[1].length - a[1].length)) console.log(`BROKEN  ${names(l)}: ${text}`);
if (missing.size) console.log(`Note: no saved copy of ${[...missing].slice(0, 6).join(', ')}${missing.size > 6 ? ` and ${missing.size - 6} more` : ''}. Those parts were checked as if the feed was down. Add --save to keep copies.`);
if (hidden.size) console.log(`Note: ${[...hidden.values()].reduce((a, b) => a + b, 0)} photos didn't load and were hidden, on ${[...hidden.keys()].slice(0, 5).map(h => '#' + h).join(', ')}${hidden.size > 5 ? ` and ${hidden.size - 5} more` : ''}.`);
const count = `${work.done.length} pages checked so far, this part took ${Math.round((Date.now() - began) / 1000)} seconds`;
if (work.todo.length) console.log(`Not finished: ${count}, at least ${work.todo.length} to go. Run: npm run check-site -- --more ${words.filter(w => w !== '--more').join(' ')}`.trim());
else console.log(`Finished: ${count}. ${groups.size ? `${groups.size} problem${groups.size > 1 ? 's' : ''}. Don't send the link yet.` : only || flag('scene') ? 'Nothing broken in the part you asked for.' : 'Nothing broken. Safe to send.'}`);
console.log(`Picture: ${sheet}`);
process.exit(work.todo.length ? 2 : groups.size ? 1 : 0);
