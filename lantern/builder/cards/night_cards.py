"""TONIGHT'S CHARACTER CARDS (Levi, 4 Dec 2026: "add to the daily automation that you create the character cards for the
day"; chosen: "The story's own picture"; his LST Master Card Maker, kept here in maker/).

    python3 lantern/builder/cards/night_cards.py [--since 2026-12-03] [--slug <night>] [--force] [--words <cards.json>]

For every published night (lantern/<slug>/night.json) from --since on that has no cards yet, it:
  1. reads the night's picture book (its STORY: the story's words and every picture with its description),
  2. asks the account's night-cards function (Claude) for the night's one to three character cards and which picture shows
     each one best (--words gives the words instead, for a test, so nothing is asked or spent),
  3. draws each card, front and back, in Levi's "fade" look (maker/build_fade.py front()/back(), Node Playwright through
     shoot.js) with that night's own picture,
  4. keeps them as lantern/<slug>/cards/NN-front.jpg / NN-back.jpg (548 x 748) and cards.json,
and then writes data/cards.json, the list of every night's cards the app and the website read (sorted by Old/New Testament
year, month, week and night). A night whose words cannot be had waits for the next run; nothing already made is redrawn.
Spends a little Anthropic credit (about a cent a night) through the function; the picture is the book's own."""
import argparse, base64, glob, hashlib, io, json, os, re, shutil, subprocess, sys, tempfile, urllib.error, urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]                       # lst-website
sys.path.insert(0, str(HERE / "maker"))
os.chdir(HERE / "maker")                     # the maker finds its fonts and logo beside it
import build_fade as BF                      # noqa: E402

TRAV = {"beau": "Beau the Brave", "scout": "Scout the Seeker", "willow": "Willow the Warm", "wren": "Wren the Wonderer"}
MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

def story_of(html):
    m = re.search(r"const STORY = (\{.*?\});\n", html, re.S)
    return json.loads(m.group(1)) if m else None

def strip(t):
    return re.sub(r"\s+", " ", re.sub(r"&[a-z#0-9]+;", " ", re.sub(r"<[^>]+>", " ", str(t or "")))).strip()

def ask_words(night, st, pics):
    url = os.environ.get("SUPABASE_URL", "").rstrip("/"); key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
    if not url or not key: raise RuntimeError("SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not set")
    story = "\n".join(strip(x) for b in st["beats"] if b.get("type") == "story" for x in (b.get("text") or []))
    body = {"title": night.get("title") or st.get("title"), "reference": night.get("scripture") or st.get("reference"),
            "traveler": TRAV.get(str(night.get("traveler") or "").lower(), str(night.get("traveler") or "")),
            "story": story, "pictures": [{"i": i, "alt": p["alt"]} for i, p in enumerate(pics)],
            "book": night.get("book"), "week": night.get("week"), "night": night.get("night")}
    req = urllib.request.Request(url + "/functions/v1/night-cards", data=json.dumps(body).encode(), method="POST",
                                 headers={"Authorization": "Bearer " + key, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=170) as r: j = json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"night-cards {e.code}: {e.read().decode(errors='replace')[:300]}")
    if not j.get("cards"): raise RuntimeError("no cards: " + str(j)[:200])
    return j["cards"]

def volume_of(book):
    b = int(book or 0)
    return ("nt", "New Testament", 2027) if b >= 13 else ("ot", "Old Testament", 2026)

def make(slug, words_file=None, force=False):
    d = ROOT / "lantern" / slug
    night = json.load(open(d / "night.json"))
    out = d / "cards"
    if (out / "cards.json").exists() and not force: return None
    page = d / (slug + ".html")
    if not page.exists(): print(f"  {slug}: no picture book yet - waits"); return None
    st = story_of(page.read_text(encoding="utf-8"))
    if not st: print(f"  {slug}: the picture book has no STORY - waits"); return None
    tmp = Path(tempfile.mkdtemp(prefix="cards-"))
    pics = []
    for b in st.get("beats", []):
        src = str(b.get("img") or "")
        m = re.match(r"data:image/(\w+);base64,(.*)$", src, re.S)
        if not m or b.get("forParent"): continue
        raw = base64.b64decode(m.group(2))
        # named by its own bytes: the maker keeps each prepared picture by file name (maker/art_ready), so a plain
        # pic-00 would hand every night the first night's picture
        f = tmp / f"pic-{len(pics):02d}-{hashlib.sha1(raw).hexdigest()[:16]}.{ 'png' if m.group(1) == 'png' else 'jpg'}"
        f.write_bytes(raw)
        pics.append({"file": str(f), "alt": strip(b.get("alt") or b.get("heading") or b.get("type"))})
    if not pics: print(f"  {slug}: no pictures in the book - waits"); shutil.rmtree(tmp); return None
    cards = json.load(open(words_file)) if words_file else ask_words(night, st, pics)
    week, nt = night.get("week"), night.get("night")
    made = []
    for i, w in enumerate(cards[:3], 1):
        pi = w.get("picture"); pi = pi if isinstance(pi, int) and 0 <= pi < len(pics) else 0
        s = w.get("stats") or {}
        c = {"n": i, "pic": pi, "numtxt": f"{i} of {len(cards[:3])}", "name": w["name"], "tag": str(w.get("tag") or "").upper(), "kind": w.get("kind") or "hero",
             "stats": {k.upper(): max(1, min(10, int(s.get(k, 5)))) for k in ("courage", "wisdom", "compassion", "curiosity")},
             "foot": f"WEEK {week} · NIGHT {nt}" if week and nt else night.get("publish_date", ""),
             "quote": w.get("quote", ""), "scripture": w.get("scripture", ""), "travels": w.get("travels", ""),
             "lesson": w.get("lesson", ""), "ask": w.get("ask", ""), "guide": False, "whole": True, "art": pics[pi]["file"]}
        la = library_art(w["name"]) if c["kind"] in ("angel", "guide") else None
        if la: c.update(art=la["sheet"], art_cut=la["front"], art_cut_back=la["back"], whole=False)   # kept art, cut out, never one of the night's pictures
        for side, html in (("front", BF.front(c)), ("back", BF.back(c))):
            (tmp / f"{i:02d}-{side}.html").write_text(f"<!doctype html><meta charset=utf-8><style>{BF.FONT_CSS}{BF.CSS}</style>{html}", encoding="utf-8")
        made.append(c)
    r = subprocess.run(["node", str(HERE / "shoot.js"), str(tmp)], capture_output=True, text=True)
    if r.returncode not in (0, 3): print(f"  {slug}: could not draw the cards ({r.stdout.strip()[:200]} {r.stderr.strip()[:200]}) - waits"); shutil.rmtree(tmp); return None
    if r.returncode == 3: print(f"  {slug}: {r.stdout.strip()} (kept, words shrunk to their smallest)")
    from PIL import Image
    out.mkdir(exist_ok=True)
    for c in made:
        for side in ("front", "back"):
            im = Image.open(tmp / f"{c['n']:02d}-{side}.png").convert("RGB").resize((548, 748), Image.LANCZOS)
            im.save(out / f"{c['n']:02d}-{side}.jpg", "JPEG", quality=86, optimize=True, progressive=True)
    vid, vname, year = volume_of(night.get("book"))
    rec = {"date": night.get("publish_date"), "slug": slug, "title": night.get("title"), "scripture": night.get("scripture"),
           "book": night.get("book"), "week": week, "night": nt, "volume": vid, "volumeName": vname, "year": year,
           "month": MONTHS[(int(night.get("book") or 1) - 1) % 12],
           "cards": [{"n": c["n"], "name": c["name"], "kind": c["kind"], "tag": c["tag"], "stats": c["stats"], "quote": c["quote"],
                      "scripture": c["scripture"], "travels": c["travels"], "lesson": c["lesson"], "ask": c["ask"], "picture": c["pic"],
                      "front": f"lantern/{slug}/cards/{c['n']:02d}-front.jpg", "back": f"lantern/{slug}/cards/{c['n']:02d}-back.jpg"} for c in made]}
    json.dump(rec, open(out / "cards.json", "w"), ensure_ascii=False, indent=1)
    shutil.rmtree(tmp)
    print(f"  {slug}: {len(made)} card(s): " + ", ".join(c["name"] for c in made))
    return rec

LIBRARY = HERE / "maker" / "raw" / "library.json"
def library_art(name):
    """Art kept for a character the picture books rarely show (maker/raw/library.json): the sheet, a ready cut-out, a head for the back."""
    try: lib = json.load(open(LIBRARY, encoding="utf-8"))
    except Exception: return None
    n = str(name or "").lower()
    for e in lib:
        if any(m in n for m in e.get("match", [])):
            return {k: str(LIBRARY.parent / e[k]) for k in ("sheet", "front", "back")}
    return None

def index():
    nights = []
    for f in sorted(glob.glob(str(ROOT / "lantern" / "*" / "cards" / "cards.json"))):
        try: nights.append(json.load(open(f)))
        except Exception: pass
    nights.sort(key=lambda n: n.get("date") or "")
    (ROOT / "data").mkdir(exist_ok=True)
    json.dump({"updated": nights[-1]["date"] if nights else "", "nights": nights}, open(ROOT / "data" / "cards.json", "w"), ensure_ascii=False, separators=(",", ":"))
    print(f"data/cards.json: {len(nights)} night(s), {sum(len(n['cards']) for n in nights)} card(s)")

def main():
    a = argparse.ArgumentParser()
    a.add_argument("--since", default="2026-12-03"); a.add_argument("--slug"); a.add_argument("--force", action="store_true")
    a.add_argument("--words"); a.add_argument("--limit", type=int, default=6)
    o = a.parse_args()
    todo = []
    for f in sorted(glob.glob(str(ROOT / "lantern" / "*" / "night.json"))):
        try: n = json.load(open(f))
        except Exception: continue
        slug = Path(f).parent.name
        if o.slug and slug != o.slug: continue
        if not o.slug and str(n.get("publish_date") or "") < o.since: continue
        if (Path(f).parent / "cards" / "cards.json").exists() and not o.force: continue
        todo.append((n.get("publish_date") or "", slug))
    for _, slug in sorted(todo)[: o.limit]:
        try: make(slug, o.words, o.force)
        except Exception as e: print(f"  {slug}: {e} - waits for the next run")
    index()

if __name__ == "__main__":
    main()
