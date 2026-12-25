"""Little Scripture Travelers trading cards — website 'fade' look (Traditional night-sky theme).
822 x 1122 px per side = 2.74 x 3.74 in at 300 DPI (0.12 in bleed). All words stay 72 px+ inside the edge."""
import base64, io, json, sys
from pathlib import Path
from PIL import Image
# Python Playwright is only needed by main(); the nightly job draws with Node (night_cards.py + shoot.js)
from extend import extended_png, fit
from prepare import prepare

HERE = Path(__file__).parent
FONTS = HERE / "fonts"
LOGO = HERE / "logo.png"
OUT = HERE / "fade"; OUT.mkdir(exist_ok=True)
W, H = 822, 1122

def b64(p): return base64.b64encode(Path(p).read_bytes()).decode()

def jpg64(p, maxw=1400):
    im = Image.open(p).convert("RGB")
    buf = io.BytesIO(); im.save(buf, "JPEG", quality=93); return base64.b64encode(buf.getvalue()).decode()

FONT_CSS = f"""
@font-face{{font-family:Fredoka;src:url(data:font/ttf;base64,{b64(FONTS/'Fredoka.ttf')})}}
@font-face{{font-family:Nunito;src:url(data:font/ttf;base64,{b64(FONTS/'Nunito.ttf')})}}
@font-face{{font-family:Nunito;font-style:italic;src:url(data:font/ttf;base64,{b64(FONTS/'NunitoItalic.ttf')})}}
@font-face{{font-family:Anton;src:url(data:font/ttf;base64,{b64(FONTS/'Anton.ttf')})}}
"""
LOGO64 = b64(LOGO)

CSS = """
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:822px;height:1122px;overflow:hidden;background:#101B39}
.card{position:relative;width:822px;height:1122px;overflow:hidden;background:var(--frame,#1B2D5F);color:#FBF7EA;font-family:Nunito}
.blur{position:absolute;inset:-14%;background-size:cover;background-position:center;filter:blur(46px) saturate(1.3) brightness(1.0);transform:scale(1.15)}
.vig{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 40%,rgba(0,0,0,0) 55%,rgba(0,0,0,.3) 100%)}
.pic{position:absolute}
.hem{-webkit-mask-image:linear-gradient(to bottom,#000 calc(100% - 28px),transparent 100%)}
.glow{position:absolute;left:111px;width:600px;height:600px;border-radius:50%;background:radial-gradient(circle,rgba(255,250,230,.28) 0,rgba(255,250,230,.12) 40%,rgba(255,250,230,0) 70%)}
.glow.sm{left:211px;width:400px;height:400px}
.topscrim{position:absolute;left:0;right:0;top:0;height:200px;background:linear-gradient(to bottom,var(--t1),rgba(0,0,0,0))}
.sheet{position:absolute;left:0;right:0;bottom:0;height:372px;
  background:linear-gradient(to bottom,rgba(0,0,0,0) 0,var(--s1) 40px,var(--s2) 110px,var(--s2) 100%)}
.safe{position:absolute;left:88px;top:88px;width:646px;height:946px;display:flex;flex-direction:column;text-shadow:0 1px 14px rgba(0,0,0,.55)}
.head{display:flex;align-items:baseline;justify-content:space-between;gap:16px}
.name{font:700 var(--ns,58px)/1.02 Fredoka;letter-spacing:-.5px;color:#FBF7EA}
.num{font:600 24px Fredoka;color:rgba(251,247,234,.8);white-space:nowrap}
.low{margin-top:auto}
.tag{font:400 30px Anton;letter-spacing:1.6px;text-transform:uppercase;color:var(--tag);margin:0 0 16px}
.row{display:flex;align-items:center;gap:14px;margin:0 0 11px}
.lab{width:200px;font:800 22px Nunito;letter-spacing:2.4px;color:#FBF7EA}
.track{flex:1;height:22px;border-radius:11px;background:rgba(251,247,234,.16);overflow:hidden}
.fill{height:100%;border-radius:11px}
.val{width:44px;text-align:right;font:700 32px Fredoka;color:#FBF7EA}
.foot{margin-top:12px;font:800 18px Nunito;letter-spacing:3px;color:rgba(251,247,234,.7);text-align:center}
.win{position:absolute;inset:0;background:var(--bg,#101B39)}
.edge{display:none}
/* light (heavenly messenger) cards */
.light{color:#1B2D5F}
.light .safe,.light .bsafe{text-shadow:none}
.light .name,.light .lab,.light .val,.light .q{color:#1B2D5F}
.light .num,.light .foot,.light .bfoot{color:rgba(27,45,95,.7)}
.light .track{background:rgba(27,45,95,.13)}
.light .tx{color:#26365F}
.light .bname{color:#9A6F06}
.light .eb{color:#3F8A50}.light .eb.parent{color:#9A730F}
.light .vig{background:radial-gradient(ellipse at 50% 34%,rgba(0,0,0,0) 48%,rgba(120,90,20,.12) 100%)}
.light .blur{filter:blur(46px) saturate(1.1) brightness(1.12)}
/* back */
.bblur{filter:blur(46px) saturate(1.2) brightness(.62)}
.wash{position:absolute;inset:0;background:linear-gradient(to bottom,var(--s1),var(--w2) 40%,var(--w3))}
.thumb{position:absolute}
.bsafe{position:absolute;left:88px;top:88px;width:646px;height:946px;display:flex;flex-direction:column;text-shadow:0 1px 12px rgba(0,0,0,.55)}
.bname{margin-top:300px;font:700 var(--bs,50px)/1.05 Fredoka;color:#F5C518;letter-spacing:-.5px}
.q{margin-top:14px;font:600 italic var(--qs,34px)/1.32 Nunito;color:#FBF7EA}
.eb{margin-top:20px;font:800 18px/1.3 Nunito;letter-spacing:3px;text-transform:uppercase;color:#7BC98A}
.eb.parent{color:#F0C24E}
.tx{margin-top:4px;font:400 var(--ts,27px)/1.4 Nunito;color:rgba(251,247,234,.92)}
.bfoot{margin-top:auto;display:flex;align-items:center;justify-content:center;gap:14px;font:800 18px Nunito;letter-spacing:3px;color:rgba(251,247,234,.75)}
.bfoot img{width:74px;height:74px}
/* rules cards */
.rules{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 0%,#24396F 0,#1B2D5F 45%,#101B39 100%)}
.stars{position:absolute;inset:0;background-image:radial-gradient(2px 2px at 12% 18%,#fff8 50%,transparent 51%),radial-gradient(2px 2px at 78% 12%,#fff9 50%,transparent 51%),
 radial-gradient(1.5px 1.5px at 40% 30%,#fff7 50%,transparent 51%),radial-gradient(2px 2px at 88% 40%,#fff6 50%,transparent 51%),radial-gradient(1.5px 1.5px at 22% 55%,#fff6 50%,transparent 51%),
 radial-gradient(2px 2px at 64% 66%,#fff5 50%,transparent 51%),radial-gradient(1.5px 1.5px at 8% 86%,#fff5 50%,transparent 51%),radial-gradient(2px 2px at 92% 90%,#fff5 50%,transparent 51%)}
.rt{font:700 54px/1.05 Fredoka;color:#F5C518;text-align:center}
.rs{font:800 18px Nunito;letter-spacing:3px;color:#7BC98A;text-align:center;margin-top:10px}
.step{display:flex;gap:18px;margin-top:26px;align-items:flex-start}
.step b{flex:none;width:46px;height:46px;border-radius:50%;background:#F5C518;color:#1B2D5F;font:700 28px/46px Fredoka;text-align:center;text-shadow:none}
.step span{font:400 30px/1.38 Nunito;color:#FBF7EA}
.rung{display:flex;gap:22px;align-items:center;margin-top:24px;padding:14px 4px;}
.rung .dot{flex:none;width:40px;height:40px;border-radius:50%}
.rung .v{font:700 42px Fredoka;color:#FBF7EA}
.rung .s{font:italic 600 26px/1.3 Nunito;color:rgba(251,247,234,.8)}
.rung .r{font:800 18px Nunito;letter-spacing:2px;color:#F0C24E;margin-top:2px}
"""

VCOL = {"COURAGE": "#B97A47", "WISDOM": "#F4584E", "COMPASSION": "#A66BD3", "CURIOSITY": "#4CBF6B"}

def esc(s): return (s or "").replace("&", "&amp;").replace("<", "&lt;").replace("Abed-nego", "<span style='white-space:nowrap'>Abed-nego</span>")

def kind(c):
    if c.get("kind") in ("hero", "caution", "angel"): return c["kind"]   # the nightly cards say which (night_cards.py)
    if c.get("angel"): return "angel"
    if c["guide"]: return "guide"
    if "CAUTIONARY" in c["tag"] or c["name"] in ("King Nebuchadnezzar", "King Belshazzar"): return "caution"
    return "hero"

TAGCOL = {"angel": "#B07D0A", "hero": "#F5C518", "guide": "#9AF0F5", "caution": "#FFE08A"}
FRAME = {"angel": "#F6F1E4", "hero": "#1B2D5F", "guide": "#5BD3DC", "caution": "#D9A227"}
TONE = {
 "angel":   "--bg:#F6F1E4;--s1:rgba(252,250,243,.6);--s2:rgba(250,246,234,.96);--t1:rgba(252,250,243,.85);--w2:rgba(250,246,234,.86);--w3:rgba(250,246,234,.93)",
 "hero":    "--bg:#101B39;--s1:rgba(13,22,48,.55);--s2:rgba(9,15,34,.94);--t1:rgba(6,11,26,.74);--w2:rgba(9,15,34,.82);--w3:rgba(9,15,34,.9)",
 "guide":   "--bg:#0A5A63;--s1:rgba(12,98,108,.55);--s2:rgba(7,72,80,.94);--t1:rgba(5,58,65,.74);--w2:rgba(7,72,80,.82);--w3:rgba(7,72,80,.9)",
 "caution": "--bg:#7A520C;--s1:rgba(140,95,14,.55);--s2:rgba(104,68,8,.94);--t1:rgba(84,54,6,.74);--w2:rgba(104,68,8,.82);--w3:rgba(104,68,8,.9)"}

def front(c):
    a = jpg64(c["art"]); k = kind(c)
    # a nightly card's picture is a whole scene from the night's picture book, never a lone portrait: c["whole"] keeps it
    # whole (the card keeps its colours) instead of cutting "the character" out and losing the rest (Gabriel, 25 Dec 2026)
    portrait = k in ("guide", "angel") and not c.get("whole")
    if portrait:
        cut = c.get("art_cut") or prepare(c["art"], "portrait"); pw, ph = fit(cut, 640, 560)   # art_cut: a ready cut-out from raw/library.json
        picimg = (f'<div class="glow" style="top:{750-ph-40}px"></div>'
                  f'<img class="pic hem" style="width:{pw}px;height:{ph}px;left:{(822-pw)//2}px;top:{750-ph}px" src="data:image/png;base64,{b64(cut)}">')
    else:
        clean = prepare(c["art"], "scene"); pw, ph = fit(clean, 660, 560); PAD = 110
        if k == "angel":   # a light card: the whole picture, framed, with no dark halo grown around it
            picimg = (f'<img class="pic" style="width:{pw}px;height:{ph}px;left:{(822-pw)//2}px;top:{190+(560-ph)//2}px;border-radius:30px;'
                      f'box-shadow:0 8px 30px rgba(70,50,10,.30)" src="data:image/png;base64,{b64(clean)}">')
        else:
            ext = extended_png(clean, pw, ph, PAD)
            picimg = f'<img class="pic" style="width:{pw+2*PAD}px;height:{ph+2*PAD}px;left:{(822-pw)//2-PAD}px;top:{190+(560-ph)//2-PAD}px" src="data:image/png;base64,{ext}">'
    rows = "".join(f'<div class="row"><div class="lab">{v}</div><div class="track"><div class="fill" style="width:{c["stats"][v]*10}%;background:{VCOL[v]}"></div></div><div class="val">{c["stats"][v]}</div></div>'
                   for v in ("COURAGE", "WISDOM", "COMPASSION", "CURIOSITY"))
    return f"""<div class="card{' light' if k=='angel' else ''}" style="--tag:{TAGCOL[k]};--frame:{FRAME[k]};{TONE[k]}"><div class="win">
      {'' if (portrait or k == 'angel') else f'<div class="blur" style="background-image:url(data:image/jpeg;base64,{a})"></div>'}
      <div class="vig"></div><div class="topscrim"></div><div class="sheet"></div>{picimg}</div><div class="edge"></div>
      <div class="safe"><div class="head"><div class="name fit">{esc(c['name'])}</div><div class="num">{c.get('numtxt') or str(c['n'])+'/54'}</div></div>
        <div class="low"><div class="tag">★ {esc(c['tag'])}</div>{rows}<div class="foot">{esc(c['foot'])}</div></div></div></div>"""

def back(c):
    k = kind(c)
    a = jpg64(c["art"])
    portrait = k in ("guide", "angel") and not c.get("whole")
    if portrait:
        cut = c.get("art_cut_back") or c.get("art_cut") or prepare(c["art"], "portrait"); tw, th = fit(cut, 520, 290)
        thumbimg = (f'<div class="glow sm" style="top:{390-th-20}px"></div>'
                    f'<img class="thumb hem" style="width:{tw}px;height:{th}px;left:{(822-tw)//2}px;top:{390-th}px" src="data:image/png;base64,{b64(cut)}">')
    else:
        clean = prepare(c["art"], "scene"); tw, th = fit(clean, 560, 270); TP = 80
        if k == "angel":
            thumbimg = (f'<img class="thumb" style="width:{tw}px;height:{th}px;left:{(822-tw)//2}px;top:{100+(270-th)//2}px;border-radius:24px;'
                        f'box-shadow:0 6px 24px rgba(70,50,10,.28)" src="data:image/png;base64,{b64(clean)}">')
        else:
            text = extended_png(clean, tw, th, TP)
            thumbimg = f'<img class="thumb" style="width:{tw+2*TP}px;height:{th+2*TP}px;left:{(822-tw)//2-TP}px;top:{100+(270-th)//2-TP}px" src="data:image/png;base64,{text}">'
    return f"""<div class="card{' light' if k=='angel' else ''}" style="--frame:{FRAME[k]};{TONE[k]}"><div class="win">
      {'' if (portrait or k == 'angel') else f'<div class="blur bblur" style="background-image:url(data:image/jpeg;base64,{a})"></div>'}<div class="wash"></div>
      {thumbimg}</div><div class="edge"></div>
      <div class="bsafe"><div class="bname">{esc(c['name'])}</div>
        <div class="q">{esc(c['quote'])}</div>
        <div class="eb">Scripture</div><div class="tx">{esc(c['scripture'])}</div>
        <div class="eb">Travels with</div><div class="tx">{esc(c['travels'])}</div>
        <div class="eb">Lesson learned</div><div class="tx">{esc(c['lesson'])}</div>
        <div class="eb parent">Ask your child</div><div class="tx">{esc(c['ask'])}</div>
        <div class="bfoot"><img src="data:image/png;base64,{LOGO64}">LITTLE SCRIPTURE TRAVELERS</div></div></div>"""

def rules_page(inner):
    return f"""<div class="card" style="--frame:#F5C518"><div class="win"><div class="rules"></div><div class="stars"></div></div><div class="edge"></div><div class="bsafe">{inner}</div></div>"""

LADDER = [("COMPASSION", "Compassion", "“…the greatest of these is charity.”", "1 CORINTHIANS 13:13"),
          ("WISDOM", "Wisdom", "“Wisdom is better than strength.”", "ECCLESIASTES 9:16"),
          ("CURIOSITY", "Curiosity", "“Add to your faith virtue; and to virtue knowledge.”", "2 PETER 1:5"),
          ("COURAGE", "Courage", "“Be strong and of a good courage.”", "JOSHUA 1:9")]

def howto_front():
    return rules_page(f"""<div style="margin:auto 0;text-align:center">
      <img src="data:image/png;base64,{LOGO64}" style="width:300px;height:300px;display:block;margin:0 auto 26px">
      <div class="rt" style="font-size:72px">Virtue Battle</div>
      <div class="rs" style="font-size:20px;margin-top:16px">HOW TO PLAY · 2 PLAYERS · AGES 5+</div>
      <div class="tx" style="text-align:center;margin-top:30px;font-size:28px">Brave hearts, bright sparks,<br>kind hands, wise eyes.</div></div>""")

def howto_back():
    steps = ["Shuffle. Deal every card face down into two piles.",
             "Each player picks up the top card. The youngest goes first.",
             "Pick one virtue and say its number out loud.",
             "Your friend reads the same virtue. Higher number wins both cards!",
             "Tie? Climb the Virtue Ladder (see the ladder card).",
             "The winner reads the Lesson Learned, then picks the next virtue."]
    s = "".join(f'<div class="step"><b>{i}</b><span>{t}</span></div>' for i, t in enumerate(steps, 1))
    return rules_page(f"""<div class="rt">How to Play</div><div class="rs">MOST CARDS WHEN TIME IS UP WINS</div>{s}
      <div class="bfoot" style="margin-top:auto"><img src="data:image/png;base64,{LOGO64}">LITTLE SCRIPTURE TRAVELERS</div>""")

def ladder_front():
    r = "".join(f'<div class="rung"><div class="dot" style="background:{VCOL[k]}"></div><div><div class="v">{i}. {n}</div><div class="s">{q}</div><div class="r">{ref}</div></div></div>'
                for i, (k, n, q, ref) in enumerate(LADDER, 1))
    return rules_page(f"""<div class="rt">The Virtue Ladder</div><div class="rs">HIGHEST VIRTUE AT THE TOP</div>{r}
      <div class="tx" style="text-align:center;margin-top:28px;font-size:30px">Start with courage. Climb to charity.</div>""")

def ladder_back():
    return rules_page(f"""<div style="--ts:31px;display:contents"><div class="rt">Tie Breakers</div>
      <div class="eb">Climb the ladder</div><div class="tx">Tied? Both players read the virtue one step <b>higher</b> on the ladder. Higher number wins.</div>
      <div class="eb">Charity never faileth</div><div class="tx">Still tied at Compassion? The card with the most Compassion points in all wins. (1 Corinthians 13:8)</div>
      <div class="eb">Still tied?</div><div class="tx">Put both cards in the middle. The next round's winner takes them all.</div>
      <div class="eb parent">Little Travelers (ages 3–5)</div><div class="tx">Flip one card each. Pick a color. Longest bar wins!</div></div>
      <div class="bfoot"><img src="data:image/png;base64,{LOGO64}">LITTLE SCRIPTURE TRAVELERS</div>""")

FIT_JS = """() => {
 const box = document.querySelector('.safe, .bsafe'); const r = document.documentElement;
 const name = document.querySelector('.name');
 if (name) { let s = 58; while (name.scrollWidth > 520 && s > 34) { s -= 2; r.style.setProperty('--ns', s+'px'); } }
 let ts = 27, qs = 34, bs = 50;
 const over = () => box.scrollHeight > box.clientHeight + 1;
 while (over() && ts > 20) { ts -= 1; qs -= 1; if (bs > 40) bs -= 1;
   r.style.setProperty('--ts', ts+'px'); r.style.setProperty('--qs', qs+'px'); r.style.setProperty('--bs', bs+'px'); }
 return over();
}"""

def main():
    from playwright.sync_api import sync_playwright
    cards = json.load(open(HERE / "cards.json"))
    for c in cards:
        c["scripture"] = c["scripture"].replace("– ", "–")
    sides = [("00a_how-to-play", howto_front(), howto_back()), ("00b_virtue-ladder", ladder_front(), ladder_back())]
    for c in cards:
        slug = c["name"].replace(",", "").replace("&", "and").replace(" ", "-")
        sides.append((f"{c['n']:02d}_{slug}", front(c), back(c)))
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(viewport={"width": W, "height": H})
        for name, f, bk in sides:
            for side, body in (("front", f), ("back", bk)):
                pg.set_content(f"<!doctype html><meta charset=utf-8><style>{FONT_CSS}{CSS}</style>{body}")
                pg.evaluate("document.fonts.ready")
                if pg.evaluate(FIT_JS): print("OVERFLOW", name, side); sys.exit(1)
                im = Image.open(io.BytesIO(pg.screenshot())).convert("RGB")
                im.save(OUT / f"{name}_{side}.png", dpi=(300, 300))
        b.close()
    print("built", len(sides) * 2)

if __name__ == "__main__":
    main()
