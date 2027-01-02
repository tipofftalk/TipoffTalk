/* Your own lists: a top 10, a starting five, start bench cut, a tier list. Any player, any era.
   The whole list lives in the address: #rank/top/ID.ID.ID/Title, and #rank/tiers/ID.ID~ID~~ID~/Title with S, A, B, C and D split by ~. */
const RANKS = {
  top: { name: 'Top 10', say: 'Any players, your order.', max: 10, title: n => `My top ${n}` },
  five: { name: 'Starting five', say: 'Five spots, any era.', max: 5, spots: ['PG', 'SG', 'SF', 'PF', 'C'], title: () => 'My starting five' },
  sbc: { name: 'Start, bench, cut', say: 'Three players. One has to go.', max: 3, spots: ['Start', 'Bench', 'Cut'], title: () => 'Start, bench, cut' },
  tiers: { name: 'Tier list', say: 'Sort them one at a time, S to D.', max: 25, title: () => 'Tier list' },
};
const TIERS = [['S', '#e0112b'], ['A', '#e8730c'], ['B', '#c79a00'], ['C', '#188a45'], ['D', '#2563b8']];
const RANK = { pool: [], moving: '', fill: '' };
const safeWord = s => { try { return decodeURIComponent(s); } catch { return ''; } };
function readRank(arg) {
  const [type = '', ids = '', title = ''] = String(arg || '').split('/'), kind = Object.hasOwn(RANKS, type) ? type : '', ok = l => l.split('.').filter(id => /^\w{1,40}$/.test(id));
  if (!kind) return { type: '' };
  const seen = new Set(), once = l => l.filter(id => !seen.has(id) && seen.add(id)), clean = safeWord(title).slice(0, 40).trim();
  // A spot nobody has filled is a 0, so the center stays at center.
  if (kind === 'tiers') { const t = ids.split('~').slice(0, 5).map(x => once(ok(x))); while (t.length < 5) t.push([]); return { type: kind, tiers: t, title: clean }; }
  const list = ids.split('.').map(id => (/^\w{1,40}$/.test(id) && id !== '0' && !seen.has(id) ? (seen.add(id), id) : '')); return { type: kind, list: (RANKS[kind].spots ? Array.from({ length: RANKS[kind].max }, (_, i) => list[i] || '') : list.filter(Boolean)).slice(0, RANKS[kind].max), title: clean };
}
const rankHash = r => `#rank/${r.type}/${r.type === 'tiers' ? r.tiers.map(t => t.join('.')).join('~').replace(/~+$/, '') : r.list.map(x => x || '0').join('.').replace(/(^|\.)(0\.?)+$/, '')}${r.title ? '/' + encodeURIComponent(r.title) : ''}`.replace(/\/$/, '');
/* Today's version of a player if he's playing, his career if he's done. Dressed for the team he's known for. */
function rankMan(id) {
  const cur = SAV.currentData.find(p => p.id === id); if (cur) return cur;
  const old = (ALL_TIME.players || []).find(p => p.id === id); return old ? eraPlayer(old) : null;
}
const rankTitle = r => r.title || RANKS[r.type].title(r.type === 'tiers' ? 0 : r.list.filter(Boolean).length);
const TIER_NAMES = { 'Shai Gilgeous-Alexander': 'SGA', 'Nickeil Alexander-Walker': 'NAW', 'Victor Wembanyama': 'Wemby', 'Kentavious Caldwell-Pope': 'KCP', 'Karl-Anthony Towns': 'KAT', 'Kareem Abdul-Jabbar': 'Kareem', "Shaquille O'Neal": 'Shaq' };
const tierName = p => TIER_NAMES[p.name] || callName(p);

/* The biggest tile that fits every row, so five players look as full as twenty-five. */
function tierGrid(counts, width, height, gap = 6) {
  let best = { w: 0 }; for (let per = 1; per <= 9; per++) { const w = (width - gap * (per - 1)) / per, h = w * 1.02, lines = counts.reduce((n, c) => n + Math.max(1, Math.ceil(c / per)), 0), fit = Math.min(1, (height - gap * (lines - 1)) / (lines * h)); if (w * fit > best.w) best = { w: w * fit, h: h * fit, per }; } return best;
}
const tierCard = ({ title, tiers, note }) => Object.assign(async k => {
  const { BOTTOM } = CARD, used = tiers.map((men, i) => ({ men, i })).filter(t => t.men.length), art = new Map(await Promise.all(used.flatMap(t => t.men).map(async p => [p.id, p.all ? await facePhoto(p) : await firstPhoto(facePics(p, { tile: true }))])));
  k.header(title, '');
  const top = 330, left = 166, gap = 6, room = BOTTOM - top, g = tierGrid(used.map(t => t.men.length), 1080 - left, room, gap), rows = used.map(t => Math.ceil(t.men.length / g.per)), spare = Math.max(0, (room - rows.reduce((n, r) => n + r * (g.h + gap), -gap)) / rows.reduce((a, b) => a + b, 0)), h = g.h + Math.min(spare, g.h * .35);
  let y = top;
  used.forEach((t, n) => {
    const tall = rows[n] * (h + gap) - gap; k.fill(TIERS[t.i][1], 0, y, left - gap, tall); k.fill('#141414', left, y, 1080 - left, tall);
    const s = Math.min(150, tall * .8); k.tall(TIERS[t.i][0], (left - gap) / 2 + 14, y + tall / 2 + s * TALL_CAP / 2, s, { align: 'center' });
    t.men.forEach((p, j) => {
      const x = left + (j % g.per) * (g.w + gap), at = y + Math.floor(j / g.per) * (h + gap), face = art.get(p.id), word = Math.max(26, Math.min(38, g.w * .19)), [base] = cardColors(p.team);
      k.clip(x, at, g.w, h, () => { k.fill(base, x, at, g.w, h); if (face) k.photo(face, x + g.w / 2, at + h - word * 1.25, (h - word * 1.25) * .94, { from: 1 }); else k.tall(p.nick || p.team, x + g.w / 2, at + h * .55, g.w * .3, { align: 'center', max: g.w - 16, color: cardColors(p.team)[1] }); k.fill('#050505', x, at + h - word * 1.3, g.w, word * 1.3); });
      k.small(tierName(p), x + g.w / 2, at + h - word * .24, word, { align: 'center', max: g.w - 8 });
    });
    y += tall + gap;
  });
  k.note(note);
}, { wide: true });
if (typeof GRAPHICS !== 'undefined') GRAPHICS.rank = async a => {
  const r = readRank(a.list); if (!r.type) throw miss('Start a list first.'); if (!ALL_TIME.players && !ALL_TIME.failed) await loadAllTime();
  const plain = rankTitle(r), h = pickHead(a, [], plain);
  if (r.type === 'tiers') { const tiers = r.tiers.map(t => t.map(rankMan).filter(Boolean)); needRows(tiers.flat(), 'Put somebody in a tier first.'); return { name: plain, heads: h, paint: tierCard({ title: h.head, tiers, note: '@tipofftalk' }) }; }
  const spots = RANKS[r.type].spots, men = r.list.map((id, i) => [rankMan(id), i]).filter(x => x[0]), ask = r.type === 'sbc' && a.show !== 'mine';
  if (spots && men.length < spots.length) throw miss(`Fill all ${spots.length} spots first.`); needRows(men, 'Add a player first.');
  const stats = ask && men.every(([p]) => Number.isFinite(p.ppg));
  return { name: plain, heads: h, options: r.type === 'sbc' ? [['show', ask ? 'ask' : 'mine', [['ask', 'Ask them'], ['mine', 'My answer']]]] : [],
    paint: listCard({ title: h.head, sub: '', rows: men.map(([p, i]) => ({ ...(spots ? {} : { n: i + 1 }), code: p.team, name: p.name, p: p.all ? p : { ...p, head: p.head }, value: stats ? `${savFmt(p.ppg)} a game` : ask ? '' : spots ? spots[i] : men.length < 4 ? `No. ${i + 1}` : '', mark: p.oldTeam ? undefined : p.team })), note: stats ? ESPN_LINE : '@tipofftalk' }) };
};

/* Who to sort. Lists come from the numbers, never from us. */
const TIER_FILLS = [['stars', 'Top 20 scorers', () => leagueLeaders('ppg').slice(0, 20)], ['rookies', 'Rookies', () => rookieRows('ppg').slice(0, 15)], ['guards', 'Guards', () => leagueLeaders('ppg').filter(p => posGroup(p) === 'Guard').slice(0, 20)], ['bigs', 'Centers', () => leagueLeaders('ppg').filter(p => posGroup(p) === 'Center').slice(0, 15)], ['legends', 'Retired legends', () => (ALL_TIME.players || []).filter(p => !p.active && p.gp >= 600).sort((a, b) => b.ppg - a.ppg).slice(0, 20)]];
const rankSearch = text => `<div class="sav-searchbar"><input class="find" type="search" id="rank-find" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="${text}" aria-label="${text}"><div class="sav-suggestions" hidden></div></div>`;
const rankTitleBox = r => `<input class="find rank-title" id="rank-title" maxlength="40" autocomplete="off" aria-label="Title" placeholder="${esc(RANKS[r.type].title(r.list?.filter(Boolean).length || 10))}" value="${esc(r.title)}">`;
const rankEnd = r => `<section class="block tight"><p class="line">${makeButton('rank', { list: rankHash(r).slice(6) }, 'Make the post')}</p><p class="line"><button id="rank-link">Copy link</button><button id="rank-clear">Start over</button></p><p id="rank-say" role="status"></p></section>`;
function rankPage() {
  if (!ALL_TIME.players && !ALL_TIME.failed) queueMicrotask(loadAllTime);
  const r = readRank(state.arg);
  if (!r.type) return pageTop('Make your list', '<p class="say">Your order, your take. Then it\'s a post.</p>', 1) + `<section class="block tight">${toolLinks(Object.entries(RANKS).map(([k, v]) => ['rank/' + k, v.name, v.say]))}</section>`;
  if (!SAV.currentData.length || !(ALL_TIME.players || ALL_TIME.failed)) return pageTop(RANKS[r.type].name, statsWait('Loading players'), 2);
  if (r.type === 'tiers') return tiersPage(r);
  const { spots, max, name } = RANKS[r.type], men = r.list.map(id => id && rankMan(id)), full = men.filter(Boolean).length, open = spots ? r.list.indexOf('') : full < max ? full : -1;
  const last = full ? '' : load('tt-rank-' + r.type, '');
  const row = (p, i) => `<li class="rank-row" style="${p ? teamStyle(p.team) : ''}"><i>${spots ? spots[i] : i + 1}</i>${p ? `${cutout(p, { tile: true, w: 260 })}<b>${esc(p.name)}</b><span><button data-rank-up="${i}" ${i ? '' : 'disabled'} aria-label="Move ${esc(p.name)} up">↑</button><button data-rank-down="${i}" ${i < r.list.length - 1 ? '' : 'disabled'} aria-label="Move ${esc(p.name)} down">↓</button><button data-rank-out="${i}" aria-label="Take ${esc(p.name)} out">✕</button></span>` : `<b class="open">${i === open ? 'Next' : 'Open'}</b>`}</li>`;
  return `<section class="block first">${headline(name, { lines: 1, max: 200, tag: 'h1' })}${full ? rankTitleBox(r) : `<p class="say">${RANKS[r.type].say}</p>${last && readRank(last).list?.some(Boolean) ? `<p class="line"><a href="#rank/${esc(last)}">Pick up where you left off</a></p>` : ''}`}</section>
${full || spots ? `<ol class="rank-rows">${men.map(row).join('')}</ol>` : ''}<section class="block tight">${open >= 0 ? rankSearch(spots ? `Who's your ${({ PG: 'point guard', SG: 'shooting guard', SF: 'small forward', PF: 'power forward', C: 'center', Start: 'starter', Bench: 'bench guy', Cut: 'cut' })[spots[open]]}?` : `Who's number ${full + 1}?`) : ''}</section>${full && (!spots || full === spots.length) ? rankEnd(r) : ''}`;
}
function tiersPage(r) {
  const placed = new Set(r.tiers.flat()), pool = RANK.pool.filter(id => !placed.has(id) && rankMan(id)), id = RANK.moving || pool[0], p = id && rankMan(id), n = placed.size;
  const board = n ? `<section class="block tight"></section><div class="tiers">${r.tiers.map((t, i) => `<div><b style="background:${TIERS[i][1]}">${TIERS[i][0]}</b><ul>${t.map(x => [x, rankMan(x)]).filter(x => x[1]).map(([x, m]) => `<li style="${teamStyle(m.team)}"><button data-tier-move="${esc(x)}" aria-label="Move ${esc(m.name)}" ${x === RANK.moving ? 'aria-pressed="true"' : ''}>${cutout(m, { tile: true, w: 200 })}<small>${esc(tierName(m))}</small></button></li>`).join('')}</ul></div>`).join('')}</div><p class="note block">Tap a face to move him.</p>` : '';
  const keys = `<div class="tier-keys" role="group" aria-label="Tier">${TIERS.map(([l, c], i) => `<button data-tier="${i}" style="background:${c}">${l}</button>`).join('')}</div>`;
  if (!p) return `<section class="block first">${headline(n ? 'Your tiers' : 'Tier list', { lines: 1, max: 220, tag: 'h1' })}${n ? rankTitleBox(r) : `<p class="say">Who are we sorting?</p>${readRank(load('tt-rank-tiers', '')).tiers?.flat().length ? `<p class="line"><a href="#rank/${esc(load('tt-rank-tiers', ''))}">Pick up where you left off</a></p>` : ''}`}</section>${n ? board + rankEnd(r) : ''}<section class="block tight">${n ? '<h2 class="rem-h">Add more</h2>' : ''}<ul class="tries">${TIER_FILLS.map(([k, l]) => `<li><button data-tier-fill="${k}">${esc(l)}</button></li>`).join('')}</ul>${rankSearch('Or add anyone')}</section>`;
  return `<section class="slide star tier-now" style="${teamStyle(p.team)}">${p.oldTeam ? '' : img(logo(p.team), 'crest')}${cutout(p)}<i class="rise"></i><div class="copy"><p class="kicker">${RANK.moving ? 'Move him' : `${pool.length} left`}</p>${headline(esc(p.name), { lines: 1, max: 150, tag: 'h1' })}<div class="stats">${bigStat(savFmt(p.ppg), 'Points')}${bigStat(savFmt(p.rpg), 'Rebounds')}${bigStat(savFmt(p.apg), 'Assists')}</div>${keys}<p class="line"><button id="tier-skip">${RANK.moving ? 'Take him out' : 'Skip him'}</button>${n && !RANK.moving ? '<button id="tier-done">I\'m done</button>' : ''}</p></div></section>${board}`;
}
function rankGo(r, top) { const hash = rankHash(r); state.arg = hash.slice(6); setUrl(hash); if ((r.tiers || [r.list]).flat().some(Boolean)) saveLocal('tt-rank-' + r.type, state.arg); render(); if (top) scrollTo({ top: 0 }); }
document.addEventListener('click', e => {
  const b = e.target.closest('button'), d = b?.dataset; if (!b || state.page !== 'rank') return; const r = readRank(state.arg); if (!r.type) return;
  const swap = (i, j) => { if (j < 0 || j >= r.list.length) return; [r.list[i], r.list[j]] = [r.list[j], r.list[i]]; rankGo(r); };
  if (d.rankUp) swap(Number(d.rankUp), Number(d.rankUp) - 1); else if (d.rankDown) swap(Number(d.rankDown), Number(d.rankDown) + 1);
  else if (d.rankOut) { if (RANKS[r.type].spots) r.list[d.rankOut] = ''; else r.list.splice(d.rankOut, 1); rankGo(r); }
  else if (d.rankAdd) {
    if (r.type === 'tiers') { RANK.moving = ''; RANK.pool = [d.rankAdd, ...RANK.pool.filter(x => x !== d.rankAdd)]; if (r.tiers.flat().includes(d.rankAdd)) RANK.moving = d.rankAdd; render(); scrollTo({ top: 0 }); return; }
    if (r.list.includes(d.rankAdd)) { b.parentElement.innerHTML = '<div class="wait">He\'s already on your list.</div>'; return; }
    const at = RANKS[r.type].spots ? r.list.indexOf('') : r.list.length; if (at < 0 || at >= RANKS[r.type].max) return; r.list[at] = d.rankAdd; rankGo(r); $('#rank-find')?.focus({ preventScroll: true });
  } else if (d.tier) {
    const p = RANK.moving || RANK.pool.find(x => !r.tiers.flat().includes(x) && rankMan(x)); if (!p) return; r.tiers = r.tiers.map(t => t.filter(x => x !== p)); if (r.tiers.flat().length >= RANKS.tiers.max) return; r.tiers[d.tier].push(p); RANK.pool = RANK.pool.filter(x => x !== p); RANK.moving = ''; rankGo(r, true);
  } else if (d.tierMove) { RANK.moving = d.tierMove; render(); scrollTo({ top: 0 }); }
  else if (d.tierFill) { const have = new Set(r.tiers.flat()); RANK.pool = TIER_FILLS.find(f => f[0] === d.tierFill)[2]().map(p => p.id).filter(x => !have.has(x)).slice(0, RANKS.tiers.max - have.size); render(); scrollTo({ top: 0 }); }
  else if (b.id === 'tier-skip') { if (RANK.moving) { r.tiers = r.tiers.map(t => t.filter(x => x !== RANK.moving)); RANK.moving = ''; rankGo(r, true); } else { const have = r.tiers.flat(), at = RANK.pool.findIndex(x => !have.includes(x) && rankMan(x)); RANK.pool.splice(at, 1); render(); } }
  else if (b.id === 'tier-done') { RANK.pool = []; render(); scrollTo({ top: 0 }); }
  else if (b.id === 'rank-clear') { RANK.pool = []; RANK.moving = ''; rankGo({ type: r.type, title: '', ...(r.type === 'tiers' ? { tiers: [[], [], [], [], []] } : { list: [] }) }, true); }
  else if (b.id === 'rank-link') shareText(`${location.origin}${location.pathname}${rankHash(r)}`, $('#rank-say'), rankTitle(r));
});
document.addEventListener('input', e => {
  if (e.target.id === 'rank-find') { const box = e.target.nextElementSibling, q = e.target.value.trim(); box.hidden = !q; if (q) box.innerHTML = rankFound(q, 'rank-add'); }
  else if (e.target.id === 'rank-title') { const r = { ...readRank(state.arg), title: e.target.value.trim() }, hash = rankHash(r), make = document.querySelector('[data-make="rank"]'); state.arg = hash.slice(6); setUrl(hash); saveLocal('tt-rank-' + r.type, state.arg); if (make) make.dataset.args = JSON.stringify({ list: state.arg }); }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && ['rank-find', 'blind-find'].includes(e.target.id)) { e.preventDefault(); e.target.nextElementSibling.querySelector('button')?.click(); } else if (e.key === 'Enter' && e.target.id === 'rank-title') e.target.blur(); });
