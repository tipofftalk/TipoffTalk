# Photos you can use

Last checked: December 29, 2026. This is a plain guide, not legal advice. Before money changes hands (a sponsor, merch, a paid post), have a lawyer look at it once.

## Where you stand today

The headshots, team logos and ESPN game photos on the site aren't licensed for a business. Nothing on the live pages has changed.

`site/dist/data/photos.json` lists 50 real game photos from Wikimedia Commons that you can use for free, even to make money, if you follow the rules below. No picture has been copied into the project yet. The list has the photographer, licence, link and credit line for each one.

## The two licences

**CC BY** (20 of the 50). You can use it, sell with it and edit it. You have to:
- name the photographer
- link to the photo's page and to the licence
- say if you changed it ("Cropped" or "Edited")
- never make it sound like the photographer backs you

**CC BY-SA** (30 of the 50). All of the above, plus share-alike. If you edit the photo and post the result, that picture goes out under the same licence, so anyone can reuse it, even other pages. Putting your text on it, cutting the player out or changing the colours counts as an edit. A plain crop might too.

**So:** for Make a graphic, use CC BY photos. Keep CC BY-SA photos for the site, shown as they are or just cropped.

The licence can't be taken back for a copy you already have, but a photo page can change or disappear. Save a screenshot of the page on the day you download the photo.

## How to write the credit

Copy the `credit` line and add what you changed:

> Photo: Erik Drost, CC BY 4.0, via Wikimedia Commons. Cropped

- **On the site:** next to the photo, every time it appears. The credit links to the photo page, the licence name links to the licence.
- **On a graphic:** small but readable on the picture itself, because pictures get saved without their caption.
- **On Instagram:** in the caption too, with the photo link. Don't hide it in a comment.
- The older (2.0) licences also ask for the photo's title if it has one. The link to the photo page covers that online.

## What the licence does not cover

It only covers the photographer's rights. It doesn't cover:

- **The player.** He controls the use of his own name and face in advertising. A photo on a news post or stats page is one thing. The same photo in a sponsored post, on merch, or anywhere that looks like he backs a brand needs his permission. [What the right of publicity is](https://www.law.cornell.edu/wex/publicity).
- **Team names, logos and uniforms.** Those belong to the teams and the NBA. A jersey showing in a game photo is different from using a logo to sell something.
- **The NBA's own rules.** Fans took many of these from their seats. Ask the lawyer whether the league's ticket terms matter for a business.

Wikimedia says the same thing: [checking these other rights is on the person using the photo](https://commons.wikimedia.org/wiki/Commons:Non-copyright_restrictions).

**Simple rule: never use any of these photos in a paid partnership.**

## Check the jersey

`jersey` is the team in the photo. A lot of guys have moved. LeBron is in a Lakers jersey, Giannis in a Bucks jersey, Harden and Kyrie in Nets jerseys. Compare `jersey` to his team today before using it, and if they don't match, say the year.

`ALLSTAR` means he's in an All-Star jersey (Curry and LaMelo).

## Who we don't have

No usable photo: **Cooper Flagg, Paolo Banchero, Chet Holmgren, De'Aaron Fox, Anthony Davis.** Flagg and Banchero only have college, high school or crowd shots.

We left out some great Wizards home game photos of Davis, Trae Young, AJ Dybantsa and Karl-Anthony Towns. They're on Commons under All-Pro Reels with a free licence, but the file itself names a Washington Times photographer. All-Pro Reels can say in writing whether they're really free to use. Worth one message.

## Where pages buy NBA photos

Prices depend on your size and use, so ask for a quote. Tell them you're a business, the photos go on Instagram and a website, and some posts are sponsored.

- [Imagn](https://imagn.com/). USA TODAY's sports photo service. Says it sells anything from one photo to thousands.
- [AP Newsroom](https://newsroom.ap.org/). The Associated Press.
- [Getty Images](https://www.gettyimages.com/). Its [rules page](https://www.gettyimages.com/collection-restrictions) says NBA photos need approval first, so talk to a person, don't just check out.
- [IMAGO](https://connect.imago-images.com/en/licensed-sports-images-for-creators-publishers-and-communities). Has a page for creators and small publishers. Covers basketball. Ask if today's NBA games are included.

What they sell is almost always **editorial** use, which means news and commentary. Ads and sponsored posts need a separate deal. Ask for the answer to that in writing.

**The cheaper route:** message the photographers already on this list. Erik Drost shoots Cavs games, All-Pro Reels shoots Wizards games, Peter Zhan shot a Clippers and Jazz game in November. Ask about new photos and a direct licence without share-alike.

## Adding a photo

1. Open the photo's own page on Commons. The licence must be CC BY, CC BY-SA, CC0 or public domain.
2. Check who took it. Good: "Own work" by someone with other game photos, or a Flickr account that belongs to the photographer. Bad: a news agency, a team, the NBA, a TV screenshot, or a small file with no camera details.
3. Look at it. Right player, sharp, and note the jersey.
4. Add it to `photos.json` with every field, then run `npm test`.
