/* Tools: playoff picture, award watch, rookies, free agents, picks, stat check, swaps, injuries, moves. */
const TOOLS = [
  ['critic', 'The Critic', 'He grades players, teams and trades. He is not nice.'],
  ['swaps', 'Find a trade', 'Pick a player. See every straight-up swap that is legal today.'],
  ['check', 'Stat check', 'Paste a claim. Find out if it is true.'],
  ['playoffs', 'If it ended today', 'The playoff and play-in matchups right now.'],
  ['awards', '65-game watch', 'How many games each star can still miss.'],
  ['rookies', 'Rookie race', 'Every rookie, sorted by any stat.'],
  ['freeagents', 'Free agents', 'Whose contract is up this summer.'],
  ['picks', 'Who owns the picks', 'Every first-rounder through 2033.'],
  ['injuries', 'Who is hurt', 'The whole league, biggest names first.'],
  ['moves', 'Latest moves', 'Trades, signings and waivers.'],
];
const TOOL = { rookie: 'ppg', free: 'all', freeTeam: '', pickYear: 'all', claim: '', verdict: null, moves: null, injuries: null, movesError: false, hurtError: false, two: false };
const pageTop = (title, extra = '', lines = 1) => `<section class="block first">${headline(title, { lines, max: 260, tag: 'h1' })}${extra}</section>`;
const jjCredit = () => `<p class="note block">Contracts and picks from <a href="https://jjnba.com/" target="_blank" rel="noopener noreferrer">JJNBA</a> (CC BY 4.0), updated ${esc(TRADE_DAY(LEAGUE.asOf))}. Compiled from public reports.</p>`;
const statsOf = name => SAV.currentData.find(x => playerKey(x.name) === playerKey(name));
/* A ranked row with a player's photo. */
const manRow = ({ n, code, name, p, value, small, href, tag }) => `<li style="${teamStyle(code)}"><${href ? `a href="${href}"` : 'div'} class="rank-man">${n ? `<i>${n}</i>` : ''}${p ? cutout(p, { tile: true }) : `<img class="cutout" src="${esc(logo(code))}" alt="" loading="lazy" style="object-fit:contain">`}<b class="${/\S{12}/.test(name) ? 'long' : ''}">${esc(name)}<small>${esc(small)}</small></b><span>${esc(value)}${tag ? `<small>${esc(tag)}</small>` : ''}</span></${href ? 'a' : 'div'}></li>`;
const toolLinks = list => `<ul class="tool-list">${list.map(([id, t, d], i) => `<li style="${teamStyle(['TOR', 'LAL', 'BOS', 'DEN', 'OKC', 'MIA', 'PHX', 'CHI', 'NY'][i % 9])}"><a href="#${id}">${headline(esc(t), { lines: 1, max: 190 })}<p>${esc(d)}</p></a></li>`).join('')}</ul>`;
const toolsPage = () => `<h1 class="sr">Tools</h1><section class="block first">${toolLinks(TOOLS)}</section>`;

/* Rookies */
const ROOKIE_STATS = [['ppg', 'Points'], ['rpg', 'Rebounds'], ['apg', 'Assists'], ['ts', 'True shooting'], ['mpg', 'Minutes']];
function rookieRows() {
  const names = new Set(Object.values(LEAGUE.teams).flatMap(t => t.players.filter(p => p.yos === 0).map(p => playerKey(p.name))));
  return SAV.currentData.filter(p => names.has(playerKey(p.name)) && p.gp >= 5 && p.mpg >= 10 && Number.isFinite(p[TOOL.rookie])).sort((a, b) => b[TOOL.rookie] - a[TOOL.rookie]);
}
function rookiesPage() {
  if (!LEAGUE || !SAV.currentData.length) return pageTop('Rookie race', '<p class="wait">Loading rookies</p>');
  const rows = rookieRows(), k = TOOL.rookie, label = ROOKIE_STATS.find(x => x[0] === k)[1], top = rows[0];
  if (!top) return pageTop('Rookie race') + empty('No rookies yet', 'Nobody has played 5 games.');
  return `${statSlide(top, { kicker: `Leads all rookies in ${label.toLowerCase()}`, tag: 'h1' })}<section class="block"><h2 class="mid">Rookie race</h2><div class="pick scroll" data-keep="rookies" role="group" aria-label="Sort by">${ROOKIE_STATS.map(([v, l]) => `<button data-rookie="${v}" aria-pressed="${v === k}">${l}</button>`).join('')}</div></section>
<ol class="ranks">${rows.slice(0, 20).map((p, i) => manRow({ n: i + 1, code: p.team, name: p.name, p, value: savFmt(p[k], k === 'ts'), small: `${teamShort(p.team)}, ${p.gp} games`, href: '#savant/' + p.id })).join('')}</ol>
<div class="block"><p class="line"><button data-card="rookies">Download the top 10</button></p><p class="note" id="tool-say" role="status">Players in their first NBA season, with at least 5 games and 10 minutes a game. Someone who sat out a first year hurt can still count as a rookie for the award, and isn't listed here. This is a stat table, not a prediction.</p></div>`;
}

/* 65-game watch */
function awardRows() {
  return regulars().filter(p => teamData(p.team)).map(p => { const left = gamesLeft(p.team); return left === null ? null : { p, left, spare: p.gp + left - 65 }; }).filter(Boolean).sort((a, b) => b.p.ppg - a.p.ppg).slice(0, 40).sort((a, b) => a.spare - b.spare || b.p.ppg - a.p.ppg);
}
function awardsPage() {
  const rows = awardRows();
  if (!rows.length) return pageTop('65 games', `<p class="wait">${state.standingError ? "ESPN's standings feed isn't answering." : 'Loading games played'}</p>`);
  const row = r => manRow({ code: r.p.team, name: r.p.name, p: r.p, value: r.spare < 0 ? 'Out' : r.spare, tag: r.spare < 0 ? '' : r.spare === 1 ? 'miss left' : 'misses left', small: `${savFmt(r.p.ppg)} points, ${r.p.gp} games`, href: '#savant/' + r.p.id });
  const group = (title, list) => (list.length ? `<section class="block"><h2 class="mid">${title}</h2></section><ol class="ranks">${list.map(row).join('')}</ol>` : '');
  return `${pageTop('65 or nothing', '<p class="say">MVP and All-NBA need 65 games. This is how many more each of the top 40 scorers can miss.</p>', 2)}${group("Can't get there", rows.filter(r => r.spare < 0))}${group('Running out', rows.filter(r => r.spare >= 0 && r.spare <= 7))}${group('Safe for now', rows.filter(r => r.spare > 7))}
<p class="note block">This is the best case. A game only counts at 20 minutes or more, with two exceptions of 15 to 20 minutes, so a short night can cost one. Players at 62 games with a season-ending injury can still qualify. Each player's page has the exact count. Rule: CBA Article XXIX, Section 6. Rookie of the Year and Sixth Man aren't covered by it.</p>`;
}

/* Playoffs */
function bracket(conf) {
  const by = Object.values(state.standings || {}).filter(r => teamData(r.code)[2] === conf).sort((a, b) => a.playoffSeed - b.playoffSeed);
  return by.length === 15 ? by : null;
}
function playoffsPage() {
  const b = bracket(state.conf), pick = `<div class="pick" role="group" aria-label="Conference">${['East', 'West'].map(c => `<button data-conf="${c}" aria-pressed="${c === state.conf}">${c}</button>`).join('')}</div>`;
  if (!b) return pageTop('If it ended today', pick + `<p class="wait">${state.standingError ? "ESPN's standings feed isn't answering." : 'Loading standings'}</p>`, 2);
  const half = r => `<a class="half" href="#team/${r.code}" style="${teamStyle(r.code)}">${img(logo(r.code), 'mark')}<b>${esc(teamShort(r.code))}</b><small>${ordinal(Number(r.playoffSeed))}, ${esc(r.overall)}</small></a>`;
  const blank = (code, text) => `<span class="half" style="--team:#1a1a1a;--trim:#fff"><b>${text}</b><small>From the play-in</small></span>`;
  const match = (x, y, when) => `<div class="versus">${x}${y}<span class="when">${when}</span></div>`;
  const back = r => (r.gamesBehind === '-' ? 0 : Number(r.gamesBehind)), diff = (x, y) => { const d = back(b[y]) - back(b[x]); return d ? `${d} ${d === 1 ? 'game' : 'games'} apart` : 'Tied'; };
  return `${pageTop('If it ended today', pick, 2)}<div class="games">${match(half(b[0]), blank('', '8th'), 'Round one')}${match(half(b[1]), blank('', '7th'), 'Round one')}${match(half(b[2]), half(b[5]), 'Round one')}${match(half(b[3]), half(b[4]), 'Round one')}</div>
<section class="block"><h2 class="mid">The play-in</h2><p class="say">The 7-8 winner is the 7 seed. The loser gets one more shot at the 8 seed, against the 9-10 winner.</p></section><div class="games">${match(half(b[6]), half(b[7]), diff(6, 7))}${match(half(b[8]), half(b[9]), diff(8, 9))}</div>
<section class="block"><h2 class="mid">The cut lines</h2><div class="stats">${bigStat(Math.max(0, back(b[6]) - back(b[5])), `Games between 6th (${teamShort(b[5].code)}) and 7th (${teamShort(b[6].code)})`)}${bigStat(Math.max(0, back(b[10]) - back(b[9])), `Games between 10th (${teamShort(b[9].code)}) and 11th (${teamShort(b[10].code)})`)}</div>
<p class="line"><button data-card="standings">Download the standings</button></p><p class="note" id="tool-say" role="status">Seeds from ESPN, which breaks ties for us.</p></section>`;
}

/* Free agents */
function freeRows() {
  const all = Object.entries(LEAGUE.teams).flatMap(([code, t]) => t.players.filter(p => !p.twoWay && p.salary).map(p => ({ ...p, code })));
  const kind = p => (p.free?.year === 2027 ? (p.free.type === 'RFA' ? 'restricted' : 'open') : ['player', 'team', 'mutual'].includes(p.options[1]) ? p.options[1] : '');
  return all.map(p => ({ ...p, kind: kind(p) })).filter(p => p.kind && (TOOL.free === 'all' || TOOL.free === p.kind) && (!TOOL.freeTeam || TOOL.freeTeam === p.code)).sort((a, b) => b.salary - a.salary);
}
const FREE_KINDS = { open: 'Contract is up', restricted: 'Restricted', player: 'Player option', team: 'Team option', mutual: 'Mutual option' };
function freeAgentsPage() {
  if (!LEAGUE) return pageTop('Free agents', '<p class="wait">Loading contracts</p>');
  const rows = freeRows(), books = Object.entries(LEAGUE.teams).map(([code, t]) => ({ code, v: t.players.reduce((n, p) => n + (p.years[1] || 0), 0) })).sort((a, b) => a.v - b.v), max = Math.max(...books.map(b => b.v));
  return `${pageTop('Free agents', `<p class="say">Summer 2027. Biggest salaries first.</p><div class="pick scroll" data-keep="free" role="group" aria-label="Type">${[['all', 'Everyone'], ...Object.entries(FREE_KINDS)].map(([v, l]) => `<button data-free="${v}" aria-pressed="${v === TOOL.free}">${l}</button>`).join('')}</div><label class="solo">Team <select id="free-team"><option value="">All teams</option>${teams.map(t => `<option value="${t[0]}" ${t[0] === TOOL.freeTeam ? 'selected' : ''}>${esc(t[1])}</option>`).join('')}</select></label>`)}
${rows.length ? `<ol class="ranks">${rows.slice(0, 40).map(p => { const s = statsOf(p.name); return manRow({ code: p.code, name: p.name, p: { ...p, head: s?.head }, value: millions(p.salary), small: `${FREE_KINDS[p.kind]}${p.kind !== 'open' && p.years[1] ? `, ${millions(p.years[1])}` : ''}${s ? `. ${savFmt(s.ppg)} points` : ''}`, href: s && '#savant/' + s.id }); }).join('')}</ol>${rows.length > 40 ? `<p class="note block">Showing the 40 biggest of ${rows.length}.</p>` : ''}` : empty('Nobody', 'No player fits that.')}
<section class="block"><h2 class="mid">Already spent</h2><p class="say">Salaries on the books for 2027-28, lowest first.</p><ul class="bars">${books.map(b => `<li style="${teamStyle(b.code)};--w:${(b.v / max * 100).toFixed(1)}%"><b><a href="#team/${b.code}">${esc(teamNick(b.code))}</a></b><span>${millions(b.v)}</span></li>`).join('')}</ul><p class="note">Options are counted as picked up. New signings, cap holds and draft picks aren't in here. The 2027-28 salary cap isn't set yet, so this isn't cap space.</p></section>${jjCredit()}`;
}

/* Picks */
const firstsOf = code => LEAGUE.teams[code].picks.filter(p => p.round === 1);
function picksPage() {
  if (!LEAGUE) return pageTop('Who owns the picks', '<p class="wait">Loading picks</p>', 2);
  const years = [2027, 2028, 2029, 2030, 2031, 2032, 2033], own = p => /\bown\b/i.test(p.desc) || p.desc === '';
  const rows = teams.map(t => ({ code: t[0], list: firstsOf(t[0]) })).map(r => ({ ...r, extra: r.list.filter(p => !own(p)).length })).sort((a, b) => b.list.length - a.list.length || b.extra - a.extra);
  const top = rows[0];
  return `${pageTop('Who owns the picks', '<p class="say">First-rounders on each team\'s sheet through 2033. Tap a team for the fine print.</p>', 2)}
<section class="block" style="${teamStyle(top.code)}"><div class="mega"><b>${top.list.length}</b><small>${esc(teamNick(top.code))}<br>lead the league</small></div></section>
<div class="block pick-chart"><div class="pick-years"><span></span>${years.map(y => `<small>'${String(y).slice(-2)}</small>`).join('')}</div>${rows.map(r => `<details style="${teamStyle(r.code)}"><summary><b>${esc(teamShort(r.code))}</b>${years.map(y => { const l = r.list.filter(p => p.year === y); return `<i class="${l.length ? (l.every(p => /^no/i.test(p.status)) ? 'held' : 'has') : ''}" aria-label="${y}: ${l.length}">${l.length || ''}</i>`; }).join('')}</summary><ul class="picks small">${r.list.map(p => `<li>${esc(pickLabel(r.code, p))}${/^no/i.test(p.status) ? ' <small>Can\'t be traded right now</small>' : ''}</li>`).join('') || '<li>None</li>'}</ul></details>`).join('')}</div>
<p class="note block">Counts include swaps and protected picks, so some won't turn into a pick. Outlined numbers are picks a team can't trade right now.</p>${jjCredit()}`;
}

/* Straight-up swaps, checked one by one with the trade engine */
function swapSearch(name) {
  const p = leaguePlayer(name);
  if (!p) return null;
  const date = localDate(), from = p.team, works = [], maybe = [];
  const test = (to, back) => {
    const r = checkTrade(LEAGUE, { date, teams: [from, to], moves: [{ player: p.id, from, to }, ...back.map(q => ({ player: q.id, from: to, to: from }))] });
    if (r.verdict === 'works' || r.verdict === 'check') (r.verdict === 'works' ? works : maybe).push({ to, back, points: back.reduce((n, q) => n + (statsOf(q.name)?.ppg || 0), 0) });
  };
  for (const [to, t] of Object.entries(LEAGUE.teams)) {
    if (to === from) continue;
    const list = t.players.filter(q => !q.twoWay && q.salary);
    if (!TOOL.two) list.forEach(q => test(to, [q]));
    else list.forEach((q, i) => list.slice(i + 1).forEach(z => { if (Math.min(q.salary, z.salary) > 4e6 && q.salary + z.salary < p.salary * 2 + 1e7) test(to, [q, z]); }));
  }
  const order = l => l.sort((a, b) => b.points - a.points);
  return { p, works: order(works), maybe: order(maybe) };
}
function swapsPage() {
  if (!LEAGUE || !SAV.currentData.length) return pageTop('Find a trade', '<p class="wait">Loading players and salaries</p>');
  const mine = SAV.currentData.find(p => p.id === state.arg), find = `<div class="sav-searchbar"><input class="find" type="search" id="swap-search" autocomplete="off" placeholder="Find a player" aria-label="Find a player"><div id="swap-results" class="sav-suggestions" hidden></div></div>`;
  if (!mine) return pageTop('Find a trade', `<p class="say">Pick a player. We check every one-for-one and two-for-one in the league against the trade rules.</p>${find}`);
  const found = swapSearch(mine.name);
  if (!found) return pageTop('Find a trade', `<p class="say">We don't have a contract for ${esc(mine.name)}.</p>${find}`);
  const { p } = found, locked = p.until > localDate(), n = found.works.length + found.maybe.length;
  const row = (s, note) => { const best = [...s.back].sort((a, b) => b.salary - a.salary)[0], st = statsOf(best.name), id = x => String(x.id).replaceAll('-', '~'); return manRow({ code: s.to, name: s.back.map(q => q.name).join(' + '), p: { ...best, head: st?.head }, value: millions(s.back.reduce((k, q) => k + q.salary, 0)), small: `${teamShort(s.to)}, ${s.back.some(q => statsOf(q.name)) ? savFmt(s.points) + ' points' : 'no stats yet'}${note}`, href: `#trade/${p.team}-${s.to}/${[`${id(p)}.${p.team}.${s.to}`, ...s.back.map(q => `${id(q)}.${s.to}.${p.team}`)].join('_')}` }); };
  return `<section class="slide star" style="${teamStyle(p.team)}">${img(logo(p.team), 'ghost')}${cutout(mine)}<i class="rise"></i><div class="copy"><p class="kicker">Who can you get for</p>${headline(esc(mine.name), { lines: 2, max: 170, tag: 'h1' })}<div class="mega"><b>${n}</b><small>legal<br>${TOOL.two ? 'two-for-ones' : 'swaps today'}</small></div><p class="line"><span>${millions(p.salary)} this season</span></p></div></section>
<section class="block">${find}<div class="pick" role="group" aria-label="Trade size"><button data-two="" aria-pressed="${!TOOL.two}">One for one</button><button data-two="1" aria-pressed="${TOOL.two}">Two for one</button></div>${locked ? `<p class="say">${esc(mine.name)} can't be traded until ${esc(TRADE_DAY(p.until))}.</p>` : n ? '' : `<p class="say">Nothing works ${TOOL.two ? 'two for one' : 'straight up'}. ${TOOL.two ? '' : 'Try two for one, or '}${TOOL.two ? 'Build' : 'build'} a bigger deal in the <a href="#trade/${p.team}"><u>trade machine</u></a>.</p>`}</section>
<ol class="ranks">${found.works.slice(0, 40).map(s => row(s, '')).join('')}${found.maybe.slice(0, 15).map(s => row(s, '. Has a condition')).join('')}</ol>
<p class="note block">${n ? 'Sorted by points a game coming back, not by who says yes. ' : ''}${found.works.length > 40 || found.maybe.length > 15 ? 'Showing the top results. ' : ''}${TOOL.two ? 'Two-for-ones skip players under $4M. ' : ''}Tap one to open it in the trade machine.</p>${jjCredit()}`;
}

/* Stat check */
function checkPage() {
  const v = TOOL.verdict, word = v && !v.problem ? (v.truth ? 'True' : 'Nope') : '';
  return `${pageTop('Stat check', `<form id="claim-form"><textarea id="claim" class="find" rows="2" aria-label="The claim" placeholder="Paste a claim">${esc(TOOL.claim)}</textarea><p class="line"><button>Check it</button></p></form>`)}
<div id="claim-answer" aria-live="polite">${!v ? '' : v.wait ? '<p class="wait">Checking</p>' : v.problem ? `<section class="block"><p class="say">${esc(v.problem)}</p></section>` : `<section class="slide star" style="${teamStyle(v.player.team)}">${img(logo(v.player.team), 'ghost')}${cutout(v.player)}<i class="rise"></i><div class="copy"><p class="kicker">${esc(v.player.name)}</p>${headline(word, { lines: 1, max: 260 })}<div class="mega"><b>${esc(v.value)}</b><small>${esc(v.label)}</small></div><p class="say">${esc(v.detail)}</p><p class="line"><a href="#savant/${esc(v.player.id)}">Player page</a></p></div></section>`}</div>
<section class="block"><h2 class="mid">Try one</h2><ul class="tries">${claimIdeas().map(c => `<li><button data-claim="${esc(c)}">${esc(c)}</button></li>`).join('')}</ul><p class="note">Checks this regular season only, using ESPN's numbers. Averages are matched to the decimals you type, so 30 is true for 30.4. Rankings need 10 games, 15 minutes a game and enough attempts.</p></section>`;
}
function claimIdeas() {
  const [a, b, c] = regulars().sort((x, y) => y.ppg - x.ppg);
  return a ? [`${a.name} leads the league in scoring`, `${b.name} averages 30 points at home`, `${c.name} has 5 games with 35+ points`, `${a.name} shoots 40% from three in the last 10 games`] : [];
}
const claimPool = stat => regulars().filter(p => { const m = SAV_METRICS.find(x => x.key === stat.key); return stat.key === 'fgPct' ? p.fga >= 50 : !m?.min || m.min(p); });
async function runClaim(text) {
  TOOL.claim = text;
  const c = readClaim(text, SAV.currentData, IG_PLAYER_NICKNAMES);
  if (c.problem) TOOL.verdict = c;
  else {
    let rows;
    if (claimNeedsLog(c)) { TOOL.verdict = { wait: true }; render(); try { rows = await fetchLog(c.player.id, 2027, c.player.team); } catch {} }
    TOOL.verdict = { player: c.player, ...checkClaim(c, { rows, pool: claimPool(c.stat) }) };
  }
  if (state.page === 'check') { render(); $('#claim-answer').scrollIntoView({ behavior: 'smooth' }); }
}

/* Injuries and moves */
async function loadInjuries() {
  try { TOOL.injuries = (await fetchJSON(`${api}/injuries`)).injuries.flatMap(t => t.injuries.map(i => ({ code: teamById(t.id)?.[0], name: i.athlete?.displayName, status: i.status, note: i.shortComment || '', date: i.date }))).filter(i => i.code && i.name && !unsafeStory({ headline: i.note })); TOOL.hurtError = false; } catch { TOOL.hurtError = true; }
  if (state.page === 'injuries') render();
}
function injuriesPage() {
  const rows = (TOOL.injuries || []).map(i => ({ ...i, s: statsOf(i.name) })).sort((a, b) => (b.s?.ppg || 0) - (a.s?.ppg || 0));
  if (!rows.length) return pageTop('Who is hurt', `<p class="wait">${TOOL.hurtError ? "ESPN's injury report isn't answering." : 'Loading the injury report'}</p>`);
  return `${pageTop('Who is hurt', `<div class="stats">${bigStat(rows.length, 'Players listed')}${bigStat(rows.filter(r => /^out/i.test(r.status)).length, 'Out')}</div>`)}<section class="block"><ul class="hurt league">${rows.slice(0, 60).map(r => `<li style="${teamStyle(r.code)}"><b>${r.s ? `<a href="#savant/${esc(r.s.id)}">${esc(r.name)}</a>` : esc(r.name)}</b><i>${esc(r.status)}</i><p>${esc(teamNick(r.code))}. ${esc(r.note)}</p></li>`).join('')}</ul><p class="note">From ESPN's injury report. Sorted by points a game${rows.length > 60 ? ', top 60 shown' : ''}. Every team page has its full list.</p></section>`;
}
const tidyMoves = list => { const seen = new Set(); return (list || []).map(x => ({ date: x.date, text: x.description, code: teamById(x.team?.id)?.[0] })).filter(x => x.code && x.text && !seen.has(x.code + x.text) && seen.add(x.code + x.text)); };
async function loadMoves() {
  try { TOOL.moves = tidyMoves((await fetchJSON(`${api}/transactions?limit=100`)).transactions); TOOL.movesError = false; } catch { TOOL.movesError = true; }
  if (['moves', 'team'].includes(state.page)) render();
}
const moveLine = x => `<li style="${teamStyle(x.code)}">${img(logo(x.code), 'mark')}<p>${esc(x.text)}</p><small>${esc(new Date(x.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }))}</small></li>`;
function movesPage() {
  return `${pageTop('Latest moves', TOOL.moves ? '' : `<p class="wait">${TOOL.movesError ? "ESPN's transaction feed isn't answering." : 'Loading moves'}</p>`)}${TOOL.moves ? `<section class="block"><ul class="moves">${TOOL.moves.slice(0, 60).map(moveLine).join('')}</ul><p class="note">Completed moves only, in ESPN's words. No rumours.</p></section>` : ''}`;
}

/* Graphics from this page */
function toolCard(kind) {
  const say = t => { const el = $('#tool-say'); if (el) el.textContent = t; }, k = TOOL.rookie, day = shortDate(Date.now());
  if (kind === 'rookies') return saveCard('rookies-' + k, listCard({ title: 'Rookie race', sub: ROOKIE_STATS.find(x => x[0] === k)[1] + (['ts', 'mpg'].includes(k) ? '' : ' a game'), rows: rookieRows().slice(0, 10).map((p, i) => ({ n: i + 1, code: p.team, name: p.name, p, value: savFmt(p[k], k === 'ts') })), note: `Min. 5 games, 10 minutes. Stats: ESPN, ${day}` }), say);
  if (kind === 'standings') return saveCard(state.conf + '-standings', listCard({ title: `The ${state.conf}`, sub: 'If the season ended today', rows: bracket(state.conf).slice(0, 10).map(r => ({ n: r.playoffSeed, code: r.code, name: teamNick(r.code), value: `${r.wins}-${r.losses}` })), note: `7 to 10 go to the play-in. Standings: ESPN, ${day}` }), say);
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'), d = b?.dataset;
  if (!b) return;
  if (d.rookie) { TOOL.rookie = d.rookie; render(); }
  else if (d.free) { TOOL.free = d.free; render(); }
  else if (d.two !== undefined) { TOOL.two = !!d.two; render(); }
  else if (d.card) toolCard(d.card);
  else if (d.claim) runClaim(d.claim);
});
document.addEventListener('submit', e => { if (e.target.id === 'claim-form') { e.preventDefault(); runClaim($('#claim').value); } });
document.addEventListener('keydown', e => { if (e.target.id === 'claim' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); runClaim(e.target.value); } });
document.addEventListener('change', e => { if (e.target.id === 'free-team') { TOOL.freeTeam = e.target.value; render(); } });
document.addEventListener('input', e => {
  if (e.target.id !== 'swap-search') return;
  const q = plainName(e.target.value), box = $('#swap-results'); box.hidden = !q;
  if (q) box.innerHTML = SAV.currentData.filter(p => plainName(p.name).includes(q) && leaguePlayer(p.name)?.salary).sort((a, b) => b.ppg - a.ppg).slice(0, 8).map(p => `<a class="search-item" href="#swaps/${esc(p.id)}">${img(p.head)}${esc(p.name)}<small>${esc(p.team)}</small></a>`).join('') || '<div class="wait">No matching players.</div>';
});
