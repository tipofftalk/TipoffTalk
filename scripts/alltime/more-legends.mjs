/* Players ESPN leaves out, added December 2026 after checking our lists against Basketball Reference's all-time leaders.
   Wikipedia page name: position. The team comes from the season rows on the page. */
export const MORE = {
  "Micheal_Ray_Richardson": 'G', "Elmore_Smith": 'C', "Dražen_Petrović": 'G', "Slick_Watts": 'G', "George_T._Johnson": 'C',
  "Norm_Nixon": 'G', "Gus_Williams_(basketball)": 'G', "Johnny_Moore_(basketball)": 'G', "Ron_Lee": 'G', "Bill_Bridges_(basketball)": 'F',
  "Harry_Gallatin": 'F', "Gus_Johnson_(basketball)": 'F', "Guy_Rodgers": 'G', "Steve_Johnson_(basketball)": 'F', "Darryl_Dawkins": 'C',
  "Paul_Silas": 'F', "Quinn_Buckner": 'G', "Neil_Johnston": 'C', "Walter_Dukes": 'C', "Ray_Williams_(basketball)": 'G',
  "Johnny_Kerr": 'C', "Norm_Van_Lier": 'G', "Kiki_VanDeWeghe": 'F', "Don_Buse": 'G', "Swen_Nater": 'C',
  "John_Lucas_II": 'G', "Reggie_Theus": 'G', "Mike_Newlin": 'G', "Randy_Smith_(basketball)": 'G', "Darwin_Cook": 'G',
  "Ray_Scott_(basketball)": 'F', "Caldwell_Jones": 'C', "Cedric_Maxwell": 'F', "David_Thompson_(basketball)": 'G', "Zelmo_Beaty": 'C',
  "Happy_Hairston": 'F', "Clyde_Lee": 'F', "Harvey_Catchings": 'C', "Geoff_Petrie": 'G', "Larry_Steele": 'G',
  "Phil_Ford_(basketball)": 'G', "Gene_Banks": 'G', "Sam_Lacey": 'C', "Bailey_Howell": 'F', "Eddie_Johnson_(basketball,_born_1955)": 'G',
  "Walter_Davis_(basketball)": 'G', "Fred_Brown_(basketball)": 'G', "Joe_Barry_Carroll": 'C', "World_B._Free": 'G', "Larry_Foust": 'F',
  "Phil_Chenier": 'G', "Terry_Tyler": 'F', "Kelly_Tripucka": 'F', "Jim_Price_(basketball)": 'G', "Chris_Ford": 'G',
  "Arnie_Risen": 'C', "Dan_Roundfield": 'F', "Dick_McGuire": 'G', "Clyde_Lovellette": 'C', "Vern_Mikkelsen": 'F',
  "Truck_Robinson": 'F', "Mychal_Thompson": 'C', "Jack_Twyman": 'F', "George_Yardley": 'F', "Andy_Phillip": 'G',
  "Bill_Bradley": 'F', "Tom_Heinsohn": 'F', "Sidney_Wicks": 'F', "Richie_Guerin": 'G', "Otis_Birdsong": 'G',
  "Bob_Dandridge": 'F', "Michael_Cooper": 'G', "Doug_Collins_(basketball)": 'G', "Cliff_Hagan": 'F', "Charlie_Scott_(basketball)": 'G',
  "Rudy_Tomjanovich": 'F', "Tom_Gola": 'F', "Cazzie_Russell": 'F', "Bob_Love": 'F', "Reggie_Lewis": 'G',
  "Ed_Macauley": 'C', "Slater_Martin": 'G', "Purvis_Short": 'F', "Vinnie_Johnson": 'G', "K.C._Jones": 'G',
  "Jerry_Sloan": 'G', "Joe_Fulks": 'F', "Frank_Ramsey_(basketball)": 'F', "Bobby_Wanzer": 'G', "Jim_Pollard": 'F',
  "Carl_Braun_(basketball)": 'G', "Satch_Sanders": 'F', "Dick_Van_Arsdale": 'G', "Tom_Van_Arsdale": 'G', "Darrell_Griffith": 'G',
  "Nat_Clifton": 'F', "Lionel_Hollins": 'G', "Alvan_Adams": 'F', "Rickey_Green": 'G', "Don_Nelson": 'F',
  "Dick_Barnett": 'G', "Mike_Mitchell_(basketball,_born_1956)": 'F', "John_Drew_(basketball)": 'F', "Johnny_Green_(basketball)": 'F', "Armen_Gilliam": 'F',
  "Kermit_Washington": 'F', "Rodney_McCray_(basketball)": 'F', "Andrew_Toney": 'G', "Larry_Smith_(basketball,_born_1958)": 'F', "Billy_Knight": 'G',
  "T._R._Dunn": 'G', "Craig_Hodges": 'G', "Wayne_Cooper_(basketball)": 'C', "John_Williams_(basketball,_born_1962)": 'F', "Eddie_Jordan_(basketball)": 'G',
  "Kevin_Porter_(basketball,_born_1950)": 'G', "Mike_Dunleavy_Sr.": 'G', "Jim_Paxson": 'G', "Bob_Davies": 'G', "Dudley_Bradley": 'F',
  "Charles_Jones_(basketball,_born_1957)": 'F', "Marvin_Webster": 'C', "Foots_Walker": 'G', "Clifford_Ray": 'C', "Tom_Boerwinkle": 'C',
  "Tommy_Burleson": 'C', "Chuck_Cooper_(basketball)": 'F', "Earl_Lloyd": 'F', "Len_Elmore": 'C', "Gerald_Henderson": 'G',
  "Mel_Hutchins": 'F',
};
/* Wikipedia gives percentages without makes. These two come from Basketball Reference's own lists (December 28, 2026):
   on its three-point % list, so 250 or more made threes; and a free throw % good enough for its top 250 but missing from it, so under 1,200 made. */
export const MADE_250_THREES = ['Larry_Bird', 'Craig_Hodges', 'Dražen_Petrović'];
export const FEW_FREE_THROWS = ['Craig_Hodges', 'Jim_Price_(basketball)', 'Dražen_Petrović', 'Mike_Dunleavy_Sr.'];
/* Teams from the "1978-79 New York Knicks season" links in a season table: who he played most games for, what they were
   called then when it isn't today's name, and every stop as "NY1979 GS1983". A dash is an ABA season or a club that folded. */
export function franchises(seasons, erasSource) {
  const { ERA_NAMES, teams } = erasSource, by = {}, stops = [], unknown = new Set();
  const find = (club, year) => { // the club in that season, by the full name it used
    for (const [code, list] of Object.entries(ERA_NAMES)) { const on = list.filter(x => x[0] <= year).at(-1); if (on && on[1] !== '' && (on[1] || teams[code]) === club) return [code, on[2] || '']; }
    return null;
  };
  const years = {};
  for (const s of seasons) (years[s.year] ||= []).push(s);
  for (const [year, rows] of Object.entries(years)) {
    for (const s of rows) { s.at = s.aba ? null : find(s.club, s.year); if (!s.at && !s.aba) unknown.add(`${s.year} ${s.club || s.team}`); if (s.at) { const k = s.at.join('|'); by[k] = (by[k] || 0) + s.gp; } }
    const code = [...rows].sort((a, b) => b.gp - a.gp)[0].at?.[0] || '-';
    if (stops.at(-1)?.[0] !== code) stops.push([code, year]);
  }
  const codes = {}; for (const [k, n] of Object.entries(by)) codes[k.split('|')[0]] = (codes[k.split('|')[0]] || 0) + n;
  const top = o => Object.entries(o).sort((a, b) => b[1] - a[1])[0]?.[0] || '', team = top(codes), nick = top(Object.fromEntries(Object.entries(by).filter(([k]) => k.split('|')[0] === team))).split('|')[1] || '';
  return { team, nick, stops: stops.map(x => x.join('')).join(' '), unknown: [...unknown] };
}
