// Stat checker, splits, the 65-game rule, career rows, team ranks and shot parsing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = f => readFileSync(new URL('../site/dist/' + f, import.meta.url), 'utf8');
const noop = () => {};
const ctx = vm.createContext({ document: { addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], fonts: { ready: { then: noop } } }, addEventListener: noop, requestAnimationFrame: noop, localStorage: { getItem: () => null, setItem: noop }, Intl, URL, console, state: { page: '' }, location: {} });
for (const f of ['core.js', 'faces.js', 'eras.js', 'minimums.js', 'instagram-tags.js', 'savant.js', 'alltime.js', 'trade-engine.js', 'box.js', 'game.js', 'player.js', 'form.js', 'headlines.js', 'candidates.js', 'claims.js', 'tools.js', 'team.js', 'play.js', 'board.js']) vm.runInContext(read(f), ctx);
const run = code => vm.runInContext(code, ctx);
const plain = x => JSON.parse(JSON.stringify(x));

const P = (name, ppg, more = {}) => ({ id: name, name, team: 'LAL', gp: 23, mpg: 36, ppg, rpg: 6.7, apg: 7.8, threePct: 36.1, ftPct: 85.7, ts: 61.2, fgPct: 45.7, spg: 1.8, bpg: .5, ...more });
ctx.players = [P('Luka Doncic', 36.4), P('Shai Gilgeous-Alexander', 30.9), P('Victor Wembanyama', 31.9), P('Jalen Brunson', 25.4), P('Jalen Johnson', 19.7), P('Keldon Johnson', 8.3), P("De'Aaron Fox", 22), P('Kelly Oubre Jr.', 14)];
const game = (date, pts, more = {}) => ({ date, pts, reb: 5, ast: 5, stl: 1, blk: 0, mins: 35, fgm: 10, fga: 20, thm: 4, tha: 10, ftm: 4, fta: 5, home: true, away: false, result: 'W', played: true, ...more });
ctx.rows = [game('2026-12-18', 42), game('2026-12-16', 40, { home: false, away: true }), game('2026-12-06', 27), game('2026-12-02', 45, { thm: 0 }), game('2026-11-30', 26, { result: 'L', mins: 17 }), game('2026-11-28', 10, { mins: 16 }), game('2026-11-26', 9, { mins: 18 }), game('2026-11-24', 30, { mins: 14 })];
const claim = t => plain(run(`(()=>{const c=readClaim(${JSON.stringify(t)},players,IG_PLAYER_NICKNAMES);return c.problem?c:{who:c.player.name,type:c.type,...checkClaim(c,{rows,pool:players})}})()`));

for (const [text, who, truth, value] of [
  ['Luka Dončić averages 36.4 points', 'Luka Doncic', true, '36.4'],
  ['Luka is averaging 36 ppg', 'Luka Doncic', true, '36.4'],
  ['Luka averages 37 points', 'Luka Doncic', false, '36.4'],
  ['SGA averages over 30 points a game', 'Shai Gilgeous-Alexander', true, '30.9'],
  ['wemby averages less than 30 points', 'Victor Wembanyama', false, '31.9'],
  ["De'Aaron Fox averages 22 points", "De'Aaron Fox", true, '22.0'],
  ['Kelly Oubre averages 14 points', 'Kelly Oubre Jr.', true, '14.0'],
  ['Luka shoots 36.1% from three', 'Luka Doncic', true, '36.1%'],
  ['Luka is shooting 40 percent from 3', 'Luka Doncic', false, '36.1%'],
  ['Luka shoots 32% from three over his last 5 games', 'Luka Doncic', true, '32.0%'],
  ['Luka Doncic has averaged 36 points over his last five games', 'Luka Doncic', true, '36.0'],
  ['Luka averages 27.3 points over the last 7 home games', 'Luka Doncic', false, '27.0'],
  ['Luka averages 27 points over the last 7 home games', 'Luka Doncic', true, '27.0'],
  ['Luka averages 33 points', 'Luka Doncic', false, '36.4'],
  ['Luka averages 36.4 points in 23 games', 'Luka Doncic', true, '36.4'],
  ['Luka three point percentage is 36.1%', 'Luka Doncic', true, '36.1%'],
  ['Luka has two 43 point games', 'Luka Doncic', false, '1'],
  ['Luka averages 40 points on the road', 'Luka Doncic', true, '40.0'],
  ['Luka has 3 games with 40+ points', 'Luka Doncic', true, '3'],
  ['Luka has scored 40 points four times', 'Luka Doncic', false, '3'],
  ['Luka has three 40 point games', 'Luka Doncic', true, '3'],
  ['Luka leads the league in scoring', 'Luka Doncic', true, '#1'],
  ['Brunson is top 5 in points', 'Jalen Brunson', true, '#4'],
  ['Shai is 2nd in scoring', 'Shai Gilgeous-Alexander', false, '#3'],
]) test('claim: ' + text, () => { const r = claim(text); assert.deepEqual([r.who, r.truth, r.value], [who, truth, value], JSON.stringify(r)); });
for (const text of ['', 'Michael Jordan averages 30 points', 'Johnson averages 20 points', 'Luka is him', 'Luka averages points', 'Luka averaged 33.9 points last season', 'Luka averages 36 and 8', 'Luka career average is 29 points'])
  test('claim it should not judge: ' + (text || '(empty)'), () => assert.ok(claim(text).problem, JSON.stringify(claim(text))));

test('splits use totals, and last 5 means the last 5 played', () => {
  const s = plain(run('sumGames(splitList(rows).find(x=>x[0]==="last5")[2])'));
  assert.equal(s.n, 5); assert.equal(s.pts, 36); assert.equal(s.three, 32); assert.equal(s.ts.toFixed(2), (100 * 180 / (2 * (100 + .44 * 25))).toFixed(2));
});
test('65-game rule: 20 minutes counts, plus at most two games of 15 to 20', () => assert.equal(run('awardGames(rows)'), 4 + 2));
test('season age is on February 1', () => {
  assert.equal(run('seasonAge("2/28/1999", 2027)'), 27); assert.equal(run('seasonAge("1/15/1999", 2027)'), 28); assert.equal(run('seasonAge("2/1/1999", 2027)'), 28); assert.equal(run('seasonAge("26/8/1989", 2027)'), null);
});
test('a traded season uses the combined row', () => {
  ctx.d = { categories: [{ name: 'averages', names: ['avgPoints'], statistics: [{ teamId: '12', season: { year: 2026, displayName: '2025-26' }, stats: ['25.4'] }, { teamId: '5', season: { year: 2026, displayName: '2025-26' }, stats: ['20.5'] }, { season: { year: 2026, displayName: '2025-26' }, stats: ['23.6'] }] }] };
  const r = plain(run('careerSeasons(d,"8/26/1989")')); assert.equal(r.length, 1); assert.equal(r[0].avgPoints, 23.6); assert.equal(r[0].age, 36);
});
test('team ranks: fewest points allowed is first, ties share a rank', () => {
  ctx.t = { categories: [{ name: 'offensive', names: ['avgPoints'] }], teams: Array.from({ length: 30 }, (_, i) => ({ team: { id: i + 1 }, categories: [{ name: 'offensive', displayName: 'Own Offensive', values: [100 + Math.min(i, 28)] }, { name: 'offensive', displayName: 'Opponent Offensive', values: [100 + i] }] })) };
  const r = plain(run('teamRanks(t)')); assert.deepEqual(r[30].map(x => x.rank), [1, 30]); assert.deepEqual(r[29].map(x => x.rank), [1, 29]); assert.deepEqual(r[1].map(x => x.rank), [30, 1]);
});
test('shots: free throws and plays with no location are left out', () => {
  const shot = (o = {}) => ({ shootingPlay: true, scoringPlay: true, scoreValue: 2, pointsAttempted: 2, type: { text: 'Jump Shot' }, team: { id: '13' }, participants: [{ athlete: { id: '1' } }], coordinate: { x: 25, y: 2 }, ...o });
  ctx.g = { plays: [shot(), shot({ pointsAttempted: 3, scoreValue: 3, coordinate: { x: 2, y: 3 } }), shot({ pointsAttempted: 1, type: { text: 'Free Throw - 1 of 2' } }), shot({ coordinate: { x: -214748340, y: -214748365 } }), shot({ shootingPlay: false })] };
  assert.deepEqual(plain(run('shotsIn(g).map(shotZone)')), ['At the rim', 'Corner threes']);
});

/* Injuries, trades and headlines */
const app = read('app.js'), pull = re => app.match(re)[0];
for (const re of [/^const unsafeStory = .*$/m, /^const dullStory = .*$/m, /^const lastName = .*$/m]) vm.runInContext(pull(re), ctx);
const injury = (status, fantasy, note) => plain(run(`readInjury(${JSON.stringify({ athlete: { displayName: 'Test Player' }, status, shortComment: note, date: '2026-12-10T20:24Z', details: { type: 'Knee', fantasyStatus: { description: fantasy } } })}, 'DET')`));
test('an injury tag never shouts Out when the report says questionable', () => {
  assert.deepEqual([injury('Out', 'GTD', "Boozer (ankle) is listed as questionable for Monday's game.")].map(i => [i.kind, i.label]), [['maybe', 'Questionable']]);
  const out = injury('Out', 'OUT', 'Will miss at least two more weeks.'); assert.equal(out.kind, 'out'); assert.equal(out.label, 'Out'); assert.equal(out.date, '2026-12-10T20:24Z');
  assert.equal(injury('Day-To-Day', 'GTD', '').label, 'Day-to-day');
});
test('each trade is listed once, and small moves are left out', () => {
  const t = (id, date, description) => ({ team: { id }, date, description });
  const list = [t(21, '2026-12-03', 'Acquired G Dejounte Murray and a pick from New Orleans in exchange for G Jalen Green.'), t(3, '2026-12-03', 'Acquired G Jalen Green from Phoenix Suns for G Dejounte Murray, a future second-round pick and a second-round pick swap.'), t(26, '2026-12-02', 'Signed G Cam Thomas to a rest-of-season contract. Waived C Tony Bradley.'), t(26, '2026-11-30', 'Signed G Cam Thomas to a rest-of-season contract. Waived C Tony Bradley.'), t(27, '2026-12-08', 'Signed F John Ukomadu to a two-way contract. Waived G Reece Beekman.')];
  const got = plain(run(`oneEach(tidyMoves(${JSON.stringify(list)}), ['dejounte murray', 'jalen green', 'cam thomas'])`));
  assert.equal(got.length, 2); assert.deepEqual(got[0].codes, ['PHX', 'NO']); assert.equal(got[1].text, 'Signed G Cam Thomas to a rest-of-season contract.');
});
test('headlines colour the last name, and roundups stay off the home page', () => {
  assert.equal(run("lastName('Gary Trent Jr.')"), 'Trent'); assert.equal(run("lastName('Trey Murphy III')"), 'Murphy'); assert.equal(run("lastName('Luka Doncic')"), 'Doncic');
  assert.equal(run("dullStory({headline:'NBA Buzz: Latest on trades, news, roster moves and intel'})"), true); assert.equal(run("dullStory({headline:'Tatum scores 36 as Celtics beat Wizards'})"), false);
});

/* Head to head and the all-time file */
const all = JSON.parse(readFileSync(new URL('../site/dist/data/alltime.json', import.meta.url), 'utf8')).players, who = n => all.find(p => p.name === n);
test('head to head: only a real lead turns green', () => {
  const row = (a, b, fair = true) => plain(run(`winRow('x', ${a}, ${b}, v => savFmt(v), ${fair}).slice(3, 5)`));
  assert.deepEqual(row(31.9, 23.6), [true, false]); assert.deepEqual(row(1.2, 1.5), [false, true]);
  assert.deepEqual(row(25.04, 25.01), [false, false]); assert.deepEqual(row(null, 5), [false, false]); assert.deepEqual(row(40, 30, false), [false, false]);
});
test('all-time totals add up for every player, and match the record books', () => {
  for (const p of all.filter(p => p.t)) { const [gp, , fgm, fga, tm, ta, ftm, fta, , , , , , pts] = p.t; assert.equal(2 * fgm + tm + ftm, pts, p.name); assert.ok(gp > 0 && fgm <= fga && tm <= ta && ftm <= fta, p.name); }
  assert.deepEqual([who('Michael Jordan').t[0], who('Michael Jordan').t[13]], [1072, 32292]); assert.equal(who('John Stockton').t[9], 15806);
  assert.deepEqual([who('Wilt Chamberlain').c[0], who('Wilt Chamberlain').c[9], who('Wilt Chamberlain').c[5]], [1045, 30.1, 22.9]); assert.equal(who('Bill Russell').c[5], 22.5);
  assert.equal(new Set(all.map(p => p.id)).size, all.length); assert.equal(who('Gary Payton').tn, 'Sonics');
});
test('stats nobody counted stay blank, and this season is added to active careers', () => {
  const wilt = plain(run(`allTimePlayer(${JSON.stringify(who('Wilt Chamberlain'))})`)); assert.equal(wilt.spg, null); assert.equal(wilt.ts, null); assert.equal(wilt.span, '1959 to 1973');
  const r = who('Stephen Curry'), now = { team: 'GS', gp: 10, mins: 300, fgm: 90, fga: 180, threeM: 50, threeA: 120, ftm: 40, fta: 44, reb: 40, ast: 60, stl: 10, blk: 3, to: 30, pts: 270 };
  const p = plain(run(`allTimePlayer(${JSON.stringify(r)}, ${JSON.stringify(now)})`)); assert.equal(p.gp, r.t[0] + 10); assert.equal(p.pts, r.t[13] + 270); assert.equal(p.ppg, p.pts / p.gp);
});

test('the games keep hurt stars, using their career numbers', () => {
  const names = plain(run(`(() => { const old = [SAV.currentData, ALL_TIME.players, LEAGUE, leagueByName];
    const man = (id, name, gp, ppg, team) => ({ id, name, gp, mpg: 30, ppg, team, age: 27, position: 'F', head: '' });
    SAV.currentData = [man('1', 'Healthy Man', 25, 20, 'TOR'), man('2', 'Hurt Star', 2, 9, 'TOR'), man('3', 'New Kid', 3, 15, 'TOR'), { ...man('6', 'Bench Vet', 25, 3, 'TOR'), mpg: 8 }];
    ALL_TIME.players = [man('1', 'Healthy Man', 300, 18, 'TOR'), man('2', 'Hurt Star', 798, 20.7, 'SA'), man('4', 'Out All Year', 500, 19, 'CHI'), man('6', 'Bench Vet', 900, 17, 'CHI')].map(p => ({ ...p, active: true })).concat({ ...man('5', 'Gary Dad', 900, 25, 'CHI'), active: false });
    LEAGUE = {}; leagueByName = new Map([[playerKey('Out All Year'), { team: 'GS', age: 37 }], [playerKey('Gary Dad Jr.'), { team: 'GS', age: 33 }]]);
    const out = whoPool().map(p => [p.name, p.team, p.ppg, !!p.career]); [SAV.currentData, ALL_TIME.players, LEAGUE, leagueByName] = old; return out; })()`));
  assert.deepEqual(names, [['Healthy Man', 'TOR', 20, false], ['Hurt Star', 'TOR', 20.7, true], ['Out All Year', 'GS', 19, true]]);
});

test('the trend compares the latest games with the ones before them, using totals', () => {
  const g = (i, pts, fga, fta = 0) => ({ id: String(i), date: `2026-11-${String(30 - i).padStart(2, '0')}`, played: true, pts, fga, fgm: pts / 2, tha: 0, thm: 0, ftm: 0, fta, mins: 30, reb: 5, ast: 2, stl: 1, blk: 0, opponent: 'BOS' });
  ctx.trendRows = [...Array.from({ length: 5 }, (_, i) => g(i, 20, 12)), { played: false, date: '2026-11-25' }, ...Array.from({ length: 10 }, (_, i) => g(i + 6, 12, 12))];
  const up = plain(run("trendRead(trendRows, 'ts', 5)")); assert.equal(up.word, 'Trending up'); assert.equal(up.games, 10); assert.equal(up.before, 50); assert.ok(Math.abs(up.now - 83.333) < .01);
  assert.equal(run("trendRead(trendRows, 'reb', 5).word"), 'Holding steady');
  assert.equal(run("trendRead(trendRows.slice(0, 9), 'ts', 5).word"), ''); // only 3 games before: too few to call
  const line = plain(run("trendLine(trendRows, 'ts', 5)")); assert.equal(line.length, 11); assert.equal(line[0].value, 50); assert.equal(line.at(-1).value, up.now); assert.equal(line.at(-1).to, '2026-11-30');
  assert.deepEqual(plain(run('trendScale([42.6, 77, 58.2])')), { min: 40, max: 80, ticks: [40, 50, 60, 70, 80] });
});

test('every "Make a graphic" button opens a graphic that exists', () => {
  const files = ['app.js', 'box.js', 'game.js', 'player.js', 'form.js', 'savant.js', 'trade.js', 'tools.js', 'team.js', 'play.js', 'graphics.js', 'versus.js', 'board.js'], used = new Set();
  for (const f of files) for (const m of read(f).matchAll(/(?:makeButton\('|data-make="|make:\['|make = \['|\[\[?')([a-z]+)'?(?:"|'|\)|,)/g)) if (!/^\[/.test(m[0]) || f === 'graphics.js' && /^\[\[?'[a-z]+',$/.test(m[0]) && read(f).includes(`['${m[1]}', {`)) used.add(m[1]);
  vm.runInContext(read('cards.js') + read('graphics.js'), ctx);
  const made = new Set(plain(run('Object.keys(GRAPHICS)')));
  assert.ok(used.size > 20); assert.deepEqual([...used].filter(k => !made.has(k)), []); assert.deepEqual([...made].filter(k => !used.has(k)), []);
});

test('graphics: long names split at the first space, and shot totals add up', () => {
  assert.deepEqual(plain(run("nameLines('Shai Gilgeous-Alexander')")), ['Shai', 'Gilgeous-Alexander']); assert.deepEqual(plain(run("nameLines('Nene')")), ['Nene']);
  assert.equal(run("shade('#ce1141', .5)"), '#670921');
  assert.deepEqual(plain(run("shotCells([{x:25,y:1,made:true},{x:25,y:2,made:false},{x:25,y:15,made:true},{x:2,y:3,made:true,three:true}])")), [['1-2', 'at the rim'], ['1-1', 'other twos'], ['1-1', 'threes']]);
  assert.equal(run("fileName('Luka Dončić-Last 5')"), 'tipofftalk-luka-doncic-last-5.png');
});

test('highlight graphics leave out bad numbers, and nothing mentions a February age cutoff', () => {
  const cells = p => plain(run(`nightCells(${JSON.stringify(p)})`)).map(c => c.join(' '));
  assert.deepEqual(cells({ fg: '13-23', three: '0-4', ft: '15-16', stl: '1', blk: '1', min: '40' }), ['13-23 field goals', '15-16 free throws', '40 minutes']);
  assert.deepEqual(cells({ fg: '14-22', three: '4-8', ft: '8-9', stl: '0', blk: '0', min: '36' }), ['14-22 field goals', '4-8 threes', '8-9 free throws', '36 minutes']);
  assert.deepEqual(cells({ fg: '6-21', three: '1-9', ft: '0-0', stl: '3', blk: '1', min: '38' }), ['3 steals', '1 block', '38 minutes']);
  assert.deepEqual(cells({ fg: '5-20', three: '0-0', ft: '1-4', stl: '0', blk: '0', min: '30' }), ['30 minutes']);
  assert.deepEqual(plain(run("nightTop({ pts: '28', reb: '9', ast: '0' })")), [['28', 'points'], ['9', 'rebounds']]);
  assert.deepEqual(plain(run("seasonCells({ ts: 62.1, fgPct: 49.3, threePct: 29.9, spg: 2.1, bpg: 1, ftPct: 87.7 })")), [['62.1%', 'true shooting'], ['49.3%', 'field goals'], ['2.1', 'steals']]);
  assert.deepEqual(plain(run("shotCells([{x:25,y:1,made:true},{x:2,y:3,made:false,three:true}], true)")), [['1-1', 'at the rim']]);
  for (const f of ['player.js', 'graphics.js', 'savant.js', 'alltime.js', 'app.js', 'tools.js', 'cards.js']) assert.doesNotMatch(read(f), /Feb(ruary)? 1\b|Feb\. 1\b/, f);
});

/* Added after the ten-critic review */
for (const text of ['Luka is not averaging 30 points', "Luka doesn't average 30 points", 'Luka has never scored 50', 'Luka scored 40 points last night', 'Luka has 36 points', 'Luka is averaging nearly 36 points', 'Luka leads the guards in scoring', 'Luka averaged 33 points in december'])
  test('claim it should not guess at: ' + text, () => assert.ok(claim(text).problem, JSON.stringify(claim(text))));
test('one big game is enough, at most means at most, and low guesses say it is more', () => {
  assert.equal(claim('Luka has a 45 point game').truth, true); assert.equal(claim('Luka had a 50-point game').truth, false);
  assert.equal(claim('Luka averages at most 40 points').truth, true); assert.equal(claim('Luka averages at most 30 points').truth, false);
  assert.equal(claim('Luka averages 30 points').more, true); assert.ok(!claim('Luka averages 40 points').more);
});
test('search finds legends, nicknames and small typos, exact names first', () => {
  ctx.men = [P("Ja'Kobe Walter", 9), P('Kobe Brown', 4), P('Kobe Bryant', 25), P('Ace Bailey', 14.7), P('Justin Edwards', 8), P('Anthony Edwards', 28, { gp: 30 }), P('Shai Gilgeous-Alexander', 30.9)];
  const names = q => plain(run(`findPeople(${JSON.stringify(q)}, men).map(p=>p.name)`));
  assert.deepEqual(names('kobe'), ['Kobe Bryant', 'Kobe Brown', "Ja'Kobe Walter"]); assert.deepEqual(names('ace baily'), ['Ace Bailey']);
  assert.equal(names('sga')[0], 'Shai Gilgeous-Alexander'); assert.equal(names('edwards')[0], 'Anthony Edwards'); assert.deepEqual(names('zzz'), []);
});
test('an address with code in it never becomes a player', () => {
  assert.deepEqual(plain(run(`(()=>{openSavant('"><img src=x onerror=alert(1)>','');const m=SAV.mode;SAV.player='"><b';const h=savHash('compare');SAV.player='';return [m,h.includes('<')||h.includes('"')]})()`)), ['explore', false]);
});
test('a short season is not a career best', () => {
  ctx.years = [{ year: 2020, avgPoints: 20, gamesPlayed: 70 }, { year: 2021, avgPoints: 31, gamesPlayed: 4 }];
  assert.equal(run("careerBest(years,'avgPoints').year"), 2020); assert.equal(run("careerBest([years[1]],'avgPoints').year"), 2021);
});
test('two teams in the same colour get different ones on a chart', () => { for (const [a, h] of [['WSH', 'TOR'], ['BKN', 'BKN'], ['TOR', 'CHI']]) { const [x, y] = plain(run(`chartInks('${a}','${h}')`)); assert.notEqual(x, y, a + h); } });
test('damaged saves count as empty, and the night runs to 4 in the morning Eastern', () => {
  const was = ctx.localStorage.getItem;
  for (const bad of ['{"a":1}', '{oops', 'null']) { ctx.localStorage.getItem = () => bad; assert.deepEqual(plain(run("load('x',[])")), []); }
  ctx.localStorage.getItem = was;
  assert.equal(run("gameDay(new Date('2026-12-29T05:30:00Z'))"), '2026-12-28'); assert.equal(run("gameDay(new Date('2026-12-29T09:30:00Z'))"), '2026-12-29');
});
test('betting stories stay out and postponed games are not results', () => {
  const own = vm.createContext({}), run = code => vm.runInContext(code, own), app = read('app.js'), line = start => app.split('\n').find(l => l.startsWith(start));
  vm.runInContext([line('const unsafeStory'), line('const calledOff'), line('const phase')].join('\n').replace(/const (unsafeStory|calledOff|phase)\b/g, 'var $1'), Object.assign(own, { RegExp }));
  for (const h of ['Hornets stun Heat as 17.5-point dogs', 'Lakers are 6.5-point favorites', 'How the point spread moved']) assert.equal(run(`unsafeStory({headline:${JSON.stringify(h)}})`), true, h);
  for (const h of ['Curry scores on a 3-point shot', 'Nets erase a 20-point deficit', 'Underdog story in Utah']) assert.equal(run(`unsafeStory({headline:${JSON.stringify(h)}})`), false, h);
  assert.equal(run("phase({status:{type:{state:'post',description:'Postponed'}}})"), 'pre'); assert.equal(run("phase({status:{type:{state:'post',description:'Final'}}})"), 'post');
});

/* The words on top of the numbers: nothing may say more than the numbers do. */
test('compare names both players and never picks a winner', () => {
  const html = run(`(()=>{const old=[SAV.data,SAV.player,SAV.opponent,SAV.year];SAV.year=2027;SAV.data=[{...players[0],id:'a1',position:'G',fga:500,fta:200,threeA:200},{...players[3],id:'a2',position:'G',fga:500,fta:200,threeA:200}];SAV.player='a1';SAV.opponent='a2';const h=savCompare();[SAV.data,SAV.player,SAV.opponent,SAV.year]=old;return h})()`);
  assert.match(html, /<h1[^>]*>Luka<br>vs Brunson<\/h1>/); assert.doesNotMatch(html, /\bleads?\b|\bwon\b|dead even/i);
  assert.match(html, /class="more"><i[^>]*><\/i><b>36\.4/); assert.match(read('extra.css'), /\.face-off \.more b::after/);
});
test("league leaders use the NBA's own minimums, scaled to games played", () => {
  const need = (games, key, share = 1) => { ctx.state.standings = { LAL: { wins: String(games), losses: '0' } }; return run(`minimumFor({ team: 'LAL' , gp: 0 }, '${key}', { share: ${share} }).need`); };
  // Rows copied from the chart on nba.com/stats/help/statminimums: team games, games, field goals, free throws, threes
  for (const [g, ...row] of [[1, 1, 4, 2, 1], [10, 7, 37, 16, 10], [30, 21, 110, 46, 30], [32, 23, 118, 49, 32], [41, 29, 150, 63, 41], [82, 58, 300, 125, 82]]) assert.deepEqual(['ppg', 'fgPct', 'ftPct', 'threePct'].map(k => need(g, k)), row, `${g} games`);
  assert.equal(need(32, 'ppg', .5), 12); assert.equal(run("teamGames('LAL', 2026)"), 82);
  ctx.state.standings = { LAL: { wins: '20', losses: '12' } };
  ctx.shooters = [{ name: 'Moritz Wagner', team: 'LAL', gp: 25, threePct: 52.3, threeM: 23 }, { name: 'Tidjane Salaun', team: 'LAL', gp: 30, threePct: 47.3, threeM: 70 }, { name: 'Bub Carrington', team: 'LAL', gp: 30, threePct: 46.7, threeM: 80 }];
  const says = t => plain(run(`(() => { const c = readClaim('${t}', shooters, {}), v = checkClaim(c, { pool: leagueLeaders(c.stat.key, { list: shooters }) }); return { word: claimWord(v), ...v }; })()`));
  const mo = says('Moritz Wagner leads the league in three point percentage'); assert.equal(mo.truth, false); assert.equal(mo.word, 'Not yet'); assert.equal(mo.value, '23'); assert.match(mo.detail, /needs 32 by now.*Tidjane Salaun leads at 47\.3%/);
  assert.equal(says('Tidjane Salaun leads the league in three point percentage').word, 'True'); assert.equal(says('Bub Carrington is 2nd in three point percentage').word, 'True');
  delete ctx.state.standings;
});
test('a shooting trend needs enough shots, not just enough games', () => {
  const g = (i, thm, tha) => ({ date: `2026-11-${String(30 - i).padStart(2, '0')}`, played: true, pts: 2, fga: 3, fgm: 1, tha, thm, ftm: 0, fta: 0, mins: 20 });
  ctx.big = Array.from({ length: 30 }, (_, i) => g(i, i === 0 ? 1 : 0, i === 0 || i === 20 ? 1 : 0)).map((r, i) => ({ ...r, date: `2026-${i < 15 ? 12 : 11}-${String(28 - i % 15).padStart(2, '0')}` }));
  for (const n of [5, 10, 15]) { const r = plain(run(`trendRead(big, 'three', ${n})`)); assert.equal(r.word, '', n); assert.match(r.few, new RegExp(`^Not enough threes to call it a trend\\. He took 1 in his last ${n} games and 1 in the ${30 - n} before\\.$`)); }
  ctx.gunner = ctx.big.map((r, i) => ({ ...r, tha: 6, thm: i < 5 ? 4 : 2 })); assert.equal(run("trendRead(gunner, 'three', 5).word"), 'Trending up');
  assert.match(run("trendRead(gunner, 'fg', 5).few"), /^Not enough shots .* He took 15 in his last 5 games\.$/);
});
test('nobody is ahead of 100% of a group he is in, and rookies need half the games', () => {
  const out = plain(run(`(() => { const old = [SAV.data, SAV.year, SAV.currentData, LEAGUE, state.standings]; SAV.year = 2027;
    const men = Array.from({ length: 300 }, (_, i) => ({ id: 'm' + i, name: 'Man ' + i, position: 'G', team: 'LAL', gp: i === 0 ? 9 : i === 1 ? 10 : 30, mpg: 30, ppg: 40 - i / 10 }));
    SAV.data = SAV.currentData = men; state.standings = { LAL: { wins: 20, losses: 8 } }; LEAGUE = { teams: { LAL: { players: men.slice(0, 6).map(p => ({ name: p.name, yos: 0 })) } } };
    const r = { top: savPercent(men[1], { key: 'ppg' }).pct, rookies: rookieRows('ppg').map(p => p.id), short: rookiesShort('ppg'), all: (SAV.sort = 'ppg', savFiltered()[0].id) };
    [SAV.data, SAV.year, SAV.currentData, LEAGUE, state.standings] = old; return r; })()`));
  assert.equal(out.top, 99); assert.deepEqual(out.rookies, ['m1', 'm2', 'm3', 'm4', 'm5']); assert.match(out.short, /Man 0 \(9 of 10 games\)/); assert.equal(out.all, 'm2');
});

/* More ways fans say it. The answer has to be right, or admit it can't tell. */
const fan = (t, pool = 'players') => plain(run(`(()=>{const c=readClaim(${JSON.stringify(t)},players,CLAIM_NICKS);if(c.problem)return c;const v=checkClaim(c,{rows,pool:${pool}});return v.problem?v:[claimWord(v),v.value]})()`));
test('stat check reads lines, comparisons, totals, highs, streaks and triple doubles', () => {
  ctx.players[0] = { ...ctx.players[0], pts: 837, threeM: 90, threeA: 250, tpg: 3.9 }; ctx.players[1] = { ...ctx.players[1], pts: 900, threeA: 200 };
  const wide = [['2026-12-28', 31, 11, 12], ['2026-12-27', 12, 10, 4]]; ctx.rows10 = wide.map(([date, pts, reb, ast]) => game(date, pts, { reb, ast }));
  for (const [t, want] of [
    ['Luka averages 36 points and 8 assists', ['True', '36.4 / 7.8']], ['Luka is averaging 36/7/9', ['Nope', '36.4 / 6.7 / 7.8']], ['Luka is averaging a triple double', ['Nope', '36.4 / 6.7 / 7.8']],
    ['Luka averages more points than Shai', ['True', '36.4']], ['Shai averages more points than Luka', ['Nope', '30.9']], ['Luka averages fewer points than SGA', ['Nope', '36.4']], ['nobody averages more points than Luka', ['True', '#1']], ['Luka scores more points than anyone', ['True', '#1']],
    ['Luka has scored 800 points this season', ["It's more", '837']], ['Luka has made 90 threes', ['True', '90']], ['Luka averages 4 threes a game', ['True', '3.9']],
    ['Luka has a season high of 45 points', ['True', '45']], ['Luka scored 40 in 2 straight games', ['True', '2']], ['Luka scored 40 in 3 straight games', ['Nope', '2']], ['Luka has scored 9 in every game', ['True', '8 of 8']],
    ['Luka scored 42 in his last game', ['True', '42']], ['Shai is third in the league in scoring', ['True', '#3']], ['Luka is the third leading scorer in the league', ['Nope', '#1']], ['Luka is putting up 36 a night', ['True', '36.4']],
  ]) assert.deepEqual(fan(t), want, t);
  assert.deepEqual(plain(run("rows10.map(tensIn)")), [3, 2]);
});
test('stat check says so when it cannot tell', () => {
  for (const [t, why] of [
    ['Luka has more points than Shai', /Per game or in total/], ['Luka is the only player averaging 35 points', /only one/], ['Shai was the first player in the league to 900 points', /firsts/], ['Luka averages 40 points against the Celtics', /split it/], ['Luka has missed 10 threes in a game', /misses/],
    ['Luka is washed', /opinion/], ['Luka is better than Shai', /opinion/], ['The Lakers average 120 points', /not teams/], ['Luka averages 36 and 8', /what each number/], ['Luka shoots 45%', /Which shots/], ['Luka had 40 points last night', /no game/], ['Michael Jordan averaged 37 points in 1987', /this regular season/],
  ]) assert.match(fan(t).problem || '', why, t);
  ctx.crowd = [...ctx.players, P('DeAndre Jordan', 3.2), P('Michael Porter Jr.', 18), P('Jordan Poole', 15)];
  assert.match(run("readClaim('Michael Jordan averages 3 points', crowd, CLAIM_NICKS).problem"), /couldn't find|Which one/); assert.match(run("readClaim('Jordan averages 3 points', crowd, CLAIM_NICKS).problem"), /DeAndre Jordan, Jordan Poole/);
});

/* Games per team checked against each player's Basketball-Reference page. */
const espnRow = (year, teamId, teamSlug, gp) => ({ season: { year }, teamId, teamSlug, stats: [String(gp), '20'] }), espnCareer = rows => ({ categories: [{ name: 'averages', names: ['gamesPlayed', 'avgPoints'], statistics: rows.map(r => espnRow(...r)) }] });
const teamIn = (rows, year) => { ctx.d = espnCareer(rows); return run(`seasonTeam({ seasons: careerSeasons(d, '1/1/1990') }, ${year})`); };
test('every season shows the team he played for that season', () => {
  assert.equal(teamIn([[2020, '6', 'dallas-mavericks', 61], [2027, '13', 'los-angeles-lakers', 25]], 2020), 'DAL');
  assert.equal(teamIn([[2005, '5', 'cleveland-cavaliers', 80], [2027, '20', 'philadelphia-76ers', 24]], 2005), 'CLE');
  const kd = [[2008, '25', 'seattle-supersonics', 80], [2009, '25', 'oklahoma-city-thunder', 74], [2027, '10', 'houston-rockets', 31]];
  assert.equal(teamIn(kd, 2009), 'OKC'); assert.equal(teamIn(kd, 2008), 'OKC'); assert.equal(teamIn(kd, 2015), '');
  assert.equal(run(`eraLook('OKC', 2008).name`), 'Seattle SuperSonics'); assert.equal(run(`eraLook('OKC', 2009).name`), 'Oklahoma City Thunder');
});
test('a traded player gets the team he played most games for', () => {
  for (const [who, want, year, ...rows] of [['Harden', 'BKN', 2021, ['10', 'houston-rockets', 8], ['17', 'brooklyn-nets', 36]], ['Anthony', 'DEN', 2011, ['7', 'denver-nuggets', 50], ['18', 'new-york-knicks', 27]], ['Kidd', 'BKN', 2008, ['17', 'new-jersey-nets', 51], ['6', 'dallas-mavericks', 29]], ['Rasheed Wallace', 'POR', 2004, ['22', 'portland-trail-blazers', 45], ['1', 'atlanta-hawks', 1], ['8', 'detroit-pistons', 22]], ['Gasol', 'MEM', 2008, ['29', 'memphis-grizzlies', 39], ['13', 'los-angeles-lakers', 27]], ['Durant', 'BKN', 2023, ['17', 'brooklyn-nets', 39], ['21', 'phoenix-suns', 8]]])
    assert.equal(teamIn([...rows.map(r => [year, ...r]), [year, undefined, 'Totals', 99]], year), want, who);
  assert.equal(teamIn([[2020, undefined, 'Totals', 60]], 2020), '', 'a combined row alone names no team');
});
test('teams have the name and colours of the year, and no logo from another era', () => {
  for (const [team, year, name] of [['BKN', 2012, 'New Jersey Nets'], ['BKN', 2013, 'Brooklyn Nets'], ['MEM', 2001, 'Vancouver Grizzlies'], ['CHA', 2014, 'Charlotte Bobcats'], ['CHA', 1995, 'Charlotte Hornets'], ['WSH', 1997, 'Washington Bullets'], ['LAC', 1976, 'Buffalo Braves'], ['LAC', 1984, 'San Diego Clippers'], ['SAC', 1985, 'Kansas City Kings'], ['NO', 2005, 'New Orleans Hornets'], ['NO', 2007, 'New Orleans/Oklahoma City Hornets'], ['UTAH', 1979, 'New Orleans Jazz'], ['CHA', 2004, ''], ['NO', 1999, ''], ['', 2020, '']]) assert.equal(run(`eraLook('${team}', ${year}).name`), name, `${team} ${year}`);
  const sea = plain(run(`eraLook('OKC', 2008)`)); assert.equal(sea.nick, 'Sonics'); assert.equal(sea.logo, ''); assert.notEqual(run(`TEAM_COLORS['${sea.colors}'][0]`), run('TEAM_COLORS.OKC[0]'));
  assert.equal(run(`teamStyle(eraLook('', 2020).colors)`), '--team:#000000;--trim:#ffffff;--ink:#ffffff');
  for (const code of run('teams.map(t => t[0])')) { const l = plain(run(`eraLook('${code}', 2027)`)); assert.equal(l.colors, code); assert.equal(l.name, run(`teamData('${code}')[1]`)); assert.ok(l.logo, code); }
});
test('old colours can be read: words on the panel, and the colour on black', () => {
  const lum = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)).reduce((n, v, i) => n + v * [.2126, .7152, .0722][i], 0), ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
  for (const [k, [base, trim, ink]] of Object.entries(plain(run('TEAM_COLORS'))).filter(([k]) => /\d/.test(k))) { assert.ok(ratio(base, '#ffffff') >= 4.5, k + ' white'); assert.ok(ratio(base, trim) >= 3.5, k + ' trim'); assert.ok(ratio('#000000', ink) >= 4.5, k + ' ink'); }
});
test('the team he is known for, for careers and legends', () => {
  ctx.raw = JSON.parse(read('data/alltime.json')); const old = run('ALL_TIME.raw'); run('ALL_TIME.raw = raw');
  const known = name => { ctx.id = ctx.raw.players.find(p => p.name === name).id; return plain(run('careerTeam({ id, all: true })')); };
  assert.equal(known('LeBron James').team, 'CLE'); assert.equal(known('Michael Jordan').team, 'CHI'); assert.equal(known('Gary Payton').nick, 'Sonics'); assert.equal(known('Allen Iverson').team, 'PHI');
  for (const r of ctx.raw.players) { ctx.id = r.id; assert.ok(run('careerTeam({ id, all: true })').team, r.name); }
  ctx.old = old; run('ALL_TIME.raw = old');
  assert.equal(run(`legendTeam('wkareemabduljabbar', 1975)`), 'MIL'); assert.equal(run(`legendTeam('wkareemabduljabbar', 1976)`), 'LAL'); assert.equal(run(`legendTeam('wjuliuserving', 1975)`), ''); assert.equal(run(`legendTeam('nobody', 1975)`), '');
});
test('old photos: only the right jersey, and only for teams with the same name', () => {
  assert.equal(run(`seasonPhoto(2544, 'CLE', 2005)`), '/api/headshot?id=2544&team=CLE&year=2005');
  for (const no of [`201142, 'OKC', 2008`, `893, 'WSH', 2002`, `467, 'BKN', 2005`, `0, 'DAL', 2020`, `1629029, '', 2020`]) assert.equal(run(`seasonPhoto(${no})`), '', no);
  assert.equal(run(`seasonPhoto(893, 'CHI', 1996)`), '/api/headshot?id=893');
});

/* The Board and "why it matters": counted lines only. */
const night = (id, pts, more = {}) => ({ id: String(id), played: true, pts, reb: 4, ast: 4, stl: 0, blk: 0, thm: 0, ...more });
test('live streaks skip games he sat out and stop at the first miss', () => {
  ctx.rows = [night(9, 31), { id: '8', played: false, pts: NaN }, night(7, 30), night(6, 44), night(5, 29), night(4, 35)];
  const r = plain(run('bestRunOf(rows)')); assert.equal(r.n, 3); assert.equal(r.label, '30-point games');
  ctx.rows = [night(9, 19), night(8, 40)]; assert.equal(run('bestRunOf(rows)'), null);
});
test('chases add this season to the file once, and never when the file has moved on', () => {
  const t = pts => [900, 1, 1, 1, 0, 1, 1, 1, 0, 0, 0, 0, 0, pts], raw = through => ({ through, players: [{ id: 'old', name: 'Old Man', first: 1990, last: 2005, t: t(20050) }, { id: 'now', name: 'New Man', first: 2015, last: 2027, t: t(19500) }] });
  ctx.raw = raw('2025-26'); ctx.now = [{ id: 'now', name: 'New Man', gp: 20, pts: 500, ppg: 25, ast: 0, reb: 0, threeM: 0 }];
  const c = plain(run('chaseRows(raw, now)')); assert.equal(c.length, 1); assert.equal(c[0].total, 20000); assert.equal(c[0].past, 'Old Man'); assert.equal(c[0].need, 51); assert.equal(c[0].games, 3);
  ctx.raw = raw('2026-27'); assert.deepEqual(plain(run('chaseRows(raw, now)')), []);
});
test('why it matters says nothing when nothing stands out, and never calls a tie a high', () => {
  ctx.rows = [night('x', 22), ...Array.from({ length: 10 }, (_, i) => night(i, 20))]; assert.equal(run("whyItMatters(rows, 'x')"), '');
  ctx.rows[0].pts = 28; assert.equal(run("whyItMatters(rows, 'x')"), 'His season high');
  ctx.rows[3].pts = 28; assert.equal(run("whyItMatters(rows, 'x')"), '');
  ctx.rows = [night('x', 41), night(1, 30), night(2, 45), night(3, 12)]; assert.equal(run("whyItMatters(rows, 'x')"), 'His 2nd 40-point game this season');
  assert.equal(run("whyItMatters(rows, 'nope')"), '');
});
