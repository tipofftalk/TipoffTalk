/* The right team for the right season: who he played for, what they were called and what they wore.
   Years are the year a season ends, so 2020 is 2019-20. */
const ERA_NAMES = {
  ATL: [[1950, 'Tri-Cities Blackhawks', 'Blackhawks'], [1952, 'Milwaukee Hawks', 'Hawks'], [1956, 'St. Louis Hawks', 'Hawks'], [1969]],
  BKN: [[1977, 'New York Nets', 'Nets'], [1978, 'New Jersey Nets', 'Nets'], [2013]],
  BOS: [[1947]], CHI: [[1967]], CLE: [[1971]], DAL: [[1981]], DEN: [[1977]], IND: [[1977]], MIA: [[1989]], MIL: [[1969]], MIN: [[1990]], NY: [[1947]], ORL: [[1990]], PHX: [[1969]], POR: [[1971]], SA: [[1977]], TOR: [[1996]],
  CHA: [[1989], [2003, ''], [2005, 'Charlotte Bobcats', 'Bobcats'], [2015]],
  DET: [[1949, 'Fort Wayne Pistons', 'Pistons'], [1958]],
  GS: [[1947, 'Philadelphia Warriors', 'Warriors'], [1963, 'San Francisco Warriors', 'Warriors'], [1972]],
  HOU: [[1968, 'San Diego Rockets', 'Rockets'], [1972]],
  LAC: [[1971, 'Buffalo Braves', 'Braves'], [1979, 'San Diego Clippers', 'Clippers'], [1985, 'Los Angeles Clippers', 'Clippers'], [2016]],
  LAL: [[1949, 'Minneapolis Lakers', 'Lakers'], [1961]],
  MEM: [[1996, 'Vancouver Grizzlies', 'Grizzlies'], [2002]],
  NO: [[2003, 'New Orleans Hornets', 'Hornets'], [2006, 'New Orleans/Oklahoma City Hornets', 'Hornets'], [2008, 'New Orleans Hornets', 'Hornets'], [2014]],
  OKC: [[1968, 'Seattle SuperSonics', 'Sonics'], [2009]],
  PHI: [[1950, 'Syracuse Nationals', 'Nationals'], [1964]],
  SAC: [[1949, 'Rochester Royals', 'Royals'], [1958, 'Cincinnati Royals', 'Royals'], [1973, 'Kansas City-Omaha Kings', 'Kings'], [1976, 'Kansas City Kings', 'Kings'], [1986]],
  UTAH: [[1975, 'New Orleans Jazz', 'Jazz'], [1980]],
  WSH: [[1962, 'Chicago Packers', 'Packers'], [1963, 'Chicago Zephyrs', 'Zephyrs'], [1964, 'Baltimore Bullets', 'Bullets'], [1974, 'Capital Bullets', 'Bullets'], [1975, 'Washington Bullets', 'Bullets'], [1998]],
};
/* Only the years a team's main colours were different from today's: [first year, panel, words on it, colour on black].
   A year with no colours means today's took over. The shades are close matches picked to read well, not official codes. */
const ERA_COLORS = {
  ATL: [[1971, '#0b4ea2', '#8fd18a', '#4a93f3'], [1973], [2008, '#01244c', '#ffffff', '#f0414f'], [2016, '#b80d28', '#c9dc3c', '#f0414f'], [2021]],
  BKN: [[1977, '#0b3c8c', '#ffffff', '#f23f55'], [1998, '#002a60', '#d5dade', '#f23f55'], [2013]],
  CHA: [[1989, '#00697a', '#ffffff', '#19bfdb'], [2005, '#b8430f', '#ffffff', '#f7753f'], [2015]],
  CLE: [[1984, '#1a3f8f', '#ffa35c', '#f58426'], [1995, '#0c1f33', '#6fc4ea', '#49b1e0'], [2004]],
  DAL: [[1981, '#00623a', '#ffffff', '#12b563'], [2002]],
  DEN: [[1994, '#0e2240', '#d9b45f', '#d9b45f'], [2004, '#1f64a5', '#fec524', '#6cb2ea'], [2019]],
  DET: [[1997, '#00697a', '#ffffff', '#19b3c4'], [2002]],
  GS: [[1998, '#04224c', '#f7a53c', '#f58a3c'], [2011]],
  HOU: [[1968, '#00623a', '#ffd05c', '#ffd05c'], [1972, '#c10d2a', '#ffd05c', '#f23f55'], [1996, '#0c2046', '#c4ced4', '#f23f55'], [2004]],
  LAC: [[1971, '#1c6aa8', '#ffffff', '#6cb8e6'], [1985, '#c0112a', '#ffffff', '#f23f55'], [2016]],
  LAL: [[1949, '#1f5fa8', '#ffffff', '#6cb2ea'], [1968]],
  MEM: [[1996, '#00697a', '#ffffff', '#19bfc9'], [2005]],
  MIL: [[1969, '#00572a', '#ffffff', '#12b563'], [1994, '#43217f', '#ffffff', '#a884e6'], [2007, '#00471b', '#ffffff', '#12b563'], [2016]],
  MIN: [[1990, '#1d4fa3', '#ffffff', '#5b95ee'], [1997, '#11305c', '#a9d3f0', '#7fb8e6'], [2018]],
  NO: [[2003, '#00697a', '#ffffff', '#19b3c4'], [2014]],
  OKC: [[1968, '#00653a', '#ffc200', '#ffc200'], [2009]],
  PHI: [[1998, '#b01020', '#eccd85', '#e3bd6f'], [2010]],
  SAC: [[1949, '#1d428a', '#ffffff', '#5f97ee'], [1995]],
  TOR: [[1996, '#4b2a85', '#ffffff', '#a884e6'], [2007]],
  UTAH: [[1975, '#4a1f86', '#ffcf3f', '#ffcf3f'], [1997, '#1c3f7f', '#9fdcea', '#49b4d6'], [2005, '#0c2340', '#8fc3ea', '#8fc3ea'], [2011, '#0c2340', '#f9a01b', '#f9a01b'], [2023, '#000000', '#fff21f', '#fff21f'], [2026]],
  WSH: [[1962, '#b3142c', '#ffffff', '#f23f55'], [1998, '#0a3a73', '#dcb884', '#d3ab74'], [2012]],
};
/* First season of the logo in our feed. Before that a team gets no logo, never the wrong one. */
const LOGO_SINCE = { ATL: 2016, BKN: 2013, BOS: 1999, CHA: 2015, CHI: 1967, CLE: 2018, DAL: 2002, DEN: 2019, DET: 2018, GS: 2011, HOU: 2004, IND: 2006, LAC: 2025, LAL: 2002, MEM: 2005, MIA: 2000, MIL: 2016, MIN: 2018, NO: 2014, NY: 1996, OKC: 2009, ORL: 2026, PHI: 2016, PHX: 2014, POR: 2018, SA: 2018, SAC: 2017, TOR: 2016, UTAH: 2023, WSH: 2016 };
TEAM_COLORS.NONE = ['#000000', '#ffffff', '#ffffff'];
for (const [code, list] of Object.entries(ERA_COLORS)) for (const [year, ...colors] of list) if (colors.length) TEAM_COLORS[code + year] = colors;

/* Everything about a team in one season. `colors` works anywhere a team code picks a colour, like teamStyle(look.colors).
   No team, or a year they didn't exist, comes back plain black with empty words. */
function eraLook(team, year) {
  year = Number(year);
  const at = list => (list || []).filter(x => x[0] <= year).at(-1), named = at(ERA_NAMES[team]);
  if (!named || named[1] === '') return { team: '', year, name: '', nick: '', colors: 'NONE', logo: '' };
  const worn = at(ERA_COLORS[team]);
  return { team, year, name: named[1] || teamData(team)[1], nick: named[2] || teamShort(team), colors: worn?.length > 1 ? team + worn[0] : team, logo: year >= LOGO_SINCE[team] ? logo(team) : '' };
}

/* ESPN files the first Charlotte Hornets (1989 to 2002) under New Orleans. The NBA counts them as Charlotte's. */
const espnTeam = row => (row.teamSlug === 'charlotte-hornets' ? 'CHA' : teamById(row.teamId)?.[0] || '');
/* ESPN's season rows to { year: [[team, games], ...] }, most games first. The combined row of a traded season has no team, so it's skipped. */
function teamsByYear(rows, names) {
  const g = names.indexOf('gamesPlayed'), out = {};
  for (const s of rows) { const code = s.teamId && espnTeam(s), n = Number(s.stats[g]); if (code && n > 0) (out[s.season.year] ||= []).push([code, n]); }
  for (const list of Object.values(out)) list.sort((a, b) => b[1] - a[1]);
  return out;
}
/* The greats whose numbers come from Wikipedia: team, then the first season there. A dash is an ABA season, or a team that folded. */
const LEGEND_TEAMS = {
  wkareemabduljabbar: 'MIL1970 LAL1976', wwiltchamberlain: 'GS1960 PHI1966 LAL1969', wjuliuserving: '-1972 PHI1977', wdanissel: '-1971 DEN1977', welvinhayes: 'HOU1969 WSH1973 HOU1982', woscarrobertson: 'SAC1961 MIL1971', wjohnhavlicek: 'BOS1963', wadriandantley: 'LAC1977 LAL1978 UTAH1980 DET1987 DAL1990 MIL1991', welginbaylor: 'LAL1959', wlarrybird: 'BOS1980', whalgreer: 'PHI1959', wwaltbellamy: 'WSH1962 NY1966 DET1969 ATL1971 UTAH1975', wbobpettit: 'ATL1955', wgeorgegervin: 'SA1977 CHI1986', wbernardking: 'BKN1978 UTAH1980 GS1981 NY1983 WSH1988 BKN1993', wboblanier: 'DET1971 MIL1981', wgailgoodrich: 'LAL1966 PHX1969 LAL1971 UTAH1977', wbobmcadoo: 'LAC1973 NY1977 DET1980 BKN1981 LAL1982 PHI1986', wchetwalker: 'PHI1963 CHI1970', wdolphschayes: 'PHI1950', wrickbarry: 'GS1966 HOU1979', wdavebing: 'DET1967 WSH1976 BOS1978', wlouhudson: 'ATL1967 LAL1978', wcalvinmurphy: 'HOU1971', wlennywilkens: 'ATL1961 OKC1969 CLE1973 POR1975', wearlmonroe: 'WSH1968 NY1972', wkevinmchale: 'BOS1981', wjacksikma: 'OKC1978 MIL1987', wbobcousy: 'BOS1951 SAC1970', wnatearchibald: 'SAC1971 BKN1977 BOS1979 MIL1984', wbillycunningham: 'PHI1966 -1973 PHI1975', wpaularizin: 'GS1951', wpetemaravich: 'ATL1971 UTAH1975 BOS1980', wwaltfrazier: 'NY1968 CLE1978', wartisgilmore: '-1972 CHI1977 SA1983 BOS1988', wdennisjohnson: 'OKC1977 PHX1981 BOS1984', wsamjones: 'BOS1958', wjamaalwilkes: 'GS1975 LAL1978 LAC1986', wbillrussell: 'BOS1957', wnatethurmond: 'GS1964 CHI1975 CLE1976', wjojowhite: 'BOS1970 GS1980 SAC1981', wconniehawkins: '-1962 PHX1970 LAL1974 ATL1976', wjerrylucas: 'SAC1964 GS1970 NY1972', wdavedebusschere: 'DET1963 NY1969', wmarquesjohnson: 'MIL1978 LAC1985 GS1990', wdavecowens: 'BOS1971 MIL1983', wpaulwestphal: 'BOS1973 PHX1976 OKC1981 NY1982 PHX1984', wbillsharman: '-1951 BOS1952', wmauricecheeks: 'PHI1979 SA1990 NY1991 ATL1992 BKN1993', wwillisreed: 'NY1965', wsidneymoncrief: 'MIL1980 ATL1991', wwesunseld: 'WSH1969', wgeorgemikan: 'LAL1949', wgeorgemcginnis: 'PHI1976 DEN1979 IND1981', wbobbyjones: 'DEN1977 PHI1979', wbillwalton: 'POR1975 LAC1980 BOS1986',
};
const legendTeam = (id, year) => (LEGEND_TEAMS[id] || '').split(' ').filter(s => s && Number(s.slice(-4)) <= year).at(-1)?.slice(0, -4).replace('-', '') || '';

/* The team he played for that season, or '' when nobody says. For a traded player it's the one with most games.
   career is PLAYER.career[id], or its list of seasons. */
const seasonTeam = (career, year) => (career?.seasons || career || []).find(s => s.year === Number(year))?.team || '';
