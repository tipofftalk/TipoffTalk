// Saved copies of the data feeds, so check-site can run without the internet and always give the same answer.
// They were taken from ESPN on December 28, 2026 at 10:12pm Eastern, a real night with a finished game, two live
// ones and one still to come. Stats, salaries and scores in them are only for testing and never reach the site.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';

const HOME = fileURLToPath(new URL('../tests/fixtures/feeds/', import.meta.url));
const SITE = fileURLToPath(new URL('../site/dist/', import.meta.url));
const NIGHT = Date.parse('2026-12-28T22:12:00-05:00');

/* The three kinds of day. `open` are pages worth opening whatever the links say.
   `skip` are pages that don't care whether there's a game that day. The other two kinds of day still open them. */
export const SCENES = {
  night: { name: 'Game night', clock: NIGHT, open: ['game/401910207', 'game/401910208', 'game/401910210'] },
  quiet: { name: 'No games today', clock: Date.parse('2026-12-24T15:00:00-05:00'), open: [], skip: ['savant', 'alltime', 'versus', 'trade', 'swaps', 'check', 'freeagents', 'rookies', 'moves', 'saved', 'teams'] },
  summer: { name: 'Off-season', clock: Date.parse('2027-08-10T13:00:00-04:00'), open: ['game/401910207'] },
};
/* When a page needs an example, these are the ones with saved copies: Toronto, Scottie Barnes and Nikola Jokic. */
export const EXAMPLES = ['TOR', '401910207', '4433134', '3112335'];

/* A feed's address, turned into the name of its saved copy. */
export function feedName(address) {
  const u = new URL(address), q = u.searchParams, end = u.pathname.split('/basketball/nba/')[1] || '', id = /\/(?:athletes|teams)\/(\w+)/.exec(u.pathname)?.[1];
  if (end === 'scoreboard') return 'scores-' + q.get('dates');
  if (end === 'summary') return 'game-' + q.get('event');
  if (end === 'transactions') return 'transactions'; // whatever dates it asks for
  if (/^teams\/\w+\/schedule$/.test(end)) return 'schedule-' + id;
  if (/^athletes\/\w+\/gamelog$/.test(end)) return `log-${id}-${q.get('season')}`;
  if (/^athletes\/\w+\/stats$/.test(end)) return 'career-' + id;
  if (/^athletes\/\w+$/.test(end)) return 'bio-' + id;
  if (end === 'statistics/byathlete') return 'players-' + q.get('season');
  if (end === 'news') return 'news';
  return end.replace(/\W+/g, '-') + (id ? '' : [...q].filter(([k]) => !/limit|region|lang|season/.test(k)).map(([k, v]) => `-${k}-${v}`).join('')).replace(/[^\w-]/g, '') || 'feed';
}

/* Trimming. ESPN sends links, logos and betting lines the site never reads. */
const JUNK = new Set(['logos', 'logo', 'uid', 'guid', 'sourceUId', 'teamUId', '$ref', 'odds', 'pickcenter', 'againstTheSpread', 'predictor', 'winprobability', 'videos', 'tickets', 'geoBroadcasts', 'color', 'alternateColor', 'glossary', 'descriptions', 'displayNames', 'ranks', 'rankDisplayValue', 'wallclock', 'teamLogos', 'slug', 'premium', 'dataSourceIdentifier', 'nowId', 'contentKey', 'ticketsAvailable', 'format', 'leagues', 'seasons', 'highlights', 'sequenceNumber', 'isExternal', 'keywords', 'story', 'byline', 'source', 'location', 'venue', 'address', 'headlines']);
function prune(x) {
  if (Array.isArray(x)) return x.map(prune);
  if (!x || typeof x !== 'object') return x;
  const out = {};
  for (const [k, v] of Object.entries(x)) {
    if (JUNK.has(k)) continue;
    if (k === 'links') { const href = !Array.isArray(v) && v?.web?.href; if (href) out.links = { web: { href } }; continue; }
    out[k] = prune(v);
  }
  return out;
}
export function trim(name, raw) {
  const d = prune(raw), kind = name.split('-')[0];
  if (kind === 'players') {
    const by = Map.groupBy(d.athletes, a => a.athlete.teamId || a.athlete.teamShortName), mins = a => a.categories[0].values[8] || 0;
    d.athletes = [...by.values()].flatMap(l => l.sort((a, b) => mins(b) - mins(a)).slice(0, 9));
    for (const a of d.athletes) { delete a.athlete.teams; for (const c of a.categories) { delete c.totals; delete c.displayName; } }
  }
  if (kind === 'news') d.articles = d.articles.slice(0, 24).map(a => ({ ...a, images: (a.images || []).slice(0, 2), categories: (a.categories || []).map(({ type, teamId, description, athleteId }) => ({ type, teamId, description, athleteId })) }));
  if (kind === 'game') {
    delete d.news; delete d.standings; delete d.article;
    d.plays = (d.plays || []).filter((p, i, l) => p.scoringPlay || p.shootingPlay || i > l.length - 8)
      .map(p => Object.fromEntries(Object.entries({ text: p.text, homeScore: p.homeScore, awayScore: p.awayScore, period: { number: p.period?.number }, clock: p.clock, team: p.team, participants: p.participants?.slice(0, 1), coordinate: p.coordinate, scoringPlay: p.scoringPlay, shootingPlay: p.shootingPlay, scoreValue: p.scoreValue, pointsAttempted: p.pointsAttempted }).filter(([, v]) => v !== false && v !== undefined)));
  }
  if (kind === 'schedule' && name !== 'schedule-28') { const n = d.events.findIndex(e => Date.parse(e.date) > NIGHT); d.events = d.events.slice(Math.max(0, (n < 0 ? d.events.length : n) - 6), (n < 0 ? d.events.length : n) + 2); }
  if (name === 'standings') for (const c of d.children) for (const e of c.standings.entries) e.stats = e.stats.map(({ name, value, displayValue }) => ({ name, value, displayValue }));
  if (name === 'scores-20261227') d.events = d.events.slice(0, 5); // a full slate would need every one of those games saved too
  if (name === 'scores-20261223') d.events = d.events.slice(5, 9);
  if (kind === 'bio') return { athlete: d.athlete };
  if (kind === 'log') { delete d.filters; delete d.labels; }
  if (name === 'transactions') d.transactions = d.transactions.slice(0, 50);
  return d;
}

const has = () => new Set(readdirSync(HOME).map(f => f.replace('.json.gz', '')));
const read = name => JSON.parse(gunzipSync(readFileSync(`${HOME}${name}.json.gz`)));
/* A whole season of one player's games would be huge. Games from the last two weeks are enough. */
export const save = (name, raw) => {
  if (/^game-/.test(name) && Date.parse(raw.header?.competitions?.[0]?.date) < NIGHT - 14 * 864e5) return;
  mkdirSync(HOME, { recursive: true }); writeFileSync(`${HOME}${name}.json.gz`, gzipSync(JSON.stringify(trim(name, raw))));
};

/* Before a game is played it has no score. This winds a finished game back when the scene's clock is earlier. */
function unplay(g) {
  for (const c of g.competitions || []) {
    c.status = { type: { state: 'pre', completed: false, description: 'Scheduled', shortDetail: 'Scheduled' } };
    for (const t of c.competitors || []) { delete t.score; delete t.winner; delete t.leaders; delete t.linescores; }
  }
  if (g.status) g.status = g.competitions[0].status;
  return g;
}

/* The answer to one feed request on one kind of day. undefined means there is no saved copy. */
export function feedAnswer(address, scene) {
  const name = feedName(address), kind = name.split('-')[0], saved = has();
  if (scene === 'summer') {
    if (kind === 'scores') return { events: [] };
    if (name === 'injuries') return { injuries: [] };
  }
  if (!saved.has(name)) return undefined;
  const d = read(name);
  if (kind === 'scores') d.events = d.events.map(g => (Date.parse(g.date) < SCENES[scene].clock ? g : unplay(g)));
  if (kind === 'schedule') {
    const over = g => Date.parse(g.date) < SCENES[scene].clock;
    d.events = scene === 'summer' ? d.events.filter(g => g.competitions[0].status.type.state === 'post') : d.events.map(g => (over(g) ? g : unplay(g)));
  }
  return d;
}
export const league = () => readFileSync(SITE + 'data/league.json', 'utf8');
/* Everyone's totals by month, from our own server on Jan 2, 2027. */
export const recent = () => gunzipSync(readFileSync(HOME + 'recent.json.gz')).toString();
export const months = () => gunzipSync(readFileSync(HOME + 'months.json.gz')).toString();
/* Made-up posts, only to see that the Instagram rows draw. On quiet days Instagram isn't connected, so both ways get checked. */
export const instagram = scene => (scene === 'night' ? { posts: ['Raptors win at home', 'Celtics and Cavaliers go down to the wire', 'Nikola Jokic at the line'].map((caption, i) => ({ id: 'test' + i, caption, kind: ['image', 'carousel', 'video'][i], date: '2026-12-28T15:00:00Z', permalink: 'https://www.instagram.com/tipofftalk/', image: 'https://saved.example/post.jpg' })) } : null);
/* Ten made-up box score lines in the shape /api/night answers with. */
export const nightFeed = day => ({ day, games: 5, done: 5, over: true, top: [['3908809', 'Donovan Mitchell', 'CLE', 'LAC'], ['4278073', 'Shai Gilgeous-Alexander', 'OKC', 'MIA'], ['3136193', 'Devin Booker', 'PHX', 'NY'], ['3945274', 'Luka Doncic', 'LAL', 'NO'], ['4066457', 'Austin Reaves', 'LAL', 'NO']].map(([id, name, team, foe], i) => ({ game: '40190945' + i, id, name, team, foe, home: true, won: true, score: [120, 110], pts: 42 - i, reb: 5, ast: 6, stl: 1, blk: 0, fg: '15-25', three: '4-9', ft: '8-8' })) });
