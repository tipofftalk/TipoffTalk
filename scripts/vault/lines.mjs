/* Step 7: every big line since November 1993, for Has anyone ever? node scripts/vault/lines.mjs FOLDER
   Writes server/ever/lines.json.gz. A line is kept when `bigLine` says so, and the page only answers questions that rule covers. */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { games } from './boxes.mjs';
import { bigLine } from '../../server/ever.mjs';
const [folder] = process.argv.slice(2), lines = f => (existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) : []), all = new Map(games(folder).map(g => [g.id, g])), rows = new Map(), names = {}; let bad = 0;
const add = (id, who, name, team, v) => { const g = all.get(id); if (!g) { bad++; return; } const k = id + '-' + who; names[who] = name; if (!rows.has(k)) rows.set(k, [g, who, team, v.map(x => x ?? 0)]); };
for (const f of readdirSync(folder + '/logs').filter(x => x.startsWith('logs-'))) for (const x of lines(`${folder}/logs/${f}`)) for (const r of x.rows) add(r[0], x.who, x.name, r[2], r.slice(5, 10));
const before = rows.size, unread = []; for (const f of readdirSync(folder).filter(f => f.startsWith('patch-'))) for (const x of lines(`${folder}/${f}`)) { if (!x.rows) { unread.push(x.id); continue; } for (const r of x.rows) add(x.id, r[0], r[1], r[2], r.slice(4, 9)); }
for (const x of lines(folder + '/boxes.ndjson')) for (const t of x.box || []) for (const p of t.rows) add(x.id, p.id, p.name, t.code, [p.pts, p.reb, p.ast, p.stl, p.blk]);
console.log('rows', before, 'then', rows.size, 'not our games', bad, 'never read', unread.length);
const who = [], at = {}, codes = [], code = c => { let i = codes.indexOf(c); if (i < 0) i = codes.push(c) - 1; return i; }, out = [];
for (const [g, id, team, v] of rows.values()) { if (!bigLine(v)) continue; if (!(id in at)) at[id] = who.push([id, names[id]]) - 1; const us = g.sides.find(s => s.code === team) || null, them = g.sides.find(s => s !== us); if (!us) { bad++; continue; } out.push([Number(g.day), g.id, at[id], code(us.code), code(them.code), (us.home ? 1 : 0) + (us.won ? 2 : 0) + (g.type === 3 ? 4 : 0), ...v]); }
out.sort((a, b) => b[0] - a[0]); mkdirSync('server/ever', { recursive: true }); const gz = gzipSync(JSON.stringify({ last: out[0][0], games: all.size, missing: unread.length, who, codes, rows: out }), { level: 9 }); writeFileSync('server/ever/lines.json.gz', gz); console.log('kept', out.length, 'players', who.length, 'size', gz.length, 'bad', bad);
const td = {}; for (const r of out) if (r.slice(6, 11).filter(n => n >= 10).length >= 3) { const t = td[who[r[2]][1]] ||= [0, 0]; t[r[5] & 4 ? 1 : 0]++; } console.log(Object.entries(td).sort((a, b) => b[1][0] - a[1][0]).slice(0, 14).map(([n, t]) => n + ' ' + t.join('+')).join(', '));
