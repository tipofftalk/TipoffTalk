/* The Form tab on player pages: numbers for the last 5, 10 or 15 games, the trend chart, and the button for a graphic of each. */
/* key: [button, words after the number, percent?, how big a change has to be before we call it a trend] */
const TRENDS = {
  ts: ['Efficiency', 'true shooting', true, 4], pts: ['Points', 'points a game', false, 3], fg: ['Field goals', 'from the field', true, 4],
  three: ['Threes', 'from three', true, 5], reb: ['Rebounds', 'rebounds a game', false, 1.5], ast: ['Assists', 'assists a game', false, 1.5],
};
const formRows = rows => rows.filter(r => r.played && Number.isFinite(r.pts));
const formWindow = () => Number(/^last(\d+)$/.exec(PLAYER.split)?.[1]) || 5;

/* One point per game, starting at game n: the average of that game and the n - 1 before it. Oldest first. */
function trendLine(rows, key, n) {
  const g = formRows(rows).reverse(), out = [];
  for (let i = n - 1; i < g.length; i++) { const value = sumGames(g.slice(i - n + 1, i + 1))[key]; if (Number.isFinite(value)) out.push({ value, from: g[i - n + 1].date, to: g[i].date, opponent: g[i].opponent, away: g[i].away, one: sumGames([g[i]])[key] }); }
  return out;
}
/* Shots needed on each side before a shooting change gets a word. 1 for 1 from three is 100%, and it isn't a hot streak.
   key: [shots needed, how to count them, what to call them] */
const TREND_SHOTS = { three: [20, r => r.tha || 0, 'threes'], fg: [40, r => r.fga || 0, 'shots'], ts: [40, r => (r.fga || 0) + .44 * (r.fta || 0), 'shots'] };
function trendShort(key, recent, earlier) {
  const [need, count, what] = TREND_SHOTS[key] || [], games = earlier.length; if (!need) return '';
  const tries = l => l.reduce((n, r) => n + count(r), 0), taken = l => l.reduce((n, r) => n + ((key === 'three' ? r.tha : r.fga) || 0), 0), few = [recent, ...(games >= 5 ? [earlier] : [])].filter(l => tries(l) < need);
  return few.length ? `Not enough ${what} to call it a trend. He took ${taken(recent)} in his last ${recent.length} games${few.includes(earlier) ? ` and ${taken(earlier)} in the ${games} before` : ''}.` : '';
}
/* The latest n games against every game before them. Needs at least 5 earlier games, and enough shots, to say anything. */
function trendRead(rows, key, n) {
  const g = formRows(rows), now = sumGames(g.slice(0, n))?.[key], earlier = g.slice(n), before = earlier.length >= 5 ? sumGames(earlier)[key] : null, few = g.length < n ? '' : trendShort(key, g.slice(0, n), earlier);
  if (few) return { now, before, games: earlier.length, word: '', few };
  if (g.length < n || !Number.isFinite(now) || !Number.isFinite(before)) return { now, before: null, games: earlier.length, word: '' };
  const d = Math.round(now * 10) / 10 - Math.round(before * 10) / 10;
  return { now, before, games: earlier.length, d, word: d >= TRENDS[key][3] ? 'Trending up' : d <= -TRENDS[key][3] ? 'Trending down' : 'Holding steady' };
}
function trendScale(values) {
  const lo = Math.min(...values), hi = Math.max(...values), step = [.5, 1, 2, 5, 10, 20, 25, 50].find(s => (hi - lo) / s <= 4) || 50;
  const min = Math.max(0, Math.floor(lo / step) * step), max = Math.max(min + step, Math.ceil(hi / step) * step), ticks = [];
  for (let t = min; t <= max + .001; t += step) ticks.push(t);
  return { min, max, ticks };
}
const windowDates = r => (r.from === r.to ? '' : `${shortDate(r.from + 'T12:00:00')} to `) + shortDate(r.to + 'T12:00:00');
/* Finds the emptiest spot along the season line for its label, so the two never overlap. Distances are in the chart's own units. */
function labelSpot(xs, ys, lineY, { left, right, top, bottom, width, height }) {
  let best = null;
  for (const above of [true, false]) for (let at = left; at <= right - width; at += (right - width - left) / 12 || 1) {
    const t = above ? lineY - height - 4 : lineY + 4, b = t + height; if (t < top || b > bottom) continue;
    let gap = Infinity;
    for (let i = 1; i < xs.length; i++) for (let k = 0; k <= 6; k++) { const px = xs[i - 1] + (xs[i] - xs[i - 1]) * k / 6, py = ys[i - 1] + (ys[i] - ys[i - 1]) * k / 6; gap = Math.min(gap, Math.hypot(Math.max(at - px, 0, px - at - width), Math.max(t - py, 0, py - b))); }
    if (!best || gap > best.gap + .5) best = { gap, x: at, y: above ? lineY - 6 : lineY + height + 2 };
  }
  return best || { x: left, y: lineY - 6 };
}

function trendSection(p, rows) {
  const n = formWindow(), key = TRENDS[PLAYER.trend] ? PLAYER.trend : 'ts', [, words, pct] = TRENDS[key], line = trendLine(rows, key, n), read = trendRead(rows, key, n);
  const pick = `<div class="pick scroll" data-keep="trend" role="group" aria-label="Stat">${Object.entries(TRENDS).map(([k, t]) => `<button data-trend="${k}" aria-pressed="${k === key}">${t[0]}</button>`).join('')}</div>`;
  // On a handful of shots the line only jumps between 0 and 100, so there's nothing worth drawing
  if (read.few && formRows(rows).slice(0, n).reduce((t, r) => t + TREND_SHOTS[key][1](r), 0) < TREND_SHOTS[key][0] / 2) return `<section class="block"><h2 class="mid">The trend</h2>${pick}<p class="say">${read.few}</p></section>`;
  if (line.length < 3) return `<section class="block"><h2 class="mid">The trend</h2>${pick}<p class="note">He needs at least ${n + 2} games with this stat to draw a ${n}-game trend.</p></section>`;
  const season = sumGames(rows)[key], s = trendScale([...line.map(r => r.value), season]), W = 360, H = 236, L = 34, R = 14, T = 14, B = 30;
  const x = i => L + i / (line.length - 1) * (W - L - R), y = v => T + (s.max - v) / (s.max - s.min) * (H - T - B), last = line.at(-1), f = v => savFmt(v, pct);
  PLAYER.trendAt = { line, x: line.map((_, i) => x(i)), y: line.map(r => y(r.value)), W, f };
  const tag = labelSpot(PLAYER.trendAt.x, PLAYER.trendAt.y, y(season), { left: L + 2, right: W - R, top: 0, bottom: H - B, width: 86, height: 12 });
  return `<section class="block trend"><h2 class="mid">${read.word || 'The trend'}</h2>${pick}
${read.few ? `<p class="say">${read.few}</p>` : `<div class="mega"><b>${f(read.now)}</b><small>${esc(words).replace(' ', '<br>')}</small></div>`}
${read.few ? '' : read.before === null ? `<p class="say">That's his last ${n} games.</p>` : `<p class="say">That's his last ${n} games. It was ${f(read.before)} in the ${read.games} games before that.</p>`}
<p class="trend-read" id="trend-read" aria-live="polite">${n}-game average. Touch the line to see any stretch.</p>
<svg class="trend-svg" viewBox="0 0 ${W} ${H}" role="img" tabindex="0" aria-label="${esc(`${p.name}, ${words}, ${n}-game average. Starts at ${f(line[0].value)}, now ${f(last.value)}. Season ${f(season)}.`)}">
${s.ticks.map(t => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}"/><text class="tick" x="${L - 7}" y="${y(t) + 4}" text-anchor="end">${Number.isInteger(t) ? t : t.toFixed(1)}</text>`).join('')}
<line class="season" x1="${L}" x2="${W - R}" y1="${y(season)}" y2="${y(season)}"/>
<path class="run" d="M${line.map((r, i) => `${x(i).toFixed(1)} ${y(r.value).toFixed(1)}`).join('L')}"/>
<text class="season-name" x="${tag.x}" y="${tag.y}">Season ${f(season)}</text>
<circle class="end" cx="${x(line.length - 1)}" cy="${y(last.value)}" r="6"/>
<line class="cross" y1="${T}" y2="${H - B}" hidden/><circle class="spot" r="6" hidden/>
<text class="tick" x="${L}" y="${H - 8}">${esc(shortDate(line[0].to + 'T12:00:00'))}</text><text class="tick" x="${W - R}" y="${H - 8}" text-anchor="end">${esc(shortDate(last.to + 'T12:00:00'))}</text></svg>
${read.few ? '' : `<p class="line">${makeButton('trend', { id: p.id, y: SAV.year, key, n }, 'Make this chart a graphic')}</p>`}
<details><summary>Every number</summary><div class="table-wrap"><table><thead><tr><th>Game</th><th>That game</th><th>${n}-game average</th></tr></thead><tbody>${[...line].reverse().map(r => `<tr><td>${esc(shortDate(r.to + 'T12:00:00'))} ${r.away ? 'at' : 'vs'} ${esc(r.opponent)}</td><td>${pct || !Number.isFinite(r.one) ? f(r.one) : Math.round(r.one)}</td><td><strong>${f(r.value)}</strong></td></tr>`).join('')}</tbody></table></div></details>
<p class="note">${key === 'ts' ? 'True shooting is scoring efficiency with threes and free throws counted. ' : ''}${n === 5 ? 'Five games is a small sample, so check Last 10 too.' : `Averages use the totals from all ${n} games.`}${formRows(rows).length > p.gp ? ` This includes his ${shortDate(formRows(rows)[0].date + 'T12:00:00')} game, which ESPN hasn't added to his season averages yet.` : ''}</p></section>`;
}
function trendPoint(i) {
  const t = PLAYER.trendAt, svg = $('.trend-svg'); if (!t || !svg) return;
  i = Math.max(0, Math.min(t.line.length - 1, i)); t.at = i;
  const cross = svg.querySelector('.cross'), spot = svg.querySelector('.spot');
  cross.setAttribute('x1', t.x[i]); cross.setAttribute('x2', t.x[i]); spot.setAttribute('cx', t.x[i]); spot.setAttribute('cy', t.y[i]);
  cross.removeAttribute('hidden'); spot.removeAttribute('hidden');
  $('#trend-read').textContent = `${windowDates(t.line[i])}: ${t.f(t.line[i].value)}`;
}
const trendTouch = e => {
  const svg = e.target.closest?.('.trend-svg'), t = PLAYER.trendAt; if (!svg || !t) return;
  const box = svg.getBoundingClientRect(), at = (e.clientX - box.left) / box.width * t.W;
  trendPoint(t.x.reduce((best, v, i) => (Math.abs(v - at) < Math.abs(t.x[best] - at) ? i : best), 0));
};
document.addEventListener('pointermove', trendTouch); document.addEventListener('pointerdown', trendTouch);
document.addEventListener('keydown', e => {
  if (!e.target.closest?.('.trend-svg') || !/^Arrow(Left|Right)$/.test(e.key)) return;
  e.preventDefault(); const t = PLAYER.trendAt; trendPoint((t.at ?? t.line.length - 1) + (e.key === 'ArrowLeft' ? -1 : 1));
});

function formTab(p) {
  const log = SAV.logs[savLogKey()];
  if (!log || log.state === 'loading') return '<p class="wait">Loading his games</p>';
  if (log.state === 'error') return '<div class="block"><p class="say">His game log didn\'t load.</p><p class="line"><button id="sav-log-retry">Try again</button></p></div>';
  return formRows(log.rows).length ? splitSection(p) + lastFive(p) + part(() => atAge(p)) + trendSection(p, log.rows) : '<div class="block"><p class="say">No games this season yet.</p></div>';
}

/* How a split is named on its graphic */
const SPLIT_TITLES = { season: 'This season', home: 'At home', road: 'On the road', wins: 'In wins', losses: 'In losses' };
const splitTitle = ([key, label, games]) => (/^last/.test(key) ? `${label} games` : SPLIT_TITLES[key] || `In ${label}`) + (/^last/.test(key) ? '' : ` (${games.length} ${games.length === 1 ? 'game' : 'games'})`);
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.trend) { PLAYER.trend = b.dataset.trend; render(); }
});
