/* The Board: streaks still alive and players about to pass somebody. Also the one line that says why a big night matters.
   Every line is counted from ESPN's game logs or career totals. If we can't count it, it isn't here. */
const BOARD = { logs: null, at: 0, busy: null, triples: null };

/* [id, "straight ___", test, shortest run worth showing] */
const RUN_KINDS = [
  ['p40', '40-point games', r => r.pts >= 40, 2], ['p30', '30-point games', r => r.pts >= 30, 3], ['p25', 'games with 25+ points', r => r.pts >= 25, 6], ['p20', 'games with 20+ points', r => r.pts >= 20, 12],
  ['td', 'triple-doubles', r => tens(r) >= 3, 2], ['dd', 'double-doubles', r => tens(r) >= 2, 6], ['ast', 'games with 10+ assists', r => r.ast >= 10, 5],
  ['three3', 'games with 3+ threes', r => r.thm >= 3, 7], ['three', 'games with a three', r => r.thm >= 1, 30], ['blk', 'games with 2+ blocks', r => r.blk >= 2, 7],
];
const tens = r => ['pts', 'reb', 'ast', 'stl', 'blk'].filter(k => Number(r[k]) >= 10).length;
const ran = rows => rows.filter(r => r.played && Number.isFinite(r.pts)); // newest first, games he played in only
/* His best live run this season, or null. Games he sat out don't end it. */
function bestRunOf(rows) {
  const games = ran(rows), runs = RUN_KINDS.map(([id, label, ok, min]) => { let n = 0; while (n < games.length && ok(games[n])) n++; return { id, label, n, worth: n / min }; }).filter(r => r.worth >= 1);
  return runs.sort((a, b) => b.worth - a.worth)[0] || null;
}
const teamRuns = (st = state.standings || {}) => Object.values(st).map(s => { const m = /^([WL])(\d+)$/.exec(s.streak || ''); return m && Number(m[2]) >= 4 ? { code: s.code, won: m[1] === 'W', n: Number(m[2]), record: s.overall } : null; }).filter(Boolean).sort((a, b) => b.n - a.n);

/* Career totals: every season through last year from our all-timers file, plus this season so far. */
const CHASE_STATS = [['points', 13, 'pts', 'ppg', 5000], ['assists', 9, 'ast', 'apg', 1000], ['rebounds', 8, 'reb', 'rpg', 2500], ['threes', 4, 'threeM', '', 500]];
function chaseRows(raw = ALL_TIME.raw, now = SAV.currentData) {
  if (!raw?.players || raw.through !== seasonName(SEASON - 1)) return []; // the file has moved on, so adding this season would count it twice
  const season = new Map(now.map(p => [p.id, p])), out = [];
  for (const [word, at, key, avg, round] of CHASE_STATS) {
    const list = raw.players.filter(p => p.t && Number.isFinite(p.t[at]) && (word !== 'threes' || p.first >= 1980)).map(p => ({ p, cur: season.get(p.id), total: p.t[at] + (season.get(p.id)?.[key] || 0) })).sort((a, b) => b.total - a.total);
    list.forEach((x, i) => {
      if (!x.cur || x.cur.gp < 8) return; const rate = avg ? x.cur[avg] : x.cur.threeM / x.cur.gp; if (!(rate > 0)) return;
      const up = list.slice(0, i).reverse().find(y => y.total > x.total), gap = up && up.total - x.total + 1, mile = Math.ceil((x.total + 1) / round) * round, togo = mile - x.total;
      const add = (need, extra, worth) => { const games = Math.ceil(need / rate); if (games <= 6) out.push({ p: x.cur, word, need, games, total: x.total, worth: worth - games * 3, ...extra }); };
      if (up && i <= 60) add(gap, { past: up.p.name, retired: !up.cur }, 90 - i);
      const floor = { points: 10000, assists: 5000, rebounds: 7500, threes: 1000 }[word]; if (mile >= floor) add(togo, { mile }, 45 + 40 * mile / { points: 40000, assists: 12000, rebounds: 15000, threes: 3500 }[word]);
    });
  }
  const seen = new Set(); return out.sort((a, b) => b.worth - a.worth).filter(c => !seen.has(c.p.id + c.word) && seen.add(c.p.id + c.word));
}
const chaseWords = c => (c.past ? `to pass ${c.past} in career ${c.word}` : `to reach ${c.mile.toLocaleString('en-US')} career ${c.word}`);

/* Triple-doubles aren't in our file, so ESPN's own count is used for the two men at the top of the list. */
async function loadTriples() {
  const count = async id => { const d = await fetchJSON(`https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/athletes/${id}/stats`), c = (d.categories || []).find(x => x.name === 'miscellaneous'), n = Number(c?.totals?.[c.names.indexOf('tripleDouble')]); if (!n) throw 0; return n; };
  try { const [jokic, russ] = await Promise.all([count('3112335'), count('3468')]); BOARD.triples = { jokic, russ }; } catch {}
}
/* The players who could have a run worth showing: about 60 game logs, eight at a time. */
const boardPool = () => SAV.currentData.filter(p => p.gp >= 10 && (p.ppg >= 21 || p.rpg >= 9 || p.apg >= 8 || p.threeM / p.gp >= 2.9 || p.bpg >= 2));
async function loadBoard() {
  if (BOARD.busy) return BOARD.busy;
  if (!SAV.currentData.length || Date.now() - BOARD.at < 15 * 6e4) return;
  BOARD.busy = (async () => {
    const got = {}, queue = [...boardPool()], work = async () => { for (let p; (p = queue.shift());) { const key = `${SEASON}-${p.id}`; try { const rows = SAV.logs[key]?.state === 'ready' ? SAV.logs[key].rows : await fetchLog(p.id, SEASON, p.team); SAV.logs[key] = { state: 'ready', rows }; got[p.id] = { p, run: bestRunOf(rows) }; } catch {} } };
    await Promise.all([loadTriples(), loadAllTime?.(), ...Array.from({ length: 8 }, work)]);
    Object.assign(BOARD, { logs: got, at: Date.now(), missing: boardPool().length - Object.keys(got).length });
  })().finally(() => { BOARD.busy = null; if (state.page === 'board') render(); });
  await BOARD.busy;
}
const playerRuns = () => Object.values(BOARD.logs || {}).filter(x => x.run).sort((a, b) => b.run.worth - a.run.worth || b.p.ppg - a.p.ppg);
function boardChases() {
  const t = BOARD.triples, jok = t && SAV.currentData.find(p => p.id === '3112335'), rows = chaseRows();
  if (jok && t.jokic < t.russ && t.russ - t.jokic <= 15) rows.unshift({ p: jok, need: t.russ - t.jokic, total: t.jokic, word: 'triple-doubles', tie: 'Russell Westbrook', worth: 100 });
  return rows;
}
const chaseLine = c => (c.tie ? `to tie ${c.tie} in career ${c.word}` : chaseWords(c));

function boardPage() {
  queueMicrotask(loadBoard);
  const runs = playerRuns(), chases = boardChases(), clubs = teamRuns(), lead = runs[0];
  if (!runs.length && !clubs.length) return pageTop('The Board', '<p class="wait">Counting streaks</p>');
  const top = lead ? `<section class="slide star" style="${teamStyle(lead.p.team)}">${img(logo(lead.p.team), 'crest')}${cutout(lead.p)}<i class="rise"></i><div class="copy"><p class="kicker">The Board</p><a href="#savant/${esc(lead.p.id)}">${headline(esc(lead.p.name), { lines: 2, max: 170, tag: 'h1' })}</a><div class="mega"><b>${lead.run.n}</b><small>straight<br>${esc(lead.run.label)}</small></div></div></section>` : pageTop('The Board');
  const group = (title, list) => (list.length ? `<section class="block"><h2 class="mid">${title}</h2></section><ol class="ranks">${list.join('')}</ol>` : '');
  return `${top}${group('About to pass someone', chases.slice(0, 8).map(c => manRow({ code: c.p.team, name: c.p.name, p: c.p, value: c.need.toLocaleString('en-US'), tag: c.word, small: `${chaseLine(c).replace(/ in career .*| career .*/, '')}. Has ${c.total.toLocaleString('en-US')}.`, href: '#savant/' + c.p.id })))}
${group('Still going', runs.slice(1, 13).map(x => manRow({ code: x.p.team, name: x.p.name, p: x.p, value: x.run.n, small: `straight ${x.run.label}`, href: '#savant/' + x.p.id + '/form' })))}
${group('Teams', clubs.slice(0, 8).map(t => manRow({ code: t.code, name: teamNick(t.code), value: t.n, tag: t.won ? 'wins' : 'losses', small: `in a row. ${t.record} now`, href: '#team/' + t.code })))}
<div class="block"><p class="line">${makeButton('board')}</p><p class="note">Streaks are this season only, and games a player sat out don't end them. Career totals are regular season, from ESPN.${BOARD.missing ? ` ${BOARD.missing} players' games didn't load.` : ''}</p></div>${moreLinks(['awards', 'rookies', 'alltime'])}`;
}

/* One true line on why a finished night matters, or ''. rows: his season log, newest first. */
function whyItMatters(rows, gameId) {
  const all = ran(rows), at = all.findIndex(r => String(r.id) === String(gameId)); if (at < 0) return '';
  const g = all[at], before = all.slice(at + 1), count = f => before.filter(f).length + 1, run = f => { let n = 0; for (const r of [g, ...before]) { if (!f(r)) break; n++; } return n; };
  const best = (k, low) => g[k] >= low && before.length >= 8 && before.every(r => r[k] < g[k]), out = [];
  if (best('pts', 25)) out.push('His season high');
  for (const n of [50, 40, 30]) if (g.pts >= n) { const f = r => r.pts >= n, s = run(f), c = count(f); if (s >= (n > 30 ? 2 : 3)) out.push(`${s} straight ${n}-point games`); else if (c >= (n > 30 ? 2 : 5)) out.push(`His ${ordinal(c)} ${n}-point game this season`); if (out.length) break; }
  if (tens(g) >= 3) { const c = count(r => tens(r) >= 3); out.push(c > 1 ? `His ${ordinal(c)} triple-double this season` : before.length >= 8 ? 'His first triple-double this season' : ''); }
  for (const [k, low, word] of [['ast', 13, 'assists'], ['reb', 16, 'rebounds'], ['blk', 5, 'blocks'], ['stl', 5, 'steals'], ['thm', 6, 'threes']]) if (best(k, low)) out.push(`Season high in ${word}`);
  const dd = run(r => tens(r) >= 2); if (dd >= 8) out.push(`${dd} straight double-doubles`);
  return out.filter(Boolean)[0] || '';
}
