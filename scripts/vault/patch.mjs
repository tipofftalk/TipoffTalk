/* Step 6: games the player logs leave out. Any game where a team has under 6 logged players, or where the night's leader
   isn't in the logs, gets its full box score read. Run until "all patched". node scripts/vault/patch.mjs FOLDER [seconds] [part/of] */
import { appendFileSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { games, reader } from './boxes.mjs';
const [folder, seconds = '50', part = '0/1'] = process.argv.slice(2), [n, of] = part.split('/').map(Number), by = new Map(), lines = f => (existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) : []);
for (const f of readdirSync(folder + '/logs').filter(x => x.startsWith('logs-'))) for (const x of lines(`${folder}/logs/${f}`)) for (const r of x.rows) { if (!by.has(r[0])) by.set(r[0], []); by.get(r[0]).push([x.who, r[2]]); }
const thin = g => { const l = by.get(g.id) || [], c = {}; for (const [, t] of l) c[t] = (c[t] || 0) + 1; return Object.values(c).filter(v => v >= 6).length < 2; };
const lost = g => g.sides.some(s => [['points', 30], ['rebounds', 15], ['assists', 12]].some(([k, v]) => s.top[k]?.[0] >= v && !(by.get(g.id) || []).some(x => x[0] === String(s.top[k][1]))));
const done = new Set(readdirSync(folder).filter(f => f.startsWith('patch-')).flatMap(f => lines(`${folder}/${f}`).map(x => x.id))), all = games(folder).filter(g => thin(g) || lost(g)), want = all.filter(g => !done.has(g.id)).filter((_, i) => i % of === n), queue = [...want], read = reader(), stop = Date.now() + seconds * 1000; let got = 0, failed = 0;
await Promise.all(Array.from({ length: 14 }, async () => { for (let g; Date.now() < stop && (g = queue.shift());) try {
  const r = await fetch(`https://site.web.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=${g.id}`, { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw 0; const d = await r.json(), box = read(d), code = Object.fromEntries((d.header?.competitions?.[0]?.competitors || []).map(c => [String(c.team.id), c.team.abbreviation]));
  appendFileSync(`${folder}/patch-${n}.ndjson`, JSON.stringify({ id: g.id, day: g.day, counted: !!box?.counted, rows: box ? box.teams.flatMap(t => t.rows.filter(p => p.pts || p.reb || p.ast).map(p => [p.id, p.name, code[t.id], p.mins, p.pts, p.reb, p.ast, p.stl, p.blk])) : null }) + '\n'); got++;
} catch { failed++; } }));
console.log(`part ${part}: ${all.length} games need it, ${got} read, ${failed} failed, ${want.length - got} to go${want.length === got ? '. All patched.' : ''}`);
