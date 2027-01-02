// The 8 trades from trade-machine/TRADE_MACHINE_NOTES.md, checked with cap data saved on December 21, 2026.
// Where the CBA text gives a different answer from the notes, the test follows the CBA and says why.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = f => readFileSync(new URL(f, import.meta.url), 'utf8');
const ctx = vm.createContext({});
vm.runInContext(read('../site/dist/trade-engine.js'), ctx);
const fresh = () => JSON.parse(read('./fixtures/league-2026-12-21.json'));
const NOW = '2026-12-21';

function trade(league, deals, date = NOW) {
  const moves = [];
  for (const [from, to, ...names] of deals) for (const n of names) {
    if (typeof n === 'object') { moves.push({ from, to, ...n }); continue; }
    const p = Object.values(league.teams).flatMap(t => t.players).find(x => x.name === n);
    assert.ok(p, 'missing ' + n);
    moves.push({ player: p.id, from, to });
  }
  return JSON.parse(JSON.stringify(ctx.checkTrade(league, { date, teams: [...new Set(deals.flatMap(d => [d[0], d[1]]))], moves })));
}
const text = (r, code) => r.teams[code].lines.map(l => l.text).join(' ');
const pickOf = (league, code, year, round, desc) => ({ pick: league.teams[code].picks.find(p => p.year === year && p.round === round && p.desc.startsWith(desc)).id });

// Puts the real trade back to how rosters and payrolls stood before it.
function beforeGordonTrade() {
  const L = fresh(), back = { DEN: ['Aaron Gordon', 'Zeke Nnaji'], LAC: ['Rui Hachimura', 'Derrick Jones Jr.', 'Kris Dunn'] };
  for (const [home, names] of Object.entries(back)) {
    const other = home === 'DEN' ? 'LAC' : 'DEN';
    for (const n of names) {
      const i = L.teams[other].players.findIndex(p => p.name === n), [p] = L.teams[other].players.splice(i, 1);
      delete p.aggUntil;
      L.teams[home].players.push(p);
      for (const [c, sign] of [[home, 1], [other, -1]]) { L.teams[c].apron += sign * p.salary; L.teams[c].tax += sign * p.salary; L.teams[c].capRoom -= sign * p.salary; }
    }
  }
  L.teams.DEN.tpes = L.teams.DEN.tpes.filter(t => t.from !== 'Aaron Gordon');
  return L;
}

test('1. REAL: Gordon and Nnaji to the Clippers is legal', () => {
  const L = beforeGordonTrade();
  const r = trade(L, [['DEN', 'LAC', 'Aaron Gordon', 'Zeke Nnaji'], ['LAC', 'DEN', 'Rui Hachimura', 'Derrick Jones Jr.', 'Kris Dunn']], '2026-12-17');
  assert.equal(r.verdict, 'works', JSON.stringify(r, null, 1));
  assert.ok(r.teams.DEN.groups.every(g => g.players.length === 1), 'Denver can do it without combining salaries');
  assert.ok(r.teams.DEN.apronBefore > L.rules.apron1 && r.teams.DEN.apronAfter < L.rules.apron2);
});

test('2. Randle to the Lakers for Vanderbilt and Grimes is legal, Brooklyn waives a player', () => {
  const r = trade(fresh(), [['BKN', 'LAL', 'Julius Randle'], ['LAL', 'BKN', 'Jarred Vanderbilt', 'Quentin Grimes']]);
  assert.equal(r.verdict, 'works', JSON.stringify(r, null, 1));
  assert.match(text(r, 'BKN'), /waive a player/);
  assert.ok(r.teams.LAL.taxAfter > 200428000 && r.teams.LAL.apronAfter < 209015000, 'above the tax, below the first apron');
});

test('3. Randle to Denver for Cam Johnson alone is illegal', () => {
  const r = trade(fresh(), [['BKN', 'DEN', 'Julius Randle'], ['DEN', 'BKN', 'Cameron Johnson']]);
  assert.equal(r.verdict, 'fails');
  assert.match(text(r, 'DEN'), /first apron/);
});

test('3b. Adding Strawther and Spencer Jones: notes say legal, but Jones signed July 31 and is locked until Jan 15', () => {
  const deal = [['BKN', 'DEN', 'Julius Randle'], ['DEN', 'BKN', 'Cameron Johnson', 'Julian Strawther', 'Spencer Jones']];
  const now = trade(fresh(), deal);
  assert.equal(now.verdict, 'fails');
  assert.match(text(now, 'DEN'), /Spencer Jones can't be traded until Jan 15, 2027/);
  const later = trade(fresh(), deal, '2027-01-15');
  assert.equal(later.verdict, 'check'); // The money works. Jones can still block it.
  assert.match(text(later, 'DEN'), /Spencer Jones can block any trade/);
});

test('3c. Kris Dunn instead of Spencer Jones is illegal, because he was just traded', () => {
  const r = trade(fresh(), [['BKN', 'DEN', 'Julius Randle'], ['DEN', 'BKN', 'Cameron Johnson', 'Julian Strawther', 'Kris Dunn']]);
  assert.equal(r.verdict, 'fails');
  assert.match(text(r, 'DEN'), /Kris Dunn can't be combined/);
});

test('4. Randle to Houston for Eason and Adams: notes say legal, but Eason re-signed July 9 and is locked until Jan 15', () => {
  const deal = [['BKN', 'HOU', 'Julius Randle'], ['HOU', 'BKN', 'Tari Eason', 'Steven Adams']];
  const now = trade(fresh(), deal);
  assert.equal(now.verdict, 'fails');
  assert.match(text(now, 'HOU'), /Tari Eason can't be traded until Jan 15, 2027/);
  const later = trade(fresh(), deal, '2027-01-15');
  assert.equal(later.verdict, 'works', JSON.stringify(later, null, 1));
  assert.match(text(later, 'HOU'), /luxury tax/);
});

test('5. Randle for Zion is legal, with only $262,533 to spare', () => {
  const L = fresh();
  const r = trade(L, [['BKN', 'NO', 'Julius Randle'], ['NO', 'BKN', 'Zion Williamson']]);
  assert.equal(r.verdict, 'works', JSON.stringify(r, null, 1));
  assert.equal(r.teams.BKN.groups[0].limit - 42166510, 262533);
});

test('6. Randle and Poole for Anthony Davis: notes say illegal, but Brooklyn can use cap space, so nothing is combined', () => {
  const r = trade(fresh(), [['BKN', 'WSH', 'Julius Randle', 'Jordan Poole'], ['WSH', 'BKN', 'Anthony Davis']]);
  assert.equal(r.verdict, 'works', JSON.stringify(r, null, 1));
  assert.equal(r.teams.BKN.matchedBy, 'room');
});

test('6b. The two-month rule does stop Poole for a team without cap space', () => {
  const L = fresh();
  L.teams.BKN.capRoom = -30000000; L.teams.BKN.apron += 30166150;
  const deal = [['BKN', 'WSH', 'Julius Randle', 'Jordan Poole'], ['WSH', 'BKN', 'Anthony Davis']];
  assert.match(text(trade(L, deal), 'BKN'), /Jordan Poole can't be combined with other salaries until Feb 10, 2027/);
  assert.equal(trade(L, deal, '2027-02-10').teams.BKN.verdict, 'works');
});

test("7. Denver can't trade Cleveland's 2031 first, because the Clippers own it", () => {
  const L = fresh();
  const r = trade(L, [['DEN', 'TOR', pickOf(L, 'LAC', 2031, 1, 'CLE')], ['TOR', 'DEN', pickOf(L, 'TOR', 2028, 2, 'Own')]]);
  assert.equal(r.verdict, 'fails');
  assert.match(text(r, 'DEN'), /belongs to the Los Angeles Clippers/);
});

test("8. Indiana can't trade Mathurin, because he's a Pelican", () => {
  const r = trade(fresh(), [['IND', 'NO', 'Bennedict Mathurin'], ['NO', 'IND', 'Zion Williamson']]);
  assert.equal(r.verdict, 'fails');
  assert.match(text(r, 'IND'), /Mathurin isn't on this team.*New Orleans Pelicans/);
});

test('matching limits agree with the CBA formula and the hand-checked numbers', () => {
  const rules = fresh().rules, limit = (out, o = { expanded: true }) => ctx.matchingLimit(out, rules, o);
  assert.equal(limit(26382060), 35477769);
  assert.equal(limit(27051724), 36147433);
  assert.equal(limit(33333334), 42429043);
  assert.equal(limit(58456566), 73320707); // 125% + $250K, rounded down to a whole dollar
  assert.equal(limit(5000000), 10250000);
  assert.equal(limit(5000000, { expanded: true, overFirstApron: true }), 5000000);
  assert.equal(limit(5000000, {}), 5250000);
  assert.equal(Math.round(7500000 * rules.cap / 136021000), rules.addOn); // 6(j)(1)(iv)
});

test('Stepien rule: Toronto has no 2031 first, so it cannot trade both 2030 or 2032', () => {
  const L = fresh();
  const r = trade(L, [['TOR', 'BKN', pickOf(L, 'TOR', 2030, 1, 'Own')], ['BKN', 'TOR', pickOf(L, 'BKN', 2030, 2, 'Own')]]);
  assert.equal(r.verdict, 'fails');
  assert.match(text(r, 'TOR'), /no first-round pick in 2030 and 2031/);
});

test('a hard-capped team cannot go over its line, and trades stop at the deadline', () => {
  const L = fresh();
  const r = trade(L, [['TOR', 'WSH', 'Jakob Poeltl'], ['WSH', 'TOR', 'Alex Sarr', 'Trae Young']]);
  assert.match(text(r, 'TOR'), /Hard capped/);
  assert.equal(trade(L, [['BKN', 'NO', 'Julius Randle'], ['NO', 'BKN', 'Zion Williamson']], '2027-02-12').verdict, 'fails');
});

test('three-team trades check every team', () => {
  const r = trade(fresh(), [['BKN', 'NO', 'Julius Randle'], ['NO', 'WSH', 'Zion Williamson'], ['WSH', 'BKN', 'Trae Young']]);
  assert.deepEqual(Object.keys(r.teams).sort(), ['BKN', 'NO', 'WSH']);
  assert.ok(['works', 'check', 'fails'].includes(r.verdict));
});

test('a big, messy trade still finishes quickly', () => {
  const L = fresh(), top = c => L.teams[c].players.filter(p => !p.twoWay && !p.until).slice(0, 8).map(p => p.name);
  const start = Date.now();
  trade(L, [['OKC', 'SAC', ...top('OKC')], ['SAC', 'OKC', ...top('SAC')]]);
  assert.ok(Date.now() - start < 3000, `${Date.now() - start}ms`);
});

test("a half-built trade isn't called illegal yet", () => {
  assert.equal(trade(fresh(), [['TOR', 'NO', 'R.J. Barrett']]).verdict, 'empty');
});

test('an unprotected first counts as a sure thing for the Stepien rule', () => {
  const L = fresh();
  const r = trade(L, [['TOR', 'BKN', pickOf(L, 'TOR', 2028, 1, 'Own')], ['BKN', 'TOR', pickOf(L, 'BKN', 2028, 2, '')]]);
  assert.doesNotMatch(text(r, 'TOR'), /first-round pick in 2027/);
});

test('every team and every player can be checked without an error', () => {
  const L = fresh(), codes = Object.keys(L.teams);
  codes.forEach((a, i) => {
    const b = codes[(i + 7) % codes.length], [p, q] = [a, b].map(c => L.teams[c].players[0]);
    const r = ctx.checkTrade(L, { date: NOW, teams: [a, b], moves: [{ player: p.id, from: a, to: b }, { player: q.id, from: b, to: a }] });
    assert.ok(['works', 'fails', 'check'].includes(r.verdict));
    assert.doesNotMatch(JSON.stringify(r), /NaN|undefined/);
  });
});

/* Pick swaps */
const swapOf = (league, code, year) => ({ swap: league.teams[code].picks.find(p => p.year === year && p.round === 1).id });
const runMoves = (league, teams, moves) => JSON.parse(JSON.stringify(ctx.checkTrade(league, { date: NOW, teams, moves })));
const plainFirst = (league, code, year, status = 'Yes', desc = 'Own') => { const t = league.teams[code]; t.picks = t.picks.filter(p => !(p.year === year && p.round === 1)); t.picks.push({ id: `${code}-${year}-1-test`, year, round: 1, desc, status }); };
function swapDeal(setup = () => {}) {
  const L = fresh(); plainFirst(L, 'TOR', 2028); plainFirst(L, 'CHI', 2028); setup(L);
  const second = L.teams.CHI.picks.find(p => p.round === 2 && p.status === 'Yes');
  return runMoves(L, ['TOR', 'CHI'], [{ ...swapOf(L, 'TOR', 2028), from: 'TOR', to: 'CHI' }, { pick: second.id, from: 'CHI', to: 'TOR' }]);
}
test('a plain first-round swap is legal and never costs a team its first', () => {
  const r = swapDeal(); assert.equal(r.teams.TOR.verdict, 'works', text(r, 'TOR'));
  assert.match(text(r, 'TOR'), /The Chicago Bulls can swap firsts with them in 2028/); assert.equal(r.teams.CHI.swapsIn[0].with, 'TOR');
});
test('a swap is fine even when sending the pick itself would break the two-draft rule', () => {
  const setup = L => { L.teams.TOR.picks = L.teams.TOR.picks.filter(p => !(p.round === 1 && [2027, 2029].includes(p.year))); };
  assert.equal(swapDeal(setup).teams.TOR.verdict, 'works');
  const L = fresh(); plainFirst(L, 'TOR', 2028); setup(L); const second = L.teams.CHI.picks.find(p => p.round === 2 && p.status === 'Yes');
  assert.match(text(runMoves(L, ['TOR', 'CHI'], [{ pick: 'TOR-2028-1-test', from: 'TOR', to: 'CHI' }, { pick: second.id, from: 'CHI', to: 'TOR' }]), 'TOR'), /two straight drafts/);
});
test('a team needs its own first that year to use a swap', () => {
  const r = swapDeal(L => { L.teams.CHI.picks = L.teams.CHI.picks.filter(p => !(p.year === 2028 && p.round === 1)); });
  assert.equal(r.teams.CHI.verdict, 'fails'); assert.match(text(r, 'CHI'), /nothing to swap with/);
});
test('a team cannot use a swap with a frozen first of its own', () => assert.match(text(swapDeal(L => plainFirst(L, 'CHI', 2028, 'No', 'Own (Frozen)')), 'CHI'), /first is frozen/));
test('frozen picks and picks owed elsewhere cannot be swapped', () => {
  assert.match(text(swapDeal(L => plainFirst(L, 'TOR', 2028, 'No', 'Own (Frozen)')), 'TOR'), /Frozen picks can't be swapped/);
  assert.equal(swapDeal(L => plainFirst(L, 'TOR', 2028, 'No', 'Lesser of Own/OKC')).teams.TOR.verdict, 'fails');
  assert.equal(swapDeal(L => plainFirst(L, 'TOR', 2028, 'No')).teams.TOR.verdict, 'check');
  assert.equal(swapDeal(L => plainFirst(L, 'TOR', 2028, 'Yes', 'Own (1-4)')).teams.TOR.verdict, 'check');
});
test('the same pick cannot be sent and swapped', () => {
  const L = fresh(); plainFirst(L, 'TOR', 2028); plainFirst(L, 'CHI', 2028); const id = 'TOR-2028-1-test';
  const r = runMoves(L, ['TOR', 'CHI'], [{ pick: id, from: 'TOR', to: 'CHI' }, { swap: id, from: 'TOR', to: 'CHI' }, { pick: L.teams.CHI.picks.find(p => p.round === 2).id, from: 'CHI', to: 'TOR' }]);
  assert.match(text(r, 'TOR'), /traded and swapped in the same deal/);
});

/* Found by the cap expert review, each checked against the CBA text. */
const { RULES, buildLeague } = await import('../server/league.mjs');
const latest = () => { const L = fresh(); L.rules = { ...RULES }; return L; };
const find = (L, name) => Object.values(L.teams).flatMap(t => t.players).find(p => p.name === name);
test('a new rookie extension counts at its average coming in, and at his real salary for payroll (8(g))', () => {
  const L = latest(), p = find(L, 'Ausar Thompson'); p.poison = true; delete p.until;
  const average = Math.round(p.years.reduce((n, v) => n + v, 0) / 5); assert.ok(average > 26e6 && average < 26.4e6);
  const r = trade(L, [['DET', 'ATL', 'Ausar Thompson'], ['ATL', 'DET', 'Dorian Finney-Smith']]);
  assert.equal(r.teams.ATL.verdict, 'fails'); assert.equal(r.teams.ATL.inSalary, p.salary); assert.match(text(r, 'ATL'), /counts as about \$26\.2M coming in/);
});
test('rookie extensions are found in the data, not kept in a hand-typed list', () => {
  const data = name => ({ players: [{ name, nba_id: 1, yos: 3, s26: 11109000, s27: 26700000, s28: 28900000 }, { name: 'Second rounder', yos: 3, s26: 2406205, s27: 5000000 }, { name: 'Already started', yos: 3, s26: 41200000, s27: 44500000 }], cap_space: 1 });
  const names = JSON.parse(read('./fixtures/league-2026-12-21.json')).teams, all = f => Object.fromEntries(Object.values(names).map(t => [t.name, f(t.name)]));
  const L = buildLeague({ teams: all(() => data('Anyone')), summary: all(() => ({ apron_total: [1e8], tax_total: [1e8] })), draft: {}, exceptions: { as_of: 'x', tpes: [], teams: [{ team: 'Toronto Raptors', mle: { amount: 5, kind: 'Taxpayer Mid-Level' }, bae: null }] } });
  assert.deepEqual(L.teams.TOR.players.map(p => !!p.poison), [true, false, false]); assert.deepEqual(L.teams.TOR.mle, { kind: 'tax', amount: 5 });
});
test('mid-level and bi-annual exceptions can take in a player, and hard cap the team (6(d), 6(e))', () => {
  const deal = L => [['ATL', 'POR', 'Dorian Finney-Smith'], ['POR', 'ATL', { pick: L.teams.POR.picks.find(p => p.round === 2 && p.status === 'Yes').id }]];
  const run = mle => { const L = latest(); Object.assign(L.teams.POR, { mle, hardCap: 0, tpes: [] }); if (L.teams.POR.capRoom > 0) L.teams.POR.capRoom = -1; return trade(L, deal(L)).teams.POR; };
  const yes = run({ kind: 'mle', amount: 15044000 }); assert.notEqual(yes.verdict, 'fails', JSON.stringify(yes.lines)); assert.equal(yes.groups[0].kind, 'mle'); assert.match(yes.lines.map(l => l.text).join(), /lock them under \$209\.0M/);
  assert.equal(run({ kind: 'tax', amount: 15044000 }).verdict, 'fails'); assert.equal(run({ kind: 'mle', amount: 14000000 }).verdict, 'fails'); assert.equal(run(undefined).verdict, 'fails');
});
test('exceptions only take contracts with few enough seasons left', () => {
  const rules = RULES, team = { capRoom: -1e6, tpes: [], bae: 5477000 }, go = years => ctx.findMatch({ team, outs: [], ins: [{ salary: 5e6, value: 5e6, years }], after: 1.5e8, date: NOW, rules });
  assert.equal(go([5e6, 5e6, null]).groups[0].kind, 'bae'); assert.equal(go([5e6, 5e6, 5e6]), null);
});
test("a trade bonus can't push a player past his max (II, 7(f))", () => {
  const up = (salary, yos, kicker = .15) => ctx.bonusUpTo({ salary, yos, kicker }, RULES);
  assert.equal(up(49488300, 8), 0); assert.equal(up(58456566, 9), 0); assert.equal(up(59033114, 11), 0); // Doncic, Tatum, Jokic
  assert.equal(up(57078728, 11, .1), Math.floor(.35 * RULES.cap) - 57078728); assert.equal(up(19500000, 10, .05), 975000);
});
test('veteran minimum deals need no matching at any level of experience (6(i))', () => {
  const min = (salary, years) => ctx.isMinimum({ salary, years: [salary, ...years] }, RULES);
  assert.ok(min(3876529, [4e6])); assert.ok(min(3815861, [null])); assert.ok(min(2801346, [null]));
  assert.ok(!min(3815861, [4e6])); assert.ok(!min(3876529, [4e6, 4.2e6])); assert.ok(!min(3956523, [null]));
});
test('short rosters are pointed out', () => {
  const L = latest(), out = L.teams.MIA.players.filter(p => !p.twoWay && !p.until).slice(0, 5).map(p => p.name), r = trade(L, [['MIA', 'BKN', ...out], ['BKN', 'MIA', 'Julius Randle']]);
  assert.match(text(r, 'MIA'), r.teams.MIA.roster < 12 ? /at least 12/ : /within two weeks/);
});

/* Seventy trades worked out by hand from the CBA, run against the real salaries of December 28, 2026. */
const DEC28 = JSON.parse(read('./fixtures/league-2026-12-28.json'));
const seventy = JSON.parse(read('./fixtures/seventy-trades.json'));
const judge = n => { const t = seventy.find(x => x.n === n); return ctx.checkTrade(DEC28, { date: t.date, teams: t.teams, moves: t.moves }); };
const words = r => [...r.notes, ...Object.values(r.teams).flatMap(t => t.lines)].map(l => l.text).join(' ');
for (const t of seventy) test(`70 trades, #${t.n}: ${t.title}`, () => {
  const r = ctx.checkTrade(DEC28, { date: t.date, teams: t.teams, moves: t.moves });
  assert.equal(r.verdict, t.want, `${t.why} We said: ${words(r)}`);
});
test('the reasons given are the real reasons', () => {
  assert.match(words(judge(12)), /came from a sign-and-trade/);
  assert.match(words(judge(31)), /two seasons or less/);
  assert.match(words(judge(50)), /traded Aaron Gordon away this season/);
  assert.match(words(judge(56)), /Getting one back in this deal fixes that/);
  assert.match(words(judge(58)), /is frozen because/);
  assert.match(words(judge(61)), /only have the 2027 first if it lands 1 to 4/);
  assert.match(words(judge(64)), /at least two others/);
  assert.match(words(judge(69)), /Only about \$6\.4M of Duncan Robinson/);
  for (const n of [1, 3, 27, 66]) assert.doesNotMatch(words(judge(n)), /give up their exceptions/);
  for (const t of Object.values(judge(70).teams)) assert.equal(t.verdict, 'fails');
});
test('picks nobody owns any more are gone, and picks two teams claim are flagged', () => {
  const has = (c, y, r, d) => DEC28.teams[c].picks.find(p => p.year === y && p.round === r && p.desc.startsWith(d));
  assert.equal(has('MIL', 2031, 1, 'Own'), undefined); assert.equal(has('MIL', 2032, 1, 'Own'), undefined);
  assert.ok(has('MIL', 2031, 1, 'MIA') && has('MIL', 2033, 1, 'Own'));
  assert.ok(has('CHI', 2031, 2, 'NYK')); assert.equal(has('BKN', 2031, 2, 'NYK'), undefined);
  assert.match(has('PHI', 2028, 2, 'MIL').desc, /BOS/);
  const seen = {};
  for (const [c, t] of Object.entries(DEC28.teams)) for (const p of t.picks) if (/^[A-Z]{3} \(Unprotected\)$/.test(p.desc) && !p.doubt) { const k = p.year + '-' + p.round + p.desc; assert.ok(!seen[k], `${k}: ${seen[k]} and ${c}`); seen[k] = c; }
});

/* Thirty-six more, aimed at what the seventy barely touch. The answers were worked out from the CBA before the engine saw them. */
const more = JSON.parse(read('./fixtures/more-trades.json'));
const runMore = t => {
  const at = ([c, y, r, d]) => { const p = DEC28.teams[c].picks.find(p => p.year === y && p.round === r && p.desc.startsWith(d)); assert.ok(p, `no pick ${c} ${y}`); return p.id; };
  return trade(structuredClone(DEC28), t.deals.map(([a, b, ...x]) => [a, b, ...x.map(m => (m.pick ? { pick: at(m.pick) } : m.swap ? { swap: at([...m.swap, 1, '']) } : m))]), t.date);
};
for (const t of more) test(`36 more trades, #${t.n}: ${t.title}`, () => {
  const r = runMore(t); assert.equal(r.verdict, t.want, `${t.why} (${t.rule}) We said: ${words(r)}`);
  if (t.says) assert.match(words(r), new RegExp(t.says));
});
test('bonuses for the players in the source are read by name, even when two lists spell it differently', () => {
  const feed = { players: [{ name: 'Nic Claxton', nba_id: 1, pos: 'C', age: 27, s26: 23e6, fills: [] }, { name: 'Kicker', nba_id: 2, s26: 10e6, s27: 10e6, tr: { kicker: .1 }, ng: [false, true], gtd: [null, 5e6], fills: [], min_exc: true }], unlikely_incentives: [{ name: 'Nicolas Claxton', pos: 'C', age: 27, s26: 542896 }, { name: 'Someone Else', s26: '' }], cap_space: 1, hard_cap: '2nd Apron' };
  const names = Object.values(DEC28.teams).map(t => t.name), all = v => Object.fromEntries(names.map(n => [n, v]));
  const L = buildLeague({ teams: all(feed), summary: all({ apron_total: [1e8], tax_total: [1e8] }), draft: {}, exceptions: { as_of: 'x', tpes: [], teams: [] } }), [a, b] = L.teams.TOR.players;
  assert.equal(a.unlikely, 542896); assert.equal(a.minimum, undefined); assert.equal(b.minimum, true); assert.deepEqual(b.sure.slice(0, 2), [1, .5]); assert.equal(L.teams.TOR.usedTax, undefined);
  for (const [c, t] of Object.entries(DEC28.teams)) assert.ok(Math.abs(t.players.reduce((n, p) => n + (p.unlikely || 0), 0) - (t.apron - t.tax)) <= 1, c);
  assert.deepEqual(Object.keys(DEC28.teams).filter(c => DEC28.teams[c].usedTax), ['GS', 'MIN', 'PHX']);
});
test('the season our source leaves off a rookie extension is only filled in when it is certain', () => {
  const seasons = n => JSON.parse(JSON.stringify(ctx.contractSeasons(find(DEC28, n)))), total = c => c.years.reduce((n, y) => n + y.salary, 0);
  // The average of all six seasons is what the source says he counts for, so six times that is the real total.
  for (const [n, last] of [['Amen Thompson', 47337931], ['Ausar Thompson', 35275862], ['Cason Wallace', 30724138], ['Brandin Podziemski', 25034482], ['Keyonte George', 33296296]]) {
    const c = seasons(n); assert.equal(c.more, false, n); assert.equal(c.years.length, 6); assert.ok(Math.abs(c.years[5].salary - last) <= 1, `${n} ${c.years[5].salary}`); assert.ok(Math.abs(total(c) / 6 - find(DEC28, n).countsIn) < 1);
  }
  // Wembanyama's and Miller's are a share of a salary cap that isn't set, so their average can't be turned back into a season.
  for (const n of ['Victor Wembanyama', 'Brandon Miller']) { const c = seasons(n); assert.equal(c.more, true, n); assert.equal(c.years.length, 5); }
  // Five seasons is the most anyone else can have, and an option is always the last one.
  for (const n of ['Jalen Duren', 'Shai Gilgeous-Alexander', 'Donovan Mitchell', 'Christian Braun', 'Stephen Curry']) assert.equal(seasons(n).more, false, n);
  assert.equal(ctx.contractSeasons({ yos: 8, years: [1, 2, 3, 4, 5], options: [] }).more, true);
});
test('trade bonuses use every season he is owed, spread by how much of each is guaranteed (VII, 3(b)(2))', () => {
  const up = n => ctx.bonusUpTo(find(DEC28, n), DEC28.rules, '2026-12-28');
  assert.ok(Math.abs(up('Amen Thompson') - 3589490) < 200, up('Amen Thompson')); assert.ok(Math.abs(up('Jakob Poeltl') - 1504900) < 200, up('Jakob Poeltl')); assert.ok(Math.abs(up('Jordan Miller') - 245600) < 100, up('Jordan Miller'));
});

/* "Whose money matches" */
const swapBox = vm.createContext({ DEC28, structuredClone }), DAY = '2026-12-28';
vm.runInContext(`${read('../site/dist/trade-engine.js')}
  const LEAGUE = structuredClone(DEC28), TOOL = { two: false }, localDate = () => '${DAY}', statsOf = () => null;
  const owned = new Map(Object.entries(LEAGUE.teams).flatMap(([team, t]) => t.players.map(p => [p.name, { ...p, team }]))), leaguePlayer = n => owned.get(n);
  ${read('../site/dist/tools.js').match(/function swapSearch[\s\S]+?\n}\n/)[0]}`, swapBox);
const everyone = Object.entries(DEC28.teams).flatMap(([team, t]) => t.players.filter(p => !p.twoWay && p.salary).map(p => ({ ...p, team })));
const offers = (p, two = false) => { swapBox.who = p.name; const r = vm.runInContext(`TOOL.two = ${two}; swapSearch(who)`, swapBox); return [...r.works, ...r.maybe]; };
test('whose money matches never sends anyone back to a team that traded him away, for any player in the league', () => {
  // Checked against each player's own list, not by asking the engine again.
  const barred = new Map(everyone.map(p => [p.id, (p.notTo || []).filter(x => x.until >= DAY).map(x => x.team)])); assert.ok([...barred.values()].filter(x => x.length).length > 50);
  let shown = 0, slowest = 0;
  for (const p of everyone) {
    const start = performance.now(), list = offers(p); slowest = Math.max(slowest, performance.now() - start); shown += list.length;
    for (const s of list) { assert.ok(!barred.get(p.id).includes(s.to), `${p.name} back to ${s.to}`); for (const q of s.back) assert.ok(!barred.get(q.id).includes(p.team), `${q.name} back to ${p.team} for ${p.name}`); }
  }
  assert.ok(shown > 10000, String(shown)); assert.ok(slowest < 1000, `${slowest}ms`);
});
test('two for one: no trade-backs either, still quick, and big teams with exceptions are not skipped', () => {
  for (const n of ['Julius Randle', 'Giannis Antetokounmpo', 'Luguentz Dort', 'Zach Collins']) {
    const p = everyone.find(x => x.name === n), start = performance.now(), list = offers(p, true); assert.ok(performance.now() - start < 1000);
    for (const s of list) { assert.ok(!p.notTo?.some(x => x.team === s.to)); for (const q of s.back) assert.ok(!q.notTo?.some(x => x.team === p.team)); }
  }
  const small = everyone.filter(p => p.salary < 6e6 && !(p.until > DAY)), past = p => offers(p, true).some(s => s.back[0].salary + s.back[1].salary >= p.salary * 2 + 1e7); assert.ok(small.some(past));
});
test('whose money matches shows exactly what the trade machine allows', () => {
  for (const n of ['Julius Randle', 'C.J. McCollum', 'Austin Reaves']) {
    const p = everyone.find(x => x.name === n), got = offers(p).map(s => s.back[0].id).sort();
    const want = everyone.filter(q => q.team !== p.team && ['works', 'check'].includes(ctx.checkTrade(DEC28, { date: DAY, teams: [p.team, q.team], moves: [{ player: p.id, from: p.team, to: q.team }, { player: q.id, from: q.team, to: p.team }] }).verdict)).map(q => q.id).sort();
    assert.deepEqual(JSON.parse(JSON.stringify(got)), want, n);
  }
});
test('the contract graphic never prints a total when a season is missing', () => {
  vm.runInContext(`const NOW_YEAR = 2027, capYear = () => 2027, cardPlayer = a => ({ name: a.id }), needRows = l => { if (!l.length) throw Error('none'); return l; }, millions = v => '$' + (v / 1e6).toFixed(1) + 'M', playerSet = () => [], HEADS = { contract: (p, l) => ['through ' + (l.at(-1)[0] + 1)] }, pickHead = (a, l, plain) => ({ head: l[0] || plain }), playerCard = (p, x) => x;
    const CONTRACT = { ${read('../site/dist/graphics.js').match(/ {2}contract\(a\) \{[\s\S]+?\n {2}\},/)[0]} };`, swapBox);
  const card = n => { swapBox.who = n; return JSON.parse(vm.runInContext('JSON.stringify(CONTRACT.contract({ id: who }).paint)', swapBox)); };
  const wemby = card('Victor Wembanyama'); assert.doesNotMatch(JSON.stringify(wemby), /total|years|through/); assert.match(wemby.sub, /aren't listed/); assert.deepEqual(wemby.rows.flat().map(c => c[0]), ['$16.9M', '$43.5M', '$47.0M', '$50.5M', '$53.9M']);
  const amen = card('Amen Thompson'); assert.equal(amen.title, 'through 2032'); assert.deepEqual(amen.rows[0], [['$220.3M', 'total'], [6, 'years']]); assert.equal(amen.rows.slice(1).flat().length, 6);
  assert.deepEqual(card('Giannis Antetokounmpo').rows[0][0], ['$121.2M', 'total, if he stays']); assert.equal(card('C.J. McCollum').rows.length, 1);
});

const summer = (L, deals) => {
  const moves = deals.flatMap(([from, to, ...names]) => names.map(n => (n?.pick || n?.swap ? { ...n, from, to } : { player: L.teams[from].players.find(p => p.name === n).id, from, to })));
  return ctx.summerTrade(L, { date: '2027-02-12', teams: [...new Set(deals.flatMap(d => [d[0], d[1]]))], moves });
};
test('after the deadline: an ending contract has nothing to trade, and nothing is ever called legal', () => {
  const L = fresh();
  const gone = summer(L, [['TOR', 'BKN', 'R.J. Barrett'], ['BKN', 'TOR', 'Julius Randle']]);
  assert.equal(gone.verdict, 'fails'); assert.match(text(gone, 'TOR'), /Barrett's contract ends this summer/);
  const ok = summer(L, [['TOR', 'NO', 'Scottie Barnes'], ['NO', 'TOR', 'Zion Williamson']]);
  assert.equal(ok.verdict, 'check'); assert.match(ok.notes[0].text, /cap isn't set yet/);
  const barnes = L.teams.TOR.players.find(p => p.name === 'Scottie Barnes'); assert.equal(ok.teams.TOR.outSalary, barnes.years[1]);
  for (const a of Object.values(L.teams).slice(0, 6)) for (const b of Object.values(L.teams).slice(6, 12)) { const [x, y] = [a, b].map(t => t.players[0]), code = t => Object.keys(L.teams).find(c => L.teams[c] === t); assert.notEqual(summer(L, [[code(a), code(b), x.name], [code(b), code(a), y.name]]).verdict, 'works'); }
});
test('after the deadline: options say whose call it is, and the two-draft rule still counts', () => {
  const L = fresh(), all = Object.entries(L.teams).flatMap(([c, t]) => t.players.map(p => ({ ...p, c }))), his = all.find(p => p.years[1] && p.options?.[1] === 'player'), theirs = all.find(p => p.years[1] && p.options?.[1] === 'team' && p.c !== his.c);
  const r = summer(L, [[his.c, theirs.c, his.name], [theirs.c, his.c, theirs.name]]);
  assert.match(text(r, his.c), /player option.*his call/); assert.match(text(r, theirs.c), /team option.*picked up first/);
  const s = summer(L, [['TOR', 'BKN', pickOf(L, 'TOR', 2030, 1, 'Own')], ['BKN', 'TOR', pickOf(L, 'BKN', 2030, 2, 'Own')]]);
  assert.equal(s.verdict, 'fails'); assert.match(text(s, 'TOR'), /no first-round pick in 2030 and 2031/);
});
