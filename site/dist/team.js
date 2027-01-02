/* Team pages. Every team uses the same code, with its own colours and live data. */
const TEAM_PAGES = {};
async function loadTeam(code) {
  const t = teamData(code), page = (TEAM_PAGES[code] ||= {});
  if (page.at && Date.now() - page.at < 300000) return;
  page.at = Date.now();
  const get = async (key, url, pick, ok) => { try { page[key] = pick(await fetchJSON(url, ok)); page[key + 'Down'] = false; } catch { page[key] ??= null; page[key + 'Down'] = true; page.at = Date.now() - 240000; } }; // a feed that's down gets another try in a minute
  await Promise.all([
    get('games', `${api}/teams/${t[3]}/schedule?season=${SEASON}&seasontype=2`, d => d.events.filter(g => gameOk(g) && !calledOff(g)), FEED_OK.schedule),
    get('ranks', `https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/statistics/byteam?season=${SEASON}&seasontype=2&limit=30`, d => teamRanks(d)[t[3]] || []),
    get('news', `${api}/news?team=${t[3]}&limit=30`, d => teamStories(d, t[3]), FEED_OK.news),
  ]);
  if ((state.page === 'team' && state.arg === code) || (state.page === 'home' && state.fav[0] === code)) render();
}

/* Where each team ranks in the league, worked out from ESPN's team averages. */
const RANKED = [['avgPoints', 'Points a game', 1], ['avgPoints', 'Points allowed', -1, true], ['fieldGoalPct', 'Field goal %', 1], ['threePointFieldGoalPct', 'Three-point %', 1], ['threePointFieldGoalPct', 'Threes allowed %', -1, true], ['avgAssists', 'Assists', 1], ['avgRebounds', 'Rebounds', 1], ['avgTurnovers', 'Turnovers', -1]];
function teamRanks(d) {
  const names = {}; for (const c of d.categories || []) if (c.names) names[c.name] ??= c.names;
  const rows = (d.teams || []).map(t => { const v = { own: {}, opp: {} }; for (const c of t.categories || []) (names[c.name] || []).forEach((n, i) => { const side = v[/^opponent/i.test(c.displayName) ? 'opp' : 'own']; if (c.name !== 'differential') side[n] ??= c.values?.[i]; }); return { id: Number(t.team.id), v }; });
  if (rows.length !== 30) throw new Error('Incomplete team stats');
  return Object.fromEntries(rows.map(r => [r.id, RANKED.map(([k, label, dir, opp]) => { const at = x => x.v[opp ? 'opp' : 'own'][k], mine = at(r); return Number.isFinite(mine) && { label, value: mine.toFixed(1), rank: 1 + rows.filter(x => (at(x) - mine) * dir > 1e-6).length }; }).filter(Boolean)]));
}
function scheduleSection(code, games) {
  if (!games.length) return '';
  const months = Object.groupBy ? Object.groupBy(games, g => localDate(new Date(g.date)).slice(0, 7)) : games.reduce((o, g) => { (o[localDate(new Date(g.date)).slice(0, 7)] ||= []).push(g); return o; }, {}), now = localDate().slice(0, 7);
  return `<section class="block"><h2 class="mid">Full schedule</h2>${Object.keys(months).sort().map(m => `<details ${m === now ? 'open' : ''}><summary>${dayName(m + '-15', { month: 'long' })}</summary><ul class="fixtures">${months[m].map(g => { const a = sides(g).find(x => x.code === code), b = sides(g).find(x => x.code !== code), p = phase(g); if (!a || !b) return ''; return `<li><a href="#game/${esc(g.id)}"><small>${esc(gameDate(g.date))}</small><b>${a.home ? 'vs' : 'at'} ${esc(teamShort(b.code))}</b><span class="${p === 'post' && a.won ? 'won' : ''}">${p === 'pre' ? esc(gameLabel(g)) : `${p === 'post' ? (a.won ? 'W' : 'L') : 'Live'} ${a.score}-${b.score}`}</span></a></li>`; }).join('')}</ul></details>`).join('')}</section>`;
}
/* Who plays where, by minutes. Not an official depth chart. */
function depthSection(roster) {
  const spots = [['Guards', /G/], ['Forwards', /F/], ['Centers', /^C/]], hurt = { has: k => TOOL.hurt?.get(k)?.kind === 'out' };
  const used = new Set(), groups = spots.map(([l, re]) => [l, roster.filter(p => p.stats && !used.has(p.id) && re.test(p.stats.position) && used.add(p.id)).sort((a, b) => b.stats.mpg - a.stats.mpg)]).filter(g => g[1].length);
  return groups.length ? `<section class="block"><h2 class="mid">Who plays</h2><div class="depth">${groups.map(([l, ps]) => `<div><h3>${l}</h3><ol>${ps.slice(0, 7).map(p => `<li class="${hurt.has(playerKey(p.name)) ? 'out' : ''}"><a href="#savant/${esc(p.stats.id)}">${esc(p.name)}</a><span>${hurt.has(playerKey(p.name)) ? 'Out' : savFmt(p.stats.mpg)}</span></li>`).join('')}</ol></div>`).join('')}</div><p class="note">Sorted by minutes a game this season, including games for other teams. Not an official depth chart.</p></section>` : '';
}

function capPosition(t, rules) {
  if (t.apron > rules.apron2) return ['Over the second apron', 'The strictest trade rules in the league apply to them.'];
  if (t.apron > rules.apron1) return ['Over the first apron', "They can't take back more salary than they send out."];
  if (t.tax > rules.tax) return ['In the luxury tax', `${millions(t.tax - rules.tax)} over the line.`];
  if (t.capRoom > 0) return ['Cap space', `${millions(t.capRoom)} of room.`];
  return ['Under the tax', `${millions(rules.tax - t.tax)} below the line.`];
}
/* What they can still do about it: room under a hard cap, and the biggest trade exception they haven't used. */
function moneyRoom(t, rules, today = gameDay()) {
  const cap = t.hardCap ? (t.hardCap === 1 ? rules.apron1 : rules.apron2) - t.apron : 0, big = (t.tpes || []).filter(x => x.expires >= today).sort((a, b) => b.amount - a.amount)[0];
  const cells = [cap > 0 ? bigStat(TRADE_DOLLARS(cap), 'Left before the hard cap') : '', big ? bigStat(TRADE_DOLLARS(big.amount), `Biggest trade exception, gone ${dayName(big.expires, { month: 'short', day: 'numeric' })}`) : ''].join('');
  return cells ? `<div class="stats roomy">${cells}</div>` : '';
}
const pickLabel = (code, p) => `${p.year} ${p.round === 1 ? '1st' : '2nd'}${pickTag(p, code)}`;

function moneySection(code) {
  const t = LEAGUE?.teams[code], rules = LEAGUE?.rules;
  if (!t) return '';
  const [title, text] = capPosition(t, rules), list = t.players.filter(p => !p.twoWay && p.salary).sort((a, b) => b.salary - a.salary), top = list[0].salary, blank = t.players.filter(p => !p.twoWay && !p.salary).map(p => p.name);
  const option = p => ({ player: 'player option', team: 'team option', mutual: 'mutual option' }[p.options[1]]);
  return `<section class="block money">${headline(title, { lines: 2, max: 200 })}<p class="say">${esc(text)}${t.hardCap ? ` Hard capped at ${millions(t.hardCap === 1 ? rules.apron1 : rules.apron2)} this season.` : ''}</p>
<div class="mega"><b>${millions(t.tax)}</b><small>Payroll<br>${esc(rules.season)}</small></div>${moneyRoom(t, rules)}
<ul class="bars">${list.map(p => `<li style="--w:${(p.salary / top * 100).toFixed(1)}%"><b>${esc(p.name)}</b><span>${millions(p.salary)}</span><small>${esc(p.years[1] ? `Next season ${millions(p.years[1])}${option(p) ? `, ${option(p)}` : ''}` : 'Contract ends this summer')}</small></li>`).join('')}</ul>${blank.length ? `<p class="say">${esc(noSalaryLine(blank))}</p>` : ''}
<p class="line">${makeButton('payroll', { code })}<a href="#trade/${code}">Trade with the ${esc(teamNick(code))}</a></p>
${jjNote()}</section>`;
}
const jjNote = () => `<p class="note">Salaries and picks from <a href="https://jjnba.com/" target="_blank" rel="noopener noreferrer">JJNBA</a>, updated ${esc(TRADE_DAY(LEAGUE.asOf))}. Compiled from public reports, not official team books.</p>`;
function pickSection(code) {
  const t = LEAGUE?.teams[code]; if (!t) return '';
  const firsts = t.picks.filter(p => p.round === 1), seconds = t.picks.filter(p => p.round === 2);
  return `<section class="block"><h2 class="mid">Draft picks</h2><p class="say">First-rounders through ${capYear() + 6}, and what has to happen for them to get each one.</p><ul class="picks">${firsts.map(p => `<li>${esc(pickLabel(code, p))}${/^no/i.test(p.status) ? ' <small>Can\'t be traded right now</small>' : ''}</li>`).join('') || `<li>No first-round picks through ${capYear() + 6}</li>`}</ul>${seconds.length ? `<details><summary>${seconds.length} second-rounders</summary><ul class="picks small">${seconds.map(p => `<li>${esc(pickLabel(code, p))}${p.doubt ? ' <small>Pick lists disagree on this one</small>' : ''}</li>`).join('')}</ul></details>` : ''}
${jjNote()}</section>`;
}

function teamPage() {
  const code = state.arg, t = teamData(code), page = TEAM_PAGES[code] || {}, s = state.standings?.[code], nick = teamNick(code);
  const roster = (LEAGUE?.teams[code].players || []).map(p => ({ ...p, stats: SAV.currentData.find(x => playerKey(x.name) === playerKey(p.name)) }));
  const out = p => hurtOf(p.name)?.kind === 'out', byPoints = roster.filter(p => p.stats?.gp >= 5).sort((a, b) => b.stats.ppg - a.stats.ppg), faces = byPoints.filter(p => !out(p)), able = byPoints.filter(p => p.stats.gp >= 10 && p.stats.mpg >= 15), star = able.find(p => !out(p)) || able[0];
  const own = TEAM_PHOTOS[code], sponsor = TEAM_SPONSORS[code] || SPOTS[code];
  const games = [...(page.games || []), ...playoffGames(code)].map(liveCopy), done = games.filter(g => phase(g) === 'post'), next = games.find(g => phase(g) !== 'post');
  const me = g => sides(g).find(x => x.code === code), them = g => sides(g).find(x => x.code !== code);
  const signed = v => (Number(v) > 0 ? '+' : '') + String(v).replace('+', '');
  return `<section class="slide team-hero ${own ? '' : 'trio'}" style="${teamStyle(code)}">${own ? img(own.src, 'photo') : img(logo(code), 'crest') + `<div class="three">${[1, 0, 2].map(i => faces[i]).filter(Boolean).map(p => cutout({ ...p, head: p.stats.head })).join('')}</div>`}<i class="rise"></i>
<div class="copy">${headline(esc(nick), { lines: nick.includes(' ') ? 2 : 1, max: 290, tag: 'h1', cls: 'shadow' })}<p class="line"><span>${s ? `${esc(s.overall)}, ${ordinal(Number(s.playoffSeed))} in the ${t[2]}` : esc(t[1])}</span><button data-fav="${code}">${state.fav.includes(code) ? 'Following' : 'Follow'}</button></p>${own?.credit ? `<small class="credit">${esc(own.credit)}</small>` : ''}</div></section>
<div style="${teamStyle(code)}"><nav class="pick views tabs-big" aria-label="${esc(nick)}" data-keep="team-tabs">${TEAM_TABS.map(([v, l]) => `<a href="#team/${code}${v ? '/' + v : ''}" ${v === (state.tab || '') ? 'aria-current="page"' : ''}>${l}</a>`).join('')}</nav>
${state.tab ? '' : part(() => seriesBlock(code))}${part(() => (Object.hasOwn(TEAM_VIEWS, state.tab) ? TEAM_VIEWS[state.tab] : TEAM_VIEWS.now)({ code, t, page, s, nick, roster, star, top: able[0], sponsor, done, next, me, them, games, signed }))}
${state.tab ? spotBand(code, sponsor) : ''}
</div>`;
}
const TEAM_TABS = [['', 'Now'], ['season', 'Season'], ['roster', 'Roster'], ['money', 'Money'], ['picks', 'Picks']];
const TEAM_VIEWS = {
  now: ({ code, page, s, nick, star, top, sponsor, done, next, me, them, signed }) => {
    const hurt = hurtOn(code);
    return `${howGood(s, signed)}${next ? `<section class="block">${headline(phase(next) === 'in' ? 'On right now' : `Next: <em style="color:${TEAM_COLORS[them(next).code]?.[2] || '#fff'}">${esc(teamShort(them(next).code))}</em>`, { lines: 2, max: 190 })}${versus(next, true)}<p class="line"><span>${esc(gameDate(next.date, { weekday: 'long', month: 'long', day: 'numeric' }))}, ${me(next).home ? 'at home' : 'away'}</span></p></section>` : ''}
${spotBand(code, sponsor)}
${star ? statSlide({ ...star.stats, team: code, nba: star.nba }, { kicker: `${nick.endsWith('s') ? nick + "'" : nick + "'s"} ${star === top ? 'leading scorer' : 'top scorer available'}` }) : ''}
${done.length ? `<section class="block"><h2 class="mid">Last five</h2><ul class="results">${done.slice(-5).reverse().map(g => { const a = me(g), b = them(g); return `<li class="${a.won ? 'won' : ''}"><a href="#game/${esc(g.id)}"><i>${a.won ? 'W' : 'L'}</i><b>${a.score}-${b.score}</b><span>${a.home ? 'vs' : 'at'} ${esc(teamNick(b.code))}</span><small>${esc(gameDate(g.date))}</small></a></li>`; }).join('')}</ul><p class="line">${makeButton('lastfive', { code })}</p></section>` : page.gamesDown ? empty('Scores are down', "ESPN's schedule isn't answering. Try again in a minute.") : ''}
<section class="block"><h2 class="mid">${outTitle(hurt)}</h2>${hurt.length ? hurtList(hurt) + `<p class="note">From ESPN's injury report. Dates are when each note was written.</p><p class="line">${makeButton('hurt', { code })}</p>` : TOOL.injuries ? '<p class="say">Nobody on ESPN\'s injury report.</p>' : `<p class="note">${TOOL.hurtError ? "ESPN's injury report isn't answering right now." : 'Loading the injury report.'}</p>`}</section>
${igSection({ team: code, limit: 6, title: 'Our posts' })}
${page.news?.some(a => a.type !== 'Recap') ? `<section class="block"><h2 class="mid">${esc(nick)} news</h2>${page.news.filter(a => a.type !== 'Recap').slice(0, 3).map(storyLine).join('')}</section>` : ''}`;
  },
  season: ({ code, nick, page, s, games, signed }) => `${s || page.ranks || games.length ? '' : page.gamesDown ? empty('Stats are down', "ESPN's feed isn't answering. Try again in a minute.") : '<p class="wait">Loading the season</p>'}${s ? `<section class="block"><div class="stats">${bigStat(s['Last Ten Games'], 'Last 10')}${bigStat(s.streak, 'Streak')}${bigStat(s.Home, 'At home')}${bigStat(s.Road, 'On the road')}${bigStat(signed(s.differential), 'Point margin')}</div></section>` : ''}
${page.ranks?.length ? `<section class="block"><h2 class="mid">Where they rank</h2><ul class="rank-list">${[...page.ranks].sort((a, b) => a.rank - b.rank).map(r => `<li class="${r.rank <= 5 ? 'peak' : ''}"><b>${ordinal(r.rank)}</b><span>${r.label}</span><small>${r.value}</small></li>`).join('')}</ul><p class="note">Out of 30, best to worst. From ESPN's team averages.</p></section>` : ''}
<section class="block"><h2 class="mid">Who owns the ${esc(nick)}?</h2><p class="line"><a href="#rivals/${code}">Every team, every game since 1993</a></p></section>${scheduleSection(code, games)}`,
  roster: ({ code, roster }) => {
    const deal = deals().filter(x => x.codes.includes(code)).slice(0, 4);
    return `${roster.length ? `<div class="roster" data-keep="roster">${[...roster].sort((a, b) => (b.stats?.ppg || 0) - (a.stats?.ppg || 0)).map(p => `<${p.stats ? `a href="#savant/${esc(p.stats.id)}"` : 'div'} class="man">${cutout({ ...p, code, head: p.stats?.head }, { tile: true })}<b>${esc(p.name)}</b><small>${hurtTag(p.name)}${esc([p.pos, p.twoWay ? 'two-way' : '', p.stats ? savFmt(p.stats.ppg) + ' points' : 'No stats yet'].filter(Boolean).join(' · '))}</small></${p.stats ? 'a' : 'div'}>`).join('')}</div>` : leagueWait('Loading the roster')}
${depthSection(roster)}
${deal.length ? `<section class="block"><h2 class="mid">Latest moves</h2><ul class="moves">${deal.map(moveLine).join('')}</ul><p class="line"><a href="#moves">Around the league</a></p></section>` : ''}`;
  },
  money: ({ code }) => moneySection(code) || leagueWait('Loading salaries'),
  picks: ({ code }) => pickSection(code) || leagueWait('Loading picks'),
};

/* The answer to "are we any good?" in one line. Only what the standings say. */
function howGood(s, signed) {
  const d = Number(s?.differential), ten = s?.['Last Ten Games']; if (!s || !Number.isFinite(d) || !ten) return '';
  const run = /^([WL])(\d+)$/.exec(s.streak || ''), streak = run && Number(run[2]) > 1 ? ` ${run[1] === 'W' ? 'Won' : 'Lost'} ${run[2]} straight.` : '';
  return `<section class="block tight"><p class="say big">${Math.abs(d) < .05 ? 'Dead even with the teams they play.' : `${d > 0 ? 'Outscoring' : 'Getting outscored by'} teams by ${Math.abs(d).toFixed(1)} a game.`.replace('outscored by teams', 'outscored')} <span class="nb">${esc(ten)}</span> in their last 10.${streak}</p></section>`;
}

/* Partners' spots, switched on and off in the portal at /partners. Each phone counts once a day: one "seen" and one tap.
   The phone TipoffTalk logs in to the portal with never counts. */
let SPOTS = {};
const spotBand = (code, p) => (p ? `<section class="sponsor" ${p.id ? `data-spot="${esc(p.id)}"` : ''}><small>Paid partnership</small>${headline(esc(p.name), { lines: 2, max: 150 })}<p class="say">${esc(p.text)}</p>${p.offer || p.promo ? `<p class="offer">${esc(p.offer || '')}${p.promo ? ` <span>Code <b>${esc(p.promo)}</b></span>` : ''}</p>` : ''}<a class="spot-btn" href="${esc(p.id ? p.url : safeUrl(p.url))}" target="_blank" rel="sponsored noopener">${esc(p.button || `Visit ${p.name}`)}</a></section>` : '');
const spotsSeen = new Set();
const countedToday = (kind, id) => {
  const key = `tt-${kind}-${id}`;
  try { if (localStorage.getItem('tt-owner') || localStorage.getItem(key) === localDate()) return true; localStorage.setItem(key, localDate()); return false; } catch { if (spotsSeen.has(key)) return true; spotsSeen.add(key); return false; }
};
const spotWatch = 'IntersectionObserver' in globalThis && new IntersectionObserver(l => l.forEach(x => {
  const id = x.target.dataset.spot;
  if (x.isIntersecting && !countedToday('seen', id)) fetch(`/api/spots?p=${id}`, { method: 'POST', keepalive: true }).catch(() => {});
}), { threshold: .5 });
const watchSpots = () => { if (spotWatch) { spotWatch.disconnect(); $$('[data-spot]').forEach(el => spotWatch.observe(el)); } };
document.addEventListener('click', e => { const a = e.target.closest('[data-spot] a'), id = a?.closest('[data-spot]').dataset.spot; if (id) a.href = `/api/go?p=${id}${countedToday('tap', id) ? '&again' : ''}`; });
async function loadSpots() { try { SPOTS = (await fetchJSON('/api/spots')).spots || {}; if (state.page === 'team' && SPOTS[state.arg]) render(); } catch {} }
