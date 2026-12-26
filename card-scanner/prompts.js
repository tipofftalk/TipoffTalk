// Everything the page asks Claude. Kept apart so it can be tested outside the page.
const Prompts = (() => {
  const FIELDS = `game: "pokemon", "lorcana", "sports" (any sport), "entertainment" (Topps, Panini or Upper Deck cards of Disney, Marvel, Star Wars and similar, including Disney Neon and Chrome Disney), or another game's name.
name: the player, character or card name in English. For Pokémon keep the suffix (V, VMAX, VSTAR, ex, EX, GX). For Lorcana use "Character - Version".
number: the card number as printed (like 51/108, TG05/TG30, SWSH048, PP-25 or 150). Sports and Disney cards usually print it only on the back. If you cannot read it, use "" and never guess.
set: for sports and entertainment cards, the year and product, like "2025 Topps Chrome" or "2026 Topps Disney Neon". For games, the set name.
insert: sports and entertainment only, the insert or subset name, like "Power Players" or "Neon Villains", or "" for an ordinary base card.
parallel: sports and entertainment only, the parallel, like "Gold Refractor" or "Green /199", or "" for the plain version. Name one only if you can see it: an unusual border colour, a refractor pattern, or a stamped number. Shiny inserts are usually just the plain insert.
serial: a stamped number like "12/50", else "".
tags: any of "autograph", "relic", "rookie" that you can see, joined with commas, else "".
code: for Pokémon, the short set code printed beside the number on newer cards (like PRE or OBF), else "".
hp: Pokémon hit points, else "".
lang: "EN", "JP" or the language.
finish: games only: "normal", "holo", "reverse" (foil everywhere except the picture) or "1st" (a 1st Edition stamp).
slab: grader and grade if it is in a graded case, like "PSA 10", else "".
note: anything else that changes which version it is, such as "shadowless", "Prize Pack stamp" or "photo variation", else "".
text: sports and entertainment only, any other words you can read on the card, such as an insert title, logo or small print, up to 15 words, else "".
sure: false if you are unsure of the year, set or insert.`;

  const EXAMPLES = `{"q":[52,60,310,44,335,372,80,395],"game":"pokemon","name":"Mewtwo","number":"51/108","set":"XY Evolutions","insert":"","parallel":"","serial":"","tags":"","code":"","hp":"130","lang":"EN","finish":"normal","slab":"","note":"","text":"","sure":true}
{"q":[360,40,610,28,640,350,385,370],"game":"sports","name":"Shohei Ohtani","number":"","set":"2025 Topps Chrome","insert":"Power Players","parallel":"","serial":"","tags":"","code":"","hp":"","lang":"EN","finish":"","slab":"","note":"","text":"Topps Chrome, Power Players, Dodgers","sure":true}`;

  const read = tiles => `You are reading trading cards in a photo so each one can be priced. They may be Pokémon or other game cards, sports cards, or Disney and other entertainment cards.
Image 1 is the whole photo.${tiles ? " Images 2 to 5 are closer views of its top-left, top-right, bottom-left and bottom-right parts (they overlap); use them to read the small print." : ""}

Find every card whose front is at least half visible, in reading order, and work out exactly which card each one is.
For game cards, the collector number at the bottom matters most. Many are reprinted in later sets that look like the originals (Evolutions looks like Base Set), so check the number, HP and copyright line before naming the set.
For sports and entertainment cards, the front rarely shows the year. Work it out from the design, logos, team and any small print, and set sure to false when two years or products would fit.

Reply with one JSON object per line, one line per card, and nothing else, like these:
${EXAMPLES}

q: the card's corners in image 1, going top-left, top-right, bottom-right, bottom-left of the card itself, each as 0 to 1000 of the image's width (x) and height (y).
${FIELDS}`;

  const second = list => `Each image is one card cropped from a photo, in this order. Decide which listed version each card is. Look at the collector number, set symbol, copyright line, foil pattern and any stamp or missing shadow beside the picture frame. Prefer the ordinary version unless you can see what makes it special.

${list}

Reply with one JSON object per line and nothing else, using the image number:
{"image":1,"id":12345,"number":"51/108","finish":"normal","certain":true}
id is 0 if none of the listed versions fits. finish is "normal", "holo", "reverse" or "1st". certain is false if the photo is too blurred to tell.`;

  const back = seen => `Image 1 is the front of a trading card. Image 2 is a photo of its back. From the front alone it was read as ${JSON.stringify(seen)}.
Use the back to correct that: the card number, the copyright year, the product and insert name, and any small code or "refractor" wording that names the parallel.

Reply with one JSON object and nothing else, in this shape:
${EXAMPLES.split("\n")[1].replace(/"q":\[[^\]]*\],/, "")}

${FIELDS}`;

  const backs = (fronts, tiles) => `Image 1 is a photo of the fronts of some trading cards. Image 2 is a photo of the backs of the same cards, so they may be in a different order (turning a binder page over swaps left and right).${tiles ? " Images 3 to 6 are closer views of image 2: top-left, top-right, bottom-left and bottom-right." : ""}
From the fronts alone, the cards were read as:
${fronts.map(([n, f]) => `${n}. ${JSON.stringify(f)}`).join("\n")}

Match each back to its front by the name, team and text printed on it. Then use the back to correct the details: the card number, the copyright year, the product and insert name, and any wording that names the parallel.

Reply with one JSON object per line and nothing else, one for each back you can match, with n as the number in the list above:
${EXAMPLES.split("\n")[1].replace(/"q":\[[^\]]*\]/, '"n":1')}

${FIELDS}`;

  const price = (card, today, { front, back, again } = {}) => `You are pricing one trading card for a collector. Work out exactly which card it is, then search the web for what it actually sells for.

Today is ${today}. The card, as first read from a photo:
${JSON.stringify(card)}
${front ? `Image 1 is a photo of its front${back ? " and image 2 is its back" : ""}. Trust what you can see there over the text above, which may have the year, set or insert wrong.\n` : ""}${again ? "A first search found no price, so try other wordings: the card's set checklist, the name with just the year and product, the insert name alone, and the price guide's page for the whole set.\n" : ""}
1. Identify it. If the card number is missing or anything is unsure, search for the name, year and insert with "checklist" or "sportscardspro" until you know the product, insert and card number.
2. Price it. Search the name, set, insert and number plus "sportscardspro" (or "pricecharting" for Disney, entertainment and game cards), then the same words plus "sold" or "sportscardinvestor". Keep searching until you have at least three sales or a price guide value, or have tried five searches.

Rules:
- Only count the same card: same year, set, insert, parallel and card number, and ungraded unless slab gives a grade. An empty parallel means the plain version. Numbered or coloured parallels go under versions and graded copies under graded, never under sales.
- sales are completed sales only. Listings still for sale go under asks. A price guide's current ungraded value goes under guides; if two guide pages disagree, list both.
- Copy prices, dates and addresses exactly from the search results. Leave out anything you did not see there. Never fill in a price from memory, and ignore news about record sales of other versions.
- If this version has no price but other versions of the same card do, still list those under versions.
- A card given only as typed was typed in by the collector.

Reply with only one JSON object, with no other text before or after:
{"match":"exact","sure":true,"doubt":"","card":{"game":"sports","name":"","set":"","insert":"","parallel":"","number":""},"guides":[{"price":3.05,"site":"SportsCardsPro","url":"https://..."}],"sales":[{"price":1.64,"cur":"USD","date":"2025-08-02","url":"https://..."}],"asks":[{"price":2.5,"cur":"USD","url":"https://..."}],"versions":[{"name":"Gold Refractor /50","price":247.69}],"graded":[{"name":"PSA 10","price":45.5}],"why":""}
match: "exact" if the prices are for this very card, "close" if they are for a near neighbour, "none" if you found no price for it.
sure: true if you are confident which card and version this is after searching. If not, doubt says in one short plain sentence what to look at on the card to settle it, such as "Tilt it: a rainbow shine means it is the Refractor."
sales: up to 8, newest first. versions: up to 8 other ungraded parallels of this same card with a price you saw, cheapest first, and including the plain version when this card is a parallel. All prices in guides, versions and graded are US dollars.
why: one short plain sentence telling the collector why this card is worth little or a lot, such as how common the insert is.`;

  // Pulls complete JSON objects out of a growing answer, however it is laid out.
  const reader = onObject => {
    let used = 0;
    return raw => {
      const text = raw.replace(/<\/?cite[^>]*>/g, "");
      for (;;) {
        const start = text.indexOf("{", used); if (start < 0) return;
        let depth = 0, str = false, end = -1;
        for (let i = start; i < text.length; i++) {
          const ch = text[i];
          if (str) { if (ch === "\\") i++; else if (ch === '"') str = false; else if (ch === "\n") break; }
          else if (ch === '"') str = true;
          else if (ch === "{") depth++;
          else if (ch === "}" && !--depth) { end = i; break; }
        }
        if (end < 0) { // unfinished, or broken: skip a broken line once a later one has started
          const next = text.indexOf("\n{", start); if (next < 0) return;
          used = next + 1; continue;
        }
        used = end + 1;
        let value; try { value = JSON.parse(text.slice(start, end + 1)); } catch { continue; }
        onObject(value);
      }
    };
  };
  return { read, second, back, backs, price, reader };
})();
if (typeof module !== "undefined") module.exports = Prompts;
