/* Step 3 of the Vault: some games have no box score at ESPN, but the players' own game logs still list them. Read the
   logs of each of those seasons' top 110 scorers, top 30 rebounders and top 30 passers. node scripts/vault/holes.mjs FOLDER */
import { readFileSync, writeFileSync } from 'node:fs';
import { games } from './boxes.mjs';
const folder = process.argv[2], V = 'https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/', json = async u => { const r = await fetch(u, { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(r.status); return r.json(); };
const boxes = readFileSync(folder + '/boxes.ndjson', 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)), lost = new Set(boxes.filter(b => !b.box).map(b => b.id)), need = games(folder).filter(g => lost.has(g.id)), by = new Map(need.map(g => [g.id, g])), rows = [], jobs = [];
await Promise.all([...new Set(need.map(g => g.year))].map(async y => { for (const type of [2, 3]) {
  if (!need.some(g => g.year === y && g.type === type)) continue;
  const d = await json(`${V}statistics/byathlete?limit=1000&season=${y}&seasontype=${type}&isqualified=false`), at = (c, n) => d.categories.find(x => x.name === c).names.indexOf(n), v = (a, c, i) => Number(a.categories.find(x => x.name === c)?.totals?.[i]) || 0;
  const cols = [['offensive', 'avgPoints', 110], ['general', 'avgRebounds', 30], ['offensive', 'avgAssists', 30]], ids = new Set(cols.flatMap(([c, n, k]) => { const i = at(c, n); return [...d.athletes].sort((a, b) => v(b, c, i) - v(a, c, i)).slice(0, k).map(a => a.athlete.id); }));
  const names = new Map(d.athletes.map(a => [a.athlete.id, a.athlete.displayName])); for (const id of ids) jobs.push([id, y, names.get(id)]);
} }));
let failed = 0; const seen = new Set(), total = jobs.length;
await Promise.all(Array.from({ length: 20 }, async () => { for (let j; (j = jobs.shift());) try {
  const [id, y, name] = j, d = await json(`${V}athletes/${id}/gamelog?season=${y}`), two = s => String(s || '').split('-').map(Number);
  for (const e of (d.seasonTypes || []).flatMap(s => s.categories || []).flatMap(c => c.events || [])) { const key = e.eventId + id; if (!by.has(e.eventId) || seen.has(key)) continue; seen.add(key);
    const q = n => e.stats[d.names.indexOf(n)], [fgm, fga] = two(q('fieldGoalsMade-fieldGoalsAttempted')), [tm, ta] = two(q('threePointFieldGoalsMade-threePointFieldGoalsAttempted')), [fm, fa] = two(q('freeThrowsMade-freeThrowsAttempted'));
    rows.push({ game: e.eventId, code: d.events[e.eventId]?.team?.abbreviation, id, name, pts: +q('points'), reb: +q('totalRebounds'), ast: +q('assists'), stl: +q('steals'), blk: +q('blocks'), fg: [fgm, fga], three: [tm, ta], ft: [fm, fa], mins: +q('minutes') }); }
} catch { failed++; } }));
writeFileSync(folder + '/holes.json', JSON.stringify(rows)); const found = new Set(rows.filter(r => r.mins > 0).map(r => r.game));
console.log(`${total} logs read, ${failed} failed. ${found.size} of ${need.length} games found. 40+: ${rows.filter(r => r.pts >= 40).map(r => `${r.name} ${r.pts} (${by.get(r.game).day})`).join(', ')}`);
