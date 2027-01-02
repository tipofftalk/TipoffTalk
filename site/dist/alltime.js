/* All-timers: the Savant pages for whole careers, #alltime. Loads data/alltime.json the first time it's opened.
   ESPN players carry career totals through last season (this season is added live). Greats ESPN doesn't cover
   carry the career averages from their Wikipedia page, so anything that needs shot totals is blank for them. */
const ALL_TIME = { raw: null, loading: false, failed: false };
/* Career minimums for the shooting stats: Basketball Reference's, which are the usual ones for all-time lists.
   https://www.basketball-reference.com/about/rate_stat_req.html (read December 28, 2026)
   Wikipedia has no totals, so those players carry what that site's own lists say about them: `m3` made 250 threes, `lowft` made fewer than 1,200 free throws. */
const ALL_MIN = { threePct: p => p.wiki ? p.m3 : p.threeM >= 250, ftPct: p => p.wiki ? !p.lowft : p.ftm >= 1200, efg: p => p.fgm >= 2000, ts: p => p.fga + .44 * p.fta >= 5000, astto: p => p.to >= 100 };
const COUNTED = 400; // games with steals and blocks on record before they can be ranked, the same bar as the points list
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
  const [gp, mpg, fgPct, threePct, ftPct, rpg, apg, spg, bpg, ppg] = r.c;
  /* The league started counting rebounds in 1950-51, minutes in 1951-52, and steals and blocks in 1973-74. `k` and `kr` are how many of his games had
     steals and blocks, and rebounds, when it wasn't all of them. Too few and the stat stays blank, so 31 games never stand in for a career. */
  const enough = n => n >= Math.min(gp, COUNTED), counted = { steals: r.k ?? (r.last < 1974 ? 0 : gp), rebounds: r.kr ?? gp };
  const steals = v => (enough(counted.steals) ? v : null), boards = enough(counted.rebounds) ? rpg : null;
  const per36 = (v, at) => { // only the seasons that have both the stat and his minutes
    if (!Number.isFinite(v) || !mpg) return null;
    const rows = (r.s || []).filter(x => x[2] !== null && x[at] !== null), games = rows.reduce((n, x) => n + x[1], 0);
    return !r.s || games === gp ? v / mpg * 36 : enough(games) ? rows.reduce((n, x) => n + x[1] * x[at], 0) / rows.reduce((n, x) => n + x[1] * x[2], 0) * 36 : null;
  };
  return Object.assign(p, { wiki: r.page, counted, source: { rpg }, m3: !!r.m3, lowft: !!r.lowft, aba: !!r.aba, gp, mpg, fgPct, threePct, ftPct, rpg: boards, apg, spg: steals(spg), bpg: steals(bpg), ppg, mins: gp * mpg, ts: null, efg: null, three36: null, astto: null, pts36: per36(ppg, 9), reb36: per36(boards, 5), ast36: per36(apg, 6), stl36: per36(steals(spg), 7), blk36: per36(steals(bpg), 8) });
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
  for (const r of ALL_TIME.raw.players) if (r.tm) LEGEND_TEAMS[r.id] ||= r.tm;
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
  if (['savant', 'blind', 'rank', 'play', 'versus', 'pickgames', 'remember', 'vault', 'onthisday', 'rivals'].includes(state.page)) render();
}
/* Greats most fans call by their first name. */
const FIRST_NAMES = ['LeBron James', 'Magic Johnson', 'Kobe Bryant', 'Luka Doncic', 'Giannis Antetokounmpo'];
/* "Steals and blocks were counted in 31 of Jerry West's 932 games, too few to rank him." */
function notCounted(p) {
  const games = n => `in ${n.toLocaleString('en-US')} of ${esc(p.name)}'s ${p.gp.toLocaleString('en-US')} games`, { steals, rebounds } = p.counted;
  return `${steals > 0 && steals < p.gp ? ` Steals and blocks were counted ${games(steals)}${p.spg === null ? ', too few to rank him' : ''}.` : ''}${rebounds < p.gp && Number.isFinite(p.source.rpg) ? ` Rebounds were counted ${games(rebounds)}${p.rpg === null ? `. He averaged ${savFmt(p.source.rpg)} in those, too few games to rank him` : ''}.` : ''}`;
}
const allTimeNote = () => { const w = (ALL_TIME.raw?.players || []).filter(r => r.c), m = savPlayer(SAV.player), used = SAV.mode === 'explore' ? [] : [m, SAV.mode === 'compare' ? savPlayer(SAV.opponent) : null].filter(p => p?.wiki);
  return `<div class="block"><details><summary>Who is in here</summary><p>Everyone with at least 400 NBA games whose career reached about 1985 or later, from ESPN, plus ${w.length} more from their Wikipedia pages, mostly players from before 1990 that ESPN leaves out. NBA games only, so ABA seasons don't count for anyone. Twelve of them are added up from their NBA seasons. Active players need 80 games to show up and 400 to be ranked.</p><p>The bars are percentiles against that group. Per-36 stats adjust for minutes, not for how fast teams played back then. Rebounds weren't counted before 1950-51, or steals and blocks before 1973-74, so a player needs 400 games since then to be ranked in them. There was no three-point line before 1979-80.</p><p>Shooting stats need a career's worth of shots: 250 made threes for three-point %, 2,000 made shots for effective field goal %, 5,000 scoring attempts for true shooting and 1,200 made free throws for free throw %. Players from Wikipedia have averages but no shot totals, so they aren't in true shooting or effective field goal %. Artis Gilmore would be in both top 10s, and Cedric Maxwell in true shooting. Careers marked ABA count those seasons too.</p></details><p class="note">Regular season only. Careers from <a href="https://www.espn.com/nba/stats" target="_blank" rel="noopener noreferrer">ESPN</a> and <a href="https://en.wikipedia.org/wiki/${encodeURIComponent(used[0]?.wiki || 'National_Basketball_Association')}" target="_blank" rel="noopener noreferrer">Wikipedia</a> (<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>, numbers rearranged).${used.map(notCounted).join('')}${used.length > 1 ? ` Also <a href="https://en.wikipedia.org/wiki/${encodeURIComponent(used[1].wiki)}" target="_blank" rel="noopener noreferrer">${esc(used[1].name)}</a>.` : ''}</p></div>`; };
