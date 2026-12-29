// The daily loop: the five questions, the run of days, marked calls, and saved data that can't break the page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = f => readFileSync(new URL('../site/dist/' + f, import.meta.url), 'utf8');
const noop = () => {}, disk = new Map();
const localStorage = { full: false, getItem: k => disk.get(k) ?? null, setItem(k, v) { if (this.full) throw new Error('full'); disk.set(k, v); } };
const ctx = vm.createContext({ document: { addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], fonts: { ready: { then: noop } } }, addEventListener: noop, requestAnimationFrame: noop, localStorage, Intl, URL, console, location: {} });
vm.runInContext(read('core.js') + read('app.js').match(/const sides = [^\n]+/)[0] + read('app.js').match(/const calledOff = [\s\S]+?const phase = [^\n]+/)[0], ctx);
ctx.state = { page: '', arg: '', fav: [], today: [] };
for (const f of ['savant.js', 'alltime.js', 'play.js', 'habit.js']) vm.runInContext(read(f), ctx);
const run = code => vm.runInContext(code, ctx), plain = x => JSON.parse(JSON.stringify(x));

const ids = [1, 2, 17, 30, 4, 5, 6, 7];
const game = (id, a, h, as, hs, state = 'post') => ({ id: String(id), date: '2026-12-28T01:00Z', competitions: [{ status: { type: { state } }, competitors: [[a, as, 'away', as > hs], [h, hs, 'home', hs > as]].map(([t, score, homeAway, winner]) => ({ team: { id: String(t) }, score: String(score), homeAway, winner, leaders: ['points', 'rebounds', 'assists'].map((name, i) => ({ name, leaders: [{ value: [20, 8, 5][i] + (t % 6), athlete: { id: `${t}-${i ? 'x' : 'p'}`, displayName: `Man ${t}${i ? 'x' : ''}`, headshot: 'https://a.espncdn.com/x.png' } }] })) })) }] });
ctx.night = [game(1, 1, 2, 100, 90), game(2, 17, 30, 99, 101), game(3, 4, 5, 120, 80), game(4, 6, 7, 88, 97), game(5, 8, 9, 50, 40, 'in')];
ctx.men = Array.from({ length: 20 }, (_, i) => ({ id: 's' + i, name: 'Season ' + i, team: 'LAL', ppg: 15 + i * .7, head: '' }));
const check = qs => { assert.equal(qs.length, 5); for (const q of qs) { assert.notEqual(q.a.v, q.b.v); assert.notEqual(q.a.id, q.b.id); } };

test('five questions, no ties, same for everyone, biggest scorers last', () => {
  const a = plain(run("fiveBuild('2026-12-28', night, men)")); check(a);
  assert.deepEqual(a.map(q => q.k), ['points', 'won', 'rebounds', 'assists', 'points']);
  assert.deepEqual(a, plain(run("fiveBuild('2026-12-28', [...night].reverse(), men)")));
  assert.ok([a[4].a.v, a[4].b.v].includes(25)); // the night's high
  assert.ok(!a.some(q => q.a.game === '5' || q.b.game === '5'), 'a game still going is never asked about');
  assert.ok(![a[0].a.game, a[0].b.game].includes(a[1].a.game), "question one can't give away question two");
});
test('quiet nights are topped up with season averages', () => {
  for (const n of [0, 1, 2, 3]) check(plain(run(`fiveBuild('2026-12-28', night.slice(0, ${n}), men)`)));
  assert.ok(plain(run("fiveBuild('2026-12-28', [], men)")).every(q => q.k === 'season'));
  assert.equal(run("fiveBuild('2026-12-28', [], [])"), null);
});
test('a run forgives one missed day, not two', () => {
  const r = (days, today = '2026-12-28') => plain(run(`habitRun(${JSON.stringify(Object.fromEntries(days.map(d => ['2026-12-' + d, { five: 0 }])))}, '${today}')`));
  assert.deepEqual(r(['25', '26', '27', '28']), { run: 4, best: 4 });
  assert.deepEqual(r(['24', '26', '27']), { run: 3, best: 3 });
  assert.deepEqual(r(['23', '26', '28']), { run: 2, best: 2 });
  assert.deepEqual(r(['20', '21', '22', '25']), { run: 0, best: 3 });
  assert.deepEqual(r([]), { run: 0, best: 0 });
  assert.equal(run("habitRun({'2026-12-28':{who:0}}, '2026-12-28').run"), 0); // giving up straight away isn't playing
});
test('damaged saved data keeps whatever is still good', () => {
  for (const bad of ['', '{', 'null', '[]', '"x"', '{"days":[1],"five":7,"visit":"x"}', '{"five":{"day":"2026-12-28","qs":[null,1,2,3,4],"a":[]}}', '{"days":{"hello":{"five":3},"2026-12-28":null}}']) {
    disk.set('tt-habit', bad); const d = plain(run('habitData()')); assert.equal(d.five, null, bad); assert.equal(plain(run('habitRun(habitData().days, "2026-12-28")')).run, 0, bad);
  }
  disk.set('tt-habit', '{"days":{"2026-12-28":{"five":4,"who":"lots"},"2026-99-99":{"five":1}},"five":3}');
  assert.deepEqual(plain(run('habitData().days')), { '2026-12-28': { five: 4 } });
});
test('two tabs add to the same saved copy, and a full phone still plays', () => {
  disk.clear(); run("habitSave(d => { d.days['2026-12-27'] = { five: 2 }; })");
  disk.set('tt-habit', JSON.stringify({ days: { '2026-12-27': { five: 2 }, '2026-12-26': { calls: true } } })); // the other tab
  run("habitSave(d => { d.days['2026-12-28'] = { five: 5 }; })");
  assert.equal(Object.keys(JSON.parse(disk.get('tt-habit')).days).length, 3);
  localStorage.full = true; run("habitSave(d => { d.days['2026-12-29'] = { five: 1 }; })"); localStorage.full = false;
  assert.equal(run("habitData().days['2026-12-29'].five"), 1); run('HABIT.mem = null');
});
test('calls are ready once every game that night is settled', () => {
  ctx.calls = { 1: { date: '2026-12-27', pick: 'ATL', away: 'ATL', home: 'BOS', won: 'ATL' }, 2: { date: '2026-12-27', pick: 'BKN', away: 'BKN', home: 'CHA', won: 'CHA' }, 3: { date: '2026-12-28', pick: 'CHI', away: 'CHI', home: 'CLE', won: 'CHI' }, 4: { date: '2026-12-28', pick: 'DAL', away: 'DAL', home: 'DEN' } };
  const n = plain(run("callsNight(calls, '2026-12-28', true)")); assert.deepEqual([n.day, n.w, n.l], ['2026-12-27', 1, 1]);
  assert.equal(run("callsNight(calls, '2026-12-29', true).day"), '2026-12-28'); // the last one was called off
  assert.equal(run("callsNight(calls, '2026-12-29', false).day"), '2026-12-27');
  assert.equal(run("callsNight({}, '2026-12-29', true)"), null);
  assert.equal(run("callsNight({ 9: { date: 'x', pick: 'ATL', won: 'ATL' } }, '2026-12-29', true)"), null);
  const t = plain(run("callsTally(callsNight(calls, '2026-12-28', true), 1000, 1000 + CALL_STEP)")); assert.deepEqual(t, { open: 2, w: 1, l: 1 });
  assert.equal(run("callsTally(callsNight(calls, '2026-12-28', true), 1000, 900).open"), 0);
});
test('while you were away: only games since your last visit, and only two or more', () => {
  const at = Date.parse('2026-12-27T12:00Z'); ctx.before = { day: '2026-12-27', at, team: 'ATL', seed: 9 };
  ctx.sched = [{ ...game(1, 1, 2, 100, 90), date: '2026-12-26T01:00Z' }, { ...game(2, 1, 17, 99, 101), date: '2026-12-28T01:00Z' }, { ...game(3, 30, 1, 90, 95), date: '2026-12-29T01:00Z' }, { ...game(4, 30, 1, 0, 0, 'pre'), date: '2026-12-31T01:00Z' }];
  const a = plain(run("awayFrom(before, 'ATL', sched, 7)")); assert.deepEqual([a.w, a.l, a.was, a.now], [1, 1, 9, 7]);
  assert.equal(run("awayFrom(before, 'ATL', sched.slice(0, 2), 7)"), null); assert.equal(run("awayFrom(before, 'BOS', sched, 7)"), null); assert.equal(run("awayFrom(null, 'ATL', sched, 7)"), null);
});
test('the next five open at 4 in the morning Eastern', () => {
  assert.equal(new Date(run("nextFiveAt(Date.parse('2026-12-28T23:00Z'))")).toISOString(), '2026-12-29T09:00:00.000Z');
  assert.equal(new Date(run("nextFiveAt(Date.parse('2026-12-29T08:59Z'))")).toISOString(), '2026-12-29T09:00:00.000Z');
  assert.deepEqual(['30', '3600', '90000', '180000'].map(s => run(`inTime(${s}000)`)), ['1m', '1h 0m', '1 day', '2 days']);
});
