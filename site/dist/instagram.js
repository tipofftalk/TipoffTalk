/* Latest @tipofftalk posts. The posts come from our own server at /api/instagram,
   so no Instagram key is ever in this public file. */
const IG = { status: 'loading', posts: [], playerPool: null, tagCache: new Map() };

/* These nicknames are also everyday words, so a bare mention only counts as "the Heat". */
const IG_COMMON_WORDS = new Set(['Heat', 'Magic', 'Jazz', 'Kings', 'Nets', 'Thunder']);

function igPlain(text) {
  return String(text ?? '').normalize('NFD').replace(/[\u0300-\u036f.'’]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}
const igSquash = text => igPlain(text).replace(/ /g, '');
const igShortName = name => igPlain(name).replace(/ (jr|sr|ii|iii|iv)$/, '');
const igHasWords = (text, words) => ` ${text} `.includes(` ${words} `);

function igTeamsIn(caption, hashtags) {
  const words = igPlain(caption);
  return teams.filter(([code, full]) => {
    const nick = code === 'POR' ? 'Trail Blazers' : full.split(' ').pop();
    const extra = IG_TEAM_NICKNAMES[code] || [];
    if (igHasWords(words, igPlain(full))) return true;
    if ([full, nick, ...extra].some(n => hashtags.has(igSquash(n)))) return true;
    if (IG_COMMON_WORDS.has(nick)) return new RegExp(`\\b[Tt]he (${nick}|${nick.toUpperCase()})\\b`).test(caption);
    return [nick, ...extra].some(n => new RegExp(`(^|[^A-Za-z0-9#@])(${n}|${n.toUpperCase()})(?![A-Za-z0-9])`).test(caption));
  }).map(t => t[0]);
}

function igPlayersIn(caption, hashtags, pool) {
  let words = ` ${igPlain(caption)} `;
  const found = new Set();
  for (const p of pool) {
    for (const name of new Set([igPlain(p.name), igShortName(p.name)])) {
      if (words.includes(` ${name} `)) { found.add(p); words = words.replaceAll(` ${name} `, ' | '); }
      if (hashtags.has(name.replace(/ /g, ''))) found.add(p);
    }
  }
  for (const [nick, full] of Object.entries(IG_PLAYER_NICKNAMES)) {
    if (!words.includes(` ${nick} `) && !hashtags.has(igSquash(nick))) continue;
    const p = pool.find(x => igPlain(x.name) === igPlain(full));
    if (p) found.add(p);
  }
  return [...found];
}

/* Returns { teams: ['TOR'], players: ['Scottie Barnes'] } for a post. */
function igTags(post, pool = SAV.currentData) {
  if (IG.playerPool !== pool) { IG.playerPool = pool; IG.tagCache.clear(); }
  if (IG.tagCache.has(post.id)) return IG.tagCache.get(post.id);
  const code = post.permalink.match(/\/(?:p|reel|tv)\/([\w-]+)/)?.[1];
  let tags = Object.hasOwn(IG_TAG_FIXES, code) ? { teams: [], players: [], ...IG_TAG_FIXES[code] } : null;
  if (!tags) {
    const hashtags = new Set([...post.caption.matchAll(/#([\p{L}\p{N}_]+)/gu)].map(m => igSquash(m[1])));
    const players = igPlayersIn(post.caption, hashtags, pool);
    let codes = igTeamsIn(post.caption, hashtags);
    // Only when no team is named: file the post under the player's current team.
    if (!codes.length) codes = [...new Set(players.map(p => p.team))].filter(c => teamData(c));
    tags = { teams: codes, players: players.map(p => p.name) };
  }
  IG.tagCache.set(post.id, tags);
  return tags;
}

function igTitle(post) {
  const line = post.caption.split('\n').map(s => s.replace(/#[\p{L}\p{N}_]+/gu, '').trim()).find(Boolean) || '';
  return line.length > 90 ? line.slice(0, 90).replace(/\s+\S*$/, '') + '…' : line;
}

function igCard(post) {
  const tags = igTags(post), code = tags.teams[0], title = igTitle(post);
  const when = post.date ? new Date(post.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';
  const type = { video: 'Video', carousel: 'Swipe' }[post.kind];
  return `<a class="ig-card" href="${esc(safeUrl(post.permalink))}" target="_blank" rel="noopener noreferrer" style="${teamStyle(code)}">
<span class="ig-shot"><span class="ig-fallback" aria-hidden="true">${esc(title || 'See it on Instagram')}</span>${post.image ? `<img src="${esc(post.image)}" alt="${esc(post.alt || title || 'TipoffTalk Instagram post')}" loading="lazy" onerror="this.remove()">` : ''}${type ? `<b class="ig-type">${type}</b>` : ''}</span>
<strong>${esc(title)}</strong><small>${esc([when, ...tags.teams.slice(0, 3)].filter(Boolean).join(' · '))}</small></a>`;
}

/* Used on the home page, team pages and player pages. Shows nothing if there is nothing real to show. */
function igSection({ team, player, limit = 12, title = 'Latest posts' } = {}) {
  const posts = IG.posts.filter(p => (!team || igTags(p).teams.includes(team)) && (!player || igTags(p).players.some(n => igPlain(n) === igPlain(player)))).slice(0, limit);
  if (!posts.length) return '';
  return `<section class="ig" aria-label="TipoffTalk on Instagram"><div class="block">${headline(esc(title), { lines: 1, max: 220 })}</div><div class="ig-row" data-keep="ig-${esc(team || player || 'home')}">${posts.map(igCard).join('')}</div><p class="line block"><a href="https://www.instagram.com/tipofftalk/" target="_blank" rel="noopener noreferrer">Follow @tipofftalk</a></p></section>`;
}

async function refreshInstagram() {
  try {
    const data = await fetchJSON('/api/instagram');
    IG.posts = Array.isArray(data.posts) ? data.posts : [];
    IG.status = 'ready';
  } catch {
    IG.status = 'error';
  }
  IG.tagCache.clear();
  if (IG.posts.length && ['home', 'savant', 'team'].includes(state.page)) render();
}
