/* Last night's biggest, who's missing tonight, the quiz pictures, and the one place the site asks for a follow.
   The night's list comes from /api/night, which reads every box score, because ESPN's scoreboard only names one scorer per team. */
const NIGHT = { days: {}, busy: {} };
const nightDay = () => dayBefore(gameDay());
async function loadNight(day) {
  const old = NIGHT.days[day]; if (NIGHT.busy[day] || (old && (old.over || Date.now() - old.at < 12e4))) return NIGHT.busy[day];
  return (NIGHT.busy[day] = fetchJSON(`/api/night?day=${day}`, d => d.day === day && Array.isArray(d.top) && d.top.every(p => p.id && p.name && teamData(p.team) && Number.isFinite(p.pts)))
    .then(d => { NIGHT.days[day] = { ...d, at: Date.now() }; }, () => { NIGHT.days[day] = { top: [], down: true, at: Date.now() }; }).finally(() => { delete NIGHT.busy[day]; if (state.page === 'scores') render(); }));
}
const nightWhere = p => `${p.home ? 'vs' : 'at'} ${teamShort(p.foe)}`;
const nightTitle = day => (day === nightDay() ? "Last night's biggest" : day === gameDay() ? 'Biggest so far' : 'Biggest that night');
/* A current player from his box score row, so he gets the right photo. */
const nightMan = p => SAV.currentData.find(x => x.id === p.id) || { id: p.id, name: p.name, team: p.team };
function nightBlock(day) {
  const n = NIGHT.days[day]; if (!n) { loadNight(day); return ''; }
  const top = n.top.slice(0, 5); if (top.length < 5) return '';
  return `<section class="block"><h2 class="mid">${esc(nightTitle(day))}</h2></section><ol class="rem-men night-five">${top.map(p => `<li class="rem-man big night" style="${teamStyle(p.team)}"><span class="rem-pic">${cutout({ ...nightMan(p), team: p.team }, { tile: true, w: 260 })}</span><div><b>${esc(p.name)}</b><small>${esc(nightWhere(p))}<br>${p.reb} reb, ${p.ast} ast</small></div><strong>${p.pts}</strong><a href="#game/${esc(p.game)}" aria-label="${esc(`${p.name}, ${p.pts} points. Open the game`)}"></a></li>`).join('')}</ol><section class="block tight"><p class="line">${makeButton('lastnight', { day }, 'Make this a graphic')}</p></section>`;
}

/* Tonight's games and the players worth 10 a night who are out of them. Only "out": day-to-day players might still play. */
function missingTonight() {
  const games = (state.today || []).filter(g => phase(g) !== 'post' && !/postponed|canceled/i.test(gameLabel(g)));
  return games.map(g => ({ g, sides: sides(g).map(s => ({ ...s, out: hurtOn(s.code).filter(r => r.kind === 'out').map(r => ({ ...r, p: statsOf(r.name) })).filter(r => (r.p?.ppg || 0) >= 10) })) })).filter(x => x.sides.some(s => s.out.length))
    .sort((a, b) => Math.max(...b.sides.flatMap(s => s.out.map(r => r.p.ppg))) - Math.max(...a.sides.flatMap(s => s.out.map(r => r.p.ppg))));
}
function missingBlock() {
  const list = missingTonight(); if (!list.length) return '';
  return `<section class="block"><h2 class="mid">Missing tonight</h2></section><ol class="missing">${list.map(({ g, sides: two }) => `<li><a class="miss-head" href="#game/${esc(g.id)}">${two.map(s => esc(teamShort(s.code))).join(' at ')}<small>${esc(gameLabel(g))}</small></a><div>${two.map(s => `<ul style="${teamStyle(s.code)}">${s.out.slice(0, 3).map(r => `<li>${cutout(r, { tile: true, w: 260 })}<b>${esc(lastName(r.name))}</b><strong>${r.p.ppg.toFixed(1)}</strong></li>`).join('') || '<li class="full">Nobody big</li>'}</ul>`).join('')}</div></li>`).join('')}</ol><section class="block tight"><p class="line">${makeButton('missing')}</p></section>`;
}

/* The only place the site asks for anything. */
const followUs = (words = 'This is the site. The posts are on Instagram.') => `<section class="block follow-us">${headline('Follow @tipofftalk', { lines: 2, max: 150 })}<p class="say">${esc(words)}</p><p class="line"><a class="make" href="https://www.instagram.com/tipofftalk/" target="_blank" rel="noopener noreferrer">Follow on Instagram</a></p></section>`;

/* Two players, one question. Before the answer there's an empty strip at the bottom for Instagram's poll sticker. */
const duelCard = ({ title, men, answer, note }) => Object.assign(async k => {
  const { MID, W, H } = CARD, w = 536, art = await Promise.all(men.map(async p => [await facePhoto(p), await markOf(p.team)])), base = answer ? 770 : 900;
  const spots = faceSpots(art.map(a => a[0]), [LEFT, RIGHT].map(center => ({ name: base, height: 620, center }))), names = men.map(p => nameLines(p.name)), size = k.fit(names.flat(), HALF, 112), step = size * (TALL_CAP + .12);
  men.forEach((p, i) => {
    const left = i * 544, mid = i ? RIGHT : LEFT, dim = answer && p.value < men[1 - i].value;
    k.clip(left, 0, w, H, () => { k.ground(p.team, left, w, 420, .26); if (art[i][0]) k.put(art[i][0], spots[i]); else k.logo(art[i][1], mid, base - 290, 380); });
    names[i].forEach((l, j) => k.tall(l, mid, base + 20 + size * TALL_CAP + step * j, size, { align: 'center' }));
    if (answer) k.tall(String(p.value), mid, 1215, 300, { align: 'center', color: dim ? 'rgba(255,255,255,.55)' : '#fff' });
  });
  k.fill('#050505', 536, 0, 8, H); k.fill('#050505', 0, 0, W, 232); k.tall(title, 620, 186, 170, { align: 'center', max: 730 });
  k.fill('#050505', 0, FOOT, W, H - FOOT); k.note(note);
}, { wide: true });
/* A fan's own score, for a Story. */
const quizCard = ({ score, rows, note }) => async k => {
  const { L, R, MID, ROOM } = CARD; k.fill('#d0112b', 0, 0, CARD.W, CARD.H);
  k.tall('Did you watch?', R, 290, 128, { align: 'right', max: 740 }); k.tall(score, MID, 690, 400, { align: 'center', max: ROOM });
  const top = 770, h = (CARD.BOTTOM - top) / rows.length; rows.forEach((r, i) => { const y = top + h * (i + .5); k.tall(r.ok ? 'Yes' : 'No', L, y + 60 * TALL_CAP / 2, 60, { color: r.ok ? '#fff' : 'rgba(255,255,255,.62)' }); k.small(r.words, L + 150, y + 42 * SMALL_CAP / 2, 42, { max: ROOM - 150 }); });
  k.note(note);
};
/* The night's two biggest scorers, the same pair the quiz ends on. */
const biggestDuel = () => { const q = fiveToday()?.qs.at(-1); return q?.k === 'points' ? q : null; };

if (typeof GRAPHICS !== 'undefined') {
  GRAPHICS.lastnight = async a => {
    const day = a.day || nightDay(); await loadNight(day); const n = NIGHT.days[day]; if (!n || n.down) throw miss("ESPN's box scores aren't answering. Try again in a minute.");
    const top = needRows(n.top.slice(0, 5), 'Nothing is final yet.'), plain = day === nightDay() ? "Last night's biggest" : 'Biggest of the night', h = pickHead(a, [`${lastName(top[0].name)} had ${top[0].pts}`], plain);
    return { name: `biggest-${day}`, heads: h, roll: [['lastnight', { ...a, day }], ...top.map(p => ['receipt', { id: p.game, who: p.id }])], paint: listCard({ title: h.head, sub: dayName(day, { weekday: 'long', month: 'long', day: 'numeric' }), rows: top.map(p => ({ code: p.team, name: p.name, p: nightMan(p), value: String(p.pts), small: `${nightWhere(p)}, ${p.reb} reb, ${p.ast} ast` })), note: `Points. ${ESPN_LINE}` }) };
  };
  GRAPHICS.missing = async a => {
    const men = needRows(missingTonight().flatMap(x => x.sides.flatMap(s => s.out.map(r => ({ ...r, foe: x.sides.find(o => o.code !== s.code).code })))).sort((x, y) => y.p.ppg - x.p.ppg).slice(0, 7), 'No big names are out tonight.'), h = pickHead(a, [], 'Missing tonight');
    return { name: `missing-${gameDay()}`, heads: h, paint: listCard({ title: h.head, sub: dayName(gameDay(), { weekday: 'long', month: 'long', day: 'numeric' }), rows: men.map(r => ({ code: r.code, name: r.name, p: r.p, value: r.p.ppg.toFixed(1), small: [r.part, `no game vs ${teamShort(r.foe)}`].filter(Boolean)[0] })), note: `Points a game. Injuries: ESPN  ·  @tipofftalk` }) };
  };
  GRAPHICS.whoscored = async a => {
    if (!a.men) { await fiveLoad(); const q = biggestDuel(); if (!q) throw miss("Last night's box scores aren't in yet."); a = { ...a, men: [q.a, q.b].map(({ id, name, team, v }) => ({ id, name, team, value: v })) }; }
    const men = a.men.map(m => ({ ...nightMan(m), team: m.team, value: m.value }));
    return { name: a.answer ? 'who-scored-more-answer' : 'who-scored-more', roll: [['whoscored', { ...a, answer: false }], ['whoscored', { ...a, answer: true }]], options: [['answer', a.answer === true || a.answer === 'yes' ? 'yes' : '', [['', 'Question'], ['yes', 'Answer']]]], paint: duelCard({ title: 'Who scored more?', men, answer: !!a.answer, note: a.answer ? `Last night. ${ESPN_LINE}` : 'Last night  ·  @tipofftalk' }) };
  };
  GRAPHICS.fivescore = async () => {
    const f = fiveToday(); if (!f || f.a.length < 5) throw miss('Finish the five questions first.');
    const n = fiveScore(f); return { name: `did-you-watch-${n}-of-5`, paint: quizCard({ score: `${n} of 5`, rows: f.qs.map((q, i) => { const [hi, lo] = q.a.v > q.b.v ? [q.a, q.b] : [q.b, q.a], one = p => `${q.k === 'won' ? p.name : lastName(p.name)} ${q.k === 'season' ? p.v.toFixed(1) : p.v}`; return { ok: fiveRight(q, f.a[i]), words: `${one(hi)}, ${one(lo)}` }; }), note: 'Your turn: tipofftalk.com  ·  @tipofftalk' }) };
  };
}
