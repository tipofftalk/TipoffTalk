// Reasons under a trade, the closing question, and ESPN's wire lines in plain words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = f => readFileSync(new URL(f, import.meta.url), 'utf8'), noop = () => {};
const ctx = vm.createContext({ document: { addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], fonts: { ready: { then: noop } } }, addEventListener: noop, requestAnimationFrame: noop, localStorage: { getItem: () => null, setItem: noop }, Intl, URL, console, state: { page: '' }, location: {} });
for (const f of ['core.js', 'savant.js', 'trade-engine.js', 'trade-story.js', 'tools.js', 'team.js']) vm.runInContext(read('../site/dist/' + f), ctx);
const run = code => vm.runInContext(code, ctx), plain = x => JSON.parse(JSON.stringify(x));
ctx.league = JSON.parse(read('fixtures/league-2026-12-28.json')); ctx.date = '2026-12-28';
const id = (team, name) => ctx.league.teams[team].players.find(p => p.name === name).id, first = (team, year) => ctx.league.teams[team].picks.find(p => p.round === 1 && p.year === year && p.desc === 'Own').id;
const S = (name, ppg, more = {}) => ({ name, position: 'G', gp: 25, mpg: 32, ppg, rpg: 4, apg: 3, bpg: .3, threeM: 50, threeA: 140, threePct: 35.7, ...more });
const about = (players, more = {}) => ({ players, ranks: {}, hurt: new Map(), today: ctx.date, ...more });
const go = (moves, a) => { ctx.moves = moves; ctx.about = a; const teams = [...new Set(moves.flatMap(m => [m.from, m.to]))]; ctx.teamsIn = teams; return plain(run('(()=>{const r=checkTrade(league,{date,teams:[...teamsIn],moves:[...moves]});return {r,why:whyYes(r,league,about),ask:whoSaysNo(r,league,about)}})()')); };
const move = (from, to, what) => (typeof what === 'number' ? { pick: first(from, what), from, to } : { player: id(from, what), from, to });
const texts = l => l.map(x => x.text);

const sabonis = [move('SAC', 'MIL', 'Domantas Sabonis'), move('MIL', 'SAC', 'Tyler Herro'), move('MIL', 'SAC', 'Kyle Kuzma')];
const stats = [S('Domantas Sabonis', 14.5, { position: 'C', rpg: 12.7 }), S('Tyler Herro', 20.6, { threePct: 40.2, threeM: 80, threeA: 199 }), S('Kyle Kuzma', 13)];
test('reasons are real numbers, and every line carries them', () => {
  const { why, ask } = go(sabonis, about(stats, { ranks: { SAC: [{ label: 'Points a game', rank: 29 }, { label: 'Three-point %', rank: 24 }] } }));
  assert.deepEqual(texts(why.SAC), ["Gets off Sabonis's $48.6M next season.", '29th in scoring. Herro averages 20.6.', '24th in three-point shooting. Herro hits 40.2%.']);
  assert.equal(why.SAC[0].facts.find(f => f.what === 'Difference').value, ctx.league.teams.SAC.players.find(p => p.name === 'Domantas Sabonis').years[1]);
  assert.deepEqual(texts(why.MIL), ['Sabonis grabs 12.7 rebounds a game.']);
  assert.equal(ask.matchup, 'Herro and Kuzma for Sabonis');
  for (const l of Object.values(why).flat()) assert.ok(l.facts.length && l.facts.every(f => f.what && f.value !== undefined), l.text);
});
test('no feeds: only contract and pick lines, and nothing is made up', () => {
  const { why } = go(sabonis, about([]));
  assert.deepEqual(texts(why.SAC), ["Gets off Sabonis's $48.6M next season."]); assert.deepEqual(texts(why.MIL), ["Herro's deal is up this summer. Sabonis is signed through 2027-28."]);
});
test('a player who is out for weeks is never sold as an upgrade', () => {
  const hurt = new Map([['tyler herro', { kind: 'out', part: 'Knee', back: '2027-03-01' }]]);
  assert.ok(!texts(go(sabonis, about(stats, { hurt })).why.SAC).some(t => /Herro/.test(t)));
});
test('no upgrade lines when we have no stats for a big contract going out', () => assert.ok(!texts(go(sabonis, about(stats.slice(1))).why.SAC).some(t => /Herro/.test(t))));
test('the closing question states a fact and never calls a loser', () => {
  const { ask } = go([move('OKC', 'WSH', 'Shai Gilgeous-Alexander'), move('WSH', 'OKC', 'Alex Sarr'), move('WSH', 'OKC', 2032)], about([S('Shai Gilgeous-Alexander', 30.7), S('Alex Sarr', 10)]));
  assert.equal(ask.title, 'Who says no?'); assert.equal(ask.lean, 'OKC'); assert.equal(ask.hint, "The Thunder give up Shai Gilgeous-Alexander's 30.7 points a game."); assert.equal(ask.matchup, 'Gilgeous-Alexander for Sarr and a first');
});
test('unfinished trades get nothing', () => { const { why, ask } = go([move('SAC', 'MIL', 'Domantas Sabonis')], about(stats)); assert.deepEqual(why, {}); assert.equal(ask, null); });

for (const [code, wire, want] of [
  ['DEN', 'Acquired G Kriss Dunn and Fs Rui Hachimura and Derrick Jones Jr. from the L.A. Clippers in exchange for Fs Aaron Gordon and Zeke Nnaji and draft consideration.', "The Nuggets got Kriss Dunn, Rui Hachimura and Derrick Jones Jr. from the Clippers. They sent Aaron Gordon and Zeke Nnaji, plus something in the draft that ESPN doesn't spell out."],
  ['UTAH', 'Acquired SG Josh Green and cash considerations from Minnesota Timberwolves for Fs John Konchar and Cody Williams.', 'The Jazz got Josh Green and cash from the Timberwolves. They sent John Konchar and Cody Williams.'],
  ['SAC', 'Traded G Nique Clifford to the Oklahoma City Thunder.', 'The Kings sent Nique Clifford to the Thunder.'],
  ['IND', 'Signed G Blake Wesley to a rest-of-season contract.', 'The Pacers signed Blake Wesley for the rest of the season.'],
  ['SAC', 'Fired head coach Doug Christie.', 'The Kings fired head coach Doug Christie.'],
]) test('plain: ' + wire.slice(0, 60), () => { ctx.w = [wire, code]; assert.equal(run('plainMove(...w)'), want); });
for (const [code, wire] of [
  ['CHI', 'Acquired Minnesota G Mike Conley Jr. and Detroit G Jaden Ivey in a three-team trade.'], ['DEN', 'Acquired draft considerations from Cleveland Guardians for G Peyton Watson.'],
  ['IND', 'Acquired C Ivica Zubac and F Kobe Brown from the L.A. Clippers in exchange for G Bennedict Mathurin, F Isaiah Jackson a 2026 first-round pick, a 2029 first-round pick and a 2028 second-round pick.'],
  ['CLE', 'Acquired Gs Keon Ellis and Dennis Schroder from Los Angeles for F X.'],
]) test('left alone: ' + wire.slice(0, 60), () => { ctx.w = [wire, code]; assert.equal(run('plainMove(...w)'), wire); });
test('a team option or a cheap rookie deal is never called money saved', () => {
  assert.deepEqual(texts(go([move('MIL', 'MEM', 'Caris LeVert'), move('MEM', 'MIL', 'Isaiah Stewart')], about([])).why.MEM), []); // his next season is a team option
  assert.ok(!texts(go([move('CHI', 'LAL', 'Matas Buzelis'), move('LAL', 'CHI', 'Jake LaRavia')], about([])).why.CHI).some(t => /Gets off|Owes/.test(t)));
});
test('when the longer wire line wins, the team it speaks for goes with it', () => {
  ctx.two = [{ date: '2026-12-03', code: 'PHX', text: 'Acquired G A Bee from New Orleans.' }, { date: '2026-12-03', code: 'NO', text: 'Acquired G Jalen Green from Phoenix Suns for G A Bee.' }];
  assert.equal(run("oneEach(two, ['a bee'])[0].code"), 'NO');
});
