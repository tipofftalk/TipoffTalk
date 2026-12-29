/* Saving pictures and videos, whatever phone or app the page is open in.
   canSave(files)           what will happen here, and the words for the button. Safe to call any time.
   savePicture(files, name) does it. Call it straight from a tap, with nothing awaited first, or phones refuse to open the share menu.
   `files` is one Blob or a list. Lists keep their File names, so number them first.
   We only ever say what the browser told us. It says when the share menu opened or closed. It never says a picture was saved.
   Which app allows what: https://github.com/shalanah/inapp-debugger (tested on real phones) and MDN's tables for navigator.share. */
const SAVE_APPS = [['Threads', /Barcelona/i], ['Instagram', /Instagram/i], ['Messenger', /MessengerForiOS|MessengerLite|FB_IAB\/(?:Orca|MESSENGER)/i], ['Facebook', /FBAN|FBAV|FB_IAB|FBIOS/i], ['TikTok', /BytedanceWebview|musical_ly|trill|TikTok/i], ['Snapchat', /Snapchat/i], ['X', /Twitter for i/i], ['LinkedIn', /LinkedInApp/i], ['WeChat', /MicroMessenger/i], ['LINE', /\bLine\//i]];

/* The phone, and the app the page is open inside. app is '' in a real browser. */
function phoneHere(nav = navigator) {
  const ua = nav.userAgent || '', win = /Windows Phone/i.test(ua);
  const phone = /iPhone|iPad|iPod/.test(ua) && !win || /Macintosh/.test(ua) && nav.maxTouchPoints > 1 ? 'iphone' : /Android/.test(ua) ? 'android' : '';
  // An app's own browser on an iPhone leaves "Safari" out of its name, and one on Android says "wv". So does TipoffTalk opened from the home screen, which is a real browser, so it doesn't count.
  const app = !phone ? '' : (SAVE_APPS.find(([, test]) => test.test(ua)) || [])[0] || (phone === 'iphone' ? !/Safari\//.test(ua) && !nav.standalone : /; wv\)/.test(ua)) && 'this app' || '';
  return { phone, app };
}
/* A link that leaves the app for the phone's own browser. '' when no link is known to work there. */
function outsideLink(url, { phone, app }) {
  if (!/^https?:/.test(url)) return '';
  if (phone === 'android') return app === 'TikTok' || app === 'WeChat' ? '' : `intent${url.slice(url.indexOf(':'))}#Intent;scheme=${url.split(':')[0]};end`;
  const own = { Instagram: 'instagram', Threads: 'barcelona', Messenger: 'fb-messenger' }[app];
  return own ? `${own}://extbrowser/?url=${encodeURIComponent(url)}` : ['Facebook', 'LinkedIn', 'LINE'].includes(app) ? 'x-safari-' + url : '';
}
const saveList = (files, name) => [files].flat().map((b, i, all) => b instanceof File && !name ? b : new File([b], (all.length > 1 ? `${i + 1}-` : '') + (name || 'tipofftalk.png'), { type: b.type || 'image/png' }));
const canSend = files => { try { return !!navigator.share && !!navigator.canShare?.({ files }); } catch { return false; } };

/* how: 'share' the phone's menu, 'download' a normal download, 'hold' the picture full screen.
   button and note are ready to print. share is true when a second Share button would also work. */
function canSave(files = new Blob([], { type: 'image/png' })) {
  const list = saveList(files), here = phoneHere(), { phone, app } = here, n = list.length, video = list.some(f => /^video/.test(f.type)), thing = video ? 'video' : 'picture';
  const send = !!phone && canSend(list), how = !phone || phone === 'android' && !app ? 'download' : send ? 'share' : 'hold';
  const note = how === 'download' ? (n > 1 ? 'They go to your downloads. If your browser asks about several files, tap Allow.' : 'It goes to your downloads.')
    : how === 'hold' ? (video ? 'It opens full screen with a way to save it.' : 'It opens full screen. Then hold it to save.')
      : phone === 'iphone' ? `Tap Save${n > 1 ? video ? '' : ` ${n} Images` : video ? ' Video' : ' Image'} in the menu that opens.` : 'Pick where it goes in the menu that opens.';
  return { ...here, how, note, button: n > 1 ? `Save all ${n}` : `Save ${thing}`, share: send && how !== 'share', hold: how === 'share' && !!app };
}

/* Resolves to { how, state, say }. Print say; it is '' when there is nothing true to add.
   state: 'sent' the menu took it, 'closed' the visitor closed the menu, 'started' downloads were asked for, 'holding' the full screen picture is up, 'busy' a menu is already open, 'refused' the menu wouldn't open.
   way: 'share' or 'hold' forces one of those, for a second button. */
let saveBusy = 0;
async function savePicture(files, name, { way } = {}) {
  const list = saveList(files, name), can = canSave(list), how = way || can.how, back = (state, say = '') => ({ how, state, say });
  if (how === 'share') {
    // A double tap. After that, a menu that never answered is treated as broken.
    if (Date.now() - saveBusy < 1500) return back('busy');
    saveBusy = Date.now();
    try { await navigator.share({ files: list }); return back('sent', can.phone === 'iphone' ? `If you picked Save, look in Photos.` : ''); }
    catch (e) {
      if (e?.name === 'AbortError') return back('closed', 'Menu closed. Tap again to reopen it.');
      if (can.how === 'download') return back('refused', "Your phone didn't open the menu. Use Save instead.");
    } finally { saveBusy = 0; }
    holdPicture(list, "The menu didn't open, so save it from here."); return back('holding');
  }
  if (how === 'hold') { holdPicture(list); return back('holding'); }
  for (const [i, f] of list.entries()) {
    const a = document.createElement('a'), url = URL.createObjectURL(f); a.href = url; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000);
    if (i < list.length - 1) await new Promise(r => setTimeout(r, 350));
  }
  return back('started', list.length > 1 ? `Look for ${list.length} files in your downloads, numbered in order.` : 'Look in your downloads.');
}

/* The full screen picture. One at a time, so ten slides can't run an old phone out of memory. */
function holdPicture(files, why = '') {
  const old = $('#hold'); if (old) { old.close(); old.remove(); }
  const here = phoneHere(), { phone, app } = here, page = location.href, link = app ? outsideLink(page, here) : '', place = app || 'this browser', home = phone === 'iphone' ? 'Safari' : 'Chrome', n = files.length; let at = 0, url = '', run = 0;
  const box = document.createElement('dialog'); box.id = 'hold'; box.setAttribute('aria-labelledby', 'hold-title');
  box.innerHTML = `<div class="dialog-top"><strong id="hold-title"></strong><button id="hold-close">Close</button></div><div class="hold-pic"></div>${n > 1 ? '<div class="hold-turn"><button id="hold-back">Back</button><span role="status"></span><button id="hold-next">Next</button></div>' : ''}<p class="hold-how" role="status"></p>${app ? `<div class="hold-out">${link ? `<a class="make" href="${esc(link)}">Open outside ${esc(place)}</a>` : ''}<button class="${link ? 'plain' : 'make'}" id="hold-copy">Copy the link</button></div><p class="note" id="hold-say" role="status">${esc(link ? "You'll need to make it again there." : `Didn't work? Copy the link, paste it into ${home} and make it again there.`)}</p>` : ''}`;
  const say = t => { if (box.isConnected) box.querySelector('#hold-say').textContent = t; };
  const drop = () => { if (url) URL.revokeObjectURL(url); url = ''; };
  async function show() {
    const f = files[at], video = /^video/.test(f.type), mine = ++run; drop();
    // A picture written into the page itself can be saved where one that only lives in memory can't: https://bugs.webkit.org/show_bug.cgi?id=216918
    const src = video ? (url = URL.createObjectURL(f)) : await new Promise(done => { const r = new FileReader(); r.onload = () => done(r.result); r.onerror = () => done(url = URL.createObjectURL(f)); r.readAsDataURL(f); });
    if (mine !== run || !box.isConnected) return;
    const el = document.createElement(video ? 'video' : 'img'); el.src = src; if (video) { el.controls = el.playsInline = el.muted = true; el.setAttribute('aria-label', 'Your video'); } else el.alt = 'Your graphic. Hold it to save.';
    box.querySelector('.hold-pic').replaceChildren(el); box.querySelector('#hold-title').textContent = video ? 'Your video' : 'Hold to save';
    box.querySelector('.hold-how').textContent = [why, video ? (app ? `To save a video, open this page ${link ? `outside ${place}` : `in ${home}`}.` : "This browser can't open the menu that saves videos. Try it on a computer.") : phone === 'iphone' ? `Hold the picture, then tap Save to Photos.${at < n - 1 ? ' Then tap Next.' : ''}` : `Hold the picture and pick the choice that saves it.${app ? ` If nothing comes up, open this page ${link ? `outside ${place}` : `in ${home}`}.` : ''}`].filter(Boolean).join(' ');
    if (n > 1) { box.querySelector('.hold-turn span').textContent = `${at + 1} of ${n}`; box.querySelector('#hold-back').disabled = !at; box.querySelector('#hold-next').disabled = at === n - 1; }
  }
  const shut = () => box.close();
  box.addEventListener('click', async e => {
    const b = e.target.closest('button, a'); if (!b) return;
    if (b.id === 'hold-close') shut();
    else if (b.id === 'hold-back') { at--; show(); } else if (b.id === 'hold-next') { at++; show(); }
    else if (b.id === 'hold-copy') { try { await navigator.clipboard.writeText(page); say(`Link copied. Paste it into ${home}.`); } catch { say(`Hold this link to copy it: ${page}`); } }
    // Some versions of these apps ignore the link without a word. If we're still on screen, say what else works.
    else if (b.classList.contains('make')) setTimeout(() => { if (!document.hidden) say(`Didn't open? Tap the dots at the top of the screen and pick the choice that opens your browser, or copy the link.`); }, 1800);
  });
  box.addEventListener('close', () => { run++; drop(); removeEventListener('popstate', shut); box.remove(); });
  addEventListener('popstate', shut); document.body.append(box); box.showModal(); show();
}
