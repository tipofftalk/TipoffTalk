/* The Story size of any graphic: 1080 x 1920, with the whole 3:4 graphic inside and its team colors carried above and below.
   storyCard(canvas)     takes a finished graphic and returns a new canvas. canvas.seen (from card-check.js) says where the words and logos are.
   storySpot(top, bottom) where the graphic goes, so nothing between those two heights sits under Instagram's own buttons.
   checkStory in card-check.js looks the result over. */
const STORY = { W: 1080, H: 1920, TOP: 250, BOTTOM: 1580 }; // Instagram's name bar is above TOP, its reply box is below BOTTOM

/* Dead center when that's safe, or as close to it as the words allow. Only a graphic too tall for the space gets smaller. */
function storySpot(top, bottom) {
  const fits = (STORY.BOTTOM - STORY.TOP) / (bottom - top), s = fits >= 1 ? 1 : Math.min(fits, .97), high = STORY.TOP - top * s, low = STORY.BOTTOM - bottom * s;
  return { s, x: STORY.W * (1 - s) / 2, y: Math.max(high, Math.min(low, (STORY.H - CARD.H * s) / 2)) };
}
/* What has to stay clear: words, logos and faces, each with its top and bottom. Backgrounds and shoulders can run anywhere. */
const storyThings = seen => (seen || []).flatMap(o => (o.face ? [[o, o.face[1] - o.face[3], o.face[1] + o.face[3]]] : ['text', 'logo', 'mark'].includes(o.what) && o.box[3] ? [[o, o.box[1], o.box[1] + o.box[3]]] : []));
/* With no list, the whole graphic counts. */
function storyPlace(seen) {
  const all = storyThings(seen); if (!all.length) return storySpot(32, CARD.H); // our logo starts at 32 on trades, and their team logos run to the very bottom
  return storySpot(Math.max(0, Math.min(...all.map(o => o[1]))), Math.min(CARD.H, Math.max(...all.map(o => o[2]))));
}

function storyCard(canvas) {
  const { W, H } = STORY, { s, x: left, y: top } = storyPlace(canvas.seen), tall = CARD.H * s, end = top + tall, out = document.createElement('canvas'); out.width = W; out.height = H;
  const x = out.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#050505'; x.fillRect(0, 0, W, H);
  // A small copy, to read the colors along the edges
  const c = document.createElement('canvas'), q = c.getContext('2d', { willReadFrequently: true }); c.width = 54; c.height = 72; q.imageSmoothingQuality = 'high'; q.drawImage(canvas, 0, 0, 54, 72);
  const d = q.getImageData(0, 0, 54, 72).data, at = (px, py) => [0, 1, 2].map(i => d[(py * 54 + px) * 4 + i]), dark = v => Math.max(...v) < 20, black = row => dark(at(0, row)) && dark(at(53, row));
  // One row of the graphic, stretched up or down so its colors keep going
  const carry = (row, from, to) => x.drawImage(canvas, 0, row, canvas.width, 1, left, from, W * s, to - from);
  const fade = (from, to, inner, outer) => { const g = x.createLinearGradient(0, from, 0, to); g.addColorStop(0, inner); g.addColorStop(1, outer); return g; };
  if (s < 1) { // too tall for the space, like a trade: it sits on its own team colors with a white line around it, the same white line trades already use between teams
    carry(1, 0, H); [[0, 0], [W - left, 53]].forEach(([l, px]) => { x.fillStyle = `rgb(${at(px, 0)})`; x.fillRect(l, 0, left, H); });
    x.fillStyle = '#fff'; x.fillRect(left - 8, top - 8, W * s + 16, tall + 16);
  } else if (!black(0)) {
    carry(1, 0, top + 1);
    if (!black(71)) carry(canvas.height - 2, end - 1, H);
    else { carry(1, end - 1, H); x.fillStyle = fade(end, H, 'rgba(5,5,5,1)', 'rgba(5,5,5,.25)'); x.fillRect(0, end - 1, W, H - end + 1); } // ends in black, so the colors come back below it
  } else { // a list on black: the first and last rows lend their colors
    const rows = (canvas.seen || []).filter(o => o.what === 'block' && o.box[2] > 500 && o.box[3] > 30 && o.box[1] > 200).map(o => o.box), ends = [Math.min, Math.max].map(f => f(...rows.map(b => b[1])));
    // Read at the top corner of the row, where a player's shoulder can't be in the way
    if (rows.length) [[top, 0], [end, H]].forEach(([from, to], n) => [0, 53].forEach((px, i) => { x.fillStyle = fade(from, to, '#000', `rgb(${at(px, Math.ceil(ends[n] / 20))})`); x.fillRect(i * W / 2, Math.min(from, to), W / 2, Math.abs(to - from)); }));
  }
  x.drawImage(canvas, left, top, W * s, tall); return out;
}
