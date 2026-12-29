// Story size: where the graphic goes, and the check that nothing sits under Instagram's own buttons.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = f => readFileSync(new URL('../site/dist/' + f, import.meta.url), 'utf8'), ctx = vm.createContext({ console });
vm.runInContext(read('cards.js').match(/^const CARD = .*$/m)[0] + read('stories.js') + read('card-check.js'), ctx);
const run = (code, seen) => { ctx.seen = seen; return JSON.parse(vm.runInContext(`JSON.stringify(${code})`, ctx)); };
const text = (words, y, h = 40, size = 60) => ({ what: 'text', words, size, box: [100, y, 400, h] }), mark = { what: 'mark', box: [48, 40, 140, 140] };

test('a normal graphic keeps its full width and sits in the clear', () => {
  const seen = [mark, text('28.6', 900), text('Stats: ESPN', 1312, 28, 31)], at = run('storyPlace(seen)', seen);
  assert.equal(at.s, 1); assert.equal(at.x, 0); assert.ok(at.y + 40 >= 250 && at.y + 1340 <= 1580, `y ${at.y}`); assert.deepEqual(run('checkStory(seen)', seen), []);
});
test('it moves off center when the words need it', () => { const at = run('storySpot(40, 1365)'); assert.equal(at.s, 1); assert.ok(at.y >= 210 && at.y <= 215); });
test('a trade has no list, so all of it stays in the clear, a little smaller', () => {
  const at = run('storyPlace()'); assert.ok(at.s > .9 && at.s < .96); assert.ok(at.y + 32 * at.s >= 249.9 && at.y + 1440 * at.s <= 1580.1); assert.ok(at.x > 20);
});
test('words, logos and faces under the buttons are caught, shoulders are not', () => {
  const at = '{ s: 1, x: 0, y: 240 }', says = seen => run(`checkStory(seen, ${at}).map(p => p.says)`, seen).join(' ');
  assert.match(says([text('Down 22', 2)]), /"Down 22" is under Instagram's buttons at the top/); assert.match(says([{ what: 'logo', name: 'Hornets', box: [400, 1300, 120, 120] }]), /Hornets logo .* bottom/);
  assert.match(says([{ what: 'photo', face: [500, 20, 50, 70], box: [200, 0, 700, 500] }]), /face .* top/); assert.equal(says([{ what: 'photo', face: null, box: [0, 0, 1080, 1440] }, { what: 'block', box: [0, 0, 1080, 1440] }]), '');
  assert.match(says([text('tiny', 700, 20, 20)]), /too small/);
});

test('a video shows points first, then only good numbers, five at most', () => {
  const vm2 = vm.createContext({ console }); vm.runInContext(read('game.js').match(/const shotGood = [\s\S]*?\nfunction nightCells[\s\S]*?\n}/)[0] + read('reels.js'), vm2);
  const say = p => { vm2.p = p; return vm.runInContext('reelNumbers(p).map(c => c.join(" ")).join(", ")', vm2); };
  assert.equal(say({ pts: '31', reb: '2', ast: '9', fg: '5-19', three: '0-6', ft: '9-10', stl: '3', blk: '0', min: '38' }), '31 points, 9 assists, 9-10 free throws, 3 steals');
  assert.equal(say({ pts: '40', reb: '12', ast: '10', fg: '14-22', three: '5-9', ft: '7-7', stl: '2', blk: '2', min: '40' }), '40 points, 12 rebounds, 10 assists, 14-22 field goals, 5-9 threes');
});
