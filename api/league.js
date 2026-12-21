import { fetchLeague } from '../server/league.mjs';

// Fresh cap data a few times a day. If this fails, the site uses the dated copy in site/dist/data.
export async function GET() {
  try {
    return Response.json(await fetchLeague(), { headers: { 'Cache-Control': 'public, max-age=0, s-maxage=21600, stale-while-revalidate=86400' } });
  } catch (error) {
    console.error('league:', error.message);
    return Response.json({ error: 'unavailable' }, { status: 503, headers: { 'Cache-Control': 'public, max-age=0, s-maxage=300' } });
  }
}
