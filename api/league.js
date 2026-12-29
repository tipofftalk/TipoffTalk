import { readFile } from 'node:fs/promises';
import { fetchLeague, leagueProblems } from '../server/league.mjs';

let good = null; // the last copy that passed every check, for as long as this server stays awake

// Fresh cap data a few times a day. When the feed is down or fails its checks, the last good copy goes out with its own date.
// If even that can't be read, the site opens the same saved copy itself.
export async function GET() {
  try {
    good = await fetchLeague();
    return Response.json(good, { headers: { 'Cache-Control': 'public, max-age=0, s-maxage=21600, stale-while-revalidate=86400' } });
  } catch (error) {
    console.error('league:', error.message);
    const soon = { 'Cache-Control': 'public, max-age=0, s-maxage=300' };
    try {
      const saved = JSON.parse(await readFile(new URL('../site/dist/data/league.json', import.meta.url), 'utf8')), copy = good?.asOf >= saved.asOf ? good : saved;
      if (!leagueProblems(copy).length) return Response.json(copy, { headers: soon });
    } catch {}
    return good ? Response.json(good, { headers: soon }) : Response.json({ error: 'unavailable' }, { status: 503, headers: soon });
  }
}
