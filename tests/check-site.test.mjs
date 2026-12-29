import test from 'node:test';
import assert from 'node:assert/strict';
import { SCENES, feedAnswer, feedName } from '../scripts/check-site-feeds.mjs';

const espn = 'https://site.web.api.espn.com/apis/site/v2/sports/basketball/nba/', states = (scene, day) => feedAnswer(`${espn}scoreboard?dates=${day}&limit=100`, scene).events.map(g => g.status.type.state);

test('saved feeds cover a game night, a day with no games and the off-season', () => {
  assert.deepEqual([...new Set(states('night', '20261228'))].sort(), ['in', 'post', 'pre']);
  assert.deepEqual(states('quiet', '20261224'), []);
  assert.deepEqual([...new Set(states('quiet', '20261225'))], ['pre']);
  assert.deepEqual(states('summer', '20261228'), []);
});
test('no game is finished before it was played', () => {
  for (const scene of Object.keys(SCENES)) for (const g of feedAnswer(`${espn}teams/28/schedule?season=2027&seasontype=2`, scene).events) {
    if (Date.parse(g.date) > SCENES[scene].clock) assert.equal(g.competitions[0].status.type.state, 'pre');
    if (scene === 'summer') assert.equal(g.competitions[0].status.type.state, 'post');
  }
});
test('a feed nobody saved is reported, not made up', () => {
  assert.equal(feedAnswer(`${espn}summary?event=1`, 'night'), undefined);
  assert.equal(feedName(`${espn}summary?event=1`), 'game-1');
});
