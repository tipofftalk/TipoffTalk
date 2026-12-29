# TipoffTalk

The website for [@tipofftalk](https://www.instagram.com/tipofftalk/): NBA scores, stats, 30 team pages and a trade machine.

## Run it on your computer

Install [Node.js](https://nodejs.org) 20 or newer, then:

```sh
npm run dev     # open http://localhost:8080
npm test        # checks the trade rules, stat checker, Instagram feed and tagging
npm run check-site  # opens every page on a phone-size screen and lists what is broken (see scripts/check-site.mjs)
```

There is nothing else to install and no build step.

## Where things are

| Path | What it does |
| --- | --- |
| `site/dist/featured.js` | **Edit by hand:** your own lead story and the trade on the home page, your own team photos, paid spots |
| `site/dist/instagram-tags.js` | **Edit by hand:** fix how an Instagram post is tagged |
| `site/dist/core.js` | Team colours, headlines, photos, live feeds |
| `site/dist/app.js`, `team.js`, `savant.js`, `trade.js` | The pages |
| `site/dist/eras.js` | The team, name, colours and photo for any season, back to 1947 |
| `site/dist/alltime.js`, `data/alltime.json` | All-timers: careers of 1,373 current and retired players |
| `site/dist/game.js`, `player.js` | Game pages, shot charts, splits, career arcs |
| `site/dist/form.js` | Last 5, 10 and 15 games: the numbers, the trend chart, and a graphic of each |
| `site/dist/partners/`, `server/portal.mjs` | The partner portal at `/partners`. Setup: `docs/PARTNER_PORTAL.md` |
| `site/dist/tools.js`, `claims.js` | Whose money matches, stat check, playoff picture, 65-game watch, rookies, free agents, injuries, latest trades |
| `site/dist/play.js` | The games: Who is that?, Call it, Who has more? |
| `site/dist/cards.js` | How the 3:4 graphics are drawn: one layout, margins and text sizes for all of them |
| `site/dist/graphics.js` | What each graphic shows, the "Make a graphic" button and its preview |
| `site/dist/trade-engine.js` | The trade rules, with CBA section numbers |
| `api/`, `server/` | Code that runs privately on Vercel: Instagram, cap data, player photos |
| `docs/INSTAGRAM_SETUP.md` | How to connect Instagram |

## Where the data comes from

- Scores, stats, standings, injuries and news: ESPN's public feeds.
- Salaries, contracts, exceptions and picks: [JJNBA](https://jjnba.com/) by Jeremiah Thomas, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The site must keep the visible credit and link. It refreshes every six hours. `npm run update-league` saves a new backup copy.
- All-timers: career totals through 2025-26 from ESPN, with this season added live. 190 greats ESPN doesn't list come from Wikipedia, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The page must keep that credit. `scripts/alltime/` rebuilds the file once a year, after the season.
- Trade rules: the 2023 [NBA collective bargaining agreement](https://nbpa.com/cba). The Stepien rule comes from the NBA By-Laws.

If a feed is down, the page says so. Nothing is filled in with made-up numbers.

Each summer, update the cap numbers in `server/league.mjs` and the season year (`2027`). Search the `site/dist` folder and `server/league.mjs` for `2027` to find every spot.

The old one-page site is still in `index.html` at the top level. It isn't used by the new site.
