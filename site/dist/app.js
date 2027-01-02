/* Pages: home, scores, game, teams, standings, news, saved, search. */
const state = {
  page: 'home', arg: '', date: gameDay(), games: null, scoreError: false, today: null, todayError: false, news: null, standings: null, standingError: false,
  conf: 'East', teamQuery: '', fav: savedTeams(), savedStories: savedStories(), game: {},
};

/* Live feeds */
const scoreboard = date => fetchJSON(`${api}/scoreboard?dates=${date.replaceAll('-', '')}&limit=100`, d => FEED_OK.scores(d, date)).then(d => d.events);
async function refreshToday() {
  const finals = l => (l || []).filter(g => phase(g) === 'post').length, before = finals(state.today), had = !!state.today;
  const day = gameDay();
  try { state.today = await scoreboard(day); Object.assign(state, { todayError: false, todayAt: Date.now(), todayFor: day }); }
  catch { if (state.todayFor !== day) { state.today = []; state.todayAt = 0; } state.todayError = true; } // last night's games never pass for tonight's
  if (had && finals(state.today) !== before) refreshBest();
  if (state.page === 'home') state.fav.length ? render() : swap('tonight', tonight());
  if (state.page === 'team' && state.today.some(g => sides(g).some(s => s.code === state.arg))) render();
  if (state.page === 'play' && state.arg === 'picks') { gradeWith(state.today); render(); }
}
/* The top scorer from the last finished night. */
async function refreshBest() {
  for (const back of [0, 1, 2]) {
    const day = gameDay(new Date(Date.now() - back * 864e5));
    try {
      const games = back ? await scoreboard(day) : state.today || await scoreboard(day);
      if (!games.length || games.some(g => phase(g) !== 'post' && !/postponed|canceled/i.test(gameLabel(g)))) continue;
      const all = games.flatMap(g => (g.competitions[0].competitors || []).map(c => { const l = c.leaders?.find(x => x.name === 'points')?.leaders?.[0], me = teamById(c.team?.id)?.[0]; return l && me && { id: String(l.athlete.id), name: l.athlete.displayName, head: l.athlete.headshot, pts: Number(l.value ?? l.displayValue), team: me, game: g, day }; })).filter(p => p?.pts);
      if (!all.length) continue;
      state.best = all.sort((a, b) => b.pts - a.pts)[0];
      if (state.page === 'home') render();
      return;
    } catch {}
  }
}
async function refreshScores(date = state.date, quiet) {
  state.date = date; state.scoreError = false;
  if (!quiet) { state.games = null; if (state.page === 'scores') render(); }
  try { const games = await scoreboard(date); if (state.date !== date) return; state.games = games; state.gamesAt = Date.now(); }
  catch { if (state.date !== date) return; state.scoreError = true; state.games ??= []; }
  if (state.page === 'scores') render();
}
/* No betting or fantasy content on TipoffTalk. */
const unsafeStory = a => /\b(betting|bets?|wager|sportsbook|prop bet|fantasy|odds|gambl\w*|parlay|moneyline|spread picks|point spread|against the spread|[\d.]+[- ]point (under)?(dogs?|favou?rites?))\b/i.test([a.headline, a.description, a.type, a.links?.web?.href].join(' '));
/* Roundups and TV business aren't stories a fan came for. */
const dullStory = a => /\b(buzz|roundup|tracker|power rankings|live updates|latest on|how to watch|RSNs?|media rights|broadcast\w*|lawsuit|legal|ownership|sale of)\b/i.test(a.headline || '');
function story(a) {
  const cats = a.categories || [], own = type => cats.filter(c => c.type === type);
  const photo = (a.images || []).filter(i => i.width >= 1000 && /\.(jpe?g|png)/i.test(i.url)).sort((x, y) => y.width - x.width)[0];
  const named = teams.filter(t => new RegExp(`\\b${teamNick(t[0])}\\b`).test(a.headline || '')).sort((x, y) => a.headline.indexOf(teamNick(x[0])) - a.headline.indexOf(teamNick(y[0])));
  const tagged = own('team').map(c => teamById(c.teamId)).filter(Boolean);
  const player = own('athlete').map(c => c.description).find(n => (a.headline || '').includes(n)) || '';
  const team = named[0] || (tagged.length <= 2 ? tagged[0] : null) || teamData(leaguePlayer(player)?.team);
  return { id: String(a.id), title: a.headline, date: a.published || a.lastModified, url: safeUrl(a.links?.web?.href), type: a.type, team: team?.[0] || '', player, photo: photo?.url || '', credit: photo?.credit || '' };
}
const cleanStories = d => (d.articles || []).filter(a => a.headline && !['Media', 'Preview'].includes(a.type) && !/\/wnba\//.test(a.links?.web?.href || '') && !unsafeStory(a) && !dullStory(a)).map(story);
/* League-wide stories are tagged with every team. A team page only wants stories about that team. */
const teamStories = (d, id) => cleanStories({ articles: (d.articles || []).filter(a => { const ids = (a.categories || []).filter(c => c.type === 'team').map(c => c.teamId); return ids.length <= 3 && ids.includes(id); }) });
async function refreshNews() {
  try { state.news = cleanStories(await fetchJSON(`${api}/news?limit=40`, FEED_OK.news)); state.newsError = false; } catch { state.news ??= []; state.newsError = true; }
  if (['home', 'news'].includes(state.page)) render();
}
async function refreshStandings() {
  try {
    const d = await fetchJSON('https://site.web.api.espn.com/apis/v2/sports/basketball/nba/standings');
    const rows = (d.children || []).flatMap(c => (c.standings?.entries || []).map(e => ({ code: teamById(e.team?.id)?.[0], ...record(e.stats) }))).filter(r => r.code);
    if (!FEED_OK.standings(rows)) throw new Error('Feed changed shape');
    state.standings = Object.fromEntries(rows.map(r => [r.code, r])); state.standingError = false; state.standingsAt = Date.now();
  } catch { state.standings ??= {}; state.standingError = true; }
  if (['home', 'standings', 'teams', 'team', 'awards', 'playoffs'].includes(state.page)) render();
}

/* Stories */
const lastName = name => name.replace(/\s+(Jr\.?|Sr\.?|II|III|IV)$/i, '').split(' ').pop();
function paintTitle(a) {
  let html = esc(a.title);
  const word = [a.player && lastName(a.player), a.team && teamNick(a.team)].find(w => w && html.includes(w));
  return word ? html.replace(word, `<em>${word}</em>`) : html;
}
function storySlide(a, tag = 'h2') {
  return `<article class="slide ${a.photo ? '' : 'no-photo'}" style="${teamStyle(a.team)}">${a.photo ? img(a.photo, 'photo') : a.team ? img(logo(a.team), 'crest') : ''}<i class="rise"></i>
<div class="copy"><a href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">${headline(paintTitle(a), { lines: innerWidth < 760 ? 5 : 3, max: innerWidth < 760 ? 150 : 124, tag })}</a>
<p class="line"><a href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">Read on ESPN</a><button data-save="${esc(a.id)}">${isSaved(a.id) ? 'Saved' : 'Save'}</button></p>
<small class="credit">${esc([shortDate(a.date), a.credit && (/^photo/i.test(a.credit) ? a.credit : 'Photo: ' + a.credit)].filter(Boolean).join(' · '))}</small></div></article>`;
}
const storyLine = a => `<article class="headline-row" style="${teamStyle(a.team)}"><a href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">${paintTitle(a)}</a><small>${esc(shortDate(a.date))} · ESPN<button data-save="${esc(a.id)}">${isSaved(a.id) ? 'Saved' : 'Save'}</button></small></article>`;
const isSaved = id => state.savedStories.some(a => a.id === id);

/* Games */
const sides = g => [...(g.competitions?.[0]?.competitors || [])].sort(a => (a.homeAway === 'away' ? -1 : 1)).map((c, i, all) => ({ code: teamById(c.team?.id)?.[0] || c.team?.abbreviation, score: pointsOf(c), won: c.winner ?? (phase(g) === 'post' && all.every(x => x === c || pointsOf(c) > pointsOf(x))), record: c.records?.find(r => r.type === 'total' || r.name === 'overall')?.summary || '', home: c.homeAway === 'home' }));
/* ESPN marks a postponed game as finished, 0-0. It isn't. */
const calledOff = g => /postponed|canceled|cancelled/i.test((g.competitions?.[0]?.status || g.status)?.type?.description || '');
const phase = g => { const t = (g.competitions?.[0]?.status || g.status)?.type || {}; return calledOff(g) ? 'pre' : t.state || 'pre'; };
function gameLabel(g) {
  const type = (g.competitions?.[0]?.status || g.status)?.type || {};
  if (phase(g) === 'pre') return /postponed|canceled/i.test(type.description || '') ? type.description : g.timeValid === false ? 'Time TBD' : tipTime(g.date);
  return phase(g) === 'in' ? `Live · ${String(type.shortDetail || '').split(' - ').reverse().join(' ')}` : type.shortDetail || 'Final';
}
function versus(g, big) {
  const pre = phase(g) === 'pre';
  return `<a class="versus ${big ? 'big' : ''} ${pre ? '' : 'scored'}" href="#game/${esc(g.id)}" aria-label="${esc(sides(g).map(s => teamNick(s.code) + (pre ? '' : ' ' + s.score)).join(' at '))}, ${esc(gameLabel(g))}">${sides(g).map(s => `<span class="half ${phase(g) === 'post' && !s.won ? 'lost' : phase(g) === 'post' ? 'winner' : ''}" style="${teamStyle(s.code)}">${img(logo(s.code), 'mark')}<b>${pre ? esc(teamShort(s.code)) : s.score}</b><small>${esc(pre ? s.record : teamNick(s.code))}</small></span>`).join('')}<span class="when ${phase(g) === 'in' ? 'live' : ''}">${esc(gameLabel(g))}</span></a>`;
}
/* The same game from today's live scores, when we have it. */
const liveCopy = g => state.today?.find(x => x.id === g.id) || g;
const wins = s => Number(s.record.split('-')[0]) || 0;
function featuredGame(games) {
  const live = games.filter(g => phase(g) === 'in'), next = games.filter(g => phase(g) === 'pre');
  const close = g => Math.abs(sides(g)[0].score - sides(g)[1].score), quality = g => sides(g).reduce((n, s) => n + wins(s), 0);
  return (live.length ? live : next.length ? next : games).toSorted((a, b) => (live.length || !next.length ? close(a) - close(b) : quality(b) - quality(a)))[0];
}
/* One game in one row. Before tipoff each side is a button: tap who wins. */
function slimGame(g) {
  const pre = phase(g) === 'pre', open = pre && canPick(g), mine = PLAY.picks[g.id]?.pick;
  const side = s => `${img(logo(s.code), 'by')}<b>${esc(teamShort(s.code))}<small>${pre ? esc(s.record || '') : ''}</small></b>${pre ? '' : `<strong>${esc(s.score)}</strong>`}`;
  const look = s => `style="${teamStyle(s.code)}" class="${(mine && pre && mine !== s.code) || (phase(g) === 'post' && !s.won) ? 'dim' : ''}"`;
  return `<li class="slim ${pre ? '' : 'on'}">${sides(g).map(s => (open ? `<button ${look(s)} data-game="${esc(g.id)}" data-side="${s.code}" aria-pressed="${mine === s.code}" aria-label="${esc(teamNick(s.code))} win">${side(s)}</button>` : `<a ${look(s)} href="#game/${esc(g.id)}">${side(s)}</a>`)).join('')}<a class="when ${phase(g) === 'in' ? 'live' : ''}" href="#game/${esc(g.id)}" aria-label="${esc(gameLabel(g))}. Open ${esc(sides(g).map(s => teamNick(s.code)).join(' at '))}">${esc(phase(g) === 'in' ? gameLabel(g).replace(/^Live · /, '') : gameLabel(g))}</a></li>`;
}
function tonight() {
  if (!state.today) return `<section class="block" id="tonight"><p class="wait">Loading tonight's games</p></section>`;
  if (!state.today.length) return `<section class="block" id="tonight">${headline(state.todayError ? 'Scores are down' : 'No games today', { lines: 1, max: 220 })}<p class="line"><a href="#scores">See other days</a></p></section>`;
  const own = g => (sides(g).some(s => s.code === state.fav[0]) ? 0 : 1), games = [...state.today].sort((a, b) => own(a) - own(b) || ['in', 'pre', 'post'].indexOf(phase(a)) - ['in', 'pre', 'post'].indexOf(phase(b)) || a.date.localeCompare(b.date)), open = games.some(g => phase(g) === 'pre' && canPick(g)), r = picksRecord(), called = games.filter(g => PLAY.picks[g.id]).length;
  return `<section class="block tonight" id="tonight"><header>${headline(games.every(g => phase(g) === 'post') ? 'Final' : 'Tonight', { lines: 1, max: 150 })}<p>${open ? 'Tap who wins' : r.w + r.l ? `Your calls: ${r.w}-${r.l}` : ''}</p></header><ol class="slims">${games.map(slimGame).join('')}</ol>${state.todayError ? staleNote(state.todayAt) : ''}${called ? `<p class="line"><a href="#play/picks">You called ${called} of ${games.length}${r.w + r.l ? `. You're ${r.w}-${r.l}` : ''}</a></p>` : ''}</section>`;
}
/* Straight to the graphics people make most. */
const makeSomething = () => `<section class="block">${headline('Make something', { lines: 2, max: 150 })}<ul class="makes"><li><a href="#rank"><b>Make your list</b><small>Top 10, tier list, starting five</small></a></li><li><a href="#blind"><b>Blind résumé</b><small>Player A or B? Then the reveal</small></a></li><li><a href="#remember"><b>Remember when</b><small>Type a memory, get the real numbers</small></a></li><li><a href="#ever"><b>Has anyone ever?</b><small>Type a stat line, see who's done it</small></a></li><li><a href="#onthisday"><b>On this day</b><small>30 years of huge nights, any date</small></a></li><li><a href="#rivals"><b>Who owns who?</b><small>Any two teams since 1993</small></a></li><li><a href="#vault"><b>The Vault</b><small>The biggest games since 1993</small></a></li><li><a href="#levelup"><b>Who leveled up</b><small>Every month's risers, as a full carousel</small></a></li><li><button id="make-last5"><b>His last 5</b><small>Pick a player</small></button></li><li><a href="#pickgames"><b>His biggest games</b><small>Any player, any year, playoffs too</small></a></li><li><a href="#versus"><b>Player vs player</b><small>Any two, any era, any age</small></a></li><li><a href="#trade"><b>A trade</b><small>Type a name. We check the rules.</small></a></li><li><a href="#board"><b>The Board</b><small>Live streaks and who's about to pass who</small></a></li></ul></section>`;
const lastFiveRows = q => (q ? findPeople(q, SAV.currentData) : [...SAV.currentData].filter(p => p.gp >= 5).sort((a, b) => b.ppg - a.ppg)).slice(0, 8).map(p => `<button class="search-item" data-last5="${esc(p.id)}">${p.head ? img(tilePhoto(p.head, 200), '', '') : ''}${esc(p.name)}<small>${esc(p.team)}</small></button>`).join('') || '<p class="wait">Nobody by that name this season.</p>';
function lastFivePick() { dialog('Whose last 5?', `<input id="last5-search" class="find" type="search" autocomplete="off" placeholder="Player" aria-label="Find a player"><div id="last5-results">${lastFiveRows('')}</div>`); $('#last5-search').focus(); }
/* One player, one huge number */
function statSlide(p, { kicker, href = `#savant/${p.id}`, tag = 'h2', make = ['form', { id: p.id }], more = '' } = {}) {
  return `<section class="slide star" style="${teamStyle(p.colors || p.team)}">${p.oldTeam ? '' : img(logo(p.team), 'crest')}${cutout(p)}<i class="rise"></i>
<div class="copy"><p class="kicker">${esc(kicker)}</p><a href="${href}">${headline(esc(p.name), { lines: 2, max: 170, tag })}</a>${SAV.year === SEASON ? hurtTag(p.name, true) : ''}
<div class="mega"><b>${savFmt(p.ppg)}</b><small>Points<br>a game</small></div><div class="stats">${bigStat(savFmt(p.rpg), 'Rebounds')}${bigStat(savFmt(p.apg), 'Assists')}${Number.isFinite(p.ts) || !p.all ? bigStat(savFmt(p.ts, true), 'True shooting') : bigStat(savFmt(p.fgPct, true), 'Field goals')}</div>${make ? `<p class="line">${makeButton(...make)}${more}${more ? shareButton() : ''}</p>` : ''}</div></section>`;
}

/* On a phone the name and the number both fit on the first screen. */
const heroMax = () => (innerWidth < 760 ? 116 : 170);
function bestSlide() {
  const p = state.best;
  if (!p) return '';
  const s = sides(p.game), me = s.find(x => x.code === p.team), them = s.find(x => x.code !== p.team);
  return `<section class="slide star best" style="${teamStyle(p.team)}">${img(logo(p.team), 'crest')}${cutout(p)}<i class="rise"></i><div class="copy"><p class="kicker">Best of ${esc(dayName(p.day))} night</p><a href="#game/${esc(p.game.id)}"><div class="mega"><b>${p.pts}</b><small>Points ${me.home ? 'vs' : 'at'}<br>${esc(teamShort(them.code))}</small></div>${headline(esc(p.name), { lines: 2, max: heroMax() })}</a><p class="line">${makeButton('receipt', { id: p.game.id, who: p.id }, 'Make this a graphic')}</p></div></section>`;
}
const teamPanel = t => `<a class="team-panel" href="#team/${t[0]}" style="${teamStyle(t[0])}">${img(logo(t[0]), 'mark')}<b>${esc(teamShort(t[0]))}</b><small>${esc(state.standings?.[t[0]]?.overall || '')}</small></a>`;

/* The team you follow opens the home page: last result, who is out, what is next. */
const loadMyTeam = () => { if (state.fav[0]) loadTeam(state.fav[0]); };
function myTeam() {
  const code = state.fav[0], page = TEAM_PAGES[code];
  if (!code) return '';
  const nick = teamNick(code), s = state.standings?.[code], games = (page?.games || []).map(liveCopy), me = g => sides(g).find(x => x.code === code), them = g => sides(g).find(x => x.code !== code);
  const last = games.filter(g => phase(g) === 'post').pop(), next = games.find(g => phase(g) !== 'post');
  const star = SAV.currentData.filter(p => p.team === code && p.gp >= 5 && hurtOf(p.name)?.kind !== 'out').sort((a, b) => b.ppg - a.ppg)[0], outs = hurtOn(code);
  const ago = last && Math.round((Date.parse(gameDay()) - Date.parse(localDate(new Date(last.date)))) / 864e5);
  return `<section class="slide star mine" style="${teamStyle(code)}">${img(logo(code), 'crest')}${star ? cutout(star) : ''}<i class="rise"></i><div class="copy"><p class="kicker">Your team${s ? `. ${esc(s.overall)}, ${ordinal(Number(s.playoffSeed))} in the ${teamData(code)[2]}` : ''}</p><a href="#team/${code}">${headline(esc(nick), { lines: 1, max: 200 })}</a>
${last ? `<div class="mega score"><b>${me(last).score}-${them(last).score}</b></div><p class="line"><a href="#game/${esc(last.id)}">${me(last).won ? 'Beat' : 'Lost to'} the ${esc(teamNick(them(last).code))} ${ago === 0 ? 'today' : ago === 1 ? 'last night' : esc(dayName(localDate(new Date(last.date)), ago < 7 ? undefined : { month: 'short', day: 'numeric' }))}</a></p>` : page?.games === undefined ? '<p class="say">Loading their last game.</p>' : ''}</div></section>
<div style="${teamStyle(code)}">${next && !state.today?.includes(next) ? `<section class="block">${headline(phase(next) === 'in' ? 'On right now' : localDate(new Date(next.date)) === gameDay() ? 'Tonight' : `Next: ${esc(dayName(localDate(new Date(next.date)), Date.parse(next.date) - Date.now() < 6 * 864e5 ? undefined : { month: 'short', day: 'numeric' }))}`, { lines: 1, max: 260 })}${versus(next, true)}</section>` : ''}
${outs.length ? `<section class="block"><h2 class="mid">${outTitle(outs)}</h2>${hurtList(outs.slice(0, 3))}${outs.length > 3 ? `<p class="line"><a href="#team/${code}">See all ${outs.length}</a></p>` : ''}</section>` : ''}</div>`;
}

/* The top of the home page: your pinned lead from featured.js, or the best game of the last finished night. */
function leadSlide() {
  const l = HOME_LEAD;
  if (l) return `<section class="slide ${l.photo ? '' : 'no-photo'}" style="${teamStyle(l.team)}">${l.photo ? img(l.photo, 'photo') : img(logo(l.team), 'crest')}<i class="rise"></i><div class="copy">${headline(esc(l.headline), { lines: innerWidth < 760 ? 4 : 3, max: 190 })}${l.take ? `<p class="say">${esc(l.take)}</p>` : ''}${l.link ? `<p class="line"><a href="${esc(l.link.startsWith('#') ? l.link : safeUrl(l.link))}">${esc(l.linkText || 'See more')}</a></p>` : ''}${l.credit ? `<small class="credit">${esc(l.credit)}</small>` : ''}</div></section>`;
  if (state.best) return bestSlide();
  const leader = leagueLeaders('ppg')[0];
  return leader ? statSlide(leader, { kicker: 'Leading the league in scoring' }) : '<section class="slide loading"></section>';
}
function home() {
  const mine = part(myTeam), order = [...teams].sort((a, b) => state.fav.includes(b[0]) - state.fav.includes(a[0]));
  return `<h1 class="sr">TipoffTalk</h1>
${part(() => habitHome(mine || part(leadSlide)))}
${part(tonight)}
${mine ? part(leadSlide) : ''}
${part(playoffsHome)}
${part(() => dayHome())}
${makeSomething()}
${igSection() || ''}${followUs()}
<section class="block">${headline(mine ? 'All 30' : 'Your team?', { lines: 1, max: 170 })}${mine ? '' : '<p class="say">Pick one and tap Follow. This page opens on them from then on.</p>'}</section><div class="team-row" data-keep="teams">${order.map(teamPanel).join('')}</div>`;
}

function scorePage() {
  const shift = n => { const d = new Date(state.date + 'T12:00:00'); d.setDate(d.getDate() + n); return new Intl.DateTimeFormat('en-CA').format(d); };
  const title = state.date === gameDay() ? 'Today' : state.date === gameDay(new Date(Date.now() - 864e5)) ? 'Yesterday' : dayName(state.date);
  const games = state.games && [...state.games].sort((a, b) => ['in', 'pre', 'post'].indexOf(phase(a)) - ['in', 'pre', 'post'].indexOf(phase(b)));
  const biggest = games?.some(g => phase(g) === 'post') && !games.some(g => phase(g) === 'in') ? part(() => nightBlock(state.date)) : '';
  return `<section class="block first">${headline(title, { lines: 1, max: 260, tag: 'h1' })}<div class="day"><button data-day="${shift(-1)}">${dayName(shift(-1), { weekday: 'short' })}</button><label><span>${dayName(state.date, { month: 'long', day: 'numeric' })}</span><input type="date" id="gamedate" value="${state.date}" aria-label="Pick a date"></label><button data-day="${shift(1)}">${dayName(shift(1), { weekday: 'short' })}</button></div></section>
${!games ? '<p class="wait">Loading games</p>' : games.length ? `${state.scoreError ? staleNote(state.gamesAt) : ''}${biggest}<div class="games">${games.map(g => versus(g)).join('')}</div><section class="block"><p class="line">${makeButton('scores')}${shareButton()}</p></section>` : state.scoreError ? empty('Scores are down', "ESPN's score feed isn't answering. Try again in a minute.") : empty('No games', 'Nobody plays this day. Try another one.')}`;
}

const standingsViews = on => `<div class="pick views">${[['standings', 'Table'], ['playoffs', playoffsOn() ? 'Playoffs' : 'Playoffs today']].map(([p, l]) => `<a href="#${p}" ${p === on ? 'aria-current="page"' : ''}>${l}</a>`).join('')}</div>`;
function standingsPage() {
  const rows = Object.values(state.standings || {}).filter(r => teamData(r.code)[2] === state.conf).sort((a, b) => a.playoffSeed - b.playoffSeed);
  return `<section class="block first">${headline(`The ${state.conf}`, { lines: 1, max: 260, tag: 'h1' })}<div class="pick" role="group" aria-label="Conference">${['East', 'West'].map(c => `<button data-conf="${c}" aria-pressed="${c === state.conf}">${c}</button>`).join('')}</div>${standingsViews('standings')}</section>
${rows.length ? `<ol class="ranks">${rows.map((r, i) => `<li style="${teamStyle(r.code)}">${i === 6 ? '<p>Play-in</p>' : i === 10 ? '<p>Outside looking in</p>' : ''}<a href="#team/${r.code}"><i>${esc(r.playoffSeed)}</i>${img(logo(r.code), 'mark')}<b>${esc(teamNick(r.code))}</b><span>${esc(r.wins)}-${esc(r.losses)}</span><small>${esc(r.streak)}</small><small class="back">${r.gamesBehind === '-' || !r.gamesBehind ? 'First' : esc(r.gamesBehind) + ' back'}</small></a></li>`).join('')}</ol><section class="block">${state.standingError ? staleNote(state.standingsAt) : ''}<p class="line">${makeButton('standings', { conf: state.conf })}</p></section>` : state.standingError ? empty('Standings are down', "ESPN's feed isn't answering. Try again in a minute.") : '<p class="wait">Loading standings</p>'}`;
}

const filteredTeams = () => teams.filter(t => t.join(' ').toLowerCase().includes(state.teamQuery.trim().toLowerCase())).sort((a, b) => state.fav.includes(b[0]) - state.fav.includes(a[0]));
const teamGrid = () => filteredTeams().map(teamPanel).join('') || empty('No team by that name', 'Check the spelling.');
const teamsPage = () => `<section class="block first">${headline('All 30', { lines: 1, max: 300, tag: 'h1' })}<input class="find" id="team-search" type="search" placeholder="Find a team" aria-label="Find a team" value="${esc(state.teamQuery)}"></section><div class="team-grid" id="team-results">${teamGrid()}</div>`;

function newsPage() {
  const list = state.news || [], slides = list.filter(a => a.photo).slice(0, 1), rest = list.filter(a => !slides.includes(a)).slice(0, 8);
  if (!state.news) return '<section class="slide loading"></section>';
  if (!list.length) return `<div class="under-top"></div>${empty('News is down', "ESPN's feed isn't answering. Try again in a minute.")}`;
  return `<h1 class="sr">NBA news</h1>${slides.map(a => storySlide(a)).join('')}${rest.length ? `<section class="block">${headline('Around the league', { lines: 2, max: 220 })}${rest.map(storyLine).join('')}</section>` : ''}`;
}
function savedPage() {
  return `<section class="block first">${headline('Saved', { lines: 1, max: 260, tag: 'h1' })}${state.savedStories.length ? state.savedStories.map(storyLine).join('') : '<p class="note">Tap Save on a story and it lands here. Saved on this phone or computer only.</p>'}</section>
${state.fav.length ? `<section class="block"><h2 class="mid">Teams you follow</h2></section><div class="team-grid">${state.fav.map(c => teamPanel(teamData(c))).join('')}</div>` : '<section class="block"><p class="note">Follow a team from its page and it moves to the front everywhere.</p></section>'}`;
}

function dialog(title, body, style = '') { const d = $('#dialog'); d.style.cssText = style; $('#dialog-title').textContent = title; $('#dialog-body').innerHTML = body; if (!d.open) { sheetOpened(); d.showModal(); } }

/* Back closes a pop-up or the menu instead of leaving the page, and going back to a page puts you where you were.
   An open pop-up is its own step in the browser's history, marked { sheet }. Each page's step remembers how far down you were. */
history.scrollRestoration = 'manual';
let routed = false, leaving = false, wantY = 0, wantUntil = 0, nextUrl = '', saveY = 0;
const sheetOpened = () => { if (!history.state?.sheet) history.pushState({ sheet: 1 }, ''); };
function setMenu(open) {
  const was = document.body.classList.contains('menu-open'); if (was === open) return;
  document.body.classList.toggle('menu-open', open);
  const m = $('#menu'); m.setAttribute('aria-expanded', open); m.textContent = open ? 'Close' : 'Menu';
  $('#main').inert = open; $('footer').inert = open;
}
const closeSheets = () => { setMenu(false); if ($('#dialog').open) $('#dialog').close(); setTimeout(() => { leaving = false; }, 60); };
const backOut = () => { if (history.state?.sheet) history.back(); else closeSheets(); };
/* Changes the address without adding a step. While a pop-up is open it waits, so the page underneath gets it. */
function setUrl(hash) { if (history.state?.sheet) nextUrl = hash; else history.replaceState({ y: Math.round(scrollY) }, '', hash); }
$('#dialog').addEventListener('close', () => { if (!leaving && !document.body.classList.contains('menu-open') && history.state?.sheet) history.back(); });
addEventListener('popstate', () => {
  if (history.state?.sheet) { if (!$('#dialog').open && !document.body.classList.contains('menu-open')) history.replaceState({ y: 0 }, ''); return; }
  closeSheets();
  if (nextUrl) { history.replaceState({ y: Math.round(scrollY) }, '', nextUrl); nextUrl = ''; }
});
/* Pages fill in as data arrives, so keep trying for a few seconds until the page is long enough. */
function goTo(y) { clearTimeout(saveY); wantY = y; wantUntil = Date.now() + 6000; }
function keepPlace() { if (!wantY) return; if (Date.now() > wantUntil) { wantY = 0; return; } scrollTo({ top: wantY, behavior: 'instant' }); if (Math.abs(scrollY - wantY) < 3) setTimeout(() => { wantY = 0; }, 600); }
for (const t of ['wheel', 'touchmove', 'keydown']) addEventListener(t, () => { wantY = 0; }, { passive: true });
addEventListener('scroll', () => { clearTimeout(saveY); if (!wantY) saveY = setTimeout(() => { if (!history.state?.sheet) history.replaceState({ y: Math.round(scrollY) }, ''); }, 180); }, { passive: true });
/* Redrawing the page must not lose the button a keyboard or screen reader is on. */
function holdFocus() {
  const el = document.activeElement; if (!el?.closest('#main') || !/^(A|BUTTON|SELECT|SUMMARY)$/.test(el.tagName)) return null;
  const same = el.id ? '#' + CSS.escape(el.id) : el.tagName + [...el.attributes].filter(a => a.name === 'href' || a.name.startsWith('data-')).map(a => `[${a.name}="${CSS.escape(a.value)}"]`).join('');
  return same === el.tagName ? null : () => $('#main').querySelector(same)?.focus({ preventScroll: true });
}
const PAGE_NAMES = { blind: 'Blind résumé', rank: 'Make your list', ever: 'Has anyone ever?', rivals: 'Who owns who?', vault: 'The Vault', onthisday: 'On this day', levelup: 'Leveled up', remember: 'Remember when', board: 'The Board', desk: 'The Desk', trade: 'Trade machine', news: 'NBA news', rookies: 'Rookie race', awards: '65-game watch', playoffs: 'Playoffs', freeagents: 'Free agents', check: 'Stat check', deadline: 'Trade deadline', swaps: 'Who could we get for him?', moves: 'Latest trades', injuries: "Who's out", tools: 'More', pickgames: 'Pick his games' };
function setTitle() {
  const all = SAV.year === 'all', two = [SAV.player, SAV.opponent].map(id => savPlayer(id)?.name);
  let name = PAGE_NAMES[state.page] || state.page[0].toUpperCase() + state.page.slice(1);
  if (state.page === 'team') name = teamData(state.arg)?.[1];
  else if (state.page === 'savant') name = SAV.mode === 'profile' ? two[0] || 'Savant' : SAV.mode === 'compare' && two[1] ? two.join(' vs ') : all ? 'All-timers' : 'Savant';
  else if (state.page === 'game') { const c = state.game.data?.header?.competitions?.[0], g = c && { competitions: [c] }; name = g && sides(g).length === 2 ? sides(g).map(s => teamNick(s.code) + (phase(g) === 'pre' ? '' : ' ' + s.score)).join(phase(g) === 'pre' ? ' at ' : ', ') : 'Game'; }
  else if (state.page === 'versus') name = versusTitle();
  else if (state.page === 'play') name = PLAY_LINKS.find(l => l[0] === 'play/' + state.arg)?.[1] || 'Play';
  const title = state.page === 'home' ? 'TipoffTalk' : `${name} | TipoffTalk`; if (document.title !== title) document.title = title;
}

/* Which menu item lights up for pages that aren't in the menu. */
const NAV_HOME = { blind: '#savant', rank: '#savant', ever: '#savant', rivals: '#teams', vault: '#savant', onthisday: '#savant', levelup: '#savant', board: '#savant', playoffs: '#standings', deadline: '#trade', swaps: '#trade', freeagents: '#trade', moves: '#trade', versus: '#savant', pickgames: '#savant', remember: '#savant', rookies: '#savant', awards: '#savant', injuries: '#savant', check: '#savant' };
/* Showing pages. The address after # says which page, e.g. #team/TOR */
const pages = { blind: () => blindPage(), rank: () => rankPage(), ever: () => everPage(), home, scores: scorePage, game: () => gamePage(), news: newsPage, savant: () => savantPage(), standings: standingsPage, teams: teamsPage, team: () => teamPage(), trade: () => tradePage(), saved: savedPage, rookies: () => rookiesPage(), awards: () => awardsPage(), playoffs: () => playoffsPage(), freeagents: () => freeAgentsPage(), check: () => checkPage(), deadline: () => deadlinePage(), swaps: () => swapsPage(), moves: () => movesPage(), injuries: () => injuriesPage(), play: () => playPage(), desk: () => deskPage(), board: () => boardPage(), versus: () => versusPage(), pickgames: () => gamesPage(), remember: () => rememberPage(), levelup: () => levelPage(), vault: () => vaultPage(), onthisday: () => dayPage(), rivals: () => rivalsPage() };
function render() {
  const typing = document.activeElement?.closest('#main') && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName) && document.activeElement.type !== 'date' ? { id: document.activeElement.id, value: document.activeElement.value } : null;
  const held = holdFocus(), main = $('#main'), rows = Object.fromEntries($$('[data-keep]').map(el => [el.dataset.keep, el.scrollLeft]));
  main.dataset.page = state.page;
  main.innerHTML = part(pages[state.page], state.page);
  $$('[data-keep]').forEach(el => { el.scrollLeft = rows[el.dataset.keep] || 0; });
  $$('.tabs-big').forEach(el => { const on = el.querySelector('[aria-current], [aria-pressed="true"]'); if (on && (on.offsetLeft < el.scrollLeft || on.offsetLeft + on.offsetWidth > el.scrollLeft + el.clientWidth)) el.scrollLeft = on.offsetLeft - 16; });
  fitHeadlines(); attempt(watchSpots); attempt(setTitle); keepPlace();
  if (held) held();
  // Live data can redraw the page while someone is typing. Give them their words back.
  const box = typing?.value && document.getElementById(typing.id);
  if (box) { box.value = typing.value; box.focus({ preventScroll: true }); box.dispatchEvent(new Event('input', { bubbles: true })); }
}
function swap(id, html) { const el = document.getElementById(id); if (el) { el.outerHTML = html; fitHeadlines(); } }
function route() {
  let address = ''; try { address = decodeURIComponent(location.hash.slice(1)).replace(/[?&](fbclid|igsh|igshid|utm_\w+)=.*$/, ''); } catch {}
  const [asked, ...rest] = address.split('/'), page = asked === 'alltime' ? 'savant' : asked;
  const next = Object.hasOwn(pages, page) ? page : page === 'picks' ? 'teams' : 'home', tabbed = ['team', 'savant'].includes(next), tab = tabbed ? rest[1] || '' : '', arg = tabbed ? rest[0] || '' : rest.join('/');
  const changed = !routed || next !== state.page || arg !== state.arg || (next === 'savant' && (asked === 'alltime') !== (SAV.year === 'all'));
  Object.assign(state, { page: next, arg, tab });
  if (next === 'team' && !teamData(arg)) { location.replace('#teams'); return; }
  routed = true; closeSheets();
  if (next === 'savant') { savScope(asked === 'alltime'); openSavant(arg, tab); if (SAV.year === 'all' && SAV.data.length) allTimeDefaults(); }
  if (next === 'trade') openTrade(arg);
  if (changed) goTo(history.state?.y || 0);
  render();
  if (changed && !wantY) scrollTo({ top: 0, behavior: 'instant' });
  $$('#main-nav a, #tabs a').forEach(a => { const on = a.hash === '#' + next || (next === 'team' && a.hash === '#teams') || (next === 'game' && a.hash === '#scores') || a.hash === NAV_HOME[next]; on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  if (next === 'scores') refreshScores(state.date, !!state.games);
  if (next === 'game') loadGame(arg);
  if (next === 'team') { loadTeam(arg); if (!TOOL.moves) loadMoves(); }
  if (next === 'moves') loadMoves();
  if (next === 'home') loadMyTeam();
  if (next === 'play' && arg === 'picks') gradePicks();
}

document.addEventListener('click', e => {
  const b = e.target.closest('button'), d = b?.dataset, link = e.target.closest('#dialog a, .menu-open .top a');
  // A link inside a pop-up takes the pop-up's place in the history, so Back goes to the page underneath.
  if (link && !e.defaultPrevented) {
    if (link.origin === location.origin && link.pathname === location.pathname && link.hash) { e.preventDefault(); if (link.hash === (location.hash || '#home')) backOut(); else { leaving = true; location.replace(link.hash); closeSheets(); } }
    else if (!link.target) closeSheets();
    return;
  }
  if (!b) return;
  if (d.again !== undefined) { location.reload(); return; }
  if (b.id === 'make-last5') lastFivePick();
  else if (d.last5) openGraphic('form', { id: d.last5 });
  else if (d.save) {
    const a = [...(state.news || []), ...Object.values(TEAM_PAGES).flatMap(t => t.news || []), ...state.savedStories].find(x => x.id === d.save);
    const drop = isSaved(d.save);
    state.savedStories = changeSaved('tt-saved-stories', state.savedStories, l => [...(drop ? [] : [a]), ...l.filter(x => x?.title && x.id !== d.save)].filter(Boolean).slice(0, 100));
    if (state.page === 'saved') render(); else $$(`[data-save="${CSS.escape(d.save)}"]`).forEach(x => { x.textContent = isSaved(d.save) ? 'Saved' : 'Save'; });
  } else if (d.fav) {
    const drop = state.fav.includes(d.fav);
    state.fav = changeSaved('tt-favorite-teams', state.fav, l => [...l.filter(x => teamData(x) && x !== d.fav), ...(drop ? [] : [d.fav])]); if (state.page === 'team') render(); else b.textContent = state.fav.includes(d.fav) ? 'Following' : 'Follow';
  } else if (d.day) refreshScores(d.day);
  else if (d.conf) { state.conf = d.conf; render(); }
  else if (d.share !== undefined) shareText(location.href, b.parentElement.querySelector('.shared') || b.parentElement.appendChild(Object.assign(document.createElement('span'), { className: 'shared', role: 'status' })), document.title);
  else if (b.id === 'menu') { if (document.body.classList.contains('menu-open')) backOut(); else { sheetOpened(); setMenu(true); } }
  else if (['search-open', 'search-top'].includes(b.id)) { setMenu(false); search(); }
  else if (b.id === 'dialog-close') $('#dialog').close();
});
document.addEventListener('input', e => {
  if (e.target.id === 'team-search') { state.teamQuery = e.target.value; $('#team-results').innerHTML = teamGrid(); }
  if (e.target.id === 'last5-search') $('#last5-results').innerHTML = lastFiveRows(e.target.value.trim());
  if (e.target.id === 'global-search') $('#search-results').innerHTML = searchResults(e.target.value);
});
document.addEventListener('change', e => { if (e.target.id === 'gamedate' && e.target.value) refreshScores(e.target.value); });
document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); search(); } if (e.key === 'Escape' && document.body.classList.contains('menu-open')) $('#menu').click(); });
addEventListener('hashchange', route);
/* Another tab followed a team, saved a story or saved a trade: show it here too. habit.js does the same for picks. */
addEventListener('storage', e => {
  if (e.key !== null && !['tt-favorite-teams', 'tt-saved-stories', 'tt-trades'].includes(e.key)) return;
  if (e.key === null) PLAY.picks = {}; // everything was cleared
  Object.assign(state, { fav: savedTeams(), savedStories: savedStories() });
  if (e.key === 'tt-trades' ? state.page === 'trade' : ['home', 'team', 'teams', 'saved', 'news'].includes(state.page)) render();
});

$$('[data-logo]').forEach(i => { i.src = brandLogo(true); });
/* The bar at the top slides away going down and comes back going up. */
let lastY = 0;
addEventListener('scroll', () => { const y = scrollY; if (Math.abs(y - lastY) < 6) return; document.body.classList.toggle('bar-away', y > lastY && y > 160); document.body.classList.toggle('bar-solid', y > 60); lastY = y; }, { passive: true });
if (history.state?.sheet) history.replaceState({ y: history.state.y }, '');
route();
attempt(loadSpots);
refreshLeague().then(() => { if (!['news', 'scores', 'saved'].includes(state.page)) { if (state.page === 'trade') openTrade(state.arg); render(); } });
refreshToday().then(refreshBest); refreshNews(); refreshStandings(); for (const job of [() => refreshInstagram(), () => refreshSavant(), () => loadInjuries()]) attempt(job);
setInterval(() => {
  if (document.hidden) return;
  refreshToday();
  if (Date.now() - TOOL.injuriesAt > 600000) loadInjuries();
  if (Date.now() - (state.standingsAt || 0) > 18e5) refreshStandings();
  if (state.page === 'scores' && (state.date === gameDay() || state.games?.some(g => phase(g) === 'in'))) refreshScores(state.date, true);
  if (state.page === 'game' && state.game.data && phase({ competitions: state.game.data.header?.competitions }) === 'in') loadGame(state.arg);
}, 60000);
/* "Skip to content" moves to the page you're on. As a plain link it would go home. */
document.addEventListener('click', e => { if (e.target.closest('.skip')) { e.preventDefault(); $('#main').focus(); $('#main').scrollIntoView(); } });
