// Matches what Claude read off a card to a row in prices.json.
// Card row: [productId, setIndex, name, number, rarity, hp, [[finish, market, low], ...]]
const Matcher = (() => {
  const plain = s => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/♀/g, " f").replace(/♂/g, " m").replace(/['’`.]/g, "").replace(/&/g, " and ");
  const words = s => plain(s).replace(/[^a-z0-9]+/g, " ").trim();
  const base = s => words(String(s ?? "").replace(/\([^)]*\)|\[[^\]]*\]/g, " ").replace(/δ|delta species/gi, " "));
  // "051/108" -> ["51","108"], "TG05/TG30" -> ["tg5","tg30"]
  const number = s => {
    const parts = plain(s).replace(/[^a-z0-9/]/g, "").split("/")
      .map(p => p.replace(/^([a-z]*)0+(?=\d)/, "$1"));
    return [parts[0] || "", parts[1] || ""];
  };
  const overlap = (a, b) => {
    const A = new Set(a.split(" ").filter(Boolean)), B = new Set(b.split(" ").filter(Boolean));
    if (!A.size || !B.size) return 0;
    let n = 0; for (const w of A) if (B.has(w)) n++;
    return n / Math.max(A.size, B.size);
  };
  // Small spelling slips: one or two letters off still counts.
  const near = (a, b) => {
    if (a === b) return 1;
    if (Math.abs(a.length - b.length) > 2 || a.length < 4) return 0;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const row = [i];
      for (let j = 1; j <= b.length; j++)
        row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = row;
    }
    return prev[b.length] <= (a.length > 7 ? 2 : 1) ? .85 : 0;
  };
  // Reprints and stamped versions share a number with the ordinary card.
  const SPECIAL = /prize pack|jumbo|cosmos|shadowless|stamp|staff|world champ|league|prerelease|exclusive|error|deck|kit|battle academy|cracked ice|classic collection|pattern|promo/;

  function build(data) {
    const byNumber = new Map(), byName = new Map(), byId = new Map(), rows = [];
    const push = (m, k, v) => { const a = m.get(k); a ? a.push(v) : m.set(k, [v]); };
    data.cards.forEach(c => {
      const set = data.sets[c[1]], [n, total] = number(c[3]);
      const r = { c, set, n, total, name: base(c[2]), setw: words(set[0]), lang: set[2],
        special: SPECIAL.test(plain(set[0] + " " + c[2])) };
      r.hay = " " + words(c[2]) + " " + r.setw + " " + words(set[1]) + " " + n + " " + total + " " + plain(c[3]) + " ";
      rows.push(r); byId.set(c[0], r); push(byName, r.name, r);
      if (n) push(byNumber, n, r);
    });
    return { data, rows, byNumber, byName, byId };
  }

  const worth = r => Math.max(0, ...r.c[6].map(p => p[1] || p[2]));

  function score(r, q) {
    let s = 0;
    const same = r.name === q.name ? 1 : Math.max(overlap(r.name, q.name), near(r.name, q.name));
    s += same * 50;
    if (q.n) {
      if (r.n === q.n) s += 30; else if (r.n) s -= 25;
      if (q.total && r.total) s += r.total === q.total ? 25 : -20;
    }
    if (q.code && r.set[1]) s += plain(r.set[1]) === q.code ? 15 : 0;
    if (q.set) s += overlap(r.setw, q.set) * 15;
    if (q.hp && r.c[5]) s += r.c[5] === q.hp ? 8 : -6;
    s += r.lang === q.lang ? 0 : -45;
    if (r.special && !SPECIAL.test(q.extra)) s -= 10;
    if (!r.c[6].length) s -= 3;
    return s;
  }

  function find(ix, read) {
    const [n, total] = number(read.number);
    const q = { n, total, name: base(read.name), code: plain(read.code).replace(/[^a-z0-9]/g, ""), set: words(read.set),
      hp: String(read.hp ?? "").replace(/\D/g, ""), lang: /lorcana/i.test(read.game || "") ? "LO" : /^j/i.test(read.lang || "") ? "JP" : "EN",
      extra: plain([read.set, read.note, read.name].join(" ")) };
    const pool = new Set([...(ix.byName.get(q.name) || []), ...(n && ix.byNumber.get(n) || [])]);
    if (q.name && !ix.byName.has(q.name))
      for (const [k, list] of ix.byName) if (overlap(k, q.name) >= .5 || near(k, q.name)) list.forEach(r => pool.add(r));
    const ranked = [...pool].map(r => ({ r, s: score(r, q) })).filter(x => x.s >= 40).sort((a, b) => b.s - a.s);
    const top = ranked[0], next = ranked[1];
    // A lookalike worth far more (shadowless, stamped) always earns a second look.
    const trap = !!top && ranked.some(x => x !== top && x.r.name === top.r.name && x.r.n === top.r.n && x.r.lang === top.r.lang
      && (x.r.total === top.r.total || !x.r.total) && worth(x.r) >= 10 && worth(x.r) >= 1.5 * worth(top.r));
    return { top: top?.r || null, sure: !!top && !trap && top.s >= 95 && (!next || top.s - next.s >= 8),
      options: ranked.slice(0, 8).map(x => x.r) };
  }

  // Which printing's price to show, given what the card looked like.
  function finish(ix, r, seen) {
    const F = ix.data.finishes, have = r.c[6], f = plain(seen);
    if (!have.length) return -1;
    const want = /reverse/.test(f) ? ["Reverse Holofoil"]
      : /1st|first/.test(f) ? ["1st Edition Holofoil", "1st Edition"]
      : /holo|foil/.test(f) ? ["Holofoil", "Cold Foil", "Unlimited Holofoil", "1st Edition Holofoil"] : [];
    for (const w of [...want, "Normal", "Unlimited", "Holofoil", "Unlimited Holofoil"]) {
      const i = have.findIndex(p => F[p[0]] === w); if (i >= 0) return i;
    }
    return 0;
  }

  function search(ix, text, limit = 30) {
    const t = words(String(text).replace(/\b0+(?=\d)/g, "")).split(" ").filter(Boolean);
    if (!t.length || (t.length === 1 && t[0].length < 2)) return [];
    const hits = ix.rows.filter(r => t.every(w => r.hay.includes(" " + w)));
    const exact = r => t.filter(w => r.hay.includes(" " + w + " ")).length + (t.join(" ").startsWith(r.name) ? 1 : 0);
    return hits.map(r => [r, exact(r)]).sort(([a, x], [b, y]) => y - x || (a.lang > b.lang) - (a.lang < b.lang)
      || a.special - b.special || worth(b) - worth(a)).slice(0, limit).map(x => x[0]);
  }
  return { build, find, finish, search, worth, plain, words };
})();
if (typeof module !== "undefined") module.exports = Matcher;
