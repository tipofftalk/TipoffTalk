/* Team pages. Every team uses the same code, with its own colours and live data. */
const TEAM_PAGES = {};
async function loadTeam(code) {
  const t = teamData(code), page = (TEAM_PAGES[code] ||= {});
  if (page.at && Date.now() - page.at < 300000) return;
  page.at = Date.now();
  const get = async (key, url, pick) => { try { page[key] = pick(await fetchJSON(url)); } catch { page[key] ??= null; page[key + 'Down'] = true; } };
  await Promise.all([
    get('games', `${api}/teams/${t[3]}/schedule?season=2027&seasontype=2`, d => d.events || []),
    get('injuries', `${api}/injuries?team=${t[3]}`, d => d.injuries || []),
    get('news', `${api}/news?team=${t[3]}&limit=30`, d => teamStories(d, t[3])),
  ]);
  if (state.page === 'team' && state.arg === code) render();
}

function capPosition(t, rules) {
  if (t.apron > rules.apron2) return ['Over the second apron', 'The strictest trade rules in the league apply to them.'];
  if (t.apron > rules.apron1) return ['Over the first apron', "They can't take back more salary than they send out."];
  if (t.tax > rules.tax) return ['In the luxury tax', `${millions(t.tax - rules.tax)} over the line.`];
  if (t.capRoom > 0) return ['Cap space', `${millions(t.capRoom)} of room.`];
  return ['Under the tax', `${millions(rules.tax - t.tax)} below the line.`];
}
const pickLabel = (code, p) => `${p.year} ${p.round === 1 ? '1st' : '2nd'}${p.desc === 'Own' ? '' : ` (${p.desc.replace(/\s*\((.*)\)$/, ', $1')})`}`;

function moneySection(code) {
  const t = LEAGUE?.teams[code], rules = LEAGUE?.rules;
  if (!t) return '';
  const [title, text] = capPosition(t, rules), list = t.players.filter(p => !p.twoWay && p.salary).sort((a, b) => b.salary - a.salary), top = list[0].salary;
  const option = p => ({ player: 'player option', team: 'team option', mutual: 'mutual option' }[p.options[1]]);
  const firsts = t.picks.filter(p => p.round === 1 && !/^no$/i.test(p.status)), seconds = t.picks.filter(p => p.round === 2 && !/^no$/i.test(p.status));
  return `<section class="block money">${headline(title, { lines: 2, max: 200 })}<p class="say">${esc(text)}${t.hardCap ? ` Hard capped at ${millions(t.hardCap === 1 ? rules.apron1 : rules.apron2)} this season.` : ''}</p>
<div class="mega"><b>${millions(t.tax)}</b><small>Payroll<br>${esc(rules.season)}</small></div>
<ul class="bars">${list.map(p => `<li style="--w:${(p.salary / top * 100).toFixed(1)}%"><b>${esc(p.name)}</b><span>${millions(p.salary)}</span><small>${esc(p.years[1] ? `Next season ${millions(p.years[1])}${option(p) ? `, ${option(p)}` : ''}` : 'Contract ends this summer')}</small></li>`).join('')}</ul>
<p class="line"><a href="#trade/${code}">Trade with the ${esc(teamNick(code))}</a></p>
<h2 class="mid">Draft picks</h2><ul class="picks">${firsts.map(p => `<li>${esc(pickLabel(code, p))}${/frozen/i.test(p.status) ? ' <small>Frozen, can\'t be traded</small>' : ''}</li>`).join('') || '<li>No first-round picks through 2033</li>'}</ul>${seconds.length ? `<details><summary>${seconds.length} second-rounders</summary><ul class="picks small">${seconds.map(p => `<li>${esc(pickLabel(code, p))}</li>`).join('')}</ul></details>` : ''}
<p class="note">Salaries and picks from <a href="https://jjnba.com/" target="_blank" rel="noopener noreferrer">JJNBA</a>, updated ${esc(TRADE_DAY(LEAGUE.asOf))}. Compiled from public reports, not official team books.</p></section>`;
}

function teamPage() {
  const code = state.arg, t = teamData(code), page = TEAM_PAGES[code] || {}, s = state.standings?.[code], nick = teamNick(code);
  const roster = (LEAGUE?.teams[code].players || []).map(p => ({ ...p, stats: SAV.currentData.find(x => playerKey(x.name) === playerKey(p.name)) }));
  const byPoints = roster.filter(p => p.stats?.gp >= 5).sort((a, b) => b.stats.ppg - a.stats.ppg), star = byPoints.find(p => p.stats.gp >= 10 && p.stats.mpg >= 15);
  const own = TEAM_PHOTOS[code], sponsor = TEAM_SPONSORS[code];
  const games = page.games || [], done = games.filter(g => phase(g) === 'post'), next = games.find(g => phase(g) !== 'post');
  const me = g => sides(g).find(x => x.code === code), them = g => sides(g).find(x => x.code !== code);
  const signed = v => (Number(v) > 0 ? '+' : '') + String(v).replace('+', '');
  return `<section class="slide team-hero ${own ? '' : 'trio'}" style="${teamStyle(code)}">${own ? img(own.src, 'photo') : img(logo(code), 'ghost') + `<div class="three">${[1, 0, 2].map(i => byPoints[i]).filter(Boolean).map(p => cutout({ ...p, head: p.stats.head })).join('')}</div>`}<i class="rise"></i>
<div class="copy">${headline(esc(nick), { lines: nick.includes(' ') ? 2 : 1, max: 290, tag: 'h1', cls: 'shadow' })}<p class="line"><span>${s ? `${esc(s.overall)}, ${ordinal(Number(s.playoffSeed))} in the ${t[2]}` : esc(t[1])}</span><button data-fav="${code}">${state.fav.includes(code) ? 'Following' : 'Follow'}</button></p>${own?.credit ? `<small class="credit">${esc(own.credit)}</small>` : ''}</div></section>
<div style="${teamStyle(code)}">
${s ? `<section class="block"><div class="mega wide"><b>${esc(s.overall)}</b><small>${ordinal(Number(s.playoffSeed))} in<br>the ${t[2]}</small></div><div class="stats">${bigStat(s['Last Ten Games'], 'Last 10')}${bigStat(s.streak, 'Streak')}${bigStat(s.Home, 'At home')}${bigStat(s.Road, 'On the road')}${bigStat(s.avgPointsFor, 'Points a game')}${bigStat(signed(s.differential), 'Point margin')}</div></section>` : ''}
${next ? `<section class="block">${headline(phase(next) === 'in' ? 'On right now' : `Next: <em>${esc(teamNick(them(next).code))}</em>`, { lines: 2, max: 190 })}${versus(next, true)}<p class="line"><span>${esc(new Date(next.date).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }))}, ${me(next).home ? 'at home' : 'away'}</span></p></section>` : ''}
${star ? statSlide({ ...star.stats, team: code, nba: star.nba }, { kicker: `${nick.endsWith('s') ? nick + "'" : nick + "'s"} leading scorer` }) : ''}
${done.length ? `<section class="block"><h2 class="mid">Last five</h2><ul class="results">${done.slice(-5).reverse().map(g => { const a = me(g), b = them(g); return `<li class="${a.won ? 'won' : ''}"><a href="#game/${esc(g.id)}"><i>${a.won ? 'W' : 'L'}</i><b>${a.score}-${b.score}</b><span>${a.home ? 'vs' : 'at'} ${esc(teamNick(b.code))}</span><small>${esc(shortDate(g.date))}</small></a></li>`; }).join('')}</ul></section>` : ''}
${page.injuries ? `<section class="block"><h2 class="mid">Injuries</h2>${page.injuries.length ? `<ul class="hurt">${page.injuries.map(i => `<li><b>${esc(i.athlete?.displayName)}</b><i>${esc(i.status)}</i><p>${esc(i.shortComment || '')}</p></li>`).join('')}</ul><p class="note">From ESPN's injury report.</p>` : '<p class="say">Nobody on ESPN\'s injury report.</p>'}</section>` : page.injuriesDown ? '<section class="block"><h2 class="mid">Injuries</h2><p class="note">ESPN\'s injury report isn\'t answering right now.</p></section>' : ''}
${roster.length ? `<section class="block"><h2 class="mid">The roster</h2></section><div class="roster" data-keep="roster">${roster.sort((a, b) => (b.stats?.ppg || 0) - (a.stats?.ppg || 0)).map(p => `<${p.stats ? `a href="#savant/${esc(p.stats.id)}"` : 'div'} class="man">${cutout({ ...p, head: p.stats?.head }, { tile: true })}<b>${esc(p.name)}</b><small>${esc([p.pos, p.twoWay ? 'two-way' : '', p.stats ? savFmt(p.stats.ppg) + ' points' : 'No stats yet'].filter(Boolean).join(' · '))}</small></${p.stats ? 'a' : 'div'}>`).join('')}</div>` : ''}
${sponsor ? `<section class="block sponsor"><small>Paid partnership</small><h2 class="mid">${esc(sponsor.name)}</h2><p class="say">${esc(sponsor.text)}</p><p class="line"><a href="${esc(safeUrl(sponsor.url))}" target="_blank" rel="sponsored noopener noreferrer">Visit ${esc(sponsor.name)}</a></p></section>` : ''}
${moneySection(code)}
${igSection({ team: code, limit: 6, title: 'Our posts' })}
${page.news?.length ? `<section class="block"><h2 class="mid">${esc(nick)} news</h2>${page.news.slice(0, 6).map(storyLine).join('')}</section>` : ''}
</div>`;
}
