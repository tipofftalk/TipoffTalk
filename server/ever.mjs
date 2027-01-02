/* Has anyone ever? Every big line since November 1993, and the question a fan types in. */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
export const STATS = ['pts', 'reb', 'ast', 'stl', 'blk'];
/* What the file holds: [points, rebounds, assists, steals, blocks]. A question is only answered when every line that could match is in the file. */
export const bigLine = ([p, r, a, s, b]) => p >= 30 || r >= 15 || a >= 12 || s >= 6 || b >= 6 || p + r + a >= 40 || [p, r, a, s, b].filter(n => n >= 10).length >= 3;
export function askFrom(params) { const ask = STATS.map(k => { const v = params.get(k) || '0'; return /^\d{1,3}$/.test(v) ? Number(v) : NaN; }); return ask.some(Number.isNaN) || !ask.some(Boolean) ? null : ask; }
let file = null;
export const loadLines = () => (file ||= JSON.parse(gunzipSync(readFileSync(new URL('./ever/lines.json.gz', import.meta.url)))));
/* A row in the file: [day, game, player, team, opponent, 1 home + 2 won + 4 playoffs, points, rebounds, assists, steals, blocks] */
export function answer(ask, d = loadLines(), limit = 60) {
  if (!bigLine(ask)) return { ask, common: true, last: d.last };
  const hits = d.rows.filter(r => ask.every((n, i) => r[6 + i] >= n)), men = new Map();
  for (const r of hits) men.set(r[2], (men.get(r[2]) || 0) + 1);
  const rows = hits.slice(0, limit).map(r => ({ id: r[1], date: String(r[0]).replace(/(....)(..)(..)/, '$1-$2-$3'), who: d.who[r[2]][0], name: d.who[r[2]][1], team: d.codes[r[3]], opponent: d.codes[r[4]], home: !!(r[5] & 1), won: !!(r[5] & 2), post: !!(r[5] & 4), pts: r[6], reb: r[7], ast: r[8], stl: r[9], blk: r[10] }));
  const most = [...men].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([i, n]) => { const best = hits.filter(r => r[2] === i).sort((a, b) => b[6] + b[7] + b[8] - a[6] - a[7] - a[8])[0]; return { who: d.who[i][0], name: d.who[i][1], n, team: d.codes[best[3]], year: best[0] }; });
  return { ask, count: hits.length, men: men.size, rows, most, last: d.last, games: d.games, missing: d.missing };
}

/* Games from after the file was made, straight from every player's ESPN game log, so last night's triple-double counts this morning. */
const ESPN = 'https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/';
const NOW = { NJ: 'BKN', SEA: 'OKC', VAN: 'MEM', GSW: 'GS', NYK: 'NY', NOP: 'NO', SAS: 'SA', UTA: 'UTAH', WAS: 'WSH' };
const easternDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' });
const seasonOf = day => Math.floor(day / 1e4) + (Math.floor(day / 100) % 100 >= 10 ? 1 : 0);
/* One game log in. Every game he played after `last`, as [day, game, team, opponent, flags, points, rebounds, assists, steals, blocks]. */
export function newGames(d, last) {
  const at = k => (d?.names || []).indexOf(k), keys = ['points', 'totalRebounds', 'assists', 'steals', 'blocks'].map(at), mins = at('minutes'), seen = new Set(), out = [];
  for (const type of d?.seasonTypes || []) {
    if (/pre-?season|all-?star/i.test(type.displayName || '')) continue;
    for (const e of (type.categories || []).flatMap(c => c.events || [])) {
      const g = d.events?.[e.eventId], when = new Date(g?.gameDate); if (!g || seen.has(e.eventId) || Number.isNaN(+when)) continue; seen.add(e.eventId);
      const day = Number(easternDay.format(when).replaceAll('-', '')), code = t => NOW[t?.abbreviation] || t?.abbreviation, line = keys.map(i => Number(e.stats?.[i]));
      if (!(day > last) || !(Number(e.stats?.[mins]) > 0) || !line.every(Number.isFinite) || !/^[WL]$/.test(g.gameResult || '') || !code(g.team) || !code(g.opponent)) continue;
      out.push([day, e.eventId, code(g.team), code(g.opponent), (g.atVs === 'vs' ? 1 : 0) + (g.gameResult === 'W' ? 2 : 0) + (/post-?season/i.test(type.displayName || '') ? 4 : 0), ...line]);
    }
  }
  return out;
}
/* The file with the newer games added. The file itself isn't changed. */
export function joinLines(d, players) {
  const who = [...d.who], codes = [...d.codes], had = new Set(d.rows.filter(r => r[0] >= d.last).map(r => r[1] + '-' + d.who[r[2]][0])), rows = [], ids = new Set();
  const spot = (list, test, add) => { const i = list.findIndex(test); return i < 0 ? list.push(add) - 1 : i; }; let last = d.last;
  for (const p of players) for (const [day, game, team, opponent, flags, ...line] of p.games) {
    last = Math.max(last, day); ids.add(game); if (!bigLine(line) || had.has(game + '-' + p.id)) continue;
    rows.push([day, game, spot(who, w => w[0] === p.id, [p.id, p.name]), spot(codes, c => c === team, team), spot(codes, c => c === opponent, opponent), flags, ...line]);
  }
  return { ...d, who, codes, last, games: d.games + ids.size, rows: [...rows.sort((a, b) => b[0] - a[0]), ...d.rows] };
}
export async function fetchLines({ get = fetch, now = new Date(), d = loadLines(), lanes = 32 } = {}) {
  const json = async path => { const r = await get(ESPN + path, { signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error(`ESPN ${r.status}`); return r.json(); };
  const today = Number(easternDay.format(now).replaceAll('-', '')), players = [];
  for (let season = seasonOf(d.last); season <= seasonOf(today); season++) {
    const list = await json(`statistics/byathlete?limit=1000&season=${season}&seasontype=2&isqualified=false`); if (Number(list.requestedSeason?.year) !== season) continue; // not started yet
    const men = (list.athletes || []).map(a => a.athlete).filter(a => /^\d+$/.test(a?.id || '')), queue = [...men]; let lost = 0;
    await Promise.all(Array.from({ length: lanes }, async () => { for (let a; (a = queue.shift());) for (let go = 0; go < 2; go++) try { players.push({ id: a.id, name: a.displayName, games: newGames(await json(`athletes/${a.id}/gamelog?season=${season}`), d.last) }); break; } catch { if (go) lost++; } }));
    if (!men.length || lost > men.length * .03) throw new Error(`${lost} of ${men.length} game logs missing`);
  }
  return joinLines(d, players);
}
