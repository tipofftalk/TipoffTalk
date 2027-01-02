// Last night's biggest, Make it work, real trades in words, playoff series, and the moments with names.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { goodDay, lines, fetchNight } from '../server/night.mjs';
const read = f => readFileSync(new URL('../site/dist/' + f, import.meta.url), 'utf8'), plain = x => JSON.parse(JSON.stringify(x));

const names = ['PTS', 'REB', 'AST', 'STL', 'BLK', 'FG', '3PT', 'FT'], man = (id, pts) => ({ athlete: { id, displayName: 'Player ' + id }, stats: [String(pts), '5', '4', '1', '0', '10-20', '2-5', '3-4'] });
const game = (id, over = true) => ({ id, season: { type: 2 }, status: { type: { completed: over, description: over ? 'Final' : 'Halftime' } }, competitions: [{ competitors: [{ homeAway: 'home', score: '110', team: { abbreviation: 'TOR' } }, { homeAway: 'away', score: '99', team: { abbreviation: 'NY' } }] }] });
const box = (a, b) => ({ boxscore: { players: [{ team: { abbreviation: 'TOR' }, statistics: [{ names, athletes: [man('1', a)] }] }, { team: { abbreviation: 'NY' }, statistics: [{ names, athletes: [man('2', b)] }] }] } });
const feed = (games, boxes) => async url => { const id = /event=(\w+)/.exec(url)?.[1]; if (id && !boxes[id]) return { ok: false, status: 500 }; return { ok: true, json: async () => (id ? boxes[id] : { events: games }) }; };

test('the night list takes the biggest line from every box score', async () => {
  const r = await fetchNight('2026-12-31', { get: feed([game('a'), game('b'), game('c', false)], { a: box(20, 31), b: box(42, 8) }) });
  assert.deepEqual(r.top.map(p => [p.pts, p.team, p.won]), [[42, 'TOR', true], [31, 'NY', false], [20, 'TOR', true], [8, 'NY', false]]); assert.equal(r.over, false); assert.equal(r.done, 2);
});
test('no list at all when a box score is missing, because it could hide the biggest line', async () => {
  await assert.rejects(fetchNight('2026-12-31', { get: feed([game('a'), game('b')], { a: box(20, 31) }) }), /1 of 2/);
  assert.equal(lines(game('a'), { boxscore: { players: [] } }), null);
});
test('only real dates are asked for', () => { const now = new Date('2027-01-02T12:00Z'); assert.ok(goodDay('2027-01-01', now)); for (const d of ['2027-02-01', '2027-1-1', '1999-01-01', '', undefined, '2026-12-31&x=1']) assert.ok(!goodDay(d, now), String(d)); });

const eng = vm.createContext({}); for (const f of ['trade-engine.js', 'trade-fix.js']) vm.runInContext(read(f), eng);
const L = () => JSON.parse(readFileSync(new URL('./fixtures/league-2026-12-21.json', import.meta.url), 'utf8'));
test('Make it work only offers trades the rule checker passes, and never throws in a star', () => {
  const league = L(), codes = Object.keys(league.teams); let broken = 0, fixed = 0;
  for (let i = 0; i < 30; i++) {
    const a = codes[i], b = codes[(i + 7) % 30], top = league.teams[a].players.filter(p => !p.twoWay).sort((x, y) => y.salary - x.salary)[1], low = league.teams[b].players.filter(p => !p.twoWay && p.salary).sort((x, y) => x.salary - y.salary)[2];
    const t = { date: '2026-12-21', teams: [a, b], moves: [{ player: top.id, from: a, to: b }, { player: low.id, from: b, to: a }] }; if (eng.checkTrade(league, t).verdict === 'works') continue; broken++;
    for (const f of eng.fixTrade(league, t)) { fixed++; const v = eng.checkTrade(league, { ...t, moves: f.moves, date: f.date }).verdict; assert.ok(v === 'works' || v === 'check', `${a}-${b} ${v}`); assert.ok(f.date <= league.rules.deadline); for (const x of f.add || []) assert.ok(x.p.salary < 38e6); }
  }
  assert.ok(broken > 5 && fixed > 5, `${broken} broken, ${fixed} fixes`);
});
test('Make it work offers nothing after the deadline', () => { const league = L(), a = league.teams.TOR.players[0], b = league.teams.NY.players[0]; assert.equal(eng.fixTrade(league, { date: '2027-03-01', teams: ['TOR', 'NY'], moves: [{ player: a.id, from: 'TOR', to: 'NY' }, { player: b.id, from: 'NY', to: 'TOR' }] }).length, 0); });

const noop = () => {}, el = () => ({ addEventListener: noop, setAttribute: noop, style: { setProperty: noop }, classList: { add: noop, remove: noop, toggle: noop }, querySelectorAll: () => [], querySelector: () => null });
const site = vm.createContext({ document: { addEventListener: noop, querySelector: () => el(), querySelectorAll: () => [], body: el(), documentElement: el(), fonts: { ready: Promise.resolve(), load: noop } }, window: {}, addEventListener: noop, localStorage: { getItem: () => null, setItem: noop }, location: { hash: '' }, navigator: {}, matchMedia: () => ({ matches: false, addEventListener: noop }), setTimeout, setInterval: noop, queueMicrotask, fetch: async () => { throw new Error('no network'); }, AbortSignal, URL, URLSearchParams, console, Intl });
for (const f of ['core.js', 'deadline.js', 'playoffs.js', 'moments.js']) vm.runInContext(read(f), site);
if (!vm.runInContext("typeof findText === 'function'", site)) vm.runInContext(read('find.js').match(/^(?:const|function) findText[^\n]*(?:\n[^\n]+)*?;?\n/m)[0], site);
const all = ['app.js', 'tools.js', 'game.js', 'team.js'].map(read).join('\n').split('\n'), line = name => all.find(l => l.startsWith(`const ${name} =`)) || read('app.js').match(new RegExp(`^function ${name}\\([\\s\\S]*?\\n}\\n`, 'm'))?.[0] || '';
for (const n of ['sides', 'phase', 'calledOff', 'gameLabel', 'teamById']) if (line(n)) vm.runInContext(line(n), site);
const run = code => plain(vm.runInContext(code, site));
test("ESPN's trade sentences turn into who got what", () => {
  const got = text => run(`dealSides(${JSON.stringify({ code: 'GS', text })})`);
  assert.deepEqual(got('Acquired C Anthony Davis from Washington in exchange for F Draymond Green, G Moses Moody and a 2032 first-round pick.'), { GS: [{ name: 'Anthony Davis' }], WSH: [{ name: 'Draymond Green' }, { name: 'Moses Moody' }, { pick: '2032 1st' }] });
  assert.equal(got('Acquired C Somebody Good from a team to be named.'), null); assert.equal(got('Signed G Somebody Good.'), null);
});
test('playoff series are counted from final scores', () => {
  const g = (id, n, home, hs, as) => ({ id, date: `2026-04-${20 + n}T00:00Z`, season: { type: 3 }, status: { type: { completed: true, state: 'post', description: 'Final' } }, competitions: [{ notes: [{ headline: `East 1st Round - Game ${n}` }], competitors: [{ homeAway: 'home', score: String(hs), winner: hs > as, team: { abbreviation: home } }, { homeAway: 'away', score: String(as), winner: as > hs, team: { abbreviation: home === 'NY' ? 'TOR' : 'NY' } }] }] });
  const games = [g('1', 1, 'NY', 100, 90), g('2', 2, 'NY', 90, 100), g('3', 3, 'TOR', 90, 100), g('1', 1, 'NY', 100, 90)];
  const s = run(`seriesFrom(${JSON.stringify(games)}).map(x => [x.round, x.conf, x.codes, x.wins, x.over, seriesCall(x)])`);
  assert.deepEqual(s, [[1, 'East', ['NY', 'TOR'], [2, 1], false, 'Knicks lead 2-1']]);
  assert.deepEqual(run("['West Semifinals - Game 4','EASTERN CONFERENCE FINALS - GAME 6','NBA Finals - Game 7'].map(t => seriesRound(t).round)"), [2, 3, 4]);
});
test('every famous moment is found by its own title, and lands on a real date', () => {
  const r = run("MOMENTS.map(m => [m[12], momentFor(m[12])?.title, m[3], m[2], m[7]])"); assert.ok(r.length > 70);
  for (const [title, hit, day, id, score] of r) { assert.equal(hit, title); assert.match(day, /^(199[4-9]|20[0-2]\d)-\d\d-\d\d$/, title); if (id) assert.match(score, /^\d+-\d+$/); }
});
test('asking about a series gives the series, not a moment from it', () => {
  const t = q => run(`(momentFor(${JSON.stringify(q)})?.title) || null`);
  for (const q of ['LeBron vs Magic 2009', 'Warriors vs Cavs 2016 finals', 'Luka vs Clippers', 'kobe vs suns 2006', 'when AD and Jrue went crazy against Portland']) assert.equal(t(q), null, q);
  for (const [q, a] of [['dirk flu game', 'Dirk with a 101 fever'], ['the flu game', 'The flu game'], ['haliburton choke sign', 'Haliburton does the choke sign'], ['LeBron shot vs the magic', 'One second vs Orlando'], ['tmac 13 in 33', '13 points in 33 seconds']]) assert.equal(t(q), a, q);
});
test('the big-night graphic leads with the best line, not the first one', () => {
  vm.runInContext(read('graphics.js').split('\n').find(l => l.startsWith('const leadNight')), site);
  const s = [{ code: 'TOR', won: true }, { code: 'WSH', won: false }], men = [{ n: 'Sarr', team: 'WSH', pts: '24', reb: '4', ast: '1' }, { n: 'Barrett', team: 'TOR', pts: '35', reb: '5', ast: '6' }, { n: 'Dybantsa', team: 'WSH', pts: '19', reb: '7', ast: '2' }];
  assert.equal(run(`${JSON.stringify(men)}.sort((a, b) => leadNight(b, ${JSON.stringify(s)}) - leadNight(a, ${JSON.stringify(s)}))[0].n`), 'Barrett');
});
