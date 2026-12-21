/* Player name matching. Used by the pages and by the server. */
const plainName = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f.'’]/g, '').toLowerCase().replace(/ (jr|sr|ii|iii|iv)$/, '').trim();
/* ESPN and the cap sheets spell a few names differently. This makes them match. */
const NAME_FIXES = { 'emanuel sharpe': 'emanuel sharp', 'ronald holland': 'ron holland', 'herbert jones': 'herb jones', 'svi mykhailiuk': 'sviatoslav mykhailiuk', 'pelle larson': 'pelle larsson', 'nahshon hyland': 'bones hyland' };
const playerKey = s => { const n = plainName(s).replace(/-/g, ' '); return NAME_FIXES[n] || n; };
Object.assign(globalThis, { plainName, playerKey });
