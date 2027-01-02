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

## Town hall 2 votes (Jan 1, 2027)
Jay voted. Build these, in about this order. Tick them off here as they ship.
- [x] Follow button: after the daily quiz score and on Home. No pop-ups.
- [x] Photos match the year, headshots only. The closest headshot NBA.com has in that jersey (its season photos start in 2015-16), in colour. Jay saw real game photos and said (Jan 2, 2027): "Only use the pics you were before not real game pics." Don't bring game photos back.
- [x] Last night's biggest: top five scorers on yesterday's scores, one graphic, plus a set of Stories.
- [x] Trade deadline page: days left, who can be traded next, exceptions running out, every deal as it lands. Before February 11.
- [x] Trades after the deadline: build one for the summer. Before February 12.
- [x] "Make it work" button on a failed trade.
- [x] Fold "Whose money matches" into the trade machine as "Who could we get for him?"
- [x] If the playoffs started today (Jay's note): updates daily until the playoffs. Then playoff mode: series scores, real bracket, playoff games on team pages.
- [x] Bigger story on four graphics: who owns who, leveled up, percentiles, big nights.
- [x] Famous moments in Remember when (about 60).
- [x] Quiz Stories: a fan's score, and a daily "Who scored more?" for Jay.
- [x] Videos for old games, and an 8 to 1 countdown.
- [x] Who's missing tonight.
- [x] Leave the ABA out of All-timers.
Later: 30 team deadline cards.

## House rule: no score bar on player graphics
Jay (Jan 2, 2027), about a black bar with the final score and both logos under the numbers: "the bottom looks so shit you ruined it." Player graphics end in team colour, with one small line for the date, score and source. Don't add a band, box or second row down there.

## House rule: trade graphics always have the team logos behind
Jay (Jan 2, 2027), comparing a website trade with the mock trade they posted: the website's "looks empty in comparison." Every trade graphic has each team's logo nearly filling the box behind the player's head (35% strength) and again behind the names (15%), plus the full-strength logo along the bottom. This is the one place faded logos belong; the town hall vote to cut them covers everything else.

## House rule: advanced stats get fact checked before Jay sees them
A "carrying or carried" chart first used on minus off and had Paul George carrying more than Jayson Tatum. The numbers were right, but they gave him credit for his teammates.
- Say what a stat really measures. On/off is not "carrying".
- If a result looks wrong to a fan, split it up (who was on the floor with whom) before drawing it.
- Three separate checks: recount from raw games, challenge the method and sample size, then context and wording.
- Mark players who are too close to call. Leave out the NBA Cup final, which doesn't count in season stats.
- Don't judge defenders on an offence-only number.

## Memory bank: TipoffTalk player cards (paused, Jay will come back to it)
Jay collects sports cards (baseball and Pokemon most) and wants cards for NBA players. Paused on Jay's word. Don't build or bring it up until Jay does.
- Five mocks were drawn, all with Cooper Flagg: vintage baseball, creature-card style, modern foil, TipoffTalk's own look, and "The Night" (one real game, with every made shot on a court map and a ticket stub). Jay hasn't seen them yet.
- The review crew's favourite was "The Night" printed like the vintage card: cream border, dots, script name, shot map, score on the stub. Foil only for the rarest nights.
- Their rule for earning one: a card only for a real night (40 points, a triple-double, a game-winner), with the reason printed on it. No odds, no made-up print runs.
- The creature-card mock sits too close to Pokemon. Change the number at the top, the round icons and the weakness bar before showing anyone outside.
- "Biggest weakness" fits the back of a card, but it's still on hold until Jay says so.
- Still to fix on the mocks: fake-looking worn edges, the last name too near the edge (vintage); halo and rainbow stripe (foil); frame seam (TipoffTalk); court drawn to true scale and the chin fade (The Night).
- Selling or printing any of these needs rights to the players, photos and logos.
- 19 card hires are on the staff list, waiting.

## House rule: old trades and old moments look like their year
- The Nike check is only on NBA jerseys from 2017-18 on. Anything earlier with a check on it is the wrong photo.
- Use a photo from the right years of the player's career, and the team logo from that season (New Orleans Hornets, not Pelicans, in 2011).
- If a traded pick became a key player, name him on the slide, in yellow under the pick. Only when reports say which pick it was.
- Heads sit high enough to show the neck and jersey, all at the same height.
