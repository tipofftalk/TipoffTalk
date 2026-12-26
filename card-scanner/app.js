{
const $ = id => document.getElementById(id);
// Text always goes in as text nodes, so nothing read off a photo can become markup.
const h = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k in e && !k.startsWith("aria")) e[k] = v; else if (v != null) e.setAttribute(k, v);
  }
  e.append(...kids.flat().filter(k => k != null && k !== false));
  return e;
};
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem("bps-" + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem("bps-" + k, JSON.stringify(v)); } catch {} },
};
let ix = null, money = store.get("currency", "CAD"), fee = store.get("fee", 13);
let scans = [], cur = null, items = store.get("items", {}), save = null, order = store.get("order", "new");

/* ---------- money and labels ---------- */
const rate = () => money === "CAD" ? (ix?.data.cad || 1) : 1;
const fmt = v => (v < 0 ? "−$" : "$") + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const show = usd => fmt(usd * rate());
// Two kinds of card: r/f points at a row in prices.json, web holds one priced from recent sales.
const priceOf = (r, f) => { const p = r?.c[6][f]; return p ? p[1] || p[2] : 0; };
const setName = r => r.set[0].replace(/^[A-Z0-9&.a-z-]{1,8}: /, "").replace(" - ", " ");
const finName = (r, f) => r.c[6][f] ? ix.data.finishes[r.c[6][f][0]].replace(" Holofoil", " holo").replace("Holofoil", "Holo").replace("Normal", "Non-holo") : "";
const join = (...a) => a.flat().filter(Boolean).join(" · ");
const detail = (r, f) => join(setName(r), r.c[3], finName(r, f), { JP: "Japanese", LO: "Lorcana" }[r.lang]);
const hash = n => n && !/^#/.test(n) ? "#" + n : n;
const version = c => c.pick >= 0 && c.quote ? c.quote.versions[c.pick].name : c.web.parallel;
const webDetail = c => join(c.web.set, c.web.insert, hash(c.web.number), version(c), c.web.serial, c.web.tags, c.web.slab);
const label = c => c.r ? c.r.c[2] : c.web?.name || c.web?.typed || "Unknown card";
const about = c => c.r ? detail(c.r, c.f) : webDetail(c) || "Details not read yet";
const worthOf = c => c.r ? priceOf(c.r, c.f) : c.quote ? (c.pick >= 0 ? c.quote.versions[c.pick].price : c.quote.value) : 0;
const isSure = c => c.r ? c.sure : !!c.quote?.sure || c.pick >= 0;
const busyWeb = c => c.state === "wait" || c.state === "checking";
let toastTimer;
const toast = t => { $("toast").textContent = t; $("toast").hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => $("toast").hidden = true, 2600); };
const copy = async (text, done) => { try { await navigator.clipboard.writeText(text); toast(done); } catch { toast("Copying is blocked here"); } };

/* ---------- photo handling ---------- */
const canvas = (w, h_) => Object.assign(document.createElement("canvas"), { width: Math.round(w), height: Math.round(h_) });
const jpeg = (c, q = .86) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error("encode")), "image/jpeg", q));
function region(src, x, y, w, hh, maxSide) {
  const k = Math.min(1, maxSide / Math.max(w, hh)), c = canvas(w * k, hh * k);
  c.getContext("2d").drawImage(src, x, y, w, hh, 0, 0, c.width, c.height);
  return c;
}
async function decode(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    // 12 megapixels is a normal phone photo and the most a phone canvas holds comfortably.
    const k = Math.min(1, 4032 / Math.max(img.naturalWidth, img.naturalHeight), Math.sqrt(12.2e6 / (img.naturalWidth * img.naturalHeight)));
    const c = canvas(img.naturalWidth * k, img.naturalHeight * k);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally { URL.revokeObjectURL(url); }
}
const box = (q, w, h_, pad = 0) => {
  const xs = [q[0], q[2], q[4], q[6]], ys = [q[1], q[3], q[5], q[7]];
  const x0 = Math.max(0, Math.min(...xs) - pad), y0 = Math.max(0, Math.min(...ys) - pad);
  const x1 = Math.min(1000, Math.max(...xs) + pad), y1 = Math.min(1000, Math.max(...ys) + pad);
  return [x0 * w / 1000, y0 * h_ / 1000, Math.max(1, (x1 - x0) * w / 1000), Math.max(1, (y1 - y0) * h_ / 1000)];
};

/* ---------- asking Claude ---------- */
const WHY = {
  not_granted: "Claude wasn't allowed to read the photo. Reload the page to be asked again.",
  sampling_disabled: "Claude isn't available on this account.",
  images_unavailable: "This view can't send photos to Claude. Open the page in the Claude app or on claude.ai.",
  rate_limited: "Too many scans for now. Wait a bit, then try again.",
  session_expired: "Sign in to Claude again, then rescan.",
  image_rejected: "That photo couldn't be read. Try another one.",
  refused: "Claude declined that photo. Try another one.",
  web_search_unavailable: "This view can't search the web, so sports and Disney prices can't be looked up here. Open the page on claude.ai in your browser instead.",
  none: "Scanning needs this page open in the Claude app or on claude.ai, signed in. Card lookup still works.",
};
// Named to match the reference; anything unavailable falls back to the default tier.
const BRAIN = { model: "claude-opus-5-6", effort: "medium", modelTier: "default" };

const sampleReady = window.claude?.use ? window.claude.use("sample").catch(() => null) : Promise.resolve(null);

/* ---------- prices from recent sales ---------- */
const median = a => { const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
const num = v => { const n = typeof v === "string" ? Number(v.replace(/[$,]/g, "")) : Number(v); return Number.isFinite(n) && n > 0 ? n : 0; };
const list = v => Array.isArray(v) ? v.filter(x => x && typeof x === "object") : [];
const word = (v, n = 90) => typeof v === "string" || typeof v === "number" ? String(v).trim().slice(0, n) : "";
const usd = x => { const cur = word(x.cur).toUpperCase() || "USD"; return cur === "USD" ? num(x.price) : cur === "CAD" ? num(x.price) / (ix?.data.cad || 1.4) : 0; };
const site = u => { try { const x = new URL(u); return x.protocol === "https:" ? x.hostname.replace(/^www\./, "") : ""; } catch { return ""; } };
function toQuote(a) { // the arithmetic happens here, from the individual prices, not in Claude's answer
  const seen = x => ({ price: usd(x), date: /^\d{4}-\d\d(-\d\d)?$/.test(x.date) ? x.date : "", url: site(x.url) ? x.url : "", site: word(x.site, 40) });
  const pick = v => list(v).map(seen).filter(x => x.price);
  const named = v => list(v).map(x => ({ name: word(x.name, 60), price: num(x.price) })).filter(x => x.name && x.price).slice(0, 8);
  const sales = pick(a.sales).sort((x, y) => y.date.localeCompare(x.date)).slice(0, 8), guides = pick(a.guides).slice(0, 4), asks = pick(a.asks).slice(0, 4);
  const yearAgo = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10), fresh = sales.filter(x => x.date >= yearAgo);
  const used = fresh.length >= 2 ? fresh : sales, P = v => v.map(x => x.price);
  let value = 0, basis = "";
  if (used.length >= 2) { value = median(P(used)); basis = `Middle of ${used.length} sales`; }
  else if (used.length || guides.length) { value = median([...P(used), ...P(guides)]); basis = used.length && guides.length ? "1 sale and a price guide" : used.length ? "Only 1 sale found" : guides.length > 1 ? `Middle of ${guides.length} price guides` : "One price guide"; }
  else if (asks.length) { value = Math.min(...P(asks)); basis = "Asking price only, no sales found"; }
  if (a.match === "none") value = 0;
  const all = P(used.length || guides.length ? [...used, ...guides] : asks);
  return { value, basis, lo: value ? Math.min(...all) : 0, hi: value ? Math.max(...all) : 0, sales, guides, asks, versions: named(a.versions), graded: named(a.graded),
    why: word(a.why, 300), doubt: a.sure === false ? word(a.doubt, 200) || "Check the year, set and version against your card." : "", close: a.match === "close", sure: a.match === "exact" && a.sure !== false && used.length + guides.length >= 1, at: Date.now() };
}
function settle(c, a) {
  const k = a.card || {};
  for (const f of ["game", "name", "set", "insert", "parallel", "number"]) { const v = word(k[f]); if (v && (a.match !== "none" || !c.web[f])) c.web[f] = v; }
  if (c.web.name) delete c.web.typed;
  c.quote = toQuote(a); c.pick = -1; c.state = c.quote.value ? "done" : "none";
}
const ask = c => { const w = c.web, o = {}; for (const f of ["typed", "game", "name", "set", "insert", "parallel", "number", "serial", "tags", "slab", "note", "text", "lang"]) if (w[f] || (!w.typed && /^(insert|parallel|number)$/.test(f))) o[f] = w[f] || ""; return o; };
// One card per lookup, so each gets the whole search allowance. Two run at a time.
const jobs = []; let running = 0, noPics = false;
const pump = () => { while (running < 2 && jobs.length) { running++; runJob(jobs.shift()).finally(() => { running--; pump(); }); } };
const queue = (c, signal, again) => { c.state = "wait"; c.error = ""; c.doing = again ? "Nothing yet, searching deeper" : ""; c.job = { c, signal, again }; jobs.push(c.job); };
const fail = (c, msg) => { c.state = "off"; c.error = msg; c.doing = ""; };
async function runJob(job) {
  const { c, signal, again } = job, open = () => c.job === job && c.state === "checking"; // a newer check of the same card takes over
  if (c.job !== job || c.state !== "wait") return;
  c.state = "checking"; refresh([c]);
  try {
    if (signal?.aborted) throw { code: "cancelled" };
    const sample = await sampleReady; if (!sample) throw { code: "none" };
    const today = new Date().toLocaleDateString("en-CA");
    const feed = Prompts.reader(a => { if (a.match && open()) { settle(c, a); refresh([c]); } });
    const go = pics => sample(Prompts.price(ask(c), today, { front: !!pics.length, back: pics.length > 1, again }), { ...BRAIN, webSearch: true, signal, ...(pics.length ? { images: pics } : {}) });
    const pics = noPics || !c.front ? [] : [c.front, c.backPic].filter(Boolean);
    let res;
    try { res = await go(pics); }
    catch (e) { if (!pics.length || !/invalid_request|images_unavailable|image_rejected|transform_error/.test(e?.code || "")) throw e; noPics = true; res = await go([]); }
    feed(res.text);
    const hosts = new Set((res.sources || []).map(x => site(x.url))); // only link to sites the search really used
    if (hosts.size && c.job === job && c.quote) for (const x of [...c.quote.sales, ...c.quote.guides, ...c.quote.asks]) if (!hosts.has(site(x.url))) { x.site ||= site(x.url); x.url = ""; }
    if (c.job === job && !c.quote?.value && !again) { queue(c, signal, true); return refresh([c]); } // one deeper try, never more
    if (open()) fail(c, "No answer came back for this card.");
  } catch (e) {
    const msg = e?.code === "cancelled" ? "Price check stopped." : WHY[e?.code] || "The price check didn't go through.";
    if (open()) fail(c, msg);
    if (/rate_limited|not_granted|disabled|unavailable|none|session/.test(e?.code || "")) // no point sending the rest
      for (const j of jobs.splice(0)) { if (j.c.job === j && j.c.state === "wait") fail(j.c, msg); refresh([j.c]); }
  }
  c.doing = ""; if (c.job === job) c.onPrice?.(); refresh([c]);
}
async function priceCards(cards, signal) {
  if (!cards.length) return;
  cards.forEach(c => { c.state = "wait"; c.error = ""; c.job = null; }); refresh(cards);
  const sample = await sampleReady, web = sample && (await sample.limits().catch(() => null))?.webSearch;
  if (!web) { cards.forEach(c => fail(c, sample ? WHY.web_search_unavailable : WHY.none)); return refresh(cards); }
  cards.forEach(c => { if (c.state === "wait") queue(c, signal); }); pump();
}
function refresh(cards) {
  if (cur && cards.some(c => cur.cards.includes(c))) render();
  if (shown && cards.includes(shown)) redraw();
  if (cards.some(c => c.key)) drawMine();
}

/* ---------- a scan ---------- */
function toWeb(raw) {
  const w = {}; for (const f of ["game", "name", "set", "insert", "parallel", "number", "serial", "tags", "slab", "note", "text"]) w[f] = word(raw[f], f === "text" ? 160 : 90);
  if (raw.lang && !/^en/i.test(raw.lang)) w.lang = word(raw.lang, 20);
  return w;
}
function addCard(scan, raw, full) {
  const q = Array.isArray(raw.q) ? raw.q.map(Number) : [];
  if (q.length !== 8 || !q.every(Number.isFinite)) return;
  const card = { q: q.map(v => Math.max(0, Math.min(1000, v))), read: raw, r: null, f: -1, pick: -1, sure: false, options: null };
  const at = box(card.q, full.width, full.height);
  card.thumb = region(full, ...at, 260);
  if (/pok|lorcana/i.test(raw.game || "pokemon")) {
    const m = Matcher.find(ix, raw);
    card.options = m.options;
    if (m.top) Object.assign(card, { r: m.top, sure: m.sure, options: m.options, f: Matcher.finish(ix, m.top, raw.finish) });
  }
  if (!card.r) {
    card.web = toWeb(raw); card.state = "wait";
    scan.saving.push(jpeg(region(full, ...box(card.q, full.width, full.height, 6), 1200), .88).then(b => card.front = b, () => {}));
  }
  scan.cards.push(card);
}
async function secondLook(scan, full, sample, signal) {
  const doubt = scan.cards.filter(c => c.r && !c.sure && c.options.length).slice(0, scan.maxImages);
  if (!doubt.length) return;
  scan.status = doubt.length === 1 ? "Taking a closer look at 1 card" : `Taking a closer look at ${doubt.length} cards`;
  render();
  const images = [];
  for (const c of doubt) images.push(await jpeg(region(full, ...box(c.q, full.width, full.height, 8), 1300), .9));
  const text = doubt.map((c, i) => `Image ${i + 1}, first read as ${JSON.stringify([c.read.name, c.read.number])}:\n` + c.options.map(r =>
    `  id ${r.c[0]}: ${r.c[2]}, ${r.set[0]} (${r.set[3]}), number ${r.c[3] || "none"}, ${r.c[4] || "no rarity"}, ${r.lang}`).join("\n")).join("\n");
  const feed = Prompts.reader(a => {
    const c = doubt[a.image - 1], r = ix.byId.get(Number(a.id));
    if (!c || c.touched || !r || !c.options.includes(r)) return;
    c.r = r; c.f = Matcher.finish(ix, r, a.finish || c.read.finish); c.sure = a.certain === true;
  });
  feed((await sample(Prompts.second(text), { ...BRAIN, images, signal })).text);
}
async function scanFile(file) {
  if (!ix) return toast("Prices are still loading");
  const scan = { cards: [], saving: [], busy: true, status: "Opening the photo", start: Date.now(), ctl: new AbortController() };
  scans = scans.filter(s => !s.example); scans.push(scan); cur = scan; render();
  $("stage").scrollIntoView({ block: "start" });
  let full;
  try {
    try { full = await decode(file); } catch { throw { code: "image_rejected" }; }
    const shown = region(full, 0, 0, full.width, full.height, 1500), whole = await jpeg(shown);
    Object.assign(scan, { w: full.width, h: full.height, url: URL.createObjectURL(whole), status: "Reading the cards" });
    render();
    const sample = await sampleReady; if (!sample) throw { code: "none" };
    const limits = await sample.limits().catch(() => null); if (!limits?.images) throw { code: "images_unavailable" };
    scan.maxImages = Math.min(9, limits.images.maxCount);
    const tiles = limits.images.maxCount >= 5 && Math.max(full.width, full.height) > 1700, images = [whole];
    if (tiles) for (const y of [0, .44]) for (const x of [0, .44])
      images.push(await jpeg(region(full, x * full.width, y * full.height, .56 * full.width, .56 * full.height, 1500)));
    const feed = Prompts.reader(raw => { addCard(scan, raw, full); render(); });
    const { text, truncated } = await sample(Prompts.read(tiles), { ...BRAIN, images, signal: scan.ctl.signal, onText: u => feed(u.text) });
    feed(text);
    if (!scan.cards.length) throw { code: "nocards" };
    scan.error = truncated ? "The page was too full to finish. Scan half at a time." : "";
    scan.whole = whole; await Promise.all(scan.saving); // the close-ups go along with each lookup
    priceCards(scan.cards.filter(c => c.web), scan.ctl.signal);
    try { await secondLook(scan, full, sample, scan.ctl.signal); } catch {}
  } catch (e) {
    scan.cards.forEach(c => { if (c.state === "wait") fail(c, "The scan stopped before this card was priced."); });
    scan.error = e?.code === "cancelled" ? "Stopped." : e?.code === "nocards" ? "No cards found. Get closer, fill the frame and avoid glare."
      : WHY[e?.code] || "The scan didn't go through. Check your signal and try again.";
  } finally {
    if (full) full.width = full.height = 0; // give the memory back
    scan.busy = false; render();
  }
}
async function readBacks(scan, file) { // one photo of every back, matched to the fronts
  const sample = await sampleReady; if (!sample) return toast(WHY.none);
  const web = scan.cards.filter(c => c.web); let full;
  Object.assign(scan, { busy: true, start: Date.now(), status: "Reading the backs", error: "" }); if (scan.ctl.signal.aborted) scan.ctl = new AbortController(); render();
  try {
    try { full = await decode(file); } catch { throw { code: "image_rejected" }; }
    const max = (await sample.limits().catch(() => null))?.images?.maxCount || 1, tiles = max >= 6 && Math.max(full.width, full.height) > 1700;
    const images = [scan.whole, await jpeg(region(full, 0, 0, full.width, full.height, 1500))];
    if (tiles) for (const y of [0, .44]) for (const x of [0, .44]) images.push(await jpeg(region(full, x * full.width, y * full.height, .56 * full.width, .56 * full.height, 1500)));
    const changed = new Set(), feed = Prompts.reader(a => {
      const c = web[a.n - 1]; if (!c) return;
      const now = toWeb(a), before = JSON.stringify(ask(c)); for (const k of ["game", "name", "set", "insert", "parallel", "number", "tags"]) if (now[k]) c.web[k] = now[k];
      if (JSON.stringify(ask(c)) !== before || !worthOf(c)) changed.add(c);
      else if (now.number && c.quote && /number|year|back/i.test(c.quote.doubt || "")) { c.quote.doubt = ""; c.quote.sure = !c.quote.close; c.onPrice?.(); }
    });
    feed((await sample(Prompts.backs(web.map((c, i) => [i + 1, ask(c)]), tiles), { ...BRAIN, images, signal: scan.ctl.signal })).text);
    scan.backs = true; if (!changed.size) toast("The backs match what was already read");
    priceCards([...changed], scan.ctl.signal);
  } catch (e) { scan.error = e?.code === "cancelled" ? "Stopped." : WHY[e?.code] || "The backs couldn't be read. Try a sharper photo."; }
  finally { if (full) full.width = full.height = 0; scan.busy = false; render(); }
}
async function scanAll(files) { for (const f of files) await scanFile(f); }
async function readBack(c, file) { // the back carries the number, year and set
  const sample = await sampleReady; if (!sample) return toast(WHY.none);
  c.state = "checking"; c.error = ""; c.doing = "Reading the back"; refresh([c]);
  try {
    const full = await decode(file), images = [c.front, await jpeg(region(full, 0, 0, full.width, full.height, 1500), .9)].filter(Boolean);
    full.width = full.height = 0;
    let got = null; Prompts.reader(a => got = a)((await sample(Prompts.back(ask(c)), { ...BRAIN, images })).text);
    if (!got) throw {};
    const w = toWeb(got); for (const [k, v] of Object.entries(w)) if (v) c.web[k] = v;
    c.backPic = images[images.length - 1]; c.doing = "";
    await priceCards([c]);
  } catch (e) { c.state = "off"; c.doing = ""; c.error = WHY[e?.code] || "The back couldn't be read. Try a sharper photo."; refresh([c]); }
}

/* ---------- drawing the page ---------- */
const NS = "http://www.w3.org/2000/svg";
const tagText = c => { const v = worthOf(c); return v ? show(v) + (isSure(c) ? "" : " ?") : busyWeb(c) ? "···" : c.r ? "No price" : "No sale"; };
let clock;
function render() {
  const s = cur; if (!s) return;
  const shot = $("shot"), best = s.cards.filter(worthOf).sort((a, b) => worthOf(b) - worthOf(a)), waiting = s.cards.filter(busyWeb).length;
  const missing = s.cards.filter(c => !worthOf(c)), why = missing.find(c => c.error)?.error, numberless = s.cards.some(c => c.web && !isSure(c));
  if (s.url && shot.dataset.url !== s.url) { shot.dataset.url = s.url; shot.replaceChildren(h("img", { src: s.url, width: s.w, height: s.h, alt: s.example ? "Example binder page with nine drawn cards" : "Your photo" })); }
  if (!s.url) { delete shot.dataset.url; shot.replaceChildren(); }
  shot.querySelectorAll("svg,.tag").forEach(e => e.remove());
  if (s.url && s.cards.length) {
    const svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", "0 0 1000 1000"); svg.setAttribute("preserveAspectRatio", "none");
    const width = shot.querySelector("img").clientWidth || 360, tags = [];
    for (const c of s.cards) {
      const p = document.createElementNS(NS, "polygon"), top = c === best[0] && s.cards.length > 1 && !s.busy && !waiting;
      p.setAttribute("points", c.q.join(" ")); if (top) p.setAttribute("class", "best"); p.addEventListener("click", () => openCard(c)); svg.append(p);
      const cw = box(c.q, width, width)[2];
      const t = h("button", { type: "button", className: "tag" + (top ? " best" : "") + (worthOf(c) ? "" : " dim"), onclick: () => openCard(c) }, tagText(c));
      t.setAttribute("aria-label", `${label(c)}, ${t.textContent}`);
      t.style.left = (c.q[0] + c.q[2] + c.q[4] + c.q[6]) / 40 + "%"; t.style.top = (c.q[1] + c.q[3] + c.q[5] + c.q[7]) / 40 + "%";
      t.style.fontSize = Math.max(11, Math.min(19, cw / (t.textContent.length * .62))) + "px"; tags.push(t);
    }
    shot.append(svg, ...tags);
  }
  const total = s.cards.reduce((a, c) => a + worthOf(c), 0), n = s.cards.length, many = n === 1 ? "1 card" : n + " cards";
  $("meter").hidden = $("stop").hidden = !s.busy && !waiting;
  const idle = !s.busy && !waiting && !s.example, again = missing.filter(c => c.web);
  $("addBacks").hidden = !(s.whole && !s.busy && numberless); $("tryAgain").hidden = !(idle && again.length); $("tryAgain").textContent = again.length === 1 ? "Search the last one again" : `Search the other ${again.length} again`;
  $("tryAgain").onclick = () => { if (s.ctl.signal.aborted) s.ctl = new AbortController(); priceCards(again, s.ctl.signal); };
  $("next").hidden = $("addBacks").hidden && $("tryAgain").hidden;
  clearInterval(clock);
  const say = () => { $("status").textContent = s.busy ? `${s.status}… ${Math.round((Date.now() - s.start) / 1000)} s` + (n ? `, ${many} so far` : "")
    : waiting ? `Searching real sales, ${n - waiting} of ${n} done. You can scan the next page.`
    : s.example ? "Example page: drawn cards, real prices. Tap one, or scan your own." : s.error || (!n ? "" : missing.length ? `${n - missing.length} of ${n} priced. ${why || (s.backs || !numberless ? "Tap a card to fix its details." : "Photograph the backs to find the rest.")}` : "Tap a card for details." + (s.cards.some(c => !isSure(c)) ? " A ? means check the version." : "")); };
  say(); if (s.busy) clock = setInterval(say, 1000);
  $("pages").hidden = scans.length < 2;
  $("pages").replaceChildren(...scans.map((p, i) => h("button", { type: "button", "aria-current": String(p === s), onclick: () => { cur = p; render(); } },
    `Page ${i + 1}  ${show(p.cards.reduce((a, c) => a + worthOf(c), 0))}`)));
  const on = $("pages").querySelector("[aria-current=true]"); if (on) $("pages").scrollLeft = on.offsetLeft - 16;
  $("foundTitle").textContent = n ? `${many} on this page` : "On this page"; $("foundSum").textContent = n ? show(total) : "";
  $("savePage").hidden = !n || s.busy || s.example;
  $("foundRows").replaceChildren(...[...s.cards].sort((a, b) => worthOf(b) - worthOf(a)).map(c => h("li", {}, h("button", { type: "button", className: "row", onclick: () => openCard(c) },
    c.thumb, h("span", {}, h("b", {}, label(c)), h("small", {}, about(c)), c.r && c.read.slab ? h("small", {}, `${c.read.slab}: price is for an ungraded copy`) : null),
    h("span", { className: "p" }, worthOf(c) ? show(worthOf(c)) : "–",
      busyWeb(c) ? h("small", {}, c.state === "wait" ? "in line" : "searching") : c.web && !worthOf(c) ? h("small", {}, "no sale found") : !isSure(c) ? h("small", {}, "check it") : null)))));
}

/* ---------- card sheet ---------- */
const sheet = $("sheet"); let shown = null, stale = false, backFor = null;
sheet.addEventListener("click", e => { if (e.target === sheet) sheet.close(); });
sheet.addEventListener("close", () => { shown = null; stale = false; });
// A price arriving must not wipe what is being typed: wait until the field is left.
const typingIn = () => sheet.contains(document.activeElement) && document.activeElement.tagName === "INPUT";
const redraw = () => { if (typingIn()) stale = true; else { const y = sheet.scrollTop; drawSheet(); sheet.scrollTop = y; } };
sheet.addEventListener("focusout", () => setTimeout(() => { if (stale && shown && !typingIn()) redraw(); }, 400));
const openCard = c => { shown = c; drawSheet(); if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; };
const btn = (text, onclick, cls = "") => h("button", { type: "button", className: "btn " + cls, onclick }, text);
const link = (text, href) => h("a", { className: "btn", href, target: "_blank", rel: "noopener" }, text);
const closer = () => h("button", { type: "button", className: "x", "aria-label": "Close", onclick: () => sheet.close() }, "×");
const day = t => new Date(t).toLocaleDateString("en-CA", { month: "short", day: "numeric" });
const saleDay = d => d ? new Date(d + (d.length === 7 ? "-01" : "") + "T12:00").toLocaleDateString("en-CA", d.length === 7 ? { month: "short", year: "numeric" } : { month: "short", day: "numeric", year: "numeric" }) : "No date";

function dealBox(c) {
  const market = worthOf(c) * rate(), out = h("div", {});
  const input = h("input", { id: "shopPrice", type: "number", inputMode: "decimal", min: 0, step: "0.01", placeholder: "0.00", value: c.shop ? (c.shop * rate()).toFixed(2) : "" });
  const calc = () => {
    const shop = Number(input.value), pct = Math.round(shop / market * 100), gain = market * (1 - fee / 100) - shop;
    out.replaceChildren(...(shop > 0 && market ? [h("strong", { className: gain < 0 ? "bad" : "" }, `${pct}% of market`), h("small", {}, `About ${fmt(Math.abs(gain))} ${gain < 0 ? "loss" : "profit"} after ${fee}% fees`)]
      : [h("small", {}, market ? "See how it compares with market" : "Saved with the card")]));
  };
  input.addEventListener("input", () => { c.shop = Number(input.value) / rate() || 0; calc(); }); calc();
  return h("div", { className: "deal" }, h("label", { htmlFor: "shopPrice" }, `Price you'd pay, or paid (${money})`), input, out);
}
function actions(c, ...more) {
  const saved = c.key && items[c.key] && !items[c.key].gone;
  return h("div", { className: "act" },
    btn(saved ? "Save changes" : "Save to my cards", () => { keep(c); sheet.close(); toast(saved ? "Saved" : "Added to my cards"); }, "go"),
    saved ? btn("Remove", () => { drop(c.key); sheet.close(); toast("Removed"); }) : null,
    btn("Copy listing title", () => copy(listing(c), "Listing title copied")), ...more);
}
function drawSheet() {
  const c = shown; if (!c) return; stale = false;
  const thumb = c.thumb && region(c.thumb, 0, 0, c.thumb.width, c.thumb.height, 400), r = c.r;
  const head = h("div", { className: "top" + (thumb ? "" : " bare") }, thumb, h("div", {}, h("h2", {}, label(c)),
    h("p", {}, r ? [setName(r), r.set[3]].filter(Boolean).join(", ") : [c.web.set, c.web.insert].filter(Boolean).join(", ") || "Working out which card this is"),
    h("small", {}, r ? join(r.c[3], r.c[4] !== "None" && r.c[4], { JP: "Japanese", LO: "Lorcana" }[r.lang]) : join(hash(c.web.number), c.web.serial, c.web.tags, c.web.slab))), closer());
  sheet.replaceChildren(h("div", { className: "sheet" }, head, r ? listParts(c) : webParts(c)));
}
const redo = c => { if (cur?.cards.includes(c)) render(); drawSheet(); };

function listParts(c) { // Pokémon and Lorcana, from prices.json
  const r = c.r, have = r.c[6], parts = [];
  if (c.read?.slab) parts.push(h("p", { className: "warn" }, `This looks like a ${c.read.slab} slab. The price here is for an ungraded copy, so check sold listings for the grade.`));
  parts.push(have.length ? h("div", { className: "fin", role: "group", "aria-label": "Printing" }, have.map((p, i) => h("button", { type: "button", "aria-pressed": String(i === c.f), onclick: () => { c.f = i; c.touched = true; redo(c); } },
    h("span", {}, finName(r, i), h("small", {}, p[1] ? (p[2] ? `lowest listing ${show(p[2])}` : "market price") : "no recent sales, listing price")), h("b", {}, show(p[1] || p[2])))))
    : h("p", { className: "warn" }, "TCGplayer has no price for this card right now."));
  parts.push(dealBox(c), actions(c, link("TCGplayer", `https://www.tcgplayer.com/product/${Number(r.c[0])}`)));
  if (c.options) {
    const find = h("input", { type: "search", id: "fixSearch", autocomplete: "off", placeholder: "Search for the right card", "aria-label": "Search for the right card" }), box_ = h("div", { className: "opt" });
    const fill = rows => box_.replaceChildren(...rows.filter(o => o !== r).map(o => { const f = Matcher.finish(ix, o, c.read.finish); return h("button", { type: "button", onclick: () => { Object.assign(c, { r: o, f, sure: true, touched: true }); redo(c); sheet.scrollTop = 0; } }, h("span", {}, o.c[2], h("small", {}, detail(o, f))), h("b", {}, priceOf(o, f) ? show(priceOf(o, f)) : "–")); }));
    find.addEventListener("input", () => fill(find.value.trim() ? Matcher.search(ix, find.value, 12) : c.options)); fill(c.options);
    parts.push(h("div", {}, h("h3", {}, "Not this card?"), !c.sure ? h("p", { className: "warn", style: "margin-bottom:8px" }, "Check the set and number against the real card. Similar versions can be worth very different amounts.") : null, find, h("div", { style: "height:8px" }), box_));
    if (!c.sure) parts.push(btn("Yes, it's this card", () => { c.sure = c.touched = true; redo(c); }));
  }
  return parts;
}

function webParts(c) { // everything else, from recent sales
  const q = c.quote, w = c.web, value = worthOf(c), parts = [], words = [w.name || w.typed, w.set, w.insert, w.number, version(c), w.slab].filter(Boolean).join(" ");
  if (busyWeb(c)) parts.push(h("p", { className: "warn" }, `${c.doing || (c.state === "wait" ? "Waiting to look up sales" : "Searching for real sales")}… this can take a minute.`));
  else if (c.error) parts.push(h("p", { className: "warn" }, c.error));
  else if (!value) parts.push(h("p", { className: "warn" }, `No sale found for ${w.parallel ? `the ${w.parallel} version` : "this card"}.` + (q?.versions.length ? " Other versions of it have sold, listed below." : " Add a photo of the back, or check eBay below.")));
  if (value) {
    const spread = c.pick < 0 && q.hi > q.lo ? `Seen from ${show(q.lo)} to ${show(q.hi)}. ` : "";
    parts.push(h("div", { className: "worth" }, h("strong", {}, show(value)), h("p", {}, c.pick >= 0 ? "One price seen for this version. Check its sales to be sure." : `${q.basis}. ${spread}Checked ${day(q.at)}.`)));
    if (c.pick < 0 && (q.close || q.doubt)) parts.push(h("p", { className: "warn" }, q.close ? "These prices are for a very similar card, not this exact one. " : "", q.doubt || "A photo of the back will help."));
  }
  if (q?.why) parts.push(h("p", {}, q.why));
  if (q?.versions.length) {
    const choice = (name, price, i) => h("button", { type: "button", "aria-pressed": String(c.pick === i), onclick: () => { c.pick = i; redo(c); } }, h("span", {}, name), h("b", {}, price ? show(price) : "–"));
    parts.push(h("div", {}, h("h3", {}, "Which version is yours?"), h("div", { className: "fin", role: "group", "aria-label": "Version" }, choice(w.parallel || "Plain version", q.value, -1), q.versions.map((v, i) => choice(v.name, v.price, i)))));
  }
  if (c.pick >= 0 && !busyWeb(c)) parts.push(btn("Check sales for this version", () => { w.parallel = q.versions[c.pick].name; c.pick = -1; priceCards([c]); }));
  if (q?.graded.length) parts.push(h("p", {}, h("b", {}, "If graded: "), q.graded.map(g => `${g.name} ${show(g.price)}`).join(", ")));
  parts.push(dealBox(c), actions(c));
  const proof = q ? [...q.sales.map(x => [saleDay(x.date), x]), ...q.guides.map(x => ["Price guide", x]), ...q.asks.map(x => ["Asking price", x])] : [];
  if (proof.length) parts.push(h("div", {}, h("h3", {}, "Where the price comes from"), h("ul", { className: "proof" }, proof.map(([when, x]) => h("li", {}, h("span", {}, when), x.url ? h("a", { href: x.url, target: "_blank", rel: "noopener" }, site(x.url)) : h("span", {}, x.site || "Web search"), h("b", {}, show(x.price)))))));
  const find = encodeURIComponent(words), guide = /entertain|disney|marvel|star wars/i.test(`${w.game} ${w.set}`) || !/sport/i.test(w.game || "sport") ? "pricecharting" : "sportscardspro";
  parts.push(h("div", {}, h("h3", {}, "Check it yourself"), h("div", { className: "act" },
    link("eBay sold listings", `https://www.ebay.${money === "CAD" ? "ca" : "com"}/sch/i.html?_nkw=${find}&LH_Sold=1&LH_Complete=1`),
    link(guide === "pricecharting" ? "PriceCharting" : "SportsCardsPro", `https://www.${guide}.com/search-products?type=prices&q=${find}`))));
  if (!busyWeb(c)) {
    const inputs = [["name", "Name"], ["set", "Year and set"], ["insert", "Insert"], ["parallel", "Parallel or colour"], ["number", "Card number"]].map(([k, t]) => [k, h("input", { id: "ed-" + k, value: w[k] || (k === "name" && w.typed) || "", autocomplete: "off" }), t]);
    parts.push(h("div", {}, h("h3", {}, "Wrong card, or not sure?"), h("div", { className: "act" }, btn("Photo of the back", () => { backFor = c; $("backInput").click(); }), btn("Check prices again", () => priceCards([c])))),
      h("details", { id: "ed" }, h("summary", {}, "Fix the details"), h("div", { className: "edit" }, inputs.map(([, i, t]) => h("label", {}, t, i)),
        btn("Check with these details", () => { for (const [k, i] of inputs) w[k] = i.value.trim(); delete w.typed; c.front = c.backPic = null; c.pick = -1; document.activeElement?.blur(); priceCards([c]); sheet.scrollTop = 0; }))));
  }
  return parts;
}
$("backInput").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f && backFor) readBack(backFor, f); };
const listing = c => { // eBay titles stop at 80 characters
  const r = c.r, f = c.f, w = c.web, fin = r ? finName(r, f) : "";
  const bits = (r ? [r.lang === "LO" ? "Disney Lorcana" : "Pokemon", r.c[2].replace(/[()[\]]/g, ""), r.c[3], setName(r), /holo$/i.test(fin) && fin !== "Non-holo" ? fin.replace(" holo", " Holo") : "", r.lang === "JP" ? "Japanese" : "", !/None|Common/.test(r.c[4]) ? r.c[4] : ""]
    : [w.set, w.name || w.typed, w.insert, version(c), hash(w.number), w.serial, w.slab, w.tags]).filter(Boolean);
  while (bits.join(" ").length > 80 && bits.length > 3) bits.pop();
  return bits.join(" ").slice(0, 80);
};

/* ---------- my cards: kept on this device, and in the page's private store when there is one ---------- */
// An item is {id,finish} for a prices.json card, {kind:"web"} for one priced from sales, or {kind:"rip"} for a pack or box.
const made = new Map(); // the live card object for each saved item
const remember = () => { store.set("items", items); drawMine(); };
const newKey = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const put = (key, v) => { items[key] = { ...JSON.parse(JSON.stringify(v)), wait: 1 }; };
function keep(c, rip, quiet) {
  const key = c.key || newKey(), old = items[key] || {}, now = worthOf(c), base_ = { shop: c.shop || 0, at: old.at || Date.now(), was: old.was || now, rip: rip ?? old.rip ?? "" };
  if (c.r) put(key, { ...base_, id: c.r.c[0], finish: ix.data.finishes[c.r.c[6][c.f]?.[0]] || "" });
  else {
    const hist = old.hist || [], last = hist[hist.length - 1];
    put(key, { ...base_, kind: "web", card: c.web, quote: c.quote || null, pick: c.pick ?? -1,
      hist: now && (!last || last.v !== now) ? [...hist, { t: Date.now(), v: now }].slice(-40) : hist });
  }
  c.key = key; c.onPrice = () => { if (items[key] && !items[key].gone) keep(c); }; made.set(key, c); c.from = items[key];
  if (!quiet) remember();
  push(key);
}
function drop(key) { items[key] = { gone: 1, wait: 1 }; made.delete(key); remember(); push(key); }
async function push(key) {
  if (!save) return;
  const it = items[key], { wait, ...doc } = it;
  try {
    it.gone ? await save.doc(key).delete() : await save.doc(key).set(doc);
    if (items[key] === it) { if (it.gone) delete items[key]; else delete it.wait; store.set("items", items); }
  } catch { /* stays marked as waiting and is sent on the next visit */ }
}
(async () => {
  const use = n => window.claude?.use ? window.claude.use(n).catch(() => null) : null;
  const [db, user] = await Promise.all([use("db"), use("user")]); if (!db || !user) return;
  const id = await user.id(); if (!id) return;
  const path = "data/users/" + id; save = { doc: k => db.doc(path + "/" + k) };
  db.collection(path).onSnapshot(snap => {
    if (snap.metadata?.fromCache) return;
    const next = {}; snap.docs.forEach(d => next[d.id] = JSON.parse(JSON.stringify(d.data())));
    for (const [k, v] of Object.entries(items)) if (v.wait) next[k] = v;
    items = next; remember();
  }, () => {});
  for (const k of Object.keys(items)) if (items[k].wait) await push(k);
})().catch(() => {});
function cardOf(key, v) {
  const had = made.get(key); if (had && (busyWeb(had) || had.from === v || shown === had)) return had;
  let c;
  if (v.kind === "web") c = { web: { ...v.card }, quote: v.quote, pick: v.pick ?? -1, state: v.quote?.value ? "done" : "off", error: v.quote ? "" : "Not priced yet." };
  else {
    const r = ix.byId.get(Number(v.id)); if (!r) return null;
    const f = r.c[6].findIndex(p => ix.data.finishes[p[0]] === v.finish); c = { r, f: f < 0 && r.c[6].length ? 0 : f, sure: true };
  }
  Object.assign(c, { key, shop: Number(v.shop) || 0, from: v, thumb: had?.thumb, front: had?.front, onPrice: () => { if (items[key] && !items[key].gone) keep(c); } });
  made.set(key, c); return c;
}
function drawMine() {
  if (!ix) return;
  const all = Object.entries(items).filter(([, v]) => !v.gone), rips = all.filter(([, v]) => v.kind === "rip").sort((a, b) => b[1].at - a[1].at);
  const cards = all.filter(([, v]) => v.kind !== "rip").map(([k, v]) => [cardOf(k, v), v]).filter(x => x[0]);
  cards.sort(order === "new" ? (a, b) => b[1].at - a[1].at : (a, b) => worthOf(b[0]) - worthOf(a[0]));
  const sum = (a, f) => a.reduce((t, x) => t + f(x), 0), paid = sum(cards, x => x[0].shop || 0) + sum(rips, x => Number(x[1].cost) || 0), worth = sum(cards, x => worthOf(x[0])), left = worth * (1 - fee / 100) - paid;
  $("tPaid").textContent = show(paid); $("tMarket").textContent = show(worth); $("tProfit").textContent = show(left); $("tProfit").className = left < 0 ? "bad" : "";
  const any = !!all.length, web = cards.filter(([c]) => c.web);
  $("mineEmpty").hidden = any; $("mineRows").hidden = $("sorts").hidden = !any; $("copyList").disabled = !cards.length;
  $("sortNew").setAttribute("aria-pressed", order === "new"); $("sortTop").setAttribute("aria-pressed", order !== "new");
  $("goMine").textContent = cards.length ? `My cards (${cards.length})` : "My cards";
  const row = ([c, v]) => { const moved = v.was && worthOf(c) ? worthOf(c) - v.was : 0; return h("li", {}, h("button", { type: "button", className: "row plain", onclick: () => openCard(c) },
    h("span", {}, h("b", {}, label(c)), h("small", {}, about(c)), Math.abs(moved) * rate() >= .01 ? h("small", {}, `${moved > 0 ? "Up" : "Down"} ${show(Math.abs(moved))} since you saved it`) : null),
    h("span", { className: "p" }, worthOf(c) ? show(worthOf(c)) : busyWeb(c) ? "…" : "–", h("small", {}, busyWeb(c) ? "checking" : c.shop ? `paid ${show(c.shop)}` : "")))); };
  const known = new Set(rips.map(x => x[0])), out = [];
  for (const [key, v] of rips) {
    const inside = cards.filter(x => x[1].rip === key), pulled = sum(inside, x => worthOf(x[0])), cost = Number(v.cost) || 0;
    out.push(h("li", { className: "rip" }, h("button", { type: "button", className: "row plain", onclick: () => ripSheet({ key, ...v }) },
      h("span", {}, h("b", {}, v.name || "Pack"), h("small", {}, `${inside.length === 1 ? "1 card" : inside.length + " cards"} worth ${show(pulled)}` + (cost ? `, cost ${show(cost)}` : ""))),
      h("span", { className: "p" + (cost && pulled < cost ? " bad" : "") }, cost ? (pulled >= cost ? "+" : "") + show(pulled - cost) : show(pulled)))), ...inside.map(row));
  }
  const loose = cards.filter(x => !known.has(x[1].rip)); if (rips.length && loose.length) out.push(h("li", { className: "rip" }, h("p", {}, h("b", {}, "Other cards"))));
  $("mineRows").replaceChildren(...out, ...loose.map(row));
  const due = web.filter(([c]) => !busyWeb(c)).sort((a, b) => (a[0].quote?.at || 0) - (b[0].quote?.at || 0)).slice(0, 30), going = web.filter(([c]) => busyWeb(c)).length;
  $("updateAll").hidden = !web.length; $("updateAll").disabled = !!going; $("updateAll").textContent = going ? `Checking ${going} prices…` : `Update ${due.length === 1 ? "1 sales price" : due.length + " sales prices"}`;
  $("updateAll").onclick = () => { priceCards(due.map(x => x[0])); drawMine(); };
  $("copyList").onclick = () => copy([...rips.map(([, v]) => `${v.name || "Pack"}: cost ${show(Number(v.cost) || 0)}`), ...cards.map(([c]) => `${label(c)}, ${about(c)}: worth ${worthOf(c) ? show(worthOf(c)) : "unknown"}${c.shop ? `, paid ${show(c.shop)}` : ""}`), `Total: worth ${show(worth)}, paid ${show(paid)} ${money}`].join("\n"), "List copied");
}
function ripSheet(rip, cards) { // cards: a scanned page about to be saved
  shown = null;
  const old = cards ? Object.entries(items).filter(([, v]) => v.kind === "rip" && !v.gone).sort((a, b) => b[1].at - a[1].at) : [];
  const into = h("select", { id: "ripInto" }, h("option", { value: "" }, "A new pack or box"), old.map(([k, v]) => h("option", { value: k }, v.name || "Pack")));
  const name = h("input", { id: "ripName", value: rip?.name || "", placeholder: "2026 Disney Neon blaster", autocomplete: "off" }), cost = h("input", { id: "ripCost", type: "number", inputMode: "decimal", min: 0, step: "0.01", placeholder: "0.00", value: rip?.cost ? (rip.cost * rate()).toFixed(2) : "" });
  const fresh = h("div", { className: "edit" }, h("label", {}, "What did they come from?", name), h("label", {}, `What it cost (${money})`, cost));
  into.onchange = () => { fresh.hidden = !!into.value; };
  const usdCost = () => Number(cost.value) / rate() || 0;
  sheet.replaceChildren(h("div", { className: "sheet" }, h("div", { className: "top bare" }, h("div", {}, h("h2", {}, cards ? `Save ${cards.length === 1 ? "1 card" : cards.length + " cards"}` : "Pack or box"), h("p", {}, cards ? "Add the pack or box to see if you came out ahead. Leave it blank to just save the cards." : "Cards stay in your list if you remove this.")), closer()),
    old.length ? h("div", { className: "edit" }, h("label", {}, "Add to", into)) : null, fresh, h("div", { className: "act" },
      btn(cards ? "Save cards" : "Save", () => {
        let key = cards ? into.value : rip.key;
        if (!key && (name.value.trim() || usdCost())) key = newKey();
        if (key && !(cards && into.value)) { put(key, { kind: "rip", name: name.value.trim() || "Pack", cost: usdCost(), at: rip?.at || Date.now() }); push(key); }
        cards?.forEach(c => keep(c, key || undefined, true)); remember(); sheet.close(); toast("Saved to my cards");
      }, "go"), cards ? null : btn("Remove", () => { drop(rip.key); sheet.close(); toast("Removed"); }))));
  if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0;
}

/* ---------- example page, drawn here so nobody's photo is used ---------- */
const SCP = "https://www.sportscardspro.com/", PC = "https://www.pricecharting.com/", SCI = "https://www.sportscardinvestor.com/cards/";
const SHOWN = [ // looked up on December 26, 2026
  { look: ["#1d5fa8", "#bfe0f5", "ball"], card: { game: "sports", name: "Shohei Ohtani", set: "2025 Topps Chrome", insert: "Power Players", number: "PP-25" }, match: "exact",
    guides: [{ price: 9.25, url: SCP + "game/baseball-cards-2025-topps-chrome-power-players/shohei-ohtani-pp-25" }, { price: 3.05, url: SCP + "console/baseball-cards-2025-topps-chrome-power-players" }],
    versions: [{ name: "Green Refractor /99", price: 105 }, { name: "Gold Refractor /50", price: 247.69 }, { name: "Orange Refractor /25", price: 350 }], graded: [{ name: "PSA 9", price: 32.7 }, { name: "PSA 10", price: 86.22 }],
    why: "The plain version is an unnumbered insert that is easy to find, so even Ohtani's popularity only lifts it to a few dollars. The low-numbered colours bring the real money." },
  { look: ["#e0a81c", "#fbe9b0", "ball"], card: { game: "sports", name: "Paul Skenes", set: "2024 Topps Chrome Update", insert: "Rookie Debut", parallel: "Refractor", number: "USC27", tags: "rookie" }, match: "exact",
    guides: [{ price: 13.46, url: SCP + "game/baseball-cards-2024-topps-chrome-update/paul-skenes-refractor-usc27" }],
    sales: [[12, "2026-12-03", SCI + "paul-skenes-baseball/2024-topps-chrome-update-rookie-debut-refractor-usc27"], [10, "2026-11-13"], [10.89, "2026-11-05"], [12.48, "2026-11-02"], [17.5, "2026-10-29"], [.99, "2026-10-27"], [7.5, "2026-10-23"], [16.99, "2026-10-18"]].map(([price, date, url]) => ({ price, date, url: url || SCP + "game/baseball-cards-2024-topps-chrome-update/paul-skenes-refractor-usc27" })),
    graded: [{ name: "PSA 9", price: 50 }, { name: "PSA 10", price: 143.5 }], why: "A star pitcher's rookie-year card, but the plain Refractor is unnumbered and easy to find. Only top grades or scarce colours bring much more." },
  { look: ["#2a1657", "#ff4fb4", "neon"], card: { game: "entertainment", name: "Stitch", set: "2026 Topps Disney Neon", number: "14" }, match: "exact",
    guides: [{ price: 1.6, url: PC + "console/2026-topps-disney-neon" }], sales: [{ price: 3.75, date: "2026-04-23", url: PC + "game/2026-topps-disney-neon/stitch-14" }],
    versions: [{ name: "Diamante", price: 8.51 }, { name: "Green /199", price: 14.09 }, { name: "Purple Yellow Blue /99", price: 15.85 }, { name: "Gold /50", price: 39.99 }, { name: "Pink Diamante /15", price: 139.7 }, { name: "Black Diamante /10", price: 357.49 }],
    why: "A common base card from a 200-card set, so it sells for only a few dollars even though Stitch is a popular character." }];
function drawFace(g, look, name, line, x, y, w, hh) { // a sports or Disney card, picture to the edges
  const [dark, light, kind] = look;
  g.fillStyle = kind === "neon" ? "#120a2b" : "#fff"; g.fillRect(x, y, w, hh);
  const sky = g.createLinearGradient(0, y, 0, y + hh); sky.addColorStop(0, kind === "neon" ? "#3c1d7d" : light); sky.addColorStop(1, dark); g.fillStyle = sky; g.fillRect(x + 9, y + 9, w - 18, hh - 18);
  if (kind === "neon") {
    g.lineWidth = 6; g.lineCap = "round"; g.strokeStyle = light; g.shadowColor = light; g.shadowBlur = 16;
    g.lineJoin = "round"; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 34 : 78, t = i * Math.PI / 5 - Math.PI / 2; g.lineTo(x + w / 2 + r * Math.cos(t), y + 122 + r * Math.sin(t)); } g.closePath(); g.stroke();
    g.strokeStyle = "#4fe3ff"; g.shadowColor = "#4fe3ff"; g.beginPath(); g.moveTo(x + 34, y + 226); g.lineTo(x + w - 34, y + 226); g.stroke(); g.shadowBlur = 0;
  } else {
    g.fillStyle = "#0002"; g.beginPath(); g.ellipse(x + w / 2 + 10, y + 206, 62, 12, 0, 0, 7); g.fill();
    g.fillStyle = "#fffdf6"; g.beginPath(); g.arc(x + w / 2, y + 122, 70, 0, 7); g.fill(); g.save(); g.clip(); g.fillStyle = "#0000001c"; g.beginPath(); g.arc(x + w / 2 + 26, y + 146, 76, 0, 7); g.arc(x + w / 2 - 12, y + 108, 76, 0, 7, true); g.fill();
    g.strokeStyle = "#c81e2b"; g.lineWidth = 4; g.setLineDash([7, 6]); g.beginPath(); g.arc(x + w / 2 - 92, y + 122, 58, -1, 1); g.stroke(); g.beginPath(); g.arc(x + w / 2 + 92, y + 122, 58, 2.1, 4.2); g.stroke(); g.restore();
  }
  g.fillStyle = kind === "neon" ? "#fff" : "#17140c"; if (kind !== "neon") { g.fillStyle = "#fff"; g.fillRect(x + 9, y + 246, w - 18, 48); g.fillStyle = "#17140c"; }
  g.font = '700 25px "Cabin Condensed",sans-serif'; g.fillText(name, x + 20, y + 268); g.font = "600 14px Cabin,sans-serif"; g.fillText(line, x + 20, y + 287);
}
async function example() {
  const nine = [...SHOWN, [226598, "#6f9fd8", "#dfe9f7"], [124032, "#e8793c", "#f8d8a8"], [124050, "#d9b52c", "#9bbccb"], [124064, "#8a5aa8", "#cdb0dc"], [124060, "#6b4796", "#b79ad0"], [124061, "#8a5aa8", "#a99bb5"]];
  const W = 1200, H = 1180, c = canvas(W, H), g = c.getContext("2d");
  g.fillStyle = "#3a3630"; g.fillRect(0, 0, W, H);
  const M = new DOMMatrix([.985, -.085, .1, .985, 45, 90]); g.setTransform(M);
  g.fillStyle = "#000a"; g.beginPath(); g.roundRect(-8, 6, 1062, 1102, 26); g.fill();
  g.fillStyle = "#191a1d"; g.beginPath(); g.roundRect(-20, -20, 1062, 1102, 26); g.fill();
  await document.fonts?.load?.('700 24px "Cabin Condensed"').catch(() => {});
  const cards = nine.map((spec, i) => {
    const x = 22 + (i % 3) * 336, y = 14 + Math.floor(i / 3) * 352, w = 306, hh = 330, cx = x + 38, cw = 230, ch = 322;
    const q = [[cx, y], [cx + cw, y], [cx + cw, y + ch], [cx, y + ch]].flatMap(([a, b]) => { const p = M.transformPoint(new DOMPoint(a, b)); return [p.x / W * 1000, p.y / H * 1000]; });
    g.fillStyle = "#26282d"; g.beginPath(); g.roundRect(x - 9, y - 8, w + 18, hh + 18, 8); g.fill();
    g.save(); g.beginPath(); g.roundRect(cx, y, cw, ch, 11); g.clip();
    let card;
    if (spec.look) {
      drawFace(g, spec.look, spec.card.name, spec.card.insert || "Disney Neon", cx, y, cw, ch);
      card = { q, web: { ...spec.card }, r: null, f: -1, pick: -1, read: {} }; settle(card, spec); card.quote.at = Date.parse("2026-12-26T12:00:00");
    } else {
      const [id, dark, light] = spec, r = ix.byId.get(id); if (!r) { g.restore(); return null; }
      g.fillStyle = r.c[4] === "Ultra Rare" ? "#c9cdd3" : "#f3cf3f"; g.fillRect(cx, y, cw, ch);
      g.fillStyle = light; g.fillRect(cx + 10, y + 10, cw - 20, ch - 20);
      const sky = g.createLinearGradient(0, y + 38, 0, y + 170); sky.addColorStop(0, light); sky.addColorStop(1, dark); g.fillStyle = sky; g.fillRect(cx + 19, y + 40, cw - 38, 128);
      g.fillStyle = "#fff6"; g.beginPath(); g.arc(cx + 70, y + 84, 26, 0, 7); g.fill();
      g.fillStyle = dark; g.beginPath(); g.ellipse(cx + 125, y + 168, 88, 44, 0, Math.PI, 0); g.fill();
      g.fillStyle = "#17140c"; g.font = '700 21px "Cabin Condensed",sans-serif'; g.fillText(r.c[2], cx + 19, y + 32); g.textAlign = "right"; g.fillText(r.c[5] + " HP", cx + cw - 19, y + 32); g.textAlign = "left";
      g.fillStyle = "#17140c55"; [[190, 150], [206, 178], [236, 120], [252, 165]].forEach(([d, l]) => g.fillRect(cx + 22, y + d, l, 7));
      g.fillStyle = "#17140c"; g.font = "600 14px Cabin,sans-serif"; g.fillText(r.c[3], cx + 20, y + ch - 20);
      card = { q, r, f: Matcher.finish(ix, r, "normal"), sure: true, read: { finish: "normal" }, options: Matcher.find(ix, { name: r.c[2], number: r.c[3], set: r.set[0], hp: r.c[5] }).options };
    }
    g.fillStyle = "#fff2"; g.beginPath(); g.moveTo(cx, y); g.lineTo(cx + 90, y); g.lineTo(cx - 20, y + ch); g.lineTo(cx - 40, y + ch); g.fill(); g.restore();
    return card;
  }).filter(Boolean);
  for (const k of cards) k.thumb = region(c, ...box(k.q, W, H), 260);
  const url = URL.createObjectURL(await jpeg(c, .9)); if (cur) return;
  cur = { example: true, cards, w: W, h: H, url }; scans = [cur]; render();
}

/* ---------- controls ---------- */
const setMoney = m => { money = m; store.set("currency", m); $("cad").setAttribute("aria-pressed", m === "CAD"); $("usd").setAttribute("aria-pressed", m === "USD"); render(); drawMine(); look(); };
function look() {
  const t = $("search").value.trim(), rows = ix && t ? Matcher.search(ix, t, 25) : [];
  $("webLook").hidden = t.length < 3; $("webLook").textContent = `Look up sales for “${t.length > 34 ? t.slice(0, 33) + "…" : t}”`;
  $("searchRows").hidden = !rows.length;
  $("searchRows").replaceChildren(...rows.map(r => { const f = Matcher.finish(ix, r, ""); return h("li", {}, h("button", { type: "button", className: "row plain", onclick: () => openCard({ r, f, pick: -1, sure: true }) }, h("span", {}, h("b", {}, r.c[2]), h("small", {}, detail(r, f))), h("span", { className: "p" }, priceOf(r, f) ? show(priceOf(r, f)) : "–"))); }));
  $("searchNote").textContent = !t ? "Pokémon and Lorcana show up as you type. For sports, Disney Neon and everything else, type the year, set, name and number, then look up sales." : rows.length === 25 ? "Showing the first 25. Add the number to narrow it." : "";
}
$("webLook").onclick = () => { const c = { web: { typed: $("search").value.trim().slice(0, 160) }, r: null, f: -1, pick: -1, state: "wait" }; openCard(c); priceCards([c]); };
$("cad").onclick = () => setMoney("CAD"); $("usd").onclick = () => setMoney("USD");
$("snap").onclick = () => $("cameraInput").click(); $("pick").onclick = () => $("photoInput").click();
for (const id of ["cameraInput", "photoInput"]) $(id).onchange = e => { const f = [...e.target.files]; e.target.value = ""; if (scans.some(s => s.busy)) return toast("Still reading the last photo"); scanAll(f); };
$("stop").onclick = () => { cur?.ctl?.abort(); cur?.cards.forEach(c => { if (c.state === "wait") fail(c, "Price check stopped."); }); render(); };
$("addBacks").onclick = () => $("backsInput").click();
$("backsInput").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f && cur?.whole && !cur.busy) readBacks(cur, f); };
$("savePage").onclick = () => ripSheet(null, cur.cards.filter(c => !c.key || !items[c.key] || items[c.key].gone));
$("sortNew").onclick = () => { order = "new"; store.set("order", order); drawMine(); }; $("sortTop").onclick = () => { order = "top"; store.set("order", order); drawMine(); };
$("goMine").onclick = () => $("mine").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" });
let typing; $("search").oninput = () => { clearTimeout(typing); typing = setTimeout(look, 140); };
$("fee").value = fee; $("fee").oninput = e => { fee = Math.max(0, Math.min(60, Number(e.target.value) || 0)); store.set("fee", fee); drawMine(); };
let lastW = innerWidth; addEventListener("resize", () => { if (innerWidth !== lastW) { lastW = innerWidth; render(); } });

(async () => {
  setMoney(money);
  try {
    const res = await fetch("prices.json"); if (!res.ok) throw new Error(res.status);
    const reader = res.body.getReader(), chunks = []; let got = 0;
    for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); got += value.length; $("status").textContent = `Loading prices… ${(got / 1e6).toFixed(1)} MB`; }
    ix = Matcher.build(JSON.parse(await new Blob(chunks).text()));
  } catch { $("status").textContent = "Prices didn't load. Check your signal and reload the page."; $("snap").disabled = $("pick").disabled = true; return; }
  const when = new Date(ix.data.updated.replace(/\+0000$/, "Z")).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" });
  $("source").textContent = `Pokémon and Lorcana: TCGplayer market prices for near mint cards, saved ${when}. Everything else: recent sales found by web search when you scan. CAD uses 1 USD = ${ix.data.cad.toFixed(2)} CAD.`;
  drawMine(); look(); await example();
})();
}
