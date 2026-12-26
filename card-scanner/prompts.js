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
sure: false if you are unsure of the year, set or insert.
guess: sports, entertainment and other games only: your rough guess of what this exact version sells for ungraded, as [low, high] in US dollars. Most base cards and unnumbered inserts sell for $1 to $5 even for superstars.`;

  const EXAMPLES = `{"q":[52,60,310,44,335,372,80,395],"game":"pokemon","name":"Mewtwo","number":"51/108","set":"XY Evolutions","insert":"","parallel":"","serial":"","tags":"","code":"","hp":"130","lang":"EN","finish":"normal","slab":"","note":"","sure":true,"guess":null}
{"q":[360,40,610,28,640,350,385,370],"game":"sports","name":"Shohei Ohtani","number":"","set":"2025 Topps Chrome","insert":"Power Players","parallel":"","serial":"","tags":"","code":"","hp":"","lang":"EN","finish":"","slab":"","note":"","sure":true,"guess":[2,5]}`;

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

  const price = (cards, today) => `You are pricing trading cards for a collector. Search the web for what each card below actually sells for, then report it.

Today is ${today}. Cards:
${cards.map((c, i) => `${i + 1}. ${JSON.stringify(c)}`).join("\n")}

How to search: start with the name, set, insert and number plus "sportscardspro" (or "pricecharting" for Disney, entertainment and game cards), then the same words plus "sold" or "sportscardinvestor" if you still need sales. About two searches a card.

Rules:
- Only count the same card: same year, set, insert, parallel and card number, and ungraded unless slab gives a grade. An empty parallel means the plain version. Numbered or coloured parallels go under versions and graded copies under graded, never under sales.
- sales are completed sales only. Listings still for sale go under asks. A price guide's current ungraded value goes under guides; if two guide pages disagree, list both.
- Copy prices, dates and addresses exactly from the search results. Leave out anything you did not see there. Never fill in a price from memory, and ignore news about record sales of other versions.
- If details are missing or look wrong, use the search results to work out the right card and put it in card. A card given only as typed was typed in by the collector.

Reply with only JSON: one object per card, each on its own line, with no other text before or after:
{"n":1,"match":"exact","card":{"game":"sports","name":"","set":"","insert":"","parallel":"","number":""},"guides":[{"price":3.05,"site":"SportsCardsPro","url":"https://..."}],"sales":[{"price":1.64,"cur":"USD","date":"2025-08-02","url":"https://..."}],"asks":[{"price":2.5,"cur":"USD","url":"https://..."}],"versions":[{"name":"Gold Refractor /50","price":247.69}],"graded":[{"name":"PSA 10","price":45.5}],"why":""}
match: "exact" if the prices are for this very card, "close" if they are for a near neighbour, "none" if you found no price.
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
  return { read, second, back, price, reader };
})();
if (typeof module !== "undefined") module.exports = Prompts;
