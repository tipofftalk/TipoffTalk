/* Shared helpers: teams and colours, live feeds, big headlines. */
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* code, name, conference, ESPN team number */
const teams=[['ATL','Atlanta Hawks','East',1],['BOS','Boston Celtics','East',2],['BKN','Brooklyn Nets','East',17],['CHA','Charlotte Hornets','East',30],['CHI','Chicago Bulls','East',4],['CLE','Cleveland Cavaliers','East',5],['DAL','Dallas Mavericks','West',6],['DEN','Denver Nuggets','West',7],['DET','Detroit Pistons','East',8],['GS','Golden State Warriors','West',9],['HOU','Houston Rockets','West',10],['IND','Indiana Pacers','East',11],['LAC','LA Clippers','West',12],['LAL','Los Angeles Lakers','West',13],['MEM','Memphis Grizzlies','West',29],['MIA','Miami Heat','East',14],['MIL','Milwaukee Bucks','East',15],['MIN','Minnesota Timberwolves','West',16],['NO','New Orleans Pelicans','West',3],['NY','New York Knicks','East',18],['OKC','Oklahoma City Thunder','West',25],['ORL','Orlando Magic','East',19],['PHI','Philadelphia 76ers','East',20],['PHX','Phoenix Suns','West',21],['POR','Portland Trail Blazers','West',22],['SAC','Sacramento Kings','West',23],['SA','San Antonio Spurs','West',24],['TOR','Toronto Raptors','East',28],['UTAH','Utah Jazz','West',26],['WSH','Washington Wizards','East',27]];
/* base: panel colour. trim: text on that panel. ink: the team's colour when it sits on black. */
const TEAM_COLORS = {
  ATL: ['#b80d28', '#ffd56e', '#f0414f'], BOS: ['#007a3e', '#ffffff', '#12b563'], BKN: ['#1c1c1c', '#ffffff', '#ffffff'],
  CHA: ['#1d1060', '#19bfdb', '#19bfdb'], CHI: ['#ce1141', '#ffffff', '#f23a62'], CLE: ['#860038', '#e3bd7f', '#e3bd7f'],
  DAL: ['#0053a0', '#ffffff', '#3f9fee'], DEN: ['#0e2240', '#fec524', '#fec524'], DET: ['#1d428a', '#ffffff', '#f23f55'],
  GS: ['#1d428a', '#fdb927', '#fdb927'], HOU: ['#c10d2a', '#ffffff', '#f23f55'], IND: ['#0c2340', '#ffd520', '#ffd520'],
  LAC: ['#1d428a', '#ffffff', '#5f97ee'], LAL: ['#552583', '#fdb927', '#fdb927'], MEM: ['#1a2350', '#93b4ea', '#93b4ea'],
  MIA: ['#8c002a', '#ffc060', '#f9a01b'], MIL: ['#00471b', '#eee1c6', '#eee1c6'], MIN: ['#1c4a75', '#9fe065', '#83cc48'],
  NO: ['#0a2240', '#cfae6c', '#cfae6c'], NY: ['#1d428a', '#ffb375', '#f58426'], OKC: ['#0068a8', '#ffffff', '#2fa9f0'],
  ORL: ['#0150b5', '#ffffff', '#4a93f3'], PHI: ['#1d428a', '#ffffff', '#f23f55'], PHX: ['#29127a', '#ff8b45', '#ff7a33'],
  POR: ['#c4222c', '#ffffff', '#f4494e'], SAC: ['#5a2d81', '#ffffff', '#ab7ddb'], SA: ['#17191b', '#c4ced4', '#c4ced4'],
  TOR: ['#ce1141', '#ffffff', '#f5305a'], UTAH: ['#4e008e', '#a9c9f5', '#a9c9f5'], WSH: ['#002b5c', '#ffffff', '#f23f55'],
};
const teamStyle = code => { const [base, trim, ink] = TEAM_COLORS[code] || ['#161616', '#ffffff', '#ffffff']; return `--team:${base};--trim:${trim};--ink:${ink}`; };
const teamData = code => teams.find(t => t[0] === code);
const teamById = id => teams.find(t => t[3] === Number(id));
const teamNick = code => (code === 'POR' ? 'Trail Blazers' : teamData(code)?.[1].split(' ').pop() || code);
/* The name fans use when space is tight. */
const teamShort = code => ({ MIN: 'Wolves', POR: 'Blazers', CLE: 'Cavs', DAL: 'Mavs', PHI: 'Sixers' }[code] || teamNick(code));
const logo = code => `https://a.espncdn.com/i/teamlogos/nba/500-dark/${String(code).toLowerCase()}.png`;

const api = 'https://site.web.api.espn.com/apis/site/v2/sports/basketball/nba';
async function fetchJSON(url, ok) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 12000);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error('Feed unavailable');
    const d = await r.json();
    if (ok && !ok(d)) throw new Error('Feed changed shape');
    return d;
  } finally { clearTimeout(timer); }
}
const pointsOf = c => Number(c.score?.displayValue ?? c.score) || 0;
/* Does each ESPN answer look the way it should? One that doesn't counts as down, so the site never says "No games" or 0-0 when it just can't tell. */
const listOf = (l, ok, share = 1) => Array.isArray(l) && l.length > 0 && l.filter(ok).length >= l.length * share;
function gameOk(g) {
  const c = g?.competitions?.[0], s = c?.status || g?.status, t = s?.type, two = c?.competitors;
  if (!Array.isArray(two) || two.length !== 2 || !two.every(x => x.team?.id && x.homeAway) || !['pre', 'in', 'post'].includes(t?.state) || !Date.parse(g.date || c.date)) return false;
  if (t.state === 'pre' || calledOff(g)) return true;
  const pts = two.map(x => parseFloat(x.score?.displayValue ?? x.score));
  return pts.every(Number.isFinite) && (t.state === 'post' ? pts[0] !== pts[1] : pts[0] + pts[1] > 0 || !(s.period > 1));
}
const FEED_OK = {
  // ESPN lists every date with a game. An empty night only counts when that date isn't on the list.
  scores: (d, date) => (d.events?.length ? d.events.every(gameOk) && d.events.some(g => localDate(new Date(g.date)) === date)
    : Array.isArray(d.events) && listOf(d.leagues?.[0]?.calendar, x => /^\d{4}-\d\d-\d\d/.test(x)) && !d.leagues[0].calendar.some(x => x.startsWith(date))),
  game: d => gameOk(d.header),
  schedule: d => listOf(d.events, gameOk, .9),
  news: d => listOf(d.articles, a => a.headline && a.links, .5),
  injuries: d => listOf(d.injuries, t => t.id && Array.isArray(t.injuries)) && listOf(d.injuries.flatMap(t => t.injuries), i => i.athlete?.displayName && i.status, .9),
  moves: d => listOf(d.transactions, x => x.date && x.description && x.team, .5),
  standings: r => r.length === 30 && r.every(x => [x.wins, x.losses, x.playoffSeed].every(v => v !== undefined && v !== '' && Number.isFinite(Number(v))) && x.overall) && (r.some(x => Number(x.wins)) || /^(0[89]|10)/.test(localDate().slice(5))), // everyone at 0-0 is only true before the season
  stats: l => listOf(l, p => [p.ppg, p.mpg, p.pts, p.fga].every(Number.isFinite), .8),
  log: d => Array.isArray(d.names) && ['minutes', 'points', 'totalRebounds', 'assists'].every(k => d.names.includes(k)),
};
/* Under numbers we couldn't refresh: what time they're from. */
const staleNote = at => (at ? `<p class="note warn">ESPN isn't answering. This is from ${localDate(new Date(at)) === localDate() ? '' : gameDate(at) + ', '}${tipTime(at)}.</p>` : '');
function safeUrl(u) { try { return /^https?:$/.test(new URL(u).protocol) ? u : '#'; } catch { return '#'; } }
/* Saved things that got damaged count as empty, so a bad save can never blank the site. */
function load(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v === null || v === undefined || typeof v !== typeof d || Array.isArray(v) !== Array.isArray(d) ? d : v; } catch { return d; } }
const saveLocal = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
/* Always edits the newest saved copy, so two open tabs don't undo each other. `mine` is what this tab has, for phones that won't save. */
function changeSaved(k, mine, edit) { const next = edit(load(k, mine)); saveLocal(k, next); return next; }
const savedTeams = () => load('tt-favorite-teams', []).filter(teamData), savedStories = () => load('tt-saved-stories', []).filter(a => a?.title);

/* The NBA's day runs on Eastern time. Game times are shown in the visitor's own time zone. */
const localDate = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
/* A basketball night ends at 4 in the morning Eastern, so late games stay on "Today" until they're over. */
const gameDay = (d = new Date()) => localDate(new Date(d.getTime() - 4 * 36e5));
/* The Eastern date of a game, like "Dec 28". Everyone sees the same date for the same game. */
const gameDate = (d, o = { month: 'short', day: 'numeric' }) => dayName(localDate(new Date(d)), o);
const dayName = (d, o = { weekday: 'long' }) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', o);
/* The season's name in ESPN's feeds is the year it ends: 2026-27 is 2027. A new one starts on October 20, about opening night. This is the only place it's set. */
const seasonYear = (day = localDate()) => Number(day.slice(0, 4)) + (day.slice(5) >= '10-20' ? 1 : 0);
const seasonName = y => `${y - 1}-${String(y).slice(-2)}`;
const SEASON = seasonYear();
/* Contracts go by the season the salary file is for, which can turn over on a different day. */
const capYear = () => (LEAGUE ? Number(LEAGUE.rules.season.slice(0, 4)) + 1 : SEASON);
const shortDate = d => (typeof d === 'number' ? gameDate(d) : new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })); // a number means now, stamped with the league's date
/* The fan's own clock. Where that would land on another day than the game's date (Europe, mostly), Eastern time, and it says so. */
const tipTime = d => { const t = new Date(d), o = { hour: 'numeric', minute: '2-digit' }; return new Intl.DateTimeFormat('en-CA').format(t) === localDate(t) ? t.toLocaleTimeString('en-US', o) : t.toLocaleTimeString('en-US', { ...o, timeZone: 'America/New_York' }) + ' ET'; };
const ordinal = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const plainName = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f.'’]/g, '').toLowerCase().replace(/ (jr|sr|ii|iii|iv)$/, '').trim();
/* ESPN and the cap sheets spell a few names differently. This makes them match. */
const NAME_FIXES = { 'emanuel sharpe': 'emanuel sharp', 'ronald holland': 'ron holland', 'herbert jones': 'herb jones', 'svi mykhailiuk': 'sviatoslav mykhailiuk', 'pelle larson': 'pelle larsson', 'nahshon hyland': 'bones hyland' };
const playerKey = s => { const n = plainName(s).replace(/-/g, ' '); return NAME_FIXES[n] || n; };
/* Finding people: exact words first, then names that start that way, then names one letter off. */
const SEARCH_NICKS = { sga: 'Shai Gilgeous-Alexander', wemby: 'Victor Wembanyama', kd: 'Kevin Durant', ad: 'Anthony Davis', bron: 'LeBron James', king: 'LeBron James', steph: 'Stephen Curry', 'steph curry': 'Stephen Curry', dame: 'Damian Lillard', cp3: 'Chris Paul', pg: 'Paul George', kat: 'Karl-Anthony Towns', joker: 'Nikola Jokic', ant: 'Anthony Edwards', ja: 'Ja Morant', shaq: "Shaquille O'Neal", mj: 'Michael Jordan', ai: 'Allen Iverson', 'dr j': 'Julius Erving', dwade: 'Dwyane Wade', 'd wade': 'Dwyane Wade', tmac: 'Tracy McGrady', spida: 'Donovan Mitchell', 'the greek freak': 'Giannis Antetokounmpo' };
function oneOff(a, b) {
  if (a.length > b.length) [a, b] = [b, a];
  if (b.length - a.length > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  return a.length === b.length ? a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2)) : a.slice(i) === b.slice(i + 1);
}
function findPeople(q, list) {
  const typed = plainName(q), nick = SEARCH_NICKS[typed] && plainName(SEARCH_NICKS[typed]), words = typed.split(/[\s-]+/).filter(Boolean);
  if (!words.length) return [];
  const rank = p => {
    const n = plainName(p.name), parts = n.split(/[\s-]+/);
    if (n === nick) return 0; if (n === typed) return 0;
    if (words.every(w => parts.includes(w))) return 1;
    if (words.every(w => parts.some(x => x.startsWith(w)))) return 2;
    if (n.includes(typed)) return 3;
    return words.every(w => parts.some(x => x.startsWith(w) || (w.length > 3 && oneOff(w, x)))) ? 4 : -1;
  };
  const known = p => (p.ppg || 0) * (p.gp >= 10 || leaguePlayer(p.name)?.salary >= 1e7 ? 1 : .3); // two hot games don't outrank a star
  return list.map(p => [rank(p), p]).filter(x => x[0] >= 0).sort((a, b) => a[0] - b[0] || known(b[1]) - known(a[1])).map(x => x[1]);
}
const millions = n => '$' + (n / 1e6).toFixed(1) + 'M';
/* A missing salary is never shown, or counted, as $0. */
const payText = p => (p.salary > 0 ? millions(p.salary) : 'No salary listed');
const noSalaryLine = names => (names.length > 1 ? `We don't have salaries for ${names.join(' and ')} right now.` : `We don't have ${names[0]}'s salary right now.`);

/* ESPN's logos are 500 wide. Small ones only need a small file, which is most of a page's weight on a slow phone. */
const smallLogo = (url, cls) => (/\/i\/teamlogos\/nba\/500/.test(url) && !/crest|club|cutout/.test(cls) ? `${url.replace('https://a.espncdn.com/i/', 'https://a.espncdn.com/combiner/i?img=/i/')}&w=${/mark/.test(cls) ? 300 : 160}&h=${/mark/.test(cls) ? 300 : 160}` : url);
function img(url, cls = '', alt = '', fallback = '') {
  url = smallLogo(String(url), cls);
  return `<img class="${cls}" src="${esc(url)}" alt="${esc(alt)}" loading="lazy" decoding="async" data-fallback="${esc(fallback)}">`;
}
/* A photo that fails to load is swapped for the next address in its fallback, or hidden. */
document.addEventListener('error', e => {
  const t = e.target;
  if (t.tagName !== 'IMG' || t.dataset.fallback === undefined) return;
  const [next, ...rest] = t.dataset.fallback.split(' ');
  t.dataset.fallback = rest.join(' ');
  if (next) { t.classList.toggle('crest', next.includes('/teamlogos/')); t.src = next; } else t.style.visibility = 'hidden';
}, true);

/* Cap sheets, contracts and picks. Live copy first, then the dated copy saved with the site. */
let LEAGUE = null, leagueByName = new Map();
/* The server checks the salary file closely. This is the last look before the site trusts one. */
function goodLeague(d) {
  const list = Object.values(d?.teams || {}), money = v => Number.isFinite(v) && v > 9e7;
  return list.length === 30 && list.every(t => t.players?.length >= 10 && money(t.apron) && money(t.tax) && Array.isArray(t.picks) && Array.isArray(t.tpes)) && list.flatMap(t => t.players).filter(p => !p.twoWay && !(p.salary > 0)).length <= 5
    && /^\d{4}-\d\d-\d\d$/.test(d.asOf || '') && money(d.rules?.cap) && /^\d{4}-\d\d$/.test(d.rules.season || '');
}
let leagueDown = false;
const leagueWait = text => (leagueDown ? '<p class="say">Salaries and picks are down right now.</p><p class="line"><button data-again>Try again</button></p>' : `<p class="wait">${text}</p>`);
async function refreshLeague() {
  for (const url of ['/api/league', 'data/league.json']) {
    try {
      const d = await fetchJSON(url);
      if (!goodLeague(d)) continue;
      LEAGUE = d;
      leagueByName = new Map(Object.entries(d.teams).flatMap(([code, t]) => t.players.map(p => [playerKey(p.name), { ...p, team: code }])));
      leagueDown = false; movePlayers(); return;
    } catch {}
  }
  leagueDown = !LEAGUE;
}
/* ESPN keeps a traded player on his old team until he plays for the new one. The salary list moves him the same day. */
function movePlayers() {
  for (const p of typeof SAV === 'undefined' ? [] : SAV.currentData) { const now = leaguePlayer(p.name)?.team; if (now && now !== p.team) { p.was ||= p.team; p.team = now; } }
}
const leaguePlayer = name => leagueByName.get(playerKey(name));
const bigPhoto = id => `/api/headshot?id=${id}`;
const tilePhoto = (head, w = 525) => (head && !head.includes('a.espncdn.com') ? head : head ? head.replace('https://a.espncdn.com/i/', 'https://a.espncdn.com/combiner/i?img=/i/') + `&w=${w}&h=${Math.round(w * .7276)}` : '');
/* Cutout photo of a player. Heroes get the large NBA photo with ESPN's as backup; tiles get a small, quick one. */
function cutout(p, { tile, w } = {}) {
  if (p.all) return tile ? (p.head || !p.oldTeam ? img(p.head || logo(p.team), p.head ? 'cutout' : 'cutout crest', p.name, p.head2 ? tilePhoto(p.head2, w || 260) : '') : '<i class="cutout"></i>') : p.nba ? img(p.photo || bigPhoto(p.nba), 'cutout', p.name, p.photo ? bigPhoto(p.nba) : p.head) : p.head || !p.oldTeam ? img(p.head || logo(p.team), p.head ? 'cutout' : 'cutout crest', p.name) : '';
  const crest = tile && teamData(p.code || p.team)?.[0], pics = facePics(p, { tile, w }), [first, ...rest] = crest ? [...pics, logo(crest)] : pics;
  return first ? img(first, pics.length ? 'cutout' : 'cutout crest', p.name, rest.join(' ')) : '';
}

/* Two teams on one chart need two colours. When theirs are close, the away team is drawn in white (or gray against a white home team). */
function chartInks(away, home, near = 130) {
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), [a, h] = [away, home].map(c => (TEAM_COLORS[c] || ['', '', '#ffffff'])[2]);
  const gap = (x, y) => Math.hypot(...rgb(x).map((v, i) => v - rgb(y)[i]));
  return [gap(a, h) > near ? a : gap('#ffffff', h) > 130 ? '#ffffff' : '#8d8d8d', h];
}

/* Headline that grows until it fills its space. `lines` is the most lines it may use. */
const headline = (html, { lines = 3, max = 300, tag = 'h2', cls = '' } = {}) => `<${tag} class="hl ${cls}" data-fit="${lines}" data-max="${max}">${html}</${tag}>`;
function fitHeadlines() {
  for (const el of $$('[data-fit]')) {
    const width = el.clientWidth;
    if (!width) continue;
    let lo = 20, hi = Math.min(Number(el.dataset.max), innerHeight * .5, 420);
    const lines = Number(el.dataset.fit);
    while (hi - lo > .5) {
      const mid = (lo + hi) / 2;
      el.style.fontSize = mid + 'px';
      if (el.scrollWidth <= width + 1 && el.offsetHeight <= lines * mid * .84 + 2) lo = mid; else hi = mid;
    }
    el.style.fontSize = Math.floor(lo * 2) / 2 + 'px';
    el.style.marginTop = Math.ceil(el.offsetHeight * .14 + lo * .06) + 'px'; // room for the 1.14 stretch
  }
}
addEventListener('resize', () => requestAnimationFrame(fitHeadlines));
document.fonts.ready.then(fitHeadlines);

/* The Christmas logo runs through December, then the regular one takes over by itself. */
const brandLogo = small => `brand/tipoff-fonts/${localDate().slice(5, 7) === '12' ? (small ? 'TT_logo_christmas_small' : 'TT_logo_christmas') : 'TT_logo'}.png`;

/* Draws one part of a page. If it can't, that part says so and everything around it stays up. */
function part(draw, page) {
  try { if (page && globalThis.partsMissing?.(page)) throw new Error('a script is missing'); return draw(); }
  catch (e) { console.error(e); return `<section class="block ${page ? 'first' : ''}">${page ? headline("This page didn't load", { lines: 2, max: 150, tag: 'h1' }) : '<p class="say">This part didn\'t load.</p>'}<p class="line"><button data-again>Try again</button></p></section>`; }
}
const attempt = async job => { try { return await job(); } catch (e) { console.error(e); } };
const empty = (title, desc) => `<div class="nothing"><strong>${esc(title)}</strong><p>${esc(desc)}</p></div>`;
const bigStat = (value, label) => `<div class="stat"><b>${esc(value)}</b><small>${esc(label)}</small></div>`;
const record = s => Object.fromEntries((s || []).map(x => [x.name, x.displayValue ?? x.value]));
