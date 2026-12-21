// Saves today's cap data as the site's backup copy: `npm run update-league`
import { writeFile } from 'node:fs/promises';
import { fetchLeague } from '../server/league.mjs';

const league = await fetchLeague();
await writeFile(new URL('../site/dist/data/league.json', import.meta.url), JSON.stringify(league));
console.log(`Saved ${Object.keys(league.teams).length} teams, data from ${league.asOf}`);
