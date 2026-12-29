// Fails when a headline says something the numbers under it don't: career best, 65-game watch, BREAKING, who's out, top 10s and rankings.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = f => readFileSync(new URL('../site/dist/' + f, import.meta.url), 'utf8'), noop = () => {};
/* swaps: [file, from, to] breaks the site on purpose, to prove these checks notice. */
function site(swaps = []) {
  const ctx = vm.createContext({ document: { addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], fonts: { ready: { then: noop } } }, addEventListener: noop, requestAnimationFrame: noop, queueMicrotask: noop, localStorage: { getItem: () => null, setItem: noop }, Intl, URL, Date, console, state: { page: '', standings: {} }, location: {}, render: noop });
  for (const f of ['core.js', 'featured.js', 'instagram-tags.js', 'savant.js', 'alltime.js', 'trade-engine.js', 'trade.js', 'cards.js', 'game.js', 'player.js', 'form.js', 'headlines.js', 'candidates.js', 'claims.js', 'tools.js', 'team.js', 'play.js', 'graphics.js']) {
    let code = read(f);
    for (const [file, from, to] of swaps) if (file === f) { assert.ok(code.includes(from), `the code to break is gone: ${from}`); code = code.replace(from, to); }
    vm.runInContext(code, ctx);
  }
  for (const re of [/^const unsafeStory = .*$/m, /^const lastName = .*$/m]) vm.runInContext(read('app.js').match(re)[0], ctx);
  const run = code => vm.runInContext(code, ctx);
  run('var paper = null; listCard = seasonsCard = undefined;'.replace(/listCard.*$/, ''));
  return run;
}
const text = html => String(html).replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
