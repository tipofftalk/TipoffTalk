/* Looks over every graphic before a fan sees it. watchCard notes each logo, face, line of text and block as it's drawn, in order.
   checkCard reads that list and says what's wrong in plain words. checkedCard is the part the site uses: newCard hands over to it.
   Sizes are in the 1080 x 1440 design. Shapes are kept on a small copy where one cell is 4 x 4. */
const CELL = 4, CHECK = { on: true, last: [] };
/* These can't go out. Anything else keeps whichever version came out cleaner. */
const CANT_POST = ['logo', 'overlap', 'cut', 'stretched'];

/* Call it before anything is drawn. Returns a function that gives the finished list. */
function watchCard(x) {
  const cols = CARD.W / CELL, rows = CARD.H / CELL, start = x.getTransform(), unit = x.canvas.width / CARD.W, seen = [];
  const small = () => { const c = document.createElement('canvas'); c.width = cols; c.height = rows; return c.getContext('2d', { willReadFrequently: true }); };
  const m = small(), bare = small(), to = t => new DOMMatrix([1 / unit / CELL, 0, 0, 1 / unit / CELL, 0, 0]).multiply(t);
  let open = false; m.setTransform(to(start));
  const real = {}, take = (name, run) => { const f = real[name] = x[name].bind(x); x[name] = (...a) => run(f, a); };
  /* Which cells were painted, and how strongly, 0 to 255 */
  const read = c => {
    const d = c.getImageData(0, 0, cols, rows).data; let l = cols, t = rows, r = -1, b = -1;
    for (let y = 0, i = 3; y < rows; y++) for (let q = 0; q < cols; q++, i += 4) if (d[i] > 12) { if (q < l) l = q; if (q > r) r = q; if (y < t) t = y; if (y > b) b = y; }
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cols, rows); c.restore();
    if (r < 0) return { l: 0, t: 0, w: 0, h: 0, at: [] };
    const w = r - l + 1, h = b - t + 1, at = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let q = 0; q < w; q++) at[y * w + q] = d[((t + y) * cols + l + q) * 4 + 3]; return { l, t, w, h, at };
  };
  const keep = note => { const area = read(m); seen.push({ box: [area.l, area.t, area.w, area.h].map(v => v * CELL), ...note, area }); };
  const shut = () => { if (open) { open = false; keep({ what: 'shape' }); } }; // shapes and lines in a row count as one drawing
  const like = c => { for (const p of ['globalAlpha', 'fillStyle', 'strokeStyle', 'lineWidth', 'lineCap', 'lineJoin', 'font', 'textAlign', 'textBaseline', 'letterSpacing']) c[p] = x[p]; c.setLineDash(x.getLineDash()); };
  /* The same thing with nothing cropping it, to see how much was cut off */
  const whole = (name, a) => { bare.setTransform(to(x.getTransform())); like(bare); bare[name](...a); return read(bare).at.reduce((n, v) => n + v, 0); };
  for (const name of ['save', 'restore', 'beginPath', 'closePath', 'moveTo', 'lineTo', 'arc', 'arcTo', 'ellipse', 'rect', 'roundRect', 'quadraticCurveTo', 'bezierCurveTo', 'translate', 'scale', 'rotate', 'transform', 'clip']) take(name, (f, a) => { if (name === 'clip') shut(); f(...a); m[name](...a); });
  for (const name of ['setTransform', 'resetTransform']) take(name, (f, a) => { f(...a); m.setTransform(to(x.getTransform())); });
  for (const name of ['fill', 'stroke', 'strokeRect']) take(name, (f, a) => { f(...a); like(m); m[name](...a); open = true; });
  take('fillRect', (f, a) => { shut(); f(...a); like(m); m.fillRect(...a); keep({ what: 'block' }); });
  take('fillText', (f, a) => {
    f(...a); if (!String(a[0]).trim()) return; shut();
    const t = x.getTransform(), s = x.measureText(a[0]), k = a[3] && s.width > a[3] ? a[3] / s.width : 1, p = (l, q) => { const o = t.transformPoint({ x: a[1] + l * k, y: a[2] + q }); return [o.x / unit, o.y / unit]; };
    const [l, top] = p(-s.actualBoundingBoxLeft, -s.actualBoundingBoxAscent), [r, b] = p(s.actualBoundingBoxRight, s.actualBoundingBoxDescent), all = whole('fillText', a);
    like(m); m.fillText(...a); keep({ what: 'text', words: String(a[0]), size: parseFloat(x.font.match(/([\d.]+)px/)[1]) * Math.min(Math.abs(t.a), Math.abs(t.d)) * k / unit, box: [l, top, r - l, b - top], all });
  });
  take('drawImage', (f, a) => {
    shut(); f(...a); const [i] = a, iw = i.naturalWidth || i.width, ih = i.naturalHeight || i.height, src = i.src || '', cut = a.length === 9 ? a.slice(1, 5) : [0, 0, iw, ih], put = a.length === 9 ? a.slice(5) : a.length === 5 ? a.slice(1) : [a[1], a[2], iw, ih], t = x.getTransform();
    // The Rockets' white logo and the faded player cutouts are drawings with no address, so their shape says which is which.
    const what = /teamlogos/.test(src) ? 'logo' : /\/brand\//.test(src) ? 'mark' : /headshot/.test(src) ? 'photo' : iw === ih ? 'logo' : 'photo', code = src.match(/(\w+)\.png/)?.[1]?.toUpperCase();
    const at = t.transformPoint({ x: put[0], y: put[1] }), scale = [t.a / unit, t.d / unit], spot = [at.x / unit, at.y / unit, put[2] * scale[0], put[3] * scale[1]], all = what === 'logo' ? whole('drawImage', a) : 0;
    like(m); m.drawImage(...a);
    keep({ what, name: what === 'logo' && typeof teamData === 'function' && teamData(code) ? teamNick(code) : '', faded: x.globalAlpha < .9, all, stretch: Math.abs((spot[2] / spot[3]) / (cut[2] / cut[3])), face: what === 'photo' && a.length < 9 && iw / ih > 1.2 && iw / ih < 1.6 ? faceIn(i, spot) : null });
  });
  return () => { shut(); return seen; };
}
/* Where the face is in a head-and-shoulders cutout: under the hair, down to the chin. Gives [center, middle, half width, half height]. */
function faceIn(i, [left, top, w, h]) {
  if (i.face?.sure) { const f = i.face, tall = Math.min(.66, f.chin - f.top); return [left + f.middle * w, top + (f.chin - tall * .36) * h, tall * .3 * h, tall * .36 * h]; }
  const c = document.createElement('canvas'), q = c.getContext('2d', { willReadFrequently: true }); c.width = 52; c.height = 38; q.drawImage(i, 0, 0, 52, 38);
  let d; try { d = q.getImageData(0, 0, 52, 38).data; } catch { return null; }
  const on = (px, py) => d[(py * 52 + px) * 4 + 3] > 128; let hair = 0; while (hair < 20 && ![...Array(16)].some((_, n) => on(18 + n, hair))) hair++;
  const chin = 25, tall = chin - hair; let sum = 0, n = 0; for (let y = hair; y < hair + tall * .6; y++) for (let px = 10; px < 42; px++) if (on(px, y)) { sum += px + .5; n++; }
  if (!n) return null; return [left + sum / n / 52 * w, top + (chin - tall * .36) / 38 * h, tall * .3 / 52 * w, tall * .36 / 38 * h];
}

/* What's wrong with a finished graphic. Returns [{ type, says }], empty when it's fine.
   wide: trade designs run their columns to the edge, like Jay's own posts, and keep the team's logo faded behind heads and names. */
function checkCard(seen, wide) {
  const { W, H, BOTTOM, MIN } = CARD, L = wide ? 20 : CARD.L, R = wide ? W - 20 : CARD.R, out = [], say = (type, says) => { if (!out.some(p => p.says === says)) out.push({ type, says }); };
  const cell = (a, x, y) => (x < a.l || y < a.t || x >= a.l + a.w || y >= a.t + a.h ? 0 : a.at[(y - a.t) * a.w + x - a.l]), quote = s => `"${s.trim()}"`, pct = n => Math.round(n * 100) + '%';
  /* How much of `a` sits under `list`, 0 to 1. Only cells at least `floor` strong count. */
  const under = (a, floor, list, strong) => { let n = 0, hit = 0; for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) if (a.at[y * a.w + x] >= floor) { n++; if (list.some(b => cell(b, a.l + x, a.t + y) >= strong)) hit++; } return n ? hit / n : 0; };
  const meets = (a, b) => a.l < b.l + b.w && b.l < a.l + a.w && a.t < b.t + b.h && b.t < a.t + a.h;
  const cover = { text: o => `the words ${quote(o.words)}`, photo: () => 'a player photo', block: () => 'a block of color', shape: () => 'a chart', mark: () => 'our own logo', logo: () => 'another logo' };
  const words = seen.filter(o => o.what === 'text' && o.area.w);
  seen.forEach((o, i) => {
    const later = seen.slice(i + 1).filter(b => b.area.w && meets(o.area, b.area));
    if (o.what === 'logo') {
      const name = `The ${o.name || 'team'} logo`, top = Math.max(0, ...o.area.at), hits = later.map(b => [under(o.area, top * .4, [b.area], 45), b]).filter(h => h[0] > .002).sort((a, b) => b[0] - a[0]);
      if (hits.length && !(wide && o.faded)) say('logo', `${name}${o.faded ? ' in the background' : ''} is ${pct(Math.max(.01, under(o.area, top * .4, hits.map(h => h[1].area), 45)))} covered, mostly by ${cover[hits[0][1].what](hits[0][1])}.`);
      const gone = o.all ? 1 - o.area.at.reduce((n, v) => n + v, 0) / o.all : 0; if (gone > .02 && !o.faded) say('cut', `${name} has ${pct(gone)} cut off.`);
      if (Math.abs(o.stretch - 1) > .03) say('stretched', `${name} is stretched.`);
    }
    if (o.what !== 'text') return;
    const [l, t, w, h] = o.box, r = l + w, b = t + h, foot = t > FOOT;
    if (o.size < MIN - .5) say('small', `${quote(o.words)} is only ${Math.round(o.size)} pixels tall. The smallest allowed is ${MIN}.`);
    if (l < L - 4 || r > R + 4 || (b > BOTTOM + 8 && !foot) || b > H - 40) say('edge', `${quote(o.words)} goes outside the safe area on the ${l < L - 4 ? 'left' : r > R + 4 ? 'right' : 'bottom'}.`);
    const hid = under(o.area, 90, later.filter(z => z.what !== 'text').map(z => z.area), 100), gone = o.all ? 1 - o.area.at.reduce((n, v) => n + v, 0) / o.all : 0;
    if (gone > .03) say('cut', `${quote(o.words)} is cut off.`); else if (hid > .03) say('cut', `${quote(o.words)} is partly hidden behind something.`);
    for (const p of seen.slice(0, i)) if (p.face) {
      const [cx, cy, rx, ry] = p.face; let n = 0, on = 0; for (let y = Math.floor((cy - ry) / CELL); y < (cy + ry) / CELL; y++) for (let x = Math.floor((cx - rx) / CELL); x < (cx + rx) / CELL; x++) if (((x * CELL - cx) / rx) ** 2 + ((y * CELL - cy) / ry) ** 2 < 1 && cell(p.area, x, y) > 90) { n++; if (cell(o.area, x, y) > 60) on++; }
      if (n > 30 && on / n > .02) say('face', `${quote(o.words)} is over a player's face.`);
    }
    for (const q of words.slice(0, words.indexOf(o))) {
      const [ql, qt, qw, qh] = q.box, wide = Math.min(r, ql + qw) - Math.max(l, ql), high = Math.min(b, qt + qh) - Math.max(t, qt), twin = q.words === o.words && Math.abs(l - ql) < 8 && Math.abs(t - qt) < 8; // a drop shadow is the same words twice
      if (wide > 3 && high > 3 && !twin) say('overlap', `${quote(q.words)} and ${quote(o.words)} run into each other.`);
    }
  });
  // Empty space: big plain backgrounds and faded logos don't count as something to look at.
  const cols = W / CELL, rows = H / CELL, full = new Uint8Array(cols * rows);
  for (const o of seen) if (o.area.w && !(o.faded && o.what === 'logo') && !(o.what === 'block' && o.box[2] > W * .45 && o.box[3] > 260)) for (let y = 0; y < o.area.h; y++) for (let x = 0; x < o.area.w; x++) if (o.area.at[y * o.area.w + x] > 40) full[(o.area.t + y) * cols + o.area.l + x] = 1;
  const high = new Array(cols).fill(0); let big = [0];
  for (let y = 0; y < rows; y++) { const stack = []; for (let x = 0; x <= cols; x++) { if (x < cols) high[x] = full[y * cols + x] ? 0 : high[x] + 1; const now = x < cols ? high[x] : 0; let from = x; while (stack.length && stack.at(-1)[1] >= now) { const [s, h] = stack.pop(), size = h * (x - s); if (size > big[0]) big = [size, s, y - h + 1, x - s, h]; from = s; } stack.push([from, now]); } }
  if (big[0] > cols * rows / 4) say('empty', `${pct(big[0] / cols / rows)} of the page is one empty area, ${big[2] + big[4] / 2 < rows / 2 ? 'near the top' : 'near the bottom'}.`);
  return out;
}

/* The same graphic at Story size (see stories.js): nothing may sit under Instagram's own buttons, or get too small to read. */
function checkStory(seen, spot = storyPlace(seen)) {
  const out = []; for (const [o, top, bottom] of storyThings(seen)) {
    const name = o.what === 'text' ? `"${o.words.trim()}"` : o.what === 'mark' ? 'Our own logo' : o.what === 'logo' ? `The ${o.name || 'team'} logo` : "A player's face", a = spot.y + top * spot.s, b = spot.y + bottom * spot.s;
    if (a < STORY.TOP - 2 || b > STORY.BOTTOM + 2) out.push({ type: 'story', says: `${name} is under Instagram's buttons at the ${a < STORY.TOP - 2 ? 'top' : 'bottom'} of the Story.` });
    if (o.what === 'text' && o.size * spot.s < 24) out.push({ type: 'story', says: `${name} is too small to read on the Story.` });
  }
  return out;
}

/* The Story of a finished graphic, looked over first. Trades draw themselves and come with no list, so stories.js keeps the whole trade in the clear. */
function checkedStory(canvas) {
  if (CHECK.on && checkStory(canvas.seen).length) throw Object.assign(new Error("This one doesn't fit a Story. Use the post size."), { friendly: true });
  return storyCard(canvas);
}

/* The same drawing tools with every word about an eighth smaller, for the second try. */
function smallerKit(k) {
  const fit = k.fit, done = new Set();
  k.fit = (words, max, size, small) => { const s = fit(words, max, done.has(size) || size <= CARD.MIN ? size : Math.max(CARD.MIN, size * .88), small); done.add(s); return s; };
  return k;
}
/* Draws a graphic and checks it. If something's off it tries once more with smaller words. If a logo or a word still can't be seen, it isn't handed out. */
async function checkedCard(paint) {
  const draw = async smaller => {
    let list; const watched = k => { list = watchCard(k.x); return paint(smaller ? smallerKit(k) : k); }; watched.watched = true;
    const canvas = await newCard(watched); let problems = []; try { problems = checkCard(canvas.seen = list(), paint.wide); } catch (e) { console.warn('Graphic check failed', e); } return { canvas, problems };
  };
  const bad = d => d.problems.filter(p => CANT_POST.includes(p.type)).length * 100 + d.problems.length;
  let best = await draw(false); CHECK.last = best.problems;
  if (CHECK.on && best.problems.length) { const second = await draw(true); if (bad(second) < bad(best)) best = second; }
  if (CHECK.on && bad(best) >= 100) { console.warn(best.problems.map(p => p.says).join('\n')); throw Object.assign(new Error("This one didn't come out clean, so we held it back. Try a shorter headline or another option."), { friendly: true }); }
  return best.canvas;
}
