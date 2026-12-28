// Player photos for the downloadable trade graphic. Browsers can't save an image that uses
// NBA.com photos directly, so this passes one through. It only accepts a player number.
export async function GET(request) {
  const q = new URL(request.url).searchParams, id = q.get('id') || '', size = q.has('small') ? '260x190' : '1040x760';
  if (!/^\d{1,10}$/.test(id)) return new Response('Bad player id', { status: 400 });
  try {
    const r = await fetch(`https://cdn.nba.com/headshots/nba/latest/${size}/${id}.png`, { signal: AbortSignal.timeout(8000) });
    if (!r.ok || !r.headers.get('content-type')?.startsWith('image/')) throw new Error(String(r.status));
    return new Response(await r.arrayBuffer(), { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400, s-maxage=604800' } });
  } catch {
    return new Response('Photo unavailable', { status: 502 });
  }
}
