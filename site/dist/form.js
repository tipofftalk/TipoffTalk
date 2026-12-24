/* The Form tab on player pages: numbers for the last 5, 10 or 15 games, the trend chart, and a graphic of each. */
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
/* The latest n games against every game before them. Needs at least 5 earlier games to say anything. */
function trendRead(rows, key, n) {
  const g = formRows(rows), now = sumGames(g.slice(0, n))?.[key], earlier = g.slice(n), before = earlier.length >= 5 ? sumGames(earlier)[key] : null;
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
  if (line.length < 3) return `<section class="block"><h2 class="mid">The trend</h2>${pick}<p class="note">He needs at least ${n + 2} games with this stat to draw a ${n}-game trend.</p></section>`;
  const season = sumGames(rows)[key], s = trendScale([...line.map(r => r.value), season]), W = 360, H = 236, L = 34, R = 14, T = 14, B = 30;
  const x = i => L + i / (line.length - 1) * (W - L - R), y = v => T + (s.max - v) / (s.max - s.min) * (H - T - B), last = line.at(-1), f = v => savFmt(v, pct);
  PLAYER.trendAt = { line, x: line.map((_, i) => x(i)), y: line.map(r => y(r.value)), W, f };
  const tag = labelSpot(PLAYER.trendAt.x, PLAYER.trendAt.y, y(season), { left: L + 2, right: W - R, top: 0, bottom: H - B, width: 86, height: 12 });
  return `<section class="block trend"><h2 class="mid">${read.word || 'The trend'}</h2>${pick}
<div class="mega"><b>${f(read.now)}</b><small>${esc(words).replace(' ', '<br>')}</small></div>
${read.before === null ? `<p class="say">That's his last ${n} games.</p>` : `<p class="say">That's his last ${n} games. It was ${f(read.before)} in the ${read.games} games before that.</p>`}
<p class="trend-read" id="trend-read" aria-live="polite">${n}-game average. Touch the line to see any stretch.</p>
<svg class="trend-svg" viewBox="0 0 ${W} ${H}" role="img" tabindex="0" aria-label="${esc(`${p.name}, ${words}, ${n}-game average. Starts at ${f(line[0].value)}, now ${f(last.value)}. Season ${f(season)}.`)}">
${s.ticks.map(t => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}"/><text class="tick" x="${L - 7}" y="${y(t) + 4}" text-anchor="end">${Number.isInteger(t) ? t : t.toFixed(1)}</text>`).join('')}
<line class="season" x1="${L}" x2="${W - R}" y1="${y(season)}" y2="${y(season)}"/>
<path class="run" d="M${line.map((r, i) => `${x(i).toFixed(1)} ${y(r.value).toFixed(1)}`).join('L')}"/>
<text class="season-name" x="${tag.x}" y="${tag.y}">Season ${f(season)}</text>
<circle class="end" cx="${x(line.length - 1)}" cy="${y(last.value)}" r="6"/>
<line class="cross" y1="${T}" y2="${H - B}" hidden/><circle class="spot" r="6" hidden/>
<text class="tick" x="${L}" y="${H - 8}">${esc(shortDate(line[0].to + 'T12:00:00'))}</text><text class="tick" x="${W - R}" y="${H - 8}" text-anchor="end">${esc(shortDate(last.to + 'T12:00:00'))}</text></svg>
<p class="line"><button id="trend-card">Download the chart</button></p><p class="note" id="trend-say" role="status"></p>
<details><summary>Every number</summary><div class="table-wrap"><table><thead><tr><th>Game</th><th>That game</th><th>${n}-game average</th></tr></thead><tbody>${[...line].reverse().map(r => `<tr><td>${esc(shortDate(r.to + 'T12:00:00'))} ${r.away ? 'at' : 'vs'} ${esc(r.opponent)}</td><td>${f(r.one)}</td><td><strong>${f(r.value)}</strong></td></tr>`).join('')}</tbody></table></div></details>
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
  return formRows(log.rows).length ? splitSection(p) + trendSection(p, log.rows) + savRecentTable(p) : '<div class="block"><p class="say">No games this season yet.</p></div>';
}

/* Graphics */
const SPLIT_TITLES = { home: 'At home', road: 'On the road', wins: 'In wins', losses: 'In losses' };
const splitTitle = ([key, label, games]) => (/^last/.test(key) ? `${label} games` : SPLIT_TITLES[key] || `In ${label}`) + (/^last/.test(key) ? '' : ` (${games.length} ${games.length === 1 ? 'game' : 'games'})`);
const formCard = (p, title, s, all, note) => async k => {
  const [base, trim] = TEAM_COLORS[p.team] || ['#161616', '#fff'], [face, badge] = await Promise.all([facePhoto(p), loadPhoto(logo(p.team))]);
  k.x.fillStyle = base; k.x.fillRect(0, 0, 1080, 1440); k.ghost(badge, 540, 380, 1100, .3); k.photo(face, 540, 730, 690);
  k.fade(500, 730, base + '00', base); k.fade(730, 1440, base, '#000');
  k.tall(p.name, 540, 790, 136, { max: 880, align: 'center' }); k.tall(title, 540, 880, 72, { max: 880, align: 'center', color: trim });
  [[s.pts, 'points'], [s.reb, 'rebounds'], [s.ast, 'assists']].forEach(([v, l], i) => { const at = [250, 590, 850][i]; k.tall(savFmt(v), at, 1062, i ? 138 : 186, { align: 'center' }); k.small(l, at, 1102, 25, { align: 'center', color: trim }); });
  [['ts', 'true shooting'], ['fg', 'field goals'], ['three', 'from three']].forEach(([key, l], i) => { const at = [250, 540, 830][i]; k.tall(savFmt(s[key], true), at, 1186, 66, { align: 'center' }); k.small(l, at, 1212, 20, { align: 'center' }); k.small(`Season ${savFmt(all[key], true)}`, at, 1236, 17, { align: 'center', color: 'rgba(255,255,255,.72)' }); });
  k.small(note, 540, 1268, 18, { align: 'center', color: 'rgba(255,255,255,.72)', max: 860 });
};
const trendCard = (p, { line, read, season, key, n, note }) => async k => {
  const [base, trim] = TEAM_COLORS[p.team] || ['#161616', '#fff'], [face, badge] = await Promise.all([facePhoto(p), loadPhoto(logo(p.team))]), [, words, pct] = TRENDS[key], f = v => savFmt(v, pct), x = k.x;
  x.fillStyle = base; x.fillRect(0, 0, 1080, 1440); k.ghost(badge, 760, 330, 900, .26); k.photo(face, 770, 640, 600); k.fade(430, 640, base + '00', base); k.fade(640, 1440, base, '#000');
  const [one, two] = (read.word || `Last ${n}`).split(/ (?=\S+$)/);
  k.tall(one, 84, 370, 170, { max: 560 }); k.tall(two || '', 84, 545, 210, { max: 560, color: trim }); k.small(p.name, 84, 602, 40, { max: 620 });
  const big = k.tall(f(read.now), 84, 790, 180, { max: 460 }); k.small(`${words}, last ${n}`, 84, 832, 27, { max: 470 });
  if (read.before !== null) { const at = Math.max(600, 84 + big.width + 70); k.tall(f(read.before), at, 790, 104, { max: 984 - at, color: 'rgba(255,255,255,.72)' }); k.small(`the ${read.games} games before`, at, 832, 27, { max: 984 - at, color: 'rgba(255,255,255,.72)' }); }
  const L = 140, R = 972, T = 884, B = 1192, s = trendScale([...line.map(r => r.value), season]), px = i => L + i / (line.length - 1) * (R - L), py = v => T + (s.max - v) / (s.max - s.min) * (B - T);
  s.ticks.forEach(t => { x.fillStyle = 'rgba(255,255,255,.16)'; x.fillRect(L, py(t), R - L, 1.5); k.small(Number.isInteger(t) ? t : t.toFixed(1), L - 14, py(t) + 7, 20, { align: 'right', color: 'rgba(255,255,255,.72)' }); });
  x.lineJoin = x.lineCap = 'round'; const path = () => { x.beginPath(); line.forEach((r, i) => (i ? x.lineTo(px(i), py(r.value)) : x.moveTo(px(i), py(r.value)))); };
  x.setLineDash([12, 9]); x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = 3; x.beginPath(); x.moveTo(L, py(season)); x.lineTo(R, py(season)); x.stroke(); x.setLineDash([]);
  path(); x.strokeStyle = '#fff'; x.lineWidth = 8; x.stroke();
  x.beginPath(); x.arc(px(line.length - 1), py(line.at(-1).value), 15, 0, 7); x.fillStyle = trim; x.fill(); x.lineWidth = 6; x.strokeStyle = '#000'; x.stroke();
  x.lineWidth = 7; x.strokeStyle = 'rgba(0,0,0,.75)'; x.font = '21px "Tipoff Label"'; const label = `SEASON ${f(season)}`, tag = labelSpot(line.map((_, i) => px(i)), line.map(r => py(r.value)), py(season), { left: L + 6, right: R, top: T - 30, bottom: B, width: x.measureText(label).width, height: 22 }); x.strokeText(label, tag.x, tag.y); k.small(label, tag.x, tag.y, 21);
  k.small(shortDate(line[0].to + 'T12:00:00'), L, 1226, 20, { color: 'rgba(255,255,255,.72)' }); k.small(shortDate(line.at(-1).to + 'T12:00:00'), R, 1226, 20, { align: 'right', color: 'rgba(255,255,255,.72)' });
  k.small(note, 540, 1266, 18, { align: 'center', color: 'rgba(255,255,255,.72)', max: 860 });
};
function saveForm() {
  const p = savPlayer(SAV.player), rows = currentLog(p.id), list = splitList(rows), on = list.find(x => x[0] === PLAYER.split) || list[0], games = on[2];
  return saveCard(`${p.name}-${on[1]}`, formCard(p, splitTitle(on), sumGames(games), sumGames(rows), `Per game, ${windowDates({ from: games.at(-1).date, to: games[0].date })}. Stats: ESPN  ·  @tipofftalk`), t => { $('#form-say').textContent = t; });
}
function saveTrend() {
  const p = savPlayer(SAV.player), rows = currentLog(p.id), n = formWindow(), key = TRENDS[PLAYER.trend] ? PLAYER.trend : 'ts';
  return saveCard(`${p.name}-${TRENDS[key][0]}-trend`, trendCard(p, { line: trendLine(rows, key, n), read: trendRead(rows, key, n), season: sumGames(rows)[key], key, n, note: `${n}-game average. Stats: ESPN  ·  @tipofftalk` }), t => { $('#trend-say').textContent = t; });
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.trend) { PLAYER.trend = b.dataset.trend; render(); }
  else if (b.id === 'form-card') saveForm();
  else if (b.id === 'trend-card') saveTrend();
});
