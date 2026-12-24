/* Downloadable graphics: 1080 x 1440 designs saved at 1500 x 2000, words kept inside Instagram's safe area. */
const loadPhoto = src => new Promise(done => { if (!src) return done(null); const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => done(i); i.onerror = () => done(null); i.src = src; });
/* Large photo first, ESPN's if that one is missing. */
async function facePhoto(p) {
  if (p.all) return (p.nba && await loadPhoto(bigPhoto(p.nba))) || loadPhoto(p.head);
  const known = leaguePlayer(p.name), id = p.nba || known?.nba;
  return (id && await loadPhoto(bigPhoto(id))) || loadPhoto(p.head || SAV.currentData.find(x => playerKey(x.name) === playerKey(p.name))?.head);
}
async function newCard(paint) {
  await Promise.all(['900 60px "Tipoff Display"', '30px "Tipoff Label"', 'italic 900 60px "Tipoff Stamp"', '600 28px "Tipoff Text"'].map(f => document.fonts.load(f)));
  const canvas = document.createElement('canvas'); canvas.width = 1500; canvas.height = 2000;
  const x = canvas.getContext('2d'); x.scale(1500 / 1080, 2000 / 1440); x.imageSmoothingQuality = 'high'; x.fillStyle = '#000'; x.fillRect(0, 0, 1080, 1440);
  const k = {
    x,
    /* Big stretched headline type. Shrinks to fit `max`. Returns { width, size }. */
    tall(text, left, y, size, { max = 3000, color = '#fff', align = 'left' } = {}) {
      text = String(text).toUpperCase();
      const set = () => { x.font = `900 ${size}px "Tipoff Display"`; };
      set(); while (x.measureText(text).width > max && size > 20) { size -= 2; set(); }
      x.fillStyle = color; x.textAlign = align; x.save(); x.translate(left, y); x.scale(1, 1.14); x.fillText(text, 0, 0); x.restore(); x.textAlign = 'left';
      return { width: x.measureText(text).width, size };
    },
    small(text, left, y, size = 26, { color = '#fff', align = 'left', max } = {}) {
      text = String(text).toUpperCase(); x.font = `${size}px "Tipoff Label"`; while (max && x.measureText(text).width > max && size > 12) x.font = `${--size}px "Tipoff Label"`;
      x.fillStyle = color; x.textAlign = align; x.fillText(text, left, y); x.textAlign = 'left'; return x.measureText(text).width;
    },
    clip(left, top, w, h, fn) { x.save(); x.beginPath(); x.rect(left, top, w, h); x.clip(); fn(); x.restore(); },
    fade(top, bottom, from, to, left = 0, w = 1080) { const g = x.createLinearGradient(0, top, 0, bottom); g.addColorStop(0, from); g.addColorStop(1, to); x.fillStyle = g; x.fillRect(left, top, w, bottom - top); },
    photo(i, center, bottom, h) { if (i) x.drawImage(i, center - h * i.width / i.height / 2, bottom - h, h * i.width / i.height, h); },
    ghost(i, center, middle, size, alpha = .22) { if (i) { x.globalAlpha = alpha; x.drawImage(i, center - size / 2, middle - size / 2, size, size); x.globalAlpha = 1; } },
  };
  await paint(k);
  const mark = await loadPhoto(brandLogo());
  if (mark) { x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 12; x.drawImage(mark, 40, 32, 140 * mark.width / mark.height, 140); x.shadowBlur = 0; }
  return canvas;
}
async function saveCard(name, paint, say = () => {}) {
  say('Making your graphic.');
  try {
    const canvas = await newCard(paint), blob = await new Promise(done => canvas.toBlob(done, 'image/png')), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `tipofftalk-${name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.png`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000); say('Saved to your downloads.');
  } catch { say("The graphic didn't save. Try again."); }
}

/* "Receipt": one player, one game. */
const receiptCard = (p, note) => async k => {
  const [base, trim] = TEAM_COLORS[p.team] || ['#161616', '#fff'], [face, badge] = await Promise.all([facePhoto(p), loadPhoto(logo(p.team))]);
  k.x.fillStyle = base; k.x.fillRect(0, 0, 1080, 1440); k.ghost(badge, 540, 430, 1150, .3); k.photo(face, 540, 830, 780);
  k.fade(560, 830, base + '00', base); k.fade(830, 1440, base, '#000');
  k.tall(p.name, 540, 900, 150, { max: 880, align: 'center' });
  const w = [[p.pts, 'points'], [p.reb, 'rebounds'], [p.ast, 'assists']];
  w.forEach(([v, l], i) => { const at = [250, 590, 850][i]; k.tall(v, at, i ? 1105 : 1120, i ? 150 : 205, { align: 'center' }); k.small(l, at, 1158, 26, { align: 'center', color: trim }); });
  k.small(`${p.fg} FG  ·  ${p.three} 3PT  ·  ${p.ft} FT  ·  ${p.min} MIN`, 540, 1210, 32, { align: 'center', max: 860 });
  k.small(note, 540, 1252, 22, { align: 'center', color: 'rgba(255,255,255,.75)', max: 860 });
};
/* Two players side by side. rows: [[label, left, right, leftWins, rightWins]] */
const versusCard = (a, b, title, rows, note) => async k => {
  const all = await Promise.all([a, b].map(p => Promise.all([facePhoto(p), loadPhoto(logo(p.team))])));
  [a, b].forEach((p, i) => {
    const left = i * 544, base = (TEAM_COLORS[p.team] || ['#161616'])[0];
    k.clip(left, 0, 536, 1440, () => { k.x.fillStyle = base; k.x.fillRect(left, 0, 536, 1440); k.ghost(all[i][1], left + 268, 300, 640, .3); k.photo(all[i][0], left + 268, 600, 520); k.fade(420, 600, base + '00', base, left, 536); k.fade(700, 1440, base, '#000', left, 536); });
    k.tall(p.name, left + 268, 664, 84, { max: 470, align: 'center' }); if (p.sub) k.small(p.sub, left + 268, 700, 22, { align: 'center', color: 'rgba(255,255,255,.8)', max: 470 });
  });
  k.x.fillStyle = '#fff'; k.x.fillRect(536, 0, 8, 720); k.x.fillStyle = '#050505'; k.x.fillRect(0, 722, 1080, 68); k.small(title, 540, 768, 32, { align: 'center', max: 900 });
  k.x.fillStyle = 'rgba(0,0,0,.62)'; k.x.fillRect(0, 790, 1080, 650); // green and red need a dark background on every team colour
  const step = Math.min(80, 405 / rows.length);
  rows.forEach(([label, l, r, lw, rw], i) => { const y = 822 + step * (i + .72); const tint = (up, down) => (up ? '#35e06f' : down ? '#ff5a69' : '#fff'); k.tall(l, 330, y, step * .8, { align: 'right', color: tint(lw, rw) }); k.tall(r, 750, y, step * .8, { color: tint(rw, lw) }); k.small(label, 540, y - 4, Math.min(28, step * .42), { align: 'center' }); });
  k.small(note, 540, 1262, 20, { align: 'center', color: 'rgba(255,255,255,.7)', max: 860 });
};
/* Ranked list: top 10s, standings, rookies. rows: [{ n, code, name, value, p }] */
const listCard = ({ title, sub, rows, note }) => async k => {
  const art = await Promise.all(rows.map(async r => [await loadPhoto(logo(r.code)), r.p ? await loadPhoto(tilePhoto(r.p.head)) : null])), top = 372, h = Math.min(110, 850 / rows.length), gap = 5;
  k.small(sub, 984, 116, 26, { align: 'right', max: 740, color: 'rgba(255,255,255,.75)' }); k.tall(title, 984, 306, 158, { align: 'right', max: 790 });
  rows.forEach((r, i) => {
    const y = top + i * h, [base, trim] = TEAM_COLORS[r.code] || ['#222', '#fff'], size = h * .72, mid = y + (h - gap) / 2;
    k.clip(0, y, 1080, h - gap, () => { k.x.fillStyle = base; k.x.fillRect(0, y, 1080, h - gap); k.ghost(art[i][0], 700, mid, h * 2.6, .2); if (art[i][1]) k.photo(art[i][1], 262, y + h - gap, h * 1.02); else k.ghost(art[i][0], 262, mid, h * .86, 1); });
    k.tall(r.n, 150, mid + size * .41, size, { align: 'center', color: trim }); k.tall(r.value, 984, mid + size * .41, size, { align: 'right' });
    k.tall(r.name, 350, mid + size * .35, size * .84, { max: 640 - k.x.measureText(String(r.value)).width });
  });
  k.small(note, 540, 1262, 20, { align: 'center', max: 860, color: 'rgba(255,255,255,.7)' });
};
/* A night of games. games: [{ away, home, awayText, homeText, middle, pick, won }] */
const gamesCard = ({ title, sub, games, note }) => async k => {
  const h = Math.min(190, 880 / games.length), top = 330 + (880 - h * games.length) / 2, gap = 6, art = await Promise.all(games.map(g => Promise.all([g.away, g.home].map(c => loadPhoto(logo(c))))));
  k.small(sub, 984, 116, 26, { align: 'right', max: 740, color: 'rgba(255,255,255,.75)' }); k.tall(title, 984, 286, 150, { align: 'right', max: 790 });
  games.forEach((g, i) => {
    const y = top + i * h, mid = y + (h - gap) / 2, size = Math.min(100, h * .72);
    [g.away, g.home].forEach((c, s) => {
      const left = s ? 543 : 0, off = g.pick && g.pick !== c;
      k.clip(left, y, 537, h - gap, () => { k.x.fillStyle = (TEAM_COLORS[c] || ['#222'])[0]; k.x.fillRect(left, y, 537, h - gap); k.ghost(art[i][s], s ? 955 : 125, mid, Math.min(190, h * 1.25), .95); if (off) { k.x.fillStyle = 'rgba(0,0,0,.72)'; k.x.fillRect(left, y, 537, h - gap); } });
      k.tall(s ? g.homeText : g.awayText, s ? 625 : 455, mid + size * .41, size, { align: s ? 'left' : 'right', max: 230, color: off || (g.won && g.won !== c) ? off ? 'rgba(255,255,255,.45)' : 'rgba(255,255,255,.72)' : '#fff' });
    });
    if (g.middle) { k.x.font = '18px "Tipoff Label"'; const w = k.x.measureText(g.middle.toUpperCase()).width + 24; k.x.fillStyle = '#000'; k.x.fillRect(540 - w / 2, mid - 17, w, 34); k.small(g.middle, 540, mid + 7, 18, { align: 'center' }); }
  });
  k.small(note, 540, 1262, 20, { align: 'center', max: 860, color: 'rgba(255,255,255,.7)' });
};
