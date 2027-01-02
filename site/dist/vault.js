/* The Vault: every 40-point, 22-rebound or 18-assist night since November 1993, from ESPN's box scores. It runs three things:
   The Vault (#vault), On this day (#onthisday/01-22) and the guessing game Who dropped it? (#play/dropped).
   The file is made by scripts/vault. Old teams keep their old names and jerseys. */
const VAULT = { rows: null, by: null, info: null, busy: null, down: false, recent: null, asked: false, quiz: null, limit: 30 };
const VAULT_STATS = { pts: ['Points', 'points', 40], reb: ['Rebounds', 'rebounds', 22], ast: ['Assists', 'assists', 18] };
const VAULT_ERAS = { all: ['Since 1993', 1993, 2100], '90s': ['90s', 1993, 1999], '00s': ['2000s', 2000, 2009], '10s': ['2010s', 2010, 2019], '20s': ['2020s', 2020, 2029] };
function readVault(d) {
  const rows = d.r.map(([g, p, home, pts, reb, ast, stl, blk, fgm, fga, thm, tha, ftm, fta, counted]) => {
    const [id, day, year, round, n, h, hp, a, ap] = d.g[g], [who, name] = d.p[p], s = String(day), us = home ? hp : ap, them = home ? ap : hp;
    return { id, who, name, date: `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6)}`, year, round, n, team: home ? h : a, opponent: home ? a : h, home: !!home, away: !home, us, them, won: us > them, result: us > them ? 'W' : 'L', score: `${Math.max(us, them)}-${Math.min(us, them)}`, post: round !== 0 && round !== 'in', pts, reb, ast, stl, blk, fgm, fga, thm, tha, ftm, fta, played: true, counted: !!counted };
  });
  return { rows, info: { first: d.first, last: d.last, games: d.games, missing: d.missing } };
}
/* Games from after the file was made, so last night's 50 is here without anybody updating anything. Without it the page still works. */
async function loadRecent() {
  if (VAULT.asked) return VAULT.asked;
  return VAULT.asked = (async () => { try { const r = await fetch('/api/recent'); if (!r.ok) throw 0; const d = await r.json(); if (!Array.isArray(d.all)) throw 0; VAULT.recent = d; } catch { setTimeout(() => { if (!VAULT.recent) VAULT.asked = false; }, 60000); } })();
}
/* The file and the newer games as one. A night that is in both counts once. */
function joinVault(base, d) {
  if (!d?.g) return base; const more = readVault(d).rows.filter(r => Number(r.date.replaceAll('-', '')) > base.info.last);
  return { rows: [...base.rows, ...more], info: { ...base.info, last: Math.max(base.info.last, d.last || 0), games: base.info.games + (d.all || []).filter(g => g[0] > base.info.last).length, missing: base.info.missing + (d.missing || 0) } };
}
async function loadVault() {
  if (VAULT.rows || VAULT.busy) return VAULT.busy;
  VAULT.busy = (async () => { try { const r = await fetch('data/vault.json'); if (!r.ok) throw 0; const base = readVault(await r.json()); await Promise.race([loadRecent(), new Promise(d => setTimeout(d, 5000))]); Object.assign(VAULT, joinVault(base, VAULT.recent), { down: false }); if (!ALL_TIME.players && !ALL_TIME.failed) await loadAllTime(); } catch { VAULT.down = true; } })().finally(() => { VAULT.busy = null; if (['vault', 'onthisday', 'rivals', 'play', 'home'].includes(state.page)) render(); });
  return VAULT.busy;
}
const isTriple = r => [r.pts, r.reb, r.ast, r.stl, r.blk].filter(n => n >= 10).length >= 3;
/* How big a night it was, so 30 rebounds can sit next to 55 points. Only used to put them in order. */
const nightSize = r => Math.max(r.pts, (r.reb || 0) * 1.85, r.ast * 2.5) + (r.post ? 7 : 0) + (isTriple(r) ? 6 : 0);
const mainStat = r => (r.pts >= 40 ? 'pts' : ['reb', 'ast'].filter(k => r[k] >= VAULT_STATS[k][2]).sort((a, b) => r[b] / VAULT_STATS[b][2] - r[a] / VAULT_STATS[a][2])[0] || 'pts');
const nightRound = r => (r.round === 'in' ? 'play-in' : !r.post ? '' : r.round === 'po' ? 'playoffs' : `${{ 1: 'first round', 2: 'second round', 3: 'conference finals', 4: 'Finals' }[r.round]}${r.n ? `, Game\u00a0${r.n}` : ''}`);
const nightFoe = r => `${r.away ? 'at' : 'vs'} the ${eraLook(r.opponent, r.year).nick || teamShort(r.opponent)}`;
const nightScore = r => `${r.won ? 'won' : 'lost'} ${r.score}`;
function vaultMan(r) {
  const old = (ALL_TIME.players || []).find(x => x.id === r.who), now = SAV.currentData.find(x => x.id === r.who), p = now ? { ...now, nba: now.nba || old?.nba } : old || { id: r.who, name: r.name, team: r.team }, man = eraPlayer(p, { team: r.team, year: r.year });
  // No photo in that jersey? The team's logo, as long as the team still has the name it had then.
  return { ...man, mark: man.look.nick === teamShort(r.team) ? r.team : '' };
}
const smallPic = p => (p.photo ? p.photo + (/api\/headshot/.test(p.photo) ? '&small=1' : '') : '');
/* His photo, and what to show if it isn't there. */
const vaultPic = p => `<span class="rem-pic" data-mark="${esc(p.mark)}" data-nick="${esc(p.look.nick || '')}">${p.photo ? img(smallPic(p), '', '') : vaultNoPic(p.mark, p.look.nick)}</span>`;
const vaultNoPic = (mark, nick) => (mark ? `<img class="club" src="${esc(logo(mark))}" alt="">` : `<i>${esc(nick || '')}</i>`);
const vaultHero = p => (p.photo ? img(p.photo, 'cutout', '') : p.mark ? `<img class="cutout club" src="${esc(logo(p.mark))}" alt="">` : '');
document.addEventListener('error', e => { // that season's photo isn't at NBA.com after all
  const i = e.target, at = i.tagName === 'IMG' && !i.classList.contains('club') && i.closest('[data-mark]'); if (!at) return;
  if (at.classList.contains('rem-pic')) at.innerHTML = vaultNoPic(at.dataset.mark, at.dataset.nick); else if (i.classList.contains('cutout')) { if (at.dataset.mark) i.outerHTML = `<img class="cutout club" src="${esc(logo(at.dataset.mark))}" alt="">`; else i.remove(); }
}, true);

/* stat: pts, reb, ast, or a count like forty. */
function vaultList(stat, era = 'all', only = 'all') {
  const [, from, to] = VAULT_ERAS[era] || VAULT_ERAS.all, key = stat === 'forty' || stat === 'fifty' ? 'pts' : stat, least = stat === 'fifty' ? 50 : VAULT_STATS[key][2];
  const rows = (VAULT.rows || []).filter(r => r[key] >= least && Number(r.date.slice(0, 4)) >= from && Number(r.date.slice(0, 4)) <= to && (only !== 'playoffs' || r.post));
  if (key === stat) return rows.sort((a, b) => b[key] - a[key] || nightSize(b) - nightSize(a) || b.date.localeCompare(a.date));
  const by = new Map(); for (const r of rows) { const x = by.get(r.who) || by.set(r.who, { who: r.who, name: r.name, n: 0, best: r }).get(r.who); x.n++; if (r.pts > x.best.pts) x.best = r; }
  // ESPN has no box score for a few 2001 playoff games everybody remembers. They count here, they just have no page.
  if (from <= 2001 && to >= 2001 && least === 40) for (const [who, , n] of VAULT_LOST) if (by.has(who)) by.get(who).n += n;
  return [...by.values()].sort((a, b) => b.n - a.n || b.best.pts - a.best.pts);
}
/* 40-point games ESPN is missing. Iverson: 46 and 44 on the Bucks (June 1 and 3, 2001) and 48 in Game 1 of the Finals (June 6).
   Shaq: 44 in that same Game 1. Checked against ESPN's and NBA.com's 2001 game stories and Wikipedia's page on the 2001 Finals. */
const VAULT_LOST = [['366', 'Allen Iverson', 3], ['614', "Shaquille O'Neal", 1]];
const VAULT_TITLES = { pts: 'Biggest scoring nights', reb: 'Most rebounds in a game', ast: 'Most assists in a game', forty: 'Most 40-point games', fifty: 'Most 50-point games' };
const vaultSpan = (era, only) => `${era === 'all' ? 'Since November 1993' : `In the ${VAULT_ERAS[era][0]}`}${only === 'playoffs' ? ', playoffs only' : ''}`;
function vaultPick(parts) { const [stat, era, only] = parts; return { stat: VAULT_TITLES[stat] ? stat : 'pts', era: Object.hasOwn(VAULT_ERAS, era || '') ? era : 'all', only: only === 'playoffs' ? only : 'all' }; }
/* One row: his photo in that year's jersey, the night, the number. Tap it for the graphic. */
function nightRow(r, key = mainStat(r), lead = '') {
  const p = vaultMan(r), rest = ['pts', 'reb', 'ast'].filter(k => k !== key && r[k] !== null).map(k => `${r[k]} ${k}`).join(', ');
  return `<li class="rem-man night" style="${teamStyle(p.team)}">${vaultPic(p)}<div><b>${esc(r.name)}</b><small>${esc(lead || gamesDay(r.date, true))} ${esc(nightFoe(r))}${r.post ? `<br>${esc(nightRound(r))}` : ''}<br>${rest}, <span class="nb">${nightScore(r)}</span></small></div><strong>${r[key]}<small>${VAULT_STATS[key][1]}</small></strong><button data-make="night" data-args="${esc(JSON.stringify({ id: r.id, who: r.who }))}" aria-label="Make a graphic of ${esc(`${r.name}, ${r[key]} ${VAULT_STATS[key][1]}, ${gamesDay(r.date, true)}`)}"></button></li>`;
}
const vaultWait = name => pageTop(name, VAULT.down ? '<p class="say">The Vault didn\'t load.</p><p class="line"><button id="vault-retry">Try again</button></p>' : '<p class="wait">Opening the Vault</p>');
const vaultNote = () => `<p class="note">From ${VAULT.info.games.toLocaleString('en-US')} games, regular season and playoffs, Nov 1993 to ${esc(gamesDay(String(VAULT.info.last).replace(/(....)(..)(..)/, '$1-$2-$3'), true))}. ESPN has no player numbers for ${VAULT.info.missing} of them, and nothing we can use before that, so Wilt's 100 and most of Jordan aren't here. Cup finals count. Stats: ESPN.</p>`;
function vaultPage() {
  queueMicrotask(loadVault); if (!VAULT.rows) return vaultWait('The Vault');
  const on = vaultPick(location.hash.split('/').slice(1)), list = vaultList(on.stat, on.era, on.only), link = (o, l) => { const x = { ...on, ...o }; return `<a href="#vault/${x.stat}/${x.era}${x.only === 'playoffs' ? '/playoffs' : ''}"${Object.entries(o).every(([k, v]) => on[k] === v) ? ' aria-current="true"' : ''}>${esc(l)}</a>`; }, count = on.stat === 'forty' || on.stat === 'fifty';
  const picks = `<div class="block level-pick"><div class="pick scroll">${[['pts', 'Points'], ['reb', 'Rebounds'], ['ast', 'Assists'], ['forty', 'Most 40s'], ['fifty', 'Most 50s']].map(([k, l]) => link({ stat: k }, l)).join('')}</div><div class="pick scroll">${Object.entries(VAULT_ERAS).map(([k, [l]]) => link({ era: k }, l)).join('')}</div><div class="pick">${link({ only: 'all' }, 'All games')}${link({ only: 'playoffs' }, 'Playoffs')}</div>${list.length ? `<p class="line">${makeButton('vault', on, 'Make a top 8 graphic')}<a href="#onthisday">On this day</a></p>` : ''}</div>`;
  if (!list.length) return pageTop('The Vault') + picks + `<p class="say block">Nobody did it ${esc(vaultSpan(on.era, on.only).replace(/^[SI]/, c => c.toLowerCase()))}.</p>`;
  const top = count ? list[0].best : list[0], p = vaultMan(top), num = count ? list[0].n : top[on.stat];
  const rows = list.slice(0, VAULT.limit).map(x => { if (!count) return nightRow(x, on.stat); const m = vaultMan(x.best); return `<li class="rem-man night" style="${teamStyle(m.team)}">${vaultPic(m)}<div><b>${esc(x.name)}</b><small>Best: ${x.best.pts} ${esc(nightFoe(x.best))}, ${esc(gamesDay(x.best.date, true))}</small></div><strong>${x.n}<small>games</small></strong><button data-make="night" data-args="${esc(JSON.stringify({ id: x.best.id, who: x.who }))}" aria-label="Make a graphic of ${esc(x.name)}'s best night"></button></li>`; }).join('');
  return `<section class="slide star short" data-mark="${esc(p.mark)}" style="${teamStyle(p.team)}">${vaultHero(p)}<i class="rise"></i><div class="copy"><p class="kicker">The Vault</p>${headline(esc(top.name), { lines: 2, max: heroMax(), tag: 'h1' })}<div class="mega"><b>${num}</b><small>${count ? `${on.stat === 'forty' ? 40 : 50}-point<br>games` : `${VAULT_STATS[on.stat][1]}<br>${esc(gamesDay(top.date, true))}`}</small></div></div></section>${picks}<ol class="rem-men">${rows}</ol><div class="block">${list.length > VAULT.limit ? `<p class="line"><button id="vault-more">Show more</button></p>` : ''}${vaultNote()}</div>`;
}

/* On this day. Every big night on one date, whatever the year. */
const dayOf = s => (/^\d\d-\d\d$/.test(s || '') && Number.isFinite(Date.parse(`2024-${s}T12:00:00`)) && new Date(`2024-${s}T12:00:00`).getDate() === Number(s.slice(3)) ? s : gameDay().slice(5));
const dayShift = (day, n) => { const d = new Date(`2024-${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(5, 10); };
const dayWords = day => dayName(`2024-${day}`, { month: 'long', day: 'numeric' });
/* Biggest first, and each man once, so one date is never three Harden games in a row. Tonight's own games aren't history yet. */
function dayNights(day, rows = VAULT.rows || [], now = gameDay()) { const seen = new Set(); return rows.filter(r => r.date.slice(5) === day && r.date < now).sort((a, b) => nightSize(b) - nightSize(a) || b.date.localeCompare(a.date)).filter(r => !seen.has(r.who) && seen.add(r.who)); }
function dayPage() {
  queueMicrotask(loadVault); if (!VAULT.rows) return vaultWait('On this day');
  const day = dayOf(location.hash.split('/')[1]), list = dayNights(day), top = list[0], back = dayShift(day, -1), on = dayShift(day, 1), days = `<div class="day"><a href="#onthisday/${back}">${esc(dayName('2024-' + back, { month: 'short', day: 'numeric' }))}</a><label><span>${esc(dayWords(day))}</span><input type="date" id="vault-day" value="2024-${day}" aria-label="Pick a date, like your birthday"></label><a href="#onthisday/${on}">${esc(dayName('2024-' + on, { month: 'short', day: 'numeric' }))}</a></div>`;
  if (!top) return pageTop('On this day', days, 2) + `<p class="say block">No 40-point nights on ${esc(dayWords(day))} since 1993.</p><div class="block"><p class="line"><a href="#vault">Open the Vault</a></p></div>`;
  const p = vaultMan(top), key = mainStat(top);
  return `<section class="slide star short" data-mark="${esc(p.mark)}" style="${teamStyle(p.team)}">${vaultHero(p)}<i class="rise"></i><div class="copy"><p class="kicker">On this day in ${top.date.slice(0, 4)}</p>${headline(esc(top.name), { lines: 2, max: heroMax(), tag: 'h1' })}<div class="mega"><b>${top[key]}</b><small>${VAULT_STATS[key][1]}<br>${esc(nightFoe(top))}</small></div></div></section>
<section class="block">${days}<p class="line">${makeButton('night', { id: top.id, who: top.who, day: true }, 'Make this a graphic')}${list.length > 2 ? makeButton('onthisday', { day }, 'Make the whole day a post') : ''}</p></section><ol class="rem-men">${list.slice(0, 20).map(r => nightRow(r)).join('')}</ol><div class="block"><p class="line"><a href="#vault">Open the Vault</a><a href="#play/dropped">Play Who dropped it?</a></p>${vaultNote()}</div>`;
}
/* One line for the home page. */
function dayHome() {
  if (!VAULT.rows) { if (!VAULT.down) setTimeout(loadVault, 1500); return ''; }
  const r = dayNights(gameDay().slice(5))[0]; if (!r) return ''; const p = vaultMan(r), key = mainStat(r);
  return `<section class="slide star day-slide" data-mark="${esc(p.mark)}" style="${teamStyle(p.team)}">${vaultHero(p)}<i class="rise"></i><div class="copy"><p class="kicker">On this day in ${r.date.slice(0, 4)}</p><a href="#onthisday">${headline(esc(r.name), { lines: 2, max: 150 })}</a><div class="mega"><b>${r[key]}</b><small>${VAULT_STATS[key][1]}<br>${esc(nightFoe(r))}</small></div></div></section>`;
}

/* Who dropped it? A real night with the name taken off, and four men to pick from. */
function newDropped(streak = 0, rows = VAULT.rows, roll = Math.random) {
  const known = new Set((ALL_TIME.players || []).map(p => p.id)), from = list => list[Math.floor(roll() * list.length)], counts = new Map(); for (const r of rows) counts.set(r.who, (counts.get(r.who) || 0) + 1);
  const famous = rows.filter(r => r.pts >= (streak > 5 ? 45 : 50) && known.has(r.who) && counts.get(r.who) >= (streak > 5 ? 3 : 8)); if (!famous.length) return null;
  const r = from(famous), near = [...new Map(rows.filter(x => x.who !== r.who && Math.abs(x.year - r.year) <= 2 && known.has(x.who) && counts.get(x.who) >= 5 && x.pts >= 40).map(x => [x.who, x])).values()], wrong = [];
  while (wrong.length < 3 && near.length) { const x = near.splice(Math.floor(roll() * near.length), 1)[0]; if (!rows.some(y => y.id === r.id && y.who === x.who)) wrong.push(x); }
  if (wrong.length < 3) return null;
  const four = [r, ...wrong].map(x => ({ x, at: roll() })).sort((a, b) => a.at - b.at).map(({ x }) => ({ id: x.who, name: x.name }));
  return { r, four, streak, pick: '' };
}
function droppedPage() {
  queueMicrotask(loadVault); const d = VAULT.rows && ALL_TIME.players && (VAULT.quiz ||= newDropped()), best = load('tt-dropped-best', 0); if (!d) return vaultWait('Who dropped it?');
  const { r, pick } = d, right = pick === r.who, p = pick && vaultMan(r), look = eraLook(r.team, r.year);
  return `<section class="block first rem-hit drop-top" style="${teamStyle(look.colors)}">${headline(!pick ? 'Who dropped it?' : right ? 'Yes' : 'Nope', { lines: 1, max: 110, tag: 'h1' })}<ul class="rem-nums">${[[r.pts, 'points'], [r.reb, 'rebounds'], [r.ast, 'assists']].filter(x => x[0] !== null).map(([v, l]) => `<li><b>${v}</b><small>${l}</small></li>`).join('')}</ul><p class="rem-sub">For the ${esc(look.nick || teamShort(r.team))} ${esc(nightFoe(r))}. ${esc(gamesDay(r.date, true))}${r.post ? `, ${esc(nightRound(r))}` : ''}.</p></section>
<section class="block"><ul class="drop-four">${d.four.map(m => `<li><button data-dropped="${esc(m.id)}" ${pick ? 'disabled' : ''} class="${pick ? (m.id === r.who ? 'right' : m.id === pick ? 'wrong' : 'out') : ''}">${esc(m.name)}${pick && m.id === r.who ? '<small>It was him</small>' : pick === m.id ? '<small>Your guess</small>' : ''}</button></li>`).join('')}</ul>${pick ? `<p class="line"><button id="dropped-next">${right ? 'Next' : 'Start again'}</button>${makeButton('night', { id: r.id, who: r.who })}</p>` : ''}<div class="stats">${bigStat(d.streak, 'In a row')}${bigStat(best, 'Your best')}</div></section>`;
}
function pickDropped(id) {
  const d = VAULT.quiz; if (!d || d.pick || !d.four.some(m => m.id === id)) return; d.pick = id;
  if (id === d.r.who) { d.streak++; if (d.streak > load('tt-dropped-best', 0)) saveLocal('tt-dropped-best', d.streak); d.next = d.streak; } else d.next = 0;
  render();
}

if (typeof GRAPHICS !== 'undefined') {
  const open = async () => { await loadVault(); if (!VAULT.rows) throw Object.assign(new Error("The Vault didn't load. Try again."), { friendly: true }); };
  GRAPHICS.night = async a => {
    await open(); const r = needRows(VAULT.rows.filter(x => x.id === a.id && x.who === a.who), "That night isn't in the Vault.")[0], key = mainStat(r), plain = `${r[key]} ${VAULT_STATS[key][1]} ${nightFoe(r)}`, then = `On this day in ${r.date.slice(0, 4)}`, h = pickHead(a, a.day ? [then] : [plain, then], plain);
    return { name: `${r.name}-${r.date}`, heads: h, paint: playerCard(vaultMan(r), { title: h.head, rows: [vaultCells(r, key)], note: `${gamesDay(r.date, true)}${nightRound(r) ? `, ${nightRound(r)}` : ''}${h.head === then ? ` ${nightFoe(r)}` : ''}. ${r.won ? 'Won' : 'Lost'} ${r.score}. ${ESPN_LINE}` }),
      video: () => lineReel(vaultMan(r), { head: h.head === plain ? then : h.head, cells: vaultReelCells(r, key), score: `${r.won ? 'W' : 'L'} ${r.score} ${nightFoe(r)}`, note: `${gamesDay(r.date, true)}. ${ESPN_LINE}` }) };
  };
  GRAPHICS.onthisday = async a => {
    await open(); const day = dayOf(a.day), list = needRows(dayNights(day), `No 40-point nights on ${dayWords(day)}.`), rows = list.slice(0, 6), h = pickHead(a, [], `On this day`);
    return { name: `on-this-day-${day}`, heads: h, roll: [['onthisday', { ...a, day }], ...list.slice(0, 9).map(r => ['night', { id: r.id, who: r.who, day: true }])], paint: listCard({ title: h.head, sub: dayWords(day), rows: rows.map(r => nightLine(r)), note: `Since 1993. ${ESPN_LINE}` }),
      video: list.length > 2 && (() => countReel(list.map(r => vaultCount(r)), { title: 'On this day', sub: dayWords(day), note: `Since 1993. ${ESPN_LINE}` })) };
  };
  GRAPHICS.vault = async a => {
    await open(); const on = vaultPick([a.stat, a.era, a.only]), count = on.stat === 'forty' || on.stat === 'fifty', list = needRows(vaultList(on.stat, on.era, on.only), 'Nobody did it in those years.'), h = pickHead(a, [], VAULT_TITLES[on.stat]);
    return { name: `vault-${on.stat}-${on.era}`, heads: h, options: [['stat', on.stat, [['pts', 'Points'], ['reb', 'Rebounds'], ['ast', 'Assists'], ['forty', 'Most 40s'], ['fifty', 'Most 50s']]], ['era', on.era, Object.entries(VAULT_ERAS).map(([k, [l]]) => [k, l])], ['only', on.only, [['all', 'All games'], ['playoffs', 'Playoffs']]]],
      roll: [['vault', { ...a, ...on }], ...list.slice(0, 9).map(x => ['night', { id: (x.best || x).id, who: x.who }])],
      paint: listCard({ title: h.head, sub: vaultSpan(on.era, on.only), rows: list.slice(0, 8).map(x => (count ? { ...nightLine(x.best, 'pts'), value: String(x.n), small: `Best: ${x.best.pts}, ${gamesDay(x.best.date, true)}` } : nightLine(x, on.stat))), note: ESPN_LINE }),
      video: list.length > 2 && (() => countReel(list.map(x => (count ? { ...vaultCount(x.best, 'pts'), value: x.n, label: `${on.stat === 'forty' ? 40 : 50}-point games`, small: `Best: ${x.best.pts}, ${gamesDay(x.best.date, true)}` } : vaultCount(x, on.stat))), { title: VAULT_TITLES[on.stat], sub: vaultSpan(on.era, on.only), note: ESPN_LINE })) };
  };
}
/* His number that night first, then the two that stand out. */
function vaultCells(r, key) {
  const cells = bestNight({ ...r, reb: r.reb || 0, three: `${r.thm}-${r.tha}`, fg: `${r.fgm}-${r.fga}` }), word = VAULT_STATS[key][1];
  if (key === 'pts' || cells.some(c => c[1] === word)) return cells; return [cells[0], [String(r[key]), word], ...cells.slice(1)].slice(0, 3);
}
/* A few more for a video, where they land one at a time: everything worth stopping for. */
const vaultReelCells = (r, key) => { const l = vaultCells(r, key), has = w => l.some(c => c[1] === w); for (const [k, low, w] of [['reb', 6, 'rebounds'], ['ast', 5, 'assists'], ['stl', 3, 'steals'], ['blk', 3, 'blocks']]) if (r[k] >= low && !has(w)) l.push([String(r[k]), w]); return l.slice(0, 5); };
const vaultCount = (r, key = mainStat(r)) => { const p = vaultMan(r); return { p, mark: p.mark, name: r.name, value: r[key], label: VAULT_STATS[key][1], small: `${gamesDay(r.date, true)} ${nightFoe(r)}` }; };
const nightLine = (r, key = mainStat(r)) => { const p = vaultMan(r); return { code: p.team, mark: p.mark, name: r.name, value: `${r[key]}${key === 'pts' ? '' : ' ' + key}`, small: `${gamesDay(r.date, true)} ${nightFoe(r)}`, p: { ...p, head: p.photo } }; };
document.addEventListener('change', e => { if (e.target.id === 'vault-day' && e.target.value) location.hash = '#onthisday/' + e.target.value.slice(5); });
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'vault-retry') { VAULT.down = false; loadVault(); render(); } else if (b.id === 'vault-more') { VAULT.limit += 30; render(); }
  else if (b.dataset.dropped) pickDropped(b.dataset.dropped); else if (b.id === 'dropped-next') { VAULT.quiz = newDropped(VAULT.quiz.next || 0); render(); scrollTo({ top: 0 }); }
});
