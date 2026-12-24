/* The partner portal page. It only shows what the server sends for whoever is logged in. */
let ME = null, OPEN = '', CODE = null, EDIT = null, ASK = '';
const say = (text, bad) => { const t = $('#toast'); t.textContent = text; t.className = 'on' + (bad ? ' bad' : ''); clearTimeout(say.t); say.t = setTimeout(() => { t.className = ''; }, 4500); };
async function send(body) {
  let d = {}, r;
  try { r = await fetch('/api/portal', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); d = await r.json(); } catch { d = { error: "That didn't go through. Check your internet and try again." }; }
  if (!r?.ok || d.error) { say(d.error || 'Something went wrong. Try again.', true); if (r?.status === 409 || (r?.status === 401 && body.do !== 'login')) await refresh(); return null; }
  ME = d; return d;
}
async function refresh() { try { ME = await (await fetch('/api/portal')).json(); if (ME.error) throw 0; draw(); } catch { $('#main').innerHTML = '<section class="block first"><p class="say">The portal isn\'t answering. Try again in a minute.</p></section>'; } }
const niceDay = d => dayName(d, { weekday: 'short', month: 'short', day: 'numeric' }), num = n => Number(n).toLocaleString('en-US');
const total = (o, days) => { const from = days ? localDate(new Date(Date.now() - (days - 1) * 864e5)) : ''; return Object.entries(o).reduce((n, [d, v]) => (d >= from ? n + Number(v) : n), 0); };
const NUMBERS = { views: 'Views', likes: 'Likes', comments: 'Comments', shares: 'Shares', saves: 'Saves', taps: 'Link taps' };
const STATUS = { waiting: 'Waiting for an OK', changes: 'Changes asked for', approved: 'Approved', posted: 'Posted' };
const picture = (p, x) => (x.image ? `<img class="pic" src="/api/portal?image=${x.id}&partner=${p.id}&v=${x.version}" alt="${esc(x.title)}">` : '');
const out = (url, words) => `<a href="${esc(safeUrl(url))}" target="_blank" rel="noopener noreferrer">${esc(words)}</a>`;
const said = (p, x) => (x.notes.some(n => n.text) ? `<ul class="said">${x.notes.filter(n => n.text).map(n => `<li><b>${esc(p.name)}, ${esc(shortDate(n.at))}:</b> ${esc(n.text)}</li>`).join('')}</ul>` : '');
const body = (p, x) => `${picture(p, x)}<h3>${esc(x.title)}</h3>${x.when ? `<p class="when-post">${x.status === 'posted' ? 'Posted' : 'Planned for'} ${esc(niceDay(x.when))}</p>` : ''}${x.caption ? `<p class="words">${esc(x.caption)}</p>` : ''}${x.link ? `<p class="line">${out(x.link, 'Watch the video')}</p>` : ''}${said(p, x)}`;
const results = x => (Object.keys(x.numbers).length ? `<div class="stats">${Object.keys(NUMBERS).filter(k => k in x.numbers).map(k => bigStat(num(x.numbers[k]), NUMBERS[k])).join('')}</div><p class="note">Instagram numbers from ${esc(niceDay(x.numbersOn))}.</p>` : '<p class="note">Numbers are coming.</p>') + (x.url ? `<p class="line">${out(x.url, 'See the post')}</p>` : '');
const dates = p => (p.start || p.end ? [p.start && niceDay(p.start), p.end && niceDay(p.end)].filter(Boolean).join(' to ') : '');
const hero = (p, line) => `<section class="slide who-hero" style="${teamStyle(p.team)}">${p.team ? img(logo(p.team), 'ghost') : ''}<i class="rise"></i><div class="copy"><p class="kicker">TipoffTalk x</p>${headline(esc(p.name), { lines: 2, max: 230, tag: 'h1' })}<p class="line">${line}</p></div></section>`;

function linkStats(p) {
  if (!p.spot.url) return '';
  const place = `the ${esc(teamNick(p.team))} page`;
  return `<section class="block"><h2 class="mid">Your spot</h2><p class="say">${p.live ? `You're on ${place} right now: "${esc(p.spot.text)}"` : `You're not on ${place} right now.`}</p><div class="mega"><b>${num(total(p.taps, 30))}</b><small>taps on your link<br>last 30 days</small></div><div class="stats">${bigStat(num(total(p.seen, 30)), 'Times seen, last 30 days')}${bigStat(num(total(p.taps)), 'Taps, all time')}${bigStat(num(total(p.seen)), 'Times seen, all time')}</div><p class="note">Counted on TipoffTalk's site. "Seen" means it was on someone's screen, once per visit. Known bots are left out. Taps show up in your own analytics as source "tipofftalk".</p></section>`;
}
function partnerPage(p) {
  const by = s => p.posts.filter(x => x.status === s), ask = by('waiting');
  return `<div style="${teamStyle(p.team)}">${hero(p, `<span>${esc([p.deal, dates(p)].filter(Boolean).join('. ')) || 'Partner'}</span>`)}
<section class="block"><h2 class="mid">${ask.length ? 'Needs your OK' : 'Nothing to approve'}</h2>${ask.length ? '' : "<p class=\"say\">You're all caught up. New drafts show up here before they go live.</p>"}${ask.map(x => `<article class="draft">${body(p, x)}${ASK === x.id ? `<form class="pf" data-form="changes" data-id="${x.id}" data-version="${x.version}"><label>What should change?<textarea name="note" required maxlength="1000"></textarea></label><div class="asks"><button class="big-btn">Send it</button><button type="button" data-ask="">Never mind</button></div></form>` : `<div class="asks"><button class="big-btn" data-ok="${x.id}" data-version="${x.version}">Looks good</button><button data-ask="${x.id}">Ask for a change</button></div>`}</article>`).join('')}</section>
${by('changes').length ? `<section class="block"><h2 class="mid">Being changed</h2>${by('changes').map(x => `<article class="draft">${body(p, x)}</article>`).join('')}</section>` : ''}
${by('approved').length ? `<section class="block"><h2 class="mid">Coming up</h2>${by('approved').map(x => `<article class="draft">${body(p, x)}</article>`).join('')}</section>` : ''}
${linkStats(p)}
${by('posted').length ? `<section class="block"><h2 class="mid">Posted</h2>${by('posted').map(x => `<article class="draft">${picture(p, x)}<h3>${esc(x.title)}</h3>${results(x)}</article>`).join('')}</section>` : ''}
${p.deal || p.terms || p.pay ? `<section class="block"><h2 class="mid">The deal</h2><p class="say">${esc(p.deal)}</p>${dates(p) ? `<p class="when-post">${esc(dates(p))}</p>` : ''}${p.terms ? `<p class="words">${esc(p.terms)}</p>` : ''}${p.paid ? '<p class="say">Paid. Thank you.</p>' : p.pay ? `<p class="line">${out(p.pay, 'Pay now')}</p>` : ''}</section>` : ''}</div>
<section class="block"><p class="note">Questions? Message ${out('https://www.instagram.com/tipofftalk/', '@tipofftalk')} on Instagram.</p></section>`;
}

/* TipoffTalk's side */
function ownerPage(all) {
  const p = all.find(x => x.id === OPEN), todo = x => { const n = s => x.posts.filter(y => y.status === s).length; return [n('changes') && `${n('changes')} to change`, n('approved') && `${n('approved')} ready to post`, n('waiting') && `${n('waiting')} waiting on them`].filter(Boolean).join(', ') || 'Nothing to do'; };
  if (OPEN === 'new') return `<section class="block first">${headline('New partner', { lines: 1, max: 220, tag: 'h1' })}${details({ spot: {} })}<p class="line"><button data-open="">Back</button></p></section>`;
  if (!p) return `<section class="block first">${headline('Partners', { lines: 1, max: 240, tag: 'h1' })}<button class="big-btn" data-open="new">Add a partner</button>${all.length ? `<div class="list">${all.map(x => `<button data-open="${x.id}" style="${teamStyle(x.team)}">${x.team ? img(logo(x.team), 'mark') : ''}<b>${esc(x.name)}</b><small>${todo(x)}</small></button>`).join('')}</div>` : '<p class="say">Nobody here yet.</p>'}</section>`;
  const link = CODE?.id === p.id && `${location.origin}/partners/#${CODE.code}`;
  return `<div style="${teamStyle(p.team)}">${hero(p, `<button data-open="">All partners</button><span>${p.live ? `On the ${esc(teamNick(p.team))} page now` : 'Not on a team page'}</span>`)}
<section class="block"><h2 class="mid">Posts</h2>${EDIT ? postForm(p, p.posts.find(x => x.id === EDIT)) : '<button class="big-btn" data-edit="new">New draft</button>'}
${p.posts.filter(x => x.id !== EDIT).map(x => `<article class="draft"><p class="when-post">${STATUS[x.status]}</p>${body(p, x)}${['approved', 'posted'].includes(x.status) ? `${x.status === 'posted' ? results(x) : ''}<details><summary>${x.status === 'posted' ? 'Update the numbers' : "It's up on Instagram"}</summary><form class="pf" data-form="live" data-id="${x.id}"><label>Link to the post<input name="url" type="url" placeholder="https://www.instagram.com/p/..." value="${esc(x.url)}"></label><div class="six">${Object.entries(NUMBERS).map(([k, l]) => `<label>${l}<input name="${k}" inputmode="numeric" value="${esc(x.numbers[k] ?? '')}"></label>`).join('')}</div><p class="note">Copy these from Instagram's insights. Leave blank what you don't have.</p><button class="big-btn">Save</button></form></details>` : ''}<div class="asks"><button data-edit="${x.id}">Edit</button><button class="danger" data-drop="${x.id}">Delete</button></div></article>`).join('')}</section>
${linkStats(p).replace('Your spot', 'Their spot').replace("You're on", "They're on").replace("You're not on", "They're not on").replace('taps on your link', 'taps on their link').replace('your own analytics', 'their own analytics')}
<section class="block"><h2 class="mid">Their login</h2>${link ? `<p class="say">Send them this link. It logs them straight in.</p><p class="code">${esc(link)}</p><div class="asks"><button class="big-btn" data-copy="${esc(link)}">Copy the link</button></div><p class="note">Copy it now. For safety, it won't be shown again. Anyone with this link can see their page, so only send it to them.</p>` : `<p class="say">${p.hasCode ? 'They have a login. Making a new one turns the old one off.' : "They can't log in yet."}</p><button class="big-btn" data-code="${p.id}">${p.hasCode ? 'Make a new login' : 'Make their login'}</button>`}</section>
<section class="block"><h2 class="mid">Details</h2>${details(p)}<div class="asks"><button class="danger" data-remove="${p.id}">Delete this partner</button></div></section></div>`;
}
const field = (label, name, value = '', more = '') => `<label>${label}<input name="${name}" value="${esc(value)}" ${more}></label>`;
const details = p => `<form class="pf" data-form="partner" data-id="${p.id || ''}">${field('Name', 'name', p.name, 'required maxlength="60"')}
<label>Team<select name="team"><option value="">No team</option>${teams.map(t => `<option value="${t[0]}" ${t[0] === p.team ? 'selected' : ''}>${esc(t[1])}</option>`).join('')}</select></label>
${field('The deal', 'deal', p.deal, 'maxlength="80" placeholder="Full season"')}<div class="two">${field('Starts', 'start', p.start, 'type="date"')}${field('Ends', 'end', p.end, 'type="date"')}</div>
<label>Anything they should know<textarea name="terms" maxlength="600">${esc(p.terms || '')}</textarea></label>
${field('Payment link', 'pay', p.pay, 'type="url" placeholder="https:// from Stripe, PayPal or Square"')}<label class="tick"><input type="checkbox" name="paid" ${p.paid ? 'checked' : ''}>Paid</label>
${field('Line on the team page', 'spotText', p.spot.text, 'maxlength="120"')}${field('Where the link goes', 'spotUrl', p.spot.url, 'type="url" placeholder="https://"')}
<label class="tick"><input type="checkbox" name="spotOn" ${p.spot.on ? 'checked' : ''}>Show them on the team page</label><p class="note">It always says "Paid partnership". It only shows between the start and end dates.</p><button class="big-btn">Save</button></form>`;
const postForm = (p, x = {}) => `<form class="pf" data-form="post" data-id="${x.id || ''}">${field('Title', 'title', x.title, 'required maxlength="100"')}<label>Picture<input type="file" name="file" accept="image/jpeg,image/png,image/webp"></label><label>Caption<textarea name="caption" maxlength="2200">${esc(x.caption || '')}</textarea></label>${field('Going up on', 'when', x.when, 'type="date"')}${field('Video link, if it is a reel', 'link', x.link, 'type="url" placeholder="https://"')}${x.id && x.status !== 'posted' ? '<p class="note">If you change anything, they have to approve it again.</p>' : ''}<div class="asks"><button class="big-btn">${x.id ? 'Save' : 'Send for approval'}</button><button type="button" data-edit="">Cancel</button></div></form>`;

function draw() {
  $('#out').hidden = ME.role === 'out';
  $('#main').innerHTML = !ME.ready ? `<section class="block first">${headline('Partners', { lines: 1, max: 240, tag: 'h1' })}<p class="say">The partner portal isn't open yet.</p></section>`
    : ME.role === 'admin' ? ownerPage(ME.partners) : ME.role === 'partner' ? partnerPage(ME.partner)
      : `<section class="block first login">${headline('Partners', { lines: 1, max: 240, tag: 'h1' })}<p class="say">Check your drafts, see how your posts did, and find your deal.</p><form class="pf" data-form="login"><label>Your code<input name="code" type="password" required autocomplete="current-password" autocapitalize="off" spellcheck="false"></label><div><button class="big-btn">Log in</button></div></form><p class="note">Lost your code, or want to work with us? Message ${out('https://www.instagram.com/tipofftalk/', '@tipofftalk')} on Instagram.</p></section>`;
  $('[data-logo]').src = brandLogo(); fitHeadlines();
}
const go = id => { OPEN = id; EDIT = null; draw(); scrollTo(0, 0); };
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
    if (d.form === 'login') { if (await send({ do: 'login', code: b.code })) go(''); }
    else if (d.form === 'partner') { const r = await send({ ...b, do: 'savePartner', id: d.id, paid: 'paid' in b, spotOn: 'spotOn' in b }); if (r) { say('Saved.'); if (!d.id) go(r.done.id); else draw(); } }
    else if (d.form === 'post') {
      let image = ''; try { if (b.file?.size) image = await shrink(b.file); } catch { say("That picture didn't open. Try a JPG or PNG.", true); return; }
      delete b.file; if (await send({ ...b, do: 'savePost', partner: OPEN, id: d.id, image })) { EDIT = null; say(d.id ? 'Saved.' : 'Sent. It shows up on their page now.'); draw(); }
    }
    else if (d.form === 'live') { if (await send({ ...b, do: 'postLive', partner: OPEN, id: d.id })) { say('Saved.'); draw(); } }
    else if (d.form === 'changes') { if (await send({ do: 'answer', id: d.id, version: d.version, ok: false, note: b.note })) { ASK = ''; say('Sent. We\'ll fix it.'); draw(); } }
  } finally { btn.disabled = false; }
});
document.addEventListener('click', async e => {
  const b = e.target.closest('button'), d = b?.dataset; if (!b) return;
  if (b.id === 'out') { if (await send({ do: 'logout' })) { CODE = null; go(''); } }
  else if ('open' in d) go(d.open);
  else if ('edit' in d) { EDIT = d.edit || null; draw(); $('[data-form="post"]')?.scrollIntoView({ block: 'center' }); }
  else if ('ask' in d) { ASK = d.ask; draw(); $('[data-form="changes"] textarea')?.focus(); }
  else if (d.ok) { b.disabled = true; if (await send({ do: 'answer', id: d.ok, version: d.version, ok: true })) { say('Approved. Thank you.'); draw(); } else b.disabled = false; }
  else if (d.code) { if (ME.partners.find(p => p.id === d.code).hasCode && !confirm('This turns off their old login. Go ahead?')) return; const r = await send({ do: 'newCode', id: d.code }); if (r) { CODE = { id: d.code, code: r.done.code }; draw(); } }
  else if (d.copy) { try { await navigator.clipboard.writeText(d.copy); say('Copied.'); } catch { say('Hold down on the link to copy it.', true); } }
  else if (d.drop) { if (confirm('Delete this post from the portal?') && await send({ do: 'deletePost', partner: OPEN, id: d.drop })) { say('Deleted.'); draw(); } }
  else if (d.remove) { if (confirm('Delete this partner, their posts and their numbers? This can\'t be undone.') && await send({ do: 'deletePartner', id: d.remove })) { say('Deleted.'); go(''); } }
});
/* A private link looks like /partners/#TT-XXXX. The code after # never reaches a server log, and it's wiped from the address right away. */
(async () => {
  const code = location.hash.slice(1); if (code) history.replaceState(null, '', '/partners/');
  if (/^TT-/i.test(code) && await send({ do: 'login', code })) draw(); else await refresh();
})();
