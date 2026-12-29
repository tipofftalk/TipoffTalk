// Headlines for finished games, checked against real play-by-play from the 2026-27 season.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ctx = vm.createContext({});
vm.runInContext(readFileSync(new URL('../site/dist/story.js', import.meta.url), 'utf8') + ';Object.assign(globalThis, { gameStory, playerStory, storyLimits })', ctx);
const { gameStory, playerStory, storyLimits } = ctx, plain = x => JSON.parse(JSON.stringify(x));
const games = JSON.parse(readFileSync(new URL('./fixtures/finished-games.json', import.meta.url), 'utf8')), copy = k => structuredClone(games[k]);

test('the Hornets comeback in Miami is told, with the run a chart can point at', () => {
  const s = plain(gameStory(games.comeback));
  assert.deepEqual(s.head, ['Down 22.', 'Won by 6.']);
  assert.equal(s.kind, 'comeback');
  assert.match(s.line, /Charlotte trailed 62-40 in the second\. A 24-4 run cut it to 2\. Brandon Miller had 10 of it\./);
  assert.equal(s.run.label, '24-4 run'); assert.equal(s.run.sub, 'Brandon Miller scored 10');
  assert.deepEqual([s.run.from, s.run.to].map(Math.round), [1083, 1383]); // Q2 5:57 to Q2 56.6
});
test('each kind of game gets its own headline', () => {
  const best = k => gameStory(games[k]).headline;
  assert.equal(best('three-in-overtime'), 'Thompson won it. 1.0 left.');
  assert.equal(best('blown-lead'), 'Blew 23. Still won.');
  assert.equal(best('wire-to-wire'), 'Never trailed. Won by 37.');
  assert.equal(best('no-story'), 'Chicago 115, Houston 107.');
  assert.equal(best('forty-seven-lost'), 'Herro had 50. Lost by 3.');
});
test('a wrong running score in the feed does not hide or change the story', () => {
  assert.equal(gameStory(games['wrong-running-score']).headline, 'Down 22. Won by 8.');
  const g = copy('comeback'); for (const p of g.plays) p.homeScore = p.awayScore = 7;
  assert.equal(gameStory(g).headline, 'Down 22. Won by 6.');
});
test('plays that do not add up to the final score tell no run or comeback', () => {
  const g = copy('comeback'); g.plays.splice(20, 1);
  for (const s of [gameStory(g), ...gameStory(g).others]) assert.ok(s.player || s.kind === 'score', s.headline);
  const h = copy('comeback'); h.plays = undefined; h.boxscore = undefined;
  assert.equal(gameStory(h).headline, 'Charlotte 129, Miami 123.');
});
test('a scorer is not named when the plays and the box score disagree', () => {
  const g = copy('comeback'), row = g.boxscore.players[0].statistics[0].athletes.find(a => a.stats.length); row.stats[1] = '1';
  assert.equal(gameStory(g).run.star, null);
});
test('nothing before the final', () => {
  const g = copy('comeback'); g.header.competitions[0].status.type.completed = false;
  assert.equal(gameStory(g), null); assert.equal(gameStory({}), null); assert.equal(gameStory(null), null);
});
test('every candidate keeps inside the limits and ends with the plain score', () => {
  for (const [k, g] of Object.entries(games)) {
    const top = gameStory(g), all = [top, ...top.others];
    assert.equal(all.at(-1).kind, 'score', k);
    for (const s of all) { assert.ok(storyLimits.ok(s), `${k}: ${s.headline} | ${s.line}`); assert.ok(!s.run || (s.run.from <= s.run.to && s.run.label)); }
  }
});

const line = more => ({ id: '1', name: 'Austin Reaves', pts: '18', reb: '4', ast: '3', stl: '0', blk: '0', fg: '7-15', three: '2-6', ft: '2-2', ...more });
test('a player gets a big night only when it was one', () => {
  assert.equal(playerStory(line({ pts: '40', fg: '14-22' }), { won: true, margin: 12, opponent: 'Memphis' }).headline, 'Reaves had 40. Won by 12.');
  assert.equal(playerStory(line({ pts: '12', reb: '11', ast: '10' })).headline, 'Triple-double. Reaves.');
  const quiet = playerStory(line({ pts: '9', fg: '3-14' }));
  assert.equal(quiet.kind, 'line'); assert.equal(quiet.line, 'Austin Reaves had 9 points.'); // no bad shooting night in print
  assert.equal(playerStory(line({ pts: '1' })).headline, 'Reaves: 1 point.');
});
test('season and career highs need the games to prove them', () => {
  const kinds = c => { const s = playerStory(line({ pts: '36' }), c); return [s, ...s.others].map(x => x.kind); };
  assert.ok(!kinds({}).some(k => /high/.test(k)));
  assert.ok(!kinds({ seasonGames: [20, 22, 25] }).includes('season-high')); // too early in the year
  assert.ok(!kinds({ seasonGames: [...Array(10).fill(20), 36] }).includes('season-high')); // tied it
  assert.ok(kinds({ seasonGames: [...Array(10).fill(20), 35] }).includes('season-high'));
  assert.ok(kinds({ careerHigh: 35 }).includes('career-high')); assert.ok(!kinds({ careerHigh: 36 }).includes('career-high'));
});
test('players who share a last name get their full name', () => {
  assert.equal(playerStory(line({ name: 'Jalen Johnson', pts: '41' }), { names: ['Jalen Johnson', 'Keldon Johnson'], won: true, margin: 3 }).headline, 'Jalen Johnson had 41. Won by 3.');
});
