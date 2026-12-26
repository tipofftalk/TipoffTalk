#!/usr/bin/env python3
"""Download today's TCGplayer prices (via tcgcsv.com) into one compact prices.json.

Usage: python3 build_prices.py [cache_dir]
Raw downloads are cached in cache_dir, so delete it to force fresh prices.
"""
import json, os, re, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, ".cache")
BASE = "https://tcgcsv.com"
CATEGORIES = {3: "EN", 85: "JP", 71: "LO"}  # Pokemon English and Japanese, Disney Lorcana
# Printing names, stored as an index to keep the file small.
FINISHES = []


def get(url, name=None):
    path = os.path.join(CACHE, name) if name else None
    if path and os.path.exists(path):
        return open(path, encoding="utf-8").read()
    for attempt in range(4):
        r = subprocess.run(["curl", "-sSL", "--fail", "-m", "60", "-A", "price-snapshot/1.0", url],
                           capture_output=True, text=True)
        if r.returncode == 0:
            if path:
                with open(path, "w", encoding="utf-8") as f:
                    f.write(r.stdout)
            time.sleep(0.1)
            return r.stdout
        time.sleep(2 ** attempt)
    raise RuntimeError(f"{url}: {r.stderr.strip()}")


def finish_id(name):
    if name not in FINISHES:
        FINISHES.append(name)
    return FINISHES.index(name)


def main():
    os.makedirs(CACHE, exist_ok=True)
    sets, cards, failed = [], [], []
    for cat, lang in CATEGORIES.items():
        groups = json.loads(get(f"{BASE}/tcgplayer/{cat}/groups", f"{cat}-groups.json"))["results"]

        def fetch(g):
            gid = g["groupId"]
            try:
                return (g, json.loads(get(f"{BASE}/tcgplayer/{cat}/{gid}/products", f"{cat}-{gid}-products.json"))["results"],
                        json.loads(get(f"{BASE}/tcgplayer/{cat}/{gid}/prices", f"{cat}-{gid}-prices.json"))["results"])
            except Exception as e:  # keep going, report at the end
                failed.append(f"{lang} {g['name']}: {e}")
                return None

        with ThreadPoolExecutor(4) as pool:
            results = [r for r in pool.map(fetch, groups) if r]
        for g, products, prices in results:
            by_product = {}
            for p in prices:
                if p.get("marketPrice") or p.get("lowPrice") or p.get("midPrice"):
                    by_product.setdefault(p["productId"], []).append(
                        [finish_id(p["subTypeName"]), p.get("marketPrice") or 0, p.get("lowPrice") or p.get("midPrice") or 0])
            si = len(sets)
            count = 0
            for p in products:
                ext = {e["name"]: e["value"] for e in p.get("extendedData", [])}
                if "Number" not in ext and "HP" not in ext and "Card Type" not in ext:
                    continue  # sealed product, not a single card
                number = ext.get("Number", "").strip()
                name = p["name"]
                if number:  # "Mewtwo - 51/108" -> "Mewtwo"
                    plain = r"/".join(r"0*" + re.escape(part.lstrip("0") or "0") for part in number.split("/"))
                    name = re.sub(r"\s*-\s*" + plain + r"(?=\s|$)", "", name)
                cards.append([p["productId"], si, name.strip(), number, ext.get("Rarity", ""),
                              ext.get("HP", ""), by_product.get(p["productId"], [])])
                count += 1
            sets.append([g["name"], g.get("abbreviation") or "", lang, (g.get("publishedOn") or "")[:4], count])

    updated = get(f"{BASE}/last-updated.txt").strip()
    fx = json.loads(get("https://api.frankfurter.app/latest?from=USD&to=CAD"))
    out = {"updated": updated, "cad": fx["rates"]["CAD"], "cadDate": fx["date"],
           "finishes": FINISHES, "sets": sets, "cards": cards}
    path = os.path.join(HERE, "prices.json")
    with open(path, "w", encoding="utf-8") as f:
        f.write('{"updated":%s,"cad":%s,"cadDate":%s,"finishes":%s,"sets":%s,"cards":[\n' % tuple(
            json.dumps(out[k], ensure_ascii=False, separators=(",", ":")) for k in ("updated", "cad", "cadDate", "finishes", "sets")))
        f.write(",\n".join(json.dumps(c, ensure_ascii=False, separators=(",", ":")) for c in cards))
        f.write("\n]}\n")
    priced = sum(1 for c in cards if c[6])
    print(f"{len(sets)} sets, {len(cards)} cards, {priced} priced, {os.path.getsize(path)/1e6:.1f} MB, prices from {updated}")
    for f_ in failed:
        print("FAILED", f_)


if __name__ == "__main__":
    main()
