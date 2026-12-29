/* Makes every kind of graphic with hard cases on the real site and lists what's wrong with each one.
     PORT=8116 npm run dev                              start the site first
     node scripts/check-graphics.mjs --port 8116 --out /some/folder            all of it, four runs of under a minute
     node scripts/check-graphics.mjs --port 8116 --out /some/folder --part 2   just one run
     node scripts/check-graphics.mjs ... --only trend,flow                     just those kinds
   Saves problems.json and sheet-1.jpg to sheet-4.jpg. Problem graphics have a red edge. Add --story to see them at Story size.
   The Story safe areas are checked either way. Needs Playwright. */
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execSync, spawnSync } from 'node:child_process';
import { join } from 'node:path';

const arg = (name, or) => { const i = process.argv.indexOf('--' + name); return i < 0 ? or : process.argv[i + 1]; };
const port = arg('port', process.env.PORT || '8080'), out = arg('out', 'graphics-check'), part = Number(arg('part', 0)), only = arg('only', '').split(',').filter(Boolean), story = process.argv.includes('--story'), PARTS = 4;
mkdirSync(out, { recursive: true });
if (!part) {
  for (let i = 1; i <= PARTS; i++) spawnSync(process.execPath, [process.argv[1], ...process.argv.slice(2), '--part', i], { stdio: 'inherit' });
  const all = Array.from({ length: PARTS }, (_, i) => join(out, `part-${i + 1}.json`)).filter(existsSync).flatMap(f => JSON.parse(readFileSync(f))), count = {};
  writeFileSync(join(out, 'problems.json'), JSON.stringify(all, null, 1));
  all.forEach(c => new Set(c.problems.map(p => p.type)).forEach(t => { count[t] = (count[t] || 0) + 1; }));
  console.log(`\n${all.length} graphics. ${all.filter(c => c.problems.length).length} with a problem, ${all.filter(c => c.held).length} held back from fans, ${all.filter(c => c.error).length} not made.\nGraphics with each problem:`, count);
  process.exit(0);
}
const need = createRequire(import.meta.url); let playwright;
try { playwright = need('playwright'); } catch { playwright = need(join(execSync('npm root -g').toString().trim(), 'playwright')); }

/* Runs on the page. Builds the list of cases out of today's real players, teams and games. */
async function cases() {
  const all = SAV.currentData, by = n => all.find(p => plainName(p.name) === plainName(n))?.id, ids = l => l.map(by).filter(Boolean), out = [], add = (kind, name, args = {}, set = {}) => out.push({ kind, name, args, set });
  const steady = all.filter(p => p.gp >= 12 && p.mpg >= 15), long = [...steady].sort((a, b) => b.name.length - a.name.length).slice(0, 6).map(p => p.id), short = [...steady].sort((a, b) => a.name.length - b.name.length).slice(0, 4).map(p => p.id);
  const lastWord = [...steady].sort((a, b) => Math.max(...b.name.split(' ').map(w => w.length)) - Math.max(...a.name.split(' ').map(w => w.length)))[0].id;
  const stars = ids(['Shai Gilgeous-Alexander', 'Karl-Anthony Towns', 'Victor Wembanyama', 'LaMelo Ball', 'Cade Cunningham', 'Trae Young', 'Alperen Sengun', 'Michael Porter Jr.']), hard = [...new Set([...long, lastWord, ...short, ...stars])];
  const own = ['Best two-way guard in the league tonight?', 'Unbelievableunstoppable', 'W', 'He is him', 'Wemby wants all the MVP awards'];
  hard.forEach((id, i) => { add('form', 'form', { id }); add('season', 'season', { id }); if (i % 2) add('bars', 'bars', { id }); add('trend', 'trend', { id, key: Object.keys(TRENDS)[i % Object.keys(TRENDS).length], n: [5, 10, 15][i % 3] }); if (i % 2 === 0) add('contract', 'contract', { id }); });
  own.forEach((head, i) => { const id = hard[i]; add('form', 'own words', { id, head, own: true }); add('trend', 'own words', { id, head, own: true }); add('career', 'own words', { id: by('LeBron James'), head, own: true }); add('top', 'own words', { head, own: true }); add('flow', 'own words', { id: '401910197', head, own: true }); add('game', 'own words', { id: '401910197', head, own: true }); });
  add('form', 'no photo', { id: hard[0] }, { noPhoto: true }); add('trend', 'no photo', { id: hard[1] }, { noPhoto: true }); add('bars', 'no photo', { id: hard[2] }, { noPhoto: true }); add('career', 'no photo', { id: by('LeBron James') }, { noPhoto: true }); add('game', 'no photo', { id: '401910175' }, { noPhoto: true }); add('flow', 'no photo', { id: '401910175' }, { noPhoto: true });
  hard.slice(0, 7).forEach((id, i) => add('shots', 'shots', { id, n: [5, 82, 10][i % 3] }));
  ids(['LeBron James', 'Kevin Durant', 'James Harden', 'Victor Wembanyama', 'Nickeil Alexander-Walker', 'Shai Gilgeous-Alexander', 'Kentavious Caldwell-Pope', 'Al Horford']).forEach((id, i) => { add('career', 'career', { id, key: CAREER_STATS[i % CAREER_STATS.length][0] }); });
  const pair = (a, b) => ({ player: by(a), opponent: by(b) });
  [['Shai Gilgeous-Alexander', 'Nickeil Alexander-Walker'], ['Giannis Antetokounmpo', 'Kentavious Caldwell-Pope'], ['Luka Doncic', 'Trae Young'], ['LaMelo Ball', 'Alperen Sengun']].filter(p => by(p[0]) && by(p[1])).forEach(([a, b], i) => { add('compare', 'compare', {}, { sav: pair(a, b) }); if (i < 2) add('age', 'same age', {}, { sav: pair(a, b), age: 22 }); });
  for (const sort of ['ppg', 'rpg', 'apg', 'ts', 'gp']) add('top', 'top 10', {}, { sav: { sort } });
  [1, 2, 3, 4].forEach(rows => add('top', `${rows} row${rows > 1 ? 's' : ''}`, {}, { sav: { sort: 'ppg' }, rows })); add('top', 'one team', {}, { sav: { team: 'BKN' } }); add('top', 'one team', {}, { sav: { team: 'SA', direction: 'asc' } });
  // Real games: overtime, a 50 point blowout, a comeback, same colors, one point wins
  ['401910175', '401937111', '401910197', '401910150', '401910205', '401910177', '401910126', '401910145', '401909098', '401910180', '401910102', '401910204', '401910188', '401910168', '401937110', '401910167'].forEach((id, i) => { add('flow', 'lead', { id }); if (i < 8) add('game', 'score', { id }); if (i < 7) { add('receipt', 'player night', { id }); add('gameshots', 'shots in a game', { id }); } });
  const next = (state.games || state.today || []).filter(g => phase(g) === 'pre').slice(0, 4); next.forEach(g => add('game', 'tonight', { id: g.id }));
  [['20261223', 15], ['20261223', 8], ['20261223', 4], ['20261223', 3], ['20261223', 1]].forEach(([day, n]) => { add('scores', `${n} games`, {}, { day, n }); add('mypicks', `${n} picks`, {}, { day, n }); }); add('scores', 'not started', {}, { day: 'next' });
  ['POR', 'SA', 'BKN', 'MIN', 'OKC'].forEach(code => add('lastfive', 'last five', { code }));
  const hurt = {}; TOOL.injuries.forEach(r => { hurt[r.code] = (hurt[r.code] || 0) + 1; }); const sizes = {}; Object.entries(hurt).forEach(([c, n]) => { (sizes[n] ||= []).push(c); }); add('hurt', 'league'); Object.entries(sizes).forEach(([n, l]) => l.slice(0, 2).forEach(code => add('hurt', `${n} out`, { code })));
  ['PHI', 'OKC', 'BKN', 'POR', 'MIN', 'HOU'].forEach(code => add('payroll', 'salaries', { code })); ['East', 'West'].forEach(conf => add('standings', 'standings', { conf }));
  ROOKIE_STATS.forEach(([key]) => add('rookies', 'rookies', { key })); add('awards', '65 games'); add('freeagents', 'free agents'); ['LAC', 'LAL', 'POR'].forEach(t => add('freeagents', 'free agents', {}, { free: t }));
  ['Nickeil Alexander-Walker averages 30 points a game this season', 'Luka averages 30 points', 'Shai Gilgeous-Alexander has 5 games with 35+ points', 'Kentavious Caldwell-Pope averages less than 12 points a game'].forEach(claim => add('claim', 'stat check', {}, { claim }));
  // Trades: [from, to, player's name] or [from, to, pick's place in the list]. Every slide of each one.
  const deals = [[['HOU', 'POR', 'Durant'], ['POR', 'HOU', 'Lillard']], [['CLE', 'BKN', 'Harden'], ['BKN', 'CLE', 0]], [['OKC', 'ATL', 'Gilgeous'], ['ATL', 'OKC', 'Alexander-Walker'], ['ATL', 'OKC', 0], ['ATL', 'OKC', 1]],
    [['OKC', 'ATL', 'Gilgeous'], ['ATL', 'MIA', 'Alexander-Walker'], ['MIA', 'OKC', 'Giannis'], ['ATL', 'OKC', 0], ['OKC', 'MIA', 0]], [['TOR', 'CHI', 'Murray-Boyles'], ['PHI', 'TOR', 'Maxey'], ['NY', 'PHI', 'Towns'], ['CHI', 'NY', 'Patrick Williams'], ['PHI', 'CHI', 'Edgecombe'], ['NY', 'TOR', 0]],
    [['WSH', 'LAL', 0], ['WSH', 'LAL', 1], ['WSH', 'LAL', 2], ['WSH', 'LAL', 3], ['WSH', 'LAL', 4], ['WSH', 'LAL', 5], ['WSH', 'LAL', 'Anthony Davis'], ['LAL', 'WSH', 'Mamukelashvili']], [['WSH', 'OKC', 0], ['WSH', 'OKC', 1], ['OKC', 'MIN', 0], ['OKC', 'MIN', 1], ['MIN', 'WSH', 'Edwards'], ['SA', 'WSH', 'Wembanyama'], ['OKC', 'SA', 2]]];
  // And two that pass every rule, found from today's salaries, so the "why they do it" slides have something to say
  const paid = Object.entries(LEAGUE.teams).flatMap(([c, t]) => t.players.filter(p => p.salary > 15e6 && p.salary < 45e6).map(p => [c, p])); TR.date = gameDay(); let found = 0;
  for (let i = 0; i < paid.length && found < 4; i += 7) for (const [c, q] of paid) { const [d, p] = paid[i]; if (c === d || Math.abs(p.salary - q.salary) > 5e5) continue; TR.teams = [d, c]; TR.moves = [{ player: p.id, from: d, to: c }, { player: q.id, from: c, to: d }]; let r; try { r = runTrade(); } catch {} if (r?.verdict === 'works') { deals.push([[d, c, p.name], [c, d, q.name]]); found++; break; } }
  Object.assign(TR, { teams: [], moves: [] });
  deals.forEach((trade, i) => { const t = [...new Set(trade.flatMap(m => m.slice(0, 2)))], name = `${t.length} teams`; add('trade', name, {}, { trade }); add('who', name, {}, { trade }); if (i > 6) t.forEach(code => add('why', 'real reasons', { code }, { trade })); });
  const last = deals.at(-1); if (found) { add('why', 'long reasons', { code: last[0][0] }, { trade: last, reasons: 3 }); add('why', 'no photo', { code: last[0][0] }, { trade: last, noPhoto: true }); add('who', 'no photo', {}, { trade: last, noPhoto: true }); }
  const old = { wilt: 'wwiltchamberlain', kareem: 'wkareemabduljabbar', issel: 'wdanissel', mj: '1035', bron: '1966', hakeem: '619' }, sga = by('Shai Gilgeous-Alexander'), naw = by('Nickeil Alexander-Walker');
  [`${old.wilt}-${old.kareem}/career`, `${old.issel}-${old.bron}/career`, `${old.mj}-${old.bron}/age/23`, `${sga}-${naw}/age/22`, `${sga}-${old.mj}/age/28`, `${old.issel}-${old.kareem}/age/25`, `${old.hakeem}-${sga}/career`, `${old.bron}-${old.bron}/season/2027-2010`, `${old.wilt}-${by('Giannis Antetokounmpo')}/age/21`].forEach(arg => add('versus', 'any two', { arg }, { old: true })); add('versus', 'no photo', { arg: `${sga}-${old.mj}/age/24` }, { old: true, noPhoto: true });
  add('board', 'streaks', { view: 'runs' }); add('board', 'chases', { view: 'chases' }); add('awards', "can't reach 65", { view: 'gone' });
  ['wwiltchamberlain', 'wkareemabduljabbar', 'wdanissel', '1035', '1966'].forEach(id => { add('season', 'all time', { id, y: 'all' }, { old: true }); add('career', 'all time', { id, y: 'all' }, { old: true }); }); add('compare', 'all time', {}, { old: true, sav: { player: 'wkareemabduljabbar', opponent: 'wwiltchamberlain' } });
  Object.keys(GRAPHICS).filter(k => !out.some(c => c.kind === k)).forEach(kind => add(kind, 'NO TEST CASE YET'));
  return out;
}
/* Runs on the page. Makes one graphic the way the site does, and hands back a small picture and the problem list. */
async function make({ kind, args, set, story }) {
  window.plain ||= { facePhoto, savFiltered, SAV: { ...SAV }, TR: { ...TR }, picks: PLAY.picks, games: state.games, today: state.today, date: state.date };
  const nights = window.nights ||= {}; Object.assign(SAV, plain.SAV, { data: SAV.currentData, year: 2027, sort: 'ppg', direction: 'desc', team: 'all', query: '' }, set.sav); Object.assign(TR, plain.TR, { date: gameDay() }); Object.assign(state, { games: plain.games, date: plain.date }); PLAY.picks = plain.picks; TOOL.freeTeam = set.free || '';
  window.facePhoto = set.noPhoto ? async () => null : plain.facePhoto; window.savFiltered = set.rows ? () => plain.savFiltered().slice(0, set.rows) : plain.savFiltered;
  if (set.old) { for (let i = 0; !ALL_TIME.players && i < 100; i++) { loadAllTime(); await new Promise(ok => setTimeout(ok, 100)); } Object.assign(SAV, { data: ALL_TIME.players, year: 'all', season: 'Career', ...set.sav }); }
  if (kind === 'board') for (let i = 0; i < 40; i++) { await loadBoard(); if (playerRuns().length) break; await new Promise(ok => setTimeout(ok, 250)); }
  if (set.age) { PLAYER.age = set.age; for (const id of [SAV.player, SAV.opponent]) if (!PLAYER.career[id]?.seasons) await loadCareer(id); }
  if (set.day) { const day = set.day === 'next' ? new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10).replaceAll('-', '') : set.day, list = nights[day] ||= (await fetchJSON(`${api}/scoreboard?dates=${day}`)).events; state.games = state.today = list.slice(0, set.n || 15); state.date = day.replace(/(....)(..)(..)/, '$1-$2-$3'); if (kind === 'mypicks') PLAY.picks = Object.fromEntries(state.today.map((g, i) => [g.id, { pick: sides(g)[i % 2].code }])); }
  if (set.claim) { const c = readClaim(set.claim, SAV.currentData, IG_PLAYER_NICKNAMES), rows = c.player && claimNeedsLog(c) ? await fetchLog(c.player.id, 2027, c.player.team) : []; TOOL.claim = set.claim; TOOL.verdict = { player: c.player, ...checkClaim(c, { rows, pool: claimPool(c.stat) }) }; }
  if (set.trade) { TR.teams = [...new Set(set.trade.flatMap(m => m.slice(0, 2)))]; TR.moves = set.trade.map(([from, to, what]) => { const T = LEAGUE.teams[from]; return typeof what === 'number' ? { pick: T.picks[what]?.id, from, to } : { player: T.players.find(p => p.name.includes(what))?.id, from, to }; }).filter(m => m.pick || m.player); }
  plain.whyYes ||= window.whyYes; window.whyYes = set.reasons ? () => Object.fromEntries(TR.teams.map(c => [c, ['They get the best shooter in the deal and he is only 24 years old', 'Nickeil Alexander-Walker is signed through 2030 and Kentavious Caldwell-Pope is not', 'It takes $24.5M off next year\'s payroll and gets them under the second apron'].map(text => ({ text }))])) : plain.whyYes;
  if (kind === 'versus') { const { ids } = readVersus(args.arg); for (const id of ids) if (!PLAYER.career[id]?.seasons) await loadCareer(id); }
  const small = c => { if (story) c = storyCard(c); const d = document.createElement('canvas'); d.width = 330; d.height = story ? 587 : 440; const q = d.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(c, 0, 0, 330, d.height); return d.toDataURL('image/jpeg', .85); };
  try {
    const spec = await GRAPHICS[kind](args); let c, list, problems;
    if (spec.canvas) { // trades draw themselves, so watch the blank page they start from
      const P = HTMLCanvasElement.prototype, get = P.getContext; P.getContext = function (...a) { const x = get.apply(this, a); if (this.width === 1500 && !list) list = watchCard(Object.assign(x, x.scale(1500 / 1080, 2000 / 1440))), x.scale(1080 / 1500, 1440 / 2000); return x; };
      try { c = await spec.canvas(); } finally { P.getContext = get; } problems = checkCard(list(), true).filter(p => p.type !== 'cut' || !/logo/.test(p.says)); /* Jay's own trade posts crop the big logos at the bottom */ return { name: spec.name, problems: [...problems, ...checkStory(list(), storyPlace())], held: false, pic: small(c) };
    }
    CHECK.on = false; c = await newCard(spec.paint); problems = CHECK.last; CHECK.on = true; let held = false; if (problems.length) try { await newCard(spec.paint); } catch (e) { held = e.message; }
    return { name: spec.name, problems: [...problems, ...checkStory(c.seen)], held, pic: small(c) };
  } catch (e) { CHECK.on = true; return { problems: [], error: e.friendly ? e.message : String(e.stack || e).slice(0, 300) }; }
}

const browser = await playwright.chromium.launch(), started = Date.now(), done = [];
try {
  const page = await (await browser.newContext({ viewport: { width: 900, height: 900 }, timezoneId: 'America/Toronto' })).newPage();
  const open = async () => { await page.goto(`http://localhost:${port}/#scores`); await page.waitForFunction(() => LEAGUE && SAV.currentData.length && TOOL.injuries && state.standings && state.games, null, { timeout: 25000 }); };
  await open(); let list = await page.evaluate(cases); if (only.length) list = list.filter(c => only.includes(c.kind));
  const from = Math.floor(list.length * (part - 1) / PARTS), mine = list.slice(from, Math.floor(list.length * part / PARTS)).map((c, i) => ({ ...c, n: from + i + 1 }));
  for (const c of mine) {
    if (Date.now() - started > 50000) { console.log(`Ran out of time, ${mine.length - done.length} left in part ${part}.`); break; }
    const r = await Promise.race([page.evaluate(make, { ...c, story }), new Promise(ok => setTimeout(() => ok({ problems: [], error: 'took too long' }), 15000))]); done.push({ ...c, ...r, name: c.name, file: r.name });
    if (r.problems.length || r.error) console.log(`${c.n} ${c.kind}, ${c.name}${r.name ? ` (${r.name})` : ''}${r.held ? ' HELD' : ''}\n${r.error ? '   not made: ' + r.error : r.problems.map(p => `   [${p.type}] ${p.says}`).join('\n')}`);
  }
  const sheet = await browser.newPage({ viewport: { width: 1200, height: 400 } });
  await sheet.setContent(`<body style="margin:0;background:#222;color:#fff;font:11px sans-serif;display:grid;grid-template-columns:repeat(10,1fr);gap:4px">${done.filter(c => c.pic).map(c => `<div style="outline:2px solid ${c.problems.length ? '#f33' : 'transparent'}"><img src="${c.pic}" style="width:100%;display:block">${c.n} ${c.kind} ${c.problems.map(p => p.type).join(' ')}</div>`).join('')}`);
  await sheet.screenshot({ path: join(out, `sheet-${part}.jpg`), type: 'jpeg', quality: 70, fullPage: true });
  mkdirSync(join(out, 'pics'), { recursive: true }); done.forEach(c => { if (c.pic) writeFileSync(join(out, 'pics', `${c.n}-${c.kind}.jpg`), Buffer.from(c.pic.split(',')[1], 'base64')); delete c.pic; });
  writeFileSync(join(out, `part-${part}.json`), JSON.stringify(done));
  console.log(`Part ${part}: ${done.length} of ${mine.length} graphics in ${Math.round((Date.now() - started) / 1000)}s`);
} finally { await browser.close(); }
