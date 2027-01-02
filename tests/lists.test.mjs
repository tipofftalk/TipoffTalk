// Blind résumés and Make your list: fair pairs, and a list that survives being put in a link.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read = f => fs.readFileSync(new URL('../site/dist/' + f, import.meta.url), 'utf8');
const box = vm.createContext({ console, document: { addEventListener() {} }, Number, Math, JSON, Infinity });
const PAY = { Star: 50e6, Cheap: 4e6, Rich: 48e6, Far: 3e6 };
box.leaguePlayer = n => ({ salary: PAY[n] });
vm.runInContext(read('blind.js') + read('rank.js') + ';globalThis.T={blindGap,blindPairs,readBlind,readRank,rankHash,tierGrid};', box);
const plain = v => JSON.parse(JSON.stringify(v)), T = box.T, man = (name, team, ppg, more) => ({ id: name, name, team, ppg, rpg: 5, apg: 4, ts: 58, ...more });

test('blind pairs have close numbers and very different pay', () => {
  const list = [man('Star', 'BOS', 20), man('Cheap', 'TOR', 19.5), man('Rich', 'LAL', 20), man('Far', 'MIA', 31)];
  assert.deepEqual(plain(T.blindPairs(list, false)).map(p => [p.a.name, p.b.name].sort().join()).sort(), ['Cheap,Rich', 'Cheap,Star']);
  assert.equal(T.blindPairs([man('Star', 'BOS', 20), man('Cheap', 'BOS', 20)], false).length, 0, 'teammates give it away');
});
test('a missing number never counts as close', () => assert.equal(T.blindGap(man('a', 'BOS', 20), man('b', 'LAL', 20, { rpg: null, apg: undefined })), Infinity));
test('the two players in a link are read, and the same one twice is not a pair', () => {
  assert.deepEqual(plain(T.readBlind('123-456')).ids, ['123', '456']); assert.equal(T.readBlind('5-5').ids, null); assert.equal(T.readBlind('all').all, true); assert.equal(T.readBlind('"><img>').ids, null);
});
test('a list comes back from its link the same', () => {
  for (const arg of ['top/1.2.3/My%20guys', 'five/1.0.3', 'sbc/7.8.9', 'tiers/1.2~~3', 'top/1.2/A%2FB%20%22x%22']) assert.equal(T.rankHash(T.readRank(arg)), '#rank/' + arg);
  const five = T.readRank('five/1.0.3'); assert.deepEqual(plain(five.list), ['1', '', '3', '', ''], 'an open spot stays open');
});
test('a bad link cannot break the page', () => {
  assert.equal(T.readRank('constructor/1').type, ''); assert.deepEqual(plain(T.readRank('top/<b>.1.1.2')).list, ['1', '2'], 'no repeats, no code');
  assert.equal(T.readRank('top/1/%E0%A4%A').title, ''); assert.equal(T.readRank('top/' + Array.from({ length: 40 }, (_, i) => i + 1).join('.')).list.length, 10); assert.equal(T.readRank('tiers/1~1~2').tiers.flat().length, 2);
});
test('a tier list always fits, from one player to twenty-five', () => {
  for (const counts of [[1], [5, 5, 5, 5, 5], [25], [1, 9, 9, 5, 1], [1, 1, 1, 1, 1]]) { const g = T.tierGrid(counts, 914, 914), rows = counts.reduce((n, c) => n + Math.ceil(c / g.per), 0); assert.ok(g.per * (g.w + 6) - 6 <= 915 && rows * (g.h + 6) - 6 <= 915 && g.w > 90, JSON.stringify([counts, g])); }
});
test('trade graphics keep the faded team logos', () => { const s = read('trade.js'); assert.match(s, /TRADE_LOGO\.head\)/); assert.match(s, /TRADE_LOGO\.names\)/); assert.match(read('cards.js'), /TRADE_LOGO\.head/); });
test('a player who is away from his team is not called hurt', () => {
  const isHurt = vm.runInNewContext(read('trade.js').match(/const isHurt = (.*);/)[1]);
  assert.equal(isHurt({ kind: 'out', part: 'Not Injury Related' }), false); assert.equal(isHurt({ kind: 'out', part: 'Suspension' }), false); assert.equal(isHurt({ kind: 'out', part: 'Knee' }), true); assert.equal(isHurt({ kind: 'maybe', part: 'Knee' }), false); assert.equal(isHurt(undefined), false);
});
