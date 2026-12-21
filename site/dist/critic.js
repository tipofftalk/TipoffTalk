/* The Critic. The opinions come from the server (server/critic.mjs). This file only shows them. */
const CRITIC = { answers: {}, errors: {} };
const criticUrl = arg => { const [kind, ...rest] = (arg || '').split('/'), id = rest.join('/'); return '/api/critic' + (['player', 'team', 'trade'].includes(kind) && id ? `?${kind}=${encodeURIComponent(id)}` : ''); };
async function loadCritic(arg) {
  const key = arg || '';
  if (CRITIC.answers[key] && Date.now() - CRITIC.answers[key].at < 600000) return;
  try {
    const r = await fetch(criticUrl(arg), { signal: AbortSignal.timeout(25000) }), body = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(r.status === 404 ? 'missing' : 'down');
    CRITIC.answers[key] = { ...body, at: Date.now() }; delete CRITIC.errors[key];
  } catch (e) { CRITIC.errors[key] = e.message === 'missing' ? 'missing' : 'down'; }
  if (state.page === 'critic' && (state.arg || '') === key) render();
}
const criticFace = c => SAV.currentData.find(p => p.id === c.id) || { name: c.name, team: c.code };
const criticShots = list => `<ol class="shots">${list.map(s => `<li><b class="${/[A-Za-z]{3}/.test(s.value) ? 'word' : ''}">${esc(s.value)}</b><small>${esc(s.label)}</small><p>${esc(s.text)}</p></li>`).join('')}</ol>`;
function criticVerdict(c, { tag = 'h1', kicker = 'The Critic' } = {}) {
  const player = c.kind === 'player';
  return `<section class="slide star critic" style="${teamStyle(c.code)}">${img(logo(c.code), player ? 'ghost' : 'ghost lone')}${player ? cutout(criticFace(c)) : ''}<i class="rise"></i>
<div class="copy"><p class="kicker">${esc(kicker)}</p><a href="${player ? '#savant/' + esc(c.id) : '#team/' + esc(c.code)}">${headline(esc(player ? c.name : teamNick(c.code)), { lines: 2, max: 170, tag })}</a>
<div class="mega"><b>${esc(c.grade || '?')}</b><small>${esc(c.title)}</small></div></div></section>
<section class="block" style="${teamStyle(c.code)}">${c.shots.length ? criticShots(c.shots) : ''}${c.credit ? `<p class="credit-line">${esc(c.credit)}</p>` : ''}
${c.shots.length ? `<p class="line"><button data-critic="${esc(c.kind)}/${esc(c.id)}">Download the roast</button></p>` : ''}<p class="note" id="tool-say" role="status">${esc(c.basis)}</p></section>`;
}
const criticTradeView = c => `<section class="block first"><p class="kicker">The Critic</p>${headline(esc(c.title), { lines: 3, max: 230, tag: 'h1' })}<p class="line"><a href="#trade/${esc(c.id)}">Back to the trade</a></p></section>
${c.teams.map(t => `<section class="critic-side" style="${teamStyle(t.code)}">${img(logo(t.code), 'mark')}<h2>${esc(teamNick(t.code))}</h2><b>${esc(t.grade)}</b></section><section class="block" style="${teamStyle(t.code)}">${criticShots(t.shots)}<p class="credit-line">${esc(t.credit)}</p></section>`).join('')}
<p class="note block">${esc(c.basis)}</p>`;
const criticAsk = () => `<section class="block">${headline('Who is next?', { lines: 1, max: 260 })}<input class="find" id="critic-find" type="search" placeholder="Any player or team" aria-label="Find a player or team for The Critic" autocomplete="off"><div id="critic-found"></div><p class="line"><a href="#trade">Build a trade and ask him</a></p></section>`;
const criticFound = q => {
  const has = s => plainName(s).includes(plainName(q));
  if (q.trim().length < 2) return '';
  const t = teams.filter(x => has(x[1])).slice(0, 3), p = SAV.currentData.filter(x => has(x.name)).sort((a, b) => b.ppg - a.ppg).slice(0, 6);
  return t.length + p.length ? `<ol class="ranks">${t.map(x => manRow({ code: x[0], name: teamNick(x[0]), value: 'Go', small: state.standings?.[x[0]]?.overall || 'Team', href: '#critic/team/' + x[0] })).join('')}${p.map(x => manRow({ code: x.team, name: x.name, p: x, value: 'Go', small: `${savFmt(x.ppg)} points a game`, href: '#critic/player/' + x.id })).join('')}</ol>` : '<p class="say">Nobody by that name has played this season.</p>';
};
function criticToday(c) {
  return `${criticVerdict(c.victim, { kicker: "The Critic: today's victim" })}
${c.wanted.length ? `<section class="block">${headline('Paid too much', { lines: 1, max: 260 })}<p class="say">His grades against their salaries.</p></section><ol class="ranks">${c.wanted.map(p => manRow({ code: p.code, name: p.name, p: criticFace(p), value: p.grade, small: `${p.salary}. ${ordinal(p.pay)} in pay, ${ordinal(p.worth)} in my grades`, href: '#critic/player/' + p.id })).join('')}</ol>
<p class="note block">Regulars with at least 10 games and 15 minutes a game. Salaries from JJNBA. His grades use box score stats, so good defenders who don't get steals or blocks come out worse than they should.</p>` : ''}
<section class="block">${headline('Report cards', { lines: 1, max: 260 })}<ul class="report">${[...c.teams].sort((a, b) => a.grade.localeCompare(b.grade) || teamNick(a.code).localeCompare(teamNick(b.code))).map(t => `<li style="${teamStyle(t.code)}"><a href="#critic/team/${esc(t.code)}">${img(logo(t.code), 'mark')}<b>${esc(t.grade)}</b><small>${esc(teamShort(t.code))}</small></a></li>`).join('')}</ul></section>`;
}
function criticPage() {
  const c = CRITIC.answers[state.arg || ''], error = CRITIC.errors[state.arg || ''];
  if (!c) return pageTop('The Critic', error ? `<p class="say">${error === 'missing' ? "I can't find that one. Nobody to be mean to." : "The stats aren't loading, and I don't guess. Try again in a minute."}</p>` : '<p class="wait">Sharpening the pencil</p>') + (error ? criticAsk() : '');
  return (c.kind === 'today' ? criticToday(c) : c.kind === 'trade' ? criticTradeView(c) : criticVerdict(c)) + criticAsk();
}
/* The roast as a post. */
const criticCard = (c, day) => async k => {
  const [base, trim] = TEAM_COLORS[c.code] || ['#161616', '#fff'], player = c.kind === 'player', [face, badge] = await Promise.all([player ? facePhoto(criticFace(c)) : null, loadPhoto(logo(c.code))]);
  k.x.fillStyle = base; k.x.fillRect(0, 0, 1080, 1440); k.ghost(badge, 540, 350, player ? 1000 : 620, player ? .25 : .9); if (player) k.photo(face, 540, 700, 640);
  k.fade(440, 700, base + '00', base); k.fade(700, 1440, base, '#000');
  k.tall(player ? c.name : teamNick(c.code), 108, 800, 130, { max: 660 }); k.small(c.title, 110, 850, 32, { color: trim, max: 660 }); k.tall(c.grade, 972, 850, 300, { align: 'right' });
  c.shots.forEach((s, i) => {
    const y = 985 + i * 112; k.tall(s.value, 108, y, 96, { max: 270 }); k.small(s.label, 410, y - 58, 24, { color: trim, max: 560 });
    k.x.font = '600 25px "Tipoff Text"'; k.x.fillStyle = '#fff';
    const lines = ['']; for (const w of s.text.split(' ')) { const next = (lines.at(-1) + ' ' + w).trim(); if (k.x.measureText(next).width > 562) lines.push(w); else lines[lines.length - 1] = next; }
    lines.slice(0, 2).forEach((l, n) => k.x.fillText(n === 1 && lines.length > 2 ? l.replace(/[.,]?$/, '...') : l, 410, y - 24 + n * 31));
  });
  k.small(`The Critic  ·  ${day}  ·  Stats: ESPN${c.shots.some(s => /salary|payroll|pick|\$/i.test(s.text + s.label + s.value)) ? ', JJNBA' : ''}`, 540, 1268, 20, { align: 'center', max: 860, color: 'rgba(255,255,255,.7)' });
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-critic]');
  if (!b) return;
  const c = Object.values(CRITIC.answers).flatMap(a => [a, a.victim]).find(a => a && `${a.kind}/${a.id}` === b.dataset.critic);
  if (c) saveCard(`critic-${c.name}`, criticCard(c, shortDate(Date.now())), t => { const el = $('#tool-say'); if (el) el.textContent = t; });
});
document.addEventListener('input', e => { if (e.target.id === 'critic-find') $('#critic-found').innerHTML = criticFound(e.target.value); });
