#!/usr/bin/env python3
"""
THE WORLD TIMELINE LEARNS ON ITS OWN.

Three jobs, one script (JOB=tech, JOB=discoveries or JOB=studies):

  tech         every day: for each technology in the Technology for Good guide,
               look for what the world has learned lately about its effects on
               children, families and society, and add a dated, sourced note;
               and look for any new technology families should know about, and
               add a full card for it. Nothing is ever removed.

  deep         every day: the two technology cards whose parent's guide is oldest (never written first) are
               researched again with web search (Levi, 23 Nov 2026: "by developmental stages ... what experts say could
               happen ... from studies what is the best way to use it for kids at different development stages ... tools
               kids will need to know how to use when they are adults ... how this will help heavenly fathers work go
               forward ... Geneology and Family History Work and Temple Work ... prepare the world for our Savior Jesus
               Christ Second Coming"): stages (Babies & Toddlers 0-2 and the Lantern's six), studies, experts, future,
               work, ldsWork, each with sources; a card is looked at again after 45 days.

  discoveries  once a month: look for new archaeological, historical and
               scientific finds that bear on the Bible, the Book of Mormon and
               Christ, published recently, each with its source and an honest
               confidence label (confirmed / believed / debated). Hoaxes and
               claims with no credible source are left out.

  studies      several times a day until every event has one: for each event in
               the Study Library that has no in-depth study yet (the list is
               lantern/timeline-feed/events-index.json, exported from the
               timeline), write one - what happened, the world it happened in,
               why it matters, what the scriptures say, what the evidence shows
               with an honest label, what we can learn, a word for a child, a
               question for tonight - with web search and at least two sources
               that can be opened. Bedtime stories, the technology guide and
               the discoveries have their own studies and are skipped.

The guide's current copy is read from the account (table timeline_feed), the
model is asked - with web search - for additions only, the additions are
checked and merged, the version is bumped, and the result is written back to
the account and into lantern/timeline-feed/ in this repo (its history).

Secrets: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY. The model is Claude, asked through the app's `research`
function (lst-app supabase/functions/research), which holds the Claude key.
"""
import json, os, re, sys, time, datetime, html, subprocess, urllib.request, urllib.error, urllib.parse

JOB        = os.environ.get("JOB", "tech").strip()
MODEL      = os.environ.get("TIMELINE_WATCH_MODEL", "gpt-4.1").strip()
SB_URL     = os.environ.get("SUPABASE_URL", "").rstrip("/")
SB_KEY     = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "").strip()
OA_KEY     = os.environ.get("OPENAI_API_KEY", "").strip()
HERE       = os.path.dirname(os.path.abspath(__file__))
FEED_DIR   = os.path.join(HERE, "timeline-feed")
ROW        = {"tech": "tech", "parents": "tech", "deep": "tech", "signs": "signs", "asks": "signs", "discoveries": "discoveries", "findasks": "discoveries", "studies": "studies", "regions": "regions", "regionasks": "regions", "tribes": "tribes"}[JOB]
REGIONS_FILE = os.path.join(HERE, "..", "data", "regions.js")
TRIBES_FILE  = os.path.join(HERE, "..", "data", "tribes.js")
TRIBES_PER   = int(os.environ.get("TRIBES_PER_RUN") or "10")
INDEX_FILE = os.path.join(FEED_DIR, "events-index.json")
PER_RUN    = int(os.environ.get("STUDIES_PER_RUN") or "80")
SEED_FILE  = os.path.join(FEED_DIR, ROW + ".json")
TODAY      = datetime.date.today().isoformat()

def die(msg):
    print("timeline-watch: " + msg, file=sys.stderr); sys.exit(1)

def http(url, method="GET", body=None, headers=None, timeout=180):
    data = None if body is None else json.dumps(body).encode("utf-8")
    req = urllib.request.Request(url, data=data, method=method, headers=headers or {})
    if data is not None: req.add_header("Content-Type", "application/json")
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.status, r.read().decode("utf-8")

# ── the current copy ────────────────────────────────────────────────────────
def read_row():
    if not (SB_URL and SB_KEY): die("SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are missing")
    st, txt = http(SB_URL + "/rest/v1/timeline_feed?select=body&id=eq." + ROW,
                   headers={"apikey": SB_KEY, "Authorization": "Bearer " + SB_KEY})
    rows = json.loads(txt or "[]")
    body = rows[0]["body"] if rows else {}
    if not body.get("items") or int(body.get("version") or 0) < 1:
        with open(SEED_FILE, encoding="utf-8") as f: body = json.load(f)
        print("seeded from the repo copy, version", body.get("version"))
    elif isinstance(body.get("items"), list):
        merge_seed(body)
    return body

def merge_seed(body):
    """The repo's seed copy may have grown fields the account's copy never had (the
    age guide, harm, avoid, bless, ages...). Anything the account lacks is taken
    from the seed; nothing the account has is touched. Returns True if it changed."""
    try:
        with open(SEED_FILE, encoding="utf-8") as f: seed = json.load(f)
    except Exception:
        return False
    changed = False
    # a newer age guide in the seed (agesVersion; 23 Nov 2026: Babies & Toddlers plus the six Lantern stages) replaces the account's
    if int(seed.get("agesVersion") or 0) > int(body.get("agesVersion") or 0):
        for k in ("ages", "agesNote", "agesVersion"):
            if k in seed: body[k] = seed[k]
        changed = True
    for k, v in seed.items():
        if k in ("items", "version", "updated") or k in body: continue
        body[k] = v; changed = True
    mine = {it.get("id"): it for it in body["items"] if isinstance(it, dict)}
    for sit in seed.get("items") or []:
        if not isinstance(sit, dict) or not sit.get("id"): continue
        it = mine.get(sit["id"])
        if it is None:
            body["items"].append(sit); mine[sit["id"]] = sit; changed = True; continue
        for k, v in sit.items():
            if k == "learned" or k in it: continue
            it[k] = v; changed = True
    if changed:
        body["_seed_merged"] = TODAY
        print("took from the repo seed the fields the account's copy lacked")
    return changed

def write_row(body):
    st, txt = http(SB_URL + "/rest/v1/timeline_feed?on_conflict=id", method="POST",
                   body=[{"id": ROW, "body": body, "updated_at": datetime.datetime.utcnow().isoformat() + "Z"}],
                   headers={"apikey": SB_KEY, "Authorization": "Bearer " + SB_KEY, "Prefer": "resolution=merge-duplicates,return=minimal"})
    if st not in (200, 201, 204): die("could not write the row: HTTP %s %s" % (st, txt[:200]))
    with open(SEED_FILE, "w", encoding="utf-8") as f: json.dump(body, f, indent=1, ensure_ascii=False)

# ── the model, with web search ──────────────────────────────────────────────
def ask(instructions, prompt, searches=5):
    """Claude with web search, through the app's own `research` function (supabase/functions/research in lst-app),
    which holds the Claude key (Levi, 23 Nov 2026, chosen: "Claude, via the app"; the OpenAI key was refused from
    31 Oct 2026). Answers the first complete JSON object the model wrote."""
    if not (SB_URL and SB_KEY): die("SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY missing")
    body = {"instructions": instructions, "prompt": prompt, "max_searches": searches, "effort": "medium"}
    last = None
    for attempt in range(3):
        try:
            st, txt = http(SB_URL + "/functions/v1/research", method="POST", body=body,
                           headers={"Authorization": "Bearer " + SB_KEY, "apikey": SB_KEY}, timeout=420)
            res = json.loads(txt or "{}")
            if st != 200:
                if res.get("reason") == "no_credit":
                    raise NoCredits("Claude answered: no credit left. Add credit at console.anthropic.com (Billing) and run this job again.")
                if res.get("reason") == "key":
                    raise NoCredits("Claude refused the key (ANTHROPIC_API_KEY in the Supabase Edge Function secrets).")
                raise ValueError("research answered HTTP %s: %s" % (st, (res.get("error") or txt)[:300]))
            print("  research: %s searches, %s in / %s out tokens" % (res.get("searches"), (res.get("usage") or {}).get("input_tokens"), (res.get("usage") or {}).get("output_tokens")))
            out = res.get("text") or ""
            # the first complete JSON object in the answer; anything the model wrote after it is ignored
            out = re.sub(r"^\s*```(?:json)?|```\s*$", "", out.strip())
            start = out.find("{")
            if start < 0: raise ValueError("no JSON in the answer: " + out[:300])
            obj, _end = json.JSONDecoder().raw_decode(out[start:])
            if not isinstance(obj, dict): raise ValueError("the answer is not an object")
            return obj
        except NoCredits:
            raise
        except Exception as e:
            last = e; print("attempt", attempt + 1, "failed:", e); time.sleep(20 * (attempt + 1))
    raise RuntimeError("the model did not answer usably: %s" % last)   # one bad answer must not end a whole run

class NoCredits(Exception):
    """The Claude account has no credit left (or its key is refused): the whole run stops, plainly, rather than
    asking hundreds of times more. Whatever was written before is already in the account."""

TEXT_RULES = ("Write in plain, warm words a child of eight could follow, and a parent would trust. No hype, no fear-mongering, "
              "no politics. Every note must rest on a real, credible, recent source (a study, a government or medical body, a "
              "reputable news report) with a working URL. Never a law firm's, lawyer's or advertiser's page, a shop or a press release selling something. Never invent a source. If nothing credible and new was found, return empty lists. "
              "Faith framing: this is for families who believe technology is given by Heavenly Father so His work can go forward, "
              "and that the same tool can bless or harm. Keep that frame gentle and never preachy.")

# ── a trustworthy source (Levi, 7 Dec 2026, chosen from the morning list: "Clean up sources") ─────────────────
# A law firm's page that collects clients for a lawsuit, an ad or a shop is not a source a parent should be sent to,
# even when its facts are right: the note is left out and the model is asked for real reporting instead.
POOR_HOST = re.compile(r"(law(firm|yer|yers|group|office|offices)?\b|attorney|injury|legal|lawsuit|claims?\b|settlement|"
                       r"accident|sponsored|coupon|deals?\b|shop\b|store\b)", re.I)
def poor_source(url, source=""):
    try: host = urllib.parse.urlparse(url).hostname or ""
    except Exception: return True
    host = re.sub(r"^www\.", "", host.lower())
    if not host: return True
    if host.endswith((".gov", ".edu", ".int")) or (host.endswith(".org") and not POOR_HOST.search(host)): return False
    return bool(POOR_HOST.search(host.replace(".", " ").replace("-", " ")) or re.search(r"\blaw (firm|group|office)\b|attorneys?\b|injury lawyers?", str(source or ""), re.I))

def slug(s):
    s = re.sub(r"[^a-z0-9]+", "-", str(s or "").lower()).strip("-")
    return s[:40] or "item"

def clean_str(v, n=600):
    """Too long is cut at the last whole sentence (or word) that fits, never in the middle of a word (29 Nov 2026: "Membe")."""
    t = re.sub(r"\s+", " ", str(v or "")).strip()
    if len(t) <= n: return t
    cut = t[:n]; end = max(cut.rfind(". "), cut.rfind("! "), cut.rfind("? "))
    if end >= n // 2: return cut[:end + 1]
    sp = cut.rfind(" ")
    return (cut[:sp] if sp > 0 else cut).rstrip(",;:") + "..."

EVENT_STOP = {"with","from","that","this","their","they","about","after","into","over","more","than","have","what","when","where","which","will","first","new","news","children","child","kids","teens"}
def _event_words(t):
    w = set(re.findall(r"[a-z]{4,}", str(t or "").lower())) - EVENT_STOP
    return {x[:-1] if x.endswith("s") and len(x) > 4 else x for x in w}
def same_event(a, b):
    """Two milestones are one event when their titles share at least half their words (a word of four letters or
    more, plural or not) and their dates are within three weeks of each other."""
    wa, wb = _event_words(a.get("t")), _event_words(b.get("t"))
    if not wa or not wb or len(wa & wb) < 2 or len(wa & wb) / min(len(wa), len(wb)) < 0.5: return False
    try:
        da = datetime.date.fromisoformat(str(a.get("on"))[:10]); db = datetime.date.fromisoformat(str(b.get("on"))[:10])
        return abs((da - db).days) <= 21
    except Exception:
        return True

# The same finding twice (21 Dec 2026: this week the Delaware chatbot bill, a preschool routines study, a Michigan State study and
# the Australian teens' study were each saved twice, from another paper or under another technology): a note is a repeat when its
# link is already anywhere in the guide, or when, on the same technology within two weeks, it names the same people or places.
NOTE_ORG = {"americ","academ","pediat","psycho","associ","univer","nation","instit","health","medica","journa","common","sense","media","school","public"}
NOTE_STOP = {"the","a","an","in","on","at","for","and","but","new","big","large","researchers","scientists","doctors","study","studies","survey",
             "report","children","kids","teens","parents","families","us","u.s","this","that","these","they","some","most","many","more","one","two",
             "three","about","after","among","around","as","by","during","each","every","from","if","it","its","nearly","over","since","than","their",
             "there","those","when","while","with","almost","experts","testers","another","a"}
def _note_names(t):
    w = re.findall(r"\b[A-Z][A-Za-z.]{2,}", str(t or ""))
    return {x.lower().rstrip(".")[:6] for x in w if x.lower().rstrip(".") not in NOTE_STOP} - NOTE_ORG
def same_note(a, b, same_card):
    if a.get("url") and a.get("url") == b.get("url"): return True
    if not same_card: return False
    try:
        if abs((datetime.date.fromisoformat(str(a.get("on"))[:10]) - datetime.date.fromisoformat(str(b.get("on"))[:10])).days) > 14: return False
    except Exception:
        return False
    return len(_note_names(a.get("note")) & _note_names(b.get("note"))) >= 2
def repeated_note(items, it, n):
    return any(same_note(x, n, o is it) for o in items if isinstance(o, dict) for x in (o.get("learned") or []) if x is not n)

def clean_list(v, n=6, m=220):
    if not isinstance(v, list): return []
    return [clean_str(x, m) for x in v if clean_str(x, m)][:n]

# ── tech ────────────────────────────────────────────────────────────────────
def run_tech(body):
    items = body.get("items", [])
    ids = [it["id"] for it in items]
    listing = "\n".join("- %s (%s, %s): last noted %s" % (it["id"], it.get("name"), it.get("date"),
              max([n.get("on", "") for n in it.get("learned", [])] or ["never"])) for it in items)
    instructions = ("You keep a family guide called Technology for Good current. " + TEXT_RULES)
    prompt = ("Today is %s. Here are the technologies in the guide, with the date each was last noted:\n%s\n\n"
              "Do two things, using web search:\n"
              "1. NOTES: find what the world has learned in roughly the last 30 days about any of these technologies' effects on "
              "children, families, sleep, learning, safety, mental health or society - new studies, official warnings, new laws, "
              "notable events. At most 5 notes, each about one technology, each 1-3 sentences, each with a real source name and URL. "
              "Notes already in the guide from the last 30 days (never give one of these findings again, even told by another paper "
              "or for another technology): %s.\n"
              "2. NEW: if a genuinely new technology has come into wide family use in the last year that is NOT in the list "
              "(not a new version of one that is), give ONE full card for it. Fields: id (short slug), name, y (year, number), "
              "date (text), loc, lat, lng, em (a single emoji as an HTML numeric entity like &#128241;), what (one line), "
              "why (the deeper purpose, 2 sentences), builtOn (ids from the list above that had to exist first, 1-4), good (3), "
              "bad (2-3), dangers (2-3), kids (3 short rules), talk (one question for a parent to ask tonight), "
              "learned (one note with on, note, source, url). If nothing truly new, new_items is [].\n"
              "3. MILESTONES: the most important new milestones in roughly the last 30 days for any technology in the list, above all "
              "AI (a major new model or ability, a first in law or regulation, a new risk for children, a big adoption in schools or homes). "
              "Milestones already listed (never give one of these again, even from another source): %s. "
              "At most 3, each a real dated event with a source: tech (id from the list), on (YYYY-MM-DD), t (a short title), de (1-2 plain "
              "sentences), source, url. If none, milestones is [].\n\n"
              "Answer with JSON only, exactly: {\"notes\":[{\"tech\":\"id\",\"on\":\"YYYY-MM-DD\",\"note\":\"...\",\"source\":\"...\",\"url\":\"https://...\"}],"
              "\"new_items\":[{...}],\"milestones\":[{\"tech\":\"id\",\"on\":\"YYYY-MM-DD\",\"t\":\"...\",\"de\":\"...\",\"source\":\"...\",\"url\":\"https://...\"}]}") % (TODAY, listing,
              "; ".join("%s: %s" % (x.get("source"), str(x.get("note"))[:70]) for it2 in items for x in (it2.get("learned") or [])
                        if str(x.get("on", "")) >= (datetime.date.fromisoformat(TODAY) - datetime.timedelta(days=30)).isoformat()) or "none",
              "; ".join("%s (%s)" % (x.get("t"), x.get("on")) for it2 in items for x in (it2.get("milestones") or [])[-12:]) or "none yet")
    ans = ask(instructions, prompt)
    added_notes = 0; added_items = 0
    for n in [x for x in (ans.get("notes") or []) if isinstance(x, dict)][:5]:
        tid = str(n.get("tech", "")); it = next((x for x in items if x["id"] == tid), None)
        note = clean_str(n.get("note"), 500); url = clean_str(n.get("url"), 300); src = clean_str(n.get("source"), 120)
        if not it or not note or not re.match(r"^https?://", url): continue
        if poor_source(url, src): print("  note refused, not a trustworthy source:", url[:90]); continue
        cand = {"on": TODAY, "note": note, "source": src or "source", "url": url}
        if any(x.get("note") == note for x in it.get("learned", [])) or repeated_note(items, it, cand):
            print("  note left out, already in the guide:", url[:90]); continue
        it.setdefault("learned", []).append(cand); added_notes += 1
    for ni in [x for x in (ans.get("new_items") or []) if isinstance(x, dict)][:1]:
        nid = slug(ni.get("id") or ni.get("name"))
        if not nid or nid in ids or not clean_str(ni.get("name")): continue
        card = {"id": nid, "y": int(float(ni.get("y") or datetime.date.today().year)), "date": clean_str(ni.get("date"), 40) or str(datetime.date.today().year),
                "loc": clean_str(ni.get("loc"), 80), "lat": float(ni.get("lat") or 0), "lng": float(ni.get("lng") or 0),
                "em": ni.get("em") if re.match(r"^&#\d{2,7};$", str(ni.get("em") or "")) else "&#128161;",
                "name": clean_str(ni.get("name"), 60), "ev": "", "what": clean_str(ni.get("what"), 240), "why": clean_str(ni.get("why"), 500),
                "builtOn": [x for x in (ni.get("builtOn") or []) if x in ids][:4], "good": clean_list(ni.get("good")), "bad": clean_list(ni.get("bad")),
                "dangers": clean_list(ni.get("dangers")), "kids": clean_list(ni.get("kids"), 3, 140), "talk": clean_str(ni.get("talk"), 200),
                "learned": [], "added": TODAY, "modern": True}
        # the prompt asks for "one note", and the model sometimes answers with the
        # note itself rather than a list of one - both are taken
        learned = ni.get("learned") or []
        if isinstance(learned, dict): learned = [learned]
        for n in ([x for x in learned if isinstance(x, dict)] if isinstance(learned, list) else [])[:1]:
            url = clean_str(n.get("url"), 300)
            if re.match(r"^https?://", url): card["learned"].append({"on": TODAY, "note": clean_str(n.get("note"), 500), "source": clean_str(n.get("source"), 120) or "source", "url": url})
        if card["what"] and card["good"] and card["dangers"]:
            items.append(card); ids.append(nid); added_items += 1
    added_ms = 0
    every_ms = [x for it2 in items for x in (it2.get("milestones") or [])]
    for m in [x for x in (ans.get("milestones") or []) if isinstance(x, dict)][:3]:
        it = next((x for x in items if x["id"] == str(m.get("tech", ""))), None)
        url = clean_str(m.get("url"), 300); t = clean_str(m.get("t"), 90); on = clean_str(m.get("on"), 10)
        if not it or not t or not re.match(r"^https?://", url) or not re.match(r"^\d{4}-\d{2}-\d{2}$", on): continue
        if poor_source(url, m.get("source")): print("  milestone refused, not a trustworthy source:", url[:90]); continue
        # the same news told by another paper, or filed under another technology, is the same milestone (30 Nov 2026:
        # New York's chatbot-toy ban came in four times)
        if any(x.get("url") == url or x.get("t") == t or same_event(x, {"t": t, "on": on}) for x in every_ms): continue
        ms = {"on": on, "t": t, "de": clean_str(m.get("de"), 400), "source": clean_str(m.get("source"), 120) or "source", "url": url, "added": TODAY}
        it.setdefault("milestones", []).append(ms); every_ms.append(ms)
        added_ms += 1
    print("tech: %d notes, %d new technologies, %d milestones" % (added_notes, added_items, added_ms))
    return added_notes + added_items + added_ms

# ── RAISING KIDS WITH TECHNOLOGY: the parents' weekly guide ───────────────────
# Levi, 14 Dec 2026: "a tool that is so useful and good for parents to help arm them with the best information on how to go
# about using technology in the home and helping their kids learn it and the harms of it for the kids and what is great with it
# ... from our finding we get each week ... at all the developmental stages". Once a week (Mondays, inside the daily tech run,
# or when the last one is more than 7 days old) Claude reads what the scans found in the last 10 days (the notes and the
# milestones, each with its source) and writes the week for parents: a short summary, 3 to 6 points (what it means for your
# family, one thing to try this week, which ages, its sources), one tip for each of the seven stages and a dinner question.
# No web search: only what the scans already found and sourced, so it costs about a cent or two a week.
PARENT_KINDS = ("harm", "good", "teach", "home", "law")
PARENT_WEEKS = 12
def week_of(d):
    return (d - datetime.timedelta(days=d.weekday())).isoformat()

def parents_due(body):
    weeks = body.get("parents") if isinstance(body.get("parents"), list) else []
    last = (weeks[0] or {}).get("on", "") if weeks else ""
    today = datetime.date.today()
    if not last: return True
    if last >= week_of(today): return False
    return today.weekday() == 0 or last < (today - datetime.timedelta(days=7)).isoformat()

def run_parents(body, force=False):
    if not force and not parents_due(body): return 0
    items = [x for x in body.get("items", []) if isinstance(x, dict)]
    since = (datetime.date.today() - datetime.timedelta(days=10)).isoformat()
    found = []
    for it in items:
        for n in it.get("learned") or []:
            if isinstance(n, dict) and str(n.get("on", "")) >= since and n.get("note") and n.get("url"):
                found.append({"tech": it.get("name"), "id": it.get("id"), "on": n.get("on"), "text": n.get("note"), "source": n.get("source") or "source", "url": n.get("url")})
        for m in it.get("milestones") or []:
            if isinstance(m, dict) and str(m.get("added") or m.get("on") or "") >= since and m.get("url"):
                found.append({"tech": it.get("name"), "id": it.get("id"), "on": m.get("on"), "text": "%s. %s" % (m.get("t"), m.get("de") or ""), "source": m.get("source") or "source", "url": m.get("url")})
    found.sort(key=lambda x: str(x.get("on") or ""), reverse=True); found = found[:30]
    if len(found) < 2:
        print("parents: too little found in the last 10 days (%d); next week" % len(found)); return 0
    listing = "\n".join("%d. [%s, %s] %s (%s)" % (k, x["tech"], x["on"], x["text"], x["source"]) for k, x in enumerate(found))
    instructions = ("You write the weekly guide 'Raising Kids with Technology' for Little Scripture Travelers, a family scripture app "
                    "for Christian and Latter-day Saint parents of young children and teens. " + TEXT_RULES +
                    " Say God or Jesus, nothing only one church teaches.")
    prompt = ("Today is %s. These are this week's findings about technology and children, each already sourced:\n%s\n\n"
              "Write this week's guide for parents, from these findings only (do not search the web, never add a fact that is not in them):\n"
              "- intro: 2 short sentences, what parents most need to know this week, calm and hopeful.\n"
              "- points: 3 to 6, the most useful for a parent at home. Each: t (a headline under 80 letters), kind (one of: harm = a harm "
              "to watch for, good = something good it does for children, teach = how to help them learn it well, home = a home rule or "
              "habit, law = a new law or rule), stages (which of these ages it fits: 0-2, 3-5, 6-8, 9-11, 12-14, 15-17, 18+), means (1-2 "
              "sentences: what it means for your family), todo (one small thing to try this week, starting with a verb), n (the numbers "
              "of the findings it rests on). Weigh harms and goods honestly; when the research is early or mixed, say so.\n"
              "- stages: for EACH of the seven ages above, one practical tip (1-2 sentences) for a parent of a child that age this week, "
              "drawn from the findings where they fit, otherwise from well-established guidance (the American Academy of Pediatrics, "
              "the WHO), never invented numbers.\n"
              "- ask: one short question (under 20 words) a family could talk about at dinner, from a gospel point of view.\n\n"
              "Answer with JSON only: {\"intro\":\"...\",\"points\":[{\"t\":\"...\",\"kind\":\"harm\",\"stages\":[\"6-8\"],\"means\":\"...\","
              "\"todo\":\"...\",\"n\":[0]}],\"stages\":{\"0-2\":\"...\"},\"ask\":\"...\"}") % (TODAY, listing)
    try:
        ans = ask(instructions, prompt, searches=1)
    except NoCredits: raise
    except Exception as e:
        print("parents: skipped:", e); return 0
    points = []
    for p in [x for x in (ans.get("points") or []) if isinstance(x, dict)][:6]:
        t = clean_str(p.get("t"), 90); means = clean_str(p.get("means"), 400); todo = clean_str(p.get("todo"), 260)
        if not (t and means and todo): continue
        srcs = []
        for k in p.get("n") or []:
            try: k = int(k)
            except Exception: continue
            if 0 <= k < len(found) and not any(s["url"] == found[k]["url"] for s in srcs):
                srcs.append({"source": clean_str(found[k]["source"], 120), "url": found[k]["url"], "tech": found[k]["id"], "on": found[k]["on"]})
        if not srcs: continue      # every point rests on a sourced finding
        st = [x for x in (p.get("stages") or []) if x in STAGE_KEYS] or list(STAGE_KEYS)
        kind = p.get("kind") if p.get("kind") in PARENT_KINDS else "home"
        points.append({"t": t, "kind": kind, "stages": st, "means": means, "todo": todo, "sources": srcs[:4]})
    stages = {k: clean_str((ans.get("stages") or {}).get(k), 320) for k in STAGE_KEYS if clean_str((ans.get("stages") or {}).get(k), 320)}
    if len(points) < 2:
        print("parents: the answer had too few sourced points; next week"); return 0
    week = {"week": week_of(datetime.date.today()), "on": TODAY, "intro": clean_str(ans.get("intro"), 400), "points": points, "stages": stages}
    q = clean_ask(ans.get("ask"))
    if q: week["ask"] = q
    weeks = [w for w in (body.get("parents") if isinstance(body.get("parents"), list) else []) if isinstance(w, dict) and w.get("week") != week["week"]]
    body["parents"] = ([week] + weeks)[:PARENT_WEEKS]
    print("parents: the week of %s, %d points, %d stage tips" % (week["week"], len(points), len(stages)))
    return 1

# ── deep: a card's parent guide, by stage, with studies and experts ─────────
STAGE_KEYS = ["0-2", "3-5", "6-8", "9-11", "12-14", "15-17", "18+"]
DEEP_PER_RUN = int(os.environ.get("DEEP_PER_RUN") or "2")
def run_deep(body):
    items = [x for x in body.get("items", []) if isinstance(x, dict) and x.get("id")]
    due = sorted([x for x in items if not x.get("deep_on") or x.get("deep_on") < (datetime.date.today() - datetime.timedelta(days=45)).isoformat()],
                 key=lambda x: (x.get("deep_on") or "", -int(bool(x.get("modern")))))[:DEEP_PER_RUN]
    only = [x.strip() for x in (os.environ.get("DEEP_ONLY") or "").split(",") if x.strip()]
    if only:  # a card asked for by hand (Levi, 29 Nov 2026: finish the AI card), whatever its date
        due = [x for x in items if x["id"] in only]
    instructions = ("You write the parent's guide in a family guide called Technology for Good, for parents raising children in faith. " + TEXT_RULES +
        " Be accurate and current: rest every claim about effects on children on research or on the guidance of bodies such as the American "
        "Academy of Pediatrics, the World Health Organization, the U.S. Surgeon General, the American Psychological Association, peer-reviewed "
        "studies and reputable reporting on them, and say plainly when research is early or mixed. Name the real risks without alarm, and the "
        "real goods without hype; many of these tools are ones children will need as adults to do well.")
    done = 0
    for it in due:
        prompt = ("Today is %s. The technology: %s (%s). What it is: %s\nWhat the guide already says it can do to a child: %s\n\n"
            "Using web search, write the parent's guide for it, current as of today. Fields:\n"
            "- stages: an object with exactly these keys %s (babies and toddlers 0-2, early years 3-5, early elementary 6-8, late elementary "
            "9-11, early adolescence 12-14, teen 15-17, young adult 18+). Each 1-2 plain sentences: whether and how a child of that stage should "
            "use it, with what limits, and why (how a child that age grows).\n"
            "- studies: 2-5 findings from studies or official guidance about the best way for children to use it (or not), each {finding, source, url, on: YYYY-MM-DD or YYYY}.\n"
            "- experts: 2-4 things credible experts say could happen as it spreads, good or worrying, each {say, who, source, url}.\n"
            "- future: 2-4 skills with this technology a child will need as an adult to do well in work and life.\n"
            "- work: 2-4 ways this technology helps Heavenly Father's work go forward - spreading the gospel of Jesus Christ, the scriptures in "
            "every language, serving the poor and the sick, strengthening families. Words every Christian family could use.\n"
            "- ldsWork: 2-3 ways it helps, as members of The Church of Jesus Christ of Latter-day Saints understand it, family history work, temple "
            "work, the gathering of Israel and preparing the world for the Second Coming of the Savior. Only what Church leaders have taught (cite "
            "churchofjesuschrist.org or FamilySearch when you can); never predict dates. Always give at least 2, even for an old technology: think of "
            "how it helped the Saints gather, keep records, save their family's faces and stories, build temples or share the gospel (Levi, 14 Dec 2026).\n"
            "Answer with JSON only: {\"stages\":{...},\"studies\":[...],\"experts\":[...],\"future\":[...],\"work\":[...],\"ldsWork\":[...]}") % (
            TODAY, it.get("name"), it.get("date", ""), it.get("what", ""), "; ".join(it.get("harm") or it.get("dangers") or []), ", ".join(STAGE_KEYS))
        try:
            ans = ask(instructions, prompt, searches=6)
        except NoCredits:
            raise
        except Exception as e:
            print("deep:", it["id"], "skipped:", e); continue
        st = ans.get("stages") if isinstance(ans.get("stages"), dict) else {}
        stages = {k: clean_str(st.get(k), 400) for k in STAGE_KEYS if clean_str(st.get(k), 400)}
        studies = []
        for x in (ans.get("studies") or [])[:5]:
            if isinstance(x, dict) and clean_str(x.get("finding")) and re.match(r"^https?://", clean_str(x.get("url"), 300)):
                studies.append({"finding": clean_str(x.get("finding"), 400), "source": clean_str(x.get("source"), 120) or "source", "url": scrub_url(clean_str(x.get("url"), 300)), "on": clean_str(x.get("on"), 10)})
        experts = []
        for x in (ans.get("experts") or [])[:4]:
            if isinstance(x, dict) and clean_str(x.get("say")) and re.match(r"^https?://", clean_str(x.get("url"), 300)):
                experts.append({"say": clean_str(x.get("say"), 400), "who": clean_str(x.get("who"), 120), "source": clean_str(x.get("source"), 120) or clean_str(x.get("who"), 120), "url": scrub_url(clean_str(x.get("url"), 300))})
        if len(stages) < 5 or not studies:
            print("deep:", it["id"], "answer too thin, kept the old guide"); continue
        it["stages"] = stages; it["studies"] = studies; it["experts"] = experts
        # an empty part of a new answer never wipes out what the card already had
        for k, n, w in (("future", 4, 220), ("work", 4, 260), ("ldsWork", 3, 260)):
            v = clean_list(ans.get(k), n, w)
            if v or not it.get(k): it[k] = v
        it["deep_on"] = TODAY; done += 1
        print("deep:", it["id"], "written:", len(stages), "stages,", len(studies), "studies,", len(experts), "experts")
    print("deep: %d cards" % done)
    return done

# ── discoveries ─────────────────────────────────────────────────────────────
def run_discoveries(body):
    items = body.get("items", [])
    known = "\n".join("- %s (%s)" % (it.get("t"), it.get("url", "")) for it in items[-60:]) or "(none yet)"
    instructions = ("You keep a family list of new discoveries that bear on the Bible, the Book of Mormon and Jesus Christ. " + TEXT_RULES +
                    " Be honest about strength: 'confirmed' only when the find and its reading are widely accepted; 'believed' when the "
                    "evidence is good but not settled; 'debated' when serious scholars disagree. Leave out hoaxes, sensational claims and "
                    "anything without a credible source. Include finds that support scripture, and label fairly any that complicate it.")
    prompt = ("Today is %s. Already listed (do not repeat):\n%s\n\nUsing web search, find discoveries reported in roughly the last 45 days: "
              "archaeology (digs, inscriptions, seals, cities, tombs), manuscripts and texts, and scientific or historical findings, that bear on "
              "the Bible, the Book of Mormon, or the life of Jesus Christ. At most 8. For each give: id (short slug), t (title, plain), y (the year "
              "the thing itself dates from, as a number, negative for BC), date (text like 'c. 700 BC'), loc, lat, lng, em (one emoji as an HTML "
              "numeric entity), conf (confirmed | believed | debated), de (what was found, 2-3 sentences), gospel (why it matters for faith, 1-2 "
              "sentences, gentle), forkids (one sentence a child could follow), scripture (the King James references it bears on, like 'John 10:22-23; "
              "Luke 19:1-10', book chapter:verses joined by '; ', no chapter ranges, or empty when none truly fits), ask (ONE short question, under 20 words, a parent could ask the "
              "children at dinner about it, from a gospel point of view, hopeful and wondering; " + FIND_EDITION + "), source (name), url (https://...). "
              "Answer with JSON only: {\"items\":[...]}") % (TODAY, known)
    ans = ask(instructions, prompt)
    added = 0; urls = {it.get("url") for it in items}; ids = {it.get("id") for it in items}
    for d in (ans.get("items") or [])[:8]:
        url = clean_str(d.get("url"), 300); did = slug(d.get("id") or d.get("t"))
        if not re.match(r"^https?://", url) or url in urls or did in ids or not clean_str(d.get("t")): continue
        conf = d.get("conf") if d.get("conf") in ("confirmed", "believed", "debated") else "believed"
        try: y = int(float(d.get("y")))
        except Exception: y = 0
        items.append({"id": did, "t": clean_str(d.get("t"), 90), "y": y, "date": clean_str(d.get("date"), 40), "loc": clean_str(d.get("loc"), 80),
                      "lat": float(d.get("lat") or 0), "lng": float(d.get("lng") or 0),
                      "em": d.get("em") if re.match(r"^&#\d{2,7};$", str(d.get("em") or "")) else "&#127963;",
                      "conf": conf, "de": clean_str(d.get("de"), 600), "gospel": clean_str(d.get("gospel"), 400), "forkids": clean_str(d.get("forkids"), 200),
                      "source": clean_str(d.get("source"), 120) or "source", "url": url, "added": TODAY})
        # its verses, so a bedtime story on those verses shows it under Found by archaeologists (findsFor in the timeline; Levi, 15 Dec 2026)
        ref = clean_str(d.get("scripture"), 160)
        if re.match(r"^(?:[1-4] )?[A-Za-z][A-Za-z .']* \d+(?::[\d,\s-]+)?(?:; ?(?:(?:[1-4] )?[A-Za-z][A-Za-z .']* )?\d+(?::[\d,\s-]+)?)*$", ref): items[-1]["scripture"] = ref
        q = clean_ask(d.get("ask"))
        if q: items[-1]["ask"] = q
        urls.add(url); ids.add(did); added += 1
    print("discoveries: %d new" % added)
    return added + find_asks(items)

# A family question on every discovery (Levi, 10 Dec 2026, chosen from the morning list: "Talk about it on discoveries"),
# as the Signs of the Times notes have. Both editions see every discovery, so one question suits both.
FIND_EDITION = ("it must suit Christian and Latter-day Saint families alike: say God or Jesus, nothing only one church teaches")
def find_asks(items):
    """Writes the question for every discovery that has none yet (no web search: the find is given)."""
    todo = [it for it in items if isinstance(it, dict) and not it.get("ask")]
    if not todo: return 0
    instructions = ("You write for Little Scripture Travelers, a family scripture app for Christian and Latter-day Saint families with "
                    "young children. " + TEXT_RULES)
    added = 0
    for i in range(0, len(todo), 20):
        part = todo[i:i + 20]
        listing = "\n".join("%d. %s (%s). Found: %s Why it matters: %s" % (k, it.get("t"), it.get("date") or "", it.get("de"), it.get("gospel") or "")
                            for k, it in enumerate(part))
        prompt = ("For each numbered discovery below write ONE short question (under 20 words) a parent could ask the children at dinner about it, "
                  "from a gospel point of view, hopeful and wondering (what it shows about the people of the scriptures, how God kept His word, "
                  "what we can learn or do). Never claim more than the find shows. " + FIND_EDITION + ". Do not search the web.\n" + listing +
                  "\n\nAnswer with JSON only: {\"asks\":[{\"n\":0,\"ask\":\"...\"}]}")
        try:
            ans = ask(instructions, prompt, searches=1)
        except NoCredits: raise
        except Exception as e:
            print("find asks: part skipped:", e); continue
        for a in [x for x in (ans.get("asks") or []) if isinstance(x, dict)]:
            try: k = int(a.get("n"))
            except Exception: continue
            q = clean_ask(a.get("ask"))
            if 0 <= k < len(part) and q and not part[k].get("ask"): part[k]["ask"] = q; added += 1
    print("find asks: %d questions" % added)
    return added

# ── studies ─────────────────────────────────────────────────────────────────
STUDY_FIELDS = ("happened", "background", "matters", "scripture", "evidence", "learn", "child", "talk", "rise", "fall")
EMPIRE_CATS = ("empire", "world")   # the great powers: their studies also tell what led to the rise and what led to the fall
def needs_rewrite(ev, st):
    return ev.get("cat") in EMPIRE_CATS and not (st.get("rise") and st.get("fall"))

def scrub(t):
    """Prose for a parent, not a web page: the model's inline citations like
    ([site](https://...)) and markdown links come out; the sources list carries the links."""
    t = str(t or "")
    t = re.sub(r"\s*\(\[[^\]]*\]\([^)]*\)\)", "", t)
    t = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", t)
    t = re.sub(r"\s*\(\s*https?://[^)]*\)", "", t)
    t = re.sub(r"[*_#`]+", "", t)
    return re.sub(r"\s+", " ", t).strip()

def scrub_url(u):
    u = re.sub(r"[?&]utm_source=openai\b", "", str(u or ""))
    return u[:-1] if u.endswith("?") else u

def scrub_study(st):
    changed = False
    for f in STUDY_FIELDS:
        if f not in st: continue
        v = scrub(st.get(f))
        if v != st.get(f): st[f] = v; changed = True
    for src in st.get("sources") or []:
        if isinstance(src, dict):
            u = scrub_url(src.get("url"))
            if u != src.get("url"): src["url"] = u; changed = True
    return changed
CAT_ORDER = ["gospel", "bom", "church", "arch", "xian", "seeds", "scifaith", "faith", "empire", "famous", "world", "city", "war",
             "explore", "migrate", "trade", "lang", "pop", "freedom", "faithfree", "socfam", "child", "health", "socio", "prop",
             "work", "slave", "escape", "drugs", "counter", "disaster", "invent", "family"]

def study_one(ev):
    plain = lambda v: html.unescape(re.sub(r"<[^>]+>", "", str(v or "")))   # the index carries the page's own markup
    blocks = "\n".join("%s: %s" % (plain(b.get("l")), plain(b.get("t"))) for b in (ev.get("blocks") or []) if b.get("t"))
    instructions = ("You write in-depth studies for a family study library that sits beside a world timeline. " + TEXT_RULES +
                    " The reader is a parent, often a member of The Church of Jesus Christ of Latter-day Saints, who will teach a child from it. "
                    "Be accurate first. Where history and scripture meet, say plainly what is known, what is believed, and what is debated, "
                    "and never overstate. Use web search to check dates, names and claims, and to find sources a parent could open. "
                    "Write whole paragraphs, not lists. Do not use markdown, headings or bullet characters in any field.")
    prompt = ("Today is %s. Write the in-depth study for this event from the timeline's topic '%s':\n"
              "Title: %s\nWhen: %s (year %s)\nWhere / who: %s\nThe timeline's short note: %s\n%s\n\n"
              "Give these fields, each 1-3 paragraphs of plain prose unless told otherwise:\n"
              "happened - what happened, told well, 220-350 words;\n"
              "background - the world it happened in: what came before, who the people were, what daily life was like, 120-220 words;\n"
              "matters - why it matters, for the world and for a family of faith, 100-180 words;\n"
              "scripture - what the scriptures say that touches this event (Bible, Book of Mormon, Doctrine and Covenants, Pearl of Great Price), "
              "naming the passages, 80-160 words; if none touch it directly, say what principle in scripture speaks to it;\n"
              "evidence - what the historical, archaeological or scientific evidence shows, honestly, 100-200 words;\n"
              "conf - one word for how settled the event itself is as history: confirmed, believed, or debated;\n"
              "learn - what we can learn, 80-150 words;\n"
              "child - two or three sentences a child of six could follow;\n"
              "talk - one question a parent could ask a child tonight;\n"
              + (("rise - what led to this power's rise: the land, the leaders, the ideas, the luck and the choices that lifted it, "
                  "with the years, 200-350 words;\n"
                  "fall - what led to its fall or decline: the outside blows and the inside rot, pride, division, over-reach, "
                  "the loss of what made it, with the years, 200-350 words;\n") if ev.get("cat") in EMPIRE_CATS else "")
              + "sources - 2 to 4 real, openable https sources with name and url (encyclopedias, museums, universities, churchofjesuschrist.org, "
              "reputable histories). Never invent a URL. Put no links, citations or brackets inside the prose fields; the sources list is where links go.\n\n"
              "Answer with JSON only: {\"happened\":\"...\",\"background\":\"...\",\"matters\":\"...\",\"scripture\":\"...\",\"evidence\":\"...\","
              "\"conf\":\"...\",\"learn\":\"...\",\"child\":\"...\",\"talk\":\"...\","
              + ("\"rise\":\"...\",\"fall\":\"...\"," if ev.get("cat") in EMPIRE_CATS else "")
              + "\"sources\":[{\"name\":\"...\",\"url\":\"https://...\"}]}") % (
              TODAY, plain(ev.get("catName") or ev.get("cat")), plain(ev.get("t")), plain(ev.get("date")), ev.get("y"), plain(ev.get("meta")),
              plain(ev.get("de")), blocks)
    ans = ask(instructions, prompt)
    st = {}
    for f in STUDY_FIELDS:
        st[f] = scrub(ans.get(f))[:3000]
    st["conf"] = ans.get("conf") if ans.get("conf") in ("confirmed", "believed", "debated") else "believed"
    st["sources"] = []
    for src in (ans.get("sources") or [])[:4]:
        if not isinstance(src, dict): continue
        url = scrub_url(clean_str(src.get("url"), 300))
        if re.match(r"^https://[^\s\"'<>]+$", url):
            st["sources"].append({"name": clean_str(src.get("name"), 120) or url, "url": url})
    ok = len(st["happened"]) >= 600 and len(st["background"]) >= 200 and len(st["matters"]) >= 150 and len(st["learn"]) >= 120 and len(st["sources"]) >= 1
    if ev.get("cat") in EMPIRE_CATS: ok = ok and len(st["rise"]) >= 500 and len(st["fall"]) >= 500
    else: st.pop("rise", None); st.pop("fall", None)
    if not ok:
        print("  rejected (too thin or no source):", ev.get("key"), {f: len(st[f]) for f in STUDY_FIELDS}, len(st["sources"]))
        return None
    st["v"] = 1; st["on"] = TODAY; st["t"] = clean_str(plain(ev.get("t")), 120); st["cat"] = ev.get("cat")
    return st

def run_studies(body):
    with open(INDEX_FILE, encoding="utf-8") as f: index = json.load(f)
    items = body.setdefault("items", {})
    if not isinstance(items, dict): items = body["items"] = {}
    cleaned = sum(1 for st in items.values() if isinstance(st, dict) and scrub_study(st))   # studies written before the scrub
    if cleaned: print("studies: cleaned citations out of %d earlier studies" % cleaned); body["_seed_merged"] = TODAY
    todo = [ev for ev in index if ev.get("key") and (ev["key"] not in items or needs_rewrite(ev, items[ev["key"]]))]
    rank = {c: i for i, c in enumerate(CAT_ORDER)}
    todo.sort(key=lambda ev: (rank.get(ev.get("cat"), 99), ev.get("y") or 0))
    print("studies: %d of %d events still want a study; writing up to %d now" % (len(todo), len(index), PER_RUN))
    written = 0
    for ev in todo[:PER_RUN]:
        try:
            st = study_one(ev)
        except NoCredits: raise
        except Exception as e:
            print("  failed:", ev.get("key"), str(e)[:160]); continue
        if st:
            items[ev["key"]] = st; written += 1
            print("  wrote:", ev["key"], "-", st["t"], "(%d sources)" % len(st["sources"]))
            if written % 10 == 0:   # keep what is done so far, in case the run is cut off
                body["version"] = int(body.get("version") or 0) + 1; body["updated"] = TODAY; write_row(body)
    print("studies: %d written this run; %d still to go" % (written, len(todo) - written))
    return written

# ── the lands ───────────────────────────────────────────────────────────────
def run_regions(body):
    """The World, Place by Place: for each land in data/regions.js that has no long
    history yet (or an older one than REGIONS_V), write one: era by era from the
    earliest record to today, 1500-2500 words, with sources."""
    REGIONS_V = 1
    src = open(REGIONS_FILE, encoding="utf-8").read()
    m = re.search(r"window\.LST_REGIONS = (\{.*\});\s*$", src, re.S)
    tmp = os.path.join(FEED_DIR, "_regions.js"); open(tmp, "w", encoding="utf-8").write("const R=" + m.group(1) + ";console.log(JSON.stringify(R))")
    R = json.loads(subprocess.check_output(["node", tmp]).decode()); os.remove(tmp)
    items = body.setdefault("items", {})
    if not isinstance(items, dict): items = body["items"] = {}
    todo = [r for r in R["regions"] if not items.get(r["id"]) or int(items[r["id"]].get("v") or 0) < REGIONS_V]
    print("regions: %d of %d lands want a history" % (len(todo), len(R["regions"])))
    # a few lands a run (Levi, 6 Dec 2026, chosen from the morning list: "Turn on world regions", a few cents at a time):
    # three a Saturday until every land has its history, then only a new or older one
    todo = todo[:max(1, int(os.environ.get("REGIONS_PER_RUN") or 3))]
    written = 0
    for r in todo:
        instructions = ("You write the history of a land for a family study library that sits beside a world timeline. " + TEXT_RULES +
                        " The reader is a parent, often a member of The Church of Jesus Christ of Latter-day Saints, who will teach a child from it. "
                        "Be accurate first, era by era, and honest about what is known, believed and debated. Use web search to check dates and names "
                        "and to find sources a parent could open. Whole paragraphs, no markdown, no bullet characters, no links inside the prose.")
        prompt = ("Today is %s. Write the history of this land from the earliest record we have to today: %s.\n"
                  "The land, roughly: the region around latitude %s, longitude %s, covering %s.\n"
                  "A short account already written, to expand and not contradict: %s\n\n"
                  "Give 6 to 9 eras in order (for example 'Before writing', 'The first kingdoms', 'The age of empires', 'The coming of the gospel', "
                  "'The middle centuries', 'Empires and colonies', 'The modern nation'), each with a name and 180-320 words of prose that tells what happened, "
                  "who the peoples were, what they built and believed, how the land touched the Bible, the Book of Mormon or the church where it did, "
                  "and what a family can learn. Finish with 3 to 6 real, openable https sources with name and url (encyclopedias, museums, universities, "
                  "churchofjesuschrist.org, reputable histories); never invent a URL.\n"
                  "Answer with JSON only: {\"eras\":[{\"era\":\"...\",\"text\":\"...\"}],\"sources\":[{\"name\":\"...\",\"url\":\"https://...\"}]}") % (
                  TODAY, html.unescape(r["name"]), r["center"][0], r["center"][1], html.unescape(r.get("short") or r["name"]), html.unescape(r.get("intro") or ""))
        try:
            ans = ask(instructions, prompt)
        except NoCredits: raise
        except Exception as e:
            print("  failed:", r["id"], str(e)[:160]); continue
        eras = []
        for e in (ans.get("eras") or [])[:9]:
            if not isinstance(e, dict): continue
            name = clean_str(e.get("era"), 80); text = scrub(e.get("text"))[:4000]
            if name and len(text) >= 400: eras.append({"era": name, "text": text})
        sources = []
        for s2 in (ans.get("sources") or [])[:6]:
            if not isinstance(s2, dict): continue
            url = scrub_url(clean_str(s2.get("url"), 300))
            if re.match(r"^https://[^\s\"'<>]+$", url): sources.append({"name": clean_str(s2.get("name"), 120) or url, "url": url})
        if len(eras) < 5 or not sources:
            print("  rejected (too thin or no source):", r["id"], len(eras), len(sources)); continue
        items[r["id"]] = {"v": REGIONS_V, "on": TODAY, "name": html.unescape(r["name"]), "eras": eras, "sources": sources}
        written += 1; print("  wrote:", r["id"], "-", len(eras), "eras,", sum(len(e["text"]) for e in eras), "characters,", len(sources), "sources")
        body["version"] = int(body.get("version") or 0) + 1; body["updated"] = TODAY; write_row(body)
    print("regions: %d written this run" % written)
    if written: region_asks(body)
    return written

def region_asks(body):
    """Talk about it for the lands (Levi, 14 Dec 2026, from the morning list): one dinner question for every land
    of The World, Place by Place that has its history and no question yet, from its own eras (no web search)."""
    items = body.get("items") or {}
    todo = [(k, v) for k, v in items.items() if isinstance(v, dict) and v.get("eras") and not v.get("ask")]
    if not todo: print("region asks: none wanted"); return 0
    instructions = ("You write for Little Scripture Travelers, a family scripture app for Christian and Latter-day Saint families with "
                    "young children. " + TEXT_RULES)
    listing = "\n".join("%d. %s: %s" % (k, v.get("name"), " / ".join("%s: %s" % (e.get("era"), str(e.get("text") or "")[:260]) for e in v["eras"][:9]))
                        for k, (_, v) in enumerate(todo))
    prompt = ("For each numbered land below write ONE short question (under 20 words) a parent could ask the children at dinner after reading "
              "its history, from a gospel point of view, hopeful and wondering (how God has cared for the people of that land, what we learn "
              "from them, how we can love them). Use only what the history says. " + FIND_EDITION + ". Do not search the web.\n" + listing +
              "\n\nAnswer with JSON only: {\"asks\":[{\"n\":0,\"ask\":\"...\"}]}")
    ans = ask(instructions, prompt, searches=1)
    added = 0
    for a in [x for x in (ans.get("asks") or []) if isinstance(x, dict)]:
        try: k = int(a.get("n"))
        except Exception: continue
        q = clean_ask(a.get("ask"))
        if 0 <= k < len(todo) and q and not todo[k][1].get("ask"): todo[k][1]["ask"] = q; added += 1
    print("region asks: %d questions" % added)
    return added

# ── the Native peoples ──────────────────────────────────────────────────────
def run_tribes(body):
    """The Native Peoples and the Book of Mormon: for each people in data/tribes.js
    without a deep study yet (or an older one than TRIBES_V), write one with
    sources, and check honestly whatever connection to Israel, the Book of Mormon
    or a visiting teacher is claimed for it; then look for peoples not yet in the
    catalogue and add them as full cards. THE RULE: every people is listed; the
    connection material only where a real record exists, graded by its source."""
    TRIBES_V = 1
    src = open(TRIBES_FILE, encoding="utf-8").read()
    m = re.search(r"window\.LST_TRIBES = (\{.*\});\s*$", src, re.S)
    tmp = os.path.join(FEED_DIR, "_tribes.js"); open(tmp, "w", encoding="utf-8").write("const T=" + m.group(1) + ";console.log(JSON.stringify(T))")
    T = json.loads(subprocess.check_output(["node", tmp]).decode()); os.remove(tmp)
    items = body.setdefault("items", {})
    if not isinstance(items, dict): items = body["items"] = {}
    GRADES = "'Their own tradition' | 'Recorded after the conquest' | 'Claimed by later writers' | 'Latter-day Saint teaching'"
    areas = {a["id"]: a for a in T["areas"]}
    peoples = list(T["peoples"]) + [dict(v["card"], id=k) for k, v in items.items() if isinstance(v, dict) and v.get("card") and k not in {p["id"] for p in T["peoples"]}]
    todo = [p for p in peoples if not (items.get(p["id"]) or {}).get("study") or int((items.get(p["id"]) or {}).get("v") or 0) < TRIBES_V]
    print("tribes: %d of %d peoples want a study" % (len(todo), len(peoples)))
    written = 0
    rules = ("You write for a family study library beside a world timeline; the reader is a parent, often a member of The Church of Jesus Christ of "
             "Latter-day Saints, who will teach a child from it. " + TEXT_RULES + " Accuracy first: use web search to check every date, name and claim, "
             "and cite sources a parent could open. Be plain and respectful about a people's religion. Whole paragraphs, no markdown, no bullet "
             "characters, no links inside the prose. Never invent a tradition, a parallel or a URL.")
    for p in todo[:TRIBES_PER]:
        links = p.get("links") or []
        prompt = ("Today is %s. Write the full study of this people: %s (%s), of the %s culture area, %s.\n"
                  "What is already written (expand it, do not contradict it):\nLanguage: %s\nSince: %s\nHow they lived: %s\nWhat they ate: %s\n"
                  "What they believed: %s\nCeremonies: %s\nHistory: %s\nToday: %s\n"
                  "Connections already recorded: %s\n\n"
                  "Give 6 to 8 sections in order, each with a title and 150-300 words of prose: who they are and where they lived about 1500; how they "
                  "lived and what they ate; what they believed about God, creation, spirits and the dead; their ceremonies and sacred things; their "
                  "history since the first Europeans came; the people today; and, ONLY IF a real record exists, a section 'What has been connected with "
                  "Israel, the Book of Mormon or a visiting teacher' that states each connection, who recorded or claimed it and when, what scholars "
                  "say, and what Latter-day Saints have taught, graded as %s. If no such record exists for this people, leave that section out and set "
                  "links to []. Then 4 to 8 real, openable https sources with name and url (encyclopedias, museums, universities, tribal nations' own "
                  "sites, churchofjesuschrist.org, reputable histories).\n"
                  "Answer with JSON only: {\"sections\":[{\"title\":\"...\",\"text\":\"...\"}],\"links\":[{\"kind\":\"whitegod|israel|bom\",\"grade\":\"...\",\"claim\":\"...\",\"note\":\"...\"}],\"sources\":[{\"name\":\"...\",\"url\":\"https://...\"}]}") % (
                  TODAY, p["name"], p.get("also") or "no other name", areas.get(p["area"], {}).get("name", p["area"]), p.get("where", ""), p.get("lang", ""), p.get("since", ""),
                  p.get("lived", ""), p.get("ate", ""), p.get("believed", ""), p.get("rites", ""), p.get("known", ""), p.get("today", ""),
                  json.dumps(links, ensure_ascii=False) if links else "none", GRADES)
        try:
            ans = ask(rules, prompt)
        except NoCredits: raise
        except Exception as e:
            print("  failed:", p["id"], str(e)[:160]); continue
        sections = []
        for sec in (ans.get("sections") or [])[:8]:
            if not isinstance(sec, dict): continue
            title = clean_str(sec.get("title"), 90); text = scrub(sec.get("text"))[:3500]
            if title and len(text) >= 300: sections.append({"title": title, "text": text})
        sources = []
        for s2 in (ans.get("sources") or [])[:8]:
            if not isinstance(s2, dict): continue
            url = scrub_url(clean_str(s2.get("url"), 300))
            if re.match(r"^https://[^\s\"'<>]+$", url): sources.append({"name": clean_str(s2.get("name"), 120) or url, "url": url})
        newlinks = []
        for l in (ans.get("links") or [])[:6]:
            if not isinstance(l, dict): continue
            kind = str(l.get("kind") or "").strip(); grade = clean_str(l.get("grade"), 60); claim = scrub(l.get("claim"))[:900]; note = scrub(l.get("note"))[:900]
            if kind in ("whitegod", "israel", "bom") and grade and len(claim) >= 40: newlinks.append({"kind": kind, "grade": grade, "claim": claim, "note": note})
        if len(sections) < 5 or not sources:
            print("  rejected (too thin or no source):", p["id"], len(sections), len(sources)); continue
        it = items.setdefault(p["id"], {})
        it.update({"v": TRIBES_V, "on": TODAY, "name": p["name"], "study": {"sections": sections, "sources": sources, "links": newlinks}})
        written += 1; print("  wrote:", p["id"], "-", len(sections), "sections,", len(newlinks), "connections,", len(sources), "sources")
        body["version"] = int(body.get("version") or 0) + 1; body["updated"] = TODAY; write_row(body)
    # peoples not yet in the catalogue, a few each run, culture area by culture area
    have = sorted({p["id"] for p in peoples} | {p["name"] for p in peoples})
    order = [a["id"] for a in T["areas"]]
    turn = int(body.get("area_turn") or 0) % len(order); area = areas[order[turn]]
    prompt = ("Today is %s. The catalogue already holds these peoples (do not repeat any of them, under any name): %s.\n"
              "Name up to 3 more Native peoples of the %s culture area (%s) that a family study of the Americas should have, preferring the larger "
              "and better-recorded nations first. For each give a full card, checked with web search: id (short slug), name, also (other names), "
              "where (their homeland about 1500), lat, lng (numbers, the centre of that homeland), lang (language and family), since (how long they "
              "have been there), lived (how they lived, 1-2 sentences), ate (their foods), believed (their beliefs about God, creation, spirits and the "
              "dead, 1-2 sentences), rites (ceremonies), known (their history in 1-2 sentences), today (the people today), links (ONLY where a real record "
              "connects them with Israel, the Book of Mormon or a teacher who came among them: kind whitegod|israel|bom, grade %s, claim, note on where "
              "it comes from and what scholars say; otherwise []), and sources (2-4 real https URLs with names).\n"
              "Answer with JSON only: {\"peoples\":[{...}]}") % (TODAY, ", ".join(have), area["name"], area.get("where", ""), GRADES)
    try:
        ans = ask(rules, prompt); added = 0
        for c in (ans.get("peoples") or [])[:3]:
            if not isinstance(c, dict): continue
            pid = re.sub(r"[^a-z0-9]+", "", str(c.get("id") or c.get("name") or "").lower())[:24]
            name = clean_str(c.get("name"), 60)
            if not pid or not name or pid in items or pid in {p["id"] for p in peoples} or name.lower() in {p["name"].lower() for p in peoples}: continue
            try: lat = float(c.get("lat")); lng = float(c.get("lng"))
            except Exception: continue
            card = {"name": name, "also": clean_str(c.get("also"), 80), "area": area["id"], "where": clean_str(c.get("where"), 120), "lat": lat, "lng": lng,
                    "lang": clean_str(c.get("lang"), 100), "since": clean_str(c.get("since"), 200), "lived": scrub(c.get("lived"))[:600], "ate": scrub(c.get("ate"))[:300],
                    "believed": scrub(c.get("believed"))[:700], "rites": scrub(c.get("rites"))[:400], "known": scrub(c.get("known"))[:700], "today": scrub(c.get("today"))[:300], "links": [], "sources": []}
            for l in (c.get("links") or [])[:4]:
                if not isinstance(l, dict): continue
                kind = str(l.get("kind") or "").strip(); grade = clean_str(l.get("grade"), 60); claim = scrub(l.get("claim"))[:900]; note = scrub(l.get("note"))[:900]
                if kind in ("whitegod", "israel", "bom") and grade and len(claim) >= 40: card["links"].append({"kind": kind, "grade": grade, "claim": claim, "note": note})
            for s2 in (c.get("sources") or [])[:4]:
                if not isinstance(s2, dict): continue
                url = scrub_url(clean_str(s2.get("url"), 300))
                if re.match(r"^https://[^\s\"'<>]+$", url): card["sources"].append({"name": clean_str(s2.get("name"), 120) or url, "url": url})
            if not (card["where"] and card["lived"] and card["believed"] and card["sources"]): print("  new people rejected (thin):", pid); continue
            items[pid] = {"v": 0, "on": TODAY, "name": name, "card": card}; added += 1; print("  added:", pid, "-", name, "(" + area["name"] + ")")
        body["area_turn"] = turn + 1
        if added: written += added; body["version"] = int(body.get("version") or 0) + 1; body["updated"] = TODAY; write_row(body)
    except NoCredits: raise
    except Exception as e:
        print("  new peoples failed:", str(e)[:160])
    print("tribes: %d written this run" % written)
    return written

# ── a question for the family (Levi, 7 Dec 2026, chosen from the morning list: "family talk questions") ──────
# Every Signs of the Times note carries one short question a parent can ask at dinner, from a gospel point of view.
# One question serves both editions, so it says "God" or "Jesus" and nothing only Latter-day Saints teach, except on a
# sign only the Latter-day Saint edition shows (temples, the Restoration, the gathering, Elijah), where it may.
ASK_EDITION = ("On a sign marked LDS ONLY the question may use Latter-day Saint words (temples, Heavenly Father, the Restoration); on every "
               "other sign it must suit Christian and Latter-day Saint families alike: say God or Jesus, nothing only one church teaches. ")
def clean_ask(v):
    q = clean_str(v, 160)
    if not q or len(q) < 12: return ""
    if not q.endswith("?"): q = q.rstrip(".!") + "?"
    return q[0].upper() + q[1:]
def same_report(a, b):
    """The same report under two names: the same publisher's title words, or the same first numbers in the note."""
    sa = re.sub(r"[^a-z ]", " ", str(a.get("source") or "").lower()); sb = re.sub(r"[^a-z ]", " ", str(b.get("source") or "").lower())
    wa = {w for w in sa.split() if len(w) > 3}; wb = {w for w in sb.split() if len(w) > 3}
    if wa and wb and len(wa & wb) >= max(3, int(0.6 * min(len(wa), len(wb)))):
        na = re.findall(r"\d[\d,.]*", str(a.get("note") or "")); nb = re.findall(r"\d[\d,.]*", str(b.get("note") or ""))
        return bool(na) and na[:2] == nb[:2]
    return False

def run_asks(body):
    """Writes the family question for every Signs of the Times note that has none yet (run once by hand, job asks; the monthly
    signs job writes it with each new note). No web search is needed: the note and its sign are given."""
    todo = [(sg, n) for sg in body.get("signs", []) if isinstance(sg, dict) for n in (sg.get("now") or []) if isinstance(n, dict) and not n.get("ask")]
    if not todo: print("asks: every note has its question"); return 0
    instructions = ("You write for Little Scripture Travelers, a family scripture app for Christian and Latter-day Saint families with "
                    "young children. " + TEXT_RULES)
    added = 0
    for i in range(0, len(todo), 20):
        part = todo[i:i + 20]
        listing = "\n".join("%d. Sign: %s (%s)%s. Note: %s" % (k, sg.get("t"), "; ".join(sg.get("refs") or []), " LDS ONLY" if sg.get("lds") else "", n.get("note"))
                            for k, (sg, n) in enumerate(part))
        prompt = ("For each numbered note below write ONE short question (under 20 words) a parent could ask the children at dinner about it, "
                  "from a gospel point of view, hopeful and never frightening (how we can help, how Jesus would have us act, what it teaches us to do). "
                  + ASK_EDITION + "Do not search the web.\n" + listing +
                  "\n\nAnswer with JSON only: {\"asks\":[{\"n\":0,\"ask\":\"...\"}]}")
        try:
            ans = ask(instructions, prompt, searches=1)
        except NoCredits: raise
        except Exception as e:
            print("asks: part skipped:", e); continue
        for a in [x for x in (ans.get("asks") or []) if isinstance(x, dict)]:
            try: k = int(a.get("n"))
            except Exception: continue
            q = clean_ask(a.get("ask"))
            if 0 <= k < len(part) and q and not part[k][1].get("ask"): part[k][1]["ask"] = q; added += 1
    print("asks: %d questions" % added)
    return added

# ── signs: the Signs of the Times, once a month ────────────────────────────
def run_signs(body):
    """For each sign the scriptures name that can be seen in the world (watch), what has happened lately, calmly and
    with a trusted source (Levi, 23 Nov 2026). Never a date, never a guess, never every bad thing in the news."""
    signs = [s for s in body.get("signs", []) if isinstance(s, dict) and s.get("watch") is not False]
    only = [x.strip() for x in (os.environ.get("DEEP_ONLY") or "").split(",") if x.strip()]
    if only: signs = [s for s in signs if s.get("id") in only]
    instructions = ("You keep a family page called Signs of the Times for Christian and Latter-day Saint families with children. " + TEXT_RULES +
        " Rules for this page: never predict a date or say the end is near; Jesus said no one knows the day or the hour. Never alarm. "
        "Not every war, storm or crime is a sign; give only significant, well-documented developments or measured trends (from bodies such as "
        "the United Nations, the U.S. Geological Survey, the World Health Organization, Bible translation agencies such as Wycliffe or United "
        "Bible Societies, Pew Research, reputable news, and for Latter-day Saint signs the Church's own newsroom, churchofjesuschrist.org or "
        "FamilySearch). Keep politics out: report facts plainly, never take a side between nations. Prefer hopeful facts where they are true "
        "(the scriptures translated into more languages, more temples, more people serving).")
    added = 0
    step = 1 if only else 5   # chosen signs are searched one at a time, so each gets the whole search
    for i in range(0, len(signs), step):
        batch = signs[i:i + step]
        listing = "\n".join("- %s%s: %s (%s). Last note: %s" % (sg["id"], " (LDS ONLY)" if sg.get("lds") else "", sg.get("t"), "; ".join(sg.get("refs") or []),
                   max([n.get("on", "") for n in sg.get("now", [])] or ["none yet"])) for sg in batch)
        prompt = ("Today is %s. For each sign below, using web search, find what has happened or been measured in roughly the last 60 days "
            "that bears on it. A sign marked 'none yet' is a broad one (deceivers, love growing cold, hard times, knowledge increasing): for it give its "
            "best well-documented current measure from roughly the last two years instead (a published report, survey or official statistic, "
            "for example on online fraud, loneliness, kindness and giving, literacy, internet use or travel), stated as a measure, never as blame. "
            "At most 2 notes per sign, each 1-2 plain sentences, "
            "each with a real source and URL. If nothing credible and significant, give none for that sign.\n%s\n\n"
            "For each note also write ask: ONE short question (under 20 words) a parent could ask the children at dinner about it, from a "
            "gospel point of view, hopeful and never frightening (how we can help, how Jesus would have us act, what it teaches us to do). "
            + ASK_EDITION +
            "Answer with JSON only: {\"notes\":[{\"sign\":\"id\",\"on\":\"YYYY-MM-DD\",\"note\":\"...\",\"source\":\"...\",\"url\":\"https://...\",\"ask\":\"...\"}]}") % (TODAY, listing)
        try:
            ans = ask(instructions, prompt, searches=8)
        except NoCredits:
            raise
        except Exception as e:
            print("signs: batch skipped:", e); continue
        for n in [x for x in (ans.get("notes") or []) if isinstance(x, dict)][:10]:
            sg = next((x for x in batch if x["id"] == str(n.get("sign", ""))), None)
            note = clean_str(n.get("note"), 500); url = scrub_url(clean_str(n.get("url"), 300))
            if not sg or not note or not re.match(r"^https?://", url): continue
            if poor_source(url, n.get("source")): print("  sign note refused, not a trustworthy source:", url[:90]); continue
            have = sg.setdefault("now", [])
            # one report is one note: not twice under one sign, and not again under another (7 Dec 2026: a WHO report sat on two)
            every = [x for s2 in body.get("signs", []) if isinstance(s2, dict) for x in (s2.get("now") or [])]
            if any(x.get("url") == url or x.get("note") == note or same_report(x, n) for x in every): continue
            on = clean_str(n.get("on"), 10)
            item = {"on": on if re.match(r"^\d{4}-\d{2}-\d{2}$", on) else TODAY, "note": note, "source": clean_str(n.get("source"), 120) or "source", "url": url, "added": TODAY}
            q = clean_ask(n.get("ask"))
            if q: item["ask"] = q
            have.append(item)
            have.sort(key=lambda x: x.get("on", ""), reverse=True); del have[6:]
            added += 1
    print("signs: %d notes" % added)
    return added

# ── run ─────────────────────────────────────────────────────────────────────
body = read_row()
seeded = body.pop("_seed_merged", None) is not None
try:
    changed = (run_tech(body) + run_parents(body)) if JOB == "tech" else run_parents(body, True) if JOB == "parents" else run_deep(body) if JOB == "deep" else run_signs(body) if JOB == "signs" else run_asks(body) if JOB == "asks" else run_studies(body) if JOB == "studies" else run_regions(body) if JOB == "regions" else run_tribes(body) if JOB == "tribes" else region_asks(body) if JOB == "regionasks" else find_asks(body.get("items", [])) if JOB == "findasks" else run_discoveries(body)
except NoCredits as e:
    print("timeline-watch: STOPPED. " + str(e), file=sys.stderr)
    print("timeline-watch: STOPPED. " + str(e))
    sys.exit(1)
if changed or seeded or os.environ.get("FORCE_WRITE") == "1" or int(body.get("version") or 0) < 1:
    body["version"] = int(body.get("version") or 0) + 1
    body["updated"] = TODAY
    write_row(body)
    print("written: version", body["version"], "with", len(body.get("items") or []), "items")
else:
    print("nothing new today; the row stays at version", body.get("version"))
