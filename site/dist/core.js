/* Shared helpers: teams and colours, live feeds, big headlines. */
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* code, name, conference, ESPN team number */
const teams=[['ATL','Atlanta Hawks','East',1],['BOS','Boston Celtics','East',2],['BKN','Brooklyn Nets','East',17],['CHA','Charlotte Hornets','East',30],['CHI','Chicago Bulls','East',4],['CLE','Cleveland Cavaliers','East',5],['DAL','Dallas Mavericks','West',6],['DEN','Denver Nuggets','West',7],['DET','Detroit Pistons','East',8],['GS','Golden State Warriors','West',9],['HOU','Houston Rockets','West',10],['IND','Indiana Pacers','East',11],['LAC','LA Clippers','West',12],['LAL','Los Angeles Lakers','West',13],['MEM','Memphis Grizzlies','West',29],['MIA','Miami Heat','East',14],['MIL','Milwaukee Bucks','East',15],['MIN','Minnesota Timberwolves','West',16],['NO','New Orleans Pelicans','West',3],['NY','New York Knicks','East',18],['OKC','Oklahoma City Thunder','West',25],['ORL','Orlando Magic','East',19],['PHI','Philadelphia 76ers','East',20],['PHX','Phoenix Suns','West',21],['POR','Portland Trail Blazers','West',22],['SAC','Sacramento Kings','West',23],['SA','San Antonio Spurs','West',24],['TOR','Toronto Raptors','East',28],['UTAH','Utah Jazz','West',26],['WSH','Washington Wizards','East',27]];
/* base: panel colour. trim: text on that panel. ink: the team's colour when it sits on black. */
const TEAM_COLORS = {
  ATL: ['#c8102e', '#fdb927', '#f0414f'], BOS: ['#007a3e', '#ffffff', '#12b563'], BKN: ['#1c1c1c', '#ffffff', '#ffffff'],
  CHA: ['#1d1060', '#19bfdb', '#19bfdb'], CHI: ['#ce1141', '#ffffff', '#f23a62'], CLE: ['#860038', '#e3bd7f', '#e3bd7f'],
  DAL: ['#0053a0', '#ffffff', '#3f9fee'], DEN: ['#0e2240', '#fec524', '#fec524'], DET: ['#1d428a', '#ffffff', '#f23f55'],
  GS: ['#1d428a', '#fdb927', '#fdb927'], HOU: ['#c10d2a', '#ffffff', '#f23f55'], IND: ['#0c2340', '#ffd520', '#ffd520'],
  LAC: ['#1d428a', '#ffffff', '#5f97ee'], LAL: ['#552583', '#fdb927', '#fdb927'], MEM: ['#1a2350', '#93b4ea', '#93b4ea'],
  MIA: ['#98002e', '#f9a01b', '#f9a01b'], MIL: ['#00471b', '#eee1c6', '#eee1c6'], MIN: ['#1c4a75', '#9fe065', '#83cc48'],
  NO: ['#0a2240', '#cfae6c', '#cfae6c'], NY: ['#1d428a', '#f58426', '#f58426'], OKC: ['#0068a8', '#ffffff', '#2fa9f0'],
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
async function fetchJSON(url) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 12000);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error('Feed unavailable');
    return await r.json();
  } finally { clearTimeout(timer); }
}
function safeUrl(u) { try { return /^https?:$/.test(new URL(u).protocol) ? u : '#'; } catch { return '#'; } }
function load(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }
function persist() { try { localStorage.setItem('tt-favorite-teams', JSON.stringify(state.fav)); localStorage.setItem('tt-saved-stories', JSON.stringify(state.savedStories)); } catch {} }

/* The NBA's day runs on Eastern time. Game times are shown in the visitor's own time zone. */
const localDate = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const dayName = (d, o = { weekday: 'long' }) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', o);
const shortDate = d => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const tipTime = d => new Date(d).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const ordinal = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const plainName = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f.'’]/g, '').toLowerCase().replace(/ (jr|sr|ii|iii|iv)$/, '').trim();
/* ESPN and the cap sheets spell a few names differently. This makes them match. */
const NAME_FIXES = { 'emanuel sharpe': 'emanuel sharp', 'ronald holland': 'ron holland', 'herbert jones': 'herb jones', 'svi mykhailiuk': 'sviatoslav mykhailiuk', 'pelle larson': 'pelle larsson', 'nahshon hyland': 'bones hyland' };
const playerKey = s => { const n = plainName(s).replace(/-/g, ' '); return NAME_FIXES[n] || n; };
const millions = n => '$' + (n / 1e6).toFixed(1) + 'M';

function img(url, cls = '', alt = '', fallback = '') {
  return `<img class="${cls}" src="${esc(url)}" alt="${esc(alt)}" loading="lazy" decoding="async" data-fallback="${esc(fallback)}">`;
}
/* A photo that fails to load is swapped for its fallback, or hidden. */
document.addEventListener('error', e => {
  const t = e.target;
  if (t.tagName !== 'IMG' || t.dataset.fallback === undefined) return;
  if (t.dataset.fallback) { t.src = t.dataset.fallback; t.dataset.fallback = ''; } else t.style.visibility = 'hidden';
}, true);

/* Cap sheets, contracts and picks. Live copy first, then the dated copy saved with the site. */
let LEAGUE = null, leagueByName = new Map();
async function refreshLeague() {
  for (const url of ['/api/league', 'data/league.json']) {
    try {
      const d = await fetchJSON(url);
      if (Object.keys(d.teams || {}).length !== 30) continue;
      LEAGUE = d;
      leagueByName = new Map(Object.entries(d.teams).flatMap(([code, t]) => t.players.map(p => [playerKey(p.name), { ...p, team: code }])));
      return;
    } catch {}
  }
}
const leaguePlayer = name => leagueByName.get(playerKey(name));
const bigPhoto = id => `/api/headshot?id=${id}`;
const tilePhoto = head => (head && !head.includes('a.espncdn.com') ? head : head ? head.replace('https://a.espncdn.com/i/', 'https://a.espncdn.com/combiner/i?img=/i/') + '&w=525&h=382' : '');
/* Cutout photo of a player. Heroes get the large NBA photo with ESPN's as backup; tiles get a small, quick one. */
function cutout(p, { tile } = {}) {
  if (p.all) return tile ? (p.head || !p.oldTeam ? img(p.head || logo(p.team), p.head ? 'cutout' : 'cutout crest', p.name) : '<i class="cutout"></i>') : p.nba ? img(bigPhoto(p.nba), 'cutout', p.name, p.head) : p.head || !p.oldTeam ? img(p.head || logo(p.team), p.head ? 'cutout' : 'cutout crest', p.name) : '';
  const id = p.nba || leaguePlayer(p.name)?.nba, espn = p.head || SAV.currentData.find(x => playerKey(x.name) === playerKey(p.name))?.head;
  const [first, second] = tile ? [tilePhoto(espn), id && bigPhoto(id)] : [id && bigPhoto(id), espn];
  return first || second ? img(first || second, 'cutout', p.name, first ? second || '' : '') : '';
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
const brandLogo = () => `brand/tipoff-fonts/${localDate().slice(5, 7) === '12' ? 'TT_logo_christmas' : 'TT_logo'}.png`;

const empty = (title, desc) => `<div class="nothing"><strong>${esc(title)}</strong><p>${esc(desc)}</p></div>`;
const bigStat = (value, label) => `<div class="stat"><b>${esc(value)}</b><small>${esc(label)}</small></div>`;
const record = s => Object.fromEntries((s || []).map(x => [x.name, x.displayValue ?? x.value]));
