/* The Desk: Jay's morning page. It reads last night's games and lays out finished graphics with a caption to start from.
   Everything on it is worked out from ESPN's numbers. Captions are drafts to rewrite, never posted by the site. */
const DESK = { day: '', posts: null, state: 'idle', open: null };

/* Private: it needs the owner's portal login. Until the portal is set up it opens only on test links, never on the real address. */
async function deskAllowed() {
  let me = null; try { me = await fetchJSON('/api/portal'); } catch {}
  return me?.ready ? me.role === 'admin' : /(^|\.)vercel\.app$|^localhost$/.test(location.hostname);
}
const signedDiff = (now, before, pct) => `${savFmt(before, pct)} to ${savFmt(now, pct)}`;

/* The night to write about: today if every game is over, otherwise the last night that is. */
async function deskNight() {
  for (const back of [0, 1, 2, 3]) {
    const day = gameDay(new Date(Date.now() - back * 864e5)), all = back ? await scoreboard(day) : state.today || await scoreboard(day);
    const played = all.filter(g => !/postponed|canceled/i.test(gameLabel(g)));
    if (played.length && played.every(g => phase(g) === 'post')) return { day, games: played };
  }
  return null;
}
async function deskPosts() {
  const night = await deskNight(), out = []; if (!night) return { day: '', posts: out };
  const read = (await Promise.all(night.games.map(async g => { try { const data = await cardGame(g.id), p = gameParts(g.id, data); return { g, data, ...p, story: gameStory(data) }; } catch { return null; } }))).filter(Boolean);
  const score = s => { const w = s.find(x => x.won), l = s.find(x => !x.won); return { w, l, text: `${teamShort(w.code)} ${w.score}, ${teamShort(l.code)} ${l.score}` }; };

  // 1. The game with the best story a lead chart can show.
  const told = read.map(r => ({ ...r, tell: r.story && [r.story, ...r.story.others].find(x => x.chart) })).filter(r => r.tell).sort((a, b) => b.tell.strength - a.tell.strength);
  if (told[0]) { const r = told[0]; out.push({ why: 'Best game of the night', kind: 'flow', args: { id: r.g.id }, caption: `${r.tell.head.join(' ')}\n\n${r.tell.line}\n\n${score(r.s).text}. Best win of the night?` }); }

  // 2. The best line anyone had.
  const nights = read.flatMap(r => r.box.flatMap(t => t.rows.filter(p => !p.dnp).map(p => { const me = r.s.find(x => x.code === t.code); return { r, p, me, them: r.s.find(x => x !== me), tell: playerStory(p, { won: me.won }) }; }))).filter(x => x.tell).sort((a, b) => b.tell.strength - a.tell.strength || Number(b.p.pts) - Number(a.p.pts));
  const line = p => `${p.pts} points, ${p.reb} rebounds, ${p.ast} assists`;
  if (nights[0]) { const x = nights[0]; out.push({ why: 'Best night by a player', kind: 'receipt', args: { id: x.r.g.id, who: x.p.id }, caption: `${x.p.name}: ${line(x.p)} in a ${x.me.won ? 'win over' : 'loss to'} the ${teamShort(x.them.code)}.\n\nWhere does this rank for you this season?` }); }

  // 3. Someone whose last five games really are better than the rest of his season.
  const shown = new Set([nights[0]?.p.name, told[0]?.box.find(t => t.code === told[0].s.find(x => x.won)?.code)?.rows.filter(p => !p.dnp).sort((x, y) => y.pts - x.pts)[0]?.name].filter(Boolean)), seen = new Set([nights[0]?.p.id]), men = nights.map(x => SAV.currentData.find(p => p.id === String(x.p.id))).filter(p => p && p.gp >= 12 && p.mpg >= 20 && !shown.has(p.name) && !seen.has(p.id) && seen.add(p.id)).slice(0, 14), hot = [];
  await Promise.all(men.map(async p => { try { const rows = await fetchLog(p.id, SEASON, p.team); for (const key of ['ts', 'pts', 'three']) { const r = trendRead(rows, key, 5); if (r.word === 'Trending up' && (key === 'ts' || key === 'three' ? r.now >= (key === 'ts' ? 60 : 38) : r.now >= 18)) hot.push({ p, key, r, size: r.d / TRENDS[key][3] }); } } catch {} }));
  const up = hot.sort((a, b) => b.size - a.size)[0];
  if (up) out.push({ why: 'Trending up', kind: 'trend', args: { id: up.p.id, y: SEASON, key: up.key, n: 5 }, caption: `${up.p.name}, ${TRENDS[up.key][1]}: ${signedDiff(up.r.now, up.r.before, TRENDS[up.key][2])} over his last 5.\n\nReal, or a hot week?` });

  // 4. Tonight's best game, if there is one still to play.
  const next = (state.today || []).filter(g => phase(g) === 'pre'), wins = g => sides(g).reduce((n, s) => n + (Number(String(s.record || '').split('-')[0]) || 0), 0), big = next.sort((a, b) => wins(b) - wins(a))[0];
  if (big) { const [a, h] = sides(big), out2 = [a, h].flatMap(s => hurtOn(s.code).filter(r => r.kind === 'out' && (statsOf(r.name)?.ppg || 0) >= 15).map(r => r.name)); out.push({ why: 'Tonight', kind: 'game', args: { id: big.id }, caption: `${teamShort(a.code)} at ${teamShort(h.code)}, ${cardLabel(big)}.\n\n${out2.length ? `Out: ${out2.join(', ')}.\n\n` : ''}Who you got?` }); }

  // Someone who should pass a name or a round number tonight.
  if (!ALL_TIME.players && !ALL_TIME.failed) await loadAllTime();
  const due = boardChases().find(c => c.games === 1 && !['out'].includes(hurtOf(c.p.name)?.kind) && next.some(g => sides(g).some(s => s.code === c.p.team)));
  if (due) out.push({ why: 'Could happen tonight', kind: 'board', args: { view: 'chases' }, caption: `${due.p.name} needs ${due.need} ${due.need === 1 ? due.word.replace(/s$/, '') : due.word} ${chaseLine(due)}.\n\nHe has ${due.total.toLocaleString('en-US')}.` });

  // A team that has had the other one's number for a while, and sees them again tonight.
  try {
    await Promise.all([...new Set(next.map(g => sides(g)[0].code))].map(loadRival)); const runs = next.map(g => { const [x, y] = sides(g).map(s => s.code), r = RIVAL.files[x] && rivalry(x, y).run; return r && { a: x, b: y, n: r.n, top: r.won ? x : y, low: r.won ? y : x }; }).filter(r => r?.n >= 6).sort((a, b) => b.n - a.n)[0];
    if (runs) out.push({ why: 'Tonight, again', kind: 'rivals', args: { a: runs.a, b: runs.b, pick: 1 }, caption: `The ${teamNick(runs.top)} have beaten the ${teamNick(runs.low)} ${runs.n} straight times. They play again tonight.\n\nDoes it end?` });
  } catch {}

  // Something from the past, for the days last night was quiet.
  try { await loadVault(); const r = dayNights(gameDay().slice(5))[0]; if (r) { const k = mainStat(r); out.push({ why: 'On this day', kind: 'night', args: { id: r.id, who: r.who, day: true }, caption: `On this day in ${r.date.slice(0, 4)}, ${r.name} had ${r[k]} ${VAULT_STATS[k][1]} ${nightFoe(r)}.\n\nWhere were you for this one?` }); } } catch {}

  // 5. A second game story, when last night had two good ones.
  if (told[1]?.tell.strength >= 60) { const r = told[1]; out.push({ why: 'Another one from last night', kind: 'flow', args: { id: r.g.id }, caption: `${r.tell.head.join(' ')}\n\n${r.tell.line}` }); }
  return { day: night.day, posts: out };
}
async function loadDesk() {
  if (DESK.state !== 'idle') return; DESK.state = 'loading';
  try {
    if (!await deskAllowed()) DESK.state = 'locked';
    else {
      if (!SAV.currentData.length || !state.today) { DESK.state = 'idle'; if (Date.now() - PAGE_START < 40000) setTimeout(() => { if (state.page === 'desk') loadDesk(); }, 700); else DESK.state = 'down'; if (DESK.state !== 'down') return; }
      else { Object.assign(DESK, await deskPosts(), { state: 'ready' }); }
    }
  } catch { DESK.state = 'down'; }
  if (state.page === 'desk') render();
  if (DESK.state === 'ready') for (const p of DESK.posts) { // one at a time, so a phone keeps up
    try { const spec = await GRAPHICS[p.kind](p.args); p.url = URL.createObjectURL(await drawOne(spec)); } catch { p.failed = true; }
    const at = $(`[data-desk="${DESK.posts.indexOf(p)}"] .desk-pic`); if (at) at.innerHTML = deskPicture(p);
  }
}
const deskPicture = p => (p.url ? `<img src="${p.url}" alt="${esc(p.why)} graphic" width="1500" height="2000">` : `<p class="wait">${p.failed ? "This one didn't draw. Leave it out today." : 'Drawing it'}</p>`);
function deskPage() {
  if (DESK.state === 'idle') queueMicrotask(loadDesk);
  const top = text => pageTop('The Desk', `<p class="say">${text}</p>`);
  if (DESK.state === 'locked') return top('This page is only for TipoffTalk.') + '<section class="block"><p class="line"><a class="btn" href="/partners/">Log in</a></p></section>';
  if (DESK.state === 'down') return top("ESPN isn't answering, so there's nothing to lay out yet. Try again in a minute.");
  if (DESK.state !== 'ready') return top('Reading last night\'s games. This takes a few seconds.');
  if (!DESK.posts.length) return top('No finished games in the last few days, so nothing to post from.');
  return `${top(`${DESK.posts.length} posts from ${esc(dayName(DESK.day))}. Captions are drafts. Put them in your voice.`)}${DESK.posts.map((p, i) => `<section class="block desk-post" data-desk="${i}"><h2 class="mid">${esc(p.why)}</h2><div class="desk-pic">${deskPicture(p)}</div><div class="desk-words"><textarea aria-label="Caption" rows="7">${esc(p.words ?? p.caption)}</textarea><p class="line"><button class="btn dark" data-desk-copy="${i}">Copy caption</button><button class="make" data-desk-open="${i}">Save the graphic</button></p></div></section>`).join('')}<section class="block"><p class="note">Nothing here is posted for you. Scores and stats from ESPN.</p></section>`;
}
document.addEventListener('input', e => { const at = e.target.closest('[data-desk]'); if (at && e.target.tagName === 'TEXTAREA') DESK.posts[at.dataset.desk].words = e.target.value; });
document.addEventListener('click', async e => {
  const b = e.target.closest('button'), d = b?.dataset; if (!b) return;
  if (d.deskOpen) { const p = DESK.posts[d.deskOpen]; openGraphic(p.kind, p.args); }
  else if (d.deskCopy) { const box = b.closest('[data-desk]').querySelector('textarea'); try { await navigator.clipboard.writeText(box.value); b.textContent = 'Copied'; } catch { box.select(); b.textContent = 'Hold to copy'; } setTimeout(() => { b.textContent = 'Copy caption'; }, 1800); }
});
