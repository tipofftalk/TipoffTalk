/* Step 5: every rotation player's game log, every season, for Has anyone ever? Run it until it says "all logs done".
   node scripts/vault/logs.mjs FOLDER [seconds] [first season] [last season] */
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
const [folder, seconds = '50', first = '1994', last = '2027'] = process.argv.slice(2); mkdirSync(folder, { recursive: true });
const V = 'https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/', stop = Date.now() + seconds * 1000, lines = f => (existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) : []);
const json = async u => { for (let go = 0; ; go++) try { const r = await fetch(u, { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(r.status); return await r.json(); } catch (e) { if (go === 2) throw e; } };
const file = `${folder}/logs-${first}-${last}.ndjson`, done = new Set(lines(file).map(x => x.who + '-' + x.y)), day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }), pair = v => { const m = /^(\d+)-(\d+)$/.exec(v || ''); return m ? [+m[1], +m[2]] : [null, null]; }, num = v => (/^\d+$/.test(v ?? '') ? +v : null);
let got = 0, failed = 0, left = 0;
for (let y = Number(first); y <= Number(last); y++) {
  const list = `${folder}/players-${y}.json`; if (!existsSync(list)) {
    if (Date.now() > stop) { left++; continue; }
    const all = new Map(); for (const t of [2, 3]) { const d = await json(`${V}statistics/byathlete?limit=1000&season=${y}&seasontype=${t}&isqualified=false`).catch(() => ({ athletes: [] })); const spot = (c, n) => d.categories?.find(x => x.name === c)?.names.indexOf(n), gp = spot('general', 'gamesPlayed'), reb = spot('general', 'avgRebounds'), pts = spot('offensive', 'avgPoints'), ast = spot('offensive', 'avgAssists'), v = (a, c, i) => Number(a.categories.find(x => x.name === c)?.totals[i]) || 0;
      for (const a of d.athletes || []) if (v(a, 'general', gp) && (v(a, 'offensive', pts) >= 4 || v(a, 'general', reb) >= 4 || v(a, 'offensive', ast) >= 2.5)) all.set(a.athlete.id, a.athlete.displayName); }
    if (!all.size) { console.log('no players for', y); continue; } (await import('node:fs')).writeFileSync(list, JSON.stringify([...all]));
  }
  const queue = JSON.parse(readFileSync(list)).filter(([id]) => !done.has(id + '-' + y));
  await Promise.all(Array.from({ length: 24 }, async () => { for (let p; Date.now() < stop && (p = queue.shift());) try {
    const d = await json(`${V}athletes/${p[0]}/gamelog?season=${y}`), at = k => (d.names || []).indexOf(k), seen = new Set(), rows = [];
    for (const st of d.seasonTypes || []) { if (/pre/i.test(st.displayName)) continue; for (const e of (st.categories || []).flatMap(c => c.events || [])) {
      const m = d.events?.[e.eventId]; if (!m || seen.has(e.eventId)) continue; seen.add(e.eventId); const v = k => e.stats?.[at(k)];
      rows.push([e.eventId, Number(day.format(new Date(m.gameDate)).replaceAll('-', '')), m.team?.abbreviation, m.opponent?.abbreviation, num(v('minutes')), num(v('points')), num(v('totalRebounds')), num(v('assists')), num(v('steals')), num(v('blocks')), ...pair(v('fieldGoalsMade-fieldGoalsAttempted')), ...pair(v('threePointFieldGoalsMade-threePointFieldGoalsAttempted')), ...pair(v('freeThrowsMade-freeThrowsAttempted'))]);
    } }
    appendFileSync(file, JSON.stringify({ who: p[0], name: p[1], y, rows }) + '\n'); got++;
  } catch { failed++; } }));
  left += queue.length;
}
console.log(`${first}-${last}: ${got} logs saved, ${failed} failed, ${left} to go${left + failed ? '' : '. All logs done.'}`);
