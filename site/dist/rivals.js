/* Who owns who. Every game between any two teams since the 1993-94 season, from ESPN's final scores.
   #rivals picks a team, #rivals/TOR is who owns them, #rivals/TOR/BOS is the two of them head to head.
   The files in data/h2h are made by scripts/vault. Newer games come from /api/recent. */
const RIVAL = { files: {}, busy: {}, down: {} };
/* ESPN has only some of the games in these series. */
const HALF_SERIES = { '2001MIL-PHI': 1, '2001LAL-PHI': 1, '2001CHA-MIL': 1, '2001LAL-SA': 1 };
const seasonOfDay = d => { const y = Math.floor(d / 1e4), m = Math.floor(d / 100) % 100; return m >= 10 && !(y === 2020 && m === 10) ? y + 1 : y; };
const isoDay = d => String(d).replace(/(....)(..)(..)/, '$1-$2-$3');
function loadRival(code) {
  if (!teamData(code) || RIVAL.files[code]) return Promise.resolve();
  return RIVAL.busy[code] ||= (async () => { try { const r = await fetch(`data/h2h/${code}.json`); if (!r.ok) throw 0; RIVAL.files[code] = await r.json(); RIVAL.down[code] = false; await loadRecent(); } catch { RIVAL.down[code] = true; } })().finally(() => { delete RIVAL.busy[code]; if (['rivals', 'game'].includes(state.page)) render(); });
}
/* Every game one team has played against another, oldest first. */
function rivalGames(code, foe, file = RIVAL.files[code], recent = VAULT.recent) {
  const flat = file?.foes[foe] || [], out = [], add = (day, us, them, place, round, n) => out.push({ day, us, them, home: place % 2 === 1, neutral: place > 1, round, n, won: us > them, year: seasonOfDay(day) });
  for (let i = 0; i < flat.length; i += 6) add(...flat.slice(i, i + 6));
  for (const [day, h, hp, a, ap, neutral, round, n] of recent?.all || []) if (day > (file?.last || 0) && ((h === code && a === foe) || (h === foe && a === code))) { const home = h === code; add(day, home ? hp : ap, home ? ap : hp, (home ? 1 : 0) + (neutral ? 2 : 0), round, n); }
  return out;
}
const tally = list => { const w = list.filter(g => g.won).length; return [w, list.length - w]; };
const isPlayoff = g => (g.round >= 1 && g.round <= 4) || g.round === 6;
function rivalry(code, foe, games = rivalGames(code, foe)) {
  const post = games.filter(isPlayoff), last = games.at(-1), best = side => games.filter(g => g.won === side).sort((a, b) => Math.abs(b.us - b.them) - Math.abs(a.us - a.them) || b.day - a.day)[0];
  let run = 0; for (let i = games.length - 1; i >= 0 && games[i].won === last.won; i--) run++;
  const series = [...new Set(post.map(g => g.year))].map(year => { const l = post.filter(g => g.year === year), [w, x] = tally(l); return { year, round: l[0].round, w, l: x, half: !!HALF_SERIES[year + [code, foe].sort().join('-')] }; }).reverse();
  return { games, all: tally(games), post: tally(post), ten: tally(games.slice(-10)), home: tally(games.filter(g => g.home && !g.neutral)), road: tally(games.filter(g => !g.home && !g.neutral)), run: run && { n: run, won: last.won }, best: best(true), worst: best(false), series, half: series.some(s => s.half) };
}
/* One line on who has the upper hand. "Own" needs 60% of at least 30 games, and at least half of the last 10. */
function rivalCall(a, b, [w, l], ten) {
  const n = w + l, top = w >= l ? a : b, share = Math.max(w, l) / (n || 1);
  return !n ? '' : w === l ? 'Dead even' : n >= 30 && share >= .6 && (!ten || ten[w >= l ? 0 : 1] >= 5) ? `The ${teamNick(top)} own the ${teamNick(top === a ? b : a)}` : `${teamNick(top)} lead ${Math.max(w, l)}-${Math.min(w, l)}`;
}
/* Everyone they've played, worst record first. */
const rivalTable = code => Object.keys(RIVAL.files[code]?.foes || {}).filter(teamData).map(foe => { const all = tally(rivalGames(code, foe)); return { foe, all, share: all[0] / (all[0] + all[1]) }; }).sort((x, y) => x.share - y.share || y.all[1] - x.all[1]);
/* Who scored 40 on them the most, and each man's biggest night against them. */
function rivalMen(code, foe, rows = VAULT.rows || []) {
  const by = new Map(); for (const r of rows) if (r.opponent === code && (!foe || r.team === foe) && r.pts >= 40) { const x = by.get(r.who) || by.set(r.who, { who: r.who, name: r.name, n: 0, best: r }).get(r.who); x.n++; if (r.pts > x.best.pts) x.best = r; }
  return [...by.values()].sort((a, b) => b.n - a.n || b.best.pts - a.best.pts);
}
const ROUND_WORD = { 1: 'First round', 2: 'Second round', 3: 'Conference finals', 4: 'Finals', 6: 'Playoffs' };
const rivalPick = (a, b) => { const all = Object.keys(TEAM_COLORS).filter(teamData).sort((x, y) => teamShort(x).localeCompare(teamShort(y))), box = (id, now, empty) => `<select id="${id}" aria-label="${id === 'rival-a' ? 'First team' : 'Second team'}">${empty ? `<option value="">${empty}</option>` : ''}${all.filter(c => c !== (id === 'rival-a' ? b : a)).map(c => `<option value="${c}" ${c === now ? 'selected' : ''}>${esc(teamShort(c))}</option>`).join('')}</select>`; return `<div class="block rival-pick">${box('rival-a', a, a ? '' : 'Pick a team')}${a ? `<i>vs</i>${box('rival-b', b, 'Everybody')}` : ''}</div>`; };
const rivalNote = (a, half) => `<p class="note">Regular season, play-in and playoffs, from the 1993-94 season to ${esc(gamesDay(isoDay(Math.max(RIVAL.files[a].last, VAULT.recent?.last || 0)), true))}. ESPN has no scores for the last two nights of 1999-00, so a record could be off by a game.${half ? ' It is also missing some of these two\'s 2001 playoff games.' : ''} The Nets, Thunder and Grizzlies keep what they did in New Jersey, Seattle and Vancouver. Stats: ESPN.</p>`;
function rivalsPage() {
  const [a, b] = location.hash.split('/').slice(1).map(c => c.toUpperCase()), ok = c => (teamData(c || '') ? c : '');
  if (!ok(a)) return `<section class="block first">${headline('Who owns who?', { lines: 2, max: 210, tag: 'h1' })}<p class="say">Any two teams, every game since 1993.</p></section>${rivalPick('', '')}<ul class="rival-logos">${Object.keys(TEAM_COLORS).filter(teamData).sort((x, y) => teamShort(x).localeCompare(teamShort(y))).map(c => `<li><a href="#rivals/${c}" aria-label="${esc(teamShort(c))}">${img(logo(c), '', '')}</a></li>`).join('')}</ul>`;
  queueMicrotask(() => { loadRival(a); loadVault(); loadTeam(a); });
  if (!RIVAL.files[a]) return `${pageTop(`Who owns the ${esc(teamNick(a))}?`, RIVAL.down[a] ? '<p class="say">Their games didn\'t load.</p><p class="line"><button id="rival-retry">Try again</button></p>' : '<p class="wait">Adding up every game since 1993</p>')}`;
  return ok(b) && a !== b ? rivalPair(a, b) : rivalTeam(a);
}
function rivalTeam(a) {
  const table = rivalTable(a), top = table[0], men = rivalMen(a), nick = teamNick(a), lost = top.share < .5;
  return `<section class="slide star short owner" style="${teamStyle(top.foe)}">${img(logo(top.foe), 'cutout club')}<i class="rise"></i><div class="copy"><p class="kicker">Who owns the ${esc(nick)}?</p><a href="#rivals/${a}/${top.foe}">${headline(lost ? esc(teamNick(top.foe)) : 'Nobody', { lines: 1, max: 180, tag: 'h1' })}</a><div class="mega"><b>${top.all[1]}-${top.all[0]}</b><small>${lost ? 'since<br>1993' : `closest: the<br>${esc(teamNick(top.foe))}`}</small></div></div></section>
${rivalPick(a, '')}<div class="block"><p class="line">${makeButton('owns', { code: a }, 'Make this a graphic')}</p></div>
${men.length ? `<section class="block"><h2 class="mid">Who cooks them</h2><p class="say">Most 40-point games against the ${esc(nick)}.</p></section><ol class="rem-men">${men.slice(0, 5).map(x => { const m = vaultMan(x.best); return `<li class="rem-man night" style="${teamStyle(m.team)}">${vaultPic(m)}<div><b>${esc(x.name)}</b><small>Best: ${x.best.pts}, ${esc(gamesDay(x.best.date, true))}</small></div><strong>${x.n}<small>${x.n === 1 ? 'game' : 'games'}</small></strong><button data-make="night" data-args="${esc(JSON.stringify({ id: x.best.id, who: x.who }))}" aria-label="Make a graphic of ${esc(x.name)}'s best night against them"></button></li>`; }).join('')}</ol><div class="block"><p class="line">${makeButton('cooks', { code: a }, 'Make a top 8 graphic')}</p></div>` : ''}
<section class="block"><h2 class="mid">The ${esc(nick)} against everybody</h2><p class="say">Worst record first. Tap a team for the whole story.</p></section><ol class="rival-list">${table.map(x => `<li><a href="#rivals/${a}/${x.foe}" style="${teamStyle(x.foe)}">${img(logo(x.foe), '', '')}<b>${esc(teamShort(x.foe))}</b><strong class="${x.share < .45 ? 'less' : x.share > .55 ? 'more' : ''}">${x.all[0]}-${x.all[1]}</strong></a></li>`).join('')}</ol><div class="block">${rivalNote(a)}</div>`;
}
function rivalRows(a, b, r) {
  const by = g => (g ? String(Math.abs(g.us - g.them)) : '0'), most = k => Math.max(...r.games.map(g => g[k]));
  return [['Wins', ...r.all], r.post[0] + r.post[1] && !r.half ? ['Playoff wins', ...r.post] : null, ['Last 10', ...r.ten], ['Home wins', r.home[0], r.road[1]], ['Road wins', r.road[0], r.home[1]], ['Biggest win by', by(r.best), by(r.worst)], ['Most points', most('us'), most('them')]].filter(Boolean);
}
function rivalPair(a, b) {
  const r = rivalry(a, b), nickA = teamNick(a), nickB = teamNick(b), run = r.run, call = rivalCall(a, b, r.all, r.ten), when = g => esc(gamesDay(isoDay(g.day), true)), next = (TEAM_PAGES[a]?.games || []).find(g => phase(g) === 'pre' && sides(g).some(s => s.code === b)), nights = (VAULT.rows || []).filter(x => (x.team === a && x.opponent === b) || (x.team === b && x.opponent === a)).sort((x, y) => nightSize(y) - nightSize(x)), seen = new Set(), men = nights.filter(x => !seen.has(x.who) && seen.add(x.who)).slice(0, 5);
  const half = (c, n, more) => `<a href="#team/${c}" style="${teamStyle(c)}">${img(logo(c), '', teamShort(c))}<b class="${more ? '' : 'dim'}">${n}</b><small>${esc(teamNick(c))}</small></a>`;
  return `<section class="block first rival-top"><div class="rival-two">${half(a, r.all[0], r.all[0] >= r.all[1])}${half(b, r.all[1], r.all[1] >= r.all[0])}</div>${headline(esc(call), { lines: / own /.test(call) ? 2 : 1, max: 150, tag: 'h1' })}<p class="tell">${run.n > 1 ? `The ${esc(run.won ? nickA : nickB)} have won ${run.n} straight.` : `The ${esc(run.won ? nickA : nickB)} won the last one, ${Math.max(r.games.at(-1).us, r.games.at(-1).them)}-${Math.min(r.games.at(-1).us, r.games.at(-1).them)}.`}${next ? ` Next: ${esc(gameDate(next.date, { weekday: 'long', month: 'long', day: 'numeric' }))}.` : ''}</p><p class="line">${makeButton('rivals', { a, b }, 'Make this a graphic')}</p></section>${rivalPick(a, b)}
<section class="block"><table class="duel"><thead><tr><th>${esc(nickA)}</th><th></th><th>${esc(nickB)}</th></tr></thead><tbody>${rivalRows(a, b, r).map(([l, x, y]) => `<tr><td class="${+x > +y ? 'more' : +x < +y ? 'less' : ''}">${x}</td><th>${esc(l)}</th><td class="${+y > +x ? 'more' : +y < +x ? 'less' : ''}">${y}</td></tr>`).join('')}</tbody></table></section>
${r.series.length ? `<section class="block"><h2 class="mid">In the playoffs</h2><ul class="rival-series">${r.series.map(s => `<li><b>${s.year}</b><span>${s.half ? 'ESPN only has some of these games' : s.w === s.l ? 'Still going' : `${esc(s.w > s.l ? nickA : nickB)} ${Math.max(s.w, s.l)}-${Math.min(s.w, s.l)}`}</span><small>${ROUND_WORD[s.round]}</small></li>`).join('')}</ul></section>` : `<section class="block"><p class="say">They haven't met in the playoffs since 1993.</p></section>`}
${men.length ? `<section class="block"><h2 class="mid">Biggest nights</h2></section><ol class="rem-men">${men.map(x => nightRow(x)).join('')}</ol>` : ''}
<section class="block"><h2 class="mid">Blowouts</h2><ul class="rival-series">${[[r.best, nickA], [r.worst, nickB]].filter(x => x[0]).map(([g, n]) => `<li><b>${Math.abs(g.us - g.them)}</b><span>${esc(n)} won ${Math.max(g.us, g.them)}-${Math.min(g.us, g.them)}</span><small>${when(g)}</small></li>`).join('')}</ul></section>
<section class="block"><h2 class="mid">Last five</h2><ul class="rival-series">${r.games.slice(-5).reverse().map(g => `<li><b>${Math.max(g.us, g.them)}-${Math.min(g.us, g.them)}</b><span>${esc(g.won ? nickA : nickB)} won</span><small>${esc(gamesDay(isoDay(g.day), true))}</small></li>`).join('')}</ul></section><div class="block">${rivalNote(a, r.half)}</div>`;
}
/* One line on a game's page: where these two stand, with the link. */
function rivalLine(a, b) {
  queueMicrotask(() => loadRival(a)); if (!RIVAL.files[a]) return '';
  const r = rivalry(a, b), [w, l] = r.all, top = w >= l ? a : b; if (!r.games.length) return '';
  return `<section class="block tight"><p class="say big">${w === l ? `Even at ${w}-${l} since 1993.` : `The ${esc(teamNick(top))} lead ${Math.max(w, l)}-${Math.min(w, l)} since 1993.`}${r.run.n > 2 ? ` The ${esc(teamNick(r.run.won ? a : b))} have won ${r.run.n} straight.` : ''}</p><p class="line"><a href="#rivals/${a}/${b}">Their whole history</a></p></section>`;
}
document.addEventListener('change', e => { const id = e.target.id; if (id !== 'rival-a' && id !== 'rival-b') return; const a = $('#rival-a')?.value, b = $('#rival-b')?.value; if (a) location.hash = `#rivals/${a}${b ? '/' + b : ''}`; });
document.addEventListener('click', e => { if (e.target.closest('#rival-retry')) { RIVAL.down = {}; render(); } });

if (typeof GRAPHICS !== 'undefined') {
  const open = async code => { await Promise.all([loadRival(code), loadVault()]); if (!RIVAL.files[code]) throw new Error("Their games didn't load. Try again."); };
  const span = 'Since the 1993-94 season';
  GRAPHICS.rivals = async a => {
    await open(a.a); const r = rivalry(a.a, a.b), call = rivalCall(a.a, a.b, r.all, r.ten), run = r.run.n > 2 ? `${teamNick(r.run.won ? a.a : a.b)} have won ${r.run.n} straight` : '', h = pickHead(a, [call, run].filter(Boolean), call);
    const list = rivalRows(a.a, a.b, r).map(([l, x, y]) => [l, String(x), String(y)]), rows = ['Wins', 'Playoff wins', 'Last 10', 'Biggest win by'].map(w => list.find(x => x[0] === w)).filter(Boolean).slice(0, 3);
    return { name: `${a.a}-vs-${a.b}`, heads: h, paint: factCard(a.a, a.b, { head: h.head, rows, note: `${span}, ${r.half ? 'missing some 2001 playoff games' : 'playoffs included'}. ${ESPN_LINE}` }) };
  };
  GRAPHICS.owns = async a => {
    await open(a.code); const all = rivalTable(a.code), ahead = all.filter(x => x.share < .5), list = (ahead.length > 3 ? ahead : all).slice(0, 8), h = pickHead(a, [], `Who owns the ${teamNick(a.code)}?`);
    return { name: `who-owns-${a.code}`, heads: h, roll: [['owns', a], ...list.slice(0, 5).map(x => ['rivals', { a: a.code, b: x.foe }])], paint: listCard({ title: h.head, sub: span, rows: list.map(x => ({ code: x.foe, name: teamNick(x.foe), value: `${x.all[1]}-${x.all[0]}` })), note: `Their record against the ${teamNick(a.code)}. ${ESPN_LINE}` }) };
  };
  GRAPHICS.cooks = async a => {
    await open(a.code); const list = needRows(rivalMen(a.code), 'Nobody has 40 on them in the Vault.').slice(0, 8), h = pickHead(a, [], `Most 40s vs the ${teamNick(a.code)}`);
    return { name: `most-40s-vs-${a.code}`, heads: h, roll: [['cooks', a], ...list.map(x => ['night', { id: x.best.id, who: x.who }])], paint: listCard({ title: h.head, sub: 'Since November 1993', rows: list.map(x => ({ ...nightLine(x.best, 'pts'), value: String(x.n), small: `Best: ${x.best.pts}, ${gamesDay(x.best.date, true)}` })), note: ESPN_LINE }) };
  };
}
