/* The partner portal page. It only shows what the server sends for whoever is logged in. */
let ME = null, OPEN = '', CODE = null, EDIT = null, ASK = '', PEEK = '';
const say = (text, bad) => { const t = $('#toast'); t.textContent = text; t.className = 'on' + (bad ? ' bad' : ''); clearTimeout(say.t); say.t = setTimeout(() => { t.className = ''; }, 4500); };
async function send(body) {
  let d = {}, r;
  try { r = await fetch('/api/portal', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); d = await r.json(); } catch { d = { error: "That didn't go through. Check your internet and try again." }; }
  if (!r?.ok || d.error) { say(d.error || 'Something went wrong. Try again.', true); if (r?.status === 409 || (r?.status === 401 && body.do !== 'login')) await refresh(); return null; }
  ME = d; $('#toast').className = ''; return d;
}
/* This phone belongs to TipoffTalk, so its own visits to a partner's spot are never counted. */
const markOwner = () => { try { if (ME?.role === 'admin') localStorage.setItem('tt-owner', '1'); if (ME.role === 'out') localStorage.removeItem('tt-portal'); else localStorage.setItem('tt-portal', '1'); } catch {} };
/* Someone who logged in on this phone before waits for their own page. Everyone else sees the public one right away. */
const known = () => { try { return !!localStorage.getItem('tt-portal'); } catch { return false; } };
async function refresh() { try { ME = await (await fetch('/api/portal', { signal: AbortSignal.timeout(15000) })).json(); if (ME.error) throw 0; markOwner(); draw(); } catch { if (!known()) { ME = { ready: false, down: true, role: 'out' }; draw(); return; } $('#main').innerHTML = '<section class="block first"><p class="say">The portal isn\'t answering. Try again in a minute.</p></section>'; } }
/* Only the boxes someone changed get sent, so two phones saving at once don't undo each other. */
const changed = form => Object.fromEntries([...form.elements].filter(x => x.name && x.type !== 'file' && (x.dataset.typed || (x.type === 'checkbox' ? x.checked !== x.defaultChecked : x.value !== (x.options ? [...x.options].find(o => o.defaultSelected) || x.options[0] : { value: x.defaultValue }).value))).map(x => [x.name, x.type === 'checkbox' ? x.checked : x.value]));
const niceDay = d => dayName(d, { weekday: 'short', month: 'short', day: 'numeric' }), num = n => Number(n).toLocaleString('en-US');
const total = (o, days) => { const from = days ? localDate(new Date(Date.now() - (days - 1) * 864e5)) : ''; return Object.entries(o).reduce((n, [d, v]) => (d >= from ? n + Number(v) : n), 0); };
const NUMBERS = { views: 'Views', likes: 'Likes', comments: 'Comments', shares: 'Shares', saves: 'Saves', taps: 'Link taps' };
const STATUS = { waiting: 'Waiting for an OK', changes: 'Changes asked for', approved: 'Approved', posted: 'Posted' };
const picture = (p, x) => (x.image ? `<img class="pic" src="/api/portal?image=${x.id}&partner=${p.id}&v=${x.version}" alt="${esc(x.title)}">` : '');
const out = (url, words) => `<a href="${esc(safeUrl(url))}" target="_blank" rel="noopener noreferrer">${esc(words)}</a>`;
const okLine = (p, x) => { const ok = ['approved', 'posted'].includes(x.status) && x.notes.findLast(n => n.ok && n.version === x.version); return ok ? `<p class="when-post">Approved by ${esc(p.name)}, ${esc(shortDate(ok.at))}</p>` : ''; };
const said = (p, x) => (x.notes.some(n => n.text) ? `<ul class="said">${x.notes.filter(n => n.text).map(n => `<li><b>${esc(p.name)}, ${esc(shortDate(n.at))}:</b> ${esc(n.text)}</li>`).join('')}</ul>` : '');
const body = (p, x) => `${picture(p, x)}<h3>${esc(x.title)}</h3>${x.when || x.postedOn ? `<p class="when-post">${x.status === 'posted' ? 'Went up' : 'Planned for'} ${esc(niceDay(x.status === 'posted' ? x.postedOn || x.when : x.when))}</p>` : ''}${x.caption ? `<p class="words">${esc(x.caption)}</p>` : ''}${x.link ? `<p class="line">${out(x.link, 'Watch the video')}</p>` : ''}${okLine(p, x)}${said(p, x)}`;
const results = x => (Object.keys(x.numbers).length ? `<div class="stats">${Object.keys(NUMBERS).filter(k => k in x.numbers).map(k => bigStat(num(x.numbers[k]), NUMBERS[k])).join('')}</div><p class="note">Instagram numbers entered by TipoffTalk${x.numbersOn ? ' on ' + esc(niceDay(x.numbersOn)) : ''}.</p>` : '<p class="note">Numbers are coming.</p>') + (x.url ? `<p class="line">${out(x.url, 'See the post')}</p>` : '');
const shortDay = d => dayName(d, { month: 'short', day: 'numeric' }).replace(' ', '\u00a0'), dates = p => (p.start || p.end ? [p.start && shortDay(p.start), p.end && shortDay(p.end)].filter(Boolean).join(' to ') : '');
const hero = (p, line) => `<section class="slide who-hero" style="${teamStyle(p.team)}">${p.team ? img(logo(p.team), 'crest') : ''}<i class="rise"></i><div class="copy"><p class="kicker">TipoffTalk x</p>${headline(esc(p.name), { lines: 2, max: 230, tag: 'h1' })}<p class="line">${line}</p></div></section>`;

function linkStats(p) {
  if (!p.spot.url) return '';
  const place = `the ${esc(teamNick(p.team))} page`;
  return `<section class="block"><h2 class="mid">Your spot</h2><p class="say">${p.live ? `You're on ${place} right now: "${esc([p.spot.text, p.spot.offer, p.spot.promo && 'Code ' + p.spot.promo].filter(Boolean).join(' '))}"` : `You're not on ${place} right now.`}</p><div class="mega"><b>${num(total(p.taps, 30))}</b><small>taps on your link<br>last 30 days</small></div><div class="stats">${bigStat(num(total(p.seen, 30)), 'Times seen, last 30 days')}${bigStat(num(total(p.taps)), 'Taps, all time')}${bigStat(num(total(p.seen)), 'Times seen, all time')}</div><p class="note">Counted on TipoffTalk's site. "Seen" means it was on someone's screen. Each phone counts once a day, and TipoffTalk's own visits and known bots are left out. Taps show up in your own analytics as source "tipofftalk".</p></section>`;
}
/* What the whole deal did, in one place a partner can hand to their boss. Only counted or entered numbers, never a guess at sales. */
const inDeal = (p, d) => (!p.start || d >= p.start) && (!p.end || d <= p.end);
function dealSums(p) {
  const posted = p.posts.filter(x => x.status === 'posted'), sum = o => Object.entries(o).reduce((n, [d, v]) => (inDeal(p, d) ? n + Number(v) : n), 0), weeks = {};
  for (const k of ['seen', 'taps']) for (const [d, v] of Object.entries(p[k])) if (inDeal(p, d)) { const m = new Date(d + 'T12:00:00Z'); m.setUTCDate(m.getUTCDate() - (m.getUTCDay() + 6) % 7); const w = m.toISOString().slice(0, 10); (weeks[w] ||= { seen: 0, taps: 0 })[k] += Number(v); }
  const views = posted.filter(x => 'views' in x.numbers), best = [...views].sort((a, b) => b.numbers.views - a.numbers.views)[0];
  return { posted, seen: sum(p.seen), taps: sum(p.taps), views: views.reduce((n, x) => n + x.numbers.views, 0), missing: posted.length - views.length, best, weeks: Object.entries(weeks).sort((a, b) => b[0].localeCompare(a[0])) };
}
function dealReport(p) {
  const s = dealSums(p); if (!s.posted.length && !s.seen && !s.taps) return '';
  return `<section class="block" id="report"><h2 class="mid">The deal so far</h2>${dates(p) ? `<p class="when-post">${esc(p.name)}. ${esc(dates(p))}</p>` : ''}
${s.views ? `<div class="mega"><b>${num(s.views)}</b><small>Instagram views<br>on ${s.posted.length - s.missing} ${s.posted.length - s.missing === 1 ? 'post' : 'posts'}</small></div>` : ''}
<div class="stats">${bigStat(p.promised ? `${s.posted.length} of ${p.promised}` : num(s.posted.length), 'Posts up')}${p.spot.url ? bigStat(num(s.seen), 'Saw your spot') + bigStat(num(s.taps), 'Tapped your link') + (s.seen >= 100 ? bigStat((100 * s.taps / s.seen).toFixed(1) + '%', 'Tap rate') : '') : ''}</div>
${s.best && s.posted.length > 1 ? `<p class="say">Best post: ${esc(s.best.title)}, ${num(s.best.numbers.views)} views.</p>` : ''}
${s.weeks.length ? `<table class="weeks"><thead><tr><th>Week of</th><th>Seen</th><th>Taps</th></tr></thead><tbody>${s.weeks.map(([w, v]) => `<tr><td>${esc(shortDay(w))}</td><td>${num(v.seen)}</td><td>${num(v.taps)}</td></tr>`).join('')}</tbody></table>` : ''}
<p class="note">Instagram numbers are entered by TipoffTalk from Instagram's insights.${s.missing ? ` ${s.missing} ${s.missing === 1 ? "post doesn't" : "posts don't"} have views yet.` : ''} Spot numbers are counted on the site, once a day per phone.${s.seen && s.seen < 100 ? ' Tap rate shows up after 100 views.' : ''}</p>
<div class="asks no-print"><button class="big-btn" data-print>Save report as PDF</button><button data-csv="${p.id}">Download spreadsheet</button></div></section>`;
}
function saveSheet(p) {
  const s = dealSums(p), cell = v => { const t = String(v ?? ''); return `"${(/^[=+@-]/.test(t) ? "'" + t : t).replaceAll('"', '""')}"`; };
  const rows = [['Post', 'Went up', ...Object.values(NUMBERS), 'Link'], ...s.posted.map(x => [x.title, x.postedOn, ...Object.keys(NUMBERS).map(k => x.numbers[k]), x.url]), [], ['Week of', 'Times seen', 'Taps'], ...s.weeks.map(([w, v]) => [w, v.seen, v.taps])];
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' })); a.download = `tipofftalk-${p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-results.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function partnerPage(p) {
  const by = s => p.posts.filter(x => x.status === s), ask = by('waiting');
  return `<div style="${teamStyle(p.team)}">${hero(p, `<span>${esc([p.deal, dates(p)].filter(Boolean).join('. ')) || 'Partner'}</span>`)}
<section class="block"><h2 class="mid">${ask.length ? 'Needs your OK' : 'Nothing to approve'}</h2>${ask.length ? '' : "<p class=\"say\">You're all caught up. New drafts show up here before they go live.</p>"}${ask.map(x => `<article class="draft">${body(p, x)}${ASK === x.id ? `<form class="pf" data-form="changes" data-id="${x.id}" data-version="${x.version}"><label>What should change?<textarea name="note" required maxlength="1000"></textarea></label><div class="asks"><button class="big-btn">Send it</button><button type="button" data-ask="">Never mind</button></div></form>` : `<div class="asks"><button class="big-btn" data-ok="${x.id}" data-version="${x.version}">Looks good</button><button data-ask="${x.id}">Ask for a change</button></div>`}</article>`).join('')}</section>
${dealReport(p)}
${by('changes').length ? `<section class="block"><h2 class="mid">Being changed</h2>${by('changes').map(x => `<article class="draft">${body(p, x)}</article>`).join('')}</section>` : ''}
${by('approved').length ? `<section class="block"><h2 class="mid">Coming up</h2>${by('approved').map(x => `<article class="draft">${body(p, x)}</article>`).join('')}</section>` : ''}
${linkStats(p)}
${by('posted').length ? `<section class="block"><h2 class="mid">Posted</h2>${by('posted').map(x => `<article class="draft">${body(p, x)}${results(x)}</article>`).join('')}</section>` : ''}
${p.deal || p.terms || p.pay ? `<section class="block"><h2 class="mid">The deal</h2><p class="say">${esc(p.deal)}</p>${dates(p) ? `<p class="when-post">${esc(dates(p))}</p>` : ''}${p.terms ? `<p class="words">${esc(p.terms)}</p>` : ''}${p.paid ? '<p class="say">Paid. Thank you.</p>' : p.pay ? `<p class="line"><a class="big-btn" href="${esc(safeUrl(p.pay))}" target="_blank" rel="noopener noreferrer">Pay now</a></p>` : ''}</section>` : ''}</div>
<section class="block"><p class="note">Questions? Message ${out('https://www.instagram.com/tipofftalk/', '@tipofftalk')} on Instagram.</p></section>`;
}

/* TipoffTalk's side */
const peekBar = words => `<p class="peek"><span>${words}</span><button data-peek="">Back to your side</button></p>`;
const peeking = () => ME.partners?.find(p => p.id === PEEK);
const left = p => { if (!p.end) return ''; const n = Math.round((Date.parse(p.end) - Date.parse(localDate())) / 864e5); return n < 0 ? 'Deal over' : n === 0 ? 'Ends today' : n <= 30 ? `Ends in ${n} ${n === 1 ? 'day' : 'days'}` : ''; };
const nudge = (p, x) => `Hey! Your draft "${x.title}"${x.when ? ` for ${shortDay(x.when)}` : ''} is ready to look at. Open the TipoffTalk link I sent you to approve it or ask for a change.`;
const todo = x => { const n = s => x.posts.filter(y => y.status === s).length; return [n('changes') && `${n('changes')} to change`, n('approved') && `${n('approved')} ready to post`, n('waiting') && `${n('waiting')} waiting on them`, x.posts.some(y => y.status === 'posted' && !Object.keys(y.numbers).length) && 'Numbers missing', x.pay && !x.paid && 'Not paid', !x.lastLogin && (x.hasCode ? "Hasn't logged in yet" : 'Needs a login'), left(x)].filter(Boolean).join(', ') || 'Nothing to do'; };
const ownerHome = all => `<section class="block first">${headline('Partners', { lines: 1, max: 240, tag: 'h1' })}<div class="asks"><a class="big-btn" href="/#desk">Today's posts</a><button class="big-btn" data-open="new">Add a partner</button>${ME.asks.length ? `<button data-to="inbox">${ME.asks.length} ${ME.asks.length === 1 ? 'message' : 'messages'}</button>` : ''}</div>${all.length ? `<div class="list">${all.map(x => `<button data-open="${x.id}" style="${teamStyle(x.team)}">${x.team ? img(logo(x.team), 'mark') : ''}<b>${esc(x.name)}</b><small>${todo(x)}</small></button>`).join('')}</div>` : '<p class="say">Nobody here yet.</p>'}</section>`;
function ownerPage(all) {
  const p = all.find(x => x.id === OPEN);
  if (OPEN === 'new') return `<section class="block first">${headline('New partner', { lines: 1, max: 220, tag: 'h1' })}${details({ spot: {} })}<p class="line"><button data-open="">Back</button></p></section>`;
  if (!p) return ownerHome(all) + inbox(ME.asks) + reachForm(ME.audience);
  const link = CODE?.id === p.id && `${location.origin}/partners/#${CODE.code}`;
  return `<div style="${teamStyle(p.team)}">${hero(p, `<button data-open="">All partners</button><span>${p.live ? `On the ${esc(teamNick(p.team))} page now` : 'Not on a team page'}</span>`)}
<section class="block"><h2 class="mid">Posts</h2>${EDIT ? postForm(p, p.posts.find(x => x.id === EDIT)) : '<button class="big-btn" data-edit="new">New draft</button>'}
${p.posts.filter(x => x.id !== EDIT).map(x => `<article class="draft"><p class="when-post">${STATUS[x.status]}</p>${body(p, x)}${['approved', 'posted'].includes(x.status) ? `${x.status === 'posted' ? results(x) : ''}<details><summary>${x.status === 'posted' ? 'Update the numbers' : "It's up on Instagram"}</summary><form class="pf" data-form="live" data-id="${x.id}"><label>Went up on<input name="postedOn" type="date" value="${esc(x.postedOn || localDate())}"></label><label>Link to the post<input name="url" type="url" placeholder="https://www.instagram.com/p/..." value="${esc(x.url)}"></label><div class="six">${Object.entries(NUMBERS).map(([k, l]) => `<label>${l}<input name="${k}" inputmode="numeric" value="${esc(x.numbers[k] ?? '')}"></label>`).join('')}</div><p class="note">Copy these from Instagram's insights. Leave blank what you don't have.</p><button class="big-btn">Save</button></form></details>` : ''}<div class="asks">${x.status === 'waiting' ? `<button data-copy="${esc(nudge(p, x))}">Copy a message for them</button>` : ''}${x.status === 'posted' ? '' : `<button data-edit="${x.id}">Edit</button>`}<button class="danger" data-drop="${x.id}">Delete</button></div></article>`).join('')}</section>
${dealReport(p).replace('Saw your spot', 'Saw their spot').replace('Tapped your link', 'Tapped their link')}
${linkStats(p).replace('Your spot', 'Their spot').replace("You're on", "They're on").replace("You're not on", "They're not on").replace('taps on your link', 'taps on their link').replace('your own analytics', 'their own analytics')}
<section class="block"><h2 class="mid">Their login</h2><p class="line"><button data-peek="${p.id}">See their page</button></p>${link ? `<p class="say">Send them this link. It logs them straight in.</p><p class="code">${esc(link)}</p><div class="asks"><button class="big-btn" data-copy="${esc(link)}">Copy the link</button></div><p class="note">Copy it now. For safety, it won't be shown again. Anyone with this link can see their page, so only send it to them.</p>` : `<p class="say">${p.hasCode ? 'They have a login. Making a new one turns the old one off.' : "They can't log in yet."}</p><button class="big-btn" data-code="${p.id}">${p.hasCode ? 'Make a new login' : 'Make their login'}</button>`}</section>
<section class="block"><h2 class="mid">Details</h2>${details(p)}<div class="asks">${p.end && p.end < localDate() ? '' : `<button data-end="${p.id}">End this deal</button>`}<button class="danger" data-remove="${p.id}">Delete this partner</button></div></section></div>`;
}
const field = (label, name, value = '', more = '') => `<label>${label}<input name="${name}" value="${esc(value)}" ${more}></label>`;
const details = p => `<form class="pf" data-form="partner" data-id="${p.id || ''}">${field('Name', 'name', p.name, 'required maxlength="60"')}
<label>Team<select name="team"><option value="">No team</option>${teams.map(t => `<option value="${t[0]}" ${t[0] === p.team ? 'selected' : ''}>${esc(t[1])}</option>`).join('')}</select></label>
${field('The deal', 'deal', p.deal, 'maxlength="80" placeholder="Full season"')}<div class="two">${field('Starts', 'start', p.start, 'type="date"')}${field('Ends', 'end', p.end, 'type="date"')}</div>
<label>Anything they should know<textarea name="terms" maxlength="600">${esc(p.terms || '')}</textarea></label>
${field('Posts promised', 'promised', p.promised ?? '', 'inputmode="numeric"')}${field('Payment link', 'pay', p.pay, 'inputmode="url" placeholder="https:// from Stripe, PayPal or Square"')}<label class="tick"><input type="checkbox" name="paid" ${p.paid ? 'checked' : ''}>Paid</label>
${field('Line on the team page', 'spotText', p.spot.text, 'maxlength="120"')}${field('Offer, if they have one', 'spotOffer', p.spot.offer, 'maxlength="80" placeholder="15% off your first order"')}${field('Offer code', 'spotPromo', p.spot.promo, 'maxlength="24" autocapitalize="characters" spellcheck="false"')}${field('Words on the button', 'spotButton', p.spot.button, 'maxlength="28" placeholder="Get Raptors tickets"')}${field('Where the button goes', 'spotUrl', p.spot.url, 'inputmode="url" placeholder="https://"')}
<label class="tick"><input type="checkbox" name="spotOn" ${p.spot.on ? 'checked' : ''}>Show them on the team page</label><p class="note">It always says "Paid partnership". It only shows between the start and end dates.</p><button class="big-btn">Save</button></form>`;
const postForm = (p, x = {}) => `<form class="pf" data-form="post" data-id="${x.id || ''}">${field('Title', 'title', x.title, 'required maxlength="100"')}<label>Picture<input type="file" name="file" accept="image/jpeg,image/png,image/webp"></label><label>Caption<textarea name="caption" maxlength="2200">${esc(x.caption || '')}</textarea></label>${field('Going up on', 'when', x.when, 'type="date"')}${field('Video link, if it is a reel', 'link', x.link, 'type="url" placeholder="https://"')}${x.id && x.status !== 'posted' ? '<p class="note">If you change anything, they have to approve it again.</p>' : ''}<div class="asks"><button class="big-btn">${x.id ? 'Save' : 'Send for approval'}</button><button type="button" data-edit="">Cancel</button></div></form>`;

function draw() {
  $('#out').hidden = ME.role === 'out'; $('#in').hidden = ME.role !== 'out' || !ME.ready;
  $('#main').innerHTML = ME.role === 'out' ? sellPage() : ME.role === 'admin' && PEEK === 'public' ? sellPage() + peekBar('This is the public page')
    : ME.role === 'admin' && peeking() ? partnerPage(peeking()) + peekBar(`This is what ${esc(peeking().name)} sees`)
    : ME.role === 'admin' ? ownerPage(ME.partners) : partnerPage(ME.partner);
  $('[data-logo]').src = brandLogo(); fitHeadlines(); DIRTY = false;
}
/* Half-typed details never vanish without a warning. */
let DIRTY = false; const leaving = () => !DIRTY || confirm("You haven't saved your changes. Leave anyway?");
document.addEventListener('input', e => { if (e.target.closest('[data-form="partner"], [data-form="post"], [data-form="audience"], [data-form="ask"]')) DIRTY = true; });
document.addEventListener('input', e => { e.target.dataset.typed = 1; });
addEventListener('beforeunload', e => { if (DIRTY) e.preventDefault(); });
const go = id => { OPEN = id; EDIT = null; PEEK = ''; draw(); scrollTo(0, 0); };
/* Shrinks a picture before sending, so phone photos go through. */
async function shrink(file) {
  const pic = await createImageBitmap(file), k = Math.min(1, 1080 / pic.width, 1920 / pic.height), c = document.createElement('canvas'); c.width = Math.round(pic.width * k); c.height = Math.round(pic.height * k);
  c.getContext('2d').drawImage(pic, 0, 0, c.width, c.height);
  for (const q of [.88, .75, .6]) { const d = c.toDataURL('image/jpeg', q); if (d.length < 1_400_000) return d; }
  throw new Error('big');
}
document.addEventListener('submit', async e => {
  e.preventDefault(); const form = e.target, d = form.dataset, b = Object.fromEntries(new FormData(form)), btn = form.querySelector('.big-btn'); btn.disabled = true;
  try {
    if (d.form === 'login') { if (await send({ do: 'login', code: b.code })) { markOwner(); go(''); } }
    else if (d.form === 'ask') await sendAsk(form, b);
    else if (d.form === 'audience') { if (await send({ ...changed(form), do: 'saveAudience' })) { say('Saved.'); draw(); } }
    else if (d.form === 'partner') { const r = await send({ ...(d.id ? changed(form) : { ...b, paid: 'paid' in b, spotOn: 'spotOn' in b }), do: 'savePartner', id: d.id }); if (r) { say('Saved.'); if (!d.id) go(r.done.id); else draw(); } }
    else if (d.form === 'post') {
      let image = ''; try { if (b.file?.size) image = await shrink(b.file); } catch { say("That picture didn't open. Try a JPG or PNG.", true); return; }
      delete b.file; if (await send({ ...(d.id ? changed(form) : b), do: 'savePost', partner: OPEN, id: d.id, image })) { EDIT = null; say(d.id ? 'Saved.' : 'Sent. It shows up on their page now.'); draw(); }
    }
    else if (d.form === 'live') { if (await send({ ...changed(form), do: 'postLive', partner: OPEN, id: d.id })) { say('Saved.'); draw(); } }
    else if (d.form === 'changes') { if (await send({ do: 'answer', id: d.id, version: d.version, ok: false, note: b.note })) { ASK = ''; say('Sent. We\'ll fix it.'); draw(); } }
  } finally { btn.disabled = false; }
});
document.addEventListener('click', async e => {
  const b = e.target.closest('button'), d = b?.dataset; if (!b) return;
  if (['open', 'edit', 'code', 'drop', 'end', 'peek', 'dropask'].some(k => k in d) && !leaving()) return;
  if (b.id === 'out') { if (await send({ do: 'logout' })) { CODE = null; markOwner(); go(''); } }
  else if ('peek' in d) { const at = PEEK || d.peek; go(at === 'public' ? '' : at); PEEK = d.peek; draw(); }
  else if (PEEK && ('ask' in d || d.ok)) say('Only they can answer this.');
  else if ('open' in d) go(d.open);
  else if ('edit' in d) { EDIT = d.edit || null; draw(); $('[data-form="post"]')?.scrollIntoView({ block: 'center' }); }
  else if ('ask' in d) { ASK = d.ask; draw(); $('[data-form="changes"] textarea')?.focus(); }
  else if (d.ok) { b.disabled = true; if (await send({ do: 'answer', id: d.ok, version: d.version, ok: true })) { say('Approved. Thank you.'); draw(); } else b.disabled = false; }
  else if (d.code) { if (ME.partners.find(p => p.id === d.code).hasCode && !confirm('This turns off their old login. Go ahead?')) return; const r = await send({ do: 'newCode', id: d.code }); if (r) { CODE = { id: d.code, code: r.done.code }; draw(); } }
  else if ('print' in d) print();
  else if (d.csv) saveSheet(ME.role === 'admin' ? ME.partners.find(p => p.id === d.csv) : ME.partner);
  else if (d.end) { if (confirm('End this deal today? Their posts and numbers stay, and they come off the team page.') && await send({ do: 'endDeal', id: d.end })) { say('Deal ended.'); draw(); } }
  else if (d.copy) { try { await navigator.clipboard.writeText(d.copy); say('Copied.'); } catch { say('Hold down on the link to copy it.', true); } }
  else if (d.drop) { if (confirm('Delete this post from the portal?') && await send({ do: 'deletePost', partner: OPEN, id: d.drop })) { say('Deleted.'); draw(); } }
  else if (d.dropask) { if (confirm('Delete this message for good?') && await send({ do: 'deleteAsk', id: d.dropask })) { say('Deleted.'); draw(); } }
  else if (d.remove) { const name = prompt('This wipes their posts and numbers for good. Type their name to delete them.'); if (name !== null && await send({ do: 'deletePartner', id: d.remove, name })) { say('Deleted.'); go(''); } }
});
/* A private link looks like /partners/#TT-XXXX. The code after # never reaches a server log, and it's wiped from the address right away. */
(async () => {
  const code = location.hash.slice(1); if (code) history.replaceState(null, '', '/partners/');
  if (/^TT-/i.test(code) && await send({ do: 'login', code })) { markOwner(); PEEK = ME.preview || ''; draw(); return; }
  if (!known()) { ME = { ready: null, role: 'out' }; draw(); }
  await refresh();
})();
