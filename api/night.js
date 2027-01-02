import { fetchNight, goodDay } from '../server/night.mjs';

// The biggest scorers of one night. /api/night?day=2026-12-31
export async function GET(request) {
  const day = new URL(request.url, 'http://x').searchParams.get('day');
  if (!goodDay(day)) return Response.json({ error: 'day' }, { status: 400, headers: { 'Cache-Control': 'public, max-age=0, s-maxage=3600' } });
  try { const d = await fetchNight(day); return Response.json(d, { headers: { 'Cache-Control': `public, max-age=0, s-maxage=${d.over ? 21600 : 120}, stale-while-revalidate=${d.over ? 604800 : 60}` } }); }
  catch (error) { console.error('night:', error.message); return Response.json({ error: 'unavailable' }, { status: 503, headers: { 'Cache-Control': 'public, max-age=0, s-maxage=60' } }); }
}
