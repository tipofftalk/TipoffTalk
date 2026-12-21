/* Things Jay picks by hand. Safe to edit. */

/* The trade shown on the home page. Set to null to hide it. */
const FEATURED_TRADE = {
  band: 'BREAKING',
  date: 'December 17, 2026',
  source: 'NBA.com',
  url: 'https://www.nba.com/players/transactions',
  photos: [['LAC', 'Aaron Gordon'], ['DEN', 'Rui Hachimura']],
  gets: {
    LAC: ['Aaron Gordon', 'Zeke Nnaji', '2031 1st (via CLE, unprotected)', '2032 2nd (via SAC)'],
    DEN: ['Rui Hachimura', 'Derrick Jones Jr.', 'Kris Dunn'],
  },
};

/* Use your own photo at the top of a team page. Put the file in site/dist/photos/, then add a line like:
     TOR: { src: 'photos/raptors.jpg', credit: 'Photo: Your Name' }, */
const TEAM_PHOTOS = {
};

/* Paid spots on team pages. They always show the words "Paid partnership". Example:
     TOR: { name: 'Sponsor name', text: 'One short line.', url: 'https://example.com' }, */
const TEAM_SPONSORS = {
};
