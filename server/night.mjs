/* Everybody's line from one finished night, biggest scorers first. Read from ESPN's box scores, nothing estimated. */
const ESPN = 'https://site.web.api.espn.com/apis/site/v2/sports/basketball/nba/';
const TEAMS = new Set('ATL BOS BKN CHA CHI CLE DAL DEN DET GS HOU IND LAC LAL MEM MIA MIL MIN NO NY OKC ORL PHI PHX POR SAC SA TOR UTAH WSH'.split(' '));
const num = v => (/^\d+$/.test(v ?? '') ? Number(v) : null);
export const goodDay = (day, now = new Date()) => /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(day || '') && day >= '2002-10-01' && Date.parse(day) <= now.getTime() + 864e5;
export function lines(game, box) {
  const sides = (game.competitions?.[0]?.competitors || []).map(c => ({ code: c.team?.abbreviation, score: Number(c.score), home: c.homeAway === 'home' })), out = [];
  if (sides.length !== 2 || !sides.every(s => TEAMS.has(s.code) && s.score > 0)) return null;
  for (const t of box.boxscore?.players || []) {
    const s = t.statistics?.[0], v = (a, k) => a.stats?.[(s.names || []).indexOf(k)], me = sides.find(x => x.code === t.team?.abbreviation), them = sides.find(x => x !== me); if (!me || !s) continue;
    for (const a of s.athletes || []) { const pts = num(v(a, 'PTS')); if (pts !== null && a.athlete?.id) out.push({ game: String(game.id), id: String(a.athlete.id), name: a.athlete.displayName, team: me.code, foe: them.code, home: me.home, won: me.score > them.score, score: [me.score, them.score], pts, reb: num(v(a, 'REB')) || 0, ast: num(v(a, 'AST')) || 0, stl: num(v(a, 'STL')) || 0, blk: num(v(a, 'BLK')) || 0, fg: v(a, 'FG') || '', three: v(a, '3PT') || '', ft: v(a, 'FT') || '' }); }
  }
  return out.some(p => p.pts > 0) ? out : null;
}
export async function fetchNight(day, { get = fetch } = {}) {
  const json = async path => { const r = await get(ESPN + path, { signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error(`ESPN ${r.status}`); return r.json(); };
  const played = ((await json(`scoreboard?dates=${day.replaceAll('-', '')}&limit=60`)).events || []).filter(e => !/postponed|canceled/i.test(e.status?.type?.description || '') && e.season?.type !== 1), done = played.filter(e => e.status?.type?.completed);
  const read = await Promise.all(done.map(async e => { for (let go = 0; go < 2; go++) try { const l = lines(e, await json(`summary?event=${e.id}`)); if (l) return l; } catch {} return null; })), missing = read.filter(r => !r).length;
  // One missing box score could be hiding the night's biggest line, so then there's no list at all.
  if (missing) throw new Error(`${missing} of ${done.length} box scores missing`);
  return { day, games: played.length, done: done.length, over: played.length > 0 && done.length === played.length, top: read.flat().sort((a, b) => b.pts - a.pts || b.reb + b.ast - a.reb - a.ast).slice(0, 12) };
}
