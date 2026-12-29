/* Where a player's head is in his photo, so a name never lands on his chin and his hair never gets cut off.
   It measures the picture: the see-through background gives the outline, and the change in shade under the jaw or beard gives the chin.
   It doesn't know who anyone is, and nothing leaves the browser. Everything is a fraction of the photo, 0 at the top or left, 1 at the bottom or right. */

/* For a photo the browser won't let us read (cdn.nba.com direct) or one that isn't a cutout. The chin is on the low side, so a name still clears it.
   /api/headshot and a.espncdn.com can both be read, as long as the picture was loaded with crossOrigin = 'anonymous'. */
const FACE_GUESS = { top: 0, chin: .7, left: .3, right: .7, middle: .5, sure: false };
const facesSeen = new WeakMap();

/* facePlace(image) gives { top, chin, left, right, middle, sure }: top of the hair, bottom of the chin or beard, the sides of the head with its hair,
   the line down the middle of the face, and whether it was measured (true) or is the guess above. */
function facePlace(image) {
  if (!image) return FACE_GUESS;
  const src = image.currentSrc || image.src || '', known = facesSeen.get(image); if (known?.src === src) return known.face; // a missing photo swaps itself for the backup
  let found = null; const wide = (image.naturalWidth || image.width) / (image.naturalHeight || image.height);
  if (wide > 1.25 && wide < 1.5) try {
    const c = document.createElement('canvas'), W = c.width = 260, H = c.height = 190, x = c.getContext('2d', { willReadFrequently: true });
    x.imageSmoothingQuality = 'high'; x.drawImage(image, 0, 0, W, H); found = findFace(x.getImageData(0, 0, W, H).data, W, H);
  } catch {} // the site it came from doesn't allow reading it
  const face = found || FACE_GUESS; facesSeen.set(image, { src, face }); return face;
}

/* The measuring itself, on plain pixels (red, green, blue, see-through, over and over). null when it doesn't look like a head and shoulders cutout. */
function findFace(d, W, H) {
  const on = (x, y) => d[(y * W + x) * 4 + 3] > 128, row = n => Math.round(n * H), mean = l => l.reduce((n, v) => n + v, 0) / l.length;
  let top = 0; const count = y => { let n = 0; for (let x = row(.4); x < W - row(.4); x++) if (on(x, y)) n++; return n; };
  while (top < H && count(top) < 6) top++;
  if (top > row(.4) || on(2, 2) || on(W - 3, 2)) return null; // no head up there, or a photo with its background still on
  // Out from the middle to the edge of him, on one row
  const span = (y, from) => { let l = from, r = from; if (!on(from, y)) return null; while (l > 0 && on(l - 1, y)) l--; while (r < W - 1 && on(r + 1, y)) r++; return [l, r]; };
  const mids = []; for (let y = row(.35); y < row(.62); y++) { const s = span(y, W >> 1); if (s) mids.push((s[0] + s[1]) / 2); }
  if (!mids.length) return null;
  const mid = Math.round(Math.min(W * .6, Math.max(W * .4, mids.sort((a, b) => a - b)[mids.length >> 1])));
  // The outline narrows from the jaw to the neck. The lower that happens, the lower his chin.
  const size = y => { const s = span(y, mid); return s ? s[1] - s[0] + 1 : W; }; let neck = row(.5); for (let y = neck; y < row(.79); y++) if (size(y) < size(neck)) neck = y;
  let jaw = row(.42); while (jaw < neck && size(jaw) > size(neck) * 1.06) jaw++;
  const likely = .655 + .5 * (Math.min(.72, Math.max(.5, jaw / H)) - .53);
  // Then the changes in shade near there, down a strip through the middle: beard to skin, or a lit chin to the shadow under it.
  // Lips and the top of a beard change shade too, so it takes the lowest of the strong ones.
  const shade = [], strong = new Array(H).fill(0); for (let y = 0; y < H; y++) { const l = []; for (let x = mid - 12; x <= mid + 12; x++) { const i = (y * W + x) * 4; l.push(d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11); } shade.push(l.sort((a, b) => a - b)[12]); }
  for (let y = row(.47); y < row(.8); y++) {
    const above = mean(shade.slice(y - 5, y)), below = mean(shade.slice(y, y + 5)), change = (below - above) / (Math.max(above, below) + 25);
    strong[y] = Math.max(change, change * -.7) * Math.exp(-(((y / H - likely) / .09) ** 2) / 2);
  }
  const best = Math.max(...strong), sure = best >= .06; let at = Math.min(row(.8), strong.indexOf(best) + row(.09));
  while (at > 0 && !(strong[at] >= best * .65 && strong[at] >= strong[at - 1] && strong[at] >= strong[at + 1])) at--;
  // Still nearly black under it means the beard goes on, so follow it to where it ends
  const skin = shade.slice(row(.26), row(.53)).sort((a, b) => a - b)[Math.floor(H * .21)], dark = (y, n) => mean(shade.slice(y, y + 6)) < skin * n;
  if (sure && dark(at, .25)) while (at < row(.88) && dark(at, .4)) at++;
  const chin = sure ? at / H : Math.max(.68, likely);
  let left = W, right = 0; for (let y = top; y < row(chin - .1); y++) { const s = span(y, mid); if (s) { left = Math.min(left, s[0]); right = Math.max(right, s[1] + 1); } }
  return { top: top / H, chin, left: left / W, right: right / W, middle: mid / W, sure };
}

/* ESPN leaves more room around the same picture, so his face comes out smaller. This evens that out, and anything else that's shot from far away. */
const faceZoom = (image, f) => (/espncdn/.test(image?.src || '') ? 1.15 : f.sure && f.chin - f.top < .48 ? .6 / (f.chin - f.top) : 1);

/* Where to draw a cutout so the words under it stay off his chin. Works in the 1080 x 1440 design.
     faceSpot(image, { name, height, center, roof, clear, wide })
   name:   the top of the words under him. His chin ends at least 24 above that, plus a bit more for how far off the measuring can be.
   height: how tall to draw the photo. It only gets smaller, when his head wouldn't fit under `roof` or inside `wide`.
   center: the middle of his face, left to right.
   clear:  move him right until his whole head is past here, for words beside him, but never off the edge.
   wide:   the room there is for his head, side to side.
   Gives { left, top, width, height, center, bottom, chin, from, to }. left to height go straight into drawImage. from and to are where a fade can start and
   finish without touching his face, as fractions of the photo, for k.photo(image, spot.center, spot.bottom, spot.height, spot). */
const faceSpot = (image, words) => faceSpots([image], [words])[0];

/* The same for players beside each other. If one has to be smaller, they all are. Players with the same `name` get their chins on one line. */
function faceSpots(images, words) {
  const all = images.map((image, i) => { const f = facePlace(image), w = { roof: 24, center: 540, clear: 0, wide: 1080, ...words[i] }, zoom = faceZoom(image, f), shape = image ? (image.naturalWidth || image.width) / (image.naturalHeight || image.height) : 1;
    const fits = Math.min((w.name - w.roof - 24) / (f.chin - f.top + .03), w.wide / ((f.right - f.left) * shape)) / zoom;
    return { image, f, w, zoom, shape, most: image ? Math.min(w.height, fits) : Infinity }; });
  const share = Math.min(...all.map(a => a.most / a.w.height));
  return all.map(({ image, f, w, zoom, shape }) => {
    if (!image) return null;
    const height = w.height * share * zoom, width = height * shape, chin = w.name - 24 - height * .03;
    const left = Math.min(Math.max(w.center - f.middle * width, w.clear - f.left * width), Math.max(1072 - f.right * width, w.center - f.middle * width)), top = chin - f.chin * height;
    return { left, top, width, height, center: left + width / 2, bottom: top + height, chin, from: Math.min(.8, f.chin + .01), to: .97 };
  });
}

/* On the pages: tells the style sheet where the head is, for the photos that have words right beside or under them. Unmeasured photos keep the plain position. */
if (typeof document !== 'undefined') document.addEventListener('load', async e => {
  const i = e.target; if (!i.matches?.('.pl-top > .cutout, .pl-age .cutout')) return;
  let f = facePlace(i);
  // ESPN lets us read its photos, but only if we ask for them that way
  if (!f.sure && /espncdn/.test(i.currentSrc)) { const src = i.currentSrc, copy = new Image(); copy.crossOrigin = 'anonymous'; copy.src = src; try { await copy.decode(); } catch { return; } if (i.currentSrc !== src) return; f = facePlace(copy); }
  i.classList.toggle('placed', f.sure);
  if (f.sure) for (const [name, v] of [['zoom', faceZoom(i, f)], ['chin', f.chin], ['wide', f.right - f.left], ['mid', (f.left + f.right) / 2]]) i.style.setProperty('--' + name, v.toFixed(3));
}, true);
