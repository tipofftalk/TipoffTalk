/* The headline of a finished game, read out of ESPN's play-by-play. Pure functions, no page code.
   gameStory(summary)          the best headline for a finished game, with the other true ones in `others`, best first. Null before the final.
                               When nothing stands out it is the plain score (kind 'score'), and that is always the last of the others.
   playerStory(line, context)  the same for one player's box score line.
   storyLimits                 how big something has to be before it counts, and what a headline may never say.
   Each story: { kind, head: [part, part], headline, line, strength, numbers, run, marks, players, chart, others }
   run is { from, to, label: '24-4 run', sub: 'Brandon Miller scored 10' } or null. chart is true when a lead chart can show it.
   run, marks use seconds since tipoff, the same clock as flowPoints in game.js, with leads counted from the winner's side. */
const { gameStory, playerStory, storyLimits } = (() => {
  const LIMITS = {
    headline: 24,             // letters we aim for, not a hard stop
    comeback: 15,             // hole that counts whenever it happened
    comebackLate: 10,         // hole that counts if it came after halftime
    closing: [[180, 6], [300, 8]], // or this far down with this many seconds left
    winner: 24,               // seconds left for "won it"
    lateShot: 120, lateShotMargin: 6,
    blown: 15,                // lead that was lost completely before they won
    heldOn: 20, heldOnMargin: 9, heldOnClose: 8, heldOnSeconds: 360,
    blowout: 20, bigBlowout: 30,
    run: 12, runSeconds: 360, runStart: 3, runAfter: 4, // net points, longest stretch, biggest lead when it starts, closest it may get after
    runStar: 8, runShare: .4,
    quarter: 13, leadChanges: 14, minutesLed: 42, lowScore: 88,
    points: 30, bigNight: 40, loserNight: 45, seasonHighGames: 10,
    never: /\b(ever|youngest|oldest|record|history|historic|all.time|legend\w*|insane|crazy|unreal|goat|clutch|choke\w*|destroy\w*|embarrass\w*|epic|stun\w*|shock\w*)\b|[—!]/i,
    ok: s => s.head.length === 2 && s.headline.length <= 34 && !LIMITS.never.test(s.headline + ' ' + s.line) && !/undefined|NaN|null|  /.test(s.headline + s.line) && s.line.length <= 170,
  };
  const QUARTERS = ['', 'first', 'second', 'third', 'fourth'], NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];
  const BY_FIRST_NAME = { 'LeBron James': 'LeBron', 'Luka Doncic': 'Luka', 'Giannis Antetokounmpo': 'Giannis', 'Shai Gilgeous-Alexander': 'Shai', 'Victor Wembanyama': 'Wembanyama' };
  const flat = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, ''), up1 = s => s[0].toUpperCase() + s.slice(1), num = v => (Number.isFinite(Number(v)) && v !== '' && v !== null ? Number(v) : 0);
  const surname = n => String(n).replace(/ (Jr\.?|Sr\.?|II|III|IV)$/, '').split(' ').slice(1).join(' ') || String(n);
  const short = (name, others = []) => BY_FIRST_NAME[flat(name)] || (others.filter(o => surname(o) === surname(name)).length > 1 ? name : surname(name));
  const own = n => n + (/s$/i.test(n) ? "'" : "'s"), plural = (n, one, many = one + 's') => `${n} ${Number(n) === 1 ? one : many}`;
  /* Fans say Charlotte and Utah, but Los Angeles has two teams. */
  const teamWord = t => (/^(LA|Los Angeles)$/i.test(t.location || '') || !t.location ? 'the ' + (t.name || t.displayName) : t.location);
  const story = (kind, strength, head, line, more = {}) => ({ kind, head, headline: head.join(' '), line, strength, numbers: {}, run: null, marks: [], players: [], chart: true, ...more });

  /* Turns the summary into one step per change of score, seen from the winner's side. Null unless every step adds up. */
  function read(data) {
    const comp = data?.header?.competitions?.[0], done = comp?.status?.type?.completed, sides = comp?.competitors || [];
    if (!done || sides.length < 2) return null;
    const home = sides.find(c => c.homeAway === 'home'), away = sides.find(c => c.homeAway === 'away');
    if (!home || !away || !(num(home.score) !== num(away.score))) return null;
    const homeWon = num(home.score) > num(away.score), W = homeWon ? home : away, L = homeWon ? away : home;
    const box = (data.boxscore?.players || []).flatMap(t => { const st = t.statistics?.[0] || {}, at = l => (st.labels || []).indexOf(l); return (st.athletes || []).filter(a => a.stats?.length && !a.didNotPlay).map(a => { const v = l => a.stats[at(l)]; return { id: String(a.athlete.id), name: a.athlete.displayName, won: String(t.team.id) === String(W.team.id), pts: num(v('PTS')), reb: num(v('REB')), ast: num(v('AST')), stl: num(v('STL')), blk: num(v('BLK')), fg: v('FG'), three: v('3PT'), ft: v('FT'), min: v('MIN') }; }); });
    const game = { W: teamWord(W.team), L: teamWord(L.team), wScore: num(W.score), lScore: num(L.score), final: Math.abs(num(home.score) - num(away.score)), box, names: box.map(p => p.name), steps: null };
    const secs = p => { const c = p.clock.displayValue, [m, s] = c.includes(':') ? c.split(':').map(Number) : [0, Number(c)], n = p.period.number; return (n <= 4 ? n * 720 : 2880 + (n - 4) * 300) - m * 60 - s; };
    /* Count the baskets themselves. The running score in the feed is wrong for a while in about one game in seven, usually around a replay review. */
    const plays = (data.plays || []).filter(p => p.period?.number && /\d/.test(p.clock?.displayValue || '')), quarters = {};
    const steps = []; let w = 0, l = 0, t = 0;
    for (const p of plays) {
      const n = p.scoringPlay ? num(p.scoreValue) : 0, up = String(p.team?.id) === String(W.team.id) ? n : 0, down = String(p.team?.id) === String(L.team.id) ? n : 0; if (!up && !down) continue;
      w += up; l += down; t = Math.max(t, secs(p)); const q = quarters[p.period.number] ||= [0, 0]; q[0] += up; q[1] += down;
      steps.push({ t, period: p.period.number, clock: p.clock.displayValue, up, down, w, l, m: w - l, who: String(p.participants?.[0]?.athlete?.id || ''), text: p.text || '' });
    }
    /* If they don't match the final score and every quarter, no story gets told from them. */
    if ([W, L].some((x, i) => (x.linescores || []).some((q, n) => num(q.displayValue ?? q.value) !== (quarters[n + 1]?.[i] ?? 0)))) return game;
    if (steps.length < 40 || steps.at(-1).w !== game.wScore || steps.at(-1).l !== game.lScore) return game;
    /* Only name scorers when the plays give everyone the same points as the box score. */
    const sum = {}; for (const s of steps) sum[s.who] = (sum[s.who] || 0) + s.up + s.down;
    const periods = steps.at(-1).period > 4 ? steps.at(-1).period : Math.max(4, ...plays.map(p => p.period.number));
    return Object.assign(game, { steps, named: box.length > 0 && box.every(p => (sum[p.id] || 0) === p.pts), ot: periods - 4, total: 2880 + (periods - 4) * 300 });
  }

  const quarter = n => (n <= 4 ? `the ${QUARTERS[n]}` : n === 5 ? 'overtime' : `overtime ${n - 4}`), when = s => 'in ' + quarter(s.period);
  const clock = s => (s.clock.includes(':') ? s.clock : `${s.clock} seconds`), leftText = s => (Number(s.clock) === 0 ? 'at the buzzer' : `with ${clock(s)} left`), an = n => (/^(8|11|18|8\d)$/.test(String(n)) ? 'an' : 'a');
  function shotWord(s, next) {
    if (/free throw/i.test(s.text)) return next && next.who === s.who && next.clock === s.clock && next.period === s.period && /free throw/i.test(next.text) ? 'free throws' : 'free throw';
    if (s.up + s.down === 3) return 'three';
    for (const [re, word] of [[/dunk/i, 'dunk'], [/layup|finger roll/i, 'layup'], [/tip/i, 'tip-in'], [/hook/i, 'hook shot'], [/jumper|jump shot|jump bank/i, 'jumper']]) if (re.test(s.text)) return word;
    return 'basket';
  }

  /* Every stretch of six minutes or less that starts and ends on a winner's basket. `ok` says which ones count. */
  function bestRun(g, ok, max = LIMITS.runSeconds) {
    const { steps } = g; let best = null;
    for (let i = 0; i < steps.length; i++) {
      if (!steps[i].up) continue;
      const start = i ? steps[i - 1].m : 0; let up = 0, down = 0;
      for (let j = i; j < steps.length && steps[j].t - steps[i].t <= max; j++) {
        up += steps[j].up; down += steps[j].down; if (!steps[j].up || up < 8 || down * 2.5 > up) continue;
        const r = { i, j, up, down, start, end: steps[j].m, worth: up - down * 1.5 - (steps[j].t - steps[i].t) / 240 };
        if ((!best || r.worth > best.worth) && ok(r)) best = r;
      }
    }
    return best && dress(g, best);
  }
  function dress(g, r) {
    const { steps } = g, a = steps[r.i], b = steps[r.j], pts = {};
    for (const s of steps.slice(r.i, r.j + 1)) if (s.up) pts[s.who] = (pts[s.who] || 0) + s.up;
    const [id, n] = Object.entries(pts).sort((x, y) => y[1] - x[1])[0], man = g.named && g.box.find(p => p.id === id);
    const star = man && (n >= LIMITS.runStar || (n >= 6 && n >= r.up * LIMITS.runShare)) ? { id, name: man.name, pts: n } : null;
    return { ...r, from: a.t, to: b.t, star, span: a.period === b.period ? when(a) : `from ${quarter(a.period)} into ${quarter(b.period)}`, clock: `Q${a.period} ${a.clock} to Q${b.period} ${b.clock}`, closed: r.j === steps.length - 1 };
  }
  const runOut = r => r && { from: r.from, to: r.to, label: r.label || `${r.up}-${r.down} run`, sub: r.star ? `${r.star.name} scored ${r.star.pts === r.up ? 'all ' : ''}${r.star.pts}` : '', up: r.up, down: r.down, leadBefore: r.start, leadAfter: r.end, clock: r.clock, star: r.star };
  const starLine = r => (r?.star ? (r.star.pts === r.up ? ` ${r.star.name} had all of it.` : ` ${r.star.name} had ${r.star.pts} of it.`) : '');
  const mark = (label, s) => ({ label, t: s.t, lead: s.m, clock: `Q${s.period} ${s.clock}`, score: [s.w, s.l] });

  function gameStory(data) {
    const g = read(data); if (!g) return null;
    const { W, L, final, steps } = g, Win = up1(W), Lose = up1(L), out = [], won = `Won by ${final}.`;
    const lead1 = g.box.filter(p => p.won).sort((a, b) => b.pts - a.pts)[0];
    const plain = story('score', 0, [`${Win} ${g.wScore},`, `${L} ${g.lScore}.`], `${Win} won by ${final}${g.ot > 0 ? ` in ${g.ot === 1 ? 'overtime' : NUMBERS[g.ot] + ' overtimes'}` : ''}.${lead1 ? ` ${lead1.name} had ${lead1.pts} points.` : ''}`, { numbers: { final }, chart: false });
    for (const p of g.box) {
      const best = playerStory(p, { team: p.won ? W : L, opponent: p.won ? L : W, won: p.won, margin: final, names: g.names, steps: g.named ? steps : null });
      if (best.kind !== 'line' && (p.won || p.pts >= LIMITS.loserNight)) out.push(best);
    }
    if (!steps) return finish(out, plain);

    const lowest = (from, to = steps.length) => { let x = from; for (let i = from; i < to; i++) if (steps[i].m < steps[x].m) x = i; return x; };
    const highest = (from, to = steps.length) => { let x = from; for (let i = from; i < to; i++) if (steps[i].m > steps[x].m) x = i; return x; };
    const low = lowest(0), hole = Math.max(0, -steps[low].m), top = highest(0), peak = steps[top].m;
    let good = steps.length - 1; while (good > 0 && steps[good - 1].m > 0) good--; // the basket that put them ahead to stay
    let changes = 0, side = 0; for (const s of steps) { const x = Math.sign(s.m); if (x && x !== side) { if (side) changes++; side = x; } }
    const go = steps[good], left = g.total - go.t, man = g.named ? g.box.find(p => p.id === go.who) : null, shot = shotWord(go, steps[good + 1]);
    const goText = man ? `${own(man.name)} ${shot} ${leftText(go)}` : `a ${shot} ${leftText(go)}`, inLast = left <= 300, goWhen = `${leftText(go)}${go.period < 4 ? ' ' + when(go) : go.period > 4 ? ' in overtime' : ''}`;
    const base = { hole, peak, final, leadChanges: changes, aheadForGood: { t: go.t, clock: `Q${go.period} ${go.clock}`, left, player: man?.name || null, shot } };
    const add = (kind, strength, head, line, more = {}) => out.push(story(kind, strength, head, line, { ...more, numbers: { ...base, ...more.numbers }, run: runOut(more.run) || null }));
    const minAfter = i => (i + 1 < steps.length ? steps[lowest(i + 1)] : steps.at(-1));
    const goMark = mark('Ahead for good', go), lowMark = mark(`Down ${hole}`, steps[low]), topMark = mark(`Up ${peak}`, steps[top]);
    const otWord = g.ot === 1 ? 'OT' : `${g.ot}OT`;

    /* Came back. The run has to start in the hole and get them level, close or ahead, or it isn't named. */
    const later = steps[low].t >= 1440;
    if (hole >= LIMITS.comeback || (hole >= LIMITS.comebackLate && later)) {
      const level = steps.findIndex((s, i) => i > low && s.m >= 0), r = bestRun(g, x => x.i > low && x.i <= level && x.up - x.down >= 8 && x.end >= -6 && x.up - x.down >= hole * .4);
      const span = r && (r.span === when(steps[low]) ? '' : ' ' + r.span), did = !r ? '' : r.closed ? `They closed on ${an(r.up)} ${r.up}-${r.down} run.` : r.start < 0 && r.end > 0 ? `${up1(an(r.up))} ${r.up}-${r.down} run${span} put them ahead.` : r.end === 0 ? `${up1(an(r.up))} ${r.up}-${r.down} run${span} tied it.` : `${up1(an(r.up))} ${r.up}-${r.down} run${span} cut it to ${-r.end}.`;
      const line = `${Win} trailed ${steps[low].l}-${steps[low].w} ${when(steps[low])}. ` + (r ? did + starLine(r) : left <= 300 && go.period >= 4 ? `${up1(goText)} put them ahead for good.` : `They went ahead for good ${goWhen}.`);
      add('comeback', 52 + hole * 1.6 + (steps[low].t >= 2160 ? 10 : later ? 5 : 0), [`Down ${hole}.`, g.ot > 0 ? `Won in ${otWord}.` : won], line, { run: r, marks: [lowMark, goMark, topMark], players: r?.star ? [r.star.id] : man ? [man.id] : [] });
    }

    /* Down with the clock running out. */
    const endReg = 2880, lates = steps.filter(s => s.period === 4 && s.m < 0 && LIMITS.closing.some(([sec, n]) => endReg - s.t <= sec && -s.m >= n));
    if (lates.length) {
      const s = lates.reduce((a, b) => (-b.m / Math.sqrt(endReg - b.t + 20) > -a.m / Math.sqrt(endReg - a.t + 20) ? b : a)), k = steps.indexOf(s);
      const reg = steps.filter(x => x.period === 4).at(-1), a = reg.w - s.w, b = reg.l - s.l;
      const line = `${Win} trailed by ${-s.m} with ${clock(s)} left. ` + (g.ot > 0 ? `They outscored ${L} ${a}-${b} from there to force overtime.` : `They outscored ${L} ${a}-${b} the rest of the way.`);
      add('late-comeback', 70 + Math.min(24, -s.m * 45 / Math.sqrt(endReg - s.t + 20)), [`Down ${-s.m} late.`, g.ot > 0 ? `Won in ${otWord}.` : won], line, { numbers: { late: { down: -s.m, left: endReg - s.t }, finish: [a, b] }, run: { label: `${a}-${b} finish`, up: a, down: b, from: s.t, to: reg.t, start: s.m, end: reg.m, clock: `Q4 ${s.clock} to Q4 ${reg.clock}`, star: null }, marks: [mark(`Down ${-s.m}`, s), goMark], k });
    }

    /* The shot that put them ahead for good, only when it came at the end of a close one. */
    if (left <= LIMITS.lateShot && go.period >= 4 && final <= LIMITS.lateShotMargin && man) {
      const who = short(man.name, g.names), before = steps[good - 1], were = before.m === 0 ? 'It was tied.' : `${Win} trailed by ${-before.m}.`, ft = /free throw/.test(shot), tl = go.clock.includes(':') ? go.clock : go.clock;
      const add2 = hole >= LIMITS.comeback ? ` They had trailed by ${hole}.` : steps[good + 1] === undefined ? ' Nobody scored after that.' : '';
      add('winner', left <= 5 ? 99 : left <= 12 ? 93 : left <= LIMITS.winner ? 88 : left <= 60 ? 76 : 66 - (ft ? 6 : 0), left <= LIMITS.winner ? (go.clock === '0.0' ? [`${who} won it`, 'at the buzzer.'] : ft ? [`${who} won it`, 'at the line.'] : [`${who} won it.`, `${tl} left.`]) : [`${own(who)} ${shot}.`, `${tl} left.`],
        `${were} ${up1(goText)}${go.period > 4 ? ' in overtime' : ''} put ${before.m === 0 ? W : 'them'} ahead for good.${add2}`, { marks: [goMark], players: [man.id] });
    }

    /* Had a big lead, lost all of it, won anyway. */
    let lastLevel = -1; for (let i = 0; i < steps.length; i++) if (steps[i].m <= 0) lastLevel = i;
    if (lastLevel > 0) {
      const p = highest(0, lastLevel), lead = steps[p].m;
      if (lead >= LIMITS.blown) {
        const back = steps[lowest(p)], down = Math.max(0, -back.m), end = inLast && go.period >= 4 ? `${up1(goText)}${go.period > 4 ? ' in overtime' : ''} put them back in front.` : `They got it back for good ${goWhen}.`;
        const line = down ? `${Win} led by ${lead} ${when(steps[p])}, then trailed by ${down} ${when(back)}. ${end}` : `${Win} led by ${lead} ${when(steps[p])} and ${L} tied it ${when(back)}. ${end}`;
        const swing = down >= LIMITS.comebackLate;
        add(swing ? 'swing' : 'blew-it-won', 64 + lead * .9 + (swing ? 12 : 0) + (go.period >= 4 && inLast ? 5 : 0) - (go.period < 4 ? 30 : 0) - Math.max(0, final - 8) * 2, swing ? [`Up ${lead}. Down ${down}.`, g.ot > 0 ? `Won in ${otWord}.` : 'Won.'] : [`Blew ${lead}.`, 'Still won.'], line, { numbers: { blown: lead, thenDown: down }, marks: [mark(`Up ${lead}`, steps[p]), mark(down ? `Down ${down}` : 'Tied', back), goMark], players: inLast && man ? [man.id] : [] });
      }
    }

    /* Had a big lead, nearly lost it. It has to have been close with time left, or it was only garbage time. */
    const since = steps.slice(top + 1).filter(s => s.period > 4 || 2880 - s.t <= LIMITS.heldOnSeconds), tight = since.length ? since.reduce((a, b) => (b.m < a.m ? b : a)) : null;
    if (peak >= LIMITS.heldOn && final <= LIMITS.heldOnMargin && lastLevel < top && tight && tight.m <= LIMITS.heldOnClose && g.total - tight.t >= 5)
      add('held-on', 58 + peak * .9 - tight.m, [`Up ${peak}.`, won], `${Win} led by ${peak} ${when(steps[top])}. ${Lose} got within ${tight.m} with ${clock(tight)} left and never tied it.`, { marks: [topMark, mark(`Up ${tight.m}`, tight)] });

    /* Overtime. */
    if (g.ot > 0) {
      const tie = steps.filter(s => s.period <= 4 + g.ot - 1).at(-1), tl = (tie.period <= 4 ? 2880 : 2880 + (tie.period - 4) * 300) - tie.t, ot = steps.filter(s => s.period === 4 + g.ot), a = ot.reduce((x, s) => x + s.up, 0), b = ot.reduce((x, s) => x + s.down, 0), tm = g.named && g.box.find(p => p.id === tie.who);
      const forced = tl <= 30 ? `${tm ? own(tm.name) : (tie.up ? 'Their' : own(Lose))} ${shotWord(tie)} ${leftText(tie)} tied it. ` : '', saved = tie.up && tl <= 30;
      add('overtime', 74 + (g.ot - 1) * 12 + (saved ? (tl <= 5 ? 14 : 8) : 0), saved ? ['Tied it late.', `Won in ${otWord}.`] : [g.ot === 1 ? 'Overtime.' : `${up1(NUMBERS[g.ot])} overtimes.`, won], `${forced}${Win} won ${g.ot === 1 ? 'overtime' : 'the last overtime'} ${a}-${b}.`, { numbers: { overtime: [a, b], overtimes: g.ot }, marks: [mark('Tied', tie), goMark], players: tm && saved ? [tm.id] : [] });
    }

    /* Blowouts and games that were never in doubt. */
    const at = t => steps.filter(s => s.t <= t).at(-1)?.m ?? 0, half = at(1440);
    const open = bestRun(g, r => r.up - r.down >= LIMITS.run && r.start <= 8 && r.end >= 14 && minAfter(r.j).m >= 9);
    const how = half >= 15 ? `${Win} led by ${half} at halftime.` : open ? `${Win} opened it up with ${an(open.up)} ${open.up}-${open.down} run ${open.span}.${starLine(open)}` : at(2160) >= 15 ? `${Win} led by ${at(2160)} after three quarters.` : '';
    const openRun = half >= 15 ? null : open;
    if (final >= LIMITS.blowout && hole < LIMITS.comeback) {
      const never = hole === 0;
      add('blowout', (final >= LIMITS.bigBlowout ? 50 : 42) + final, never ? ['Never trailed.', won] : (peak >= final + 3 && steps[top].t <= 2160) || peak >= final + 8 ? [`Up ${peak}.`, won] : [Win, `by ${final}.`], how || `${Win} led by as many as ${peak}.`, { run: openRun, marks: [topMark] });
    } else if (hole === 0) {
      const tied = steps.some((s, i) => i && s.m === 0), lastTie = steps[lastLevel];
      add('never-trailed', 54 + Math.min(12, final * .8), ['Never trailed.', won], tied ? `${Lose} last tied it at ${lastTie.w} ${when(lastTie)} and never led.` : `${Lose} never led and never tied it.${how && !openRun ? ' ' + how : ''}`, { marks: [topMark] });
    }

    if (peak >= 25 && final >= 10 && final < LIMITS.blowout && hole < LIMITS.comeback) add('big-lead', 40 + peak * .8, [`Up ${peak}.`, won], how || `${Win} led by as many as ${peak}.`, { run: openRun, marks: [topMark] });

    /* One run that decided it: close before, clear after, and never close again. */
    const decided = bestRun(g, r => r.up - r.down >= LIMITS.run && r.start <= LIMITS.runStart && r.end >= 9 && minAfter(r.j).m >= LIMITS.runAfter);
    if (decided && final < 30) {
      const r = decided, never = g.total - r.to >= 180 ? ` ${Lose} never got closer than ${Math.min(minAfter(r.j).m, final)} again.` : '', before = r.start === 0 ? 'Tied' : r.start > 0 ? `${Win} led by ${r.start}` : `${Win} trailed by ${-r.start}`;
      const line = r.closed ? `${Win} closed on ${an(r.up)} ${r.up}-${r.down} run.${starLine(r)}` : r.i ? `${r.start === 0 ? `Tied ${when(steps[r.i])}, ${W}` : `${before} ${when(steps[r.i])}, then`} went on ${an(r.up)} ${r.up}-${r.down} run.${starLine(r)}${never}` : `${Win} opened on ${an(r.up)} ${r.up}-${r.down} run.${starLine(r)}${never}`;
      add('run', 46 + (r.up - r.down) * 1.6 + (steps[r.i].period >= 4 ? 8 : steps[r.i].period === 3 ? 3 : steps[r.i].period === 2 ? -4 : -14), [`${r.up}-${r.down} run.`, won], line, { run: r, marks: [mark(`Up ${r.end}`, steps[r.j])], players: r.star ? [r.star.id] : [] });
    }

    /* One quarter that decided it. */
    for (const q of [3, 4]) {
      const set = steps.filter(s => s.period === q), a = set.reduce((x, s) => x + s.up, 0), b = set.reduce((x, s) => x + s.down, 0), before = at((q - 1) * 720), after = steps.slice(steps.indexOf(set.at(-1)) + 1);
      if (g.ot > 0 || a - b < LIMITS.quarter || before > 3 || before + a - b < 6 || after.some(s => s.m < LIMITS.runAfter)) continue;
      const top2 = Object.entries(set.filter(s => s.up).reduce((o, s) => ({ ...o, [s.who]: (o[s.who] || 0) + s.up }), {})).sort((x, y) => y[1] - x[1])[0], who = g.named && top2[1] >= 10 && g.box.find(p => p.id === top2[0]);
      add('quarter', 50 + (a - b) * 1.3 + (q === 4 ? 5 : 0), [`${a}-${b}`, `in ${quarter(q)}.`], `${before === 0 ? 'It was tied' : before > 0 ? `${Win} led by ${before}` : `${Win} trailed by ${-before}`} ${q === 3 ? 'at halftime' : 'going into the fourth'}. ${before === 0 ? Win : 'They'} won by ${final}.${who ? ` ${who.name} had ${top2[1]} in the quarter.` : ''}`, { numbers: { quarter: q, score: [a, b] }, run: { label: `${a}-${b} ${QUARTERS[q]}`, up: a, down: b, from: (q - 1) * 720, to: q * 720, start: before, end: before + a - b, clock: `Q${q}`, star: who ? { id: who.id, name: who.name, pts: top2[1] } : null }, players: who ? [who.id] : [] });
    }

    if (changes >= LIMITS.leadChanges) add('back-and-forth', 44 + changes * 1.4 + (final <= 5 ? 6 : 0), [`${changes} lead changes.`, won], man && inLast && go.period >= 4 ? `${up1(goText)}${go.period > 4 ? ' in overtime' : ''} put ${W} ahead for good.` : `${Win} went ahead for good ${goWhen}.`, { marks: [goMark] });
    if (g.lScore <= LIMITS.lowScore && !g.ot) add('defense', 54 + (LIMITS.lowScore - g.lScore) * 1.5 + Math.min(8, final / 4), [`Gave up ${g.lScore}.`, won], `${Win} held ${L} to ${g.lScore} points.${how ? ' ' + how : ''}`, { run: openRun });

    /* Ahead nearly the whole night. */
    let ahead = 0; steps.forEach((s, i) => { if (s.m > 0) ahead += (steps[i + 1]?.t ?? g.total) - s.t; });
    const mins = Math.floor(ahead / 60); if (hole > 0 && !g.ot && mins >= LIMITS.minutesLed && final < LIMITS.blowout && go.t <= 600) add('in-control', 30 + Math.min(10, final * .6), [`Led ${mins} minutes.`, won], `${Win} went ahead for good ${goWhen} and led by as many as ${peak}.`, { numbers: { minutesLed: mins }, marks: [goMark, topMark] });
    return finish(out, plain);
  }
  const finish = (list, plain) => { const [best, ...others] = [...list.filter(LIMITS.ok).sort((a, b) => b.strength - a.strength), plain]; return { ...best, others }; };

  /* line: a box score row (pts, reb, ast, stl, blk, fg, three, ft). context, all optional: team, opponent, won, margin,
     names (everyone in the game), steps (from the play-by-play), seasonGames (points in every earlier game this season), careerHigh (his best before tonight, from real data). */
  function playerStory(line, context = {}) {
    const p = { ...line, pts: num(line.pts), reb: num(line.reb), ast: num(line.ast), stl: num(line.stl), blk: num(line.blk) }, c = context, who = short(p.name, c.names), made = t => String(t || '0-0').split('-').map(Number);
    const [fgm, fga] = made(p.fg), [tpm] = made(p.three), out = [], known = c.won === true || c.won === false, ended = known && c.margin ? `${c.won ? 'Won' : 'Lost'} by ${c.margin}.` : '';
    const count = [[p.pts, 'point'], [p.reb, 'rebound'], [p.ast, 'assist']].filter(x => x[0] >= (x[1] === 'point' ? 1 : 5)).map(([n, w]) => plural(n, w)), extra = [[p.stl, 'steal'], [p.blk, 'block']].filter(x => x[0] >= 3).map(([n, w]) => plural(n, w));
    const list = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1)), shooting = fga >= 8 && fgm / fga >= .5 ? `, ${fgm} for ${fga} from the field` : '';
    const all = [...count, ...extra], full = `${p.name} had ${list(all.length ? all : [plural(p.pts, 'point')])}${shooting}${c.opponent ? ` against ${c.opponent}` : ''}.`, loss = c.won === false;
    const add = (kind, strength, head, text = full, numbers = {}) => out.push(story(kind, strength - (loss ? 18 : 0), head, text, { numbers: { pts: p.pts, reb: p.reb, ast: p.ast, fg: p.fg, ...numbers }, players: [String(p.id ?? '')].filter(Boolean), player: true, chart: false }));
    const tens = [p.pts, p.reb, p.ast, p.stl, p.blk].filter(n => n >= 10).length;
    if (tens >= 3) add('triple-double', 70 + (p.pts >= 30 ? 14 : 0) + (tens > 3 ? 25 : 0), [tens > 3 ? 'Quadruple-double.' : 'Triple-double.', `${who}.`]);
    if (p.pts >= LIMITS.points) add('points', p.pts >= 50 ? 98 : p.pts >= LIMITS.bigNight ? 84 + (p.pts - 40) * 1.2 : 42 + (p.pts - 30) * 3.4, [`${who} had ${p.pts}.`, ended || `${fgm} for ${fga}.`]);
    if (p.pts >= 25 && fga > 0 && fga <= p.pts / 2 && fgm / fga >= .6) add('easy', 54 + (p.pts - fga * 2) * 1.5 + (p.pts - 25), [`${p.pts} points.`, `${fga} shots.`]);
    if (fga >= 8 && fgm === fga) add('perfect', 74 + fga, [`${fgm} for ${fga}.`, `${who}.`], `${p.name} didn't miss a shot. He had ${list(all)}.`);
    if (tpm >= 7) add('threes', 58 + (tpm - 7) * 9, [`${tpm} threes.`, `${who}.`], `${p.name} hit ${tpm} threes and had ${list(all)}.`, { threes: tpm });
    if (p.reb >= 18) add('rebounds', 60 + (p.reb - 18) * 5, [`${p.reb} rebounds.`, `${who}.`]);
    if (p.ast >= 15) add('assists', 64 + (p.ast - 15) * 5, [`${p.ast} assists.`, `${who}.`]);
    if (p.blk >= 6) add('blocks', 64 + (p.blk - 6) * 9, [`${p.blk} blocks.`, `${who}.`]);
    if (p.stl >= 6) add('steals', 64 + (p.stl - 6) * 9, [`${p.stl} steals.`, `${who}.`]);
    if (c.steps && p.id !== undefined) {
      const by = {}; for (const s of c.steps) if (s.who === String(p.id)) by[s.period] = (by[s.period] || 0) + s.up + s.down;
      const [q, n] = Object.entries(by).sort((a, b) => b[1] - a[1])[0] || [];
      if (n >= 17) add('quarter-points', 66 + (n - 17) * 4 + (q === '4' ? 6 : 0), [`${n} in ${quarter(Number(q))}.`, `${who}.`], `${p.name} scored ${n} of his ${p.pts} in ${quarter(Number(q))}${Number(q) <= 4 ? ' quarter' : ''}.`, { quarter: Number(q), inQuarter: n });
    }
    const past = (c.seasonGames || []).map(Number).filter(Number.isFinite);
    if (Number.isFinite(c.careerHigh) && c.careerHigh > 0 && p.pts > c.careerHigh && p.pts >= 25) add('career-high', 96, [`Career high: ${p.pts}.`, `${who}.`], `${full} His best before that was ${c.careerHigh}.`, { before: c.careerHigh });
    else if (past.length >= LIMITS.seasonHighGames && p.pts >= 25 && p.pts > Math.max(...past)) add('season-high', 72 + Math.min(12, p.pts - 25), [`Season high: ${p.pts}.`, `${who}.`], `${full} His best this season was ${Math.max(...past)}.`, { before: Math.max(...past), games: past.length });
    const plain = story('line', 0, [`${who}:`, `${plural(p.pts, 'point')}.`], full, { numbers: { pts: p.pts, reb: p.reb, ast: p.ast }, players: [String(p.id ?? '')].filter(Boolean), player: true, chart: false });
    return finish(out, plain);
  }
  return { gameStory, playerStory, storyLimits: LIMITS };
})();
