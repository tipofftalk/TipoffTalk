/* Leveled up: who scored more this month than he did before it, and who had the best month. The totals come from
   our server, which adds up ESPN's game logs. Every slide in the carousel is the same graphic a player's Form tab makes. */
const LEVEL = { data: null, at: 0, busy: null, down: false };
const LEVEL_NOT = { games: 6, before: 5, pts: 12, up: 1.5, shot: 1 }; // what it takes to be on the list
async function loadLevels() {
  if (LEVEL.busy) return LEVEL.busy;
  if (LEVEL.data && Date.now() - LEVEL.at < 60 * 6e4) return;
  LEVEL.busy = (async () => { try { const d = await fetchJSON('/api/months'); if (d.season !== SEASON || !d.players) throw 0; Object.assign(LEVEL, { data: d, down: false }); } catch { LEVEL.down = !LEVEL.data; } LEVEL.at = Date.now(); })().finally(() => { LEVEL.busy = null; if (state.page === 'levelup') render(); });
  await LEVEL.busy;
}
/* Averages from totals: { n, mins, pts, reb, ast, ts } */
function levelAvg(t, keys = LEVEL.data.keys) {
  const v = k => t[keys.indexOf(k)], n = v('n'), tries = v('fga') + .44 * v('fta'); if (!n) return null;
  return { n, mins: v('mins') / n, pts: v('pts') / n, reb: v('reb') / n, ast: v('ast') / n, ts: tries ? 100 * v('pts') / (2 * tries) : 0 };
}
const levelMinus = (a, b) => a.map((x, i) => x - b[i]), levelPlus = list => list.reduce((a, b) => a.map((x, i) => x + b[i]));
/* His games in the window, and his games this season before it. */
function levelSpan(p, when) {
  const now = p[when], past = Object.keys(p).filter(k => /^\d{4}-\d{2}$/.test(k) && k < when).map(k => p[k]); if (!now) return null;
  return { now: levelAvg(now), then: when === 'last10' ? levelAvg(levelMinus(p.all, now)) : past.length ? levelAvg(levelPlus(past)) : null };
}
/* view 'up': scoring is up and his shooting held. view 'best': most points, rebounds and assists. */
function levelRows(when, view = 'up', people = SAV.currentData) {
  const by = new Map(people.map(p => [p.id, p])), out = [];
  for (const [id, spans] of Object.entries(LEVEL.data?.players || {})) {
    const p = by.get(id), s = p && levelSpan(spans, when); if (!s?.now || s.now.n < LEVEL_NOT.games) continue;
    const { now, then } = s, up = then ? now.pts - then.pts : 0;
    if (view === 'best') out.push({ p, now, then, sort: now.pts + now.reb + now.ast });
    else if (then && then.n >= LEVEL_NOT.before && now.pts >= LEVEL_NOT.pts && up >= LEVEL_NOT.up && now.ts >= then.ts - LEVEL_NOT.shot) out.push({ p, now, then, up, sort: up });
  }
  return out.sort((a, b) => b.sort - a.sort || b.now.pts - a.now.pts);
}
const levelMonth = m => dayName(m + '-15', { month: 'long' });
const levelWhen = when => (when === 'last10' ? 'Last 10 games' : `In ${levelMonth(when)}`);
/* Newest first. A month shows up once enough players have played six games in it. */
function levelWindows(view = 'best') {
  const all = Object.values(LEVEL.data?.players || {}), months = [...new Set(all.flatMap(p => Object.keys(p)))].filter(k => /^\d{4}-\d{2}$/.test(k)).sort().reverse();
  return [...months.filter(m => all.filter(p => p[m]?.[0] >= LEVEL_NOT.games).length >= 60), ...(all.some(p => p.last10) ? ['last10'] : [])].filter(w => view === 'best' || levelRows(w).length >= 3);
}
const levelPick = (when, view) => { const list = levelWindows(view); return { when: list.includes(when) ? when : list[0], view: view === 'best' ? 'best' : 'up' }; };
const levelValue = (x, view) => (view === 'best' ? x.sort.toFixed(1) : '+' + x.up.toFixed(1));
function levelSmall(x, view) {
  if (view === 'best') return `${x.now.pts.toFixed(1)} points, ${x.now.reb.toFixed(1)} rebounds, ${x.now.ast.toFixed(1)} assists`;
  const more = Math.round(x.now.mins - x.then.mins);
  return `${x.then.pts.toFixed(1)} to ${x.now.pts.toFixed(1)} a night${more >= 5 ? `, ${more} more minutes` : ''}`;
}
function levelPage() {
  queueMicrotask(loadLevels);
  if (!LEVEL.data || !SAV.currentData.length) return pageTop('Leveled up', LEVEL.down ? '<p class="say">This list isn\'t loading right now.</p><p class="line"><button id="level-retry">Try again</button></p>' : statsWait('Adding up everyone\'s games'));
  const { when, view } = levelPick(...location.hash.split('/').slice(1)); if (!when) return pageTop('Leveled up', '<p class="say">Too early. This starts once players have six games in a month.</p>');
  const rows = levelRows(when, view), top = rows[0], link = (w, v, l, on) => `<a href="#levelup/${w}${v === 'best' ? '/best' : ''}"${on ? ' aria-current="true"' : ''}>${esc(l)}</a>`;
  const picks = `<div class="block level-pick"><div class="pick">${link(when, 'up', 'Leveled up', view === 'up')}${link(when, 'best', 'Best overall', view === 'best')}</div><div class="pick">${levelWindows(view).map(w => link(w, view, w === 'last10' ? 'Last 10' : levelMonth(w), w === when)).join('')}</div>${top ? `<p class="line">${makeButton('levelup', { when, view }, 'Make the post')}</p>` : ''}</div>`;
  if (!top) return pageTop('Leveled up') + picks + '<p class="say block">Nobody made this list.</p>';
  const unit = view === 'best' ? 'points, rebounds<br>and assists' : 'points a night';
  return `<section class="slide star short" style="${teamStyle(top.p.team)}">${img(logo(top.p.team), 'crest')}${cutout(top.p)}<i class="rise"></i><div class="copy"><p class="kicker">${view === 'best' ? 'Best' : 'Leveled up'} ${levelWhen(when).toLowerCase().replace(/^in (.)/, (m, c) => 'in ' + c.toUpperCase())}</p><a href="#savant/${esc(top.p.id)}/form">${headline(esc(top.p.name), { lines: 2, max: heroMax(), tag: 'h1' })}</a><div class="mega"><b>${levelValue(top, view)}</b><small>${unit}</small></div></div></section>
${picks}<ol class="ranks">${rows.slice(0, 30).map((x, i) => manRow({ n: i + 1, code: x.p.team, name: x.p.name, p: x.p, value: levelValue(x, view), small: levelSmall(x, view), calm: true, href: `#savant/${x.p.id}/form` })).join('')}</ol>
<div class="block"><p class="note">${view === 'best' ? 'Points, rebounds and assists a game, added together.' : 'Points a game against his games this season before that. To make it he needs 12 a night, and his true shooting can\'t have dropped more than a point.'} Six games or more. Stats: ESPN.${LEVEL.data.missing ? ` ${LEVEL.data.missing} players' games didn't load.` : ''}</p></div>${moreLinks(['rookies', 'awards', 'check'])}`;
}
if (typeof GRAPHICS !== 'undefined') GRAPHICS.levelup = async a => {
  await loadLevels(); if (!LEVEL.data) throw Object.assign(new Error("This list isn't loading right now."), { friendly: true });
  const { when, view } = levelPick(a.when, a.view), rows = needRows(levelRows(when, view), 'Nobody made this list yet.'), many = ['5', '9', '19'].includes(a.n) ? a.n : '9', slides = rows.slice(0, Number(many)), plain = view === 'best' ? `Best ${levelWhen(when).replace(/^[IL]/, c => c.toLowerCase())}` : 'Who leveled up', h = pickHead(a, view === 'best' ? [] : [plain, `${lastName(rows[0].p.name)} leveled up`], plain);
  return {
    name: `${view === 'best' ? 'best' : 'leveled-up'}-${when}`, heads: h,
    options: [['view', view, [['up', 'Leveled up'], ['best', 'Best overall']]], ['when', when, levelWindows(view).map(w => [w, w === 'last10' ? 'Last 10' : levelMonth(w)])], ['n', many, [['5', '5 players'], ['9', '9 players'], ['19', '19 players']]]],
    roll: [['levelup', { ...a, when, view }], ...slides.map(x => ['form', { id: x.p.id, y: SEASON, pick: when, look: 'full', plain: true }])],
    paint: view === 'up' ? leapCard(rows[0].p, { title: h.head, sub: levelWhen(when), big: '+' + rows[0].up.toFixed(1), words: ['points', 'a game'], rows: rows.slice(1, 5).map(x => [x.p.name, '+' + x.up.toFixed(1)]), note: `${levelSmall(rows[0], view)}. ESPN, ${shortDate(Date.parse(LEVEL.data.asOf))}  ·  @tipofftalk` }) : listCard({ title: h.head, sub: view === 'best' ? 'Points, rebounds and assists a game' : `${levelWhen(when)}. Points a game, up from before`, rows: rows.slice(0, 8).map(x => ({ code: x.p.team, name: x.p.name, p: x.p, value: levelValue(x, view), small: levelSmall(x, view) })), note: `6 games or more. Stats: ESPN, ${shortDate(Date.parse(LEVEL.data.asOf))}  ·  @tipofftalk` }),
  };
};
document.addEventListener('click', e => { if (e.target.closest('#level-retry')) { LEVEL.at = 0; LEVEL.down = false; render(); } });
