// Turns JJNBA's openly licensed cap sheets (CC BY 4.0, https://jjnba.com/methodology/) into the
// small file the trade machine and team pages use.
import { checkPicks } from './pick-checks.mjs';

const SOURCE = 'https://jjnba.com/data';
const FILES = ['teams', 'summary', 'draft', 'exceptions'];
const CODES = {
  'Atlanta Hawks': 'ATL', 'Boston Celtics': 'BOS', 'Brooklyn Nets': 'BKN', 'Charlotte Hornets': 'CHA', 'Chicago Bulls': 'CHI',
  'Cleveland Cavaliers': 'CLE', 'Dallas Mavericks': 'DAL', 'Denver Nuggets': 'DEN', 'Detroit Pistons': 'DET', 'Golden State Warriors': 'GS',
  'Houston Rockets': 'HOU', 'Indiana Pacers': 'IND', 'Los Angeles Clippers': 'LAC', 'Los Angeles Lakers': 'LAL', 'Memphis Grizzlies': 'MEM',
  'Miami Heat': 'MIA', 'Milwaukee Bucks': 'MIL', 'Minnesota Timberwolves': 'MIN', 'New Orleans Pelicans': 'NO', 'New York Knicks': 'NY',
  'Oklahoma City Thunder': 'OKC', 'Orlando Magic': 'ORL', 'Philadelphia 76ers': 'PHI', 'Phoenix Suns': 'PHX', 'Portland Trail Blazers': 'POR',
  'Sacramento Kings': 'SAC', 'San Antonio Spurs': 'SA', 'Toronto Raptors': 'TOR', 'Utah Jazz': 'UTAH', 'Washington Wizards': 'WSH',
};
// First-round picks in the last year of their rookie deal who have already signed an extension ("poison pill", CBA VII, 8(g)).
// Three years in, still on a rookie-scale salary, with a much bigger one starting next season.
const newExtension = p => p.yos === 3 && p[KEYS[0]] >= 4e6 && typeof p[KEYS[1]] === 'number' && p[KEYS[1]] > p[KEYS[0]] * 1.3;

// 2026-27 amounts: https://overtheapron.com/blog/nba-salary-cap-2026-27. Trade deadline: NBA.com key dates.
export const RULES = {
  season: '2026-27', cap: 164961000, tax: 200428000, apron1: 209015000, apron2: 221686000,
  addOn: 9095709, cushion: 250000, start: '2026-10-20', end: '2027-04-11', deadline: '2027-02-11',
  // Minimum salaries by years of service, 0 to 10+. A two-year minimum deal in its second season pays last year's amount plus 5%.
  minimums: [1357763, 2185116, 2449421, 2537526, 2625628, 2845883, 3066144, 3286400, 3506660, 3524116, 3876529],
  minimumsYear2: [2150918, 2411088, 2497814, 2584537, 2801345, 3018158, 3234967, 3451780, 3468963, 3815861],
};

// A pick's id is built from what the pick is, so shared trade links keep pointing at the same one.
const FIRST = Number(RULES.season.slice(0, 4)), KEYS = [0, 1, 2, 3, 4].map(i => `s${(FIRST + i) % 100}`); // 2026 and s26 to s30, straight from the season above
const hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36);
const number = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);

function player(p) {
  const tr = p.tr || {};
  const out = {
    id: String(p.nba_id || p.name), nba: p.nba_id || null, name: p.name, pos: p.pos, age: number(p.age),
    salary: number(p[KEYS[0]]) || 0, years: KEYS.map(k => number(p[k])),
    options: (p.fills || []).map(f => ({ '#FFFF00': 'player', '#A2CA34': 'team', '#D99694': 'mutual' }[f] || null)),
  };
  if (Number.isInteger(p.yos)) out.yos = p.yos;
  // The first summer with no salary on the books, e.g. { year: 2027, type: 'UFA' }.
  const later = KEYS.slice(1).map(k => p[k]), free = later.findIndex(v => /^[UR]FA/.test(v));
  if (free >= 0) out.free = { year: FIRST + 1 + free, type: later[free].slice(0, 3) };
  if (p.status === 'Two-Way') out.twoWay = true;
  if (p.agg_until) out.aggUntil = p.agg_until;
  // JJNBA also puts a date on players who were just traded. The CBA lets those be traded alone at once
  // (Art. VII, 6(j)(4)(i) only stops combining them), so only signing restrictions are kept here.
  else if (tr.until) out.until = tr.until;
  if (tr.kicker) out.kicker = tr.kicker;
  if (tr.veto) out.veto = true;
  if (tr.ntc) out.ntc = true;
  if (p.ng?.[0]) out.nonGuaranteed = true;
  // How much of this season is promised to him whatever happens. The rest only counts for matching as he earns it (VII, 6(j)(6)).
  if (number(p.gtd?.[0]) !== null && p.gtd[0] < out.salary) out.guaranteed = p.gtd[0];
  if (newExtension(p)) out.poison = true;
  if (number(p.counts_in)) out.countsIn = p.counts_in;
  // Teams that traded him away this season and can't get him back until it's over.
  const notTo = (p.not_to || []).filter(x => CODES[x.team]).map(x => ({ team: CODES[x.team], until: x.until }));
  if (notTo.length) out.notTo = notTo;
  return out;
}

// Pay that only counts toward the aprons (bonuses he probably won't earn), minimum deals signed mid-season,
// and, for players with a trade bonus, how much of each season is guaranteed.
function extras(out, raw, unlikely) {
  const last = n => n.toLowerCase().split(' ').pop(); // their bonus list says Nicolas where the roster says Nic
  const bonus = unlikely.filter(x => x.name === raw.name || (last(x.name) === last(raw.name) && x.pos === raw.pos && x.age === raw.age)).reduce((n, x) => n + (number(x.s26) || 0), 0);
  if (bonus) out.unlikely = bonus;
  if (raw.min_exc) out.minimum = true;
  const sure = out.years.map((v, i) => (!v || out.options[i] ? 1 : Math.min(1, (number(raw.gtd?.[i]) ?? (raw.ng?.[i] ? 0 : v)) / v)));
  if (out.kicker && sure.some((v, i) => i && v < 1)) out.sure = sure;
  return out;
}

// What's left of each mid-level is listed, but not that a team spent its taxpayer one. Locked at the second apron, none left,
// and someone paid exactly that amount: they used it, which rules out every first-apron move this season (VII, 2(e)(2)(iii)(B)).
const TAX_MID_LEVEL = Math.round(5e6 * RULES.cap / 136021000 / 1000) * 1000;

export function buildLeague({ teams, summary, draft, exceptions }) {
  const kinds = { 'Non-taxpayer Mid-Level': 'mle', 'Room Mid-Level': 'room', 'Taxpayer Mid-Level': 'tax' }, held = Object.fromEntries((exceptions.teams || []).map(x => [x.team, x]));
  const league = { asOf: exceptions.as_of, source: { name: 'JJNBA', url: 'https://jjnba.com/', licence: 'CC BY 4.0' }, rules: RULES, teams: {} };
  for (const [name, code] of Object.entries(CODES)) {
    const t = teams[name], s = summary[name];
    const apron = s?.apron_total?.[0], tax = s?.tax_total?.[0];
    if (!t?.players?.length || !number(apron) || !number(tax) || !number(t.cap_space)) throw new Error(`incomplete data for ${name}`);
    league.teams[code] = {
      name, apron, tax, capRoom: t.cap_space, hardCap: { '1st Apron': 1, '2nd Apron': 2 }[t.hard_cap] || 0,
      ...(t.hard_cap === '2nd Apron' && held[name] && !held[name].mle && t.players.some(p => p.s26 === TAX_MID_LEVEL) && { usedTax: true }),
      active: s.active, dead: s.dead,
      players: t.players.map(p => extras(player(p), p, t.unlikely_incentives || [])),
      ...(held[name]?.mle?.amount > 0 && { mle: { kind: kinds[held[name].mle.kind], amount: held[name].mle.amount } }),
      ...(held[name]?.bae?.amount > 0 && { bae: held[name].bae.amount }),
      tpes: exceptions.tpes.filter(x => x.team === name && !x.expired).map(({ from, amount, expires }) => ({ from, amount, expires, ...(t.spending_tools?.some?.(s => s.snt && s.source === `TPE (${from})`) && { signTrade: true }) })),
      picks: (draft[name] || []).map(p => ({ id: `${code}-${p.year}-${p.round}-${hash(p.desc)}`, year: p.year, round: p.round, desc: p.desc, status: p.tradeable || '' })),
    };
  }
  return checkPicks(league);
}

/* Reasons not to trust a cap file. An empty list means it's good to use. A player or two without a salary is fine,
   because the site says "We don't have his salary right now" for him. More than that means the feed changed. */
export function leagueProblems(league, today = new Date().toISOString().slice(0, 10)) {
  const bad = [], list = Object.entries(league?.teams || {}), within = (v, low, high) => Number.isFinite(v) && v >= low && v <= high;
  if (list.length !== 30) bad.push(`${list.length} teams`);
  if (league?.rules?.season !== RULES.season) bad.push(`season ${league?.rules?.season}`);
  if (!/^\d{4}-\d\d-\d\d$/.test(league?.asOf || '') || !(league.asOf >= `${FIRST}-07-01` && league.asOf < `${FIRST + 1}-07-01`) || Date.parse(league.asOf) > Date.parse(today) + 2 * 864e5) bad.push(`date ${league?.asOf}`);
  let blank = 0, picks = 0;
  for (const [code, t] of list) {
    const men = t.players || [], paid = men.filter(p => !p.twoWay), none = paid.filter(p => !p.salary).length, total = paid.reduce((n, p) => n + (p.salary || 0), 0);
    blank += none; picks += t.picks?.length || 0;
    if (!within(men.length, 10, 23) || !within(paid.length, 8, 21)) bad.push(`${code} has ${men.length} players`);
    if (paid.some(p => p.salary && !within(p.salary, 3e4, .4 * RULES.cap))) bad.push(`${code} has a salary out of range`);
    if (!within(t.apron, 9e7, 4.5e8) || !within(t.tax, 9e7, 4.5e8) || !within(t.capRoom, -4e8, RULES.cap)) bad.push(`${code} cap numbers`);
    else if (!none && !within(total / t.apron, .6, 1.1)) bad.push(`${code} salaries don't add up to its payroll`);
  }
  if (blank > 5) bad.push(`${blank} players without a salary`);
  if (picks < 200) bad.push(`${picks} draft picks`);
  return bad;
}
/* Builds the file and refuses it if anything looks off, so a half-empty one never reaches a fan. */
export function trustedLeague(parts, today) {
  const league = buildLeague(parts), bad = leagueProblems(league, today);
  if (parts.summary['Atlanta Hawks'].cap?.[0] !== RULES.cap) bad.push('salary cap is for another season');
  if (!(parts.exceptions.teams?.length >= 25)) bad.push('no exceptions list');
  if (bad.length) throw new Error(`salary feed failed its checks: ${bad.slice(0, 6).join(', ')}`);
  return league;
}

export async function fetchLeague() {
  const parts = await Promise.all(FILES.map(async f => {
    const r = await fetch(`${SOURCE}/${f}.json`, { signal: AbortSignal.timeout(9000) });
    if (!r.ok) throw new Error(`${f}: ${r.status}`);
    return [f, await r.json()];
  }));
  return trustedLeague(Object.fromEntries(parts));
}
