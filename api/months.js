import { fetchMonths } from '../server/months.mjs';

let good = null; // the last full copy, for as long as this server stays awake

// Counted a few times a day and shared by everyone who opens the page.
export async function GET() {
  try {
    good = await fetchMonths();
    return Response.json(good, { headers: { 'Cache-Control': 'public, max-age=0, s-maxage=10800, stale-while-revalidate=86400' } });
  } catch (error) {
    console.error('months:', error.message);
    const soon = { 'Cache-Control': 'public, max-age=0, s-maxage=120' };
    return good ? Response.json(good, { headers: soon }) : Response.json({ error: 'unavailable' }, { status: 503, headers: soon });
  }
}
