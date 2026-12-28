/* How the graphics are drawn: 1080 x 1440 designs saved at 1500 x 2000.
   One layout for all of them. Words stay between L and R and above BOTTOM, Instagram's safe area. Only the source line sits lower.
   Nothing is smaller than MIN, because these get read on a phone. Numbers in the same row are always the same size. */
const CARD = { W: 1080, H: 1440, L: 96, R: 984, MID: 540, ROOM: 888, BOTTOM: 1244, NOTE: 1338, MIN: 26 };
const FOOT = 1272; // split designs get a plain strip behind the source line
const SOFT = 'rgba(255,255,255,.8)', TALL_CAP = .79, SMALL_CAP = .87; // height of a capital letter for each point of size

/* A photo gets 8 seconds. After that the graphic is made without it. */
const loadPhoto = src => new Promise(done => { if (!src) return done(null); setTimeout(() => done(null), 8000); const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => done(i); i.onerror = () => done(null); i.src = src; });
/* Large photo first, ESPN's if that one is missing. */
async function facePhoto(p) {
  if (p.all) return (p.nba && await loadPhoto(bigPhoto(p.nba))) || loadPhoto(p.head);
  const known = leaguePlayer(p.name), id = p.nba || known?.nba;
  return (id && await loadPhoto(bigPhoto(id))) || loadPhoto(p.head || SAV.currentData.find(x => playerKey(x.name) === playerKey(p.name))?.head);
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
const cardColors = code => TEAM_COLORS[code] || ['#1c1c1c', '#ffffff', '#ffffff'];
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
    clip(left, top, w, h, fn) { x.save(); x.beginPath(); x.rect(left, top, w, h); x.clip(); fn(); x.restore(); },
    fill(color, left, top, w, h) { x.fillStyle = color; x.fillRect(left, top, w, h); },
    ghost(i, center, middle, size, alpha = .22) { if (i) { x.save(); x.globalAlpha = alpha; x.drawImage(i, center - size / 2, middle - size / 2, size, size); x.restore(); } },
    /* A cutout that melts into whatever is behind it. `from` and `to` are how far down the photo the fade runs, 0 to 1. */
    photo(i, center, bottom, h, { from = .62, to = .97 } = {}) {
      if (!i) return;
      const w = h * i.width / i.height, c = document.createElement('canvas'), s = 1500 / W; c.width = Math.ceil(w * s); c.height = Math.ceil(h * s);
      const p = c.getContext('2d'); p.imageSmoothingQuality = 'high'; p.drawImage(i, 0, 0, c.width, c.height);
      if (from < 1) { const g = p.createLinearGradient(0, c.height * from, 0, c.height * to); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, '#000'); p.globalCompositeOperation = 'destination-out'; p.fillStyle = g; p.fillRect(0, 0, c.width, c.height); }
      x.drawImage(c, center - w / 2, bottom - h, w, h);
    },
    /* Team colour that gets deeper toward the bottom. */
    ground(code, left = 0, w = W, from = 560, keep = .3) { const base = cardColors(code)[0], g = x.createLinearGradient(0, from, 0, H); g.addColorStop(0, base); g.addColorStop(1, shade(base, keep)); x.fillStyle = g; x.fillRect(left, 0, w, H); },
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
    header(title, sub, { size = 158 } = {}) { k.small(sub, R, 122, 36, { align: 'right', max: 760, color: SOFT }); k.tall(title, R, 282, size, { align: 'right', max: 790 }); },
    note(text) { k.small(text, MID, CARD.NOTE, 31, { align: 'center', max: ROOM, color: SOFT }); },
  };
  return k;
}
async function newCard(paint) {
  await Promise.all(['900 60px "Tipoff Display"', '30px "Tipoff Label"', 'italic 900 60px "Tipoff Stamp"', '600 28px "Tipoff Text"'].map(f => document.fonts.load(f)));
  const canvas = document.createElement('canvas'); canvas.width = 1500; canvas.height = 2000;
  const x = canvas.getContext('2d'); x.scale(1500 / CARD.W, 2000 / CARD.H); x.imageSmoothingQuality = 'high'; x.fillStyle = '#000'; x.fillRect(0, 0, CARD.W, CARD.H);
  await paint(cardKit(x));
  const mark = await loadPhoto(brandLogo());
  if (mark) { x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 12; x.drawImage(mark, 48, 40, 140 * mark.width / mark.height, 140); x.shadowBlur = 0; }
  return canvas;
}

/* One player: name, a line about it, then one or two rows of numbers. The first row is the big one. */
const playerCard = (p, { word, title, rows, note }) => async k => {
  const { MID, ROOM } = CARD, [base, trim] = cardColors(p.team), [face, badge] = await Promise.all([facePhoto(p), p.oldTeam ? null : markOf(p.team)]);
  k.ground(p.team); k.ghost(badge, MID, 400, 1080, .26);
  let y = CARD.BOTTOM; const spots = [];
  // Work out the heights first, so the photo can sit right behind the name.
  const heights = rows.map((r, i) => { const size = i === 0 ? (rows.length > 1 ? 172 : 230) : 112, sub = r.some(c => c[2]); return k.fit(r.map(c => c[0]), ROOM / r.length - gutter(r), size) * TALL_CAP + 18 + 34 * SMALL_CAP + (sub ? 34 * SMALL_CAP + 15 : 0); });
  // The photo sits so the chin (two thirds of the way down) lands just above the name.
  const text = word || p.name, one = k.fit(text, ROOM, 190) >= 124 || !text.includes(' '), high = one ? k.fit(text, ROOM, 190) * TALL_CAP : k.fit(nameLines(text), ROOM, 150) * (TALL_CAP * 2 + .13);
  const nameTop = CARD.BOTTOM - heights.reduce((n, h) => n + h + 44, 0) - k.fit(title, ROOM, 80) * TALL_CAP - 26 - high, h = Math.min(760, (nameTop - 44) / .655);
  const end = Math.min(.97, .655 + high / h);
  k.photo(face, MID, nameTop + h * .345, h, { from: Math.min(.66, end - .14), to: end });
  for (let i = rows.length - 1; i >= 0; i--) { spots.unshift(y); y = k.row(rows[i], y, i === 0 ? (rows.length > 1 ? 172 : 230) : 112, { trim }) - 44; }
  const line = k.tall(title, MID, y, 80, { align: 'center', max: ROOM, color: trim, shadow: base });
  k.name(text, MID, line.top - 26, { shadow: base }); k.note(note);
};

/* The trend chart */
const trendCard = (p, { line, read, season, key, n, note }) => async k => {
  const { L, R, BOTTOM, MIN } = CARD, [base, trim] = cardColors(p.team), [face, badge] = await Promise.all([facePhoto(p), markOf(p.team)]), [, words, pct] = TRENDS[key], f = v => savFmt(v, pct), x = k.x;
  k.ground(p.team); k.ghost(badge, 800, 330, 860, .24); k.photo(face, 800, 668, 620);
  const [one, two] = (read.word || `Last ${n}`).split(/ (?=\S+$)/), size = k.fit([one, two || ''], 520, 184), step = size * (TALL_CAP + .11);
  const nameSize = k.fit(p.name, 520, 62), y2 = 640, y1 = y2 - step, at = y1 - size * TALL_CAP - 26;
  k.tall(p.name, L, at, nameSize, { shadow: base }); k.tall(one, L, y1, size, { shadow: base }); k.tall(two || '', L, y2, size, { color: trim, shadow: base });
  // Now against before, same size, so the gap is easy to see
  const cells = [[f(read.now), `last ${n} games`, '#fff'], ...(read.before === null ? [] : [[f(read.before), `${read.games} games before`, SOFT]])], big = k.fit(cells.map(c => c[0]), 410, 158), base1 = 814;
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
  k.ground(p.team); k.ghost(badge, 800, 300, 800, .24); k.photo(face, 800, 520, 480, { from: .6 });
  const lines = nameLines(p.name), size = k.fit(lines, 500, 126), step = size * (TALL_CAP + .12); lines.forEach((l, i) => k.tall(l, L, 426 - step * (lines.length - 1 - i), size, { shadow: base }));
  k.small(title, L, 484, 34, { color: trim, max: 640, }); k.row(cells, 676, 118, { trim, label: 32 });
  const top = 770, h = Math.min(84, (BOTTOM - top) / bars.length), text = 44, left = 372, width = 470;
  k.small('Better than', R, top - 14, 30, { align: 'right', color: SOFT });
  bars.forEach((b, i) => {
    const y = top + h * i, mid = y + h / 2, bar = h * .6, up = mid + text * SMALL_CAP / 2;
    k.small(b.name, L, up, text, { max: left - L - 18 }); k.fill('rgba(255,255,255,.16)', left, mid - bar / 2, width, bar); k.fill(trim, left, mid - bar / 2, width * b.pct / 100, bar);
    k.tall(b.pct + '%', R, mid + 56 * TALL_CAP / 2, 56, { align: 'right' });
  });
  k.note(note);
};

/* Seasons side by side. cols: [{ label, value, peak }] */
const seasonsCard = (p, { big, words, title, cols, digits = 1, note }) => async k => {
  const { L, R, BOTTOM, MIN } = CARD, [base, trim] = cardColors(p.team), [face, badge] = await Promise.all([facePhoto(p), p.oldTeam ? null : markOf(p.team)]);
  k.ground(p.team); k.ghost(badge, 800, 330, 860, .24); k.photo(face, 800, 668, 620);
  const lines = nameLines(p.name), size = k.fit(lines, 510, 170), step = size * (TALL_CAP + .12); lines.forEach((l, i) => k.tall(l, L, 596 - step * (lines.length - 1 - i), size, { shadow: base }));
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
const shotsCard = ({ team, name, sub, shots, cells, note }) => async k => {
  const { L, R, W, BOTTOM } = CARD, [, trim] = cardColors(team), badge = await markOf(team), x = k.x;
  k.ground(team, 0, W, 300, .25); k.ghost(badge, 830, 240, 620, .3);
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
const versusCard = (a, b, title, rows, note) => async k => {
  const { MID, BOTTOM, MIN } = CARD, art = await Promise.all([a, b].map(p => Promise.all([p.crest ? null : facePhoto(p), p.oldTeam ? null : markOf(p.team)])));
  const names = [a, b].map(p => (p.crest ? [p.name] : nameLines(p.name))), size = k.fit(names.flat(), 452, 112), step = size * (TALL_CAP + .12), W = 536, bottom = [a, b].some(p => p.sub) ? 640 : 690;
  [a, b].forEach((p, i) => {
    const left = i * 544, mid = i ? 800 : 280, base = cardColors(p.team)[0];
    k.clip(left, 0, W, 1440, () => { k.ground(p.team, left, W, 420, .22); if (p.crest) k.ghost(art[i][1], mid, 330, 400, 1); else { k.ghost(art[i][1], mid, 300, 640, .26); k.photo(art[i][0], mid, 610, 540, { from: .58, to: .9 }); } });
    names[i].forEach((l, j) => k.tall(l, mid, bottom - step * (names[i].length - 1 - j), size, { align: 'center', shadow: base }));
    if (p.sub) k.small(p.sub, mid, 692, 32, { align: 'center', color: SOFT, max: 450 });
  });
  k.fill('#050505', 536, 0, 8, 1440); k.fill('#050505', 0, 722, 1080, 78); k.small(title, MID, 776, 38, { align: 'center', max: 880 });
  k.fill('rgba(0,0,0,.58)', 0, 800, 1080, 640); k.fill('#050505', 0, FOOT, 1080, 1440 - FOOT); // green and red need a dark background on every team colour
  const top = 816, h = Math.min(92, (BOTTOM + 8 - top) / rows.length), num = k.fit(rows.flatMap(r => [r[1], r[2]]), 250, h * .92), text = Math.max(MIN, k.fit(rows.map(r => r[0]), 300, Math.min(36, h * .62), true)), tint = (up, down) => (up ? '#35e06f' : down ? '#ff6b78' : '#fff');
  rows.forEach(([label, l, r, lw, rw], i) => {
    const mid = top + h * (i + .5), y = mid + num * TALL_CAP / 2; k.x.font = `${text}px "Tipoff Label"`; const w = k.x.measureText(String(label).toUpperCase()).width + 36;
    k.tall(l, 252, y, num, { align: 'center', color: tint(lw, rw) }); k.tall(r, 828, y, num, { align: 'center', color: tint(rw, lw) }); k.fill('#0a0a0a', MID - Math.min(w, 340) / 2, mid - text * .72, Math.min(w, 340), text * 1.44); k.small(label, MID, mid + text * SMALL_CAP / 2, text, { align: 'center', max: 320 });
  });
  k.note(note);
};

/* A list: top 10s, standings, injuries, salaries. rows: [{ n, code, name, value, small, p }]
   Three rows or fewer get big rows with the value under the name, so a short list still fills the page. */
const listCard = ({ title, sub, rows, note }) => async k => {
  const { R, BOTTOM } = CARD, art = await Promise.all(rows.map(async r => [await markOf(r.code), r.p?.head ? await loadPhoto(tilePhoto(r.p.head)) : null]));
  const few = rows.length < 4, top0 = 336, h = few ? [0, 520, 410, 302][rows.length] : (BOTTOM + 6 - top0) / rows.length > 174 ? Math.min(230, (BOTTOM + 6 - top0) / rows.length) : (BOTTOM + 6 - top0) / rows.length, gap = 6, box = h - gap, top = top0 + (few ? (BOTTOM + 6 - top0 - h * rows.length) / 2 : 0);
  const numbered = rows.some(r => r.n !== undefined), two = rows.some(r => r.small), face = Math.min(h, 230) * .72, pic = few ? 40 + h * .42 : numbered ? 268 : Math.max(158, face * .9), left = few ? pic + h * .42 + 24 : pic + face + 22;
  k.header(title, sub);
  const back = r => { const [base] = cardColors(r.code); return base; };
  const picture = (r, i, y) => k.clip(0, y, 1080, box, () => { k.fill(back(r), 0, y, 1080, box); k.ghost(art[i][0], 760, y + box / 2, h * (few ? 1.7 : 2.6), .18); if (art[i][1]) k.photo(art[i][1], pic, y + box, h * 1.02, { from: 1 }); else k.ghost(art[i][0], pic, y + box / 2, box * (few ? .74 : .92), 1); });
  if (few) {
    const room = R - left, name = k.fit(rows.flatMap(r => (k.fit(r.name, room, 96) < 64 ? twoLines(r.name) : [r.name])), room, 104), num = Math.min(96, k.fit(rows.map(r => r.value), room, 96)), step = name * (TALL_CAP + .13);
    rows.forEach((r, i) => {
      const y = top + i * h, trim = cardColors(r.code)[1], words = k.fit(r.name, room, 96) < 64 ? twoLines(r.name) : [r.name], small = r.small ? 36 : 0, all = step * (words.length - 1) + name * TALL_CAP + 26 + num * TALL_CAP + (small ? 24 + small * SMALL_CAP : 0); let at = y + (box - all) / 2;
      picture(r, i, y); words.forEach((w, n) => k.tall(w, left, at + name * TALL_CAP + step * n, name)); at += step * (words.length - 1) + name * TALL_CAP + 26 + num * TALL_CAP;
      k.tall(r.value, left, at, num, { color: trim }); if (small) k.small(r.small, left, at + 24 + small * SMALL_CAP, small, { color: SOFT, max: room });
    });
    return k.note(note);
  }
  const num = k.fit(rows.map(r => r.value), 330, Math.min(104, box * .82)); k.x.font = `900 ${num}px "Tipoff Display"`; const used = Math.max(...rows.map(r => k.x.measureText(String(r.value).toUpperCase()).width));
  // One name size for the whole list. A line too long for it wraps instead of shrinking away.
  const room = R - used - 30 - left, want = Math.min(96, box * (two ? .54 : .74)), least = Math.min(want, 40), lines = rows.map(r => (k.fit(r.name, room, want) < least ? twoLines(r.name) : [r.name])), wrap = lines.some(l => l.length > 1), size = Math.min(Math.max(want * (wrap ? .4 : .62), k.fit(lines.flat(), room, want)), wrap ? box * .46 : 999), under = Math.max(27, Math.min(34, box * .3));
  rows.forEach((r, i) => {
    const y = top + i * h, mid = y + box / 2, trim = cardColors(r.code)[1], step = size * (TALL_CAP + .14), tail = lines[i].length > 1 && box < 150 ? 0 : r.small ? under * SMALL_CAP + Math.max(12, box * .12) : 0, all = step * (lines[i].length - 1) + size * TALL_CAP + tail, up = mid - all / 2;
    picture(r, i, y);
    if (numbered) k.tall(r.n, 144, mid + num * TALL_CAP / 2, num, { align: 'center', color: trim, max: 96 });
    k.tall(r.value, R, mid + num * TALL_CAP / 2, num, { align: 'right' });
    lines[i].forEach((l, n) => k.tall(l, left, up + size * TALL_CAP + step * n, size, { max: room }));
    if (tail) k.small(r.small, left, up + all, under, { max: room, color: SOFT });
  });
  k.note(note);
};

/* A night of games. games: [{ away, home, awayText, homeText, middle, pick, won }] */
const gamesCard = ({ title, sub, games, note }) => async k => {
  const { BOTTOM, MID } = CARD, top0 = 336, h = Math.min(games.length < 4 ? 300 : 220, (BOTTOM + 6 - top0) / games.length), top = top0 + (BOTTOM + 6 - top0 - h * games.length) / 2, gap = 6, art = await Promise.all(games.map(g => Promise.all([g.away, g.home].map(c => markOf(c)))));
  k.header(title, sub);
  const mark = Math.min(games.some(g => Number.isNaN(Number(g.awayText))) ? 170 : 130, h * 1.1), size = k.fit(games.flatMap(g => [g.awayText, g.homeText]), 448 - 155 - mark / 2 - 16, Math.min(118, h * .8)), text = Math.max(24, Math.min(32, h * .36)), short = Math.max(28, Math.min(44, h * .5));
  games.forEach((g, i) => {
    const y = top + i * h, mid = y + (h - gap) / 2;
    [g.away, g.home].forEach((c, s) => {
      const left = s ? 543 : 0, off = g.pick && g.pick !== c;
      k.clip(left, y, 537, h - gap, () => { k.fill(cardColors(c)[0], left, y, 537, h - gap); k.ghost(art[i][s], s ? 925 : 155, mid, mark, 1); if (off) k.fill('rgba(0,0,0,.72)', left, y, 537, h - gap); });
      k.tall(s ? g.homeText : g.awayText, s ? 632 : 448, mid + size * TALL_CAP / 2, size, { align: s ? 'left' : 'right', color: off ? 'rgba(255,255,255,.45)' : g.won && g.won !== c ? 'rgba(255,255,255,.7)' : '#fff' });
    });
    if (!Number.isNaN(Number(g.awayText))) [g.away, g.home].forEach((c, s) => k.small(c, s ? 925 - mark / 2 - 14 : 155 + mark / 2 + 14, mid + short * SMALL_CAP / 2, short, { align: s ? 'right' : 'left', color: g.won && g.won !== c ? 'rgba(255,255,255,.7)' : '#fff' }));
    if (g.middle) { k.x.font = `${text}px "Tipoff Label"`; const w = k.x.measureText(g.middle.toUpperCase()).width + 26; k.fill('#000', MID - w / 2, mid - text * .8, w, text * 1.6); k.x.textAlign = 'center'; k.x.fillStyle = '#fff'; k.x.fillText(g.middle.toUpperCase(), MID, mid + text * SMALL_CAP / 2); k.x.textAlign = 'left'; }
  });
  k.note(note);
};

/* One game. teams: [{ code, big, dim, star, rows: [[name, line]] }], away team first */
const gameCard = ({ band, teams, note }) => async k => {
  const { MID, BOTTOM } = CARD, art = await Promise.all(teams.map(t => Promise.all([t.star ? facePhoto(t.star) : null, markOf(t.code)]))), W = 536;
  const big = k.fit(teams.map(t => t.big), 440, 300), rows = Math.max(...teams.map(t => t.rows.length)), h = Math.min(120, (BOTTOM + 6 - 896) / Math.max(rows, 1)), name = Math.min(66, k.fit(teams.flatMap(t => t.rows.map(r => lastName(r[0]))), 430, 66)), line = Math.max(26, k.fit(teams.flatMap(t => t.rows.map(r => r[1])), 440, 32, true));
  teams.forEach((t, i) => {
    const left = i * 544, mid = i ? 800 : 280, [base, trim] = cardColors(t.code);
    k.clip(left, 0, W, 1440, () => { k.ground(t.code, left, W, 420, .24); k.ghost(art[i][1], mid, art[i][0] ? 300 : 320, art[i][0] ? 640 : 420, art[i][0] ? .28 : 1); k.photo(art[i][0], mid, 610, 540, { from: .56, to: .86 }); });
    k.tall(t.big, mid, 756, big, { align: 'center', shadow: base, color: t.dim ? 'rgba(255,255,255,.72)' : '#fff' });
    t.rows.forEach(([n, l], j) => { const y = 902 + h * j; k.tall(lastName(n), mid, y + name * TALL_CAP + 4, name, { align: 'center', max: 450 }); k.small(l, mid, y + name * TALL_CAP + 16 + line * SMALL_CAP, line, { align: 'center', color: trim, max: 460 }); });
  });
  k.fill('#050505', 536, 0, 8, 1440); k.fill('#050505', 0, 792, 1080, 78); k.small(band, MID, 846, 40, { align: 'center', max: 900 }); k.fill('#050505', 0, FOOT, 1080, 1440 - FOOT); k.note(note);
};

/* Lead over time. points: [[seconds, home lead]] */
const flowCard = ({ away, home, title, sub, points, end, cells, note }) => async k => {
  const { L, R, BOTTOM, MIN } = CARD, x = k.x, art = await Promise.all([home, away].map(c => markOf(c))), [awayInk, homeInk] = chartInks(away, home);
  k.header(title, sub);
  const top = 420, bottom = 990, mid = (top + bottom) / 2, most = Math.max(...points.map(p => Math.abs(p[1])), 6) * 1.08, X = t => t / end * 1080, Y = m => mid - m / most * (bottom - top) / 2, last = points.at(-1)[0];
  [[home, m => Math.max(m, 0), top, 0], [away, m => Math.min(m, 0), mid, 1]].forEach(([code, keep, y, i]) => {
    k.fill(shade(cardColors(code)[0], .42), 0, y, 1080, (bottom - top) / 2); k.ghost(art[i], 930, y + (bottom - top) / 4, 210, .3);
    x.beginPath(); x.moveTo(0, mid); points.forEach(([t, m]) => x.lineTo(X(t), Y(keep(m)))); x.lineTo(X(last), mid); x.closePath(); x.fillStyle = i ? awayInk : homeInk; x.fill();
  });
  k.fill('#fff', 0, mid - 2, 1080, 4); [1, 2, 3, 4].map(q => q * 720).filter(t => t < end).forEach(t => k.fill('rgba(255,255,255,.35)', X(t) - 1, top, 2, bottom - top));
  Array.from({ length: Math.ceil(end / 720 - .01) }, (_, q) => (q < 4 ? [q * 720, (q + 1) * 720, `Q${q + 1}`] : [2880 + (q - 4) * 300, 2880 + (q - 3) * 300, q === 4 ? 'OT' : `${q - 3}OT`])).filter(([a]) => a < end - 1).forEach(([a, b, l]) => k.small(l, X((a + Math.min(b, end)) / 2), bottom - 16, 30, { align: 'center' }));
  k.small(`${teamNick(home)} ahead`, L, top - 20, 34, { color: homeInk }); k.small(`${teamNick(away)} ahead`, L, bottom + 46, 34, { color: awayInk });
  k.row(cells, BOTTOM, 130); k.note(note);
};
