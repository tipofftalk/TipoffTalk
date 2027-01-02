import { fetchRecent } from '../server/recent.mjs';

let good = null; // the last full copy, for as long as this server stays awake

// The newest games, for the Vault and the rivalries. Shared by everyone, and checked again every 20 minutes.
export async function GET() {
  try {
    good = await fetchRecent();
    return Response.json(good, { headers: { 'Cache-Control': 'public, max-age=0, s-maxage=1200, stale-while-revalidate=86400' } });
  } catch (error) {
    console.error('recent:', error.message);
    const soon = { 'Cache-Control': 'public, max-age=0, s-maxage=120' };
    return good ? Response.json(good, { headers: soon }) : Response.json({ error: 'unavailable' }, { status: 503, headers: soon });
  }
}
