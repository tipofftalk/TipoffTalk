/* Who can really win MVP or make All-NBA: the only players on the 65-game watch.
   To refresh: every Friday, copy the 15 names from the newest MVP Ladder and change its date and link.
   Every May, move the All-NBA years along. Checked against both pages on December 29, 2026. */
const CANDIDATES = {
  ladder: {
    date: '2026-12-24', url: 'https://www.nba.com/news/kia-mvp-ladder-dec-24-2026',
    names: ['Victor Wembanyama', 'Luka Doncic', 'Giannis Antetokounmpo', 'Jayson Tatum', 'Cooper Flagg', 'Alperen Sengun', 'Nikola Jokic', 'Stephen Curry', 'Shai Gilgeous-Alexander', 'Scottie Barnes', 'Karl-Anthony Towns', 'Jamal Murray', 'Deni Avdija', 'Austin Reaves', 'Devin Booker'],
  },
  allNBA: {
    url: 'https://www.nba.com/news/history-all-nba-teams',
    2026: ['Shai Gilgeous-Alexander', 'Nikola Jokic', 'Victor Wembanyama', 'Luka Doncic', 'Cade Cunningham', 'Jaylen Brown', 'Kawhi Leonard', 'Donovan Mitchell', 'Kevin Durant', 'Jalen Brunson', 'Tyrese Maxey', 'Jamal Murray', 'Jalen Johnson', 'Jalen Duren', 'Chet Holmgren'],
    2025: ['Giannis Antetokounmpo', 'Shai Gilgeous-Alexander', 'Nikola Jokic', 'Donovan Mitchell', 'Jayson Tatum', 'Jalen Brunson', 'Stephen Curry', 'Anthony Edwards', 'LeBron James', 'Evan Mobley', 'Cade Cunningham', 'Tyrese Haliburton', 'James Harden', 'Karl-Anthony Towns', 'Jalen Williams'],
  },
};
/* Why he's on the list, or '' if he isn't. */
const candidateWhy = name => {
  const has = l => l.findIndex(n => playerKey(n) === playerKey(name)), spot = has(CANDIDATES.ladder.names) + 1, year = [2026, 2025].find(y => has(CANDIDATES.allNBA[y]) >= 0);
  return spot && (spot <= 10 || !year) ? `No. ${spot} on the MVP Ladder` : year ? `All-NBA in ${year}` : '';
};
/* What the graphic can say. left: rows still alive, fewest misses first. */
const awardHeads = left => { const [a, b] = left; return a && b && a.spare < b.spare ? [a.spare === 0 && `${callName(a.p)} can't miss another game`, a.spare === 1 && `One more miss, then ${callName(a.p)} is done`, a.spare > 1 && `${callName(a.p)} can miss ${a.spare} more`].filter(Boolean) : []; };
