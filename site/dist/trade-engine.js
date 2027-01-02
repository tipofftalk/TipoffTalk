/* TipoffTalk trade engine. Checks a trade against the 2023 CBA, Article VII, during the season.
   Rule references point to the CBA text at https://nbpa.com/cba. It is not an official NBA ruling.

   checkTrade(league, { date: '2026-12-21', teams: ['TOR', 'DEN'], moves: [
     { player: '1629060', from: 'DEN', to: 'TOR' }, { pick: 'TOR-2028-1-2', from: 'TOR', to: 'DEN' } ] })
   gives { verdict: 'works' | 'fails' | 'check', teams: { TOR: {...} } }. */

/* Under a million reads better in full: $30,000, not $0.03M. */
const TRADE_DOLLARS = n => (n < 0 ? '-$' : '$') + (Math.abs(n) < 999500 ? (Math.abs(n) < 1000 ? Math.round(Math.abs(n)) : Math.round(Math.abs(n) / 1000) * 1000).toLocaleString('en-US') : (Math.abs(n) / 1e6).toFixed(1) + 'M');
const TRADE_DAY = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

function tradeShiftDate(date, { days = 0, months = 0 }) {
  const d = new Date(date + 'T12:00:00Z');
  d.setUTCMonth(d.getUTCMonth() + months);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/* 6(j)(1)(i)-(iv) and 6(j)(3): the most salary a team can take back for `out`. */
function matchingLimit(out, rules, { expanded, overFirstApron }) {
  const cushion = overFirstApron ? 0 : rules.cushion;
  if (!expanded || overFirstApron) return out + cushion;
  return Math.floor(Math.max(Math.min(out * 2 + cushion, out + rules.addOn), out * 1.25 + cushion));
}

/* 6(j)(4)(i): two months before a player acquired by trade can be combined with others,
   ending early (day before the deadline) if he was acquired by December 16. */
function combineDate(p, rules) {
  if (!p.aggUntil) return null;
  const acquired = tradeShiftDate(p.aggUntil, { months: -2 });
  const early = tradeShiftDate(rules.deadline, { days: -1 });
  const cutoff = `${Number(rules.deadline.slice(0, 4)) - 1}-12-16`;
  return acquired <= cutoff && early < p.aggUntil ? early : p.aggUntil;
}

/* 6(i): minimum contracts of up to two seasons need no matching salary. */
function isMinimum(p, rules) {
  if (p.minimum) return true; // signed during the season, so this year's pay is only part of the minimum
  const near = list => (list || []).some(m => Math.abs(m - p.salary) <= 5);
  return (near(rules.minimums) && !p.years?.[2]) || (near(rules.minimumsYear2) && !p.years?.[1]);
}

/* Every season on his contract. Our source stops after five, so a rookie extension loses its last one.
   countsIn is the average of all of them, so the missing season is only filled in when the raises and that average agree to the dollar.
   `more` means there are, or could be, seasons we can't see. Then nothing may be added up as his total. */
function contractSeasons(p) {
  const years = (p.years || []).map((salary, i) => ({ salary, option: p.options?.[i] || null })).filter(y => y.salary), pay = years.map(y => y.salary), sum = pay.reduce((n, v) => n + v, 0);
  // XII, 1 and 2: an option can only be the last season. IX, 1: only a rookie extension or a designated veteran's (7 or more years in) can run six.
  if (years.length < 5 || years[4].option || !(p.poison || p.countsIn || p.yos >= 7) || Math.abs(sum / 5 - p.countsIn) < 1) return { years, more: false };
  const steps = [2, 3, 4].map(i => pay[i] - pay[i - 1]), next = Math.round(pay[4] + (pay[4] - pay[1]) / 3);
  if (Math.max(...steps) - Math.min(...steps) > 3 || !(Math.abs((sum + next) / 6 - p.countsIn) < 1)) return { years, more: true };
  return { years: [...years, { salary: next, option: null }], more: false };
}

/* 8(g): a rookie extension signed but not started. Coming in, he counts as the average of this season and every new one. */
function matchSalary(p) {
  if (p.countsIn) return p.countsIn;
  if (!p.poison) return p.salary;
  const years = p.years.filter(Boolean); return Math.round(years.reduce((n, v) => n + v, 0) / years.length);
}
/* The part of this season's salary a player has already been paid. */
function earnedShare(rules, date) {
  const day = d => Date.parse(d + 'T12:00:00Z'); if (!rules.start || !date) return 0;
  return Math.max(0, Math.min(1, (day(date) - day(rules.start)) / (day(rules.end) - day(rules.start))));
}
/* 6(j)(6): until January 8, money that isn't guaranteed only counts going out once he has earned it. */
function outgoingSalary(p, rules, date) {
  if (p.guaranteed === undefined || date >= `${rules.deadline.slice(0, 4)}-01-08`) return p.salary;
  return Math.min(p.salary, Math.round(Math.max(p.guaranteed, p.salary * earnedShare(rules, date))));
}
/* XXIV, 2(a)(ii): the bonus is a share of what he still has to earn, not counting option years, spread over the seasons left.
   II, 7(f): it can't push him past his maximum salary. This is the most it could add this season. */
function bonusUpTo(p, rules, date) {
  if (!p.kicker) return 0;
  const { years, more } = contractSeasons(p), later = years.slice(1).filter(y => !y.option).map(y => y.salary);
  if (more) later.push(Math.round(later.at(-1) * 1.08)); // the season we can't see, at the biggest raise allowed
  const left = p.salary * (1 - earnedShare(rules, date)) + later.reduce((n, v) => n + v, 0);
  // VII, 3(b)(2): spread by how much of each season is guaranteed, so a season that isn't pushes more onto this one.
  const spread = later.reduce((n, v, i) => n + (p.sure?.[i + 1] ?? 1), 1);
  const share = p.salary / rules.cap, top = !Number.isInteger(p.yos) || p.yos >= 10 ? .35 : p.yos >= 7 ? (share > .305 ? .35 : .3) : share > .255 ? .3 : .25;
  return Math.max(0, Math.min(Math.round(left * p.kicker / spread), Math.floor(top * rules.cap) - p.salary - (p.unlikely || 0)));
}

const seasonsLeft = p => (p.years || []).filter(Boolean).length;

function* tradeGroupings(items, canCombine) {
  if (!items.length) { yield []; return; }
  const [first, ...rest] = items;
  for (const groups of tradeGroupings(rest, canCombine)) {
    yield [[first], ...groups];
    for (let i = 0; i < groups.length; i++) {
      if (canCombine(first) && groups[i].every(canCombine)) yield groups.map((g, j) => (j === i ? [first, ...g] : g));
    }
  }
}

function fitIncoming(players, bins, budget) {
  const left = bins.map(b => b.limit), used = bins.map(() => []);
  const place = i => {
    if (i === players.length) return true;
    if (--budget.steps < 0) return false;
    const tried = new Set();
    for (let b = 0; b < bins.length; b++) {
      const cost = players[i].value + (bins[b].seasons ? players[i].unlikely || 0 : 0); // 6(d), (e) and (g) count bonuses he probably won't earn too
      const spot = `${left[b]}/${bins[b].seasons || 9}`; if (cost > left[b] || tried.has(spot) || (bins[b].seasons && seasonsLeft(players[i]) > bins[b].seasons)) continue;
      tried.add(spot);
      left[b] -= cost; used[b].push(players[i]);
      if (place(i + 1)) return true;
      left[b] += cost; used[b].pop();
    }
    return false;
  };
  return place(0) ? bins.map((b, i) => ({ ...b, takes: used[i] })).filter(b => b.takes.length) : null;
}

/* Finds a legal way for one team to take back its incoming players. Teams may split one trade into
   several matches, so every split is tried, starting with those that restrict the team least. */
function findMatch({ team, outs, ins, after, date, rules, ignoreCombineRule, noRoom }) {
  if (!ins.length) return { route: 'none', groups: [], cap: 0 };
  const overFirst = after > rules.apron1, overSecond = after > rules.apron2;
  const need = ins.reduce((n, p) => n + p.value, 0);

  // 6(j)(1)(v): cap space. Replaces matching, so the combining rule does not apply.
  const room = team.capRoom + outs.reduce((n, p) => n + p.salary, 0), space = room + (overFirst ? 0 : rules.cushion);
  // Minimum contracts come in through 6(i), which 6(j)(1)(v) doesn't rule out alongside cap space.
  const needRoom = Math.min(need, ins.filter(p => !isMinimum(p, rules)).reduce((n, p) => n + p.value, 0));
  if (!noRoom && room > 0 && needRoom <= space) {
    // 6(n)(2): using cap space can mean giving up exceptions, so an ordinary match with no strings comes first.
    const spare = findMatch({ team, outs, ins, after, date, rules, ignoreCombineRule, noRoom: true });
    if (spare && !spare.cap && (spare.route === 'minimum' || (spare.route === 'match' && spare.groups.every(g => ['match', 'tpe'].includes(g.kind))))) return spare;
    const held = team.tpes.filter(x => x.expires >= date).reduce((n, x) => n + x.amount, 0) + (team.mle && team.mle.kind !== 'tax' ? team.mle.amount : 0) + (team.bae || 0);
    // Nobody throws away big exceptions when an ordinary match only limits them to a line they're nowhere near.
    if (held > room && spare?.route === 'match' && spare.groups.every(g => g.kind === 'match') && after < rules.tax) return spare;
    return { route: 'room', room, groups: [], cap: 0, gives: held > room ? held : 0 };
  }

  const canCombine = p => ignoreCombineRule || !p.aggUntil || combineDate(p, rules) <= date;
  const toMatch = ins.filter(p => !isMinimum(p, rules)).sort((a, b) => b.value - a.value);
  if (!toMatch.length) return { route: 'minimum', groups: [], cap: 0 };
  // 2(e)(2)(iii)(B): a team that has signed someone with the taxpayer mid-level can't make any first-apron move for the rest of the season.
  const seasonEnd = `${rules.deadline.slice(0, 4)}-04-15`;
  const exceptions = team.tpes.filter(x => x.expires >= date).map(x => ({
    kind: 'tpe', from: x.from, limit: x.amount + (overFirst ? 0 : rules.cushion), cap: x.signTrade ? 2 : x.expires < seasonEnd ? 1 : 0, signTrade: x.signTrade, // 2(e)(4) rows F and J
  })).filter(x => !(x.signTrade && overSecond));
  // 6(d), (e) and (g): since 2024-25 these can take in traded players, up to the exact amount, on contracts with few enough seasons left.
  // The taxpayer version in 6(f) can only sign players. Rows A and B: the first two lock a team under the first apron.
  // They shrink from January 10, but 6(n)(4) keeps the full amount for deals made by the deadline.
  if (team.mle?.kind === 'mle') exceptions.push({ kind: 'mle', limit: team.mle.amount, seasons: 4, cap: 1 });
  if (team.mle?.kind === 'room') exceptions.push({ kind: 'room', limit: team.mle.amount, seasons: 3, cap: 0 });
  if (team.bae) exceptions.push({ kind: 'bae', limit: team.bae, seasons: 2, cap: 1 });
  const budget = { steps: 400000 };
  const paid = p => p.out ?? p.salary, senders = outs.filter(p => paid(p) > 0);

  for (const level of ['plain', 'combined', 'expanded']) {
    if (level === 'combined' && overSecond) continue; // 2(e)(4) row H
    if (level === 'expanded' && (overFirst || team.usedTax)) continue; // 2(e)(4) row E
    for (const groups of tradeGroupings(senders, p => level !== 'plain' && canCombine(p))) {
      const bins = groups.map(players => {
        const out = players.reduce((n, p) => n + paid(p), 0);
        const expanded = level === 'expanded';
        return { kind: 'match', players, out, expanded, limit: matchingLimit(out, rules, { expanded, overFirstApron: overFirst }) };
      }).concat(exceptions.filter(x => !x.cap || level === 'expanded' || (x.cap === 2 && level === 'combined')));
      if (bins.reduce((n, b) => n + b.limit, 0) < need && toMatch.length === ins.length) continue;
      const found = fitIncoming(toMatch, bins, budget);
      if (!found) continue;
      // Say plainly when a group only needed ordinary dollar-for-dollar matching.
      const usedGroups = found.map(b => (b.kind === 'match' && b.expanded && b.takes.reduce((n, p) => n + p.value, 0) <= matchingLimit(b.out, rules, { overFirstApron: overFirst }) ? { ...b, expanded: false } : b));
      const cap = usedGroups.some(b => b.expanded || b.cap === 1) ? 1 : usedGroups.some(b => b.cap === 2 || (b.kind === 'match' && b.players.length > 1)) ? 2 : 0;
      return { route: 'match', groups: usedGroups, cap };
    }
  }
  if (budget.steps < 0) return { route: 'unknown', groups: [], cap: 0 };
  // 6(j)(1)(v) bans using cap space and a traded player exception together. It doesn't mention the room exception, so nobody can be sure.
  if (!noRoom && room > 0 && team.mle?.kind === 'room' && toMatch.length < 11) for (let mask = 1; mask < 2 ** toMatch.length; mask++) {
    const exc = toMatch.filter((_, i) => mask >> i & 1), rest = toMatch.filter((_, i) => !(mask >> i & 1));
    if (exc.every(p => seasonsLeft(p) <= 3) && exc.reduce((n, p) => n + p.value + (p.unlikely || 0), 0) <= team.mle.amount && rest.reduce((n, p) => n + p.value, 0) <= space) return { route: 'room', room, groups: [], cap: 0, unsure: exc };
  }
  return null;
}

/* Will this really be a first-round pick? "Favorable of Own/PHI (Top-8 Protected)" is, because only Philadelphia's part is protected. */
const pickShare = p => { const m = p.desc.match(/^(?:Own |[A-Z]{3} )?\((\d+)-(\d+)\)/) || p.desc.match(/^Own \(Top[- ]()(\d+) Protected/i); return m && [Number(m[1] || 1), Number(m[2])]; };
function sureFirst(p) {
  if (/fake|encumbered/i.test(p.desc + ' ' + p.status) || pickShare(p) || /\bif\b|\(protected \d/i.test(p.desc)) return false;
  return /^(lesser|(least |second |most )?favorable) of .*\bown\b/i.test(p.desc) || !/(?<!un)protected|\(\d|\d-\d/i.test(p.desc);
}

/* NBA By-Laws ("Stepien rule"): a trade may not leave a team without a first in two straight future drafts. */
function stepienProblem(before, after, firstYear) {
  const years = Array.from({ length: 7 }, (_, i) => firstYear + i);
  const state = picks => years.map(y => {
    const firsts = picks.filter(p => p.year === y && p.round === 1);
    return !firsts.length ? 0 : firsts.some(sureFirst) ? 2 : 1;
  });
  const was = state(before), now = state(after);
  let result = null;
  for (let i = 0; i < years.length - 1; i++) {
    if (now[i] === was[i] && now[i + 1] === was[i + 1]) continue;
    if (now[i] + now[i + 1] === 0) return { level: 'fail', years: [years[i], years[i + 1]] };
    if (Math.max(now[i], now[i + 1]) === 1) result = { level: 'check', years: [years[i], years[i + 1]] };
  }
  return result;
}

/* Pick swaps. The team getting the swap may trade its own first for the other team's in that draft, so both need one.
   The team giving it still picks in the first round either way, so a swap can't break the two-draft rule. */
const swapFrozen = p => /frozen/i.test(p.desc + ' ' + p.status);
const swapLocked = p => /^no/i.test(p.status) && (swapFrozen(p) || !/^own$/i.test(p.desc.trim()));
function swapLines(league, report, r) {
  const out = [];
  for (const s of r.swapsOut) {
    const them = league.teams[s.with].name, year = s.year, label = `${year} first${/^own$/i.test(s.desc) ? '' : typeof pickTag === 'function' ? pickTag(s, s.with) : ` (${s.desc})`}`;
    if (r.picksOut.some(p => p.id === s.id)) out.push(['fail', `The ${label} can't be traded and swapped in the same deal.`]);
    else if (swapFrozen(s)) out.push(['fail', `The ${label} is frozen because they finished a season over the second apron. Frozen picks can't be swapped either.`, 'CBA VII, 2(f)(2)']);
    else if (swapLocked(s)) out.push(['fail', `The ${label} is already tied up in another deal, so it can't be swapped.`]);
    else if (/^no/i.test(s.status)) out.push(['check', `The ${label} is listed as untradeable. If that's only because of the two-draft rule, a swap is fine. If the pick is frozen or owed to someone, it isn't.`, 'NBA By-Laws, Stepien rule; CBA VII, 2(f)(2)']);
    else if (s.status !== 'Yes' || !sureFirst(s)) out.push(['check', `The ${label} comes with conditions, so the swap may never happen.`]);
    else out.push(['info', `The ${them} can swap firsts with them in ${year}. They still pick in the first round either way.`]);
    if (r.swapsOut.filter(x => x.id === s.id).length > 1 && r.swapsOut.find(x => x.id === s.id) === s) out.push(['check', `Two teams would have swap rights on the ${label}. The deal has to say who goes first.`]);
  }
  for (const s of r.swapsIn) {
    const after = league.teams[r.code].picks.filter(p => !r.picksOut.some(x => x.id === p.id)).concat(r.picksIn).filter(p => p.year === s.year && p.round === 1);
    if (!after.length) out.push(['fail', `They won't have a ${s.year} first, so they'd have nothing to swap with.`]);
    else if (after.every(swapFrozen)) out.push(['fail', `Their own ${s.year} first is frozen because they finished a season over the second apron, so they can't swap it.`, 'CBA VII, 2(f)(2)']);
    else if (!after.some(sureFirst)) out.push(['check', `Their own ${s.year} first comes with conditions, so they may have nothing to swap with.`]);
    else if (after.every(p => /^no/i.test(p.status))) out.push(['check', `Their own ${s.year} first is tied up right now, so the swap may not be possible.`]);
  }
  return out;
}

/* Every pick and swap a team sends: is it theirs, can it move, and does the two-draft rule hold. */
function pickLines(league, report, r, say) {
  const { rules } = league, team = league.teams[r.code];
  for (const p of r.picksOut) {
    const label = `${p.year} ${p.round === 1 ? '1st' : '2nd'}${typeof pickTag === 'function' ? pickTag(p, r.code) : ` (${p.desc})`}`;
    const share = pickShare(p), plainNo = /^no/i.test(p.status) && p.round === 1 && /^own$/i.test(p.desc.trim());
    if (r.picksOut.filter(x => x === p).length > 1 && !r.lines.some(l => l.text.startsWith(`The ${label} can't go`))) say(r.code, 'fail', `The ${label} can't go to two teams.`);
    if (p.doubt) say(r.code, 'check', `Our two pick lists don't agree on who owns the ${label}. Check it before you post this.`);
    if (swapFrozen(p)) say(r.code, 'fail', `The ${label} is frozen because they finished a season over the second apron.`, 'CBA VII, 2(f)(2)');
    else if (plainNo) {
      const keep = team.picks.filter(x => !r.picksOut.includes(x)).concat(r.picksIn), first = Number(rules.deadline.slice(0, 4));
      const now = stepienProblem(team.picks, keep, first), alone = stepienProblem(team.picks, team.picks.filter(x => x !== p), first);
      if (now?.level === 'check') say(r.code, 'fail', `The ${label} can't be traded right now. They might not have a first-round pick in ${now.years.join(' or ')} without it.`, 'NBA By-Laws, Stepien rule');
      else if (!now && alone) say(r.code, 'info', `The ${label} is normally locked, because teams can't go two straight drafts without a first. Getting one back in this deal fixes that.`, 'NBA By-Laws, Stepien rule');
      else if (!now) say(r.code, 'check', `The ${label} is listed as untradeable, and our source doesn't say why.`);
    } else if (/^no/i.test(p.status)) say(r.code, 'fail', `The ${label} can't be traded right now. It's already tied up in another deal.`);
    else if (share) say(r.code, 'check', `They only have the ${p.year} ${p.round === 1 ? 'first' : 'second'} if it lands ${share[0] === share[1] ? share[0] : `${share[0]} to ${share[1]}`}. Another team gets it otherwise.`);
    else if (/\bunless\b|\bif\b/.test(p.desc)) say(r.code, 'check', `The ${label} has a string attached, so they may not end up with it.`);
    else if (p.status !== 'Yes' || /^(Own|[A-Z]{3}) \((?!unprotected)/i.test(p.desc)) say(r.code, 'check', `The ${label} comes with conditions, so it may never turn into a real pick.`);
  }
  for (const l of swapLines(league, report, r)) say(r.code, ...l);
  if (r.picksOut.some(p => p.round === 1)) {
    const left = team.picks.filter(p => !r.picksOut.includes(p)).concat(r.picksIn);
    const problem = stepienProblem(team.picks, left, Number(rules.deadline.slice(0, 4)));
    if (problem?.level === 'fail') say(r.code, 'fail', `Leaves them with no first-round pick in ${problem.years.join(' and ')}. Teams can't go two straight drafts without one.`, 'NBA By-Laws, Stepien rule');
    if (problem?.level === 'check') say(r.code, 'check', `They might not have a first-round pick in ${problem.years.join(' and ')}, depending on protections. Teams can't risk two straight drafts without one.`, 'NBA By-Laws, Stepien rule');
  }
}

function checkTrade(league, trade) {
  const { rules } = league, date = trade.date;
  const result = { verdict: 'works', date, asOf: league.asOf, teams: {}, notes: [] };
  const report = Object.fromEntries(trade.teams.map(code => [code, { code, sends: 0, gets: 0, lines: [], outs: [], ins: [], picksOut: [], picksIn: [], swapsOut: [], swapsIn: [] }]));
  const say = (code, level, text, rule, big) => report[code].lines.push({ level, text, ...(rule && { rule }), ...(big && { big }) });

  if (trade.teams.length < 2) return { ...result, verdict: 'empty' };
  if (date > rules.deadline) {
    result.notes.push({ level: 'fail', text: `The trade deadline is ${TRADE_DAY(rules.deadline)}. No trades with this season's contracts after that.` });
    for (const code of trade.teams) say(code, 'fail', `The deadline was ${TRADE_DAY(rules.deadline)}.`);
  }

  for (const move of trade.moves) {
    const sender = league.teams[move.from], from = report[move.from], to = report[move.to];
    if (!from || !to || move.from === move.to) throw new Error('Bad move');
    from.sends++; to.gets++;
    if (move.player) {
      const p = sender.players.find(x => x.id === move.player);
      if (!p || move.goneFrom) {
        const [home, found] = Object.entries(league.teams).flatMap(([c, t]) => t.players.filter(x => x.id === move.player).map(x => [c, x]))[0] || [];
        const name = found?.name || move.name || 'That player';
        say(move.from, 'fail', home && home !== move.from ? `${name} isn't on this team. He plays for the ${league.teams[home].name}.` : `${name} isn't on this team's current roster.`);
        continue;
      }
      from.outs.push(p); to.ins.push({ ...p, value: p.twoWay ? 0 : p.salary });
    } else {
      const id = move.pick || move.swap, pick = sender.picks.find(x => x.id === id);
      if (!pick) {
        const owner = Object.entries(league.teams).find(([, t]) => t.picks.some(x => x.id === id))?.[0];
        say(move.from, 'fail', owner ? `That pick belongs to the ${league.teams[owner].name} now, so it can't be traded by this team.` : `${move.name || 'That pick'} isn't on this team's list of picks.`);
        continue;
      }
      if (move.swap) { from.swapsOut.push({ ...pick, with: move.to }); to.swapsIn.push({ ...pick, with: move.from }); } else { from.picksOut.push(pick); to.picksIn.push(pick); }
    }
  }

  // No salary, no answer. Counting it as zero would call an illegal trade legal.
  const blank = [...new Set(Object.values(report).flatMap(r => r.outs).filter(p => !p.twoWay && !(p.salary > 0)).map(p => p.name))];
  if (blank.length) return { ...result, verdict: 'unknown', blank };

  // League rule, not in the public CBA: in a trade with three or more teams, each one has to deal with at least two others.
  if (trade.teams.length > 2) for (const code of trade.teams) {
    const with_ = [...new Set(trade.moves.filter(m => m.from === code || m.to === code).map(m => (m.from === code ? m.to : m.from)))];
    if (with_.length === 1) say(code, 'fail', `They only deal with the ${league.teams[with_[0]].name}. In a trade this size, every team has to send or get something from at least two others.`, 'NBA rule for multi-team trades');
  }

  for (const r of Object.values(report)) {
    const team = league.teams[r.code];
    if (!r.sends) { say(r.code, 'empty', 'Not sending anything yet.'); }
    if (!r.gets) { say(r.code, 'empty', 'Not getting anything yet.'); }

    for (const p of r.outs) {
      if (p.until && p.until > date) say(r.code, 'fail', `${p.name} can't be traded until ${TRADE_DAY(p.until)}, because of when he signed his contract.${p.until > rules.deadline ? " That's after the deadline, so he's staying put this season." : ''}`, 'CBA VII, 8(d) and 8(f)', p.until > rules.deadline ? null : [TRADE_DAY(p.until), `${p.name} can be traded`]);
      if (trade.moves.filter(m => m.player === p.id).length > 1 && r.outs.indexOf(p) === r.outs.findIndex(x => x.id === p.id)) say(r.code, 'fail', `${p.name} can't go to two teams.`);
      if (p.ntc) say(r.code, 'check', `${p.name} has a no-trade clause, so he has to say yes.`);
      if (p.veto) say(r.code, 'check', `${p.name} can block any trade this season, so he has to say yes.`, 'CBA VII, 8(b)');
    }
    for (const p of r.ins) if (p.notTo?.some(x => x.team === r.code && x.until >= date)) say(r.code, 'fail', `They traded ${p.name} away this season, so they can't get him back until next season.`, 'NBA rule on getting a player back', [p.name.split(' ').slice(1).join(' ') || p.name, "can't come back this season"]);
    for (const p of r.ins) if (p.poison) say(r.code, 'info', `${p.name} just signed a rookie extension, so he counts as about ${TRADE_DOLLARS(matchSalary(p))} coming in, not ${TRADE_DOLLARS(p.salary)}. That's the average of this season and the new deal.`, 'CBA VII, 8(g)');

    for (const p of r.outs) p.out = outgoingSalary(p, rules, date);
    const outSalary = r.outs.reduce((n, p) => n + (p.twoWay ? 0 : p.salary), 0), outCounts = r.outs.reduce((n, p) => n + (p.twoWay ? 0 : p.out), 0);
    // 2(e)(1)(i): the aprons count bonuses a player probably won't earn, on top of his salary.
    const outApron = r.outs.reduce((n, p) => n + (p.twoWay ? 0 : p.salary + (p.unlikely || 0)), 0);
    const evaluate = (kickers, ignoreCombineRule, without) => {
      const ins = r.ins.filter(p => !p.twoWay).map(p => { const bonus = kickers ? bonusUpTo(p, rules, date) : 0; return { ...p, real: p.salary + bonus, apron: p.salary + bonus + (p.unlikely || 0), value: matchSalary(p) + bonus }; });
      const inSalary = ins.reduce((n, p) => n + p.real, 0), counts = ins.reduce((n, p) => n + p.value, 0), after = team.apron - outApron + ins.reduce((n, p) => n + p.apron, 0);
      const line = { 1: rules.apron1, 2: rules.apron2 }[team.hardCap];
      const capped = line && after > line && after > team.apron;
      const outs = r.outs.filter(p => !p.twoWay && p !== without);
      return { inSalary, counts, after, capped, line, match: capped ? null : findMatch({ team, outs, ins, after, date, rules, ignoreCombineRule }) };
    };
    const kicked = r.ins.filter(p => bonusUpTo(p, rules, date) > 0);
    let e = evaluate(true);
    if (!e.match && kicked.length) {
      const waived = evaluate(false);
      if (waived.match) {
        e = waived;
        say(r.code, 'check', `Only works if ${kicked.map(p => p.name).join(' and ')} ${kicked.length > 1 ? 'give up their trade bonuses' : 'gives up his trade bonus'}, or the bonus shrinks because he's near the max salary.`);
      }
    }
    const { inSalary, counts, after, match } = e;
    const money = TRADE_DOLLARS;
    if (e.inSalary > r.ins.reduce((n, p) => n + (p.twoWay ? 0 : p.salary), 0)) for (const p of kicked) say(r.code, 'info', `${p.name}'s trade bonus could add up to ${money(bonusUpTo(p, rules, date))} this season, so that's counted here.`, 'CBA II, 7(f)');
    // Only worth a warning when the deal needs that salary to match.
    for (const p of r.outs) if (!p.twoWay && p.salary - p.out > 5e5) say(r.code, 'info', `Only about ${money(p.out)} of ${p.name}'s ${money(p.salary)} counts for matching until Jan 8, because the rest isn't guaranteed yet.`, 'CBA VII, 6(j)(6)');
    if (match) for (const p of r.outs) if (p.nonGuaranteed && p.guaranteed === undefined && !p.twoWay && date < `${rules.deadline.slice(0, 4)}-01-08` && !evaluate(true, false, p).match) say(r.code, 'check', `${p.name}'s salary isn't fully guaranteed, so less of it may count for matching.`, 'CBA VII, 6(j)(6)');

    if (e.capped) {
      say(r.code, 'fail', `Hard capped at ${money(e.line)}. This trade would put them at ${money(after)}${Math.abs(team.apron - team.tax) > 50000 ? ' once possible bonuses are counted' : ''}, which is ${money(after - e.line)} too much.`, 'CBA VII, 2(e)', [money(after - e.line), 'over their hard cap']);
    } else if (!match) {
      const over = after > rules.apron1;
      const ignoring = evaluate(false, true).match;
      const locked = r.outs.filter(p => p.aggUntil && combineDate(p, rules) > date);
      if (ignoring && locked.length) {
        say(r.code, 'fail', `${locked.map(p => `${p.name} can't be combined with other salaries until ${TRADE_DAY(combineDate(p, rules))}`).join('. ')}. ${locked.length > 1 ? 'They were' : 'He was'} just traded, and this deal needs those salaries added together.`, 'CBA VII, 6(j)(4)');
      } else if (after > rules.apron2 && r.outs.length > 1 && inSalary <= outSalary) {
        say(r.code, 'fail', `They'd finish above the second apron (${money(rules.apron2)}), and teams up there can't add salaries together to match.`, 'CBA VII, 2(e) row H');
      } else if (!outSalary && over && team.tpes.some(x => x.expires >= date && !x.signTrade && x.amount >= counts)) {
        say(r.code, 'fail', `They have a trade exception big enough, but they'd finish above the first apron (${money(rules.apron1)}), and teams up there can't use an older one.`, 'CBA VII, 2(e) row F');
      } else if (!outSalary && team.bae >= counts && r.ins.some(p => p.years?.filter(Boolean).length > 2)) {
        say(r.code, 'fail', `Their bi-annual exception (${money(team.bae)}) is big enough, but it only takes contracts with two seasons or less left.`, 'CBA VII, 6(d)(2)');
      } else if (after > rules.apron2 && team.tpes.some(x => x.signTrade && x.expires >= date && x.amount + rules.cushion >= counts)) {
        say(r.code, 'fail', `They have an exception big enough, but it came from a sign-and-trade. Using it means staying under the second apron (${money(rules.apron2)}), and they'd finish at ${money(after)}.`, 'CBA VII, 2(e) row J', [money(after - rules.apron2), 'over the second apron']);
      } else if (!outSalary && r.ins.length === 1 && team.mle && team.mle.kind !== 'tax' && team.mle.amount >= counts && seasonsLeft(r.ins[0]) > (team.mle.kind === 'room' ? 3 : 4)) {
        say(r.code, 'fail', `Their ${team.mle.kind === 'room' ? 'room' : 'mid-level'} exception (${money(team.mle.amount)}) is big enough, but it only takes contracts with ${team.mle.kind === 'room' ? 'three' : 'four'} seasons or less left.`, team.mle.kind === 'room' ? 'CBA VII, 6(g)(2)' : 'CBA VII, 6(e)(2)');
      } else if (!outSalary && r.ins.length === 1 && team.mle && team.mle.kind !== 'tax' && team.mle.amount >= counts && r.ins[0].unlikely > team.mle.amount - counts) {
        say(r.code, 'fail', `${r.ins[0].name} makes ${money(counts)}, but he can earn ${money(r.ins[0].unlikely)} more in bonuses. The mid-level counts both, and they have ${money(team.mle.amount)} of it left.`, team.mle.kind === 'room' ? 'CBA VII, 6(g)(1)' : 'CBA VII, 6(e)(1)');
      } else if (!outSalary && team.mle?.kind === 'tax' && team.mle.amount >= counts) {
        say(r.code, 'fail', `Their taxpayer mid-level (${money(team.mle.amount)}) is big enough, but it can only sign players, not trade for them.`, 'CBA VII, 6(f)(1)');
      } else if (!outSalary) {
        say(r.code, 'fail', `They're taking on ${money(counts)} without sending salary back, and they don't have the cap space or an exception big enough.`, 'CBA VII, 6(j)');
      } else if (over) {
        say(r.code, 'fail', `They'd finish above the first apron (${money(rules.apron1)}), so they can't take back more than they send. ${money(outCounts) === money(counts) ? `They'd get ${money(counts - outCounts)} more than they send.` : `They send ${money(outCounts)} and get ${money(counts)}.`}`, 'CBA VII, 2(e) row E', [money(counts - outCounts), 'more than they send out']);
      } else {
        const limit = matchingLimit(outCounts, rules, { expanded: true });
        say(r.code, 'fail', counts > limit ? `Salaries don't match. For ${money(outCounts)} going out they can take back up to ${money(limit)}, and this is ${money(counts)}.` : `Salaries don't match. The players coming in don't fit any legal split of the ${money(outCounts)} going out.`, 'CBA VII, 6(j)(1)', counts > limit ? [money(counts - limit), 'too much coming back'] : null);
      }
    } else if (match.route === 'unknown') {
      say(r.code, 'check', 'This one has too many moving parts for us to check every way to match the salaries.');
    } else if (match.unsure) {
      say(r.code, 'check', `Cap space covers part of this and their room exception would have to cover ${match.unsure.map(p => p.name).join(' and ')}. The CBA doesn't say if one trade can use both.`, 'CBA VII, 6(j)(1)(v) and 6(g)');
    } else if (match.route === 'room') {
      say(r.code, 'pass', `Has the cap space. After sending ${money(outSalary)} they have ${money(match.room)} of room for ${money(counts)}, so salaries don't need to match.`, 'CBA VII, 6(j)(1)(v)');
      if (match.gives) say(r.code, 'info', `They'd be using cap space, so they'd have to give up their exceptions (${money(match.gives)} worth).`, 'CBA VII, 6(n)(2)');
    } else if (match.route === 'minimum') {
      say(r.code, 'pass', 'Only taking back minimum contracts, which never need matching salary.', 'CBA VII, 6(i)');
    } else if (match.route === 'match') {
      for (const g of match.groups) {
        const takes = `${g.takes.map(p => p.name).join(' + ')} (${money(g.takes.reduce((n, p) => n + p.value, 0))})`;
        if (g.kind === 'tpe') say(r.code, 'pass', `${takes} fits in the trade exception from the ${g.from} deal.`, 'CBA VII, 6(j)(1)(i)');
        else if (g.kind !== 'match') say(r.code, 'pass', `${takes} fits in their ${{ mle: 'mid-level exception', room: 'room exception', bae: 'bi-annual exception' }[g.kind]} (${money(g.limit)} left).`, { mle: 'CBA VII, 6(e)', room: 'CBA VII, 6(g)', bae: 'CBA VII, 6(d)' }[g.kind]);
        else say(r.code, 'pass', `${g.players.map(p => p.name).join(' + ')} (${money(g.out)}) for ${takes}. The limit is ${money(g.limit)}.`, 'CBA VII, 6(j)(1)');
      }
    } else if (outSalary) {
      say(r.code, 'pass', `Sends out ${money(outSalary)} and takes no salary back.`);
    }

    if (match && match.cap && !(team.hardCap && team.hardCap <= match.cap)) {
      say(r.code, 'info', `This would lock them under ${money(match.cap === 1 ? rules.apron1 : rules.apron2)} for the rest of the season (a hard cap).`, 'CBA VII, 2(e)');
    }
    const taxAfter = team.tax - outSalary + inSalary;
    if (team.tax <= rules.tax && taxAfter > rules.tax) say(r.code, 'info', `Pushes them ${money(taxAfter - rules.tax)} into the luxury tax. Legal, but the owner pays.`);
    if (team.tax > rules.tax && taxAfter <= rules.tax) say(r.code, 'info', 'Gets them out of the luxury tax.');

    const count = (list, twoWay) => list.filter(p => !!p.twoWay === twoWay).length;
    const roster = count(team.players, false) - count(r.outs, false) + count(r.ins, false);
    const twoWays = count(team.players, true) - count(r.outs, true) + count(r.ins, true);
    if (roster > 15) say(r.code, 'info', `Has to waive ${roster - 15 === 1 ? 'a player' : roster - 15 + ' players'} to get down to 15.`, 'CBA XXIX, 2');
    const before = count(team.players, false), short = roster < before && roster < 14;
    if (short && roster < 12) say(r.code, 'check', `Leaves them with ${roster} players. Teams need at least 12 even for a short stretch, so they'd have to sign ${12 - roster === 1 ? 'someone' : `${12 - roster} players`} the same day.`, 'CBA XXIX, 2');
    else if (short) say(r.code, 'info', `Has to sign ${14 - roster === 1 ? 'a player' : `${14 - roster} players`} within two weeks to get back to 14.`, 'CBA XXIX, 2');
    if (twoWays > 3) say(r.code, 'info', `Has to drop ${twoWays - 3} two-way ${twoWays === 4 ? 'player' : 'players'}. The limit is 3.`);

    pickLines(league, report, r, say);

    const levels = r.lines.map(l => l.level);
    result.teams[r.code] = {
      ...r, outSalary, inSalary, roster, apronBefore: team.apron, apronAfter: after, taxBefore: team.tax, taxAfter,
      capRoomAfter: team.capRoom + outSalary - inSalary, matchedBy: match?.route || null, groups: match?.groups || [],
      verdict: levels.includes('fail') ? 'fails' : levels.includes('empty') ? 'empty' : levels.includes('check') ? 'check' : 'works',
    };
  }
  const verdicts = Object.values(result.teams).map(t => t.verdict);
  result.verdict = verdicts.includes('empty') ? 'empty' : result.notes.some(n => n.level === 'fail') || verdicts.includes('fails') ? 'fails' : verdicts.includes('check') ? 'check' : 'works';
  return result;
}

/* After the deadline nobody can trade until the season ends, and then next season's contracts are what count.
   This checks who still has a contract, options, and picks. It never says a trade works: next season's cap and aprons aren't set yet. */
const isSummer = (league, date) => date > league.rules.deadline;
function summerTrade(league, trade) {
  const { rules } = league, year = Number(rules.deadline.slice(0, 4)), season = `${year}-${String(year + 1).slice(2)}`, money = TRADE_DOLLARS;
  const result = { verdict: 'check', summer: true, season, date: trade.date, asOf: league.asOf, teams: {}, notes: [{ level: 'info', text: `A summer idea. It uses ${season} salaries. Next season's salary cap isn't set yet, so nobody can say for sure if the money works.` }] };
  const report = Object.fromEntries(trade.teams.map(code => [code, { code, sends: 0, gets: 0, lines: [], outs: [], ins: [], picksOut: [], picksIn: [], swapsOut: [], swapsIn: [] }]));
  const say = (code, level, text, rule) => report[code].lines.push({ level, text, ...(rule && { rule }) });
  if (trade.teams.length < 2) return { ...result, verdict: 'empty' };
  for (const m of trade.moves) {
    const from = report[m.from], to = report[m.to]; if (!from || !to || m.from === m.to) throw new Error('Bad move');
    from.sends++; to.gets++;
    if (m.player) {
      const p = league.teams[m.from].players.find(x => x.id === m.player); if (!p || m.goneFrom) { say(m.from, 'fail', `${p?.name || m.name || 'That player'} isn't on this team's current roster.`); continue; }
      const pay = p.years?.[1] || 0, option = p.options?.[1], next = { ...p, salary: pay, value: pay };
      if (from.outs.some(x => x.id === p.id) || trade.moves.filter(x => x.player === p.id).length > 1) { if (!from.outs.some(x => x.id === p.id)) say(m.from, 'fail', `${p.name} can't go to two teams.`); }
      from.outs.push(next); to.ins.push(next);
      if (!pay) say(m.from, p.twoWay ? 'check' : 'fail', p.twoWay ? `${p.name} is on a two-way deal, and we don't have his ${season} contract.` : `${p.name}'s contract ends this summer, so there's nothing to trade. A sign-and-trade is a different kind of deal, and we don't check those.`);
      else if (option === 'player') say(m.from, 'check', `${p.name} has a ${money(pay)} player option for ${season}. It's his call, so he'd have to pick it up first.`);
      else if (option) say(m.from, 'check', `${p.name} has a ${money(pay)} ${option} option for ${season}. It has to be picked up first.`);
      if (p.ntc) say(m.from, 'check', `${p.name} has a no-trade clause, so he has to say yes.`);
      if (p.until > `${year}-07-06`) say(m.from, 'check', `${p.name} can't be traded until ${TRADE_DAY(p.until)}, because of when he signed his contract.`, 'CBA VII, 8(d) and 8(f)');
      if (p.kicker && pay) say(m.to, 'info', `${p.name} has a ${Math.round(p.kicker * 100)}% trade bonus, so he could cost them more than ${money(pay)}.`);
    } else {
      const id = m.pick || m.swap, pick = league.teams[m.from].picks.find(x => x.id === id);
      if (!pick) { say(m.from, 'fail', `${m.name || 'That pick'} isn't on this team's list of picks.`); continue; }
      if (m.swap) { from.swapsOut.push({ ...pick, with: m.to }); to.swapsIn.push({ ...pick, with: m.from }); } else { from.picksOut.push(pick); to.picksIn.push(pick); }
      if (pick.year === year) say(m.from, 'info', `The ${year} draft is in June. After that, this pick is a player.`);
    }
  }
  for (const r of Object.values(report)) {
    if (!r.sends) say(r.code, 'empty', 'Not sending anything yet.'); if (!r.gets) say(r.code, 'empty', 'Not getting anything yet.');
    const sum = l => l.reduce((n, p) => n + p.salary, 0), outSalary = sum(r.outs), inSalary = sum(r.ins), more = inSalary - outSalary, big = Math.max(0, ...r.outs.map(p => p.salary));
    if (r.sends && r.gets && (outSalary || inSalary)) {
      if (more > 0) say(r.code, 'check', `They'd take on ${money(more)} more than they send for ${season}. They'd need cap space or enough room under the new matching limits.`);
      else if (r.ins.some(p => p.salary > big)) say(r.code, 'check', `They don't take back more than they send. But they're adding salaries together to do it, and a team over the second apron can't.`, 'CBA VII, 2(e)');
      else say(r.code, 'pass', more ? `Saves them ${money(-more)} for ${season}.` : `The ${season} money is even.`);
    }
    pickLines(league, report, r, say);
    const has = l => r.lines.some(x => x.level === l), books = league.teams[r.code].players.reduce((n, p) => n + (p.years?.[1] || 0), 0);
    result.teams[r.code] = { ...r, outSalary, inSalary, booksAfter: books + more, verdict: has('fail') ? 'fails' : has('empty') ? 'empty' : 'check' };
  }
  const all = Object.values(result.teams).map(t => t.verdict); result.verdict = all.includes('empty') ? 'empty' : all.includes('fails') ? 'fails' : 'check';
  return result;
}
