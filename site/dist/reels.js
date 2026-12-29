/* Two short videos, 1080 x 1920. Each gets everything ready first, then hands back { draw, seconds, name }.
     const v = await nightReel({ id: gameId, who: playerId });   one player's game, his good numbers one at a time
     const v = await compareReel(a, b);                          two players, one stat at a time, then the count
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
async function nightReel({ id, who }) {
  const data = await cardGame(id), { comp, s, now, box } = gameParts(id, data), men = needRows(box.flatMap(t => t.rows).filter(p => !p.dnp).sort((a, b) => b.pts - a.pts), 'No box score yet. It shows up after tipoff.'), p = men.find(x => x.id === who) || men[0];
  if (now !== 'post') throw miss('That game is still going. Make the video after the final.');
  const me = s.find(x => x.code === p.team), them = s.find(x => x.code !== p.team), score = `${me.won ? 'W' : 'L'} ${me.score}-${them.score} ${signedPlace(me, them)}`, head = HEADS.night(p, me, them)[0], cells = reelNumbers(p), note = `${cardDay(comp.date)}. Box score: ESPN  ·  @tipofftalk`;
  const [face, badge, mark] = await Promise.all([facePhoto(p), markOf(p.team), loadPhoto(brandLogo()), reelReady()]), [base, trim] = cardColors(p.team), { MID, ROOM } = CARD;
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
  return { draw, seconds, name: `${p.name}-${p.pts}-points-video`, cells };
}

/* rows: the same rows the Compare graphic uses. A stat either man hasn't got, or hasn't shot enough for, is left out. */
async function compareReel(a, b, rows = compareRows(a, b), note = `Per game${a.all ? ', whole careers' : ''}. Stats: ESPN${a.wiki || b.wiki ? ' and Wikipedia (CC BY-SA)' : ''}  ·  @tipofftalk`) {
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
    if (at < open) { k.fill('#050505', 0, 900, STORY.W, 612); const s = k.fit(names, ROOM, 236); k.tall(names[0], MID, 1130, s, { align: 'center' }); k.small('or', MID, 1212, 64, { align: 'center', color: SOFT }); k.tall(names[1] + '?', MID, 1240 + s * TALL_CAP + 16, k.fit(names[1] + '?', ROOM, s), { align: 'center' }); }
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
