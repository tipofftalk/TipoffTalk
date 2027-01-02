/* The daily loop: five questions on last night, your calls marked, what you missed, and a run of days.
   Everything is saved in the visitor's own browser under tt-habit. Nothing here is random: questions come from last night's box scores. */
const HABIT = { day: '', games: null, down: false, qs: null, open: false, popAt: 0, mem: null, graded: false, reveal: null };
const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;
const dayGap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const dayBefore = (day, n = 1) => new Date(Date.parse(day) - n * 864e5).toISOString().slice(0, 10);

/* Saved data is checked piece by piece, so one damaged part never costs someone the rest. */
function habitClean(raw) {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  const days = Object.fromEntries(Object.entries(obj(o.days)).filter(([k]) => DAY_KEY.test(k) && Number.isFinite(Date.parse(k))).sort().slice(-400).map(([k, v]) => {
    const d = obj(v), out = {};
    if (Number.isInteger(d.five) && d.five >= 0 && d.five <= 5) out.five = d.five;
    if (Number.isInteger(d.who) && d.who >= 0 && d.who <= 7) out.who = d.who;
    if (d.calls === true) out.calls = true;
    return [k, out];
  }));
  const side = s => s && typeof s.name === 'string' && Number.isFinite(s.v) && !!teamData(s.team), f = obj(o.five);
  const five = DAY_KEY.test(f.day) && Array.isArray(f.qs) && f.qs.length === 5 && f.qs.every(q => q && FIVE_ASK[q.k] && side(q.a) && side(q.b) && q.a.v !== q.b.v) && Array.isArray(f.a) && f.a.length <= 5 && f.a.every(x => x === 'a' || x === 'b') ? { day: f.day, qs: f.qs, a: f.a } : null;
  const visit = v => (v && DAY_KEY.test(v.day) && Number.isFinite(v.at) ? { day: v.day, at: v.at, team: teamData(v.team) ? v.team : '', seed: Number.isInteger(v.seed) ? v.seed : 0 } : null);
  return { days, five, seen: DAY_KEY.test(o.seen) ? o.seen : '', visit: visit(o.visit), before: visit(o.before) };
}
const habitData = () => habitClean(HABIT.mem || load('tt-habit', {}));
/* Always changes the newest saved copy, so two open tabs don't undo each other. */
function habitSave(change) {
  const data = habitData(); change(data);
  HABIT.mem = saveLocal('tt-habit', data) ? null : data;
  return data;
}

/* A day counts when you finish the five, play the day's mystery player to the end, or call a game. who: 1 to 6 guesses, 7 missed, 0 gave up. */
const dayCounts = d => !!d && (d.five !== undefined || d.who > 0 || !!d.calls);
/* Days played in a row, where one missed day is forgiven and two in a row starts you over. */
function habitRun(days, today = gameDay()) {
  const played = Object.keys(days).filter(k => k <= today && dayCounts(days[k])).sort();
  let run = 0, best = 0, last = '';
  for (const k of played) { run = last && dayGap(last, k) <= 2 ? run + 1 : 1; best = Math.max(best, run); last = k; }
  return { run: last && dayGap(last, today) <= 2 ? run : 0, best };
}

/* Did you watch? Five questions from the box scores of one finished day, the same five for everyone. */
const FIVE_ASK = { points: 'Who scored more?', rebounds: 'Who had more rebounds?', assists: 'Who had more assists?', won: 'Who won?', season: 'Who averages more points?' };
function fiveBuild(day, games, men = []) {
  const done = (games || []).filter(g => phase(g) === 'post' && sides(g).length === 2 && sides(g).every(s => teamData(s.code)) && sides(g).some(s => s.won));
  const result = g => { const w = sides(g).find(s => s.won), l = sides(g).find(s => !s.won); return `${teamShort(w.code)} beat the ${teamShort(l.code)} ${w.score}-${l.score}.`; };
  const led = stat => done.flatMap(g => (g.competitions[0].competitors || []).map(c => { const l = c.leaders?.find(x => x.name === stat)?.leaders?.[0], v = Number(l?.value ?? l?.displayValue); return l?.athlete?.displayName && Number.isFinite(v) && { id: String(l.athlete.id), name: l.athlete.displayName, head: safeUrl(l.athlete.headshot || ''), team: teamById(c.team?.id)?.[0], v, game: String(g.id), say: result(g) }; })).filter(p => p && teamData(p.team));
  const shuffle = (list, salt) => [...list].sort((x, y) => dayHash(day + salt + x.id) - dayHash(day + salt + y.id)), used = new Set();
  const take = (k, pair) => { if (!pair) return null; pair.forEach(p => used.add(p.id)); const [a, b] = shuffle(pair, 'side' + k); return { k, a, b }; };
  const pairIn = (list, max) => { for (const fresh of [true, false]) { const l = fresh ? list.filter(p => !used.has(p.id)) : list; for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (l[i].v !== l[j].v && l[i].id !== l[j].id && Math.abs(l[i].v - l[j].v) <= max) return [l[i], l[j]]; } return null; };
  // The last question is always the night's two biggest scorers.
  const top = led('points').sort((x, y) => y.v - x.v || (x.id < y.id ? -1 : 1)), last = take('points', pairIn(top, 99));
  const rest = shuffle(top.slice(0, 12).filter(p => !used.has(p.id)), 'points'), first = take('points', pairIn(rest, 12));
  const told = new Set([first?.a.game, first?.b.game]), g = shuffle(done, 'won').find(x => !told.has(String(x.id)));
  const won = g && (([a, b]) => ({ k: 'won', a, b }))(sides(g).map(s => { const p = top.find(x => x.game === String(g.id) && x.team === s.code); return { id: s.code, name: teamShort(s.code), team: s.code, head: '', v: s.score, game: String(g.id), say: p ? `${p.name} led them with ${p.v}.` : '' }; }));
  const list = [first, won, take('rebounds', pairIn(shuffle(led('rebounds'), 'rebounds'), 6)), take('assists', pairIn(shuffle(led('assists'), 'assists'), 5))].filter(Boolean);
  // Quiet nights are topped up with this season's scoring averages.
  const pool = shuffle(men.filter(p => p.ppg >= 15 && teamData(p.team)).map(p => ({ id: String(p.id), name: p.name, head: p.head || '', team: p.team, v: Number(p.ppg.toFixed(1)), game: '', say: `${p.name} averages ${p.ppg.toFixed(1)}.` })), 'season');
  while (list.length < (last ? 4 : 5)) { const q = take('season', pairIn(pool.filter(p => !used.has(p.id)), 5)); if (!q) return null; list.push(q); }
  return last ? [...list, last] : list;
}
const fiveRight = (q, side) => q[side].v > q[side === 'a' ? 'b' : 'a'].v;
const fiveScore = f => f.a.filter((s, i) => fiveRight(f.qs[i], s)).length;
/* Today's five: the saved copy once you've started, so the questions can't change under you. */
function fiveToday() {
  const day = gameDay(), saved = habitData().five;
  if (saved?.day === day && saved.a.length) return saved;
  if (HABIT.day !== day || !HABIT.games) return null;
  HABIT.qs ||= fiveBuild(day, HABIT.games, regulars());
  return HABIT.qs && { day, qs: HABIT.qs, a: [] };
}
async function fiveLoad() {
  const day = gameDay();
  if (HABIT.day === day && HABIT.games) return;
  if (HABIT.day !== day) Object.assign(HABIT, { day, games: null, qs: null, open: false, graded: false });
  try { const games = await scoreboard(dayBefore(day)); if (HABIT.day !== day) return; HABIT.games = games; HABIT.down = false; } catch { HABIT.down = true; }
  habitDraw();
}
/* Redraws only the pages that show the loop, and never one where someone is typing a guess. */
const habitDraw = () => { if (state.page === 'home' || (state.page === 'play' && ['', 'five', 'last'].includes(state.arg))) render(); };

/* Feel: a short buzz where phones allow it, and one full-screen sweep in the team's colour for the big ones. */
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const buzz = pattern => { if (!calm()) try { navigator.vibrate?.(pattern); } catch {} };
function sweep(team, words) {
  if (calm()) return;
  $('#sweep')?.remove();
  const el = Object.assign(document.createElement('div'), { id: 'sweep', innerHTML: `<b>${esc(words)}</b>` });
  el.setAttribute('aria-hidden', 'true'); el.style.cssText = teamStyle(team);
  el.addEventListener('animationend', e => { if (e.target === el) el.remove(); });
  document.body.append(el);
}
/* Animations are timed from the moment of the tap, so a live-score redraw never plays them twice. */
const since = at => `--t:${Math.round(at - Date.now())}ms`;

const fiveHalf = (q, side, picked) => { const p = q[side], win = fiveRight(q, side); return `<button class="half ${q.k === 'won' ? 'club' : ''} ${picked ? (win ? 'more' : 'less') : ''}" data-five="${side}" aria-pressed="${picked === side}" ${picked ? 'disabled' : ''} style="${teamStyle(p.team)}">${q.k === 'won' ? img(logo(p.team), 'mark') : cutout(p, { tile: true, w: 525 })}<b>${picked ? (q.k === 'season' ? p.v.toFixed(1) : p.v) : ''}</b><small>${esc(p.name)}</small></button>`; };
const pips = (f, open) => `<span class="pips" aria-hidden="true">${f.qs.map((q, i) => `<i class="${f.a[i] ? (fiveRight(q, f.a[i]) ? 'yes' : 'no') : !open && i === f.a.length ? 'now' : ''}"></i>`).join('')}</span>`;
function fiveAsk(f, tag, onHome) {
  const open = HABIT.open && f.a.length && !onHome, i = open ? f.a.length - 1 : f.a.length, q = f.qs[i], mine = open && f.a[i], right = mine && fiveRight(q, mine);
  const top = q.a.v > q.b.v ? q.a : q.b;
  return `<section class="block ${onHome ? 'five-home' : 'first'} five" style="${since(HABIT.popAt)}"><p class="five-top"><span>${onHome ? 'Did you watch?' : q.k === 'season' ? 'This season' : 'Last night'}</span>${pips(f, open)}<span>${i + 1} of 5</span></p>${headline(mine ? (right ? 'Yes' : 'Nope') : FIVE_ASK[q.k], { lines: mine || q.k === 'won' ? 1 : 2, max: mine || q.k === 'won' ? 150 : 112, tag, cls: mine ? 'slam' : '' })}</section>
<div class="versus big duel-pick five-pick ${mine ? 'shown' : ''}" style="${since(HABIT.popAt)}">${fiveHalf(q, 'a', mine)}${fiveHalf(q, 'b', mine)}</div>
<section class="block tight">${mine ? `<p class="say" role="status">${esc(top.say)}</p><p class="line"><button class="make" id="five-next">${i === 4 ? 'See your score' : 'Next'}</button></p>` : `<p class="say">${onHome ? (q.k === 'season' ? 'Five questions, under a minute. Tap one to start.' : 'Five questions on last night, under a minute. Tap one to start.') : 'Tap your answer.'}</p>`}</section>`;
}
function fivePage() {
  const f = fiveToday();
  if (!f) return pageTop('Did you watch?', `<p class="say">${HABIT.down ? "ESPN's scores aren't answering. Try again in a minute." : 'Loading last night.'}</p>`, 2);
  if (f.a.length < 5 || HABIT.open) return fiveAsk(f, 'h1');
  const n = fiveScore(f), what = { points: 'Points', rebounds: 'Rebounds', assists: 'Assists', won: 'Final', season: 'Points a game' };
  return `<section class="block first" style="${since(HABIT.popAt)}"><p class="kicker">Did you watch?</p>${headline(`${n} of 5`, { lines: 1, max: 240, tag: 'h1', cls: 'slam' })}
<ol class="five-list">${f.qs.map((q, i) => { const [hi, lo] = q.a.v > q.b.v ? [q.a, q.b] : [q.b, q.a], ok = fiveRight(q, f.a[i]), one = p => esc(q.k === 'won' ? p.name : lastName(p.name)) + ' ' + (q.k === 'season' ? p.v.toFixed(1) : p.v), words = `<b>${one(hi)}, ${one(lo)}</b><small>${what[q.k]}</small>`; return `<li><i class="${ok ? 'yes' : 'no'}">${ok ? 'Yes' : 'No'}</i>${hi.game ? `<a href="#game/${esc(hi.game)}">${words}</a>` : `<span>${words}</span>`}</li>`; }).join('')}</ol>
<p class="line">${makeButton('fivescore', {}, 'Story of your score')}<button class="plain" id="five-share">Share as text</button></p><p id="five-said" class="shared" role="status"></p></section>${followUs('Five new questions every morning. The posts are on Instagram.')}${habitAfter('five')}`;
}
function fiveAnswer(side) {
  const f = fiveToday(); if (!f || HABIT.open || f.a.length >= 5) return;
  const i = f.a.length, right = fiveRight(f.qs[i], side), team = f.qs[i][side].team;
  habitSave(d => {
    if (d.five?.day !== f.day || !d.five.a.length) d.five = { day: f.day, qs: f.qs, a: [] };
    if (d.five.a.length === i) d.five.a.push(side);
    if (d.five.a.length === 5) (d.days[f.day] ||= {}).five = fiveScore(d.five);
  });
  HABIT.open = true; HABIT.popAt = Date.now(); buzz(right ? [18, 40, 28] : 60);
  if (state.page === 'home') { location.hash = 'play/five'; return; }
  render(); scrollTo({ top: 0, behavior: 'instant' });
}
function fiveNext() {
  const f = fiveToday(); HABIT.open = false; HABIT.popAt = Date.now();
  if (f?.a.length === 5 && fiveScore(f) === 5) { sweep(state.fav[0] || f.qs[4].a.team, 'All five'); buzz([20, 50, 20, 50, 60]); }
  render(); scrollTo({ top: 0, behavior: 'instant' });
}
const fiveShareText = (f, run) => `TipoffTalk: Did you watch? ${dayName(dayBefore(f.day), { month: 'short', day: 'numeric' })}\n${fiveScore(f)}/5 ${f.a.map((s, i) => (fiveRight(f.qs[i], s) ? '🟩' : '⬛')).join('')}${run > 1 ? `\n${run} days running` : ''}\ntipofftalk.com/#play/five`;

/* Your calls, marked. The newest night you called with every game settled. */
function callsNight(picks = PLAY.picks, today = gameDay(), graded = HABIT.graded) {
  const nights = {};
  for (const [id, p] of Object.entries(picks)) if (DAY_KEY.test(p.date) && teamData(p.pick)) (nights[p.date] ||= []).push({ id, ...p });
  const day = Object.keys(nights).sort().reverse().find(k => nights[k].some(p => p.won) && (nights[k].every(p => p.won) || (k < today && graded)));
  if (!day) return null;
  const list = nights[day].filter(p => p.won), w = list.filter(p => p.won === p.pick).length;
  return { day, list, w, l: list.length - w };
}
const callsNew = () => { const n = callsNight(); return n && n.day > habitData().seen && dayGap(n.day, gameDay()) <= 7 ? n : null; };
const nightName = day => ({ 0: 'Tonight', 1: 'Last night' })[dayGap(day, gameDay())] || dayName(day);
function callsBlock(n) {
  return `<section class="block five-home">${headline('Your calls are in', { lines: 2, max: 170 })}<p class="call-logos">${n.list.slice(0, 8).map(p => img(logo(p.pick), 'mark', teamNick(p.pick))).join('')}</p><p class="line"><a class="make" href="#play/last">See how you did</a></p></section>`;
}
const CALL_STEP = 480;
function callsPage() {
  const n = callsNight();
  if (!n) return `${pageTop('Your calls', '<p class="say">Nothing marked yet. Call a game before it tips and the result shows up here.</p><p class="line"><a class="make" href="#play/picks">Call tonight</a></p>')}`;
  if (HABIT.reveal?.day !== n.day) { HABIT.reveal = { day: n.day, at: habitData().seen >= n.day || calm() ? 0 : Date.now() + 350 }; }
  if (habitData().seen < n.day) habitSave(d => { d.seen = n.day; });
  const at = HABIT.reveal.at, all = picksRecord(), t = callsTally(n, at);
  setTimeout(callsTick, 60);
  return `<section class="block first"><p class="kicker">${esc(nightName(n.day))}, you went</p><h1 class="calls-tally" id="calls-tally" aria-label="${n.w} right, ${n.l} wrong">${t.w}-${t.l}</h1></section>
<ol class="calls" style="${since(at)}">${n.list.map((p, i) => { const ok = p.won === p.pick, foe = p.pick === p.home ? p.away : p.home; return `<li class="${ok ? 'yes' : 'no'}" style="${teamStyle(p.pick)};--i:${i}"><a href="#game/${esc(p.id)}">${img(logo(p.pick), 'mark')}<b>${esc(teamShort(p.pick))}<small>${ok ? 'Beat' : 'Lost to'} the ${esc(teamData(foe) ? teamShort(foe) : 'other team')}</small></b><i>${ok ? 'Yes' : 'No'}</i></a></li>`; }).join('')}</ol>
<section class="block tight"><p class="say">${all.w}-${all.l} all time.</p><p class="line"><button class="make" id="calls-share">Share your night</button></p><p id="calls-said" class="shared" role="status"></p></section>${habitAfter('last')}`;
}
/* How many are turned over by now, and the score so far. */
const callsTally = (n, at, now = Date.now()) => { const open = n.list.slice(0, Math.max(0, Math.floor((now - at) / CALL_STEP) + (now >= at ? 1 : 0))); return { open: open.length, w: open.filter(p => p.won === p.pick).length, l: open.filter(p => p.won !== p.pick).length }; };
function callsTick() {
  clearTimeout(HABIT.timer);
  const el = $('#calls-tally'), n = el && callsNight(); if (!n || !HABIT.reveal) return;
  const t = callsTally(n, HABIT.reveal.at), text = `${t.w}-${t.l}`;
  if (el.textContent !== text) { const up = t.w > Number(el.textContent.split('-')[0]); el.textContent = text; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); buzz(up ? 22 : 50); }
  if (t.open < n.list.length) HABIT.timer = setTimeout(callsTick, 80);
  else if (HABIT.reveal.at && !HABIT.reveal.done) { HABIT.reveal.done = true; if (n.l === 0 && n.w > 1) setTimeout(() => { sweep(state.fav[0] || n.list[0].pick, `${n.w} for ${n.w}`); buzz([20, 50, 20, 50, 60]); }, 450); }
}

/* What your team did while you were away. Shown on your first day back when they've played at least twice. */
function awayFrom(before, code, games, seed) {
  if (!before || before.team !== code) return null;
  const played = (games || []).filter(g => phase(g) === 'post' && Date.parse(g.date) + 9e6 > before.at && sides(g).length === 2 && sides(g).some(s => s.code === code)).map(g => { const me = sides(g).find(s => s.code === code), them = sides(g).find(s => s !== me && s.code !== code); return { id: g.id, date: g.date, me, them }; });
  if (played.length < 2) return null;
  const w = played.filter(g => g.me.won).length;
  return { day: before.day, played, w, l: played.length - w, was: before.seed, now: seed || 0 };
}
function awayBlock() {
  const code = state.fav[0], a = code && awayFrom(habitData().before, code, TEAM_PAGES[code]?.games, Number(state.standings?.[code]?.playoffSeed));
  if (!a) return '';
  const far = dayGap(a.day, gameDay()) > 6, moved = a.was && a.now && a.was !== a.now;
  return `<section class="block five-home" style="${teamStyle(code)}">${headline(`Since ${esc(dayName(a.day, far ? { month: 'short', day: 'numeric' } : undefined))}`, { lines: 1, max: 170 })}<div class="stats">${bigStat(`${a.w}-${a.l}`, `${teamShort(code)} while you were out`)}${moved ? bigStat(ordinal(a.now), `In the ${teamData(code)[2]}. Was ${ordinal(a.was)}`) : ''}</div>
<ul class="results">${a.played.slice(-5).reverse().map(g => `<li><a class="${g.me.won ? 'won' : ''}" href="#game/${esc(g.id)}"><i>${g.me.won ? 'W' : 'L'}</i><b>${g.me.score}-${g.them.score}</b><span>${g.me.home ? 'vs' : 'at'} ${esc(teamShort(g.them.code))}</span><small>${esc(gameDate(g.date))}</small></a></li>`).join('')}</ul></section>`;
}
/* Today's visit, and the last one before today. */
function habitVisit() {
  const day = gameDay(), team = state.fav[0] || '', seed = Number(state.standings?.[team]?.playoffSeed) || 0;
  habitSave(d => {
    if (d.visit && d.visit.day < day) d.before = d.visit;
    const same = d.visit?.day === day && d.visit.team === team;
    d.visit = { day, at: Date.now(), team, seed: seed || (same ? d.visit.seed : 0) };
  });
}

/* Countdowns. One timer keeps every one on the page right. */
/* When the next set of questions opens: 4 in the morning Eastern, when the last game is long over. */
function nextFiveAt(now = Date.now()) {
  const today = gameDay(new Date(now)); let lo = now, hi = now + 26 * 36e5;
  while (hi - lo > 1000) { const mid = (lo + hi) / 2; if (gameDay(new Date(mid)) === today) lo = mid; else hi = mid; }
  return Math.round(hi / 60000) * 60000;
}
function inTime(ms) { const m = Math.max(1, Math.ceil(ms / 60000)), h = Math.floor(m / 60), d = Math.floor(h / 24); return d ? `${d} ${d > 1 ? 'days' : 'day'}` : h ? `${h}h ${m % 60}m` : `${m}m`; }
const countdown = at => `<b data-until="${at}">${inTime(at - Date.now())}</b>`;
function nextTip() {
  const open = (state.today || []).filter(canPick).sort((a, b) => Date.parse(a.date) - Date.parse(b.date)), mine = open.find(g => sides(g).some(s => s.code === state.fav[0])), g = mine || open[0];
  if (g) return { g, words: mine ? `${teamShort(state.fav[0])} tip` : `${sides(g).map(s => teamShort(s.code)).join(' at ')}` };
  const later = (TEAM_PAGES[state.fav[0]]?.games || []).find(x => phase(x) === 'pre' && Date.parse(x.date) > Date.now());
  return later ? { g: later, words: `${teamShort(state.fav[0])} tip` } : null;
}
function comingUp() {
  const tip = nextTip(), five = nextFiveAt(), calls = Object.values(PLAY.picks).some(p => p.date === gameDay() && !p.won);
  return `<ul class="coming">${tip ? `<li><a href="#game/${esc(tip.g.id)}"><span>${esc(tip.words)}</span>${countdown(Date.parse(tip.g.date))}</a></li>` : ''}<li><span>Next five questions${calls ? ', calls marked' : ''}</span>${countdown(five)}</li></ul>`;
}

/* The run: a big number and your last seven days. */
function runBlock(title = '') {
  const days = habitData().days, today = gameDay(), r = habitRun(days), week = [6, 5, 4, 3, 2, 1, 0].map(n => dayBefore(today, n));
  return `<div class="run" style="${teamStyle(state.fav[0])}">${title}<div class="stats">${bigStat(r.run, r.run === 1 ? 'Day played' : 'Days running')}${r.best > r.run ? bigStat(r.best, 'Your best') : ''}</div>
<ol class="week">${week.map(d => `<li class="${dayCounts(days[d]) ? 'on' : ''}"><i></i><small>${dayName(d, { weekday: 'narrow' })}</small><span class="sr">${dayName(d)}: ${dayCounts(days[d]) ? 'played' : 'not played'}</span></li>`).join('')}</ol><p class="note">Miss a day and your run holds. Miss two in a row and it starts over.${HABIT.mem ? " This browser won't let us save it, though." : ''}</p></div>`;
}

/* What's left today, in order. */
function habitLeft(skip) {
  const d = habitData().days[gameDay()] || {}, left = [];
  if (d.five === undefined && !(HABIT.down && !fiveToday())) left.push('five');
  if (d.who === undefined && whoPool().length) left.push('who');
  if (!d.calls && (state.today || []).some(canPick)) left.push('calls');
  return left.filter(x => x !== skip);
}
const LEFT_LINK = { five: ['#play/five', 'Did you watch?'], who: ['#play/who', 'Who is that?'], calls: ['#play/picks', 'Call tonight'] };
/* The end of each game: your run, one next thing to do, and when to come back. */
function habitAfter(from) {
  const next = habitLeft(from)[0];
  return `<section class="block">${runBlock()}${next ? `<p class="line"><a class="make" href="${LEFT_LINK[next][0]}">Next: ${LEFT_LINK[next][1]}</a></p>` : ''}${comingUp()}</section>`;
}
function habitNext(tag = 'h2') {
  const next = habitLeft()[0];
  if (next === 'five') { const f = fiveToday(); return f ? (f.a.length < 5 ? fiveAsk(f, tag, true) : '') : `<section class="block five-home five-wait">${headline('Did you watch?', { lines: 2, max: 118, tag })}<p class="say">Loading last night.</p></section>`; }
  if (next === 'who') { const g = whoGame(), a = g && whoPool().find(p => p.id === g.answer); return a && g.round === 1 && !whoOver(g) ? `<section class="slide star who hidden-man" style="--team:#d0112b;--trim:#fff">${img(bigPhoto(leaguePlayer(a.name)?.nba || 0), 'cutout', 'Mystery player', a.head)}<i class="rise"></i><div class="copy">${headline('Who is that?', { lines: 1, max: 190, tag })}<p class="say">Today's player. Six guesses${g.tries.length ? `, ${g.tries.length} used` : ''}.</p><p class="line"><a class="make" href="#play/who">Guess</a></p></div></section>` : ''; }
  if (next === 'calls') { const open = state.today.filter(canPick), g = nextTip().g; return `<section class="block five-home">${headline('Call tonight', { lines: 1, max: 200, tag })}${pickCard(g, true)}<p class="say">Tap who wins. We mark it when it's final.</p><p class="line"><a href="#play/picks">${open.length > 1 ? `All ${open.length} games` : 'Your calls'}</a></p></section>`; }
  if (!Object.keys(habitData().days || {}).length) return ''; // never played, so there's nothing to be done with
  return `<section class="block five-home">${runBlock(headline('Done for today', { lines: 2, max: 170, tag }))}${comingUp()}</section>`;
}
/* Home. Pass in what normally opens the page. Someone who has been here before gets what's waiting for them first; a new visitor sees the site first. */
function habitHome(opener = '') {
  const d = habitData(), today = gameDay(), back = !!d.before || Object.keys(d.days).some(k => k < today && dayCounts(d.days[k]));
  if (!back) return opener + habitNext();
  const calls = callsNew(), waiting = calls ? callsBlock(calls) : habitLeft()[0] === 'five' ? habitNext() : '';
  return `${waiting ? `<div class="waiting">${waiting}</div>` : ''}${awayBlock()}${opener}${waiting && !calls ? '' : habitNext()}`;
}
/* The top of the Play page: the next thing to do, then how today went. */
function habitHub() {
  const d = habitData().days[gameDay()] || {}, f = fiveToday(), n = callsNight(), mine = (state.today || []).filter(g => PLAY.picks[g.id]).length, r = picksRecord();
  const rows = [['play/five', 'Did you watch?', d.five !== undefined ? `${d.five} of 5` : f?.a.length ? `${f.a.length} of 5 answered` : 'Five questions on last night.'],
    ['play/who', 'Who is that?', d.who === undefined ? 'A mystery player and six guesses.' : d.who === 0 ? 'Gave up. Play another any time.' : d.who === 7 ? 'He got away. Play another any time.' : `Got it in ${d.who}. Play another any time.`],
    ['play/picks', 'Call it', [mine ? `${mine} called tonight` : 'Pick tonight\'s winners', r.w + r.l ? `${r.w}-${r.l} all time` : ''].filter(Boolean).join('. ') + '.'],
    ['play/duel', 'Who has more?', load('tt-duel-best', 0) ? `Your best is ${load('tt-duel-best', 0)} in a row.` : 'Two players, one stat. How long can you last?'],
    ['play/dropped', 'Who dropped it?', load('tt-dropped-best', 0) ? `Your best is ${load('tt-dropped-best', 0)} in a row.` : 'A 50-point night with the name taken off. Who was it?']];
  return `<div class="hub">${habitNext('h1')}</div><section class="block">${habitLeft().length ? runBlock() : ''}</section><section class="block">${toolLinks(rows)}${n ? `<p class="line"><a href="#play/last">${esc(nightName(n.day))}: ${callsNew() ? 'your calls are in' : `you went ${n.w}-${n.l}`}</a></p>` : ''}<p class="note">Your scores stay on this phone or computer. No accounts, no money, just bragging rights.</p></section>`;
}
const HABIT_PAGES = { five: fivePage, last: callsPage };

/* These run after the games' own buttons have done their work (play.js loads first). */
document.addEventListener('click', e => {
  const b = e.target.closest('button'), d = b?.dataset; if (!b) return;
  if (d.five) fiveAnswer(d.five);
  else if (b.id === 'five-next') fiveNext();
  else if (b.id === 'five-share') { const f = fiveToday(); if (f) shareText(fiveShareText(f, habitRun(habitData().days).run), $('#five-said')); }
  else if (b.id === 'calls-share') { const n = callsNight(); if (n) shareText(`TipoffTalk: I called ${n.w} of ${n.list.length} on ${dayName(n.day)}\n${n.list.map(p => (p.won === p.pick ? '🟩' : '⬛')).join('')}\ntipofftalk.com/#play/picks`, $('#calls-said')); }
  else if (d.game) { const day = gameDay(), any = (state.today || []).some(g => PLAY.picks[g.id]); habitSave(x => { const t = (x.days[day] ||= {}); if (any) t.calls = true; else delete t.calls; }); if (any) buzz(18); }
  else if (d.duel && PLAY.duel?.pick) { const right = PLAY.duel.next > 0; buzz(right ? [18, 40, 28] : 60); }
  else if (d.guess || b.id === 'who-show') {
    const g = PLAY.guess; if (!g || !whoOver(g)) return;
    const won = g.tries.includes(g.answer), man = playMen().find(p => p.id === g.answer);
    if (g.round === 1) { habitSave(x => { (x.days[g.day] ||= {}).who ??= won ? g.tries.length : g.shown ? 0 : 7; }); render(); }
    if (won && man) { sweep(man.team, g.tries.length === 1 ? 'First try' : `Got it in ${g.tries.length}`); buzz([20, 50, 20, 50, 60]); }
  }
});
/* Another tab changed something: use its copy, so neither tab writes over the other. */
addEventListener('storage', e => {
  if (document.readyState === 'loading') return; // another tab saved something before this one finished loading. It reads the saved copy when it draws.
  if (e.key === 'tt-picks') PLAY.picks = goodPicks(load('tt-picks', {}));
  else if (e.key === 'tt-who') PLAY.guess = null;
  else if (e.key !== 'tt-habit' && e.key !== null) return;
  if (!HABIT.open) habitDraw();
});
async function habitCheck() {
  $$('[data-until]').forEach(el => { const left = Number(el.dataset.until) - Date.now(); el.textContent = left > 0 ? inTime(left) : 'Now'; });
  if (document.hidden) return;
  habitVisit(); fiveLoad();
  if (state.today && gradeWith(state.today)) habitDraw();
  if (!HABIT.graded) { const was = !!callsNew(); await gradePicks(); HABIT.graded = true; if (!!callsNew() !== was) habitDraw(); }
}
/* The page and its feeds start in app.js, which runs before this. */
addEventListener('DOMContentLoaded', () => { habitCheck(); setInterval(habitCheck, 20000); document.addEventListener('visibilitychange', habitCheck); });
