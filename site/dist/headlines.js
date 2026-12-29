/* Headlines for the graphics. Every one is worked out from the numbers on that graphic, so it's always true.
   Each function gives a short list, best first. The plain title is always the last choice, and you can type your own. */
const HEADS = (() => {
  const f1 = v => savFmt(v), N = p => callName(p), T = teamShort, few = (...l) => l.filter(Boolean);
  /* "Won by 6" wording for a finished game. f: flowPoints, sign: 1 when the home team won. */
  const lead = (s, f) => {
    const w = s.find(x => x.won), l = s.find(x => !x.won), by = w.score - l.score, hole = f ? Math.max(0, w.home ? -f.low : f.high) : 0, most = f ? (w.home ? f.high : -f.low) : by;
    return few(hole >= 10 && [`Down ${hole}.`, `Won by ${by}.`], f && hole === 0 && ['Never', 'trailed'], f?.changes >= 12 && [`${f.changes} lead`, 'changes'], most - by >= 10 && [`Up ${most}.`, `Won by ${by}.`], [T(w.code), `by ${by}`]);
  };
  return {
    lead,
    form(p, on, s) { const n = on[2].length; return few(n >= 5 && s.pts >= 20 && `${f1(s.pts)} a night`, n >= 5 && s.ts >= 62 && s.fga >= 8 && `Shooting ${f1(s.ts)}%`, n >= 5 && s.ast >= 9 && `${f1(s.ast)} assists a night`, n >= 5 && s.reb >= 11 && `${f1(s.reb)} boards a night`); },
    season: p => few(p.ppg >= 25 && `${f1(p.ppg)} a night`, p.apg >= 9 && `${f1(p.apg)} assists a night`, p.rpg >= 11 && `${f1(p.rpg)} boards a night`),
    bars: bars => [...bars].sort((a, b) => b.pct - a.pct).filter(b => b.pct >= 80).slice(0, 3).map(b => `Top ${Math.max(1, 100 - b.pct)}% in ${b.name.toLowerCase()}`),
    trend(r, key) { const pct = TRENDS[key][2], v = x => savFmt(x, pct); return few(r.word === 'Trending up' && r.before !== null && `${v(r.before)} to ${v(r.now)}`, r.word === 'Trending up' && 'Trending up', r.word); },
    shots(shots) { const z = [['from three', shots.filter(s => s.three), .4, 8], ['at the rim', shots.filter(s => !s.three && Math.hypot(s.x - 25, s.y) <= 4), .7, 8], ['from the field', shots, .5, 10]]; return z.map(([w, l, need, min]) => { const m = l.filter(s => s.made).length; return l.length >= min && m / l.length >= need && `${m} of ${l.length} ${w}`; }).filter(Boolean); },
    career(list, best, k) { const now = list.at(-1); return few(best.year === NOW_YEAR && list.length > 2 && now === best && bestWord(best), best.year !== NOW_YEAR && `${savFmt(best[k], /Pct/.test(k))} in ${best.label}`); },
    contract(p, rows) { const opt = rows.findIndex((r, i) => i && r[2]), end = r => r[0] + 1; return few(rows.length === 1 && `Up in ${end(rows[0])}`, opt === 1 && rows[1][2] === 'player' && `Can walk in ${end(rows[0])}`, `Signed through ${end(rows[opt > 0 ? opt - 1 : rows.length - 1])}`); },
    two: (a, b, tail = '') => { const [x, y] = shortNames(a, b); return [`${x} or ${y}${tail}?`]; },
    top(rows, key, desc) { const [a, b, c] = rows, gap = a && b ? Math.round(Math.abs(parseFloat(a.value) - parseFloat(b.value)) * 10) / 10 : 0, /* the gap between the numbers people see */ word = { ppg: 'a point', rpg: 'a rebound', apg: 'an assist' }[key]; return few(desc && b && a.value === b.value && c?.value !== b.value && `${N(a.p)} and ${N(b.p)}, tied`, desc && b && a.value !== b.value && word && gap < .5 && `${N(a.p)} by less than half ${word}`, desc && b && a.value !== b.value && gap >= .5 && ['ppg', 'rpg', 'apg', 'spg', 'bpg'].includes(key) && `${N(a.p)} by ${gap.toFixed(1)}`); },
    night(p, me, them) { const [x, y, z] = [p.pts, p.reb, p.ast].map(Number); return few(x >= 10 && y >= 10 && z >= 10 && 'Triple-double', x >= 30 && `${x} on the ${T(them.code)}`, x >= 20 && Math.max(y, z) >= 10 && Math.min(y, z) < 10 && `${x} and ${Math.max(y, z)}`); },
    five(won) { const n = won.findIndex(w => w !== won[0]), run = n < 0 ? won.length : n, k = won.filter(Boolean).length; return few(run >= 3 && `${won[0] ? 'Won' : 'Lost'} ${run === won.length ? 'all ' + run : run + ' straight'}`, `${k}-${won.length - k}`); },
    out(list, code) { const out = list.filter(r => r.kind === 'out'), star = out[0]; return few(code && star && (statsOf(star.name)?.ppg || 0) >= 15 && `No ${lastName(star.name)}`, code && out.length >= 2 && `${out.length} ${T(code)} out`); },
    money(t, r) { const d = t.tax - r.tax; return few(t.apron > r.apron2 && 'Over the second apron', d > 0 && `${millions(d)} over the tax`, d <= 0 && d > -5e6 && `${millions(-d)} under the tax`); },
    table(rows) { const g = Number(rows[1]?.gamesBehind); return few(g > 0 && `${T(rows[0].code)} by ${rows[1].gamesBehind}`, g === 0 && `${T(rows[0].code)} and ${T(rows[1].code)}, tied`); },
    picks(mine) { const road = mine.filter(m => m.pick === m.away).length; return few(mine.length >= 3 && road === mine.length && 'Road teams only', mine.length >= 3 && !road && 'Home teams only'); },
  };
})();
/* The chosen headline, plus everything the preview offers. */
const pickHead = (args, list, plain) => { const all = [...new Set([...list, plain].filter(Boolean))], own = args.own && String(args.head || '').trim(); return { head: own || (all.includes(args.head) ? args.head : all[0]), heads: all }; };
