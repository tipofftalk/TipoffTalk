/* Step 2 of the Vault: the whole box score of every game where somebody reached a big number, or where the daily
   scoreboard had no leaders. Reading the box means two teammates who both got 40 are both counted.
   Run it until it says "all boxes done". node scripts/vault/boxes.mjs FOLDER [seconds] */
import { appendFileSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
const [folder, seconds = '50'] = process.argv.slice(2), lines = f => (existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) : []);
export const BIG = { points: 40, rebounds: 22, assists: 18 };
const TEAMS = new Set('ATL BOS BKN NJ CHA CHI CLE DAL DEN DET GS HOU IND LAC LAL MEM VAN VANCOUVER MIA MIL MIN NO NY OKC SEA ORL PHI PHX POR SAC SA TOR UTAH WSH'.split(' '));
/* Games ESPN files under the wrong team, found because the playoff series didn't add up. */
const WRONG_TEAM = { 150611014: { MIA: 'HOU' } }; // 1995 Finals, Game 3: Houston 106, Orlando 103
/* Real games only: no preseason (ESPN files 1999's as regular season, without leaders), no All-Star, and each game once. */
export function games(dir) {
  const seen = new Map();
  for (const f of readdirSync(dir, { recursive: true }).filter(f => f.endsWith('days.ndjson'))) for (const { day, games } of lines(`${dir}/${f}`)) for (const g of games) {
    if (g.type === 1 || g.sides.length !== 2 || !g.sides.every(s => TEAMS.has(s.code) && s.pts > 0) || /all-star|preseason/i.test(g.note)) continue;
    if (WRONG_TEAM[g.id]) for (const s of g.sides) s.code = WRONG_TEAM[g.id][s.code] || s.code;
    const led = g.sides.every(s => s.top.points); if (!led && day >= '19991001' && day < '19991102') continue;
    const key = day + g.sides.map(s => s.code).sort().join(), old = seen.get(key); if (!old || (led && !old.led)) seen.set(key, { ...g, day, led });
  }
  return [...seen.values()];
}
/* The site's own box score reader, which also counts from the play by play when ESPN's box is all zeros. */
export function reader() {
  const noop = () => {}, ctx = vm.createContext({ console, document: { addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], fonts: { ready: { then: noop } } }, addEventListener: noop, requestAnimationFrame: noop, localStorage: { getItem: () => null, setItem: noop }, location: { hash: '' }, Intl, URL, setTimeout, queueMicrotask: noop, matchMedia: () => ({ matches: false }) });
  for (const f of ['core.js', 'faces.js', 'eras.js', 'minimums.js', 'savant.js', 'alltime.js', 'player.js', 'game.js', 'headlines.js', 'cards.js', 'graphics.js', 'remember.js']) vm.runInContext(readFileSync(new URL('../../site/dist/' + f, import.meta.url), 'utf8'), ctx);
  return d => { ctx.D = d; return JSON.parse(vm.runInContext('JSON.stringify(remBox(D))', ctx)); };
}
if (process.argv[1].endsWith('boxes.mjs')) {
  const file = `${folder}/boxes.ndjson`, done = new Set(lines(file).map(x => x.id)), read = reader(), stop = Date.now() + seconds * 1000;
  const want = games(folder).filter(g => !done.has(g.id) && (!g.led || g.sides.some(s => Object.entries(BIG).some(([k, n]) => s.top[k]?.[0] >= n)))), queue = [...want]; let got = 0, failed = 0; console.log(want.length, 'boxes to read');
  await Promise.all(Array.from({ length: 20 }, async () => {
    for (let g; Date.now() < stop && (g = queue.shift());) try {
      const r = await fetch(`https://site.web.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=${g.id}`, { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw 0;
      const d = await r.json(), box = read(d), code = Object.fromEntries((d.header?.competitions?.[0]?.competitors || []).map(c => [String(c.team.id), c.team.abbreviation]));
      appendFileSync(file, JSON.stringify({ id: g.id, counted: !!box?.counted, box: box && box.teams.map(t => ({ code: code[t.id], rows: t.rows.filter(p => p.pts >= 20 || p.reb >= 15 || p.ast >= 12).map(p => ({ id: p.id, name: p.name, pts: p.pts, reb: p.reb, ast: p.ast, stl: p.stl, blk: p.blk, fg: [p.fgm, p.fga], three: [p.thm, p.tha], ft: [p.ftm, p.fta], mins: p.mins })) })) }) + '\n'); got++;
    } catch { failed++; }
  }));
  console.log(`${got} saved, ${failed} failed, ${want.length - got} to go${want.length === got ? '. All boxes done.' : ''}`);
}
