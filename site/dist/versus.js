/* Any two players, any year: whole careers, a season each, or the same age.
   #versus/ONE-TWO, #versus/ONE-TWO/career, #versus/ONE-TWO/season/2027-1999, #versus/ONE-TWO/age/20
   Season rows come from loadCareer in player.js. The page never says who is better. */

/* ESPN's own career row, for players who aren't in the all-timers file yet. */
function careerLine(d) {
  const c = (d.categories || []).find(x => x.name === 'averages');
  return c?.totals?.length ? Object.fromEntries(c.names.map((n, i) => [n, /.-/.test(c.totals[i]) ? c.totals[i] : Number(c.totals[i])])) : null;
}
const VS_MODES = [['career', 'Careers'], ['season', 'Pick seasons'], ['age', 'Same age']];
const VS_TRY = [['Cooper Flagg', 'Kobe Bryant', 'age/20', 'Flagg and Kobe at 20'], ['LeBron James', 'Michael Jordan', 'career', 'LeBron and Jordan, whole careers'], ['Stephen Curry', 'Larry Bird', 'age/27', 'Curry and Bird at 27']];

/* Who and what the address asks for. Names never get swapped for somebody else. */
function readVersus(arg) {
  const [who = '', mode = '', pick = ''] = String(arg || '').split('/'), ids = who.split('-').slice(0, 2).map(x => (/^\w+$/.test(x) ? x : ''));
  return { ids: [ids[0] || '', ids[1] || ''], mode: VS_MODES.some(m => m[0] === mode) ? mode : '', age: mode === 'age' && /^\d\d$/.test(pick) ? Number(pick) : 0, years: mode === 'season' ? pick.split('-').map(y => (/^\d{4}$/.test(y) ? Number(y) : 0)) : [] };
}
const versusHash = (ids, mode = '', pick = '') => '#versus/' + [ids.join('-').replace(/-$/, ''), mode, pick].filter(Boolean).join('/');

/* The season at that age. With none, the closest one, and when two are as close, the later one. */
function seasonAt(seasons, age) {
  const aged = seasons.filter(s => s.age), best = [...aged].sort((a, b) => Math.abs(a.age - age) - Math.abs(b.age - age) || b.age - a.age)[0];
  return best ? { season: best, exact: best.age === age } : null;
}
/* What to show when the address doesn't say. */
function versusDefault(a, b, sa, sb) {
  if (a.id === b.id) return 'season';
  if (a.cur && b.cur) return 'season';
  return (a.cur || b.cur) && sa.some(s => s.age) && sb.some(s => s.age) ? 'age' : 'career';
}
function versusAge(a, b, sa, sb) {
  const young = [[a, sa], [b, sb]].filter(x => x[0].cur).map(x => x[1].at(-1)?.age).filter(Boolean), shared = sa.map(s => s.age).filter(n => n && sb.some(s => s.age === n));
  return young.length ? Math.min(...young) : shared.includes(27) ? 27 : shared.at(-1) || sa.find(s => s.age)?.age || 0;
}
const versusYear = (p, seasons, again) => (again ? seasons[0] : p.cur ? seasons.at(-1) : careerBest(seasons.filter(s => Number.isFinite(s.avgPoints)), 'avgPoints') || seasons.at(-1))?.year;

/* ESPN prints 0.0 where nothing was counted. A stat nobody kept has to be blank, not zero. */
function honestLine(s) {
  const [made, tries] = String(s['avgThreePointFieldGoalsMade-avgThreePointFieldGoalsAttempted'] ?? '').split('-').map(Number), out = { ...s, why: {} };
  const { year = s.last, first = 9999, aba } = s; // a career has a first and a last season instead of one year
  if (year < 1980 && !aba) Object.assign(out, { threePointFieldGoalPct: null }).why.three = 'No three-point line until 1979-80';
  else if (Number.isFinite(tries) && !tries && !made && !s.threePointFieldGoalPct) Object.assign(out, { threePointFieldGoalPct: null }).why.three = 'none';
  else if (Number.isFinite(tries) && tries * s.gamesPlayed < 25) out.why.three = 'few';
  else if (!Number.isFinite(tries) && Number.isFinite(s.threePointFieldGoalPct)) out.why.three = 'unknown';
  else if (first < 1980 && !aba) out.why.three = 'Only counted from 1979-80 on';
  if (first < 1974 && year >= 1974 && !aba) out.why.steals = out.why.blocks = 'Only counted from 1973-74 on';
  if (year < 1974 && !aba) { Object.assign(out, { avgSteals: null, avgBlocks: null }); out.why.steals = out.why.blocks = 'Not counted until 1973-74'; }
  return out;
}
/* The same stats and the same green and red as Compare, with a plain reason wherever a number is missing. */
function versusRows(x, y, names) {
  const [a, b] = [honestLine(x), honestLine(y)];
  return ageRows(a, b).map(r => {
    const key = /3PT|three/i.test(r[0]) ? 'three' : /steal/i.test(r[0]) ? 'steals' : /block/i.test(r[0]) ? 'blocks' : '', row = [...r], notes = [];
    if (r.note) row.note = r.note;
    [[a, 5], [b, 6]].forEach(([s, at], i) => {
      const why = s.why[key];
      if (why === 'none') notes.push(`${names[i]} took almost no threes`);
      else if (why === 'few') { row[3] = row[4] = false; notes.push(`${names[i]} took very few threes`); }
      else if (why === 'unknown') { row[3] = row[4] = false; notes.push(`No attempt count for ${names[i]}`); }
      else if (why) { notes.push(why); if (s.last < 1977 && key !== 'three') row[3] = row[4] = false; } // a season or two isn't a career
      else if (!Number.isFinite(r[at])) notes.push(s.year ? `Not recorded for ${names[i]}` : `Not counted for ${names[i]}`);
    });
    if (notes.length) row.note = [...new Set(notes)].join('. ');
    return row;
  });
}
/* Whole careers, in the shape of a season row. */
function careerRow(p) {
  const c = PLAYER.career[p.id], a = p.all;
  const span = a ? { first: parseInt(a.span) + 1, last: a.active ? NOW_YEAR : Number(a.span.split(' ').at(-1)), aba: a.aba } : { last: NOW_YEAR };
  if (c?.career) return { ...span, ...c.career };
  if (!a) return null;
  return { ...span, gamesPlayed: a.gp, avgMinutes: a.mpg, fieldGoalPct: a.fgPct, threePointFieldGoalPct: a.threePct, avgRebounds: a.rpg, avgAssists: a.apg, avgSteals: a.spg, avgBlocks: a.bpg, avgPoints: a.ppg, 'avgThreePointFieldGoalsMade-avgThreePointFieldGoalsAttempted': a.wiki || !a.gp ? undefined : `${a.threeM / a.gp}-${a.threeA / a.gp}` };
}

/* Everything the page (or a graphic) needs: two players, the line picked for each, and the rows. */
function versusNow(arg = state.arg) {
  const ask = readVersus(arg), list = findIndex().players, pair = ask.ids.map(id => (id && list.find(e => e.id === id && !e.bench)) || null), [a, b] = pair;
  const settled = (SAV.currentData.length || SAV.status === 'error') && (ALL_TIME.players || ALL_TIME.failed), lost = ask.ids.map((id, i) => !!id && !pair[i] && !!settled);
  if (!a || !b) return { ask, pair, lost, waiting: !settled };
  const cs = pair.map(p => PLAYER.career[p.id]);
  if (cs.some(c => !c || c.loading)) return { ask, pair, lost, waiting: true, need: pair.filter(p => !PLAYER.career[p.id]) };
  const names = a.id === b.id ? [callName(a), callName(a)] : shortNames(a, b), [sa, sb] = cs.map(c => c.seasons || []), down = pair.filter((p, i) => cs[i].error);
  if (down.length) return { ask, pair, lost, names, down };
  const noYears = pair.filter((p, i) => !cs[i].seasons.length), noAge = pair.filter((p, i) => !cs[i].seasons.some(s => s.age)), mode = ask.mode || versusDefault(a, b, sa, sb);
  const blocked = mode === 'season' ? noYears : mode === 'age' ? noAge : [];
  const now = { ask, pair, lost, names, mode, noYears, noAge, blocked, seasons: [sa, sb], says: [] };
  if (blocked.length) return now;
  if (mode === 'career') now.lines = pair.map(careerRow);
  else if (mode === 'season') {
    now.years = [sa, sb].map((l, i) => (l.some(s => s.year === ask.years[i]) ? ask.years[i] : versusYear(pair[i], l, i && a.id === b.id)));
    now.lines = [sa, sb].map((l, i) => l.find(s => s.year === now.years[i]));
  } else {
    now.age = ask.age || versusAge(a, b, sa, sb);
    const got = [sa, sb].map(l => seasonAt(l, now.age));
    now.lines = got.map(g => g.season);
    got.forEach((g, i) => { if (!g.exact) now.says.push(`${names[i]} has no NBA season at ${now.age}. This is his closest, at ${g.season.age}.`); });
  }
  if (now.lines.every(Boolean)) now.rows = versusRows(...now.lines, names);
  return now;
}

/* The team he played for that season, once eras.js is on the site. */
function versusTeam(p, s) {
  if (typeof eraLook !== 'function') return { colors: s?.team || (s ? '' : (p.cur || p.all).team), nick: '' };
  if (!s) return typeof careerTeam === 'function' ? careerTeam(p.all || p.cur) : { colors: (p.all || p.cur).team, nick: '' };
  const looks = (s.teams?.length ? s.teams.map(t => t[0]) : [s.team]).map(t => eraLook(t, s.year));
  return { colors: looks[0].colors, nick: looks.map(l => l.nick).filter(Boolean).join(' and ') };
}
function versusPanel(now, i) {
  const p = now.pair[i], s = now.lines?.[i], box = `vs-find-${i}`;
  if (!p) return `<label class="vs-man empty" for="${box}"><b>${now.lost[i] ? "We don't have him" : now.waiting && now.ask.ids[i] ? 'Loading' : 'Pick a player'}</b></label>`;
  const season = now.mode !== 'career' && s, look = versusTeam(p, season || null), dressed = eraPlayer(season ? p.cur || p.all : p.all || p.cur, season || undefined), games = s ? `${s.gamesPlayed.toLocaleString('en-US')} ${s.gamesPlayed === 1 ? 'game' : 'games'}${season && s.year === NOW_YEAR ? ' so far' : ''}` : '';
  const big = !s ? '' : now.mode === 'age' ? `Age ${s.age}` : season ? s.label : p.all?.span || `${now.seasons[i][0].year - 1} to now`;
  const small = !s ? '' : [now.mode === 'age' ? s.label : season && s.age ? `Age ${s.age}` : '', look.nick, games].filter(Boolean).join(', ');
  return `<a class="vs-man" href="${playerHref(p)}" style="${teamStyle(look.colors)}">${season || p.all ? (dressed.photo ? img(dressed.photo, 'cutout', p.name) : `<i class="vs-nick">${esc(look.nick || (season ? seasonName(season.year) : ''))}</i>`) : cutout(p.cur)}<span><b class="${/\S{12}/.test(p.name) ? 'long' : ''}">${esc(p.name)}</b>${big ? `<em>${esc(big)}</em><small>${esc(small)}</small>` : ''}</span></a>`;
}
const versusFind = (now, i) => `<div class="sav-searchbar"><input class="find" type="search" id="vs-find-${i}" data-vs-find="${i}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="go" placeholder="${now.pair[i] ? 'Change' : 'Type a name'}" aria-label="${now.pair[i] ? `Change ${esc(now.pair[i].name)}` : `Player ${i + 1}`}"><div class="sav-suggestions" hidden></div></div>`;

function versusChoices(now) {
  if (now.mode === 'age') {
    const ages = [...new Set(now.seasons.flat().map(s => s.age).filter(Boolean))].sort((a, b) => a - b);
    return `<div class="pick scroll vs-ages" data-keep="vs-ages" role="group" aria-label="Age">${ages.map(n => `<button data-vs-age="${n}" aria-pressed="${n === now.age}">${n}</button>`).join('')}</div>`;
  }
  if (now.mode === 'season') return `<div class="vs-years">${now.seasons.map((l, i) => `<label>${esc(now.names[i])}<select id="vs-year-${i}" data-vs-year="${i}">${[...l].reverse().map(s => `<option value="${s.year}" ${s.year === now.years[i] ? 'selected' : ''}>${esc(s.label)}${s.age ? `, age ${s.age}` : ''}</option>`).join('')}</select></label>`).join('')}</div>`;
  return '';
}
function versusSource(now) {
  const wiki = [...new Set(now.pair.map(p => p.all).filter(p => p?.wiki))], link = p => `<a href="https://en.wikipedia.org/wiki/${encodeURIComponent(p.wiki)}" target="_blank" rel="noopener noreferrer">${esc(p.name)}</a>`;
  return `<p class="note">Regular season, per game.${now.mode === 'age' ? ' A season counts as the age he was on February 1.' : ''}${wiki.length < 2 ? ' Stats from ESPN.' : ''}${wiki.length ? ` ${wiki.map(link).join(' and ')} from Wikipedia (<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>, numbers rearranged).` : ''}${wiki.filter(p => p.aba).map(p => ` ${esc(callName(p))}'s ABA seasons are included.`).join('')}</p>`;
}
function versusPage() {
  if (!ALL_TIME.players && !ALL_TIME.failed) queueMicrotask(loadAllTime);
  const now = versusNow(), [a, b] = now.pair;
  if (now.need?.length) queueMicrotask(() => now.need.forEach(p => loadCareer(p.id)));
  const title = a && b ? (now.names || shortNames(a, b)).join(' vs ') : 'Any two players';
  const top = `<section class="block first vs-top">${headline(esc(title), { lines: title.length > 20 ? 2 : 1, max: 200, tag: 'h1' })}</section>
<div class="vs-men">${versusPanel(now, 0)}${versusPanel(now, 1)}</div><section class="block tight"><div class="sav-swaps">${versusFind(now, 0)}${versusFind(now, 1)}</div>`;
  const say = [now.lost.some(Boolean) ? "That player isn't in our list. Retired players need 400 NBA games to be here." : '', ALL_TIME.failed ? "Retired players didn't load. Reload the page to try again." : ''].filter(Boolean).map(t => `<p class="say">${t}</p>`).join('');
  if (!a || !b) {
    const by = n => findIndex().players.find(e => e.name === n && !e.bench), tries = a || b ? [] : VS_TRY.map(([x, y, how, text]) => [by(x), by(y), how, text]).filter(t => t[0] && t[1]);
    return `${top}${say || `<p class="say">Playing now or retired. Put their careers, one season each, or the same age side by side.</p>`}</section>${tries.length ? `<section class="block"><h2 class="mid">Try one</h2><ul class="tries">${tries.map(([x, y, how, text]) => `<li><a href="#versus/${x.id}-${y.id}/${how}">${esc(text)}</a></li>`).join('')}</ul></section>` : ''}`;
  }
  if (now.waiting) return `${top}${say}<p class="wait">Loading careers</p></section>`;
  if (now.down) return `${top}<p class="say">${esc(now.down.map(p => p.name).join(' and '))} didn't load. ESPN's feed isn't answering.</p><p class="line"><button id="vs-again">Try again</button></p></section>`;
  const why = now.noYears.length ? `We only have career numbers for ${now.noYears.map(p => p.name).join(' and ')}.` : now.noAge.length ? `We don't have a birthday for ${now.noAge.map(p => p.name).join(' and ')}, so there's no same age.` : '';
  const off = m => (m === 'season' && now.noYears.length) || (m === 'age' && now.noAge.length);
  return `${top}<div class="pick vs-modes" role="group" aria-label="Compare">${VS_MODES.map(([m, l]) => `<button data-vs-mode="${m}" aria-pressed="${m === now.mode}" ${off(m) ? 'disabled' : ''}>${l}</button>`).join('')}</div>${why ? `<p class="note">${esc(why)}</p>` : ''}${versusChoices(now)}
${now.says.map(t => `<p class="say vs-say">${esc(t)}</p>`).join('')}${now.rows ? `<p class="key"><span class="more">Has more</span><span class="less">Has less</span></p>${faceOff(now.rows, now.names[0], now.names[1])}<p class="line">${makeButton('versus', { arg: versusHash(now.ask.ids, now.mode, now.mode === 'age' ? now.age : now.mode === 'season' ? now.years.join('-') : '').slice(8) }, 'Make this a graphic')}<button data-share>Share this</button></p>${versusSource(now)}` : ''}</section>`;
}
const versusTitle = () => { const p = versusNow().pair; return p[0] && p[1] ? p.map(x => x.name).join(' vs ') : 'Compare any two'; };

/* Changing something redraws the page and keeps the address right, without filling up the Back button. */
function versusGo(ids, mode, pick) { const hash = versusHash(ids, mode, pick); state.arg = hash.slice(8); setUrl(hash); render(); }
function versusPick(i, id) {
  const now = versusNow(), ids = [...now.ask.ids]; ids[i] = id; document.activeElement?.blur();
  // Keep the age or career view for the next player. A chosen season belongs to the one who left.
  versusGo(ids, now.ask.mode === 'season' ? '' : now.ask.mode, now.ask.mode === 'age' && now.ask.age ? now.ask.age : '');
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'), d = b?.dataset; if (!b || state.page !== 'versus') return;
  const { ids } = readVersus(state.arg);
  if (d.vsPick) versusPick(Number(d.vsPick), d.id);
  else if (d.vsMode) versusGo(ids, d.vsMode);
  else if (d.vsAge) versusGo(ids, 'age', d.vsAge);
  else if (b.id === 'vs-again') { ids.forEach(id => { if (PLAYER.career[id]?.error) delete PLAYER.career[id]; }); render(); }
});
document.addEventListener('change', e => { const i = e.target.dataset?.vsYear; if (i === undefined) return; const now = versusNow(), years = [...now.years]; years[i] = e.target.value; versusGo(now.ask.ids, 'season', years.join('-')); });
document.addEventListener('input', e => {
  if (e.target.dataset?.vsFind === undefined) return;
  const box = e.target.nextElementSibling, q = e.target.value.trim(); box.hidden = !q;
  if (q) box.innerHTML = findPlayers(q).slice(0, 7).map(p => `<button class="search-item" data-vs-pick="${e.target.dataset.vsFind}" data-id="${esc(p.id)}">${playerPic(p) ? img(playerPic(p)) : ''}${esc(p.name)}<small>${esc(p.cur ? p.cur.team : p.all.span)}</small></button>`).join('') || '<div class="wait">Nobody by that name.</div>';
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset?.vsFind !== undefined) { e.preventDefault(); e.target.nextElementSibling.querySelector('button')?.click(); } });
document.addEventListener('focusin', e => { if (e.target.dataset?.vsFind !== undefined && innerWidth < 760) setTimeout(() => e.target.scrollIntoView({ block: 'start', behavior: 'smooth' }), 250); });
