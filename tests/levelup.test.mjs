import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { KEYS, fetchMonths, gamesIn, poolOf, seasonOf, spans, total } from '../server/months.mjs';

const names = ['minutes', 'fieldGoalsMade-fieldGoalsAttempted', 'threePointFieldGoalsMade-threePointFieldGoalsAttempted', 'freeThrowsMade-freeThrowsAttempted', 'totalRebounds', 'assists', 'blocks', 'steals', 'points'];
/* games: [id, date, minutes, points, note] */
const log = (games, name = '2026-27 Regular Season') => ({ names, events: Object.fromEntries(games.map(([id, d, , , note]) => [id, { gameDate: d, eventNote: note }])), seasonTypes: [{ displayName: name, categories: [{ events: games.map(([id, , mins, pts]) => ({ eventId: id, stats: [String(mins), '5-10', '1-4', '2-2', '6', '3', '1', '2', String(pts)] })) }] }] });
test('the server counts the same games the site does', () => {
  const rows = gamesIn(log([['1', '2026-12-01T01:00Z', 30, 20], ['2', '2026-12-05T01:00Z', 0, 0], ['3', '2026-12-16T01:00Z', 35, 40, 'Emirates NBA Cup - Championship'], ['1', '2026-12-01T01:00Z', 30, 20], ['4', '2026-12-20T01:00Z', 31, 24]]), 2027);
  assert.deepEqual(rows.map(r => [r.date, r.pts]), [['2026-12-19', 24], ['2026-11-30', 20]], 'Eastern dates, no games he sat out, no Cup final, nothing twice');
  assert.deepEqual(gamesIn(log([['1', '2026-10-10T01:00Z', 30, 20]], '2026-27 Preseason'), 2027), []);
  const s = spans(rows); assert.deepEqual(Object.keys(s), ['2026-11', '2026-12', 'all']); assert.equal(s.all[KEYS.indexOf('pts')], 44);
  assert.equal(seasonOf(new Date('2026-10-01')), 2027); assert.equal(seasonOf(new Date('2027-01-02')), 2027); assert.equal(seasonOf(new Date('2027-06-02')), 2027);
});
const list = { requestedSeason: { year: 2027 }, categories: [{ name: 'general', names: ['gamesPlayed'] }, { name: 'offensive', names: ['avgPoints'] }], athletes: [['1', 20, 15], ['2', 3, 30], ['3', 20, 2], ['x', 20, 20], ['4', 12, 9]].map(([id, gp, ppg]) => ({ athlete: { id }, categories: [{ name: 'general', totals: [String(gp)] }, { name: 'offensive', totals: [String(ppg)] }] })) };
test('a list full of holes is never sent', async () => {
  assert.deepEqual(poolOf(list), ['1', '4']); const one = log([['1', '2026-12-02T01:00Z', 30, 20]]), web = broken => async u => ({ ok: !(broken && /\/4\//.test(u)), status: 500, json: async () => (/byathlete/.test(u) ? list : one) }), now = new Date('2027-01-02');
  const d = await fetchMonths({ get: web(false), now }); assert.deepEqual(Object.keys(d.players), ['1', '4']); assert.equal(d.missing, 0);
  await assert.rejects(fetchMonths({ get: web(true), now }), /1 of 2/);
});

const noop = () => {}, ctx = vm.createContext({ console, document: { addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], fonts: { ready: { then: noop } } }, addEventListener: noop, requestAnimationFrame: noop, localStorage: { getItem: () => null, setItem: noop }, location: { hash: '' }, Intl, URL, setTimeout, queueMicrotask: noop, matchMedia: () => ({ matches: false }) });
for (const f of ['core.js', 'faces.js', 'eras.js', 'minimums.js', 'savant.js', 'alltime.js', 'player.js', 'headlines.js', 'cards.js', 'graphics.js', 'levelup.js']) vm.runInContext(readFileSync(new URL('../site/dist/' + f, import.meta.url), 'utf8'), ctx);
const run = code => JSON.parse(JSON.stringify(vm.runInContext(code, ctx)));
/* n games of the same line, made `made` of 20 shots */
const games = (n, pts, made = 10, mins = 30) => total(Array.from({ length: n }, () => ({ n: 1, mins, pts, reb: 5, ast: 5, stl: 1, blk: 1, fgm: made, fga: 20, thm: 2, tha: 6, fta: 0 })));
const sum = (...t) => t[0].map((_, i) => t.reduce((n, x) => n + x[i], 0));
test('leveled up means more points without worse shooting, against the games before', () => {
  const p = (before, now) => ({ '2026-11': before, '2026-12': now, all: sum(before, now) });
  ctx.PEOPLE = ['up', 'cold', 'few', 'low', 'rookie', 'same'].map(id => ({ id, name: id, team: 'TOR' }));
  ctx.DATA = { keys: KEYS, players: { up: p(games(12, 15), games(10, 25)), cold: p(games(12, 20), total(Array.from({ length: 10 }, () => ({ n: 1, mins: 30, pts: 24, reb: 5, ast: 5, stl: 1, blk: 1, fgm: 8, fga: 30, thm: 2, tha: 6, fta: 0 })))), few: p(games(12, 10), games(5, 30)), low: p(games(12, 4), games(10, 11)), rookie: { '2026-12': games(10, 28), all: games(10, 28) }, same: p(games(12, 20), games(10, 21)), gone: p(games(12, 5), games(10, 40)) } };
  vm.runInContext('LEVEL.data = DATA', ctx);
  assert.deepEqual(run("levelRows('2026-12', 'up', PEOPLE).map(x => [x.p.id, x.up])"), [['up', 10]]);
  assert.deepEqual(run("levelRows('2026-12', 'best', PEOPLE).map(x => x.p.id)").slice(0, 3), ['rookie', 'up', 'cold']);
  assert.equal(run("levelSmall(levelRows('2026-12', 'up', PEOPLE)[0], 'up')"), '15.0 to 25.0 a night');
  ctx.L10 = { all: sum(games(12, 15), games(10, 25)), last10: games(10, 25) }; assert.deepEqual(run("(s => [s.then.pts, s.now.pts])(levelSpan(L10, 'last10'))"), [15, 25]);
});
