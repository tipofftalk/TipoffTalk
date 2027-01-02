/* Step 1 of the Vault: every final score since the 1993-94 season, with each team's leading scorer, rebounder and
   passer, from ESPN's daily scoreboards. It picks up where it stopped, so run it until it says "all days done".
   node scripts/vault/pull.mjs FOLDER [seconds] [first year] [last year] */
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
const [folder, seconds = '50', first = '1993', last = String(new Date().getUTCFullYear())] = process.argv.slice(2); mkdirSync(folder, { recursive: true });
const file = `${folder}/days.ndjson`, done = new Set(existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l).day) : []), stop = Date.now() + seconds * 1000;
const days = [], today = new Date(Date.now() - 36 * 36e5).toISOString().slice(0, 10).replaceAll('-', '');
for (let d = new Date(`${first}-10-25T12:00:00Z`); d.getUTCFullYear() <= Number(last); d.setUTCDate(d.getUTCDate() + 1)) {
  const y = d.getUTCFullYear(), m = d.getUTCMonth() + 1, key = d.toISOString().slice(0, 10).replaceAll('-', '');
  if (key <= today && !done.has(key) && ((m >= 10 && m <= 12) || m <= 6 || (m >= 7 && (y === 2020 || (y === 2021 && m === 7))))) days.push(key);
}
let got = 0, failed = 0; const queue = [...days];
await Promise.all(Array.from({ length: 16 }, async () => {
  for (let day; Date.now() < stop && (day = queue.shift());) try {
    const r = await fetch(`https://site.web.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=${day}&limit=60`, { signal: AbortSignal.timeout(12000) }); if (!r.ok) throw 0;
    const games = ((await r.json()).events || []).filter(e => e.status?.type?.completed).map(e => { const c = e.competitions[0]; return { id: e.id, type: e.season?.type, year: e.season?.year, note: c.notes?.[0]?.headline || '', sides: c.competitors.map(t => ({ code: t.team.abbreviation, home: t.homeAway === 'home', pts: Number(t.score), won: !!t.winner, top: Object.fromEntries((t.leaders || []).map(l => [l.name, l.leaders?.[0] ? [Number(l.leaders[0].value), String(l.leaders[0].athlete?.id || ''), l.leaders[0].athlete?.displayName || ''] : null])) })) }; });
    appendFileSync(file, JSON.stringify({ day, games }) + '\n'); got++;
  } catch { failed++; }
}));
console.log(`${got} days saved, ${failed} failed, ${days.length - got} to go${days.length === got ? '. All days done.' : ''}`);
