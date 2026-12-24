/* Extra player page sections: splits, season shot chart, career arc, same-age comparison. */
const PLAYER = { split: 'last5', shots: {}, shotCount: 5, career: {}, careerStat: 'avgPoints', age: 0 };
const currentLog = id => { const l = SAV.logs[`${SAV.year}-${id}`]; return l?.state === 'ready' ? l.rows : null; };

/* Averages come from totals across the chosen games. */
function sumGames(rows) {
  const g = rows.filter(r => r.played), t = k => g.reduce((n, r) => n + (r[k] || 0), 0), n = g.length, tries = t('fga') + .44 * t('fta');
  return n ? { n, mins: t('mins') / n, pts: t('pts') / n, reb: t('reb') / n, ast: t('ast') / n, stl: t('stl') / n, blk: t('blk') / n, fg: t('fga') ? 100 * t('fgm') / t('fga') : null, three: t('tha') ? 100 * t('thm') / t('tha') : null, ts: tries ? 100 * t('pts') / (2 * tries) : null } : null;
}
function splitList(rows) {
  const g = rows.filter(r => r.played), months = [...new Set(g.map(r => r.date.slice(0, 7)))].sort();
  return [
    ...[5, 10, 15].filter(n => g.length >= n).map(n => ['last' + n, `Last ${n}`, g.slice(0, n)]),
    ['home', 'Home', g.filter(r => r.home)], ['road', 'Road', g.filter(r => r.away)], ['wins', 'Wins', g.filter(r => r.result === 'W')], ['losses', 'Losses', g.filter(r => r.result === 'L')],
    ...months.map(m => [m, dayName(m + '-15', { month: 'long' }), g.filter(r => r.date.startsWith(m))]),
  ].filter(x => x[2].length);
}
function splitSection(p) {
  const rows = currentLog(p.id);
  if (!rows?.length) return '';
  const list = splitList(rows), on = list.find(x => x[0] === PLAYER.split) || list[0], s = sumGames(on[2]), all = sumGames(rows);
  const gap = (v, base, unit = '') => { if (!Number.isFinite(v) || !Number.isFinite(base)) return ''; const d = Math.round(v * 10) / 10 - Math.round(base * 10) / 10; return Math.abs(d) < .05 ? 'Same as season' : `${d > 0 ? 'Up' : 'Down'} ${Math.abs(d).toFixed(1)}${unit} on the season`; };
  const last = /^last/.test(on[0]) ? `${shortDate(on[2].at(-1).date + 'T12:00:00')} to ${shortDate(on[2][0].date + 'T12:00:00')}. ` : '';
  return `<section class="block"><h2 class="mid">Recent form</h2><div class="pick scroll" data-keep="splits" role="group" aria-label="Split">${list.map(([k, l]) => `<button data-split="${k}" aria-pressed="${k === on[0]}">${esc(l)}</button>`).join('')}</div>
<div class="mega"><b>${savFmt(s.pts)}</b><small>Points<br>a game</small></div><p class="gap">${gap(s.pts, all.pts)}</p>
<div class="stats">${bigStat(savFmt(s.reb), 'Rebounds')}${bigStat(savFmt(s.ast), 'Assists')}${bigStat(savFmt(s.ts, true), 'True shooting')}${bigStat(savFmt(s.three, true), 'From three')}${bigStat(savFmt(s.mins), 'Minutes')}</div>
<p class="note">${s.n} ${s.n === 1 ? 'game' : 'games'} played. ${last}Games missed aren't counted.${s.n < 5 ? ' That is a small sample.' : ''}</p><p class="line"><button id="form-card">Download the graphic</button></p><p class="note" id="form-say" role="status"></p></section>`;
}

/* CBA Article XXIX, Section 6: a game counts at 20 minutes, plus up to two games of 15 to 20 minutes. */
function awardGames(rows) { const g = rows.filter(r => r.played); return g.filter(r => r.mins >= 20).length + Math.min(2, g.filter(r => r.mins >= 15 && r.mins < 20).length); }
function gamesLeft(code) { const s = state.standings?.[code]; return s ? 82 - Number(s.wins) - Number(s.losses) : null; }
function awardLine(p) {
  const rows = SAV.year === 2027 && currentLog(p.id), left = gamesLeft(p.team);
  if (!rows || left === null || p.mpg < 15) return '';
  const counted = awardGames(rows), spare = counted + left - 65;
  return `<section class="block"><h2 class="mid">The 65-game rule</h2><div class="mega"><b>${spare < 0 ? 'Out' : spare}</b><small>${spare < 0 ? 'of the running<br>for awards' : `more ${spare === 1 ? 'miss' : 'misses'}<br>allowed`}</small></div><p class="note">${counted} of ${rows.filter(r => r.played).length} games count so far. MVP and All-NBA need 65 games of 20 minutes or more, and two games of 15 to 20 minutes can count. Season-ending injuries have a separate rule at 62 games. <a href="#awards">See everyone</a></p></section>`;
}

/* Season shot chart, put together from each game's play-by-play. Only loads when asked. */
async function loadShots(id, count) {
  const rows = currentLog(id)?.filter(r => r.played) || [], store = (PLAYER.shots[id] ||= { games: {} });
  store.loading = true; render();
  const todo = rows.slice(0, count).filter(r => !store.games[r.id]);
  for (let i = 0; i < todo.length; i += 4) await Promise.all(todo.slice(i, i + 4).map(async r => { try { store.games[r.id] = shotsIn(await fetchJSON(`${api}/summary?event=${r.id}`)).filter(s => s.player === id); } catch {} }));
  store.loading = false; store.count = count;
  if (state.page === 'savant') render();
}
function shotLogSection(p) {
  const rows = currentLog(p.id)?.filter(r => r.played);
  if (!rows?.length) return '';
  const store = PLAYER.shots[p.id], options = [[5, 'Last 5'], [10, 'Last 10'], [82, 'Full season']].filter(([n]) => n === 82 || rows.length > n);
  const buttons = `<div class="pick" role="group" aria-label="Games">${options.map(([n, l]) => `<button data-shots="${n}" aria-pressed="${store?.count === n && !store.loading}">${l}</button>`).join('')}</div>`;
  let body = '<p class="say">Pick a window to load the shots.</p>';
  if (store?.loading) body = '<p class="wait">Loading shots</p>';
  else if (store?.count) {
    const window = rows.slice(0, store.count), got = window.filter(r => store.games[r.id]), shots = got.flatMap(r => store.games[r.id]), tries = got.reduce((n, r) => n + (r.fga || 0), 0);
    body = shots.length ? `<div class="court-wrap">${court(shots)}<div>${zoneStats(shots)}<p class="note">${shots.length} shots from the play-by-play of ${got.length} ${got.length === 1 ? 'game' : 'games'}. The box scores list ${tries} attempts.${got.length < window.length ? ` ${window.length - got.length} didn't load.` : ''} Spots are from ESPN, to the nearest foot.</p></div></div>` : '<p class="note">No shot locations for these games.</p>';
  }
  return `<section class="block"><h2 class="mid">Shot chart</h2>${buttons}${body}</section>`;
}
const shotZone = s => (s.three ? (s.y <= 9 && Math.abs(s.x - 25) >= 21 ? 'Corner threes' : 'Other threes') : Math.hypot(s.x - 25, s.y) <= 4 ? 'At the rim' : Math.abs(s.x - 25) <= 8 && s.y <= 14 ? 'In the paint' : 'Mid-range');
function zoneStats(shots) {
  return `<ul class="zones">${['At the rim', 'In the paint', 'Mid-range', 'Corner threes', 'Other threes'].map(z => { const l = shots.filter(s => shotZone(s) === z), m = l.filter(s => s.made).length; return `<li><b>${l.length ? Math.round(m / l.length * 100) + '%' : '0'}</b><span>${z}</span><small>${m} for ${l.length}</small></li>`; }).join('')}</ul>`;
}

/* Career: one row per season. When a player was traded, ESPN's combined row is used. */
const CAREER_STATS = [['avgPoints', 'Points'], ['avgRebounds', 'Rebounds'], ['avgAssists', 'Assists'], ['threePointFieldGoalPct', '3PT %'], ['avgMinutes', 'Minutes']];
async function loadCareer(id) {
  if (PLAYER.career[id]) return;
  PLAYER.career[id] = { loading: true };
  try {
    const base = 'https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/athletes/' + encodeURIComponent(id);
    const [stats, bio] = await Promise.all([fetchJSON(base + '/stats?region=us&lang=en'), fetchJSON(base + '?region=us&lang=en')]);
    PLAYER.career[id] = { seasons: careerSeasons(stats, bio.athlete?.displayDOB), draft: bio.athlete?.displayDraft || '' };
  } catch { PLAYER.career[id] = { error: true, seasons: [] }; }
  if (state.page === 'savant') render();
}
/* Age on February 1 of the season, the usual basketball convention. dob is month/day/year. */
function seasonAge(dob, year) { const m = String(dob || '').match(/^(\d+)\/(\d+)\/(\d{4})$/); if (!m || m[1] > 12) return null; return year - m[3] - (Number(m[1]) > 2 || (Number(m[1]) === 2 && Number(m[2]) > 1) ? 1 : 0); }
function careerSeasons(d, dob) {
  const c = (d.categories || []).find(x => x.name === 'averages'), by = new Map();
  for (const s of c?.statistics || []) { if (s.stats[0] === '-') continue; const old = by.get(s.season.year); if (!old || !s.teamId) by.set(s.season.year, s); }
  return [...by.values()].sort((a, b) => a.season.year - b.season.year).map(s => ({ year: s.season.year, label: `${s.season.year - 1}-${String(s.season.year).slice(-2)}`, team: teamById(s.teamId)?.[0] || '', age: seasonAge(dob, s.season.year), ...Object.fromEntries(c.names.map((n, i) => [n, /-/.test(s.stats[i]) ? s.stats[i] : Number(s.stats[i])])) }));
}
function careerSection(p) {
  const c = PLAYER.career[p.id];
  if (!c) { queueMicrotask(() => loadCareer(p.id)); return ''; }
  if (c.loading || c.error || c.seasons.length < 2) return '';
  const k = PLAYER.careerStat, label = CAREER_STATS.find(x => x[0] === k)[1], list = c.seasons.filter(s => Number.isFinite(s[k])), max = Math.max(...list.map(s => s[k])) || 1, best = list.reduce((a, b) => (b[k] > a[k] ? b : a), list[0]);
  if (!best) return `<section class="block"><h2 class="mid">Career arc</h2><div class="pick scroll" data-keep="career" role="group" aria-label="Stat">${CAREER_STATS.map(([v, l]) => `<button data-career="${v}" aria-pressed="${v === k}">${l}</button>`).join('')}</div><p class="note">Not counted in his day.</p></section>`;
  return `<section class="block"><h2 class="mid">Career arc</h2><div class="pick scroll" data-keep="career" role="group" aria-label="Stat">${CAREER_STATS.map(([v, l]) => `<button data-career="${v}" aria-pressed="${v === k}">${l}</button>`).join('')}</div>
<div class="mega"><b>${best[k].toFixed(1)}</b><small>Career best<br>${esc(best.label)}</small></div>
<div class="arc" style="--n:${list.length}" role="img" aria-label="${esc(label)} by season: ${list.map(s => `${s.label} ${s[k]}`).join(', ')}">${list.map(s => `<div class="${s === best ? 'peak' : ''}"><b>${s[k].toFixed(1)}</b><i style="height:calc((100% - 28px) * ${(s[k] / max).toFixed(4)})"></i><small>'${String(s.year).slice(-2)}</small></div>`).join('')}</div>
<p class="note">${esc(label)}${/Pct/.test(k) ? '' : ' a game'}, regular season. Labels show the year each season ends. ${c.draft ? `Drafted ${esc(c.draft)}.` : ''}</p></section>`;
}

/* Two players in the season they were the same age. */
function ageSection() {
  const a = savPlayer(SAV.player), b = savPlayer(SAV.opponent), ca = PLAYER.career[a?.id], cb = PLAYER.career[b?.id];
  if (!a || !b) return '';
  if (!ca || !cb) queueMicrotask(() => { if (a && !ca) loadCareer(a.id); if (b && !cb) loadCareer(b.id); });
  if (!ca?.seasons || !cb?.seasons) return '<section class="same-age"><h2 class="mid">At the same age</h2><p class="note">Loading careers</p></section>';
  const ages = ca.seasons.map(s => s.age).filter(x => x && cb.seasons.some(s => s.age === x));
  if (!ages.length) return '<section class="same-age"><h2 class="mid">At the same age</h2><p class="note">They have no NBA season at the same age.</p></section>';
  if (!ages.includes(PLAYER.age)) PLAYER.age = a.all && ages.includes(27) ? 27 : ages.at(-1);
  const x = ca.seasons.find(s => s.age === PLAYER.age), y = cb.seasons.find(s => s.age === PLAYER.age);
  return `<section class="same-age"><h2 class="mid">At the same age</h2><div class="pick scroll" data-keep="ages" role="group" aria-label="Age">${ages.map(n => `<button data-age="${n}" aria-pressed="${n === PLAYER.age}">${n}</button>`).join('')}</div>
<div class="face-names"><span>${esc(a.name)}<small>${esc(x.label)}</small></span><span>${esc(b.name)}<small>${esc(y.label)}</small></span></div>${faceOff(ageRows(x, y), a.name, b.name)}
<p class="line"><button id="age-card">Download the graphic</button></p><p class="note" id="age-say" role="status">Age on February 1 of that season. Eras, roles and minutes differ, so check the minutes.</p></section>`;
}
/* One stat for two players: [label, left text, right text, left leads, right leads, left value, right value].
   Nobody leads when a number is missing, the shown numbers are equal, or `fair` is false. */
const winRow = (label, a, b, f = v => savFmt(v), fair = true) => { const ok = fair && Number.isFinite(a) && Number.isFinite(b) && f(a) !== f(b); return [label, f(a), f(b), ok && a > b, ok && b > a, a, b]; };
const COMPARE_STATS = [['Points', 'ppg'], ['Rebounds', 'rpg'], ['Assists', 'apg'], ['Steals', 'spg'], ['Blocks', 'bpg'], ['True shooting', 'ts'], ['3PT %', 'threePct'], ['Free throw %', 'ftPct']];
function compareRows(a, b) {
  return (a.all ? [...COMPARE_STATS.slice(0, 5), ['Field goal %', 'fgPct'], ...COMPARE_STATS.slice(5)] : COMPARE_STATS).map(([label, key]) => {
    const m = SAV_METRICS.find(x => x.key === key), few = [a, b].filter(p => m && !p.wiki && Number.isFinite(p[key]) && !savMet(p, m)), gone = [a, b].filter(p => p.all && !Number.isFinite(p[key])), row = winRow(label, a[key], b[key], v => savFmt(v, !!m?.pct || key === 'fgPct'), !few.length);
    row.note = gone.length ? `${key === 'ts' ? 'No shot totals' : 'Not counted'} for ${gone.map(callName).join(', ')}` : few.length ? `Not enough shots: ${few.map(p => lastName(p.name)).join(', ')}` : ''; return row;
  });
}
/* Green has more, red has less. Bars start at the middle and their length is the real number. */
const faceOff = (rows, a, b) => `<ul class="face-off">${rows.map(r => { const [label, l, w, lw, rw, x, y] = r, top = Math.max(x, y, 0) || 1, side = (text, v, up, down, who) => `<div class="${up ? 'more' : down ? 'less' : 'even'}"><i style="width:${Number.isFinite(v) ? Math.max(0, v / top * 100).toFixed(1) : 0}%"></i><b>${text}</b><span class="sr">${esc(who)}${up ? ', more' : down ? ', less' : ''}</span></div>`; return `<li><h3>${label}${r.note ? `<small>${esc(r.note)}</small>` : ''}</h3>${side(l, x, lw, rw, a)}${side(w, y, rw, lw, b)}</li>`; }).join('')}</ul>`;
const tally = rows => [rows.filter(r => r[3]).length, rows.filter(r => r[4]).length];
const callName = p => (FIRST_NAMES.includes(p.name) ? p.name.split(' ')[0] : lastName(p.name));
const shortNames = (a, b) => (callName(a) === callName(b) ? [a.name, b.name] : [callName(a), callName(b)]);
const ageRows = (x, y) => [['Points', 'avgPoints'], ['Rebounds', 'avgRebounds'], ['Assists', 'avgAssists'], ['Steals', 'avgSteals'], ['Blocks', 'avgBlocks'], ['FG %', 'fieldGoalPct'], ['3PT %', 'threePointFieldGoalPct'], ['Minutes', 'avgMinutes'], ['Games', 'gamesPlayed']].map(([l, k]) => { const r = winRow(l, x[k], y[k], v => (k === 'gamesPlayed' ? String(v) : savFmt(v))); return ['Minutes', 'Games'].includes(l) ? [...r.slice(0, 3), false, false, ...r.slice(5)] : r; });
function compareCard() {
  const a = savPlayer(SAV.player), b = savPlayer(SAV.opponent), rows = compareRows(a, b);
  return saveCard(`${a.name}-vs-${b.name}`, versusCard({ ...a, sub: a.all ? a.span : `${a.gp} games` }, { ...b, sub: b.all ? b.span : `${b.gp} games` }, `${SAV.season} head to head`, rows, `Per game. Stats: ESPN${a.wiki || b.wiki ? ' and Wikipedia (CC BY-SA)' : ''}`), t => { $('#compare-say').textContent = t; });
}
function ageCard() {
  const a = savPlayer(SAV.player), b = savPlayer(SAV.opponent), x = PLAYER.career[a.id].seasons.find(s => s.age === PLAYER.age), y = PLAYER.career[b.id].seasons.find(s => s.age === PLAYER.age);
  return saveCard(`${a.name}-vs-${b.name}-age-${PLAYER.age}`, versusCard({ ...a, sub: x.label }, { ...b, sub: y.label }, `At age ${PLAYER.age}`, ageRows(x, y), 'Regular season, per game. Age on Feb 1. Stats: ESPN'), t => { $('#age-say').textContent = t; });
}
function topCard() {
  const col = SAV_COLUMNS.find(x => x[0] === SAV.sort), metric = SAV_METRICS.find(m => m.key === SAV.sort), name = { ppg: 'Points a game', rpg: 'Rebounds a game', apg: 'Assists a game', gp: 'Games played', mpg: 'Minutes a game' }[SAV.sort] || metric?.label || col[1];
  const who = [SAV.team !== 'all' ? SAV.team : '', SAV.pos !== 'all' ? SAV.pos : ''].filter(Boolean).join(' '), limits = [SAV.minPoints && `${SAV.minPoints}+ points a game`, SAV.minTS && `${SAV.minTS}%+ true shooting`, SAV.query && `search: ${SAV.query}`].filter(Boolean).join(', ');
  const rows = savFiltered().filter(p => Number.isFinite(p[SAV.sort])).slice(0, 10).map((p, i) => ({ n: i + 1, code: p.team, name: p.name, p, value: SAV.sort === 'gp' ? p.gp : savFmt(p[SAV.sort], !!metric?.pct) }));
  return saveCard(`top-10-${name}`, listCard({ title: name, sub: `${who || 'League'} ${SAV.direction === 'desc' ? 'leaders' : 'lowest'}, ${SAV.season}`, rows, note: `Min. ${SAV.year === 'all' ? '400 games' : SAV.min === 'rotation' ? '10 games, 15 minutes' : '5 games, 5 minutes'}${limits ? ', ' + limits : ''}. Stats: ESPN${SAV.year === 'all' ? ' and Wikipedia (CC BY-SA)' : ''}, ${shortDate(Date.now())}` }), t => { $('#top-say').textContent = t; });
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'), d = b?.dataset;
  if (!b) return;
  if (d.split) { PLAYER.split = d.split; render(); }
  else if (d.career) { PLAYER.careerStat = d.career; render(); }
  else if (d.age) { PLAYER.age = Number(d.age); render(); }
  else if (d.shots) loadShots(SAV.player, Number(d.shots));
  else if (b.id === 'compare-card') compareCard();
  else if (b.id === 'compare-link') shareText(new URL(savHash('compare'), location.href).href, $('#compare-say'));
  else if (b.id === 'age-card') ageCard();
  else if (b.id === 'top-card') topCard();
});
