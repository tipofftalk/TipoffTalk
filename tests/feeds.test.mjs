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

/* The site's own scripts, in a pretend browser */
const noop = () => {}, store = new Map();
const site = vm.createContext({ document: { addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, body: { classList: { contains: () => false } }, fonts: { ready: { then: noop } } }, addEventListener: noop, requestAnimationFrame: noop, localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }, Intl, URL, console, AbortController, setTimeout, clearTimeout, queueMicrotask: noop, location: { hash: '' }, history: { state: null, replaceState: noop } });
const run = code => vm.runInContext(code, site);
run(read('core.js'));

/* 5. The season */
test('the season year is set in one place and turns over on opening night', () => {
  assert.deepEqual(plain(run("['2026-10-19','2026-10-20','2027-01-01','2027-06-30','2027-10-19','2027-10-20'].map(seasonYear)")), [2026, 2027, 2027, 2027, 2027, 2028]);
  assert.equal(run('seasonName(2027)'), '2026-27'); assert.equal(run('seasonName(2100)'), '2099-00');
  for (const f of ['alltime', 'app', 'desk', 'game', 'graphics', 'player', 'savant', 'team', 'tools', 'minimums']) assert.doesNotMatch(read(f + '.js').replace(/\/\*[\s\S]*?\*\/|\/\/ .*/g, ''), /\b20(2[6-9]|3\d)\b/, f);
});
test('contract years follow the salary file, not the calendar', () => { run("LEAGUE = { rules: { season: '2026-27' } }"); assert.equal(run('capYear()'), 2027); run('LEAGUE = null'); });
