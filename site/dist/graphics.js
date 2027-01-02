/* "Make a graphic": one button, one preview, everywhere on the site.
   makeButton('form', { id, pick: 'last5' }) puts a button on a page. GRAPHICS.form says what that graphic shows. */
const miss = text => Object.assign(new Error(text), { friendly: true });
const NOW_YEAR = SEASON, ESPN_LINE = 'Stats: ESPN  ·  @tipofftalk';
const makeButton = (kind, args = {}, label = 'Make a graphic') => `<button class="make" data-make="${esc(kind)}" data-args="${esc(JSON.stringify(args))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 20h16"/></svg>${esc(label)}</button>`;
const shareButton = () => '<button data-share>Share</button>';
const signedPlace = (me, them) => `${me.home ? 'vs' : 'at'} ${teamShort(them.code)}`;

/* Data each graphic needs. Loads it when the page hasn't already. */
function cardPlayer({ id, y }) {
  const p = (y === undefined || y === SAV.year ? savPlayer(id) : null) || (y === undefined || y === NOW_YEAR ? SAV.currentData.find(x => x.id === id) : null);
  if (!p) throw miss("His stats aren't loaded yet. Give it a second and try again."); return p;
}
async function cardLog(p, year = NOW_YEAR) {
  const key = `${year}-${p.id}`; if (SAV.logs[key]?.state === 'ready') return SAV.logs[key].rows;
  try { const rows = await fetchLog(p.id, year, p.team); SAV.logs[key] = { state: 'ready', rows }; return rows; } catch { throw miss("ESPN's game log for him isn't answering. Try again in a minute."); }
}
const gameCache = {};
async function cardGame(id) {
  if (state.game.id === id && state.game.data) return state.game.data;
  if (!gameCache[id]) { try { gameCache[id] = await fetchJSON(`${api}/summary?event=${encodeURIComponent(id)}`, FEED_OK.game); } catch { throw miss("ESPN's page for that game isn't answering. Try again in a minute."); } }
  return gameCache[id];
}
function gameParts(id, data) {
  const comp = data.header?.competitions?.[0], g = { id, date: comp?.date, timeValid: data.header?.timeValid, competitions: [comp] }, s = sides(g);
  if (s.length < 2) throw miss("That game isn't available."); return { comp, g, s, now: phase(g), box: boxRows(data) };
}
const cardTeam = code => { if (!LEAGUE?.teams[code]) throw miss("Salaries and picks aren't loaded yet. Give it a second and try again."); return LEAGUE.teams[code]; };
const needRows = (rows, text) => { if (!rows?.length) throw miss(text); return rows; };

/* The other graphics you can jump to from the preview. */
const playerSet = ({ id, y }) => (y === 'all' ? [['season', { id, y }, 'Career'], ['career', { id, y }, 'By season']] : [['form', { id, y }, 'Recent games'], ['season', { id, y }, 'Season'], ['bars', { id, y }, 'Percentiles'], ['trend', { id, y }, 'Trend'], ['shots', { id, y }, 'Shots'], ['career', { id, y }, 'Career'], ...(y === undefined || y === NOW_YEAR ? [['contract', { id, y }, 'Contract']] : [])]);
const gameSet = (id, now) => [['game', { id }, now === 'pre' ? 'Matchup' : 'Score'], ...(now === 'pre' ? [] : [['flow', { id }, 'How it was won'], ['receipt', { id }, 'Player'], ['gameshots', { id }, 'His shots']])];
const teamSet = code => [['lastfive', { code }, 'Last five'], ['hurt', { code }, "Who's out"], ['payroll', { code }, 'Salaries']];

const CARD_BARS = [['ppg', 'Scoring'], ['ts', 'Shooting'], ['threePct', 'Threes'], ['ast36', 'Passing'], ['reb36', 'Rebounds'], ['stl36', 'Steals'], ['blk36', 'Blocks']];
/* Every slide of the trade on screen. A deal that breaks a rule, or gives a team nothing, only gets fixed, not posted. */
async function tradeSlides() {
  const r = runTrade(); if (!r || r.verdict === 'empty') throw miss('Finish the trade first.');
  const bare = TR.teams.find(c => { const t = r.teams[c]; return !t.ins.length && !t.picksIn.length && !t.swapsIn.length; });
  if (bare) throw miss(`The ${teamNick(bare)} get nothing. Give them something first.`);
  await loadTradeRanks(); const yes = r.verdict === 'fails' || r.summer ? {} : whyYes(r, LEAGUE, tradeStoryStats()), told = TR.teams.filter(c => yes[c]?.length);
  const star = c => [...r.teams[c].ins].sort((a, b) => (statsOf(b.name)?.ppg || 0) - (statsOf(a.name)?.ppg || 0) || b.salary - a.salary)[0];
  return { r, yes, star, set: r.verdict === 'fails' || r.summer ? null : [['trade', {}, 'The trade'], ...told.map(c => ['why', { code: c }, `Why the ${teamNick(c)} do it`]), ['who', {}, 'Who says no?']] };
}
/* The simple look: one row, points first, then the two numbers that stand out most, with one shooting number at the most,
   and only if he doesn't already have two standout numbers. Only what he's good at. */
const BEST_COUNTS = [['reb', 8, 'rebounds'], ['ast', 6, 'assists'], ['stl', 1.8, 'steals'], ['blk', 1.6, 'blocks']], BEST_SHOTS = [['three', 37, 'from three', s => s.tha >= 3], ['fg', 50, 'field goals', s => s.fga >= 6], ['ts', 60, 'true shooting', s => s.fga >= 6]];
function bestThree(s, digits = 1) {
  const count = BEST_COUNTS.filter(([k, good]) => Number.isFinite(s[k]) && (k === 'reb' || k === 'ast' || s[k] >= good)).map(([k, good, l], i) => ({ i, up: s[k] / good, cell: [s[k].toFixed(digits), digits || s[k] !== 1 ? l : l.slice(0, -1)] })).sort((a, b) => b.up - a.up);
  const shot = BEST_SHOTS.filter(([k, good, , enough]) => Number.isFinite(s[k]) && s[k] >= good && enough(s)).map(([k, good, l]) => ({ i: 9, up: s[k] / good, cell: [Math.round(s[k]) + '%', l] })).sort((a, b) => b.up - a.up)[0];
  return [[s.pts.toFixed(digits), digits || s.pts !== 1 ? 'points' : 'point'], ...(shot && !(count[1]?.up >= 1) ? [count[0], shot] : count.slice(0, 2)).filter(Boolean).sort((a, b) => a.i - b.i).map(c => c.cell)];
}
/* The same for one night: his points, then the two lines that jump out. */
function bestNight(p) {
  const n = v => Number(v) || 0, [made, tries] = String(p.three || '').split('-').map(Number), word = (v, l) => (n(v) === 1 ? l.slice(0, -1) : l);
  const all = [['reb', 10, 'rebounds'], ['ast', 8, 'assists'], ['stl', 3, 'steals', 3], ['blk', 3, 'blocks', 3]].filter(([k, , , low = 1]) => n(p[k]) >= low).map(([k, good, l], i) => ({ i, up: n(p[k]) / good, cell: [p[k], word(p[k], l)] }));
  if (made >= 4 && made / tries >= .35) all.push({ i: 9, up: made / 5, cell: [made, 'threes'] });
  else if (shotGood(p.fg, 5, .5)) all.push({ i: 9, up: .8, cell: [p.fg, 'field goals'] });
  const strong = all.filter(c => c.up >= .4), show = strong.length ? strong : all.sort((a, b) => b.up - a.up).slice(0, 1); // "1 assist" never goes on a big night
  return [[p.pts, word(p.pts, 'points')], ...show.sort((a, b) => b.up - a.up).slice(0, 2).sort((a, b) => a.i - b.i).map(c => c.cell)];
}
/* Whose night to lead with: points first, with something for the rest of his line and for winning. */
const leadNight = (p, s) => Number(p.pts) + Number(p.reb) * .4 + Number(p.ast) * .6 + (s.find(x => x.code === p.team)?.won ? 5 : 0);
const LOOKS = [['simple', 'Simple'], ['full', 'All his stats']], lookOf = a => (a.look === 'full' ? 'full' : 'simple');
/* The simple look keeps the plain line on top, since the big number is right under it. The other headlines are still there to tap. */
const lookHead = (a, heads, plain) => pickHead(a, lookOf(a) === 'simple' ? [plain, ...heads] : heads, plain);
const GRAPHICS = {
  async form(a) {
    const { id, y, pick } = a, p = cardPlayer({ id, y }), rows = await cardLog(p, y), list = needRows(splitList(rows), 'He has no games this season yet.'), on = list.find(x => x[0] === pick) || list[0], s = sumGames(on[2]), all = sumGames(rows), games = on[2], simple = lookOf(a) === 'simple', plain = simple ? splitTitle(on).replace(/ \(\d+ games?\)$/, '') : splitTitle(on), h = a.plain ? { head: plain, heads: [plain] } : lookHead(a, HEADS.form(p, on, s), plain);
    const cell = (k, l, pct = true) => [savFmt(s[k], pct), l, Number.isFinite(all[k]) ? `Season ${savFmt(all[k], pct)}` : ''];
    // A cold month from three isn't a highlight. Show his blocks or steals there.
    const third = s.three >= 34 && s.tha >= 1.5 ? cell('three', 'from three') : s.blk > s.stl ? cell('blk', 'blocks', false) : cell('stl', 'steals', false);
    return { name: `${p.name}-${on[1]}`, set: playerSet({ id, y }), options: [['look', lookOf(a), LOOKS], ['pick', on[0], list.map(x => [x[0], x[1]])]], heads: h, paint: playerCard(p, { title: h.head, sub: h.head === plain ? '' : plain, rows: simple ? [bestThree(s)] : [[[savFmt(s.pts), 'points'], [savFmt(s.reb), 'rebounds'], [savFmt(s.ast), 'assists']], [cell('ts', 'true shooting'), cell('fg', 'field goals'), third]], note: `Per game, ${simple && !/^last/.test(on[0]) ? `${games.length} ${games.length === 1 ? 'game' : 'games'}, ` : ''}${windowDates({ from: games.at(-1).date, to: games[0].date })}. ${ESPN_LINE}` }) };
  },
  season(a) {
    const { id, y } = a, p = cardPlayer({ id, y }), second = seasonCells(p), plain = p.all ? `Career, ${p.span}` : `${y ? SAV.season : SAV.currentSeason} season`, h = lookHead(a, HEADS.season(p), plain), simple = lookOf(a) === 'simple';
    return { name: `${p.name}-${p.all ? 'career' : 'season'}`, set: playerSet({ id, y }), options: [['look', lookOf(a), LOOKS]], heads: h, paint: playerCard(p.all ? eraPlayer(p) : p, { title: h.head, sub: h.head === plain ? '' : plain, rows: simple ? [bestThree({ pts: p.ppg, reb: p.rpg, ast: p.apg, stl: p.spg, blk: p.bpg, three: p.threePct, fg: p.fgPct, ts: p.ts, tha: p.threeA / p.gp, fga: p.fga / p.gp })] : [[[savFmt(p.ppg), 'points'], [savFmt(p.rpg), 'rebounds'], [savFmt(p.apg), 'assists']], ...(second.length ? [second] : [])], note: `Per game, ${p.gp.toLocaleString('en-US')} ${p.gp === 1 ? 'game' : 'games'}. ${p.wiki ? 'Stats: Wikipedia (CC BY-SA)  ·  @tipofftalk' : ESPN_LINE}` }) };
  },
  bars(a) {
    const { id, y } = a;
    if ((y ?? NOW_YEAR) !== SAV.year) throw miss('Open his player page for this one.');
    const p = cardPlayer({ id, y }), bars = CARD_BARS.map(([key, name]) => ({ name, r: savPercent(p, SAV_METRICS.find(m => m.key === key)) })).filter(b => b.r).map(({ name, r }) => ({ name, pct: r.pct }));
    if (bars.length < 3) throw miss(p.all ? 'He needs 400 games to be ranked.' : "He hasn't played enough to be ranked yet.");
    const many = bars.length; bars.sort((x, y) => y.pct - x.pct); bars.length = Math.min(4, many);
    const plain = `Better than this much of ${SAV.peer === 'position' ? 'his position' : p.all ? 'the all-timers' : 'the league'}, ${p.all ? 'career' : SAV.season}`, h = pickHead(a, HEADS.bars(bars), plain);
    return { name: `${p.name}-percentiles`, set: playerSet({ id, y }), heads: h, paint: barsCard(p, { title: h.head, bars, note: `His best four of ${many}, ${p.all ? 'career' : SAV.season}. ${p.wiki ? 'Wikipedia (CC BY-SA)  ·  @tipofftalk' : ESPN_LINE}` }) };
  },
  async trend(a) {
    const { id, y, key = 'ts', n } = a, p = cardPlayer({ id, y }), rows = await cardLog(p, y), played = formRows(rows).length, windows = [5, 10, 15].filter(w => played >= w + 2), size = windows.includes(Number(n)) ? Number(n) : windows[0];
    if (!size) throw miss(`He needs at least 7 games to draw a trend. He has ${played}.`);
    const line = trendLine(rows, key, size); if (line.length < 3) throw miss('Not enough games with that stat to draw a trend.');
    const read = trendRead(rows, key, size); if (read.few) throw miss('Not enough shots yet to call it a trend.'); const h = pickHead(a, HEADS.trend(read, key), `Last ${size}`);
    return { name: `${p.name}-${TRENDS[key][0]}-trend`, heads: h, set: playerSet({ id, y }), options: [['key', key, Object.entries(TRENDS).map(([k, t]) => [k, t[0]])], ['n', String(size), windows.map(w => [String(w), `${w}-game average`])]], paint: trendCard(p, { head: h.head, line, read, season: sumGames(rows)[key], key, n: size, note: ESPN_LINE }) };
  },
  async shots(a) {
    const { id, y, n = 5 } = a, p = cardPlayer({ id, y }), rows = (await cardLog(p, y)).filter(r => r.played), store = (PLAYER.shots[id] ||= { games: {} }), count = Number(n), games = needRows(rows.slice(0, count), 'He has no games this season yet.'), todo = games.filter(r => !store.games[r.id]);
    for (let i = 0; i < todo.length; i += 6) await Promise.all(todo.slice(i, i + 6).map(async r => { try { store.games[r.id] = shotsIn(await fetchJSON(`${api}/summary?event=${r.id}`)).filter(s => s.player === id); } catch {} }));
    const got = games.filter(r => store.games[r.id]), shots = needRows(got.flatMap(r => store.games[r.id]), "ESPN doesn't have shot spots for these games."), windows = [[5, 'Last 5'], [10, 'Last 10'], [82, 'Season']].filter(([w]) => w === 82 || rows.length > w);
    const on = windows.find(w => w[0] === count) || windows.at(-1), plain = `Shot chart, ${count === 82 ? 'this season' : `last ${got.length} ${got.length === 1 ? 'game' : 'games'}`}`, h = pickHead(a, HEADS.shots(shots).map(t => `${t}, ${count === 82 ? 'this season' : `last ${got.length}`}`), plain);
    return { name: `${p.name}-shots-${on[1]}`, heads: h, set: playerSet({ id, y }), options: [['n', String(on[0]), windows.map(w => [String(w[0]), w[1]])]], paint: shotsCard({ team: p.team, name: p.name, sub: h.head, shots, cells: shotCells(shots, true), note: `Filled: made. X: missed.${got.length < games.length ? ` ${got.length} of ${games.length} games loaded.` : ''} ${ESPN_LINE}` }) };
  },
  async career(a) {
    const { id, y, key } = a, p = cardPlayer({ id, y }); if (!PLAYER.career[id]?.seasons?.length) { delete PLAYER.career[id]; await loadCareer(id); }
    const c = PLAYER.career[id], all = needRows(c?.seasons, "ESPN's career numbers for him aren't answering."), stat = CAREER_STATS.find(s => s[0] === key) || CAREER_STATS[0], list = needRows(all.filter(s => Number.isFinite(s[stat[0]])), 'Nobody counted that in his day.'), best = careerBest(list, stat[0]);
    if (all.length < 2) throw miss('This is his first season, so there is nothing to compare yet.');
    const plain = stat[1] + (/Pct/.test(stat[0]) ? '' : ' a game'), h = pickHead(a, HEADS.career(list, best, stat[0]), plain);
    return { name: `${p.name}-career-${stat[1]}`, heads: h, set: playerSet({ id, y }), options: [['key', stat[0], CAREER_STATS]], paint: seasonsCard(p.all ? eraPlayer(p) : p, { big: savFmt(best[stat[0]], /Pct/.test(stat[0])), words: [h.head === plain ? bestWord(best).toLowerCase() : plain, best.label], title: h.head, cols: list.map(s => ({ label: `'${String(s.year).slice(-2)}`, value: s[stat[0]], peak: s === best })), note: careerShort(list, best, stat[0]) + ESPN_LINE }) };
  },
  /* Our source stops after five seasons. When one is missing and can't be worked out for sure, there is no total. */
  contract(a) {
    const { id, y } = a, p = cardPlayer({ id, y }), { years, more } = contractSeasons(leaguePlayer(p.name) || {}), list = needRows(years.map((s, i) => [capYear() - 1 + i, s.salary, s.option]), "We don't have a contract for him.");
    const cells = list.map(([yr, v, o]) => [millions(v), `${yr}-${String(yr + 1).slice(-2)}`, o ? `${o} option` : '']), last = list.at(-1), h = pickHead(a, more ? [] : HEADS.contract(p, list), 'His contract');
    const total = `total${last[2] ? `, ${{ player: 'if he stays', team: 'if they keep him', mutual: 'if both say yes' }[last[2]]}` : ''}`;
    const top = more ? [[millions(list[0][1]), 'this season'], [millions(list[1][1]), 'next season']] : [[millions(list.reduce((n, r) => n + r[1], 0)), total], [list.length, 'years']];
    return { name: `${p.name}-contract`, set: playerSet({ id, y }), heads: h, paint: playerCard(p, { title: h.head, sub: more ? "Later seasons aren't listed yet" : '', rows: cells.length < 2 ? [cells] : more ? [top, cells.slice(2)] : cells.length > 5 ? [top, cells.slice(0, 3), cells.slice(3)] : [top, cells], note: 'Salaries: JJNBA (CC BY 4.0)  ·  @tipofftalk' }) };
  },
  compare(g) {
    const a = savPlayer(SAV.player), b = savPlayer(SAV.opponent), sub = p => (p.all ? p.span : `${p.gp} games`), plain = a.all ? 'Career head to head' : `${SAV.season} head to head`, h = pickHead(g, HEADS.two(a, b), plain);
    return { name: `${a.name}-vs-${b.name}`, heads: h, paint: versusCard({ ...a, sub: sub(a) }, { ...b, sub: sub(b) }, h.head, compareRows(a, b), `Per game. Stats: ESPN${a.wiki || b.wiki ? ' and Wikipedia (CC BY-SA)' : ''}  ·  @tipofftalk`), video: () => compareReel(a, b) };
  },
  age(g) {
    const a = savPlayer(SAV.player), b = savPlayer(SAV.opponent), at = p => PLAYER.career[p.id]?.seasons?.find(s => s.age === PLAYER.age), x = at(a), y = at(b);
    if (!x || !y) throw miss('Their careers are still loading. Try again in a second.');
    const plain = `Both in their age ${PLAYER.age} season`, h = pickHead(g, HEADS.two(a, b, ` at ${PLAYER.age}`), plain);
    return { name: `${a.name}-vs-${b.name}-age-${PLAYER.age}`, heads: h, paint: versusCard({ ...eraPlayer(a, x), sub: x.label }, { ...eraPlayer(b, y), sub: y.label }, h.head, ageRows(x, y), `Per game. ${ESPN_LINE}`), video: () => compareReel(eraPlayer(a, x), eraPlayer(b, y), ageRows(x, y), `Both at ${PLAYER.age}. ${ESPN_LINE}`, ` at ${PLAYER.age}`) };
  },
  /* Any two players, any year (versus.js), each dressed for the team he played for that season. */
  versus(g) {
    const now = versusNow(g.arg); if (!now.rows) throw miss('Pick two players first.');
    const dress = i => { const p = now.pair[i].all || now.pair[i].cur, s = now.lines[i], own = now.mode === 'career' ? null : s, d = eraPlayer(own ? now.pair[i].cur || p : p, own); return { ...d, name: now.pair[i].name, sub: own ? `${s.label}, age ${s.age}` : p.span || 'Career' }; };
    const [a, b] = [dress(0), dress(1)], ages = now.lines.map(l => l.age), plain = now.mode === 'career' ? 'Whole careers' : now.mode === 'age' && ages[0] === ages[1] ? `Both at ${ages[0]}` : `${now.names[0]} at ${ages[0]}, ${now.names[1]} at ${ages[1]}`;
    const wiki = now.pair.some(p => p.all?.wiki);
    const rows = now.rows.filter(r => r[0] !== 'Minutes' && [r[1], r[2]].some(v => /\d/.test(v))), from = wiki ? 'Stats: ESPN and Wikipedia (CC BY-SA)  ·  @tipofftalk' : ESPN_LINE;
    return { name: `${a.name}-vs-${b.name}`, heads: pickHead(g, [], plain), paint: versusCard(a, b, g.head || plain, rows, `Per game. ${from}`), video: () => compareReel(a, b, rows, `${plain}. ${from}`, plain.startsWith('Both') ? ` at ${ages[0]}` : '') };
  },
  top(g) {
    const col = SAV_COLUMNS.find(x => x[0] === SAV.sort), metric = SAV_METRICS.find(m => m.key === SAV.sort), name = { ppg: 'Points a game', rpg: 'Rebounds a game', apg: 'Assists a game', gp: 'Games played', mpg: 'Minutes a game' }[SAV.sort] || metric?.label || col[1];
    const who = [SAV.team !== 'all' ? SAV.team : '', SAV.pos !== 'all' ? SAV.pos : ''].filter(Boolean).join(' '), limits = [SAV.minPoints && `${SAV.minPoints}+ points a game`, SAV.minTS && `${SAV.minTS}%+ true shooting`, SAV.query && `search: ${SAV.query}`].filter(Boolean).join(', ');
    const rows = needRows(savFiltered().filter(p => Number.isFinite(p[SAV.sort])).slice(0, 10), 'Nobody fits those filters.').map((p, i) => ({ n: i + 1, code: p.team, name: p.name, p, value: SAV.sort === 'gp' ? p.gp : savFmt(p[SAV.sort], !!metric?.pct) }));
    const h = pickHead(g, HEADS.top(rows, SAV.sort, SAV.direction === 'desc'), name);
    return { name: `top-10-${name}`, heads: h, paint: listCard({ title: h.head, sub: `${h.head === name ? '' : name + ', '}${who || (SAV.year === 'all' ? 'All-time' : 'League')} ${SAV.direction === 'desc' ? 'leaders' : 'lowest'}${SAV.year === 'all' ? '' : ', ' + SAV.season}`, rows, note: `${SAV.year === 'all' ? 'Min. 400 games' : savLeaders() ? minimumShort(SAV.sort) : SAV.min === 'rotation' ? 'Min. 10 games, 15 minutes' : 'Min. 5 games, 5 minutes'}${limits ? ', ' + limits : ''}. ${SAV.year === 'all' ? 'ESPN and Wikipedia (CC BY-SA)' : `ESPN, ${shortDate(Date.now())}`}  ·  @tipofftalk` }) };
  },
  async trade() { const t = await tradeSlides(); return { name: `mock-trade-${TR.teams.join('-')}`, set: t.set, canvas: () => drawTradeGraphic(t.r) }; },
  async why({ code }) {
    const t = await tradeSlides(), reasons = needRows((t.yes[code] || []).map(x => x.text), `We don't have a good reason for the ${teamNick(code)} yet.`);
    return { name: `why-the-${teamNick(code)}-say-yes`, set: t.set, paint: whyCard({ team: code, star: t.star(code), reasons, note: `Mock trade. ${ESPN_LINE}` }) };
  },
  async who() {
    const t = await tradeSlides(), get = r => [...r.ins].sort((a, b) => b.salary - a.salary).map(p => p.name).concat(r.picksIn.map(p => pickLabel('', p).replace(/ \(.*/, '')), r.swapsIn.map(p => `${p.year} 1st swap`));
    return { name: 'who-says-no', set: t.set, paint: askCard({ sides: TR.teams.map(c => ({ team: c, star: t.star(c), gets: get(t.r.teams[c]) })), title: 'Who says no?', note: 'Mock trade  ·  @tipofftalk' }) };
  },

  /* One game */
  async game(a) {
    const { id } = a, data = await cardGame(id), { comp, s, g, now, box } = gameParts(id, data), pre = now === 'pre', day = cardDay(comp.date), weekday = new Date(comp.date).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'America/New_York' });
    const team = x => {
      const best = pre ? SAV.currentData.filter(p => p.team === x.code && p.gp >= 5 && hurtOf(p.name)?.kind !== 'out').sort((a, b) => b.ppg - a.ppg).slice(0, 3) : (box.find(t => t.code === x.code)?.rows || []).filter(p => !p.dnp).sort((a, b) => b.pts - a.pts).slice(0, 3);
      return { code: x.code, big: pre ? teamShort(x.code) : x.score, dim: now === 'post' && !x.won, star: best[0] && { ...best[0], team: x.code }, rows: best.map(p => [p.name, pre ? `${savFmt(p.ppg)} points a game` : `${p.pts} pts  ·  ${p.reb} reb  ·  ${p.ast} ast`]) };
    };
    const plain = pre ? `${weekday}, ${day}, ${cardLabel(g)}` : `${cardLabel(g)}, ${day}`, stars = s.map(x => pre && hurtOn(x.code).find(r => r.kind === 'out' && (statsOf(r.name)?.ppg || 0) >= 15)).filter(Boolean), h = pickHead(a, now === 'post' ? HEADS.lead(s, flowPoints(data)).slice(0, 2).map(l => l.join(' ')) : [], plain);
    return { name: `${s[0].code}-${s[1].code}-${day}`, set: gameSet(id, now), heads: h, paint: gameCard({ band: h.head, decider: pre ? (stars.length ? `Out: ${stars.map(r => lastName(r.name)).join(', ')}` : '') : now === 'post' ? decidingStat(data, s) : '', teams: s.map(team), note: pre ? `Points a game this season. ${ESPN_LINE}` : `${h.head === plain ? '' : plain + '. '}Box score: ESPN  ·  @tipofftalk` }) };
  },
  async receipt(a) {
    let why = ''; const { id, who, team } = a, data = await cardGame(id), { comp, g, s, now, box } = gameParts(id, data), players = needRows(box.flatMap(t => t.rows).filter(p => !p.dnp).sort((a, b) => leadNight(b, s) - leadNight(a, s)), 'No box score yet. It shows up after tipoff.'), p = players.find(x => x.id === who) || players.find(x => x.team === team) || players[0];
    const me = s.find(x => x.code === p.team), them = s.find(x => x.code !== p.team), done = now === 'post', plain = done ? `${me.won ? 'Beat' : 'Lost to'} the ${teamNick(them.code)} ${Math.max(me.score, them.score)}-${Math.min(me.score, them.score)}` : `Live ${me.score}-${them.score} ${signedPlace(me, them)}`, h = pickHead(a, HEADS.night(p, me, them), plain);
    if (done && SAV.currentData.some(x => x.id === String(p.id))) try { why = whyItMatters(await cardLog({ id: String(p.id), team: p.team }), id); } catch {} // a nice extra, never worth losing the graphic over
    return { name: `${p.name}-${p.pts}-points`, heads: h, set: gameSet(id, now), options: [['look', lookOf(a), LOOKS], ['who', p.id, players.map(x => [x.id, lastName(x.name)])]], paint: playerCard(p, { title: h.head, sub: [done || h.head === plain ? '' : plain, why].filter(Boolean).join('.  '), rows: lookOf(a) === 'simple' ? [bestNight(p)] : [nightTop(p), nightCells(p)].filter(r => r.length), note: `${done ? '' : cardLabel({ ...g, date: comp.date }) + '. '}${cardDay(comp.date)}${done && h.head !== plain ? `. ${me.won ? 'Won' : 'Lost'} ${Math.max(me.score, them.score)}-${Math.min(me.score, them.score)}` : ''}. Box score: ESPN  ·  @tipofftalk` }), video: done && (() => nightReel({ id, who: p.id, head: h.head === plain ? '' : h.head })) };
  },
  /* Live streaks, or who is about to pass whom */
  async board(a) {
    await loadBoard(); const view = a.view === 'chases' ? 'chases' : 'runs', chases = boardChases();
    const rows = view === 'runs' ? needRows(playerRuns().slice(0, 8), 'Still counting streaks. Try again in a few seconds.').map(x => ({ code: x.p.team, name: x.p.name, p: x.p, value: x.run.n, small: `straight ${x.run.label}` })) : needRows(chases.slice(0, 7), 'Nobody is close to passing anyone right now.').map(c => ({ code: c.p.team, name: c.p.name, p: c.p, value: c.need.toLocaleString('en-US'), small: `${c.word} ${chaseLine(c).replace(/ in career .*| career .*/, '')}` }));
    const top = rows[0], h = pickHead(a, view === 'runs' ? [`${top.value} straight for ${lastName(top.name)}`] : [`${lastName(top.name)} needs ${top.value}`], view === 'runs' ? 'Still going' : 'Closing in');
    return { name: `the-board-${view}`, heads: h, options: [['view', view, [['runs', 'Streaks'], ['chases', 'Chases']]]], paint: listCard({ title: h.head, sub: view === 'runs' ? 'Live streaks this season' : 'Career totals, about to pass', rows, note: `ESPN, ${shortDate(Date.now())}  ·  @tipofftalk` }) };
  },
  async gameshots(a) {
    const { id, who } = a, data = await cardGame(id), { comp, s, now, box } = gameParts(id, data), all = shotsIn(data), shooters = needRows(box.flatMap(t => t.rows).filter(p => all.some(o => o.player === p.id)).sort((x, y) => y.pts - x.pts), 'No shot spots for this game yet.'), p = shooters.find(x => x.id === who) || shooters[0];
    const shots = all.filter(o => o.player === p.id), at = s.find(x => x.code === p.team), them = s.find(x => x !== at), plain = `Shot chart ${signedPlace(at, them)}, ${cardDay(comp.date)}`, h = pickHead(a, HEADS.shots(shots).map(t => `${t} ${signedPlace(at, them)}`), plain);
    return { name: `${p.name}-shots`, set: gameSet(id, now), heads: h, options: [['who', p.id, shooters.map(x => [x.id, lastName(x.name)])]], paint: shotsCard({ team: at.code, name: p.name, sub: h.head, shots, cells: shotCells(shots, true), note: `Filled: made. X: missed. ${ESPN_LINE}` }) };
  },
  async flow(a) {
    const { id } = a, data = await cardGame(id), { comp, s, now, box, g } = gameParts(id, data), f = flowPoints(data); if (!f) throw miss('Not enough of the game has been played yet.');
    if (now !== 'post') throw miss('This one is made when the game ends.');
    const w = s.find(x => x.won), l = s.find(x => !x.won), sign = w.home ? 1 : -1, told = gameStory(data), story = told && [told, ...told.others].find(x => x.chart), list = [...(story ? [story.head] : []), ...HEADS.lead(s, f)], h = pickHead(a, list.map(x => x.join(' ')), `${teamShort(w.code)} win`), head = list.find(x => x.join(' ') === h.head) || twoLines(h.head);
    return { name: `${s[0].code}-${s[1].code}-how-it-was-won`, set: gameSet(id, now), heads: h, paint: flowCard({ win: w.code, lose: l.code, head, score: `${teamShort(w.code)} ${w.score}, ${teamShort(l.code)} ${l.score}${/OT/.test(cardLabel(g)) ? ` in ${cardLabel(g).replace(/^Final\W*/, '')}` : ''}`, star: (box.find(t => t.code === w.code)?.rows || []).filter(p => !p.dnp).sort((x, y) => y.pts - x.pts)[0], points: f.points.map(([t, m]) => [t, m * sign]), end: f.end, run: story?.run || null, note: `${cardDay(comp.date)}. Play-by-play: ESPN  ·  @tipofftalk` }), video: () => leadReel({ id, lines: head }) };
  },
  scores() {
    const games = needRows(state.games?.slice(0, 15), 'No games that day.'), pre = games.every(g => phase(g) === 'pre'), done = games.every(g => phase(g) === 'post');
    return { name: 'games-' + state.date, paint: gamesCard({ title: pre ? (state.date === gameDay() ? 'Tonight' : 'Coming up') : done ? 'Final scores' : 'Scores', sub: dayName(state.date, { weekday: 'long', month: 'long', day: 'numeric' }), games: games.map(g => { const [a, h] = sides(g), open = phase(g) === 'pre'; return { away: a.code, home: h.code, awayText: open ? teamShort(a.code) : a.score, homeText: open ? teamShort(h.code) : h.score, middle: done ? cardLabel(g).replace(/^Final\W*/, '') : cardLabel(g), won: phase(g) === 'post' && (a.won ? a.code : h.code) }; }), note: 'Scores: ESPN  ·  @tipofftalk' }) };
  },
  mypicks(a) {
    const mine = needRows((state.today || []).filter(g => PLAY.picks[g.id]), 'Pick a winner first.'), r = picksRecord(), day = localDate(new Date(mine[0].date)); // the games' date, even after midnight
    return { name: 'my-picks-' + day, heads: pickHead(a, HEADS.picks(mine.map(g => ({ pick: PLAY.picks[g.id].pick, away: sides(g)[0].code }))), 'My picks'), paint: gamesCard({ title: pickHead(a, HEADS.picks(mine.map(g => ({ pick: PLAY.picks[g.id].pick, away: sides(g)[0].code }))), 'My picks').head, sub: dayName(day, { weekday: 'long', month: 'long', day: 'numeric' }), games: mine.map(g => { const [a, h] = sides(g); return { away: a.code, home: h.code, awayText: teamShort(a.code), homeText: teamShort(h.code), middle: 'at', pick: PLAY.picks[g.id].pick }; }), note: r.w + r.l ? `My record: ${r.w}-${r.l}  ·  @tipofftalk` : '@tipofftalk' }) };
  },

  /* One team */
  async lastfive(a) {
    const { code } = a; await loadTeam(code); const games = needRows((TEAM_PAGES[code]?.games || []).filter(g => phase(g) === 'post').slice(-5).reverse(), TEAM_PAGES[code]?.gamesDown ? "ESPN's schedule isn't answering. Try again in a minute." : 'No finished games to show.'), me = g => sides(g).find(x => x.code === code), them = g => sides(g).find(x => x.code !== code), h = pickHead(a, HEADS.five(games.map(g => !!me(g).won)), `Last ${games.length}`);
    return { name: `${teamNick(code)}-last-${games.length}`, set: teamSet(code), heads: h, paint: listCard({ title: h.head, sub: `${teamNick(code)}, last ${games.length} games`, rows: games.map(g => ({ code: them(g).code, name: signedPlace(me(g), them(g)), value: `${me(g).won ? 'W' : 'L'} ${me(g).score}-${them(g).score}`, small: cardDay(g.date) })), note: 'Scores: ESPN  ·  @tipofftalk' }) };
  },
  hurt(a) {
    const { code } = a, list = needRows(hurtOn(code), code ? "Nobody on ESPN's injury report." : "ESPN's injury report isn't loaded yet."), rows = list.slice(0, 10), h = pickHead(a, HEADS.out(list, code), outTitle(list));
    return { name: `${code ? teamNick(code) : 'nba'}-whos-out`, set: code && teamSet(code), heads: h, paint: listCard({ title: h.head, sub: code ? teamNick(code) : 'Biggest scorers first', rows: rows.map(r => ({ code: r.code, name: r.name, value: r.label === 'Day-to-day' ? 'Day to day' : r.kind === 'out' && statsOf(r.name)?.ppg ? `${statsOf(r.name).ppg.toFixed(1)} pts` : r.label, small: [r.part, `Updated ${shortDate(r.date)}`].filter(Boolean).join(', '), p: { head: statsOf(r.name)?.head } })), note: `${list.length > 10 ? `10 of ${list.length} players. ` : ''}Injury report: ESPN, ${shortDate(Date.now())}  ·  @tipofftalk` }) };
  },
  payroll(a) {
    const { code } = a, t = cardTeam(code), list = needRows(t.players.filter(p => !p.twoWay && p.salary).sort((a, b) => b.salary - a.salary), 'No salaries for this team.'), h = pickHead(a, HEADS.money(t, LEAGUE.rules), millions(t.tax));
    return { name: `${teamNick(code)}-salaries`, set: teamSet(code), heads: h, paint: listCard({ title: h.head, sub: `${teamNick(code)} payroll${h.head === millions(t.tax) ? '' : ' ' + millions(t.tax)}, ${LEAGUE.rules.season}`, rows: list.slice(0, 10).map(p => ({ code, name: p.name, value: millions(p.salary), p: { head: statsOf(p.name)?.head } })), note: `${list.length > 10 ? 'Top 10 salaries. ' : ''}JJNBA (CC BY 4.0), ${TRADE_DAY(LEAGUE.asOf)}  ·  @tipofftalk` }) };
  },

  /* Lists around the league */
  standings(a) {
    const { conf = state.conf } = a, rows = needRows(bracket(conf), "ESPN's standings aren't answering."), h = pickHead(a, HEADS.table(rows), `The ${conf}`);
    return { name: `${conf}-standings`, options: [['conf', conf, [['East', 'East'], ['West', 'West']]]], heads: h, paint: listCard({ title: h.head, sub: h.head === `The ${conf}` ? 'If the season ended today' : `The ${conf} if it ended today`, rows: rows.slice(0, 10).map(r => ({ n: r.playoffSeed, code: r.code, name: teamNick(r.code), value: `${r.wins}-${r.losses}` })), note: `7 to 10 go to the play-in. ESPN, ${shortDate(Date.now())}  ·  @tipofftalk` }) };
  },
  rookies({ key = TOOL.rookie }) {
    const old = TOOL.rookie; TOOL.rookie = key; const rows = needRows(rookieRows().slice(0, 10), 'Nobody has played enough yet.'); TOOL.rookie = old;
    return { name: `rookies-${key}`, options: [['key', key, ROOKIE_STATS]], paint: listCard({ title: 'Rookie race', sub: ROOKIE_STATS.find(x => x[0] === key)[1] + (['ts', 'mpg'].includes(key) ? '' : ' a game'), rows: rows.map((p, i) => ({ n: i + 1, code: p.team, name: p.name, p, value: savFmt(p[key], key === 'ts') })), note: `${minimumShort(key, .5)}. ESPN, ${shortDate(Date.now())}  ·  @tipofftalk` }) };
  },
  async awards(a) {
    if (!await loadCounted()) throw miss("ESPN hasn't sent everyone's games yet. Give it a few seconds and try again.");
    const all = awardRows(), left = all.filter(r => r.spare >= 0).slice(0, 10), gone = all.filter(r => r.spare < 0).slice(0, 10), view = a.view === 'gone' && gone.length ? 'gone' : 'left', rows = view === 'gone' ? gone : left, h = pickHead(a, view === 'gone' ? ['No MVP. No All-NBA.'] : awardHeads(left), view === 'gone' ? "Can't reach 65" : '65-game watch');
    return { name: `65-game-watch-${view}`, heads: h, options: gone.length ? [['view', view, [['left', 'Misses left'], ['gone', "Can't reach 65"]]]] : [], paint: listCard({ title: h.head, sub: view === 'gone' ? "Can't reach 65 games anymore" : 'Misses left for MVP and All-NBA', rows: rows.map(r => ({ code: r.p.team, name: r.p.name, p: r.p, value: view === 'gone' ? `${r.played} ${r.played === 1 ? 'game' : 'games'}` : r.spare, small: r.why })), note: `ESPN, ${shortDate(Date.now())}. MVP Ladder: NBA.com, ${dayName(CANDIDATES.ladder.date, { month: 'short', day: 'numeric' })}  ·  @tipofftalk` }) };
  },
  freeagents() {
    const rows = needRows(freeRows().slice(0, 10), 'No player fits that.');
    return { name: `free-agents-${capYear()}`, paint: listCard({ title: 'Could be free', sub: `Summer ${capYear()}, with this year's salary${TOOL.freeTeam ? `, ${teamNick(TOOL.freeTeam)}` : ''}`, rows: rows.map(p => ({ code: p.code, name: p.name, value: millions(p.salary), small: FREE_KINDS[p.kind], p: { head: statsOf(p.name)?.head } })), note: `Options can still be picked up. JJNBA (CC BY 4.0), ${TRADE_DAY(LEAGUE.asOf)}  ·  @tipofftalk` }) };
  },
  claim() {
    const v = TOOL.verdict; if (!v?.player || v.problem) throw miss('Check a claim first.');
    return { name: `stat-check-${v.player.name}`, paint: playerCard(v.player, { word: claimWord(v), title: `"${TOOL.claim.trim()}"`, rows: [[[v.value, v.label]]], note: `${v.detail} ${ESPN_LINE}` }) };
  },
};
/* A season graphic is a highlight too, so only the shooting numbers worth showing make it. */
function seasonCells(p) {
  const ok = (k, low) => Number.isFinite(p[k]) && p[k] >= low, out = [['ts', 55, 'true shooting'], ['fgPct', 45, 'field goals'], ['threePct', 35, 'from three']].filter(([k, low]) => ok(k, low)).map(([k, , l]) => [savFmt(p[k], true), l]);
  for (const [k, low, l, pct] of [['spg', 1.5, 'steals'], ['bpg', 1.5, 'blocks'], ['ftPct', 80, 'free throws', true]]) if (out.length < 3 && ok(k, low)) out.push([savFmt(p[k], pct), l]);
  return out;
}
/* One player's chart leaves out a spot he never scored from. The Xs are still on the court. */
function shotCells(shots, one) {
  const near = s => Math.hypot(s.x - 25, s.y) <= 4, line = (label, l) => [`${l.filter(s => s.made).length}-${l.length}`, label];
  const all = [line('at the rim', shots.filter(s => !s.three && near(s))), line('other twos', shots.filter(s => !s.three && !near(s))), line('threes', shots.filter(s => s.three))], hit = all.filter(c => !c[0].startsWith('0-'));
  return one && hit.length ? hit : all;
}

/* The one team number that decided a game, winner first. Nothing when no gap is big enough to matter. */
function decidingStat(data, s) {
  const rows = teamCompareRows(data, s.map(x => x.code)), w = s[0].won ? 0 : 1; if (!rows) return '';
  const big = { 'Three-point %': [6, 'from three'], 'Field goal %': [6, 'from the field'], Rebounds: [12, 'rebounds'], Turnovers: [5, 'turnovers'], 'In the paint': [12, 'points in the paint'], 'Fast break': [10, 'fast break points'] };
  const best = rows.map(([l, a, b]) => { const mine = Number(w ? b : a), theirs = Number(w ? a : b), up = (l === 'Turnovers' ? theirs - mine : mine - theirs) / (big[l]?.[0] || Infinity); return { l, mine, theirs, up }; }).filter(r => r.up >= 1).sort((x, y) => y.up - x.up)[0];
  if (!best) return ''; const u = /%/.test(best.l) ? '%' : '', n = v => (u ? Math.round(v) : v) + u; return n(best.mine) === n(best.theirs) ? '' : `${teamShort(s[w].code)} ${n(best.mine)}, ${teamShort(s[1 - w].code)} ${n(best.theirs)} ${big[best.l][1]}`;
}

/* The preview */
const MAKE = { run: 0, kind: '', args: {}, spec: null, blob: null, file: '', size: 'post' }; // size is 'post' or 'story', and stays put until you change it
const asStory = () => MAKE.size === 'story' && !!storyCard;
const fileName = name => `tipofftalk-${String(name).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.png`;
const madeFile = name => fileName(name + (asStory() ? '-story' : ''));
/* Saving itself is in save.js. This prints what it says. */
const saveNow = (files, name, way) => savePicture(files, name, { way }).then(r => { if (r.say && $('#card-say')) $('#card-say').textContent = r.say; });
const saveMore = can => `${can.share ? '<button class="plain" id="card-share">Share</button>' : ''}${can.hold ? '<button class="plain" id="card-hold">Hold to save</button>' : ''}`;
/* A carousel is the graphic on screen, then the others that tell the rest of the same story. */
function carouselOf(kind, args, spec) {
  if (spec.roll) return spec.roll;
  const set = spec.set || [], player = ['form', 'trend', 'bars', 'career'], pool = set.some(x => x[0] === 'form') ? set.filter(x => player.includes(x[0])) : set;
  return set.length < 2 ? [] : [[kind, args], ...pool.filter(x => x[0] !== kind)].slice(0, 10);
}
/* The post is drawn once and kept, so switching to Story and back is quick. */
const drawOne = async spec => { const post = await (spec.drawn ||= spec.canvas ? spec.canvas() : newCard(spec.paint)), c = asStory() ? checkedStory(post) : post, blob = await new Promise(done => withGrain(c).toBlob(done, 'image/png')); if (!blob) throw new Error('No picture'); return blob; };
async function openCarousel() {
  const run = ++MAKE.run, list = carouselOf(MAKE.kind, MAKE.args, MAKE.spec), slides = [];
  $('#card-view').classList.add('rolling'); $('#card-save').innerHTML = '';
  for (const [i, [kind, args]] of list.entries()) {
    $('#card-frame').innerHTML = `<p class="wait">Making slide ${i + 1} of ${list.length}</p>`;
    // A slide we can't make, like a trend for someone with four games, is left out.
    try { const spec = await GRAPHICS[kind](args), blob = await drawOne(spec); slides.push({ blob, on: true, name: spec.name, url: URL.createObjectURL(blob) }); } catch {}
    if (run !== MAKE.run || !$('#card-view')) { slides.forEach(x => URL.revokeObjectURL(x.url)); return; }
  }
  MAKE.roll?.forEach(x => URL.revokeObjectURL(x.url)); MAKE.roll = slides; showCarousel();
}
const rollFiles = () => MAKE.roll.filter(x => x.on).map((x, i) => new File([x.blob], madeFile(`${i + 1}-${x.name}`), { type: 'image/png' }));
function showCarousel() {
  const files = rollFiles(), n = files.length, at = $('.roll')?.scrollLeft || 0, can = n && canSave(files); let k = 0;
  $('#card-frame').innerHTML = `<div class="roll${asStory() ? ' tall' : ''}">${MAKE.roll.map((x, i) => `<button data-slide="${i}" aria-pressed="${x.on}" aria-label="Slide ${i + 1}, ${x.on ? 'in' : 'left out'}"><img src="${x.url}" alt=""><b>${x.on ? ++k : 'Out'}</b></button>`).join('')}</div>`; $('.roll').scrollLeft = at;
  $('#card-save').innerHTML = `${n ? `<button class="make" id="roll-save">${can.button}</button>${saveMore(can)}` : ''}<button class="plain" id="roll-back">Back to one</button><p class="note" id="card-say" role="status">Tap a slide to leave it out.${n ? ` ${can.note}` : ''}</p>`;
}
/* Puts MAKE.spec on screen at the size that's picked. */
async function showCard(run) {
  const { kind, args, spec } = MAKE, blob = await drawOne(spec); if (run !== MAKE.run || !$('#card-view')) return;
  if (MAKE.url) URL.revokeObjectURL(MAKE.url); Object.assign(MAKE, { blob, file: madeFile(spec.name), url: URL.createObjectURL(blob) });
  const can = canSave(blob), story = asStory(), [w, h] = story ? [1080, 1920] : [1500, 2000];
  $('#card-frame').innerHTML = `<button id="card-zoom" aria-label="See it full screen"><img src="${MAKE.url}" alt="Your graphic" width="${w}" height="${h}"></button>`;
  $('#card-save').innerHTML = `<button class="make" id="card-download">${can.button}</button>${saveMore(can)}${carouselOf(kind, args, spec).length > 1 ? `<button class="plain" id="card-roll">${story ? 'Make a set of Stories' : 'Make a carousel'}</button>` : ''}${videoMaker(spec)}<p class="note" id="card-say" role="status">${can.how === 'download' ? `${w} x ${h}, sized for ${story ? 'Stories' : 'Instagram'}.` : can.note}</p>`;
}
const cardFailed = e => { $('#card-frame').innerHTML = `<p class="say">${esc(e.friendly ? e.message : "That graphic didn't work. Try again.")}</p>`; };
async function pickSize(size) {
  MAKE.size = size; $$('[data-card-size]').forEach(b => b.setAttribute('aria-pressed', b.dataset.cardSize === size)); if (!MAKE.spec) return; // still loading, so it comes out at the new size
  const run = ++MAKE.run; $('#card-save').innerHTML = ''; $('#card-frame').innerHTML = '<p class="wait">Making it</p>';
  try { await showCard(run); } catch (e) { if (run === MAKE.run && $('#card-view')) cardFailed(e); }
}
async function openGraphic(kind, args = {}) {
  const run = ++MAKE.run; Object.assign(MAKE, { kind, args, spec: null, blob: null });
  $('#card-view')?.classList.remove('rolling', 'filming');
  if (!$('#card-view') || !$('#dialog').open) dialog('Your graphic', `<div id="card-view"><div id="card-picks"></div>${storyCard ? `<div class="pick card-size" role="group" aria-label="Size">${['post', 'story'].map(v => `<button data-card-size="${v}" aria-pressed="${v === MAKE.size}">${v}</button>`).join('')}<button id="card-change" aria-expanded="false" aria-controls="card-picks">Change it</button></div>` : ''}<div class="card-frame" id="card-frame"></div><div class="card-save" id="card-save"></div></div>`);
  $('#card-frame').innerHTML = '<p class="wait">Making it</p>'; $('#card-save').innerHTML = ''; $('#dialog').scrollTop = 0;
  let spec;
  try {
    spec = await GRAPHICS[kind](args); if (run !== MAKE.run || !$('#card-view')) return; MAKE.spec = spec;
    const at = $$('#card-picks .pick').map(el => el.scrollLeft);
    $('#card-picks').innerHTML = `${spec.set ? `<div class="pick scroll" role="group" aria-label="Graphic">${spec.set.map(([k, a, l]) => `<button data-card-kind="${k}" data-args="${esc(JSON.stringify(a))}" aria-pressed="${k === kind}">${esc(l)}</button>`).join('')}</div>` : ''}${spec.options?.length ? `<div class="pick scroll sub" role="group" aria-label="Options">${spec.options.map(([key, on, list]) => list.map(([v, l]) => `<button data-card-option="${esc(key)}" data-value="${esc(v)}" aria-pressed="${v === on}">${esc(l)}</button>`).join('')).join('<i></i>')}</div>` : ''}${spec.heads ? `<div class="pick scroll sub heads" role="group" aria-label="Headline">${spec.heads.heads.map(h => `<button data-card-head="${esc(h)}" aria-pressed="${!args.own && h === spec.heads.head}">${esc(h)}</button>`).join('')}<button id="card-own" aria-pressed="${!!args.own}">Write my own</button></div><form id="card-words" ${args.own ? '' : 'hidden'}><input class="find" id="card-text" maxlength="40" placeholder="Your headline" aria-label="Your headline" value="${esc(args.own ? args.head : '')}"><button class="plain">Use it</button></form>` : ''}`;
    $$('#card-picks .pick').forEach((el, i) => { el.scrollLeft = at[i] || 0; const on = el.querySelector('[aria-pressed="true"]'); if (on) { const box = el.getBoundingClientRect(), o = on.getBoundingClientRect(); if (o.left < box.left || o.right > box.right) el.scrollLeft += o.left - box.left - (box.width - o.width) / 2; } });
    await showCard(run);
  } catch (e) {
    if (run !== MAKE.run || !$('#card-view')) return;
    // Keep the other choices on screen, so a graphic we can't make is never a dead end.
    if (!spec) $$('#card-picks [data-card-kind]').forEach(b => b.setAttribute('aria-pressed', b.dataset.cardKind === kind)), $$('#card-picks .sub').forEach(el => el.remove());
    if (!spec && !$('#card-picks').children.length && args.id && ['form', 'trend', 'shots', 'career', 'bars', 'contract'].includes(kind)) $('#card-picks').innerHTML = `<div class="pick scroll" role="group" aria-label="Graphic">${playerSet(args).map(([k, a, l]) => `<button data-card-kind="${k}" data-args="${esc(JSON.stringify(a))}" aria-pressed="${k === kind}">${esc(l)}</button>`).join('')}</div>`;
    cardFailed(e);
  }
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'), d = b?.dataset; if (!b) return;
  if (d.make) openGraphic(d.make, JSON.parse(d.args || '{}'));
  else if (d.cardKind) openGraphic(d.cardKind, JSON.parse(d.args));
  else if (d.cardOption) openGraphic(MAKE.kind, { ...MAKE.args, [d.cardOption]: d.value });
  else if (d.cardHead) openGraphic(MAKE.kind, { ...MAKE.args, head: d.cardHead, own: false });
  else if (d.cardSize) pickSize(d.cardSize);
  else if (b.id === 'card-change') { const on = $('#card-view').classList.toggle('changing'); b.setAttribute('aria-expanded', on); b.textContent = on ? 'Done' : 'Change it'; }
  else if (b.id === 'card-roll') openCarousel();
  else if (b.id === 'roll-back') openGraphic(MAKE.kind, MAKE.args);
  else if (b.id === 'roll-save') saveNow(rollFiles());
  else if (b.id === 'card-download') saveNow(MAKE.blob, MAKE.file);
  else if (b.id === 'card-share' || b.id === 'card-hold') $('.rolling') ? saveNow(rollFiles(), '', b.id.slice(5)) : saveNow(MAKE.blob, MAKE.file, b.id.slice(5));
  else if (d.slide) { const x = MAKE.roll[d.slide]; x.on = !x.on; showCarousel(); $(`[data-slide="${d.slide}"]`)?.focus(); }
  else if (b.id === 'card-own') { $('#card-words').hidden = false; $('#card-text').focus(); }
  else if (b.id === 'card-zoom') b.setAttribute('aria-label', b.classList.toggle('full') ? 'Make it small again' : 'See it full screen');
});
document.addEventListener('submit', e => { if (e.target.id !== 'card-words') return; e.preventDefault(); const t = $('#card-text').value.trim(); openGraphic(MAKE.kind, { ...MAKE.args, head: t, own: !!t }); });
