/* "Make it work": the smallest changes that turn a trade the rules block into one they allow.
   Every suggestion is run through the same trade checker before it's shown. Pure function, no page code.
   fixTrade(league, trade, { points: name => points a game }) gives up to three [{ moves, date, verdict, add, drop, wait }]. */
function fixTrade(league, trade, { points = () => 0, most = 3 } = {}) {
  const { rules } = league, all = league.teams, man = m => all[m.from].players.find(p => p.id === m.player), found = [];
  if (trade.date > rules.deadline || trade.teams.length < 2) return [];
  // Everything gets tried on the first day all of them can be traded. Someone locked past the deadline can't be fixed.
  const locked = trade.moves.map(man).filter(p => p?.until > trade.date).map(p => p.until).sort().at(-1) || ''; if (locked > rules.deadline) return [];
  const base = locked || trade.date, later = d => (d > trade.date ? { wait: d } : {});
  const good = (moves, date) => { const v = checkTrade(league, { ...trade, date, moves }).verdict; return v === 'works' || v === 'check' ? v : ''; };
  const keep = (kind, cost, x) => { const date = x.date || base, verdict = good(x.moves, date); if (verdict) found.push({ ...later(date), ...x, date, kind, verdict, cost: cost + (verdict === 'check' ? 12 : 0) }); return verdict; };
  const star = p => points(p.name) >= 18 || p.salary >= 38e6, size = p => p.salary / 1e6 + points(p.name) * 2; // nobody fixes a trade by throwing in a star
  // 1. Same trade, later.
  const days = [...new Set(trade.moves.map(man).filter(Boolean).flatMap(p => [p.until, combineDate(p, rules), ...(p.notTo || []).map(x => x.until)]))].filter(d => d > trade.date && d <= rules.deadline).sort();
  days.some(d => keep('wait', 8, { moves: trade.moves, date: d }));
  // 2. Add one more player, or take one piece out.
  const spare = code => all[code].players.filter(p => !p.twoWay && p.salary && !star(p) && !(p.until > base) && !p.ntc && !trade.moves.some(m => m.player === p.id));
  const adds = trade.teams.flatMap(from => spare(from).flatMap(p => trade.teams.filter(to => to !== from && !p.notTo?.some(x => x.team === to && x.until >= base)).map(to => ({ p, move: { player: p.id, from, to } })))).sort((a, b) => size(a.p) - size(b.p));
  for (const { p, move } of adds) keep('add' + move.from, size(p), { moves: [...trade.moves, move], add: [{ p, from: move.from, to: move.to }] });
  if (trade.moves.length > 2) for (const m of trade.moves) { const p = m.player && man(m); keep('drop', 10 + (p ? size(p) : 20), { moves: trade.moves.filter(x => x !== m), drop: [m] }); }
  // 3. Only when one change isn't enough: one from each side, or two from one team. Cheapest pairs first, and it stops after a while.
  if (!found.length) {
    const pairs = adds.flatMap((a, i) => adds.slice(i + 1).filter(b => b.p !== a.p).map(b => [a, b])).sort((x, y) => size(x[0].p) + size(x[1].p) - size(y[0].p) - size(y[1].p));
    let tries = 2500; for (const pair of pairs) { if (!tries-- || found.length >= most) break; if (pair.some(a => found.some(f => f.add?.some(x => x.p === a.p)))) continue; keep('two' + pair.map(a => a.move.from).join(), pair.reduce((n, a) => n + size(a.p), 30), { moves: [...trade.moves, ...pair.map(a => a.move)], add: pair.map(a => ({ p: a.p, from: a.move.from, to: a.move.to })) }); }
  }
  found.sort((a, b) => a.cost - b.cost); const first = found.filter((f, i) => found.findIndex(g => g.kind === f.kind) === i), rest = found.filter(f => !first.includes(f));
  return [...first, ...rest].slice(0, most);
}
