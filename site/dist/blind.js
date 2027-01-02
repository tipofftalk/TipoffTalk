/* Blind résumés: two players, the numbers only, then who they are. #blind, #blind/all (whole careers), #blind/ONE-TWO (your own two).
   The pairs it deals have close numbers and something worth finding out: very different pay this season, or different decades for careers. */
const BLIND = { deal: null, pick: '', seen: [] };
/* Distance between two players on the numbers people argue with. Under about 3 and the lines look alike. */
function blindGap(a, b) {
  const parts = [['ppg', 3], ['rpg', 2.5], ['apg', 2], [Number.isFinite(a.ts) && Number.isFinite(b.ts) ? 'ts' : 'fgPct', 4]].map(([k, by]) => Math.abs(a[k] - b[k]) / by);
  return parts.every(Number.isFinite) ? parts.reduce((n, v) => n + v, 0) : Infinity;
}
const blindPay = p => (p.all ? 0 : leaguePlayer(p.name)?.salary || 0);
/* Every pair worth dealing, best first. */
function blindPairs(list, all) {
  const out = [];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j], gap = blindGap(a, b); if (gap > 3 || a.team === b.team) continue;
    const twist = all ? Math.abs(parseInt(a.span, 10) - parseInt(b.span, 10)) / 8 : Math.abs(blindPay(a) - blindPay(b)) / 1e7;
    if (twist >= (all ? 1 : 1.2)) out.push({ a, b, score: twist - gap });
  }
  return out.sort((x, y) => y.score - x.score);
}
const blindPool = all => (all ? (ALL_TIME.players || []).filter(p => p.gp >= 500 && p.ppg >= 19 && p.head && parseInt(p.span, 10) >= 1979) : regulars().filter(p => p.ppg >= 12 && p.gp >= 15 && blindPay(p)));
let blindKept = { key: [], all: null, list: [] };
function blindList(all) {
  const key = [SAV.currentData, ALL_TIME.players, LEAGUE]; if (blindKept.all === all && key.every((k, i) => k === blindKept.key[i])) return blindKept.list;
  const used = new Map(), list = blindPairs(blindPool(all), all).filter(({ a, b }) => { const n = p => used.get(p.id) || 0; if (n(a) > 1 || n(b) > 1) return false; for (const p of [a, b]) used.set(p.id, n(p) + 1); return true; }).slice(0, 80);
  blindKept = { key, all, list }; return list;
}
/* The first pair of the day is the same for everyone. After that it's shuffled, and nobody comes back until the rest have had a turn. */
function blindDeal(all) {
  const list = blindList(all); if (!list.length) return null;
  const day = `${all ? 'all' : 'now'}-${gameDay()}`, first = !BLIND.seen.includes(day), free = list.filter(x => ![x.a, x.b].some(p => BLIND.seen.includes(p.id))), from = free.length ? free : list;
  if (!free.length) BLIND.seen = []; const pair = first ? from[dayHash('blind-' + day) % Math.min(25, from.length)] : from[Math.floor(Math.random() * from.length)], turn = dayHash(pair.a.id + day) % 2;
  BLIND.seen.push(day, pair.a.id, pair.b.id); return { all, ids: turn ? [pair.b.id, pair.a.id] : [pair.a.id, pair.b.id] };
}
const readBlind = arg => { const s = String(arg || ''), m = s.match(/^(\w+)-(\w+)$/); return { all: s === 'all', ids: m && m[1] !== m[2] ? [m[1], m[2]] : null }; };
/* The two of them, both from this season or both from their whole careers. null when one isn't there. */
function blindMen(ids, all) {
  const now = ids.map(id => SAV.currentData.find(p => p.id === id)), past = ids.map(id => (ALL_TIME.players || []).find(p => p.id === id));
  return !all && now.every(Boolean) ? now : past.every(Boolean) ? past : null;
}
const blindRows = (a, b) => compareRows(a, b).filter(r => !r.note && r[5] !== null && r[6] !== null && /\d/.test(r[1]) && /\d/.test(r[2])).slice(0, 7);
/* What makes the reveal worth it: the pay, or when they played. Only what we have for both. */
function blindTwist(a, b) {
  if (a.all) return `${callName(a)}: ${a.span}. ${callName(b)}: ${b.span}`;
  const [x, y] = [a, b].map(blindPay); return x && y ? `${shortNames(a, b)[0]}: ${millions(x)}. ${shortNames(a, b)[1]}: ${millions(y)}` : '';
}
if (typeof GRAPHICS !== 'undefined') {
  const slides = a => [['blind', { ids: a.ids, all: a.all }, 'Blind'], ['unblind', { ids: a.ids, all: a.all }, 'The reveal']];
  const men = async a => { if (!ALL_TIME.players && !ALL_TIME.failed) await loadAllTime(); const two = blindMen(a.ids || [], a.all); if (!two) throw miss('Pick two players first.'); return two; };
  const note = two => `${two[0].all ? 'Whole careers, per game' : 'This season, per game'}. Stats: ESPN${two.some(p => p.wiki) ? ' and Wikipedia (CC BY-SA)' : ''}  ·  @tipofftalk`;
  GRAPHICS.blind = async a => {
    const two = await men(a), h = pickHead(a, ['Who are you taking?', 'Player A or Player B?'], '');
    return { name: 'player-a-or-player-b', heads: h, set: slides(a), roll: slides(a), paint: versusCard({ ...dressed(two[0]), name: 'Player A', realTeam: two[0].team, team: '?a', blind: true }, { ...dressed(two[1]), name: 'Player B', realTeam: two[1].team, team: '?b', blind: true }, h.head, needRows(blindRows(...two), "There aren't enough numbers for these two."), note(two)) };
  };
  GRAPHICS.unblind = async a => {
    const two = await men(a), twist = blindTwist(...two), h = pickHead(a, [twist, 'Would you still take him?'], '');
    return { name: `${two[0].name}-or-${two[1].name}`, heads: h, set: slides(a), roll: slides(a), paint: versusCard(dressed(two[0]), dressed(two[1]), h.head, needRows(blindRows(...two), "There aren't enough numbers for these two."), note(two)) };
  };
}
const dressed = p => (p.all ? eraPlayer(p) : p);

function blindPage() {
  const ask = readBlind(state.arg), ready = SAV.currentData.length && LEAGUE, all = ask.all;
  if ((all || ask.ids) && !ALL_TIME.players && !ALL_TIME.failed) queueMicrotask(loadAllTime);
  const wait = all ? !ALL_TIME.players && !ALL_TIME.failed : ask.ids ? !SAV.currentData.length || !(blindMen(ask.ids) || ALL_TIME.players || ALL_TIME.failed) : !ready;
  const tabs = `<div class="pick" role="group" aria-label="Which numbers"><a href="#blind" ${!all && !ask.ids ? 'aria-current="page"' : ''}>This season</a><a href="#blind/all" ${all ? 'aria-current="page"' : ''}>Careers</a></div>`, own = `<div class="sav-searchbar"><input class="find" type="search" id="blind-find" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="${BLIND.mine ? `${esc(BLIND.mine.name)} or who?` : 'Pick your own two'}" aria-label="${BLIND.mine ? 'Second player' : 'First player'}"><div class="sav-suggestions" hidden></div></div>`;
  if (wait) return pageTop('Blind résumé', tabs + (all ? '<p class="wait">Loading careers</p>' : statsWait('Loading players and salaries')));
  if (ask.ids) BLIND.deal = BLIND.deal?.ids.join() === ask.ids.join() ? BLIND.deal : (BLIND.pick = '', { ids: ask.ids, all: !blindMen(ask.ids, false)?.every(p => !p.all), own: true });
  else if (!BLIND.deal || BLIND.deal.own || BLIND.deal.all !== all) { BLIND.deal = blindDeal(all); BLIND.pick = ''; }
  const d = BLIND.deal, two = d && blindMen(d.ids, d.all), rows = two && blindRows(...two);
  if (!two || !rows.length) return pageTop('Blind résumé', `${tabs}<p class="say">${ask.ids ? "We don't have numbers for those two." : "There aren't two players close enough yet."}</p>${own}`);
  const open = !!BLIND.pick, men = two.map(dressed), tally = load('tt-blind', { n: 0, cheap: 0 }), me = men[BLIND.pick === 'b' ? 1 : 0];
  const half = (p, i) => { const k = 'ab'[i]; return `<button class="half${open ? '' : ' hidden-man'}${BLIND.pick === k ? ' mine' : ''}" data-blind="${k}" ${open ? 'disabled' : ''} aria-label="${open ? esc(p.name) : `Take Player ${k.toUpperCase()}`}" style="${open ? teamStyle(p.team) : i ? '--team:#33373d;--trim:#fff' : '--team:#d0112b;--trim:#fff'}">${open && !p.oldTeam ? img(logo(p.team), 'mark') : ''}${cutout(p)}<b>${open ? '' : k.toUpperCase()}</b><small>${open ? esc(p.name) : `Player ${k}`}</small></button>`; };
  const table = `<ul class="blind-rows">${rows.map(([l, x, y, up, down]) => `<li><b class="${up ? 'more' : down ? 'less' : ''}">${x}</b><span>${esc(l)}</span><b class="${down ? 'more' : up ? 'less' : ''}">${y}</b></li>`).join('')}</ul>`;
  const facts = men.map(p => (p.all ? [p.span, 'Played'] : blindPay(p) ? [millions(blindPay(p)), 'This season'] : null));
  return `<section class="block first blind-top">${headline(open ? `You took ${esc(callName(me))}` : 'Who are you taking?', { lines: 1, max: 190, tag: 'h1' })}</section>
<div class="versus big duel-pick blind-pick">${men.map(half).join('')}</div>
${open && facts.every(Boolean) ? `<div class="blind-facts">${facts.map(([v, l]) => `<div><b>${esc(v)}</b><small>${l}</small></div>`).join('')}</div>` : ''}${table}
<section class="block tight">${open ? `<p class="line">${d.own ? '<a class="btn" href="#blind">Next two</a>' : '<button class="btn" id="blind-next">Next two</button>'}${makeButton('blind', { ids: d.ids, all: d.all }, 'Make the post')}</p>${!d.all && tally.n > 2 ? `<p class="say">You've taken the cheaper player ${tally.cheap} of ${tally.n} times.</p>` : ''}<p class="line"><button id="blind-link">Send this to a friend</button></p><p id="blind-say" role="status"></p>` : `${tabs}<p class="note">${d.all ? 'Whole careers' : 'This season'}, per game. Stats: ESPN${men.some(p => p.wiki) ? ' and Wikipedia (CC BY-SA)' : ''}.</p>`}${own}</section>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || state.page !== 'blind') return;
  if (b.dataset.blind && !BLIND.pick) {
    BLIND.pick = b.dataset.blind; const d = BLIND.deal, two = blindMen(d.ids, d.all), pay = two.map(blindPay);
    if (!d.all && pay.every(Boolean) && pay[0] !== pay[1]) changeSaved('tt-blind', { n: 0, cheap: 0 }, t => ({ n: (t.n || 0) + 1, cheap: (t.cheap || 0) + (pay[BLIND.pick === 'a' ? 0 : 1] < pay[BLIND.pick === 'a' ? 1 : 0] ? 1 : 0) }));
    render(); scrollTo({ top: 0 });
  } else if (b.id === 'blind-next') { BLIND.deal = blindDeal(BLIND.deal.all); BLIND.pick = ''; render(); scrollTo({ top: 0 }); }
  else if (b.id === 'blind-link') shareText(`${location.origin}${location.pathname}#blind/${BLIND.deal.ids.join('-')}`, $('#blind-say'), 'Who are you taking?');
  else if (b.dataset.blindPick) {
    const e = findIndex().players.find(p => p.id === b.dataset.blindPick); if (!e) return;
    if (!BLIND.mine || BLIND.mine.id === e.id) { BLIND.mine = { id: e.id, name: e.name }; render(); $('#blind-find')?.focus(); } else { location.hash = `#blind/${BLIND.mine.id}-${e.id}`; BLIND.mine = null; }
  }
});
document.addEventListener('input', e => {
  if (e.target.id !== 'blind-find') return; if (!ALL_TIME.players && !ALL_TIME.failed) loadAllTime(); const box = e.target.nextElementSibling, q = e.target.value.trim(); box.hidden = !q;
  if (q) box.innerHTML = rankFound(q, 'blind-pick');
});
