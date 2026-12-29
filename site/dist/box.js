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
