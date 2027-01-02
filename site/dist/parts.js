/* Runs before everything else. If another script never arrives, or breaks as it loads (a typo in featured.js counts),
   the rest of the site keeps working and the missing part says so. If this file is the one missing, nothing changes. */
const PARTS = { lost: [] };
{
  const none = () => {}, blank = () => '', later = async () => {};
  const sorry = what => `<section class="block"><p class="say">${what} didn't load.</p><p class="line"><button data-again>Try again</button></p></section>`;
  /* Pages that would be wrong or empty without a script. They say they didn't load, whatever else still works. */
  const pages = {
    'pickgames.js': ['pickgames', 'remember', 'vault', 'onthisday', 'rivals', 'ever'], 'remember.js': ['remember', 'vault', 'onthisday', 'rivals', 'ever'], 'levelup.js': ['levelup'], 'vault.js': ['vault', 'onthisday', 'rivals', 'ever'], 'rivals.js': ['rivals'], 'blind.js': ['blind'], 'rank.js': ['rank'], 'ever.js': ['ever'],
    'profile.js': ['savant'], 'savant.js': ['blind', 'rank', 'ever', 'vault', 'onthisday', 'levelup', 'remember', 'pickgames', 'savant', 'board', 'versus', 'rookies', 'awards', 'check', 'swaps', 'play', 'desk'], 'alltime.js': ['rank', 'ever', 'remember', 'savant', 'board', 'versus'], 'eras.js': ['rank', 'blind', 'ever', 'rivals', 'vault', 'onthisday', 'remember', 'savant', 'versus', 'pickgames'], 'candidates.js': ['savant', 'awards'], 'trade-story.js': ['trade', 'moves'], 'player.js': ['blind', 'remember', 'savant', 'awards', 'check', 'versus'], 'form.js': ['savant', 'versus', 'desk'],
    'minimums.js': ['savant', 'board', 'rookies', 'awards', 'check', 'versus'], 'deadline.js': ['deadline'], 'playoffs.js': ['playoffs'], 'tools.js': ['play', 'board', 'levelup', 'deadline'], 'trade-engine.js': ['trade', 'deadline', 'swaps', 'freeagents'], 'instagram-tags.js': ['check'], 'claims.js': ['check'],
    'team.js': ['trade'], 'game.js': ['desk'], 'story.js': ['desk'], 'headlines.js': ['desk'], 'graphics.js': ['desk'], 'board.js': ['desk'], 'cards.js': ['desk'], 'instagram.js': ['desk'],
  };
  /* The small things other pages borrow from a script, so they can carry on without it. Nothing here makes up a fact. */
  const standIns = {
    'featured.js': () => ({ HOME_LEAD: null, FEATURED_TRADE: null, TEAM_PHOTOS: {}, TEAM_SPONSORS: {} }),
    'instagram-tags.js': () => ({ IG_TAG_FIXES: {}, IG_PLAYER_NICKNAMES: {}, IG_TEAM_NICKNAMES: {} }),
    'instagram.js': () => ({ igSection: () => sorry('Our posts'), refreshInstagram: later }),
    'faces.js': () => ({ nbaNumber: p => p.nba || 0, facePics: p => (p.head ? [p.head] : []) }),
    'savant.js': () => ({ SAV: { data: [], currentData: [], logs: {}, year: 0, season: '', status: 'error', mode: 'explore' }, SAV_METRICS: [], SAV_COLUMNS: [], savFmt: v => (Number.isFinite(v) ? v.toFixed(1) : '-'), regulars: () => [], savPlayer: none, savScope: none, openSavant: none, refreshSavant: later }),
    'alltime.js': () => ({ ALL_TIME: { raw: null, players: null, failed: true }, ALL_MIN: {}, loadAllTime: later, buildAllTime: none, allTimeDefaults: none, savScope: none }),
    'minimums.js': () => ({ leagueLeaders: () => [], qualifies: () => false }),
    'trade.js': () => ({ openTrade: none }),
    'story.js': () => ({ gameStory: () => null, playerStory: () => null }),
    'box.js': () => ({ boxTable: () => sorry('The box score'), quarterTable: blank, whosOut: () => sorry("Who's out"), logTable: () => sorry('The game log') }),
    'game.js': () => ({ loadGame: later }),
    'player.js': () => ({ PLAYER: { shots: {}, career: {} }, gamesLeft: () => null }),
    'tools.js': () => ({ TOOL: { injuries: null, hurtError: true, moves: [], injuriesAt: Infinity }, hurtOf: none, hurtOn: () => [], hurtTag: blank, statsOf: none, deals: () => [], moreLinks: blank, toolLinks: () => sorry('This part'), loadInjuries: later, loadMoves: later, PAGE_START: 0 }),
    'play.js': () => ({ PLAY: { picks: {} }, PLAY_LINKS: [], picksRecord: () => ({ w: 0, l: 0 }), canPick: () => false, gradeWith: () => false, gradePicks: later, goodPicks: x => x, shareText: (text, el) => { if (el) el.textContent = text; } }),
    'habit.js': () => ({ habitHome: top => top + sorry('Your daily games'), habitHub: () => sorry('Your daily games'), HABIT_PAGES: {} }),
    'team.js': () => ({ TEAM_PAGES: {}, SPOTS: {}, loadTeam: async code => { TEAM_PAGES[code] = { games: null, gamesDown: true }; }, loadSpots: later, watchSpots: none }),
    'graphics.js': () => ({ makeButton: () => "<button data-again>Graphics didn't load. Try again</button>", shareButton: blank, openGraphic: () => dialog('Your graphic', sorry('Graphics')) }),
    'crops.js': () => {
      const spot = (i, { name, height, center = 540, roof = 24 }) => { if (!i) return null; const h = Math.min(height, (name - roof - 24) / .73), w = h * i.width / i.height, top = name - 24 - h * .7; return { left: center - w / 2, top, width: w, height: h, center, bottom: top + h, chin: name - 24, from: .71, to: .97 }; };
      return { facePlace: () => null, faceZoom: () => 1, faceSpot: spot, faceSpots: (all, words) => all.map((i, n) => spot(i, words[n])) };
    },
    'save.js': () => ({ canSave: () => ({ how: 'hold', button: 'Save picture', note: '' }), savePicture: async () => ({ say: "Saving didn't load. Reload the page and try again." }) }),
    'card-check.js': () => ({ checkedCard: paint => newCard(Object.assign(k => paint(k), { watched: true })), checkedStory: canvas => storyCard(canvas) }),
    'stories.js': () => ({ storyCard: null }),
    'reels.js': () => { const gone = async () => { throw Object.assign(new Error("Videos didn't load. Reload the page and try again."), { friendly: true }); }; return { nightReel: gone, compareReel: gone, leadReel: gone, lineReel: gone, countReel: gone }; },
    'video.js': () => ({ videoMaker: blank, videoButton: blank }),
    'profile.js': () => ({ SAV_TABS: [] }),
    'find.js': () => ({ search: () => dialog('Search', sorry('Search')) }),
    'night.js': () => ({ nightBlock: blank, missingBlock: blank, followUs: blank }), 'trade-fix.js': () => ({ fixTrade: () => [] }), 'playoffs.js': () => ({ playoffsOn: () => false, playoffGames: () => [], playoffsHome: blank, seriesBlock: blank, seriesLine: () => '' }), 'deadline.js': () => ({ deadlineLine: blank }), 'pickgames.js': none, 'remember.js': none, 'moments.js': () => ({ momentFor: () => null, momentsToday: () => [] }), 'levelup.js': none, 'rivals.js': () => ({ rivalLine: blank }), 'ever.js': () => ({ everLink: blank }), 'vault.js': () => ({ dayHome: blank, droppedPage: () => sorry('This game') }),
    'versus.js': () => ({ versusTitle: () => 'Player vs player' }),
  };
  globalThis.partsMissing = page => PARTS.lost.some(f => pages[f]?.includes(page));
  PARTS.lose = file => { if (PARTS.lost.includes(file)) return; PARTS.lost.push(file); Object.assign(globalThis, standIns[file]?.()); };
  addEventListener('error', e => {
    const src = e.target?.tagName === 'SCRIPT' ? e.target.src : e.target === globalThis ? e.filename : '';
    if (src && document.readyState === 'loading') PARTS.lose(src.split(/[?#]/)[0].split('/').pop());
  }, true);
  document.addEventListener('DOMContentLoaded', () => {
    if (!PARTS.lost.length) return;
    const gone = PARTS.lost.some(f => f === 'core.js' || f === 'app.js'), note = Object.assign(document.createElement('p'), { id: 'parts-note', className: 'under-top', innerHTML: `<span>${gone ? "TipoffTalk didn't load." : "Some of the site didn't load."}</span> <button>Try again</button>` });
    note.querySelector('button').addEventListener('click', () => location.reload());
    document.querySelector('#main').before(note);
  });
}
