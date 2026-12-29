/* Who counts as a league leader. These are the NBA's own minimums, scaled to the games his team has played so far,
   from https://www.nba.com/stats/help/statminimums (read December 28, 2026). Its game-by-game chart rounds up, so we do too.
   Games: 70% of the team's games, 58 of 82. The old "or 1,400 points" way in is gone. Rookie leaders need half of everything.
   The NBA makes one exception, only once the season ends: a player short on games still leads if his total over 58 games
   would win. We don't work that out. */
const FULL_SEASON = 82, OF_GAMES = { games: .7 };
const NBA_MINIMUMS = {
  ppg: OF_GAMES, rpg: OF_GAMES, apg: OF_GAMES, spg: OF_GAMES, bpg: OF_GAMES, mpg: OF_GAMES, tpg: OF_GAMES, topg: OF_GAMES,
  fgPct: { full: 300, what: 'made field goals', has: p => p.fgm }, threePct: { full: 82, what: 'made threes', has: p => p.threeM }, ftPct: { full: 125, what: 'made free throws', has: p => p.ftm },
  astto: { full: 200, what: 'assists', has: p => p.ast },
  // The NBA sets no minimum for these two. Basketball Reference's: https://www.basketball-reference.com/about/rate_stat_req.html
  efg: { full: 300, what: 'made field goals', has: p => p.fgm, ours: true }, ts: { full: 500, what: 'scoring attempts', has: p => p.fga + .44 * p.fta, ours: true },
  // The NBA's minimum for its per-48-minute leaders
  ...Object.fromEntries(['pts36', 'three36', 'ast36', 'reb36', 'stl36', 'blk36'].map(k => [k, { full: 2000, what: 'minutes', has: p => p.mins }])),
};
/* Games a player's team has played. Finished seasons are 82. Without the standings, the most games any teammate has played. */
function teamGames(code, year = SEASON) {
  if (year !== SEASON) return FULL_SEASON;
  const s = state.standings?.[code], n = s ? Number(s.wins) + Number(s.losses) : NaN;
  return Number.isFinite(n) ? n : Math.max(0, ...SAV.currentData.filter(p => p.team === code).map(p => p.gp));
}
/* What he needs and what he has. `share` is .5 for rookie leaders. */
function minimumFor(p, key, { share = 1, year = SEASON } = {}) {
  const m = NBA_MINIMUMS[key], games = teamGames(p.team, year); if (!m) return null;
  const need = Math.ceil((m.games ? m.games * games : m.full * games / FULL_SEASON) * share - 1e-9);
  return { need, has: m.games ? p.gp : m.has(p), what: m.games ? 'games' : m.what };
}
function qualifies(p, key, options) { const m = minimumFor(p, key, options); return !m || m.has >= m.need; }
/* Everyone who counts, best first. */
const leagueLeaders = (key, { list = SAV.currentData, ...options } = {}) => list.filter(p => Number.isFinite(p[key]) && qualifies(p, key, options)).sort((a, b) => b[key] - a[key]);
/* The rule in one line, for the page the ranking is on. */
function minimumLine(key, share = 1) {
  const m = NBA_MINIMUMS[key]; if (!m) return '';
  const whose = m.ours ? `${share < 1 ? 'half of ' : ''}Basketball Reference's rule. The NBA doesn't have one for this stat` : `the NBA's own rule${share < 1 ? ' for rookies' : ''}`;
  return `To be ranked, a player needs ${m.games ? `${Math.round(m.games * share * 100)}% of his team's games` : `${(m.full * share).toLocaleString('en-US')} ${m.what} over a full season, scaled to games played so far`}. That's ${whose}.`;
}
/* The same rule in a few words, for a graphic. */
function minimumShort(key, share = 1) {
  const m = NBA_MINIMUMS[key]; if (!m) return '';
  return `Min. ${m.games ? `${Math.round(m.games * share * 100)}% of team games` : `on pace for ${(m.full * share).toLocaleString('en-US')} ${m.what}`}`;
}
