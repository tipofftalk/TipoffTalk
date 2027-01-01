import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const read = f => readFileSync(new URL('../site/dist/' + f, import.meta.url), 'utf8'), noop = () => {};
const ctx = vm.createContext({ console, document: { addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], fonts: { ready: { then: noop } } }, addEventListener: noop, requestAnimationFrame: noop, localStorage: { getItem: () => null, setItem: noop }, location: { hash: '' }, navigator: {}, matchMedia: () => ({ matches: false, addEventListener: noop }), setTimeout, clearTimeout, queueMicrotask, Intl, URL });
for (const f of ['core.js', 'eras.js', 'minimums.js', 'savant.js', 'alltime.js', 'player.js', 'headlines.js', 'cards.js', 'graphics.js', 'pickgames.js']) vm.runInContext(read(f), ctx);
const run = code => JSON.parse(JSON.stringify(vm.runInContext(code, ctx)));
const game = (id, date, year, post, opponent, away, pts, reb, ast, more = {}) => ({ id, date, year, post, opponent, away, home: !away, played: true, mins: 40, pts, reb, ast, stl: 0, blk: 0, fgm: 15, fga: 34, thm: 5, tha: 18, ftm: 12, fta: 17, team: 'OKC', ...more });
ctx.RUSS = [game('1', '2017-04-25', 2017, true, 'HOU', true, 47, 11, 9), game('2', '2018-04-25', 2018, true, 'UTAH', false, 45, 15, 7), game('3', '2018-04-27', 2018, true, 'UTAH', true, 46, 10, 5)];

test('three playoff games from two years become one row, a number each', () => {
  const c = run("gamesPicked(RUSS, 'pts')");
  assert.deepEqual(c.cells, [[47, 'At Rockets'], [45, 'Vs Jazz'], [46, 'At Jazz']]); assert.equal(c.note, '2017 and 2018 playoffs.'); assert.equal(c.plain, 'Points in the playoffs');
  assert.deepEqual(run("gamesPicked(RUSS, 'reb')").cells.map(x => x[0]), [11, 15, 10]);
});
test('the average, one game, and more than three games', () => {
  assert.equal(run("gamesPicked(RUSS, 'avg')").cells[0][0], '46.0'); assert.equal(run("gamesPicked([...RUSS, RUSS[0]], 'pts')").each, false);
  const one = run("gamesPicked([RUSS[1]], 'pts')"); assert.deepEqual(one.cells.map(x => x[0]), ['45', '15', '7']); assert.equal(one.plain, 'Vs Jazz'); assert.equal(one.note, 'Apr 25, 2018, playoffs.');
});
test('a number ESPN never kept is a blank, not a zero', () => assert.equal(run("gamesPicked([{ ...RUSS[0], reb: null }, RUSS[1]], 'reb')").missing, true));
test('the simple look shows points and his two best, never a weak shooting number', () => {
  const mikel = "{ pts: 18.69, reb: 2.85, ast: 3.92, stl: 1.1, blk: .2, fg: 43.7, three: 45.1, ts: 59.3, fga: 14.6, tha: 7.8 }";
  assert.deepEqual(run(`bestThree(${mikel})`), [['18.7', 'points'], ['3.9', 'assists'], ['45%', 'from three']]);
  assert.deepEqual(run("bestThree({ pts: 21, reb: 4, ast: 8, stl: 1, blk: 0, fg: 39, three: 29, ts: 50, fga: 18, tha: 6 })"), [['21.0', 'points'], ['4.0', 'rebounds'], ['8.0', 'assists']]);
  assert.deepEqual(run("bestThree({ pts: 30, reb: 22, ast: 4, stl: null, blk: null, fg: 51, three: null, ts: 54, fga: 20, tha: NaN })").map(x => x[1]), ['points', 'rebounds', 'field goals']); // Wilt's day
  assert.deepEqual(run("bestThree({ pts: 9, reb: 1, ast: 1, stl: 0, blk: 0, fg: 100, three: 100, ts: 100, fga: 2, tha: 1 }, 0)").map(x => x[1]), ['points', 'rebound', 'assist']); // two shots prove nothing
});
test('playoff logs never mix with the regular season', async () => {
  const names = ['minutes', 'points', 'totalRebounds', 'assists'], type = (displayName, id, pts) => ({ displayName, categories: [{ events: [{ eventId: id, stats: ['40', pts, '5', '5'] }] }] });
  ctx.LOG = { names, events: {}, seasonTypes: [type('2017-18 Postseason', 'p', '45'), type('2017-18 Regular Season', 'r', '20')] };
  vm.runInContext('fetchJSON = async () => LOG', ctx);
  assert.deepEqual([...await vm.runInContext("fetchLog('1', 2018, 'OKC')", ctx)].map(r => r.pts), [20]); assert.deepEqual([...await vm.runInContext("fetchLog('1', 2018, 'OKC', true)", ctx)].map(r => r.pts), [45]);
  ctx.LOG.seasonTypes.shift(); await assert.rejects(vm.runInContext("fetchLog('1', 2018, 'OKC', true)", ctx), /No season log/);
});
