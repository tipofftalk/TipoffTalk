/* Tools: playoff picture, award watch, rookies, free agents, picks, stat check, swaps, injuries, moves. */
const TOOLS = [
  ['ever', 'Has anyone ever?', 'Type a stat line, see everyone who has done it.'],
  ['rivals', 'Who owns who?', 'Any two teams, every game since 1993.'],
  ['vault', 'The Vault', 'Every 40-point night since 1993, and who has the most.'],
  ['onthisday', 'On this day', 'The biggest nights on any date. Try your birthday.'],
  ['levelup', 'Leveled up', "Who's scoring more than he was, month by month."],
  ['alltime', 'All-timers', 'Jordan, Magic, Wilt and 1,300 more. Rank them, or put anyone head to head.'],
  ['swaps', 'Whose money matches', 'Pick a player. See every contract the rules would let him be swapped for.'],
  ['check', 'Stat check', 'Paste a claim. Find out if it is true.'],
  ['awards', '65-game watch', 'How many games each star can still miss.'],
  ['rookies', 'Rookie race', 'Every rookie, sorted by any stat.'],
  ['freeagents', 'Free agents', 'Whose contract is up this summer.'],
  ['injuries', "Who's out", 'The whole league, biggest names first.'],
  ['moves', 'Latest trades', 'Trades and the signings that matter.'],
];
const TOOL = { rookie: 'ppg', free: 'all', freeTeam: '', pickYear: 'all', claim: '', verdict: null, moves: null, injuries: null, injuriesAt: 0, movesError: false, hurtError: false, two: false };
const pageTop = (title, extra = '', lines = 1) => `<section class="block first">${headline(title, { lines, max: 260, tag: 'h1' })}${extra}</section>`;
const jjCredit = () => `<p class="note block">Contracts and picks from <a href="https://jjnba.com/" target="_blank" rel="noopener noreferrer">JJNBA</a> (CC BY 4.0), updated ${esc(TRADE_DAY(LEAGUE.asOf))}. Compiled from public reports.</p>`;
const statsOf = name => SAV.currentData.find(x => playerKey(x.name) === playerKey(name));
/* A ranked row with a player's photo. */
/* While the player stats load, or when they can't. */
const statsWait = text => (SAV.status === 'error' || (LEAGUE === null && SAV.currentData.length && Date.now() - PAGE_START > 30000) ? '<p class="say">Stats are down. ESPN\'s feed isn\'t answering.</p><p class="line"><button id="sav-retry">Try again</button></p>' : `<p class="wait">${esc(text)}</p>`), PAGE_START = Date.now();
const manRow = ({ n, code, name, p, value, small, href, tag, calm }) => `<li style="${teamStyle(code)}"><${href ? `a href="${href}"` : 'div'} class="rank-man">${n ? `<i>${n}</i>` : ''}${p ? cutout({ code, ...p }, { tile: true, w: 260 }) : `<img class="cutout" src="${esc(logo(code))}" alt="" loading="lazy" style="object-fit:contain">`}<b class="${/\S{10}/.test(name) ? 'long' : ''}">${esc(name)}<small>${p && !p.all && !calm ? hurtTag(name) : ''}${esc(small)}</small></b><span>${esc(value)}${tag ? `<small>${esc(tag)}</small>` : ''}</span></${href ? 'a' : 'div'}></li>`;
/* Small links to related pages, at the bottom of a page. */
const moreLinks = ids => `<section class="block"><p class="line more">${TOOLS.filter(t => ids.includes(t[0])).map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('')}</p></section>`;
const toolLinks = list => `<ul class="tool-list">${list.map(([id, t, d], i) => `<li style="${teamStyle(['TOR', 'LAL', 'BOS', 'DEN', 'OKC', 'MIA', 'PHX', 'CHI', 'NY'][i % 9])}"><a href="#${id}"><h2 class="mid">${esc(t)}</h2><p>${esc(d)}</p></a></li>`).join('')}</ul>`;

/* Rookies */
const ROOKIE_STATS = [['ppg', 'Points'], ['rpg', 'Rebounds'], ['apg', 'Assists'], ['ts', 'True shooting'], ['mpg', 'Minutes']];
function rookieList() {
  const names = new Set(Object.values(LEAGUE.teams).flatMap(t => t.players.filter(p => p.yos === 0).map(p => playerKey(p.name))));
  return SAV.currentData.filter(p => names.has(playerKey(p.name)));
}
/* Rookies who have played enough to be ranked, best first. The NBA asks half as much of rookies as of everyone else. */
const rookieRows = (key = TOOL.rookie) => leagueLeaders(key, { list: rookieList(), share: .5 });
/* Good rookies who aren't in the table yet, and why. */
function rookiesShort(key) {
  const out = rookieList().filter(p => p.ppg >= 10 && !qualifies(p, key, { share: .5 })).sort((a, b) => b.ppg - a.ppg).slice(0, 4);
  return out.length ? `<p class="say">Not enough yet: ${out.map(p => { const m = minimumFor(p, key, { share: .5 }); return `${esc(p.name)} (${Math.floor(m.has)} of ${m.need} ${m.what})`; }).join(', ')}.</p>` : '';
}
function rookiesPage() {
  if (!LEAGUE || !SAV.currentData.length) return pageTop('Rookie race', leagueDown ? leagueWait() : statsWait('Loading rookies'));
  const rows = rookieRows(), k = TOOL.rookie, label = ROOKIE_STATS.find(x => x[0] === k)[1], top = rows[0];
  if (!top) return pageTop('Rookie race') + empty('No rookies yet', 'Nobody has played enough games.');
  return `${statSlide(top, { kicker: `Leads all rookies in ${label.toLowerCase()}`, tag: 'h1' })}<section class="block"><h2 class="mid">Rookie race</h2><div class="pick scroll" data-keep="rookies" role="group" aria-label="Sort by">${ROOKIE_STATS.map(([v, l]) => `<button data-rookie="${v}" aria-pressed="${v === k}">${l}</button>`).join('')}</div><p class="note">${minimumLine(k, .5)}</p></section>
<ol class="ranks">${rows.slice(0, 20).map((p, i) => manRow({ n: i + 1, code: p.team, name: p.name, p, value: savFmt(p[k], k === 'ts'), small: `${teamShort(p.team)}, ${p.gp} games`, href: '#savant/' + p.id })).join('')}</ol>
<div class="block">${rookiesShort(k)}<p class="line">${makeButton('rookies', { key: k })}</p><p class="note">Players in their first NBA season. Someone who sat out a first year hurt can still count as a rookie for the award, and isn't listed here. This is a stat table, not a prediction.</p></div>`;
}

/* 65-game watch. Only the players in candidates.js, and only once every game log is in, because a six-minute game doesn't count. */
const AWARD_FRESH = 5 * 6e4;
/* His row, or null while his log or the standings are missing. Counted games and games left are read at the same moment. */
function awardRow(p) { const c = TOOL.counted?.[p.id]; return c ? { p, left: c.left, games: c.games, played: c.played, spare: c.games + c.left - 65, why: candidateWhy(p.name) } : null; }
const awardPool = () => SAV.currentData.filter(p => teamData(p.team) && candidateWhy(p.name));
const awardRows = () => awardPool().map(awardRow).filter(Boolean).sort((a, b) => a.spare - b.spare || b.p.ppg - a.p.ppg);
async function countAwards() {
  const got = {}, list = awardPool();
  for (let i = 0; i < list.length; i += 6) await Promise.all(list.slice(i, i + 6).map(async p => {
    for (let go = 0; go < 2 && !got[p.id]; go++) try { const log = await fetchLog(p.id, SEASON, p.team), left = gamesLeft(p.team); if (left !== null && log.filter(r => r.played).length >= p.gp) got[p.id] = { games: awardGames(log), played: awardLog(log).length, left }; } catch {}
  }));
  if (list.length) Object.assign(TOOL, { counted: got, countedAt: Date.now() });
}
/* Resolves to true when everyone's games are counted. */
async function loadCounted() {
  if (!awardPool().length || !Object.keys(state.standings || {}).length) return false;
  const whole = () => !!TOOL.counted && awardPool().every(p => TOOL.counted[p.id]);
  if (!whole() && Date.now() - (TOOL.countedAt || 0) > 2e4 || Date.now() - (TOOL.countedAt || 0) > AWARD_FRESH) { TOOL.counting ||= countAwards().finally(() => { TOOL.counting = null; if (state.page === 'awards') render(); }); await TOOL.counting; }
  return whole();
}
function awardsPage() {
  if (!TOOL.counting) queueMicrotask(loadCounted);
  const rows = awardRows(), say = `<p class="say">MVP and All-NBA need 65 games. Here's how many more each contender can miss.</p>`;
  if (!rows.length) return pageTop('65 games', say + (state.standingError || TOOL.countedAt ? '<p class="wait">ESPN\'s games feed isn\'t answering. Try again in a minute.</p>' : '<p class="wait">Counting everyone\'s games</p>'));
  const row = r => manRow({ code: r.p.team, name: r.p.name, p: r.p, value: r.spare < 0 ? r.played : r.spare, tag: r.spare < 0 ? (r.played === 1 ? 'game' : 'games') : r.spare === 1 ? 'miss left' : 'misses left', small: r.why, href: '#savant/' + r.p.id });
  const group = (title, list) => (list.length ? `<section class="block"><h2 class="mid">${title}</h2></section><ol class="ranks">${list.map(row).join('')}</ol>` : '');
  const out = r => hurtOf(r.p.name)?.kind === 'out', alive = rows.filter(r => r.spare >= 0), risk = alive.filter(out), lead = risk[0], rest = alive.filter(r => !out(r)), gone = awardPool().filter(p => !TOOL.counted[p.id]).map(p => p.name);
  const top = lead ? `<section class="slide star" style="${teamStyle(lead.p.team)}">${img(logo(lead.p.team), 'crest')}${cutout(lead.p)}<i class="rise"></i><div class="copy"><p class="kicker">65-game watch</p><a href="#savant/${esc(lead.p.id)}">${headline(esc(lead.p.name), { lines: 2, max: 170, tag: 'h1' })}</a>${hurtTag(lead.p.name, true)}<div class="mega"><b>${lead.spare}</b><small>${lead.spare === 1 ? 'miss' : 'misses'}<br>left</small></div></div></section><section class="block">${say}</section>` : pageTop('65 or nothing', say, 2);
  const link = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`;
  return `${top}${group('Out right now', risk)}${group('Running out', rest.filter(r => r.spare <= 7))}${group("Can't reach 65", rows.filter(r => r.spare < 0))}${group('Room to spare', rest.filter(r => r.spare > 7))}<div class="block"><p class="line">${makeButton('awards')}</p></div>
<p class="note block">${gone.length ? `Couldn't load games for ${esc(gone.join(', '))}. ` : ''}Everyone on the ${link(CANDIDATES.allNBA.url, 'last two All-NBA teams')}, plus the ${link(CANDIDATES.ladder.url, `NBA.com MVP Ladder from ${dayName(CANDIDATES.ladder.date, { month: 'long', day: 'numeric' })}`)}. Only games of 20 minutes or more count, plus two of 15 to 20. The NBA Cup final counts too. A season-ending injury can still qualify at 62.</p>`;
}

/* Playoffs */
function bracket(conf) {
  const by = Object.values(state.standings || {}).filter(r => teamData(r.code)[2] === conf).sort((a, b) => a.playoffSeed - b.playoffSeed);
  return by.length === 15 ? by : null;
}
function playoffsPage() {
  const b = bracket(state.conf), pick = `<div class="pick" role="group" aria-label="Conference">${['East', 'West'].map(c => `<button data-conf="${c}" aria-pressed="${c === state.conf}">${c}</button>`).join('')}</div>`;
  const views = standingsViews('playoffs');
  if (!b) return pageTop(`The ${state.conf}`, pick + views + `<p class="wait">${state.standingError ? "ESPN's standings feed isn't answering." : 'Loading standings'}</p>`);
  const half = r => `<a class="half" href="#team/${r.code}" style="${teamStyle(r.code)}">${img(logo(r.code), 'mark')}<b>${esc(teamShort(r.code))}</b><small>${ordinal(Number(r.playoffSeed))}, ${esc(r.overall)}</small></a>`;
  const blank = (code, text) => `<span class="half" style="--team:#1a1a1a;--trim:#fff"><b>${text}</b><small>From the play-in</small></span>`;
  const match = (x, y, when) => `<div class="versus">${x}${y}<span class="when">${when}</span></div>`;
  const back = r => (r.gamesBehind === '-' ? 0 : Number(r.gamesBehind)), diff = (x, y) => { const d = back(b[y]) - back(b[x]); return d ? `${d} ${d === 1 ? 'game' : 'games'} apart` : 'Tied'; };
  return `${pageTop(`The ${state.conf}`, pick + views)}<div class="games">${match(half(b[0]), blank('', '8th'), 'Round one')}${match(half(b[1]), blank('', '7th'), 'Round one')}${match(half(b[2]), half(b[5]), 'Round one')}${match(half(b[3]), half(b[4]), 'Round one')}</div>
<section class="block"><h2 class="mid">The play-in</h2><p class="say">The 7-8 winner is the 7 seed. The loser gets one more shot at the 8 seed, against the 9-10 winner.</p></section><div class="games">${match(half(b[6]), half(b[7]), diff(6, 7))}${match(half(b[8]), half(b[9]), diff(8, 9))}</div>
<section class="block"><h2 class="mid">The cut lines</h2><div class="stats">${bigStat(Math.max(0, back(b[6]) - back(b[5])), `Games between 6th (${teamShort(b[5].code)}) and 7th (${teamShort(b[6].code)})`)}${bigStat(Math.max(0, back(b[10]) - back(b[9])), `Games between 10th (${teamShort(b[9].code)}) and 11th (${teamShort(b[10].code)})`)}</div>
<p class="line">${makeButton('standings', { conf: state.conf })}</p><p class="note">Seeds from ESPN, which breaks ties for us.</p></section>`;
}

/* Free agents */
function freeRows() {
  const all = Object.entries(LEAGUE.teams).flatMap(([code, t]) => t.players.filter(p => !p.twoWay && p.salary).map(p => ({ ...p, code })));
  const kind = p => (p.free?.year === capYear() ? (p.free.type === 'RFA' ? 'restricted' : 'open') : ['player', 'team', 'mutual'].includes(p.options[1]) ? p.options[1] : '');
  return all.map(p => ({ ...p, kind: kind(p) })).filter(p => p.kind && (TOOL.free === 'all' || TOOL.free === p.kind) && (!TOOL.freeTeam || TOOL.freeTeam === p.code)).sort((a, b) => b.salary - a.salary);
}
const FREE_KINDS = { open: 'Contract is up', restricted: 'Restricted', player: 'Player option', team: 'Team option', mutual: 'Mutual option' };
function freeAgentsPage() {
  if (!LEAGUE) return pageTop('Free agents', leagueWait('Loading contracts'));
  const rows = freeRows(), books = Object.entries(LEAGUE.teams).map(([code, t]) => ({ code, v: t.players.reduce((n, p) => n + (p.years[1] || 0), 0) })).sort((a, b) => a.v - b.v), max = Math.max(...books.map(b => b.v));
  return `${pageTop('Free agents', `<p class="say">Summer ${capYear()}. Biggest salaries first.</p><div class="pick scroll" data-keep="free" role="group" aria-label="Type">${[['all', 'Everyone'], ...Object.entries(FREE_KINDS)].map(([v, l]) => `<button data-free="${v}" aria-pressed="${v === TOOL.free}">${l}</button>`).join('')}</div><label class="solo">Team <select id="free-team"><option value="">All teams</option>${teams.map(t => `<option value="${t[0]}" ${t[0] === TOOL.freeTeam ? 'selected' : ''}>${esc(t[1])}</option>`).join('')}</select></label>`)}
${rows.length ? `<ol class="ranks">${rows.slice(0, 40).map(p => { const s = statsOf(p.name); return manRow({ code: p.code, name: p.name, p: { ...p, head: s?.head }, value: millions(p.salary), small: `${FREE_KINDS[p.kind]}${p.kind !== 'open' && p.years[1] ? `, ${millions(p.years[1])}` : ''}${s ? `. ${savFmt(s.ppg)} points` : ''}`, href: s && '#savant/' + s.id }); }).join('')}</ol><div class="block"><p class="line">${makeButton('freeagents')}</p></div>${rows.length > 40 ? `<p class="note block">Showing the 40 biggest of ${rows.length}.</p>` : ''}` : empty('Nobody', 'No player fits that.')}
<section class="block"><h2 class="mid">Already spent</h2><p class="say">Salaries on the books for ${seasonName(capYear() + 1)}, lowest first.</p><ul class="bars">${books.map(b => `<li style="${teamStyle(b.code)};--w:${(b.v / max * 100).toFixed(1)}%"><b><a href="#team/${b.code}">${esc(teamNick(b.code))}</a></b><span>${millions(b.v)}</span></li>`).join('')}</ul><p class="note">Options are counted as picked up. New signings, cap holds and draft picks aren't in here. The ${seasonName(capYear() + 1)} salary cap isn't set yet, so this isn't cap space.</p></section>${jjCredit()}`;
}

/* Straight-up swaps, checked one by one with the trade engine */
function swapSearch(name) {
  const p = leaguePlayer(name);
  if (!p) return null;
  const date = localDate(), from = p.team, works = [], maybe = [];
  // A team can't get back a player it traded away this season, so those never even get checked.
  const banned = (q, code) => q.notTo?.some(x => x.team === code && x.until >= date);
  const test = (to, back) => {
    const r = checkTrade(LEAGUE, { date, teams: [from, to], moves: [{ player: p.id, from, to }, ...back.map(q => ({ player: q.id, from: to, to: from }))] });
    if (r.verdict === 'works' || r.verdict === 'check') (r.verdict === 'works' ? works : maybe).push({ to, back, points: back.reduce((n, q) => n + (statsOf(q.name)?.ppg || 0), 0) });
  };
  for (const [to, t] of Object.entries(LEAGUE.teams)) {
    if (to === from || p.until > date || banned(p, to)) continue;
    const list = t.players.filter(q => !q.twoWay && q.salary && !(q.until > date) && !banned(q, from));
    if (!TOOL.two) list.forEach(q => test(to, [q]));
    else list.forEach((q, i) => list.slice(i + 1).forEach(z => { if (Math.min(q.salary, z.salary) > 4e6) test(to, [q, z]); }));
  }
  const gap = s => Math.abs(s.back.reduce((n, q) => n + q.salary, 0) - p.salary), order = l => l.sort((a, b) => gap(a) - gap(b));
  return { p, works: order(works), maybe: order(maybe) };
}
function swapsPage() {
  if (!LEAGUE || !SAV.currentData.length) return pageTop('Whose money matches', leagueDown ? leagueWait() : statsWait('Loading players and salaries'));
  const mine = SAV.currentData.find(p => p.id === state.arg), find = `<div class="sav-searchbar"><input class="find" type="search" id="swap-search" autocomplete="off" placeholder="Find a player" aria-label="Find a player"><div id="swap-results" class="sav-suggestions" hidden></div></div>`;
  if (!mine) return pageTop('Whose money matches', `<p class="say">Pick a player. We check every one-for-one and two-for-one in the league against the trade rules.</p>${find}`, 2);
  const found = swapSearch(mine.name);
  if (!found) return pageTop('Whose money matches', `<p class="say">We don't have a contract for ${esc(mine.name)}.</p>${find}`);
  if (!(found.p.salary > 0)) return pageTop('Whose money matches', `<p class="say">${esc(noSalaryLine([mine.name]))}</p>${find}`);
  const { p } = found, locked = p.until > localDate(), n = found.works.length + found.maybe.length;
  const row = (s, note) => { const best = [...s.back].sort((a, b) => b.salary - a.salary)[0], st = statsOf(best.name), id = x => String(x.id).replaceAll('-', '~'); return manRow({ code: s.to, name: s.back.map(q => q.name).join(' + '), p: { ...best, head: st?.head }, value: millions(s.back.reduce((k, q) => k + q.salary, 0)), small: `${teamShort(s.to)}, ${s.back.some(q => statsOf(q.name)) ? savFmt(s.points) + ' points' : 'no stats yet'}${note}`, href: `#trade/${p.team}-${s.to}/${[`${id(p)}.${p.team}.${s.to}`, ...s.back.map(q => `${id(q)}.${s.to}.${p.team}`)].join('_')}` }); };
  return `<section class="slide star" style="${teamStyle(p.team)}">${img(logo(p.team), 'crest')}${cutout(mine)}<i class="rise"></i><div class="copy"><p class="kicker">Whose money matches</p>${headline(esc(mine.name), { lines: 2, max: 170, tag: 'h1' })}<div class="mega"><b>${n}</b><small>${TOOL.two ? 'two-for-ones' : 'contracts'}<br>the rules allow</small></div><p class="line"><span>${millions(p.salary)} this season</span></p></div></section>
<section class="block"><p class="say"><b>Legal doesn't mean they'd say yes.</b> This only checks salaries and trade rules. Closest salary first.</p>${find}<div class="pick" role="group" aria-label="Trade size"><button data-two="" aria-pressed="${!TOOL.two}">One for one</button><button data-two="1" aria-pressed="${TOOL.two}">Two for one</button></div>${locked ? `<p class="say">${esc(mine.name)} can't be traded until ${esc(TRADE_DAY(p.until))}.</p>` : n ? '' : `<p class="say">Nothing works ${TOOL.two ? 'two for one' : 'straight up'}. ${TOOL.two ? '' : 'Try two for one, or '}${TOOL.two ? 'Build' : 'build'} a bigger deal in the <a href="#trade/${p.team}"><u>trade machine</u></a>.</p>`}</section>
<ol class="ranks">${found.works.slice(0, 40).map(s => row(s, '')).join('')}${found.maybe.slice(0, 15).map(s => row(s, '. Has a condition')).join('')}</ol>
<p class="note block">${found.works.length > 40 || found.maybe.length > 15 ? 'Showing the top results. ' : ''}${TOOL.two ? 'Two-for-ones skip players under $4M. ' : ''}Tap one to open it in the trade machine.</p>${jjCredit()}`;
}

/* Stat check */
function checkPage() {
  const v = TOOL.verdict, word = v && !v.problem && !v.wait ? claimWord(v) : '';
  return `${pageTop('Stat check', `<form id="claim-form"><textarea id="claim" class="find" rows="2" aria-label="The claim" placeholder="Paste a claim">${esc(TOOL.claim)}</textarea><p class="line"><button>Check it</button></p></form>`)}
<div id="claim-answer" aria-live="polite">${!v ? '' : v.wait ? '<p class="wait">Checking</p>' : v.problem ? `<section class="block"><p class="say">${esc(v.problem)}</p></section>` : `<section class="slide star" style="${teamStyle(v.player.team)}">${img(logo(v.player.team), 'crest')}${cutout(v.player)}<i class="rise"></i><div class="copy"><p class="kicker">${esc(v.player.name)}</p>${headline(word, { lines: 1, max: 260 })}<div class="mega"><b>${esc(v.value)}</b><small>${esc(v.label)}</small></div><p class="say">${esc(v.detail)}</p><p class="line">${makeButton('claim')}<a href="#savant/${esc(v.player.id)}">Player page</a></p></div></section>${v.rule ? `<p class="note block">${esc(v.rule)}</p>` : ''}`}</div>
<section class="block"><h2 class="mid">Try one</h2><ul class="tries">${claimIdeas().map(c => `<li><button data-claim="${esc(c)}">${esc(c)}</button></li>`).join('')}</ul><p class="note">Checks this regular season only, using ESPN's numbers. We round, so 30.4 counts as 30. Rankings use the NBA's own minimums, scaled to games played so far.</p></section>`;
}
function claimIdeas() {
  const [a, b, c] = leagueLeaders('ppg');
  return a ? [`${a.name} leads the league in scoring`, `${b.name} averages 30 points at home`, `${c.name} has 5 games with 35+ points`, `${a.name} shoots 40% from three in the last 10 games`] : [];
}
async function runClaim(text) {
  TOOL.claim = text;
  const c = readClaim(text, SAV.currentData, CLAIM_NICKS);
  if (c.problem) TOOL.verdict = c;
  else {
    let rows;
    if (claimNeedsLog(c)) { TOOL.verdict = { wait: true }; render(); try { rows = await fetchLog(c.player.id, SEASON, c.player.team); } catch {} }
    TOOL.verdict = { player: c.player, ...checkClaim(c, { rows, pool: claimPool(c) }) };
  }
  if (state.page === 'check') { render(); $('#claim-answer').scrollIntoView({ behavior: 'smooth' }); }
}

/* "Ruled out for Sunday's game" stops being news once Sunday is over. True when the day a note names is behind us. */
function gamePassed(i, today = gameDay()) {
  const day = (i.shortComment || '').match(/\b(Sun|Mon|Tues|Wednes|Thurs|Fri|Satur)day's\b/i)?.[0].slice(0, 3).toLowerCase(), at = Date.parse(i.date); if (!day) return false;
  const near = [-1, 0, 1, 2, 3, 4, 5].map(n => localDate(new Date(at + n * 864e5))).find(d => dayName(d).slice(0, 3).toLowerCase() === day); return !!near && near < today;
}
/* Players resting or away for personal reasons are out, not hurt, so nothing here calls a list "hurt". */
const outTitle = list => (!list.length || list.some(r => (r.kind || r.status || '').toLowerCase() === 'out') ? "Who's out" : 'Day-to-day');
/* Injuries. One list feeds the tags on every page. */
function readInjury(i, code) {
  const soft = /gtd|day/i.test(i.details?.fantasyStatus?.description || ''), word = (i.shortComment || '').match(/\b(questionable|doubtful|probable)\b/i)?.[1];
  const ruled = /\bruled out\b/i.test(i.shortComment || '') && Date.now() - Date.parse(i.date) < 36 * 36e5 && !gamePassed(i); // the status can lag behind the note
  const out = (/^out/i.test(i.status || '') && !soft) || (ruled && !word), label = out ? 'Out' : word ? word[0].toUpperCase() + word.slice(1).toLowerCase() : 'Day-to-day';
  return { code, name: i.athlete?.displayName, espn: /\/id\/(\d+)/.exec(i.athlete?.links?.[0]?.href)?.[1] || '', kind: out ? 'out' : 'maybe', label, part: i.details?.type || '', note: unsafeStory({ headline: i.shortComment || '' }) ? '' : i.shortComment || '', date: i.date, back: i.details?.returnDate || '' };
}
async function loadInjuries() {
  try {
    TOOL.injuries = (await fetchJSON(`${api}/injuries`, FEED_OK.injuries)).injuries.flatMap(t => t.injuries.map(i => readInjury(i, teamById(t.id)?.[0]))).filter(i => i.code && i.name);
    TOOL.hurt = new Map(TOOL.injuries.map(i => [playerKey(i.name), i])); TOOL.injuriesAt = Date.now(); TOOL.hurtError = false;
  } catch { TOOL.hurtError = true; }
  if (['home', 'game', 'team', 'savant', 'awards', 'injuries', 'trade', 'rookies', 'swaps', 'freeagents'].includes(state.page)) render();
}
const hurtOf = name => TOOL.hurt?.get(playerKey(name || ''));
const hurtTag = (name, long) => { const h = hurtOf(name); return h ? `<em class="hurt-tag ${h.kind}">${h.label}${long ? `${h.part ? `. ${esc(h.part)}` : ''}. ${esc(shortDate(h.date))}` : ''}</em>` : ''; };
/* One team's list, or the whole league's: who's out, then day-to-day, biggest scorers first. */
/* Biggest names first: his points, or his pay if he hasn't played yet ($2M counts like a point). */
const hurtSize = name => statsOf(name)?.ppg || (leaguePlayer(name)?.salary || 0) / 2e6;
const hurtOn = code => (TOOL.injuries || []).filter(i => !code || i.code === code).sort((a, b) => (b.kind === 'out') - (a.kind === 'out') || hurtSize(b.name) - hurtSize(a.name));
const hurtList = (list, league) => `<ul class="hurt">${list.map(r => { const s = statsOf(r.name); return `<li style="${teamStyle(r.code)}">${cutout(r, { tile: true, w: 260 })}<b>${s ? `<a href="#savant/${esc(s.id)}">${esc(r.name)}</a>` : esc(r.name)}</b><em class="hurt-tag ${r.kind}">${r.label}</em><p>${league ? esc(teamNick(r.code)) + '. ' : ''}<b class="when-hurt">${esc(shortDate(r.date))}</b> ${esc(r.note)}</p></li>`; }).join('')}</ul>`;
function injuriesPage() {
  const rows = hurtOn();
  if (!rows.length) return pageTop("Who's out", `<p class="wait">${TOOL.hurtError ? "ESPN's injury report isn't answering." : 'Loading the injury report'}</p>`);
  return `${pageTop("Who's out", `<div class="stats">${bigStat(rows.filter(r => r.kind === 'out').length, 'Out')}${bigStat(rows.filter(r => r.kind !== 'out').length, 'Day-to-day')}</div><p class="line">${makeButton('hurt')}</p>`)}<section class="block">${hurtList(rows.filter(r => r.kind === 'out').slice(0, 20), true)}</section><section class="block"><h2 class="mid">Day-to-day</h2>${hurtList(rows.filter(r => r.kind !== 'out').slice(0, 15), true)}<p class="note">From ESPN's injury report. The date is when each note was written, so an old "two more weeks" may nearly be up. Biggest scorers first. Every team page has its full list.</p>${TOOL.hurtError ? staleNote(TOOL.injuriesAt) : ''}</section>`;
}

/* Trades and signings that matter. Both teams announce the same trade, so each deal is shown once. */
const DEAL = /\b(acquired|traded)\b/i, SIGNING = /\bre-signed\b|extension|rest-of-season|remainder of the season|multiyear|\b(fired|hired|named)\b/i;
const tidyMoves = list => (list || []).map(x => ({ date: x.date, code: teamById(x.team?.id)?.[0], text: (x.description || '').split(/(?<=[a-z)]\.)\s+(?=[A-Z][a-z]+(?:ed|-signed)\b)/).filter(t => DEAL.test(t) || SIGNING.test(t)).join(' ') })).filter(x => x.code && x.text);
function oneEach(list, names) {
  const kept = [];
  for (const x of list) {
    const text = plainName(x.text), who = names.filter(n => text.includes(n)), deal = DEAL.test(x.text);
    const twin = kept.find(k => k.deal === deal && Math.abs(Date.parse(k.date) - Date.parse(x.date)) < 5 * 864e5 && (k.text === x.text || k.who.some(n => who.includes(n))));
    if (!twin) kept.push({ ...x, who, deal, codes: [x.code] });
    else { if (!twin.codes.includes(x.code)) twin.codes.push(x.code); if (x.text.length > twin.text.length) { twin.text = x.text; twin.code = x.code; } }
  }
  return kept;
}
const deals = () => oneEach(TOOL.moves || [], [...new Set([...Object.values(LEAGUE?.teams || {}).flatMap(t => t.players), ...SAV.currentData].map(p => plainName(p.name)))]);
/* ESPN files these by calendar year, so without dates the page is empty every January. */
const movesSpan = (now = Date.now()) => [now - 75 * 864e5, now + 864e5].map(t => localDate(new Date(t)).replaceAll('-', '')).join('-');
async function loadMoves() {
  try { TOOL.moves = tidyMoves((await fetchJSON(`${api}/transactions?limit=100&dates=${movesSpan()}`, FEED_OK.moves)).transactions); TOOL.movesError = false; } catch { TOOL.movesError = true; }
  if (['moves', 'team'].includes(state.page)) render();
}
const moveLine = x => `<li style="${teamStyle(x.code)}">${img(logo(x.code), 'mark')}<p>${esc(plainMove(x.text, x.code))}</p><small>${esc(new Date(x.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }))}</small></li>`;
function movesPage() {
  const all = deals(), part = (title, l) => (l.length ? `<section class="block"><h2 class="mid">${title}</h2><ul class="moves">${l.map(moveLine).join('')}</ul></section>` : '');
  return `${pageTop('Latest trades', TOOL.moves ? '' : `<p class="wait">${TOOL.movesError ? "ESPN's transaction feed isn't answering." : 'Loading moves'}</p>`, 2)}${part('Trades', all.filter(x => x.deal).slice(0, 10))}${part('Signings and firings', all.filter(x => !x.deal).slice(0, 10))}<p class="note block">Completed moves only, from ESPN. No rumours. Two-way deals, 10-day contracts and waivers are left out.</p>`;
}

document.addEventListener('click', e => {
  const b = e.target.closest('button'), d = b?.dataset;
  if (!b) return;
  if (d.rookie) { TOOL.rookie = d.rookie; render(); }
  else if (d.free) { TOOL.free = d.free; render(); }
  else if (d.two !== undefined) { TOOL.two = !!d.two; render(); }
  else if (d.claim) runClaim(d.claim);
});
document.addEventListener('submit', e => { if (e.target.id === 'claim-form') { e.preventDefault(); runClaim($('#claim').value); } });
document.addEventListener('keydown', e => { if (e.target.id === 'claim' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); runClaim(e.target.value); } });
document.addEventListener('change', e => { if (e.target.id === 'free-team') { TOOL.freeTeam = e.target.value; render(); } });
document.addEventListener('input', e => {
  if (e.target.id !== 'swap-search') return;
  const q = plainName(e.target.value), box = $('#swap-results'); box.hidden = !q;
  if (q) box.innerHTML = findPeople(q, SAV.currentData.filter(p => leaguePlayer(p.name)?.salary)).slice(0, 8).map(p => `<a class="search-item" href="#swaps/${esc(p.id)}">${img(facePics(p, { tile: true, w: 200 })[0])}${esc(p.name)}<small>${esc(p.team)}</small></a>`).join('') || '<div class="wait">No matching players.</div>';
});
