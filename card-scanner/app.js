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
let scans = [], cur = null, items = store.get("items", {}), save = null;

/* ---------- money and labels ---------- */
const rate = () => money === "CAD" ? (ix?.data.cad || 1) : 1;
const fmt = v => (v < 0 ? "−$" : "$") + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const show = usd => fmt(usd * rate());
const priceOf = (r, f) => { const p = r?.c[6][f]; return p ? p[1] || p[2] : 0; };
const setName = r => r.set[0].replace(/^[A-Z0-9&.a-z-]{1,8}: /, "").replace(" - ", " ");
const finName = (r, f) => r.c[6][f] ? ix.data.finishes[r.c[6][f][0]].replace(" Holofoil", " holo").replace("Holofoil", "Holo").replace("Normal", "Non-holo") : "";
const detail = (r, f) => [setName(r), r.c[3], finName(r, f), r.lang === "JP" && "Japanese"].filter(Boolean).join(" · ");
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
const READ = tiles => `You are reading trading cards in a photo taken at a card shop, so each one can be matched to a price database.
Image 1 is the whole photo.${tiles ? " Images 2 to 5 are closer views of its top-left, top-right, bottom-left and bottom-right parts (they overlap); use them to read the small print." : ""}

Find every card whose front is at least half visible, in reading order. For each, work out exactly which card it is. The collector number, usually at the bottom (like 51/108, 025/165, TG05/TG30 or SWSH048), matters most: transcribe it as printed. If you cannot read it, use "" and never guess a number. Many cards are reprinted in later sets that look like the originals (Evolutions looks like Base Set), so check the number, HP and copyright line before naming the set.

Reply with one JSON object per line, one line per card, and nothing else:
{"q":[x1,y1,x2,y2,x3,y3,x4,y4],"game":"pokemon","name":"Mewtwo","number":"51/108","code":"","set":"XY Evolutions","hp":"130","lang":"EN","finish":"normal","slab":"","note":""}

q: the card's corners in image 1, going top-left, top-right, bottom-right, bottom-left of the card itself, each as 0 to 1000 of the image's width (x) and height (y).
game: "pokemon", or the other game's name.
name: the English card name with its suffix (V, VMAX, VSTAR, ex, EX, GX), translated if the card is Japanese.
code: the short set code printed beside the number on newer cards (like PRE or OBF), else "".
lang: "EN", "JP" or the language.
finish: "normal", "holo", "reverse" (foil everywhere except the picture) or "1st" (a 1st Edition stamp).
slab: grader and grade if it is in a graded case, like "PSA 10", else "".
note: anything that changes which version it is, such as "shadowless", "Prize Pack stamp", "prerelease stamp" or "staff stamp", else "".`;

const SECOND = list => `Each image is one Pokémon card cropped from a photo, in this order. Decide which listed version each card is. Look at the collector number, set symbol, copyright line, foil pattern and any stamp or missing shadow beside the picture frame. Prefer the ordinary version unless you can see what makes it special.

${list}

Reply with one JSON object per line and nothing else, using the image number:
{"image":1,"id":12345,"number":"51/108","finish":"normal","certain":true}
id is 0 if none of the listed versions fits. finish is "normal", "holo", "reverse" or "1st". certain is false if the photo is too blurred to tell.`;

const WHY = {
  not_granted: "Claude wasn't allowed to read the photo. Reload the page to be asked again.",
  sampling_disabled: "Claude isn't available on this account.",
  images_unavailable: "This view can't send photos to Claude. Open the page in the Claude app or on claude.ai.",
  rate_limited: "Too many scans for now. Wait a bit, then try again.",
  session_expired: "Sign in to Claude again, then rescan.",
  image_rejected: "That photo couldn't be read. Try another one.",
  refused: "Claude declined that photo. Try another one.",
  none: "Scanning needs this page open in the Claude app or on claude.ai, signed in. Card lookup still works.",
};
// Named to match the reference; anything unavailable falls back to the default tier.
const BRAIN = { model: "claude-opus-5-6", effort: "low", modelTier: "default" };

const lines = onLine => { // turns a growing answer into finished JSON lines
  let used = 0;
  const take = l => { const a = l.indexOf("{"), b = l.lastIndexOf("}"); if (a >= 0 && b > a) try { onLine(JSON.parse(l.slice(a, b + 1))); } catch {} };
  return (text, end) => {
    let i; while ((i = text.indexOf("\n", used)) >= 0) { take(text.slice(used, i)); used = i + 1; }
    if (end && used < text.length) { take(text.slice(used)); used = text.length; }
  };
};
const sampleReady = window.claude?.use ? window.claude.use("sample").catch(() => null) : Promise.resolve(null);

/* ---------- a scan ---------- */
function addCard(scan, raw, full) {
  const q = Array.isArray(raw.q) ? raw.q.map(Number) : [];
  if (q.length !== 8 || !q.every(Number.isFinite)) return;
  const card = { q: q.map(v => Math.max(0, Math.min(1000, v))), read: raw, r: null, f: -1, sure: false, options: [] };
  const [x, y, w, hh] = box(card.q, full.width, full.height);
  card.thumb = region(full, x, y, w, hh, 260);
  card.pokemon = /pok/i.test(raw.game || "pokemon");
  if (card.pokemon) {
    const m = Matcher.find(ix, raw);
    Object.assign(card, { r: m.top, sure: m.sure, options: m.options, f: m.top ? Matcher.finish(ix, m.top, raw.finish) : -1 });
  }
  scan.cards.push(card);
}
async function secondLook(scan, full, sample, signal) {
  const doubt = scan.cards.filter(c => c.pokemon && !c.sure && c.options.length).slice(0, scan.maxImages);
  if (!doubt.length) return;
  scan.status = doubt.length === 1 ? "Taking a closer look at 1 card" : `Taking a closer look at ${doubt.length} cards`;
  render();
  const images = [];
  for (const c of doubt) images.push(await jpeg(region(full, ...box(c.q, full.width, full.height, 8), 1300), .9));
  const list = doubt.map((c, i) => `Image ${i + 1}, first read as ${JSON.stringify([c.read.name, c.read.number])}:\n` + c.options.map(r =>
    `  id ${r.c[0]}: ${r.c[2]}, ${r.set[0]} (${r.set[3]}), number ${r.c[3] || "none"}, ${r.c[4] || "no rarity"}, ${r.lang}`).join("\n")).join("\n");
  const feed = lines(a => {
    const c = doubt[a.image - 1], r = ix.byId.get(Number(a.id));
    if (!c || c.touched || !r || !c.options.includes(r)) return;
    c.r = r; c.f = Matcher.finish(ix, r, a.finish || c.read.finish); c.sure = a.certain === true;
  });
  const { text } = await sample(SECOND(list), { ...BRAIN, images, signal });
  feed(text, true);
}
async function scanFile(file) {
  if (!ix) return toast("Prices are still loading");
  const scan = { cards: [], busy: true, status: "Opening the photo", start: Date.now(), ctl: new AbortController() };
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
    const feed = lines(raw => { addCard(scan, raw, full); render(); });
    const { text, truncated } = await sample(READ(tiles), { ...BRAIN, images, signal: scan.ctl.signal, onText: u => feed(u.text) });
    feed(text, true);
    if (!scan.cards.length) throw { code: "nocards" };
    try { await secondLook(scan, full, sample, scan.ctl.signal); } catch (e) { scan.unchecked = true; }
    scan.error = truncated ? "The page was too full to finish. Scan half at a time." : "";
  } catch (e) {
    scan.error = e?.code === "cancelled" ? "Stopped." : e?.code === "nocards" ? "No cards found. Get closer, fill the frame and avoid glare."
      : WHY[e?.code] || "The scan didn't go through. Check your signal and try again.";
  } finally {
    if (full) full.width = full.height = 0; // give the memory back
    scan.busy = false; render();
  }
}
async function scanAll(files) { for (const f of files) await scanFile(f); }

/* ---------- drawing the page ---------- */
const NS = "http://www.w3.org/2000/svg";
const cardPrice = c => priceOf(c.r, c.f);
let clock;
function render() {
  const s = cur; if (!s) return;
  const shot = $("shot"), best = s.cards.filter(cardPrice).sort((a, b) => cardPrice(b) - cardPrice(a));
  if (s.url && shot.dataset.url !== s.url) { shot.dataset.url = s.url; shot.replaceChildren(h("img", { src: s.url, width: s.w, height: s.h, alt: s.example ? "Example binder page with nine drawn cards" : "Your photo" })); }
  if (!s.url) { delete shot.dataset.url; shot.replaceChildren(); }
  shot.querySelectorAll("svg,.tag").forEach(e => e.remove());
  if (s.url && s.cards.length) {
    const svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", "0 0 1000 1000"); svg.setAttribute("preserveAspectRatio", "none");
    const width = shot.querySelector("img").clientWidth || 360, tags = [];
    for (const c of s.cards) {
      const p = document.createElementNS(NS, "polygon"), top = c === best[0] && s.cards.length > 1 && !s.busy;
      p.setAttribute("points", c.q.join(" ")); if (top) p.setAttribute("class", "best"); p.addEventListener("click", () => openCard(c)); svg.append(p);
      const price = cardPrice(c), cw = box(c.q, width, width)[2];
      const t = h("button", { type: "button", className: "tag" + (top ? " best" : "") + (price ? "" : " dim"), onclick: () => openCard(c) },
        price ? show(price) + (c.sure ? "" : " ?") : c.r ? "No price" : "Tap to find");
      t.setAttribute("aria-label", `${c.r ? c.r.c[2] : c.read.name || "Unknown card"}, ${t.textContent}`);
      t.style.left = (c.q[0] + c.q[2] + c.q[4] + c.q[6]) / 40 + "%"; t.style.top = (c.q[1] + c.q[3] + c.q[5] + c.q[7]) / 40 + "%";
      t.style.fontSize = Math.max(11, Math.min(19, cw / (t.textContent.length * .62))) + "px"; tags.push(t);
    }
    shot.append(svg, ...tags);
  }
  const total = s.cards.reduce((a, c) => a + cardPrice(c), 0), n = s.cards.length, many = n === 1 ? "1 card" : n + " cards";
  $("meter").hidden = $("stop").hidden = !s.busy;
  clearInterval(clock);
  const say = () => { $("status").textContent = s.busy ? `${s.status}… ${Math.round((Date.now() - s.start) / 1000)} s` + (n ? `, ${many} so far` : "") : s.example ? "Example page with drawn cards and real prices. Tap Scan cards to price a real one." : s.error || (n ? "Tap a card for details." + (s.cards.some(c => !c.sure) ? " A ? means check the match." : "") : ""); };
  say(); if (s.busy) clock = setInterval(say, 1000);
  $("pages").hidden = scans.length < 2;
  $("pages").replaceChildren(...scans.map((p, i) => h("button", { type: "button", "aria-current": String(p === s), onclick: () => { cur = p; render(); } },
    `Page ${i + 1}  ${show(p.cards.reduce((a, c) => a + cardPrice(c), 0))}`)));
  const on = $("pages").querySelector("[aria-current=true]"); if (on) $("pages").scrollLeft = on.offsetLeft - 16;
  $("foundTitle").textContent = n ? `${many} on this page` : "On this page"; $("foundSum").textContent = n ? show(total) : "";
  $("foundRows").replaceChildren(...[...s.cards].sort((a, b) => cardPrice(b) - cardPrice(a)).map(c => h("li", {}, h("button", { type: "button", className: "row", onclick: () => openCard(c) },
    c.thumb, h("span", {}, h("b", {}, c.r ? c.r.c[2] : c.read.name || "Unknown card"),
      h("small", {}, c.r ? detail(c.r, c.f) : c.pokemon ? "No match found" : `${c.read.game}: only Pokémon prices are loaded`), c.read.slab ? h("small", {}, `${c.read.slab}: price is for an ungraded copy`) : null),
    h("span", { className: "p" }, cardPrice(c) ? show(cardPrice(c)) : "–", c.r && !c.sure ? h("small", {}, "check match") : null)))));
}

/* ---------- card sheet ---------- */
const sheet = $("sheet");
sheet.addEventListener("click", e => { if (e.target === sheet) sheet.close(); });
const dealText = (market, shop) => { // both in the shown currency
  if (!(shop > 0) || !market) return null;
  const pct = Math.round(shop / market * 100), gain = market * (1 - fee / 100) - shop;
  return [h("strong", { className: gain < 0 ? "bad" : "" }, `${pct}% of market`), h("small", {}, gain >= 0 ? `About ${fmt(gain)} profit after ${fee}% fees` : `About ${fmt(-gain)} loss after ${fee}% fees`)];
};
function openCard(c) { // c: a scanned card, or {r,f} from search or the list
  const r = c.r, thumb = c.thumb && region(c.thumb, 0, 0, c.thumb.width, c.thumb.height, 400);
  const close = h("button", { type: "button", className: "x", "aria-label": "Close", onclick: () => sheet.close() }, "×");
  const parts = [h("div", { className: "top" + (thumb ? "" : " bare") }, thumb, h("div", {}, h("h2", {}, r ? r.c[2] : c.read?.name || "Unknown card"),
    h("p", {}, r ? [setName(r), r.set[3]].filter(Boolean).join(", ") : "No match in the price list"), r ? h("small", {}, [r.c[3], r.c[4] !== "None" && r.c[4], r.lang === "JP" && "Japanese"].filter(Boolean).join(" · ")) : null), close)];
  const redo = () => { if (cur?.cards.includes(c)) render(); openCard(c); };
  if (c.read?.slab) parts.push(h("p", { className: "warn" }, `This looks like a ${c.read.slab} slab. The price here is for an ungraded copy, so check sold listings for the grade.`));
  if (r) {
    const have = r.c[6];
    if (have.length) parts.push(h("div", { className: "fin", role: "group", "aria-label": "Printing" }, have.map((p, i) => h("button", { type: "button", "aria-pressed": String(i === c.f), onclick: () => { c.f = i; c.touched = true; redo(); } },
      h("span", {}, finName(r, i), h("small", {}, p[1] ? (p[2] ? `lowest listing ${show(p[2])}` : "market price") : "no recent sales, listing price")), h("b", {}, show(p[1] || p[2]))))));
    else parts.push(h("p", { className: "warn" }, "TCGplayer has no price for this card right now."));
    const market = priceOf(r, c.f) * rate();
    const out = h("div", {}), input = h("input", { id: "shopPrice", type: "number", inputMode: "decimal", min: 0, step: "0.01", placeholder: "0.00", value: c.shop ? (c.shop * rate()).toFixed(2) : "" });
    const calc = () => { c.shop = Number(input.value) / rate() || 0; out.replaceChildren(...(dealText(market, Number(input.value)) || [h("small", {}, "See how it compares with market")])); };
    input.addEventListener("input", calc); calc();
    parts.push(h("div", { className: "deal" }, h("label", { htmlFor: "shopPrice" }, `Shop's price (${money})`), input, out));
    const saved = c.key && items[c.key];
    parts.push(h("div", { className: "act" },
      h("button", { type: "button", className: "btn go", onclick: () => { keep(c); sheet.close(); toast(saved ? "Updated in your list" : "Added to your list"); } }, saved ? "Save changes" : "Add to my list"),
      saved ? h("button", { type: "button", className: "btn", onclick: () => { drop(c.key); sheet.close(); toast("Removed"); } }, "Remove") : null,
      h("button", { type: "button", className: "btn", onclick: () => copy(listing(r, c.f), "Listing title copied") }, "Copy listing title"),
      h("a", { className: "btn", href: `https://www.tcgplayer.com/product/${Number(r.c[0])}`, target: "_blank", rel: "noopener" }, "TCGplayer")));
  }
  if (c.options) {
    const find = h("input", { type: "search", id: "fixSearch", autocomplete: "off", placeholder: "Search for the right card", "aria-label": "Search for the right card" }), list = h("div", { className: "opt" });
    const fill = rows => list.replaceChildren(...rows.filter(o => o !== r).map(o => { const f = Matcher.finish(ix, o, c.read.finish); return h("button", { type: "button", onclick: () => { Object.assign(c, { r: o, f, sure: true, touched: true }); redo(); sheet.scrollTop = 0; } }, h("span", {}, o.c[2], h("small", {}, detail(o, f))), h("b", {}, priceOf(o, f) ? show(priceOf(o, f)) : "–")); }));
    find.addEventListener("input", () => fill(find.value.trim() ? Matcher.search(ix, find.value, 12) : c.options)); fill(c.options);
    parts.push(h("div", {}, h("h3", {}, r ? "Not this card?" : "Find it yourself"), r && !c.sure ? h("p", { className: "warn", style: "margin-bottom:8px" }, "Check the set and number against the real card. Similar versions can be worth very different amounts.") : null, find, h("div", { style: "height:8px" }), list),
      r && !c.sure ? h("button", { type: "button", className: "btn", onclick: () => { c.sure = c.touched = true; redo(); } }, "Yes, it's this card") : null);
  }
  sheet.replaceChildren(h("div", { className: "sheet" }, parts));
  if (!sheet.open) sheet.showModal();
}
const listing = (r, f) => { // eBay titles stop at 80 characters
  const bits = ["Pokemon", r.c[2].replace(/[()[\]]/g, ""), r.c[3], setName(r), /holo$/i.test(finName(r, f)) && finName(r, f) !== "Non-holo" ? finName(r, f).replace(" holo", " Holo") : "", r.lang === "JP" ? "Japanese" : "", !/None|Common/.test(r.c[4]) ? r.c[4] : ""].filter(Boolean);
  while (bits.join(" ").length > 80 && bits.length > 3) bits.pop();
  return bits.join(" ").slice(0, 80);
};

/* ---------- buy list: kept on this device, and in the page's private store when there is one ---------- */
const remember = () => { store.set("items", items); drawMine(); };
function keep(c) {
  const key = c.key || Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  items[key] = { id: c.r.c[0], finish: ix.data.finishes[c.r.c[6][c.f]?.[0]] || "", shop: c.shop || 0, at: items[key]?.at || Date.now(), wait: 1 };
  c.key = key; remember(); push(key);
}
function drop(key) { items[key] = { gone: 1, wait: 1 }; remember(); push(key); }
async function push(key) {
  if (!save) return;
  const it = items[key], { wait, ...doc } = it;
  try { it.gone ? await save.doc(key).delete() : await save.doc(key).set(doc); if (items[key] === it) { if (it.gone) delete items[key]; else delete it.wait; store.set("items", items); } }
  catch { /* stays marked as waiting and is sent on the next visit */ }
}
(async () => {
  const use = n => window.claude?.use ? window.claude.use(n).catch(() => null) : null;
  const [db, user] = await Promise.all([use("db"), use("user")]); if (!db || !user) return;
  const id = await user.id(); if (!id) return;
  const path = "data/users/" + id; save = { doc: k => db.doc(path + "/" + k) };
  db.collection(path).onSnapshot(snap => {
    if (snap.metadata?.fromCache) return;
    const next = {}; snap.docs.forEach(d => next[d.id] = { ...d.data() });
    for (const [k, v] of Object.entries(items)) if (v.wait) next[k] = v;
    items = next; remember();
  }, () => {});
  Object.keys(items).filter(k => items[k].wait).forEach(push);
})().catch(() => {});
function drawMine() {
  if (!ix) return;
  const list = Object.entries(items).filter(([, v]) => !v.gone && ix.byId.has(Number(v.id))).sort((a, b) => b[1].at - a[1].at).map(([key, v]) => {
    const r = ix.byId.get(Number(v.id)), f = r.c[6].findIndex(p => ix.data.finishes[p[0]] === v.finish); return { key, r, f: f < 0 && r.c[6].length ? 0 : f, shop: Number(v.shop) || 0 }; });
  const paid = list.reduce((a, x) => a + x.shop, 0), market = list.reduce((a, x) => a + priceOf(x.r, x.f), 0);
  $("tPaid").textContent = show(paid); $("tMarket").textContent = show(market); $("tProfit").textContent = show(market * (1 - fee / 100) - paid);
  $("tProfit").className = market * (1 - fee / 100) - paid < 0 ? "bad" : "";
  $("mineEmpty").hidden = !!list.length; $("mineRows").hidden = !list.length; $("copyList").disabled = !list.length;
  $("goMine").textContent = list.length ? `My list (${list.length})` : "My list";
  $("mineRows").replaceChildren(...list.map(x => h("li", {}, h("button", { type: "button", className: "row plain", onclick: () => openCard(x) },
    h("span", {}, h("b", {}, x.r.c[2]), h("small", {}, detail(x.r, x.f))), h("span", { className: "p" }, x.shop ? show(x.shop) : "No price set", h("small", {}, `market ${show(priceOf(x.r, x.f))}`))))));
  $("copyList").onclick = () => copy(list.map(x => `${x.r.c[2]}, ${detail(x.r, x.f)}: shop ${x.shop ? show(x.shop) : "-"}, market ${show(priceOf(x.r, x.f))}`).join("\n") + `\nTotal: shop ${show(paid)}, market ${show(market)} ${money}`, "List copied");
}

/* ---------- example page, drawn here so nobody's photo is used ---------- */
async function example() {
  // The nine cards from the reference photo, by TCGplayer id.
  const nine = [[451790, "#c8323c", "#f6b6d8"], [124027, "#e8793c", "#f4c69a"], [124051, "#d9b52c", "#f3e39a"], [226598, "#6f9fd8", "#dfe9f7"], [124032, "#e8793c", "#f8d8a8"], [124050, "#d9b52c", "#9bbccb"], [124064, "#8a5aa8", "#cdb0dc"], [124060, "#6b4796", "#b79ad0"], [124061, "#8a5aa8", "#a99bb5"]];
  const W = 1200, H = 1180, c = canvas(W, H), g = c.getContext("2d");
  g.fillStyle = "#3a3630"; g.fillRect(0, 0, W, H);
  const M = new DOMMatrix([.985, -.085, .1, .985, 45, 90]); g.setTransform(M);
  g.fillStyle = "#000a"; g.beginPath(); g.roundRect(-8, 6, 1062, 1102, 26); g.fill();
  g.fillStyle = "#191a1d"; g.beginPath(); g.roundRect(-20, -20, 1062, 1102, 26); g.fill();
  await document.fonts?.load?.('700 24px "Cabin Condensed"').catch(() => {});
  const cards = nine.map(([id, dark, light], i) => {
    const r = ix.byId.get(id), x = 22 + (i % 3) * 336, y = 14 + Math.floor(i / 3) * 352, w = 306, hh = 330; if (!r) return null;
    g.fillStyle = "#26282d"; g.beginPath(); g.roundRect(x - 9, y - 8, w + 18, hh + 18, 8); g.fill();
    const cx = x + 38, cw = 230, ch = 322; g.save(); g.beginPath(); g.roundRect(cx, y, cw, ch, 11); g.clip();
    g.fillStyle = r.c[4] === "Ultra Rare" ? "#c9cdd3" : "#f3cf3f"; g.fillRect(cx, y, cw, ch);
    g.fillStyle = light; g.fillRect(cx + 10, y + 10, cw - 20, ch - 20);
    const sky = g.createLinearGradient(0, y + 38, 0, y + 170); sky.addColorStop(0, light); sky.addColorStop(1, dark); g.fillStyle = sky; g.fillRect(cx + 19, y + 40, cw - 38, 128);
    g.fillStyle = "#fff6"; g.beginPath(); g.arc(cx + 70, y + 84, 26, 0, 7); g.fill();
    g.fillStyle = dark; g.beginPath(); g.ellipse(cx + 125, y + 168, 88, 44, 0, Math.PI, 0); g.fill();
    g.fillStyle = "#0003"; g.beginPath(); g.ellipse(cx + 165, y + 168, 60, 26, 0, Math.PI, 0); g.fill();
    g.fillStyle = "#17140c"; g.font = '700 21px "Cabin Condensed",sans-serif'; g.fillText(r.c[2], cx + 19, y + 32); g.textAlign = "right"; g.fillText(r.c[5] + " HP", cx + cw - 19, y + 32); g.textAlign = "left";
    g.fillStyle = "#17140c55"; [[190, 150], [206, 178], [236, 120], [252, 165]].forEach(([d, l]) => g.fillRect(cx + 22, y + d, l, 7));
    g.fillStyle = "#17140c"; g.font = "600 14px Cabin,sans-serif"; g.fillText(r.c[3], cx + 20, y + ch - 20);
    g.fillStyle = "#fff2"; g.beginPath(); g.moveTo(cx, y); g.lineTo(cx + 90, y); g.lineTo(cx - 20, y + ch); g.lineTo(cx - 40, y + ch); g.fill(); g.restore();
    const q = [[cx, y], [cx + cw, y], [cx + cw, y + ch], [cx, y + ch]].flatMap(([a, b]) => { const p = M.transformPoint(new DOMPoint(a, b)); return [p.x / W * 1000, p.y / H * 1000]; });
    return { q, r, f: Matcher.finish(ix, r, "normal"), sure: true, pokemon: true, read: { name: r.c[2], finish: "normal" }, options: Matcher.find(ix, { name: r.c[2], number: r.c[3], set: r.set[0], hp: r.c[5] }).options };
  }).filter(Boolean);
  for (const k of cards) k.thumb = region(c, ...box(k.q, W, H), 260);
  const url = URL.createObjectURL(await jpeg(c, .9)); if (cur) return;
  cur = { example: true, cards, w: W, h: H, url }; scans = [cur]; render();
}

/* ---------- controls ---------- */
const setMoney = m => { money = m; store.set("currency", m); $("cad").setAttribute("aria-pressed", m === "CAD"); $("usd").setAttribute("aria-pressed", m === "USD"); render(); drawMine(); look(); };
function look() {
  const t = $("search").value.trim(), rows = ix && t ? Matcher.search(ix, t, 25) : [];
  $("searchRows").hidden = !rows.length;
  $("searchRows").replaceChildren(...rows.map(r => { const f = Matcher.finish(ix, r, ""); return h("li", {}, h("button", { type: "button", className: "row plain", onclick: () => openCard({ r, f }) }, h("span", {}, h("b", {}, r.c[2]), h("small", {}, detail(r, f))), h("span", { className: "p" }, priceOf(r, f) ? show(priceOf(r, f)) : "–"))); }));
  $("searchNote").textContent = !t ? "English and Japanese cards. Works without using Claude." : rows.length ? (rows.length === 25 ? "Showing the first 25. Add the number to narrow it." : "") : "No card found. Try just the name, or just the number.";
}
$("cad").onclick = () => setMoney("CAD"); $("usd").onclick = () => setMoney("USD");
$("snap").onclick = () => $("cameraInput").click(); $("pick").onclick = () => $("photoInput").click();
for (const id of ["cameraInput", "photoInput"]) $(id).onchange = e => { const f = [...e.target.files]; e.target.value = ""; if (cur?.busy) return toast("Still scanning the last photo"); scanAll(f); };
$("stop").onclick = () => cur?.ctl?.abort();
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
  const day = new Date(ix.data.updated.replace(/\+0000$/, "Z")).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" });
  $("source").textContent = `TCGplayer market prices for near mint cards, saved ${day}. CAD uses 1 USD = ${ix.data.cad.toFixed(2)} CAD. They don't update by themselves.`;
  drawMine(); look(); await example();
})();
}
