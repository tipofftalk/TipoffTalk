// Player photos for the downloadable trade graphic. Browsers can't save an image that uses
// NBA.com photos directly, so this passes one through. It only accepts a player number, and if you
// want him in an old jersey, one of the 30 team codes and a season (2020 is 2019-20).
import { createHash } from 'node:crypto';

const CDN = 'https://cdn.nba.com/headshots/nba', FIRST = 2015; // NBA.com keeps a photo per team per season from 2015-16 on
const TEAMS = { ATL: 37, BOS: 38, CLE: 39, NO: 40, CHI: 41, DAL: 42, DEN: 43, GS: 44, HOU: 45, LAC: 46, LAL: 47, MIA: 48, MIL: 49, MIN: 50, BKN: 51, NY: 52, ORL: 53, IND: 54, PHI: 55, PHX: 56, POR: 57, SAC: 58, SA: 59, OKC: 60, TOR: 61, UTAH: 62, MEM: 63, WSH: 64, DET: 65, CHA: 66 };
// NBA.com sends a gray outline of a man when it has no photo of someone. That counts as no photo.
const NOBODY = ['7475ba9619305909d7998dd9dba02481', 'e7f284977a4931dedd1cb6ba4c32283e'];
const ask = (url, method) => fetch(url, { method, signal: AbortSignal.timeout(8000) });
// The photo of him with that team from the season closest to the one asked for. '' when there isn't one.
async function closest(id, team, year) {
  const seasons = Array.from({ length: new Date().getUTCFullYear() - FIRST + 1 }, (_, i) => FIRST + i).sort((a, b) => Math.abs(a - year + 1) - Math.abs(b - year + 1) || a - b);
  const found = await Promise.all(seasons.map(async s => { const at = `16106127${TEAMS[team]}/${s}`; const r = await ask(`${CDN}/${at}/260x190/${id}.png`, 'HEAD').catch(() => ({ status: 0 })); return r.ok ? at : [403, 404].includes(r.status) ? '' : null; }));
  const hit = found.find(Boolean);
  if (!hit && found.includes(null)) throw new Error('NBA.com is not answering'); // not the same as "no photo", so it isn't remembered
  return hit || '';
}
export async function GET(request) {
  const q = new URL(request.url).searchParams, id = q.get('id') || '', size = q.has('small') ? '260x190' : '1040x760', team = q.get('team'), year = q.get('year');
  if (!/^\d{1,10}$/.test(id)) return new Response('Bad player id', { status: 400 });
  if ((team !== null || year !== null) && (!Object.hasOwn(TEAMS, team ?? '') || !/^(19[4-9]\d|20\d\d)$/.test(year ?? ''))) return new Response('Bad team or season', { status: 400 });
  try {
    const at = team ? await closest(id, team, Number(year)) : 'latest';
    if (!at) return new Response('No photo of him with that team', { status: 404, headers: { 'Cache-Control': 'public, max-age=86400, s-maxage=86400' } });
    const r = await ask(`${CDN}/${at}/${size}/${id}.png`);
    if (!r.ok || !r.headers.get('content-type')?.startsWith('image/')) throw new Error(String(r.status));
    const photo = Buffer.from(await r.arrayBuffer());
    if (NOBODY.includes(createHash('md5').update(photo).digest('hex'))) return new Response('No photo of him', { status: 404, headers: { 'Cache-Control': 'public, max-age=86400, s-maxage=86400' } });
    return new Response(photo, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400, s-maxage=604800' } });
  } catch {
    return new Response('Photo unavailable', { status: 502 });
  }
}
