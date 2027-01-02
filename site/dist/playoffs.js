/* The playoffs. Until they start: who would play who if they started today, from the live standings.
   Once they start: every series with its score, read from the two teams' own ESPN schedules. Nothing switches over by hand. */
const SERIES = { list: null, at: 0, busy: null, down: false };
const ROUNDS = { 1: 'First round', 2: 'Second round', 3: 'Conference finals', 4: 'The Finals' };
/* ESPN names each game like "East 1st Round - Game 2" or "NBA Finals - Game 5". */
function seriesRound(text) {
  const t = String(text || ''), conf = /^(East|West)/.exec(t)?.[1] || '', n = Number(/Game (\d)/.exec(t)?.[1]) || 0;
  const round = /1st round|first round/i.test(t) ? 1 : /semifinal|2nd round|second round/i.test(t) ? 2 : /(east|west)\w* finals|conference final/i.test(t) ? 3 : /nba finals|^finals/i.test(t) ? 4 : 0;
  return { round, conf, n };
}
/* Every series in a pile of playoff games. Wins are counted from final scores, never taken from a label. */
function seriesFrom(events) {
  const by = new Map(), seen = new Set();
  for (const g of events) {
    const s = sides(g), { round, conf, n } = seriesRound(g.competitions?.[0]?.notes?.find(x => /game \d/i.test(x.headline || ''))?.headline); if (seen.has(g.id) || s.length < 2 || !round || !s.every(x => teamData(x.code)) || /postponed|canceled/i.test(gameLabel(g))) continue;
    seen.add(g.id); const codes = s.map(x => x.code).sort(), key = round + codes.join('-'), x = by.get(key) || by.set(key, { round, conf, codes, games: [] }).get(key); x.games.push({ g, n, s });
  }
  return [...by.values()].map(x => {
    x.games.sort((a, b) => a.g.date.localeCompare(b.g.date)); const won = c => x.games.filter(y => phase(y.g) === 'post' && y.s.find(t => t.code === c)?.won).length;
    const home = x.games[0].s.find(t => t.home).code, [top, low] = home === x.codes[0] ? x.codes : [...x.codes].reverse(), w = [won(top), won(low)]; // the better seed hosts game 1
    return { ...x, codes: [top, low], wins: w, over: Math.max(...w) === 4, games: x.games.filter(y => phase(y.g) !== 'post' ? Math.max(...w) < 4 : true) }; // games that weren't needed drop off
  }).sort((a, b) => b.round - a.round || a.conf.localeCompare(b.conf) || a.games[0].g.date.localeCompare(b.games[0].g.date));
}
const seriesCall = x => { const [a, b] = x.wins, [hi, lo] = a >= b ? [a, b] : [b, a], who = teamNick(x.codes[a >= b ? 0 : 1]); return x.over ? `${who} win ${hi}-${lo}` : a === b ? (a ? `Tied ${a}-${a}` : 'Starts soon') : `${who} lead ${hi}-${lo}`; };
/* The playoffs run from mid-April to late June. Outside that window nothing is asked for. */
const playoffWindow = (d = gameDay()) => d > `${SEASON}-04-13` && d < `${SEASON}-07-01`;
const playoffsOn = () => !!SERIES.list?.length;
const playoffCodes = () => Object.values(state.standings || {}).filter(r => Number(r.playoffSeed) <= 10).map(r => r.code);
function loadSeries() {
  if (!playoffWindow() || SERIES.busy || Date.now() - SERIES.at < 3e5 || !playoffCodes().length) return SERIES.busy;
  return SERIES.busy = (async () => {
    const got = await Promise.all(playoffCodes().map(c => fetchJSON(`${api}/teams/${teamData(c)[3]}/schedule?season=${SEASON}&seasontype=3`, d => Array.isArray(d.events)).then(d => d.events, () => null)));
    // One team's schedule can fail: the other team in the series has the same games. Both failing could hide a game, so keep what we had.
    if (got.filter(x => !x).length > 1) SERIES.down = true; else { SERIES.list = seriesFrom(got.flatMap(x => x || [])); SERIES.down = false; }
    SERIES.at = Date.now();
  })().finally(() => { SERIES.busy = null; if (['playoffs', 'home', 'team', 'standings'].includes(state.page)) render(); });
}
const seriesGames = x => `<ul class="series-games">${x.games.map(y => { const [a, h] = y.s, post = phase(y.g) === 'post', w = post && (a.won ? a : h); return `<li><a href="#game/${esc(y.g.id)}"><small>Game ${y.n}</small><b>${phase(y.g) === 'pre' ? esc(cardDay(y.g.date)) : `${esc(post ? teamNick(w.code) : 'Live')} ${Math.max(a.score, h.score)}-${Math.min(a.score, h.score)}`}</b><span>${phase(y.g) === 'pre' ? `at ${esc(teamShort(h.code))}` : post && w === a ? 'on the road' : ''}</span></a></li>`; }).join('')}</ul>`;
const seriesPanel = x => `<article class="series"><div class="versus scored">${x.codes.map((c, i) => `<a class="half ${x.over ? (x.wins[i] === 4 ? 'winner' : 'lost') : ''}" href="#team/${c}" style="${teamStyle(c)}">${img(logo(c), 'mark')}<b>${x.wins[i]}</b><small>${esc(teamNick(c))}</small></a>`).join('')}<span class="when">${esc(seriesCall(x))}</span></div>${seriesGames(x)}<p class="line">${makeButton('series', { key: x.round + x.codes.join('-') }, 'Graphic')}</p></article>`;

/* Who would play who today. 7 and 8 still have to get through the play-in, so they're marked "for now". */
const todayPairs = conf => { const b = bracket(conf); return b && [[0, 7], [3, 4], [2, 5], [1, 6]].map(([x, y]) => [b[x], b[y]]); };
function playoffsPage() {
  loadSeries();
  if (playoffsOn()) {
    const rounds = [...new Set(SERIES.list.map(x => x.round))];
    return `<section class="block first">${headline('The playoffs', { lines: 2, max: 260, tag: 'h1' })}${standingsViews('playoffs')}</section>${rounds.map(n => `<section class="block"><h2 class="mid">${ROUNDS[n]}</h2></section><div class="series-list">${SERIES.list.filter(x => x.round === n).map(seriesPanel).join('')}</div>`).join('')}${SERIES.down ? staleNote(SERIES.at) : ''}<p class="note block">Scores from ESPN.</p>`;
  }
  const b = bracket(state.conf), pick = `<div class="pick" role="group" aria-label="Conference">${['East', 'West'].map(c => `<button data-conf="${c}" aria-pressed="${c === state.conf}">${c}</button>`).join('')}</div>`, views = standingsViews('playoffs'), top = extra => `<section class="block first">${headline('If the playoffs started today', { lines: 3, max: 210, tag: 'h1' })}${extra}</section>`;
  if (!b) return top(pick + views + `<p class="wait">${state.standingError ? "ESPN's standings feed isn't answering." : 'Loading standings'}</p>`);
  const half = (r, low) => `<a class="half" href="#team/${r.code}" style="${teamStyle(r.code)}">${img(logo(r.code), 'mark')}<b>${esc(teamShort(r.code))}</b><small>${ordinal(Number(r.playoffSeed))}${low ? ', for now' : `, ${esc(r.overall)}`}</small></a>`;
  const match = (x, y, when) => `<div class="versus">${x}${y}<span class="when">${when}</span></div>`;
  const back = r => (r.gamesBehind === '-' ? 0 : Number(r.gamesBehind)), diff = (x, y) => { const d = back(b[y]) - back(b[x]); return d ? `${d} ${d === 1 ? 'game' : 'games'} apart` : 'Tied'; };
  return `${top(pick + views + '<p class="say">It changes every night, until the real thing starts.</p>')}<div class="games">${todayPairs(state.conf).map(([x, y]) => match(half(x), half(y, Number(y.playoffSeed) > 6), 'Round one')).join('')}</div><section class="block tight"><p class="line">${makeButton('today', { conf: state.conf })}</p></section>
<section class="block"><h2 class="mid">The play-in</h2><p class="say">The 7-8 winner is the 7 seed. The loser gets one more shot at the 8 seed, against the 9-10 winner.</p></section><div class="games">${match(half(b[6]), half(b[7]), diff(6, 7))}${match(half(b[8]), half(b[9]), diff(8, 9))}</div>
<section class="block"><h2 class="mid">The cut lines</h2><div class="stats">${bigStat(Math.max(0, back(b[6]) - back(b[5])), `Games between 6th (${teamShort(b[5].code)}) and 7th (${teamShort(b[6].code)})`)}${bigStat(Math.max(0, back(b[10]) - back(b[9])), `Games between 10th (${teamShort(b[9].code)}) and 11th (${teamShort(b[10].code)})`)}</div>
<p class="note">Seeds from ESPN, which breaks ties for us.</p></section>`;
}
/* Home page: the bracket in one row, from January until the playoffs end. Once they start it's the series still going. */
function playoffsHome() {
  if (playoffWindow()) loadSeries();
  if (playoffsOn()) { const live = SERIES.list.filter(x => !x.over), show = live.length ? live : SERIES.list.slice(0, 1); return `<section class="block">${headline('The playoffs', { lines: 1, max: 150 })}</section><div class="series-list">${show.slice(0, 4).map(seriesPanel).join('')}</div><section class="block tight"><p class="line"><a href="#playoffs">Every series</a></p></section>`; }
  const pairs = ['East', 'West'].map(c => [c, todayPairs(c)]); if (pairs.some(p => !p[1]) || !/-0[1-4]-/.test(gameDay()) || Object.values(state.standings).some(r => Number(r.wins) + Number(r.losses) < 20)) return '';
  return `<section class="block">${headline('If the playoffs started today', { lines: 2, max: 150 })}</section><div class="today-pairs">${pairs.map(([c, l]) => `<div><h3>${c}</h3>${l.map(p => `<p>${p.map(r => `<a href="#team/${r.code}" style="${teamStyle(r.code)}" aria-label="${esc(`${ordinal(Number(r.playoffSeed))} ${teamNick(r.code)}`)}"><i>${esc(r.playoffSeed)}</i>${img(logo(r.code), '', '')}</a>`).join('')}</p>`).join('')}</div>`).join('')}</div><section class="block tight"><p class="line"><a href="#playoffs">See the matchups</a></p></section>`;
}
const playoffGames = code => (SERIES.list || []).filter(x => x.codes.includes(code)).flatMap(x => x.games.map(y => y.g)).sort((a, b) => a.date.localeCompare(b.date));
/* A team's own page during the playoffs. */
function seriesBlock(code) {
  if (playoffWindow()) loadSeries(); const x = SERIES.list?.find(y => y.codes.includes(code)); if (!x) return '';
  return `<section class="block"><h2 class="mid">${ROUNDS[x.round]}</h2></section><div class="series-list">${seriesPanel(x)}</div>`;
}

if (typeof GRAPHICS !== 'undefined') {
  GRAPHICS.today = async a => {
    const conf = a.conf === 'West' ? 'West' : 'East', pairs = needRows(todayPairs(conf) || [], "The standings aren't loading right now."), h = pickHead(a, [], 'If the playoffs started today');
    return { name: `playoffs-today-${conf}`, heads: h, options: [['conf', conf, [['East', 'East'], ['West', 'West']]]], roll: [['today', { ...a, conf: 'East' }], ['today', { ...a, conf: 'West' }]], paint: gamesCard({ title: h.head, sub: `${conf}, ${dayName(gameDay(), { month: 'long', day: 'numeric' })}`, games: pairs.map(([x, y]) => ({ away: x.code, home: y.code, awayText: String(x.playoffSeed), homeText: String(y.playoffSeed) })), note: `7 and 8 still have the play-in. Standings: ESPN  ·  @tipofftalk` }) };
  };
  GRAPHICS.series = async a => {
    await loadSeries(); const x = SERIES.list?.find(y => y.round + y.codes.join('-') === a.key); if (!x) throw miss("That series isn't loading right now.");
    const [p, q] = x.codes, h = pickHead(a, [], seriesCall(x)), rows = x.games.filter(y => phase(y.g) === 'post').map(y => { const [l, r] = [p, q].map(c => y.s.find(t => t.code === c)); return [`Game ${y.n}`, String(l.score), String(r.score), l.won, r.won]; });
    return { name: `series-${p}-${q}`, heads: h, paint: rows.length ? versusCard({ crest: true, name: teamNick(p), team: p }, { crest: true, name: teamNick(q), team: q }, h.head, rows, `${x.conf ? x.conf + ', ' : ''}${ROUNDS[x.round].toLowerCase()}. ${ESPN_LINE}`) : factCard(p, q, { head: `${teamNick(p)} vs ${teamNick(q)}`, rows: [], note: `${ROUNDS[x.round]}. ${ESPN_LINE}` }) };
  };
}
