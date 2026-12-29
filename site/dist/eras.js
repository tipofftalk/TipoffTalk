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
const LOGO_SINCE = { ATL: 2016, BKN: 2013, BOS: 1999, CHA: 2015, CHI: 1967, CLE: 2018, DAL: 2002, DEN: 2019, DET: 2018, GS: 2011, HOU: 2004, IND: 2006, LAC: 2025, LAL: 1977, MEM: 2005, MIA: 2000, MIL: 2016, MIN: 2018, NO: 2014, NY: 1996, OKC: 2009, ORL: 2026, PHI: 2016, PHX: 2014, POR: 2005, SA: 2018, SAC: 2017, TOR: 2016, UTAH: 2023, WSH: 2016 };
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
const statRowTeam = row => (row.teamSlug === 'charlotte-hornets' ? 'CHA' : teamById(row.teamId)?.[0] || '');
/* ESPN's season rows to { year: [[team, games], ...] }, most games first. The combined row of a traded season has no team, so it's skipped. */
function teamsByYear(rows, names) {
  const g = names.indexOf('gamesPlayed'), out = {};
  for (const s of rows) { const code = s.teamId && statRowTeam(s), n = Number(s.stats[g]); if (code && n > 0) (out[s.season.year] ||= []).push([code, n]); }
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

/* All-timers before their career page has loaded: the season that shows his best years' colours, for the players where the middle of his career would show the wrong ones. */
const BEST_SEASON = { 1: 1993, 15: 1996, 21: 1995, 40: 2004, 55: 1996, 84: 2003, 92: 1994, 96: 1992, 136: 2005, 140: 1994, 156: 1995, 159: 2004, 167: 2006, 169: 1995, 193: 2003, 205: 2005, 237: 2000, 242: 2001, 252: 2004, 255: 2003, 272: 2018, 306: 2009, 336: 2000, 346: 2000, 347: 2003, 396: 2006, 407: 2003, 440: 2001, 453: 1996, 454: 2002, 549: 2003, 565: 2002, 566: 2003, 575: 2001, 616: 1998, 635: 2009, 671: 2003, 692: 2006, 705: 1996, 770: 2003, 799: 1993, 800: 1997, 802: 2001, 829: 2004, 849: 2003, 857: 2005, 896: 1997, 933: 2004, 976: 2004, 996: 2004, 1015: 2018, 1031: 2011, 1710: 2006, 1966: 2018, 2004: 2009, 2011: 2008, 2166: 2017, 2178: 2006, 2386: 2009, 2387: 2007, 2419: 2021, 2751: 2010, 2754: 2014, 2758: 2018, 2778: 2010, 2798: 2010, 2799: 2009, 2807: 2010, 2991: 2010, 3015: 2010, 3190: 2020, 3213: 2015, 3243: 2011, 3244: 2014, 3276: 2018, 3277: 2010, 3416: 2015, 3442: 2015, 3444: 2019, 3447: 2012, 3452: 2011, 3544: 1992, 3554: 2017, 3720: 1992, 3733: 1995, 3983: 2017, 3988: 2018, 3989: 2015, 4011: 2017, 4015: 2015, 4238: 2013, 4239: 2014, 4247: 2018, 4248: 2019, 4259: 2018, 4269: 2017, 6442: 2017, 6446: 2015, 6448: 2020, 6454: 2015, 6472: 2014, 6478: 2027, 6622: 2015, 2534781: 2017, 2581018: 2017, 2583632: 2022, 2990962: 2019, 2991139: 2027, 2999547: 2018, 3032979: 2018, 3059319: 2017, 3133602: 2027, 3150844: 2026, 3907823: 2025, 3908809: 2022, 3936099: 2027, 4017837: 2026, 4065654: 2026, 4065673: 2020, 4277847: 2027, 4278572: 2027, 4348700: 2027, 4432165: 2027, 4432573: 2027, 4433627: 2025, 4566434: 2027, 4684806: 2025 };
/* The team he's best known for: the franchise he played most games for, in the name and colours he wore most.
   Takes any player from SAV.data or ALL_TIME.players. Same answer shape as eraLook. */
function careerTeam(p) {
  const total = (list, key) => { const by = new Map(); for (const x of list) by.set(key(x), (by.get(key(x)) || 0) + x.games); return [...by].sort((a, b) => b[1] - a[1])[0]?.[0]; };
  const stints = (PLAYER.career[p.id]?.seasons || []).flatMap(s => (s.teams || []).map(([team, games]) => ({ team, games, look: eraLook(team, s.year) })));
  if (stints.length) { const team = total(stints, x => x.team), mine = stints.filter(x => x.team === team), best = total(mine, x => x.look.nick + x.look.colors); return mine.filter(x => x.look.nick + x.look.colors === best).at(-1).look; }
  const r = p.all && ALL_TIME.raw?.players.find(x => x.id === p.id);
  if (!r) return eraLook(p.team, SEASON);
  const years = Array.from({ length: r.last - r.first + 1 }, (_, i) => r.first + i), named = years.filter(y => { const n = eraLook(r.team, y).nick; return n && (r.tn ? n === r.tn : n === teamShort(r.team)); });
  return eraLook(r.team, BEST_SEASON[r.id] || named[named.length >> 1] || r.last);
}
/* NBA.com's one photo of these retired players, and the jersey he has on in it. Every one was looked at. Not here means we don't know, so no photo. */
const RETIRED_JERSEY = { 893: 'CHI', 937: 'CHI', 600014: 'CHI', 252: 'UTAH', 304: 'UTAH', 204: 'UTAH', 76504: 'UTAH', 76375: 'LAL', 406: 'LAL', 78497: 'LAL', 76127: 'LAL', 77142: 'LAL', 1460: 'LAL', 600012: 'LAL', 76681: 'PHI', 947: 'PHI', 787: 'PHI', 77449: 'HOU', 165: 'HOU', 1503: 'HOU', 2397: 'HOU', 1883: 'HOU', 76979: 'WSH', 78392: 'WSH', 1122: 'ATL', 76970: 'BOS', 305: 'BOS', 1449: 'BOS', 1450: 'BOS', 78049: 'BOS', 77196: 'BOS', 76462: 'BOS', 397: 'IND', 904: 'IND', 101122: 'IND', 951: 'MIL', 56: 'OKC', 764: 'SA', 76804: 'SA', 77264: 'NY', 275: 'NY', 78318: 'DET', 255: 'DET', 247: 'DET', 739: 'DET', 185: 'SAC', 1710: 'SAC', 978: 'SAC', 124: 'SAC', 297: 'MIA', 134: 'PHX', 980: 'CLE' };
/* A photo of him in that team's jersey, from the closest season NBA.com has (2015-16 on), or '' when there can't be one.
   The address answers "not found" when NBA.com has none, so whatever shows it needs to look right without a photo. */
function seasonPhoto(nbaId, team, year) {
  const look = eraLook(team, year);
  if (!nbaId || !look.team) return '';
  if (RETIRED_JERSEY[nbaId]) return RETIRED_JERSEY[nbaId] === team ? bigPhoto(nbaId) : '';
  const same = team === 'LAC' ? 1985 : ERA_NAMES[team].at(-1)[0]; // never a Thunder photo for a Sonics season
  return look.year >= Math.max(same, 1996) ? `${bigPhoto(nbaId)}&team=${team}&year=${look.year}` : '';
}
/* The same player dressed for a season (a row of PLAYER.career[id].seasons), or for his whole career without one.
   Hand the result to a graphic instead of the player: `team` is the colour, `oldTeam` leaves the logo off, `photo` is the only photo to use. */
function eraPlayer(p, season) {
  const look = season ? eraLook(season.team, season.year) : careerTeam(p);
  const nba = p.nba || leaguePlayer(p.name)?.nba, photo = season && season.year === SEASON && p.team === look.team && nba ? bigPhoto(nba) : season ? seasonPhoto(nba, look.team, look.year) : p.photo || (nba ? bigPhoto(nba) : p.head || '');
  return { ...p, team: look.colors, oldTeam: !look.logo, nick: look.nick, teamName: look.name, photo, look };
}

/* One side of "At the same age": his team's word and colours from that season, with his photo in that jersey when there is one. */
function eraPanel(p, s) {
  const { look, photo } = eraPlayer(p, s), others = (s.teams || []).slice(1).map(([t, g]) => `${eraLook(t, s.year).nick}, ${g} ${g === 1 ? 'game' : 'games'}`);
  return `<div style="${teamStyle(look.colors)}"><i style="--n:${Math.max(look.nick.length, 4)}">${esc(look.nick)}</i>${photo ? img(photo, '', `${p.name}, ${look.name}`) : ''}<b>${esc(callName(p))}</b><small>${esc(s.label)}</small>${others.length ? `<small>Also ${esc(others.join('. '))}</small>` : ''}</div>`;
}
/* Every stop in order, each in its own colour: "Cavs 2003-10, Heat 2010-14". */
function stintLine(seasons) {
  const stops = [];
  for (const s of seasons) { const look = eraLook(s.team, s.year), last = stops.at(-1); if (last && last.nick === look.nick && last.team === look.team) Object.assign(last, { to: s.year, colors: look.colors }); else stops.push({ ...look, from: s.year, to: s.year }); }
  return stops.some(x => x.nick) ? `<p class="stints">${stops.filter(x => x.nick).map(x => `<span style="color:${TEAM_COLORS[x.colors][2]}">${esc(x.nick)} <small>${x.from - 1}-${String(x.to).slice(-2)}</small></span>`).join(' ')}</p>` : '';
}
