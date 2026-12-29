// Box score, quarter scores, who's out and the game log table.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = f => readFileSync(new URL('../site/dist/' + f, import.meta.url), 'utf8'), noop = () => {};
const ctx = vm.createContext({ document: { addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], fonts: { ready: { then: noop } } }, addEventListener: noop, requestAnimationFrame: noop, localStorage: { getItem: () => null, setItem: noop }, Intl, URL, console, state: { page: '' }, location: {} });
for (const f of ['core.js', 'minimums.js', 'savant.js', 'box.js', 'game.js', 'tools.js']) vm.runInContext(read(f), ctx);
const run = code => vm.runInContext(code, ctx), cells = html => html.split('<tr').slice(1).map(r => [...r.matchAll(/<t[hd][^>]*>(.*?)<\/t[hd]>/g)].map(m => m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()));

const man = (name, starter, pts, reb, ast, more = {}) => ({ id: name, name, short: name, starter, pts, reb, ast, min: '30', dnp: false, stats: ['30', pts, '7-12', reb, ast, '+6'], ...more });
test('box score: points, rebounds, assists first, starters then bench, biggest scorers first', () => {
  ctx.team = { code: 'CHA', labels: ['MIN', 'PTS', 'FG', 'REB', 'AST', '+/-'], rows: [man('Williams', true, '19', '6', '0'), man('Miller', true, '33', '5', '4'), man('Salaun', false, '9', '5', '0'), man('James', false, '11', '2', '1'), man('Hall', false, undefined, undefined, undefined, { dnp: true, stats: [] })] };
  const html = run('boxTable(team)'), rows = cells(html);
  assert.deepEqual(rows[0], ['Player', 'Points', 'Rebounds', 'Assists', 'Minutes', 'Shots made', 'Plus-minus']);
  assert.deepEqual(rows.slice(1).map(r => r[0]), ['Starters', 'Miller', 'Williams', 'Bench', 'James', 'Salaun']);
  assert.deepEqual(rows[2], ['Miller', '33', '5', '4', '30', '7-12', '+6']);
  assert.match(html, /Didn't play: Hall/);
});
test('quarter scores name each column, overtimes included', () => {
  const html = run("quarterTable(['CHA','MIA'],['Hornets','Heat'],[['30','30','30','30','9'],['30','30','30','30','8']],[129,128])");
  assert.match(html, /1st quarter/); assert.match(html, /Overtime/); assert.deepEqual(cells(html)[1], ['Hornets', '30', '30', '30', '30', '9', '129']);
  assert.equal(run("quarterTable(['CHA','MIA'],['a','b'],[[],[]],[0,0])"), '');
});
test('game log rows open the game, whole numbers for one game, one decimal per 36', () => {
  ctx.log = [{ id: '401', date: '2026-12-27', opponent: 'MEM', home: true, result: 'W', score: '110-98', played: true, mins: 36, pts: 40, reb: 3, ast: 9, stl: 1, blk: 0, to: 2, fgm: 14, fga: 22, thm: 5, tha: 9, ftm: 7, fta: 7 }, { id: '402', date: '2026-12-25', opponent: 'PHI', away: true, result: 'L', score: '126-104', played: true, mins: 18, pts: 10, reb: 7, ast: 1, stl: 0, blk: 0, to: 0, fgm: 4, fga: 9, thm: null, tha: null, ftm: 2, fta: 2 }, { id: '403', date: '2026-12-23', opponent: 'DEN', home: true, result: 'L', score: '1-2', played: false }];
  const rows = cells(run('logTable(log)'));
  assert.deepEqual(rows[1].slice(0, 6), ['vs Grizzlies Dec 27, W 110-98', '40', '3', '9', '36', '14-22']);
  assert.equal(rows[2][6], '-'); assert.equal(rows[3][1], "Didn't play");
  assert.match(run('logTable(log)'), /<tr data-open="#game\/401"><th scope="row"><a href="#game\/401">/);
  const p36 = cells(run('logTable(log, true)')); assert.equal(p36[1][1], '40.0'); assert.equal(p36[2][1], '20.0');
});
test("who's out: the site's injury list, biggest scorers first, rest is called rest", () => {
  run(`SAV.currentData = [{ id: '1', name: 'Scottie Barnes', team: 'TOR', gp: 25, ppg: 28.1 }, { id: '2', name: 'Kawhi Leonard', team: 'TOR', gp: 20, ppg: 19.5 }]; TOOL.injuries = [['Kawhi Leonard', 'out', 'Out', 'Rest'], ['Jamison Battle', 'maybe', 'Questionable', 'Ankle'], ['Scottie Barnes', 'out', 'Out', 'Knee']].map(([name, kind, label, part]) => ({ code: 'TOR', name, kind, label, part }));`);
  const html = run("whosOut(['NO', 'TOR'])"), text = html.replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');
  assert.match(text, /Who's out\|.*Pelicans\|Nobody is out\.\|.*Raptors\|Scottie Barnes\|Out\|28\.1 points a game\. Knee\|Kawhi Leonard\|Out\|19\.5 points a game\. Rest\|Might not play\|Jamison Battle\|Questionable\|Ankle/);
  assert.doesNotMatch(text, /hurt/i);
  assert.match(run("TOOL.injuries = null, TOOL.hurtError = true, whosOut(['NO', 'TOR'])"), /isn't answering/);
});
