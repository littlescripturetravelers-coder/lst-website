/* TONIGHT'S STORY — the app's Today screen, on the website.

   The same row the phone reads: the newest night published on or before
   today. Title, scripture, the traveler who carries it, the virtues it
   teaches, the story itself, the narration, and the lullaby.

   WHO SEES THE STORY is not decided here. It is decided by a rule inside
   the database, which hands back nothing at all unless the account asking
   is a subscriber, a trialer, or Levi. So a visitor who has not subscribed
   is not shown a trimmed-down story — there is no story here to trim. They
   are shown a real sample night from the free stories, plainly labelled,
   and js/lst-gate.js invites them in.

   This page is the DEVOTIONAL and nothing else. The picture book and the
   lullaby each have a page of their own — story.html and lullaby.html, opened
   from the resource links near the top — because printing all three down one
   page meant a family scrolled past the whole lullaby to reach the questions.

   js/lst-read.js reads the devotional apart and hands back its pieces, and
   they are set here in the website's own type: one comfortable column,
   headings that match the rest of the site, and the story given the most room.

   Two things carried over from the app because they matter at bedtime: the
   text size (kept, so a family sets it once) and read-aloud.

   Mount with: LSTTonight.mount("lst-tonight")
*/
(function () {
  var root = null, night = null, loaded = false, loadError = "";
  function param(k) { try { return new URLSearchParams(location.search).get(k) || ""; } catch (e) { return ""; } }
  /* which reading depth of the night is showing. KEPT (Levi, 26 Oct 2026: "when I click on story of the night
     and I have chosen deep read it should stay deep read ... and save the spot on the webpage you had left"):
     the depth chosen stays chosen on this device, and the spot on the page is kept per night for the way back. */
  var depth = 0;
  try { var kd = parseInt(localStorage.getItem("lst:tonight:depth"), 10); if (kd >= 0 && kd < 6) depth = kd; } catch (e) {}
  function keepDepth() { try { localStorage.setItem("lst:tonight:depth", String(depth)); } catch (e) {} }
  /* the story and the lullaby open in this same tab (as in the app), and the way back finds the spot: kept when
     one of them is opened, used once on the way back within two hours, then let go */
  var SPOT = "lst:tonight:spot";
  function keepSpot() { try { if (night && loaded) localStorage.setItem(SPOT, JSON.stringify({ d: night.date || "", y: Math.round(window.scrollY || 0), at: Date.now() })); } catch (e) {} }
  var spotBack = false;   /* the spot is put back once, the first time the night is drawn */
  function backToSpot() {
    if (spotBack || !night) return; spotBack = true;
    var y = 0;
    try { var k = JSON.parse(localStorage.getItem(SPOT) || "null"); localStorage.removeItem(SPOT);
      if (k && k.d === (night.date || "") && Date.now() - k.at < 2 * 3600 * 1000) y = k.y || 0; } catch (e) {}
    if (!y) return;
    /* the page grows as its pictures, fonts and the account's answer arrive: keep the spot while it settles
       (up to four seconds, and whenever the page changes size), and let go the moment the reader touches or scrolls */
    /* the four seconds start when the page first gets the chance to move (a long night can keep the browser busy
       drawing for longer than that, and the spot used to be given up before it was ever put back) */
    var until = 0, mine = false;
    function letGo() { mine = true; }
    ["wheel", "touchstart", "keydown", "mousedown"].forEach(function (ev) { window.addEventListener(ev, letGo, { once: true, passive: true }); });
    function put() {
      if (!until) until = Date.now() + 4000;
      if (mine || Date.now() > until) return;
      if (Math.abs(window.scrollY - y) > 4 && document.documentElement.scrollHeight > y) window.scrollTo({ top: y, left: 0, behavior: "instant" });   /* the site scrolls smoothly; the way back jumps */
    }
    [0, 120, 400, 900, 1600, 2400, 3200, 4000].forEach(function (ms) { setTimeout(put, ms); });
    try { if (window.ResizeObserver) { var ro = new ResizeObserver(put); ro.observe(document.body); setTimeout(function () { ro.disconnect(); }, 8000); } } catch (e) {}
    if (document.readyState !== "complete") window.addEventListener("load", put, { once: true });
  }

  /* Text size, remembered on this device. The app has the same idea in its
     settings; a family that needs bigger letters needs them every night. */
  var SIZES = [0.92, 1, 1.12, 1.28, 1.45];
  var sizeIx = 1;
  try {
    var kept = parseInt(localStorage.getItem("lst:read:size"), 10);
    if (kept >= 0 && kept < SIZES.length) sizeIx = kept;
  } catch (e) {}
  function applySize() {
    if (!root) return;
    var box = root.querySelector(".rd");
    if (box) box.style.setProperty("--rd-size", (1.06 * SIZES[sizeIx]).toFixed(3) + "rem");
    try { localStorage.setItem("lst:read:size", String(sizeIx)); } catch (e) {}
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* A scripture reference, turned into a link if js/lst-refs.js is loaded and
     left as plain escaped text if it is not. */
  function sref(s) {
    return (window.LSTRefs && s) ? window.LSTRefs.text(s) : esc(s);
  }
  function auth() { return window.LSTAuth; }

  var MONTHS = ["January","February","March","April","May","June",
                "July","August","September","October","November","December"];
  var DAYS = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
  function prettyDate(d) {
    if (!d) return "";
    var p = String(d).split("-");
    if (p.length !== 3) return d;
    var dt = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return DAYS[dt.getDay()] + ", " + parseInt(p[2], 10) + " " +
           (MONTHS[parseInt(p[1], 10) - 1] || p[1]) + " " + p[0];
  }

  /* Read-aloud, the way the app does it: the browser's own voice, reading
     what is actually on the screen. Stops when the page changes under it. */
  var speaking = false;
  function readableText() {
    var box = root && root.querySelector(".rd-body");
    if (!box) return "";
    return (box.innerText || "")
      .replace(/[\u2605\u2606\u2726\u00b7]/g, " ")
      .replace(/\n{2,}/g, ". ")
      .replace(/\s{2,}/g, " ")
      .trim();
  }
  function stopReading() {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    speaking = false;
  }
  function toggleRead() {
    var synth = window.speechSynthesis;
    if (!synth) return;
    if (speaking) { stopReading(); render(); return; }
    var words = readableText();
    if (!words) return;
    var u = new SpeechSynthesisUtterance(words);
    u.rate = 0.95; u.pitch = 1;
    var voices = synth.getVoices() || [];
    for (var i = 0; i < voices.length; i++) {
      if (/^en/i.test(voices[i].lang || "")) { u.voice = voices[i]; break; }
    }
    u.onend = u.onerror = function () { speaking = false; render(); };
    synth.cancel();
    synth.speak(u);
    speaking = true;
    render();
  }

  function paragraphs(text) {
    return String(text || "").split(/\n\s*\n/).filter(function (p) { return p.trim(); })
      .map(function (p) { return "<p>" + esc(p.trim()) + "</p>"; }).join("");
  }

  function load() {
    if (!window.LSTData || !auth() || !auth().signedIn()) {
      night = null; loaded = true; return Promise.resolve();
    }
    /* a past day's devotional, opened from the Lantern Archive (tonight.html?date=YYYY-MM-DD) */
    var date = /^\d{4}-\d{2}-\d{2}$/.test(param("date")) ? param("date") : "";
    return (date ? window.LSTData.archive.full(date) : window.LSTData.archive.tonight())
      .then(function (n) { loaded = true; loadError = ""; night = n; })
      .catch(function (e) {
        loaded = true; night = null;
        loadError = (e && e.message) || "We couldn't load tonight's story.";
      });
  }

  /* --------------------------------------------------------- the free peek
     A real story from the library's free shelf, so a visitor sees the shape
     of a night rather than a locked door. Only the public teaser — the full
     text of even a free story lives behind the database rule. */
  function sample() {
    var L = window.LST_LIBRARY;
    if (!L || !L.stories || !L.stories.length) return null;
    var free = (L.meta && L.meta.freeStoryIds) || [];
    for (var i = 0; i < free.length; i++) {
      for (var j = 0; j < L.stories.length; j++) {
        if (L.stories[j].id === free[i]) return L.stories[j];
      }
    }
    return L.stories[0];
  }

  function virtueChips(ids) {
    return (ids || []).map(function (v) {
      var name = window.LSTData ? window.LSTData.virtueName(v) : v;
      return '<span class="mp-badge mp-badge-w">' + esc(name) + "</span>";
    }).join("");
  }

  function peekView() {
    var s = sample();
    var chips = s ? virtueChips(s.virtues) : "";
    return '' +
      '<article class="mp-card" id="lst-peek">' +
        '<p class="mp-meta">A sample night &middot; this is what arrives every evening</p>' +
        "<h3 style=\"font-family: var(--font-display);font-weight:600;color:var(--ink);font-size:1.35rem;margin:.2rem 0 .5rem;\">" +
          esc(s ? s.title : "One short story, every night") + "</h3>" +
        (s && s.scripture ? '<p class="mp-meta">' + sref(s.scripture) + "</p>" : "") +
        (chips ? '<div style="margin:.6rem 0 1rem;">' + chips + "</div>" : "") +
        '<div class="mp-story">' + (s && s.teaser ? "<p>" + esc(s.teaser) + "</p>"
          : "<p>A beginning, a worry, and a hopeful ending &mdash; in the smallest words that still carry the meaning.</p>") + "</div>" +
        (s && s.teachingNote
          ? '<p class="mp-sub">For the grown-up reading it</p><p class="mp-text">' +
            esc(s.teachingNote) + "</p>" : "") +
      "</article>" +
      '<div class="mp-empty" style="margin-top:1.25rem;">' +
        "<h3>And then there is the rest of the night</h3>" +
        "<p>Every evening carries the story, a lullaby to sing together, the narration if a voice is easier than reading aloud, and a page in your family&rsquo;s own book. Your first seven days are free.</p>" +
        '<a class="mp-btn mp-btn-gold" href="subscribe.html#plans" style="text-decoration:none;display:inline-block;" onclick="return openTrialSignup(\'monthly\')">' + (window.LST_FREE_FOR_NOW ? "Create a free account" : "Start the free week") + '</a>' +
        '<p class="mp-note" style="padding:.9rem 0 0;font-size:.87rem;">Already a subscriber? ' +
          '<button type="button" class="mp-link" id="t-signin">Sign in</button></p>' +
      "</div>";
  }

  /* Signed in, but the database handed back nothing. That is the paywall
     answering, or a night that hasn't been published yet — say which. */
  function lockedView() {
    return '' +
      '<div class="mp-empty">' +
        '<div class="mp-empty-i">&#127769;</div>' +
        "<h3>Nothing has arrived for tonight yet</h3>" +
        "<p>Either tonight&rsquo;s story hasn&rsquo;t been published, or this account&rsquo;s subscription isn&rsquo;t open. The nightly story comes with The Lantern &mdash; a free week opens it too.</p>" +
        '<a class="mp-btn mp-btn-gold" href="subscribe.html#plans" style="text-decoration:none;display:inline-block;" onclick="return openTrialSignup(\'monthly\')">' + (window.LST_FREE_FOR_NOW ? "Create a free account" : "Start the free week") + '</a>' +
      "</div>" + peekView();
  }

  /* -------------------------------------------------------------- the night
     Three readers, one column. Each section only appears if the night
     actually carries it, so a light night simply reads shorter. */
  function toolsView() {
    var canSpeak = !!window.speechSynthesis;
    return '' +
      '<div class="rd-tools">' +
        '<span class="rd-tool-lbl">Text size</span>' +
        '<button type="button" class="rd-tool" id="t-smaller" aria-label="Smaller text">&minus;</button>' +
        '<button type="button" class="rd-tool" id="t-bigger" aria-label="Bigger text">A+</button>' +
        (canSpeak
          ? '<button type="button" class="rd-tool' + (speaking ? " on" : "") + ' rd-spacer" id="t-read">' +
              (speaking ? "&#9209; Stop reading" : "&#128266; Read it to me") + "</button>"
          : "") +
      "</div>";
  }

  function headView(n) {
    var stamp = [];
    if (n.book) stamp.push("Book " + n.book);
    if (n.week) stamp.push("Week " + n.week);
    if (n.night) stamp.push("Night " + n.night);

    return '' +
      '<p class="mp-meta">' + esc(prettyDate(n.date)) +
        (stamp.length ? " &middot; " + stamp.map(esc).join(" &middot; ") : "") + "</p>" +
      "<h2 style=\"font-family: var(--font-display);font-weight:600;color:var(--ink);font-size:clamp(1.5rem,4.4vw,2.15rem);margin:.15rem 0 .55rem;line-height:1.18;\">" +
        (n.title ? esc(n.title) : "Tonight&rsquo;s story") + "</h2>" +
      (n.scripture ? '<p class="mp-meta">' + sref(n.scripture) + "</p>" : "") +
      (n.traveler ? '<p style="margin:.2rem 0 .7rem;color:var(--ink-62);font-size:.9rem;">Carried by ' +
        esc(n.traveler) + "</p>" : "") +
      (virtueChips(n.virtues) ? '<div style="margin:.5rem 0 1.4rem;">' + virtueChips(n.virtues) + "</div>" : "");
  }

  /* the read-aloud sits in the navy top, not as a card, so the parent's questions are the first card (Levi, 6 Dec 2026) */
  function narrationView(n) {
    if (!n.audio) return "";
    return '<div class="tl-narr"><span>&#128266; Listen to tonight&rsquo;s Lantern</span>' +
      '<audio controls preload="none" src="' + esc(n.audio) + '" style="width:100%;margin-top:.4rem;"></audio></div>';
  }

  /* ----------------------------------------------------- tonight's resources
     The app's Lantern shows three buttons here, and their links point at
     files that live inside the app bundle — they cannot work on the website.
     So the same three are built from what the night actually carries, each
     opening a page of its own. */
  /* the song's own name, as the Lantern's resource button writes it ("You Are a Gift") */
  function songName(n) {
    var m = String(n.html || "").match(/href="(?![^"]*travelers-lullaby)[^"]*lullaby[^"]*"[\s\S]{0,400}?toolkit-sub">([^<]+)</);
    if (!m) return "";
    var d = document.createElement("textarea"); d.innerHTML = m[1]; return d.value.trim();
  }

  function resourcesView(n, threeOnly) {
    var d = n.date ? "?date=" + encodeURIComponent(n.date) : "";
    var items = [];
    /* The phone's order (Levi, 1 Dec 2026: "mirror the phone's different resources for the night"):
       the signature lullaby, tonight's lullaby, then tonight's story. No "Listen to Tonight's Story"
       button (Levi, 23 Nov 2026): the picture book has its own headphones. The signature lullaby
       belongs to no night: the night's own link if it names one, otherwise the website's copy. */
    items.push({ ico: "&#127926;",
      href: /^https?:/i.test(n.lanternLink || "") ? n.lanternLink : "lullaby.html?which=lantern",
      title: "The Lantern Lullaby &mdash; Lyrics &amp; Music",
      sub: "Our signature Old Testament lullaby" });
    if (n.songHtml || n.songAudio) {
      items.push({ ico: "&#127925;", href: "lullaby.html" + d,
        title: "Tonight&rsquo;s Lullaby &mdash; Lyrics &amp; Music",
        sub: esc(songName(n) || n.title || "The song for this night") });
    }
    if (n.bookHtml) {
      items.push({ ico: "&#128214;", primary: true, href: "story.html" + d,
        title: "Tonight&rsquo;s Story",
        sub: [n.book ? "Book " + n.book : "", n.week ? "Week " + n.week : "",
              n.night ? "Night " + n.night : "", n.title]
             .filter(Boolean).map(esc).join(" &middot; ") });
    }
    return '<section class="rd-card tl-res"><h3 class="rd-label">Tonight&rsquo;s Resources</h3>' +
      items.map(function (it) {
        return '<a class="tl-resbtn' + (it.primary ? " tl-resprim" : "") + '" href="' + esc(it.href) + '"' +
          (/^https?:/i.test(it.href) ? ' target="_blank" rel="noopener"' : "") + ">" +
          '<span class="tl-ri">' + it.ico + "</span>" +
          "<span><b>" + it.title + "</b>" + (it.sub ? "<small>" + it.sub + "</small>" : "") + "</span></a>";
      }).join("") + '<div class="tl-extras" data-date="' + esc(n.date || "") + '"' + (threeOnly ? ' data-only="tale"' : "") + "></div>" + "</section>";
  }

  /* THE NIGHT'S EXTRAS, AS IN THE APP (Levi, 4 Dec 2026: "the website should mirror the app and have everything the app
     has"): after the night's own three, Tonight's Animal Story (night_tales, played in this site's player with its word
     lighting and its picture, js/lst-story-voice.js tale()) and Tonight's Character Cards (data/cards.json, cards.html?date=);
     for the owner, Tonight's Picture: the ChatGPT prompt night-tale wrote and the picture made from it. Asked for only when
     a night is drawn, one small row each. */
  var EXTRAS = {};
  function extrasFor(date, only) {
    var key = date + (only ? "|tale" : "");
    if (EXTRAS[key]) return EXTRAS[key];
    var sb = auth() && auth().client && auth().client();
    var tale = (sb && date) ? sb.from("night_tales").select("publish_date,title,animal,hero,audio_url,times_url,seconds,status,voice_name,image_url")
      .eq("publish_date", date).eq("status", "ready").maybeSingle().then(function (r) { return r && r.data && r.data.audio_url ? r.data : null; }, function () { return null; }) : Promise.resolve(null);
    /* the Lantern asks only for the animal story: nothing else is fetched for it (21 Dec 2026) */
    /* Tonight's Scripture Traveler Adventure: answers only once Levi turns it on for families (lst_settings adventure_public) */
    var adv = (sb && sb.rpc && date) ? sb.rpc("lst_adventure_public", { d: date }).then(function (r) { return r && r.data && r.data.title ? r.data : null; }, function () { return null; }) : Promise.resolve(null);
    if (only) return (EXTRAS[key] = Promise.all([tale, null, null, null, adv]));
    var cards = fetch("data/cards.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { return ((j && j.nights) || []).filter(function (x) { return x.date === date; })[0] || null; }, function () { return null; });
    /* this week's story chart (Levi, 4 Dec 2026: "the story chart for the week should also be included in the tonight's
       resources for every night"), made each week by the nightly job into data/charts.json */
    var chart = fetch("data/charts.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { return ((j && j.charts) || []).filter(function (c) { return (c.dates || []).indexOf(date) >= 0; })[0] || null; }, function () { return null; });
    /* tonight's coloring pages and words (Levi, 4 Dec 2026), night_coloring */
    var col = (sb && date) ? sb.from("night_coloring").select("pages,words,title").eq("publish_date", date).maybeSingle()
      .then(function (r) { return (r && r.data) || null; }, function () { return null; }) : Promise.resolve(null);
    return (EXTRAS[key] = Promise.all([tale, cards, chart, col, adv]));
  }
  function extraBtn(ico, title, sub, href) {
    return '<a class="tl-resbtn" href="' + esc(href || "#") + '"' + (href ? "" : ' role="button"') + '><span class="tl-ri">' + ico + "</span><span><b>" + title + "</b>" +
      (sub ? "<small>" + esc(sub) + "</small>" : "") + "</span></a>";
  }
  var APPW = "https://app.littlescripturetravelers.com/", WLOAD = null;
  function wordsOf(list, title) { var w = (list || []).filter(function (x) { return x && x.word; }); if (w.length) return w; var seen = {};
    return String(title || "").replace(/[^A-Za-z'’ -]/g, " ").split(/\s+/).filter(function (x) { var l = x.toLowerCase(); if (x.length < 3 || /^(the|a|an|and|of|to|in|on|for|with|is|are|was|be|his|her|my|me|we|he|she|it|at|by|from|that|this|will|all|our|your)$/i.test(x) || seen[l]) return false; seen[l] = 1; return true; }).slice(0, 5).map(function (x) { return { word: x, kind: "story", say: "" }; }); }
  function wordsOpen(ws, title) {
    window.LST_WORDS_BASE = APPW;
    if (!WLOAD) WLOAD = window.LSTWords ? Promise.resolve() : new Promise(function (res, rej) { var sc = document.createElement("script"); sc.src = APPW + "js/words-practice.js"; sc.onload = res; sc.onerror = function () { WLOAD = null; rej(); }; document.head.appendChild(sc); });
    WLOAD.then(function () { window.LSTWords.open({ words: ws, title: title }); });
  }
  function fillExtras() {
    var box = root && root.querySelector(".tl-extras"); if (!box) return;
    var date = box.getAttribute("data-date"); if (!date) return;
    extrasFor(date, box.getAttribute("data-only") === "tale").then(function (a) {
      var tale = a[0], cn = a[1];
      box = root && root.querySelector('.tl-extras[data-date="' + date + '"]'); if (!box) return;
      var html = "";
      if (tale) html += '<span class="tl-tale">' + extraBtn("&#128062;", "Tonight&rsquo;s Animal Story",
        (tale.title || "") + " · read by " + (tale.voice_name || "Levi") + (tale.seconds ? " · about " + Math.max(1, Math.round(tale.seconds / 60)) + " min" : "")) + "</span>";
      /* ON THE MORNING LANTERN, ONLY THE ANIMAL STORY (Levi, 21 Dec 2026: "Also please add the animal story to tonight's
         resources"), after the night's three; it opens the night's animal picture book read aloud, as the Kids page does */
      var only = box.getAttribute("data-only") === "tale";
      if (only) html = tale ? '<span class="tl-tale">' + extraBtn("&#128062;", "Tonight&rsquo;s Animal Story",
        (tale.title || "") + " · read by " + (tale.voice_name || "Levi") + (tale.seconds ? " · about " + Math.max(1, Math.round(tale.seconds / 60)) + " min" : ""),
        "animal-book.html?date=" + encodeURIComponent(date)) + "</span>" : "";
      if (a[4]) html += '<span class="tl-adv">' + extraBtn("&#129517;", "Tonight&rsquo;s Scripture Traveler Adventure", (a[4].title || "") + " · a read-aloud adventure", "animal-book.html?date=" + encodeURIComponent(date) + "&adventure=1") + "</span>";
      if (!only && cn && cn.cards && cn.cards.length) html += extraBtn("&#127183;", "Tonight&rsquo;s Character Cards",
        cn.cards.length + " card" + (cn.cards.length === 1 ? "" : "s") + " from tonight’s story · tap to flip, print", "cards.html?date=" + encodeURIComponent(date));
      /* the owner's picture prompt is not here (Levi, 4 Dec 2026: "I don't want that there"): My Account, Owner (js/lst-tale-art.js) */
      var col = (only ? null : a[3]) || {}, cps = col.pages || [];
      /* TONIGHT'S COLORING PAGES and TONIGHT'S WORDS (Levi, 4 Dec 2026), as the app's: the pages open on the Kids page (to color and
         to print); the words in the app's own tools, loaded from the web app */
      if (cps.length) html += extraBtn("&#127912;", "Tonight&rsquo;s Coloring Pages", cps.length + " page" + (cps.length === 1 ? "" : "s") + " from tonight’s story · color them or print them", "kids.html?date=" + encodeURIComponent(date) + "&open=coloring");
      var ws = only ? [] : wordsOf(col.words, col.title || (root && root.querySelector(".tl-title") || {}).textContent);
      if (ws.length) html += '<span class="tl-words">' + extraBtn("&#128292;", "Tonight&rsquo;s Words", ws.map(function (w) { return w.word; }).slice(0, 4).join(" · ") + " · hear, spell and write them") + "</span>";
      var ch = only ? null : a[2];
      if (ch) { var chr = (window.LST_EDITION || document.documentElement.getAttribute("data-edition")) === "christian";
        html += extraBtn("&#128197;", "This Week&rsquo;s Story Chart", "Week " + ch.week + ((chr ? (ch.books_c || ch.books) : ch.books) ? " · " + (chr ? (ch.books_c || ch.books) : ch.books) : "") + " · color a star each night",
          (chr ? (ch.pdf_c || ch.pdf) : ch.pdf)); }
      /* the buttons arrive after the page is laid out (and after a family coming back is returned to their spot): when they are
         above what is being read, the page is moved by the same amount, so the words stay still */
      var oldH = box.offsetHeight, above = box.getBoundingClientRect().bottom < 80;
      box.innerHTML = html;
      if (above) { var d0 = box.offsetHeight - oldH; if (d0) window.scrollBy(0, d0); }
      var cl = box.querySelector('a.tl-resbtn[href$=".pdf"]'); if (cl) { cl.target = "_blank"; cl.rel = "noopener"; }
      var wb = box.querySelector(".tl-words a"); if (wb) wb.addEventListener("click", function (e) { e.preventDefault(); wordsOpen(ws, col.title || ""); });
      var tb = only ? null : box.querySelector(".tl-tale a"); if (tb) tb.addEventListener("click", function (e) { e.preventDefault(); if (window.LSTStoryVoice && window.LSTStoryVoice.tale) window.LSTStoryVoice.tale(tale); });
    });
  }
  function keepView() {
    /* js/lst-keep.js fills this: the Family Circle and the Study Journal,
       the same two the app puts at the foot of a night. */
    return '<div id="lst-keep"></div>' +
      '<p class="rd-aside">Everything you write here is in the app too, and gathered in ' +
        '<a href="family-stories.html">your family&rsquo;s stories</a> and ' +
        '<a href="journal.html">your journal</a>. ' +
        'Every night we have sent is in <a href="archive.html">The Lantern Archive</a>.</p>';
  }

  /* The Lantern carries the same night written four ways — quick through to
     the whole study. Offer the choice only when the night really has one. */
  function cardCount(html) { return (String(html || "").match(/<section class="rd-card/g) || []).length; }

  function depthsView(eds) {
    if (!eds || eds.length < 2) return "";
    return '<div class="tl-tabs" role="tablist" aria-label="How deep to read">' +
      eds.map(function (e, i) {
        return '<button type="button" role="tab" class="tl-tab" data-depth="' + i + '" aria-selected="' + (i === depth) + '">' +
          esc(e.label) + "<small>" + (cardCount(e.html) + 1) + " cards</small></button>";
      }).join("") + "</div>";
  }

  /* The night, drawn the way the home page's sample draws it (Levi, 1 Dec 2026: "I want it to look
     like the sample"): a navy top with the date, the title, tonight's scripture and the three reads,
     then Tonight's Resources (back since 20 Dec 2026), then every card in order on a soft page. */
  function nightView(n) {
    var told = window.LSTRead ? window.LSTRead.story(n.html, n.text) : { ok: false, html: "", editions: [] };
    var eds = told.editions || [];
    if (depth >= eds.length) depth = 0;

    var body = eds.length ? eds[depth].html
      : told.ok ? told.html
      : (n.text ? '<section class="rd-card rd-telling"><h3 class="rd-label">Tonight&rsquo;s story</h3>' +
          paragraphs(n.text) + "</section>"
        : '<p class="mp-note">The text of tonight&rsquo;s story hasn&rsquo;t been added yet.</p>');

    var stamp = [];
    if (n.book) stamp.push("Book " + n.book);
    if (n.week) stamp.push("Week " + n.week);
    if (n.night) stamp.push("Night " + n.night);

    return '<div class="rd tl">' +
      '<div class="tl-top">' +
        '<div class="tl-meta"><span>The Morning Lantern</span><span class="tl-ex">Tonight</span></div>' +
        '<div class="tl-eyebrow">' + esc(prettyDate(n.date)) + (stamp.length ? " &nbsp;&#9733;&nbsp; " + stamp.map(esc).join(" &middot; ") : "") + "</div>" +
        '<h1 class="tl-title">' + (n.title ? esc(n.title) : "Tonight&rsquo;s story") + "</h1>" +
        (n.scripture ? '<div class="tl-ref">Tonight&rsquo;s Scripture &middot; ' + sref(n.scripture) + "</div>" : "") +
        depthsView(eds) + narrationView(n) +
      "</div>" +
      '<div class="tl-cards rd-body">' +
        /* TONIGHT'S RESOURCES BACK IN THE MORNING LANTERN (Levi, 20 Dec 2026: "start to have tonight's resources in the morning
           lantern again ... the link to the scripture story as well as the lullaby for that night and the lantern lullaby"): the
           three buttons only, above the parent's questions as in the Lantern itself. The animal story, the character cards, the
           coloring pages, the words and the story chart stay on the Kids page, where they moved on 6 Dec 2026. */
        '<div id="lst-admin"></div>' + toolsView() +
        resourcesView(n, true) + body + keepView() +
      "</div>" +
      '<div class="tl-foot">The same Morning Lantern the app sends each morning.</div>' +
    "</div>";
  }

  /* the sample's colours: the parent's questions gold, the Atonement teal, the rest in turn */
  function colourCards() {
    var i = 0;
    root.querySelectorAll(".tl-cards .rd-card").forEach(function (c) {
      if (c.classList.contains("tl-res")) return;
      if (c.classList.contains("rd-heart")) { c.classList.add("tl-heart"); return; }
      if (c.classList.contains("rd-atone-card")) { c.classList.add("tl-atone"); return; }
      c.classList.add("tl-c" + (i++ % 5 + 1));
    });
  }

  /* ---------------------------------------------------------------- render */
  function render() {
    if (!root) return;

    if (!auth() || !auth().signedIn()) {
      root.innerHTML = peekView();
      var si = document.getElementById("t-signin");
      if (si) si.addEventListener("click", function () {
        auth().openSignIn("Sign in to read tonight's story.");
      });
      return;
    }
    if (!loaded) { root.innerHTML = '<p class="mp-note">Fetching tonight&rsquo;s story&hellip;</p>'; return; }
    if (loadError) { root.innerHTML = '<p class="mp-note mp-note-warn">' + esc(loadError) + "</p>"; return; }
    if (!night) { root.innerHTML = lockedView(); return; }

    root.innerHTML = nightView(night);
    colourCards();
    fillExtras();
    applySize();


    var small = document.getElementById("t-smaller");
    if (small) small.addEventListener("click", function () {
      if (sizeIx > 0) { sizeIx--; applySize(); }
    });
    var big = document.getElementById("t-bigger");
    if (big) big.addEventListener("click", function () {
      if (sizeIx < SIZES.length - 1) { sizeIx++; applySize(); }
    });
    var rd = document.getElementById("t-read");
    if (rd) rd.addEventListener("click", toggleRead);

    /* The owner's controls, if it is the owner looking. */
    if (window.LSTAdmin) {
      window.LSTAdmin.strip(document.getElementById("lst-admin"), night, function (what) {
        if (what === "deleted") { night = null; loaded = false; load().then(render); }
      });
    }

    /* Every question on the page becomes something you can answer, and the
       two writing cards go in below the night. */
    if (window.LSTKeep) {
      window.LSTKeep.enhance(root, night);
      window.LSTKeep.bottom("lst-keep", night);
    }

    /* leaving for the story (or anywhere) keeps the spot to come back to */
    root.querySelectorAll('a[href^="story.html"],a[href^="lullaby.html"]').forEach(function (a) {
      a.addEventListener("click", keepSpot);
    });
    if (!window.__lstSpotHide) { window.__lstSpotHide = 1; window.addEventListener("pagehide", keepSpot); }
    backToSpot();

    root.querySelectorAll("[data-depth]").forEach(function (b) {
      b.addEventListener("click", function () {
        stopReading();
        depth = parseInt(this.getAttribute("data-depth"), 10) || 0;
        keepDepth();
        var y = window.scrollY;
        render();
        window.scrollTo(0, y);      /* stay where you were reading */
      });
    });
  }

  window.addEventListener("pagehide", stopReading);
  window.addEventListener("beforeunload", stopReading);

  window.LSTTonight = {
    keepSpot: keepSpot,
    mount: function (elm) {
      root = typeof elm === "string" ? document.getElementById(elm) : elm;
      if (!root || !auth()) return;
      auth().ready(function () {
        if (auth().signedIn()) load().then(render); else render();
      });
      auth().onChange(function () {
        stopReading();
        loaded = false; spotBack = false;
        if (auth().signedIn()) { render(); load().then(render); }
        else { night = null; loaded = true; render(); }
      });
    }
  };
})();
