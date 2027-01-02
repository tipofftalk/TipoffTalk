import { answer, askFrom, bigLine, fetchLines, loadLines } from '../server/ever.mjs';

let fresh = null, at = 0, busy = null; // the file plus the newest games, for as long as this server stays awake
async function lines() {
  if (fresh && Date.now() - at < 12e5) return fresh;
  busy ||= fetchLines().then(d => { fresh = d; at = Date.now(); }, error => { console.error('ever:', error.message); at = Date.now() - 108e4; }).finally(() => { busy = null; });
  await Promise.race([busy, new Promise(done => setTimeout(done, 7000))]); // ESPN being slow never holds up the answer
  return fresh || loadLines();
}

// Has anyone ever? /api/ever?pts=35&reb=14&ast=21
export async function GET(request) {
  const ask = askFrom(new URL(request.url, 'http://x').searchParams);
  if (!ask) return Response.json({ error: 'numbers' }, { status: 400, headers: { 'Cache-Control': 'public, max-age=0, s-maxage=86400' } });
  try {
    const d = bigLine(ask) ? await lines() : loadLines();
    return Response.json(answer(ask, d), { headers: { 'Cache-Control': `public, max-age=0, s-maxage=${d === fresh ? 1800 : 120}, stale-while-revalidate=86400` } });
  } catch (error) { console.error('ever:', error.message); return Response.json({ error: 'unavailable' }, { status: 503, headers: { 'Cache-Control': 'no-store' } }); }
}
