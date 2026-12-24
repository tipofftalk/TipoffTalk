/* Games: guess the player, higher or lower, pick the winners. Everything is saved on this device only. */
const PLAY = { guess: null, duel: null, picks: load('tt-picks', {}), grading: false };
const saveLocal = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const PLAY_LINKS = [['play/who', 'Who is that?', 'A mystery player and six guesses. Then get another.'], ['play/picks', 'Call it', 'Pick tonight\'s winners and keep your record.'], ['play/duel', 'Who has more?', 'Two players, one stat. How long can you last?']];
function playPage() {
  if (state.arg === 'who') return whoPage();
  if (state.arg === 'duel') return duelPage();
  if (state.arg === 'picks') return picksGame();
  return `<h1 class="sr">Play</h1><section class="block first">${toolLinks(PLAY_LINKS)}<p class="note">Your scores stay on this phone or computer. No accounts, no money, just bragging rights.</p></section>`;
}
/* Same number for everyone on the same day. */
const dayHash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return (h ^ (h >>> 13)) >>> 0; };

/* Everyone the games can use. Someone hurt most of the season (under 10 games) is still a star, so he plays with his career numbers. */
let gameMen = { key: [], list: [] };
function playMen() {
  const key = [SAV.currentData, ALL_TIME.players, LEAGUE];
  if (key.every((k, i) => k === gameMen.key[i])) return gameMen.list;
  const list = regulars().filter(p => teamData(p.team)), have = new Set(list.map(p => p.id)), now = new Map(SAV.currentData.map(p => [p.id, p]));
  for (const c of ALL_TIME.players || []) {
    // Careers are matched by ESPN id. Only active players go by name, so a retired dad never gets mixed up with his son.
    if (!c.active) continue;
    const s = now.get(c.id), l = s ? null : leaguePlayer(c.name), team = s?.team || l?.team, age = s?.age || l?.age;
    if (!have.has(c.id) && !(s?.gp >= 10) && !c.wiki && c.gp >= 80 && teamData(team) && age) list.push({ ...c, all: false, oldTeam: false, team, age, position: s?.position || c.position, head: s?.head || `https://a.espncdn.com/i/headshots/nba/players/full/${c.id}.png`, career: true });
  }
  gameMen = { key, list };
  return list;
}
/* The games wait for careers and rosters, so everyone gets the same first player each day. */
const menReady = () => { if (!ALL_TIME.players && !ALL_TIME.failed) loadAllTime(); return SAV.currentData.length > 0 && !!LEAGUE && (!!ALL_TIME.players || ALL_TIME.failed); };

/* Guess the player */
const whoPool = () => (menReady() ? playMen().filter(p => p.ppg >= 12 && p.age) : []);
function whoGame() {
  const day = localDate(), pool = whoPool();
  if (!pool.length || (PLAY.guess?.day === day && pool.some(p => p.id === PLAY.guess.answer))) return PLAY.guess;
  const saved = load('tt-who', {}), same = saved.day === day && pool.some(p => p.id === saved.answer);
  const answer = same ? saved.answer : pool.reduce((a, b) => (dayHash(day + b.id) < dayHash(day + a.id) ? b : a)).id;
  PLAY.guess = { day, answer, round: same ? saved.round || 1 : 1, tries: same ? saved.tries : [], shown: same && !!saved.shown, seen: same ? saved.seen || [] : [], streak: saved.streak || 0, best: Math.max(saved.best || 0, saved.streak || 0) };
  return PLAY.guess;
}
const whoOver = g => g.shown || g.tries.includes(g.answer) || g.tries.length >= 6;
/* The first player each day is the same for everyone. After that it's random, with no repeats until the pool runs out. */
function nextWho() {
  const g = whoGame(); if (!g || !whoOver(g)) return;
  g.seen = [...g.seen, g.answer];
  let left = whoPool().filter(p => !g.seen.includes(p.id));
  if (!left.length) { g.seen = [g.answer]; left = whoPool().filter(p => p.id !== g.answer); }
  Object.assign(g, { answer: left[Math.floor(Math.random() * left.length)].id, round: g.round + 1, tries: [], shown: false });
  saveLocal('tt-who', g); render(); scrollTo({ top: 0 });
}
const posGroup = p => (/G/.test(p.position) ? 'Guard' : /C/.test(p.position) ? 'Center' : 'Forward');
function whoPage() {
  const g = whoGame(), all = playMen(), a = g && all.find(p => p.id === g.answer);
  if (!a) return pageTop('Who is that?', '<p class="wait">Loading players</p>', 2);
  const won = g.tries.includes(a.id), over = whoOver(g);
  const clue = (ok, text) => `<span class="${ok ? 'yes' : ''}">${text}</span>`, arrow = (v, t, f = x => x) => clue(f(v) === f(t), `${f(v)}${f(v) === f(t) ? '' : Number(f(t)) > Number(f(v)) ? ' ↑' : ' ↓'}`);
  const rows = g.tries.map(id => all.find(p => p.id === id)).filter(Boolean).map(p => `<li><b>${esc(p.name)}</b><div class="clues">${clue(p.team === a.team, esc(teamShort(p.team)))}${clue(teamData(p.team)?.[2] === teamData(a.team)[2], teamData(p.team)?.[2] || '')}${clue(posGroup(p) === posGroup(a), posGroup(p))}${arrow(p.age, a.age)}${arrow(p.ppg, a.ppg, v => v.toFixed(0)).replace(/>(\d+)/, p.career ? '>$1*' : '>$1')}</div></li>`).join('');
  return `<section class="slide star who ${over ? '' : 'hidden-man'}" style="${over ? teamStyle(a.team) : '--team:#d0112b;--trim:#fff'}">${over ? img(logo(a.team), 'ghost') : ''}${over ? cutout(a) : img(bigPhoto(leaguePlayer(a.name)?.nba || 0), 'cutout', 'Mystery player', a.head)}<i class="rise"></i><div class="copy">${headline(over ? esc(a.name) : 'Who is that?', { lines: over ? 2 : 1, max: 190, tag: 'h1' })}${over ? `<p class="say">${won ? `Got it in ${g.tries.length}. ${g.streak} in a row${g.streak > 1 && g.streak >= g.best ? ', your best' : ''}.` : g.shown ? 'Streak over. Get the next one.' : 'Out of guesses. Get the next one.'}</p><p class="line"><button class="btn" id="who-next">Next player</button><button id="who-share">Share your score</button><a href="#savant/${esc(a.id)}">Player page</a></p><p id="who-say" role="status"></p>` : `<p class="say">Guess ${g.tries.length + 1} of 6${g.streak ? `. ${g.streak} in a row` : ''}</p>`}</div></section>
<section class="block">${over ? '' : `<div class="sav-searchbar"><input class="find" type="search" id="who-search" autocomplete="off" placeholder="Your guess" aria-label="Your guess"><div id="who-results" class="sav-suggestions" hidden></div></div><p class="line"><button id="who-show">Give up</button></p>`}${rows ? `<ul class="guesses">${rows}</ul><p class="note">Clues: team, conference, position, age, points a game. Green is a match. Arrows point to the answer. ${g.tries.some(id => all.find(p => p.id === id)?.career) ? ' *Career average, because he has played under 10 games this season.' : ''}</p>` : '<p class="note">Any player averaging 12 points or more, hurt stars included. Clues are team, conference, position, age and points a game. Under 10 games this season, we use his career average.</p>'}</section>`;
}
function guessWho(id) {
  const g = whoGame();
  if (g.tries.includes(id) || whoOver(g)) return;
  g.tries.push(id);
  if (id === g.answer) { g.streak += 1; g.best = Math.max(g.best, g.streak); } else if (g.tries.length >= 6) g.streak = 0;
  saveLocal('tt-who', g); render();
  if (whoOver(g)) scrollTo({ top: 0, behavior: 'smooth' });
}
async function shareText(text, el) {
  try { if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ text }); return; } await navigator.clipboard.writeText(text); el.textContent = 'Copied.'; } catch (e) { if (e?.name !== 'AbortError') el.textContent = text; }
}
function shareWho() {
  const g = PLAY.guess, all = playMen(), a = all.find(p => p.id === g.answer), box = ok => (ok ? '🟩' : '⬛');
  const lines = g.tries.map(id => all.find(p => p.id === id)).filter(Boolean).map(p => [p.team === a.team, teamData(p.team)?.[2] === teamData(a.team)[2], posGroup(p) === posGroup(a), p.age === a.age, p.ppg.toFixed(0) === a.ppg.toFixed(0)].map(box).join(''));
  shareText(`TipoffTalk Who is that? ${g.round > 1 ? `Player ${g.round}` : shortDate(Date.now())} ${g.tries.includes(a.id) ? g.tries.length : 'X'}/6\n${lines.join('\n')}`, $('#who-say'));
}

/* Higher or lower */
const DUEL_STATS = [['ppg', 'points a game'], ['rpg', 'rebounds a game'], ['apg', 'assists a game'], ['threePct', 'from three', true], ['mpg', 'minutes a game']];
function newDuel(streak = 0) {
  if (!menReady()) return null;
  // Half the questions are about this season, half about whole careers. Hurt stars only come up in the career ones.
  const career = !!ALL_TIME.players && Math.random() < .5, active = new Map(playMen().map(p => [p.id, p]));
  const pool = (career ? ALL_TIME.players.filter(p => active.has(p.id)).map(p => ({ ...active.get(p.id), ...Object.fromEntries(['ppg', 'rpg', 'apg', 'threePct', 'mpg', 'threeA'].map(k => [k, p[k]])) })) : playMen().filter(p => !p.career)).filter(p => p.ppg >= 10), [key, label, pct] = DUEL_STATS[Math.floor(Math.random() * DUEL_STATS.length)], ok = pool.filter(p => Number.isFinite(p[key]) && (key !== 'threePct' || p.threeA >= (career ? 250 : 50)));
  if (ok.length < 10) return null;
  const f = p => p[key].toFixed(1); let a, b, n = 0;
  do { a = ok[Math.floor(Math.random() * ok.length)]; b = ok[Math.floor(Math.random() * ok.length)]; } while ((f(a) === f(b)) && ++n < 200);
  return { a, b, key, label, pct, career, streak, pick: '' };
}
function duelPage() {
  const d = (PLAY.duel ||= newDuel()), best = load('tt-duel-best', 0);
  if (!d) return pageTop('Who has more?', '<p class="wait">Loading players</p>', 2);
  const half = p => `<button class="half" data-duel="${esc(p.id)}" ${d.pick ? 'disabled' : ''} style="${teamStyle(p.team)}">${img(logo(p.team), 'mark')}${cutout(p)}<b>${d.pick ? savFmt(p[d.key], d.pct) : ''}</b><small>${esc(p.name)}</small></button>`;
  const right = d.pick && d[d.pick][d.key] > d[d.pick === 'a' ? 'b' : 'a'][d.key];
  return `<section class="block first">${headline(!d.pick ? 'Who has more?' : right ? 'Yes' : 'Nope', { lines: 1, max: 220, tag: 'h1' })}<p class="say">${d.label === 'from three' ? 'Who shoots better from three' : `Who has more ${d.label}`} ${d.career ? 'over his career' : 'this season'}?</p></section>
<div class="versus big duel-pick">${half(d.a)}${half(d.b)}</div><section class="block"><div class="stats">${bigStat(d.streak, 'In a row')}${bigStat(best, 'Your best')}</div>${d.pick ? `<p class="line"><button id="duel-next">${right ? 'Next' : 'Start again'}</button></p>` : ''}</section>`;
}
function pickDuel(id) {
  const d = PLAY.duel; if (d.pick) return;
  d.pick = d.a.id === id ? 'a' : 'b';
  if (d[d.pick][d.key] > d[d.pick === 'a' ? 'b' : 'a'][d.key]) { d.streak++; if (d.streak > load('tt-duel-best', 0)) saveLocal('tt-duel-best', d.streak); d.next = d.streak; } else d.next = 0;
  render();
}

/* Pick the winners. picks[gameId] = { date, pick, away, home, won } */
const picksRecord = () => { const done = Object.values(PLAY.picks).filter(p => p.won); return { w: done.filter(p => p.won === p.pick).length, l: done.filter(p => p.won !== p.pick).length }; };
function gradeWith(games) {
  let changed = false;
  for (const g of games || []) { const p = PLAY.picks[g.id]; if (p && !p.won && phase(g) === 'post') { const w = sides(g).find(s => s.won)?.code; if (w) { p.won = w; changed = true; } } }
  if (changed) saveLocal('tt-picks', PLAY.picks);
  return changed;
}
async function gradePicks() {
  if (PLAY.grading) return;
  PLAY.grading = true;
  const days = [...new Set(Object.values(PLAY.picks).filter(p => !p.won && p.date < localDate()).map(p => p.date))].slice(-10);
  let changed = gradeWith(state.today);
  for (const d of days) { try { changed = gradeWith(await scoreboard(d)) || changed; } catch {} }
  PLAY.grading = false;
  if (changed && state.page === 'play' && state.arg === 'picks') render();
}
const canPick = g => phase(g) === 'pre' && Date.parse(g.date) > Date.now() && !/postponed|canceled/i.test(gameLabel(g));
function pickCard(g, big) {
  const half = (g, s) => { const p = PLAY.picks[g.id], open = canPick(g), on = p?.pick === s.code; return `<button class="half ${p && !on ? 'off' : ''}" data-game="${esc(g.id)}" data-side="${s.code}" aria-pressed="${on}" ${open ? '' : 'disabled'} style="${teamStyle(s.code)}">${img(logo(s.code), 'mark')}<b>${phase(g) === 'pre' ? esc(teamShort(s.code)) : s.score}</b><small>${on ? 'Your pick' : esc(s.record || teamShort(s.code))}</small></button>`; };
  const status = g => { const p = PLAY.picks[g.id]; return p?.won ? (p.won === p.pick ? 'You called it' : 'Missed it') : canPick(g) ? gameLabel(g) : p ? gameLabel(g) + ' · Locked' : gameLabel(g); };
  return `<div class="versus ${big ? 'big' : ''} ${phase(g) === 'pre' ? '' : 'scored'}">${sides(g).map(s => half(g, s)).join('')}<span class="when ${phase(g) === 'in' ? 'live' : ''}">${esc(status(g))}</span></div>`;
}
function picksGame() {
  const r = picksRecord(), games = state.today, mine = (games || []).filter(g => PLAY.picks[g.id]);
  return `<section class="block first">${headline('Call it', { lines: 1, max: 280, tag: 'h1' })}<div class="stats">${bigStat(`${r.w}-${r.l}`, 'Your record')}${r.w + r.l ? bigStat(Math.round(r.w / (r.w + r.l) * 100) + '%', 'Called right') : ''}</div><p class="say">Tap the winner. Picks lock at tipoff.</p></section>
${!games ? '<p class="wait">Loading games</p>' : games.length ? `<div class="games">${games.map(g => pickCard(g)).join('')}</div>` : empty(state.todayError ? 'Scores are down' : 'No games today', state.todayError ? 'Try again in a minute.' : 'Come back tomorrow.')}
<section class="block">${mine.length ? '<p class="line"><button id="picks-card">Download my picks</button></p>' : ''}<p class="note" id="picks-say" role="status">Just for fun. Saved on this phone or computer only.</p></section>`;
}
function picksCard() {
  const mine = state.today.filter(g => PLAY.picks[g.id]), r = picksRecord();
  return saveCard('my-picks-' + localDate(), gamesCard({ title: 'My picks', sub: dayName(localDate(), { weekday: 'long', month: 'long', day: 'numeric' }), games: mine.map(g => { const [a, h] = sides(g); return { away: a.code, home: h.code, awayText: teamShort(a.code), homeText: teamShort(h.code), middle: 'at', pick: PLAY.picks[g.id].pick }; }), note: r.w + r.l ? `My record: ${r.w}-${r.l}  ·  @tipofftalk` : '@tipofftalk' }), t => { $('#picks-say').textContent = t; });
}
/* Tonight's games or final scores as one graphic */
function scoresCard() {
  const games = state.games.slice(0, 15), pre = games.every(g => phase(g) === 'pre');
  return saveCard('games-' + state.date, gamesCard({ title: pre ? 'Tonight' : games.every(g => phase(g) === 'post') ? 'Final scores' : 'Scores', sub: dayName(state.date, { weekday: 'long', month: 'long', day: 'numeric' }), games: games.map(g => { const [a, h] = sides(g); return { away: a.code, home: h.code, awayText: phase(g) === 'pre' ? teamShort(a.code) : a.score, homeText: phase(g) === 'pre' ? teamShort(h.code) : h.score, middle: gameLabel(g).replace('Live · ', ''), won: phase(g) === 'post' && (a.won ? a.code : h.code) }; }), note: 'Scores: ESPN  ·  @tipofftalk' }), t => { $('#scores-say').textContent = t; });
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'), d = b?.dataset;
  if (!b) return;
  if (d.guess) guessWho(d.guess);
  else if (d.duel) pickDuel(d.duel);
  else if (d.game) { const g = state.today.find(x => x.id === d.game); if (g && canPick(g)) { const [a, h] = sides(g); if (PLAY.picks[g.id]?.pick === d.side) delete PLAY.picks[g.id]; else PLAY.picks[g.id] = { date: localDate(), pick: d.side, away: a.code, home: h.code }; saveLocal('tt-picks', PLAY.picks); } render(); }
  else if (b.id === 'duel-next') { PLAY.duel = newDuel(PLAY.duel.next); render(); scrollTo({ top: 0 }); }
  else if (b.id === 'who-share') shareWho();
  else if (b.id === 'who-next') nextWho();
  else if (b.id === 'who-show') { const g = whoGame(); g.shown = true; g.streak = 0; saveLocal('tt-who', g); render(); scrollTo({ top: 0, behavior: 'smooth' }); }
  else if (b.id === 'picks-card') picksCard();
  else if (b.id === 'scores-card') scoresCard();
});
/* On a phone, bring the guess box to the top so the names under it stay on screen. */
document.addEventListener('focusin', e => { if (e.target.id === 'who-search' && innerWidth < 760) setTimeout(() => e.target.scrollIntoView({ block: 'start', behavior: 'smooth' }), 250); });
document.addEventListener('input', e => {
  if (e.target.id !== 'who-search') return;
  const q = plainName(e.target.value), box = $('#who-results'), g = whoGame(); box.hidden = !q;
  if (q) box.innerHTML = whoPool().filter(p => plainName(p.name).includes(q) && !g.tries.includes(p.id)).sort((a, b) => b.ppg - a.ppg).slice(0, 7).map(p => `<button class="search-item" data-guess="${esc(p.id)}">${esc(p.name)}<small>${esc(p.team)}</small></button>`).join('') || '<div class="wait">Nobody by that name.</div>';
});
