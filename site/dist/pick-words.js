/* Draft picks in words a fan can read: "Least favorable of Own/WAS/BKN" is "worst of their own, Wizards and Nets".
   p.desc keeps the cap sheet's wording, because the trade rules read it. Anything that can't be read for certain is shown as written. */
const PICK_CODES = { GSW: 'GS', NOP: 'NO', NYK: 'NY', SAS: 'SA', PHO: 'PHX', UTA: 'UTAH', WAS: 'WSH' };
/* Splits at slashes and commas that aren't inside brackets. */
function pickParts(s) {
  const out = ['']; let deep = 0;
  for (const c of s) { if (c === '(') deep++; if (c === ')' && --deep < 0) return null; if (deep === 0 && /[/,]/.test(c)) out.push(''); else out[out.length - 1] += c; }
  const parts = out.map(x => x.trim()); return deep === 0 && parts.every(Boolean) ? parts : null;
}
const wrapped = s => s[0] === '(' && s.endsWith(')') && !/^\([^()]*\).+$/.test(s) && pickParts(s.slice(1, -1)) ? s.slice(1, -1).trim() : null;
/* "(Top-4 Protected)", "(31-55 protected)", "(6-30)". Their own pick is the one they keep; anyone else's is the one they get. */
function pickWhen(note, round, own) {
  const low = round === 1 ? 1 : 31, high = low + 29, top = note.match(/^Top[- ](\d+) Protected$/i), kept = note.match(/^(?:protected (\d+)-(\d+)|(\d+)-(\d+) protected)$/i), range = note.match(/^(\d+)-(\d+)$/);
  const only = (a, b) => (a >= low && a <= b && b <= high ? `only if it lands ${a === b ? a : `${a}-${b}`}` : null);
  if (/^unprotected$/i.test(note)) return '';
  if (/^frozen$/i.test(note)) return 'frozen';
  if (range) return only(+range[1], +range[2]);
  const [a, b] = top ? [low, +top[1]] : kept ? [+(kept[1] || kept[3]), +(kept[2] || kept[4])] : [];
  if (!a || b < a || b >= high && a === low) return null;
  if (own) return only(a, b);
  return a > low ? (b === high ? only(low, a - 1) : `unless it lands ${a}-${b}`) : b <= 14 && round === 1 ? `unless it lands in the top ${b}` : only(b + 1, high);
}
/* What's in a pick, in words, or null when it can't be read for certain. `ours` means we checked and rewrote the line. */
function readPick(text, code, round, ours, inside) {
  const s = text.trim().replace(/\s+/g, ' '), rank = s.match(/^(?:(second|2nd|third|3rd) )?(?:(most |least |less )?favorable|(lesser)) of (.+)$/i);
  const team = x => { if (/^own$/i.test(x)) return 'their own'; const c = /^[A-Z]{3}$/.test(x) ? PICK_CODES[x] || x : null; return c && c === code ? 'their own' : c && teamNick(c) !== c ? teamNick(c) : null; };
  if (!rank) {
    const m = s.match(/^(.*?) ?\(([^()]*)\)$/), body = m ? m[1].trim() : s, group = wrapped(body);
    const name = group ? readPick(group, code, round, ours) : team(body), when = m ? pickWhen(m[2], round, name === 'their own') : '';
    if (!name || when === null) return null;
    return inside && when ? (/^\d/.test(m[2]) ? `${name} (if ${m[2]})` : null) : [name, when].filter(Boolean).join(', ');
  }
  const [, place, how, lesser, rest] = rank, list = pickParts(rest); if (!list || list.length < 2) return null;
  // "Lesser of MIL/NOP (Top-4 Protected)": the last team's pick, or the whole group? Only a line we rewrote is clear.
  if (/\)$/.test(list.at(-1)) && !wrapped(list.at(-1)) && !ours) return null;
  if (place && /least|less/i.test(how || '')) return null;
  const items = list.map(x => { const g = wrapped(x), nest = g && readPick(g, code, round, ours); return g ? nest && { nest } : { one: readPick(x, code, round, ours, true) }; });
  if (items.some(x => !x || !(x.nest || x.one))) return null;
  const worst = lesser || /least|less/i.test(how || ''), low = /^(2nd|second)$/i.test(place || '') ? 'second best' : place ? 'third best' : items.length === 2 ? (worst ? 'worse' : 'better') : worst ? 'worst' : 'best';
  const nests = items.filter(x => x.nest), flat = items.filter(x => x.one).map(x => x.one), and = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0]);
  if (!nests.length) return `${low} of ${and(flat)}`;
  if (nests.length === 1 && flat.length === 1) return `${low} of ${flat[0]} and the ${nests[0].nest}`;
  return `${low} of these: ${[...flat, ...nests.map(x => x.nest)].join('; ')}`;
}
const pickWords = (p, code) => p.plain || readPick(p.desc, code, p.round, !!p.was || p.was === '') || p.desc;
/* The part after "2028 1st": empty for a team's own pick with nothing attached. On a trade graphic the pick sits in the other
   team's list, so with no code "their own" becomes the name of the team sending it. */
function pickNote(p, code) {
  const from = teamNick(p.id?.split('-')[0]), all = pickWords(p, code), words = /^their own, after/.test(all) ? all : all.replace(/^their own(, |$)/, '');
  return code ? words : words.replace(/\btheir own\b/g, from).replace(/\btheir\b/g, `the ${from}${from.endsWith('s') ? "'" : "'s"}`).replace(/\bthey\b/g, `the ${from}`);
}
/* A trade graphic has room for one short line, so a long note there only says who it's from and that there are conditions. */
const shortNote = note => (note.length <= 36 ? note : `${note.match(/^([A-Z0-9][A-Za-z0-9 ]+), /)?.[1] || ''}, with conditions`.replace(/^, /, ''));
const pickTag = (p, code) => { const note = pickNote(p, code); return note && ` (${code ? note : shortNote(note)})`; };
