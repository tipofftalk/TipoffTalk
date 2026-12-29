/* The right photo for a current player: his ESPN photo, his NBA.com photo, and which one to try first.
   People are matched by number when there is one, so Gary Payton never gets Gary Payton II's face. */

/* Players whose two photos wear different jerseys, all looked at on Dec 29, 2026. By NBA number: his team, then the site with the right jersey.
   Once he's on another team his line here stops counting. */
const BETTER_FACE = {
  203471: ['CHA', 'espn'], 1641722: ['CHI', 'espn'], 1642403: ['DET', 'espn'], 1631104: ['IND', 'espn'], 1642261: ['NY', 'espn'], 1643721: ['LAL', 'espn'], 1631166: ['PHX', 'espn'],
  1643539: ['ATL', 'espn'], 1643563: ['MEM', 'espn'], 1643022: ['NY', 'espn'], // NBA.com has no photo of these three
  1630530: ['BKN', 'nba'], 1629645: ['ORL', 'nba'], 1630560: ['UTAH', 'nba'], 1629216: ['SAC', 'nba'],
};
const nameTail = s => /\s(jr|sr|ii|iii|iv)$/.exec(String(s ?? '').toLowerCase().replaceAll('.', '').trim())?.[1] || '';
const espnFace = id => `https://a.espncdn.com/i/headshots/nba/players/full/${id}.png`;

/* Everyone ESPN has right now: this season's stats, then the injury report for players who haven't played yet. */
let espnMen = { from: [], byName: new Map() };
function espnMan(name) {
  const from = [SAV.currentData, TOOL.injuries];
  if (from.some((x, i) => x !== espnMen.from[i])) espnMen = { from, byName: new Map([...(TOOL.injuries || []).filter(i => i.espn).map(i => [playerKey(i.name), { id: i.espn, head: espnFace(i.espn) }]), ...SAV.currentData.map(p => [playerKey(p.name), p])]) };
  return espnMen.byName.get(playerKey(name));
}
/* { nba, espn, team } for anyone the site draws: a stats row, a contract, an injury, an all-timer, or just { name }.
   His ESPN number is p.espn, or p.id when that isn't his NBA number. */
function faceOf(p) {
  const id = p.espn || (String(p.id) !== String(p.nba) && /^\d+$/.test(p.id) ? String(p.id) : ''), man = leaguePlayer(p.name), now = espnMan(p.name);
  // A name alone means today's player. With a number it has to match, and if nothing has his number the names must match to the letter, Jr. included.
  const him = !(p.all && !p.active) && (!id || (now ? String(now.id) === id : nameTail(p.name) === nameTail(man?.name)));
  return { nba: Number(p.nba) || (him && man?.nba) || 0, espn: (!p.all && p.head) || (him && now?.head) || (id ? espnFace(id) : ''), team: (him && man?.team) || '' };
}
const nbaNumber = p => faceOf(p).nba;
/* The addresses to try, best first. Empty means there's no photo, so show the team logo.
   A small tile gets a small file. Big ones start with NBA.com's, which is larger and cut closer. */
function facePics(p, { tile, w } = {}) {
  const { nba, espn, team } = faceOf(p), pick = BETTER_FACE[nba]?.[0] === team && BETTER_FACE[nba][1];
  const theirs = tile ? tilePhoto(espn, w) : espn, ours = nba ? bigPhoto(nba) + (tile && w <= 260 ? '&small=1' : '') : '';
  return ((pick || (tile ? 'espn' : 'nba')) === 'espn' ? [theirs, ours] : [ours, theirs]).filter(Boolean);
}
