/* "Make a graphic": one button, one preview, everywhere on the site.
   makeButton('form', { id, pick: 'last5' }) puts a button on a page. GRAPHICS.form says what that graphic shows. */
const miss = text => Object.assign(new Error(text), { friendly: true });
const NOW_YEAR = 2027, ESPN_LINE = 'Stats: ESPN  ·  @tipofftalk';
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
  if (!gameCache[id]) { try { gameCache[id] = await fetchJSON(`${api}/summary?event=${encodeURIComponent(id)}`); } catch { throw miss("ESPN's page for that game isn't answering. Try again in a minute."); } }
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
const gameSet = (id, now) => [['game', { id }, now === 'pre' ? 'Matchup' : 'Score'], ...(now === 'pre' ? [] : [['receipt', { id }, 'Player'], ['gameshots', { id }, 'Shots'], ['flow', { id }, 'Lead'], ['sides', { id }, 'Side by side']])];
const teamSet = code => [['ranks', { code }, 'Ranks'], ['lastfive', { code }, 'Last five'], ['hurt', { code }, 'Injuries'], ['payroll', { code }, 'Salaries'], ['picks', { code }, 'Picks']];

const CARD_BARS = [['ppg', 'Scoring'], ['ts', 'Shooting'], ['threePct', 'Threes'], ['ast36', 'Passing'], ['reb36', 'Rebounds'], ['stl36', 'Steals'], ['blk36', 'Blocks']];
/* The cap sheet's pick wording, in plain words. Only exact swaps of phrase, never a guess. */
const plainPick = d => String(d).replace(/\b(?:least favorable|less favorable|lesser|less) of\b/gi, 'worst of').replace(/\b(?:most )?favorable of\b/gi, 'best of').replace(/\b(second|third|2nd|3rd) best of/gi, '$1 best of').replace(/\bown\b/gi, 'their own').replace(/\s*\/\s*/g, '/').replace(/^./, c => c.toUpperCase());
const GRAPHICS = {
  async form({ id, y, pick }) {
    const p = cardPlayer({ id, y }), rows = await cardLog(p, y), list = needRows(splitList(rows), 'He has no games this season yet.'), on = list.find(x => x[0] === pick) || list[0], s = sumGames(on[2]), all = sumGames(rows), games = on[2];
    const cell = (k, l) => [savFmt(s[k], true), l, Number.isFinite(all[k]) ? `Season ${savFmt(all[k], true)}` : ''];
    return { name: `${p.name}-${on[1]}`, set: playerSet({ id, y }), options: [['pick', on[0], list.map(x => [x[0], x[1]])]], paint: playerCard(p, { title: splitTitle(on), rows: [[[savFmt(s.pts), 'points'], [savFmt(s.reb), 'rebounds'], [savFmt(s.ast), 'assists']], [cell('ts', 'true shooting'), cell('fg', 'field goals'), cell('three', 'from three')]], note: `Per game, ${windowDates({ from: games.at(-1).date, to: games[0].date })}. ${ESPN_LINE}` }) };
  },
  season({ id, y }) {
    const p = cardPlayer({ id, y });
    const second = seasonCells(p);
    return { name: `${p.name}-${p.all ? 'career' : 'season'}`, set: playerSet({ id, y }), paint: playerCard(p, { title: p.all ? `Career, ${p.span}` : `${y ? SAV.season : SAV.currentSeason} season`, rows: [[[savFmt(p.ppg), 'points'], [savFmt(p.rpg), 'rebounds'], [savFmt(p.apg), 'assists']], ...(second.length ? [second] : [])], note: `Per game, ${p.gp.toLocaleString('en-US')} ${p.gp === 1 ? 'game' : 'games'}. ${p.wiki ? 'Stats: Wikipedia (CC BY-SA)  ·  @tipofftalk' : ESPN_LINE}` }) };
  },
  bars({ id, y }) {
    if ((y ?? NOW_YEAR) !== SAV.year) throw miss('Open his player page for this one.');
    const p = cardPlayer({ id, y }), bars = CARD_BARS.map(([key, name]) => ({ name, r: savPercent(p, SAV_METRICS.find(m => m.key === key)) })).filter(b => b.r).map(({ name, r }) => ({ name, pct: r.pct }));
    if (bars.length < 3) throw miss(p.all ? 'He needs 400 games to be ranked.' : "He hasn't played enough to be ranked yet.");
    return { name: `${p.name}-percentiles`, set: playerSet({ id, y }), paint: barsCard(p, { title: `Compared to ${SAV.peer === 'position' ? 'his position' : p.all ? 'the all-timers' : 'the league'}, ${p.all ? 'career' : SAV.season}`, cells: [[savFmt(p.ppg), 'points'], [savFmt(p.rpg), 'rebounds'], [savFmt(p.apg), 'assists']], bars, note: `Last 4 bars: per 36 minutes. ${p.wiki ? 'Wikipedia (CC BY-SA)  ·  @tipofftalk' : ESPN_LINE}` }) };
  },
  async trend({ id, y, key = 'ts', n }) {
    const p = cardPlayer({ id, y }), rows = await cardLog(p, y), played = formRows(rows).length, windows = [5, 10, 15].filter(w => played >= w + 2), size = windows.includes(Number(n)) ? Number(n) : windows[0];
    if (!size) throw miss(`He needs at least 7 games to draw a trend. He has ${played}.`);
    const line = trendLine(rows, key, size); if (line.length < 3) throw miss('Not enough games with that stat to draw a trend.');
    return { name: `${p.name}-${TRENDS[key][0]}-trend`, set: playerSet({ id, y }), options: [['key', key, Object.entries(TRENDS).map(([k, t]) => [k, t[0]])], ['n', String(size), windows.map(w => [String(w), `${w}-game average`])]], paint: trendCard(p, { line, read: trendRead(rows, key, size), season: sumGames(rows)[key], key, n: size, note: ESPN_LINE }) };
  },
  async shots({ id, y, n = 5 }) {
    const p = cardPlayer({ id, y }), rows = (await cardLog(p, y)).filter(r => r.played), store = (PLAYER.shots[id] ||= { games: {} }), count = Number(n), games = needRows(rows.slice(0, count), 'He has no games this season yet.'), todo = games.filter(r => !store.games[r.id]);
    for (let i = 0; i < todo.length; i += 6) await Promise.all(todo.slice(i, i + 6).map(async r => { try { store.games[r.id] = shotsIn(await fetchJSON(`${api}/summary?event=${r.id}`)).filter(s => s.player === id); } catch {} }));
    const got = games.filter(r => store.games[r.id]), shots = needRows(got.flatMap(r => store.games[r.id]), "ESPN doesn't have shot spots for these games."), windows = [[5, 'Last 5'], [10, 'Last 10'], [82, 'Season']].filter(([w]) => w === 82 || rows.length > w);
    const on = windows.find(w => w[0] === count) || windows.at(-1);
    return { name: `${p.name}-shots-${on[1]}`, set: playerSet({ id, y }), options: [['n', String(on[0]), windows.map(w => [String(w[0]), w[1]])]], paint: shotsCard({ team: p.team, name: p.name, sub: `Shot chart, ${count === 82 ? 'this season' : `last ${got.length} ${got.length === 1 ? 'game' : 'games'}`}`, shots, cells: shotCells(shots, true), note: `Filled: made. X: missed.${got.length < games.length ? ` ${got.length} of ${games.length} games loaded.` : ''} ${ESPN_LINE}` }) };
  },
  async career({ id, y, key }) {
    const p = cardPlayer({ id, y }); if (!PLAYER.career[id]?.seasons?.length) { delete PLAYER.career[id]; await loadCareer(id); }
    const c = PLAYER.career[id], all = needRows(c?.seasons, "ESPN's career numbers for him aren't answering."), stat = CAREER_STATS.find(s => s[0] === key) || CAREER_STATS[0], list = needRows(all.filter(s => Number.isFinite(s[stat[0]])), 'Nobody counted that in his day.'), best = careerBest(list, stat[0]);
    if (all.length < 2) throw miss('This is his first season, so there is nothing to compare yet.');
    return { name: `${p.name}-career-${stat[1]}`, set: playerSet({ id, y }), options: [['key', stat[0], CAREER_STATS]], paint: seasonsCard(p, { big: savFmt(best[stat[0]], /Pct/.test(stat[0])), words: [best.year === NOW_YEAR ? 'career best so far' : 'career best', best.label], title: stat[1] + (/Pct/.test(stat[0]) ? '' : ' a game'), cols: list.map(s => ({ label: `'${String(s.year).slice(-2)}`, value: s[stat[0]], peak: s === best })), note: ESPN_LINE }) };
  },
  contract({ id, y }) {
    const p = cardPlayer({ id, y }), c = leaguePlayer(p.name), list = needRows((c?.years || []).map((v, i) => [NOW_YEAR - 1 + i, v, c.options[i]]).filter(r => r[1]), "We don't have a contract for him.").slice(0, 5);
    const cells = list.map(([yr, v, o]) => [millions(v), `${yr}-${String(yr + 1).slice(-2)}`, o ? `${o} option` : '']);
    return { name: `${p.name}-contract`, set: playerSet({ id, y }), paint: playerCard(p, { title: 'His contract', rows: cells.length > 1 ? [[[millions(list.reduce((n, r) => n + r[1], 0)), 'total'], [list.length, 'years']], cells] : [cells], note: 'Salaries: JJNBA (CC BY 4.0)  ·  @tipofftalk' }) };
  },
  compare() {
    const a = savPlayer(SAV.player), b = savPlayer(SAV.opponent), sub = p => (p.all ? p.span : `${p.gp} games`);
    return { name: `${a.name}-vs-${b.name}`, paint: versusCard({ ...a, sub: sub(a) }, { ...b, sub: sub(b) }, a.all ? 'Career head to head' : `${SAV.season} head to head`, compareRows(a, b), `Per game. Stats: ESPN${a.wiki || b.wiki ? ' and Wikipedia (CC BY-SA)' : ''}  ·  @tipofftalk`) };
  },
  age() {
    const a = savPlayer(SAV.player), b = savPlayer(SAV.opponent), at = p => PLAYER.career[p.id]?.seasons?.find(s => s.age === PLAYER.age), x = at(a), y = at(b);
    if (!x || !y) throw miss('Their careers are still loading. Try again in a second.');
    return { name: `${a.name}-vs-${b.name}-age-${PLAYER.age}`, paint: versusCard({ ...a, sub: x.label }, { ...b, sub: y.label }, `Both in their age ${PLAYER.age} season`, ageRows(x, y), `Per game. ${ESPN_LINE}`) };
  },
  top() {
    const col = SAV_COLUMNS.find(x => x[0] === SAV.sort), metric = SAV_METRICS.find(m => m.key === SAV.sort), name = { ppg: 'Points a game', rpg: 'Rebounds a game', apg: 'Assists a game', gp: 'Games played', mpg: 'Minutes a game' }[SAV.sort] || metric?.label || col[1];
    const who = [SAV.team !== 'all' ? SAV.team : '', SAV.pos !== 'all' ? SAV.pos : ''].filter(Boolean).join(' '), limits = [SAV.minPoints && `${SAV.minPoints}+ points a game`, SAV.minTS && `${SAV.minTS}%+ true shooting`, SAV.query && `search: ${SAV.query}`].filter(Boolean).join(', ');
    const rows = needRows(savFiltered().filter(p => Number.isFinite(p[SAV.sort])).slice(0, 10), 'Nobody fits those filters.').map((p, i) => ({ n: i + 1, code: p.team, name: p.name, p, value: SAV.sort === 'gp' ? p.gp : savFmt(p[SAV.sort], !!metric?.pct) }));
    return { name: `top-10-${name}`, paint: listCard({ title: name, sub: `${who || (SAV.year === 'all' ? 'All-time' : 'League')} ${SAV.direction === 'desc' ? 'leaders' : 'lowest'}${SAV.year === 'all' ? '' : ', ' + SAV.season}`, rows, note: `Min. ${SAV.year === 'all' ? '400 games' : SAV.min === 'rotation' ? '10 games, 15 minutes' : '5 games, 5 minutes'}${limits ? ', ' + limits : ''}. ${SAV.year === 'all' ? 'ESPN and Wikipedia (CC BY-SA)' : `ESPN, ${shortDate(Date.now())}`}  ·  @tipofftalk` }) };
  },
  trade: () => ({ name: `mock-trade-${TR.teams.join('-')}`, canvas: () => drawTradeGraphic(runTrade()) }),

  /* One game */
  async game({ id }) {
    const data = await cardGame(id), { comp, s, g, now, box } = gameParts(id, data), pre = now === 'pre', day = cardDay(comp.date), weekday = new Date(comp.date).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'America/New_York' });
    const team = x => {
      const best = pre ? SAV.currentData.filter(p => p.team === x.code && p.gp >= 5 && hurtOf(p.name)?.kind !== 'out').sort((a, b) => b.ppg - a.ppg).slice(0, 3) : (box.find(t => t.code === x.code)?.rows || []).filter(p => !p.dnp).sort((a, b) => b.pts - a.pts).slice(0, 3);
      return { code: x.code, big: pre ? teamShort(x.code) : x.score, dim: now === 'post' && !x.won, star: best[0] && { ...best[0], team: x.code }, rows: best.map(p => [p.name, pre ? `${savFmt(p.ppg)} points a game` : `${p.pts} pts  ·  ${p.reb} reb  ·  ${p.ast} ast`]) };
    };
    return { name: `${s[0].code}-${s[1].code}-${day}`, set: gameSet(id, now), paint: gameCard({ band: pre ? `${weekday}, ${day}, ${cardLabel(g)}` : `${cardLabel(g)}, ${day}`, teams: s.map(team), note: pre ? `Leading scorers this season. ${ESPN_LINE}` : `Box score: ESPN  ·  @tipofftalk` }) };
  },
  async receipt({ id, who, team }) {
    const data = await cardGame(id), { comp, g, s, now, box } = gameParts(id, data), players = needRows(box.flatMap(t => t.rows).filter(p => !p.dnp).sort((a, b) => b.pts - a.pts), 'No box score yet. It shows up after tipoff.'), p = players.find(x => x.id === who) || players.find(x => x.team === team) || players[0];
    const me = s.find(x => x.code === p.team), them = s.find(x => x.code !== p.team), done = now === 'post';
    return { name: `${p.name}-${p.pts}-points`, set: gameSet(id, now), options: [['who', p.id, players.map(x => [x.id, lastName(x.name)])]], paint: playerCard(p, { title: `${done ? (me.won ? 'W' : 'L') : 'Live'} ${me.score}-${them.score} ${signedPlace(me, them)}`, rows: [nightTop(p), nightCells(p)].filter(r => r.length), note: `${done ? '' : cardLabel({ ...g, date: comp.date }) + '. '}${cardDay(comp.date)}. Box score: ESPN  ·  @tipofftalk` }) };
  },
  async gameshots({ id, side, who }) {
    const data = await cardGame(id), { comp, s, now, box } = gameParts(id, data), all = shotsIn(data), at = s.find(x => x.code === side) || s[0], mine = all.filter(o => o.team === at.code), shooters = (box.find(t => t.code === at.code)?.rows || []).filter(p => mine.some(o => o.player === p.id)).sort((a, b) => b.pts - a.pts), p = shooters.find(x => x.id === who);
    const shots = needRows(p ? mine.filter(o => o.player === p.id) : mine, 'No shot spots for this game yet.'), them = s.find(x => x.code !== at.code);
    return { name: `${p ? p.name : teamNick(at.code)}-shots`, set: gameSet(id, now), options: [['side', at.code, s.map(x => [x.code, teamNick(x.code)])], ['who', p?.id || '', [['', 'Everyone'], ...shooters.map(x => [x.id, lastName(x.name)])]]], paint: shotsCard({ team: at.code, name: p ? p.name : teamNick(at.code), sub: `Shot chart ${signedPlace(at, them)}, ${cardDay(comp.date)}`, shots, cells: shotCells(shots, !!p), note: `Filled: made. X: missed. ${ESPN_LINE}` }) };
  },
  async flow({ id }) {
    const data = await cardGame(id), { comp, s, now, g } = gameParts(id, data), f = flowPoints(data), [a, h] = s; if (!f) throw miss('Not enough of the game has been played yet.');
    return { name: `${a.code}-${h.code}-lead`, set: gameSet(id, now), paint: flowCard({ away: a.code, home: h.code, title: `${a.score}-${h.score}`, sub: `${teamShort(a.code)} at ${teamShort(h.code)}, ${cardLabel(g)}`, points: f.points, end: f.end, cells: [[Math.max(f.high, 0), `${teamShort(h.code)} biggest lead`], [Math.max(-f.low, 0), `${teamShort(a.code)} biggest lead`], [f.changes, 'lead changes']], note: `${cardDay(comp.date)}. Play-by-play: ESPN  ·  @tipofftalk` }) };
  },
  async sides({ id }) {
    const data = await cardGame(id), { comp, s, now, g } = gameParts(id, data), rows = needRows(teamCompareRows(data, s.map(x => x.code)), 'No team stats for this game yet.');
    return { name: `${s[0].code}-${s[1].code}-side-by-side`, set: gameSet(id, now), paint: versusCard(...s.map(x => ({ team: x.code, crest: true, name: `${teamShort(x.code)} ${x.score}` })), `${cardLabel(g)}, ${cardDay(comp.date)}`, rows, `Box score: ESPN  ·  @tipofftalk`) };
  },
  scores() {
    const games = needRows(state.games?.slice(0, 15), 'No games that day.'), pre = games.every(g => phase(g) === 'pre'), done = games.every(g => phase(g) === 'post');
    return { name: 'games-' + state.date, paint: gamesCard({ title: pre ? (state.date === localDate() ? 'Tonight' : 'Coming up') : done ? 'Final scores' : 'Scores', sub: dayName(state.date, { weekday: 'long', month: 'long', day: 'numeric' }), games: games.map(g => { const [a, h] = sides(g), open = phase(g) === 'pre'; return { away: a.code, home: h.code, awayText: open ? teamShort(a.code) : a.score, homeText: open ? teamShort(h.code) : h.score, middle: done ? cardLabel(g).replace(/^Final\W*/, '') : cardLabel(g), won: phase(g) === 'post' && (a.won ? a.code : h.code) }; }), note: 'Scores: ESPN  ·  @tipofftalk' }) };
  },
  mypicks() {
    const mine = needRows((state.today || []).filter(g => PLAY.picks[g.id]), 'Pick a winner first.'), r = picksRecord();
    return { name: 'my-picks-' + localDate(), paint: gamesCard({ title: 'My picks', sub: dayName(localDate(), { weekday: 'long', month: 'long', day: 'numeric' }), games: mine.map(g => { const [a, h] = sides(g); return { away: a.code, home: h.code, awayText: teamShort(a.code), homeText: teamShort(h.code), middle: 'at', pick: PLAY.picks[g.id].pick }; }), note: r.w + r.l ? `My record: ${r.w}-${r.l}  ·  @tipofftalk` : '@tipofftalk' }) };
  },

  /* One team */
  async ranks({ code }) {
    await loadTeam(code); const list = needRows(TEAM_PAGES[code]?.ranks, "ESPN's team stats aren't answering.");
    return { name: `${teamNick(code)}-ranks`, set: teamSet(code), paint: listCard({ title: teamNick(code), sub: 'Where they rank out of 30', rows: [...list].sort((a, b) => a.rank - b.rank).map(r => ({ code, name: r.label, value: ordinal(r.rank), small: String(r.value) })), note: `${shortDate(Date.now())}. ${ESPN_LINE}` }) };
  },
  async lastfive({ code }) {
    await loadTeam(code); const games = needRows((TEAM_PAGES[code]?.games || []).filter(g => phase(g) === 'post').slice(-5).reverse(), 'No finished games to show.'), me = g => sides(g).find(x => x.code === code), them = g => sides(g).find(x => x.code !== code), w = games.filter(g => me(g).won).length;
    return { name: `${teamNick(code)}-last-${games.length}`, set: teamSet(code), paint: listCard({ title: `${w}-${games.length - w}`, sub: `${teamNick(code)}, last ${games.length} games`, rows: games.map(g => ({ code: them(g).code, name: signedPlace(me(g), them(g)), value: `${me(g).won ? 'W' : 'L'} ${me(g).score}-${them(g).score}`, small: shortDate(g.date) })), note: 'Scores: ESPN  ·  @tipofftalk' }) };
  },
  hurt({ code }) {
    const list = needRows(code ? hurtOn(code) : [...(TOOL.injuries || [])].sort((a, b) => (statsOf(b.name)?.ppg || 0) - (statsOf(a.name)?.ppg || 0)), code ? "Nobody on ESPN's injury report." : "ESPN's injury report isn't loaded yet."), rows = list.slice(0, 10);
    return { name: `${code ? teamNick(code) : 'nba'}-injuries`, set: code && teamSet(code), paint: listCard({ title: 'Who is hurt', sub: code ? teamNick(code) : 'Biggest scorers first', rows: rows.map(r => ({ code: r.code, name: r.name, value: r.label === 'Day-to-day' ? 'Day to day' : r.label, small: [r.part, `Updated ${shortDate(r.date)}`].filter(Boolean).join(', '), p: { head: statsOf(r.name)?.head } })), note: `${list.length > 10 ? `10 of ${list.length} players. ` : ''}Injury report: ESPN, ${shortDate(Date.now())}  ·  @tipofftalk` }) };
  },
  payroll({ code }) {
    const t = cardTeam(code), list = needRows(t.players.filter(p => !p.twoWay && p.salary).sort((a, b) => b.salary - a.salary), 'No salaries for this team.');
    return { name: `${teamNick(code)}-salaries`, set: teamSet(code), paint: listCard({ title: millions(t.tax), sub: `${teamNick(code)} payroll, ${LEAGUE.rules.season}`, rows: list.slice(0, 10).map(p => ({ code, name: p.name, value: millions(p.salary), p: { head: statsOf(p.name)?.head } })), note: `${list.length > 10 ? 'Top 10 salaries. ' : ''}JJNBA (CC BY 4.0), ${TRADE_DAY(LEAGUE.asOf)}  ·  @tipofftalk` }) };
  },
  picks({ code }) {
    const list = needRows(cardTeam(code).picks.filter(p => p.round === 1), 'No first-round picks through 2033.').slice(0, 12);
    return { name: `${teamNick(code)}-picks`, set: teamSet(code), paint: listCard({ title: 'Draft picks', sub: `${teamNick(code)}, first round`, rows: list.map(p => ({ code, name: plainPick(p.desc), value: p.year, small: /^no/i.test(p.status) ? "Can't be traded right now" : '' })), note: `JJNBA (CC BY 4.0), ${TRADE_DAY(LEAGUE.asOf)}  ·  @tipofftalk` }) };
  },

  /* Lists around the league */
  standings({ conf = state.conf }) {
    const rows = needRows(bracket(conf), "ESPN's standings aren't answering.");
    return { name: `${conf}-standings`, options: [['conf', conf, [['East', 'East'], ['West', 'West']]]], paint: listCard({ title: `The ${conf}`, sub: 'If the season ended today', rows: rows.slice(0, 10).map(r => ({ n: r.playoffSeed, code: r.code, name: teamNick(r.code), value: `${r.wins}-${r.losses}` })), note: `7 to 10 go to the play-in. ESPN, ${shortDate(Date.now())}  ·  @tipofftalk` }) };
  },
  rookies({ key = TOOL.rookie }) {
    const old = TOOL.rookie; TOOL.rookie = key; const rows = needRows(rookieRows().slice(0, 10), 'Nobody has played enough yet.'); TOOL.rookie = old;
    return { name: `rookies-${key}`, options: [['key', key, ROOKIE_STATS]], paint: listCard({ title: 'Rookie race', sub: ROOKIE_STATS.find(x => x[0] === key)[1] + (['ts', 'mpg'].includes(key) ? '' : ' a game'), rows: rows.map((p, i) => ({ n: i + 1, code: p.team, name: p.name, p, value: savFmt(p[key], key === 'ts') })), note: `Min. 5 games, 10 minutes. ESPN, ${shortDate(Date.now())}  ·  @tipofftalk` }) };
  },
  awards() {
    const rows = needRows(awardRows().filter(r => r.spare <= 12).sort((a, b) => a.spare - b.spare).slice(0, 10), 'Games played are still loading.');
    return { name: '65-game-watch', paint: listCard({ title: '65-game watch', sub: 'Misses left for MVP and All-NBA', rows: rows.map(r => ({ code: r.p.team, name: r.p.name, p: r.p, value: r.spare < 0 ? 'Out' : r.spare, small: `${savFmt(r.p.ppg)} points, ${r.p.gp} games played` })), note: `Top 40 scorers. ESPN, ${shortDate(Date.now())}  ·  @tipofftalk` }) };
  },
  freeagents() {
    const rows = needRows(freeRows().slice(0, 10), 'No player fits that.');
    return { name: 'free-agents-2027', paint: listCard({ title: 'Could be free', sub: `Summer 2027, with this year's salary${TOOL.freeTeam ? `, ${teamNick(TOOL.freeTeam)}` : ''}`, rows: rows.map(p => ({ code: p.code, name: p.name, value: millions(p.salary), small: FREE_KINDS[p.kind], p: { head: statsOf(p.name)?.head } })), note: `Options can still be picked up. JJNBA (CC BY 4.0), ${TRADE_DAY(LEAGUE.asOf)}  ·  @tipofftalk` }) };
  },
  claim() {
    const v = TOOL.verdict; if (!v?.player || v.problem) throw miss('Check a claim first.');
    return { name: `stat-check-${v.player.name}`, paint: playerCard(v.player, { word: v.truth ? 'True' : v.more ? "It's more" : 'Nope', title: `"${TOOL.claim.trim()}"`, rows: [[[v.value, v.label]]], note: `${v.detail} ${ESPN_LINE}` }) };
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

/* The preview */
const MAKE = { run: 0, kind: '', args: {}, blob: null, file: '' };
const fileName = name => `tipofftalk-${String(name).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.png`;
const canShareFile = file => { try { return matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.({ files: [file] }); } catch { return false; } };
async function openGraphic(kind, args = {}) {
  const run = ++MAKE.run; Object.assign(MAKE, { kind, args, blob: null });
  if (!$('#card-view') || !$('#dialog').open) dialog('Your graphic', '<div id="card-view"><div id="card-picks"></div><div class="card-frame" id="card-frame"></div><div class="card-save" id="card-save"></div></div>');
  $('#card-frame').innerHTML = '<p class="wait">Making it</p>'; $('#card-save').innerHTML = ''; $('#dialog').scrollTop = 0;
  let spec;
  try {
    spec = await GRAPHICS[kind](args); if (run !== MAKE.run || !$('#card-view')) return;
    const at = $$('#card-picks .pick').map(el => el.scrollLeft);
    $('#card-picks').innerHTML = `${spec.set ? `<div class="pick scroll" role="group" aria-label="Graphic">${spec.set.map(([k, a, l]) => `<button data-card-kind="${k}" data-args="${esc(JSON.stringify(a))}" aria-pressed="${k === kind}">${esc(l)}</button>`).join('')}</div>` : ''}${spec.options?.length ? `<div class="pick scroll sub" role="group" aria-label="Options">${spec.options.map(([key, on, list]) => list.map(([v, l]) => `<button data-card-option="${esc(key)}" data-value="${esc(v)}" aria-pressed="${v === on}">${esc(l)}</button>`).join('')).join('<i></i>')}</div>` : ''}`;
    $$('#card-picks .pick').forEach((el, i) => { el.scrollLeft = at[i] || 0; const on = el.querySelector('[aria-pressed="true"]'); if (on) { const box = el.getBoundingClientRect(), o = on.getBoundingClientRect(); if (o.left < box.left || o.right > box.right) el.scrollLeft += o.left - box.left - (box.width - o.width) / 2; } });
    const canvas = spec.canvas ? await spec.canvas() : await newCard(spec.paint), blob = await new Promise(done => canvas.toBlob(done, 'image/png')); if (run !== MAKE.run || !$('#card-view')) return;
    if (!blob) throw new Error('No picture');
    if (MAKE.url) URL.revokeObjectURL(MAKE.url); Object.assign(MAKE, { blob, file: fileName(spec.name), url: URL.createObjectURL(blob) });
    const share = canShareFile(new File([blob], MAKE.file, { type: 'image/png' }));
    $('#card-frame').innerHTML = `<button id="card-zoom" aria-label="See it full screen"><img src="${MAKE.url}" alt="Your graphic" width="1500" height="2000"></button>`;
    $('#card-save').innerHTML = `${share ? '<button class="make" id="card-share">Save or share</button>' : ''}<button class="${share ? 'plain' : 'make'}" id="card-download">Download</button><p class="note" id="card-say" role="status">${share ? 'Tap Save Image in the menu that opens.' : '1500 x 2000, sized for Instagram.'}</p>`;
  } catch (e) {
    if (run !== MAKE.run || !$('#card-view')) return;
    // Keep the other choices on screen, so a graphic we can't make is never a dead end.
    if (!spec) $$('#card-picks [data-card-kind]').forEach(b => b.setAttribute('aria-pressed', b.dataset.cardKind === kind)), $$('#card-picks .sub').forEach(el => el.remove());
    if (!spec && !$('#card-picks').children.length && args.id && ['form', 'trend', 'shots', 'career', 'bars', 'contract'].includes(kind)) $('#card-picks').innerHTML = `<div class="pick scroll" role="group" aria-label="Graphic">${playerSet(args).map(([k, a, l]) => `<button data-card-kind="${k}" data-args="${esc(JSON.stringify(a))}" aria-pressed="${k === kind}">${esc(l)}</button>`).join('')}</div>`;
    $('#card-frame').innerHTML = `<p class="say">${esc(e.friendly ? e.message : "That graphic didn't work. Try again.")}</p>`;
  }
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'), d = b?.dataset; if (!b) return;
  if (d.make) openGraphic(d.make, JSON.parse(d.args || '{}'));
  else if (d.cardKind) openGraphic(d.cardKind, JSON.parse(d.args));
  else if (d.cardOption) openGraphic(MAKE.kind, { ...MAKE.args, [d.cardOption]: d.value, ...(d.cardOption === 'side' ? { who: '' } : {}) });
  else if (b.id === 'card-zoom') b.setAttribute('aria-label', b.classList.toggle('full') ? 'Make it small again' : 'See it full screen');
  else if (b.id === 'card-download') { const a = document.createElement('a'); a.href = MAKE.url; a.download = MAKE.file; a.click(); $('#card-say').textContent = 'Saved to your downloads.'; }
  else if (b.id === 'card-share') navigator.share({ files: [new File([MAKE.blob], MAKE.file, { type: 'image/png' })] }).catch(x => { if (x.name !== 'AbortError') $('#card-say').textContent = "Your phone didn't open the menu. Use Download instead."; });
});
