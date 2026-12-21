# TipoffTalk

The website for [@tipofftalk](https://www.instagram.com/tipofftalk/): NBA scores, stats, 30 team pages and a trade machine.

## Run it on your computer

Install [Node.js](https://nodejs.org) 20 or newer, then:

```sh
npm run dev     # open http://localhost:8080
npm test        # checks the trade rules, stat checker, Instagram feed and tagging
```

There is nothing else to install and no build step.

## Where things are

| Path | What it does |
| --- | --- |
| `site/dist/featured.js` | **Edit by hand:** the trade on the home page, your own team photos, paid spots |
| `site/dist/instagram-tags.js` | **Edit by hand:** fix how an Instagram post is tagged |
| `site/dist/core.js` | Team colours, headlines, photos, live feeds |
| `site/dist/app.js`, `team.js`, `savant.js`, `trade.js` | The pages |
| `site/dist/game.js`, `player.js` | Game pages, shot charts, splits, career arcs |
| `site/dist/tools.js`, `claims.js` | Trade finder, stat check, playoff picture, 65-game watch, rookies, free agents, picks, injuries, moves |
| `site/dist/play.js` | The games: Who is that?, Call it, Who has more? |
| `server/critic.mjs`, `site/dist/critic.js` | The Critic: how he grades and what he says (server), and his page |
| `site/dist/cards.js` | The downloadable 3:4 graphics |
| `site/dist/trade-engine.js` | The trade rules, with CBA section numbers |
| `api/`, `server/` | Code that runs privately on Vercel: Instagram, cap data, player photos |
| `docs/INSTAGRAM_SETUP.md` | How to connect Instagram |

## Where the data comes from

- Scores, stats, standings, injuries and news: ESPN's public feeds.
- Salaries, contracts, exceptions and picks: [JJNBA](https://jjnba.com/) by Jeremiah Thomas, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The site must keep the visible credit and link. It refreshes every six hours. `npm run update-league` saves a new backup copy.
- Trade rules: the 2023 [NBA collective bargaining agreement](https://nbpa.com/cba). The Stepien rule comes from the NBA By-Laws.

If a feed is down, the page says so. Nothing is filled in with made-up numbers.

Each summer, update the cap numbers in `server/league.mjs` and the season year (`2027`). Search the `site/dist` folder and `server/league.mjs` for `2027` to find every spot.

The old one-page site is still in `index.html` at the top level. It isn't used by the new site.
