/* Turns a drawing into a video, right in the visitor's browser. Nothing is uploaded and nothing is downloaded to do it.
     const { blob } = await makeVideo(draw, seconds, 1080, 1920);
   draw(context, t) paints one whole frame, with t running from 0 (first frame) to 1 (last). It can't wait for anything, so load photos and fonts first.
   Instagram takes MP4 with H.264 inside and turns WebM away, so a browser that can only make WebM counts as one that can't.
   Two ways to make one. Newer phones hand us each finished frame, so none get dropped however busy the phone is, and we wrap them as an MP4 here.
   Older ones can only record the drawing while it plays. The designs are in reels.js. The window around it is at the bottom. */
const VIDEO = { FPS: 30, BITS: 10e6, CODECS: ['avc1.640028', 'avc1.4d0028', 'avc1.42e028'], config: null };
const VIDEO_NO = "This browser can't make a video Instagram will take. Try this page in Safari or Chrome.";
/* Can this browser hand us frames? Asked once as the page loads, because the answer takes a moment. */
VIDEO.asked = (async () => {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return;
  for (const codec of VIDEO.CODECS) try { const config = { codec, width: 1080, height: 1920, bitrate: VIDEO.BITS, framerate: VIDEO.FPS, latencyMode: 'quality', avc: { format: 'avc' } }; if ((await VideoEncoder.isConfigSupported(config)).supported) { VIDEO.config = config; return; } } catch {}
})();
/* The kind of file it will record while playing, or '' when Instagram wouldn't take it. */
function recordType() { try { return HTMLCanvasElement.prototype.captureStream && [...VIDEO.CODECS, 'avc1'].map(c => 'video/mp4;codecs=' + c).find(t => MediaRecorder.isTypeSupported(t)) || ''; } catch { return ''; } }
const canMakeVideo = () => !!(VIDEO.config || recordType());

/* canvas: draw on this one, so people can watch it being made. onProgress(0 to 1). alive(): return false to give up quietly (the result is null).
   Hands back { blob, frames, want }: how many frames were drawn, and how many a perfect run has. */
async function makeVideo(draw, seconds, width, height, { canvas = document.createElement('canvas'), onProgress = () => {}, alive = () => true, way = '' } = {}) {
  await VIDEO.asked; if (!canMakeVideo()) throw miss(VIDEO_NO);
  canvas.width = width; canvas.height = height; const x = canvas.getContext('2d', { alpha: false }), want = Math.round(seconds * VIDEO.FPS);
  const job = { canvas, want, seconds, alive, onProgress, frame(i) { x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.fillStyle = '#000'; x.fillRect(0, 0, width, height); draw(x, i / (want - 1)); onProgress(i / (want - 1)); } };
  if (VIDEO.config && way !== 'record') try { return await encodeVideo(job); } catch (e) { if (e.friendly || !recordType()) throw e; }
  return recordVideo(job);
}

async function encodeVideo({ canvas, want, alive, frame }) {
  const { width, height } = canvas, step = 1e6 / VIDEO.FPS, chunks = []; let about = null, broke = null;
  const enc = new VideoEncoder({ output(c, meta) { const data = new Uint8Array(c.byteLength); c.copyTo(data); chunks.push({ data, key: c.type === 'key', at: Math.round(c.timestamp / step) }); about ||= meta?.decoderConfig; }, error: e => { broke = e; } });
  try {
    enc.configure({ ...VIDEO.config, width, height });
    for (let i = 0; i < want; i++) {
      if (!alive()) return null; frame(i);
      const f = new VideoFrame(canvas, { timestamp: Math.round(i * step), duration: Math.round(step) }); enc.encode(f, { keyFrame: i % VIDEO.FPS === 0 }); f.close();
      do await new Promise(r => setTimeout(r)); while (enc.encodeQueueSize > 2 && !broke); // lets the screen keep up, and stops frames piling up in memory
      if (broke) throw broke;
    }
    await enc.flush(); if (broke) throw broke; if (!alive()) return null;
    if (chunks.length !== want || !about?.description) throw new Error('Frames went missing');
    const d = about.description, avcC = ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength) : new Uint8Array(d);
    return { blob: new Blob(wrapVideo(chunks, { width, height, avcC, color: about.colorSpace }), { type: 'video/mp4' }), frames: want, want };
  } finally { if (enc.state !== 'closed') enc.close(); }
}
/* The plainest MP4 there is: one video track, a steady frame rate, and the table of contents first, which is what upload checks look for.
   chunks: [{ data, key, at }] in the order they came out. at is which frame it shows. Returns the parts for a Blob. */
function wrapVideo(chunks, { width, height, avcC, color, fps = VIDEO.FPS }) {
  const n4 = v => [v >>> 24 & 255, v >>> 16 & 255, v >>> 8 & 255, v & 255], n2 = v => [v >>> 8 & 255, v & 255], text = t => [...t].map(c => c.charCodeAt(0)), zeros = n => Array(n).fill(0);
  const box = (name, ...body) => { const b = body.flat(); return [...n4(b.length + 8), ...text(name), ...b]; }, full = (name, flags, ...body) => box(name, n4(flags), ...body), list = (name, rows) => full(name, 0, n4(rows.length), rows.flatMap(r => r.flatMap(n4)));
  const scale = 90000, each = scale / fps, long = chunks.length * each, grid = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].flatMap(n4), late = Math.max(0, ...chunks.map((c, i) => i - c.at)), shift = chunks.map((c, i) => [1, (c.at - i + late) * each]);
  const code = (map, v) => map[v] || 2, colr = color?.matrix ? box('colr', text('nclx'), n2(code({ bt709: 1, bt470bg: 5, smpte170m: 6 }, color.primaries)), n2(code({ bt709: 1, smpte170m: 6, 'iec61966-2-1': 13 }, color.transfer)), n2(code({ bt709: 1, bt470bg: 5, smpte170m: 6 }, color.matrix)), color.fullRange ? 128 : 0) : [];
  const avc1 = box('avc1', zeros(6), n2(1), zeros(16), n2(width), n2(height), n4(0x480000), n4(0x480000), n4(0), n2(1), zeros(32), n2(24), n2(65535), box('avcC', [...avcC]), colr);
  const moov = from => box('moov', full('mvhd', 0, n4(0), n4(0), n4(scale), n4(long), n4(0x10000), n2(0x100), zeros(10), grid, zeros(24), n4(2)), box('trak',
    full('tkhd', 3, n4(0), n4(0), n4(1), n4(0), n4(long), zeros(16), grid, n4(width * 65536), n4(height * 65536)), box('mdia', full('mdhd', 0, n4(0), n4(0), n4(scale), n4(long), n2(0x55c4), n2(0)), full('hdlr', 0, n4(0), text('vide'), zeros(12), text('Video'), 0), box('minf',
      full('vmhd', 1, zeros(8)), box('dinf', full('dref', 0, n4(1), full('url ', 1))), box('stbl', full('stsd', 0, n4(1), avc1), list('stts', [[chunks.length, each]]), list('stss', chunks.flatMap((c, i) => (c.key ? [[i + 1]] : []))), late ? list('ctts', shift) : [],
        list('stsc', [[1, chunks.length, 1]]), full('stsz', 0, n4(0), n4(chunks.length), chunks.flatMap(c => n4(c.data.length))), list('stco', [[from]]))))));
  const ftyp = box('ftyp', text('isom'), n4(512), text('isomiso2avc1mp41')), start = ftyp.length + moov(0).length + 8, size = chunks.reduce((n, c) => n + c.data.length, 0);
  return [new Uint8Array([...ftyp, ...moov(start), ...n4(size + 8), ...text('mdat')]), ...chunks.map(c => c.data)];
}

/* A browser can promise H.264 and record something else, so look inside the finished file. bytes: a Uint8Array */
function videoInside(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), word = at => String.fromCharCode(...bytes.subarray(at, at + 4));
  if (bytes.length < 16 || word(4) !== 'ftyp') return '';
  for (let at = 0; at + 8 <= bytes.length;) {
    let size = v.getUint32(at); if (size === 1 && at + 16 <= bytes.length) size = Number(v.getBigUint64(at + 8)); if (size === 0) size = bytes.length - at; if (size < 8) return '';
    if (word(at + 4) === 'moov') { for (let i = at; i < Math.min(at + size, bytes.length) - 4; i++) if (/^(avc1|hvc1)$/.test(word(i))) return word(i); return ''; }
    at += size;
  }
  return '';
}

/* Real time: a 7 second video takes 7 seconds. */
async function recordVideo({ canvas, want, seconds, alive, frame }) {
  const step = 1000 / VIDEO.FPS; frame(0); // a slow first frame happens now, not on tape
  const stream = canvas.captureStream(), rec = new MediaRecorder(stream, { mimeType: recordType(), videoBitsPerSecond: VIDEO.BITS }), parts = [];
  try {
    let frames = 1; const ended = new Promise((done, fail) => { rec.ondataavailable = e => { if (e.data?.size) parts.push(e.data); }; rec.onstop = done; rec.onerror = e => fail(e.error || new Error('Recorder stopped')); });
    const began = new Promise(done => { rec.onstart = done; setTimeout(done, 1000); });
    rec.start(); await Promise.race([began, ended]); frame(0);
    const quit = await Promise.race([ended.then(() => 'stopped'), new Promise(done => {
      const start = performance.now(); let last = 0;
      const tick = now => {
        if (!alive()) return done('left'); if (document.hidden) return done('hidden');
        const at = now - start, i = Math.min(want - 1, Math.floor((at + 4) / step)); // 4ms of slack, so a frame that shows up a hair early isn't skipped
        if (i > last) { last = i; frames++; try { frame(i); } catch (e) { return done(e); } }
        if (at >= seconds * 1000) return done(''); requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick); document.addEventListener('visibilitychange', () => { if (document.hidden) done('hidden'); }, { once: true });
    })]);
    if (quit === 'left') return null;
    if (quit === 'hidden') throw miss('Keep this page open while the video is being made. Try it again.');
    if (quit) throw quit instanceof Error ? quit : new Error('Recorder stopped');
    rec.stop(); await ended;
    const blob = new Blob(parts, { type: 'video/mp4' }); if (!alive()) return null;
    if (!videoInside(new Uint8Array(await blob.arrayBuffer()))) throw miss(VIDEO_NO);
    return { blob, frames, want };
  } finally { if (rec.state !== 'inactive') try { rec.stop(); } catch {} stream.getTracks().forEach(t => t.stop()); }
}

/* The window. A graphic that also has a video carries `video`, a function that gets { draw, seconds, name } ready. */
const videoMaker = spec => (!spec.video ? '' : canMakeVideo() ? '<button class="plain" id="video-make">Make a video</button>' : `<p class="note">${VIDEO_NO}</p>`);
/* A button for any page. It opens the graphic window with the video already under way. Nothing shows where videos can't be made. */
const videoButton = (kind, args = {}) => (canMakeVideo() ? `<button class="make" data-video="${esc(kind)}" data-args="${esc(JSON.stringify(args))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h12v12H3zM15 11l6-4v10l-6-4"/></svg>Make a video</button>` : '');
const videoName = name => fileName(name).replace(/png$/, 'mp4');

async function openVideo() {
  const run = ++MAKE.run, spec = MAKE.spec, alive = () => run === MAKE.run && !!$('#card-view') && $('#dialog').open; $('#card-view').classList.add('filming');
  $('#card-frame').innerHTML = '<p class="wait">Getting it ready</p>'; $('#card-save').innerHTML = '';
  try {
    const v = await spec.video(); if (!alive()) return;
    $('#card-frame').innerHTML = '<canvas id="video-live" role="img" aria-label="Your video being made"></canvas>';
    $('#card-save').innerHTML = `<progress id="video-bar" max="1" value="0" aria-label="Making your video"></progress><p class="note" role="status">Making it. Keep this page open.</p>`;
    const made = await makeVideo(v.draw, v.seconds, 1080, 1920, { canvas: $('#video-live'), alive, onProgress: n => { const bar = $('#video-bar'); if (bar) bar.value = n; } }); if (!made || !alive()) return;
    if (MAKE.url) URL.revokeObjectURL(MAKE.url); Object.assign(MAKE, { blob: made.blob, file: videoName(v.name), url: URL.createObjectURL(made.blob) });
    const can = canSave(made.blob), rough = made.frames < made.want * .7;
    $('#card-frame').innerHTML = `<video src="${MAKE.url}" aria-label="Your video" autoplay muted loop playsinline controls></video>`;
    $('#card-save').innerHTML = `<button class="make" id="card-download">${can.button}</button>${saveMore(can)}<button class="plain" id="video-back">Back to the picture</button><p class="note" id="card-say" role="status">${rough ? 'Your phone was busy, so it may look choppy. <button class="plain" id="video-make">Make it again</button>' : can.note}</p>`;
  } catch (e) { if (alive()) { cardFailed(e.friendly ? e : miss("That video didn't work. Try it again.")); $('#card-save').innerHTML = `${e.message === VIDEO_NO ? '' : '<button class="make" id="video-make">Try again</button>'}<button class="plain" id="video-back">Back to the picture</button>`; } }
}
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'video-make') openVideo();
  else if (b.id === 'video-back') openGraphic(MAKE.kind, MAKE.args);
  else if (b.dataset.video) { await openGraphic(b.dataset.video, JSON.parse(b.dataset.args)); if (MAKE.spec?.video && MAKE.kind === b.dataset.video && $('#card-view')) openVideo(); }
});
