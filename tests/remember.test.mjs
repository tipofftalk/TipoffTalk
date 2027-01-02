import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const read = f => readFileSync(new URL('../site/dist/' + f, import.meta.url), 'utf8'), noop = () => {};
const ctx = vm.createContext({ console, document: { addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], fonts: { ready: { then: noop } } }, addEventListener: noop, requestAnimationFrame: noop, localStorage: { getItem: () => null, setItem: noop }, location: { hash: '' }, navigator: {}, matchMedia: () => ({ matches: false, addEventListener: noop }), setTimeout, clearTimeout, queueMicrotask, Intl, URL });
for (const f of ['core.js', 'faces.js', 'eras.js', 'minimums.js', 'instagram-tags.js', 'savant.js', 'alltime.js', 'player.js', 'game.js', 'find.js', 'headlines.js', 'cards.js', 'graphics.js', 'pickgames.js', 'remember.js']) vm.runInContext(read(f), ctx);
const run = code => JSON.parse(JSON.stringify(vm.runInContext(code, ctx)));
const man = (id, name, team, fame, nicks = []) => { const n = name.toLowerCase(); return { kind: 'player', id, name, n, joined: n.replaceAll(' ', ''), parts: n.split(' '), nicks, fame, all: { team } }; };
ctx.IX = { players: [man('1', 'Anthony Davis', 'NO', 24, ['ad']), man('2', 'DeMarcus Cousins', 'SAC', 19, ['boogie']), man('3', 'Jrue Holiday', 'NO', 16), man('4', 'Rajon Rondo', 'BOS', 10), man('5', 'Klay Thompson', 'GS', 19), man('6', 'Kobe Bryant', 'LAL', 25), man('7', 'Damian Lillard', 'POR', 25, ['dame']), man('8', 'Trae Young', 'ATL', 25), man('9', 'Magic Johnson', 'LAL', 19, ['magic']), man('10', 'Ty Jerome', 'MEM', 21)],
  teams: [['POR', 'portland', 'trail blazers', 'blazers'], ['GS', 'golden state', 'warriors'], ['CLE', 'cleveland', 'cavs'], ['ORL', 'orlando', 'magic'], ['OKC', 'thunder', 'oklahoma city']].map(([code, ...phrases]) => ({ kind: 'team', code, phrases, exact: [code.toLowerCase()] })) };
const ask = text => { ctx.TEXT = text; const a = run('remRead(TEXT, IX)'); return { ...a, who: a.who.map(x => x.p.name + (x.foe ? ' (foe)' : '')), teams: a.teams.map(x => x.code + (x.foe ? ' (foe)' : '')) }; };

test('reads a memory the way a fan says it', () => {
  const a = ask('when Anthony Davis and boogie and jrue went crazy in the playoffs'); assert.deepEqual(a.who, ['Anthony Davis', 'DeMarcus Cousins', 'Jrue Holiday']); assert.equal(a.post, true);
  const b = ask('how good anthony Davis, boogie, rondo, and Jrue holiday were against Portland'); assert.equal(b.who.length, 4); assert.deepEqual(b.teams, ['POR (foe)']);
  const c = ask('Klay game 6'); assert.equal(c.game, 6); assert.equal(c.num, 0); assert.deepEqual(c.who, ['Klay Thompson']);
  const d = ask("Warriors vs Cavs '16 finals"); assert.equal(d.year, 2016); assert.equal(d.round, 4); assert.deepEqual(d.teams, ['GS', 'CLE (foe)']);
});
test('numbers, seasons and words that are also names', () => {
  assert.equal(ask('Kobe dropping 81').num, 81); const t = ask('klay 14 threes'); assert.deepEqual([t.num, t.stat], [14, 'thm']);
  assert.equal(ask('dame 2018-19').year, 2019); assert.equal(ask('dame in the 2020 bubble').num, 0); assert.equal(ask('klay 37 points in 12 minutes').num, 37);
  assert.deepEqual(ask('when young kobe went off').who, ['Kobe Bryant']); assert.deepEqual(ask('trae young 50').who, ['Trae Young']);
  assert.deepEqual(ask('kobe vs the magic 2009').teams, ['ORL (foe)']); assert.deepEqual(ask('kobe and magic').who, ['Kobe Bryant', 'Magic Johnson']);
});
test('somebody else with the same first name is nobody, and 3-1 is a comeback, not a score', () => {
  assert.deepEqual(ask('kobe stepping over ty lue').who, ['Kobe Bryant']); assert.deepEqual(ask('ty 40 points').who, ['Ty Jerome']); assert.deepEqual(ask('dam lillard 50').who, ['Damian Lillard']); const b = ask('warriors blew a 3-1 lead'); assert.deepEqual([b.blown, b.lost, b.num, b.post], [true, true, 0, true]);
});
test('a big scorer you forgot goes in with the men you named', async () => {
  const line = (id, pts) => ({ id, name: 'P' + id, played: true, mins: 30, pts, reb: 5, ast: 5, stl: 1, blk: 1, fga: 10, fgm: 5, tha: 2, thm: 1, fta: 0 });
  ctx.BOX = { counted: false, teams: [{ id: run("String(teamData('NO')[3])"), rows: [line('1', 33), line('3', 28), line('4', 11), line('20', 18), line('21', 9)] }, { id: run("String(teamData('POR')[3])"), rows: [line('30', 25)] }] };
  vm.runInContext('REM.boxes[9] = Promise.resolve(BOX)', ctx);
  const men = async ids => { ctx.IDS = ids.map(id => ({ id, name: 'P' + id })); const r = await vm.runInContext("remSeries({ team: 'NO', foe: 'POR', year: 2018, games: [{ id: '9' }] }, IDS, [])", ctx); return [...r.men.map(m => m.id)]; };
  assert.deepEqual(await men(['1', '3', '4']), ['1', '3', '20', '4']); assert.deepEqual(await men(['1', '3']), ['1', '3'], 'nobody they forgot did more'); assert.deepEqual(await men(['4']), ['4'], 'one name is a question about him');
});
const side = (id, pts) => ({ team: { id }, score: String(pts) }), names = ['MIN', 'PTS', 'FG', '3PT', 'FT', 'REB', 'AST', 'STL', 'BLK'], row = (id, stats) => ({ athlete: { id, displayName: 'P' + id }, stats });
const play = (ids, text, more = {}) => ({ participants: ids.map(id => ({ athlete: { id } })), text, type: { text: '' }, ...more });
ctx.GAME = { header: { competitions: [{ competitors: [side('3', 6), side('22', 2)] }] }, boxscore: { players: [['3', ['a', 'b', 'd']], ['22', ['c']]].map(([id, l]) => ({ team: { id }, statistics: [{ names, athletes: l.map(x => row(x, ['--', '0', '0-0', '0-0', '0-0', '0', '0', '0', '0'])) }] })) },
  plays: [play(['a', 'b'], 'makes three point jumper (B assists)', { shootingPlay: true, scoringPlay: true, scoreValue: 3 }), play(['c', 'a'], "A blocks C 's layup", { shootingPlay: true }), play(['b'], 'B defensive rebound', { type: { text: 'Defensive Rebound' } }), play(['b'], 'makes free throw 1 of 1', { scoringPlay: true, scoreValue: 1 }), play(['a'], 'makes layup', { shootingPlay: true, scoringPlay: true, scoreValue: 2 }), play(['c'], 'makes layup', { shootingPlay: true, scoringPlay: true, scoreValue: 2 })] };
test('a blank box score is counted from the plays, and only used if the points match the final score', () => {
  const b = run('remBox(GAME)'); assert.equal(b.counted, true); const r = Object.fromEntries(b.teams.flatMap(t => t.rows).map(x => [x.id, x]));
  assert.deepEqual([r.a.pts, r.a.thm, r.a.blk, r.b.ast, r.b.reb, r.b.pts, r.c.pts, r.c.fga], [5, 1, 1, 1, 1, 1, 2, 2]); assert.equal(r.d, undefined, 'someone with no plays never shows up with zeros');
  assert.equal(run('remBox({ ...GAME, plays: GAME.plays.slice(1) })'), null);
});
test('headlines say who really won', () => {
  const t = x => run(`remTitle(${JSON.stringify({ team: 'NO', foe: 'POR', year: 2018, round: 1, ...x })})`);
  assert.equal(t({ w: 4, l: 0 }), 'Pelicans swept the Blazers 4-0'); assert.equal(t({ w: 2, l: 4 }), 'Blazers beat the Pelicans 4-2'); assert.equal(t({ w: 0, l: 3, year: 2000, team: 'TOR', foe: 'NY' }), 'Knicks swept the Raptors 3-0'); assert.equal(t({ w: 3, l: 2, year: 2001, round: 2 }).includes('beat'), false, 'a missing last game is never a result');
  assert.equal(t({ w: 2, l: 1 }), 'Pelicans vs Blazers', 'a series still going has no winner');
});
