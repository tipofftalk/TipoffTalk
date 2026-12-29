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
