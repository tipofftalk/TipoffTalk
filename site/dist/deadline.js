/* The trade deadline page: days left, who can be traded next, who can't be traded until summer, trade exceptions about to run out, and every deal. */
const daysTo = (day, from = localDate()) => Math.round((Date.parse(day) - Date.parse(from)) / 864e5);
const shortDay = d => dayName(d, { month: 'short', day: 'numeric' }), fullDay = d => dayName(d, { month: 'long', day: 'numeric' });
const allDeals = () => Object.entries(LEAGUE.teams).flatMap(([code, t]) => t.players.filter(p => !p.twoWay && p.salary).map(p => ({ ...p, code })));
/* [[day, players]] for everyone whose "can't be traded until" day is still ahead and lands by the deadline. */
function openingUp(today = localDate()) {
  const by = {}; for (const p of allDeals()) if (p.until > today && p.until <= LEAGUE.rules.deadline) (by[p.until] ||= []).push(p);
  return Object.entries(by).sort(([a], [b]) => (a < b ? -1 : 1)).map(([d, l]) => [d, l.sort((a, b) => b.salary - a.salary)]);
}
const stayingPut = () => allDeals().filter(p => p.until > LEAGUE.rules.deadline).sort((a, b) => b.salary - a.salary);
const runningOut = (today = localDate()) => Object.entries(LEAGUE.teams).flatMap(([code, t]) => t.tpes.map(x => ({ ...x, code }))).filter(x => x.expires >= today && x.expires <= LEAGUE.rules.deadline && x.amount >= 2e6).sort((a, b) => b.amount - a.amount);

/* "Acquired C Anthony Davis from Washington in exchange for Fs Draymond Green and ..." into who got what. Null when ESPN's sentence doesn't say both sides. */
function dealSides(x) {
  const names = s => s.replace(/^the /, '').replace(/^L\.A\./, 'LA'), m = x.text.match(/^Acquired (.+?) from (?:the )?(.+?) (?:in exchange )?for (.+?)\.?$/); if (!m) return null;
  const from = teams.find(t => [t[1], teamNick(t[0]), t[1].replace(new RegExp(` ${teamNick(t[0])}$`), '')].some(n => n.toLowerCase() === names(m[2]).toLowerCase()))?.[0]; if (!from || from === x.code) return null;
  const items = s => s.split(/, and |, | and /).map(t => t.trim().replace(/^(?:[GFC]s?|G\/F|F\/C) /, '')).map(t => {
    const year = t.match(/\b20\d\d\b/)?.[0], round = /first-round/.test(t) ? '1st' : /second-round/.test(t) ? '2nd' : '';
    if (/draft consideration/.test(t)) return { pick: 'Draft consideration' }; if (/cash/.test(t)) return { pick: 'Cash' };
    if (round) return { pick: `${year || 'Future'} ${round}${/swap/.test(t) ? ' swap' : ''}` };
    return { name: t };
  });
  const got = { [x.code]: items(m[1]), [from]: items(m[3]) }; return Object.values(got).flat().every(i => i.pick || /^[A-ZÀ-Ž][^\d]+ [^\d]+$/.test(i.name)) ? got : null;
}
const dealKey = x => `${x.date.slice(0, 10)}-${x.code}`;

/* On the home page for the last month before the deadline, and on the trade machine until it passes. */
const deadlineLine = () => { if (!LEAGUE) return ''; const n = daysTo(LEAGUE.rules.deadline); return n < 0 || n > 120 ? '' : `<a class="deadline-line" href="#deadline"><b>${n || 'Today'}</b><span>${n ? `${n === 1 ? 'day' : 'days'} to the trade deadline` : 'is the trade deadline'}</span></a>`; };
function deadlinePage() {
  if (!LEAGUE) return pageTop('Trade deadline', leagueWait('Loading contracts'), 2);
  if (!TOOL.moves && !TOOL.movesError) loadMoves();
  const end = LEAGUE.rules.deadline, n = daysTo(end), next = openingUp(), stay = stayingPut(), out = runningOut(), real = deals().filter(x => x.deal);
  const row = (p, small) => manRow({ code: p.code, name: p.name, p, value: millions(p.salary), small, href: statsOf(p.name) ? '#savant/' + statsOf(p.name).id : '' });
  const block = (title, say, list, button = '') => (list ? `<section class="block"><h2 class="mid">${title}</h2>${say ? `<p class="say">${say}</p>` : ''}</section>${list}${button ? `<section class="block tight"><p class="line">${button}</p></section>` : ''}` : '');
  return `<section class="block first deadline-top">${headline(n < 0 ? 'The deadline passed' : 'Trade deadline', { lines: 2, max: 230, tag: 'h1' })}${n < 0 ? '' : `<div class="mega"><b>${n || 'Now'}</b><small>${n ? (n === 1 ? 'day' : 'days') : 'last day'}<br>left</small></div>`}<p class="say">${esc(dayName(end, { weekday: 'long', month: 'long', day: 'numeric' }))}.</p><div class="actions"><a class="make" href="#trade">Build a trade</a></div></section>
${n < 0 ? '' : next.map(([d, l], i) => block(`From ${esc(fullDay(d))}`, i ? '' : 'They signed new deals, so they can\'t be traded before this.', `<ol class="ranks">${l.slice(0, 8).map(p => row(p, teamNick(p.code))).join('')}</ol>${l.length > 8 ? `<p class="note block">And ${esc(l.slice(8).map(p => p.name).join(', '))}.</p>` : ''}`)).join('') + (next.length ? `<section class="block tight"><p class="line">${makeButton('opening')}</p></section>` : '')}
${n < 0 ? '' : block("Can't be traded this season", 'Their new deals lock them in past the deadline.', stay.length ? `<ol class="ranks">${stay.slice(0, 8).map(p => row(p, `${teamNick(p.code)}, until ${shortDay(p.until)}`)).join('')}</ol>` : '', makeButton('staying'))}
${n < 0 ? '' : block('Use it or lose it', "A trade exception lets a team add a player without sending salary back. These run out by the deadline.", out.length ? `<ol class="ranks">${out.slice(0, 10).map(x => manRow({ code: x.code, name: teamNick(x.code), value: millions(x.amount), small: `From the ${x.from} trade. Gone ${shortDay(x.expires)}`, href: '#team/' + x.code + '/money' })).join('')}</ol>` : '', makeButton('exceptions'))}
<section class="block" id="deals"><h2 class="mid">Trades so far</h2>${TOOL.moves ? '' : `<p class="wait">${TOOL.movesError ? "ESPN's transaction feed isn't answering." : 'Loading trades'}</p>`}<ul class="moves">${real.slice(0, 30).map(x => moveLine(x, dealSides(x) ? makeButton('deal', { key: dealKey(x) }, 'Graphic') : '')).join('')}</ul></section>${jjCredit()}${moreLinks(['freeagents', 'moves'])}`;
}

if (typeof GRAPHICS !== 'undefined') {
  const line = p => ({ code: p.code, name: p.name, p, value: millions(p.salary), small: teamNick(p.code) }), ready = () => { if (!LEAGUE) throw miss("Salaries aren't loading right now."); }, left = () => { const n = daysTo(LEAGUE.rules.deadline); return n > 0 ? `${n} ${n === 1 ? 'day' : 'days'} to the deadline` : 'Trade deadline'; };
  const paid = () => `Salaries: JJNBA  ·  @tipofftalk`;
  GRAPHICS.opening = async a => {
    ready(); const days = openingUp(), big = [...days].sort((x, y) => y[1].reduce((n, p) => n + p.salary, 0) - x[1].reduce((n, p) => n + p.salary, 0))[0], [day, list] = days.find(d => d[0] === a.day) || big || [], h = pickHead(a, [], day ? `On the table ${shortDay(day)}` : '');
    return { name: `can-be-traded-${day}`, heads: h, options: days.length > 1 ? [['day', day, days.map(d => [d[0], shortDay(d[0])])]] : [], paint: listCard({ title: h.head, sub: 'First day they can be traded', rows: needRows((list || []).slice(0, 7), 'Nobody is waiting right now.').map(line), note: paid() }) };
  };
  GRAPHICS.staying = async a => { ready(); const h = pickHead(a, [], 'Not going anywhere'); return { name: 'staying-put', heads: h, paint: listCard({ title: h.head, sub: "Can't be traded this season", rows: needRows(stayingPut().slice(0, 7), 'Nobody is locked in.').map(line), note: paid() }) }; };
  GRAPHICS.exceptions = async a => { ready(); const h = pickHead(a, [], 'Use it or lose it'); return { name: 'trade-exceptions', heads: h, paint: listCard({ title: h.head, sub: 'Trade exceptions running out', rows: needRows(runningOut().slice(0, 7), 'None run out by the deadline.').map(x => ({ code: x.code, name: teamNick(x.code), value: millions(x.amount), small: `${x.from} trade, gone ${shortDay(x.expires)}` })), note: `${left()}. ${paid()}` }) }; };
  /* A trade that happened, on the mock trade template: names and picks only. BREAKING shows for its first 24 hours, the same rule as everywhere else. */
  GRAPHICS.deal = async a => {
    if (!TOOL.moves) await loadMoves(); const x = deals().find(d => d.deal && dealKey(d) === a.key), got = x && dealSides(x); if (!got) throw miss("We can't read both sides of that trade.");
    const man = n => { const p = allDeals().find(q => playerKey(q.name) === playerKey(n)), s = statsOf(n); return { name: n, salary: p?.salary || 0, nba: p?.nba || s?.nba }; }, teamsIn = Object.fromEntries(Object.entries(got).map(([c, l]) => [c, { ins: l.filter(i => i.name).map(i => man(i.name)), picksIn: [], swapsIn: [], plain: l.filter(i => i.pick).map(i => i.pick) }]));
    return { name: `trade-${dealKey(x)}`, canvas: () => drawTradeGraphic({ teams: teamsIn, date: x.date.slice(0, 10) }, { band: tradeBand(x.date.slice(0, 10)) || 'Trade', line: `${fullDay(x.date.slice(0, 10))}  ·  Reported by ESPN` }) };
  };
}
