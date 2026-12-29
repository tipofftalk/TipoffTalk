/* Box score, quarter scores, who's out and the game log. Points, rebounds and assists sit right after the name, so they show on a phone without swiping. */
const BOX_COLUMNS = [['PTS', 'Points'], ['REB', 'Rebounds'], ['AST', 'Assists'], ['MIN', 'Minutes'], ['FG', 'Shots made'], ['3PT', 'Threes made'], ['FT', 'Free throws'], ['STL', 'Steals'], ['BLK', 'Blocks'], ['TO', 'Turnovers'], ['PF', 'Fouls'], ['OREB', 'Offensive rebounds'], ['DREB', 'Defensive rebounds'], ['+/-', 'Plus-minus']];
const boxHeads = words => words.map((w, i) => `<th scope="col" class="${i < 3 ? 'top3' : ''}">${esc(w).replace(' ', '<br>')}</th>`).join('');
/* Biggest scorers first. Level on points: more rebounds and assists, then fewer minutes. */
const boxOrder = (a, b) => b.pts - a.pts || (Number(b.reb) + Number(b.ast)) - (Number(a.reb) + Number(a.ast)) || a.min - b.min;
function boxTable(team) {
  const cols = BOX_COLUMNS.map(([key, word]) => [team.labels.indexOf(key), word]).filter(c => c[0] >= 0), played = team.rows.filter(r => !r.dnp), out = team.rows.filter(r => r.dnp);
  const part = (title, rows) => (rows.length ? `<tbody><tr class="part"><th scope="rowgroup">${title}</th><td colspan="${cols.length}"></td></tr>${[...rows].sort(boxOrder).map(r => `<tr><th scope="row"><a href="#savant/${esc(r.id)}" aria-label="${esc(r.name)}">${esc(r.short).replace(' ', '\u00a0')}</a></th>${cols.map(([i], n) => `<td class="${n ? n < 3 ? 'top3' : '' : 'hot top3'}">${esc(r.stats[i] ?? '')}</td>`).join('')}</tr>`).join('')}</tbody>` : '');
  return `<div class="table wide" tabindex="0" role="region" aria-label="${esc(teamNick(team.code))} box score"><table><thead><tr><th scope="col">Player</th>${boxHeads(cols.map(c => c[1]))}</tr></thead>${part('Starters', played.filter(r => r.starter))}${part('Bench', played.filter(r => !r.starter))}</table></div><p class="note swipe">Swipe the table for shooting, steals, blocks and plus-minus, which is how far ahead or behind his team was while he played.</p>${out.length ? `<p class="note">Didn't play: ${out.map(r => esc(r.short)).join(', ')}</p>` : ''}`;
}
/* Points by quarter. Every overtime gets its own column. */
function quarterTable(codes, names, quarters, totals) {
  const n = Math.max(...quarters.map(q => q.length), 0); if (!n) return '';
  const head = i => (i < 4 ? [i + 1, ordinal(i + 1) + ' quarter'] : ['OT' + (i > 4 ? i - 3 : ''), i > 4 ? `Overtime ${i - 3}` : 'Overtime']);
  return `<table class="quarters q${n}"><thead><tr><th scope="col"><span class="sr">Team</span></th>${Array.from({ length: n }, (_, i) => { const [s, long] = head(i); return `<th scope="col"><span aria-hidden="true">${s}</span><span class="sr">${long}</span></th>`; }).join('')}<th scope="col">Total</th></tr></thead><tbody>${codes.map((c, i) => `<tr><th scope="row">${esc(names[i])}</th>${Array.from({ length: n }, (_, q) => `<td>${esc(quarters[i][q] ?? '')}</td>`).join('')}<td class="hot">${esc(totals[i])}</td></tr>`).join('')}</tbody></table>`;
}

/* A player's games, one row each. Tap anywhere on a row to open that game. Single games are whole numbers; per 36 minutes, every row gets one decimal. */
function logTable(rows, per36) {
  const num = (r, k) => (!Number.isFinite(r[k]) ? '-' : per36 ? (r[k] / r.mins * 36).toFixed(1) : String(Math.round(r[k]))), pair = (a, b) => (Number.isFinite(a) ? `${a}-${b}` : '-');
  const cols = [['Points', r => num(r, 'pts')], ['Rebounds', r => num(r, 'reb')], ['Assists', r => num(r, 'ast')], ['Minutes', r => String(Math.round(r.mins))], ['Shots made', r => pair(r.fgm, r.fga)], ['Threes made', r => pair(r.thm, r.tha)], ['Free throws', r => pair(r.ftm, r.fta)], ['Steals', r => num(r, 'stl')], ['Blocks', r => num(r, 'blk')], ['Turnovers', r => num(r, 'to')]];
  const line = r => `<tr data-open="#game/${esc(r.id)}"><th scope="row"><a href="#game/${esc(r.id)}">${r.home ? 'vs' : r.away ? 'at' : ''} ${esc(teamShort(r.opponent))}<small>${esc(dayName(r.date, { month: 'short', day: 'numeric' }))}, <span>${esc(r.result)} ${esc(r.score)}</span></small></a></th>${r.played ? cols.map(([, f], i) => `<td class="${i < 3 ? 'top3' : ''}">${f(r)}</td>`).join('') : `<td colspan="${cols.length}" class="dnp">Didn't play</td>`}</tr>`;
  return `<div class="table-wrap wide log" tabindex="0" role="region" aria-label="Game by game"><table><thead><tr><th scope="col">Game</th>${boxHeads(cols.map(c => c[0]))}</tr></thead><tbody>${rows.map(line).join('')}</tbody></table></div><p class="note swipe">Tap a game to open it. Swipe for minutes, shooting, steals and blocks.${per36 ? ' Shots are what he really made that night.' : ''}</p>`;
}
document.addEventListener('click', e => { const row = e.target.closest?.('tr[data-open]'); if (row && !e.target.closest('a')) location.hash = row.dataset.open; });

/* Before tipoff: who's out, then who might miss it. The site's own injury list, biggest scorers first. The reason is ESPN's word, so a man who is resting says "Rest". */
function whosOut(codes) {
  if (!TOOL.injuries) return `<section class="block"><h2 class="mid">Who's out</h2><p class="say">${TOOL.hurtError ? "ESPN's injury report isn't answering right now." : 'Loading the injury report.'}</p></section>`;
  const row = i => { const s = statsOf(i.name), why = [s && s.gp ? `${savFmt(s.ppg)} points a game` : '', i.part].filter(Boolean).join('. '); return `<li><b>${s ? `<a href="#savant/${esc(s.id)}">${esc(i.name)}</a>` : esc(i.name)}</b><em class="hurt-tag ${i.kind}">${i.label}</em>${why ? `<p>${esc(why)}</p>` : ''}</li>`; };
  const team = code => { const all = hurtOn(code), out = all.filter(i => i.kind === 'out'), maybe = all.filter(i => i.kind !== 'out'); return `<div class="outs" style="${teamStyle(code)}"><h3>${img(logo(code), 'by')}${esc(teamNick(code))}</h3>${out.length ? `<ul class="hurt">${out.map(row).join('')}</ul>` : `<p class="say">Nobody is out.</p>`}${maybe.length ? `<h4>Day-to-day</h4><ul class="hurt">${maybe.map(row).join('')}</ul>` : ''}</div>`; };
  return `<section class="block"><h2 class="mid">Who's out</h2><div class="both-outs">${codes.map(team).join('')}</div><p class="note">From ESPN's injury report right now. It can change before tipoff.</p>${TOOL.hurtError ? staleNote(TOOL.injuriesAt) : ''}</section>`;
}
