// The Critic. Harsh on purpose, but every line comes from a number, and nobody gets mocked for being hurt.
import '../site/dist/names.js';
import '../site/dist/trade-engine.js';
import { fetchLeague } from './league.mjs';

const { playerKey, checkTrade } = globalThis;
const ESPN = 'https://site.web.api.espn.com/apis';
const SEASON = 2027;
const ord = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const one = n => n.toFixed(1);
const money = n => '$' + (n / 1e6).toFixed(1) + 'M';
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
const say = (seed, list) => list[hash(seed) % list.length];
const nick = name => (/Trail Blazers$/.test(name) ? 'Trail Blazers' : name.split(' ').pop());

/* ---- Data ---- */
function readPlayers(d) {
  const names = Object.fromEntries((d.categories || []).map(c => [c.name, c.names || []]));
  return (d.athletes || []).map(a => {
    const v = {};
    for (const c of a.categories || []) (names[c.name] || []).forEach((k, i) => { const n = c.values?.[i]; if (n !== null && n !== undefined && n !== '') v[k] = Number(n); });
    const t = a.athlete, gp = v.gamesPlayed, shots = v.fieldGoalsAttempted + .44 * v.freeThrowsAttempted;
    return {
      id: String(t.id), name: t.displayName, code: t.teamShortName, pos: t.position?.abbreviation || '', gp, mpg: v.avgMinutes, ppg: v.avgPoints, rpg: v.avgRebounds, apg: v.avgAssists,
      topg: v.avgTurnovers, spg: v.avgSteals, bpg: v.avgBlocks, stocks: v.avgSteals + v.avgBlocks, pf: v.avgFouls, fga: v.avgFieldGoalsAttempted, threeA: v.avgThreePointFieldGoalsAttempted,
      three: v.threePointFieldGoalPct, fta: v.avgFreeThrowsAttempted, ft: v.freeThrowPct, ts: shots > 0 ? 100 * v.points / (2 * shots) : NaN,
    };
  }).filter(p => p.name && p.gp > 0 && Number.isFinite(p.ppg));
}
function readTeams(byTeam, standings) {
  const names = {};
  for (const c of byTeam.categories || []) if (c.names) names[c.name] ??= c.names;
  const out = {};
  for (const t of byTeam.teams || []) {
    const own = {}, opp = {};
    for (const c of t.categories || []) if (c.name !== 'differential') (names[c.name] || []).forEach((n, i) => { const side = /^opponent/i.test(c.displayName) ? opp : own; side[n] ??= c.values?.[i]; });
    out[t.team.abbreviation] = { code: t.team.abbreviation, name: t.team.displayName, off: own.avgPoints, def: opp.avgPoints, three: own.threePointFieldGoalPct, oppThree: opp.threePointFieldGoalPct, ft: own.freeThrowPct, to: own.avgTurnovers, reb: own.avgRebounds, ast: own.avgAssists };
  }
  for (const e of (standings.children || []).flatMap(c => c.standings?.entries || [])) {
    const s = Object.fromEntries(e.stats.map(x => [x.name, x.displayValue])), t = out[e.team.abbreviation];
    if (t) Object.assign(t, { wins: Number(s.wins), losses: Number(s.losses), win: Number(s.wins) / (Number(s.wins) + Number(s.losses)), margin: Number(s.differential), last10: s['Last Ten Games'], road: s.Road, streak: s.streak });
  }
  const list = Object.values(out);
  if (list.length !== 30 || list.some(t => ![t.off, t.def, t.win, t.margin].every(Number.isFinite))) throw new Error('incomplete team stats');
  return out;
}
export function buildWorld({ players, byTeam, standings, league }) {
  const all = readPlayers(players), regulars = all.filter(p => p.gp >= 10 && p.mpg >= 15), teams = readTeams(byTeam, standings);
  if (regulars.length < 100) throw new Error('incomplete player stats');
  const contracts = new Map(Object.entries(league?.teams || {}).flatMap(([code, t]) => t.players.map(p => [playerKey(p.name), { ...p, code }])));
  for (const p of all) p.contract = contracts.get(playerKey(p.name));
  for (const p of regulars) { const pct = k => percentile(regulars, k, p); p.score = (2 * pct('ppg') + pct('ts') + Math.max(pct('apg'), pct('rpg')) + pct('stocks')) / 5; }
  if (league) for (const [code, t] of Object.entries(teams)) { t.tax = league.teams[code].tax; t.firsts = league.teams[code].picks.filter(p => p.round === 1 && !/^no/i.test(p.status)).length; }
  return { all, regulars, teams, league, stats: new Map(all.map(p => [playerKey(p.name), p])) };
}
let cache = null;
export async function fetchWorld() {
  if (cache && Date.now() - cache.at < 600000) return cache.world;
  const get = async path => { const r = await fetch(ESPN + path, { signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error(`${path.split('?')[0]}: ${r.status}`); return r.json(); };
  const [players, byTeam, standings, league] = await Promise.all([
    get(`/common/v3/sports/basketball/nba/statistics/byathlete?limit=1000&season=${SEASON}&seasontype=2&isqualified=false`),
    get(`/common/v3/sports/basketball/nba/statistics/byteam?limit=30&season=${SEASON}&seasontype=2`),
    get('/v2/sports/basketball/nba/standings'),
    fetchLeague().catch(e => { console.error('critic, contracts:', e.message); return null; }),
  ]);
  cache = { at: Date.now(), world: buildWorld({ players, byTeam, standings, league }) };
  return cache.world;
}

/* ---- Grading ---- */
const letter = (score, cuts) => 'ABCDF'[cuts.findIndex(c => score >= c)] ?? 'F';
const percentile = (list, key, p) => { const v = list.map(x => x[key]).filter(Number.isFinite), less = v.filter(x => x < p[key] - 1e-9).length, same = v.filter(x => Math.abs(x - p[key]) <= 1e-9).length; return 100 * (less + same / 2) / v.length; };
const place = (list, key, p, dir = 1) => 1 + list.filter(x => Number.isFinite(x[key]) && (x[key] - p[key]) * dir > 1e-6).length;
const TITLES = {
  A: ['Annoyingly good', 'I hate this', 'Fine. You win'], B: ['Good. Not great', 'Calm down', 'Close. Not there'], C: ['Painfully mid', 'Just okay', 'I expected more'],
  D: ['Be serious', 'Not good enough', 'This is a problem'], F: ['Turn it off', 'I want a refund', 'Who signed off on this?'],
};
/* The three worst things, each about something different. */
const worst = (shots, n = 3) => shots.filter(Boolean).sort((a, b) => b.sev - a.sev).filter((s, i, l) => l.findIndex(x => x.about === s.about) === i).slice(0, n).map(({ value, label, text }) => ({ value, label, text }));

export function criticPlayer(w, id) {
  const p = w.all.find(x => x.id === id);
  if (!p) return null;
  const base = { kind: 'player', id, name: p.name, code: p.code };
  if (!w.regulars.includes(p)) return { ...base, grade: '', title: 'No grade yet', shots: [], credit: '', basis: `${plural(p.gp, 'game')} at ${one(p.mpg)} minutes. I grade at 10 games and 15 minutes a game. Even I have standards.` };
  const R = w.regulars, N = R.length, pct = k => percentile(R, k, p), rank = (k, d) => place(R, k, p, d), big = /C|PF/.test(p.pos), guard = /G/.test(p.pos), t = w.teams[p.code];
  const score = p.score, grade = letter(score, [90, 78, 62, 42]);
  const paid = R.filter(x => x.contract?.salary && !x.contract.twoWay), pay = p.contract?.salary ? 1 + paid.filter(x => x.contract.salary > p.contract.salary).length : 999, worth = 1 + paid.filter(x => x.score > score).length, guards = R.filter(x => /G/.test(x.pos) && x.rpg > p.rpg).length;
  const shot = (ok, about, sev, value, label, text) => (ok ? { about, sev, value, label, text } : null), v = say.bind(null, id);
  const list = [
    shot(pay <= 80 && worth - pay >= 25, 'pay', 58 + Math.min(40, (worth - pay) * .4), money(p.contract?.salary || 0), 'This season', `${ord(pay)} highest salary among regulars. ${ord(worth)} by my grades. ${v(['Somebody check the receipt.', 'Great agent.', 'I would like to see the manager.'])}`),
    shot(pct('ts') < 45 && p.fga >= 8, 'ts', 55 + (45 - pct('ts')) * .7 + p.fga, one(p.ts) + '%', 'True shooting', `On ${one(p.fga)} shots a game. ${rank('ts') - 1} of ${N} regulars score more efficiently. ${v(['Try passing.', 'The rim is right there.', 'Volume is not a skill.'])}`),
    shot(rank('topg') <= 45, 'to', 82 - rank('topg') * .8, one(p.topg), 'Turnovers a game', rank('topg') === 1 ? 'No regular gives it away more. First place in the wrong thing.' : `${ord(rank('topg'))} most among regulars. ${v(['The other team says thanks.', 'Wrong jersey.', 'Hold on to the ball.'])}`),
    shot(p.topg >= 1 && p.apg < p.topg, 'to', 60, `${one(p.apg)}-${one(p.topg)}`, 'Assists to turnovers', 'More turnovers than assists. That is just giving things away.'),
    shot(p.threeA >= 4 && p.three < 35, 'three', 50 + (35 - p.three) * 5, one(p.three) + '%', 'From three', `On ${one(p.threeA)} attempts a game. ${v(['Defenses are fine with that.', 'Somebody say something.', 'The confidence is incredible. The results are not.'])}`),
    shot(!big && p.mpg >= 20 && p.threeA < 2, 'three', 48, one(p.threeA), 'Threes attempted a game', 'In this league, in this year. The defense does not even have to come out.'),
    shot(p.fta >= 2.5 && p.ft < 74, 'ft', 50 + (74 - p.ft) * 2, one(p.ft) + '%', 'At the line', 'They are called free throws. Nobody is even guarding it.'),
    shot(big && pct('rpg') < 50, 'reb', 50 + (50 - pct('rpg')) * .6, one(p.rpg), 'Rebounds a game', `${rank('rpg') - 1} regulars grab more${guards ? `, and ${guards === 1 ? 'one of them is a guard' : guards + ' of them are guards'}` : ''}. Jump.`),
    shot(pct('stocks') < 30, 'def', 48 + (30 - pct('stocks')) * .8, one(p.stocks), 'Steals plus blocks', `A game. ${rank('stocks') - 1} of ${N} regulars get more. ${v(['Witness, not defender.', 'Hands are for more than shooting.', 'Offense only, apparently.'])}`),
    shot(t && p.ppg >= 18 && t.win < .42, 'team', 60 + (0.42 - (t?.win ?? 1)) * 80, `${t?.wins}-${t?.losses}`, 'Team record', `${one(p.ppg)} points a game for that. Big numbers on a bad team are just numbers.`),
    shot(guard && p.ppg >= 16 && p.apg < 3.5, 'pass', 52, one(p.apg), 'Assists a game', `Against ${one(p.fga)} shots. The ball goes in and never comes back out.`),
    shot(p.pf >= 3.2, 'foul', 38 + (p.pf - 3.2) * 20, one(p.pf), 'Fouls a game', 'Move your feet, not your hands.'),
    ...[['ts', 'True shooting', '%'], ['rpg', 'Rebounds a game', ''], ['apg', 'Assists a game', ''], ['stocks', 'Steals plus blocks', ''], ['ppg', 'Points a game', '']].map(([k, label, unit], i) => shot(true, { ts: 'ts', rpg: 'reb', apg: 'pass', stocks: 'def', ppg: 'pts' }[k], 34 - pct(k) * .3 - i * .01, one(p[k]) + unit, label, pct(k) >= 75 ? `${ord(rank(k))} of ${N} regulars. That is how far I had to dig.` : `${ord(rank(k))} of ${N} regulars. ${pct(k) < 40 ? 'There is the hole.' : 'Nothing special.'}`)),
  ];
  const [k, label] = [['ppg', 'points a game'], ['ts', 'true shooting'], ['rpg', 'rebounds a game'], ['apg', 'assists a game'], ['stocks', 'steals and blocks a game']].sort((a, b) => rank(a[0]) - rank(b[0]))[0], r = rank(k), best = one(p[k]) + (k === 'ts' ? '%' : '');
  return { ...base, grade, title: v(TITLES[grade]), shots: worst(list), credit: r <= 30 ? `Fine. ${best} ${label} is ${ord(r)} among regulars. That part is real.` : r <= 100 ? `If I have to be nice: ${best} ${label}, ${ord(r)} of ${N}.` : `The best thing here is ${best} ${label}. That is ${ord(r)} of ${N}.`,
    basis: `Graded against the ${N} players with 10 games and 15 minutes a game: scoring counts double, then efficiency, passing or rebounding, and steals plus blocks. ${Math.round(score)} out of 100. An A takes 90.` };
}

const TEAM_LINES = {
  def: ['Points allowed a game', -1, ['Traffic cones.', 'Everyone gets a career night.', 'Try standing in the way.'], ''], off: ['Points a game', 1, ['Somebody get a bucket.', 'Hard to watch.', 'This is a scoring league.'], ''],
  three: ['From three', 1, ['Stop shooting them or start making them.', 'Bricks.'], '%'], oppThree: ['Allowed from three', -1, ['Close out. Please.', 'Wide open is not a defense.'], '%'],
  ft: ['At the line', 1, ['Free points, and they said no thanks.', 'Practice is free too.'], '%'], to: ['Turnovers a game', -1, ['Generous.', 'The other team says thanks.'], ''],
  reb: ['Rebounds a game', 1, ['Box somebody out.', 'One and done, every trip.'], ''], ast: ['Assists a game', 1, ['Share the ball.', 'Five guys playing one on five.'], ''],
};
export function criticTeam(w, code) {
  const t = w.teams[code], T = Object.values(w.teams);
  if (!t) return null;
  const rank = (k, d = 1) => place(T, k, t, d), pc = r => (30 - r) / 29 * 100, v = say.bind(null, code);
  const score = (pc(rank('win')) * 2 + pc(rank('margin')) + pc(rank('off')) + pc(rank('def', -1))) / 5, grade = letter(score, [88, 72, 52, 30]);
  const pay = t.tax ? rank('tax') : 30, winRank = rank('win'), [lw, ll] = String(t.last10 || '').split('-').map(Number), [rw, rl] = String(t.road || '').split('-').map(Number), taxed = t.tax > w.league?.rules.tax;
  const list = [
    taxed && t.win < .5 && { about: 'pay', sev: 95, value: money(t.tax), label: 'Payroll', text: `Paying the luxury tax to go ${t.wins}-${t.losses}. ${v(['That is a hobby, not a team.', 'Burn it, it is faster.'])}` },
    winRank - pay >= 6 && { about: 'pay', sev: 70 + (winRank - pay), value: money(t.tax), label: 'Payroll', text: `${ord(pay)} most expensive. ${ord(winRank)} best record. ${v(['Ask for the receipt.', 'Money well set on fire.'])}` },
    /^L([4-9]|\d\d)/.test(t.streak || '') && { about: 'form', sev: 84, value: t.streak.slice(1), label: 'Straight losses', text: 'Not a slump. A habit.' },
    lw <= 3 && { about: 'form', sev: 76 - lw * 3, value: `${lw}-${ll}`, label: 'Last ten', text: 'Going the wrong way, and quickly.' },
    rw + rl >= 8 && rw / (rw + rl) < .36 && { about: 'road', sev: 66 + (.36 - rw / (rw + rl)) * 50, value: t.road, label: 'On the road', text: 'They pack for a loss.' },
    t.firsts !== undefined && t.firsts <= 2 && { about: 'picks', sev: 62 - t.firsts * 3, value: String(t.firsts), label: 'Firsts they can trade', text: 'Through 2033, counting the ones with conditions. The future has already been spent.' },
    ...Object.entries(TEAM_LINES).filter(([k]) => Number.isFinite(t[k])).map(([k, [label, dir, lines, unit]]) => { const r = rank(k, dir); return { about: k, sev: r >= 18 ? 30 + r * 1.6 : r * 1.5, value: one(t[k]) + unit, label, text: `${ord(r)} of 30. ${r >= 18 ? say(code + k, lines) : r >= 9 ? 'Ordinary, and ordinary goes home early.' : 'Good. I am still not clapping.'}` }; }),
  ];
  const best = Object.entries(TEAM_LINES).filter(([k]) => Number.isFinite(t[k])).map(([k, [label, dir, , unit]]) => ({ r: rank(k, dir), text: `${label.toLowerCase()}: ${one(t[k])}${unit}` })).sort((a, b) => a.r - b.r)[0];
  return { kind: 'team', id: code, name: t.name, code, grade, title: v(TITLES[grade]), shots: worst(list), credit: best.r <= 10 ? `Fine. ${ord(best.r)} in ${best.text}. Keep that.` : `The best I can do is ${ord(best.r)} in ${best.text}.`,
    basis: `${t.wins}-${t.losses}. Graded on league rank: record counts double, then point margin, offense and defense. ${Math.round(score)} out of 100. An A takes 88.` };
}

/* Same address format as the trade machine: TOR-CHI/id.TOR.CHI_id.CHI.TOR/2026-12-21 */
export function parseTrade(text, league, today) {
  const [codes = '', moves = '', day = ''] = String(text).split('/'), teams = [...new Set(codes.split('-').filter(c => Object.hasOwn(league.teams, c)))].slice(0, 4);
  return { teams, date: /^\d{4}-\d\d-\d\d$/.test(day) && Number.isFinite(Date.parse(day)) ? day : today, moves: moves.split('_').slice(0, 40).map(x => x.split('.')).filter(([id, a, b]) => id && a !== b && teams.includes(a) && teams.includes(b)).map(([id, from, to]) => (/^\d+$/.test(id) ? { player: id, from, to } : { pick: id.replaceAll('~', '-'), from, to })) };
}
export function criticTrade(w, text, today) {
  if (!w.league) throw new Error('contracts unavailable');
  const trade = parseTrade(text, w.league, today);
  if (trade.teams.length < 2 || !trade.moves.length) return null;
  const r = checkTrade(w.league, trade);
  if (r.verdict === 'empty') return null;
  const stat = p => w.stats.get(playerKey(p.name)), sum = (l, f) => l.reduce((n, p) => n + (f(p) || 0), 0);
  const teams = Object.values(r.teams).map(t => {
    const ppg = p => stat(p)?.ppg || 0, gave = sum(t.outs, ppg), got = sum(t.ins, ppg), diff = got - gave, top = l => [...l].sort((a, b) => ppg(b) - ppg(a))[0], lost = top(t.outs), star = top(t.ins);
    const firsts = t.picksIn.filter(p => p.round === 1).length - t.picksOut.filter(p => p.round === 1).length, next = sum(t.ins, p => p.years[1]) - sum(t.outs, p => p.years[1]);
    const aged = t.ins.length && t.outs.length && [...t.ins, ...t.outs].every(p => p.age), older = aged ? sum(t.ins, p => p.age) / t.ins.length - sum(t.outs, p => p.age) / t.outs.length : 0, clamp = (n, m) => Math.max(-m, Math.min(m, n));
    const fail = t.lines.find(l => l.level === 'fail'), starStat = star && stat(star), unseen = t.ins.filter(p => !p.twoWay && !stat(p));
    const score = 74 + clamp(diff * 1.5, 24) + clamp(firsts * 7, 21) - clamp(next / 1e6 * .25, 12) - clamp(older * 1.2, 9), grade = fail ? 'F' : letter(score, [92, 82, 70, 58]);
    const list = [
      fail && { about: 'law', sev: 100, value: 'No', label: 'Legal?', text: fail.text },
      diff <= -2 && { about: 'pts', sev: 70 - diff, value: one(diff), label: 'Points a game', text: `Sends out ${one(gave)}, gets back ${one(got)}. ${say(t.code, ['Math is hard.', 'Bold.', 'Who is scoring?'])}` },
      lost && star && ppg(lost) - ppg(star) >= 4 && { about: 'star', sev: 66 + ppg(lost) - ppg(star), value: one(ppg(lost)), label: `${lost.name}, gone`, text: `The best scorer coming back is ${star.name} at ${one(ppg(star))}.` },
      firsts < 0 && { about: 'picks', sev: 64 - firsts * 6, value: String(-firsts), label: `First-round ${firsts === -1 ? 'pick' : 'picks'} gone`, text: 'The future is somebody else\'s problem. Literally.' },
      next >= 8e6 && { about: 'cash', sev: 55 + next / 1e6 * .6, value: '+' + money(next), label: 'Next season', text: 'Extra on the books after this. Hope it was worth it.' },
      older >= 2.5 && { about: 'age', sev: 50 + older * 2, value: '+' + one(older), label: 'Years older, on average', text: 'Getting older on purpose is a choice.' },
      starStat && star.salary > 1e7 && starStat.fga >= 8 && percentile(w.regulars, 'ts', starStat) < 35 && { about: 'eff', sev: 56, value: one(starStat.ts) + '%', label: `${star.name}, true shooting`, text: 'That is the prize. Enjoy.' },
      t.roster > 15 && { about: 'roster', sev: 46, value: String(t.roster), label: 'Players on the roster', text: 'The limit is 15. Somebody is getting cut for this.' },
      unseen.length && { about: 'unseen', sev: 40, value: String(unseen.length), label: 'With no stats this season', text: `${unseen.slice(0, 2).map(p => p.name).join(' and ')}. I can't grade what I haven't seen, so that counts as zero points here.` },
      !t.ins.length && { about: 'none', sev: 58, value: '0', label: 'Players coming back', text: 'Just paper. Cheer for the cap sheet.' },
    ];
    const good = [diff >= 2 && `${one(diff)} more points a game`, firsts > 0 && plural(firsts, 'extra first'), next <= -8e6 && `${money(-next)} off next season's books`, older <= -2.5 && 'a younger roster'].filter(Boolean);
    return { code: t.code, name: w.league.teams[t.code].name, grade, score, shots: worst(list), credit: good.length ? `They do get ${good.slice(0, 2).join(' and ')}.` : 'I looked for the upside. Still looking.' };
  });
  const sorted = [...teams].sort((a, b) => b.score - a.score), gap = sorted[0].score - sorted.at(-1).score;
  const title = r.verdict === 'fails' ? 'Not even legal' : gap >= 14 ? `${nick(sorted.at(-1).name)} got robbed` : teams.every(t => t.score < 70) ? 'Nobody wins this' : 'Fair. Boring, but fair';
  return { kind: 'trade', id: text, title, teams: teams.map(({ score, ...t }) => t), basis: `${r.notes.filter(n => n.level === 'fail').map(n => n.text + ' ').join('')}Graded on points a game, first-round picks, next season's money and age. It's an opinion with numbers, not a projection.` };
}

/* Front page: one victim a day, plus the regulars whose pay is furthest ahead of their grade. */
export function criticToday(w, day) {
  const paid = w.regulars.filter(p => p.contract?.salary && !p.contract.twoWay), bySalary = [...paid].sort((a, b) => b.contract.salary - a.contract.salary), byGrade = [...paid].sort((a, b) => b.score - a.score);
  const pool = (bySalary.length ? bySalary : [...w.regulars].sort((a, b) => b.ppg - a.ppg)).slice(0, 60), victim = pool.reduce((a, b) => (hash(day + b.id) < hash(day + a.id) ? b : a));
  const wanted = bySalary.slice(0, 80).map((p, i) => ({ id: p.id, name: p.name, code: p.code, pay: i + 1, worth: byGrade.indexOf(p) + 1, grade: letter(p.score, [90, 78, 62, 42]), salary: money(p.contract.salary) })).filter(p => p.worth > p.pay).sort((a, b) => (b.worth - b.pay) - (a.worth - a.pay)).slice(0, 8);
  return { kind: 'today', victim: criticPlayer(w, victim.id), wanted, teams: Object.keys(w.teams).map(c => { const t = criticTeam(w, c); return { code: c, grade: t.grade, title: t.title }; }) };
}
