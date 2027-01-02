import { answer, askFrom } from '../server/ever.mjs';

// Has anyone ever? /api/ever?pts=35&reb=14&ast=21. The answer only changes when the file does, so it is kept for a day.
export function GET(request) {
  const ask = askFrom(new URL(request.url, 'http://x').searchParams);
  if (!ask) return Response.json({ error: 'numbers' }, { status: 400, headers: { 'Cache-Control': 'public, max-age=0, s-maxage=86400' } });
  try { return Response.json(answer(ask), { headers: { 'Cache-Control': 'public, max-age=300, s-maxage=86400' } }); } catch (error) { console.error('ever:', error.message); return Response.json({ error: 'unavailable' }, { status: 503, headers: { 'Cache-Control': 'no-store' } }); }
}
