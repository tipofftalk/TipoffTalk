/* Keeps the Vault current without anybody running anything: every final since the day the Vault's file ends, and the
   full line of anyone who had 40 points, 22 rebounds or 18 assists. Same shape as site/dist/data/vault.json. */
import { LAST } from './vault-last.mjs';
import { roundOf } from './rounds.mjs';
const ESPN = 'https://site.web.api.espn.com/apis/site/v2/sports/basketball/nba/';
const TEAMS = new Set('ATL BOS BKN CHA CHI CLE DAL DEN DET GS HOU IND LAC LAL MEM MIA MIL MIN NO NY OKC ORL PHI PHX POR SAC SA TOR UTAH WSH'.split(' '));
const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }), dayNum = d => Number(day.format(d).replaceAll('-', ''));
const cupFinal = g => /(cup|in-season tournament).*championship/i.test(g.note || '');
/* 0 regular season, 1 to 4 playoff rounds, 5 play-in, 6 playoffs but ESPN doesn't say which round, 7 NBA Cup final. */
export const roundCode = g => { const r = roundOf(g)[0]; return cupFinal(g) ? 7 : r === 'in' ? 5 : r === 'po' ? 6 : r; };
/* Nobody's home court: the 2020 bubble, and the NBA Cup's semifinals and final. */
export const neutral = g => !!g.neutral || (Number(g.day) >= 20200730 && Number(g.day) <= 20201011) || cupFinal(g) || /(cup|in-season tournament).*semifinal/i.test(g.note || '');
const big = p => p.pts >= 40 || p.reb >= 22 || p.ast >= 18, num = v => (/^\d+$/.test(v ?? '') ? Number(v) : null), pair = v => { const m = /^(\d+)-(\d+)$/.exec(v || ''); return m ? [+m[1], +m[2]] : [0, 0]; };

/* One month of ESPN's scoreboard in, its finished games out. */
export function finals(d, after = LAST) {
  const out = [];
  for (const e of d.events || []) {
    const c = e.competitions?.[0], when = new Date(e.date); if (!e.status?.type?.completed || !c || Number.isNaN(+when) || !(dayNum(when) > after) || e.season?.type === 1) continue;
    const sides = (c.competitors || []).map(t => ({ code: t.team?.abbreviation, home: t.homeAway === 'home', pts: Number(t.score), top: Object.fromEntries((t.leaders || []).map(l => [l.name, Number(l.leaders?.[0]?.value) || 0])) }));
    if (sides.length !== 2 || !sides.every(s => TEAMS.has(s.code) && s.pts > 0) || sides[0].pts === sides[1].pts) continue;
    out.push({ id: e.id, day: dayNum(when), year: e.season?.year, type: e.season?.type, note: c.notes?.[0]?.headline || '', neutral: !!c.neutralSite, home: sides.find(s => s.home) || sides[0], away: sides.find(s => !s.home) || sides[1] });
  }
  return out;
}
/* ESPN's box score in, the big nights out. null when the numbers aren't there yet. */
export function bigNights(d) {
  const rows = [];
  for (const t of d.boxscore?.players || []) { const s = t.statistics?.[0], at = k => (s?.names || []).indexOf(k); for (const a of s?.athletes || []) {
    const v = k => a.stats?.[at(k)], pts = num(v('PTS')); if (pts === null || !/^\d+$/.test(a.athlete?.id || '')) continue;
    rows.push({ code: t.team?.abbreviation, id: a.athlete.id, name: a.athlete.displayName, pts, reb: num(v('REB')), ast: num(v('AST')), stl: num(v('STL')), blk: num(v('BLK')), fg: pair(v('FG')), three: pair(v('3PT')), ft: pair(v('FT')) });
  } }
  return rows.some(r => r.pts > 0) ? rows.filter(big) : null;
}
const monthsSince = (last, now) => { const out = [], end = dayNum(now), d = new Date(Date.UTC(Math.floor(last / 1e4), Math.floor(last / 100) % 100 - 1, 1)); for (; d.getUTCFullYear() * 100 + d.getUTCMonth() + 1 <= Math.floor(end / 100); d.setUTCMonth(d.getUTCMonth() + 1)) { const m = d.getUTCMonth() + 1; if (m < 7 || m > 9) out.push(`${d.getUTCFullYear()}${String(m).padStart(2, '0')}`); } return out; };
export async function fetchRecent({ get = fetch, now = new Date(), last = LAST, lanes = 16 } = {}) {
  const json = async path => { const r = await get(ESPN + path, { signal: AbortSignal.timeout(12000) }); if (!r.ok) throw new Error(`ESPN ${r.status}`); return r.json(); };
  const next = new Date(Date.UTC(Math.floor(last / 1e4), Math.floor(last / 100) % 100 - 1, last % 100 + 1, 12)), from = Number(next.toISOString().slice(0, 10).replaceAll('-', ''));
  const games = [...new Map((await Promise.all(monthsSince(from, now).map(m => json(`scoreboard?dates=${m}&limit=500`)))).flatMap(d => finals(d, last)).map(g => [g.id, g])).values()].sort((a, b) => a.day - b.day);
  const want = games.filter(g => [g.home, g.away].some(s => s.top.points >= 40 || s.top.rebounds >= 22 || s.top.assists >= 18)), queue = [...want], found = {}; let missing = 0;
  await Promise.all(Array.from({ length: lanes }, async () => { for (let g; (g = queue.shift());) for (let go = 0; go < 2 && !found[g.id]; go++) try { found[g.id] = bigNights(await json(`summary?event=${g.id}`)); } catch {} }));
  const G = [], P = [], R = [], who = new Map();
  for (const g of want) {
    if (!found[g.id]) { missing++; continue; }
    const at = G.push([g.id, g.day, g.year, ...roundOf(g), g.home.code, g.home.pts, g.away.code, g.away.pts]) - 1;
    for (const p of found[g.id]) { if (!who.has(p.id)) who.set(p.id, P.push([p.id, p.name]) - 1); R.push([at, who.get(p.id), p.code === g.home.code ? 1 : 0, p.pts, p.reb, p.ast, p.stl, p.blk, ...p.fg, ...p.three, ...p.ft]); }
  }
  return { first: from, last: games.at(-1)?.day || last, games: games.length, missing, g: G, p: P, r: R, all: games.map(g => [g.day, g.home.code, g.home.pts, g.away.code, g.away.pts, neutral(g) ? 1 : 0, roundCode(g), roundOf(g)[1]]) };
}
