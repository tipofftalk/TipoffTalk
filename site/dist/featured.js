/* Things Jay picks by hand. Safe to edit. */

/* Your own lead story at the top of the home page. While it is null, the site leads with the best game of the
   last finished night. To pin one, copy this shape (only headline and team are required):
     const HOME_LEAD = { team: 'TOR', headline: 'Your headline', take: 'Your one-line take.', link: '#team/TOR', linkText: 'See the team', photo: 'photos/raptors.jpg', credit: 'Photo: Your Name' }; */
const HOME_LEAD = null;

/* The real trade shown on the trade page. `date` is the day it happened, Eastern time. The band reads BREAKING that day only,
   then BIG TRADE, and it goes away after 30 days. Set to null to hide it. */
const FEATURED_TRADE = {
  date: 'December 29, 2026',
  source: 'ESPN',
  url: 'https://www.espn.com/nba/story/_/id/50911368',
  photos: [['GS', 'Anthony Davis'], ['WSH', 'Draymond Green']],
  gets: {
    GS: ['Anthony Davis'],
    WSH: ['Draymond Green', 'Kristaps Porzingis', 'Moses Moody', '2032 1st (unprotected)'],
  },
};

/* The one rule for the word BREAKING, anywhere on the site: the trade happened in the last 24 hours. `when` is a time like
   '2026-12-17T15:00-05:00', or just a day, which counts from midnight Eastern. '' means don't show it. */
function tradeBand(when, now = Date.now()) {
  const day = /T\d/.test(when) ? 0 : Date.parse(`${when} 00:00:00 GMT-0400`), age = (now - (day || Date.parse(when))) / 36e5;
  return !(age >= 0) || age > 30 * 24 ? '' : age < 24 ? 'BREAKING' : 'BIG TRADE';
}

/* Use your own photo at the top of a team page. Put the file in site/dist/photos/, then add a line like:
     TOR: { src: 'photos/raptors.jpg', credit: 'Photo: Your Name' }, */
const TEAM_PHOTOS = {
};

/* Paid spots on team pages. They always show the words "Paid partnership". Example:
     TOR: { name: 'Sponsor name', text: 'One short line.', url: 'https://example.com' }, */
const TEAM_SPONSORS = {
};
