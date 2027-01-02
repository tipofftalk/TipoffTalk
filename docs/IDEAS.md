# Ideas for later

- **Biggest weakness:** on each player page, the one hole in their game, or what is stopping them from being a 99. Backed by a real stat, not a roast. Player grading and weakness-finding code from an earlier try is in the git history: look for "Add The Critic" (`server/critic.mjs`).

## From the ten-critic review (December 27, 2026), not built yet
- **Beat the page:** fans pick winners against @tipofftalk's own picks. Needs your picks each day.
- **The ugly number:** one stat a day that a team doesn't want you to see.
- **Flowers or blame:** after each game, fans tap who won it or who lost it. Needs a database.
- **Links with their own preview picture** for each player and game when shared in a text.
- **Lighter player data:** a small copy of the stats feed on our own server, for slow phones.
- **Smaller large photos:** the big player pictures are 200 KB or more each.
- **Desktop layouts** with two columns on more pages.
- Critics said fans may not know what "Savant" means and suggested "Players". Kept, because you asked for it by name.


## House rule: breaking news posts
Jay's call, December 29, 2026. Keep it simple and fast. The first slide is BREAKING, in all capitals, using the BREAKING template: two photos, the gold BREAKING band, who receives what, and team logos faded behind the names. No made-up headline and no extra slides unless Jay asks.

## House rule: one-off posts use the site's own graphics
Jay called a hand-drawn Westbrook post "cluttered", "AI" and "nothing like website graphics". Build one-off posts with the site's real card code (`playerCard` and friends in `site/dist/cards.js`), not a new layout. One name, one line, one row of numbers. No extra rows, glows or invented headlines.

## The Vault: keeping it up to date
`site/dist/data/vault.json` holds every 40-point, 22-rebound or 18-assist game since November 1993. New nights need a re-run, in this order, using one folder for all four:
`node scripts/vault/pull.mjs FOLDER`, `boxes.mjs FOLDER`, `holes.mjs FOLDER`, `build.mjs FOLDER`. Run the first two until they say all done. `npm test` then checks it against real career totals.
New games since the last re-run come in by themselves through `/api/recent` (`server/recent.mjs`), so a re-run is only needed once in a while, and before each new season. `build.mjs` also writes every team's results for Who owns who? into `site/dist/data/h2h`.

## House rule: a player's stats need the player on the slide
Jay said a list of Westbrook games with only opponent logos reads like a schedule to a casual fan. Any slide about one player shows his photo big at the top, labels every number (pts, reb, ast), and keeps opponents as small text, not logos.
