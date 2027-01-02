/* Has anyone ever? Type a stat line, see everybody who has done it since November 1993. #ever/35-14-21 (points, rebounds, assists, then steals and blocks)
   The answers come from /api/ever. */
const EVER = { got: {}, busy: {}, all: '' };
const EVER_STATS = [['pts', 'points', 'Points'], ['reb', 'rebounds', 'Rebounds'], ['ast', 'assists', 'Assists'], ['stl', 'steals', 'Steals'], ['blk', 'blocks', 'Blocks']];
const EVER_TRY = ['50-10-10', '20-20-20', '30-30-0', '60-10-0', '40-0-0-0-8'];
/* The same rule as server/ever.mjs: below this it happens too often to be in the file. */
const everBig = ([p, r, a, s = 0, b = 0]) => p >= 30 || r >= 15 || a >= 12 || s >= 6 || b >= 6 || p + r + a >= 40 || [p, r, a, s, b].filter(n => n >= 10).length >= 3;
const everAsk = s => { const v = String(s || '').split('-'); return v.length >= 1 && v.length <= 5 && v.every(x => /^\d{1,3}$/.test(x)) && v.some(Number) ? [0, 1, 2, 3, 4].map(i => Number(v[i] || 0)) : null; };
const everKey = ask => { const a = [...ask]; while (a.length > 3 && !a.at(-1)) a.pop(); return a.join('-'); };
const everWords = ask => { const l = ask.map((n, i) => (n ? `${n} ${n === 1 ? EVER_STATS[i][1].slice(0, -1) : EVER_STATS[i][1]}` : '')).filter(Boolean); return l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0]; };
/* October to June is one season. 2020's ran to October. */
const everSeason = date => { const [y, m] = date.split('-').map(Number); return m >= 10 && !(y === 2020 && date < '2020-10-15') ? y + 1 : y; };
const everMan = r => vaultMan({ ...r, year: r.year || everSeason(r.date) });
const everTimes = n => (n === 1 ? 'Once' : n === 2 ? 'Twice' : `${n.toLocaleString('en-US')} times`);
const everFoe = r => `${r.home ? 'vs' : 'at'} the ${eraLook(r.opponent, everSeason(r.date)).nick || teamShort(r.opponent)}`;
const everLine = (r, ask) => EVER_STATS.filter(([k], i) => i < 3 || ask[i]).map(([k]) => r[k]).join('-');
async function loadEver(key) {
  if (EVER.got[key] || EVER.busy[key]) return EVER.busy[key];
  return EVER.busy[key] = (async () => {
    try { const ask = everAsk(key), r = await fetch('/api/ever?' + EVER_STATS.map(([k], i) => `${k}=${ask[i]}`).join('&')); if (!r.ok) throw 0; const d = await r.json(); if (!Array.isArray(d.rows) && !d.common) throw 0; if (!ALL_TIME.players && !ALL_TIME.failed) await loadAllTime(); EVER.got[key] = d; } catch { EVER.got[key] = { down: true }; }
    delete EVER.busy[key]; if (state.page === 'ever') render();
  })();
}
const everForm = ask => `<form id="ever-form" class="ever-form">${EVER_STATS.map(([k, , l], i) => `<label class="${i > 2 ? 'small' : ''}"><input id="ever-${k}" name="${k}" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" autocomplete="off" value="${ask?.[i] || ''}" placeholder="0"><span>${l}</span></label>`).join('')}<button class="make">Find out</button></form>`;
function everRow(r, ask) {
  const m = everMan(r);
  return `<li class="rem-man night" style="${teamStyle(m.team)}">${vaultPic(m)}<div><b>${esc(r.name)}</b><small>${esc(gamesDay(r.date, true))} ${esc(everFoe(r))}<br>${r.post ? 'Playoffs, ' : ''}${r.won ? 'won' : 'lost'}</small></div><strong class="ever-line">${esc(everLine(r, ask))}</strong></li>`;
}
function everPage() {
  const key = location.hash.split('/')[1] || '', ask = everAsk(key), tries = `<section class="block tight"><h2 class="rem-h">Try one</h2><ul class="rem-more">${EVER_TRY.map(t => `<li><a href="#ever/${t}">${esc(everWords(everAsk(t)))}</a></li>`).join('')}</ul></section>`;
  if (!ask) return pageTop('Has anyone ever?', `<p class="say">Put in a stat line. See everybody who's done it since 1993.</p>${everForm()}`, 2) + tries;
  if (!everBig(ask)) return pageTop('Too easy', `<p class="say">${esc(everWords(ask))} happens all the time. Go bigger.</p>${everForm(ask)}`) + tries;
  const k = everKey(ask), d = EVER.got[k]; if (!d) queueMicrotask(() => loadEver(k));
  if (!d) return pageTop('Has anyone ever?', `${everForm(ask)}<p class="wait">Checking every game since 1993</p>`, 2);
  if (d.down) return pageTop('Has anyone ever?', `${everForm(ask)}<p class="say">That didn't load.</p><p class="line"><button data-ever-again="${esc(k)}">Try again</button></p>`, 2);
  const note = `<p class="note">At least that many of each, regular season and playoffs, Nov 1993 to ${esc(gamesDay(String(d.last).replace(/(....)(..)(..)/, '$1-$2-$3'), true))}. Nothing before 1993, so no Wilt, no Magic and not much Jordan.${d.missing ? ` ESPN has no player numbers for ${d.missing} games.` : ''} Stats: ESPN.</p>`;
  if (!d.count) return pageTop('Nobody', `<p class="say">Nobody has had ${esc(everWords(ask))} in a game since 1993.</p>${everForm(ask)}`) + tries + `<div class="block">${note}</div>`;
  const top = d.rows[0], m = everMan(top), one = d.count === 1, shown = EVER.all === k ? d.rows : d.rows.slice(0, 20), make = `<p class="line">${makeButton('ever', { line: k }, 'Make this a graphic')}</p>`;
  const hero = one ? `<section class="slide star short" data-mark="${esc(m.mark)}" style="${teamStyle(m.team)}">${vaultHero(m)}<i class="rise"></i><div class="copy"><p class="kicker">The only one since 1993</p>${headline(esc(top.name), { lines: 2, max: heroMax(), tag: 'h1' })}<div class="stats">${EVER_STATS.filter((s, i) => i < 3 || ask[i]).map(([s, , l]) => bigStat(top[s], l)).join('')}</div><p class="tell">${esc(gamesDay(top.date, true))} ${esc(everFoe(top))}</p></div></section><section class="block">${make}${everForm(ask)}</section>`
    : pageTop(everTimes(d.count), `<p class="say">${esc(everWords(ask))} or better. ${d.men === 1 ? `All ${esc(top.name)}.` : `${d.men} different players since 1993.`}</p>${make}${everForm(ask)}`);
  const most = !one && d.men > 1 && d.most[0].n > 1 ? `<section class="block"><h2 class="mid">Who does it most</h2></section><ol class="rem-men">${d.most.filter(x => x.n > 1).slice(0, 5).map(x => { const p = everMan({ who: x.who, name: x.name, team: x.team, date: String(x.year).replace(/(....)(..)(..)/, '$1-$2-$3') }); return `<li class="rem-man night" style="${teamStyle(p.team)}">${vaultPic(p)}<div><b>${esc(x.name)}</b></div><strong>${x.n}<small>times</small></strong></li>`; }).join('')}</ol>` : '';
  return `${hero}${most}${one ? '' : `<section class="block"><h2 class="mid">${d.count > 20 ? 'The latest' : 'Every one'}</h2></section><ol class="rem-men">${shown.map(r => everRow(r, ask)).join('')}</ol>`}<div class="block">${!one && d.rows.length > shown.length ? `<p class="line"><button data-ever-all="${esc(k)}">Show more</button></p>` : ''}${note}</div>${one ? tries : ''}`;
}
/* On a game page, under a huge line. */
const everLink = p => { const a = [p.pts, p.reb, p.ast].map(Number); return a.every(Number.isFinite) && everBig(a) && a[0] + a[1] + a[2] >= 45 ? `<a href="#ever/${a.join('-')}">Who else has done that?</a>` : ''; };
document.addEventListener('submit', e => { if (e.target.id !== 'ever-form') return; e.preventDefault(); const v = EVER_STATS.map(([k]) => Number(String(e.target.elements[k].value).replace(/\D/g, '')) || 0); if (v.some(Boolean)) location.hash = '#ever/' + everKey(v); });
document.addEventListener('click', e => { const d = e.target.closest('button')?.dataset; if (d?.everAll) { EVER.all = d.everAll; render(); } else if (d?.everAgain) { delete EVER.got[d.everAgain]; render(); } });
if (typeof GRAPHICS !== 'undefined') GRAPHICS.ever = async a => {
  const ask = everAsk(a.line), k = everKey(ask); await loadEver(k); const d = EVER.got[k]; if (!d || d.down) throw new Error("That didn't load. Try again."); needRows(d.rows, 'Nobody has done it.');
  const top = d.rows[0], cells = r => EVER_STATS.filter((s, i) => i < 3 || ask[i]).filter(([s], i) => r[s] >= 5 || ask[i]).slice(0, 3).map(([s, w]) => [String(r[s]), w]), used = ask.map((n, i) => [n, EVER_STATS[i][1]]).filter(x => x[0]), short = used.length > 1 ? used.map(x => x[0]).join('/') : `${used[0][0]} ${used[0][1]}`, what = used.length > 1 ? used.map(x => x[1]).join(', ') + '. ' : '';
  if (d.count === 1) { const h = pickHead(a, ['The only one since 1993', 'Nobody else has done it'], 'The only one since 1993'); return { name: `only-${top.name}-${k}`, heads: h, paint: playerCard(everMan(top), { title: h.head, rows: [cells(top)], note: `${gamesDay(top.date, true)} ${everFoe(top)}. Stats: ESPN · @tipofftalk` }) }; }
  const count = d.count > 8 && d.men > 3, h = pickHead(a, [], short), rows = count ? d.most.slice(0, 8).map(x => { const date = String(x.year).replace(/(....)(..)(..)/, '$1-$2-$3'), p = everMan({ who: x.who, name: x.name, team: x.team, date }); return { code: p.team, mark: p.mark, name: x.name, value: String(x.n), p: { ...p, head: p.photo } }; }) : d.rows.slice(0, 8).map(r => { const p = everMan(r); return { code: p.team, mark: p.mark, name: r.name, value: everLine(r, ask), small: `${gamesDay(r.date, true)} ${everFoe(r)}`, p: { ...p, head: p.photo } }; });
  return { name: `has-anyone-${k}`, heads: h, paint: listCard({ title: h.head, sub: what + (count ? 'Most since 1993' : `${everTimes(d.count)} since 1993`), rows, note: 'Or better, playoffs included. Stats: ESPN · @tipofftalk' }) };
};
