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
