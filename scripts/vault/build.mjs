/* Step 4 of the Vault: writes site/dist/data/vault.json, and every team's results in site/dist/data/h2h. node scripts/vault/build.mjs FOLDER
   Every 40-point, 22-rebound or 18-assist game since November 1993. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { BIG, games } from './boxes.mjs';
import { roundOf } from '../../server/rounds.mjs';
import { neutral, roundCode } from '../../server/recent.mjs';
const folder = process.argv[2], out = new URL('../../site/dist/data/vault.json', import.meta.url), big = p => p.pts >= BIG.points || p.reb >= BIG.rebounds || p.ast >= BIG.assists;
const real = new Map(games(folder).map(g => [g.id, g])), boxes = readFileSync(folder + '/boxes.ndjson', 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)), holes = existsSync(folder + '/holes.json') ? JSON.parse(readFileSync(folder + '/holes.json')) : [];
/* ESPN uses the team code of the day. The site keeps one code per team and looks up the old name from the season. */
const now = c => ({ NJ: 'BKN', SEA: 'OKC', VAN: 'MEM', VANCOUVER: 'MEM' })[c] || c;
/* ESPN only writes "PLAYOFFS" on most games before 2003. A team's first series that spring is the first round, its second is
   the second round, and so on. Where ESPN does name the round, this has to agree with it. */
const posts = [...real.values()].filter(g => g.type === 3).sort((x, y) => Number(x.day) - Number(y.day)), met = {}; let named = 0, wrong = 0;
for (const g of posts) for (const s of g.sides) { const l = met[g.year + now(s.code)] ||= [], foe = now(g.sides.find(x => x !== s).code); if (!l.includes(foe)) l.push(foe); }
const worked = g => { const [x, y] = g.sides.map(s => now(s.code)), at = (a, b) => met[g.year + a].indexOf(b) + 1; return at(x, y) === at(y, x) ? at(x, y) : 0; };
for (const g of posts) { const [r] = roundOf(g), n = worked(g); if (r !== 'po' && n) { named++; if (r !== n) { wrong++; console.log('round?', g.day, g.note, n); } } else if (r === 'po') g.round = n || undefined; }
console.log(`Rounds worked out from the order of the series: agrees with ESPN on ${named - wrong} of ${named} games it names, and fills in ${posts.filter(g => g.round).length}. Still unknown: ${posts.filter(g => roundOf(g)[0] === 'po').length}.`);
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

/* One file per team: every result against every other team, flat to keep it small. [day, us, them, place, round, game number] over and over.
   place: 1 home, 0 away, 2 and 3 the same on neutral ground. round: see roundCode. */
const H = {}, put = (us, them, home, g) => { ((H[now(us.code)] ||= {})[now(them.code)] ||= []).push([Number(g.day), us.pts, them.pts, (home ? 1 : 0) + (neutral(g) ? 2 : 0), roundCode(g), roundOf(g)[1]]); };
for (const g of real.values()) { const h = g.sides.find(s => s.home) || g.sides[0], a = g.sides.find(s => s !== h); put(h, a, true, g); put(a, h, false, g); }
const dir = new URL('../../site/dist/data/h2h/', import.meta.url); mkdirSync(dir, { recursive: true });
for (const [code, foes] of Object.entries(H)) { for (const k in foes) foes[k] = foes[k].sort((x, y) => x[0] - y[0]).flat(); writeFileSync(new URL(code + '.json', dir), JSON.stringify({ team: code, last, foes })); }
writeFileSync(new URL('../../server/vault-last.mjs', import.meta.url), `// Written by scripts/vault/build.mjs: the last day in the Vault's file. Newer games are added by server/recent.mjs.\nexport const LAST = ${last};\n`);
console.log(Object.keys(H).length, 'teams written');
