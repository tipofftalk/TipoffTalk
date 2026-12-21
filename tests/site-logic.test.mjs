// Stat checker, splits, the 65-game rule, career rows, team ranks and shot parsing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = f => readFileSync(new URL('../site/dist/' + f, import.meta.url), 'utf8');
const noop = () => {};
const ctx = vm.createContext({ document: { addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], fonts: { ready: { then: noop } } }, addEventListener: noop, requestAnimationFrame: noop, localStorage: { getItem: () => null, setItem: noop }, Intl, URL, console, state: { page: '' }, location: {} });
for (const f of ['names.js', 'core.js', 'instagram-tags.js', 'savant.js', 'trade-engine.js', 'game.js', 'player.js', 'claims.js', 'team.js']) vm.runInContext(read(f), ctx);
const run = code => vm.runInContext(code, ctx);
const plain = x => JSON.parse(JSON.stringify(x));

const P = (name, ppg, more = {}) => ({ id: name, name, team: 'LAL', gp: 23, mpg: 36, ppg, rpg: 6.7, apg: 7.8, threePct: 36.1, ftPct: 85.7, ts: 61.2, fgPct: 45.7, spg: 1.8, bpg: .5, ...more });
ctx.players = [P('Luka Doncic', 36.4), P('Shai Gilgeous-Alexander', 30.9), P('Victor Wembanyama', 31.9), P('Jalen Brunson', 25.4), P('Jalen Johnson', 19.7), P('Keldon Johnson', 8.3), P("De'Aaron Fox", 22), P('Kelly Oubre Jr.', 14)];
const game = (date, pts, more = {}) => ({ date, pts, reb: 5, ast: 5, stl: 1, blk: 0, mins: 35, fgm: 10, fga: 20, thm: 4, tha: 10, ftm: 4, fta: 5, home: true, away: false, result: 'W', played: true, ...more });
ctx.rows = [game('2026-12-18', 42), game('2026-12-16', 40, { home: false, away: true }), game('2026-12-06', 27), game('2026-12-02', 45, { thm: 0 }), game('2026-11-30', 26, { result: 'L', mins: 17 }), game('2026-11-28', 10, { mins: 16 }), game('2026-11-26', 9, { mins: 18 }), game('2026-11-24', 30, { mins: 14 })];
const claim = t => plain(run(`(()=>{const c=readClaim(${JSON.stringify(t)},players,IG_PLAYER_NICKNAMES);return c.problem?c:{who:c.player.name,type:c.type,...checkClaim(c,{rows,pool:players})}})()`));

for (const [text, who, truth, value] of [
  ['Luka Dončić averages 36.4 points', 'Luka Doncic', true, '36.4'],
  ['Luka is averaging 36 ppg', 'Luka Doncic', true, '36.4'],
  ['Luka averages 37 points', 'Luka Doncic', false, '36.4'],
  ['SGA averages over 30 points a game', 'Shai Gilgeous-Alexander', true, '30.9'],
  ['wemby averages less than 30 points', 'Victor Wembanyama', false, '31.9'],
  ["De'Aaron Fox averages 22 points", "De'Aaron Fox", true, '22.0'],
  ['Kelly Oubre averages 14 points', 'Kelly Oubre Jr.', true, '14.0'],
  ['Luka shoots 36.1% from three', 'Luka Doncic', true, '36.1%'],
  ['Luka is shooting 40 percent from 3', 'Luka Doncic', false, '36.1%'],
  ['Luka shoots 32% from three over his last 5 games', 'Luka Doncic', true, '32.0%'],
  ['Luka Doncic has averaged 36 points over his last five games', 'Luka Doncic', true, '36.0'],
  ['Luka averages 27.3 points over the last 7 home games', 'Luka Doncic', false, '27.0'],
  ['Luka averages 27 points over the last 7 home games', 'Luka Doncic', true, '27.0'],
  ['Luka averages 33 points', 'Luka Doncic', false, '36.4'],
  ['Luka averages 36.4 points in 23 games', 'Luka Doncic', true, '36.4'],
  ['Luka three point percentage is 36.1%', 'Luka Doncic', true, '36.1%'],
  ['Luka has two 43 point games', 'Luka Doncic', false, '1'],
  ['Luka averages 40 points on the road', 'Luka Doncic', true, '40.0'],
  ['Luka has 3 games with 40+ points', 'Luka Doncic', true, '3'],
  ['Luka has scored 40 points four times', 'Luka Doncic', false, '3'],
  ['Luka has three 40 point games', 'Luka Doncic', true, '3'],
  ['Luka leads the league in scoring', 'Luka Doncic', true, '#1'],
  ['Brunson is top 5 in points', 'Jalen Brunson', true, '#4'],
  ['Shai is 2nd in scoring', 'Shai Gilgeous-Alexander', false, '#3'],
]) test('claim: ' + text, () => { const r = claim(text); assert.deepEqual([r.who, r.truth, r.value], [who, truth, value], JSON.stringify(r)); });
for (const text of ['', 'Michael Jordan averages 30 points', 'Johnson averages 20 points', 'Luka is him', 'Luka averages points', 'Luka averaged 33.9 points last season', 'Luka scored 40 in 3 straight games', 'Luka averages 36 points and 8 assists', 'Luka career average is 29 points'])
  test('claim it should not judge: ' + (text || '(empty)'), () => assert.ok(claim(text).problem, JSON.stringify(claim(text))));

test('splits use totals, and last 5 means the last 5 played', () => {
  const s = plain(run('sumGames(splitList(rows).find(x=>x[0]==="last5")[2])'));
  assert.equal(s.n, 5); assert.equal(s.pts, 36); assert.equal(s.three, 32); assert.equal(s.ts.toFixed(2), (100 * 180 / (2 * (100 + .44 * 25))).toFixed(2));
});
test('65-game rule: 20 minutes counts, plus at most two games of 15 to 20', () => assert.equal(run('awardGames(rows)'), 4 + 2));
test('season age is on February 1', () => {
  assert.equal(run('seasonAge("2/28/1999", 2027)'), 27); assert.equal(run('seasonAge("1/15/1999", 2027)'), 28); assert.equal(run('seasonAge("2/1/1999", 2027)'), 28); assert.equal(run('seasonAge("26/8/1989", 2027)'), null);
});
test('a traded season uses the combined row', () => {
  ctx.d = { categories: [{ name: 'averages', names: ['avgPoints'], statistics: [{ teamId: '12', season: { year: 2026, displayName: '2025-26' }, stats: ['25.4'] }, { teamId: '5', season: { year: 2026, displayName: '2025-26' }, stats: ['20.5'] }, { season: { year: 2026, displayName: '2025-26' }, stats: ['23.6'] }] }] };
  const r = plain(run('careerSeasons(d,"8/26/1989")')); assert.equal(r.length, 1); assert.equal(r[0].avgPoints, 23.6); assert.equal(r[0].age, 36);
});
test('team ranks: fewest points allowed is first, ties share a rank', () => {
  ctx.t = { categories: [{ name: 'offensive', names: ['avgPoints'] }], teams: Array.from({ length: 30 }, (_, i) => ({ team: { id: i + 1 }, categories: [{ name: 'offensive', displayName: 'Own Offensive', values: [100 + Math.min(i, 28)] }, { name: 'offensive', displayName: 'Opponent Offensive', values: [100 + i] }] })) };
  const r = plain(run('teamRanks(t)')); assert.deepEqual(r[30].map(x => x.rank), [1, 30]); assert.deepEqual(r[29].map(x => x.rank), [1, 29]); assert.deepEqual(r[1].map(x => x.rank), [30, 1]);
});
test('shots: free throws and plays with no location are left out', () => {
  const shot = (o = {}) => ({ shootingPlay: true, scoringPlay: true, scoreValue: 2, pointsAttempted: 2, type: { text: 'Jump Shot' }, team: { id: '13' }, participants: [{ athlete: { id: '1' } }], coordinate: { x: 25, y: 2 }, ...o });
  ctx.g = { plays: [shot(), shot({ pointsAttempted: 3, scoreValue: 3, coordinate: { x: 2, y: 3 } }), shot({ pointsAttempted: 1, type: { text: 'Free Throw - 1 of 2' } }), shot({ coordinate: { x: -214748340, y: -214748365 } }), shot({ shootingPlay: false })] };
  assert.deepEqual(plain(run('shotsIn(g).map(shotZone)')), ['At the rim', 'Corner threes']);
});
