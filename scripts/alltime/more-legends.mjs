/* Players ESPN leaves out, added December 2026 after checking our lists against Basketball Reference's all-time leaders.
   Wikipedia page name: position. The team comes from the season rows on the page. */
export const MORE = {
  // In a published top 25 (Basketball Reference, NBA only, read December 28, 2026)
};
/* Teams from the "1978-79 New York Knicks season" links in a season table: who he played most games for, what they were
   called then when it isn't today's name, and every stop as "NY1979 GS1983". A dash is an ABA season or a club that folded. */
export function franchises(seasons, erasSource) {
  const { ERA_NAMES, teams } = erasSource, by = {}, stops = [], unknown = new Set();
  const find = (club, year) => { // the club in that season, by the full name it used
    for (const [code, list] of Object.entries(ERA_NAMES)) { const on = list.filter(x => x[0] <= year).at(-1); if (on && on[1] !== '' && (on[1] || teams[code]) === club) return [code, on[2] || '']; }
    return null;
  };
  const years = {};
  for (const s of seasons) (years[s.year] ||= []).push(s);
  for (const [year, rows] of Object.entries(years)) {
    for (const s of rows) { s.at = s.aba ? null : find(s.club, s.year); if (!s.at && !s.aba) unknown.add(`${s.year} ${s.club || s.team}`); if (s.at) { const k = s.at.join('|'); by[k] = (by[k] || 0) + s.gp; } }
    const code = [...rows].sort((a, b) => b.gp - a.gp)[0].at?.[0] || '-';
    if (stops.at(-1)?.[0] !== code) stops.push([code, year]);
  }
  const codes = {}; for (const [k, n] of Object.entries(by)) codes[k.split('|')[0]] = (codes[k.split('|')[0]] || 0) + n;
  const top = o => Object.entries(o).sort((a, b) => b[1] - a[1])[0]?.[0] || '', team = top(codes), nick = top(Object.fromEntries(Object.entries(by).filter(([k]) => k.split('|')[0] === team))).split('|')[1] || '';
  return { team, nick, stops: stops.map(x => x.join('')).join(' '), unknown: [...unknown] };
}
