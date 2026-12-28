/* Things Jay picks by hand. Safe to edit. */

/* Your own lead story at the top of the home page. While it is null, the site leads with the best game of the
   last finished night. To pin one, copy this shape (only headline and team are required):
     const HOME_LEAD = { team: 'TOR', headline: 'Your headline', take: 'Your one-line take.', link: '#team/TOR', linkText: 'See the team', photo: 'photos/raptors.jpg', credit: 'Photo: Your Name' }; */
const HOME_LEAD = null;

/* The trade shown on the home page. The band reads BREAKING for its first 3 days, then BIG TRADE, and it goes away after 30 days. Set to null to hide it. */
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
