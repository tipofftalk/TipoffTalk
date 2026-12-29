/* Game page: score by quarter, how it went, shot chart, team comparison, box score and receipts. */
const GAME_VIEW = { side: 0, player: '' };
async function loadGame(id) {
  if (state.game.id !== id) Object.assign(GAME_VIEW, { side: 0, player: '' });
  try { state.game = { id, data: await fetchJSON(`${api}/summary?event=${encodeURIComponent(id)}`, FEED_OK.game), at: Date.now() }; } catch { state.game = { id, error: true, data: state.game.id === id ? state.game.data : null, at: state.game.at }; }
  if (state.page === 'game' && state.arg === id) render();
}
const espnTeam = id => teamById(id)?.[0];
function boxRows(data) {
  return (data.boxscore?.players || []).map(t => {
    const st = t.statistics?.[0] || {}, labels = st.labels || [];
    return { code: espnTeam(t.team.id), labels, rows: (st.athletes || []).map(a => { const v = Object.fromEntries(labels.map((l, i) => [l, a.stats?.[i]])); return { id: String(a.athlete.id), name: a.athlete.displayName, short: a.athlete.shortName || a.athlete.displayName, head: a.athlete.headshot?.href, team: espnTeam(t.team.id), dnp: a.didNotPlay || !a.stats?.length, reason: a.reason, stats: a.stats || [], pts: v.PTS, reb: v.REB, ast: v.AST, fg: v.FG, three: v['3PT'], ft: v.FT, min: v.MIN, stl: v.STL, blk: v.BLK }; }) };
  });
}

/* What goes on a player's highlight: his good numbers, never an 0-4. The full box score still shows everything. */
const shotGood = (text, made, pct) => { const [m, a] = String(text || '').split('-').map(Number); return m >= made && a > 0 && m / a >= pct; };
const goodShooting = p => shotGood(p.fg, 1, .45);
function nightTop(p) { return [[p.pts, 'points'], ...[[p.reb, 'rebounds', 'rebound'], [p.ast, 'assists', 'assist']].filter(c => Number(c[0]) > 0).map(([n, many, one]) => [n, Number(n) === 1 ? one : many])]; }
function nightCells(p) {
  const extra = [[p.stl, 'steal'], [p.blk, 'block']].map(([n, l]) => [n, Number(n) === 1 ? l : l + 's']), out = [];
  if (goodShooting(p)) out.push([p.fg, 'field goals']);
  if (shotGood(p.three, 2, .35)) out.push([p.three, 'threes']);
  if (shotGood(p.ft, 2, .75)) out.push([p.ft, 'free throws']);
  for (const e of extra) if (Number(e[0]) >= 2 && out.length < 3) out.push(e);
  for (const e of extra) if (Number(e[0]) === 1 && out.length < 2) out.push(e);
  return [...out, ...(p.min ? [[p.min, 'minutes']] : [])];
}

/* Every field goal attempt with a spot on the floor. ESPN gives positions to the nearest foot, with the hoop at (25, 0). */
const shotsIn = data => (data?.plays || []).filter(p => p.shootingPlay && p.pointsAttempted !== 1 && !/free throw/i.test(p.type?.text || '') && Math.abs(p.coordinate?.x) <= 60 && p.coordinate.y > -6 && p.coordinate.y <= 90)
  .map(p => ({ x: p.coordinate.x, y: p.coordinate.y, made: !!p.scoringPlay, three: p.pointsAttempted === 3 || (p.scoringPlay && p.scoreValue === 3) || /three point/i.test(p.text || ''), team: espnTeam(p.team?.id), player: String(p.participants?.[0]?.athlete?.id || ''), text: p.text }));
function court(shots) {
  const seen = {};
  const dot = s => { const k = s.x + ',' + s.y, n = (seen[k] = (seen[k] || 0) + 1) - 1, x = s.x + (n % 3) * .55, y = Math.max(-1, Math.min(s.y, 45)) + 5 + Math.floor(n / 3) * .55; return s.made ? `<circle cx="${x}" cy="${y}" r=".95" class="hit"/>` : `<path d="M${x - .6} ${y - .6}l1.2 1.2m0-1.2l-1.2 1.2" class="miss"/>`; };
  const spots = [...shots].sort((a, b) => a.made - b.made).map(dot).join('');
  return `<svg class="court" viewBox="-1 -1 52 49" role="img" aria-label="${shots.filter(s => s.made).length} makes and ${shots.filter(s => !s.made).length} misses"><g class="lines"><path d="M0 0H50V47H0Z"/><path d="M17 0V19H33V0"/><circle cx="25" cy="19" r="6"/><path d="M22 4H28"/><circle cx="25" cy="5.2" r=".75"/><path d="M3 0V14A23.75 23.75 0 0 0 47 14V0"/><path d="M21 4V5.2A4 4 0 0 0 29 5.2V4"/></g>${spots}</svg>`;
}
function shotSplit(shots) {
  const near = s => Math.hypot(s.x - 25, s.y) <= 4, line = (label, list) => { const m = list.filter(s => s.made).length; return bigStat(`${m}-${list.length}`, label); };
  return `<div class="stats">${line('At the rim', shots.filter(s => !s.three && near(s)))}${line('Other twos', shots.filter(s => !s.three && !near(s)))}${line('Threes', shots.filter(s => s.three))}</div>`;
}
function shotSection(data, codes) {
  const all = shotsIn(data);
  if (all.length < 5) return '';
  const code = codes[GAME_VIEW.side], mine = all.filter(s => s.team === code), shooters = boxRows(data).find(t => t.code === code)?.rows.filter(p => mine.some(s => s.player === p.id)) || [];
  const shown = GAME_VIEW.player ? mine.filter(s => s.player === GAME_VIEW.player) : mine;
  return `<section class="block" style="${teamStyle(code)}">${headline('Shot chart', { lines: 1, max: 200 })}<div class="pick" role="group" aria-label="Team">${codes.map((c, i) => `<button data-shot-side="${i}" aria-pressed="${i === GAME_VIEW.side}">${esc(teamNick(c))}</button>`).join('')}</div>
<select id="shot-player" aria-label="Player"><option value="">Everyone</option>${shooters.map(p => `<option value="${p.id}" ${p.id === GAME_VIEW.player ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select><div class="court-wrap">${court(shown)}<div>${shotSplit(shown)}<p class="note">Filled dots went in. Spots are from ESPN, to the nearest foot.</p></div></div>${GAME_VIEW.player ? `<p class="line">${makeButton('gameshots', { id: state.game.id, who: GAME_VIEW.player })}</p>` : ''}</section>`;
}

/* Lead over time. Above the line the home team is ahead, below it the away team. */
function flowPoints(data) {
  const plays = (data.plays || []).filter(p => Number.isFinite(p.homeScore) && Number.isFinite(p.awayScore) && p.period?.number && /\d/.test(p.clock?.displayValue || ''));
  if (plays.length < 30) return null;
  const secs = p => { const [m, s] = p.clock.displayValue.includes(':') ? p.clock.displayValue.split(':').map(Number) : [0, Number(p.clock.displayValue)]; const n = p.period.number, len = n <= 4 ? 720 : 300; return (n <= 4 ? (n - 1) * 720 : 2880 + (n - 5) * 300) + len - (m * 60 + s); };
  const points = [[0, 0]]; for (const p of plays) { const t = Math.max(secs(p), points.at(-1)[0]), m = p.homeScore - p.awayScore; if (m !== points.at(-1)[1]) points.push([t, points.at(-1)[1]], [t, m]); }
  const last = Math.max(secs(plays.at(-1)), points.at(-1)[0]); points.push([last, points.at(-1)[1]]);
  const end = Math.max(2880, last), high = Math.max(...points.map(p => p[1])), low = Math.min(...points.map(p => p[1]));
  let changes = 0, sign = 0; for (const [, m] of points) if (m && Math.sign(m) !== sign) { if (sign) changes++; sign = Math.sign(m); }
  return { points, last, end, high, low, changes };
}
function gameFlow(data, away, home) {
  const f = flowPoints(data); if (!f) return '';
  const { points, last, end, high, low, changes } = f, [awayInk, homeInk] = chartInks(away, home), span = Math.max(high, -low, 6) * 1.12, X = t => (t / end * 100).toFixed(2), Y = m => (30 - m / span * 30).toFixed(2);
  const area = keep => `M0 30${points.map(([t, m]) => `L${X(t)} ${Y(keep(m))}`).join('')}L${X(last)} 30Z`;
  return `<section class="block">${headline('How it went', { lines: 1, max: 200 })}<div class="flow"><b style="color:${homeInk}">${esc(teamNick(home))} up</b><svg viewBox="0 0 100 60" preserveAspectRatio="none" role="img" aria-label="Lead through the game"><path d="${area(m => Math.max(m, 0))}" fill="${homeInk}"/><path d="${area(m => Math.min(m, 0))}" fill="${awayInk}"/>${[1, 2, 3, 4].map(q => `<path d="M${X(q * 720)} 0V60" class="tick"/>`).join('')}<path d="M0 30H100" class="zero"/></svg><b style="color:${awayInk}">${esc(teamNick(away))} up</b></div>
<div class="stats">${bigStat(high > 0 ? high : 0, `${teamShort(home)} biggest lead`)}${bigStat(low < 0 ? -low : 0, `${teamShort(away)} biggest lead`)}${bigStat(changes, 'Lead changes')}</div>${phase({ competitions: data.header?.competitions }) === 'post' ? `<p class="line">${makeButton('flow', { id: state.game.id }, 'Make this a graphic')}</p>` : ''}</section>`;
}
/* [[label, away, home, away leads, home leads]] */
function teamCompareRows(data, codes) {
  const sets = codes.map(c => record((data.boxscore?.teams || []).find(t => espnTeam(t.team.id) === c)?.statistics));
  const rows = [['fieldGoalPct', 'Field goal %'], ['threePointFieldGoalPct', 'Three-point %'], ['totalRebounds', 'Rebounds'], ['assists', 'Assists'], ['totalTurnovers', 'Turnovers', true], ['pointsInPaint', 'In the paint'], ['fastBreakPoints', 'Fast break']].filter(([k]) => sets.every(s => s[k] !== undefined && s[k] !== ''));
  return rows.length > 3 ? rows.map(([k, l, less]) => { const [a, b] = sets.map(s => Number(s[k])); return [l, sets[0][k], sets[1][k], less ? a < b : a > b, less ? b < a : b > a]; }) : null;
}
function teamCompare(data, codes) {
  const rows = teamCompareRows(data, codes);
  return rows ? `<section class="block"><h2 class="mid">Side by side</h2><table class="duel"><thead><tr><th>${esc(teamShort(codes[0]))}</th><th></th><th>${esc(teamShort(codes[1]))}</th></tr></thead><tbody>${rows.map(([l, a, b, up, down]) => `<tr><td class="${down ? 'dim' : ''}">${esc(a)}</td><th>${l}</th><td class="${up ? 'dim' : ''}">${esc(b)}</td></tr>`).join('')}</tbody></table></section>` : '';
}

/* Before tipoff: how each team is coming in, and who to watch. Nothing about odds. */
function comingIn(codes, comp) {
  const s = codes.map(c => state.standings?.[c]); if (!s.every(Boolean)) return '';
  const tv = [...new Set((comp?.broadcasts || []).map(b => b.media?.shortName || b.shortName).filter(Boolean))].slice(0, 3), move = v => (Number(v) > 0 ? '+' : '') + Number(v).toFixed(1);
  const rows = [['Record', x => x.overall], ['Last 10', x => x['Last Ten Games']], ['Streak', x => x.streak], ['Point margin', x => (Number.isFinite(Number(x.differential)) ? move(x.differential) : '')]].map(([l, f]) => [l, ...s.map(f)]).filter(r => r[1] && r[2]);
  const best = codes.map(c => SAV.currentData.filter(p => p.team === c && p.gp >= 10 && p.mpg >= 15 && hurtOf(p.name)?.kind !== 'out').sort((a, b) => b.ppg - a.ppg)[0]);
  return `<section class="block"><h2 class="mid">Coming in</h2><table class="duel"><thead><tr><th>${esc(teamShort(codes[0]))}</th><th></th><th>${esc(teamShort(codes[1]))}</th></tr></thead><tbody>${rows.map(([l, a, b]) => `<tr><td>${esc(a)}</td><th>${l}</th><td>${esc(b)}</td></tr>`).join('')}</tbody></table>${tv.length ? `<p class="line"><span>On ${esc(tv.join(', '))}</span></p>` : ''}</section>
${best.every(Boolean) ? `<section class="block"><h2 class="mid">Who to watch</h2></section><ol class="ranks">${best.map(p => manRow({ code: p.team, name: p.name, p, value: savFmt(p.ppg), tag: 'points', small: `${savFmt(p.rpg)} rebounds, ${savFmt(p.apg)} assists`, href: '#savant/' + p.id })).join('')}</ol>` : ''}`;
}
function gamePage() {
  const { id, data, error } = state.game;
  if (id !== state.arg || (!data && !error)) return '<section class="block first"><p class="wait">Loading the game</p></section>';
  if (!data) return `<div class="under-top"></div>${empty('Game not available', "ESPN's feed isn't answering for this one.")}`;
  const comp = data.header?.competitions?.[0], g = { id, date: comp?.date, timeValid: data.header?.timeValid, competitions: [comp] };
  const s = sides(g), codes = s.map(x => x.code);
  if (s.length < 2 || !codes.every(teamData)) return `<div class="under-top"></div>${empty('Game not available', 'This one is not a regular NBA matchup.')}`;
  const now = phase(g), ahead = s[0].score >= s[1].score ? s[0] : s[1], box = boxRows(data), best = box.flatMap(t => t.rows).filter(p => !p.dnp).sort((a, b) => b.pts - a.pts)[0];
  const told = now === 'post' ? gameStory(data) : null, story = told && [told, ...told.others].find(x => !x.player && x.kind !== 'score'); // the top scorer has his own spot below
  const title = now === 'pre' ? `${esc(teamNick(codes[0]))} at ${esc(teamNick(codes[1]))}` : story ? `${esc(story.head[0])}<br><em>${esc(story.head[1])}</em>` : now === 'post' ? `<em>${esc(teamNick(ahead.code))}</em> win` : esc(gameLabel(g));
  const quarters = s.map(x => (comp.competitors.find(c => espnTeam(c.team.id) === x.code)?.linescores || []).map(l => l.displayValue)), n = Math.max(...quarters.map(q => q.length), 0);
  const recent = now === 'in' ? (data.plays || []).filter(p => p.text).slice(-6).reverse() : [], hurt = now === 'pre' ? (data.injuries || []).filter(t => t.injuries?.length) : [], series = (data.seasonseries || []).find(x => x.type === 'season')?.summary;
  return `<section class="block first" style="${teamStyle(ahead.code)}">${headline(title, { lines: 2, max: 240, tag: 'h1' })}${story ? `<p class="tell">${esc(story.line)}</p>` : ''}${versus(g, true)}${error ? staleNote(state.game.at) : ''}
${n ? `<table class="quarters"><thead><tr><th></th>${Array.from({ length: n }, (_, i) => `<th>${i < 4 ? i + 1 : 'OT' + (i > 4 ? i - 3 : '')}</th>`).join('')}<th>T</th></tr></thead><tbody>${s.map((x, i) => `<tr><th>${esc(teamShort(x.code))}</th>${Array.from({ length: n }, (_, q) => `<td>${esc(quarters[i][q] ?? '')}</td>`).join('')}<td class="hot">${x.score}</td></tr>`).join('')}</tbody></table>` : ''}
<p class="line"><span>${esc(dayName(localDate(new Date(g.date)), { weekday: 'long', month: 'long', day: 'numeric' }))}</span>${codes.map(c => `<a href="#team/${c}">${esc(teamNick(c))}</a>`).join('')}</p>${series ? `<p class="note">${esc(series.replace(/^series tied/i, 'Season series: tied'))}</p>` : ''}<p class="line">${makeButton('game', { id }, now === 'pre' ? 'Make a matchup graphic' : 'Make a score graphic')}${shareButton()}</p></section>
${now === 'pre' ? comingIn(codes, comp) : ''}
${recent.length ? `<section class="block"><h2 class="mid">Just happened</h2><ul class="plays">${recent.map(p => `<li style="${teamStyle(espnTeam(p.team?.id))}"><i>${esc(p.clock?.displayValue)}</i>${esc(p.text)}<b>${p.scoringPlay ? `${p.awayScore}-${p.homeScore}` : ''}</b></li>`).join('')}</ul></section>` : ''}
${best ? `<section class="slide star short" style="${teamStyle(best.team)}">${img(logo(best.team), 'crest')}${cutout(best)}<i class="rise"></i><div class="copy"><p class="kicker">${now === 'post' ? 'Top scorer' : 'Leading all scorers'}</p><a href="#savant/${esc(best.id)}">${headline(esc(best.name), { lines: 2, max: 150 })}</a><div class="stats">${nightTop(best).map(([n, l]) => bigStat(n, l)).join('')}${goodShooting(best) ? bigStat(best.fg, 'Shooting') : ''}</div><p class="line">${makeButton('receipt', { id, who: best.id })}</p></div></section>` : ''}
${gameFlow(data, codes[0], codes[1])}${shotSection(data, codes)}${now === 'pre' ? '' : teamCompare(data, codes)}
${hurt.map(t => `<section class="block" style="${teamStyle(espnTeam(t.team.id))}"><h2 class="mid">${esc(teamNick(espnTeam(t.team.id)))}: ${outTitle(t.injuries).toLowerCase()}</h2><ul class="hurt">${t.injuries.map(i => `<li><b>${esc(i.athlete?.displayName)}</b><i>${esc(i.status)}</i></li>`).join('')}</ul></section>`).join('')}
${box.filter(t => t.rows.some(r => !r.dnp)).map(t => `<section class="block box" style="${teamStyle(t.code)}"><h2 class="mid">${esc(teamNick(t.code))}</h2><p class="line">${makeButton('receipt', { id, team: t.code }, 'Make a player graphic')}</p><div class="table" tabindex="0"><table><thead><tr><th>Player</th>${t.labels.map(l => `<th>${esc(l)}</th>`).join('')}</tr></thead><tbody>${t.rows.filter(r => !r.dnp).map(r => `<tr><th><a href="#savant/${esc(r.id)}">${esc(r.short)}</a></th>${r.stats.map((v, i) => `<td class="${t.labels[i] === 'PTS' ? 'hot' : ''}">${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${t.rows.some(r => r.dnp) ? `<p class="note">Didn't play: ${t.rows.filter(r => r.dnp).map(r => esc(r.short)).join(', ')}</p>` : ''}</section>`).join('')}
${now === 'pre' ? '<p class="note block">The box score, shot chart and game flow show up here after tipoff.</p>' : ''}`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'), d = b?.dataset;
  if (d?.shotSide) { GAME_VIEW.side = Number(d.shotSide); GAME_VIEW.player = ''; render(); }
});
document.addEventListener('change', e => { if (e.target.id === 'shot-player') { GAME_VIEW.player = e.target.value; render(); } });
