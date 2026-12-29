import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = f => JSON.parse(readFileSync(new URL('../site/dist/data/' + f, import.meta.url)));
const { photos, checked } = read('photos.json');
const teams = read('league.json').teams;
const OPEN = { 'CC BY 2.0': 'by/2.0', 'CC BY 4.0': 'by/4.0', 'CC BY-SA 2.0': 'by-sa/2.0', 'CC BY-SA 4.0': 'by-sa/4.0' };

test('every photo has a licence that allows business use and edits, and a full credit', () => {
  assert.match(checked, /^\d{4}-\d\d-\d\d$/);
  for (const p of photos) {
    assert.ok(OPEN[p.licence], `${p.player}: ${p.licence}`);
    assert.equal(p.licenceUrl, `https://creativecommons.org/licenses/${OPEN[p.licence]}/`);
    assert.equal(p.credit, `Photo: ${p.author}, ${p.licence}, via Wikimedia Commons`);
    assert.ok(p.author && !/getty|associated press|reuters|imagn|usa today|washington times|nbae|espn/i.test(p.author), `${p.player}: ${p.author}`);
    assert.ok(p.page.startsWith('https://commons.wikimedia.org/wiki/File:') && p.image.startsWith('https://upload.wikimedia.org/wikipedia/commons/'), p.player);
  }
});

test('every photo says whose jersey it is, when, how big, and where his face is', () => {
  for (const p of photos) {
    assert.ok(teams[p.jersey] || p.jersey === 'ALLSTAR', `${p.player}: ${p.jersey}`);
    assert.ok(Number.isInteger(p.nba) && p.year >= 2016 && p.year <= Number(checked.slice(0, 4)), p.player);
    assert.ok(p.width >= 700 && p.height >= 1000, `${p.player}: ${p.width}x${p.height}`);
    assert.ok(p.crop.length === 2 && p.crop.every(n => n > 0 && n < 100), p.player);
  }
  assert.deepEqual(Object.keys(teams).filter(t => !photos.some(p => p.jersey === t)), []);
  assert.equal(new Set(photos.map(p => p.player + p.jersey)).size, photos.length);
});
