/* The public side of /partners: what a brand can get, and a way to write in. No partner names, prices or results in here.
   Audience numbers only show if TipoffTalk typed them into the portal, each with the day it was typed. */
let SHOW = 'TOR', SENT = '';
const IG = 'https://www.instagram.com/tipofftalk/';
const REACH = { followers: 'Instagram followers', reach: 'Accounts reached in 30 days', views: 'Instagram views in 30 days', story: 'Views on a typical Story' };
const WANT = { team: 'Team page spot', graphic: 'Sponsored graphic', story: 'Story slide', more: 'More than one' };
const enteredOn = d => dayName(d, { month: 'short', day: 'numeric', year: 'numeric' });
const messageUs = `<a class="big-btn" href="${IG}" target="_blank" rel="noopener noreferrer">Message @tipofftalk</a>`;

/* The examples always say Example, and always say "Your brand". */
const exTag = '<b class="ex-tag">Example</b>';
const paid = '<small>Paid partnership</small>';
function examples() {
  const nick = teamNick(SHOW), mark = img(logo(SHOW), 'ex-logo');
  return `<section class="block" id="see"><h2 class="mid">A spot on a team page</h2><p class="say">One brand per team. Your name, your line, an offer code if you have one, and a button to your site.</p>
<label class="ex-pick">See it on<select id="ex-team">${teams.map(t => `<option value="${t[0]}" ${t[0] === SHOW ? 'selected' : ''}>${esc(t[1])}</option>`).join('')}</select></label></section>
<figure class="ex">${exTag}<div class="ex-page">${mark}${headline(esc(nick), { lines: 1, max: 200, tag: 'p', cls: 'shadow' })}</div><div class="sponsor">${paid}${headline('Your brand', { lines: 2, max: 150, tag: 'p' })}<p class="say">Your line goes here.</p><p class="offer">Your offer <span>Code <b>YOURCODE</b></span></p><span class="spot-btn">Your button</span></div></figure>
<section class="block"><h2 class="mid">Your name on a graphic</h2><p class="say">A TipoffTalk graphic for the Instagram feed, with your brand in its own strip along the bottom.</p></section>
<figure class="ex ex-post">${exTag}${mark}<div class="ex-copy">${headline(`${esc(teamShort(SHOW))}<br>game day`, { lines: 2, max: 125, tag: 'p', cls: 'shadow' })}</div><div class="ex-strip">${paid}<b>Your brand</b></div></figure>
<section class="block"><h2 class="mid">A slide in our Story</h2><p class="say">The whole screen is yours, with a link to your site.</p></section>
<figure class="ex ex-story">${exTag}<div class="ex-copy">${paid}${headline('Your brand', { lines: 2, max: 230, tag: 'p' })}<p class="say">Your line goes here.</p><span class="spot-btn">Your link</span></div></figure>`;
}
/* Nothing here at all until there's a real number to show. */
const reachBlock = list => (list?.length ? `<section class="block"><h2 class="mid">Who you reach</h2><div class="reach">${list.map(a => `<div class="stat"><b>${num(a.n)}</b><small>${REACH[a.k]}<br>As of ${esc(enteredOn(a.on))}</small></div>`).join('')}</div><p class="note">From Instagram's own insights, typed in by TipoffTalk.</p></section>` : '');

function contactBlock() {
  const say = `<h2 class="mid">Work with us</h2><p class="say">Tell us about your brand and what you have in mind. Prices${ME.audience?.length ? '' : ' and audience numbers'}? Ask us.</p>`;
  if (ME.ready === null) return `<section class="block" id="contact">${say}<p class="note">Loading</p></section>`; // still asking the server whether messages can be saved
  if (!ME.ready) return `<section class="block" id="contact">${say}<p class="say">The message form here can't send ${ME.down ? 'right now' : 'yet'}. Message us on Instagram instead.</p><p>${messageUs}</p></section>`;
  if (SENT) return `<section class="block" id="contact"><h2 class="mid">Got it</h2><p class="say">TipoffTalk has your message, and ${esc(SENT)} to write back to.</p></section>`;
  return `<section class="block" id="contact">${say}<form class="pf" data-form="ask" novalidate>${field('Your name', 'name', '', 'required maxlength="60" autocomplete="name"')}${field('Your brand', 'brand', '', 'required maxlength="80" autocomplete="organization"')}${field('Email or Instagram', 'contact', '', 'required maxlength="120" autocapitalize="off" spellcheck="false" autocomplete="email"')}
<label>What are you after?<select name="want"><option value="">Not sure yet</option>${Object.entries(WANT).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label><label>Which team?<select name="team"><option value="">Any team</option>${teams.map(t => `<option value="${t[0]}">${esc(t[1])}</option>`).join('')}</select></label>
<label>Your message<textarea name="note" required maxlength="1000"></textarea></label>
<p class="trap" aria-hidden="true"><label>Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label></p>
<p class="say ask-error" role="alert" hidden></p><div><button class="big-btn">Send it</button></div></form><p class="note">Only TipoffTalk can read this. You can also message ${out(IG, '@tipofftalk')} on Instagram.</p></section>`;
}
const loginBlock = () => (ME.ready ? `<section class="block login" id="login"><h2 class="mid">Already a partner?</h2><p class="say">Check your drafts, see how your posts did, and find your deal.</p><form class="pf" data-form="login"><label>Your code<input name="code" type="password" required autocomplete="current-password" autocapitalize="off" spellcheck="false"></label><div><button class="big-btn">Log in</button></div></form><p class="note">Lost your code? Message ${out(IG, '@tipofftalk')} on Instagram.</p></section>` : ME.ready === false ? `<section class="block" id="login"><p class="note">${ME.down ? "Partner logins aren't answering right now. Try again in a minute." : "Partner logins aren't open yet."}</p></section>` : '');

const sellPage = () => `<div style="${teamStyle(SHOW)}"><section class="slide sell-hero"><div class="copy"><p class="kicker">Partner with TipoffTalk</p>${headline('Get in front of NBA fans', { lines: 3, max: 260, tag: 'h1', cls: 'shadow' })}<p class="say">TipoffTalk is an NBA page on Instagram, plus this site: live scores, player stats, all 30 teams and a trade machine.</p><button class="big-btn" data-to="contact">Work with us</button></div></section>
${reachBlock(ME.audience)}${examples()}
<section class="block"><h2 class="mid">You see it first</h2><p class="say">${ME.ready ? 'You get a private login. Check every draft before it goes up, ask for changes, then see how it did.' : 'You check every draft before it goes up, and you can ask for changes.'} Every paid spot says "Paid partnership".</p></section>
${contactBlock()}${ME.role === 'out' ? loginBlock() : ''}</div>`;

/* TipoffTalk's side: messages from brands, and the numbers brands can see. */
const replyTo = c => (/^[^@\s]+@/.test(c) ? `<a class="big-btn" href="mailto:${encodeURIComponent(c).replace('%40', '@')}">Email them</a>` : `<a class="big-btn" href="https://www.instagram.com/${encodeURIComponent(c.replace('@', ''))}/" target="_blank" rel="noopener noreferrer">Open their Instagram</a>`);
const inbox = asks => (asks.length ? `<section class="block" id="inbox"><h2 class="mid">Messages</h2>${asks.map(x => `<article class="draft"><h3>${esc(x.brand)}</h3><p class="when-post">${esc(shortDate(x.at))}${x.want ? `, ${esc(WANT[x.want])}` : ''}${x.team ? `, ${esc(teamNick(x.team))}` : ''}</p><p class="words">${esc(x.note)}</p><p class="words">${esc(x.name)}, ${esc(x.contact)}</p><div class="asks">${replyTo(x.contact)}<button data-copy="${esc(x.contact)}">Copy</button><button class="danger" data-dropask="${x.id}">Delete</button></div></article>`).join('')}</section>` : '');
const reachForm = list => `<section class="block"><h2 class="mid">Your audience</h2><p class="say">Brands see these on the public page, each with the day you typed it. Leave a box empty and it stays off the page.</p><form class="pf" data-form="audience">${Object.entries(REACH).map(([k, l]) => { const a = list.find(x => x.k === k); return field(a ? `${l}<small>You typed this ${esc(enteredOn(a.on))}</small>` : l, k, a ? num(a.n) : '', 'inputmode="numeric" maxlength="14"'); }).join('')}<p class="note">Copy them from Instagram's insights.</p><div class="asks"><button class="big-btn">Save</button><button type="button" data-peek="public">See the public page</button></div></form></section>`;

document.addEventListener('change', e => { if (e.target.id !== 'ex-team') return; SHOW = e.target.value; $('#main > div').style.cssText = teamStyle(SHOW); const y = e.target.getBoundingClientRect().top, t = document.createElement('template'); t.innerHTML = examples(); const old = [...$$('#main .ex')], now = [...t.content.querySelectorAll('.ex')]; old.forEach((el, i) => el.replaceWith(now[i])); const want = $('[data-form="ask"] [name="team"]'); if (want && !want.dataset.typed) want.value = SHOW; fitHeadlines(); scrollBy({ top: $('#ex-team').getBoundingClientRect().top - y, behavior: 'instant' }); });
document.addEventListener('click', e => { const to = e.target.closest('[data-to]')?.dataset.to; if (to) $('#' + to)?.scrollIntoView(); });

/* Sends a brand's message. The words stay in the form until the server says they're saved. */
async function sendAsk(form, b) {
  const box = form.querySelector('.ask-error'), wrong = t => { box.innerHTML = t; box.hidden = false; }, bad = [...form.elements].find(x => x.required && !x.value.trim());
  box.hidden = true;
  if (bad) { wrong('Fill in every box first.'); bad.focus(); return; }
  let r, d = {}; try { r = await fetch('/api/portal', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...b, do: 'ask' }), signal: AbortSignal.timeout(20000) }); d = await r.json(); } catch {}
  if (d.sent) { SENT = b.contact.trim(); if (ME.role === 'admin') await refresh(); else draw(); $('#contact').scrollIntoView(); return; }
  wrong(`${esc(d.error || "That didn't send.")} ${/Instagram instead/.test(d.error || '') ? `Your words are still here to copy. ${out(IG, 'Open Instagram')}` : r?.status === 400 ? '' : `Your message is still here. Try again, or message ${out(IG, '@tipofftalk')}.`}`);
}
