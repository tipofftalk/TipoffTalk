// The photo for a current player: the right man, a sensible size, and a logo when there's nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = f => readFileSync(new URL('../site/dist/' + f, import.meta.url), 'utf8'), noop = () => {};
const ctx = vm.createContext({ document: { addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], fonts: { ready: { then: noop } } }, addEventListener: noop, Intl, URL, console, SAV: { currentData: [] }, TOOL: { injuries: [] } });
for (const f of ['core.js', 'faces.js', 'eras.js']) vm.runInContext(read(f), ctx);
ctx.saved = JSON.parse(readFileSync(new URL('./fixtures/league-2026-12-28.json', import.meta.url), 'utf8'));
vm.runInContext('LEAGUE = saved; leagueByName = new Map(Object.entries(saved.teams).flatMap(([code, t]) => t.players.map(p => [playerKey(p.name), { ...p, team: code }])))', ctx);
const run = code => JSON.parse(JSON.stringify(vm.runInContext(code, ctx)));
const espn = id => `https://a.espncdn.com/i/headshots/nba/players/full/${id}.png`;
ctx.SAV.currentData = [{ id: '4066336', name: 'Lauri Markkanen', team: 'UTAH', head: espn(4066336) }, { id: '3134903', name: 'Gary Payton II', team: 'GS', head: espn(3134903) }, { id: '3032979', name: 'Dennis Schroder', team: 'CHA', head: espn(3032979) }];
ctx.TOOL.injuries = [{ code: 'GS', name: 'Jimmy Butler III', espn: '6430' }];

test('a hurt star with no games this season still has both photos', () => {
  for (const p of [{ name: 'Jimmy Butler III' }, { name: 'Jimmy Butler' }, { name: 'Jimmy Butler III', id: '6430' }]) assert.deepEqual(run(`facePics(${JSON.stringify(p)})`), ['/api/headshot?id=202710', espn(6430)]);
});
test('a name alone finds everyone with a contract', () => assert.deepEqual(run('Object.values(LEAGUE.teams).flatMap(t => t.players).filter(p => faceOf({ name: p.name }).nba !== p.nba).map(p => p.name)'), []));
test('no two players with contracts share a name, so a name can only mean one man', () => assert.equal(run('leagueByName.size'), run('Object.values(LEAGUE.teams).flatMap(t => t.players).length')));
test('dads never get their sons’ faces', () => {
  for (const [id, name] of [['640', 'Gary Payton'], ['3801', 'Larry Nance'], ['301', 'Tim Hardaway'], ['305', 'Ron Harper'], ['858', 'Gary Trent'], ['371', 'Jaren Jackson']]) {
    assert.equal(run(`nbaNumber({ id: '${id}', name: '${name}', all: true })`), 0, name);
    assert.equal(run(`nbaNumber({ id: '${id}', name: '${name}' })`), 0, name + ' in an old season');
  }
  assert.equal(run(`nbaNumber({ id: '640', name: 'Gary Payton', nba: 56, all: true })`), 56);
  assert.equal(run(`nbaNumber({ id: '3134903', name: 'Gary Payton II' })`), 1627780);
});
test('someone else with the same name keeps his own photo', () => assert.deepEqual(run(`facePics({ id: '999', name: 'Lauri Markkanen' })`), [espn(999)]));
test('small tiles get small files', () => {
  assert.deepEqual(run(`facePics({ name: 'Lauri Markkanen' }, { tile: true, w: 260 })`), ['https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/4066336.png&w=260&h=189', '/api/headshot?id=1628374&small=1']);
});
test('the right jersey goes first, until he is traded', () => {
  assert.equal(run(`facePics({ name: 'Dennis Schroder' })[0]`), espn(3032979));
  vm.runInContext(`leagueByName.get('dennis schroder').team = 'MIA'`, ctx);
  assert.equal(run(`facePics({ name: 'Dennis Schroder' })[0]`), '/api/headshot?id=203471');
});
test('the logo is the last resort in a list', () => {
  assert.match(vm.runInContext(`cutout({ name: 'Nobody Here', code: 'TOR' }, { tile: true })`, ctx), /cutout crest.*500-dark\/tor\.png/);
  assert.match(vm.runInContext(`cutout({ name: 'Lauri Markkanen', code: 'UTAH' }, { tile: true })`, ctx), /class="cutout".*data-fallback="[^"]*headshot[^"]* https:[^"]*utah\.png"/);
});
