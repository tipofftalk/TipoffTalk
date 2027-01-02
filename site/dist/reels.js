/* Short videos, 1080 x 1920. Each gets everything ready first, then hands back { draw, seconds, name }.
     const v = await nightReel({ id: gameId, who: playerId });   one player's game, his good numbers one at a time
     const v = await compareReel(a, b);                          two players, one stat at a time, then the count
     const v = await leadReel({ id: gameId });                   how a finished game was won
     const v = await lineReel(player, { cells, ... });           one game from any year
     const v = await countReel(rows, { title, sub, note });      a countdown from eight to one
     makeVideo(v.draw, v.seconds, 1080, 1920)                    draw(context, t) with t from 0 to 1. Any 9:16 size works.
   The first frame is already full, so it can be the cover. Everything stays between STORY.TOP and STORY.BOTTOM. See stories.js. */
const REEL = { FLOOR: 1548, HIT: .17 }; // the source line, and how many seconds a number takes to land
const landed = (t, at, long) => { const n = Math.max(0, Math.min(1, (t - at) / long)); return 1 - (1 - n) ** 3; };

function reelLayer(paint) { const c = document.createElement('canvas'); c.width = STORY.W; c.height = STORY.H; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; paint(cardKit(x), x); return c; }
/* The team color for the whole height. ground() is made for a post, so it's stretched to fit. */
const reelGround = (k, ...a) => { k.x.save(); k.x.scale(1, STORY.H / CARD.H); k.ground(...a); k.x.restore(); };
/* Something that arrives a bit too big and settles. n: 0 not here yet, 1 in place */
function land(x, n, left, y, from, paint) { if (n <= 0) return; const s = from + (1 - from) * n; x.save(); x.globalAlpha = Math.min(1, n * 1.6); x.translate(left, y); x.scale(s, s); x.translate(-left, -y); paint(); x.restore(); }
const reelReady = () => Promise.all([...['900 60px "Tipoff Display"', '30px "Tipoff Label"'].map(f => document.fonts.load(f))]);
const reelMark = (x, mark) => { if (mark) x.drawImage(mark, 48, 262, 140 * mark.width / mark.height, 140); };
const reelFrame = paint => (x, t) => { x.save(); x.setTransform(x.canvas.width / STORY.W, 0, 0, x.canvas.height / STORY.H, 0, 0); x.imageSmoothingQuality = 'high'; paint(cardKit(x), x, Math.max(0, Math.min(1, t))); x.restore(); };

/* The numbers worth stopping for: the same good ones the graphic uses, minus his minutes and a quiet 2 rebounds. Five at most. */
function reelNumbers(p) {
  const [points, ...rest] = nightTop(p), good = [...rest.filter(c => Number(c[0]) >= 4), ...nightCells(p).filter(c => c[1] !== 'minutes')];
  return [points, ...good].slice(0, 5);
}
async function nightReel({ id, who, head }) {
  const data = await cardGame(id), { comp, s, now, box } = gameParts(id, data), men = needRows(box.flatMap(t => t.rows).filter(p => !p.dnp).sort((a, b) => b.pts - a.pts), 'No box score yet. It shows up after tipoff.'), p = men.find(x => x.id === who) || men[0];
  if (now !== 'post') throw miss('That game is still going. Make the video after the final.');
  const me = s.find(x => x.code === p.team), them = s.find(x => x.code !== p.team); head ??= HEADS.night(p, me, them)[0];
  return lineReel(p, { head, cells: reelNumbers(p), score: `${me.won ? 'W' : 'L'} ${me.score}-${them.score} ${signedPlace(me, them)}`, note: `${cardDay(comp.date)}. Box score: ESPN  ·  @tipofftalk` });
}
/* One man, one game, any year. cells: [[number, label]]. */
async function lineReel(p, { head, cells, score, note }) {
  const [face, badge, mark] = await Promise.all([facePhoto(p), p.oldTeam ? null : markOf(p.team), loadPhoto(brandLogo()), reelReady()]), [base, trim] = cardColors(p.team), { MID, ROOM } = CARD;
  const beat = .85, seconds = Math.min(7, Math.max(5, cells.length * beat + 2)), end = cells.length * beat, nameAt = 1050, slot = 1322, shelf = 1478;
  let top = 0; const words = reelLayer(k => { top = k.name(p.name, MID, nameAt, { shadow: base }); }), spot = faceSpot(face, { name: top, height: 900, center: MID, roof: 275 });
  const ground = reelLayer(k => { reelGround(k, p.team); }), man = reelLayer(k => k.put(face, spot));
  const draw = reelFrame((k, x, t) => {
    const at = t * seconds, zoom = 1.05 - .05 * landed(at, 0, seconds); x.drawImage(ground, 0, 0);
    if (face) { x.save(); x.translate(MID, top); x.scale(zoom, zoom); x.translate(-MID, -top); x.drawImage(man, 0, 0); x.restore(); k.logo(badge, 906, 334, 132); } else k.logo(badge, MID, (270 + top) / 2, Math.min(460, top - 330));
    reelMark(x, mark); x.drawImage(words, 0, 0);
    // One number at a time in the big spot. When the next one lands, the last one is waiting on the shelf below.
    const on = at >= end ? -1 : Math.floor(at / beat);
    if (on >= 0) { const [v, l] = cells[on]; land(x, on ? landed(at, on * beat, REEL.HIT) : 1, MID, slot - 120, 1.45, () => { const size = k.fit(v, 700, 300); x.font = `900 ${size}px "Tipoff Display"`; const w = x.measureText(String(v)).width; x.font = '64px "Tipoff Label"'; const wide = x.measureText(l.toUpperCase()).width, left = MID - (w + 28 + wide) / 2; if (w + 28 + wide <= ROOM) { k.tall(v, left, slot, size); k.small(l, left + w + 28, slot, 64, { color: trim }); } else { k.tall(v, MID, slot - 62, Math.min(size, 230), { align: 'center' }); k.small(l, MID, slot, 50, { align: 'center', color: trim }); } }); }
    else land(x, landed(at, end, REEL.HIT), MID, slot - 120, 1.3, () => { if (head) { k.tall(head, MID, slot - 78, 200, { align: 'center', max: ROOM, color: trim }); k.small(score, MID, slot, 54, { align: 'center', max: ROOM }); } else k.tall(score, MID, slot - 20, 200, { align: 'center', max: ROOM, color: trim }); });
    const col = ROOM / cells.length, size = k.fit(cells.map(c => c[0]), col - 24, 112), text = k.fit(cells.map(c => c[1]), col - 14, 34, true);
    cells.forEach(([v, l], i) => land(x, landed(at, (i + 1) * beat, .22), CARD.L + col * (i + .5), shelf - 60, .6, () => { const c = CARD.L + col * (i + .5); k.tall(v, c, shelf - text * SMALL_CAP - 16, size, { align: 'center' }); k.small(l, c, shelf, text, { align: 'center', color: trim }); }));
    k.small(note, MID, REEL.FLOOR, 31, { align: 'center', max: ROOM, color: SOFT });
  });
  return { draw, seconds, name: `${p.name}-${cells[0][0]}-${cells[0][1]}-video`, cells };
}
/* A countdown, last place first. rows: [{ p, name, value, label, small }], best first, eight at most. The opening frame is the title over number two's photo with no name on it, so it doesn't give away who wins. */
async function countReel(rows, { title, sub, note }) {
  const list = needRows(rows.slice(0, 8), 'Nothing to count down.'), { MID, ROOM, L } = CARD, mark = await loadPhoto(brandLogo()); await reelReady();
  const art = await Promise.all(list.map(async r => { const [face, badge] = await Promise.all([facePhoto(r.p), r.mark ? markOf(r.mark) : null]); return { face, badge }; }));
  const open = .9, beat = list.length > 6 ? .82 : .95, last = 2.2, seconds = open + (list.length - 1) * beat + last;
  const page = list.map((r, i) => { const { badge, face } = art[i], base = cardColors(r.p.team)[0]; return reelLayer(k => {
    reelGround(k, r.p.team); let top = 0; reelLayer(q => { top = q.name(r.name, MID, 1120, {}); });
    if (face) k.put(face, faceSpot(face, { name: top, height: 900, center: MID, roof: 300 })); else if (badge) k.logo(badge, MID, 640, 460); else if (r.p.nick) k.tall(r.p.nick, MID, 760, 300, { align: 'center', max: ROOM, color: cardColors(r.p.team)[1] });
    k.name(r.name, MID, 1120, { shadow: base }); k.small(r.small, MID, REEL.FLOOR - 70, 44, { align: 'center', max: ROOM }); k.small(note, MID, REEL.FLOOR, 31, { align: 'center', max: ROOM, color: SOFT });
  }); });
  const cover = reelLayer(k => { const has = art.map((a, n) => n).filter(n => art[n].face), i = has[1] ?? has[0] ?? 0, a = art[Math.max(0, i)], code = list[Math.max(0, i)].p.team; reelGround(k, code); if (a.face) k.put(a.face, faceSpot(a.face, { name: 1010, height: 900, center: MID, roof: 300 })); const lines = k.fit(title, ROOM, 300) < 150 ? twoLines(title) : [title], s = k.fit(lines, ROOM, 300); lines.forEach((l, n) => k.tall(l, MID, 1400 - (lines.length - 1 - n) * s * .94, s, { align: 'center', shadow: cardColors(code)[0] })); k.small(sub, MID, 1472, 52, { align: 'center', max: ROOM }); k.small(note, MID, REEL.FLOOR, 31, { align: 'center', max: ROOM, color: SOFT }); });
  const draw = reelFrame((k, x, t) => {
    const at = t * seconds; if (at < open) { x.drawImage(cover, 0, 0); reelMark(x, mark); return; }
    const step = Math.min(list.length - 1, Math.floor((at - open) / beat)), i = list.length - 1 - step, r = list[i], start = open + step * beat, trim = cardColors(r.p.team)[1];
    x.drawImage(page[i], 0, 0); reelMark(x, mark);
    land(x, landed(at, start, REEL.HIT), 890, 350, 1.5, () => k.tall(i + 1, 984, 420, 230, { align: 'right', shadow: 'rgba(0,0,0,.6)' }));
    land(x, landed(at, start, REEL.HIT), MID, 1290, 1.3, () => { const size = k.fit(r.value, 760, 300); x.font = `900 ${size}px "Tipoff Display"`; const w = x.measureText(String(r.value).toUpperCase()).width; x.font = '60px "Tipoff Label"'; const wide = r.label ? x.measureText(r.label.toUpperCase()).width + 26 : 0, left = MID - (w + wide) / 2; k.tall(r.value, left, 1400, size); if (r.label) k.small(r.label, left + w + 26, 1400, 60, { color: trim }); });
  });
  return { draw, seconds, name: `${title}-${sub}-video`.replace(/[^\w]+/g, '-').toLowerCase() };
}

/* rows: the same rows the Compare graphic uses. A stat either man hasn't got, or hasn't shot enough for, is left out. tail: ' at 23' when that's the question */
async function compareReel(a, b, rows = compareRows(a, b), note = `Per game${a.all ? ', whole careers' : ''}. Stats: ESPN${a.wiki || b.wiki ? ' and Wikipedia (CC BY-SA)' : ''}  ·  @tipofftalk`, tail = '') {
  const men = [a, b], list = needRows(rows.filter(r => !r.note && r[5] !== null && r[6] !== null).slice(0, 5), "There aren't enough numbers for these two."), names = shortNames(a, b), wins = [0, 1].map(i => list.filter(r => r[3 + i]).length);
  const [mark, ...art] = await Promise.all([loadPhoto(brandLogo()), ...men.map(p => Promise.all([facePhoto(p), p.oldTeam ? null : markOf(p.team)])), reelReady()]), { MID, ROOM } = CARD, open = 1.15, beat = .8, seconds = Math.min(7, open + list.length * beat + 1.6), end = open + list.length * beat;
  const back = reelLayer(k => {
    const lines = men.map(p => nameLines(p.name)), size = k.fit(lines.flat(), HALF, 122), step = size * (TALL_CAP + .12);
    const spots = faceSpots(men.map((m, i) => art[i][0]), [LEFT, RIGHT].map(center => ({ name: 872 - step * (Math.max(...lines.map(l => l.length)) - 1) - size * TALL_CAP, height: 500, center, roof: 275 })));
    men.forEach((p, i) => {
      const left = i * 544, mid = i ? RIGHT : LEFT, base = cardColors(p.team)[0], [face, badge] = art[i];
      k.clip(left, 0, 536, STORY.H, () => { reelGround(k, p.team, left, 536, 560, .3); if (face) k.put(face, spots[i]); else if (badge) k.logo(badge, mid, 560, 260); else { const n = p.nick || p.name; k.tall(n, mid, 600, k.fit(n, HALF, 230), { align: 'center', color: cardColors(p.team)[1] }); } });
      lines[i].forEach((l, j) => k.tall(l, mid, 872 - step * (lines[i].length - 1 - j), size, { align: 'center', shadow: base }));
      if (face) k.logo(badge, i ? 626 : 454, 334, 124);
    });
    k.fill('#050505', 536, 0, 8, STORY.H); reelMark(k.x, mark);
  });
  const top = 912, h = Math.min(98, 490 / list.length), sum = wins[0] === wins[1] ? 'All even' : `${names[wins[0] > wins[1] ? 0 : 1]} ${Math.max(...wins)}, ${names[wins[0] > wins[1] ? 1 : 0]} ${Math.min(...wins)}`;
  const draw = reelFrame((k, x, t) => {
    const at = t * seconds, tint = (up, down) => (up ? '#35e06f' : down ? '#ff6b78' : '#fff'); x.drawImage(back, 0, 0);
    // The question fills the bottom until the first stat lands on it
    if (at < open) { k.fill('#050505', 0, 900, STORY.W, 612); const s = k.fit(names, ROOM, 236); k.tall(names[0], MID, 1130, s, { align: 'center' }); k.small('or', MID, 1212, 64, { align: 'center', color: SOFT }); k.tall(names[1] + tail + '?', MID, 1240 + s * TALL_CAP + 16, k.fit(names[1] + tail + '?', ROOM, s), { align: 'center' }); }
    else {
      k.fill('rgba(0,0,0,.66)', 0, 900, STORY.W, STORY.H - 900); k.fill('#050505', 0, 1412, STORY.W, 158); const num = k.fit(list.flatMap(r => [r[1], r[2]]), 270, h * .98), text = k.fit(list.map(r => r[0]), 300, 42, true);
      list.forEach(([label, l, r, lw, rw], i) => { const mid = top + h * (i + .5), y = mid + num * TALL_CAP / 2; land(x, landed(at, open + i * beat, REEL.HIT), MID, mid, 1.5, () => {
        k.tall(l, 236, y, num, { align: 'center', color: tint(lw, rw) }); k.tall(r, 844, y, num, { align: 'center', color: tint(rw, lw) }); if (lw || rw) k.arrow(lw ? 236 : 844, mid, String(lw ? l : r), num, lw ? -1 : 1); k.small(label, MID, mid + text * SMALL_CAP / 2, text, { align: 'center', max: 300 }); }); });
      land(x, landed(at, end, REEL.HIT), MID, 1470, 1.4, () => k.tall(sum, MID, 1496, 96, { align: 'center', max: ROOM }));
    }
    k.fill('#050505', 0, 1512, STORY.W, 58); k.small(note, MID, REEL.FLOOR, 31, { align: 'center', max: ROOM, color: SOFT });
  });
  return { draw, seconds, name: `${a.name}-vs-${b.name}-video`, wins };
}

/* The score after every change in the lead: [[seconds, home, away]]. flowPoints works out the clock and adds one step each time the margin moves, so the scores line up with it. */
function leadTape(data, f = flowPoints(data)) {
  const tape = [[0, 0, 0]]; let was = 0, at = 0;
  for (const p of data.plays || []) if (Number.isFinite(p.homeScore) && Number.isFinite(p.awayScore) && p.period?.number && /\d/.test(p.clock?.displayValue || '') && p.homeScore - p.awayScore !== was) { was = p.homeScore - p.awayScore; at += 2; tape.push([f.points[at][0], p.homeScore, p.awayScore]); }
  return tape;
}
/* How the game was won. The winner's lead is drawn going up and his hole going down, so a comeback climbs. lines: the headline it ends on, one or two lines */
async function leadReel({ id, lines }) {
  const data = await cardGame(id), { comp, s, now, g } = gameParts(id, data), f = flowPoints(data); if (now !== 'post') throw miss('That game is still going. Make the video after the final.'); if (!f) throw miss("ESPN doesn't have the play-by-play for this one.");
  const w = s.find(x => x.won), l = s.find(x => !x.won), sign = w.home ? 1 : -1, tape = leadTape(data, f), [, h1, a1] = tape.at(-1), [ws, ls] = w.home ? [h1, a1] : [a1, h1];
  if (ws - ls !== w.score - l.score) throw miss("ESPN's play-by-play for this one doesn't match the final score, so we can't draw it.");
  const words = lines || HEADS.lead(s, f)[0], inks = chartInks(s[0].code, s[1].code, 90), [up, down] = w.home ? [inks[1], inks[0]] : inks, mine = tape.map(([t, h, a]) => [t, w.home ? h : a, w.home ? a : h]), low = mine.reduce((m, r) => (r[1] - r[2] < m[1] - m[2] ? r : m)), hole = low[2] - low[1], most = Math.max(...mine.map(r => r[1] - r[2]));
  const [mark, wl, ll] = await Promise.all([loadPhoto(brandLogo()), markOf(w.code), markOf(l.code), reelReady()]), { L, MID, ROOM } = CARD, W = STORY.W;
  // Down to the bottom of the hole, a breath, then the climb. With no hole worth stopping for, it runs straight through.
  const open = .3, run = 4.9, rest = hole >= 10 ? .7 : 0, dig = hole >= 10 ? Math.max(1.2, Math.min(3.2, run * low[0] / f.last)) : 0, end = open + run + rest, seconds = end + 2, name = teamShort(w.code);
  const clockAt = at => (at <= open ? 0 : at >= end ? f.last : !dig ? (at - open) / run * f.last : at < open + dig ? (at - open) / dig * low[0] : at < open + dig + rest ? low[0] : low[0] + (at - open - dig - rest) / (run - dig) * (f.last - low[0]));
  const label = t => { const n = t < 2880 ? Math.floor(t / 720) : 4 + Math.floor((t - 2880) / 300), left = Math.ceil((n < 4 ? (n + 1) * 720 : 2880 + (n - 3) * 300) - t); return `${n < 4 ? 'Q' + (n + 1) : n === 4 ? 'OT' : `${n - 3}OT`} ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; };
  const top = 944, bottom = 1396, high = Math.max(most, 3), deep = Math.max(hole, 3), mid = top + (bottom - top) * high / (high + deep), X = t => t / f.end * W, Y = m => mid - m * (bottom - top) / (high + deep), points = f.points.map(([t, m]) => [t, m * sign]);
  const chart = reelLayer((k, x) => [[up, m => Math.max(m, 0)], [down, m => Math.min(m, 0)]].forEach(([ink, keep]) => { x.beginPath(); x.moveTo(0, mid); points.forEach(([t, m]) => x.lineTo(X(t), Y(keep(m)))); x.lineTo(X(f.last), mid); x.closePath(); x.fillStyle = ink; x.fill(); }));
  const back = reelLayer((k, x) => {
    x.fillStyle = '#000'; x.fillRect(0, 0, W, STORY.H); reelMark(x, mark); k.logo(wl, 300, 334, 136); k.logo(ll, 920, 334, 136);
    for (let q = 0; q < 4 || 2880 + (q - 4) * 300 < f.end - 1; q++) { const a = q < 4 ? q * 720 : 2880 + (q - 4) * 300, b = Math.min(f.end, q < 4 ? a + 720 : a + 300); if (q) k.fill('rgba(255,255,255,.3)', X(a) - 1, top, 2, bottom - top); k.small(q < 4 ? `Q${q + 1}` : q === 4 ? 'OT' : `${q - 3}OT`, X((a + b) / 2), 1492, 34, { align: 'center', color: SOFT }); }
    k.small(`${name} ahead`, L, 920, 38, { color: up }); k.small(`${teamShort(l.code)} ahead`, L, 1447, 38, { color: down });
    k.small(`${cardDay(comp.date)}. Play-by-play: ESPN  ·  @tipofftalk`, MID, REEL.FLOOR, 31, { align: 'center', max: ROOM, color: SOFT });
  });
  let size = 0, big = 0, num = 0; reelLayer(k => { size = k.fit(words, ROOM, 236); big = k.fit([`Down ${hole}`, `Up ${most}`, 'Tied'], ROOM, 330); num = k.fit([w.score, l.score], 150, 118); });
  const step = size * (TALL_CAP + .13), high1 = 652 - (step * (words.length - 1) + size * TALL_CAP) / 2 + size * TALL_CAP, starts = [teamShort(s[0].code), `at ${teamShort(s[1].code)}`], pit = open + dig;
  const draw = reelFrame((k, x, t) => {
    const at = t * seconds, clock = clockAt(at), over = at >= end, row = over ? [0, w.score, l.score] : mine.findLast(r => r[0] <= clock) || mine[0], lead = row[1] - row[2]; x.drawImage(back, 0, 0);
    k.tall(row[1], 455, 334 + num * TALL_CAP / 2, num, { align: 'center', color: over || lead >= 0 ? '#fff' : SOFT }); k.tall(row[2], 765, 334 + num * TALL_CAP / 2, num, { align: 'center', color: !over && lead <= 0 ? '#fff' : SOFT }); k.small(over ? cardLabel(g) : label(Math.min(clock, f.last - 1)), 610, 348, 38, { align: 'center', max: 140 });
    k.clip(0, top - 20, X(clock), bottom - top + 40, () => x.drawImage(chart, 0, 0)); k.fill('#fff', 0, mid - 2, W, 4);
    if (!over) { x.beginPath(); x.arc(Math.max(16, Math.min(X(clock), W - 16)), Y(lead), 15, 0, 7); x.fillStyle = '#fff'; x.fill(); }
    if (over) land(x, landed(at, end, REEL.HIT), MID, 652, 1.14, () => words.forEach((v, i) => k.tall(v, MID, high1 + step * i, size, { align: 'center', color: i === words.length - 1 ? up : '#fff' })));
    else if (at < .8) starts.forEach((v, i) => k.tall(v, MID, 620 + i * 210, k.fit(starts, ROOM, 220), { align: 'center' }));
    else { const hit = rest && at >= pit && at < pit + rest; k.small(name, MID, 500, 60, { align: 'center', color: up }); land(x, hit ? landed(at, pit, REEL.HIT) : 1, MID, 660, 1.12, () => k.tall(lead ? `${lead > 0 ? 'Up' : 'Down'} ${Math.abs(lead)}` : 'Tied', MID, 530 + big * TALL_CAP + 16, big, { align: 'center', color: lead > 0 ? up : '#fff' })); }
  });
  return { draw, seconds, name: `${w.code}-${l.code}-how-it-was-won-video`, words };
}
