// Corrections to JJNBA's pick list. Every pick was compared with three others on December 28 and 29, 2026:
//   PST: https://www.prosportstransactions.com/basketball/DraftTrades/Future/ (one page per team)
//   HR:  Hoops Rumors. 2027 firsts:  https://www.hoopsrumors.com/2026/09/traded-first-round-picks-for-2027-nba-draft.html
//                      2027 seconds: https://www.hoopsrumors.com/2026/12/traded-second-round-picks-for-2027-nba-draft.html
//                      this season:  https://www.hoopsrumors.com/2026/11/2026-27-in-season-nba-trades.html
//                      last summer:  https://www.hoopsrumors.com/2026/06/2026-nba-offseason-trades.html
//                      2025-26:      https://www.hoopsrumors.com/2026/01/2025-26-in-season-nba-trades.html
//                      summer 2025:  https://www.hoopsrumors.com/2025/06/2025-nba-offseason-trades.html
//   FAN: https://fanspo.com/nba/teams/Grizzlies/15/draft-picks (one page per team, RealGM's full wording)
// Nothing here rests on fewer than two sources that agree (JJNBA counts as one). Each fix only applies while JJNBA's
// wording is the same, so when they correct a line, the fix stops doing anything.
export const CHECKED = '2026-12-29';

// Fixed lines, by team: [year, round, JJNBA's words, right words (null: not theirs), how to say it when the words alone can't].
// "(6-30)" after a team means the pick only counts if it lands there. Brackets group picks: "Favorable of Own / (Lesser of UTA/CLE)".
const FIX = {
  ATL: [
    [2027, 1, 'Lesser of MIL/NOP (Top-4 Protected)', '(Lesser of MIL/NOP) (Top-4 Protected)'], // same meaning, bracketed. HR, PST
    [2027, 2, 'Own (31-55 Encumbered)', 'Own (31-55)'], // Dallas gets 56-60. HR, PST
    [2028, 1, 'Favorable of Own/CLE', 'Favorable of Own / (Lesser of UTA/CLE)'], // Utah swaps with Cleveland first. PST, FAN
  ],
  BOS: [
    // The Jaylen Brown trade: the Clippers' pick at 17-30, or a swap for the Clippers' (1-16) or Sixers' (1-8) pick. PST, FAN
    [2028, 1, 'Lesser of Own/SAS', 'Lesser of Own/SAS (or a swap for LAC/PHI when LAC lands 1-16)', "worse of their own and Spurs, with a swap for the Clippers' pick at 1-16 (or the 76ers' at 1-8)"],
    [2028, 1, 'LAC 17-30 or favorable of LAC 1-16/PHI1-8/lesser of BOS/SAS', 'LAC (17-30)'],
    [2031, 2, 'Favorable of Own/HOU (protected 56-60)', 'Lesser of Own/CLE'], // Utah has the better of the two, Boston got Cleveland's in July 2025. HR, PST, FAN
  ],
  BKN: [
    [2027, 1, 'Lesser of Own/HOU (swap)', 'Lesser of Own/HOU'],
    [2027, 1, 'NYK (Top 16 Protected)', 'NYK (1-16)'], // New Orleans gets 17-30, not 1-16. HR, PST
    [2028, 1, 'Favorable of Own/PHI (Top-8 Protected)/PHO/NYK', 'Favorable of Own/PHI (9-30)/PHO/NYK'],
    // FAN: in one rare order of finish it's the third best instead.
    [2028, 1, 'Second favorable of Own/PHI (Top-8 Protected)/PHO/NYK', 'Second favorable of Own/PHI/PHO/NYK (only if PHI lands 9-30)', "second best of their own, 76ers, Suns and Knicks, only if the 76ers' pick lands 9-30"],
    [2029, 2, 'MEM (Unprotected)', "MEM (goes to NOP if NYK's 2027 1st lands top 16)", "Grizzlies, unless the Knicks' 2027 1st lands 1-16, then the Pelicans get it"], // HR, PST
    [2031, 2, 'Own', "Own (goes to NOP if NYK's 2027 1st lands top 16)", "unless the Knicks' 2027 1st lands 1-16, then the Pelicans get it"], // HR, PST
    [2031, 2, 'NYK (Unprotected)', null], // New York to Charlotte (Oct 2024) to Chicago (Feb 2026). HR, PST, FAN
  ],
  CHA: [
    [2027, 1, 'MIA (Top 14 Protected through 2028)', 'MIA (Top-14 Protected, else their 2028 1st)', "Heat, unless it lands in the top 14, then the Heat's 2028 1st instead"], // HR, PST, FAN
    // Phoenix gets the worst of all four (Miles Bridges trade), so Charlotte ends up with one first, not two. HR, PST, FAN
    [2029, 1, 'Own', 'Favorable of Own / (Least favorable of UTA/CLE/MIN (6-30))'],
    [2029, 1, 'Lesser of UTA/CLE/MIN (Top-5 Protected)', null],
    // They swap for whichever pick Minnesota is left with after San Antonio's swap. HR, FAN
    [2030, 1, 'Favorable of Own/MIN', 'Favorable of Own / (Lesser of MIN / (Favorable of SAS/DAL))', 'better of their own and whichever pick the Timberwolves have after the Spurs swap'],
    [2029, 2, 'MIN (encumbered to UTA)', "MIN (goes to UTA if MIN's 1st lands 1-5)", "Timberwolves, unless Minnesota's 1st that year lands 1-5, then the Jazz get it"], // FAN, JJNBA
    [2030, 2, 'Own (if 31-55)', 'Own (31-55)'], // Boston gets 56-60. HR, PST, FAN
    [2031, 2, 'NYK (Unprotected)', null],
  ],
  DAL: [[2027, 1, '(1-2) Only', 'Own (1-2)']],
  DEN: [
    [2028, 1, 'Own', 'Own (goes to OKC at 6-30 if their 2027 1st lands top 5)', 'unless their 2027 1st lands in the top 5, then the Thunder get this one at 6-30'], // HR, FAN
    [2028, 2, 'Own (protected 31-33)', 'Own (31-33)'],
  ],
  DET: [
    [2028, 2, 'NYK (Unprotected)', "NYK (unless it's the worst of DET/CHA/LAC/MIA/NYK, then UTA)", "Knicks, unless it's the worst of their 2028 2nds, then the Jazz get it"], // PST, FAN, JJNBA on Utah
    [2028, 2, 'Least favorable of CHA/LAC', "Lesser of CHA/LAC (unless it's the worst of DET/CHA/LAC/MIA/NYK, then UTA)", "worse of Hornets and Clippers, unless it's the worst of their 2028 2nds, then the Jazz get it"],
    [2028, 2, 'MIA (if DAL 2027 conveys)', "MIA (if CHA gets DAL's 2027 1st, unless it's the worst of DET/CHA/LAC/MIA/NYK, then UTA)", "Heat, only if the Hornets get the Mavericks' 2027 1st, and the Jazz get it if it's the worst of their 2028 2nds"], // HR, FAN
    [2030, 2, 'MIN (Unprotected)', null], // Detroit to Oklahoma City (July 2026) to Sacramento (Nov 2026). HR, PST
  ],
  GS: [
    [2030, 2, 'Own (Encumbered to WAS)', 'Own (only if their 1st lands 21-30)', 'only if their 1st that year lands 21-30'], // JJNBA says to Washington, FAN says that right moved to Memphis
  ],
  HOU: [[2027, 2, 'Least favorable of POR/NOP (31-55 protected)', '(Least favorable of POR/NOP) (56-60)']], // HR, FAN
  IND: [
    [2028, 2, '2nd Favorable of (Own/PHO) & CHI', 'Lesser of CHI / (Favorable of Own/PHO)'], // PST, FAN
    [2031, 1, 'Own (encumbered to LAC)', 'Own'], // They paid that debt with the 2026 pick. PST, FAN, https://www.hoopsrumors.com/2026/06/2026-nba-draft-results.html
    [2031, 2, 'Least favorable of Own/WAS/MEM', 'Least favorable of Own/MIA/MEM'], // PST, FAN
  ],
  LAC: [
    // Oklahoma City keeps the two best of its own, LA's and Denver's. LA can swap what's left with Toronto. HR, PST, FAN
    [2027, 1, 'Least Favorable of (Own/OKC)/ Favorable of TOR', 'Favorable of TOR / (Least favorable of Own/OKC/DEN (6-30))'],
    // Voided by the NBA in September 2026. It doesn't go back to Indiana. PST,
    // https://www.si.com/nba/pacers/onsi/pacers-won-t-get-2029-first-round-pick-returned-as-nba-punishes-clippers-01m1j0m6qhkd and
    // https://www.nbcsports.com/nba/news/steve-ballmer-suspended-one-year-clippers-to-lose-5-first-round-picks-in-kawhi-leonard-endorsement-scandal
    [2029, 1, 'IND (Unprotected)', null],
  ],
  LAL: [[2028, 1, 'Least Favorable of Own/UTA', 'Lesser of Own / (Favorable of UTA/CLE)']], // HR, FAN
  MEM: [
    [2029, 1, 'Own', 'Favorable of Own/ORL (3-30)'], // Desmond Bane trade. HR, PST, FAN
    [2030, 1, 'Favorable of Own/Least favorable of WAS/PHO', 'Favorable of Own / (Lesser of WAS/PHO)'],
    [2030, 2, 'Own (protected 31-50)', 'Own (31-50)'],
    [2030, 2, 'ORL (Unprotected)', null], // Orlando's 2030 second only swaps with New Orleans. PST, FAN, and no trade on HR's lists
    [2031, 2, 'Own', null], // Listed twice. They have one: the line below. PST, FAN
    [2031, 2, 'Favorable of Own/Least favorable of IND/MIA', 'Favorable of Own / (Lesser of IND/MIA)'],
    [2032, 2, 'Favorable of Own/PHI/UTA', 'Favorable of Own/PHI/UTA/NOP'], // They added a New Orleans swap in September. HR and the two links under NO
  ],
  MIA: [
    [2027, 1, 'Own (Top-14 Protected through 2028)', 'Own (Top-14 Protected, else CHA)', 'only if it lands 1-14'],
    [2028, 1, 'Own', 'Own (only if CHA got their 2027 1st)', 'only if the Hornets got their 2027 1st'], // HR, PST, FAN
    [2030, 1, 'Least Favorable of Own/MIL', 'Least favorable of Own/MIL/POR'], // PST, FAN
  ],
  MIL: [
    // Taken away by the NBA on December 19, 2026: https://www.nba.com/news/nba-announces-penalties-milwaukee-bucks and https://thescore.com/nba/news/3688661
    [2031, 1, 'Own', null], [2032, 1, 'Own', null],
    // Portland can swap with them, then Washington can swap for what's left. PST, FAN
    [2028, 1, 'Least Favorable of Own/WAS/BKN/POR/PHI/PHO', 'Lesser of (Lesser of Own/POR) / (Favorable of WAS / (Least favorable of BKN/PHO/PHI (9-30)))', 'their own, after the Trail Blazers and then the Wizards can swap for it'],
    [2030, 1, 'Favorable of MIA / Least Favorable of Own/POR', 'Favorable of MIA / (Lesser of Own/POR)'],
  ],
  MIN: [
    [2029, 1, 'Least favorable of Own/CHA  (protected 2-5)', 'Own (1-5)', 'only if it lands 1-5, and the Hornets can swap for it'], // Utah's group gets 6-30. HR, FAN
    [2030, 1, 'Least favorable of Own/CHA Favorable of DAL/SAS', 'Least favorable of Own / CHA / (Favorable of DAL/SAS)', 'their own, after the Spurs and then the Hornets can swap for it'], // HR, FAN
  ],
  NO: [
    [2027, 2, 'LAL (Unprotected)', "LAL (if LAL's 2027 1st lands 5-30)", "Lakers, only if the Lakers' 1st that year lands 5-30"], // Memphis gets it at 1-4. HR, PST
    // To Memphis in September 2026: https://www.yardbarker.com/nba/articles/contracttrade_details_harden_deal_grizzlies_picks/s1_14822_44281236
    // and https://sports.yahoo.com/articles/does-pelicans-grizzlies-trade-mean-174530414.html
    [2031, 2, 'TOR (Unprotected)', null],
    [2032, 2, 'Lesser of Own/MEM/PHI/UTA', 'Own (after swaps by MEM, then PHX)', 'their own, after the Grizzlies and then the Suns can swap for it'], // HR, this season
  ],
  NY: [
    // FAN: if Philadelphia keeps its pick, this can be the second best of the three.
    [2028, 1, 'Lesser of Own/BKN/PHO', 'Lesser of Own/BKN/PHO', "what's left of their own, Nets and Suns after Brooklyn swaps"],
    [2028, 2, 'BOS (protected (31-45)', 'BOS (46-60)'],
  ],
  OKC: [
    [2027, 1, 'Favorable of Own/LAC', 'Favorable of Own/LAC/DEN (6-30)'], // HR, PST, FAN
    [2027, 1, 'DEN (Top-5 Protected)', 'Second favorable of Own/LAC/DEN (only if DEN lands 6-30)', "second best of their own, Clippers and Nuggets, only if the Nuggets' lands 6-30"],
    [2029, 1, 'DEN (Top-5 Protected)', "DEN (6-30, if OKC got DEN's 2027 1st)", 'Nuggets, only if it lands 6-30 and they got the 2027 one'], // PST, FAN
    // Memphis got the best of these three in the Bennett Stirtz trade (June 2026). HR, FAN
    ...['DEN', 'HOU', 'MIA'].map(c => [2030, 2, `${c} (Unprotected)`, `${c} (unless best of DEN/HOU/MIA, then MEM)`, { DEN: "Nuggets, unless it's better than the Rockets' and Heat's, then the Grizzlies get it", HOU: "Rockets, unless it's better than the Nuggets' and Heat's, then the Grizzlies get it", MIA: "Heat, unless it's better than the Nuggets' and Rockets', then the Grizzlies get it" }[c]]),
    [2031, 2, 'Favorable of ATL/HOU (Top 55 Protected)', 'Favorable of ATL/HOU (31-55)'], // HR, FAN
  ],
  ORL: [
    [2029, 1, 'Lesser of Own/MEM (Top-2 Protected)', 'Lesser of Own/MEM (always their own at 1-2)', 'worse of their own and Grizzlies (always their own at 1-2)'], // HR, PST, FAN
    [2029, 2, 'Own (encumbered to MEM)', 'Own (goes to MEM if their 1st lands 1-2)', 'unless their 1st that year lands 1-2, then the Grizzlies get it'], // FAN, JJNBA
    [2031, 2, 'Favorable of Own/NOP/OKC', 'Favorable of Own/NOP'], // PST, FAN
  ],
  PHI: [
    // They have three and Washington gets the second best (Broome trade, July 2026), so they end up with the best and the worst. HR, FAN
    [2027, 2, 'Own', 'Favorable of Own/GSW/PHO/OKC/HOU/IND/MIA'],
    [2027, 2, 'Favorable of OKC/HOU/IND/MIA', 'Least favorable of Own / (Favorable of GSW/PHO) / (Favorable of OKC/HOU/IND/MIA)'],
    [2027, 2, 'Favorable of GSW/PHO', null],
    [2028, 1, 'LAC (Unprotected)', 'LAC (1-16)', 'Clippers, only if it lands 1-16, and the Celtics can swap for it'], // PST, FAN
    [2028, 2, 'Own (encumbered to BKN)', 'Own (goes to BKN if their 1st lands 1-8)', 'unless their 1st that year lands 1-8, then the Nets get it'], // PST, FAN
    [2028, 2, 'DET (31-55 protected)', 'DET (56-60)'],
    // The best one goes to Boston (Jaylen Brown trade, July 2026). HR, PST, FAN
    ...['GSW', 'MIL', 'OKC'].map(c => [2028, 2, `${c} (Unprotected)`, `${c} (unless best of GSW/MIL/OKC, then BOS)`, { GSW: "Warriors, unless it's better than the Bucks' and Thunder's, then the Celtics get it", MIL: "Bucks, unless it's better than the Warriors' and Thunder's, then the Celtics get it", OKC: "Thunder, unless it's better than the Warriors' and Bucks', then the Celtics get it" }[c]]),
    [2029, 1, 'Favorable of Own/LAC (Top-3 Protected)', 'Favorable of Own/LAC (4-30)'],
    [2030, 2, 'Favorable of (PHO/POR) / Less of WAS', 'Lesser of WAS / (Favorable of PHO/POR)'], // Boston has the best of the three. HR, PST, FAN
  ],
  PHX: [
    // Brooklyn's Knicks swap isn't part of this. FAN and https://arizonasports.com/nba/phoenix-suns/future-picks/3572960/
    [2028, 1, 'Lesser of BKN/NYK/WAS', 'Least favorable of Own/WAS/BKN/PHI (9-30)'],
    [2029, 1, 'Lesser of UTA/CLE/MIN (Top-5 Protected)', 'Least favorable of CHA/UTA/CLE/MIN (6-30)'], // HR, PST, FAN
    // The worse of theirs and Houston's, and they can swap it for New Orleans' pick (Dejounte Murray trade, December 2026). HR, PST
    [2032, 2, 'Favorable of (i) MEM/PHI/UTA and (ii) Lesser of Own/NOP/HOU', 'Favorable of (Lesser of Own/HOU) / (Lesser of NOP / (Favorable of MEM/PHI/UTA))', 'worse of their own and Rockets, and they can swap it for the Pelicans\' pick'],
  ],
  POR: [[2027, 2, 'ATL (Unprotected)', null]], // Atlanta got it back in the Vit Krejci trade (Feb 2026). HR, PST
  SA: [
    [2027, 2, 'Favorable of Own/Lesser of OKC/HOU/IND/MIA', 'Favorable of Own / (Least favorable of OKC/HOU/IND/MIA)'],
    [2028, 1, 'Favorable of Own/SAS (Top-1 Protected)', 'Favorable of Own/BOS (2-30)'], // Typo: it's Boston. PST, FAN
    [2029, 2, 'MEM (Unprotected)', null], // Memphis to Phoenix to Brooklyn (Feb 2024). PST, FAN
    [2030, 1, 'Favorable of Own/DAL/MIN', 'Favorable of Own/DAL/MIN (2-30)'], // FAN and https://www.hoopsrumors.com/2024/06/2024-nba-offseason-trades.html
  ],
  SAC: [
    [2027, 1, 'SAS (Top-16 Protected)', 'SAS (1-16)'], // Oklahoma City gets 17-30. HR, PST, FAN
    [2027, 2, 'Own (encumbered to OKC)', "Own (goes to OKC if SAS's 2027 1st lands 1-16)", "unless the Spurs' 1st that year lands 1-16, then the Thunder get it"], // HR, PST, FAN
    [2027, 2, 'CHA (encumbered to OKC)', "CHA (goes to OKC if SAS's 2027 1st lands 1-16)", "Hornets, unless the Spurs' 1st that year lands 1-16, then the Thunder get it"],
    [2031, 2, 'MIN (Unprotected)', null], // Chicago and Detroit split it with Golden State's. The Clifford trade was the 2030 one. HR, PST, FAN
  ],
  TOR: [[2027, 1, 'Own/LAC/OKC (Unprotected)', 'Lesser of Own / (Least favorable of LAC/OKC/DEN (6-30))']], // Kawhi Leonard trade. HR, PST, FAN
  UTAH: [
    [2028, 2, 'Lesser of DET (protected 56-60)/CHA/LAC/MIA/NYK', "Lesser of DET (31-55)/CHA/LAC/MIA/NYK (MIA only if CHA gets DAL's 2027 1st)", "worst of Pistons (if 31-55), Hornets, Clippers, Knicks, and Heat if the Hornets get the Mavericks' 2027 1st"], // PST, FAN
    [2029, 1, 'Favorable of Own/CLE/MIN (Top-5 Protected)', 'Favorable of Own/CLE/MIN (6-30)'],
    [2029, 1, 'Second favorable of Own/CLE/MIN (Top-5 Protected)', 'Second favorable of Own/CLE/MIN (only if MIN lands 6-30)', "second best of their own, Cavaliers and Timberwolves, only if the Timberwolves' lands 6-30"], // HR, FAN
  ],
  WSH: [
    [2027, 2, 'Favorable of Own/BKN/DAL', 'Favorable of BKN/DAL'], // Their own went to New York. HR, PST, FAN
    [2028, 1, 'Favorable of Own/ BKN/PHI/PHO (Top-8 Protected) or swap for MIL/POR', 'Favorable of Own / (Lesser of MIL/POR) / (Least favorable of BKN/PHO/PHI (9-30))'], // PST, FAN
    [2032, 2, 'UTA (Unprotected)', 'Lesser of UTA / (Favorable of MEM/PHI)'], // Memphis can swap for it (six-team trade, July 2026). HR, FAN
    [2033, 2, 'Own', null], // To Memphis in the same trade. HR, FAN
  ],
};
// Picks JJNBA leaves off: [team, year, round, words, tradeable, the line of JJNBA's whose fix goes with it].
const ADD = [
  ['BOS', 2031, 2, 'HOU (56-60)', 'Yes (fake)', ['BOS', 'Favorable of Own/HOU (protected 56-60)']], // HR, PST, FAN
  ['LAC', 2029, 1, 'Lesser of Own/PHI (always their own at 1-3)', 'No', ['LAC', 'IND (Unprotected)'], 'worse of their own and 76ers (always their own at 1-3)'], // The voided one was Indiana's. PST, FAN
  ['MEM', 2031, 2, 'TOR (Unprotected)', 'Yes', ['NO', 'TOR (Unprotected)']],
  ['POR', 2027, 2, '(Lesser of Own/NOP) (31-55)', 'Yes', ['POR', 'ATL (Unprotected)']], // HR, FAN
  ['WSH', 2027, 2, 'Second favorable of PHI / (Favorable of GSW/PHO) / (Favorable of OKC/HOU/IND/MIA)', 'Yes', ['PHI', 'Favorable of GSW/PHO']], // HR, PST, FAN
];
// The lists name different picks and we couldn't settle it.
const DOUBT = [
  // The John Collins trade sent the Clippers a Detroit second at 56-60. NBA.com and JJNBA say 2028, HR says 2030, and only JJNBA says which 2028 one.
  ['LAC', 2028, 2, 'Least favorable of CHA/LAC (top-55 protected)'],
];

const CODE = { GSW: 'GS', NOP: 'NO', NYK: 'NY', SAS: 'SA', PHO: 'PHX', UTA: 'UTAH', WAS: 'WSH' };
// Whose pick it is, when one team holds it with no strings: "Own" or "MIA (Unprotected)".
const outright = (team, desc) => { const m = desc.trim().match(/^(Own|[A-Z]{3})(?: \(Unprotected\))?$/); return m && (m[1] === 'Own' ? team : CODE[m[1]] || m[1]); };

// A fixed pick keeps its id (so shared trade links still work) and JJNBA's own words in `was`.
export function checkPicks(league) {
  const used = new Set();
  for (const [team, t] of Object.entries(league.teams)) {
    t.picks = t.picks.filter(p => {
      if ('was' in p) return true;
      const words = p.desc.trim(), fix = (FIX[team] || []).find(([y, r, d]) => y === p.year && r === p.round && d === words);
      if (DOUBT.some(([c, y, r, d]) => c === team && y === p.year && r === p.round && d === words)) p.doubt = true;
      if (!fix) return true;
      used.add(`${team} ${p.year} ${p.round} ${words}`);
      if (!fix[3]) return false;
      p.was = words; p.desc = fix[3]; if (fix[4]) p.plain = fix[4];
      return true;
    });
  }
  for (const [team, year, round, desc, status, [from, line], plain] of ADD) {
    if (used.has(`${from} ${year} ${round} ${line}`)) league.teams[team].picks.push({ id: `${team}-${year}-${round}-added`, year, round, desc, status, was: '', ...(plain && { plain }) });
    league.teams[team]?.picks.sort((a, b) => a.year - b.year || a.round - b.round);
  }
  // Anything new that two teams both list as theirs.
  const owners = {};
  for (const [team, t] of Object.entries(league.teams)) for (const p of t.picks) { const o = outright(team, p.desc); if (o) (owners[`${o}-${p.year}-${p.round}`] ||= []).push(p); }
  for (const list of Object.values(owners)) if (list.length > 1) for (const p of list) p.doubt = true;
  return league;
}
