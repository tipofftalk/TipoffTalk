/* Step 4 of the Vault: writes site/dist/data/vault.json. node scripts/vault/build.mjs FOLDER
   Every 40-point, 22-rebound or 18-assist game since November 1993. */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { BIG, games } from './boxes.mjs';
import { roundOf } from './rounds.mjs';
const folder = process.argv[2], out = new URL('../../site/dist/data/vault.json', import.meta.url), big = p => p.pts >= BIG.points || p.reb >= BIG.rebounds || p.ast >= BIG.assists;
const real = new Map(games(folder).map(g => [g.id, g])), boxes = readFileSync(folder + '/boxes.ndjson', 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)), holes = existsSync(folder + '/holes.json') ? JSON.parse(readFileSync(folder + '/holes.json')) : [];
const nba = new Map(JSON.parse(readFileSync(new URL('../../site/dist/data/alltime.json', import.meta.url))).players.map(p => [String(p.id ?? p[0]), p]));
/* ESPN uses the team code of the day. The site keeps one code per team and looks up the old name from the season. */
const now = c => ({ NJ: 'BKN', SEA: 'OKC', VAN: 'MEM', VANCOUVER: 'MEM' })[c] || c;
const G = [], P = [], R = [], gi = new Map(), pi = new Map();
const add = (g, code, p, counted) => {
  if (!gi.has(g.id)) { const h = g.sides.find(s => s.home) || g.sides[0], a = g.sides.find(s => s !== h); gi.set(g.id, G.push([g.id, Number(g.day), g.year, ...roundOf(g), now(h.code), h.pts, now(a.code), a.pts]) - 1); }
  if (!pi.has(p.id)) pi.set(p.id, P.push([p.id, p.name]) - 1);
  R.push([gi.get(g.id), pi.get(p.id), now(code) === G[gi.get(g.id)][5] ? 1 : 0, p.pts, p.reb, p.ast, p.stl, p.blk, ...p.fg, ...p.three, ...p.ft, ...(counted ? [1] : [])]);
};
for (const b of boxes) { const g = real.get(b.id); if (g && b.box) for (const t of b.box) for (const p of t.rows) if (big(p)) add(g, t.code, p, b.counted); }
for (const p of holes) { const g = real.get(p.game); if (g && p.mins > 0 && big(p)) add(g, p.code, { ...p, reb: p.reb || null }, false); }
const last = Math.max(...[...real.values()].map(g => Number(g.day))), first = Math.min(...[...real.values()].map(g => Number(g.day))), lost = new Set(boxes.filter(b => !b.box).map(b => b.id)); for (const p of holes) if (p.mins > 0) lost.delete(p.game);
writeFileSync(out, JSON.stringify({ first, last, games: real.size, missing: [...lost].filter(id => real.has(id)).length, big: BIG, g: G, p: P, r: R }));
console.log(`${R.length} nights by ${P.length} players in ${G.length} games, ${first} to ${last}. ${lost.size} games have no player numbers.`);
