/* Remember when: type a memory the way you'd say it to a friend, and get the real games behind it.
   It reads names, teams, years, rounds and numbers out of the sentence, then checks them against ESPN. It never fills a gap with a guess:
   if a player wasn't there, or ESPN has no numbers, the page says so. Address: #remember/WORDS */
const REM = { asks: {}, runs: {}, boxes: {} };
const REM_TRY = ['When AD, Boogie and Jrue went crazy against Portland', 'Klay game 6', 'Kobe dropping 81', 'Kawhi and Lowry in the 2019 finals', 'When Luka dropped 73', 'Warriors vs Cavs 2016 finals'];
const REM_ROUNDS = ['', 'First round', 'Second round', 'Conference finals', 'NBA Finals'];
const REM_OLD_TEAMS = { sonics: 'OKC', supersonics: 'OKC', seattle: 'OKC', bobcats: 'CHA', bullets: 'WSH', 'new jersey': 'BKN', 'los angeles': 'LAL', wolves: 'MIN', blazers: 'POR' };
/* Words in a sentence that are also somebody's name or nickname. They only count as part of a full name. */
const REM_SKIP = new Set(`a about absolutely against ago all also amazing an and are around as at away back bad ball balled ballin balling battle be beast beat been before best better big black bench block blocked blocks bubble buckets buzzer by cap carried carry case caught chill choked clutch comeback cook cooked cooking cooks could crazy crossed day days dead defense destroyed did do double down dream drop dropped dropping dropped dude duo during early easy east eastern eliminated elimination ever every final finals first flash for free from fun game games gave get go goat god going gold good got great guy had has have he heat-check help her here him his hit hitting hold home hot house how i if in insane into is it its job joke just kill killed kind last led let like little lit live locked long lost love mad made make man mark may me min minutes moment more most my nba need never new next no not of off old on one or out over peak people piece play played playing playoff playoffs point points post price prime process put rebounds regular remember right rookie round run save say scored scoring season second seconds seed series shot should show sick single so some special squad stat stats steal steals still stuff sweep swept than that the their them then there these they third this three threes time tiny to together took top total triple truth two unreal up us versus vs was watch way we well went were west western what when where which while white who why wild will win with won would year years you young your`.split(' '));
const REM_FOE = new Set('against vs versus v over beat beating swept sweeping eliminated on past destroyed killed cooked torched guarded guarding locked knocked upset facing facing'.split(' ')), REM_MINE = new Set('when with while remember by'.split(' '));
const REM_STATS = [['pts', /^(points?|pts|piece|ball|burger|bomb)$/, 'points'], ['thm', /^(threes?|3s|3pt|triples)$/, 'threes'], ['reb', /^(rebounds?|rebs?|boards)$/, 'rebounds'], ['ast', /^(assists?|asts?|dimes)$/, 'assists'], ['stl', /^steals?$/, 'steals'], ['blk', /^blocks?$/, 'blocks']];

/* What the sentence says, without checking any of it yet. */
function remRead(text, ix = findIndex()) {
  const raw = String(text || ''), short = raw.match(/['’‘](\d\d)\b/); let t = ` ${findText(raw.replace(/['’‘]\d\d\b/, ' '))} `;
  const out = { year: 0, game: 0, round: 0, post: false, num: 0, stat: 'pts', lost: /\b(choked?|lost|blew|collapsed?|upset|eliminated by)\b/.test(t), all: false, blown: / 3 (to )?1 /.test(t) && / (lead|up|down|comeback|blew|blown|choked?) /.test(t), who: [], teams: [] };
  t = t.replace(/ ((?:19|20)\d\d) (\d\d) /, (m, a, b) => { if ((Number(a) + 1) % 100 !== Number(b)) return m; out.year = Number(a) + 1; return ' '; });
  t = t.replace(/ ((?:19[4-9]|20[0-4])\d)s? /, (m, y) => { out.year ||= Number(y); return ' '; }); if (short && !out.year) out.year = Number(short[1]) + (Number(short[1]) > 45 ? 1900 : 2000);
  if (/ bubble /.test(t) && !out.year) out.year = 2020;
  t = t.replace(/ (?:game|gm|g) ?([1-7]) /, (m, n) => { out.game = Number(n); return ' '; }).replace(/ \d+(?: \d+)? (seconds?|minutes?|mins?|secs?|games?|straight|years?|seed) /g, ' ');
  out.round = / (wcf|ecf|(west\w*|east\w*|conference|conf)( conference| conf)? finals?) /.test(t) ? 3 : / (first|1st) round | round (1|one) /.test(t) ? 1 : / (second|2nd) round | round (2|two) | semi ?s?(finals?)? /.test(t) ? 2 : / finals? /.test(t) ? 4 : 0;
  out.post = !!(out.round || out.game || out.blown) || / (play ?offs?|post ?season|series|sweep|swept|eliminat\w+) /.test(t); out.all = / triple doubles? /.test(t);
  const words = t.trim().split(' ').filter(Boolean);
  words.forEach((w, i) => { const m = w.match(/^(\d{1,3})(pts|ball|piece)?$/); if (!m || out.num) return; const s = REM_STATS.find(x => x[1].test(words[i + 1] || '')); if (s || Number(m[1]) >= 20) { out.num = Number(m[1]); out.stat = s ? s[0] : 'pts'; } });
  let foe = false;
  for (let i = 0; i < words.length;) {
    if (REM_MINE.has(words[i])) foe = false;
    let used = 0;
    for (let n = Math.min(4, words.length - i); n && !used; n--) {
      const part = words.slice(i, i + n), gram = part.join(' '), plain = n === 1 && (REM_SKIP.has(gram) || /^\d+$/.test(gram)), before = words[i - 1];
      if (plain) continue;
      const team = gram === 'magic' && !REM_FOE.has(before) && before !== 'the' ? null : REM_OLD_TEAMS[gram] || ix.teams.find(x => x.phrases.includes(gram) || (n === 1 && gram.length > 2 && x.exact.includes(gram)))?.code;
      if (team) { if (!out.teams.some(x => x.code === team)) out.teams.push({ code: team, foe }); used = n; break; }
      if (n > 1 && part.some(w => REM_FOE.has(w) || /^(and|the|in|when)$/.test(w))) { if (!ix.players.some(p => p.nicks.includes(gram))) continue; }
      const hit = ix.players.filter(p => !p.bench && (p.n === gram || p.nicks.includes(gram) || part.every(w => p.parts.includes(w)) || (n === 2 && part[1] === p.parts.at(-1) && part[0].length > 1 && p.parts[0].startsWith(part[0])))).map(p => ({ p, w: (p.n === gram || p.nicks.includes(gram) ? 100 : p.parts.at(-1) === part.at(-1) ? p.fame * 1.25 : p.fame) + p.fame }));
      // "Ty Lue" isn't Ty Jerome: a first name followed by a last name we don't have is somebody else.
      const next = words[i + n], known = w => ix.players.some(p => p.parts.includes(w) || p.nicks.includes(w)) || ix.teams.some(x => x.phrases.some(p => p.split(' ').includes(w)));
      if (n === 1 && gram.length < 4 && hit.length && !hit.some(h => h.p.parts.at(-1) === gram || h.p.nicks.includes(gram)) && next && !REM_SKIP.has(next) && !REM_FOE.has(next) && !/\d/.test(next) && /^[a-z]{3,}$/.test(next) && !/(ing|ed)$/.test(next) && !known(next)) { used = 2; break; }
      if (hit.length) { out.who.push({ from: hit.sort((a, b) => b.w - a.w).slice(0, 6), foe }); used = n; }
    }
    if (!used && words[i].length > 4 && !REM_SKIP.has(words[i])) {
      const near = ix.players.filter(p => !p.bench && p.fame >= 12 && p.parts.at(-1).length > 4 && nearly(words[i], p.parts.at(-1))).sort((a, b) => b.fame - a.fame), team = ix.teams.find(x => x.phrases.some(p => p.length > 5 && nearly(words[i], p)));
      if (team) out.teams.push({ code: team.code, foe }); else if (near.length) out.who.push({ from: near.slice(0, 3).map(p => ({ p, w: p.fame })), foe });
    }
    if (REM_FOE.has(words[i])) foe = true;
    i += used || 1;
  }
  // "Curry and Klay" is Steph, but "Curry and Luka" could be Seth: a name leans toward somebody else's teammate.
  const home = p => p.all?.team || p.cur?.team, sure = out.who.map(x => home(x.from[0].p));
  out.who = out.who.map((x, i) => ({ foe: x.foe, p: [...x.from].sort((a, b) => b.w + (sure.some((c, j) => j !== i && c === home(b.p)) ? 6 : 0) - a.w - (sure.some((c, j) => j !== i && c === home(a.p)) ? 6 : 0))[0].p })).filter((x, i, l) => l.findIndex(y => y.p.id === x.p.id) === i);
  if (out.who.length && out.who.every(x => x.foe) && !out.teams.some(x => !x.foe)) out.who.forEach(x => { x.foe = false; });
  return out;
}

/* One team's playoff games in one year, split into series. ESPN files some old years a season early, so the dates decide. */
async function remRun(team, year) {
  return (REM.runs[`${team}-${year}`] ||= (async () => {
    const get = y => fetchJSON(`${api}/teams/${teamData(team)[3]}/schedule?season=${y}&seasontype=3`, d => Array.isArray(d.events)).then(d => d.events.filter(e => remDay(e.date).startsWith(year)), () => null);
    let ev = await get(year); if (ev && !ev.length) ev = (await get(year - 1)) || []; if (!ev) { delete REM.runs[`${team}-${year}`]; throw new Error('Feed unavailable'); }
    const list = [];
    for (const e of ev.sort((a, b) => a.date.localeCompare(b.date))) {
      const c = e.competitions[0], note = c.notes?.[0]?.headline || '', us = c.competitors.find(x => teamById(x.team?.id)?.[0] === team), them = c.competitors.find(x => x !== us), foe = teamById(them?.team?.id)?.[0];
      if (!us || !foe || /play-in/i.test(note) || c.status?.type?.completed === false) continue;
      let s = list.find(x => x.foe === foe); if (!s) list.push(s = { team, foe, year, round: list.length + 1, w: 0, l: 0, games: [] });
      const g = { id: e.id, date: remDay(e.date), us: pointsOf(us), them: pointsOf(them), home: us.homeAway === 'home' }; g.won = us.winner ?? g.us > g.them;
      if (s.games.some(x => x.us === g.us && x.them === g.them && x.home === g.home)) continue; // ESPN lists a few old games twice
      s[g.won ? 'w' : 'l']++; g.n = s.games.push(g);
      const named = /\bfinals\b/i.test(note) && !/conference|semi|east|west/i.test(note) ? 4 : /semi/i.test(note) ? 2 : /1st|first/i.test(note) ? 1 : /conference finals/i.test(note) ? 3 : 0; if (named) s.round = named;
    }
    return list;
  })());
}
/* ESPN's old team codes, as the teams they are now. */
const REM_NOW = { NJ: 'BKN', NJN: 'BKN', SEA: 'OKC', VAN: 'MEM', CHH: 'CHA', NOK: 'NO', NOH: 'NO' };
const remDay = d => new Date(new Date(d) - 5 * 36e5).toISOString().slice(0, 10); // US date, not London's

/* Some of ESPN's old box scores are all zeros. Its play by play still has every shot, so count them from there. */
function remPlays(plays) {
  const all = {}, at = p => { const id = p?.athlete?.id; return id ? (all[id] ||= { pts: 0, fgm: 0, fga: 0, thm: 0, tha: 0, ftm: 0, fta: 0, reb: 0, ast: 0, stl: 0, blk: 0 }) : {}; };
  for (const p of plays || []) {
    const [a, b] = p.participants || [], text = p.text || '', type = p.type?.text || '', s = at(a), in3 = p.scoringPlay ? p.scoreValue === 3 : p.pointsAttempted === 3 || /three point/i.test(text);
    if (/free throw/i.test(type + text)) { s.fta++; if (p.scoringPlay) { s.ftm++; s.pts++; } }
    else if (p.shootingPlay) { s.fga++; if (in3) s.tha++; if (p.scoringPlay) { s.fgm++; s.pts += p.scoreValue; if (in3) s.thm++; if (/assists\)/.test(text)) at(b).ast++; } else if (/ blocks /.test(text)) at(b).blk++; }
    else if (/rebound/i.test(type) && !/team/i.test(text)) s.reb++;
    else if (/steals\)/.test(text)) at(b).stl++;
  }
  return all;
}
/* Every player's line from one game, by team. Each team's points have to add up to the final score, or we don't use it. */
function remBox(d) {
  const sides = (d.header?.competitions?.[0]?.competitors || []).map(c => ({ id: String(c.team?.id), pts: pointsOf(c) })), two = s => String(s || '').split('-').map(Number);
  const teamsOf = read => (d.boxscore?.players || []).map(t => ({ id: String(t.team.id), rows: t.statistics[0].athletes.map(a => ({ id: String(a.athlete.id), name: a.athlete.displayName, ...read(a, t.statistics[0].names) })).filter(r => r.played) }));
  const right = l => l.length === 2 && l.every(t => t.rows.reduce((n, r) => n + r.pts, 0) === sides.find(s => s.id === t.id)?.pts);
  const box = teamsOf((a, names) => { const v = k => a.stats?.[names.indexOf(k)], [fgm, fga] = two(v('FG')), [thm, tha] = two(v('3PT')), [ftm, fta] = two(v('FT')); return { played: !!a.stats?.length && Number(v('MIN')) > 0, mins: Number(v('MIN')) || 0, pts: Number(v('PTS')), reb: Number(v('REB')), ast: Number(v('AST')), stl: Number(v('STL')), blk: Number(v('BLK')), fgm, fga, thm, tha, ftm, fta }; });
  if (right(box)) return { teams: box };
  const count = remPlays(d.plays), again = teamsOf(a => (count[a.athlete.id] ? { played: true, mins: 0, ...count[a.athlete.id] } : { played: false }));
  return right(again) ? { teams: again, counted: true } : null;
}
const remGame = id => (REM.boxes[id] ||= fetchJSON(`${api}/summary?event=${id}`).then(remBox, () => { delete REM.boxes[id]; throw new Error('Feed unavailable'); }));
const remLook = (code, year) => { const l = eraLook(code, year); return l.nick || teamShort(code); };
const remAnd = l => (l.length < 3 ? l.join(' and ') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`);

/* A series with everybody's averages. */
async function remSeries(s, who, want) {
  const boxes = await Promise.all(s.games.map(g => remGame(g.id))), have = boxes.filter(Boolean), tid = code => String(teamData(code)[3]);
  const avg = code => { const by = {}; for (const b of have) for (const r of b.teams.find(t => t.id === tid(code))?.rows || []) (by[r.id] ||= { id: r.id, name: r.name, rows: [] }).rows.push(r); return Object.values(by).map(x => ({ id: x.id, name: x.name, code, year: s.year, s: sumGames(x.rows) })).sort((a, b) => b.s.pts * b.s.n - a.s.pts * a.s.n); };
  const us = avg(s.team), them = avg(s.foe), out = [], men = who.map(p => us.find(x => x.id === p.id) || (out.push(p), null)).filter(Boolean);
  // Name two or more teammates and forget a bigger scorer than one of them, and he goes in too.
  const forgot = men.length > 1 && men.length < 4 ? us.filter(x => !men.includes(x) && x.s.pts >= 12 && x.s.n * 2 > have.length && men.some(m => m.s.pts < x.s.pts)).slice(0, 4 - men.length) : [];
  men.push(...forgot);
  const foes = (want || []).map(p => them.find(x => x.id === p.id)).filter(Boolean);
  const counted = have.some(b => b.counted), shown = { men: men.length ? men.sort((a, b) => b.s.pts - a.s.pts) : us.slice(0, 3), rest: us.filter(x => !men.includes(x)).slice(0, 3), foes: foes.length ? foes : them.slice(0, 2) };
  return { kind: 'series', ...s, ...shown, asked: men.length, forgot, out: have.length ? out : [], have: have.length, counted };
}
const remWon = s => s.w > s.l, remSaid = s => (remDone(s) ? `${remWon(s) ? 'won' : 'lost'} ${Math.max(s.w, s.l)}-${Math.min(s.w, s.l)}` : 'some games missing');
/* First rounds were best of five until 2003. Without the right number of wins, a game is missing or the series isn't over. */
const remDone = r => Math.max(r.w, r.l) === (r.year < 2003 && r.round === 1 ? 3 : 4) && r.w !== r.l;
function remTitle(r) {
  const a = remLook(r.team, r.year), b = remLook(r.foe, r.year), won = remWon(r), hi = Math.max(r.w, r.l), lo = Math.min(r.w, r.l), done = remDone(r);
  return !done ? `${a} vs ${b}` : `${won ? a : b} ${lo ? 'beat' : 'swept'} the ${won ? b : a} ${hi}-${lo}`;
}

async function remMen(list) { await Promise.all(list.map(p => loadCareer(p.id))); for (let i = 0; i < 60 && list.some(p => PLAYER.career[p.id]?.loading); i++) await new Promise(r => setTimeout(r, 200)); }
const remYears = p => (PLAYER.career[p.id]?.seasons || []).flatMap(s => (s.teams?.length ? s.teams.map(t => t[0]) : [s.team]).filter(c => TEAM_COLORS[c]).map(team => ({ team, year: s.year })));
const remPage = (words, label) => ({ q: words, label });

/* A moment with a name: one game, his line from it, and why people remember it. */
async function remMoment(m) {
  const say = `${m.title}. ${m.line}`, year = seasonOfDay(Number(m.date.replaceAll('-', ''))); if (!m.game) return { kind: 'lost', why: `${say} That was ${gamesDay(m.date, true)}, and ESPN doesn't have the game.` };
  const row = m.player && (await remGame(m.game))?.teams.flatMap(t => t.rows).find(r => r.id === m.player), e = findIndex().players.find(p => p.id === m.player && !p.bench), p = e?.cur || e?.all || { id: m.player, name: m.who, nba: REM_NBA[m.player], team: m.team };
  if (!row) return { kind: 'lost', why: `${say} ${teamShort(m.won ? m.team : m.foe)} won ${m.score} on ${gamesDay(m.date, true)}. ESPN has no player numbers for it.` };
  const game = { ...row, id: m.game, date: m.date, team: m.team, opponent: m.foe, home: m.home, away: !m.home, result: m.won ? 'W' : 'L', score: m.score, year, post: m.post, n: m.n };
  return { kind: 'game', moment: m, p: { name: m.who, cur: p }, stat: 'pts', game, more: [], notes: [], others: m.post ? [remPage(`${m.who} vs ${teamShort(m.foe)} ${year} playoffs`, 'See the whole series')] : [] };
}
async function remFind(text) {
  const named = momentFor(text); if (named) return remMoment(named);
  const ask = remRead(text), notes = [], mine = ask.who.filter(x => !x.foe).map(x => x.p), rivals = ask.who.filter(x => x.foe).map(x => x.p);
  let own = ask.teams.filter(x => !x.foe).map(x => x.code), foes = ask.teams.filter(x => x.foe).map(x => x.code);
  if (!mine.length && !own.length && foes.length) own = [foes.shift()];
  if (!mine.length && own.length > 1) foes = [...foes, ...own.splice(1)];
  if (!mine.length && !own.length && !(ask.round === 4 && ask.year)) return { kind: 'lost', why: ask.year || ask.num ? 'Add a player or a team.' : "I didn't catch a player or a team in that." };
  await remMen([...mine, ...rivals]);
  const early = p => { const x = ALL_TIME.raw?.players.find(x => x.id === p.id); return !!x && (!!x.page || x.last < 1997); }; // ESPN's games don't go back that far
  if ([...mine, ...rivals].some(p => PLAYER.career[p.id]?.error && !early(p))) { for (const p of [...mine, ...rivals]) if (PLAYER.career[p.id]?.error) delete PLAYER.career[p.id]; throw new Error('Feed unavailable'); }
  const old = mine.filter(p => early(p) || !remYears(p).length), men = mine.filter(p => !old.includes(p));
  if (old.length) notes.push(`ESPN has no game by game numbers for ${remAnd(old.map(p => p.name))}.`);
  if (mine.length && !men.length && !own.length) return { kind: 'lost', why: notes[0] };
  // A team he played for is his team, whatever order you said it in. Unless the others never did: Harden and CP3 "Warriors" means against them.
  const his = new Set(men.flatMap(p => remYears(p).map(y => y.team))); if (men.length) { const count = men.flatMap(p => [...new Set(remYears(p).map(y => `${y.team}-${y.year}`))]).reduce((n, k) => ((n[k] = (n[k] || 0) + 1), n), {}), together = c => Math.max(0, ...Object.keys(count).filter(k => !c || k.startsWith(c + '-')).map(k => count[k])), theirs = c => his.has(c) && together(c) === together(); foes.push(...own.filter(c => !theirs(c))); own = own.filter(theirs); }

  const single = men.length === 1 && !rivals.length && (ask.num || ask.game || ask.all || !(ask.round || foes.length || own.length && ask.post));
  if (single) return remBiggest(men[0], ask, foes, notes, text);

  // Which team, which years
  let spots = [], foeIn = new Map();
  if (men.length) {
    const by = new Map(); for (const p of men) for (const y of remYears(p)) { const k = `${y.team}-${y.year}`; if (!by.has(k)) by.set(k, { ...y, who: new Set() }); by.get(k).who.add(p.id); }
    let l = [...by.values()]; if (own.length) l = l.filter(x => own.includes(x.team));
    const most = Math.max(0, ...l.map(x => x.who.size)); if (most < 2 && men.length > 1 && !own.length) return men.length === 2 && !rivals.length ? remSides(men, ask, foes, notes) : { kind: 'lost', why: `${remAnd(men.map(p => p.name))} were never on the same team.` };
    spots = l.filter(x => x.who.size === most);
  } else if (own.length) spots = (ask.year ? [ask.year] : Array.from({ length: SEASON - 1993 }, (_, i) => SEASON - i)).map(year => ({ team: own[0], year, who: new Set() }));
  else { const year = ask.year, won = (await Promise.all(teams.map(t => remRun(t[0], year)))).flat().find(x => x.round === 4 && remWon(x)); if (!won) return { kind: 'lost', why: `I couldn't find the ${year} Finals.` }; spots = [{ team: won.team, year, who: new Set() }]; }
  if (rivals.length) { spots = spots.filter(s => { const t = remYears(rivals[0]).filter(y => y.year === s.year && y.team !== s.team).map(y => y.team); foeIn.set(`${s.team}-${s.year}`, t); return t.length; }); }
  if (ask.year && men.length) { const near = spots.filter(s => s.year === ask.year); if (near.length) spots = near; else if (spots.length) notes.push(men.length > 1 ? `They weren't together in ${ask.year}.` : `That wasn't ${ask.year}.`); }
  const runs = await Promise.all(spots.slice(0, 34).map(s => remRun(s.team, s.year))), all = runs.flatMap((l, i) => l.map(x => ({ ...x, who: spots[i].who })));
  const against = s => (rivals.length ? foeIn.get(`${s.team}-${s.year}`)?.includes(s.foe) : !foes.length || foes.includes(s.foe));
  let fit = all.filter(against);
  if (!fit.length && !ask.post && men.length === 1 && !rivals.length) return remBiggest(men[0], ask, foes, notes, text);
  if (!fit.length && all.length && (men.length > 1 || ask.year) && foes.length) { fit = all; notes.push(`They didn't play the ${remAnd(foes.map(teamShort))} in the playoffs. Here's who they did play.`); }
  if (!fit.length) return men.length > 1 && spots.length ? remTogether(men, spots, notes) : { kind: 'lost', why: notes[0] || (rivals.length ? `I can't find a playoff series between ${men[0] ? men[0].name : teamShort(own[0])} and ${rivals[0].name}.` : "I can't find that playoff series.") + (spots.some(x => x.year > 1994 && x.year < 2002) ? ' ESPN is missing some playoff games from 1995 to 2001, including the 2001 Finals.' : '') };
  if (ask.round) { const r = fit.filter(s => s.round === ask.round); if (r.length) fit = r; else notes.push(`That wasn't the ${REM_ROUNDS[ask.round].replace(/^[A-Z](?![A-Z])/, c => c.toLowerCase())}.`); }
  if (ask.blown) { const r = fit.filter(s => { const w = s.games.slice(0, 4).filter(g => g.won).length; return s.games.length === 7 && ((w === 3 && !remWon(s)) || (w === 1 && remWon(s))); }); if (r.length) fit = r; else notes.push("Nobody came back from 3-1 in this one."); }
  const good = s => (ask.lost ? s.l - s.w : s.w - s.l); fit.sort((a, b) => good(b) - good(a) || b.round - a.round || b.year - a.year);
  // Two teams and no player: lead with whoever won.
  const flip = !men.length && !remWon(fit[0]) && !ask.lost && (await remRun(fit[0].foe, fit[0].year)).find(x => x.foe === fit[0].team), pick = flip ? { ...flip, who: fit[0].who } : fit[0], r = await remSeries(pick, men, rivals), there = men.filter(p => pick.who.has(p.id));
  for (const p of men) if (!there.includes(p)) notes.push(`${p.name} wasn't on that team.`);
  for (const p of r.out) if (there.includes(p)) notes.push(`${p.name} was on the team but didn't play in this series.`);
  if (r.forgot.length) notes.push(`You left out ${remAnd(r.forgot.map(m => m.name))}. ${r.forgot.length > 1 ? 'They belong' : 'He belongs'} in this one.`);
  if (!remDone(r) && r.year < SEASON) notes.push("ESPN is missing games from this series, so these numbers aren't all of it.");
  if (r.have && r.have < r.games.length) notes.push(`ESPN has player numbers for ${r.have} of the ${r.games.length} games.`);
  const names = men.length ? remAnd(there.map(p => p.name)) : '';
  return { ...r, notes, others: fit.slice(1, 7).map(s => remPage(`${names || remLook(s.team, s.year)} vs ${teamShort(s.foe)} ${s.year} playoffs`, `${s.year} ${men.length && !foes.length ? 'vs ' + remLook(s.foe, s.year) : remLook(s.team, s.year)}, ${remSaid(s)}`)) };
}
/* "Dame and PG": never teammates, so look for the series between them. */
async function remSides([a, b], ask, foes, notes) {
  const both = remYears(a).flatMap(x => remYears(b).filter(y => y.year === x.year && y.team !== x.team).map(y => ({ ...x, foe: y.team }))).filter(s => !ask.year || s.year === ask.year).slice(0, 34);
  const runs = await Promise.all(both.map(s => remRun(s.team, s.year).then(l => l.find(x => x.foe === s.foe)))), fit = runs.filter(Boolean).sort((x, y) => y.round - x.round || y.year - x.year);
  if (!fit.length) return { kind: 'lost', why: `${a.name} and ${b.name} were never teammates, and I can't find a playoff series between them.` };
  return { ...await remSeries(fit[0], [a], [b]), notes, others: fit.slice(1, 7).map(s => remPage(`${a.name} vs ${b.name} ${s.year} playoffs`, `${s.year}, ${remSaid(s)}`)) };
}
function remTogether(men, spots, notes) {
  const best = spots.map(s => ({ ...s, men: men.filter(p => s.who.has(p.id)).map(p => { const x = PLAYER.career[p.id].seasons.find(y => y.year === s.year); return { id: p.id, name: p.name, code: s.team, year: s.year, s: { n: x.gamesPlayed, pts: x.avgPoints, reb: x.avgRebounds, ast: x.avgAssists } }; }) })).sort((a, b) => b.men.reduce((n, m) => n + m.s.pts, 0) - a.men.reduce((n, m) => n + m.s.pts, 0))[0];
  return { kind: 'season', team: best.team, year: best.year, men: best.men.sort((a, b) => b.s.pts - a.s.pts), notes: [...notes, `No playoff games together for these ${best.men.length === 2 ? 'two' : best.men.length}. This is their best season as teammates.`], others: [] };
}

/* One player: his biggest game, or the one you're describing. */
async function remBiggest(p, ask, foes, notes, text) {
  const seasons = PLAYER.career[p.id].seasons, near = ask.year ? seasons.filter(s => s.year === ask.year || (!ask.post && s.year === ask.year + 1)) : seasons, list = near.length ? near : seasons; if (!near.length) notes.push(`He didn't play in ${ask.year}.`);
  const gaps = [], early = [], jobs = list.flatMap(s => [...(ask.post ? [] : [[s, false]]), [s, true]]), rows = [];
  let at = 0, dead = 0; const work = async () => { while (at < jobs.length) { const [s, post] = jobs[at++]; try { const l = await fetchLog(p.id, s.year, s.team, post); if (!post && l.filter(r => r.played).length < s.gamesPlayed * .8) gaps.push(s); rows.push(...l.filter(r => r.played).map(r => ({ ...r, team: TEAM_COLORS[r.team] ? r.team : s.team, opponent: REM_NOW[r.opponent] || r.opponent, year: s.year, post }))); } catch (e) { if (s.year < 1994 && e.message === 'Feed changed shape') { if (!early.includes(s)) early.push(s); } else if (!/No season log/.test(e.message)) dead++; else if (!post) gaps.push(s); } } };
  await Promise.all(Array.from({ length: 8 }, work)); if (dead) throw new Error('Feed unavailable');
  // ESPN's game logs skip some seasons. The playoff box scores are often still there.
  const missing = list.filter(s => !early.includes(s) && !rows.some(r => r.year === s.year && r.post) && (ask.post || gaps.includes(s))).slice(-8);
  for (const l of await Promise.all(missing.map(s => remRun(s.team, s.year).then(async run => (await Promise.all(run.flatMap(x => x.games.map(g => remGame(g.id).then(b => { const r = b?.teams.flatMap(t => t.rows).find(r => r.id === p.id); return r && { ...r, id: g.id, date: g.date, opponent: x.foe, away: !g.home, home: g.home, result: g.won ? 'W' : 'L', score: `${Math.max(g.us, g.them)}-${Math.min(g.us, g.them)}`, team: s.team, year: s.year, post: true }; }))))).filter(Boolean)).catch(() => [])))) rows.push(...l);
  let holey = false; // a playoff series we looked at that ESPN has games missing from
  const number = async l => { await Promise.all(l.filter(r => r.post && r.n === undefined).map(async r => { const s = (await remRun(r.team, r.year).catch(() => [])).find(x => x.foe === r.opponent), g = s?.games.find(x => x.id === r.id || x.date === r.date); if (r.year < SEASON && (!s || !remDone(s))) holey = true; r.n = s && g && (remDone(s) || r.year === SEASON) ? g.n : 0; })); };
  let fit = rows.filter(r => r.date); if (ask.year && !ask.post) { const day = fit.filter(r => r.year === ask.year || r.date.startsWith(ask.year)); fit = day.length ? day : fit; }
  const keep = (f, say) => { const l = fit.filter(f); if (l.length) fit = l; else notes.push(say); };
  if (foes.length) keep(r => foes.includes(r.opponent), `I can't find a game against the ${remAnd(foes.map(teamShort))}.`);
  if (ask.game) { await number(fit); keep(r => r.n === ask.game && r.post, holey ? `ESPN is missing games from this series, so we can't tell which one was Game ${ask.game}.` : `I can't find a Game ${ask.game} for him.`); }
  if (ask.all) keep(r => [r.pts, r.reb, r.ast].filter(v => v >= 10).length > 2, 'No triple-doubles in these games.');
  const label = REM_STATS.find(s => s[0] === ask.stat)[2], top = [...fit].sort((a, b) => b[ask.stat] - a[ask.stat] || b.pts - a.pts);
  await number(top.filter(r => !ask.num || Math.abs(r[ask.stat] - ask.num) < 12).slice(0, 12));
  let list2 = top; if (ask.num) { const same = top.filter(r => r[ask.stat] === ask.num); if (same.length) list2 = same; else { const d = r => Math.abs(r[ask.stat] - ask.num); list2 = [...top].sort((a, b) => d(a) - d(b) || b[ask.stat] - a[ask.stat]); if (list2.length) notes.push(holey || early.length ? `ESPN doesn't have his ${ask.num}-${label.replace(/s$/, '')} game. This is a different one.` : `I can't find a game with exactly ${ask.num} ${label}. This is the closest.`); } }
  await number(list2.slice(0, 8)); if (early.length) notes.push(`ESPN's games start in the 1993-94 season, so anything he did before that isn't here.`);
  if (!list2.length) return { kind: 'lost', why: `ESPN has no game by game numbers for ${p.name} there.` };
  const holes = [...new Set(gaps.filter(s => !ask.post).map(s => s.label))].sort(); if (holes.length) notes.push(`ESPN is missing regular season games from ${holes.length > 3 ? `${holes.length} of his seasons` : remAnd(holes)}, so it could be one of those.`);
  return { kind: 'game', p, stat: ask.stat, game: list2[0], more: list2.slice(1, 8), notes, others: list2[0].post ? [remPage(`${p.name} vs ${teamShort(list2[0].opponent)} ${list2[0].year} playoffs`, 'See the whole series')] : [] };
}

const remKey = q => findText(q).slice(0, 160);
function remAsk(q) { const k = remKey(q); return (REM.asks[k] ||= { wait: true, job: remFind(q).then(r => (REM.asks[k] = r), () => (REM.asks[k] = { kind: 'down' })).then(r => { if (state.page === 'remember' && remKey(remWords()) === k) render(); return r; }) }); }
const remWords = () => { try { return decodeURIComponent(state.arg || ''); } catch { return state.arg || ''; } };
const remHash = q => '#remember/' + encodeURIComponent(q.trim());
/* NBA.com numbers for role players who aren't in our all-timers file, so they get a photo in the right jersey. ESPN number first. */
const REM_NBA = { 6459: 202703 }; // Nikola Mirotic
const remMan = m => { const e = findIndex().players.find(p => p.id === m.id && !p.bench); return eraPlayer(e?.cur || e?.all || { id: m.id, nba: REM_NBA[m.id], name: m.name, head: `https://a.espncdn.com/i/headshots/nba/players/full/${m.id}.png`, team: m.code }, { team: m.code, year: m.year }); };
/* One game gets the big-night treatment: 11 threes says more than 4 rebounds. */
const remNight = g => bestNight({ ...g, three: `${g.thm}-${g.tha}`, fg: `${g.fgm}-${g.fga}` });
const remOne = n => Number(n).toFixed(1);
const remPlace = r => (r.round && r.year >= 1984 ? `${r.year} ${REM_ROUNDS[r.round] || 'playoffs'}` : `${r.year} playoffs`);
const remWhen = g => `${gamesDay(g.date, true)}${g.post ? (g.n ? `, Game ${g.n}` : ', playoffs') : ''}`;
const remGameTitle = r => `${r.game[r.stat]} ${(l => (r.game[r.stat] === 1 ? l.slice(0, -1) : l))(REM_STATS.find(s => s[0] === r.stat)[2])} ${r.game.away ? 'at' : 'vs'} the ${remLook(r.game.opponent, r.game.year)}`;

function remRow(m, big) {
  const p = remMan(m), pic = p.photo + (/api\/headshot/.test(p.photo) ? '&small=1' : '');
  return `<li class="rem-man ${big ? 'big' : ''}" style="${teamStyle(p.team)}"><span class="rem-pic">${pic ? img(pic, '', '') : ''}</span><div><b>${esc(m.name)}</b><small>${remOne(m.s.reb)} reb, ${remOne(m.s.ast)} ast${m.s.fg ? `<br>${remOne(m.s.fg)}% shooting` : ''}<br>${m.s.n} ${m.s.n === 1 ? 'game' : 'games'}</small></div><strong>${remOne(m.s.pts)}<small>points</small></strong></li>`;
}
function remAnswer(r, q) {
  const notes = (r.notes || []).map(n => `<p class="say">${esc(n)}</p>`).join(''), more = r.others?.length ? `<section class="block tight"><h2 class="rem-h">${r.kind === 'game' ? 'Keep going' : 'Not that one?'}</h2><ul class="rem-more">${r.others.map(o => `<li><a href="${esc(remHash(o.q))}">${esc(o.label)}</a></li>`).join('')}</ul></section>` : '', make = makeButton('remember', { q }, 'Make a graphic');
  if (r.kind === 'game') {
    const g = r.game, list = r.more.length ? `<section class="block tight"><h2 class="rem-h">${r.more.some(x => x[r.stat] === g[r.stat]) ? 'Did it again' : 'His next biggest'}</h2><ul class="rem-games">${r.more.map(x => `<li><b>${esc(x[r.stat])}</b><span>${esc(`${x.away ? 'at' : 'vs'} ${remLook(x.opponent, x.year)}`)}<small>${esc(remWhen(x))}, ${x.result === 'W' ? 'won' : 'lost'} ${esc(x.score)}</small></span></li>`).join('')}</ul></section>` : '', p = eraPlayer(r.p.cur || r.p.all, { team: g.team, year: g.year });
    return `<section class="block rem-hit" style="${teamStyle(p.team)}">${headline(esc(r.moment?.title || remGameTitle(r)), { lines: 3, max: 190 })}${r.moment ? `<p class="say">${esc(r.moment.line)}</p>` : ''}<p class="rem-sub">${esc(r.p.name)}. ${esc(remWhen(g))}. ${g.result === 'W' ? 'Won' : 'Lost'} ${esc(g.score)}.</p><ul class="rem-nums">${remNight(g).map(([v, l]) => `<li><b>${esc(v)}</b><small>${esc(l)}</small></li>`).join('')}</ul>${notes}${make}</section>${list}${more}`;
  }
  const series = r.kind === 'series', title = series ? remTitle(r) : `${remAnd(r.men.map(m => m.name.split(' ').slice(1).join(' ') || m.name))}`;
  const head = `<section class="block rem-hit" style="${teamStyle(eraLook(r.team, r.year).colors)}">${headline(esc(title), { lines: 3, max: 190 })}<p class="rem-sub">${esc(series ? remPlace(r) : `${r.year - 1}-${String(r.year).slice(-2)} ${remLook(r.team, r.year)}`)}</p>${notes}`;
  if (series && !r.have) return `${head}<p class="say">ESPN has the scores but no player numbers for this one.</p></section>${remScores(r)}${more}`;
  return `${head}<ul class="rem-men">${r.men.map(m => remRow(m, true)).join('')}</ul>${make}</section>${series ? `${remScores(r)}${r.rest.length && r.asked ? `<section class="block tight"><h2 class="rem-h">Who else showed up</h2><ul class="rem-men">${r.rest.map(m => remRow(m)).join('')}</ul></section>` : ''}<section class="block tight"><h2 class="rem-h">On the other side</h2><ul class="rem-men">${r.foes.map(m => remRow(m)).join('')}</ul></section>` : ''}${more}${r.counted ? `<p class="note rem-note">ESPN's box scores for this series are blank, so we counted these from its play by play. The points add up to every final score. Rebounds can be off by one a game.</p>` : ''}`;
}
const remScores = r => `<section class="block tight"><h2 class="rem-h">Game by game</h2><ul class="rem-games">${r.games.map(g => `<li class="${g.won ? '' : 'lost'}"><b>${g.won ? 'W' : 'L'}</b><span>${g.us}-${g.them}<small>${remDone(r) || r.year === SEASON ? `Game ${g.n}, ` : ''}${gamesDay(g.date)}, ${g.home ? 'home' : 'away'}</small></span>${r.counted ? '' : `<a href="#game/${esc(g.id)}">Open</a>`}</li>`).join('')}</ul></section>`;

function rememberPage() {
  if (!ALL_TIME.players && !ALL_TIME.failed) queueMicrotask(loadAllTime);
  const q = remWords(), ready = (SAV.currentData.length || SAV.status === 'error') && (ALL_TIME.players || ALL_TIME.failed), r = q && ready && (REM.asks[remKey(q)] || (queueMicrotask(() => remAsk(q)), { wait: true }));
  const box = `<form class="rem-form" id="rem-form"><textarea id="rem-q" rows="2" maxlength="160" autocomplete="off" enterkeyhint="go" placeholder="When AD and Jrue went crazy against Portland" aria-label="What do you remember?">${esc(q)}</textarea><button class="make">Find it</button></form>`;
  const top = `<section class="block first">${headline('Remember when', { lines: q ? 1 : 2, max: q ? 70 : 220, tag: 'h1' })}${q ? '' : '<p class="say">Type it how you\'d say it. We find the real games and tell you who was right.</p>'}${box}</section>`;
  const tries = `<section class="block tight"><h2 class="rem-h">Try one</h2><ul class="rem-more">${[...REM_TRY, ...momentsToday()].map(t => `<li><a href="${esc(remHash(t))}">${esc(t)}</a></li>`).join('')}</ul></section>`;
  if (!q) return top + tries;
  if (!r || r.wait) return `${top}<section class="block tight"><p class="wait">Finding it. Long careers take a few seconds.</p></section>`;
  if (r.kind === 'down') return `${top}<section class="block tight"><p class="say">ESPN's feed isn't answering.</p><p class="line"><button id="rem-again">Try again</button></p></section>`;
  if (r.kind === 'lost') return `${top}<section class="block tight"><p class="say">${esc(r.why)}</p></section>${tries}`;
  return top + remAnswer(r, q);
}
if (typeof GRAPHICS !== 'undefined') GRAPHICS.remember = async a => {
  const r = await (REM.asks[remKey(a.q)]?.kind ? REM.asks[remKey(a.q)] : remAsk(a.q).job); if (!r || !['game', 'series', 'season'].includes(r.kind) || (r.kind === 'series' && !r.have)) throw miss('Nothing to draw yet.');
  if (r.kind === 'game') { const g = r.game, h = pickHead(a, r.moment ? [r.moment.title] : [], remGameTitle(r)); return { name: `${r.p.name}-${g.date}`, heads: h, paint: playerCard(eraPlayer(r.p.cur || r.p.all, { team: g.team, year: g.year }), { title: h.head, sub: r.moment ? `${g.result === 'W' ? 'Beat' : 'Lost to'} the ${remLook(g.opponent, g.year)} ${g.score}` : '', rows: [remNight(g)], note: `${remWhen(g)}. ${ESPN_LINE}` }) }; }
  const series = r.kind === 'series', men = r.men.slice(0, 4), when = series ? remPlace(r) : `${r.year - 1}-${String(r.year).slice(-2)} season`, h = pickHead(a, [], series ? remTitle(r) : `${remLook(r.team, r.year)} together`);
  if (men.length === 1) return { name: `${men[0].name}-${r.year}`, heads: h, paint: playerCard(remMan(men[0]), { title: h.head, rows: [bestThree(men[0].s)], note: `${when}, per game. ${ESPN_LINE}` }) };
  return { name: `${remLook(r.team, r.year)}-${r.year}`, heads: h, paint: listCard({ title: h.head, sub: when, rows: men.map(m => { const p = remMan(m); return { code: p.team, name: m.name, value: `${remOne(m.s.pts)} pts`, small: `${remOne(m.s.reb)} reb, ${remOne(m.s.ast)} ast`, p: { ...p, head: p.photo } }; }), note: `Per game. ${ESPN_LINE}` }) };
};
document.addEventListener('submit', e => { if (e.target.id !== 'rem-form') return; e.preventDefault(); const q = $('#rem-q').value.trim(); if (!q) return; document.activeElement?.blur(); const h = remHash(q); if (location.hash === h) render(); else location.hash = h; });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && e.target.id === 'rem-q') { e.preventDefault(); e.target.form.requestSubmit(); } });
document.addEventListener('click', e => { if (e.target.id === 'rem-again') { delete REM.asks[remKey(remWords())]; render(); } });
