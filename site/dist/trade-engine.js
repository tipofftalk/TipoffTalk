/* TipoffTalk trade engine. Checks a trade against the 2023 CBA, Article VII, during the season.
   Rule references point to the CBA text at https://nbpa.com/cba. It is not an official NBA ruling.

   checkTrade(league, { date: '2026-12-21', teams: ['TOR', 'DEN'], moves: [
     { player: '1629060', from: 'DEN', to: 'TOR' }, { pick: 'TOR-2028-1-2', from: 'TOR', to: 'DEN' } ] })
   gives { verdict: 'works' | 'fails' | 'check', teams: { TOR: {...} } }. */

const TRADE_DOLLARS = n => (n < 0 ? '-$' : '$') + (Math.abs(n) / 1e6).toFixed(Math.abs(n) < 1e6 ? 2 : 1) + 'M';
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
  return rules.minimums.includes(p.salary) && !p.years?.[2];
}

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
      if (players[i].value > left[b] || tried.has(left[b])) continue;
      tried.add(left[b]);
      left[b] -= players[i].value; used[b].push(players[i]);
      if (place(i + 1)) return true;
      left[b] += players[i].value; used[b].pop();
    }
    return false;
  };
  return place(0) ? bins.map((b, i) => ({ ...b, takes: used[i] })).filter(b => b.takes.length) : null;
}

/* Finds a legal way for one team to take back its incoming players. Teams may split one trade into
   several matches, so every split is tried, starting with those that restrict the team least. */
function findMatch({ team, outs, ins, after, date, rules, ignoreCombineRule }) {
  if (!ins.length) return { route: 'none', groups: [], cap: 0 };
  const overFirst = after > rules.apron1, overSecond = after > rules.apron2;
  const need = ins.reduce((n, p) => n + p.value, 0);

  // 6(j)(1)(v): cap space. Replaces matching, so the combining rule does not apply.
  const room = team.capRoom + outs.reduce((n, p) => n + p.salary, 0);
  if (room > 0 && need <= room + (overFirst ? 0 : rules.cushion)) return { route: 'room', room, groups: [], cap: 0 };

  const canCombine = p => ignoreCombineRule || !p.aggUntil || combineDate(p, rules) <= date;
  const toMatch = ins.filter(p => !isMinimum(p, rules)).sort((a, b) => b.value - a.value);
  if (!toMatch.length) return { route: 'minimum', groups: [], cap: 0 };
  const seasonEnd = `${rules.deadline.slice(0, 4)}-04-15`;
  const exceptions = team.tpes.filter(x => x.expires >= date).map(x => ({
    kind: 'tpe', from: x.from, limit: x.amount + (overFirst ? 0 : rules.cushion), cap: x.expires < seasonEnd ? 1 : 0, // 2(e)(4) row F
  }));
  const budget = { steps: 400000 };
  const senders = outs.filter(p => p.salary > 0);

  for (const level of ['plain', 'combined', 'expanded']) {
    if (level === 'combined' && overSecond) continue; // 2(e)(4) row H
    if (level === 'expanded' && overFirst) continue; // 2(e)(4) row E
    for (const groups of tradeGroupings(senders, p => level !== 'plain' && canCombine(p))) {
      const bins = groups.map(players => {
        const out = players.reduce((n, p) => n + p.salary, 0);
        const expanded = level === 'expanded';
        return { kind: 'match', players, out, expanded, limit: matchingLimit(out, rules, { expanded, overFirstApron: overFirst }) };
      }).concat(exceptions.filter(x => !x.cap || level === 'expanded'));
      if (bins.reduce((n, b) => n + b.limit, 0) < need && toMatch.length === ins.length) continue;
      const found = fitIncoming(toMatch, bins, budget);
      if (!found) continue;
      // Say plainly when a group only needed ordinary dollar-for-dollar matching.
      const usedGroups = found.map(b => (b.kind === 'match' && b.expanded && b.takes.reduce((n, p) => n + p.value, 0) <= matchingLimit(b.out, rules, { overFirstApron: overFirst }) ? { ...b, expanded: false } : b));
      const cap = usedGroups.some(b => b.expanded || b.cap === 1) ? 1 : usedGroups.some(b => b.kind === 'match' && b.players.length > 1) ? 2 : 0;
      return { route: 'match', groups: usedGroups, cap };
    }
  }
  return budget.steps < 0 ? { route: 'unknown', groups: [], cap: 0 } : null;
}

/* Picks that might not turn into a first. "Unprotected" ones always do. */
const FIRST_IF = /(?<!un)protected|conditional|fake|encumbered|\(\d|\bif\b/i;

/* NBA By-Laws ("Stepien rule"): a trade may not leave a team without a first in two straight future drafts. */
function stepienProblem(before, after, firstYear) {
  const years = Array.from({ length: 7 }, (_, i) => firstYear + i);
  const state = picks => years.map(y => {
    const firsts = picks.filter(p => p.year === y && p.round === 1);
    return !firsts.length ? 0 : firsts.every(p => FIRST_IF.test(p.desc + ' ' + p.status)) ? 1 : 2;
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
    const them = league.teams[s.with].name, year = s.year, label = `${year} first${/^own$/i.test(s.desc) ? '' : ` (${s.desc})`}`;
    if (r.picksOut.some(p => p.id === s.id)) out.push(['fail', `The ${label} can't be traded and swapped in the same deal.`]);
    else if (swapFrozen(s)) out.push(['fail', `The ${label} is frozen because they finished a season over the second apron. Frozen picks can't be swapped either.`, 'CBA VII, 2(f)(2)']);
    else if (swapLocked(s)) out.push(['fail', `The ${label} is already tied up in another deal, so it can't be swapped.`]);
    else if (/^no/i.test(s.status)) out.push(['check', `The ${label} is listed as untradeable. If that's only because of the two-draft rule, a swap is fine. If the pick is frozen or owed to someone, it isn't.`, 'NBA By-Laws, Stepien rule; CBA VII, 2(f)(2)']);
    else if (s.status !== 'Yes' || FIRST_IF.test(s.desc)) out.push(['check', `The ${label} comes with conditions, so the swap may never happen.`]);
    else out.push(['info', `The ${them} can swap firsts with them in ${year}. They still pick in the first round either way.`]);
    if (r.swapsOut.filter(x => x.id === s.id).length > 1 && r.swapsOut.find(x => x.id === s.id) === s) out.push(['check', `Two teams would have swap rights on the ${label}. The deal has to say who goes first.`]);
  }
  for (const s of r.swapsIn) {
    const after = league.teams[r.code].picks.filter(p => !r.picksOut.some(x => x.id === p.id)).concat(r.picksIn).filter(p => p.year === s.year && p.round === 1);
    if (!after.length) out.push(['fail', `They won't have a ${s.year} first, so they'd have nothing to swap with.`]);
    else if (after.every(swapFrozen)) out.push(['fail', `Their own ${s.year} first is frozen because they finished a season over the second apron, so they can't swap it.`, 'CBA VII, 2(f)(2)']);
    else if (after.every(p => FIRST_IF.test(p.desc + ' ' + p.status))) out.push(['check', `Their own ${s.year} first comes with conditions, so they may have nothing to swap with.`]);
    else if (after.every(p => /^no/i.test(p.status))) out.push(['check', `Their own ${s.year} first is tied up right now, so the swap may not be possible.`]);
  }
  return out;
}

function checkTrade(league, trade) {
  const { rules } = league, date = trade.date;
  const result = { verdict: 'works', date, asOf: league.asOf, teams: {}, notes: [] };
  const report = Object.fromEntries(trade.teams.map(code => [code, { code, sends: 0, gets: 0, lines: [], outs: [], ins: [], picksOut: [], picksIn: [], swapsOut: [], swapsIn: [] }]));
  const say = (code, level, text, rule, big) => report[code].lines.push({ level, text, ...(rule && { rule }), ...(big && { big }) });

  if (trade.teams.length < 2) return { ...result, verdict: 'empty' };
  if (date > rules.deadline) result.notes.push({ level: 'fail', text: `The trade deadline is ${TRADE_DAY(rules.deadline)}. No trades with this season's contracts after that.` });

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

  for (const r of Object.values(report)) {
    const team = league.teams[r.code];
    if (!r.sends) { say(r.code, 'empty', 'Not sending anything yet.'); }
    if (!r.gets) { say(r.code, 'empty', 'Not getting anything yet.'); }

    for (const p of r.outs) {
      if (p.until && p.until > date) say(r.code, 'fail', `${p.name} can't be traded until ${TRADE_DAY(p.until)}, because of when he signed his contract.`, 'CBA VII, 8(d) and 8(f)', [TRADE_DAY(p.until), `${p.name} can be traded`]);
      if (p.ntc) say(r.code, 'check', `${p.name} has a no-trade clause, so he has to say yes.`);
      if (p.veto) say(r.code, 'check', `${p.name} can block any trade this season, so he has to say yes.`, 'CBA VII, 8(b)');
      if (p.nonGuaranteed && date < `${rules.deadline.slice(0, 4)}-01-08`) say(r.code, 'check', `${p.name}'s salary isn't fully guaranteed, so less of it may count for matching.`, 'CBA VII, 6(j)(6)');
    }
    for (const p of r.ins) if (p.poison) say(r.code, 'check', `${p.name} just signed a rookie extension, so he counts for more than his current salary on the way in. We don't have that exact number.`, 'CBA VII, 8(g)');

    const outSalary = r.outs.reduce((n, p) => n + (p.twoWay ? 0 : p.salary), 0);
    const evaluate = (kickers, ignoreCombineRule) => {
      const ins = r.ins.filter(p => !p.twoWay).map(p => ({ ...p, value: kickers && p.kicker ? Math.round(p.salary * (1 + p.kicker)) : p.salary }));
      const inSalary = ins.reduce((n, p) => n + p.value, 0), after = team.apron - outSalary + inSalary;
      const line = { 1: rules.apron1, 2: rules.apron2 }[team.hardCap];
      const capped = line && after > line && inSalary > outSalary;
      const outs = r.outs.filter(p => !p.twoWay);
      return { inSalary, after, capped, line, match: capped ? null : findMatch({ team, outs, ins, after, date, rules, ignoreCombineRule }) };
    };
    const kicked = r.ins.filter(p => p.kicker);
    let e = evaluate(true);
    if (!e.match && kicked.length) {
      const waived = evaluate(false);
      if (waived.match) {
        e = waived;
        say(r.code, 'check', `Only works if ${kicked.map(p => p.name).join(' and ')} ${kicked.length > 1 ? 'give up their trade bonuses' : 'gives up his trade bonus'}, or the bonus shrinks because he's near the max salary.`);
      }
    }
    const { inSalary, after, match } = e;
    const money = TRADE_DOLLARS;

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
      } else if (!outSalary) {
        say(r.code, 'fail', `They're taking on ${money(inSalary)} without sending salary back, and they don't have the cap space or a trade exception big enough.`, 'CBA VII, 6(j)');
      } else if (over) {
        say(r.code, 'fail', `They'd finish above the first apron (${money(rules.apron1)}), so they can't take back more than they send. They send ${money(outSalary)} and get ${money(inSalary)}.`, 'CBA VII, 2(e) row E', [money(inSalary - outSalary), 'more than they send out']);
      } else {
        const limit = matchingLimit(outSalary, rules, { expanded: true });
        say(r.code, 'fail', inSalary > limit ? `Salaries don't match. For ${money(outSalary)} going out they can take back up to ${money(limit)}, and this is ${money(inSalary)}.` : `Salaries don't match. The players coming in don't fit any legal split of the ${money(outSalary)} going out.`, 'CBA VII, 6(j)(1)', inSalary > limit ? [money(inSalary - limit), 'too much coming back'] : null);
      }
    } else if (match.route === 'unknown') {
      say(r.code, 'check', 'This one has too many moving parts for us to check every way to match the salaries.');
    } else if (match.route === 'room') {
      say(r.code, 'pass', `Has the cap space. After sending ${money(outSalary)} they have ${money(match.room)} of room for ${money(inSalary)}, so salaries don't need to match.`, 'CBA VII, 6(j)(1)(v)');
    } else if (match.route === 'minimum') {
      say(r.code, 'pass', 'Only taking back minimum contracts, which never need matching salary.', 'CBA VII, 6(i)');
    } else if (match.route === 'match') {
      for (const g of match.groups) {
        const takes = `${g.takes.map(p => p.name).join(' + ')} (${money(g.takes.reduce((n, p) => n + p.value, 0))})`;
        if (g.kind === 'tpe') say(r.code, 'pass', `${takes} fits in the trade exception from the ${g.from} deal.`, 'CBA VII, 6(j)(1)(i)');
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
    if (twoWays > 3) say(r.code, 'info', `Has to drop ${twoWays - 3} two-way ${twoWays === 4 ? 'player' : 'players'}. The limit is 3.`);

    for (const p of r.picksOut) {
      const label = `${p.year} ${p.round === 1 ? '1st' : '2nd'} (${p.desc})`;
      if (/^no/i.test(p.status)) say(r.code, 'fail', `The ${label} can't be traded right now. It's frozen, already owed or tied up in another deal.`);
      else if (p.status !== 'Yes') say(r.code, 'check', `The ${label} comes with conditions, so it may never turn into a real pick.`);
    }
    for (const l of swapLines(league, report, r)) say(r.code, ...l);
    if (r.picksOut.some(p => p.round === 1)) {
      const left = team.picks.filter(p => !r.picksOut.includes(p)).concat(r.picksIn);
      const problem = stepienProblem(team.picks, left, Number(rules.deadline.slice(0, 4)));
      if (problem?.level === 'fail') say(r.code, 'fail', `Leaves them with no first-round pick in ${problem.years.join(' and ')}. Teams can't go two straight drafts without one.`, 'NBA By-Laws, Stepien rule');
      if (problem?.level === 'check') say(r.code, 'check', `They might not have a first-round pick in ${problem.years.join(' and ')}, depending on protections. Teams can't risk two straight drafts without one.`, 'NBA By-Laws, Stepien rule');
    }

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
