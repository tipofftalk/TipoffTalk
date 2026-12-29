// The all-time top 10s, as our file has them through 2025-26. If one of these moves, either a player went missing or a number is wrong.
// Each was checked against Basketball Reference's NBA career leaders on December 28, 2026, with this season added on both sides:
//   https://www.basketball-reference.com/leaders/ and then pts_per_g_career, trb_per_g_career, ast_per_g_career, stl_per_g_career,
//   blk_per_g_career, g_career, mp_per_g_career, fg3_pct_career, ft_pct_career, efg_pct_career, ts_pct_career (.html)
// Minimums: https://www.basketball-reference.com/about/rate_stat_req.html
// Where we differ on purpose, the reason is next to the list. Rebuilding the file after a season means checking them again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = f => readFileSync(new URL('../site/dist/' + f, import.meta.url), 'utf8'), noop = () => {};
const ctx = vm.createContext({ document: { addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], fonts: { ready: { then: noop } } }, addEventListener: noop, requestAnimationFrame: noop, localStorage: { getItem: () => null, setItem: noop }, Intl, URL, console, state: { page: '' }, location: {} });
for (const f of ['core.js', 'eras.js', 'minimums.js', 'savant.js', 'alltime.js', 'player.js']) vm.runInContext(read(f), ctx);
const run = code => vm.runInContext(code, ctx), plain = x => JSON.parse(JSON.stringify(x));
ctx.raw = JSON.parse(read('data/alltime.json'));
run("SAV.currentData = []; SAV.year = 'all'; SAV.mode = 'explore'; ALL_TIME.raw = raw; buildAllTime();");
const man = name => run('ALL_TIME.players').find(p => p.name === name);

const TOP10 = {
  ppg: ['Michael Jordan', 'Wilt Chamberlain', 'Luka Doncic', 'Joel Embiid', 'Elgin Baylor', 'Kevin Durant', 'Jerry West', 'LeBron James', 'Allen Iverson', 'Bob Pettit'],
  rpg: ['Wilt Chamberlain', 'Bill Russell', 'Bob Pettit', 'Jerry Lucas', 'Nate Thurmond', 'Wes Unseld', 'Walt Bellamy', 'Dave Cowens', 'Elgin Baylor', 'Dennis Rodman'],
  apg: ['Magic Johnson', 'John Stockton', 'Trae Young', 'Oscar Robertson', 'Isiah Thomas', 'Chris Paul', 'Kevin Johnson', 'John Wall', 'Jason Kidd', 'Steve Nash'],
  // Richardson and Watts come from Wikipedia with one decimal (2.63 and 2.20 there).
  spg: ['Alvin Robertson', 'Micheal Ray Richardson', 'Michael Jordan', 'Mookie Blaylock', 'Fat Lever', 'Slick Watts', 'John Stockton', 'Allen Iverson', 'Maurice Cheeks', 'Clyde Drexler'],
  // They have Elmore Smith 4th at 3.06 on 1,483 blocks. That works out to 485 games, but only 408 of his came after blocks were first counted. His Wikipedia page has 2.9.
  bpg: ['Mark Eaton', 'Manute Bol', 'Hakeem Olajuwon', 'David Robinson', 'Elmore Smith', 'Alonzo Mourning', 'Dikembe Mutombo', 'Kareem Abdul-Jabbar', 'Shawn Bradley', 'George Johnson'],
  gp: ['LeBron James', 'Robert Parish', 'Kareem Abdul-Jabbar', 'Vince Carter', 'Dirk Nowitzki', 'John Stockton', 'Karl Malone', 'Kevin Garnett', 'Kevin Willis', 'Jason Terry'],
  mpg: ['Wilt Chamberlain', 'Bill Russell', 'Oscar Robertson', 'Allen Iverson', 'Elgin Baylor', 'Jerry West', 'Bob Pettit', 'Jerry Lucas', 'Latrell Sprewell', 'Dave Cowens'],
  // Artis Gilmore and Cedric Maxwell are on theirs. Wikipedia has no shot totals, so ours leaves them out and the page says so. Zion Williamson is on theirs but is under 400 games.
  ts: ['Rudy Gobert', 'Jarrett Allen', 'DeAndre Jordan', 'Ivica Zubac', 'Nikola Jokic', 'John Collins', 'Tyson Chandler', 'Stephen Curry', 'Karl-Anthony Towns', 'Kevin Durant'],
  // Artis Gilmore is on theirs, and missing here for the same reason.
  efg: ['DeAndre Jordan', 'Rudy Gobert', 'Jarrett Allen', 'Jakob Poeltl', 'Montrezl Harrell', 'Ivica Zubac', 'Clint Capela', 'Deandre Ayton', 'Nikola Jokic', 'Tyson Chandler'],
  // They only ask for 250 makes, so Drazen Petrovic (290 games) and Tim Legler (310) are on theirs. We also ask for 400 games.
  threePct: ['Steve Kerr', 'Luke Kennard', 'Hubert Davis', 'Joe Harris', 'Jason Kapono', 'Seth Curry', 'Steve Novak', 'Kyle Korver', 'Steve Nash', 'B.J. Armstrong'],
  ftPct: ['Stephen Curry', 'Steve Nash', 'Mark Price', 'Rick Barry', 'Damian Lillard', 'Peja Stojakovic', 'Chauncey Billups', 'Ray Allen', 'Calvin Murphy', 'JJ Redick'],
};
test('the file still ends with 2025-26, which is what these lists were checked against', () => assert.equal(ctx.raw.through, '2025-26'));
for (const [key, names] of Object.entries(TOP10)) test(`all-time top 10: ${key}`, () => {
  ctx.key = key;
  // Free throw % has no list on the page, only a bar, so it uses the same rule by hand.
  const list = plain(run("SAV.sort = key; (key === 'ftPct' ? SAV.data.filter(p => savEligible(p) && ALL_MIN.ftPct(p)).sort((a, b) => b.ftPct - a.ftPct) : savFiltered()).slice(0, 10).map(p => p.name)"));
  assert.deepEqual(list, names);
});
test('a stat counted in only a few of his games never gets a number or a rank', () => {
  const west = man('Jerry West'), steals = run("SAV_METRICS.find(m => m.key === 'stl36')");
  assert.deepEqual([west.spg, west.bpg, west.stl36, west.counted.steals], [null, null, null, 31]); assert.equal(run('savPercent')(west, steals), null);
  assert.match(run('notCounted')(west), /counted in 31 of Jerry West's 932 games, too few to rank him/);
  const mikan = man('George Mikan'); assert.equal(mikan.rpg, null); assert.match(run('notCounted')(mikan), /Rebounds were counted in 311 .* He averaged 13\.4 in those/);
  const barry = man('Rick Barry'); assert.equal(barry.spg, 2); assert.match(run('notCounted')(barry), /counted in 554 of Rick Barry's 794 games\./);
  assert.equal(run('notCounted')(man('Larry Bird')), '');
});
test('shooting ranks need a career of shots', () => {
  for (const [name, key, ok] of [['Daniel Gafford', 'ts', false], ['Stephen Curry', 'ts', true], ['Larry Bird', 'threePct', true], ['Bill Walton', 'threePct', false], ['Bill Russell', 'ftPct', true]]) assert.equal(!!run('savMet')(man(name), { key }), ok, `${name} ${key}`);
});
test('players added from Wikipedia keep their page for the credit, and their teams', () => {
  const added = ctx.raw.players.filter(p => p.tm); assert.ok(added.length > 90);
  for (const p of added) { assert.ok(p.page && p.c.length === 10 && p.team, p.name); assert.match(p.tm, /^(([A-Z]{2,4}|-)\d{4} ?)+$/, p.name); }
  assert.equal(run("legendTeam('wmichealrayrichardson', 1983)"), 'GS'); assert.equal(new Set(ctx.raw.players.map(p => p.id)).size, ctx.raw.players.length);
});
