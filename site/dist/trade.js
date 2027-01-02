/* Trade machine page: pick teams, add players and picks, get a verdict with reasons, download the graphic. */
const TR = { teams: [], moves: [], date: '', tab: 'players', sheet: null, loaded: '' };
const TRADE_WORDS = {
  works: ['It works', 'Why it works'], fails: ["It doesn't work", 'Why it fails'], check: ['It depends', 'What has to happen'],
};
const tradePlayer = m => LEAGUE.teams[m.from]?.players.find(p => p.id === m.player);
const tradePick = m => LEAGUE.teams[m.from]?.picks.find(p => p.id === (m.pick || m.swap));
const moveKey = m => m.player || m.pick || 'swap-' + m.swap;
/* "2028 1st swap", with a note when it isn't that team's own pick. */
const swapLabel = (p, code) => `${p.year} 1st swap${pickTag(p, code)}`;
const moveLabel = (m, p) => (m.player ? p.name : m.swap ? swapLabel(p, m.from) : pickLabel(m.from, p));

/* The whole trade lives in the address, so a copied link opens the same trade:
   #trade/BKN-LAL/203944.BKN.LAL_LAL~2031~1~abc.LAL.BKN/2026-12-21 */
const tradeHash = () => '#trade/' + [TR.teams.join('-'), TR.moves.map(m => [moveKey(m).replaceAll('-', '~'), m.from, m.to].join('.')).join('_'), TR.moves.length && TR.date !== localDate() ? TR.date : ''].join('/').replace(/\/+$/, '');
function openTrade(arg) {
  // Coming back to the trade machine picks up the trade you were building.
  const draft = !arg && TR.loaded !== '-' ? load('tt-trade-draft', '') : ''; if (draft) { setUrl('#trade/' + draft); arg = state.arg = draft; }
  if (TR.loaded === arg && TR.date) return;
  TR.loaded = arg;
  const [codes = '', moves = '', date = ''] = arg.split('/');
  TR.teams = [...new Set(codes.split('-').filter(teamData))].slice(0, 4);
  TR.moves = moves.split('_').map(x => x.split('.')).filter(([id, from, to]) => id && from !== to && TR.teams.includes(from) && TR.teams.includes(to))
    .map(([id, from, to]) => (/^\d+$/.test(id) ? { player: id, from, to } : id.startsWith('swap~') ? { swap: id.slice(5).replaceAll('~', '-'), from, to } : { pick: id.replaceAll('~', '-'), from, to }));
  TR.date = /^\d{4}-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date)) ? date : localDate();
}
function tradeChanged() {
  TR.moves = TR.moves.filter(m => TR.teams.includes(m.from) && TR.teams.includes(m.to));
  const hash = tradeHash();
  TR.loaded = hash.slice(7); state.arg = TR.loaded; saveLocal('tt-trade-draft', TR.loaded);
  setUrl(hash);
  render();
}
function runTrade() {
  if (!LEAGUE || TR.teams.length < 2 || !TR.moves.length) return null;
  return (isSummer(LEAGUE, TR.date) ? summerTrade : checkTrade)(LEAGUE, { date: TR.date, teams: TR.teams, moves: TR.moves });
}

/* The mock trade look from the Instagram templates: photos, band, team panels, logo bars. */
function tradePoster({ band, credit, photos, gets }) {
  const codes = Object.keys(gets);
  return `<div class="poster" style="--n:${codes.length}"><div class="poster-photos">${photos.map(([code, name]) => `<span style="${teamStyle(code)}">${img(logo(code), 'wm')}${cutout({ name })}</span>`).join('')}</div>
<div class="band ${/break/i.test(band) ? 'gold' : ''}"><b>${esc(band)}</b><small>${esc(credit)}</small></div>
<div class="poster-panels">${codes.map(code => `<div style="${teamStyle(code)}">${img(logo(code), 'wm')}<h3>${esc(teamNick(code))} get</h3><ul>${gets[code].map(x => `<li>${esc(x).replace(/( \(.*\))/, '<small>$1</small>')}</li>`).join('')}</ul></div>`).join('')}</div>
<div class="poster-logos">${codes.map(code => `<span style="${teamStyle(code)}">${img(logo(code))}</span>`).join('')}</div></div>`;
}

function assetRow(m) {
  const p = m.player ? tradePlayer(m) : tradePick(m), owner = !p && m.player ? leagueNow(m.player) : null;
  const label = p ? moveLabel(m, p) : owner?.name || 'Unknown pick';
  return `<li><b>${esc(label)}${m.player && p ? ' ' + hurtTag(p.name) : ''}${m.player && p ? ` <small>${tradePay(p)}</small>` : ''}</b>${TR.teams.length > 2 ? `<label class="to">to <select data-to="${esc(moveKey(m))}" aria-label="Where ${esc(label)} goes">${TR.teams.filter(c => c !== m.from).map(c => `<option value="${c}" ${c === m.to ? 'selected' : ''}>${esc(teamNick(c))}</option>`).join('')}</select></label>` : ''}<button data-drop="${esc(moveKey(m))}" aria-label="Remove ${esc(label)}">✕</button></li>`;
}
const leagueNow = id => Object.values(LEAGUE.teams).flatMap(t => t.players).find(p => p.id === id);

function sendPanel(code) {
  const mine = TR.moves.filter(m => m.from === code);
  return `<section class="send" style="${teamStyle(code)}"><header>${img(logo(code), 'by')}<h2>${esc(teamNick(code))} send</h2><button data-remove-team="${code}" aria-label="Remove the ${esc(teamNick(code))}">Remove</button></header>
<ul>${mine.map(assetRow).join('')}</ul><button class="add" data-sheet="${code}">+ Add player, pick or swap</button></section>`;
}
const teamChooser = n => `<button class="send choose" data-choose="1"><b>${['First team', 'Second team', 'Add a third team', 'Add a fourth team'][n]}</b><i>+</i></button>`;

/* What each side gets out of it. Only things the numbers show. */
function whatTheyGet(r, summer) {
  const pts = l => l.reduce((n, p) => n + (statsOf(p.name)?.ppg || 0), 0), age = l => l.reduce((n, p) => n + (p.age || 0), 0) / l.length, out = [], d = pts(r.ins) - pts(r.outs), best = [...r.ins].sort((a, b) => (statsOf(b.name)?.ppg || 0) - (statsOf(a.name)?.ppg || 0))[0], bs = best && statsOf(best.name);
  if (bs) out.push(`${best.name} brings ${savFmt(bs.ppg)} points, ${savFmt(bs.rpg)} rebounds and ${savFmt(bs.apg)} assists a game.`);
  if (r.ins.length && r.outs.length && Math.abs(d) >= 3) out.push(`${d > 0 ? 'Gains' : 'Gives up'} ${Math.abs(d).toFixed(1)} points a game on paper.`);
  if (r.ins.length && r.outs.length && [...r.ins, ...r.outs].every(p => p.age) && Math.abs(age(r.ins) - age(r.outs)) >= 2) out.push(`Gets ${age(r.ins) < age(r.outs) ? 'younger' : 'older'}: average age ${age(r.outs).toFixed(0)} going out, ${age(r.ins).toFixed(0)} coming in.`);
  const firsts = r.picksIn.filter(p => p.round === 1).length - r.picksOut.filter(p => p.round === 1).length;
  if (firsts) out.push(firsts > 0 ? `Adds ${firsts} first-round ${firsts === 1 ? 'pick' : 'picks'}.` : `Spends ${-firsts} first-round ${firsts === -1 ? 'pick' : 'picks'}.`);
  for (const s of r.swapsIn) out.push(`Can swap ${s.year} firsts with the ${teamNick(s.with)} if theirs is better.`);
  const next = l => l.reduce((n, p) => n + (p.years[1] || 0), 0), nd = next(r.outs) - next(r.ins);
  if (!summer && Math.abs(nd) >= 5e6) out.push(`${nd > 0 ? 'Clears' : 'Adds'} ${millions(Math.abs(nd))} for next season.`);
  return out;
}
/* The button under a blocked trade, and what it found. */
function fixWords(f) {
  const on = f.wait ? ` From ${TRADE_DAY(f.wait)}.` : '';
  if (f.wait && !f.add && !f.drop) return [`Wait until ${TRADE_DAY(f.wait)}`, 'Same trade, later.'];
  if (f.drop) { const m = f.drop[0], p = m.player ? tradePlayer(m) : tradePick(m); return [`Take out ${moveLabel(m, p)}`, `The ${teamNick(m.from)} keep ${m.player ? 'him' : 'it'}.${on}`]; }
  return [`Add ${f.add.map(a => a.p.name).join(' and ')}`, f.add.map(a => `${millions(a.p.salary)}, ${teamNick(a.from)} to ${teamNick(a.to)}`).join('. ') + (on && '.' + on)];
}
function fixPanel() {
  const f = TR.fixes?.hash === tradeHash() ? TR.fixes.list : null;
  if (!f) return '<p class="line"><button class="make" id="trade-fix">Make it work</button></p>';
  const stuck = TR.moves.map(m => m.player && tradePlayer(m)).find(p => p?.until > LEAGUE.rules.deadline);
  if (!f.length) return `<p class="say">${esc(stuck ? `${stuck.name} can't be traded until ${TRADE_DAY(stuck.until)}. That's after the deadline, so nothing fixes this one.` : "One or two more players can't fix this one without giving up a star. It needs a different deal, or a third team.")}</p>`;
  return `<h3 class="mid">${f.length > 1 ? 'Any of these would do it' : 'This would do it'}</h3><ul class="fixes">${f.map((x, i) => { const [a, b] = fixWords(x); return `<li><button data-fix="${i}"><b>${esc(a)}</b><small>${esc(b)}${x.verdict === 'check' ? ' Has a condition.' : ''}</small></button></li>`; }).join('')}</ul><p class="note">Allowed by the rules. Nobody said the teams would like it.</p>`;
}
/* What he makes in the season this trade is about. */
const tradePay = p => (p.twoWay ? 'Two-way' : !isSummer(LEAGUE, TR.date) ? payText(p) : p.years?.[1] ? millions(p.years[1]) : 'Contract ends');
const savedTrades = () => load('tt-trades', []).filter(t => t?.hash?.startsWith('#trade/'));

function whyPanel(r, trade) {
  if (trade.summer) return `<section class="why" style="${teamStyle(r.code)}"><header>${img(logo(r.code), 'by')}<h3>${esc(teamNick(r.code))}</h3><b class="tag ${r.verdict}">${r.verdict === 'fails' ? 'Not allowed' : 'Summer idea'}</b></header>
<ul class="reasons">${r.lines.map(l => `<li class="${l.level}">${esc(l.text)}${l.rule ? ` <small>${esc(l.rule)}</small>` : ''}</li>`).join('')}</ul>
<div class="stats">${bigStat(millions(r.outSalary), 'Salary out')}${bigStat(millions(r.inSalary), 'Salary in')}${bigStat(millions(r.booksAfter), `On the books for ${trade.season}`)}</div>${whatTheyGet(r, true).length ? `<h4>What it means for them</h4><ul class="gets">${whatTheyGet(r, true).map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</section>`;
  const word = { works: 'Good to go', fails: 'Not allowed', check: 'Depends', empty: 'Not finished' }[r.verdict], rules = LEAGUE.rules;
  const line = r.apronAfter > rules.apron2 ? 'Over the second apron' : r.apronAfter > rules.apron1 ? 'Over the first apron' : r.taxAfter > rules.tax ? 'In the luxury tax' : r.capRoomAfter > 0 ? 'Under the cap' : 'Under the tax';
  const broke = r.lines.find(l => l.level === 'fail')?.big, bonus = Math.abs(r.apronAfter - r.taxAfter) > 50000;
  return `<section class="why" style="${teamStyle(r.code)}"><header>${img(logo(r.code), 'by')}<h3>${esc(teamNick(r.code))}</h3><b class="tag ${r.verdict}">${word}</b></header>
${broke ? `<div class="mega broke"><b>${esc(broke[0])}</b><small>${esc(broke[1])}</small></div>` : ''}<ul class="reasons">${r.lines.map(l => `<li class="${l.level}">${esc(l.text)}${l.rule ? ` <small>${esc(l.rule)}</small>` : ''}</li>`).join('')}</ul>
<div class="stats">${bigStat(millions(r.outSalary), 'Salary out')}${bigStat(millions(r.inSalary), 'Salary in')}${bigStat(millions(r.taxAfter), 'Payroll after')}${bonus ? bigStat(millions(r.apronAfter), 'With possible bonuses, for the aprons') : ''}${bigStat(r.roster, 'Players after')}</div><p class="after">${line} after this trade.</p>${storyPanel(r, trade) ?? (whatTheyGet(r).length ? `<h4>What it means for them</h4><ul class="gets">${whatTheyGet(r).map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '')}</section>`;
}

function tradePage() {
  if (!LEAGUE) return '<section class="block first">' + leagueWait('Loading salaries and picks') + '</section>';
  const r = runTrade(), n = TR.teams.length, ready = r && !['empty', 'unknown'].includes(r.verdict), summer = isSummer(LEAGUE, TR.date), closed = isSummer(LEAGUE, localDate()), words = ready && (summer && r.verdict === 'check' ? ['Summer idea', 'What has to happen'] : TRADE_WORDS[r.verdict]);
  const stale = (Date.parse(localDate()) - Date.parse(LEAGUE.asOf)) / 864e5;
  const first = ready && r.verdict === 'fails' && (r.notes.find(x => x.level === 'fail')?.text || Object.values(r.teams).map(t => [t, t.lines.find(l => l.level === 'fail')]).filter(x => x[1]).map(([t, l]) => `${teamNick(t.code)}: ${l.text}`)[0]);
  const also = ready ? r.notes.map(x => x.text).filter(x => x !== first) : [], more = n > 1 ? `<div class="sends extra">${n < 4 ? teamChooser(n) : ''}</div><div class="block trade-tools">${summer ? '' : `<label>Trade date <input type="date" id="trade-date" value="${TR.date}" min="${localDate()}" max="${LEAGUE.rules.deadline}"></label>`}${closed ? '' : `<button id="trade-summer">${summer ? 'Check it for today' : 'Check it for the summer'}</button>`}${TR.moves.length ? '<button id="trade-clear">Start over</button>' : ''}</div>` : '';
  const warn = stale > 3 ? `<p class="note warn">Salaries and picks were last updated ${esc(TRADE_DAY(LEAGUE.asOf))}. Newer moves aren't in here yet.</p>` : '';
  const f = FEATURED_TRADE, band = f && tradeBand(f.date), start = !n ? `<section class="block first">${headline('Make a trade', { lines: 1, max: 260, tag: 'h1' })}<p class="say">Pick the teams, move the players. ${closed ? `The deadline has passed, so this is for the summer. We use ${seasonName(capYear() + 1)} salaries.` : 'We tell you if the league would allow it, and why.'}</p><div class="actions"><button data-choose="1">Build yours</button><a class="make" href="#swaps">Who could we get for him?</a></div>${part(deadlineLine)}</section>${band ? `<section class="block trade-story">${tradePoster({ band, credit: f.date, photos: f.photos, gets: f.gets })}<p class="line"><span>This one really happened</span><a href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">Source: ${esc(f.source)}</a></p></section>` : ''}` : '';
  return `${start || `<div class="band page"><h1>Mock trade*</h1><small>*${summer ? 'For this summer' : "Checked against the NBA's trade rules"}</small></div>`}${warn}
${n ? `<div class="sends" style="--n:2">${TR.teams.map(sendPanel).join('')}${n < 2 ? teamChooser(n) : ''}</div>` : ''}
${ready ? `<section class="verdict ${r.verdict}" id="verdict" aria-live="polite">${headline(words[0], { lines: 1, max: 330 })}${[first, ...also].filter(Boolean).map(x => `<p class="say">${esc(x)}</p>`).join('')}${r.verdict === 'fails' && !summer ? part(() => fixPanel(r)) : ''}</section>
<div class="whys" style="--n:${n}">${Object.values(r.teams).map(t => whyPanel(t, r)).join('')}</div>
<section class="block"><div class="actions">${(r.verdict === 'fails' || summer ? makeButton('trade') : makeButton('trade', {}, 'Make the post'))}<button id="trade-link">Copy link</button><button id="trade-save">${savedTrades().some(t => t.hash === tradeHash()) ? 'Saved' : 'Save this trade'}</button></div><p id="trade-feedback" role="status"></p></section>${more}`
    : r?.blank ? `<div class="block"><p class="say">${esc(noSalaryLine(r.blank))} So we can't check this trade.</p></div>${more}`
    : r ? `<div class="block"><p class="say">${esc(Object.values(r.teams).filter(t => t.verdict === 'empty').map(t => 'The ' + teamNick(t.code)).join(' and '))} still ${Object.values(r.teams).filter(t => t.verdict === 'empty').length > 1 ? 'have' : 'has'} to give and get something.</p></div>${more}`
    : n ? `<div class="block"><p class="say">${n < 2 ? 'Now pick who they trade with.' : 'Add what each team is sending.'}</p></div>${more}` : ''}
${savedTrades().length ? `<section class="block"><h2 class="mid">Your trades</h2><ul class="saved-trades">${savedTrades().map(t => `<li><a href="${esc(t.hash)}">${esc(t.name)}</a><button data-forget="${esc(t.hash)}" aria-label="Delete ${esc(t.name)}">✕</button></li>`).join('')}</ul><p class="note">Saved on this phone or computer only.</p></section>` : ''}
<div class="block"><details><summary>How this works</summary><p>We check salary matching, cap space, trade exceptions, aprons, hard caps, how recently a player signed or was traded, trade bonuses, players who can't go back to a team, roster size, pick ownership, pick swaps and the Stepien rule. The rules come from the 2023 collective bargaining agreement. It's our reading, not an official NBA ruling.</p><p>We can't see everything. Unusual contract bonuses, unlisted pick protections and deals announced in the last few hours can change the answer.</p></details>
<p class="note">Salaries and picks from <a href="https://jjnba.com/" target="_blank" rel="noopener noreferrer">JJNBA</a> by Jeremiah Thomas (CC BY 4.0, with our pick corrections), updated ${esc(TRADE_DAY(LEAGUE.asOf))}. Picks double-checked with <a href="https://www.prosportstransactions.com/basketball/DraftTrades/Future/" target="_blank" rel="noopener noreferrer">Pro Sports Transactions</a>. <a href="https://nbpa.com/cba" target="_blank" rel="noopener noreferrer">Read the CBA</a>. We don't check cash or the trade exceptions a deal creates.</p></div>${moreLinks(['deadline', 'freeagents', 'moves'])}
${ready ? `<a class="verdict-bar ${r.verdict}" href="#verdict" data-jump="verdict"><b>${words[0]}</b><span>See why</span></a>` : ''}`;
}

/* Choosing a team, a player or a pick */
function chooseTeam() {
  dialog('Pick a team', `<div class="team-grid">${teams.filter(t => !TR.teams.includes(t[0])).map(t => `<button class="team-panel" data-add-team="${t[0]}" style="${teamStyle(t[0])}">${img(logo(t[0]), 'mark')}<b>${esc(teamShort(t[0]))}</b></button>`).join('')}</div>`);
}
function lockNote(p) {
  if (isSummer(LEAGUE, TR.date)) return p.options?.[1] && p.years?.[1] ? `${p.options[1][0].toUpperCase() + p.options[1].slice(1)} option` : p.ntc ? 'Has a no-trade clause' : '';
  const back = p.notTo?.find(x => TR.teams.includes(x.team) && x.until >= TR.date);
  if (back) return `Can't go back to the ${teamNick(back.team)} this season`;
  if (p.until > TR.date) return `Can't be traded until ${TRADE_DAY(p.until)}`;
  const combine = combineDate(p, LEAGUE.rules);
  if (combine > TR.date) return `Just traded. Can't be combined with other salaries until ${TRADE_DAY(combine)}`;
  return p.ntc ? 'Has a no-trade clause' : p.veto ? 'Can block a trade' : p.kicker ? `${Math.round(p.kicker * 100)}% trade bonus` : '';
}
function openSheet(code) {
  TR.sheet = code;
  const t = LEAGUE.teams[code], on = id => TR.moves.some(m => moveKey(m) === id);
  const item = (id, attr, label, side, note, blocked) => `<li><button ${attr}="${esc(id)}" aria-pressed="${on(id)}" class="${blocked ? 'blocked' : ''}"><b>${esc(label)}</b><span>${esc(side)}</span>${note ? `<small>${esc(note)}</small>` : ''}</button></li>`;
  const others = TR.teams.filter(c => c !== code), hasFirst = (c, y) => LEAGUE.teams[c].picks.some(p => p.round === 1 && p.year === y);
  const swapNote = p => (swapFrozen(p) ? "Frozen, so it can't be swapped" : swapLocked(p) ? 'Tied up in another deal' : !others.some(c => hasFirst(c, p.year)) ? `The ${others.map(teamNick).join(' and ')} have no ${p.year} first to swap with` : /^no/i.test(p.status) ? 'Might be blocked' : p.status !== 'Yes' ? 'Has conditions' : '');
  const list = TR.tab === 'swaps' ? t.picks.filter(p => p.round === 1).map(p => { const n = swapNote(p); return item('swap-' + p.id, 'data-pickswap', swapLabel(p, code), '', n, /^(Frozen|Tied|The )/.test(n)); }).join('') || '<li class="note">No first-round picks to swap.</li>'
    : TR.tab === 'players'
    ? [...t.players].sort((a, b) => !!a.twoWay - !!b.twoWay || b.salary - a.salary).map(p => item(p.id, 'data-player', p.name, tradePay(p), [hurtOf(p.name)?.label, lockNote(p)].filter(Boolean).join('. '), isSummer(LEAGUE, TR.date) ? !p.twoWay && !p.years?.[1] : p.until > TR.date)).join('')
    : t.picks.map(p => item(p.id, 'data-pick', pickLabel(code, p), '', p.doubt ? 'Pick lists disagree on who owns this' : /^no/i.test(p.status) ? "Can't be traded right now" : p.status !== 'Yes' ? 'Has conditions' : '', /^no/i.test(p.status))).join('');
  dialog(`${teamNick(code)} send`, `<div class="pick" role="group" aria-label="Show">${['players', 'picks', 'swaps'].map(x => `<button data-tab="${x}" aria-pressed="${x === TR.tab}">${x}</button>`).join('')}</div>${TR.tab === 'swaps' ? '<p class="note">The other team gets the right to trade firsts with them that year. They would only do it if this pick is better.</p>' : ''}<ul class="assets">${list}</ul><button class="done" id="sheet-done">Done</button>`, teamStyle(code));
}
function toggleAsset(kind, id) {
  const key = kind === 'swap' ? 'swap-' + id : id, i = TR.moves.findIndex(m => moveKey(m) === key), from = TR.sheet;
  if (i < 0) TR.moves = TR.moves.filter(m => (kind === 'swap' ? m.pick : m.swap) !== id); // one pick can't be sent and swapped
  if (i >= 0) TR.moves.splice(i, 1);
  else TR.moves.push({ [kind]: id, from, to: TR.teams.find(c => c !== from) });
  const top = $('#dialog').scrollTop;
  tradeChanged(); openSheet(from); $('#dialog').scrollTop = top;
}

document.addEventListener('click', e => {
  const jump = e.target.closest('[data-jump]');
  if (jump) { e.preventDefault(); document.getElementById(jump.dataset.jump).scrollIntoView({ behavior: 'smooth' }); return; }
  const b = e.target.closest('button'), d = b?.dataset;
  if (!b) return;
  if (d.choose) chooseTeam();
  else if (d.addTeam) { TR.teams.push(d.addTeam); $('#dialog').close(); tradeChanged(); }
  else if (d.removeTeam) { TR.teams = TR.teams.filter(c => c !== d.removeTeam); tradeChanged(); }
  else if (d.sheet) { if (TR.teams.length < 2) { chooseTeam(); return; } TR.tab = 'players'; openSheet(d.sheet); $('#dialog').scrollTop = 0; }
  else if (d.tab) { TR.tab = d.tab; openSheet(TR.sheet); }
  else if (d.player) toggleAsset('player', d.player);
  else if (d.pick) toggleAsset('pick', d.pick);
  else if (d.pickswap) toggleAsset('swap', d.pickswap.slice(5));
  else if (d.drop) { TR.moves = TR.moves.filter(m => moveKey(m) !== d.drop); tradeChanged(); }
  else if (b.id === 'sheet-done') $('#dialog').close();
  else if (b.id === 'trade-summer') { TR.date = isSummer(LEAGUE, TR.date) ? localDate() : tradeShiftDate(LEAGUE.rules.deadline, { days: 1 }); tradeChanged(); scrollTo({ top: Math.max(0, ($('#verdict')?.getBoundingClientRect().top || 0) + scrollY - 90) }); }
  else if (b.id === 'trade-fix') { const r = runTrade(); TR.fixes = { hash: tradeHash(), list: fixTrade(LEAGUE, { date: TR.date, teams: TR.teams, moves: TR.moves }, { points: n => statsOf(n)?.ppg || 0 }) }; render(); }
  else if (d.fix) { const f = TR.fixes?.list[d.fix]; if (f) { TR.moves = f.moves.map(m => ({ ...m })); TR.date = f.date; TR.fixes = null; tradeChanged(); } }
  else if (b.id === 'trade-clear') { TR.moves = []; tradeChanged(); }
  else if (b.id === 'trade-link') copyTradeLink();
  else if (d.forget) { saveLocal('tt-trades', savedTrades().filter(t => t.hash !== d.forget)); render(); }
  else if (b.id === 'trade-save') {
    const l = savedTrades(), hash = tradeHash(), names = TR.teams.map(c => { const got = TR.moves.filter(m => m.to === c).map(m => (m.player ? tradePlayer(m)?.name : tradePick(m) && moveLabel(m, tradePick(m)).replace(/ \(.*/, '') + (m.swap ? '' : ' pick'))).filter(Boolean); return `${teamNick(c)} get ${got.slice(0, 2).join(', ')}${got.length > 2 ? ` +${got.length - 2}` : ''}`; }).join(' / ');
    const kept = l.some(t => t.hash === hash) || saveLocal('tt-trades', [{ hash, name: names }, ...l].slice(0, 30));
    render(); tradeSay(kept ? 'Saved below.' : "Your phone wouldn't save it. Copy the link instead.");
  }
});
document.addEventListener('change', e => {
  if (e.target.dataset.to) { TR.moves.find(m => moveKey(m) === e.target.dataset.to).to = e.target.value; tradeChanged(); }
  if (e.target.id === 'trade-date' && e.target.value) { TR.date = e.target.value; tradeChanged(); }
});
const tradeSay = text => { const el = $('#trade-feedback'); if (el) el.textContent = text; };
async function copyTradeLink() {
  shareText(new URL(tradeHash(), location.href).href, $('#trade-feedback'), 'Trade idea | TipoffTalk');
}

/* The downloadable graphic: 1080 x 1440 design saved at 1500 x 2000, like the Instagram templates. */
/* Out with an injury. The same list has players who are away, suspended or resting, and they aren't hurt. */
const isHurt = h => h?.kind === 'out' && !/not injury|suspen|personal|rest\b/i.test(h.part || '');
/* Where the artwork sits inside a logo file, so every team's logo comes out the same size and centered. */
function logoArt(i) {
  const all = { x: 0, y: 0, w: i.width, h: i.height }; try {
    const c = document.createElement('canvas'), n = c.width = c.height = 125, q = c.getContext('2d', { willReadFrequently: true }); q.drawImage(i, 0, 0, n, n); const d = q.getImageData(0, 0, n, n).data; let l = n, t = n, r = -1, b = -1;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (d[(y * n + x) * 4 + 3] > 40) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
    return r < l ? all : { x: l / n * i.width, y: t / n * i.height, w: (r - l + 1) / n * i.width, h: (b - t + 1) / n * i.height };
  } catch { return all; }
}
/* Jay's trade posts: the team's logo nearly fills the box behind the head, and again, fainter, behind the names. Measured off the post. */
const TRADE_LOGO = { head: .35, names: .15 };
async function drawTradeGraphic(result, real) { // real: { band, line } for a trade that happened
  const codes = Object.keys(result.teams), n = codes.length, W = 1080, H = 1440, gap = 8, w = (W - gap * (n - 1)) / n;
  const best = codes.map(c => [...result.teams[c].ins].sort((a, b) => b.salary - a.salary)[0]);
  const [logos, faces, mark] = await Promise.all([Promise.all(codes.map(c => markOf(c))), Promise.all(best.map(p => (p?.nba ? loadPhoto(`/api/headshot?id=${p.nba}`) : null))), loadPhoto(brandLogo()),
    document.fonts.load('italic 900 104px "Tipoff Stamp"'), document.fonts.load('56px "Tipoff Label"')]);
  const canvas = document.createElement('canvas'); canvas.width = 1500; canvas.height = 2000;
  const x = canvas.getContext('2d'); x.scale(1500 / W, 2000 / H); x.imageSmoothingQuality = 'high';
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
  const box = (left, top, width, height, paint) => { x.save(); x.beginPath(); x.rect(left, top, width, height); x.clip(); paint(); x.restore(); };
  const lists = codes.map(code => { const r = result.teams[code]; return [...r.ins.map(p => [n > 2 && p.name.length > 15 ? p.name.replace(/^(\S)\S* /, '$1. ') : p.name, p.twoWay ? '(two-way)' : `(${millions(p.salary)}${isHurt(hurtOf(p.name)) ? ', hurt' : ''})`]), ...r.picksIn.map(p => { const [, name, note = ''] = pickLabel('', p).match(/^(.*?)(?: (\(.*\)))?$/); return [name, note]; }), ...r.swapsIn.map(p => [`${p.year} 1st swap`, `(with ${teamShort(p.with)})`]), ...(r.plain || []).map(t => [t, ''])].map(row => (real ? [row[0], ''] : row)); });
  /* One text size for every team. A long pick note goes on its own lines. A long list of names takes some height from the photos instead of shrinking away. */
  const pad = n > 2 ? 20 : 34, bandH = 156, logoH = 176, long = c => c.length > (n > 2 ? 0 : 14), note = (s, c) => Math.max(26, s * (long(c) ? .5 : .62)), font = s => { x.font = `${s}px "Tipoff Label"`; };
  const wrap = (c, s) => { font(note(s, c)); const out = ['']; for (const word of c.toUpperCase().replace(/\//g, '/\u200b').split(/[ \u200b]/)) { const line = out.at(-1), next = line + (line && !line.endsWith('/') ? ' ' : '') + word; if (line && x.measureText(next).width > w - pad * 2 - s * .3) out.push(word); else out[out.length - 1] = next; } return out; };
  const step = (r, s) => s * 1.14 + (long(r[1]) ? wrap(r[1], s).length * note(s, r[1]) * 1.08 + 4 : 0);
  const wide = s => lists.every(list => list.every(([a, c]) => { font(s); const m = x.measureText('-' + a.toUpperCase() + ' ').width; font(note(s, c)); return (long(c) ? m : m + x.measureText(c.toUpperCase()).width) <= w - pad * 2; })), high = s => Math.max(...lists.map(list => list.reduce((t, r) => t + step(r, s), 0))) + 110;
  let size = 58, photoH = 740; const panel = () => H - logoH - gap - (photoH + gap + bandH + gap); while (size > 15 && !wide(size)) size -= .5;
  while (high(size) > panel()) { if (size > 34) size -= .5; else if (photoH > 420) photoH -= 10; else if (size > 15) size -= .5; else break; }
  const bandY = photoH + gap, panelY = bandY + bandH + gap, panelH = panel();
  // Chins on one line, faces one size, nobody's hair or ears cut off, and every shirt reaching the bottom
  const spots = faceSpots(faces, codes.map((c, i) => ({ name: photoH - 120, height: Math.min(photoH - 40, Math.max(560, Math.min(680, w * 1.15))), center: i * (w + gap) + w / 2, wide: w - 4 }))), drop = Math.max(0, ...spots.map(s => (s ? photoH - s.bottom : 0)));
  codes.forEach((code, i) => {
    const left = i * (w + gap), [base, trim] = TEAM_COLORS[code], r = result.teams[code], center = left + w / 2;
    const mark2 = (size, y, alpha) => { if (!logos[i]) return; const a = logoArt(logos[i]), s = size / Math.max(a.w, a.h); x.globalAlpha = alpha; x.drawImage(logos[i], center - (a.x + a.w / 2) * s, y - (a.y + a.h / 2) * s, logos[i].width * s, logos[i].height * s); x.globalAlpha = 1; };
    box(left, 0, w, photoH, () => {
      x.fillStyle = base; x.fillRect(left, 0, w, photoH);
      const f = faces[i];
      if (f) { const s = spots[i]; mark2(n > 2 ? w * 1.3 : w * 1.04, photoH * .43, TRADE_LOGO.head); x.drawImage(f, s.left, s.top + drop, s.width, s.height); }
      else mark2(Math.min(360, w - 50), photoH / 2 + (n > 2 ? 40 : 0), 1); // only picks coming back
      if (!f) return; const g = x.createLinearGradient(0, photoH - 190, 0, photoH); g.addColorStop(0, base + '00'); g.addColorStop(1, base); x.fillStyle = g; x.fillRect(left, photoH - 190, w, 190);
    });
    box(left, panelY, w, panelH, () => {
      x.fillStyle = base; x.fillRect(left, panelY, w, panelH);
      const rows = lists[i]; mark2(n > 2 ? w * 1.2 : w * .98, panelY + panelH / 2, TRADE_LOGO.names);
      const top = panelY + (panelH - rows.reduce((h, r) => h + step(r, size), 0) - 44) / 2; let y0 = top + 44;
      x.textBaseline = 'alphabetic'; x.textAlign = 'left'; x.fillStyle = trim; font(30); x.letterSpacing = '3px'; x.fillText(`${teamNick(code).toUpperCase()} GET`, left + pad, top + 26, w - pad * 2); x.letterSpacing = '0px';
      rows.forEach(row => {
        const [a, c] = row, y = y0 + size * 1.14 * .86, main = '-' + a.toUpperCase() + ' '; y0 += step(row, size);
        font(size); const m = x.measureText(main).width;
        x.fillStyle = 'rgba(0,0,0,.4)'; x.fillText(main, left + pad + 3, y + 4); x.fillStyle = '#fff'; x.fillText(main, left + pad, y);
        font(note(size, c)); x.fillStyle = 'rgba(255,255,255,.82)'; if (long(c)) { const lines = wrap(c, size), q = note(size, c); lines.forEach((t, j) => x.fillText(t, left + pad + size * .3, y + q * (1 + j * 1.08) + 2)); } else x.fillText(c.toUpperCase(), left + pad + m, y);
      });
    });
    box(left, H - logoH, w, logoH, () => { x.fillStyle = base; x.fillRect(left, H - logoH, w, logoH); mark2(Math.min(w * .97, 520), H - logoH / 2, 1); });
  });
  x.fillStyle = '#050505'; x.fillRect(0, bandY, W, bandH);
  x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = 'italic 900 100px "Tipoff Stamp"'; if (/^break/i.test(real?.band || '')) x.fillStyle = '#ffc61a'; x.fillText(real ? real.band.toUpperCase() : 'MOCK TRADE*', W / 2, bandY + 98);
  x.font = '26px "Tipoff Label"'; x.letterSpacing = '3px'; x.fillStyle = 'rgba(255,255,255,.72)';
  x.fillText(real ? `${real.line}  ·  @tipofftalk`.toUpperCase() : { works: '*SALARIES AND RULES CHECKED', fails: result.summer ? '*NOT POSSIBLE THIS SUMMER' : `*NOT LEGAL ON ${TRADE_DAY(result.date).toUpperCase()}`, check: result.summer ? `*SUMMER IDEA. ${result.season} SALARIES` : '*LEGAL WITH CONDITIONS' }[result.verdict] + '  ·  @TIPOFFTALK', W / 2, bandY + 134); x.letterSpacing = '0px';
  if (mark) { const h = 150; x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 12; x.drawImage(mark, 40, 32, h * mark.width / mark.height, h); x.shadowBlur = 0; }
  return canvas;
}
