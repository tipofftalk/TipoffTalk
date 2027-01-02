import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { bigNights, fetchRecent, finals, neutral, roundCode } from '../server/recent.mjs';

const site = f => readFileSync(new URL('../site/dist/' + f, import.meta.url), 'utf8'), noop = () => {};
const ctx = vm.createContext({ console, document: { addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], fonts: { ready: { then: noop } } }, addEventListener: noop, requestAnimationFrame: noop, localStorage: { getItem: () => null, setItem: noop }, location: { hash: '' }, Intl, URL, setTimeout, queueMicrotask: noop, matchMedia: () => ({ matches: false }) });
for (const f of ['core.js', 'faces.js', 'eras.js', 'minimums.js', 'savant.js', 'alltime.js', 'player.js', 'game.js', 'headlines.js', 'cards.js', 'graphics.js', 'pickgames.js', 'remember.js', 'vault.js', 'rivals.js']) vm.runInContext(site(f), ctx);
const CODES = 'ATL BOS BKN CHA CHI CLE DAL DEN DET GS HOU IND LAC LAL MEM MIA MIL MIN NO NY OKC ORL PHI PHX POR SAC SA TOR UTAH WSH'.split(' ');
ctx.FILES = Object.fromEntries(CODES.map(c => [c, JSON.parse(site(`data/h2h/${c}.json`))])); ctx.CODES = CODES; vm.runInContext('RIVAL.files = FILES', ctx);
const run = code => JSON.parse(JSON.stringify(vm.runInContext(code, ctx)));

test('every season adds up: real records, and 82 games each', () => {
  const season = (c, y) => run(`tally(CODES.filter(x => x !== '${c}').flatMap(x => rivalGames('${c}', x)).filter(g => g.year === ${y} && g.round === 0))`);
  for (const [c, y, w, l] of [['CHI', 1996, 72, 10], ['GS', 2016, 73, 9], ['TOR', 2019, 58, 24], ['CHA', 2012, 7, 59], ['BKN', 2010, 12, 70], ['LAL', 2001, 56, 26], ['MIA', 2013, 66, 16], ['LAL', 2020, 52, 19]]) assert.deepEqual(season(c, y), [w, l], `${c} ${y}`);
  const odd = run("CODES.flatMap(c => [...Array(33)].map((_, i) => 1994 + i).map(y => { const n = CODES.filter(x => x !== c).flatMap(x => rivalGames(c, x)).filter(g => g.year === y && g.round === 0).length; return [c, y, n, ({ 1999: 50, 2012: 66, 2021: 72 })[y] || 82]; })).filter(([c, y, n, want]) => n && n !== want && y !== 2000 && y !== 2020).map(x => x.join(' '))");
  assert.deepEqual(odd.sort(), ['BOS 2013 81 82', 'IND 2013 81 82']); // called off after the marathon bombing and never played
});
test('both teams\' files tell the same story', () => {
  assert.deepEqual(run("CODES.flatMap(a => CODES.filter(b => b > a).filter(b => { const x = tally(rivalGames(a, b)), y = tally(rivalGames(b, a)); return x[0] !== y[1] || x[1] !== y[0]; }).map(b => a + b))"), []);
});
test('every finished playoff series has a winner, and famous ones are right', () => {
  const bad = run("CODES.flatMap(a => CODES.filter(b => b > a).flatMap(b => rivalry(a, b).series.filter(s => !s.half && !(Math.max(s.w, s.l) === 4 && Math.min(s.w, s.l) < 4) && !(s.year < 2003 && s.round === 1 && Math.max(s.w, s.l) === 3)).map(s => [a, b, s.year, s.w, s.l].join(' '))))"); assert.deepEqual(bad, []);
  const s = (a, b, y) => run(`(s => [s.w, s.l, s.round])(rivalry('${a}', '${b}').series.find(s => s.year === ${y}))`);
  assert.deepEqual(s('CLE', 'GS', 2016), [4, 3, 4]); assert.deepEqual(s('NO', 'POR', 2018), [4, 0, 1]); assert.deepEqual(s('TOR', 'GS', 2019), [4, 2, 4]); assert.deepEqual(s('HOU', 'ORL', 1995), [4, 0, 4]); assert.deepEqual(s('BOS', 'TOR', 2020), [4, 3, 2]); assert.deepEqual(s('LAL', 'BOS', 2008), [2, 4, 4]);
  assert.equal(run("rivalry('PHI', 'LAL').half"), true); assert.equal(run("rivalRows('PHI', 'LAL', rivalry('PHI', 'LAL')).some(r => r[0] === 'Playoff wins')"), false);
});
test('"own" is only said when it is earned', () => {
  assert.equal(run("rivalCall('BOS', 'TOR', [60, 40])"), 'The Celtics own the Raptors'); assert.equal(run("rivalCall('TOR', 'BOS', [40, 60])"), 'The Celtics own the Raptors'); assert.equal(run("rivalCall('BOS', 'TOR', [59, 41])"), 'Celtics lead 59-41'); assert.equal(run("rivalCall('BOS', 'TOR', [9, 1])"), 'Celtics lead 9-1'); assert.equal(run("rivalCall('BOS', 'TOR', [5, 5])"), 'Dead even');
});
test('newer games join the file once', () => {
  ctx.NEW = { last: 20991231, all: [[20991230, 'BOS', 100, 'TOR', 101, 0, 0, 0], [20051230, 'BOS', 100, 'TOR', 101, 0, 0, 0], [20991231, 'TOR', 90, 'BOS', 99, 1, 7, 0]] };
  const [before, after] = run("[rivalGames('TOR', 'BOS', RIVAL.files.TOR, null).length, rivalGames('TOR', 'BOS', RIVAL.files.TOR, NEW).slice(-2)]"); assert.equal(run("rivalGames('TOR', 'BOS', RIVAL.files.TOR, NEW).length"), before + 2); assert.deepEqual(after.map(g => [g.us, g.them, g.home, g.neutral, g.won]), [[101, 100, false, false, true], [90, 99, true, true, false]]);
  const v = run("joinVault({ rows: [1], info: { first: 1, last: 20261231, games: 10, missing: 1 } }, { first: 20261230, last: 20270105, games: 2, missing: 1, g: [['1', 20261230, 2027, 0, 0, 'LAL', 120, 'BOS', 110], ['2', 20270105, 2027, 0, 0, 'LAL', 120, 'BOS', 110]], p: [['9', 'A B']], r: [[0, 0, 1, 41, 1, 1, 1, 1, 15, 20, 1, 2, 10, 10], [1, 0, 1, 42, 1, 1, 1, 1, 15, 20, 2, 2, 10, 10]], all: [[20261230], [20270105]] })"); assert.equal(v.rows.length, 2); assert.equal(v.rows[1].pts, 42); assert.deepEqual(v.info, { first: 1, last: 20270105, games: 11, missing: 2 });
});
const event = (id, date, a, b, o = {}) => ({ id, date, season: { year: 2027, type: o.type || 2 }, status: { type: { completed: o.done !== false } }, competitions: [{ neutralSite: !!o.neutral, notes: o.note ? [{ headline: o.note }] : [], competitors: [a, b].map(([code, pts, top], i) => ({ homeAway: i ? 'away' : 'home', score: String(pts), team: { abbreviation: code }, leaders: [{ name: 'points', leaders: [{ value: top || 20 }] }] })) }] });
test('the server only counts real, finished, newer games', () => {
  const d = { events: [event('1', '2027-01-06T01:00Z', ['LAL', 120, 45], ['BOS', 110]), event('2', '2027-01-06T01:00Z', ['LAL', 20], ['BOS', 11], { done: false }), event('3', '2027-01-06T01:00Z', ['STARS', 120], ['STRIPES', 110]), event('4', '2026-12-30T01:00Z', ['LAL', 120], ['BOS', 110]), event('5', '2027-01-06T01:00Z', ['NY', 0], ['CHI', 0])] };
  assert.deepEqual(finals(d, 20261231).map(g => [g.id, g.day]), [['1', 20270105]]);
  assert.deepEqual(['NBA Cup Championship', 'NBA In-Season Tournament Championship', 'East 1st Round - Game 2', ''].map((note, i) => roundCode({ note, type: i === 2 ? 3 : 2 })), [7, 7, 1, 0]); assert.equal(neutral({ note: 'NBA Cup - Semifinals', day: 1 }), true); assert.equal(neutral({ note: '', day: 20200815 }), true); assert.equal(neutral({ note: 'NBA Cup - Quarterfinals', day: 20261201 }), false);
});
const box = { boxscore: { players: [{ team: { abbreviation: 'LAL' }, statistics: [{ names: ['MIN', 'PTS', 'FG', '3PT', 'FT', 'REB', 'AST', 'STL', 'BLK'], athletes: [{ athlete: { id: '7', displayName: 'Big Night' }, stats: ['40', '45', '15-25', '5-9', '10-11', '8', '6', '2', '0'] }, { athlete: { id: '8', displayName: 'Sat Out' }, stats: [] }, { athlete: { id: '9', displayName: 'Role Player' }, stats: ['20', '9', '4-8', '1-2', '0-0', '3', '1', '0', '0'] }] }] }] } };
test('a 45-point night gets in by itself, and a game without numbers is counted as missing', async () => {
  assert.deepEqual(bigNights(box).map(r => [r.name, r.pts, r.fg]), [['Big Night', 45, [15, 25]]]); assert.equal(bigNights({}), null);
  const get = async url => ({ ok: true, json: async () => (/scoreboard/.test(url) ? { events: /202701/.test(url) ? [event('1', '2027-01-06T01:00Z', ['LAL', 120, 45], ['BOS', 110]), event('2', '2027-01-07T01:00Z', ['NY', 120], ['CHI', 110, 41])] : [] } : /event=1/.test(url) ? box : {}) });
  const d = await fetchRecent({ get, now: new Date('2027-02-03T12:00:00Z'), last: 20261231 }); assert.equal(d.games, 2); assert.equal(d.missing, 1); assert.equal(d.r.length, 1); ctx.REC = d;
  assert.deepEqual(run("readVault(REC).rows.map(r => [r.name, r.date, r.team, r.opponent, r.pts, r.won])"), [['Big Night', '2027-01-05', 'LAL', 'BOS', 45, true]]);
  await assert.rejects(fetchRecent({ get: async () => ({ ok: false, status: 500 }), last: 20261231 }));
});
