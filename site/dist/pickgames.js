/* Pick his games: any player, any season, playoffs too. Tap up to 12 games and make one graphic.
   #pickgames/ONE, #pickgames/ONE/2018, #pickgames/ONE/2018/post. Chosen games stay chosen when you change season. */
const PICKED = { id: '', games: new Map() };
const PICK_MAX = 12;
const PICK_SHOW = [['pts', 'Points'], ['reb', 'Rebounds'], ['ast', 'Assists'], ['thm', 'Threes']];

function readGames(arg) { const [id = '', year = '', post = ''] = String(arg || '').split('/'); return { id: /^\w+$/.test(id) ? id : '', year: /^\d{4}$/.test(year) ? Number(year) : 0, post: post === 'post' }; }
const gamesHash = (id, year, post) => '#pickgames/' + [id, year, post ? 'post' : ''].filter(Boolean).join('/');
const gamesKey = (id, year, post) => `${post ? 'post-' : ''}${year}-${id}`;
async function loadGamesLog(id, year, post, team) {
  const key = gamesKey(id, year, post); if (SAV.logs[key]) return;
  SAV.logs[key] = { state: 'loading' };
  try { SAV.logs[key] = { state: 'ready', rows: await fetchLog(id, year, team, post) }; } catch (e) { SAV.logs[key] = { state: 'error', none: /No season log/.test(e.message) }; }
  if (state.page === 'pickgames') render();
}
/* The opponent's name that year: SuperSonics, not Thunder. */
const gamesFoe = r => { const look = TEAM_COLORS[r.opponent] ? eraLook(r.opponent, r.year) : null; return look?.nick || r.opponent; };
const gamesPlace = r => `${r.away ? 'at' : 'vs'} ${gamesFoe(r)}`;
const gamesDay = (d, year) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(year ? { year: 'numeric' } : {}) });
const gamesChosen = () => [...PICKED.games.values()].sort((a, b) => a.date.localeCompare(b.date));

/* Where the games are from, for the small line at the bottom. */
function gamesSpan(games) {
  const years = [...new Set(games.map(g => g.year))], and = l => l.length < 3 ? l.join(' and ') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`;
  if (games.length === 1) return gamesDay(games[0].date, true) + (games[0].post ? ', playoffs' : '');
  if (games.every(g => g.post)) return years.length > 3 ? `${years[0]} to ${years.at(-1)} playoffs` : `${and(years)} playoffs`;
  return `${gamesDay(games[0].date, games[0].date.slice(0, 4) !== games.at(-1).date.slice(0, 4))} to ${gamesDay(games.at(-1).date, true)}`;
}
/* What the graphic shows. Up to three games get a number each. More than that, or if you ask, it's the average. */
function gamesPicked(games, show) {
  const n = games.length, stat = PICK_SHOW.find(s => s[0] === show) || PICK_SHOW[0], each = n > 1 && n <= 3 && show !== 'avg', post = games.every(g => g.post), place = s => s[0].toUpperCase() + s.slice(1);
  if (each) { const cells = games.map(g => [g[stat[0]], place(gamesPlace(g))]); return { each, on: stat[0], cells, missing: cells.some(c => !Number.isFinite(c[0])), plain: `${stat[1]} ${post ? 'in the playoffs' : `in ${n} games`}`, note: `${gamesSpan(games)}.` }; }
  const s = sumGames(games);
  return { each, on: 'avg', cells: n === 1 ? bestThree(s, 0) : bestThree(s), plain: n === 1 ? place(gamesPlace(games[0])) : `In ${n} games`, note: `${n > 1 ? 'Per game, ' : ''}${gamesSpan(games)}.` };
}
if (typeof GRAPHICS !== 'undefined') GRAPHICS.picked = async a => {
  const games = gamesChosen(), e = findIndex().players.find(p => p.id === PICKED.id && !p.bench); if (!games.length || !e) throw miss('Pick a game first.');
  const { each, on, cells, plain, note, missing } = gamesPicked(games, a.show), last = games.at(-1), h = pickHead(a, [], plain);
  if (missing) throw miss("ESPN doesn't have that number for one of these games. Try another one.");
  return { name: `${e.name}-${games.length}-games`, heads: h, options: games.length > 1 && games.length <= 3 ? [['show', each ? on : 'avg', [...PICK_SHOW, ['avg', 'Average']]]] : [],
    paint: playerCard(eraPlayer(e.cur || e.all, { team: last.team, year: last.year }), { title: h.head, rows: [cells], note: `${note} ${ESPN_LINE}` }) };
};

function gamesRow(r, year, post) {
  const on = PICKED.games.has(r.id);
  return `<li><button class="gp" data-gp="${esc(r.id)}" aria-pressed="${on}"><b>${esc(r.pts)}</b><span>${esc(gamesPlace({ ...r, year }))}<small>${esc(gamesDay(r.date))}, ${r.result === 'W' ? 'won' : 'lost'} ${esc(r.score)}</small></span><em>${esc(r.reb)} reb<br>${esc(r.ast)} ast</em></button></li>`;
}
function gamesPage() {
  if (!ALL_TIME.players && !ALL_TIME.failed) queueMicrotask(loadAllTime);
  const ask = readGames(state.arg), e = ask.id && findIndex().players.find(p => p.id === ask.id && !p.bench), settled = (SAV.currentData.length || SAV.status === 'error') && (ALL_TIME.players || ALL_TIME.failed);
  const find = `<div class="sav-searchbar"><input class="find" type="search" id="gp-find" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="go" placeholder="${e ? 'Change player' : 'Type a name'}" aria-label="${e ? 'Change player' : 'Find a player'}"><div class="sav-suggestions" hidden></div></div>`;
  const top = (title, more) => `<section class="block first">${headline(esc(title), { lines: title.length > 14 ? 2 : 1, max: 200, tag: 'h1' })}${find}${more}</section>`;
  if (!e) return top('Pick his games', ask.id && !settled ? '<p class="wait">Loading players</p>' : ask.id ? '<p class="say">We don\'t have that player.</p>' : '<p class="say">Playing now or retired. Choose his biggest games and we turn them into one graphic.</p>');
  const c = PLAYER.career[e.id]; if (!c) queueMicrotask(() => loadCareer(e.id));
  if (!c || c.loading) return top(e.name, '<p class="wait">Loading his seasons</p>');
  const seasons = [...(c.seasons || [])].sort((a, b) => b.year - a.year);
  if (!seasons.length) return top(e.name, `<p class="say">${c.error ? "His seasons didn't load. ESPN's feed isn't answering." : 'ESPN has no game by game numbers for him.'}</p>${c.error ? '<p class="line"><button id="gp-again">Try again</button></p>' : ''}`);
  const now = seasons.find(s => s.year === ask.year) || seasons[0], year = now.year, post = ask.post, key = gamesKey(e.id, year, post), log = SAV.logs[key];
  if (!log) queueMicrotask(() => loadGamesLog(e.id, year, post, now.team));
  const rows = log?.state === 'ready' ? log.rows.filter(r => r.played) : [], n = PICKED.id === e.id ? PICKED.games.size : 0;
  const list = !log || log.state === 'loading' ? '<p class="wait">Loading his games</p>' : rows.length ? `<ul class="gps">${rows.map(r => gamesRow(r, year, post)).join('')}</ul>` : `<p class="say">${log.none || log.state === 'ready' ? (post ? 'No playoff games that season.' : "ESPN doesn't have his games for that season.") : "His games didn't load."}</p>${log.none || log.state === 'ready' ? '' : '<p class="line"><button id="gp-again">Try again</button></p>'}`;
  return `${top(e.name, `<div class="gp-set"><label>Season<select id="gp-year">${seasons.map(s => `<option value="${s.year}" ${s.year === year ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}</select></label><div class="pick" role="group" aria-label="Games">${[['', 'Season'], ['post', 'Playoffs']].map(([v, l]) => `<button data-gp-post="${v}" aria-pressed="${!!v === post}">${l}</button>`).join('')}</div></div>`)}
<section class="block tight" style="${teamStyle(eraLook(now.team, year).colors)}">${list}<p class="note">Stats: ESPN. Three games or fewer show a number for each one. More show the average.</p></section>
${n ? `<div class="gp-bar">${makeButton('picked', {}, `Make a graphic (${n})`)}<button id="gp-clear">Clear</button></div>` : ''}`;
}
function gamesGo(id, year, post) { const hash = gamesHash(id, year, post); state.arg = hash.slice(11); setUrl(hash); render(); }
function gamesToggle(gameId) {
  const ask = readGames(state.arg), year = ask.year || [...PLAYER.career[ask.id].seasons].sort((a, b) => b.year - a.year)[0].year, r = SAV.logs[gamesKey(ask.id, year, ask.post)]?.rows?.find(x => x.id === gameId); if (!r) return;
  if (PICKED.id !== ask.id) { PICKED.id = ask.id; PICKED.games.clear(); }
  if (PICKED.games.has(gameId)) PICKED.games.delete(gameId); else if (PICKED.games.size < PICK_MAX) { const team = TEAM_COLORS[r.team] ? r.team : PLAYER.career[ask.id].seasons.find(s => s.year === year).team; PICKED.games.set(gameId, { ...r, team, year, post: ask.post }); }
  render(); document.querySelector(`[data-gp="${CSS.escape(gameId)}"]`)?.focus({ preventScroll: true });
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'), d = b?.dataset; if (!b || state.page !== 'pickgames') return; const ask = readGames(state.arg);
  if (d.gp) gamesToggle(d.gp);
  else if (d.gpPost !== undefined) gamesGo(ask.id, ask.year || Number($('#gp-year')?.value) || '', d.gpPost);
  else if (d.gpPick) { document.activeElement?.blur(); gamesGo(d.gpPick); }
  else if (b.id === 'gp-clear') { PICKED.games.clear(); render(); }
  else if (b.id === 'gp-again') { if (PLAYER.career[ask.id]?.error) delete PLAYER.career[ask.id]; for (const k of Object.keys(SAV.logs)) if (SAV.logs[k].state === 'error') delete SAV.logs[k]; render(); }
});
document.addEventListener('change', e => { if (e.target.id === 'gp-year') { const ask = readGames(state.arg); gamesGo(ask.id, e.target.value, ask.post); } });
document.addEventListener('input', e => {
  if (e.target.id !== 'gp-find') return; const box = e.target.nextElementSibling, q = e.target.value.trim(); box.hidden = !q;
  if (q) box.innerHTML = findPlayers(q).slice(0, 7).map(p => `<button class="search-item" data-gp-pick="${esc(p.id)}">${playerPic(p) ? img(playerPic(p)) : ''}${esc(p.name)}<small>${esc(p.cur ? p.cur.team : p.all.span)}</small></button>`).join('') || '<div class="wait">Nobody by that name.</div>';
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'gp-find') { e.preventDefault(); e.target.nextElementSibling.querySelector('button')?.click(); } });
