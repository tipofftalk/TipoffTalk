// The photo proxy: strict about what it accepts, and it finds the closest season without asking the real NBA.com.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GET } from '../api/headshot.js';

const real = globalThis.fetch, asked = [];
const site = (has, down = false) => { asked.length = 0; globalThis.fetch = async (url, o = {}) => { asked.push([o.method || 'GET', url]); if (down) throw new Error('timeout'); return has.some(h => url.includes(h)) ? new Response('png', { headers: { 'content-type': 'image/png' } }) : new Response('', { status: 403 }); }; };
const get = q => GET(new Request('http://localhost/api/headshot?' + q));
test.after(() => { globalThis.fetch = real; });

test('anything but a number, a known team and a year is refused without asking anyone', async () => {
  site(['']);
  for (const q of ['id=', 'id=../1', 'id=1/2', 'id=1&team=CLE', 'id=1&year=2005', 'id=1&team=XXX&year=2005', 'id=1&team=__proto__&year=2005', 'id=1&team=cle&year=2005', 'id=1&team=CLE&year=05', 'id=1&team=CLE&year=2005/..', 'id=1&team=&year=']) assert.equal((await get(q)).status, 400, q);
  assert.equal(asked.length, 0);
});
test('the closest season in that jersey wins', async () => {
  site(['1610612739/2015/', '1610612739/2017/']);
  assert.equal((await get('id=2544&team=CLE&year=2005')).status, 200); assert.match(asked.at(-1)[1], /1610612739\/2015\/1040x760\/2544\.png$/);
  await get('id=2544&team=CLE&year=2018&small=1'); assert.match(asked.at(-1)[1], /1610612739\/2017\/260x190\/2544\.png$/);
});
test('no photo is a plain not found, and an outage is not remembered as one', async () => {
  site([]); assert.equal((await get('id=893&team=CHI&year=1991')).status, 404);
  site([], true); const r = await get('id=893&team=CHI&year=1991'); assert.equal(r.status, 502); assert.equal(r.headers.get('cache-control'), null);
  site(['latest']); assert.equal((await get('id=893')).status, 200);
});
test("NBA.com's gray outline counts as no photo", async () => {
  const outline = readFileSync(new URL('./fixtures/nba-nobody.png', import.meta.url));
  globalThis.fetch = async () => new Response(outline, { headers: { 'content-type': 'image/png' } });
  assert.equal((await get('id=1643022&small=1')).status, 404);
});
