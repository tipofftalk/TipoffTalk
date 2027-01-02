/* Every rotation player's totals, month by month, so the site can show who leveled up without a phone
   downloading 250 game logs. Everything is added up from ESPN's game logs. Nothing is estimated. */
const ESPN = 'https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/';
export const KEYS = ['n', 'mins', 'pts', 'reb', 'ast', 'stl', 'blk', 'fgm', 'fga', 'thm', 'tha', 'fta'];
export const seasonOf = (now = new Date()) => now.getUTCFullYear() + (now.getUTCMonth() >= 9 ? 1 : 0);
const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' });
const whole = v => { const n = Number(v); return v === null || v === undefined || v === '' || !Number.isFinite(n) ? null : n; };
const pair = v => { const m = /^(\d+)-(\d+)$/.exec(String(v ?? '')); return m ? [+m[1], +m[2]] : [0, 0]; };

/* One ESPN game log in, his games out, newest first. Same rules as the site's own game log: regular season only,
   no NBA Cup final, and only games he played in. */
export function gamesIn(d, season) {
  const group = (d?.seasonTypes || []).find(s => s.displayName?.includes('Regular Season') && s.displayName.includes(String(season - 1))), at = k => (d.names || []).indexOf(k), seen = new Set(), rows = [];
  for (const e of (group?.categories || []).flatMap(c => c.events || [])) {
    if (seen.has(e.eventId)) continue; seen.add(e.eventId);
    const meta = d.events?.[e.eventId] || {}, v = k => e.stats?.[at(k)], mins = whole(v('minutes')), pts = whole(v('points')), when = new Date(meta.gameDate);
    if (/cup.*(championship|final$)/i.test(meta.eventNote || '') || !(mins > 0) || pts === null || Number.isNaN(+when)) continue;
    const [fgm, fga] = pair(v('fieldGoalsMade-fieldGoalsAttempted')), [thm, tha] = pair(v('threePointFieldGoalsMade-threePointFieldGoalsAttempted')), [, fta] = pair(v('freeThrowsMade-freeThrowsAttempted'));
    rows.push({ date: day.format(when), n: 1, mins, pts, reb: whole(v('totalRebounds')) || 0, ast: whole(v('assists')) || 0, stl: whole(v('steals')) || 0, blk: whole(v('blocks')) || 0, fgm, fga, thm, tha, fta });
  }
  return rows.sort((a, b) => b.date.localeCompare(a.date));
}
export const total = rows => KEYS.map(k => rows.reduce((n, r) => n + r[k], 0));
/* { '2026-12': totals, ..., last10: totals, all: totals } */
export function spans(rows) {
  const out = {}; for (const m of [...new Set(rows.map(r => r.date.slice(0, 7)))].sort()) out[m] = total(rows.filter(r => r.date.startsWith(m)));
  if (rows.length >= 16) out.last10 = total(rows.slice(0, 10));
  return { ...out, all: total(rows) };
}
export function poolOf(d) {
  const spot = (cat, name) => (d.categories || []).find(c => c.name === cat)?.names?.indexOf(name) ?? -1, gp = spot('general', 'gamesPlayed'), ppg = spot('offensive', 'avgPoints');
  const read = (a, cat, i) => Number((a.categories || []).find(c => c.name === cat)?.totals?.[i]);
  return (d.athletes || []).filter(a => /^\d+$/.test(a.athlete?.id || '') && read(a, 'general', gp) >= 10 && read(a, 'offensive', ppg) >= 7).map(a => a.athlete.id);
}
export async function fetchMonths({ get = fetch, now = new Date(), lanes = 24 } = {}) {
  const season = seasonOf(now), json = async path => { const r = await get(ESPN + path, { signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error(`ESPN ${r.status}`); return r.json(); };
  const list = await json(`statistics/byathlete?limit=1000&season=${season}&seasontype=2&isqualified=false`);
  if (Number(list.requestedSeason?.year) !== season) throw new Error('ESPN sent another season');
  const ids = poolOf(list), queue = [...ids], players = {}, work = async () => { for (let id; (id = queue.shift());) for (let go = 0; go < 2; go++) try { const rows = gamesIn(await json(`athletes/${id}/gamelog?season=${season}`), season); if (rows.length) players[id] = spans(rows); break; } catch {} };
  await Promise.all(Array.from({ length: lanes }, work));
  const missing = ids.length - Object.keys(players).length;
  // A list with a lot of holes would crown the wrong man, so it isn't sent at all.
  if (!ids.length || missing > ids.length * .05) throw new Error(`${missing} of ${ids.length} game logs missing`);
  return { season, asOf: now.toISOString(), keys: KEYS, missing, players };
}
