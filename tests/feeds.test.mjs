// Broken feeds, two open tabs, the season year and dates near midnight. Each test hands the real code bad data.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { RULES, leagueProblems, trustedLeague } from '../server/league.mjs';

const read = f => readFileSync(new URL('../site/dist/' + f, import.meta.url), 'utf8');
const saved = () => JSON.parse(read('data/league.json'));
const plain = x => JSON.parse(JSON.stringify(x));

/* 1. Salaries */
const first = (L, code = 'DAL') => L.teams[code].players.find(p => !p.twoWay);
test('the saved salary file passes every check', () => assert.deepEqual(leagueProblems(saved(), '2027-01-02'), []));
for (const [what, wreck] of Object.entries({
  'a team is missing': L => delete L.teams.DAL,
  'a roster is empty': L => { L.teams.DAL.players = []; },
  'a roster is far too big': L => { L.teams.DAL.players.push(...L.teams.LAL.players); },
  'salaries vanished': L => { for (const t of Object.values(L.teams)) for (const p of t.players) p.salary = 0; },
  'salaries switched to thousands': L => { for (const t of Object.values(L.teams)) for (const p of t.players) p.salary = Math.round(p.salary / 1000); },
  'one salary has an extra zero': L => { const t = L.teams.DAL.players.sort((a, b) => b.salary - a.salary)[0]; t.salary *= 10; },
  'a payroll is missing': L => { L.teams.DAL.apron = null; },
  'the date is missing': L => { L.asOf = undefined; },
  'the date is last season': L => { L.asOf = '2026-03-01'; },
  'the date is in the future': L => { L.asOf = '2027-05-01'; },
  'it is for another season': L => { L.rules.season = '2027-28'; },
  'the picks are gone': L => { for (const t of Object.values(L.teams)) t.picks = []; },
})) test('salary file refused: ' + what, () => { const L = saved(); wreck(L); assert.ok(leagueProblems(L, '2027-01-02').length); });
test('one missing salary is allowed through, because the site says it is missing', () => { const L = saved(); first(L).salary = 0; assert.deepEqual(leagueProblems(L, '2027-01-02'), []); });
test('a feed that lost its columns throws, and never comes out half empty', () => {
  for (const parts of [{}, { teams: {}, summary: {}, draft: {}, exceptions: {} }]) assert.throws(() => trustedLeague(parts));
});
test('when the salary feed is down or broken, the server sends the last good copy with its own date', async () => {
  const real = globalThis.fetch, log = console.error; console.error = () => {};
  const { GET } = await import('../api/league.js');
  try {
    for (const bad of [async () => { throw new Error('down'); }, async () => new Response('<html>'), async () => Response.json({}), async () => new Response('', { status: 500 })]) {
      globalThis.fetch = bad; const r = await GET(), d = await r.json();
      assert.equal(r.status, 200); assert.equal(Object.keys(d.teams).length, 30); assert.equal(d.asOf, saved().asOf); assert.match(r.headers.get('cache-control'), /s-maxage=300/);
    }
  } finally { globalThis.fetch = real; console.error = log; }
});
test('a player with no salary is never judged as $0', () => {
  const ctx = vm.createContext({}); vm.runInContext(read('trade-engine.js'), ctx);
  const L = saved(), from = first(L, 'DAL'), to = first(L, 'LAL'); from.salary = 0;
  const r = plain(ctx.checkTrade(L, { date: '2026-12-28', teams: ['DAL', 'LAL'], moves: [{ player: from.id, from: 'DAL', to: 'LAL' }, { player: to.id, from: 'LAL', to: 'DAL' }] }));
  assert.equal(r.verdict, 'unknown'); assert.deepEqual(r.blank, [from.name]);
});

/* The whole site in a pretend browser. `skip` leaves a script out, as if it never arrived. `feed` answers every request. */
const SCRIPTS = [...read('index.html').matchAll(/<script src="([^"]+)"/g)].map(m => m[1]), noop = () => {};
function openSite({ skip = '', feed = () => { throw new Error('down'); }, store = new Map(), hash = '', now } = {}) {
  const heard = {}, listen = (name, f) => (heard[name] ||= []).push(f), spots = {};
  const el = name => (spots[name] ||= { innerHTML: '', style: {}, dataset: {}, attributes: [], children: [], classList: { contains: () => false, toggle: noop, add: noop, remove: noop }, addEventListener: noop, setAttribute: noop, removeAttribute: noop, querySelector: () => null, querySelectorAll: () => [], append: noop, prepend: noop, before: noop, after: noop, focus: noop, close: noop, scrollIntoView: noop });
  const document = { addEventListener: listen, querySelector: q => (/^#(main|menu|dialog|main-nav|parts-note)$/.test(q) ? el(q) : null), querySelectorAll: () => [], getElementById: () => null, createElement: el, body: el('body'), documentElement: el('html'), activeElement: null, hidden: true, title: '', readyState: 'loading', fonts: { ready: { then: noop }, load: async () => [] } };
  const RealDate = Date, Clock = now && class extends RealDate { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return RealDate.parse(now); } };
  const w = { document, addEventListener: listen, requestAnimationFrame: noop, localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) }, Intl, URL, console: { ...console, error: noop }, AbortController, setTimeout: (f, ms) => (ms ? 0 : setTimeout(f)), clearTimeout, setInterval: noop, queueMicrotask: noop, innerWidth: 390, innerHeight: 844, scrollY: 0, scrollTo: noop, matchMedia: () => ({ matches: false }), navigator: {}, location: { hash, href: 'https://x/' + hash, replace: noop, origin: 'https://x', pathname: '/' }, history: { state: null, replaceState: noop, pushState: noop }, CSS: { escape: x => x }, fetch: async url => { const d = feed(String(url)); if (d === undefined) throw new Error('down'); return { ok: true, json: async () => plain(d) }; }, ...(Clock && { Date: Clock }) };
  const ctx = vm.createContext(w); w.globalThis = w;
  for (const f of SCRIPTS) {
    if (f !== skip) { vm.runInContext(read(f), ctx, { filename: f }); continue; }
    for (const h of heard.error || []) h({ target: { tagName: 'SCRIPT', src: 'https://x/' + f, dataset: {} } });
  }
  const run = code => vm.runInContext(code, ctx);
  return { run, page: () => spots['#main']?.innerHTML || '', hear: (name, e) => (heard[name] || []).forEach(f => f(e)), store, spots };
}
const press = (site, data) => site.hear('click', { target: { closest: q => (q === 'button' ? { dataset: data, id: '', textContent: '' } : null) }, preventDefault: noop });
const site = openSite(), run = site.run;

/* 5. The season */
test('the season year is set in one place and turns over on opening night', () => {
  assert.deepEqual(plain(run("['2026-10-19','2026-10-20','2027-01-01','2027-06-30','2027-10-19','2027-10-20'].map(seasonYear)")), [2026, 2027, 2027, 2027, 2027, 2028]);
  assert.equal(run('seasonName(2027)'), '2026-27'); assert.equal(run('seasonName(2100)'), '2099-00');
  for (const f of ['alltime', 'app', 'desk', 'game', 'graphics', 'player', 'savant', 'team', 'tools', 'minimums']) assert.doesNotMatch(read(f + '.js').replace(/\/\*[\s\S]*?\*\/|\/\/ .*/g, ''), /\b20(2[6-9]|3\d)\b/, f);
});
test('contract years follow the salary file, not the calendar', () => { run("LEAGUE = { rules: { season: '2026-27' } }"); assert.equal(run('capYear()'), 2027); run('LEAGUE = null'); });

/* 4. Two open tabs share one phone's saves */
const game = (id, date, away, home, state = 'pre', score = [0, 0]) => ({ id, date, status: { type: { state, description: state === 'post' ? 'Final' : 'Scheduled', shortDetail: 'Final' }, period: state === 'post' ? 4 : 0 }, competitions: [{ status: { type: { state, description: state === 'post' ? 'Final' : 'Scheduled', shortDetail: 'Final' }, period: state === 'post' ? 4 : 0 }, competitors: [[home, 'home', score[1]], [away, 'away', score[0]]].map(([t, side, n]) => ({ homeAway: side, team: { id: String(t) }, score: String(n), winner: state === 'post' ? n === Math.max(...score) : undefined })) }] });
test('two tabs keep each other\'s follows, stories, trades and picks', () => {
  const store = new Map(), a = openSite({ store, now: '2026-12-29T00:00:00Z' }), b = openSite({ store, now: '2026-12-29T00:00:00Z' }), saved = k => JSON.parse(store.get(k));
  press(a, { fav: 'TOR' }); press(b, { fav: 'LAL' }); assert.deepEqual(saved('tt-favorite-teams'), ['TOR', 'LAL']);
  for (const [s, id] of [[a, 's1'], [b, 's2']]) { s.run(`state.news = [{ id: '${id}', title: 'Story ${id}', url: '#', date: '2026-12-28' }]`); press(s, { save: id }); }
  assert.deepEqual(saved('tt-saved-stories').map(x => x.id), ['s2', 's1']);
  const games = [game('g1', '2026-12-29T01:00Z', 28, 13), game('g2', '2026-12-29T03:00Z', 2, 9)];
  for (const s of [a, b]) s.run(`state.today = ${JSON.stringify(games)}`);
  press(a, { game: 'g1', side: 'TOR' }); press(b, { game: 'g2', side: 'BOS' }); assert.deepEqual(Object.keys(saved('tt-picks')), ['g1', 'g2']);
  // The first tab grades its own game without wiping the other tab's pick.
  a.run(`gradeWith(${JSON.stringify([game('g1', '2026-12-29T01:00Z', 28, 13, 'post', [101, 99])])})`); assert.equal(saved('tt-picks').g1.won, 'TOR'); assert.equal(saved('tt-picks').g2.pick, 'BOS');
  store.set('tt-trades', JSON.stringify([{ hash: '#trade/a', name: 'A' }, { hash: '#trade/b', name: 'B' }])); press(a, { forget: '#trade/a' }); press(b, { forget: '#trade/a' }); assert.deepEqual(saved('tt-trades').map(t => t.hash), ['#trade/b']);
  press(a, { fav: 'TOR' }); b.hear('storage', { key: 'tt-favorite-teams' }); assert.deepEqual(plain(b.run('state.fav')), ['LAL']);
});

/* 6. Near midnight */
test('a pick is saved under the date of the game, wherever and whenever it was tapped', () => {
  const s = openSite({ now: '2026-12-29T04:58:00Z' }); // 11:58 PM Eastern, already tomorrow in Europe
  s.run(`state.today = ${JSON.stringify([game('late', '2026-12-29T05:05Z', 28, 13), game('early', '2026-12-30T00:30Z', 2, 9)])}`);
  press(s, { game: 'late', side: 'TOR' }); press(s, { game: 'early', side: 'BOS' });
  const p = JSON.parse(s.store.get('tt-picks')); assert.equal(p.late.date, '2026-12-29'); assert.equal(p.early.date, '2026-12-29');
});
test('the My Picks graphic is dated by its games, even after midnight', () => {
  const s = openSite({ now: '2026-12-29T06:30:00Z', store: new Map([['tt-picks', JSON.stringify({ g1: { date: '2026-12-28', pick: 'BOS', away: 'BOS', home: 'GS' } })]]) }); // 1:30 AM Eastern
  s.run(`state.today = ${JSON.stringify([game('g1', '2026-12-29T03:30Z', 2, 9, 'in', [88, 80])])}`);
  assert.equal(s.run('GRAPHICS.mypicks({}).name'), 'my-picks-2026-12-28');
  assert.equal(s.run('shortDate(Date.now())'), 'Dec 29');
});

/* 2. ESPN's feeds, whole and broken */
const NIGHT = '2026-12-29T01:30:00Z', calendar = [{ calendar: ['2026-12-27T08:00Z', '2026-12-28T08:00Z'] }];
const board = (events, more = {}) => ({ leagues: calendar, events, ...more });
const tick = async () => { for (let i = 0; i < 40; i++) await new Promise(done => setImmediate(done)); };
const tonight = [game('g1', '2026-12-29T00:30Z', 28, 13, 'in', [88, 80]), game('g2', '2026-12-29T03:00Z', 2, 9)];
const without = (g, path) => { const c = plain(g), keys = path.split('.'), last = keys.pop(); delete keys.reduce((o, k) => o[k], c)[last]; return c; };
const BROKEN = {
  'the site is down': undefined, 'an empty object': {}, 'null': null, 'no events at all': { leagues: calendar }, 'an empty night that ESPN lists games for': board([]), 'an empty night with no calendar': { events: [] },
  'games with no teams': board([without(tonight[0], 'competitions.0.competitors')]), 'live games with no score': board([without(without(tonight[0], 'competitions.0.competitors.0.score'), 'competitions.0.competitors.1.score')]),
  'games with no status': board([without(without(tonight[0], 'competitions.0.status'), 'status')]), 'a final that is 0-0': board([game('g1', '2026-12-29T00:30Z', 28, 13, 'post', [0, 0])]), 'another night': board([game('g1', '2026-12-27T00:30Z', 28, 13)]),
};
for (const [what, answer] of Object.entries(BROKEN)) test('scores feed broken, ' + what + ': says scores are down', async () => {
  const s = openSite({ now: NIGHT, hash: '#scores', feed: url => (url.includes('/scoreboard') ? answer : undefined) }); await tick();
  assert.match(s.page(), /Scores are down/); assert.doesNotMatch(s.page(), /No games|Nobody plays|0-0/);
  assert.match(s.run('tonight()'), /Scores are down/); assert.match(s.run('picksGame()'), /Scores are down/);
});
test('a real night off still says so', async () => {
  const s = openSite({ now: '2026-12-25T01:30:00Z', hash: '#scores', feed: url => (url.includes('/scoreboard') ? board([]) : undefined) }); await tick();
  assert.match(s.page(), /No games/);
});
test('when a refresh fails, the last good scores stay up with their time, and never past the night', async () => {
  let answer = board(tonight); const s = openSite({ now: NIGHT, hash: '#scores', feed: url => (url.includes('/scoreboard') ? answer : undefined) }); await tick();
  assert.doesNotMatch(s.page(), /isn't answering/); assert.match(s.page(), />88</);
  answer = {}; await s.run('refreshScores(state.date, true)'); await s.run('refreshToday()');
  assert.match(s.page(), />88</); assert.match(s.page(), /ESPN isn't answering. This is from \d/); assert.match(s.run('tonight()'), /This is from/);
  s.run("state.todayFor = '2026-12-27'"); await s.run('refreshToday()'); assert.match(s.run('tonight()'), /Scores are down/);
});
test('the other feeds: broken answers count as down', async () => {
  const down = async (url, bad, page, words, never) => { for (const answer of bad) { const s = openSite({ now: NIGHT, hash: page, feed: u => (u.includes(url) ? answer : undefined) }); await tick(); assert.match(s.page(), words, page + JSON.stringify(answer)); if (never) assert.doesNotMatch(s.page(), never, page + JSON.stringify(answer)); } };
  await down('/injuries', [{}, { injuries: [] }, { injuries: [{ id: '28', injuries: [{ athlete: {}, status: 'Out' }] }] }, { injuries: [{ id: '28', injuries: [{ athlete: { displayName: 'A B' } }] }] }], '#injuries', /isn't answering/, /Day-to-day/);
  await down('/injuries', [{ injuries: [] }], '#team/TOR', /isn't answering/, /Nobody on ESPN/);
  await down('/standings', [{}, { children: [{ standings: { entries: Array.from({ length: 30 }, (_, i) => ({ team: { id: i + 1 }, stats: [{ name: 'wins', value: 0 }, { name: 'losses', value: 0 }, { name: 'playoffSeed', value: 1 }, { name: 'overall', displayValue: '0-0' }] })) } }] }], '#standings', /Standings are down/, /0-0/);
  await down('/transactions', [{}, { transactions: [] }, { transactions: [{ text: 'x' }] }], '#moves', /isn't answering/);
  await down('/news', [{}, { articles: [] }, { articles: [{ title: 'x' }] }], '#news', /News is down/);
  await down('/schedule', [{}, { events: [] }, { events: [{ id: '1' }] }], '#team/TOR', /Scores are down/);
  await down('/summary', [{}, { header: { competitions: [{}] } }], '#game/1', /Game not available/, /0/);
  await down('/byathlete', [{}, { requestedSeason: { year: 2027 }, categories: [{ name: 'general', names: ['games'] }], athletes: [{ athlete: { id: 1, displayName: 'A' }, categories: [{ name: 'general', values: [3] }] }] }], '#savant', /down|isn't answering/i);
});

/* 3. One script missing */
const league = saved(), men = Object.values(league.teams).flatMap((t, i) => t.players.slice(0, 4).map((p, k) => ({ p, i, k })));
const NAMES = { general: ['gamesPlayed', 'avgMinutes', 'avgRebounds', 'minutes', 'rebounds'], offensive: ['avgPoints', 'avgAssists', 'points', 'assists', 'fieldGoalsMade', 'fieldGoalsAttempted', 'fieldGoalPct', 'threePointFieldGoalsMade', 'threePointFieldGoalsAttempted', 'threePointFieldGoalPct', 'freeThrowsMade', 'freeThrowsAttempted', 'freeThrowPct', 'turnovers'], defensive: ['steals', 'blocks', 'avgSteals', 'avgBlocks'] };
const codes = plain(run('teams.map(t => [t[0], t[3]])')), GOOD = {
  '/api/league': league, '/api/spots': { spots: {} }, '/api/instagram': { posts: [] }, 'alltime.json': JSON.parse(read('data/alltime.json')),
  '/scoreboard': board(tonight), '/standings': { children: [{ standings: { entries: codes.map(([, id], i) => ({ team: { id }, stats: Object.entries({ wins: 20, losses: 12, playoffSeed: 1 + (i % 15), overall: '20-12', streak: 'W2', gamesBehind: '-', 'Last Ten Games': '6-4', Home: '10-6', Road: '10-6', differential: '2.0' }).map(([name, displayValue]) => ({ name, displayValue })) })) } }] },
  '/news': { articles: [{ id: 1, headline: 'Raptors beat Lakers', links: { web: { href: 'https://espn.com/x' } }, published: '2026-12-28T10:00Z', categories: [{ type: 'team', teamId: 28 }] }] },
  '/injuries': { injuries: [{ id: '28', injuries: [{ athlete: { displayName: 'Test Man' }, status: 'Out', date: '2026-12-28T10:00Z', shortComment: 'Out.' }] }] },
  '/transactions': { transactions: [{ date: '2026-12-20T08:00Z', description: 'Acquired G A B from Boston.', team: { id: '28' } }] },
  '/schedule': { events: [game('g0', '2026-12-27T00:30Z', 28, 13, 'post', [101, 99]), tonight[0]] }, '/summary': { header: { competitions: [{ ...tonight[0].competitions[0], date: tonight[0].date }] } },
  '/byathlete': { requestedSeason: { year: 2027, displayName: '2026-27' }, categories: Object.entries(NAMES).map(([name, names]) => ({ name, names })), athletes: men.map(({ p, i, k }) => ({ athlete: { id: p.nba || p.id, displayName: p.name, teamShortName: Object.keys(league.teams)[i], position: { abbreviation: 'G' }, age: 25 }, categories: [{ name: 'general', values: [30, 32, 6, 960, 180] }, { name: 'offensive', values: [28 - k * 4, 5, 30 * (28 - k * 4), 150, 300, 600, 50, 60, 160, 37.5, 100, 120, 83.3, 60] }, { name: 'defensive', values: [30, 15, 1, .5] }] })) },
};
const good = url => GOOD[Object.keys(GOOD).find(k => url.includes(k))];
const ROUTES = ['', 'scores', 'standings', 'teams', 'news', 'saved', 'playoffs', 'team/TOR', 'team/TOR/season', 'team/TOR/roster', 'team/TOR/money', 'team/TOR/picks', 'game/g1', 'trade', 'savant', 'savant/201942', 'alltime', 'board', 'versus', 'rookies', 'awards', 'freeagents', 'check', 'swaps', 'moves', 'injuries', 'play', 'play/picks', 'play/who'];
const ALWAYS = ['scores', 'standings', 'teams', 'news', 'saved'];
async function visit(skip) {
  const s = openSite({ skip, now: NIGHT, feed: good }), out = {}; await tick();
  for (const r of ROUTES) { s.run(`location.hash = '#${r}'; route()`); await tick(); out[r] = s.page(); }
  return out;
}
test('with every script in place, no page says a part is missing', async () => { const all = await visit(''); for (const r of ROUTES) { assert.ok(all[r], r); assert.doesNotMatch(all[r], /didn't load|undefined|NaN/, r); } });
for (const file of SCRIPTS.filter(f => !['core.js', 'app.js'].includes(f))) test(`without ${file}, the rest of the site still works`, async () => {
  const all = await visit(file), broken = ROUTES.filter(r => /didn't load/.test(all[r]));
  if (process.env.SHOW) console.log(file, '|', ROUTES.filter(r => /page didn't load/.test(all[r])).join(' '), '|', broken.filter(r => !/page didn't load/.test(all[r])).join(' '), '|', ROUTES.filter(r => /isn't answering|Loading|are down/.test(all[r])).join(' '));
  for (const r of ROUTES) { assert.ok(all[r], r + ' is blank'); assert.doesNotMatch(all[r], /undefined|NaN/, r); }
  for (const r of ALWAYS) assert.doesNotMatch(all[r].replace(/<button data-again>Graphics.*?<\/button>/g, ''), /didn't load/, r);
  assert.doesNotMatch(all[''], /page didn't load/);
});
