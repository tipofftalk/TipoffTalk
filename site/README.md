# TipoffTalk source handoff — December 21, 2026

Editable static website. All project files are in dist/. This export includes the latest redesigned Savant, brand fonts and logo. It does not include account credentials or the platform's private deployment identity.

## Run
From the extracted directory:
```sh
python3 -m http.server 8080 --directory dist
```
Open http://localhost:8080/ or http://localhost:8080/#savant. Serve over HTTP (not a file:// URL). No package installation needed.
  
## Files
- dist/index.html — site shell, navigation
- dist/app.js — homepage, scores, standings, teams, feed and search
- dist/style.css — base styles
- dist/savant.js — player stats, percentile and similarity math, comparisons, filtering, game logs and rolling trend
- dist/savant.css — player report, charts and responsive styles
- dist/shop-config.js — storefront and collection URLs (not connected)
- dist/brand/ — Jay's original TT logo, fonts and OFL license files

## Collaboration
Public preview: https://tipofftalk.reflectivemound32.chatgpt.site/#savant
Reference: https://baseballsavant.mlb.com/savant-player/shohei-ohtani-660271
Use the ZIP as the editable working source. For long-term shared development, place the extracted source in a private GitHub repository that Jay controls, coordinate changes there, and use separate branches/review before merging. Opening the public preview does not grant source edit permission. Return revised files or a ZIP to Jay so they can be reconciled and deployed.

## Data and accuracy
ESPN public feeds provide the available season box scores and game logs. The site computes percentiles relative to its qualified cohort, not official NBA percentile ratings. Some players and seasons may be missing; do not fabricate replacements. Game logs use appearances; DNPs only if provided. Shot selection is 2PT vs 3PT attempt distribution, not location-based data. Confirm production data/image licensing. No tracking, contract/cap or pick feeds are wired. Do not label trades as legal until validated against the actual CBA and verified data. Shopify storefront is not connected. Do not add betting odds, gambling promotions or wagering features.

## Design
Use Tipoff Display / Label / Stamp / Text, true TT logo, black-and-white editorial identity, muted team-color portrait tints, dense but legible analysis, red/blue percentile encodings, clear sourcing. No dummy stories, fake stats, generic badges, or placeholders masquerading as working features.
