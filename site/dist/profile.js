/* The player page: a short top, five tabs, and his last five games straight away.
   The tabs are Lately, Ranks, Shots, Career and Money. All-timers get Ranks and Career. */
const SAV_TABS = [['form', 'Lately'], ['rank', 'Ranks'], ['shots', 'Shots'], ['career', 'Career'], ['money', 'Money']];
const playerTabs = p => SAV_TABS.filter(([k]) => (p.all ? ['rank', 'career'].includes(k) : k !== 'money' || SAV.year === SEASON));
const playerTab = p => (playerTabs(p).some(t => t[0] === SAV.tab) ? SAV.tab : p.all ? 'rank' : 'form');

function playerTop(p) {
  const deal = !p.all && SAV.year === SEASON && leaguePlayer(p.name)?.salary, games = `${p.gp.toLocaleString('en-US')} ${p.gp === 1 ? 'game' : 'games'}`;
  const facts = p.all ? [p.nick, p.span, games + (p.aba ? ', ABA included' : '')] : [teamShort(p.team), SAV.year === SEASON ? games : `${games} in ${seasonName(SAV.year)}`, deal ? `${millions(deal)} this season` : ''];
  return `<section class="pl-top" style="${teamStyle(p.colors || p.team)}">${cutout(p)}<i class="rise"></i><div class="copy">${p.oldTeam ? '' : `<a class="pl-crest" href="#team/${esc(p.team)}" aria-label="${esc(teamShort(p.team))}">${img(logo(p.team), 'crest-in')}</a>`}
${headline(esc(p.name), { lines: 2, max: 150, tag: 'h1' })}<p class="kicker">${facts.filter(Boolean).map(esc).join('. ')}</p>${SAV.year === SEASON ? hurtTag(p.name, true) : ''}
<div class="pl-nums"><div class="mega"><b>${savFmt(p.ppg)}</b><small>Points</small></div><div class="stats">${bigStat(savFmt(p.rpg), 'Rebounds')}${bigStat(savFmt(p.apg), 'Assists')}</div></div></div></section>
<div class="pl-do" style="${teamStyle(p.colors || p.team)}">${makeButton('season', { id: p.id, y: SAV.year })}<a href="#versus/${esc(p.id)}">Compare</a></div>`;
}

/* His last five, newest first. Each row opens the game. */
function lastFive(p) {
  const rows = (currentLog(p.id) || []).filter(r => r.played && Number.isFinite(r.pts)).slice(0, 5);
  if (!rows.length) return '';
  const other = code => (teamData(code) ? teamShort(code) : code);
  return `<section class="block"><h2 class="mid">${rows.length === 1 ? 'His game' : `Last ${rows.length} games`}</h2><div class="pl-games">${rows.map(r => `<a href="#game/${esc(r.id)}"><b>${r.pts}</b><span>${r.away ? 'at' : 'vs'} ${esc(other(r.opponent))}<small>${r.reb} reb, ${r.ast} ast. ${esc(dayName(r.date, { month: 'short', day: 'numeric' }))}</small></span><em>${esc(r.result)} ${esc(r.score)}</em></a>`).join('')}</div><p class="line"><a href="${savHash('logs')}">Every game</a></p></section>`;
}

/* A young player next to three stars at the same age: the best of the ones he's outscoring, then the closest ones ahead of him.
   data/at-age.json holds finished seasons of 40 games or more, straight from ESPN. */
const AT_AGE = { players: null, asked: false };
async function loadAtAge() {
  if (AT_AGE.asked) return;
  AT_AGE.asked = true;
  try { AT_AGE.players = (await fetchJSON('data/at-age.json')).players; if (state.page === 'savant') render(); } catch (e) { console.error(e); }
}
function atAgePicks(me, players, skip) {
  const field = players.filter(x => x.id !== skip).flatMap(x => x.s.filter(s => s[0] === me.age).map(([, year, team, pts]) => ({ star: x, season: { year, team }, pts, photo: seasonPhoto(x.nba, team, year) }))).filter(x => x.photo);
  const near = me.pts + 1, under = field.filter(x => x.pts <= near).sort((a, b) => b.pts - a.pts), over = field.filter(x => x.pts > near).sort((a, b) => a.pts - b.pts);
  return [...under.slice(0, 3), ...over].slice(0, 3).sort((a, b) => b.pts - a.pts);
}
function atAge(p) {
  if (p.all || SAV.year !== SEASON || !(p.ppg >= 10) || p.gp < 10) return '';
  const known = leaguePlayer(p.name)?.age;
  if (known > 26) return '';
  if (!PLAYER.career[p.id]) queueMicrotask(() => loadCareer(p.id));
  if (!AT_AGE.players) { queueMicrotask(loadAtAge); return ''; }
  const now = PLAYER.career[p.id]?.seasons?.find(s => s.year === SEASON);
  if (!now?.age || now.age > 25) return '';
  const picks = atAgePicks({ age: now.age, pts: p.ppg }, AT_AGE.players, p.id);
  if (picks.length < 3) return '';
  const face = (who, colors, photo, pts, name, href) => `<${href ? `a href="${href}"` : 'div'} style="${teamStyle(colors)}">${img(photo, 'cutout', who, photo.replace(/&team=.*/, ''))}<b>${savFmt(pts)}</b><span>${esc(name)}</span></${href ? 'a' : 'div'}>`;
  return `<section class="block"><h2 class="mid">At ${now.age}</h2><p class="say">Points a game. Tap one to put him next to ${esc(callName(p))}.</p></section><div class="pl-age">${face(p.name, p.team, bigPhoto(p.nba || leaguePlayer(p.name)?.nba), p.ppg, callName(p))}${picks.map(x => face(x.star.name, eraLook(x.season.team, x.season.year).colors, x.photo, x.pts, callName(x.star), `#versus/${esc(p.id)}-${esc(x.star.id)}/age/${now.age}`)).join('')}</div>`;
}

function moneyTab(p) {
  const deal = savContract(p);
  return `${deal || `<section class="block"><h2 class="mid">Contract</h2><p class="say">${LEAGUE ? "We don't have his salary." : 'Loading salaries.'}</p></section>`}${deal ? `<div class="block"><p class="line"><a href="#swaps/${esc(p.id)}">Whose money matches</a></p></div>` : ''}`;
}

function savProfile() {
  const p = savPlayer(SAV.player);
  if (!p) return `${empty(SAV.year === 'all' ? 'Not in here yet' : 'No stats this season', SAV.year === 'all' ? 'All-timers need 400 NBA games, or 80 if they still play.' : 'He may not have played yet. Try another season or player.')}<div class="block">${savSettings()}</div>`;
  if (!p.all && !SAV.logs[savLogKey()]) queueMicrotask(loadSavantLogs); // every tab uses the game log
  const tab = playerTab(p), first = playerTabs(p)[0][0], base = `${savBase()}/${esc(p.id)}`;
  const body = {
    form: () => formTab(p),
    rank: () => savProfilePct(p) + (savEligible(p) ? `<div class="block"><p class="line">${makeButton('bars', { id: p.id, y: SAV.year }, 'Make a rankings graphic')}</p></div>` : '') + `<div class="block tight">${savSettings()}</div>` + awardLine(p) + savSimilar(p),
    shots: () => shotLogSection(p) + `<section class="block">${savShootingMix(p)}</section>`,
    career: () => careerSection(p),
    money: () => moneyTab(p),
  }[tab];
  return `<div style="${teamStyle(p.colors || p.team)}">${playerTop(p)}<div class="pick views pl-tabs" data-keep="sav-tab" role="group" aria-label="${esc(p.name)}">${playerTabs(p).map(([k, label]) => `<a href="${base}${k === first ? '' : '/' + k}" ${tab === k ? 'aria-current="page"' : ''}>${label}</a>`).join('')}</div>${part(body)}
${tab === first && !(p.all && !p.active) ? igSection({ player: p.name, limit: 6, title: 'Our posts' }) : ''}<div class="block"><p class="line">${p.all ? (p.active ? `<a href="#savant/${esc(p.id)}">This season</a>` : '') : `<a href="#alltime/${esc(p.id)}">Against the all-timers</a>`}${shareButton()}</p></div></div>`;
}
