/* THE KIDS PAGE ON THE WEBSITE (Levi, 4 Dec 2026: "another page ... for the children page where they can click on that and it
   will take them to a page that only has that nights resources. This must also align with the archive of the stories and
   devotional so parents can get access to those resources at any time ... they can lock that tab so the child can't exit ...
   unless the parent unlocks it"; "With all the resources from the kid page you should be able to click on a back button to get
   back to that nights resources"; "Everything I add to the app needs to be on the website"). The app's page is www/js/kids.js.

   kids.html: one night at a time (tonight, or ?date= / a day chip, from the same nights as the Lantern Archive), big picture
   buttons for that night's story, song, the Lantern Lullaby, the animal story, its coloring pages, character cards and story
   chart (each only when the night has it). Everything opens OVER this page in a full-screen sheet whose big Back button comes
   back to the night's buttons, so a child never leaves kids.html. Lock for my child: a 4-number code (kept in this browser as a
   hash) hides the site's menu and footer and keeps the child here; the browser asks before the page is left. A web page cannot
   stop a browser being closed, and the page says so.
   PRINTING (Levi, 4 Dec 2026: "the pdf for the entire month to print those cards ... print the story of the night from there as
   well as the song and luallaby's"): For grown-ups: print has the story, the song and both Lantern Lullabies (the Printables
   page opens that printable, printables.html?open=<id>), the coloring pages, the words, the story chart and the whole month's
   character cards (every card of that month from data/cards.json in one PDF, the app's LSTWords.printCards). */
(function () {
  var APP = "https://app.littlescripturetravelers.com/";
  var KEY = "lst:kidlock";
  var root, DATE = "", NIGHTS = [], HAS = {}, COLOR_OPEN = false, ALLCARDS = [];
  /* TONIGHT'S WORDS (Levi, 4 Dec 2026): the app's own tools (www/js/words-practice.js), loaded from the web app when opened */
  window.LST_WORDS_BASE = APP;
  var WL = null;
  function wordsLoad() { if (window.LSTWords) return Promise.resolve(); if (WL) return WL;
    WL = new Promise(function (res, rej) { var sc = document.createElement("script"); sc.src = APP + "js/words-practice.js"; sc.onload = res; sc.onerror = function () { WL = null; rej(); }; document.head.appendChild(sc); }); return WL; }
  var STOPW = /^(the|a|an|and|of|to|in|on|for|with|is|are|was|be|his|her|my|me|we|he|she|it|at|by|from|that|this|will|all|our|your)$/i;
  function wordsOf(list, title) { var w = (list || []).filter(function (x) { return x && x.word; }); if (w.length) return w; var seen = {};
    return String(title || "").replace(/[^A-Za-z'’ -]/g, " ").split(/\s+/).filter(function (x) { var l = x.toLowerCase(); if (x.length < 3 || STOPW.test(x) || seen[l]) return false; seen[l] = 1; return true; }).slice(0, 5).map(function (x) { return { word: x, kind: "story", say: "" }; }); }
  window.LSTKidsWords = { load: wordsLoad, of: wordsOf };
  /* WHO IS LISTENING? STARS FOR EACH CHILD (Levi, 8 Dec 2026): the app's own js/children.js (the household's children, a star for
     each thing a child does, badges, the gentle streak), loaded from the web app once the page opens */
  var KL = null;
  function kidsCore() { if (window.LSTChildren) return Promise.resolve(); if (KL) return KL;
    window.LST_APP_BASE = APP;
    KL = new Promise(function (res, rej) { var sc = document.createElement("script"); sc.src = APP + "js/children.js"; sc.onload = res; sc.onerror = function () { KL = null; rej(); }; document.head.appendChild(sc); });
    KL.then(function () { window.LSTChildren.onChange = draw; draw(); }, function () {}); return KL; }
  function kidStar(kind, ref, d) { try { if (window.LSTChildren) window.LSTChildren.star(kind, ref, d); } catch (e) {} }
  var PL = null;
  function placeLoad() { if (window.LSTBookPlace && window.LST_LIBRARY) return Promise.resolve(); if (PL) return PL;
    var one = function (src) { return new Promise(function (res, rej) { var sc = document.createElement("script"); sc.src = src; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); }); };
    PL = (window.LST_LIBRARY ? Promise.resolve() : one("data/virtue-library.js")).then(function () { return window.LSTBookPlace ? null : one("js/lst-book-place.js"); })
      .catch(function (e) { PL = null; throw e; }); return PL; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function auth() { return window.LSTAuth; }
  function sb() { var a = auth(); return a && a.client && a.client(); }
  function li(n) { return window.lstLine ? window.lstLine(n) : ""; }
  function todayIso() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function tonight() { return (NIGHTS[0] && NIGHTS[0].date) || todayIso(); }
  function nice(d, short) { try { return new Date(d + "T12:00:00").toLocaleDateString("en-US", short ? { weekday: "short", month: "short", day: "numeric" } : { weekday: "long", month: "long", day: "numeric" }); } catch (e) { return d; } }
  function lock() { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { return null; } }
  function locked() { var l = lock(); return !!(l && l.on); }
  function christian() { return (window.LST_EDITION || document.documentElement.getAttribute("data-edition")) === "christian"; }
  var TRAV = { beau: "images/beau.jpg", scout: "images/scout.jpg", willow: "images/willow.jpg", wren: "images/wren.jpg" };

  /* what one night has, asked once while the page is open */
  function have(d) {
    if (HAS[d]) return HAS[d];
    var p = HAS[d] = { done: false, tale: null, adv: null, coloring: null, words: null, cards: null, chart: null };
    var c = sb();
    var jobs = [
      c ? c.from("night_tales").select("publish_date,title,audio_url,times_url,seconds,status,voice_name,image_url").eq("publish_date", d).eq("status", "ready").maybeSingle()
        .then(function (r) { p.tale = r && r.data && r.data.audio_url ? r.data : null;
          if (p.tale && c.rpc) return c.rpc("lst_tale_source", { d: d }).then(function (s) { s = s && s.data; if (s && s.title && p.tale) p.tale.source = { title: s.title, scripture: s.scripture || "" }; }, function () {}); }, function () {}) : null,
      /* Tonight's Scripture Traveler Adventure: answers only once Levi turns it on for families (lst_settings adventure_public) */
      c && c.rpc ? c.rpc("lst_adventure_public", { d: d }).then(function (r) { p.adv = r && r.data && r.data.title ? r.data : null; }, function () {}) : null,
      c ? c.from("night_coloring").select("pages,words,title").eq("publish_date", d).maybeSingle()
        .then(function (r) { var ps = r && r.data && r.data.pages; p.coloring = ps && ps.length ? ps : null;
          var n = NIGHTS.filter(function (x) { return x.date === d; })[0] || {}; p.words = wordsOf(r && r.data && r.data.words, (r && r.data && r.data.title) || n.title); }, function () {}) : null,
      fetch("data/cards.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) { ALLCARDS = (j && j.nights) || []; p.cards = ((j && j.nights) || []).filter(function (x) { return x.date === d && (x.cards || []).length; })[0] || null; }, function () {}),
      fetch("data/charts.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) { p.chart = ((j && j.charts) || []).filter(function (x) { return (x.dates || []).indexOf(d) >= 0; })[0] || null; }, function () {})
    ].filter(Boolean);
    Promise.all(jobs).then(function () { p.done = true; draw(); });
    return p;
  }

  function draw() {
    if (!root) return;
    var a = auth();
    if (!a || !a.signedIn()) {
      root.innerHTML = '<div class="kd-in"><p>Sign in to open tonight&rsquo;s things for your child.</p><button type="button" class="btn btn-gold" id="kd-sign">Sign in</button></div>';
      var s = document.getElementById("kd-sign"); if (s) s.onclick = function () { a && a.openSignIn && a.openSignIn(); };
      return;
    }
    var d = DATE || tonight(), n = NIGHTS.filter(function (x) { return x.date === d; })[0] || {}, h = have(d), L = locked();
    document.documentElement.classList.toggle("kid-locked", L);
    var t = String(n.traveler || "").toLowerCase(), pic = ""; Object.keys(TRAV).forEach(function (k) { if (t.indexOf(k) >= 0) pic = TRAV[k]; });
    function tile(cls, icon, title, sub, act) { return '<button type="button" class="kd-tile ' + cls + '" data-act="' + act + '"><span class="em">' + li(icon) + "</span>" + title + (sub ? "<small>" + esc(sub) + "</small>" : "") + "</button>"; }
    var tiles = tile("t-gold", "book", "The Story", n.title || "The picture book", "story") +
      tile("t-teal", "music", "The Song", "Sing along", "song") +
      tile("t-lilac", "moon", "The Lantern Lullaby", "For sleepy time", "lullaby") +
      (h.tale ? tile("t-peach", "paw", "Animal Story", h.tale.title || "", "talebook") : "") +
      (h.adv ? tile("t-teal", "compass", "Scripture Traveler Adventure", h.adv.title || "", "adventure") : "") +
      /* SPECIAL STORIES (Levi, 24 Dec 2026): the Christmas Special in its season, as the app's Kids page */
      specialsNow(d).map(function (sp) { return tile("t-gold", "gift", sp.title, sp.kind, "special:" + sp.id) + tile("t-lilac", "music", "The Christmas Lullaby", "The Greatest Gift Lullaby", "xmaslullaby"); }).join("") +
      /* TONIGHT'S ANIMAL PICTURE BOOK (Levi, 15 Dec 2026, as the app's) */
      (h.words && h.words.length ? tile("t-mint", "books", "Words", h.words.map(function (w) { return w.word; }).slice(0, 3).join(" · "), "words") : "") +
      (h.coloring ? tile("t-pink", "pencil", "Coloring", h.coloring.length + " page" + (h.coloring.length === 1 ? "" : "s"), "coloring") : "") +
      (h.cards ? tile("t-green", "cards", "Character Cards", h.cards.cards.length + " card" + (h.cards.cards.length === 1 ? "" : "s"), "cards") : "") +
      (h.chart ? tile("t-sky", "storychart", "Story Chart", "Color a star", "chart") : "") +
      (n.title ? tile("t-green", "map", "Where did it happen?", "See it on the map", "map") + tile("t-sky", "clock", "When did it happen?", "See it on the timeline", "when") : "") +
      (h.done ? "" : '<div class="kd-tile t-amber kd-wait"><span class="em">' + li("clock") + "</span>Getting more&hellip;</div>");
    var pages = COLOR_OPEN && h.coloring ? '<h2 class="kd-h2">Pick a page to color</h2><div class="kd-pages">' + h.coloring.map(function (p, i) {
      return '<button type="button" data-page="' + i + '" aria-label="' + esc(p.title || "Coloring page") + '"><img src="' + esc(p.url) + '" alt="" loading="lazy"></button>'; }).join("") + "</div>" : "";
    var days = NIGHTS.slice(0, 30).map(function (x) { return '<button type="button" class="kd-chip' + (x.date === d ? " on" : "") + '" data-day="' + esc(x.date) + '">' + (x.date === tonight() ? "Tonight" : esc(nice(x.date, true))) + "</button>"; }).join("");
    root.innerHTML = '<div class="kd-in">' +
      '<div class="kd-head"><div><div class="kd-kick">' + (L ? "Kids &middot; locked" : "For the kids") + '</div><h1 class="kd-h1">' + (d === tonight() ? "Tonight" : "That night") + "</h1></div>" +
        (L ? '<button type="button" class="kd-lockbtn on" id="kd-unlock">' + li("lock") + " Grown-ups</button>" : '<button type="button" class="kd-lockbtn" id="kd-lock">' + li("lock") + " Lock for my child</button>") + "</div>" +
      '<div class="kd-night">' + (pic ? '<img src="' + pic + '" alt="">' : "") + "<div><b>" + esc(n.title || "Tonight’s story") + "</b><small>" + esc(nice(d)) + (n.scripture ? " &middot; " + esc(n.scripture) : "") + "</small></div></div>" +
      (window.LSTChildren ? window.LSTChildren.whoHtml({ locked: L }) : (kidsCore(), "")) +
      (NIGHTS.length > 1 ? '<div class="kd-days">' + days + "</div>" : "") + pages +
      '<div class="kd-grid">' + tiles + "</div>" +
      (L ? "" : '<h2 class="kd-h2">For grown-ups: print</h2><div class="kd-print">' +
        '<button type="button" class="kd-pbtn" data-print="story">Print the story</button>' +
        '<button type="button" class="kd-pbtn" data-print="song">Print the song</button>' +
        '<button type="button" class="kd-pbtn" data-print="lullaby-ot">Print the Lantern Lullaby (Old Testament)</button>' +
        '<button type="button" class="kd-pbtn" data-print="lullaby-nt">Print the Lantern Lullaby (New Testament)</button>' +
        (h.coloring ? '<button type="button" class="kd-pbtn" data-print="coloring">Print the coloring pages</button>' : "") +
        (h.words && h.words.length ? '<button type="button" class="kd-pbtn" data-print="words">Print the words</button>' : "") +
        (h.chart ? '<button type="button" class="kd-pbtn" data-act="chart">Print the story chart</button>' : "") +
        (h.cards ? '<button type="button" class="kd-pbtn" data-print="cards">Print the whole month&rsquo;s character cards</button>' : "") + "</div>" +
        '<a class="kd-pbtn" style="display:block;text-align:center;text-decoration:none;margin-top:12px" href="parents.html">Parent Dashboard: stars, badges and progress</a>') +
      (L ? '<p class="kd-note">Locked: only a grown-up can unlock it, with the code. A web browser itself can still be closed; in the app the lock also uses your face or fingerprint.</p>'
         : '<p class="kd-note">Tap <b>Lock for my child</b> to keep your child on this page. Only a grown-up can unlock it, with your code.</p>') + "</div>";
  }

  /* the sheet everything opens in, over the page, with the big Back button */
  function sheet(url, title) {
    var s = document.getElementById("kd-sheet");
    if (!s) {
      s = document.createElement("div"); s.id = "kd-sheet";
      s.innerHTML = '<div class="kd-bar"><button type="button" id="kd-back">&lsaquo; Back to tonight&rsquo;s things</button><span id="kd-st"></span></div><iframe id="kd-frame" title="Kids"></iframe>';
      document.body.appendChild(s);
      document.getElementById("kd-back").onclick = closeSheet;
    }
    document.getElementById("kd-st").textContent = title || "";
    document.getElementById("kd-frame").src = url;
    s.classList.add("on"); document.body.style.overflow = "hidden";
  }
  window.addEventListener("message", function (e) { var m = e && e.data; if (m && m.type === "lst:kids-back" && e.origin === location.origin) closeSheet(); });
  function closeSheet() { var s = document.getElementById("kd-sheet"); if (!s) return; s.classList.remove("on"); document.getElementById("kd-frame").src = "about:blank"; document.body.style.overflow = ""; }
  var SPECIALS = [{ id: "greatest-gift", title: "The Greatest Gift of All", kind: "A Christmas Special", from: "11-15", to: "01-10" }];
  function specialsNow(d) { var md = String(d || tonight()).slice(5); return SPECIALS.filter(function (s) { return s.from > s.to ? (md >= s.from || md <= s.to) : (md >= s.from && md <= s.to); }); }
  function act(kind) {
    var d = DATE || tonight(), h = have(d), q = "?date=" + encodeURIComponent(d);
    if (kind.indexOf("special:") === 0) { kidStar("tale", kind, d); return sheet("animal-book.html?special=" + encodeURIComponent(kind.slice(8)), "A Christmas Special"); }
    if (kind !== "coloring") kidStar(kind === "talebook" || kind === "adventure" ? "tale" : kind === "xmaslullaby" ? "lullaby" : kind, d, d);
    if (kind === "words") window.onLSTWordSpelled = function (w) { kidStar("spell", d + "#" + String(w).toLowerCase(), d); };
    if (kind === "story") return sheet("story.html" + q, "The Story");
    if (kind === "song") return sheet("lullaby.html" + q, "The Song");
    if (kind === "lullaby") return sheet("lullaby.html?which=lantern", "The Lantern Lullaby");
    if (kind === "xmaslullaby") return sheet("lullaby.html?which=christmas", "The Christmas Lullaby");
    if (kind === "talebook" && h.tale) return sheet("animal-book.html" + q, "Animal Picture Book");
    if (kind === "adventure" && h.adv) return sheet("animal-book.html" + q + "&adventure=1", "Scripture Traveler Adventure");
    if (kind === "tale" && h.tale) { if (window.LSTStoryVoice && window.LSTStoryVoice.tale) window.LSTStoryVoice.tale(h.tale); return; }
    if (kind === "coloring" && h.coloring) { if (h.coloring.length === 1) return color(0); COLOR_OPEN = !COLOR_OPEN; draw(); return; }
    if (kind === "cards" && h.cards) return sheet("cards.html" + q, "Character Cards");
    if (kind === "words" && h.words) { var n = NIGHTS.filter(function (x) { return x.date === d; })[0] || {}; wordsLoad().then(function () { window.LSTWords.open({ words: h.words, title: n.title || "" }); }); return; }
    if (kind === "chart" && h.chart) return sheet(christian() ? (h.chart.pdf_c || h.chart.pdf) : h.chart.pdf, "Story Chart");
    /* WHERE DID IT HAPPEN? (Levi, 6 Dec 2026, as the app's): the night's place on the timeline's map, in the sheet (its Back comes
       here); the story list is loaded only when asked */
    /* WHEN DID IT HAPPEN? (Levi, 7 Dec 2026): the same night on the timeline itself, without the map */
    if (kind === "map" || kind === "when") { var nt = NIGHTS.filter(function (x) { return x.date === d; })[0] || {}, when = kind === "when";
      return placeLoad().then(function () { var id = window.LSTBookPlace.idFor("", nt.title);
        if (!id) { alert(when ? "This night is not on the timeline yet." : "This night’s place is not on the map yet."); return; }
        sheet("timeline-explore.html?night=" + encodeURIComponent(id) + (when ? "" : "&show=map"), when ? "When did it happen?" : "Where did it happen?"); }, function () { alert("The timeline could not be opened. Check the connection."); }); }
  }
  function color(i) { var h = have(DATE || tonight()), p = h.coloring && h.coloring[i]; if (!p) return;
    kidStar("coloring", (DATE || tonight()) + "#" + i, DATE || tonight());
    var th = document.documentElement.getAttribute("data-theme"); th = th === "dark" || th === "light" ? th : "navy";
    sheet(APP + "coloring.html?img=" + encodeURIComponent(p.url) + "&title=" + encodeURIComponent(p.title || "Coloring page") + "&theme=" + th + "&top=0", p.title || "Coloring"); }

  /* ---- the lock (a code; the app adds face and fingerprint) ---- */
  function hash(code) {
    var salt = "lst-kids-web-";
    try { return crypto.subtle.digest("SHA-256", new TextEncoder().encode(salt + code)).then(function (b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return x.toString(16).padStart(2, "0"); }).join(""); }); }
    catch (e) { var h = 0; (salt + code).split("").forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) | 0; }); return Promise.resolve("x" + h); }
  }
  function modal(html) {
    var m = document.getElementById("kd-modal"); if (!m) { m = document.createElement("div"); m.id = "kd-modal"; document.body.appendChild(m); }
    m.innerHTML = '<div class="kd-box"><button type="button" class="kd-x" aria-label="Close">&times;</button>' + html + "</div>"; m.classList.add("on");
    m.querySelector(".kd-x").onclick = function () { m.classList.remove("on"); };
    return m;
  }
  function closeModal() { var m = document.getElementById("kd-modal"); if (m) m.classList.remove("on"); }
  function pad(title, sub, done, extra) {
    var v = "", m = modal("<h3>" + title + "</h3><p>" + sub + '</p><div class="kd-dots"><i></i><i></i><i></i><i></i></div><div class="kd-pad">' +
      [1, 2, 3, 4, 5, 6, 7, 8, 9, "", 0, "⌫"].map(function (k) { return k === "" ? "<span></span>" : '<button type="button" data-k="' + k + '">' + k + "</button>"; }).join("") + "</div>" + (extra || ""));
    function dots() { [].forEach.call(m.querySelectorAll(".kd-dots i"), function (x, i) { x.classList.toggle("on", i < v.length); }); }
    m.querySelector(".kd-pad").onclick = function (e) { var b = e.target.closest("button[data-k]"); if (!b) return; var k = b.getAttribute("data-k");
      if (k === "⌫") v = v.slice(0, -1); else if (v.length < 4) v += k; dots();
      if (v.length === 4) { var got = v; v = ""; setTimeout(function () { dots(); done(got); }, 120); } };
    return m;
  }
  function lockStart() {
    pad("Lock for my child", "Choose a 4-number code only a grown-up knows. You will use it to unlock.", function (first) {
      pad("Type it again", "The same 4 numbers, to be sure.", function (again) {
        if (again !== first) { lockStart(); return; }
        hash(first).then(function (h) { try { localStorage.setItem(KEY, JSON.stringify({ on: true, code: h, at: Date.now() })); } catch (e) {}
          closeModal(); closeSheet(); draw(); });
      });
    });
  }
  function unlockAsk() {
    var L = lock() || {};
    pad("Grown-ups only", "Type your 4-number code to unlock.", function (got) {
      hash(got).then(function (h) { if (h === L.code) { try { localStorage.removeItem(KEY); } catch (e) {} closeModal(); draw(); } else unlockAsk(); });
    }, '<button type="button" class="kd-forgot" id="kd-forgot">Forgot the code?</button>');
    var f = document.getElementById("kd-forgot"); if (f) f.onclick = forgot;
  }
  function forgot() {
    var a = 12 + Math.floor(Math.random() * 17), b = 6 + Math.floor(Math.random() * 7);
    var m = modal("<h3>Grown-ups only</h3><p>What is <b>" + a + " &times; " + b + '</b>?</p><input id="kd-sum" inputmode="numeric"><button type="button" class="btn btn-gold" id="kd-sum-go">Unlock</button>');
    m.querySelector("#kd-sum-go").onclick = function () { if (+m.querySelector("#kd-sum").value === a * b) { try { localStorage.removeItem(KEY); } catch (e) {} closeModal(); draw(); } };
  }

  function printOne(what, d) {
    var id = what.indexOf("lullaby") === 0 ? what : null;
    var done = function (x) { location.href = "printables.html?open=" + encodeURIComponent(x); };
    if (id) return done(id);
    fetch("data/printables.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      var x = ((j && j.items) || []).filter(function (i) { return i.type === what && i.date === d; })[0];
      if (x) done(x.id); else alert("That printable is not ready yet.");
    }, function () { alert("Could not reach the printables. Check the connection."); });
  }
  function printCards(c) {
    if (!c) return;
    var month = ALLCARDS.filter(function (x) { return x.month === c.month && String(x.year) === String(c.year); }).sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
    var cards = []; month.forEach(function (x) { (x.cards || []).forEach(function (k) { cards.push({ front: k.front, back: k.back }); }); });
    wordsLoad().then(function () { return window.LSTWords.printCards(cards, (c.month || "") + " " + (c.year || "")); })
      .catch(function (e) { alert("It could not be printed: " + ((e && e.message) || "check the connection")); });
  }
  function mount(id) {
    root = document.getElementById(id); if (!root) return;
    try { var q = new URLSearchParams(location.search); var d = q.get("date"); if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) DATE = d; if (q.get("open") === "coloring") COLOR_OPEN = true; } catch (e) {}
    root.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("button"); if (!b) return;
      if (b.getAttribute("data-act")) return act(b.getAttribute("data-act"));
      if (b.getAttribute("data-day")) { var x = b.getAttribute("data-day"); DATE = x === tonight() ? "" : x; COLOR_OPEN = false; draw(); return; }
      if (b.getAttribute("data-page") != null) return color(+b.getAttribute("data-page"));
      if (b.getAttribute("data-print")) { var d0 = DATE || tonight(), h0 = have(d0), n0 = NIGHTS.filter(function (x) { return x.date === d0; })[0] || {}, what = b.getAttribute("data-print");
        if (what === "story" || what === "song" || what === "lullaby-ot" || what === "lullaby-nt") return printOne(what, d0);
        if (what === "cards") return printCards(h0.cards);
        return wordsLoad().then(function () { return b.getAttribute("data-print") === "coloring" ? window.LSTWords.printPages(h0.coloring, n0.title || "") : window.LSTWords.print(h0.words, n0.title || ""); }); }
      if (b.id === "kd-lock") return lockStart();
      if (b.id === "kd-unlock") return unlockAsk();
    });
    /* locked: the site's links lead nowhere and the browser asks before the page is left */
    document.addEventListener("click", function (e) { if (!locked()) return; var a = e.target.closest && e.target.closest("a[href]"); if (a && !root.contains(a)) { e.preventDefault(); e.stopPropagation(); } }, true);
    window.addEventListener("beforeunload", function (e) { if (locked()) { e.preventDefault(); e.returnValue = ""; } });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !locked()) { closeSheet(); if (window.LSTWords && window.LSTWords.isOpen()) window.LSTWords.close(); } });
    draw();
    var go = function () {
      var A = window.LSTData && window.LSTData.archive;
      if (!A || !auth() || !auth().signedIn()) { draw(); return; }
      A.list(60).then(function (list) { var t = todayIso(); NIGHTS = (list || []).filter(function (x) { return x.date <= t; }); draw(); }, function () { draw(); });
    };
    if (auth() && auth().ready) auth().ready(go); else go();
    if (auth() && auth().onChange) auth().onChange(function () { HAS = {}; go(); });
  }
  window.LSTKids = { mount: mount, locked: locked };
})();
