import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { checkPicks } from '../server/pick-checks.mjs';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8'), site = f => read(`../site/dist/${f}`);
const raw = JSON.parse(read('./fixtures/picks-2026-12-28.json')); // JJNBA's list exactly as published
const build = (list = raw) => ({ teams: Object.fromEntries(Object.entries(list).map(([c, l]) => [c, { picks: l.map(([year, round, desc, status], i) => ({ id: `${c}-${year}-${round}-${i}`, year, round, desc, status })) }])) });
const NICK = { ATL: 'Hawks', BOS: 'Celtics', BKN: 'Nets', CHA: 'Hornets', CHI: 'Bulls', CLE: 'Cavaliers', DAL: 'Mavericks', DEN: 'Nuggets', DET: 'Pistons', GS: 'Warriors', HOU: 'Rockets', IND: 'Pacers', LAC: 'Clippers', LAL: 'Lakers', MEM: 'Grizzlies', MIA: 'Heat', MIL: 'Bucks', MIN: 'Timberwolves', NO: 'Pelicans', NY: 'Knicks', OKC: 'Thunder', ORL: 'Magic', PHI: '76ers', PHX: 'Suns', POR: 'Trail Blazers', SAC: 'Kings', SA: 'Spurs', TOR: 'Raptors', UTAH: 'Jazz', WSH: 'Wizards' };
const ctx = vm.createContext({ teamNick: c => NICK[c] || c });
vm.runInContext(site('pick-words.js') + site('trade-engine.js') + ';Object.assign(this, { readPick, pickNote, sureFirst, pickShare, pickTag })', ctx);
const league = checkPicks(build()), of = (c, year, round) => league.teams[c].picks.filter(p => p.year === year && p.round === round);
const say = (desc, code = 'MIL', round = 1, extra = {}) => ctx.pickNote({ id: `${code}-x`, desc, round, ...extra }, code);

test('every fix still matches a line on the salary site', () => {
  const src = read('../server/pick-checks.mjs'), rows = [...src.matchAll(/\[(20\d\d), (\d), (?:'((?:[^'\\]|\\.)*)'|"([^"]*)")/g)];
  const lines = new Set(Object.values(raw).flat().map(([y, r, d]) => `${y} ${r} ${d.trim()}`));
  assert.ok(rows.length > 60); for (const [, y, r, a, b] of rows) assert.ok(lines.has(`${y} ${r} ${a ?? b}`), `${y} ${r} ${a ?? b}`);
});
test('a second pass changes nothing, and a line the salary site corrects is left alone', () => {
  const once = JSON.stringify(league); assert.equal(JSON.stringify(checkPicks(JSON.parse(once))), once);
  const fresh = structuredClone(raw); fresh.CHA.find(p => p[0] === 2030 && p[2] === 'Own (if 31-55)')[2] = 'Own (31-55), corrected';
  const p = checkPicks(build(fresh)).teams.CHA.picks.find(x => /corrected/.test(x.desc)); assert.equal('was' in p, false);
  assert.equal(checkPicks(build({ ...raw, POR: [[2027, 2, 'Own', 'Yes']] })).teams.POR.picks.length, 1);
});
test("fixed lines keep their id and the salary site's own words", () => {
  const before = build().teams.PHI.picks.find(p => p.desc === 'LAC (Unprotected)'), after = league.teams.PHI.picks.find(p => p.id === before.id);
  assert.equal(after.was, 'LAC (Unprotected)'); assert.equal(after.desc, 'LAC (1-16)');
});
test('nobody holds the same pick twice, and only one is still in doubt', () => {
  const codes = { GSW: 'GS', NOP: 'NO', NYK: 'NY', SAS: 'SA', PHO: 'PHX', UTA: 'UTAH', WAS: 'WSH' }, seen = {};
  for (const [c, t] of Object.entries(league.teams)) for (const p of t.picks) { const m = p.desc.trim().match(/^(Own|[A-Z]{3})(?: \(Unprotected\))?$/); if (!m) continue; const k = `${m[1] === 'Own' ? c : codes[m[1]] || m[1]} ${p.year} ${p.round}`; assert.ok(!seen[k], `${k}: ${seen[k]} and ${c}`); seen[k] = c; }
  assert.deepEqual(Object.entries(league.teams).flatMap(([c, t]) => t.picks.filter(p => p.doubt).map(p => `${c} ${p.year} ${p.round}`)), ['LAC 2028 2']);
});
test('picks that moved are where they should be', () => {
  const has = (c, y, r, d) => of(c, y, r).some(p => p.desc === d);
  assert.ok(!of('LAC', 2029, 1).some(p => /IND/.test(p.desc)), "the NBA voided Indiana's 2029 first"); assert.equal(of('LAC', 2029, 1).length, 1);
  assert.equal(of('MIL', 2031, 1).length, 1); assert.equal(of('MIL', 2032, 1).length, 0);
  assert.equal(of('CHA', 2029, 1).length, 1); assert.match(of('PHX', 2029, 1)[0].desc, /CHA/);
  assert.equal(of('PHI', 2027, 2).length, 2); assert.ok(of('WSH', 2027, 2).some(p => /^Second favorable/.test(p.desc)));
  assert.ok(has('MEM', 2033, 2, 'WAS (Unprotected)') && !has('WSH', 2033, 2, 'Own')); assert.ok(!has('POR', 2027, 2, 'ATL (Unprotected)') && !has('SAC', 2031, 2, 'MIN (Unprotected)'));
  assert.ok(has('MEM', 2031, 2, 'TOR (Unprotected)') && !of('NO', 2031, 2).length); assert.equal(of('BKN', 2027, 1).some(p => p.desc === 'NYK (1-16)'), true);
});
test('plain words keep the exact meaning', () => {
  assert.equal(say('Own'), ''); assert.equal(say('ORL (Unprotected)'), 'Magic'); assert.equal(say('Own (Frozen)'), 'frozen');
  assert.equal(say('Least favorable of Own/WAS/BKN'), 'worst of their own, Wizards and Nets'); assert.equal(say('Lesser of Own/SAS'), 'worse of their own and Spurs');
  assert.equal(say('Second Favorable of HOU/DAL/PHO', 'HOU'), 'second best of their own, Mavericks and Suns');
  assert.equal(say('DEN (Top-5 Protected)'), 'Nuggets, unless it lands in the top 5'); assert.equal(say('GSW (Top-20 protected)'), 'Warriors, only if it lands 21-30');
  assert.equal(say('CHA (protected 31-55)', 'BOS', 2), 'Hornets, only if it lands 56-60'); assert.equal(say('DEN (protected 31-33)', 'WSH', 2), 'Nuggets, only if it lands 34-60');
  assert.equal(say('Own (protected 31-50)', 'MEM', 2), 'only if it lands 31-50'); // the team keeps its own in the range, others get theirs outside it
  assert.equal(say('Favorable of Own / (Lesser of UTA/CLE)', 'ATL'), 'better of their own and the worse of Jazz and Cavaliers');
});
test("lines that can't be read for certain are shown as written", () => {
  for (const d of ['Favorable of Own/LAC (Top-3 Protected)', 'Least Favorable of (Own/OKC)/ Favorable of TOR', 'Own (encumbered to LAC)', '2nd Favorable of (Own/PHO) & CHI', 'BOS (protected (31-45)', 'Lesser of XYZ/BOS', 'BOS (31-45)', 'Favorable of Own', 'Own/LAC/OKC (Unprotected)', 'DEN (Top-55 Protected)', 'Favorable of Own/Lesser of WAS/PHO', '']) assert.equal(say(d), d);
  assert.match(say('Favorable of Own/LAC (4-30)', 'PHI', 1, { was: 'x' }), /Clippers \(if 4-30\)/);
});
test('every pick on the site reads in plain words, short enough for a phone, except the one in doubt', () => {
  for (const [c, t] of Object.entries(league.teams)) for (const p of t.picks) {
    const note = ctx.pickNote(p, c); if (p.doubt) { assert.equal(note, p.desc); continue; }
    assert.doesNotMatch(note, /favorable|lesser|protected|encumbered|unprotected/i, `${c} ${p.year} ${p.desc}`); assert.doesNotMatch(note, /\b[A-Z]{3}\b/); assert.ok(note.length <= 115, `${note.length}: ${note}`); assert.doesNotMatch(note, /\u2014/);
  }
});
test("on a trade graphic, their own becomes the sending team's name", () => {
  const p = of('CHA', 2028, 1)[0]; assert.equal(ctx.pickNote(p, ''), 'better of Hornets and Timberwolves');
  assert.equal(ctx.pickNote(of('SAC', 2027, 2)[0], ''), "unless the Spurs' 1st that year lands 1-16, then the Thunder get it");
  assert.equal(ctx.pickTag({ id: 'TOR-2028-1-x', desc: 'Own', round: 1 }, ''), '');
  assert.equal(ctx.pickTag(p, ''), ' (better of Hornets and Timberwolves)'); assert.equal(ctx.pickTag(of('DET', 2028, 2).find(x => /^NYK/.test(x.desc)), ''), ' (Knicks, with conditions)'); // short enough for a graphic
  assert.equal(ctx.pickTag(of('CHA', 2029, 1)[0], ''), ' (with conditions)');
});
test('the trade rules still read the fixed wording', () => {
  const sure = (c, y, i = 0) => ctx.sureFirst(of(c, y, 1)[i]), share = (c, y, d) => [...ctx.pickShare(of(c, y, 1).find(p => p.desc.startsWith(d)))];
  for (const [c, y] of [['BOS', 2028], ['CHA', 2029], ['LAC', 2027], ['TOR', 2027], ['OKC', 2027], ['ORL', 2029], ['MEM', 2029], ['WSH', 2028], ['PHX', 2028], ['SA', 2028]]) assert.equal(sure(c, y), true, `${c} ${y}`);
  assert.equal(sure('OKC', 2027, 1), false); assert.equal(sure('BKN', 2028, 1), false); assert.equal(sure('MIA', 2028), false); assert.equal(sure('ATL', 2027), false);
  assert.deepEqual(share('MIA', 2027, 'Own'), [1, 14]); assert.deepEqual(share('DAL', 2027, 'Own'), [1, 2]); assert.deepEqual(share('MIN', 2029, 'Own'), [1, 5]); assert.deepEqual(share('BOS', 2028, 'LAC'), [17, 30]);
});
