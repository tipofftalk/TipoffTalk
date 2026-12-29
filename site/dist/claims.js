/* Stat check: turns a plain sentence into something we can look up. Says so when it can't. */
const CLAIM_STATS = [
  { key: 'threePct', log: 'three', label: 'from three', name: 'three-point percentage', pct: true, words: /\b(3p%|3pt%|3 point percentage|three point percentage|from (three|3|deep|downtown))\b|3p%|3pt%/ },
  { key: 'ftPct', label: 'from the line', name: 'free throw percentage', pct: true, words: /\b(ft percentage|free throws? percentage|from the (free throw )?line)\b|ft%/ },
  { key: 'ts', log: 'ts', label: 'true shooting', pct: true, words: /\btrue shooting\b|\bts\b|ts%/ },
  { key: 'fgPct', log: 'fg', label: 'from the field', name: 'field goal percentage', pct: true, words: /\b(from the field|field goal percentage)\b|fg%/ },
  { key: 'ppg', log: 'pts', label: 'points', words: /\b(points?|pts|ppg|scor(es|ed|ing|er))\b/ },
  { key: 'rpg', log: 'reb', label: 'rebounds', words: /\b(rebounds?|rebs?|boards|rpg|rebounding)\b/ },
  { key: 'apg', log: 'ast', label: 'assists', words: /\b(assists?|asts?|dimes|apg)\b/ },
  { key: 'spg', log: 'stl', label: 'steals', words: /\b(steals?|spg)\b/ },
  { key: 'bpg', log: 'blk', label: 'blocks', words: /\b(blocks?|blks?|bpg)\b/ },
  { key: 'mpg', log: 'mins', label: 'minutes', words: /\b(minutes?|mins?|mpg)\b/ },
];
const CLAIM_NUMBERS = { once: '1 times', twice: '2 times', two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20 };
const claimText = s => String(s).normalize('NFD').replace(/[\u0300-\u036f.'’](?!\d)/g, '').replace(/[’']/g, '').toLowerCase().replace(/(\d+(?:\.\d+)?)\s*(?:percent\b|%)/g, '$1%').replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
function claimPlayer(text, players, nicknames = {}) {
  const has = n => new RegExp(`(^|[^a-z])${n}(s|[^a-z]|$)`).test(text), key = p => claimText(p.name), base = n => n.replace(/ (jr|sr|ii|iii|iv)$/, '');
  const full = players.filter(p => has(base(key(p)))).sort((a, b) => key(b).length - key(a).length)[0];
  if (full) return { player: full };
  const nick = Object.keys(nicknames).filter(has).sort((a, b) => b.length - a.length)[0], known = nick && players.find(p => key(p) === claimText(nicknames[nick]));
  if (known) return { player: known };
  const last = players.filter(p => { const w = base(key(p)).split(' ').slice(1).join(' '); return w.length > 2 && has(w); });
  if (last.length) return last.length === 1 ? { player: last[0] } : { several: last };
  const first = players.filter(p => { const w = key(p).split(' ')[0]; return w.length > 3 && has(w); });
  return first.length === 1 ? { player: first[0] } : { several: first.slice(0, 5) };
}
function readClaim(input, players, nicknames) {
  let t = claimText(input);
  if (!t) return { problem: 'Type a claim first.' };
  // Things we'd get wrong if we guessed.
  if (/\b(not|never|no(?! ?1\b)|none|aint|cant|isnt|wasnt|doesnt|didnt|hasnt|havent|wont|without)\b/.test(t)) return { problem: 'Flip it around. We can only check what someone does, like: averages 30 points.' };
  if (/\b(nearly|almost|about|around|roughly|close to|basically)\b/.test(t)) return { problem: 'Give us an exact number to check.' };
  if (/\b(last night|yesterday|tonight|today|this (week|month)|since|october|november|december|january|february|march|april)\b/.test(t)) return { problem: 'We can check the whole season or his last few games. Try: in his last 5 games.' };
  if (/\b(east|west|eastern|western|conference|division|rookies?|centers|guards|forwards|bigs)\b/.test(t)) return { problem: 'We can only rank against the whole league.' };
  const { player, several } = claimPlayer(t, players, nicknames);
  if (!player) return { problem: several?.length ? `Which one: ${several.map(p => p.name).join(', ')}? Use the full name.` : "We couldn't find a player with stats this season in that. Use a full name." };
  if (/\b(career|last (season|year)|all time|ever|playoffs?|per 36|20(1\d|2[0-5]))\b/.test(t)) return { problem: 'We can only check this regular season for now.' };
  // Protect "from three" and "3 point percentage" before turning number words into digits.
  const stat = CLAIM_STATS.find(s => s.words.test(t));
  if (!stat) return { problem: "We couldn't tell which stat you mean. Try points, rebounds, assists, steals, blocks, minutes or a shooting percentage." };
  t = t.replace(/\bfrom (three|3|deep|downtown)\b|(?<![\d.])(3|three) point (percentage|shooting)\b|(?<![\d.])3pt?%/g, ' ').replace(/\b[a-z]+\b/g, w => CLAIM_NUMBERS[w] ?? w);
  const c = { player, stat };
  const last = t.match(/\blast (\d+)(?: games?)?/);
  if (last) { c.last = Number(last[1]); t = t.replace(last[0], ' '); }
  if (/\baverag/.test(t)) t = t.replace(/\b(in|through|across) (his |her |their )?\d+ games?\b/, ' ');
  if (/\b(at home|home games)\b/.test(t)) c.where = 'home'; else if (/\b(on the road|road games|away)\b/.test(t)) c.where = 'road';
  if (/\b(leads?|leading|first|best|most|highest|number 1|no 1|#1)\b/.test(t) && !/lead(s|ing)? (the|his|their) team/.test(t) && /\b(league|nba|in the|all players|anyone)\b/.test(t) && !/\d+(\.\d+)?\+? (points|rebounds|assists)/.test(t)) return { ...c, type: 'rank', n: 1 };
  const top = t.match(/\btop (\d+)/) || t.match(/\b(\d+)(?:st|nd|rd|th) in\b/);
  if (top) return { ...c, type: 'rank', n: Number(top[1]), exact: !/top/.test(top[0]) };
  const oneGame = t.match(/\ban? (\d+)\+? (?:point|rebound|assist|steal|block) (?:game|night)\b/);
  if (oneGame) return { ...c, type: 'count', n: 1, line: Number(oneGame[1]), atLeast: true };
  const times = t.match(/\b(\d+) (?:different )?times?\b/), games = t.match(/\b(\d+) (?:straight )?games?\b/);
  if (/\bstraight|in a row|consecutive\b/.test(t)) return { problem: "We can't check streaks yet. Try a count, like: five 30 point games." };
  const nums = [...t.matchAll(/\d+(?:\.\d+)?/g)].map(m => ({ v: Number(m[0]), text: m[0], at: m.index }));
  const many = times || (games && nums.length > 1 ? games : null) || (() => { const m = t.match(/\b(\d+) (\d+)\+? point games?\b/); return m; })();
  if (many) {
    const line = nums.find(n => n.at !== many.index && !(many[0].startsWith(String(n.text) + ' ') && n.at === many.index));
    if (line) return { ...c, type: 'count', n: Number(many[1]), line: line.v, atLeast: /at least (\d+) (games|times)/.test(t) };
  }
  if (!nums.length) return { problem: 'We need a number to check. Try: averages 30 points.' };
  if (nums.length > 1) return { problem: 'One claim at a time. Try just one number.' };
  if (!stat.pct && !c.last && !c.where && !/\baverag|\b(a|per|each) (game|night)\b|\b[prasbm]pg\b/.test(t)) return { problem: `One game or a season average? Try: averages ${nums[0].text} ${stat.label}. Or: has a ${nums[0].text} point game.` };
  const over = /\b(at most|up to) \d/.test(t) ? '<=' : /\b(over|more than|above) \d/.test(t) ? '>' : /\bat least \d|\d\+/.test(t) ? '>=' : /\b(under|less than|fewer than|below) \d/.test(t) ? '<' : '=';
  return { ...c, type: 'average', n: nums[0].v, digits: (nums[0].text.split('.')[1] || '').length, over };
}
/* Claims that need game logs rather than season averages. */
const claimNeedsLog = c => c.type === 'count' || !!c.last || !!c.where;
function checkClaim(c, { rows, pool = [] } = {}) {
  const { stat, player } = c, f = v => (stat.pct ? v.toFixed(1) + '%' : v.toFixed(1));
  if (c.type === 'rank') {
    if (c.last || c.where) return { problem: 'We can only rank full-season averages.' };
    const list = pool.filter(p => Number.isFinite(p[stat.key])).sort((a, b) => b[stat.key] - a[stat.key]), mine = player[stat.key];
    if (!list.length) return { problem: 'Nobody has played enough to be ranked yet.' };
    const top = `${list[0].name} leads at ${f(list[0][stat.key])}.`;
    // Too few games or makes to be ranked. Moritz Wagner's 23 threes don't make him the league's best shooter.
    if (!list.includes(player)) { const m = minimumFor(player, stat.key); return { truth: false, short: true, value: String(Math.floor(m.has)), label: m.what, detail: `He needs ${m.need} by now to be ranked. ${top}`, rule: minimumLine(stat.key) }; }
    const place = 1 + list.filter(p => p[stat.key] > mine + 1e-9).length;
    return { truth: c.exact ? place === c.n : place <= c.n, value: '#' + place, label: `in ${stat.name || stat.label}`, detail: place === 1 ? `Leads the league at ${f(mine)}.` : `${f(mine)}. ${top}`, rule: minimumLine(stat.key) };
  }
  let games = rows;
  if (claimNeedsLog(c)) {
    if (!rows) return { problem: "The game log didn't load. Try again." };
    if (!stat.log) return { problem: `We can only check full-season numbers ${stat.label}.` };
    games = rows.filter(r => r.played && (c.where === 'home' ? r.home : c.where === 'road' ? r.away : true));
    if (c.last) { if (games.length < c.last) return { problem: `Only ${games.length} games to look at.` }; games = games.slice(0, c.last); }
    if (!games.length) return { problem: 'No games to look at.' };
  }
  const span = [c.last ? `last ${c.last} ${c.where ? (c.where === 'home' ? 'home games' : 'road games') : 'games played'}` : c.where ? (c.where === 'home' ? 'at home' : 'on the road') : 'this season'][0];
  if (c.type === 'count') {
    if (stat.pct) return { problem: 'We can only count games by points, rebounds, assists, steals, blocks or minutes.' };
    const hits = games.filter(r => r[stat.log] >= c.line).length;
    return { truth: c.atLeast ? hits >= c.n : hits === c.n, value: String(hits), label: `${hits === 1 ? 'game' : 'games'} with ${c.line}+ ${stat.label}`, detail: `Out of ${games.length} games, ${span}.` };
  }
  const v = claimNeedsLog(c) ? sumGames(games)[stat.log] : player[stat.key];
  if (!Number.isFinite(v)) return { problem: 'No number for that yet.' };
  const same = Number(v.toFixed(c.digits)) === c.n, truth = c.over === '=' ? same : c.over === '>' ? v > c.n : c.over === '>=' ? v >= c.n : c.over === '<=' ? v <= c.n : v < c.n;
  return { truth, more: !truth && c.over === '=' && v > c.n, value: f(v), label: `${stat.label}${stat.pct ? '' : ' a game'}`, detail: `${span[0].toUpperCase() + span.slice(1)}, ${claimNeedsLog(c) ? games.length : player.gp} games.` };
}
/* The one word on top of an answer. */
const claimWord = v => (v.truth ? 'True' : v.short ? 'Not yet' : v.more ? "It's more" : 'Nope');
