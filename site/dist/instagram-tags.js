/* Tagging settings for Instagram posts. Safe to edit.

   Fix a post that was tagged wrong: copy the code from its link, e.g.
   https://www.instagram.com/p/ABC123/ has the code ABC123, then add a line like:
     'ABC123': { teams: ['TOR'], players: ['Scottie Barnes'] },
   This replaces the automatic tags. Use [] for none. */
const IG_TAG_FIXES = {
};

/* Nicknames that count as a player. The full name must match the player's name on Savant. */
const IG_PLAYER_NICKNAMES = {
  sga: 'Shai Gilgeous-Alexander',
  wemby: 'Victor Wembanyama',
  giannis: 'Giannis Antetokounmpo',
  luka: 'Luka Doncic',
  lebron: 'LeBron James',
  kd: 'Kevin Durant',
  steph: 'Stephen Curry',
  'steph curry': 'Stephen Curry',
  jokic: 'Nikola Jokic',
  embiid: 'Joel Embiid',
  kawhi: 'Kawhi Leonard',
  kyrie: 'Kyrie Irving',
  zion: 'Zion Williamson',
};

/* Extra short names for teams, on top of the full name, the nickname and hashtags. */
const IG_TEAM_NICKNAMES = {
  CLE: ['Cavs'], DAL: ['Mavs'], GS: ['Dubs', 'GSW'], LAC: ['Clips'], MEM: ['Grizz'],
  MIN: ['Wolves', 'TWolves'], NO: ['Pels'], OKC: ['OKC'], PHI: ['Sixers'], POR: ['Blazers'],
};
