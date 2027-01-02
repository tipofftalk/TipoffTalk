/* Search: teams, players, pages and spots like "giannis contract", from what fans type. Best answer first. */

/* Extra names for each team, on top of its full name, city and nickname. The first list only counts when typed exactly. */
const TEAM_CODES = { BKN: 'bkn brk', CHA: 'cha cho', GS: 'gs gsw', LAC: 'lac la', LAL: 'lal la', NO: 'no nop', NY: 'ny nyk nyc', PHX: 'phx pho', SA: 'sa sas satx', UTAH: 'uta utah', WSH: 'wsh was dc' };
const TEAM_ALSO = {
  ATL: ['atl hawks'], BOS: ['celts', 'cs'], CHA: ['buzz city'], CLE: ['cavs', 'cavaliers', 'the land'], DAL: ['mavs'], DEN: ['nuggs'], GS: ['dubs', 'dub nation', 'golden state', 'warriors'], HOU: ['rox'],
  LAC: ['clips', 'la clippers', 'los angeles clippers'], LAL: ['lake show', 'la lakers'], MEM: ['grizz', 'grizzlies'], MIA: ['heat', 'miami heat', 'heat culture'], MIN: ['wolves', 'twolves', 't wolves', 'timberwolves', 'minny'], NO: ['pels', 'nola'], NY: ['nyk', 'new york', 'knickerbockers'],
  OKC: ['okc', 'okc thunder', 'oklahoma'], PHI: ['sixers', '76ers', 'philly', 'seventy sixers'], PHX: ['phoenix'], POR: ['blazers', 'trailblazers', 'trail blazers', 'rip city'], TOR: ['raps', 'we the north'], WSH: ['wiz', 'dc wizards'],
};
/* Nicknames fans really use, on top of SEARCH_NICKS in core.js. */
const PLAYER_NICKS = {
  'Giannis Antetokounmpo': 'greek freak, the greek freak', 'Victor Wembanyama': 'wemby, wemb, the alien', 'Anthony Edwards': 'ant, ant man, antman', 'LeBron James': 'king james, king, lbj, bron, bron bron, le bron', 'Stephen Curry': 'steph, chef curry, chef, wardell', 'Kevin Durant': 'kd, durantula, slim reaper',
  'Nikola Jokic': 'joker, joke', 'Damian Lillard': 'dame, dame time, dame dolla, logo lillard', 'Chris Paul': 'cp3, cp, point god', 'Paul George': 'pg, pg13, playoff p', 'Joel Embiid': 'the process', 'Kawhi Leonard': 'klaw, claw', 'James Harden': 'beard', 'Jimmy Butler III': 'jimmy buckets, jimmy butler', 'Kyrie Irving': 'uncle drew, ky', 'Anthony Davis': 'ad, brow',
  'Jayson Tatum': 'jt', 'Jaylen Brown': 'jb', 'Devin Booker': 'book, dbook', 'Jalen Williams': 'jdub, j dub', 'Chet Holmgren': 'chet', 'Trae Young': 'ice trae', 'Tyrese Haliburton': 'hali', 'Rudy Gobert': 'stifle tower', 'Pascal Siakam': 'spicy p', 'Jaren Jackson Jr.': 'jjj, triple j', 'Michael Porter Jr.': 'mpj', 'Kentavious Caldwell-Pope': 'kcp', 'OG Anunoby': 'og',
  'RJ Barrett': 'rj', 'Kristaps Porzingis': 'unicorn, zinger, kp', 'Fred VanVleet': 'fvv, steady freddy', 'Brandin Podziemski': 'podz', "D'Angelo Russell": 'dlo, d lo', "De'Aaron Fox": 'swipa', 'Domantas Sabonis': 'domas', 'Derrick Rose': 'drose, d rose', 'DeMarcus Cousins': 'boogie', 'Lou Williams': 'lou will, sweet lou',
  'Kobe Bryant': 'black mamba, mamba, bean, vino', 'Michael Jordan': 'mj, air jordan, his airness, mike jordan', "Shaquille O'Neal": 'shaq, shaq diesel, diesel, big aristotle', 'Allen Iverson': 'ai, answer', 'Tim Duncan': 'big fundamental, timmy', 'Kevin Garnett': 'kg, big ticket', 'Paul Pierce': 'truth', 'Vince Carter': 'vc, vinsanity, half man half amazing, air canada', 'Tracy McGrady': 'tmac, t mac',
  'Dwyane Wade': 'dwade, d wade, flash', 'Carmelo Anthony': 'melo', 'LaMelo Ball': 'melo', 'Dirk Nowitzki': 'dirty dirk', 'Hakeem Olajuwon': 'dream', 'Karl Malone': 'mailman', 'David Robinson': 'admiral', 'Charles Barkley': 'sir charles, chuck, round mound of rebound', 'Clyde Drexler': 'clyde the glide, glide', 'Dominique Wilkins': 'human highlight film, nique', 'Gary Payton': 'glove',
  'Shawn Kemp': 'reign man', 'Dennis Rodman': 'worm', 'Scottie Pippen': 'pip', 'Anfernee Hardaway': 'penny, penny hardaway', 'Magic Johnson': 'magic, earvin', 'Larry Bird': 'larry legend', 'Kareem Abdul-Jabbar': 'cap, lew alcindor', 'Julius Erving': 'dr j, doctor j', 'Wilt Chamberlain': 'wilt the stilt, big dipper', 'Oscar Robertson': 'big o',
  'Jerry West': 'mr clutch', 'Pete Maravich': 'pistol pete, pistol', 'George Gervin': 'iceman', 'Nate Archibald': 'tiny', 'Walt Frazier': 'clyde', 'Earl Monroe': 'earl the pearl, pearl', 'Isiah Thomas': 'zeke', 'Robert Parish': 'chief', 'Shawn Marion': 'matrix', "Amar'e Stoudemire": 'stat, amare', 'Gilbert Arenas': 'agent zero, hibachi', 'Joe Johnson': 'iso joe',
  'Russell Westbrook': 'russ, brodie, westbrick', 'Dwight Howard': 'superman', 'Andre Iguodala': 'iggy', 'Draymond Green': 'dray', 'Ben Wallace': 'big ben', 'Rasheed Wallace': 'sheed', 'Richard Hamilton': 'rip, rip hamilton', 'Chauncey Billups': 'mr big shot', 'Stephon Marbury': 'starbury', 'Jason Williams': 'white chocolate', 'Jason Kidd': 'j kidd, jkidd', 'Jason Terry': 'jet', 'Rafer Alston': 'skip to my lou', 'Chris Andersen': 'birdman', 'Glen Davis': 'big baby', 'Jeremy Lin': 'linsanity', 'Manu Ginobili': 'manu', 'Dikembe Mutombo': 'mt mutombo, mount mutombo', 'Glenn Robinson': 'big dog', 'Dan Majerle': 'thunder dan',
};
/* Pages, by the words fans use. A page only shows up while the site still has it. */
const FIND_PAGES = [
  ['trade', 'Trade machine', 'trade machine, trades, trade, trade checker, trade simulator, trade generator, make a trade, propose a trade'],
  ['injuries', "Who's out", 'injuries, injury report, injury, injured, hurt, whos hurt, who is hurt, whos out, who is out, out tonight, injury list'],
  ['freeagents', 'Free agents', 'free agents, free agency, fa, free agent, expiring contracts, summer ' + SEASON + ', contracts, salaries, highest paid players'],
  ['rookies', 'Rookie race', 'rookies, rookie race, rookie of the year, roy, rookie rankings, best rookies'],
  ['standings', 'Standings', 'standings, table, seeds, seeding, east standings, west standings, eastern conference, western conference, records'],
  ['scores', 'Scores', 'scores, score, scoreboard, games, games tonight, games today, tonight, today, last night, who won, whos playing, live, schedule, box scores, results'],
  ['playoffs', 'Playoffs', 'if the playoffs started today, playoffs, playoff picture, playoff bracket, bracket, play in, playin, playoff race'],
  ['awards', '65-game watch', 'awards, mvp, mvp race, 65 game rule, 65 games, 65 game watch, all nba, dpoy'],
  ['news', 'News', 'news, headlines, stories, latest news, rumors, rumours'],
  ['check', 'Stat check', 'stat check, fact check, check a stat, claim checker, is it true'],
  ['alltime', 'All-timers', 'all time, all timers, alltime, all time leaders, all time greats, greatest of all time, goat, legends, retired players, history'],
  ['savant', 'Savant', 'savant, stats, rankings, player rankings, player stats, leaders, leaderboard, percentiles, advanced stats, best players'],
  ['remember', 'Remember when', 'remember when, debate, settle a debate, memory, throwback, nostalgia, history, old games, that game when'],
  ['ever', 'Has anyone ever?', 'has anyone ever, stat line, who else has done, ever done, triple double with, 50 point triple double, 30 20 10, only player ever, first player'],
  ['rank', 'Make your list', 'make your list, top 10, top 5, top ten, ranking, rank players, my list, goat list'],
  ['rank/tiers', 'Tier list', 'tier list, tiers, tier maker, s tier'],
  ['rank/five', 'Starting five', 'starting five, starting 5, all time five, lineup, my five, dream team'],
  ['rank/sbc', 'Start, bench, cut', 'start bench cut, start bench, bench, cut'],
  ['blind', 'Blind résumé', 'blind resume, player a or player b, player a vs player b, who would you take, mystery stats'],
  ['rivals', 'Who owns who?', 'who owns who, rivalry, rivalries, head to head, h2h, record against, all time record, daddy, team vs team, matchup history'],
  ['vault', 'The Vault', 'vault, records, most points in a game, biggest games ever, 40 point games, 50 point games, 60 points, most rebounds, most assists, history'],
  ['onthisday', 'On this day', 'on this day, this day in history, today in nba history, birthday, throwback, tbt, flashback'],
  ['play/dropped', 'Who dropped it?', 'who dropped it, guess the player, guess the game, trivia, quiz'],
  ['levelup', 'Leveled up', 'level up, leveled up, risers, most improved, breakout, best of the month, player of the month, december, november, january, carousel'],
  ['pickgames', 'Pick his games', 'pick games, biggest games, best games, playoff games, playoffs stats, make a graphic, game graphic'],
  ['versus', 'Compare any two', 'compare, compare players, vs, versus, head to head, comparison, player comparison, same age'],
  ['deadline', 'Trade deadline', 'trade deadline, deadline, when is the trade deadline, who can be traded, trade exceptions, trade exception'],
  ['swaps', 'Who could we get for him?', 'who could we get, who can we get, swaps, whose money matches, salary match, salary matching, trade matches, trade finder'],
  ['moves', 'Latest trades', 'latest trades, recent trades, moves, transactions, signings, signed, trade news, trade tracker'],
  ['teams', 'All 30 teams', 'teams, all teams, team list, rosters, payrolls'],
  ['teams', 'Draft picks by team', 'draft picks, future picks, picks, draft, first round picks'],
  ['play/who', 'Who is that?', 'who is that, guess the player, mystery player, guessing game'],
  ['play/picks', 'Call it', 'call it, pick winners, pickem, predictions, my picks'],
  ['play/duel', 'Who has more?', 'who has more, higher or lower'],
  ['play', 'Play', 'play, game, trivia, quiz, mini games'],
  ['saved', 'Saved', 'saved, saved stories, bookmarks, favorites, favourites, my teams'],
];
/* "Most assists" opens the rankings on that stat. */
const FIND_RANKS = [['ppg', 'Points', /\b(points|scoring|scorers?|ppg|pts|buckets)\b/], ['rpg', 'Rebounds', /\b(rebounds?|rebounding|rebounders?|boards|rpg)\b/], ['apg', 'Assists', /\b(assists?|dimes|apg|passers?)\b/], ['stl36', 'Steals', /\b(steals?|spg)\b/], ['blk36', 'Blocks', /\b(blocks?|blocked shots|bpg)\b/], ['threePct', 'Three-point %', /\b(threes|(three|3) ?(point|pt)s?( shooters?| percentage)?|3s|shooters?)\b/], ['ts', 'True shooting', /\b(true shooting|ts|efficiency|efficient)\b/]];
/* A name plus one of these opens the right tab: [words, player tab, team tab]. */
const FIND_TOPICS = [
  [/\b(contracts?|salary|salaries|payroll|cap( (space|hit|sheet))?|luxury tax|tax|money|(get|gets|getting) paid|paid|makes?|earns?|free agents?|free agency|extension)\b/, ['career', 'Contract'], ['money', 'Money']],
  [/\b((future |draft |first round |1st round )?picks|draft( capital)?|first rounders?|firsts)\b/, null, ['picks', 'Draft picks']],
  [/\b(trade (value|machine|ideas?|rumou?rs)|trades?|traded|trading|swaps?)\b/, ['swaps', 'Who could we get for him?'], ['trade', 'Trade machine']],
  [/\b((injury( report| update| status)?|injuries|injured|hurt|out|playing|status)( tonight| today)?)\b/, ['', 'Player page'], ['', 'Injuries']],
  [/\b(game ?logs?|logs?|all games)\b/, ['logs', 'Game log'], ['season', 'Schedule']],
  [/\b((his )?last ?(\d+|five|ten|night|few|game)( games?)?|form|recent( games)?|lately|splits?|home and away)\b/, ['form', 'Last 5'], ['', 'Last five']],
  [/\b(shot ?charts?|shots|shooting( chart)?|zones?|shot map)\b/, ['shots', 'Shot chart'], ['season', 'Ranks']],
  [/\b(career( (stats|high|highs|best|arc))?|season by season|by year|by season|history|draft(ed)?)\b/, ['career', 'Career'], ['season', 'Season']],
  [/\b(schedule|next( game)?|games?|tonight|today|record|standings|streak|season|rank(s|ings?)?|stats?|averages?|numbers)\b/, ['', 'Stats'], ['season', 'Season']],
  [/\b(roster|line ?ups?|depth( chart)?|players|starters|starting (five|5|lineup)|rotation|squad)\b/, null, ['roster', 'Roster']],
  [/\b(news|scores?|highlights|posts|points|ppg|rebounds|assists|threes|age|height|team)\b/, ['', 'Player page'], ['', 'Now']],
];
const FILLER = /\b(the|a|an|is|are|was|does|do|did|will|how|much|many|what|whats|whos|who|when|where|which|show|me|my|of|for|in|on|with|to|has|have|got|his|their|this|that|year|season|nba|player|players|team|guy|he|they|good|better|best|most|top|per|game|leads?|leaders?|leading|league|highest|and|stats?|percentage|\d{4}( \d\d)?)\b/g;

const findText = q => plainName(String(q ?? '').replace(/['’]s\b/gi, '')).replace(/[^a-z0-9]+/g, ' ').trim();
const squash = s => s.replaceAll(' ', '');
/* How many letters apart two words are, counting two swapped letters as one. Gives up past `max`. */
function lettersApart(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let older = [], old = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i]; let low = i;
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(old[j] + 1, row[j - 1] + 1, old[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, older[j - 2] + 1);
      row[j] = v; if (v < low) low = v;
    }
    if (low > max) return max + 1;
    older = old; old = row;
  }
  return old[b.length];
}
const typoRoom = w => (w.length < 4 ? 0 : w.length < 7 ? 1 : 2);
const hardC = c => (c === 'c' || c === 'q' ? 'k' : c);
/* A typo keeps its first letter, or swaps the first two. That stops Penny from finding Lenny. */
const sameStart = (a, b) => hardC(a[0]) === hardC(b[0]) || (a[0] === b[1] && a[1] === b[0]);
const nearly = (w, x, any) => { const room = typoRoom(w); return room > 0 && (any || sameStart(w, x)) && (lettersApart(w, x, room) <= room || (w.length > 4 && x.length > w.length && lettersApart(w, x.slice(0, w.length), 1) <= 1)); };

/* One list of everyone: this season's players, all-timers, and anyone on a roster who hasn't played yet. */
let findCache = {};
function findIndex() {
  const now = SAV.currentData, past = ALL_TIME.players || [];
  if (findCache.now === now && findCache.past === past && findCache.league === LEAGUE) return findCache;
  const nicks = {}; for (const [k, name] of Object.entries(SEARCH_NICKS)) (nicks[plainName(name)] ||= []).push(findText(k));
  for (const [name, l] of Object.entries(PLAYER_NICKS)) (nicks[plainName(name)] ||= []).push(...l.split(', ').map(findText));
  const by = new Map(), names = new Set();
  const add = (id, name, more) => { const n = findText(name), pl = by.get(id) || { kind: 'player', id, name, n, joined: squash(n), parts: n.split(' '), nicks: nicks[plainName(name)] || [], fame: 0 }; by.set(id, Object.assign(pl, more)); names.add(playerKey(name)); return pl; };
  for (const p of past) { const e = add(p.id, p.name, { all: p }); e.fame = (p.ppg || 0) * Math.min(1, Math.sqrt((p.gp || 0) / 900)); }
  // Two hot games don't outrank a star.
  for (const p of now) { const e = add(p.id, p.name, { cur: p }); e.fame = Math.max(e.fame, (p.ppg || 0) * (p.gp >= 10 || leaguePlayer(p.name)?.salary >= 1e7 ? 1 : .3)); }
  for (const [code, t] of Object.entries(LEAGUE?.teams || {})) for (const p of t.players) if (!names.has(playerKey(p.name))) add('team-' + p.id, p.name, { bench: code });
  const team = teams.map(t => ({ kind: 'team', code: t[0], name: t[1], exact: [t[0].toLowerCase(), ...(TEAM_CODES[t[0]] || '').split(' ')].filter(Boolean), phrases: [...new Set([t[1], teamNick(t[0]), t[1].replace(new RegExp(` ${teamNick(t[0])}$`), ''), ...(TEAM_ALSO[t[0]] || [])].map(findText))], fame: t[0] === 'LAC' ? 49 : 50 }));
  const page = FIND_PAGES.map(([id, name, l]) => ({ kind: 'page', id, name, phrases: [findText(name), ...l.split(', ')], fame: 40 }));
  return (findCache = { now, past, league: LEAGUE, players: [...by.values()], teams: team, pages: page });
}

/* 0 is exactly what they typed, 1 is a whole word of it, 2 the start of it, 3 somewhere inside, 4 a typo, -1 no. */
function rankName(e, q, words, loose) {
  if (e.kind === 'player') {
    if (e.n === q || e.joined === squash(q) || e.nicks.includes(q)) return 0;
    if (!loose) {
      if (words.every(w => e.parts.includes(w))) return 1;
      if (words.every(w => e.parts.some(x => x.startsWith(w))) || (q.length > 3 && e.nicks.some(x => x.startsWith(q)))) return 2;
      return q.length > 3 && e.joined.includes(squash(q)) ? 3 : -1;
    }
    return words.every(w => e.parts.some(x => x.startsWith(w) || nearly(w, x, loose > 1))) || (q.length > 4 && e.nicks.some(x => x.length > 4 && nearly(q, x))) || (q.length > 6 && sameStart(q, e.n) && lettersApart(squash(q), e.joined, 2) <= 2) ? 4 : -1;
  }
  if (e.exact?.includes(q) || e.phrases.includes(q)) return 0;
  if (e.phrases.some(p => squash(p) === squash(q))) return 0;
  if (!loose) return q.length > 1 && e.phrases.some(p => p.startsWith(q)) ? (e.kind === 'team' ? 1.5 : 2) : q.length > 2 && e.phrases.some(p => { const parts = p.split(' '); return words.every(w => parts.some(x => x.startsWith(w))); }) ? 2 : -1;
  return e.phrases.some(p => nearly(q, p, loose > 1)) ? 4 : -1;
}
const pageExists = id => id === 'alltime' || Object.hasOwn(pages, id.split('/')[0]);
function findNamed(q, kinds = ['team', 'page', 'player']) {
  const ix = findIndex(), list = kinds.flatMap(k => ix[k + 's']).filter(e => e.kind !== 'page' || pageExists(e.id)), words = q.split(' ').filter(Boolean);
  if (!words.length) return [];
  // A last name says more than a first name: "jordan" is Michael before he is Jordan Poole.
  const weight = e => e.fame * (e.kind === 'player' && e.parts.at(-1).startsWith(words.at(-1)) ? 1.25 : 1);
  for (const loose of [0, 1, 2]) {
    const got = list.map(e => ({ e, r: rankName(e, q, words, loose), w: weight(e) })).filter(x => x.r >= 0);
    if (got.length) return got.sort((a, b) => a.r - b.r || b.w - a.w).map(x => ({ ...x.e, rank: x.r }));
  }
  return [];
}
/* Without the little words: "how much does giannis make" is really "giannis". */
const bare = q => q.replace(FILLER, ' ').replace(/ +/g, ' ').trim();
const findWho = (q, kinds) => { const raw = q.replace(/^the /, ''), a = findNamed(raw, kinds); if (a.length && a[0].rank < 4) return a; const b = bare(q), l = b && b !== raw ? findNamed(b, kinds) : []; return l.length ? l : a; };
/* Anyone with stats, for the compare page. */
const findPlayers = q => findWho(findText(q), ['player']).filter(e => !e.bench);

/* What a result opens and how it reads. */
const playerHref = e => (e.bench ? `#team/${e.bench}/roster` : `#${e.cur ? 'savant' : 'alltime'}/${e.id}`);
const playerPic = e => { const p = e.cur || e.all; return p ? (p.head ? tilePhoto(p.head, 200) : p.oldTeam ? '' : logo(p.team)) : ''; };
/* Search results as buttons. Each page gives its own name for the tap. */
const rankFound = (q, key) => findPlayers(q).slice(0, 7).map(p => `<button class="search-item" data-${key}="${esc(p.id)}">${playerPic(p) ? img(playerPic(p)) : ''}${esc(p.name)}<small>${esc(p.cur ? p.cur.team : p.all.span)}</small></button>`).join('') || '<div class="wait">Nobody by that name.</div>';
const asResult = e => (e.kind === 'team' ? { href: '#team/' + e.code, pic: logo(e.code), name: e.name, small: '' }
  : e.kind === 'page' ? { href: '#' + e.id, name: e.name, small: '' }
  : { href: playerHref(e), pic: playerPic(e), name: e.name, small: e.bench ? `${teamShort(e.bench)}, no games yet` : e.cur ? e.cur.team : e.all.span });
function topicResult(e, [, player, team]) {
  const base = asResult(e), to = e.kind === 'team' ? team : player; if (!to || e.bench) return base;
  const [tab, small] = to;
  if (e.kind === 'team') return { ...base, small, href: tab === 'trade' ? '#trade/' + e.code : `#team/${e.code}${tab ? '/' + tab : ''}` };
  if (!e.cur) return small === 'Career' ? { ...base, small, href: base.href + '/career' } : base; // the rest is for this season only
  if ((small === 'Contract' || tab === 'swaps') && !leaguePlayer(e.name)?.salary) return base;
  return { ...base, small, href: tab === 'swaps' ? '#swaps/' + e.id : tab === 'logs' ? '#savant/logs/' + e.id : `#savant/${e.id}${tab ? '/' + tab : ''}` };
}

/* "flagg vs kobe", "who is better flagg or kobe", "compare flagg and kobe at 20" */
function findVersus(q) {
  const lead = /^(compare|who( i)?s better|better) /, asked = lead.test(q), text = q.replace(lead, ''), end = text.match(/^(.+?) (?:(?:both )?(?:at|when)(?: they were)?(?: the)?(?: age)?|age) (\d\d)$/), body = end ? end[1] : text;
  const m = body.match(/^(.+?) (vs|v|versus|against)( (.+))?$/) || body.match(/^(.+?) (or|and|to|with|compared to)( (.+))$/);
  if (!m || (!asked && ['and', 'to', 'with'].includes(m[2]))) return null;
  const both = x => findWho(x, ['team', 'player']).filter(e => !e.bench), [l, r] = [both(m[1]), m[4] ? both(m[4]) : []], men = x => x.filter(e => e.kind === 'player');
  if (!l.length || (m[2] === 'or' && !asked && !r.length)) return null;
  if (l[0].kind === 'team' && (r[0]?.kind === 'team' || !men(l).length)) {
    const codes = [l[0].code, r[0]?.kind === 'team' ? r[0].code : ''].filter(Boolean), game = codes.length > 1 && state.today?.find(g => codes.every(c => sides(g).some(s => s.code === c)));
    return [...(game ? [{ href: '#game/' + game.id, pic: logo(codes[0]), pic2: logo(codes[1]), name: codes.map(teamShort).join(' vs '), small: 'Today' }] : []), ...(codes.length > 1 && codes[0] !== codes[1] ? [{ href: `#rivals/${codes.join('/')}`, pic: logo(codes[0]), pic2: logo(codes[1]), name: codes.map(teamShort).join(' vs '), small: 'All time' }] : []), ...codes.map(c => ({ href: `#team/${c}/season`, pic: logo(c), name: teamData(c)[1], small: 'Season' }))];
  }
  const [a, b] = [men(l), men(r)], age = end ? '/age/' + end[2] : '', pair = (x, y) => ({ href: `#versus/${x.id}-${y.id}${age}`, pic: playerPic(x), pic2: playerPic(y), name: `${x.name} vs ${y.name}`, small: '' });
  if (!a.length) return null;
  if (!b.length) return a.slice(0, 3).map(x => ({ href: '#versus/' + x.id, pic: playerPic(x), name: `${x.name} vs`, small: 'Pick someone' }));
  return [pair(a[0], b[0]), ...b.slice(1, 3).filter(y => y.rank <= 2).map(y => pair(a[0], y)), ...a.slice(1, 2).filter(x => x.rank <= 2).map(x => pair(x, b[0])), asResult(a[0]), asResult(b[0])];
}
/* "celtics raptors": two teams and nothing else. */
function findTwoTeams(q) {
  const w = q.split(' '), team = l => (bare(l.join(' ')) ? findNamed(l.join(' '), ['team']).find(e => e.rank <= 1.5) : null);
  if (w.length < 2 || w.length > 6 || findNamed(q)[0]?.rank < 4) return null;
  for (let i = 1; i < w.length; i++) if (team(w.slice(0, i)) && team(w.slice(i))) return findVersus(`${w.slice(0, i).join(' ')} vs ${w.slice(i).join(' ')}`);
  return null;
}
const LAST_NIGHT = /\b(last night|yesterday)\b/;
function findResults(typed) {
  const q = findText(typed); if (!q) return { list: [] };
  if (LAST_NIGHT.test(q) && !bare(q.replace(LAST_NIGHT, ' ').replace(/\b(points|scored?|scores|scorers?|scoring|won|win|games?|results?|went|off|dropped|box)\b/g, ' '))) return { list: [{ href: '#scores/' + gameDay(new Date(Date.now() - 864e5)), name: 'Last night', small: 'Scores' }] };
  const two = findVersus(q) || findTwoTeams(q); if (two?.length) return { list: two };
  const plain = findNamed(q.replace(/^(the|nba) (?=.)/, '')), out = [];
  if (!plain.length || plain[0].rank > 1.5) {
    const stat = FIND_RANKS.find(r => r[2].test(q));
    if (stat && !bare(q.replace(stat[2], ' '))) out.push({ href: '#savant', sort: stat[0], name: 'Rankings', small: stat[1] });
    if (!out.length) for (const t of FIND_TOPICS) {
      const m = q.match(t[0]); if (!m) continue;
      const rest = q.replace(m[0], ' ').replace(/ +/g, ' ').trim(), who = bare(rest) ? findWho(rest, t[1] ? ['team', 'player'] : ['team']) : [];
      if (!who.length || (who[0].rank === 4 && plain.length && plain[0].rank < 4)) continue;
      out.push(...who.slice(0, 3).map(e => topicResult(e, t)), asResult(who[0]));
      break;
    }
  }
  out.push(...(plain.length ? plain : out.length ? [] : findWho(q)).map(asResult));
  const seen = new Set(), list = out.filter(x => { const k = x.href + (x.sort || ''); return seen.has(k) ? false : seen.add(k); }).slice(0, 12);
  return list.length ? { list } : { list: closest(q), miss: true };
}
/* Nothing matched, so offer the three names spelled most like it. */
function closest(q) {
  const s = squash(bare(q) || q); if (s.length < 4) return [];
  const ix = findIndex(), max = Math.ceil(s.length / 4), far = e => Math.min(...(e.kind === 'player' ? [e.joined, ...e.parts.filter(x => x.length > 3)] : e.phrases.map(squash)).map(x => lettersApart(s, x, max)));
  return [...ix.teams, ...ix.players].map(e => [far(e), e]).filter(x => x[0] <= max).sort((a, b) => a[0] - b[0] || b[1].fame - a[1].fame).slice(0, 3).map(x => asResult(x[1]));
}

const findLine = (x, i) => `<a class="result" role="option" id="find-${i}" aria-selected="${!i}" tabindex="${i ? -1 : 0}" href="${esc(x.href)}"${x.sort ? ` data-find-sort="${esc(x.sort)}"` : ''}>${x.pic ? img(x.pic) : ''}${x.pic2 ? img(x.pic2) : ''}<b>${esc(x.name)}</b>${x.small ? `<small>${esc(x.small)}</small>` : ''}</a>`;
const FIND_START = ['versus', 'trade', 'injuries', 'standings', 'freeagents'];
const findStart = () => FIND_START.filter(pageExists).map(id => asResult(findIndex().pages.find(e => e.id === id)));
function searchResults(typed) {
  const blank = !findText(typed), { list, miss } = blank ? { list: findStart() } : findResults(typed), shown = list.length ? list : findStart(), box = $('#global-search');
  if (box) { box.setAttribute('aria-expanded', 'true'); blank ? box.removeAttribute('aria-activedescendant') : box.setAttribute('aria-activedescendant', 'find-0'); $('#find-say').textContent = blank ? '' : miss ? 'No match' : `${list.length} ${list.length === 1 ? 'result' : 'results'}`; }
  const late = !blank && !ALL_TIME.players ? `<p class="note">${ALL_TIME.failed ? "Retired players didn't load. Close this and try again." : 'Retired players are still loading.'}</p>` : '';
  return `${miss ? `<p class="find-miss">${list.length ? 'No match for that. Did you mean' : 'No match for that. Try a team, a player, or one of these.'}</p>` : ''}<div role="listbox" id="find-list" aria-label="Results">${shown.map(findLine).join('')}</div>${late}`;
}
function search() {
  dialog('Search', '<input id="global-search" class="find" type="search" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" role="combobox" aria-controls="find-list" aria-autocomplete="list" placeholder="Try flagg vs kobe" aria-label="Search players, teams and pages"><p class="sr" id="find-say" role="status"></p><div id="search-results"></div>');
  const again = () => { const box = $('#global-search'); if (box) $('#search-results').innerHTML = searchResults(box.value); };
  again(); $('#global-search').focus();
  if (!ALL_TIME.players) loadAllTime().then(again);
}
/* Arrow keys move through the results and Enter opens one. The first is already picked. */
document.addEventListener('keydown', e => {
  if (e.target.id !== 'global-search' || e.isComposing) return;
  const list = $$('#find-list .result'), at = list.findIndex(x => x.getAttribute('aria-selected') === 'true'), on = e.target.hasAttribute('aria-activedescendant');
  if (e.key === 'Enter') { e.preventDefault(); if (on) list[at]?.click(); return; }
  if (!list.length || !['ArrowDown', 'ArrowUp'].includes(e.key)) return;
  e.preventDefault();
  const from = on ? at : -1, to = e.key === 'ArrowDown' ? Math.min(from + 1, list.length - 1) : Math.max(from - 1, 0);
  list.forEach((x, i) => x.setAttribute('aria-selected', i === to));
  e.target.setAttribute('aria-activedescendant', 'find-' + to); list[to].scrollIntoView({ block: 'nearest' });
});
document.addEventListener('click', e => { const a = e.target.closest('[data-find-sort]'); if (!a) return; Object.assign(SAV, { sort: a.dataset.findSort, direction: 'desc', limit: 30 }); if (state.page === 'savant' && location.hash === '#savant') render(); }, true);
