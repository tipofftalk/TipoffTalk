/* Why a trade makes sense for each team, and the question that closes the post.
   Every line comes from numbers the site already has. No reason means no line: nothing is padded.

     const result = runTrade(), about = tradeStoryStats();
     whyYes(result, LEAGUE, about)    -> { DEN: [{ text, kind, weight, facts: [{ what, value }] }], LAC: [...] }  up to 3 each, best first
     whoSaysNo(result, LEAGUE, about) -> { title, matchup, hint, teams, lean, counts }

   `about` can miss any part. A feed that's down only means fewer lines. */

const TRADE_FEED = { ranks: null, at: 0 };
const tradeStoryStats = () => ({ players: SAV.currentData, ranks: TRADE_FEED.ranks, hurt: TOOL.hurt, today: localDate() });
/* All 30 teams' ranks come in one request. Asked for once, the first time a trade is finished. */
async function loadTradeRanks() {
  if (TRADE_FEED.at) return; TRADE_FEED.at = Date.now();
  try {
    const byId = teamRanks(await fetchJSON('https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/statistics/byteam?season=' + SEASON + '&seasontype=2&limit=30'));
    TRADE_FEED.ranks = Object.fromEntries(teams.map(t => [t[0], byId[t[3]] || []]));
    if (state.page === 'trade') render();
  } catch {}
}

const storyMoney = n => '$' + (n / 1e6).toFixed(1) + 'M';
const storySeason = i => seasonName(capYear() + i); // place in a player's `years` -> season
const storyAnd = l => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`);
const storyOwned = nick => `the ${nick}${nick.endsWith('s') ? "'" : "'s"}`;
const storySum = (l, f) => l.reduce((n, x) => n + (f(x) || 0), 0);
/* The last season he can't walk away from: options he or the team still has to pick up don't count. */
const signedThrough = p => { let i = 0; while (p.years[i + 1] && !p.options?.[i + 1]) i++; return i; };
/* Last names, unless two people in the trade share one. */
function storyNames(trade) {
  const last = p => p.name.replace(/ (Jr\.?|Sr\.?|II|III|IV)$/, '').split(' ').slice(1).join(' ') || p.name, all = Object.values(trade.teams).flatMap(t => t.ins);
  return p => (all.some(q => q.id !== p.id && last(q) === last(p)) ? p.name : last(p));
}
/* A first both pick lists agree on and that has no strings. Everything else is counted apart. */
const plainFirst = p => p.round === 1 && !p.doubt && sureFirst(p);
function pickOwner(p, holder) {
  const m = p.desc.trim().match(/^(Own|[A-Z]{3})(?: \(Unprotected\))?$/), codes = { GSW: 'GS', NOP: 'NO', NYK: 'NY', SAS: 'SA', PHO: 'PHX', UTA: 'UTAH', WAS: 'WSH' };
  const code = m && (m[1] === 'Own' ? holder : codes[m[1]] || m[1]); return teamData(code) ? code : null;
}

/* Every honest reason for one team, strongest first. */
function tradeReasons(r, trade, league, about) {
  const out = [], { rules } = league, team = league.teams[r.code], name = storyNames(trade);
  const add = (kind, weight, text, facts) => out.push({ kind, weight, text, facts: Object.entries(facts).map(([what, value]) => ({ what, value })) });
  const byName = about.byName ||= new Map((about.players || []).map(p => [playerKey(p.name), p])), day = about.today || trade.date;
  const line = p => byName.get(playerKey(p.name)), played = p => { const s = line(p); return s?.gp >= 10 && s.mpg >= 12 ? s : null; };
  const report = p => about.hurt?.get(playerKey(p.name)), away = p => { const h = report(p); return h?.kind === 'out' && (!h.back || (Date.parse(h.back) - Date.parse(day)) / 864e5 >= 14) ? h : null; };
  const part = h => (/rest|personal|illness|suspen|coach|not injury/i.test(h.part || 'rest') ? '' : h.part.toLowerCase());
  const rank = label => (about.ranks?.[r.code] || []).find(x => x.label === label), low = label => { const x = rank(label); return x?.rank >= 20 ? x : null; };
  const ins = r.ins.map(p => ({ p, s: away(p) ? null : played(p) })).filter(x => x.s), outs = r.outs.map(p => ({ p, s: line(p) })).filter(x => x.s);
  const top = (l, k) => [...l].sort((a, b) => b.s[k] - a.s[k])[0], best = (l, k) => top(l, k)?.s[k] || 0, total = (l, k) => storySum(l, x => x.s[k]);
  // A sent player with no stats could be better than anyone coming back, so nobody gets called an upgrade over him.
  const known = r.outs.every(p => line(p) || p.twoWay || p.salary < 5e6);

  /* On the court */
  const star = top(ins, 'ppg'), young = star?.p.age && star.p.age <= 23;
  let used = '';
  if (known && star && star.s.ppg >= 12 && star.s.ppg > best(outs, 'ppg') + .5) {
    const { p, s } = star, weak = low('Points a game'), base = { [p.name + ' points a game']: s.ppg, 'Best scorer sent': best(outs, 'ppg') };
    if (weak && total(ins, 'ppg') > total(outs, 'ppg')) add('star', 42 + s.ppg * 1.5, `${ordinal(weak.rank)} in scoring. ${name(p)} averages ${s.ppg.toFixed(1)}.`, { ...base, 'Team rank in points a game': weak.rank, 'Points in': total(ins, 'ppg'), 'Points out': total(outs, 'ppg') });
    else if (young) add('star', 42 + s.ppg * 1.5, `${name(p)} is ${p.age} and averages ${s.ppg.toFixed(1)} points.`, { ...base, Age: p.age });
    else {
      used = s.apg >= 6 && s.apg > s.rpg ? 'assists' : s.rpg >= 7 ? 'rebounds' : '';
      add('star', 38 + s.ppg * 1.5, `${name(p)} brings ${s.ppg.toFixed(1)} points${used ? ` and ${s[used === 'assists' ? 'apg' : 'rpg'].toFixed(1)} ${used}` : ''} a game.`, { ...base, ...(used && { [p.name + ' ' + used]: s[used === 'assists' ? 'apg' : 'rpg'] }) });
    }
  }
  const kid = ins.filter(x => x !== star && x.p.age <= 23 && x.s.ppg >= 12).sort((a, b) => b.s.ppg - a.s.ppg)[0];
  if (kid && r.outs.every(p => p.age > kid.p.age)) add('young', 40 + kid.s.ppg, `${name(kid.p)} is ${kid.p.age} and averages ${kid.s.ppg.toFixed(1)} points.`, { Age: kid.p.age, 'Points a game': kid.s.ppg });
  const pct = l => { const a = storySum(l, x => x.s.threeA); return a >= 40 ? 100 * storySum(l, x => x.s.threeM) / a : null; }, threes = low('Three-point %');
  const shooter = ins.filter(x => x.s.threeA / x.s.gp >= 3 && x.s.threeA >= 40 && x.s.threePct >= 38).sort((a, b) => b.s.threeM - a.s.threeM)[0];
  if (threes && known && shooter && pct(ins) > (pct(outs) ?? 0) + 1 && storySum(ins, x => x.s.threeM / x.s.gp) > storySum(outs, x => x.s.threeM / x.s.gp)) add('threes', 58 + threes.rank / 3, `${ordinal(threes.rank)} in three-point shooting. ${name(shooter.p)} hits ${shooter.s.threePct.toFixed(1)}%.`, { 'Team rank in three-point %': threes.rank, 'His three-point %': shooter.s.threePct, 'His attempts': shooter.s.threeA, '% coming in': pct(ins), '% going out': pct(outs) });
  for (const [label, k, least, text] of [['Rebounds', 'rpg', 7, (n, p, v) => `${n} in rebounds. ${p} grabs ${v} a game.`], ['Assists', 'apg', 5.5, (n, p, v) => `${n} in assists. ${p} averages ${v}.`], ['Points allowed', 'bpg', 1.4, (n, p, v) => `${n} in points allowed. ${p} blocks ${v} shots a game.`]]) {
    const x = low(label), m = top(ins, k);
    if (x && known && m && m.s[k] >= least && m.s[k] > best(outs, k) * 1.1 && total(ins, k) > total(outs, k) && used !== label.toLowerCase()) add(k, 52 + x.rank / 3, text(ordinal(x.rank), name(m.p), m.s[k].toFixed(1)), { [`Team rank in ${label.toLowerCase()}`]: x.rank, [m.p.name]: m.s[k], 'Best sent': best(outs, k), 'Total in': total(ins, k), 'Total out': total(outs, k) });
  }
  // A big rebounding or passing number counts even when he isn't the scorer in the deal.
  for (const [k, least, label, text] of [['rpg', 9.5, 'Rebounds', (p, v) => `${p} grabs ${v} rebounds a game.`], ['apg', 7.5, 'Assists', (p, v) => `${p} averages ${v} assists.`]]) {
    const m = top(ins, k);
    if (known && m && m.s[k] >= least && m.s[k] > best(outs, k) * 1.2 && used !== label.toLowerCase() && !out.some(x => x.kind === k)) add(k, 50 + m.s[k], text(name(m.p), m.s[k].toFixed(1)), { [m.p.name]: m.s[k], 'Best sent': best(outs, k) });
  }
  const stay = team.players.filter(p => !r.outs.some(x => x.id === p.id)), center = p => p.pos === 'C' || /C/.test(line(p)?.position || '');
  const big = ins.filter(x => x.p.pos === 'C' && /C/.test(x.s.position) && x.s.mpg >= 22).sort((a, b) => b.s.mpg - a.s.mpg)[0], others = stay.filter(center).concat(r.ins.filter(p => p.id !== big?.p.id && center(p)));
  if (big && others.length && others.every(p => line(p) || p.twoWay || p.salary < 4e6) && !outs.some(x => center(x.p) && x.s.mpg >= 20)) {
    const most = Math.max(0, ...others.map(p => line(p)?.mpg || 0));
    if (most && most < 20) add('minutes', 60, `No other center plays more than ${most.toFixed(1)} minutes. ${name(big.p)} plays ${big.s.mpg.toFixed(1)}.`, { 'Most minutes by another center': most, [big.p.name]: big.s.mpg });
  }
  const heavy = l => l.filter(x => x.s.gp >= 10 && x.s.mpg >= 25), nIn = heavy(ins).length, nOut = heavy(outs).length;
  if (known && nIn >= 2 && nIn > nOut && outs.filter(x => x.s.mpg >= 21).length === nOut) // nobody just under the line
     add('depth', 44 + 5 * (nIn - nOut), `Gets ${nIn} players who play 25 minutes or more. Sends ${nOut || 'none'}.`, Object.fromEntries([...heavy(ins), ...heavy(outs)].map(x => [x.p.name + ' minutes', x.s.mpg])));

  /* Who's hurt */
  const down = stay.map(p => ({ p, h: away(p), s: line(p) })).filter(x => x.h?.back && part(x.h) && (x.s?.mpg >= 24 || (!x.s && x.p.salary >= 15e6))).sort((a, b) => b.p.salary - a.p.salary);
  for (const x of down) {
    const cover = ins.filter(y => y.p.pos === x.p.pos && /[A-Z]{2}|C/.test(y.p.pos) && y.s.mpg >= 20 && !report(y.p)).sort((a, b) => b.s.mpg - a.s.mpg)[0];
    if (cover && !outs.some(y => y.p.pos === x.p.pos && y.s.mpg >= cover.s.mpg)) { add('hurt', 64, `${x.p.name} is out (${part(x.h)}). ${name(cover.p)} plays the same position.`, { [x.p.name]: `out, ${x.h.part}, expected back ${x.h.back}`, Position: x.p.pos, [cover.p.name + ' minutes']: cover.s.mpg }); break; }
  }
  const lost = r.outs.filter(p => p.salary >= 1e7 && away(p)?.back && part(away(p))).sort((a, b) => b.salary - a.salary)[0], fit = star && !report(star.p) ? star : null;
  if (lost && fit && fit.s.ppg >= 10) add('swaphurt', 68, `${name(lost)} is out (${part(away(lost))}). ${name(fit.p)} has played ${fit.s.gp} games.`, { [lost.name]: `out, ${away(lost).part}, expected back ${away(lost).back}`, [fit.p.name + ' games']: fit.s.gp });

  /* Money. A team option isn't a bill, because the team can turn it down. Nobody is glad to lose a cheap rookie deal or
     the big scorer in the trade, so those never count as relief. */
  const owes = p => { const n = p.options?.findIndex((o, i) => i && (o === 'team' || o === 'mutual')) ?? -1; return p.years.map((v, i) => (n > 0 && i >= n ? 0 : v || 0)); };
  const paid = l => l.filter(p => !p.twoWay), next = l => storySum(paid(l), p => owes(p)[1]), net = next(r.outs) - next(r.ins), rookie = p => p.yos <= 3 && p.salary < 16e6;
  const lostStar = best(outs, 'ppg') >= 24 && best(outs, 'ppg') > best(ins, 'ppg') + 5;
  if (net >= 5e6 && !lostStar && next(r.outs.filter(rookie)) < next(r.outs) / 2) {
    const owed = paid(r.outs).filter(p => owes(p)[1]), choice = [...owed, ...paid(r.ins)].some(p => owes(p)[1] && p.options?.[1]), only = owed.length === 1 && owed[0], end = only ? owes(only).findLastIndex(Boolean) : 0;
    const facts = { 'Next season going out': next(r.outs), 'Next season coming in': next(r.ins), Difference: net };
    const all = only ? storySum(owes(only).slice(1), v => v) : 0, opt = only && only.options?.slice(1).find((o, i) => o && owes(only)[i + 1]);
    const text = only && !next(r.ins) ? (end >= 2 && end < 4 ? `Gets off ${name(only)}'s deal, ${opt ? 'up to ' : ''}${storyMoney(all)} more through ${storySeason(end)}.` : `Gets off ${name(only)}'s ${storyMoney(net)}${opt ? ` ${opt} option for` : ''} next season.`)
      : next(r.ins) ? `Owes ${storyMoney(net)} less next season${choice ? ', counting player options' : ''}.` : `Gets off ${storyMoney(net)} next season${choice ? ', counting player options' : ''}.`;
    add('money', 36 + Math.min(40, net / 1e6), text, { ...facts, ...(end >= 2 && { 'Owed after this season': all }) });
  }
  const saved = r.taxBefore - r.taxAfter, filled = r.taxAfter + Math.max(0, 14 - r.roster) * rules.minimums[2];
  if (r.taxBefore > rules.tax && filled <= rules.tax) add('tax', 70, 'Gets out of the luxury tax.', { 'Payroll before': r.taxBefore, 'Payroll after': r.taxAfter, 'Tax line': rules.tax });
  else if (r.apronBefore > rules.apron2 && r.apronAfter <= rules.apron2) add('tax', 62, 'Drops below the second apron.', { Before: r.apronBefore, After: r.apronAfter, Line: rules.apron2 });
  else if (r.apronBefore > rules.apron1 && r.apronAfter <= rules.apron1) add('tax', 54, 'Drops below the first apron.', { Before: r.apronBefore, After: r.apronAfter, Line: rules.apron1 });
  else if (r.taxBefore > rules.tax && saved >= 3e6) add('tax', 40 + Math.min(20, saved / 1e6), `Over the luxury tax. This cuts ${storyMoney(saved)} this season.`, { 'Payroll before': r.taxBefore, 'Payroll after': r.taxAfter, 'Tax line': rules.tax });
  if (r.capRoomAfter >= 1e7 && r.capRoomAfter - Math.max(0, team.capRoom) >= 5e6) add('room', 48, `Has ${storyMoney(r.capRoomAfter)} in cap space after this.`, { Before: team.capRoom, After: r.capRoomAfter });
  const ending = paid(r.outs).filter(p => p.free?.year === capYear() && p.free.type === 'UFA' && !p.years[1] && (p.salary >= 15e6 || line(p)?.ppg >= 14)).sort((a, b) => b.salary - a.salary)[0];
  const locked = paid(r.ins).filter(p => signedThrough(p) >= 1 && (p.salary >= 15e6 || line(p)?.ppg >= 12) && !away(p)).sort((a, b) => (line(b)?.ppg || 0) - (line(a)?.ppg || 0))[0];
  if (ending && locked && (line(locked)?.ppg || 0) >= (line(ending)?.ppg || 0) - 2) add('signed', 56, `${name(ending)}'s deal is up this summer. ${name(locked)} is signed through ${storySeason(signedThrough(locked))}.`, { [ending.name]: `free agent in ${ending.free.year}`, [locked.name]: locked.years.filter(Boolean).join(', ') });

  /* Picks */
  const inn = r.picksIn.filter(plainFirst), gone = r.picksOut.filter(p => p.round === 1), maybe = r.picksIn.filter(p => p.round === 1 && !p.doubt && !sureFirst(p)), ahead = inn.length - gone.length;
  const from = p => pickOwner(p, trade.moves?.find(m => m.pick === p.id)?.from || Object.values(trade.teams).find(t => t.picksOut.some(x => x.id === p.id))?.code), years = [...new Set(inn.map(p => p.year))].sort();
  if (ahead > 0) {
    const hole = inn.length === 1 && !team.picks.some(p => p.round === 1 && p.year === inn[0].year), owner = inn.length === 1 && from(inn[0]), whose = owner && owner !== r.code ? `${storyOwned(teamNick(owner))} ${inn[0].year} first` : inn.length === 1 ? (owner === r.code ? `its own ${inn[0].year} first back` : `a ${inn[0].year} first`) : '';
    const facts = { 'Firsts in': inn.map(p => `${p.year} ${p.desc}`).join('; '), 'Firsts out': gone.length };
    if (gone.length) add('picks', 48 + 8 * ahead, `Comes out ${ahead} ${ahead === 1 ? 'first' : 'firsts'} ahead.`, facts);
    else if (hole && whose.startsWith('the ')) add('picks', 66, `Had no ${inn[0].year} first. Gets ${whose.replace(/ \d{4} first$/, '')}.`, { ...facts, [`${inn[0].year} firsts before`]: 0 });
    else add('picks', 48 + 12 * inn.length, inn.length === 1 ? `Gets ${whose}.` : `Adds ${inn.length} firsts${years.length === inn.length ? `: ${storyAnd(years)}` : ''}.`, facts);
  } else if (!gone.length && maybe.length) add('picks', 42, maybe.length === 1 ? `Gets a ${maybe[0].year} first, with conditions on it.` : `Gets ${maybe.length} firsts, all with conditions.`, { 'Firsts in': maybe.map(p => `${p.year} ${p.desc}`).join('; ') });
  else {
    const two = l => l.filter(p => p.round === 2 && !p.doubt).length, n = two(r.picksIn) - r.picksOut.filter(p => p.round === 2).length;
    if (!gone.length && !r.swapsOut.length && n > 0) add('picks', 26 + 3 * n, n === 1 && r.picksIn.length === 1 ? `Gets a ${r.picksIn[0].year} second-round pick.` : r.picksOut.length ? `Comes out ${n} second-round ${n === 1 ? 'pick' : 'picks'} ahead.` : `Adds ${n} second-round picks.`, { 'Seconds in': r.picksIn.map(p => `${p.year} ${p.desc}`).join('; '), 'Seconds out': r.picksOut.length });
  }
  if (r.swapsIn.length && !gone.length && !r.swapsOut.length) add('swap', 38, `Can swap ${r.swapsIn[0].year} firsts with the ${teamNick(r.swapsIn[0].with)}.`, { Swap: r.swapsIn.map(s => `${s.year} with ${s.with}`).join('; ') });
  if (known && star && r.outs.length && star.s.ppg >= 18 && star.s.ppg >= best(outs, 'ppg') + 4 && !gone.length && !r.swapsOut.length && team.picks.some(p => plainFirst(p) && !/^no/i.test(p.status))) add('keeps', 57, `Gets ${name(star.p)} without giving up a first.`, { 'Firsts sent': 0, [star.p.name]: star.s.ppg, 'Best scorer sent': best(outs, 'ppg') });
  return out.sort((a, b) => b.weight - a.weight);
}

function whyYes(trade, league, about = {}) {
  if (!league || !trade?.teams || trade.verdict === 'empty') return {};
  return Object.fromEntries(Object.values(trade.teams).map(r => [r.code, tradeReasons(r, trade, league, about).slice(0, 3)]));
}

/* The question for the comments. The hint is a fact about one side (`lean`): it gives up the big scorer, or it has
   fewer reasons above. It never says who loses, and a team getting the top scorer is never called the thin side. */
function whoSaysNo(trade, league, about = {}) {
  const why = whyYes(trade, league, about), codes = Object.keys(why); if (codes.length < 2) return null;
  const counts = Object.fromEntries(codes.map(c => [c, why[c].length])), order = [...codes].sort((a, b) => counts[a] - counts[b]), name = storyNames(trade), points = p => about.byName?.get(playerKey(p.name))?.ppg || 0;
  const men = codes.flatMap(c => trade.teams[c].ins.map(p => ({ p, to: c, ppg: points(p) }))).sort((x, y) => y.ppg - x.ppg), [ace, next] = men, [least, second] = order;
  const seller = ace?.ppg >= 20 && ace.ppg >= (next?.ppg || 0) + 5 ? codes.find(c => trade.teams[c].outs.some(p => p.id === ace.p.id)) : null;
  const thin = counts[order.at(-1)] - counts[least] >= 2 && counts[second] > counts[least] && ace?.to !== least ? least : null, lean = seller || thin;
  const side = r => { // what this team gets
    const men = r.ins.filter(p => !p.twoWay).sort((a, b) => points(b) - points(a) || b.salary - a.salary), n = r.picksIn.filter(p => p.round === 1).length, two = r.picksIn.length - n, show = men.length > 3 ? men.slice(0, 2) : men;
    const l = [...show.map(name), ...(men.length > 3 ? [`${men.length - 2} more`] : []), ...(n ? [n === 1 ? 'a first' : `${n} firsts`] : []), ...(two && !n ? [two === 1 ? 'a second' : `${two} seconds`] : []), ...(r.swapsIn.length && !n ? ['a pick swap'] : [])];
    return storyAnd(l);
  };
  const [a, b] = codes.map(c => trade.teams[c]).sort((x, y) => Math.max(0, ...y.ins.map(points)) - Math.max(0, ...x.ins.map(points))), sides = codes.length === 2 ? [side(a), side(b)] : [];
  return { title: 'Who says no?', matchup: sides.every(Boolean) && sides.length ? `${sides[0]} for ${sides[1]}` : '', teams: codes, lean, counts,
    hint: seller ? `The ${teamNick(seller)} give up ${ace.p.name}'s ${ace.ppg.toFixed(1)} points a game.` : !thin ? '' : codes.length === 2 ? `The numbers give the ${teamNick(order[1])} ${counts[order[1]]} reasons and the ${teamNick(thin)} ${counts[thin] || 'none'}.` : `The numbers give the ${teamNick(thin)} the fewest reasons.` };
}

/* Under a finished trade: the reasons, then what it costs. Only for trades the rules allow. */
function storyPanel(r, trade) {
  if (!['works', 'check'].includes(trade.verdict)) return null;
  queueMicrotask(loadTradeRanks);
  const list = (title, l) => (l.length ? `<h4>${title}</h4><ul class="gets">${l.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '');
  return list('Why they say yes', whyYes(trade, LEAGUE, tradeStoryStats())[r.code].map(x => x.text)) + list('The catch', whatTheyGet(r).filter(x => /^(Gives up|Spends|Adds \$)/.test(x)));
}

/* ESPN's wire lines in plain sentences. If any piece can't be read for certain, it answers '' and the wire line stays.
   "Acquired F Naz Reid and draft considerations from Minnesota Timberwolves for G LaMelo Ball."
   -> "The Hornets got Naz Reid from the Timberwolves, plus something in the draft that ESPN doesn't spell out. They sent LaMelo Ball." */
const WIRE_CITIES = { 'l.a. clippers': 'LAC', 'l.a. lakers': 'LAL', 'los angeles clippers': 'LAC', portland: 'POR' };
function wireTeam(s) {
  const n = s.trim().replace(/^the /i, '').toLowerCase(), hit = teams.filter(([, full]) => { const f = full.toLowerCase(), nick = teamNick(teams.find(t => t[1] === full)[0]).toLowerCase(); return n === f || n === nick || (n === f.slice(0, -nick.length - 1) && n !== 'los angeles' && n !== 'la'); });
  return WIRE_CITIES[n] || (hit.length === 1 ? hit[0][0] : null);
}
const WIRE_POS = '(?:PG|SG|SF|PF|[GFC])(?:/[GFC])?', WIRE_WORD = "[A-Z][\\p{L}.'’-]*", WIRE_NAME = new RegExp(`^${WIRE_WORD}(?: (?:${WIRE_WORD}|de|van|da|la|di)){1,3}$`, 'u');
/* "Fs A and B, G C and draft consideration" -> { things: ['A', 'B', 'C'], draft: true }, or null when a piece is unclear. */
function wireList(text) {
  const things = [], out = { things, draft: false }; let plural = false;
  for (const raw of text.split(/,? and |, /)) {
    const x = raw.trim(), man = x.match(new RegExp(`^(${WIRE_POS})(s?)\\.? (.+)$`)), name = man ? man[3] : x;
    if (/^draft considerations?$/i.test(x)) { out.draft = true; plural = false; }
    else if (/^cash( considerations)?$/i.test(x)) { things.push('cash'); plural = false; }
    else if (/^(?:a|an|one|two|three|four|five)(?: (?:future|20\d\d))?(?: (?:first|second)[- ]round)(?: draft)? (?:picks?|pick swap)$/i.test(x)) { things.push(x.replace(/(first|second) round/i, '$1-round').replace('draft pick', 'pick')); plural = false; }
    else if (WIRE_NAME.test(name) && (man || plural) && !wireTeam(name)) { things.push(name); if (man) plural = !!man[2]; }
    else return null;
  }
  return out;
}
function plainSentence(s, code) {
  const us = `The ${teamNick(code)}`, end = s.trim().replace(/([^.])\.$/, '$1').replace(/(Jr|Sr)$/, '$1.'), extra = "something in the draft that ESPN doesn't spell out", stop = t => t.replace(/\.$/, '') + '.';
  let m = end.match(/^Acquired (.+?) from (.+?)(?: (?:in exchange )?for (.+))?$/);
  if (m) {
    const them = wireTeam(m[2]), got = wireList(m[1]), gave = m[3] ? wireList(m[3]) : { things: [] };
    if (!them || !got || !gave || them === code) return '';
    const a = got.things.length ? `${storyAnd(got.things)} from the ${teamNick(them)}${got.draft ? `, plus ${extra}` : ''}` : `${extra.replace('something in the draft', `something in the draft from the ${teamNick(them)}`)}`;
    const b = !m[3] ? '' : gave.things.length ? ` They sent ${storyAnd(gave.things)}${gave.draft ? `, plus ${extra}` : ''}` : ` They sent ${extra}`;
    return stop(`${us} got ${a}`) + (b && stop(b));
  }
  if ((m = end.match(/^Traded (.+?) to (.+)$/))) { const l = wireList(m[1]), to = wireTeam(m[2]); return l?.things.length && to && to !== code ? stop(`${us} sent ${storyAnd(l.things)}${l.draft ? `, plus ${extra}` : ''} to the ${teamNick(to)}`) : ''; }
  if ((m = end.match(/^(Re-signed|Signed) (.+?)(?: to an? (.+))?$/))) {
    const l = wireList(m[2]), did = m[1].toLowerCase(); if (!l?.things.length || l.draft || (!m[3] && / to /.test(m[2]))) return '';
    const kind = (m[3] || 'contract').toLowerCase().replace('multi-year', 'multiyear').replace('rookie scale', 'rookie-scale').replace('veteran contract', 'veteran');
    const who = storyAnd(l.things), deal = { contract: [did, ''], 'rookie-scale extension': ['signed', 'to an extension of his rookie deal'], 'rest-of-season contract': [did, 'for the rest of the season'], 'contract for the remainder of the season': [did, 'for the rest of the season'], 'multiyear contract extension': ['signed', 'to a multiyear extension'], 'multiyear contract': [did, 'to a multiyear deal'], 'rookie-scale contract extension': ['signed', 'to an extension of his rookie deal'], 'veteran extension': ['signed', 'to an extension'], 'contract extension': ['signed', 'to an extension'] }[kind];
    return deal && !(l.things.length > 1 && /his/.test(deal[1])) ? stop(`${us} ${deal[0]} ${who} ${deal[1]}`.trim()) : '';
  }
  if ((m = end.match(/^(Fired|Hired|Named) (.+)$/))) return m[1] === 'Named' ? '' : stop(`${us} ${m[1].toLowerCase()} ${m[2]}`);
  return '';
}
/* Whole entry or nothing: half plain, half wire would read worse than either. */
function plainMove(text, code) {
  const parts = String(text || '').replace(/\bKriss Dunn\b/g, 'Kris Dunn').split(/(?<=[a-z)]\.)\s+(?=[A-Z][a-z]+(?:ed|-signed)\b)/).map(s => (teamData(code) ? plainSentence(s, code) : ''));
  return parts.length && parts.every(Boolean) ? parts.map((s, i) => (i ? s.replace(new RegExp(`^The ${teamNick(code)}`), 'They') : s)).join(' ') : String(text || '');
}
