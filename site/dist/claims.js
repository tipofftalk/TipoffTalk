/* Stat check: turns a plain sentence into something we can look up. Says so when it can't. */
const CLAIM_STATS = [
  { key: 'threePct', log: 'three', label: 'from three', name: 'three-point percentage', pct: true, words: /\b(3p%|3pt%|3 point percentage|three point percentage|from (three|3|deep|downtown)|(3|three) point (shooter|shooting))\b|3p%|3pt%/ },
  { key: 'tpg', log: 'thm', label: 'threes', total: 'threeM', big: 15, words: /\b(threes|3s|(three|3) pointers?|triples)\b/ },
  { key: 'ftPct', label: 'from the line', name: 'free throw percentage', pct: true, words: /\b(ft percentage|free throws? percentage|from the (free throw )?line)\b|ft%|free throws?\b.*%|%.*\bfree throws?\b/ },
  { key: 'ts', log: 'ts', label: 'true shooting', pct: true, words: /\btrue shooting\b|\bts\b|ts%/ },
  { key: 'fgPct', log: 'fg', label: 'from the field', name: 'field goal percentage', pct: true, words: /\b(from the field|field goal percentage)\b|fg%/ },
  { key: 'ppg', log: 'pts', label: 'points', total: 'pts', big: 100, words: /\b(points?|pts|ppg|scor(es|ed|ing|er))\b/ },
  { key: 'rpg', log: 'reb', label: 'rebounds', total: 'reb', big: 50, words: /\b(rebounds?|rebs?|boards|rpg|rebounding)\b/ },
  { key: 'apg', log: 'ast', label: 'assists', total: 'ast', big: 50, words: /\b(assists?|asts?|dimes|apg)\b/ },
  { key: 'spg', log: 'stl', label: 'steals', total: 'stl', big: 20, words: /\b(steals?|spg)\b/ },
  { key: 'bpg', log: 'blk', label: 'blocks', total: 'blk', big: 20, words: /\b(blocks?|blks?|bpg)\b/ },
  { key: 'topg', log: 'to', label: 'turnovers', total: 'to', big: 20, words: /\b(turnovers?|tos)\b/ },
  { key: 'mpg', log: 'mins', label: 'minutes', words: /\b(minutes?|mins?|mpg)\b/ },
];
const CLAIM_NUMBERS = { once: '1 times', twice: '2 times', two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60 };
/* Every short name we know, minus the two that mean something else in a sentence */
const { king, pg, ...CLAIM_NICKS } = { ...SEARCH_NICKS, ...IG_PLAYER_NICKNAMES };
const claimText = s => String(s).normalize('NFD').replace(/[\u0300-\u036f.'’](?!\d)/g, '').replace(/[’']/g, '').toLowerCase().replace(/(\d+(?:\.\d+)?)\s*(?:percent\b|%)/g, '$1%').replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
function claimPlayer(text, players, nicknames = {}) {
  const has = n => new RegExp(`(^|[^a-z])${n}(s|[^a-z]|$)`).test(text), key = p => claimText(p.name), base = n => n.replace(/ (jr|sr|ii|iii|iv)$/, '');
  const full = players.filter(p => has(base(key(p)))).sort((a, b) => key(b).length - key(a).length)[0];
  if (full) return { player: full };
  const nick = Object.keys(nicknames).filter(has).sort((a, b) => b.length - a.length)[0], known = nick && players.find(p => key(p) === claimText(nicknames[nick]));
  if (known) return { player: known };
  // "Michael Jordan" is not DeAndre Jordan: a last name only counts when it isn't someone else's full name.
  const firsts = new Set(players.map(p => key(p).split(' ')[0]).filter(w => w.length > 2)), stranger = (p, w) => { const before = text.match(new RegExp(`([a-z]+) ${w}(s|[^a-z]|$)`))?.[1]; return before && before !== key(p).split(' ')[0] && firsts.has(before); };
  const last = players.filter(p => { const w = base(key(p)).split(' ').slice(1).join(' '); return w.length > 2 && has(w) && !stranger(p, w); });
  // "Jordan" could be DeAndre Jordan or Jordan Poole, so ask
  if (last.length === 1) { const also = players.filter(p => key(p).split(' ')[0] === base(key(last[0])).split(' ').slice(1).join(' ')); if (also.length) return { several: [...last, ...also].slice(0, 5) }; }
  if (last.length) return last.length === 1 ? { player: last[0] } : { several: last };
  const others = players.some(p => { const w = base(key(p)).split(' ').slice(1).join(' '); return w.length > 2 && has(w); }), first = others ? [] : players.filter(p => { const w = key(p).split(' ')[0]; return w.length > 3 && has(w); });
  return first.length === 1 ? { player: first[0] } : { several: first.slice(0, 5) };
}
const ORDINALS = { second: '2nd', third: '3rd', fourth: '4th', fifth: '5th', sixth: '6th', seventh: '7th', eighth: '8th', ninth: '9th', tenth: '10th' };
const PER_GAME = /\baverag|\b(a|per|each) (game|night)\b|\b[prasbm]pg\b/;
const cannot = problem => ({ problem });
/* Questions we'd get wrong if we guessed, checked in order. */
const CLAIM_LIMITS = [
  [/\b(not|never|no(?! ?1\b)|none|aint|cant|isnt|wasnt|doesnt|didnt|dont|hasnt|havent|wont|without|hardly|barely)\b/, 'Flip it around. We can only check what someone does, like: averages 30 points.'],
  [/\b(nearly|almost|about|around|roughly|close to|basically)\b/, 'Give us an exact number to check.'],
  [/\b(only|youngest|oldest|fastest|history|record|first (ever|player|man|guy|person|to))\b/, "We can't check firsts, records or who's the only one. Try: leads the league in scoring."],
  [/\b(career|last (season|year)|all time|ever|playoffs?|finals|(19\d|20[01])\d|202[0-5])\b/, 'We can only check this regular season for now.'],
  [/\b(yesterday|tonight|today|this (week|month)|since|christmas|october|november|december|january|february|march|april)\b/, "We can check the whole season, his last few games, or last night. Try: in his last 5 games."],
  [/\b(quarters?|halves|half|overtime|ot|clutch|crunch time|against|vs|versus|when|per (36|48|100)|starter|starts|off the bench|in (wins|losses))\b/, "We can't split it that way yet. We can check the whole season, home, road, or his last few games."],
  [/\b(division|centers|guards|forwards|bigs|wings|sophomores?)\b/, 'We can only rank against the whole league, a conference, or the rookies.'],
  [/\b(miss|missed|misses|missing|attempts?|attempted|took|takes|shots)\b/, "We can't check misses or attempts, only what went in."],
  [/\b(fouls?|fouled|plus minus|usage|offensive rating|defensive rating|net rating|dunks?|charges|deflections)\b/, "We don't have that stat here."],
];
const OPINION = /\b(best|better|worst|worse|goat|goated|mvp|washed|overrated|underrated|trash|elite|him|greatest|carrying|robbed)\b/;
const STAT_LIST = 'Try points, rebounds, assists, steals, blocks, threes, turnovers, minutes or a shooting percentage.';
function readClaim(input, players, nicknames) {
  let t = claimText(input).replace(/[?!,;]/g, m => (m === ',' ? ' , ' : ' ')).replace(/\s+/g, ' ').trim();
  if (!t) return cannot('Type a claim first.');
  const statOf = text => CLAIM_STATS.find(s => s.words.test(text)), nobody = t.match(/^(?:nobody|no one|no player)(?: in the (?:league|nba))? .*\bmore\b.* than (.+)$/);
  if (nobody) { // "Nobody averages more points than Luka" is the same claim as "Luka leads the league in points"
    const { player } = claimPlayer(nobody[1], players, nicknames), stat = statOf(t);
    return player && stat && !/\d/.test(t.replace(stat.words, '')) && !CLAIM_LIMITS.slice(1).some(l => l[0].test(t)) ? { player, stat, type: 'rank', n: 1 } : cannot("We couldn't follow that one. Try: leads the league in scoring.");
  }
  t = t.replace(/\b(second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth)\b(?! (quarter|half|game))/g, w => ORDINALS[w]);
  const limit = CLAIM_LIMITS.find(l => l[0].test(t)); if (limit) return cannot(limit[1]);
  if (/ than /.test(t) && !/\b(more|less|fewer|better|worse|higher|lower) than \d/.test(t)) return readVersus(t, players, nicknames, statOf);
  const { player, several } = claimPlayer(t, players, nicknames);
  if (!player) {
    if (several?.length) return cannot(`Which one: ${several.map(p => p.name).join(', ')}? Use the full name.`);
    return cannot(teams.some(x => new RegExp(`\\b(${plainName(teamNick(x[0]))}|${plainName(teamShort(x[0]))})\\b`).test(t)) ? 'We only check players for now, not teams.' : "We couldn't find a player with stats this season in that. Use a full name.");
  }
  // "36/7/8" is always points, rebounds and assists. "Putting up 28 a night" is always points.
  const split = /\bshoot/.test(t) && t.match(/\b(\d+)\/(\d+)\/(\d+)\b/); // 50/40/90 shooting
  if (split) return /\b(last|home|road)\b/.test(t) ? cannot('We can only check that for the whole season.') : { player, type: 'line', least: true, parts: ['fgPct', 'threePct', 'ftPct'].map((k, i) => ({ n: Number(split[i + 1]), digits: 0, stat: CLAIM_STATS.find(s => s.key === k) })) };
  t = t.replace(/\b(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)\b/, '$1 points , $2 rebounds and $3 assists');
  const c = { player }, tens = t.match(/\b(triple|double) doubles?\b/);
  let stat = statOf(t);
  if (tens && !stat) return readTens(t, c, tens);
  if (!stat && /\b(putting up|puts up|dropp(ed|ing)|drops|drop) (\d+(\.\d+)?)\+?(?! ?%)( (points? )?(an?|per|each|last|in|on) |$)/.test(t)) { stat = statOf('points'); t = t.replace(/\b(drop\w*|put\w* up) (\d+(\.\d+)?\+?)/, '$1 $2 points'); }
  if (!stat) return cannot(OPINION.test(t) ? "That's an opinion, so there's nothing to look up. We can check a number, like: averages 30 points." : /%/.test(t) ? 'Which shots? Say from the field, from three or from the line.' : /\b\d+(\.\d+)? and \d+/.test(t) ? 'Say what each number is, like: 25 points and 7 assists.' : `We couldn't tell which stat you mean. ${STAT_LIST}`);
  if (tens) return cannot('One claim at a time. Try just the double doubles.');
  c.stat = stat;
  // Protect "from three" and "3 point percentage" before turning number words into digits.
  t = t.replace(/\bfrom (three|3|deep|downtown)\b|(?<![\d.])(3|three) point (percentage|shooting|shooter)\b|(?<![\d.])3pt?%/g, ' ').replace(/\b(3s|(three|3) pointers?|triples)\b/g, 'threes').replace(/\b[a-z]+\b/g, w => CLAIM_NUMBERS[w] ?? w);
  const last = t.match(/\blast (\d+)(?: (?:home |road )?games?)?/);
  if (/\blast night\b/.test(t)) { c.night = localDate(new Date(Date.parse(gameDay() + 'T12:00:00Z') - 864e5)); t = t.replace(/\blast night\b/, ' '); }
  else if (last) { c.last = Number(last[1]); t = t.replace(last[0], m => (/home/.test(m) ? ' home games ' : /road/.test(m) ? ' road games ' : ' ')); }
  else if (/\b(his|the) last game\b/.test(t)) { c.last = 1; t = t.replace(/\b(in )?(his|the) last game\b/, ' '); }
  if (/\baverag/.test(t)) t = t.replace(/\b(in|through|across) (his |her |their )?\d+ games?\b/, ' ');
  if (/\b(at home|home games)\b/.test(t)) c.where = 'home'; else if (/\b(on the road|road games|away)\b/.test(t)) c.where = 'road';
  if (/\brookies?\b/.test(t)) c.group = 'rookies'; else { const conf = t.match(/\b(east|west)(ern)?( conference)?\b/); if (conf) c.group = conf[1] === 'east' ? 'East' : 'West'; }
  if (/\btotal\b/.test(t)) c.total = true;
  const own = [player.team, teamNick(player.team), teamShort(player.team), teamData(player.team)?.[1] || ''].map(plainName).filter(Boolean).join('|');
  if (new RegExp(`\\blead(s|ing)? (the |his )?(team|${own})\\b`).test(t) && !/\d/.test(t)) return { ...c, group: 'team', type: 'rank', n: 1 };
  // Where he ranks
  const spot = t.match(/\btop (\d+)/) || t.match(/\b(\d+)(?:st|nd|rd|th) (?:in|on|leading|best|highest|most|among)\b/), whole = c.group || /\b(league|nba|in the|all players|anyone|everyone)\b/.test(t);
  if (spot) return { ...c, type: 'rank', n: Number(spot[1]), exact: !/top/.test(spot[0]) };
  if (/\b(in a game|single game|per game record)\b/.test(t) && /\b(most|highest)\b/.test(t)) return cannot("We can only rank season averages, not single games.");
  if (!/\bat most\b|lead(s|ing)? (the|his|their) team|on (the|his) team/.test(t) && !/\d+(\.\d+)?\+? (points|rebounds|assists)/.test(t) && (whole ? /\b(leads?|leading|first|best|most|highest|number 1|no 1|#1)\b/ : /\b(the (most|highest)|leading scorer)\b/).test(t)) return { ...c, type: 'rank', n: 1 };
  if (c.group) return cannot(`Try: leads ${c.group === 'rookies' ? 'all rookies' : `the ${c.group}`} in scoring.`);
  const high = /\b(season high|high of)\b/.test(t), nums = [...t.matchAll(/\d+(?:\.\d+)?/g)].map(m => ({ v: Number(m[0]), text: m[0], at: m.index })), unit = '(?:points?|rebounds?|boards|assists?|dimes|steals?|blocks?|threes|turnovers?)';
  if (high) return nums.length === 1 && !stat.pct ? { ...c, type: 'high', n: nums[0].v } : cannot("Try: season high is 50 points.");
  const run = t.match(/\b(\d+) (?:straight|consecutive)(?: games?)?\b/) || t.match(/\b(\d+) (?:games? )?in a row\b/);
  if (run || /\b(straight|in a row|consecutive)\b/.test(t)) { const line = run && nums.filter(n => n.at !== run.index); return line?.length === 1 && !stat.pct ? { ...c, type: 'streak', n: Number(run[1]), line: line[0].v } : cannot('Try: scored 30 points in 5 straight games.'); }
  if (/\b(every|each|all) (single )?games?\b/.test(t) && !/\baverag/.test(t)) return nums.length === 1 && !stat.pct ? { ...c, type: 'every', line: nums[0].v } : cannot('One claim at a time. Try just one number.');
  const oneGame = t.match(new RegExp(`\\ban? (\\d+)\\+? ${unit} (?:game|night)\\b`)) || t.match(new RegExp(`\\b(\\d+)\\+? ${unit} in (?:a|1) game\\b`));
  if (oneGame && nums.length === 1) return { ...c, type: 'count', n: 1, line: Number(oneGame[1]), atLeast: true };
  // One line of several averages: 36 points, 7 rebounds and 8 assists
  const parts = [...t.matchAll(new RegExp(`(\\d+(?:\\.\\d+)?) (${unit})`, 'g'))].map(m => ({ n: Number(m[1]), digits: (m[1].split('.')[1] || '').length, stat: statOf(m[2]) })).filter(p => p.stat);
  if (nums.length > 1 && parts.length === nums.length && new Set(parts.map(p => p.stat)).size === parts.length && (PER_GAME.test(t) || c.last || c.night)) return { ...c, type: 'line', parts };
  const times = t.match(/\b(\d+) (?:different )?times?\b/), games = t.match(/\b(\d+) (?:different )?games?\b/);
  const many = times || (games && nums.length > 1 ? games : null) || t.match(/\b(\d+) of (?:his|the)\b/) || t.match(new RegExp(`\\b(\\d+) (\\d+)\\+? ${unit} (?:games?|nights?)\\b`));
  if (many && nums.length === 2) {
    const line = nums.find(n => n.at !== many.index);
    if (line) return { ...c, type: 'count', n: Number(many[1]), line: line.v, atLeast: /at least (\d+) (games|times)/.test(t) };
  }
  if (!nums.length) return cannot('We need a number to check. Try: averages 30 points.');
  if (nums.length > 1) return cannot('One claim at a time. Try just one number.');
  const n = nums[0].v, over = /\b(at most|up to) \d/.test(t) ? '<=' : /\b(over|more than|above) \d/.test(t) ? '>' : /\bat least \d|\d\+|\d or more/.test(t) ? '>=' : /\b(under|less than|fewer than|below) \d/.test(t) ? '<' : '=', digits = (nums[0].text.split('.')[1] || '').length;
  // Nobody averages 900 points or scores them in a night, so that has to be a season total
  if (stat.total && !PER_GAME.test(t) && !c.last && !c.night && !c.where && (c.total || n > stat.big)) return { ...c, type: 'total', n, over };
  if (!stat.pct && !c.last && !c.night && !c.where && !PER_GAME.test(t)) return cannot(`One game or a season average? Try: averages ${nums[0].text} ${stat.label}. Or: has a ${nums[0].text} ${stat.label.replace(/s$/, '')} game.`);
  return { ...c, type: 'average', n, digits, over };
}
/* "Luka averages more points than Shai" */
function readVersus(t, players, nicknames, statOf) {
  const [left, right] = t.split(/ than (?=[^]*$)/);
  if (/^(anyone|anybody|everyone|everybody|any (other )?player)( else)?( in the (league|nba))?$/.test(right?.trim() || '') && /\b(more|better|higher)\b/.test(left) && !/\d|\b(last|home|road|away)\b/.test(left.replace(/\bfrom (3|three)\b/, ''))) {
    const { player } = claimPlayer(left, players, nicknames), stat = statOf(left); if (player && stat) return { player, stat, type: 'rank', n: 1 };
  }
  const one = claimPlayer(left, players, nicknames), two = claimPlayer(right || '', players, nicknames), stat = statOf(t), several = one.player ? two.several : one.several;
  if (!one.player || !two.player) return cannot(several?.length ? `Which one: ${several.map(p => p.name).join(', ')}? Use the full name.` : 'We can compare two players. Try: Luka averages more points than Shai.');
  if (!stat) return cannot(OPINION.test(t) ? "That's an opinion, so there's nothing to look up. Try one stat, like: averages more points than Shai." : `We couldn't tell which stat you mean. ${STAT_LIST}`);
  const less = /\b(less|fewer|worse|lower)\b/.test(left), way = less || /\b(more|better|higher)\b/.test(left), rest = left.replace(stat.words, ' ').replace(/\b(three|3) point\b/, ' ');
  if (!way || one.player === two.player || /\d|\b(last|home|road|away|total)\b/.test(rest) || /\d|\blast\b/.test(right)) return cannot('We can only compare season averages. Try: Luka averages more points than Shai.');
  return { player: one.player, other: two.player, stat, type: 'versus', less, perGame: stat.pct || PER_GAME.test(t) };
}
/* Double doubles and triple doubles */
function readTens(t, c, tens) {
  const need = tens[1] === 'triple' ? 3 : 2, n = t.replace(/\b[a-z]+\b/g, w => CLAIM_NUMBERS[w] ?? w).match(/\b(\d+)\b/g) || [];
  if (/\baverag/.test(t)) return need === 3 && !n.length ? { ...c, type: 'line', least: true, parts: ['points', 'rebounds', 'assists'].map(w => ({ n: 10, stat: CLAIM_STATS.find(s => s.label === w) })) } : cannot('Try: averages 25 points and 12 rebounds.');
  if (/\b(leads?|most|top|last|home|road|straight|in a row)\b/.test(t)) return cannot(`We can only count one player's ${tens[1]} doubles. Try: has 5 ${tens[1]} doubles.`);
  if (n.length > 1 || (!n.length && !/\ban? (triple|double) double\b/.test(t))) return cannot(`Give us one number. Try: has 5 ${tens[1]} doubles.`);
  return { ...c, type: 'tens', need, n: n.length ? Number(n[0]) : 1, atLeast: !n.length || /\bat least|\d\+/.test(t), word: `${tens[1]} double` };
}
/* Claims that need game logs rather than season averages. */
const claimNeedsLog = c => c.type !== 'rank' && (['count', 'tens', 'high', 'streak', 'every'].includes(c.type) || !!c.last || !!c.where || !!c.night);
/* What a ranking claim is ranked by, and who is in it. Threes and totals are ranked by the season total, which has no minimum. */
const claimKey = c => (c.stat.total && (c.total || c.stat.key === 'tpg') ? c.stat.total : c.stat.key);
function claimPool(c) {
  if (c.type !== 'rank') return [];
  const key = claimKey(c);
  return c.group === 'rookies' ? (LEAGUE ? rookieRows(key) : null) : leagueLeaders(key, { list: c.group === 'team' ? SAV.currentData.filter(p => p.team === c.player.team) : c.group ? SAV.currentData.filter(p => teamData(p.team)?.[2] === c.group) : SAV.currentData });
}
const tensIn = r => [r.pts, r.reb, r.ast, r.stl, r.blk].filter(v => v >= 10).length;
function checkClaim(c, { rows, pool = [] } = {}) {
  const { stat, player } = c, key = stat && claimKey(c), whole = c.type === 'rank' && key !== stat.key, f = v => (whole ? String(v) : stat.pct ? v.toFixed(1) + '%' : v.toFixed(1)), per = stat?.pct ? '' : ' a game';
  if (c.type === 'rank') {
    if (c.last || c.where || c.night) return cannot('We can only rank full-season averages.');
    if (!pool) return cannot("The rookie list didn't load. Try again.");
    const list = pool.filter(p => Number.isFinite(p[key])).sort((a, b) => b[key] - a[key]), mine = player[key], share = c.group === 'rookies' ? .5 : 1, name = c.group === 'team' ? teamShort(player.team) : c.group, among = c.group === 'rookies' ? 'all rookies' : c.group ? `the ${name}` : 'the league', rule = minimumLine(key, share);
    if (!list.length) return cannot('Nobody has played enough to be ranked yet.');
    const top = `${list[0].name} leads at ${f(list[0][key])}.`;
    if (!list.includes(player)) {
      const m = minimumFor(player, key, { share });
      if (!m || m.has >= m.need) return cannot(c.group === 'rookies' ? `${player.name} isn't on our rookie list this season.` : c.group ? `${player.name} doesn't play in the ${c.group}.` : `We don't have that number for ${player.name}.`);
      // Too few games or makes to be ranked. Moritz Wagner's 23 threes don't make him the league's best shooter.
      return { truth: false, short: true, value: String(Math.floor(m.has)), label: m.has === 1 ? m.what.replace(/s$/, '') : m.what, detail: `He needs ${m.need} by now to be ranked. ${top}`, rule };
    }
    const place = 1 + list.filter(p => p[key] > mine + 1e-9).length;
    return { truth: c.exact ? place === c.n : place <= c.n, value: '#' + place, label: `in ${whole ? (stat.key === 'tpg' ? 'threes made' : `total ${stat.label}`) : stat.name || stat.label}${c.group ? `, ${name}` : ''}`, detail: place === 1 ? `Leads ${among} at ${f(mine)}.` : `${f(mine)}. ${top}`, rule };
  }
  if (c.type === 'versus') {
    const [a, b] = [player, c.other].map(p => p[stat.key]), few = [player, c.other].find(p => (stat.key === 'threePct' ? p.threeA : stat.key === 'ftPct' ? p.fta : stat.key === 'fgPct' || stat.key === 'ts' ? p.fga : 99) < 25);
    if (!Number.isFinite(a) || !Number.isFinite(b)) return cannot('No number for that yet.');
    if (few) return cannot(`${few.name} hasn't taken enough shots to compare.`);
    // "Has more blocks" could mean a game or the whole season. When those disagree, ask.
    if (!c.perGame && stat.total && Math.sign(a - b) !== Math.sign(player[stat.total] - c.other[stat.total])) return cannot(`Per game or in total? Try: averages more ${stat.label} than ${c.other.name}.`);
    const even = f(a) === f(b); return { truth: !even && (c.less ? a < b : a > b), value: f(a), label: `${stat.label}${per}`, detail: even ? `${c.other.name} is even with him.` : `${c.other.name} is at ${f(b)}.` };
  }
  if (c.type === 'total') {
    const v = player[stat.total]; if (!Number.isFinite(v)) return cannot('No number for that yet.');
    return { ...claimSays(v, c), value: v.toLocaleString('en-US'), label: `${stat.label} this season`, detail: `In ${player.gp} games.` };
  }
  let games = rows;
  if (claimNeedsLog(c)) {
    if (!rows) return { problem: "The game log didn't load. Try again." };
    if (stat && !stat.log) return cannot(`We can only check full-season numbers ${stat.label}.`);
    games = rows.filter(r => r.played && (c.where === 'home' ? r.home : c.where === 'road' ? r.away : true));
    if (c.last) { if (games.length < c.last) return { problem: `Only ${games.length} games to look at.` }; games = games.slice(0, c.last); }
    if (c.night) { games = games.filter(r => r.date === c.night); if (!games.length) return cannot(`ESPN has no game for ${player.name} last night. Its game logs can run a few hours late.`); }
    if (!games.length) return cannot('No games to look at.');
  }
  const span = [c.night ? 'last night' : c.last === 1 ? 'his last game' : c.last ? `last ${c.last} ${c.where ? (c.where === 'home' ? 'home games' : 'road games') : 'games played'}` : c.where ? (c.where === 'home' ? 'at home' : 'on the road') : 'this season'][0];
  const out = `Out of ${games?.length} games, ${span}.`, line = stat && `${c.line}+ ${stat.label}`;
  if (c.type === 'tens') { const hits = games.filter(r => tensIn(r) >= c.need).length; return { truth: c.atLeast ? hits >= c.n : hits === c.n, more: hits > c.n, value: String(hits), label: `${c.word}${hits === 1 ? '' : 's'}`, detail: out }; }
  if (['count', 'high', 'streak', 'every'].includes(c.type) && stat.pct) return cannot('We can only count games by points, rebounds, assists, steals, blocks, threes, turnovers or minutes.');
  const hits = (games || []).filter(r => r[stat?.log] >= c.line).length;
  if (c.type === 'count') return { truth: c.atLeast ? hits >= c.n : hits === c.n, more: hits > c.n, value: String(hits), label: `${hits === 1 ? 'game' : 'games'} with ${line}`, detail: out };
  if (c.type === 'every') return { truth: hits === games.length, value: `${hits} of ${games.length}`, label: `games with ${line}`, detail: `${span[0].toUpperCase() + span.slice(1)}.` };
  if (c.type === 'high') { const best = games.reduce((a, b) => (b[stat.log] > a[stat.log] ? b : a)); return { truth: best[stat.log] === c.n, more: best[stat.log] > c.n, value: String(best[stat.log]), label: `${stat.label}, season high`, detail: `${shortDate(best.date + 'T12:00:00')} ${best.away ? 'at' : 'against'} ${teamShort(best.opponent)}.` }; }
  if (c.type === 'streak') { let run = 0, long = 0; for (const r of games) { run = r[stat.log] >= c.line ? run + 1 : 0; long = Math.max(long, run); } return { truth: long >= c.n, value: String(long), label: `${long === 1 ? 'game' : 'games'} in a row with ${line}`, detail: `His longest run, ${span}.` }; }
  const from = s => (!claimNeedsLog(c) ? player[s.key] : s.pct ? sumGames(games)[s.log] : games.reduce((n, r) => n + (r[s.log] || 0), 0) / games.length), where = `${span[0].toUpperCase() + span.slice(1)}${c.night || c.last ? '' : `, ${claimNeedsLog(c) ? games.length : player.gp} games`}.`, single = !!c.night || c.last === 1;
  if (c.type === 'line') {
    const got = c.parts.map(p => ({ ...p, v: from(p.stat) })); if (!got.every(p => Number.isFinite(p.v))) return cannot('No number for that yet.');
    const checks = got.map(p => claimSays(p.v, { n: p.n, digits: p.digits, over: c.least ? '>=' : '=' }));
    return { truth: checks.every(x => x.truth), more: checks.every(x => x.truth || x.more), value: got.map(p => (single ? String(p.v) : p.v.toFixed(1) + (p.stat.pct ? '%' : ''))).join(' / '), label: got.map(p => p.stat.label).join(', '), detail: where };
  }
  const v = from(stat);
  if (!Number.isFinite(v)) return cannot('No number for that yet.');
  return { ...claimSays(v, c), value: single && !stat.pct ? String(v) : f(v), label: `${stat.label}${single ? '' : per}`, detail: where };
}
/* Does his number match what was said? Rounded the way the claim was, so 30.4 is 30, and what we show as 6.5 is 7. */
function claimSays(v, { n, digits = 0, over }) {
  const truth = over === '=' ? [v, Number(v.toFixed(1))].some(x => Number(x.toFixed(digits)) === n) : over === '>' ? v > n : over === '>=' ? v >= n : over === '<=' ? v <= n : v < n;
  return { truth, more: !truth && over === '=' && v > n };
}
/* The one word on top of an answer. */
const claimWord = v => (v.truth ? 'True' : v.short ? 'Not yet' : v.more ? "It's more" : 'Nope');
