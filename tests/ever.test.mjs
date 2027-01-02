import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { GET } from '../api/ever.js';
import { answer, askFrom, bigLine, joinLines, loadLines, newGames } from '../server/ever.mjs';
const d = loadLines(), ask = (...a) => answer([0, 1, 2, 3, 4].map(i => a[i] || 0)), says = r => r.rows.map(x => `${x.name} ${x.date}`);

test('career triple-doubles match the official totals, playoffs separate', () => {
  const count = name => { const i = d.who.findIndex(w => w[1] === name), t = d.rows.filter(r => r[2] === i && r.slice(6).filter(n => n >= 10).length >= 3); return [t.filter(r => !(r[5] & 4)).length, t.filter(r => r[5] & 4).length]; };
  assert.deepEqual(count('Russell Westbrook'), [209, 12]); assert.deepEqual(count('Jason Kidd'), [107, 11]); assert.deepEqual(count('Nikola Jokic'), [205, 23]);
});
test('famous lines', () => {
  assert.deepEqual(says(ask(35, 14, 21)), ['Russell Westbrook 2021-03-29']);
  assert.deepEqual(says(ask(20, 20, 20)), ['Nikola Jokic 2025-03-07', 'Russell Westbrook 2019-04-02']);
  assert.deepEqual(says(ask(30, 30)), ['Dwight Howard 2018-03-21', 'Kevin Love 2010-11-12']);
  assert.ok(says(ask(81)).includes('Kobe Bryant 2006-01-22')); assert.equal(ask(0, 0, 30).count, 0); // Scott Skiles had 30 in 1990, before the file starts
  assert.ok(says(ask(34, 10, 10, 0, 10)).includes('David Robinson 1994-02-17'), 'the last quadruple-double');
});
test('a game is never in twice, and every row passes the rule', () => {
  const keys = d.rows.map(r => r[1] + '-' + r[2]); assert.equal(new Set(keys).size, keys.length); assert.ok(d.rows.every(r => bigLine(r.slice(6))));
});
test('a question is only answered when every line that could match is in the file', () => {
  for (let i = 0; i < 20000; i++) { const q = [55, 25, 20, 9, 9].map(n => Math.floor(Math.random() * n)), line = q.map(n => n + Math.floor(Math.random() * 6)); if (bigLine(q)) assert.ok(bigLine(line), `${q} asked, ${line} missing`); }
  assert.equal(ask(20, 5, 5).common, true);
});
globalThis.fetch = async () => { throw new Error('no network in tests'); }; // the page has to answer from the file when ESPN is down
test('odd questions get a plain no', async () => {
  for (const q of ['', '?pts=abc', '?pts=-5', '?pts=1e3', '?pts=0', '?pts=9999']) assert.equal((await GET(new Request('https://x.com/api/ever' + q))).status, 400, q);
  assert.equal(askFrom(new URLSearchParams('pts=35&reb=14&ast=21')).join(), '35,14,21,0,0'); assert.equal((await (await GET(new Request('https://x.com/api/ever?pts=35&reb=14&ast=21'))).json()).count, 1);
});
test('new games come from the game logs, once each', () => {
  const ev = (date, more) => ({ gameDate: date, atVs: 'vs', gameResult: 'W', team: { abbreviation: 'NYK' }, opponent: { abbreviation: 'BOS' }, ...more }), log = { names: ['minutes', 'points', 'totalRebounds', 'assists', 'steals', 'blocks'],
    events: { 1: ev('2027-01-03T01:00Z'), 2: ev('2026-12-31T01:00Z'), 3: ev('2027-01-05T01:00Z'), 4: ev('2027-01-06T01:00Z', { gameResult: '' }), 5: ev('2027-05-02T01:00Z', { atVs: '@', gameResult: 'L' }) },
    seasonTypes: [{ displayName: '2026-27 Regular Season', categories: [{ events: [['1', 40], ['1', 40], ['2', 50], ['3', 12], ['4', 33]].map(([eventId, p]) => ({ eventId, stats: ['30', String(p), '5', '5', '1', '0'] })) }] }, { displayName: '2026-27 Postseason', categories: [{ events: [{ eventId: '5', stats: ['40', '20', '11', '10', '0', '0'] }] }] }, { displayName: '2026-27 Preseason', categories: [{ events: [{ eventId: '1', stats: ['30', '60', '5', '5', '1', '0'] }] }] }] };
  const got = newGames(log, 20261231); assert.deepEqual(got.map(g => [g[0], g[2], g[4], g[5]]), [[20270102, 'NY', 3, 40], [20270104, 'NY', 3, 12], [20270501, 'NY', 4, 20]], 'Eastern days, no old games, no unfinished games, no preseason');
  const before = d.rows.length, more = joinLines(d, [{ id: '999999', name: 'New Guy', games: got }]); assert.equal(d.rows.length, before, 'the file stays as it is');
  assert.equal(more.rows.length, before + 2, '12 points is not a big line'); assert.equal(more.last, 20270501); assert.equal(more.games, d.games + 3); assert.equal(answer([40, 5, 5, 0, 0], more).rows[0].name, 'New Guy'); assert.equal(more.who.length, d.who.length + 1);
});
test('the page uses the same rule as the server', () => {
  const src = readFileSync(new URL('../site/dist/ever.js', import.meta.url), 'utf8'), c = vm.createContext({ document: { addEventListener() {} } }); vm.runInContext(src, c);
  const page = vm.runInContext('everBig', c), key = vm.runInContext('a => everKey(everAsk(a))', c), season = vm.runInContext('everSeason', c), words = vm.runInContext('a => everWords(everAsk(a))', c);
  for (let i = 0; i < 5000; i++) { const q = [45, 20, 16, 8, 8].map(n => Math.floor(Math.random() * n)); assert.equal(page(q), bigLine(q), String(q)); }
  assert.equal(key('35-14-21-0-0'), '35-14-21'); assert.equal(words('50-1-0-0-8'), '50 points, 1 rebound and 8 blocks');
  assert.deepEqual(['2021-03-29', '2020-10-11', '2020-12-22', '2026-10-25'].map(d => season(d)), [2021, 2020, 2021, 2027]);
});
