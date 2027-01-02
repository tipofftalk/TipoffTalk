// Fails when a headline says something the numbers under it don't: career best, 65-game watch, BREAKING, who's out, top 10s and rankings.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = f => readFileSync(new URL('../site/dist/' + f, import.meta.url), 'utf8'), noop = () => {};
/* swaps: [file, from, to] breaks the site on purpose, to prove these checks notice. */
function site(swaps = []) {
  const ctx = vm.createContext({ document: { addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], fonts: { ready: { then: noop } } }, addEventListener: noop, requestAnimationFrame: noop, queueMicrotask: noop, localStorage: { getItem: () => null, setItem: noop }, Intl, URL, Date, console, state: { page: '', standings: {} }, location: {}, render: noop });
  for (const f of ['core.js', 'faces.js', 'eras.js', 'minimums.js', 'featured.js', 'instagram-tags.js', 'savant.js', 'alltime.js', 'trade-engine.js', 'trade.js', 'cards.js', 'game.js', 'player.js', 'form.js', 'headlines.js', 'candidates.js', 'claims.js', 'tools.js', 'team.js', 'play.js', 'graphics.js', 'night.js']) {
    let code = read(f);
    for (const [file, from, to] of swaps) if (file === f) { assert.ok(code.includes(from), `the code to break is gone: ${from}`); code = code.replace(from, to); }
    // The drawings hand back what they were asked to draw, so the tests can read it.
    if (f === 'cards.js') for (const n of ['listCard', 'seasonsCard']) { assert.ok(code.includes(`const ${n} = `)); code = code.replace(`const ${n} = `, `const ${n} = ${n === 'listCard' ? 'a => a' : '(p, a) => a'}, real_${n} = `); }
    vm.runInContext(code, ctx);
  }
  for (const re of [/^const unsafeStory = .*$/m, /^const lastName = .*$/m]) vm.runInContext(read('app.js').match(re)[0], ctx);
  return code => vm.runInContext(code, ctx);
}
const plain = x => JSON.parse(JSON.stringify(x)), num = v => Number(String(v).replace('%', ''));
const text = html => String(html).replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();

/* Career best: the big number is the tallest bar, or the page says why the taller one doesn't count. */
const CAREERS = {
  'this season is his best, 25 games in': [[2025, 28.1, 70], [2026, 33.9, 64], [2027, 36, 25]],
  'this season is higher but only 4 games': [[2025, 27.6, 79], [2026, 28.8, 61], [2027, 33.2, 4]],
  'an old season was a cameo': [[2020, 20, 70], [2021, 31, 4], [2022, 19, 66]],
  'his best was years ago': [[2018, 30.4, 72], [2019, 36.1, 78], [2027, 19.6, 30]],
};
async function careerIsTrue(run) {
  for (const [name, rows] of Object.entries(CAREERS)) {
    const seasons = rows.map(([year, avgPoints, gamesPlayed]) => ({ year, label: `${year - 1}-${String(year).slice(-2)}`, avgPoints, gamesPlayed })), top = Math.max(...seasons.map(s => s.avgPoints));
    run(`SAV.currentData = [{ id: '1', name: 'Test Man', team: 'LAL' }]; PLAYER.careerStat = 'avgPoints'; PLAYER.career['1'] = { seasons: ${JSON.stringify(seasons)}, draft: '' }`);
    const page = text(run("careerSection(SAV.currentData[0])")), [, big, soFar, label] = page.match(/([\d.]+) Career best( so far)? (\d{4}-\d\d)/), card = plain((await run("GRAPHICS.career({ id: '1' })")).paint);
    const check = (big, label, words, where) => {
      const mine = seasons.find(s => s.label === label);
      assert.equal(num(big), mine.avgPoints, `${name}: ${where} says ${big} in ${label}`);
      for (const s of seasons.filter(s => s.avgPoints > num(big))) assert.ok(words.includes(`${s.label}: only ${s.gamesPlayed} games`), `${name}: ${where} says ${big} is his best above a ${s.avgPoints} bar`);
    };
    check(big, label, page, 'the page'); assert.equal(!!soFar, label === '2026-27', `${name}: "so far" is only for this season`);
    check(card.big, card.words[1], card.note, 'the graphic'); assert.equal(card.cols.filter(c => c.peak).length, 1); assert.equal(num(card.big), card.cols.find(c => c.peak).value);
    const said = [card.title, card.words[0]].join(' '); if (/career best/i.test(said)) assert.equal(/so far/.test(said), label === '2026-27', said);
    if (seasons.at(-1).avgPoints === top && seasons.at(-1).gamesPlayed >= 20) assert.equal(num(big), top, name);
  }
}

/* The 65-game watch: only real candidates, only counted games, and a headline that matches the first row. */
async function awardsAreTrue(run) {
  const man = (id, name, team, ppg, mins, cup) => ({ id, name, team, ppg, gp: mins.length, mpg: 33, mins, cup });
  const n = (k, m = 33) => Array(k).fill(m), men = [man('1', 'Cade Cunningham', 'DET', 24, n(15)), man('2', 'Stephen Curry', 'GS', 28, [...n(18), 6]), man('3', 'Victor Wembanyama', 'SA', 32, n(30), 30), man('4', 'Kawhi Leonard', 'TOR', 19, n(2)), man('5', 'Ty Jerome', 'MEM', 29, n(14)), man('6', 'Norman Powell', 'MIA', 27, n(12)), man('7', 'Jalen Duren', 'DET', 12, [25, 16, 12])];
  run(`SAV.currentData = ${JSON.stringify(men)}; TOOL.injuries = []; for (const t of teams) state.standings[t[0]] = { code: t[0], wins: 20, losses: 12 }`);
  run("globalThis.down = true; fetchLog = async id => { if (down) throw new Error('down'); const m = SAV.currentData.find(p => p.id === id), rows = m.mins.map(mins => ({ played: true, mins })); rows.cupFinal = m.cup || 0; return rows; }");
  await assert.rejects(run("GRAPHICS.awards({})"), /everyone's games/, 'no graphic before every game log is in'); assert.ok(!/miss(es)? left/.test(text(run('awardsPage()'))), 'no numbers on the page before the logs');
  run('down = false; TOOL.countedAt = 0');
  const left = plain((await run("GRAPHICS.awards({ view: 'left' })")).paint), gone = plain((await run("GRAPHICS.awards({ view: 'gone' })")).paint), page = text(run('awardsPage()'));
  const real = m => m.mins.filter(x => x >= 20).length + Math.min(2, m.mins.filter(x => x >= 15 && x < 20).length) + (m.cup >= 20 ? 1 : 0) + 50 - 65;
  for (const r of left.rows) assert.equal(r.value, real(men.find(m => m.name === r.name)), `${r.name}: ${r.value} misses left`);
  for (const r of gone.rows) { const m = men.find(m => m.name === r.name); assert.ok(real(m) < 0, r.name); assert.equal(r.value, `${m.mins.length} games`); }
  assert.deepEqual([...left.rows, ...gone.rows].map(r => r.name).sort(), men.filter(m => !['5', '6'].includes(m.id)).map(m => m.name).sort(), 'only real candidates');
  assert.ok(!/Jerome|Powell/.test(page), 'only real candidates'); assert.equal(Math.min(...left.rows.map(r => r.value)), left.rows[0].value);
  const [, who] = left.title.match(/^(.*) can't miss another game$/) || []; assert.ok(who && left.rows[0].name.endsWith(who) && left.rows[0].value === 0 && left.rows[1].value > 0, `"${left.title}" over ${left.rows[0].name}, ${left.rows[0].value}`);
  assert.match(page, new RegExp(`MVP Ladder from ${run("dayName(CANDIDATES.ladder.date, { month: 'long', day: 'numeric' })")}`));
}

/* Top 10s: the gap in the title is the gap between the first two rows, and "leaders" really runs high to low. */
function topTensAreTrue(run) {
  const names = ['Luka Doncic', 'Victor Wembanyama', 'Stephen Curry', 'Jalen Brunson'];
  for (const ppg of [[36.04, 31.86, 28, 25], [30.14, 30.06, 28, 25], [30.4, 30.1, 28, 25], [30.45, 29.95, 28, 25], [30, 30, 30, 25], [30, 30, 28, 25]]) for (const direction of ['desc', 'asc']) {
    run(`Object.assign(SAV, { sort: 'ppg', direction: '${direction}', season: '2026-27' }); SAV.data = SAV.currentData = ${JSON.stringify(ppg.map((v, i) => ({ id: String(i), name: names[i], team: 'LAL', position: 'G', gp: 30, mpg: 35, ppg: v })))}`);
    const { title, sub, rows } = plain(run('GRAPHICS.top({})').paint), v = rows.map(r => num(r.value)), gap = Math.round((v[0] - v[1]) * 10) / 10, why = `"${title}" over ${v.join(', ')}`, last = i => run(`callName(SAV.data.find(p => p.name === ${JSON.stringify(rows[i].name)}))`);
    assert.deepEqual(v, [...v].sort((a, b) => (direction === 'desc' ? b - a : a - b)), why); assert.match(sub, direction === 'desc' ? /leaders/ : /lowest/);
    const by = title.match(/^(.*) by ([\d.]+)$/), half = title.match(/^(.*) by less than half a point$/), tied = title.match(/^(.*) and (.*), tied$/);
    if (by) assert.deepEqual([by[1], num(by[2])], [last(0), gap], why); if (half) assert.ok(half[1] === last(0) && gap > 0 && gap < .5, why); if (tied) assert.ok(gap === 0 && v[2] !== v[0], why);
    if (direction === 'asc' || (v[0] === v[1] && v[1] === v[2])) assert.equal(title, 'Points a game', why); else assert.ok(by || half || tied, why);
  }
}

/* Rankings: a team's rank is one more than the teams ahead of it, and the standings headline matches the table. */
function rankingsAreTrue(run) {
  const t = { categories: [{ name: 'offensive', names: ['avgPoints'] }], teams: Array.from({ length: 30 }, (_, i) => ({ team: { id: i + 1 }, categories: [{ name: 'offensive', displayName: 'Own', values: [100 + (i * 7) % 30] }, { name: 'offensive', displayName: 'Opponent', values: [100 + (i * 11) % 30] }] })) };
  const ranks = plain(run(`teamRanks(${JSON.stringify(t)})`)), own = i => t.teams[i].categories;
  for (let i = 0; i < 30; i++) assert.deepEqual(ranks[i + 1].map(r => r.rank), [1 + t.teams.filter(x => x.categories[0].values[0] > own(i)[0].values[0]).length, 1 + t.teams.filter(x => x.categories[1].values[0] < own(i)[1].values[0]).length], `team ${i + 1}`);
  for (const back of ['3.5', '0']) {
    run(`state.standings = {}; teams.filter(t => t[2] === 'East').forEach((t, i) => { state.standings[t[0]] = { code: t[0], playoffSeed: i + 1, wins: 25 - i, losses: 5 + i, gamesBehind: i ? '${back}' : '-' }; })`);
    const { title, rows } = plain(run("GRAPHICS.standings({ conf: 'East' })").paint), short = i => run(`teamShort('${rows[i].code}')`);
    assert.equal(rows[0].n, 1); assert.equal(title, back === '0' ? `${short(0)} and ${short(1)}, tied` : `${short(0)} by ${back}`);
  }
}

/* BREAKING is for the last 24 hours. */
function breakingIsTrue(run) {
  const at = (when, now) => run(`tradeBand('${when}', Date.parse('${now}'))`);
  assert.equal(at('2026-12-17T15:00-05:00', '2026-12-18T14:59-05:00'), 'BREAKING'); assert.equal(at('2026-12-17T15:00-05:00', '2026-12-18T15:01-05:00'), 'BIG TRADE');
  assert.equal(at('December 17, 2026', '2026-12-17T20:00-05:00'), 'BREAKING'); assert.equal(at('December 17, 2026', '2026-12-18T08:00-05:00'), 'BIG TRADE'); assert.equal(at('December 17, 2026', '2027-01-20T08:00-05:00'), ''); assert.equal(at('December 17, 2026', '2026-12-16T08:00-05:00'), '');
}

/* "Who's out" sits over players who are out, and nobody resting is called hurt. */
function outIsTrue(run) {
  const make = l => run(`TOOL.injuries = ${JSON.stringify(l.map(([name, kind, part], i) => ({ code: 'GS', name, kind, label: kind === 'out' ? 'Out' : 'Day-to-day', part, note: '', date: '2026-12-28T05:00Z' })))}; TOOL.hurt = new Map(TOOL.injuries.map(i => [playerKey(i.name), i])); SAV.currentData = []`);
  make([['Stephen Curry', 'maybe', 'Knee'], ['Al Horford', 'out', 'Rest']]);
  let card = plain(run("GRAPHICS.hurt({ code: 'GS' })").paint); assert.equal(card.title, "Who's out"); assert.equal(card.rows[0].name, 'Al Horford'); assert.match(card.rows[0].small, /^Rest/);
  assert.ok(!/\bhurt\b/i.test(text(run('injuriesPage()')) + JSON.stringify(card)));
  make([['Stephen Curry', 'maybe', 'Knee']]); card = plain(run("GRAPHICS.hurt({ code: 'GS' })").paint); assert.equal(card.title, 'Day-to-day', 'nobody is out');
}

const CHECKS = { 'career best': careerIsTrue, '65-game watch': awardsAreTrue, 'top 10 titles': topTensAreTrue, rankings: rankingsAreTrue, BREAKING: breakingIsTrue, "who's out": outIsTrue };
for (const [name, check] of Object.entries(CHECKS)) test(`true headlines: ${name}`, () => check(site()));

/* Break one thing on purpose. The check has to fail, or it isn't checking anything. */
for (const [name, what, ...swap] of [
  ['career best', "this season doesn't count until game 40 (the 33.9 over a 36.0 bar)", ['player.js', 'NOW_YEAR ? 20 : 40) && (k', 'NOW_YEAR ? 40 : 40) && (k'], ['player.js', "const careerShort = (list, best, k) =>", "const careerShort = () => '', oldShort = (list, best, k) =>"]],
  ['career best', '"so far" is dropped', ['player.js', "'Career best so far'", "'Career best'"]],
  ['65-game watch', 'every game counts, however short', ['player.js', 'g.filter(r => r.mins >= 20)', 'g.filter(r => r.mins >= 0)']],
  ['65-game watch', 'the Cup final is left out', ['player.js', 'rows.cupFinal ?', 'false ?']],
  ['65-game watch', 'any scorer is on the list', ['tools.js', 'teamData(p.team) && candidateWhy(p.name)', 'teamData(p.team)']],
  ['65-game watch', "the graphic doesn't wait", ['graphics.js', 'if (!await loadCounted())', 'if (await loadCounted() === 5)']],
  ['65-game watch', 'the headline names the wrong man', ['candidates.js', 'const [a, b] = left', 'const [b, a] = left']],
  ['top 10 titles', 'the gap comes from hidden decimals', ['headlines.js', 'Math.round(Math.abs(parseFloat(a.value) - parseFloat(b.value)) * 10) / 10', 'Math.abs(a.p[key] - b.p[key])']],
  ['top 10 titles', 'the second man gets the headline', ['headlines.js', '`${N(a.p)} by ${gap', '`${N(b.p)} by ${gap']],
  ['rankings', 'ranks run backwards', ['team.js', '(at(x) - mine) * dir', '(mine - at(x)) * dir']],
  ['rankings', 'the wrong team leads the table', ['headlines.js', '`${T(rows[0].code)} by', '`${T(rows[1].code)} by']],
  ['BREAKING', 'it runs three days', ['featured.js', 'age < 24 ?', 'age < 72 ?']],
  ["who's out", 'day-to-day players are called out', ['tools.js', "const outTitle = list =>", "const outTitle = list => \"Who's out\", oldTitle = list =>"]],
]) test(`caught when broken: ${name}, ${what}`, () => assert.rejects(async () => CHECKS[name](site(swap)), { name: 'AssertionError' }));

test('"ruled out for Sunday" ends when Sunday does', () => {
  const run = site(), past = (note, date, today) => run(`gamePassed({ shortComment: ${JSON.stringify(note)}, date: '${date}' }, '${today}')`);
  assert.equal(past("Doncic has been ruled out for Sunday's game against the Grizzlies.", '2026-12-28T15:27Z', '2026-12-28'), true);
  assert.equal(past("Johnson has been ruled out for Tuesday's game against the Bulls.", '2026-12-28T22:30Z', '2026-12-28'), false); assert.equal(past("Johnson has been ruled out for Tuesday's game against the Bulls.", '2026-12-28T22:30Z', '2026-12-29'), false);
  assert.equal(past('Will miss two weeks.', '2026-12-28T22:30Z', '2026-12-29'), false);
});
test('the candidate list: right size, no repeats, dated and sourced', () => {
  const c = plain(site()('CANDIDATES')); assert.deepEqual([c.ladder.names, c.allNBA[2026], c.allNBA[2025]].map(l => [l.length, new Set(l).size]), [[15, 15], [15, 15], [15, 15]]);
  assert.match(c.ladder.date, /^\d{4}-\d\d-\d\d$/); for (const u of [c.ladder.url, c.allNBA.url]) assert.match(u, /^https:\/\/www\.nba\.com\/news\//);
});
