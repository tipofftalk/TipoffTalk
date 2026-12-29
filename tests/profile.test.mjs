// The player page's "At 20" row: real seasons only, and who gets picked.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const read = f => readFileSync(new URL(f, import.meta.url), 'utf8');
const { players, through } = JSON.parse(read('../site/dist/data/at-age.json'));
const ctx = vm.createContext({ seasonPhoto: (nba, team) => (nba && team ? 'photo' : '') });
vm.runInContext(read('../site/dist/profile.js') + '\n;globalThis.atAgePicks = atAgePicks;', ctx);
const picks = (me, skip) => ctx.atAgePicks(me, players, skip).map(x => [x.star.name, x.pts]);

test('at the same age: the file holds finished seasons with enough games', () => {
  assert.equal(through, '2025-26'); assert.equal(players.length, 50);
  for (const p of players) for (const [age, year, team, pts, games] of p.s) assert.ok(age >= 18 && age <= 25 && year <= 2026 && team && pts >= 0 && games >= 40 && games <= 82, p.name + ' ' + year);
});
test('at the same age: Flagg at 20 gets the three best seasons he is ahead of', () => {
  const got = picks({ age: 20, pts: 27.6 }, '5041939');
  assert.deepEqual(JSON.parse(JSON.stringify(got[0])), ['LeBron James', 27.2]);
  assert.equal(got.length, 3); assert.ok(got.every(x => x[1] <= 28.6)); assert.ok(!got.some(x => x[0] === 'Luka Doncic'));
});
test('at the same age: a quieter scorer gets the closest stars, and nobody is put next to himself', () => {
  const low = picks({ age: 20, pts: 1 }, ''); assert.equal(low.length, 3); assert.ok(low.every(x => x[1] < 15));
  assert.ok(!picks({ age: 20, pts: 40 }, '1966').some(x => x[0] === 'LeBron James'));
});
