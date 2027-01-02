/* How the graphics are drawn: 1080 x 1440 designs saved at 1500 x 2000.
   One layout for all of them. Words stay between L and R and above BOTTOM, Instagram's safe area. Only the source line sits lower.
   Nothing is smaller than MIN, because these get read on a phone. Numbers in the same row are always the same size. */
const CARD = { W: 1080, H: 1440, L: 96, R: 984, MID: 540, ROOM: 888, BOTTOM: 1244, NOTE: 1338, MIN: 26 };
const LEFT = 304, RIGHT = 776, HALF = 416; // middle of each side of a split design, and how wide its words can be inside L and R
const FOOT = 1272; // split designs get a plain strip behind the source line
const SOFT = 'rgba(255,255,255,.8)', TALL_CAP = .79, SMALL_CAP = .87; // height of a capital letter for each point of size

/* A photo gets 8 seconds. After that the graphic is made without it. */
const loadPhoto = src => new Promise(done => { if (!src) return done(null); setTimeout(() => done(null), 8000); const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => done(i); i.onerror = () => done(null); i.src = src; });
const firstPhoto = async list => { for (const src of list) { const i = await loadPhoto(src); if (i) return i; } return null; };
/* Large photo first, ESPN's if that one is missing. */
async function facePhoto(p) {
  if (p.look) return loadPhoto(p.photo); // dressed for one season: that jersey or nothing
  if (p.all) return (p.nba && await loadPhoto(bigPhoto(p.nba))) || loadPhoto(p.head);
  return firstPhoto(facePics(p));
}
/* The Rockets' logo is the same red as their background, so on their own colour it's drawn in white. */
async function markOf(code) {
  const i = await loadPhoto(logo(code)); if (!i || code !== 'HOU') return i;
  const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); return c;
}
/* Graphics get seen everywhere, so times and dates are always Eastern, and say so. */
const cardDay = d => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'America/New_York' });
const cardTime = d => new Date(d).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' }) + ' ET';
const cardLabel = g => { const l = gameLabel(g); return phase(g) === 'pre' && l === tipTime(g.date) ? cardTime(g.date) : l.replace('Live · ', ''); };
/* Splits a long line in two at the space or slash nearest the middle. */
function twoLines(text) { const at = [...text.matchAll(/[ /]/g)].map(m => m.index + 1); if (!at.length) return [text]; const cut = at.reduce((a, b) => (Math.abs(b - text.length / 2) < Math.abs(a - text.length / 2) ? b : a)); return [text.slice(0, cut).trim(), text.slice(cut).trim()]; }
const shade = (hex, keep) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * keep).toString(16).padStart(2, '0')).join('');
const SIDE_COLORS = { '?a': ['#d0112b', '#ffffff', '#ffffff'], '?b': ['#3a3f47', '#ffffff', '#ffffff'] }; // two players with their names off
const cardColors = code => TEAM_COLORS[code] || SIDE_COLORS[code] || ['#1c1c1c', '#ffffff', '#ffffff'];
/* "Shai Gilgeous-Alexander" is ["Shai", "Gilgeous-Alexander"] */
const nameLines = name => { const at = name.indexOf(' '); return at < 0 ? [name] : [name.slice(0, at), name.slice(at + 1)]; };

const gutter = cells => (cells.length < 3 ? 80 : 26); // space between numbers in a row
function cardKit(x) {
  const { W, H, L, R, MID, ROOM, MIN } = CARD;
  const setTall = s => { x.font = `900 ${s}px "Tipoff Display"`; }, setSmall = s => { x.font = `${s}px "Tipoff Label"`; };
  const k = {
    x,
    /* The biggest size, up to `size`, that fits every one of these words in `max`. */
    fit(words, max, size, small) { const set = small ? setSmall : setTall; for (; size > 14; size -= 1) { set(size); if ([].concat(words).every(w => x.measureText(String(w).toUpperCase()).width <= max)) break; } return size; },
    /* Stretched headline type. Shrinks to fit `max`. Returns { width, size, top }. */
    tall(text, left, y, size, { max = 3000, color = '#fff', align = 'left', shadow } = {}) {
      text = String(text).toUpperCase(); size = k.fit(text, max, size); setTall(size); const width = x.measureText(text).width;
      x.save(); if (shadow) { x.shadowColor = shadow; x.shadowBlur = 40; } x.fillStyle = color; x.textAlign = align; x.translate(left, y); x.scale(1, 1.14); x.fillText(text, 0, 0); x.restore();
      return { width, size, top: y - size * TALL_CAP };
    },
    small(text, left, y, size = 34, { color = '#fff', align = 'left', max = 3000 } = {}) {
      text = String(text).toUpperCase(); size = k.fit(text, max, Math.max(size, MIN), true); setSmall(size); const width = x.measureText(text).width;
      x.save(); x.fillStyle = color; x.textAlign = align; x.fillText(text, left, y); x.restore(); return { width, size, top: y - size * SMALL_CAP };
    },
    /* Breaks a sentence into lines that fit `max` at this size. */
    lines(text, max, size) { setSmall(size); const out = ['']; for (const w of String(text).toUpperCase().split(' ')) { const t = (out.at(-1) + ' ' + w).trim(); if (x.measureText(t).width <= max || !out.at(-1)) out[out.length - 1] = t; else out.push(w); } return out; },
    clip(left, top, w, h, fn) { x.save(); x.beginPath(); x.rect(left, top, w, h); x.clip(); fn(); x.restore(); },
    fill(color, left, top, w, h) { x.fillStyle = color; x.fillRect(left, top, w, h); },
    /* A team logo: always whole, full strength, and never under anything else. */
    logo(i, center, middle, size) { if (i) x.drawImage(i, center - size / 2, middle - size / 2, size, size); },
    /* The team's logo beside ours, top left. */
    badge(i) { k.logo(i, 306, 112, 132); },
    /* The photo and the small badge. With no photo, the logo takes the photo's place instead of leaving a hole. */
    face(face, badge, words, [logoX, logoY, logoSize]) { if (face) { k.put(face, faceSpot(face, words)); k.badge(badge); } else k.logo(badge, logoX, logoY, logoSize); },
    /* A photo where faceSpot or faceSpots (crops.js) says it goes. */
    put(i, spot) { if (i) k.photo(i, spot.center, spot.bottom, spot.height, spot); },
    /* A cutout that melts into whatever is behind it. `from` and `to` are how far down the photo the fade runs, 0 to 1. */
    photo(i, center, bottom, h, { from = .62, to = .97 } = {}) {
      if (!i) return;
      const w = h * i.width / i.height, c = document.createElement('canvas'), s = 1500 / W; c.width = Math.ceil(w * s); c.height = Math.ceil(h * s); c.face = facePlace(i); // card-check.js wants to know where his face is
      const p = c.getContext('2d'); p.imageSmoothingQuality = 'high'; p.drawImage(i, 0, 0, c.width, c.height);
      if (from < 1) { const g = p.createLinearGradient(0, c.height * from, 0, c.height * to); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, '#000'); p.globalCompositeOperation = 'destination-out'; p.fillStyle = g; p.fillRect(0, 0, c.width, c.height); }
      x.drawImage(c, center - w / 2, bottom - h, w, h);
    },
    /* Team colour that gets deeper toward the bottom. */
    /* A team's logo, faded, for the trade designs only. */
    behind(i, center, middle, size, alpha) { if (!i) return; const a = logoArt(i), s = size / Math.max(a.w, a.h); x.save(); x.globalAlpha = alpha; x.drawImage(i, center - (a.x + a.w / 2) * s, middle - (a.y + a.h / 2) * s, i.width * s, i.height * s); x.restore(); },
    ground(code, left = 0, w = W, from = 560, keep = .3) { const base = cardColors(code)[0], g = x.createLinearGradient(0, from, 0, H); g.addColorStop(0, base); g.addColorStop(1, shade(base, keep)); x.fillStyle = g; x.fillRect(left, 0, w, H);
      const mid = left + w / 2, light = x.createRadialGradient(mid, 380, 40, mid, 380, w * .72); light.addColorStop(0, 'rgba(255,255,255,.16)'); light.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = light; x.fillRect(left, 0, w, H); },
    /* A row of numbers in equal columns, all one size. cells: [[value, label, second label]]. `y` is the bottom of the row. Returns its top. */
    row(cells, y, size, { trim = '#fff', left = L, right = R, label = 34 } = {}) {
      const col = (right - left) / cells.length, sub = cells.some(c => c[2]), fits = k.fit(cells.map(c => c[0]), col - gutter(cells), size), text = k.fit(cells.map(c => c[1]), col - 14, label, true), under = Math.max(30, Math.min(34, text));
      const at = y - (sub ? under * SMALL_CAP + 15 : 0), base = at - text * SMALL_CAP - 18;
      cells.forEach(([v, l, s], i) => { const c = left + col * (i + .5); k.tall(v, c, base, fits, { align: 'center' }); k.small(l, c, at, text, { align: 'center', color: trim }); if (s) k.small(s, c, y, under, { align: 'center', color: SOFT, max: col - 10 }); });
      return base - fits * TALL_CAP;
    },
    /* A player's name on one line, or two when one would be too small. `y` is the bottom. Returns the top. */
    name(name, at, y, { max = ROOM, size = 190, least = 124, align = 'center', shadow } = {}) {
      const one = k.fit(name, max, size), lines = one >= least || !name.includes(' ') ? [name] : nameLines(name), s = k.fit(lines, max, lines.length > 1 ? Math.min(size, 150) : size), step = s * TALL_CAP + s * .13;
      lines.forEach((l, i) => k.tall(l, at, y - step * (lines.length - 1 - i), s, { align, shadow })); return y - step * (lines.length - 1) - s * TALL_CAP;
    },
    /* Title at the top right, across from the logo. */
    header(title, sub) {
      const one = k.fit(title, 740, 158), lines = one >= 112 ? [title] : twoLines(title), s = one >= 112 ? one : k.fit(lines, 740, 118), step = s * TALL_CAP + 16;
      lines.forEach((l, i) => k.tall(l, R, 290 - step * (lines.length - 1 - i), s, { align: 'right' })); k.small(sub, R, lines.length > 1 ? 290 - step - s * TALL_CAP - 22 : 122, 34, { align: 'right', max: 740, color: SOFT });
    },
    /* A small pointer on the outside of the higher number, so green and red isn't the only sign. */
    arrow(mid, y, text, size, side) { x.font = `900 ${size}px "Tipoff Display"`; const at = mid + side * (x.measureText(text).width / 2 + 34); x.fillStyle = '#35e06f'; x.beginPath(); x.moveTo(at - 14, y + 11); x.lineTo(at + 14, y + 11); x.lineTo(at, y - 13); x.fill(); },
    note(text) { k.small(text, MID, CARD.NOTE, 31, { align: 'center', max: ROOM, color: SOFT }); },
  };
  return k;
}
async function newCard(paint) {
  if (!paint.watched) return checkedCard(paint); // card-check.js looks it over first
  await Promise.all(['900 60px "Tipoff Display"', '30px "Tipoff Label"', 'italic 900 60px "Tipoff Stamp"', '600 28px "Tipoff Text"'].map(f => document.fonts.load(f)));
  const canvas = document.createElement('canvas'); canvas.width = 1500; canvas.height = 2000;
  const x = canvas.getContext('2d'); x.scale(1500 / CARD.W, 2000 / CARD.H); x.imageSmoothingQuality = 'high'; x.fillStyle = '#000'; x.fillRect(0, 0, CARD.W, CARD.H);
  await paint(cardKit(x));
  const mark = await loadPhoto(brandLogo());
  if (mark) { x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 12; x.drawImage(mark, 48, 40, 140 * mark.width / mark.height, 140); x.shadowBlur = 0; }
  return canvas;
}

/* One player: name, a line about it, then one or two rows of numbers. The first row is the big one. */
const playerCard = (p, { word, title, sub, rows, note }) => async k => {
  const { MID, ROOM } = CARD, { BOTTOM } = CARD, [base, trim] = cardColors(p.team), [face, badge] = await Promise.all([facePhoto(p), p.oldTeam ? null : markOf(p.team)]);
  k.ground(p.team);
  let y = BOTTOM; const spots = [];
  // Work out the heights first, so the photo can sit right behind the name.
  const heights = rows.map((r, i) => { const size = i === 0 ? (rows.length > 1 ? 172 : 230) : 112, sub = r.some(c => c[2]); return k.fit(r.map(c => c[0]), ROOM / r.length - gutter(r), size) * TALL_CAP + 18 + 34 * SMALL_CAP + (sub ? 34 * SMALL_CAP + 15 : 0); });
  // The photo sits so his chin lands just above the name, and it's gone by the bottom of the name.
  const text = word || p.name, one = k.fit(text, ROOM, 190) >= 124 || !text.includes(' '), high = one ? k.fit(text, ROOM, 190) * TALL_CAP : k.fit(nameLines(text), ROOM, 150) * (TALL_CAP * 2 + .13);
  const nameTop = BOTTOM - heights.reduce((n, h) => n + h + 44, 0) - (sub ? 50 : 0) - k.fit(title, ROOM, 80) * TALL_CAP - 26 - high, spot = faceSpot(face, { name: nameTop, height: 760, center: MID, roof: 30, clear: badge ? 386 : 0 });
  if (face) { spot.to = Math.min(.97, (nameTop + high - spot.top) / spot.height); spot.from = Math.min(spot.from, spot.to - .14); }
  const room = nameTop - 60, big = Math.min(460, room - 50); if (face) { k.put(face, spot); k.badge(badge); } else k.logo(badge, MID, 50 + room / 2, big);
  for (let i = rows.length - 1; i >= 0; i--) { spots.unshift(y); y = k.row(rows[i], y, i === 0 ? (rows.length > 1 ? 172 : 230) : 112, { trim }) - 44; }
  if (sub) { k.small(sub, MID, y, 34, { align: 'center', max: ROOM, color: SOFT }); y -= 50; }
  const line = k.tall(title, MID, y, 80, { align: 'center', max: ROOM, color: trim, shadow: base });
  // No photo and no logo, like an old ABA team: the name fills the space.
  if (!face && !badge) { const words = nameLines(text), s = k.fit(words, ROOM, Math.min(330, (line.top - 26 - 230) / words.length / .92)); words.forEach((w, i) => k.tall(w, MID, line.top - 26 - s * .92 * (words.length - 1 - i), s, { align: 'center' })); }
  else k.name(text, MID, line.top - 26, { shadow: base });
  k.note(note);
};

/* The trend chart */
const trendCard = (p, { head, line, read, season, key, n, note }) => async k => {
  const { L, R, BOTTOM, MIN } = CARD, [base, trim] = cardColors(p.team), [face, badge] = await Promise.all([facePhoto(p), markOf(p.team)]), [, words, pct] = TRENDS[key], f = v => savFmt(v, pct), x = k.x;
  k.ground(p.team); k.face(face, badge, { name: 498, height: 620, center: 800, clear: 626 }, [814, 400, 340]);
  const [one, two] = twoLines(head || read.word || `Last ${n}`), size = k.fit([one, two || ''], 520, 184), step = size * (TALL_CAP + .11);
  const nameSize = k.fit(p.name, 520, 62), y2 = 640, y1 = y2 - step, at = y1 - size * TALL_CAP - 26;
  k.tall(p.name, L, at, nameSize, { shadow: base }); k.tall(one, L, y1, size, { shadow: base }); k.tall(two || '', L, y2, size, { color: trim, shadow: base });
  // Now against before, same size, so the gap is easy to see
  const cells = [[f(read.now), `${words}, last ${n}`, '#fff'], ...(read.before === null ? [] : [[f(read.before), `${read.games} games before`, SOFT]])], big = k.fit(cells.map(c => c[0]), 410, 158), base1 = 814;
  cells.forEach(([v, l, c], i) => { const left = i ? 560 : L; k.tall(v, left, base1, big, { color: c }); k.small(l, left, base1 + 48, 34, { color: c, max: 420 }); });
  const left = L + 62, right = R - 16, T = 962, B = BOTTOM - 46, s = trendScale([...line.map(r => r.value), season]), px = i => left + i / (line.length - 1) * (right - left), py = v => T + (s.max - v) / (s.max - s.min) * (B - T);
  k.small(`${words}, ${n}-game average`, L, 922, 30, { color: trim, max: 600 });
  s.ticks.forEach(t => { k.fill('rgba(255,255,255,.18)', left, py(t) - 1, right - left, 2); k.small(Number.isInteger(t) ? t : t.toFixed(1), left - 16, py(t) + 11, MIN, { align: 'right', color: SOFT }); });
  x.lineJoin = x.lineCap = 'round'; x.setLineDash([12, 10]); x.strokeStyle = SOFT; x.lineWidth = 3; x.beginPath(); x.moveTo(left, py(season)); x.lineTo(right, py(season)); x.stroke(); x.setLineDash([]);
  x.beginPath(); line.forEach((r, i) => x[i ? 'lineTo' : 'moveTo'](px(i), py(r.value))); x.strokeStyle = '#fff'; x.lineWidth = 8; x.stroke();
  x.beginPath(); x.arc(px(line.length - 1), py(line.at(-1).value), 16, 0, 7); x.fillStyle = trim; x.fill(); x.lineWidth = 6; x.strokeStyle = shade(base, .3); x.stroke();
  // The season line is named above the chart, so the label can never sit on the trend
  const tag = k.small(`Season ${f(season)}`, R, 922, 30, { align: 'right', color: SOFT }); x.setLineDash([12, 10]); x.strokeStyle = SOFT; x.lineWidth = 3; x.beginPath(); x.moveTo(R - tag.width - 78, 911); x.lineTo(R - tag.width - 14, 911); x.stroke(); x.setLineDash([]);
  k.small(shortDate(line[0].to + 'T12:00:00'), left, BOTTOM, MIN, { color: SOFT }); k.small(shortDate(line.at(-1).to + 'T12:00:00'), R, BOTTOM, MIN, { align: 'right', color: SOFT });
  k.note(note);
};

/* Percentile bars. bars: [{ name, pct, value }] */
const barsCard = (p, { title, cells, bars, note }) => async k => {
  const { L, R, BOTTOM, MIN } = CARD, [base, trim] = cardColors(p.team), [face, badge] = await Promise.all([facePhoto(p), p.oldTeam ? null : markOf(p.team)]), x = k.x;
  k.ground(p.team); k.face(face, badge, { name: 540, height: 640, center: 790, clear: 606 }, [820, 360, 340]);
  const lines = nameLines(p.name), size = k.fit(lines, 540, 150), step = size * (TALL_CAP + .12); lines.forEach((l, i) => k.tall(l, L, 560 - step * (lines.length - 1 - i), size, { shadow: base }));
  k.small(title, L, 620, 36, { color: trim, max: CARD.ROOM });
  const top = 720, h = (BOTTOM + 14 - top) / bars.length, text = Math.min(50, h * .45), num = Math.min(118, h * .86), left = 396, width = 370;
  k.small('Better than', R, top - 14, 30, { align: 'right', color: SOFT });
  bars.forEach((b, i) => {
    const y = top + h * i, mid = y + h / 2, bar = h * .5, up = mid + text * SMALL_CAP / 2;
    k.small(b.name, L, up, text, { max: left - L - 18 }); k.fill('rgba(255,255,255,.16)', left, mid - bar / 2, width, bar); k.fill(trim, left, mid - bar / 2, width * b.pct / 100, bar);
    k.tall(b.pct + '%', R, mid + num * TALL_CAP / 2, num, { align: 'right' });
  });
  k.note(note);
};

/* Seasons side by side. cols: [{ label, value, peak }] */
const seasonsCard = (p, { big, words, title, cols, digits = 1, note }) => async k => {
  const { L, R, BOTTOM, MIN } = CARD, [base, trim] = cardColors(p.team), [face, badge] = await Promise.all([facePhoto(p), p.oldTeam ? null : markOf(p.team)]);
  k.ground(p.team); k.face(face, badge, { name: 498, height: 620, center: 800, clear: 626 }, [814, 400, 340]);
  const bare = !face && !badge, wide = bare && k.fit(p.name, CARD.ROOM, 330) >= 190, lines = wide ? [p.name] : nameLines(p.name), size = bare ? k.fit(lines, CARD.ROOM, wide ? 330 : 210) : k.fit(lines, 510, 170), step = size * (TALL_CAP + .12); lines.forEach((l, i) => k.tall(l, L, 596 - step * (lines.length - 1 - i), size, { shadow: base }));
  k.tall(title, L, 678, 70, { color: trim, max: 560, shadow: base });
  const n = k.tall(big, L, 846, 180, { max: 440 }); words.forEach((w, i) => k.small(w, L + n.width + 24, 846 - (words.length - 1 - i) * 42, 36));
  const top = 940, bottom = BOTTOM - 44, gap = cols.length > 14 ? 5 : 10, w = Math.min(cols.length < 4 ? 430 : 200, (R - L + gap) / cols.length - gap), max = Math.max(...cols.map(c => c.value)) || 1, x = k.x;
  const every = cols.length > 12 ? 2 : 1, all = k.fit(cols.map(c => c.value.toFixed(digits)), w + gap - 12, 44) >= 30, shown = i => all || cols[i].peak || i === 0 || i === cols.length - 1;
  cols.forEach((c, i) => {
    const left = L + i * (w + gap), h = Math.max(4, c.value / max * (bottom - top)), mid = left + w / 2;
    k.fill(c.peak ? trim : 'rgba(255,255,255,.38)', left, bottom - h, w, h);
    if (shown(i)) k.tall(c.value.toFixed(digits), Math.min(Math.max(mid, L + 34), R - 34), bottom - h - 12, all ? (w > 90 ? 64 : 44) : 46, { align: 'center', color: '#fff', max: all ? w + gap - 12 : 200 });
    if ((cols.length - 1 - i) % every === 0) k.small(c.label, mid, BOTTOM, MIN, { align: 'center', color: c.peak ? '#fff' : SOFT });
  });
  k.note(note);
};

/* A shot chart. shots: [{ x, y, made }], feet, hoop at (25, 0) */
/* One man's leap: his photo, the giant number, then the next few. rows: [[name, value]] */
const leapCard = (p, { title, sub, big, words, rows, note }) => async k => {
  const { L, R, BOTTOM } = CARD, [base, trim] = cardColors(p.team), [face, badge] = await Promise.all([facePhoto(p), markOf(p.team)]);
  k.ground(p.team); k.face(face, badge, { name: 620, height: 760, center: 776, clear: 560 }, [800, 400, 380]);
  const lines = twoLines(title), s = k.fit(lines, 470, 150), step = s * (TALL_CAP + .12); lines.forEach((l, i) => k.tall(l, L, 440 - step * (lines.length - 1 - i), s, { shadow: base })); k.small(sub, L, 492, 34, { color: trim, max: 470 });
  k.tall(p.name, L, 700, 128, { max: CARD.ROOM, shadow: base }); const n = k.tall(big, L - 6, 968, 300, { max: 620, color: trim, shadow: base }); words.forEach((w, i) => k.small(w, L + n.width + 26, 968 - (words.length - 1 - i) * 46, 40, { max: R - L - n.width - 26 }));
  const top = 1000, h = (BOTTOM + 4 - top) / Math.max(rows.length, 1); k.fill('rgba(0,0,0,.34)', 0, top, CARD.W, CARD.H - top);
  rows.forEach(([name, value], i) => { const mid = top + h * (i + .5); k.small(name, L, mid + 44 * SMALL_CAP / 2, 44, { max: 640 }); k.tall(value, R, mid + 64 * TALL_CAP / 2, 64, { align: 'right' }); });
  k.note(note);
};
/* Two teams and one sentence, as big as it goes. rows: three at most, [label, left, right]. */
const factCard = (a, b, { head, sub, rows, note }) => Object.assign(async k => {
  const { MID, W, H, BOTTOM } = CARD, art = await Promise.all([a, b].map(markOf));
  [a, b].forEach((c, i) => k.clip(i * 544, 0, 536, 500, () => { k.ground(c, i * 544, 536, 0, .5); k.logo(art[i], i ? RIGHT - 20 : LEFT + 20, 292, 330); }));
  k.fill('#050505', 536, 0, 8, 500); k.fill('#050505', 0, 500, W, H - 500);
  const words = head.toUpperCase().split(' '); let best = [head], size = 0;
  for (const n of [1, 2, 3]) { const cuts = n === 1 ? [[words.length]] : n === 2 ? words.slice(1).map((_, i) => [i + 1, words.length]) : words.slice(1).flatMap((_, i) => words.slice(i + 2).map((_, j) => [i + 1, i + 2 + j, words.length])); for (const c of cuts) { const l = c.map((e, i) => words.slice(i ? c[i - 1] : 0, e).join(' ')), s = k.fit(l, CARD.ROOM, Math.min(330, (rows.length ? 400 : 620) / l.length / .93)); if (s > size) { size = s; best = l; } } }
  const step = size * .93, tall = step * (best.length - 1) + size * TALL_CAP, room = rows.length ? 400 : 620, y = 552 + (room - tall) / 2 + size * TALL_CAP; best.forEach((l, i) => k.tall(l, MID, y + step * i, size, { align: 'center', max: CARD.ROOM }));
  if (sub) k.small(sub, MID, 1006, 34, { align: 'center', color: SOFT, max: CARD.ROOM });
  const top = 1022, h = (BOTTOM + 14 - top) / Math.max(rows.length, 1); rows.forEach(([label, l, r], i) => { const mid = top + h * (i + .5), up = mid + 66 * TALL_CAP / 2; k.tall(l, 250, up, 66, { align: 'center', color: +l < +r ? 'rgba(255,255,255,.55)' : '#fff' }); k.tall(r, 830, up, 66, { align: 'center', color: +r < +l ? 'rgba(255,255,255,.55)' : '#fff' }); k.small(label, MID, mid + 36 * SMALL_CAP / 2, 36, { align: 'center', max: 380 }); });
  k.note(note);
}, { wide: true });

const shotsCard = ({ team, name, sub, shots, cells, note }) => async k => {
  const { L, R, W, BOTTOM } = CARD, [, trim] = cardColors(team), badge = await markOf(team), x = k.x;
  k.ground(team, 0, W, 300, .25); k.badge(badge);
  k.tall(name, L, 318, 150, { max: CARD.ROOM }); k.small(sub, L, 372, 38, { color: trim, max: CARD.ROOM });
  const s = (R - L) / 50, top = 412, deep = 36, X = v => L + v * s, Y = v => top + (v + 5.2) * s, far = deep - 6.4;
  k.clip(L - 3, top - 3, R - L + 6, deep * s + 6, () => {
    k.fill('rgba(0,0,0,.34)', L, top, R - L, deep * s); x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 4; x.strokeRect(L, top, R - L, 60 * s);
    x.strokeRect(X(17), top, 16 * s, 19 * s); x.beginPath(); x.arc(X(25), top + 19 * s, 6 * s, 0, 7); x.stroke(); x.beginPath(); x.moveTo(X(22), top + 4 * s); x.lineTo(X(28), top + 4 * s); x.stroke();
    x.beginPath(); x.arc(X(25), top + 5.2 * s, .75 * s, 0, 7); x.stroke(); x.beginPath(); x.moveTo(X(3), top); x.lineTo(X(3), top + 14 * s); x.arc(X(25), top + 5.2 * s, 23.75 * s, Math.PI - Math.asin(8.8 / 23.75), Math.asin(8.8 / 23.75), true); x.lineTo(X(47), top); x.stroke();
    const seen = {}, r = shots.length > 160 ? 7 : shots.length > 80 ? 9 : 12;
    [...shots].sort((a, b) => a.made - b.made).forEach(o => {
      const key = o.x + ',' + o.y, n = (seen[key] = (seen[key] || 0) + 1) - 1, cx = Math.max(L + r, Math.min(R - r, X(o.x) + (n % 3) * r)), cy = Y(Math.max(-3.5, Math.min(o.y, far))) + Math.floor(n / 3) * r;
      x.beginPath(); if (o.made) { x.arc(cx, cy, r, 0, 7); x.fillStyle = trim; x.fill(); x.lineWidth = 2.5; x.strokeStyle = 'rgba(0,0,0,.65)'; x.stroke(); } else { const q = r * .72; x.moveTo(cx - q, cy - q); x.lineTo(cx + q, cy + q); x.moveTo(cx + q, cy - q); x.lineTo(cx - q, cy + q); x.lineWidth = r * .42; x.strokeStyle = 'rgba(255,255,255,.62)'; x.stroke(); }
    });
  });
  k.row(cells, BOTTOM, 118, { trim }); k.note(note);
};

/* Two players, or two teams, side by side. rows: [[label, left, right, leftWins, rightWins]] */
/* Just his outline, for a graphic that doesn't say who he is. */
function outline(i) { if (!i) return null; const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#050505'; x.fillRect(0, 0, c.width, c.height); facesSeen.set(c, { src: '', face: facePlace(i) }); return c; }
const versusCard = (a, b, title, rows, note) => async k => {
  const { MID, BOTTOM, MIN } = CARD, art = await Promise.all([a, b].map(p => Promise.all([p.crest ? null : p.blind ? facePhoto({ ...p, team: p.realTeam }).then(outline) : facePhoto(p), p.oldTeam || p.blind ? null : markOf(p.team)])));
  const names = [a, b].map(p => (p.crest ? [p.name] : nameLines(p.name))), size = k.fit(names.flat(), HALF, 112), step = size * (TALL_CAP + .12), W = 536, bottom = [a, b].some(p => p.sub) ? 640 : 690;
  const over = bottom - step * (Math.max(...names.map(n => n.length)) - 1) - size * TALL_CAP, spots = faceSpots(art.map(a => a[0]), [LEFT, RIGHT].map(center => ({ name: Math.min(540, over), height: 468, center })));
  [a, b].forEach((p, i) => {
    const left = i * 544, mid = i ? RIGHT : LEFT, base = cardColors(p.team)[0];
    k.clip(left, 0, W, 1440, () => { k.ground(p.team, left, W, 420, .22); if (p.crest) k.logo(art[i][1], mid, 330, 400); else if (art[i][0]) k.put(art[i][0], spots[i]); else { const big = p.blind ? '?' : p.nick || (p.look?.year ? seasonName(p.look.year) : ''); k.tall(big, mid, 400, k.fit(big, HALF, 230), { align: 'center', color: cardColors(p.team)[1] }); } });
    names[i].forEach((l, j) => k.tall(l, mid, bottom - step * (names[i].length - 1 - j), size, { align: 'center', shadow: base }));
    if (p.sub) k.small(p.sub, mid, 692, 32, { align: 'center', color: SOFT, max: HALF });
  });
  k.fill('#050505', 536, 0, 8, 1440); [a, b].forEach((p, i) => { if (!p.crest) k.logo(art[i][1], i ? 626 : 454, 112, 124); });
  k.fill('#050505', 0, 722, 1080, 78); k.small(title, MID, 777, 42, { align: 'center', max: 960 });
  k.fill('rgba(0,0,0,.58)', 0, 800, 1080, 640); k.fill('#050505', 0, FOOT, 1080, 1440 - FOOT); // green and red need a dark background on every team colour
  const top = 816, h = Math.min(92, (BOTTOM + 8 - top) / rows.length), num = k.fit(rows.flatMap(r => [r[1], r[2]]), 250, h * .92), text = Math.max(MIN, k.fit(rows.map(r => r[0]), 300, Math.min(36, h * .62), true)), tint = (up, down) => (up ? '#35e06f' : down ? '#ff6b78' : '#fff');
  rows.forEach(([label, l, r, lw, rw], i) => {
    const mid = top + h * (i + .5), y = mid + num * TALL_CAP / 2; k.x.font = `${text}px "Tipoff Label"`; const w = k.x.measureText(String(label).toUpperCase()).width + 36;
    k.tall(l, 252, y, num, { align: 'center', color: tint(lw, rw) }); k.tall(r, 828, y, num, { align: 'center', color: tint(rw, lw) }); if (lw || rw) k.arrow(lw ? 252 : 828, mid, String(lw ? l : r), num, lw ? -1 : 1); k.fill('#0a0a0a', MID - Math.min(w, 340) / 2, mid - text * .72, Math.min(w, 340), text * 1.44); k.small(label, MID, mid + text * SMALL_CAP / 2, text, { align: 'center', max: 320 });
  });
  k.note(note);
};

/* Why one team would do the trade. star: the best player they get. lines: up to three true reasons, best first. */
const whyCard = ({ team, star, reasons, note }) => async k => {
  const { L, ROOM } = CARD, [base, trim] = cardColors(team), [face, badge] = await Promise.all([star && facePhoto(star), markOf(team)]);
  k.ground(team, 0, CARD.W, 520, .24); k.face(face, badge, { name: 528, height: 600, center: 760 }, [800, 300, 340]);
  const nick = teamNick(team); k.tall('Why the', L, 520, 108, { shadow: base }); k.tall(nick, L, 646, 150, { max: ROOM, color: trim, shadow: base }); k.tall('say yes', L, 754, 108, { shadow: base });
  const top = 830, room = CARD.BOTTOM - top, gap = 46; let size = [104, 82, 68][reasons.length - 1] || 60, all;
  for (; size > 40; size -= 2) { all = reasons.map(r => k.lines(r, ROOM - 44, size)); if (all.reduce((n, l) => n + l.length * size * 1.16, 0) + gap * (all.length - 1) <= room) break; }
  let y = top + Math.max(0, (room - all.reduce((n, l) => n + l.length * size * 1.16, 0) - gap * (all.length - 1)) / 2);
  for (const l of all) { k.fill(trim, L, y + 6, 10, l.length * size * 1.16 - 12); l.forEach((t, i) => k.small(t, L + 44, y + size * (.98 + i * 1.16), size)); y += l.length * size * 1.16 + gap; }
  k.note(note);
};
/* The slide that asks for comments. sides: [{ team, star, gets }] */
const askCard = ({ sides: men, title, hint, note }) => Object.assign(async k => {
  const { MID, W } = CARD, n = men.length, w = (W - 8 * (n - 1)) / n, tall = Math.min(560, w * 1.12), art = await Promise.all(men.map(m => Promise.all([m.star ? facePhoto(m.star) : null, markOf(m.team)]))), spots = faceSpots(art.map(a => a[0]), men.map((m, i) => ({ name: 744 - tall * .315, height: tall, center: i * (w + 8) + w / 2 })));
  men.forEach((m, i) => {
    const left = i * (w + 8), mid = left + w / 2, [base, trim] = cardColors(m.team);
    k.clip(left, 0, w, 1440, () => { k.ground(m.team, left, w, 420, .3); if (art[i][0]) k.behind(art[i][1], mid, 320, n > 2 ? w * 1.3 : w * 1.04, TRADE_LOGO.head); k.put(art[i][0], spots[i]); k.behind(art[i][1], mid, 1096, n > 2 ? w * 1.2 : w * .98, TRADE_LOGO.names); });
    k.tall(teamNick(m.team), mid, 1040, k.fit(men.map(q => teamNick(q.team)), w - 60, 130), { align: 'center' }); k.small('get', mid, 1088, 32, { align: 'center', color: trim });
    const room = FOOT - 24 - 1100; let s = 50, l; const fits = () => l.length * s * 1.2 <= room;
    for (; s >= 28; s -= 1) { l = m.gets.flatMap(g => k.lines(g, w - 70, s)); if (fits()) break; }
    // A long haul runs on as one sentence, and past that it says how many more
    if (!fits()) for (let some = m.gets.length; some > 0; some -= 1) { s = CARD.MIN; l = k.lines(m.gets.slice(0, some).join(', ') + (some < m.gets.length ? ` and ${m.gets.length - some} more` : ''), w - 60, s); if (fits()) break; }
    l.forEach((t, j) => k.small(t, mid, 1100 + s * 1.2 * (j + 1), s, { align: 'center', max: w - 50 }));
    if (!art[i][0]) k.logo(art[i][1], mid, 420, Math.min(360, w - 60));
  });
  k.fill('#050505', 0, 712, W, 208); k.tall(title, MID, 892, 200, { align: 'center', max: 940 });
  k.fill('#050505', 0, FOOT, W, 1440 - FOOT); k.note(note);
}, { wide: true });

/* A list: top 10s, standings, injuries, salaries. rows: [{ n, code, name, value, small, p }]
   Three rows or fewer get big rows with the value under the name, so a short list still fills the page. */
const listCard = ({ title, sub, rows, note }) => async k => {
  const { R, BOTTOM } = CARD, art = await Promise.all(rows.map(async r => [await markOf(r.mark || r.code), r.p?.look ? await loadPhoto(r.p.photo) : r.p?.all ? await loadPhoto(tilePhoto(r.p.head)) : r.p ? await firstPhoto(facePics({ name: r.name, ...r.p }, { tile: true })) : null]));
  const few = rows.length < 4, top0 = 336, h = few ? [0, 520, 410, 302][rows.length] : (BOTTOM + 6 - top0) / rows.length > 174 ? Math.min(230, (BOTTOM + 6 - top0) / rows.length) : (BOTTOM + 6 - top0) / rows.length, gap = 6, box = h - gap, top = top0 + (few ? (BOTTOM + 6 - top0 - h * rows.length) / 2 : 0);
  const numbered = rows.some(r => r.n !== undefined), two = rows.some(r => r.small), face = Math.min(h, 230) * .72, pic = few ? 40 + h * .42 : numbered ? 268 : Math.max(158, face * .9), left = few ? pic + h * .42 + 24 : pic + face + 22;
  k.header(title, sub);
  const back = r => { const [base] = cardColors(r.code); return base; };
  const picture = (r, i, y) => k.clip(0, y, 1080, box, () => { k.fill(back(r), 0, y, 1080, box); if (art[i][1]) k.photo(art[i][1], pic, y + box, h * .887 * faceZoom(art[i][1], facePlace(art[i][1])), { from: 1 }); else k.logo(art[i][0], pic, y + box / 2, box * (few ? .74 : .86)); });
  if (few) {
    const room = R - left, name = k.fit(rows.flatMap(r => (k.fit(r.name, room, 96) < 64 ? twoLines(r.name) : [r.name])), room, 104), num = Math.min(96, k.fit(rows.map(r => r.value), room, 96)), step = name * (TALL_CAP + .13);
    rows.forEach((r, i) => {
      const y = top + i * h, trim = cardColors(r.code)[1], words = k.fit(r.name, room, 96) < 64 ? twoLines(r.name) : [r.name], small = r.small ? 36 : 0, all = step * (words.length - 1) + name * TALL_CAP + 26 + num * TALL_CAP + (small ? 24 + small * SMALL_CAP : 0); let at = y + (box - all) / 2;
      picture(r, i, y); words.forEach((w, n) => k.tall(w, left, at + name * TALL_CAP + step * n, name)); at += step * (words.length - 1) + name * TALL_CAP + 26 + num * TALL_CAP;
      k.tall(r.value, left, at, num, { color: trim }); if (small) k.small(r.small, left, at + 24 + small * SMALL_CAP, small, { color: SOFT, max: room });
    });
    return k.note(note);
  }
  k.x.font = `${CARD.MIN}px "Tipoff Label"`; const line = Math.max(...rows.map(r => k.x.measureText(String(r.small || '').toUpperCase()).width));
  const num = k.fit(rows.map(r => r.value), Math.max(180, Math.min(330, R - left - 34 - line)), Math.min(104, box * .82)); k.x.font = `900 ${num}px "Tipoff Display"`; const used = Math.max(...rows.map(r => k.x.measureText(String(r.value).toUpperCase()).width));
  // One name size for the whole list. A line too long for it wraps instead of shrinking away.
  const room = R - used - 30 - left, want = Math.min(96, box * (two ? .54 : .74)), least = Math.min(want, 40), lines = rows.map(r => (k.fit(r.name, room, want) < least ? twoLines(r.name) : [r.name])), wrap = lines.some(l => l.length > 1), size = Math.min(Math.max(want * (wrap ? .4 : .62), k.fit(lines.flat(), room, want)), wrap ? box * .46 : 999), under = Math.max(27, Math.min(34, box * .3));
  rows.forEach((r, i) => {
    const y = top + i * h, mid = y + box / 2, trim = cardColors(r.code)[1], step = size * (TALL_CAP + .14), tail = lines[i].length > 1 && box < 150 ? 0 : r.small ? under * SMALL_CAP + Math.max(12, box * .12) : 0, all = step * (lines[i].length - 1) + size * TALL_CAP + tail, up = mid - all / 2;
    picture(r, i, y);
    if (numbered) k.tall(r.n, 144, mid + num * TALL_CAP / 2, num, { align: 'center', max: 96 });
    k.tall(r.value, R, mid + num * TALL_CAP / 2, num, { align: 'right' });
    lines[i].forEach((l, n) => k.tall(l, left, up + size * TALL_CAP + step * n, size, { max: room }));
    if (tail) k.small(r.small, left, up + all, under, { max: room, color: SOFT });
  });
  k.note(note);
};

/* A night of games. One or two games get the logo over the score, so a quiet night still fills the page.
   games: [{ away, home, awayText, homeText, middle, pick, won }] */
const gamesCard = ({ title, sub, games, note }) => async k => {
  const { BOTTOM, MID } = CARD, top0 = 336, tall = games.length < 3, h = Math.min(tall ? [0, 620, 440][games.length] : games.length < 4 ? 300 : 220, (BOTTOM + 6 - top0) / games.length), top = top0 + (BOTTOM + 6 - top0 - h * games.length) / 2, gap = 6, art = await Promise.all(games.map(g => Promise.all([g.away, g.home].map(c => markOf(c)))));
  k.header(title, sub);
  const mark = tall ? h * .52 : Math.min(games.some(g => Number.isNaN(Number(g.awayText))) ? 170 : 130, h - 14), size = k.fit(games.flatMap(g => [g.awayText, g.homeText]), tall ? 344 : 448 - 155 - mark / 2 - 16, tall ? h * .3 : Math.min(118, h * .8)), text = Math.max(CARD.MIN, Math.min(tall ? 44 : 32, h * .36)), short = Math.max(28, Math.min(44, h * .5));
  games.forEach((g, i) => {
    const y = top + i * h, mid = y + (h - gap) / 2;
    [g.away, g.home].forEach((c, s) => {
      const left = s ? 543 : 0, off = g.pick && g.pick !== c;
      k.clip(left, y, 537, h - gap, () => { k.fill(cardColors(c)[0], left, y, 537, h - gap); if (off) k.fill('rgba(0,0,0,.72)', left, y, 537, h - gap); k.logo(art[i][s], tall ? left + 268 : s ? 925 : 155, tall ? y + h * .34 : mid, mark); });
      k.tall(s ? g.homeText : g.awayText, tall ? left + 268 : s ? 632 : 448, tall ? y + h * .92 : mid + size * TALL_CAP / 2, size, { align: tall ? 'center' : s ? 'left' : 'right', color: off ? 'rgba(255,255,255,.45)' : g.won && g.won !== c ? 'rgba(255,255,255,.7)' : '#fff' });
    });
    if (!tall && !Number.isNaN(Number(g.awayText))) [g.away, g.home].forEach((c, s) => k.small(c, s ? 925 - mark / 2 - 14 : 155 + mark / 2 + 14, mid + short * SMALL_CAP / 2, short, { align: s ? 'right' : 'left', color: g.won && g.won !== c ? 'rgba(255,255,255,.7)' : '#fff' }));
    if (g.middle) { k.x.font = `${text}px "Tipoff Label"`; const w = k.x.measureText(g.middle.toUpperCase()).width + 26; k.fill('#000', MID - w / 2, mid - text * .8, w, text * 1.6); k.x.textAlign = 'center'; k.x.fillStyle = '#fff'; k.x.fillText(g.middle.toUpperCase(), MID, mid + text * SMALL_CAP / 2); k.x.textAlign = 'left'; }
  });
  k.note(note);
};

/* One game. teams: [{ code, big, dim, star, rows: [[name, line]] }], away team first */
const gameCard = ({ band, teams, decider, note }) => async k => {
  const { MID, BOTTOM } = CARD, art = await Promise.all(teams.map(t => Promise.all([t.star ? facePhoto(t.star) : null, markOf(t.code)]))), W = 536;
  const big = k.fit(teams.map(t => t.big), HALF, 300), rows = Math.max(...teams.map(t => t.rows.length)), h = Math.min(120, (BOTTOM + 6 - 896) / Math.max(rows, 1)), name = Math.min(66, k.fit(teams.flatMap(t => t.rows.map(r => lastName(r[0]))), HALF, 66)), line = Math.max(26, k.fit(teams.flatMap(t => t.rows.map(r => r[1])), HALF, 32, true));
  const spots = faceSpots(art.map(a => a[0]), [LEFT, RIGHT].map(center => ({ name: Math.min(540, 756 - big * TALL_CAP), height: 468, center })));
  teams.forEach((t, i) => {
    const left = i * 544, mid = i ? RIGHT : LEFT, [base, trim] = cardColors(t.code);
    k.clip(left, 0, W, 1440, () => { k.ground(t.code, left, W, 420, .24); if (!art[i][0]) k.logo(art[i][1], mid, 320, 340); k.put(art[i][0], spots[i]); });
    k.tall(t.big, mid, 756, big, { align: 'center', shadow: base, color: t.dim ? 'rgba(255,255,255,.72)' : '#fff' });
    t.rows.forEach(([n, l], j) => { const y = 902 + h * j; k.tall(lastName(n), mid, y + name * TALL_CAP + 4, name, { align: 'center', max: HALF }); k.small(l, mid, y + name * TALL_CAP + 16 + line * SMALL_CAP, line, { align: 'center', color: trim, max: HALF }); });
  });
  k.fill('#050505', 536, 0, 8, 1440); k.fill('#050505', 0, 792, 1080, 78); k.small(band, MID, 848, 46, { align: 'center', max: 980 }); k.fill('#050505', 0, FOOT, 1080, 1440 - FOOT);
  teams.forEach((t, i) => { if (art[i][0]) k.logo(art[i][1], i ? 626 : 454, 112, 124); });
  if (decider) { k.small(decider, MID, 1316, 38, { align: 'center', max: CARD.ROOM }); k.small(note, MID, 1362, 28, { align: 'center', max: CARD.ROOM, color: SOFT }); } else k.note(note);
};

/* How a game was won: one headline, the winner's best player, and the lead with the winner always on top.
   points: [[seconds, winner's lead]]. run: { from, to, label, sub } or null, in game seconds. */
const flowCard = ({ win, lose, head, score, star, points, end, run, note }) => async k => {
  const { L, R, W } = CARD, x = k.x, [base, trim] = cardColors(win), [ink, winInk] = chartInks(lose, win), loseInk = ink === '#ffffff' ? '#8d8d8d' : ink, [face, ...logos] = await Promise.all([star ? facePhoto(star) : null, markOf(win), markOf(lose)]);
  const g = x.createLinearGradient(0, 300, 0, 830); g.addColorStop(0, base); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, W, 1440);
  const size = k.fit(head, 610, 206), step = size * (TALL_CAP + .13); x.font = `900 ${size}px "Tipoff Display"`; const wide = Math.max(...head.map(h => x.measureText(h.toUpperCase()).width));
  k.put(face, faceSpot(face, { name: 531, height: 690, center: 800, clear: Math.min(730, L + wide + 16) })); if (!face) k.logo(logos[0], 848, 440, 268);
  head.forEach((h, i) => k.tall(h, L, 694 - step * (head.length - 1 - i), size, { color: i ? trim : '#fff', shadow: 'rgba(0,0,0,.45)' }));
  k.small(score, L, 768, 46, { max: CARD.ROOM });
  // Both sides of the line keep room for a whole logo, and nothing on the chart starts before x 250.
  const left = 250, T = 856, B = 1122, last = points.at(-1)[0], up = Math.max(...points.map(p => p[1]), 0), down = -Math.min(...points.map(p => p[1]), 0), high = Math.max(118, Math.min(B - T - 118, (B - T) * up / ((up + down) || 1))), zero = T + high, one = Math.min(up ? high / up : 99, down ? (B - T - high) / down : 99);
  const X = t => left + t / end * (R - left), Y = m => zero - m * one, area = (keep, color, from = 0, to = last) => { x.beginPath(); x.moveTo(X(from), zero); let m0 = 0; for (const [t, m] of points) { if (t < from) { m0 = m; continue; } if (t > to) break; if (m0 !== null) { x.lineTo(X(from), Y(keep(m0))); m0 = null; } x.lineTo(X(t), Y(keep(m))); } const end2 = Math.min(to, last), at = points.filter(p => p[0] <= end2).at(-1)[1]; x.lineTo(X(end2), Y(keep(at))); x.lineTo(X(end2), zero); x.closePath(); x.fillStyle = color; x.fill(); };
  const over = m => Math.max(m, 0), under = m => Math.min(m, 0);
  area(over, winInk); area(under, loseInk); if (run) { area(over, '#fff', run.from, run.to); area(under, '#fff', run.from, run.to); }
  k.fill('#fff', left, zero - 2, R - left, 4); k.logo(logos[0], 158, zero - Math.max(72, high / 2), 124); k.logo(logos[1], 158, zero + Math.max(72, (B - T - high) / 2), 124);
  // The biggest lead each way sits on its own peak
  const taken = [], label = (text, m) => { const [t] = points.find(p => p[1] === m), s = 58; x.font = `900 ${s}px "Tipoff Display"`; const w = x.measureText(text).width, c = Math.max(left + w / 2, Math.min(R - w / 2, X(t))), y = m > 0 ? Y(m) - 14 : Y(m) + 16 + s * TALL_CAP; k.tall(text, c, y, s, { align: 'center' }); taken.push([c - w / 2 - 14, y - s * TALL_CAP - 10, c + w / 2 + 14, y + 10]); };
  if (up >= 3) label('+' + up, up); if (down >= 3) label('-' + down, -down);
  if (run) for (const s of [68, 56, 46]) {
    x.font = `900 ${s}px "Tipoff Display"`; const w1 = x.measureText(run.label.toUpperCase()).width; x.font = `${Math.max(CARD.MIN, s * .5)}px "Tipoff Label"`; const w = Math.max(w1, run.sub ? x.measureText(run.sub.toUpperCase()).width : 0), h = s * TALL_CAP + (run.sub ? 16 + s * .5 * SMALL_CAP : 0), mid = X((run.from + run.to) / 2), spots = [];
    for (let a = left + 6; a + w <= R; a += 12) for (const side of [1, -1]) {
      const far = Math.max(0, ...points.filter(([t], i) => X(points[Math.min(i + 1, points.length - 1)][0]) >= a - 16 && X(t) <= a + w + 16).map(p => p[1] * side)) * one, y = side > 0 ? zero - far - 18 - h : zero + far + 18;
      if (y >= 800 && y + h <= 1192 && !taken.some(b => a < b[2] && a + w > b[0] && y < b[3] && y + h > b[1])) spots.push([Math.abs(a + w / 2 - mid) + far * .4, a, y]);
    }
    if (!spots.length) continue;
    const [, a, y] = spots.sort((m, n) => m[0] - n[0])[0]; k.tall(run.label, a, y + s * TALL_CAP, s); if (run.sub) k.small(run.sub, a, y + h, s * .5); break;
  }
  Array.from({ length: Math.ceil(end / 720 - .01) }, (_, q) => (q < 4 ? [q * 720, (q + 1) * 720, `Q${q + 1}`] : [2880 + (q - 4) * 300, 2880 + (q - 3) * 300, q === 4 ? 'OT' : `${q - 3}OT`])).filter(([a]) => a < end - 1).forEach(([a, b, l], i) => { if (i) k.fill('rgba(255,255,255,.4)', X(a) - 1, 1214, 2, 24); k.small(l, X((a + Math.min(b, end)) / 2), 1238, 32, { align: 'center', color: SOFT }); });
  k.note(note);
};

/* The last step before saving. A smooth fade gets saved in steps, and Instagram's compression turns those into stripes.
   A touch of grain, too fine to notice, hides them. White words are left alone so they stay clean. Works on a copy: a Story stretches the clean one. */
let GRAIN = null;
const GRAIN_SIZE = 509;
function grainTile() {
  if (GRAIN) return GRAIN;
  const n = GRAIN_SIZE, raw = Float32Array.from({ length: n * n }, () => Math.random() - Math.random()), at = (x, y) => raw[((y + n) % n) * n + (x + n) % n], out = new Float32Array(n * n); let sum = 0;
  // Blended with its neighbours, because single specks get wiped out when the picture is shrunk
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = 4 * at(x, y) + 2 * (at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1)) + at(x - 1, y - 1) + at(x + 1, y - 1) + at(x - 1, y + 1) + at(x + 1, y + 1); out[y * n + x] = v; sum += v * v; }
  const scale = 2 / Math.sqrt(sum / out.length); return GRAIN = out.map(v => v * scale);
}
function grainPixels(d, width, tile = grainTile()) {
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    if (d[i] > 232 && d[i + 1] > 232 && d[i + 2] > 232) continue;
    const g = tile[(Math.floor(p / width) % GRAIN_SIZE) * GRAIN_SIZE + p % width % GRAIN_SIZE]; d[i] += g; d[i + 1] += g; d[i + 2] += g;
  }
  return d;
}
function withGrain(canvas) {
  try {
    const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); c.width = canvas.width; c.height = canvas.height; x.drawImage(canvas, 0, 0);
    const shot = x.getImageData(0, 0, c.width, c.height); grainPixels(shot.data, c.width); x.putImageData(shot, 0, 0); return c;
  } catch (e) { console.warn('No grain on this one', e); return canvas; } // better a graphic with faint stripes than no graphic
}
