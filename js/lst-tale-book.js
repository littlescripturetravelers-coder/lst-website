/* TONIGHT'S ANIMAL PICTURE BOOK, ON THE WEBSITE (Levi, 15 Dec 2026: "everyday to have the animal story to be added as a picture
   story just like we have the little scripture traveler story of the night ... have that same voice in the animal story for the
   night read the picture story book to the kids"; THE WEBSITE GETS IT TOO): animal-book.html?date=YYYY-MM-DD opens the night's
   animal story as the app's own picture book (tale-book.html, the app's file byte for byte), full screen, its pages and pictures
   from the night's Animal Story Book (lst_tale_pages), else the story's paragraphs two to a page; the corner headphones play the
   night's own recording (js/lst-story-voice.js tale()), lighting each word on the page and turning it with the voice. */
(function () {
  var q = new URLSearchParams(location.search), DATE = q.get("date") || "", BACK = q.get("back") || "", SPECIAL = (q.get("special") || "").toLowerCase();
  /* SPECIAL STORIES (Levi, 24 Dec 2026, the Christmas Special "The Greatest Gift of All"): animal-book.html?special=<id> opens
     the app's own special (app specials/<id>/story.json: pages, pictures, Aerisita's recording and word times) in this same
     reader, open to anyone; no night and no sign-in needed. */
  var APP = "https://app.littlescripturetravelers.com/specials/";
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function P(x) { return String(x || "").replace(/\s+/g, " ").trim(); }
  function say(m) { var e = document.getElementById("tb-say"); if (e) { e.textContent = m; e.style.display = m ? "" : "none"; } }
  function storyOf(t, bk) {
    var pics = (bk && bk.pics) || {}, pages = null;
    if (bk && Array.isArray(bk.pages) && bk.pages.length) pages = bk.pages.map(function (p) { return (Array.isArray(p.text) ? p.text : [p.text]).map(P).filter(Boolean); });
    if (!pages) { var ps = (t.paragraphs || []).map(P).filter(Boolean); pages = []; for (var i = 0; i < ps.length; i += 2) pages.push(ps.slice(i, i + 2)); }
    var title = P(t.title) || "Tonight’s Animal Story";
    var beats = [{ type: "cover", img: pics.cover || t.image_url || null, alt: "Cover picture for “" + title + "”", audio: null }];
    pages.forEach(function (txt, i) { beats.push({ type: "story", img: pics[String(i + 1)] || null, alt: pics[String(i + 1)] ? "Picture " + (i + 1) + " of " + title : "", text: txt.map(esc), audio: null }); });
    beats.push({ type: "end", audio: null });
    if (t.special) return { id: "special-" + t.publish_date, night: esc(t.kind || "A Special Story"), title: esc(title), reference: "", sub: esc(t.sub || ""), sig: "Scripture Travelers Specials &middot; read by " + esc(t.voice_name || "Aerisita"), beats: beats };
    return { id: "tale-" + t.publish_date, night: "Tonight’s Animal Story", title: esc(title), reference: "", sub: subOf(t), sig: "Animal Stories &middot; read by " + esc(t.voice_name || "Levi"), beats: beats };
  }
  function specialRow(s) {
    var B = APP + s.id + "/", pics = {}, paras = [];
    if (s.cover) pics.cover = B + s.cover;
    (s.pages || []).forEach(function (p, i) { if (p.pic) pics[String(i + 1)] = B + p.pic; (Array.isArray(p.text) ? p.text : [p.text]).forEach(function (x) { paras.push(x); }); });
    return { t: { publish_date: s.id, special: true, title: s.title, kind: s.kind || "A Special Story", sub: s.sub || "", voice_name: s.voice_name || "Aerisita", paragraphs: paras,
      audio_url: s.audio ? B + s.audio : "", times_url: s.times ? B + s.times : "", image_url: s.cover ? B + s.cover : "" },
      bk: { pages: (s.pages || []).map(function (p) { return { text: p.text }; }), pics: pics } };
  }
  function show(t, bk) {
    var tpl = show.tpl;
    var json = JSON.stringify(storyOf(t, bk)).replace(/</g, "\\u003c");
    var f = document.getElementById("lst-book"), d = f.contentDocument || f.contentWindow.document;
    d.open(); d.write(tpl.replace("<script>", "<script>window.TALE_STORY=" + json + ";</" + "script>\n<script>")); d.close();
    d.addEventListener("click", function (e) { var a = e.target && e.target.closest ? e.target.closest("a") : null; if (a && (a.id === "backLink" || a.classList.contains("back"))) { e.preventDefault(); e.stopPropagation(); goBack(); } }, true);
    document.title = (t.title || "Tonight’s Animal Story") + " — Little Scripture Travelers";
    say("");
    var fab = document.getElementById("tb-fab"); fab.style.display = "";
    fab.onclick = function () { if (window.LSTStoryVoice && window.LSTStoryVoice.tale) window.LSTStoryVoice.tale(t); };
    (function ready(n) {
      var ok = false; try { ok = !!f.contentWindow.eval("typeof STORY !== 'undefined' && STORY"); } catch (e) {}
      if (ok || n > 200) window.LSTTaleBook = { tale: t, story: function () { return f.contentWindow.eval("STORY"); } };
      else setTimeout(function () { ready(n + 1); }, 50);
    })(0);
  }
  function openSpecial() {
    if (!/^[a-z0-9-]{3,40}$/.test(SPECIAL)) { say("That story is not here."); return; }
    Promise.all([fetch(APP + SPECIAL + "/story.json").then(function (r) { if (!r.ok) throw new Error("story"); return r.json(); }), fetch("tale-book.html").then(function (r) { if (!r.ok) throw new Error("page"); return r.text(); })])
      .then(function (got) { show.tpl = got[1]; var r = specialRow(got[0]); show(r.t, r.bk); })
      .catch(function () { say("The picture book could not open. Check the connection."); });
  }
  /* AN ANIMAL STORY OF ... (Levi, 23 Dec 2026, chosen "An animal story of…"): under the cover's title, the night's scripture
     story and its verses (lst_tale_source); not read along, since the recording does not say it */
  function subOf(t) { var s = t && t.source; return s && s.title ? "An animal story of <i>" + esc(s.title) + "</i>" + (s.scripture ? " &middot; " + esc(s.scripture) : "") : ""; }
  function backUrl() { return /^[a-z0-9-]+\.html(\?[^"'<>]*)?$/i.test(BACK) ? BACK : "kids.html" + (DATE ? "?date=" + encodeURIComponent(DATE) : ""); }
  function goBack() { if (window.parent && window.parent !== window) { try { window.parent.postMessage({ type: "lst:kids-back" }, location.origin); return; } catch (e) {} } location.href = backUrl(); }
  function client() { var a = window.LSTAuth; return a && a.client && a.client(); }
  function whenReady(fn, n) { var c = client(); if (c || (n || 0) > 40) return fn(c); setTimeout(function () { whenReady(fn, (n || 0) + 1); }, 150); }
  function open() {
    if (SPECIAL) return openSpecial();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(DATE)) { say("Pick a night on the Kids page first."); return; }
    whenReady(function (c) {
      if (!c) { say("Sign in to read tonight’s animal story."); return; }
      Promise.all([
        c.from("night_tales").select("publish_date,title,paragraphs,audio_url,times_url,voice_name,image_url").eq("publish_date", DATE).eq("status", "ready").maybeSingle().then(function (r) { return r && r.data; }),
        c.rpc("lst_tale_pages", { d: DATE }).then(function (r) { return r && r.data; }, function () { return null; }),
        fetch("tale-book.html").then(function (r) { if (!r.ok) throw new Error("page"); return r.text(); }),
        c.rpc("lst_tale_source", { d: DATE }).then(function (r) { return r && r.data; }, function () { return null; })
      ]).then(function (got) {
        var t = got[0], bk = got[1], tpl = got[2], src = got[3];
        if (t && src && src.title) t.source = { title: src.title, scripture: src.scripture || "" };
        if (!t) { say("That night’s animal story is not here yet. Sign in, or try another night."); return; }
        show.tpl = tpl; show(t, bk);   // the book's own script runs a moment after it is written: show() waits for its STORY
      }).catch(function () { say("The picture book could not open. Check the connection."); });
    });
  }
  window.addEventListener("message", function (e) { var d = e && e.data; if (d && d.type === "lst:back" && e.source === (document.getElementById("lst-book") || {}).contentWindow) goBack(); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", open); else open();
})();
