// JJNBA's pick list, checked against a second one: https://www.prosportstransactions.com/basketball/DraftTrades/Future/
// All 288 plain picks were compared on December 28, 2026. Each fix only applies while JJNBA's wording is the same,
// so when they correct a line, the fix here stops doing anything.
export const CHECKED = '2026-12-28';

// Gone: [team, year, round, JJNBA's words].
const REMOVE = [
  // Taken away by the NBA on December 19, 2026: https://www.nba.com/news/nba-announces-penalties-milwaukee-bucks
  ['MIL', 2031, 1, 'Own'], ['MIL', 2032, 1, 'Own'],
  // Traded on: New York to Charlotte (Oct 2024) to Chicago (Feb 2026).
  ['BKN', 2031, 2, 'NYK (Unprotected)'], ['CHA', 2031, 2, 'NYK (Unprotected)'],
  // Traded on: Detroit to Oklahoma City (July 2026) to Sacramento (Nov 2026).
  ['DET', 2030, 2, 'MIN (Unprotected)'],
  // Memphis sent it to Phoenix, then Brooklyn (Feb 2024).
  ['SA', 2029, 2, 'MEM (Unprotected)'],
];
// Real, but with a string attached that JJNBA leaves out: [team, year, round, JJNBA's words, better words].
const REWORD = [
  ['PHI', 2028, 1, 'LAC (Unprotected)', 'LAC (1-16)'],
  ['BKN', 2029, 2, 'MEM (Unprotected)', "MEM (goes to NOP if NYK's 2027 1st lands top 16)"],
];
// Philadelphia has three 2028 seconds, but the best one goes to Boston (Jaylen Brown trade, July 2026).
const BEST_TO_BOSTON = { team: 'PHI', year: 2028, round: 2, from: ['GSW', 'MIL', 'OKC'], note: 'unless best of GSW/MIL/OKC, then BOS' };
// The two lists name different owners and we couldn't settle it.
const DOUBT = [
  ['NO', 2027, 2, 'LAL'], ['PHI', 2027, 2, 'Own'], ['POR', 2027, 2, 'ATL'], ['DET', 2028, 2, 'NYK'], ['CHA', 2029, 1, 'Own'], ['CHA', 2029, 2, 'Own'],
  ['MEM', 2029, 2, 'HOU'], ['MEM', 2029, 2, 'LAL'], ['MEM', 2030, 2, 'ORL'], ['BKN', 2031, 2, 'Own'], ['CHA', 2031, 2, 'Own'], ['CHI', 2031, 2, 'DEN'],
  ['SAC', 2031, 2, 'MIN'], ['MEM', 2033, 2, 'WAS'], ['WSH', 2033, 2, 'Own'],
];
const CODE = { GSW: 'GS', NOP: 'NO', NYK: 'NY', SAS: 'SA', PHO: 'PHX', UTA: 'UTAH', WAS: 'WSH' };
// Whose pick it is, when one team holds it with no strings: "Own" or "MIA (Unprotected)".
const outright = (team, desc) => { const m = desc.trim().match(/^(Own|[A-Z]{3})(?: \(Unprotected\))?$/); return m && (m[1] === 'Own' ? team : CODE[m[1]] || m[1]); };

export function checkPicks(league) {
  const is = (team, p, [t, y, r, d]) => t === team && y === p.year && r === p.round && p.desc.trim() === d;
  for (const [team, t] of Object.entries(league.teams)) {
    t.picks = t.picks.filter(p => !REMOVE.some(x => is(team, p, x)));
    for (const p of t.picks) {
      const better = REWORD.find(x => is(team, p, x)); if (better) p.desc = better[4];
      const b = BEST_TO_BOSTON, from = p.desc.trim().slice(0, 3);
      if (team === b.team && p.year === b.year && p.round === b.round && b.from.includes(from) && outright(team, p.desc)) p.desc = `${from} (${b.note})`;
      if (DOUBT.some(([c, y, r, d]) => c === team && y === p.year && r === p.round && outright(team, p.desc) === (d === 'Own' ? team : CODE[d] || d))) p.doubt = true;
    }
  }
  // Anything new that two teams both list as theirs.
  const owners = {};
  for (const [team, t] of Object.entries(league.teams)) for (const p of t.picks) { const o = outright(team, p.desc); if (o) (owners[`${o}-${p.year}-${p.round}`] ||= []).push(p); }
  for (const list of Object.values(owners)) if (list.length > 1) for (const p of list) p.doubt = true;
  return league;
}
