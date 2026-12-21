import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildWorld, criticPlayer, criticTeam, criticToday, criticTrade, parseTrade } from '../server/critic.mjs';
import { GET } from '../api/critic.js';

const league = JSON.parse(readFileSync(new URL('../site/dist/data/league.json', import.meta.url)));
const codes = Object.keys(league.teams), day = '2026-12-21';
/* A made-up league, only for tests: 300 players with steadily better numbers, 30 teams. */
const G = ['gamesPlayed', 'avgMinutes', 'avgFouls', 'avgRebounds'], O = ['avgPoints', 'avgFieldGoalsAttempted', 'avgThreePointFieldGoalsAttempted', 'threePointFieldGoalPct', 'avgFreeThrowsAttempted', 'freeThrowPct', 'avgAssists', 'avgTurnovers', 'points', 'fieldGoalsAttempted', 'freeThrowsAttempted'], D = ['avgSteals', 'avgBlocks'];
const real = codes.flatMap(c => league.teams[c].players.slice(0, 10).map(p => ({ ...p, c })));
const world = (tweak = {}, cap = league) => buildWorld({
  players: { categories: [{ name: 'general', names: G }, { name: 'offensive', names: O }, { name: 'defensive', names: D }], athletes: real.map((p, i) => {
    const q = i / 300, v = { gamesPlayed: 25, avgMinutes: 30, avgFouls: 2, avgRebounds: 2 + q * 8, avgPoints: 5 + q * 25, avgFieldGoalsAttempted: 10, avgThreePointFieldGoalsAttempted: 3, threePointFieldGoalPct: 36, avgFreeThrowsAttempted: 2, freeThrowPct: 80, avgAssists: 2 + q * 6, avgTurnovers: .5 + q * .4, points: 25 * (5 + q * 25), fieldGoalsAttempted: 250, freeThrowsAttempted: 50, avgSteals: .3 + q, avgBlocks: .2 + q, ...tweak[i] };
    return { athlete: { id: String(i + 1), displayName: p.name, teamShortName: p.c, position: { abbreviation: 'SF' } }, categories: [['general', G], ['offensive', O], ['defensive', D]].map(([name, keys]) => ({ name, values: keys.map(k => v[k]) })) };
  }) },
  byTeam: { categories: [{ name: 'general', names: ['avgRebounds'] }, { name: 'offensive', names: ['avgPoints', 'threePointFieldGoalPct', 'freeThrowPct', 'avgTurnovers', 'avgAssists'] }], teams: codes.map((c, i) => ({ team: { abbreviation: c, displayName: league.teams[c].name }, categories: [{ name: 'general', displayName: 'Own General', values: [40 + i / 5] }, { name: 'offensive', displayName: 'Own Offensive', values: [105 + i / 2, 33 + i / 10, 75 + i / 10, 16 - i / 10, 22 + i / 5] }, { name: 'offensive', displayName: 'Opponent Offensive', values: [122 - i / 2, 38 - i / 10, 78, 14, 25] }] })) },
  standings: { children: [{ standings: { entries: codes.map((c, i) => ({ team: { abbreviation: c }, stats: Object.entries({ wins: i, losses: 30 - i, differential: i - 15, 'Last Ten Games': i < 5 ? '1-9' : '5-5', Road: '5-10', streak: i ? 'W1' : 'L8' }).map(([name, v]) => ({ name, displayValue: String(v) })) })) } }] },
  league: cap,
});
const say = c => [c.title, c.credit, c.basis, ...c.shots.flatMap(s => [s.value, s.label, s.text])].join(' ');

test('better numbers get better grades', () => {
  const w = world(); assert.equal(criticPlayer(w, '300').grade, 'A'); assert.equal(criticPlayer(w, '1').grade, 'F');
  assert.equal(criticTeam(w, codes[29]).grade, 'A'); assert.equal(criticTeam(w, codes[0]).grade, 'F');
});
test('everyone gets three different complaints, with no blanks', () => {
  const w = world();
  for (const c of [...w.regulars.map(p => criticPlayer(w, p.id)), ...codes.map(x => criticTeam(w, x))]) {
    assert.equal(c.shots.length, 3, c.name); assert.equal(new Set(c.shots.map(s => s.label)).size, 3, c.name); assert.doesNotMatch(say(c), /undefined|NaN|null|Infinity|\u2014/, c.name);
  }
});
test('no grade for a small sample, so nobody is roasted for being hurt', () => {
  const c = criticPlayer(world({ 299: { gamesPlayed: 4 } }), '300'); assert.equal(c.grade, ''); assert.equal(c.shots.length, 0); assert.match(c.basis, /4 games/);
});
test('the turnover shot quotes the real number and rank', () => {
  const s = criticPlayer(world({ 299: { avgTurnovers: 6 } }), '300').shots.find(x => x.label === 'Turnovers a game'); assert.equal(s.value, '6.0'); assert.match(s.text, /No regular/);
});
test('a losing streak is called out', () => assert.ok(criticTeam(world(), codes[0]).shots.some(s => s.value === '8' && s.label === 'Straight losses')));
test('works without salaries, and never mentions money then', () => {
  const w = world({}, null); assert.doesNotMatch(say(criticPlayer(w, '1')), /salary/); assert.doesNotMatch(say(criticTeam(w, codes[0])), /tax|expensive/); assert.throws(() => criticTrade(w, 'TOR-CHI/1.TOR.CHI', day)); assert.equal(criticToday(w, day).wanted.length, 0);
});
test('an illegal trade gets an F and the rule', () => {
  const curry = league.teams.GS.players.find(p => p.name === 'Stephen Curry'), luka = league.teams.LAL.players.find(p => /Don[cč]i[cć]/.test(p.name)), c = criticTrade(world(), `GS-LAL/${curry.id}.GS.LAL_${luka.id}.LAL.GS`, day);
  assert.equal(c.title, 'Not even legal'); const gs = c.teams.find(t => t.code === 'GS'); assert.equal(gs.grade, 'F'); assert.match(gs.shots[0].text, /can't be traded until/);
});
test('trade links are cleaned', () => {
  assert.deepEqual(parseTrade('TOR-CHI-XXX/5.TOR.CHI_9.TOR.XXX/bad', league, day), { teams: ['TOR', 'CHI'], date: day, moves: [{ player: '5', from: 'TOR', to: 'CHI' }] });
  assert.deepEqual(parseTrade('__proto__-constructor/', league, day).teams, []); assert.equal(criticTrade(world(), 'junk', day), null);
});
test('the victim is the same all day', () => { const w = world(); assert.equal(criticToday(w, day).victim.id, criticToday(w, day).victim.id); });
test('the address only takes clean input', async () => {
  for (const q of ['player=1;x', 'team=toronto', 'trade=<b>', 'trade=' + 'a'.repeat(1501)]) assert.equal((await GET(new Request('http://x/api/critic?' + q))).status, 400);
});
