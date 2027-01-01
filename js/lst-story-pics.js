/* THE STORY'S PICTURES ON THE WEBSITE (Levi, 1 Jan 2027: "Build the upload button"; the app's CLAUDE.md, THE STORY'S PICTURES):
   the full-size pictures Levi adds under the app's Owner, Story Pictures (or My Account, Owner, here) take the place of the small
   pictures a scripture story page carries, the same way the app's storyPicsSwap() does. One small database call a story
   (lst_story_pictures, open to visitors), only for a page with numbered pictures (STORY.pictureCodes). The key is the book's
   title and the night's code ("Come and See!|w1n2"), shared by every copy of the page. */
(function () {
  "use strict";
  var CACHE = {};
  function keyOf(st) {
    if (!st || !st.pictureCodes) return "";
    var pc = st.pictureCodes, c = String(pc["1"] || pc[Object.keys(pc)[0]] || "").replace(/-\d+$/, "");
    return c && st.bookTitle ? st.bookTitle + "|" + c : "";
  }
  function fetchMap(key) {
    if (CACHE[key]) return CACHE[key];
    var c = window.LSTAuth && window.LSTAuth.client ? window.LSTAuth.client() : null;
    if (!c) return Promise.resolve({});
    CACHE[key] = c.rpc("lst_story_pictures", { p_id: key }).then(function (r) { return (r && r.data) || {}; }, function () { return {}; });
    return CACHE[key];
  }
  /* beats[n].img for every picture added; the cover its own (0) or the story picture it shares. Returns the beats changed. */
  function apply(st, map) {
    var beats = st.beats || [], was = beats.map(function (b) { return b.img; }), want = was.slice(), any = false;
    beats.forEach(function (b, i) { if (b.img && map[i]) want[i] = map[i]; });
    if (beats[0] && beats[0].type === "cover" && was[0]) {
      var j = -1; for (var k = 1; k < was.length; k++) if (was[k] === was[0]) { j = k; break; }
      if (map["0"]) want[0] = map["0"]; else if (j > 0 && map[j]) want[0] = map[j];
    }
    beats.forEach(function (b, i) { if (want[i] !== was[i]) { b.img = want[i]; any = true; } });
    return any ? want : null;
  }
  function paint(el, u) {
    if (!el || !u) return;
    var im = el.querySelector(".art img"), bg = el.querySelector(".artbg");
    if (im) im.src = u; if (bg) bg.style.backgroundImage = 'url("' + u + '")';
  }
  /* a story page written into a frame (story.html): its engine keeps STORY, i, sheets and front in the page's own scope */
  function swapFrame(d) {
    try {
      var w = d && d.defaultView; if (!w) return;
      var st = w.eval('typeof STORY!=="undefined"?STORY:null'), key = keyOf(st); if (!key) return;
      fetchMap(key).then(function (map) {
        if (!map || !Object.keys(map).length) return;
        var want = apply(st, map); if (!want) return;
        try { var r = w.eval("[i,sheets[front]]"); paint(r[1], want[r[0]]); } catch (e) {}
      });
    } catch (e) {}
  }
  /* the website's own reader (js/lst-book.js): it hands its STORY and a way to draw the page on screen again */
  function swapStory(st, redraw) {
    var key = keyOf(st); if (!key) return;
    fetchMap(key).then(function (map) {
      if (!map || !Object.keys(map).length) return;
      if (apply(st, map) && typeof redraw === "function") redraw();
    });
  }
  window.LSTStoryPics = { keyOf: keyOf, apply: apply, swapFrame: swapFrame, swapStory: swapStory };
})();
