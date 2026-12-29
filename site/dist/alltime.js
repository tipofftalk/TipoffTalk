/* All-timers: the Savant pages for whole careers, #alltime. Loads data/alltime.json the first time it's opened.
   ESPN players carry career totals through last season (this season is added live). Greats ESPN doesn't cover
   carry the career averages from their Wikipedia page, so anything that needs shot totals is blank for them. */
const ALL_TIME = { raw: null, loading: false, failed: false };
const ALL_MIN = { threePct: p => p.threeA >= 250, three36: p => p.threeA >= 250, ftPct: p => p.wiki || p.fta >= 500, astto: p => p.to >= 100 };
const nbaTile = id => `/api/headshot?id=${id}&small=1`; // through our own server, because the NBA's can stall in a browser
const careerSpan = (first, last, active) => `${first - 1} to ${active ? 'now' : last}`;
const T_KEYS = ['gp', 'mins', 'fgm', 'fga', 'threeM', 'threeA', 'ftm', 'fta', 'reb', 'ast', 'stl', 'blk', 'to', 'pts'];

function allTimePlayer(r, now) {
  const active = r.last >= SEASON || !!now, look = careerTeam({ id: r.id, all: true }), team = look.team || r.team;
  const p = { id: r.id, name: r.name, position: r.pos || '-', team, nick: look.nick, colors: look.colors, oldTeam: !look.logo, teamName: look.name, photo: r.last >= 2016 && now?.team !== team ? seasonPhoto(r.nba, team, look.year) : '', all: true, active, nba: r.nba || 0, span: careerSpan(r.first, r.last, active), head: r.nba ? nbaTile(r.nba) : r.h ? `https://a.espncdn.com/i/headshots/nba/players/full/${r.id}.png` : '', head2: r.nba && r.h ? `https://a.espncdn.com/i/headshots/nba/players/full/${r.id}.png` : '' };
  if (r.t) {
    T_KEYS.forEach((k, i) => { p[k] = r.t[i] + (now && Number.isFinite(now[k]) ? now[k] : 0); });
    const per = k => (p.gp ? p[k] / p.gp : null), pc = (a, b) => (b > 0 ? 100 * a / b : null);
    Object.assign(p, { mpg: per('mins'), ppg: per('pts'), rpg: per('reb'), apg: per('ast'), spg: per('stl'), bpg: per('blk'), fgPct: pc(p.fgm, p.fga), threePct: pc(p.threeM, p.threeA), ftPct: pc(p.ftm, p.fta) });
    return savDerive(p);
  }
  const [gp, mpg, fgPct, threePct, ftPct, rpg, apg, spg, bpg, ppg] = r.c, rate = v => (Number.isFinite(v) && mpg ? v / mpg * 36 : null);
  return Object.assign(p, { wiki: r.page, aba: !!r.aba, gp, mpg, fgPct, threePct, ftPct, rpg, apg, spg, bpg, ppg, mins: gp * mpg, ts: null, efg: null, three36: null, astto: null, pts36: rate(ppg), reb36: rate(rpg), ast36: rate(apg), stl36: rate(spg), blk36: rate(bpg) });
}
/* Season rows for the Wikipedia players, so career arcs and same-age comparisons work for them too. */
function wikiSeasons(r) {
  const by = new Map(), keys = ['avgMinutes', 'fieldGoalPct', 'threePointFieldGoalPct', 'avgRebounds', 'avgAssists', 'avgSteals', 'avgBlocks', 'avgPoints'];
  for (const [year, g, ...v] of r.s || []) { const o = by.get(year) || { g: 0, sum: keys.map(() => 0), has: keys.map(() => true) }; o.g += g; v.forEach((x, i) => { if (x === null) o.has[i] = false; else o.sum[i] += x * g; }); by.set(year, o); }
  return [...by].sort((a, b) => a[0] - b[0]).map(([year, o]) => ({ year, label: `${year - 1}-${String(year).slice(-2)}`, team: legendTeam(r.id, year), teams: [[legendTeam(r.id, year), o.g]].filter(t => t[0]), age: seasonAge(r.dob, year), gamesPlayed: o.g, ...Object.fromEntries(keys.map((k, i) => [k, o.has[i] && o.g ? o.sum[i] / o.g : null])) }));
}
function buildAllTime() {
  if (!ALL_TIME.raw) return;
  const now = new Map(SAV.currentData.map(p => [p.id, p]));
  for (const r of ALL_TIME.raw.players) if (r.c) PLAYER.career[r.id] ||= { seasons: wikiSeasons(r), draft: '' };
  ALL_TIME.players = ALL_TIME.raw.players.map(r => allTimePlayer(r, now.get(r.id)));
  if (SAV.year === 'all') { SAV.data = ALL_TIME.players; SAV.season = 'Career'; SAV.status = 'ready'; allTimeDefaults(); }
}
function allTimeDefaults() {
  if (!savPlayer(SAV.player) && !(state.arg && SAV.mode === 'profile')) SAV.player = '1035';
  if (!savPlayer(SAV.opponent) || SAV.opponent === SAV.player) SAV.opponent = SAV.player === '1966' ? '1035' : '1966';
}
/* Switch the Savant pages between this season and whole careers. */
function savScope(all) {
  if (all === (SAV.year === 'all')) return;
  Object.assign(SAV, { team: 'all', pos: 'all', query: '', minPoints: '', minTS: '', limit: 30 });
  PLAYER.age = 0;
  if (all) {
    Object.assign(SAV, { year: 'all', season: 'Career', data: ALL_TIME.players || [], status: ALL_TIME.players ? 'ready' : 'loading' });
    if (ALL_TIME.players) allTimeDefaults(); else loadAllTime();
  } else {
    Object.assign(SAV, { year: SEASON, season: SAV.currentSeason, data: SAV.currentData, status: SAV.currentData.length ? 'ready' : 'loading' });
    if (!SAV.currentData.length) refreshSavant(SEASON);
    else { if (!savPlayer(SAV.player)) SAV.player = savDefault().id; if (!savPlayer(SAV.opponent) || SAV.opponent === SAV.player) SAV.opponent = SAV.data.find(p => p.id !== SAV.player).id; }
  }
}
async function loadAllTime() {
  if (ALL_TIME.loading) return;
  ALL_TIME.loading = true;
  try { const r = await fetch('data/alltime.json'); if (!r.ok) throw new Error(r.status); ALL_TIME.raw = await r.json(); buildAllTime(); ALL_TIME.failed = false; } catch { ALL_TIME.failed = true; if (SAV.year === 'all') SAV.status = 'error'; }
  ALL_TIME.loading = false;
  if (['savant', 'play', 'versus'].includes(state.page)) render();
}
/* Greats most fans call by their first name. */
const FIRST_NAMES = ['LeBron James', 'Magic Johnson', 'Kobe Bryant', 'Luka Doncic', 'Giannis Antetokounmpo'];
const allTimeNote = () => { const w = (ALL_TIME.raw?.players || []).filter(r => r.c), m = savPlayer(SAV.player), used = SAV.mode === 'explore' ? [] : [m, SAV.mode === 'compare' ? savPlayer(SAV.opponent) : null].filter(p => p?.wiki);
  return `<div class="block"><details><summary>Who is in here</summary><p>Everyone with at least 400 NBA games whose career reached about 1985 or later, from ESPN, plus ${w.length} earlier greats from their Wikipedia pages. ESPN is missing some players from the 80s. Active players need 80 games to show up and 400 to be ranked.</p><p>The bars are percentiles against that group. Per-36 stats adjust for minutes, not for how fast teams played back then. Steals and blocks weren't counted before 1973-74, and there was no three-point line before 1979-80. Careers marked ABA count those seasons too.</p></details><p class="note">Regular season only. Careers from <a href="https://www.espn.com/nba/stats" target="_blank" rel="noopener noreferrer">ESPN</a> and <a href="https://en.wikipedia.org/wiki/${encodeURIComponent(used[0]?.wiki || 'National_Basketball_Association')}" target="_blank" rel="noopener noreferrer">Wikipedia</a> (<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>, numbers rearranged).${used.length > 1 ? ` Also <a href="https://en.wikipedia.org/wiki/${encodeURIComponent(used[1].wiki)}" target="_blank" rel="noopener noreferrer">${esc(used[1].name)}</a>.` : ''}</p></div>`; };
