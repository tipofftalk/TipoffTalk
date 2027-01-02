import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { roundOf } from '../scripts/vault/rounds.mjs';

const site = f => readFileSync(new URL('../site/dist/' + f, import.meta.url), 'utf8'), noop = () => {};
const ctx = vm.createContext({ console, document: { addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], fonts: { ready: { then: noop } } }, addEventListener: noop, requestAnimationFrame: noop, localStorage: { getItem: () => null, setItem: noop }, location: { hash: '' }, Intl, URL, setTimeout, queueMicrotask: noop, matchMedia: () => ({ matches: false }) });
for (const f of ['core.js', 'faces.js', 'eras.js', 'minimums.js', 'savant.js', 'alltime.js', 'player.js', 'game.js', 'headlines.js', 'cards.js', 'graphics.js', 'pickgames.js', 'remember.js', 'vault.js']) vm.runInContext(site(f), ctx);
ctx.RAW = JSON.parse(site('data/vault.json')); ctx.OLD = JSON.parse(site('data/alltime.json')); vm.runInContext("LEAGUE = { teams: {} }; Object.assign(VAULT, readVault(RAW)); ALL_TIME.raw = OLD; ALL_TIME.players = OLD.players.map(p => ({ ...p, all: true }))", ctx);
const run = code => JSON.parse(JSON.stringify(vm.runInContext(code, ctx)));

test('famous nights are in the Vault with the right numbers', () => {
  const has = (name, pts, date, team, foe) => assert.ok(run(`VAULT.rows.some(r => r.name === ${JSON.stringify(name)} && r.pts === ${pts} && r.date === '${date}' && r.team === '${team}' && r.opponent === '${foe}')`), `${name} ${pts}`);
  has('Kobe Bryant', 81, '2006-01-22', 'LAL', 'TOR'); has('David Robinson', 71, '1994-04-24', 'SA', 'LAC'); has('Luka Doncic', 73, '2024-01-26', 'DAL', 'ATL'); has('Devin Booker', 70, '2017-03-24', 'PHX', 'BOS');
  has('Donovan Mitchell', 71, '2023-01-02', 'CLE', 'CHI'); has('Tracy McGrady', 62, '2004-03-10', 'ORL', 'WSH'); has('LeBron James', 51, '2018-05-31', 'CLE', 'GS'); has('Klay Thompson', 60, '2016-12-05', 'GS', 'IND'); has('Kyrie Irving', 41, '2016-06-13', 'CLE', 'GS'); has('LeBron James', 41, '2016-06-13', 'CLE', 'GS');
});
test('counts match the real career totals of men whose careers are over', () => {
  const regular = (name, least) => run(`VAULT.rows.filter(r => r.name === ${JSON.stringify(name)} && r.round === 0 && r.pts >= ${least}).length`);
  assert.equal(regular('Kobe Bryant', 40), 122); assert.equal(regular('Kobe Bryant', 50), 25); assert.equal(regular('Allen Iverson', 40), 79); assert.equal(regular('Allen Iverson', 50), 11);
});
test('nothing impossible got in', () => {
  const bad = run("VAULT.rows.filter(r => !(r.pts >= 40 || r.reb >= 22 || r.ast >= 18) || r.pts > r.us || r.us === r.them || !TEAM_COLORS[r.team] || !TEAM_COLORS[r.opponent] || (!r.counted && r.pts !== 2 * r.fgm + r.thm + r.ftm) || r.fgm > r.fga || r.thm > r.tha)"); assert.deepEqual(bad.slice(0, 3), []);
  assert.equal(run('new Set(VAULT.rows.map(r => r.id + r.who)).size === VAULT.rows.length'), true); assert.equal(run("VAULT.rows.filter(r => r.date < '1993-11-05').length"), 0);
});
test('on this day: biggest first, each man once, and never today itself', () => {
  assert.deepEqual(run("dayNights('01-22').slice(0, 3).map(r => r.name)"), ['Kobe Bryant', 'Joel Embiid', 'Karl-Anthony Towns']); assert.equal(run("dayNights('01-22', VAULT.rows, '2006-01-22').some(r => r.pts === 81)"), false);
  assert.equal(run("(l => new Set(l.map(r => r.who)).size === l.length)(dayNights('01-02'))"), true);
  assert.deepEqual(run("[dayShift('03-01', -1), dayShift('12-31', 1), dayOf('02-29'), dayOf('02-31') === gameDay().slice(5), dayOf('<b>') === gameDay().slice(5)]"), ['02-29', '01-01', '02-29', true, true]);
});
test('old teams keep their names, and rounds are read from ESPN\'s labels', () => {
  assert.equal(run("nightFoe({ away: true, opponent: 'OKC', year: 1996 })"), 'at the Sonics'); assert.equal(run("nightFoe({ away: false, opponent: 'BKN', year: 2004 })"), 'vs the Nets');
  const r = (note, type = 3) => roundOf({ note, type }); assert.deepEqual(r('West 1st Round - Game 5'), [1, 5]); assert.deepEqual(r('EASTERN CONFERENCE SEMIFINALS - GAME 7'), [2, 7]); assert.deepEqual(r('East Finals - Game 5'), [3, 5]); assert.deepEqual(r('NBA Finals - Game 1'), [4, 1]); assert.deepEqual(r('PLAYOFFS'), ['po', 0]); assert.deepEqual(r('', 2), [0, 0]);
});
test('Who dropped it? always has one right answer', () => {
  const games = run("(() => { let s = 7; const roll = () => (s = s * 16807 % 2147483647) / 2147483647; return Array.from({ length: 200 }, (_, i) => newDropped(i % 10, VAULT.rows, roll)).map(d => d && { who: d.r.who, pts: d.r.pts, four: d.four.map(m => m.id) }); })()");
  for (const g of games) { assert.ok(g); assert.equal(new Set(g.four).size, 4); assert.ok(g.four.includes(g.who)); assert.ok(g.pts >= 45); } assert.ok(new Set(games.map(g => g.who)).size > 12, 'not the same few men');
});
