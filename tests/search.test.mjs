// Menu search and the compare-any-two page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = f => readFileSync(new URL('../site/dist/' + f, import.meta.url), 'utf8'), noop = () => {};
const ctx = vm.createContext({ document: { addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], fonts: { ready: { then: noop } } }, addEventListener: noop, requestAnimationFrame: noop, queueMicrotask: noop, localStorage: { getItem: () => null, setItem: noop }, Intl, URL, console, location: {}, state: { page: '', arg: '', today: [] }, pages: Object.fromEntries('trade injuries freeagents rookies standings scores playoffs awards news check savant versus swaps moves teams play saved'.split(' ').map(x => [x, noop])) });
const files = [...read('index.html').matchAll(/<script src="([\w-]+\.js)"/g)].map(m => m[1]).filter(f => f !== 'app.js' && f !== 'instagram.js');
for (const f of files) vm.runInContext(read(f), ctx);
vm.runInContext(read('app.js').match(/^const lastName = .*$/m)[0], ctx);
const run = code => vm.runInContext(code, ctx), plain = x => JSON.parse(JSON.stringify(x));
ctx.league = JSON.parse(read('data/league.json')); ctx.past = JSON.parse(read('data/alltime.json'));
const now = (id, name, team, ppg, gp = 25) => ({ id, name, team, ppg, gp, mpg: 34, head: '' });
ctx.now = [now('5041939', 'Cooper Flagg', 'DAL', 27.6, 29), now('3032977', 'Giannis Antetokounmpo', 'MIA', 27.2), now('5104157', 'Victor Wembanyama', 'SA', 26), now('4594268', 'Anthony Edwards', 'MIN', 28), now('1966', 'LeBron James', 'PHI', 18.1), now('4702352', 'Kobe Sanders', 'LAC', 6), now('3945274', 'Luka Doncic', 'LAL', 36), now('3112335', 'Nikola Jokic', 'DEN', 23), now('4396993', 'Tyrese Haliburton', 'IND', 19)];
run(`LEAGUE = league; leagueByName = new Map(Object.entries(league.teams).flatMap(([code, t]) => t.players.map(p => [playerKey(p.name), { ...p, team: code }]))); SAV.currentData = now; ALL_TIME.raw = past; buildAllTime();`);
const first = q => plain(run(`findResults(${JSON.stringify(q)})`)).list[0];

for (const [q, href] of [
  ['cavs', '#team/CLE'], ['mavs', '#team/DAL'], ['sixers', '#team/PHI'], ['dubs', '#team/GS'], ['gsw', '#team/GS'], ['wolves', '#team/MIN'], ['okc', '#team/OKC'], ['philly', '#team/PHI'], ['the knicks', '#team/NY'], ['raptrs', '#team/TOR'], ['magic', '#team/ORL'],
  ['greek freak', '#savant/3032977'], ['wemby', '#savant/5104157'], ['ant', '#savant/4594268'], ['king james', '#savant/1966'], ['kobe', '#alltime/110'], ['jordan', '#alltime/1035'], ['penny', '#alltime/302'], ['dirk', '#alltime/609'], ['jokić', '#savant/3112335'], ['yokic', '#savant/3112335'], ['wembenyama', '#savant/5104157'], ['cooper flag', '#savant/5041939'], ['lebron jmaes', '#savant/1966'],
  ['trade machine', '#trade'], ['injuries', '#injuries'], ['whos hurt', '#injuries'], ['free agents', '#freeagents'], ['standings', '#standings'], ['mvp', '#awards'], ['all time', '#alltime'],
  ['giannis contract', '#savant/3032977/career'], ["giannis's contract", '#savant/3032977/career'], ['how much does luka make', '#savant/3945274/career'], ['raptors picks', '#team/TOR/picks'], ['lakers payroll', '#team/LAL/money'], ['knicks schedule', '#team/NY/season'], ['wemby last 5', '#savant/5104157/form'], ['trade luka', '#swaps/3945274'], ['is luka playing tonight', '#savant/3945274'], ['kobe career', '#alltime/110/career'],
  ['flagg vs kobe', '#versus/5041939-110'], ['flagg v kobe at 20', '#versus/5041939-110/age/20'], ['who is better lebron or jordan', '#versus/1966-1035'], ['flagg vs', '#versus/5041939'], ['lakers vs celtics', '#team/LAL/season'],
]) test('search: ' + q, () => assert.equal(first(q)?.href, href));
test('most assists opens the rankings on assists', () => { const r = first('most assists'); assert.equal(r.href, '#savant'); assert.equal(r.sort, 'apg'); });
test('nonsense finds nobody', () => { const r = plain(run('findResults("qqzzxxqq")')); assert.ok(r.miss); assert.equal(r.list.length, 0); });
test('a page the site no longer has never shows up', () => { delete ctx.pages.play; assert.ok(!plain(run('findResults("play")')).list.some(x => x.href === '#play')); });

const S = (year, age, pts, more = {}) => ({ year, label: String(year), team: 'DAL', age, gamesPlayed: 70, avgPoints: pts, avgRebounds: 5, avgAssists: 5, avgSteals: 1, avgBlocks: 1, fieldGoalPct: 45, threePointFieldGoalPct: 30, avgMinutes: 30, 'avgThreePointFieldGoalsMade-avgThreePointFieldGoalsAttempted': '1.0-3.0', ...more });
ctx.careers = { 5041939: { seasons: [S(2026, 19, 21), S(2027, 20, 27.6)] }, 110: { seasons: [S(1997, 18, 7.6), S(1998, 19, 15.4), S(1999, 20, 19.9)] }, 1035: { seasons: [S(1985, 21, 28.2), S(1986, 22, 22.7)] } };
run('Object.assign(PLAYER.career, careers)');
const at = arg => plain(run(`(() => { const n = versusNow(${JSON.stringify(arg)}); return { mode: n.mode, age: n.age, says: n.says, lines: n.lines?.map(l => l.year), pts: n.rows?.[0].slice(1, 3), lost: n.lost, blocked: n.blocked?.length }; })()`));
test('a current player against a retired one opens at the same age', () => { const r = at('5041939-110'); assert.deepEqual([r.mode, r.age, r.lines, r.pts, r.says], ['age', 20, [2027, 1999], ['27.6', '19.9'], []]); });
test('no season at that age: closest one, and it says so', () => { const r = at('5041939-1035/age/20'); assert.deepEqual(r.lines, [2027, 1985]); assert.match(r.says[0], /Jordan has no NBA season at 20.*closest, at 21/); });
test('chosen seasons', () => assert.deepEqual(at('5041939-110/season/2026-1997').lines, [2026, 1997]));
test('an unknown player is never swapped for someone else', () => assert.deepEqual(at('5041939-999').lost, [false, true]));
test('careers with no season list only offer career numbers', () => assert.equal(at('walexenglish-110/season').blocked, 1));
test('stats nobody kept are blank, not zero', () => {
  const r = plain(run(`versusRows(${JSON.stringify(S(1962, 25, 50.4, { avgSteals: 0, avgBlocks: 0, threePointFieldGoalPct: 0 }))}, ${JSON.stringify(S(2000, 27, 29.7))}, ['Wilt', 'Shaq']).map(r => ({ label: r[0], left: r[1], up: [r[3], r[4]], note: r.note || '' }))`));
  const three = r.find(x => /3PT/.test(x.label)), steals = r.find(x => /Steals/.test(x.label));
  assert.deepEqual([three.left, three.up, steals.left, steals.up], ['-', [false, false], '-', [false, false]]); assert.match(three.note, /1979-80/); assert.match(steals.note, /1973-74/);
});
test('an address with junk in it reaches nothing', () => assert.deepEqual(plain(run('readVersus("<img>-110/hack/1")')), { ids: ['', '110'], mode: '', age: 0, years: [] }));
