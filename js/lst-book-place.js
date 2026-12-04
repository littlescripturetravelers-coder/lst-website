/* THE BOOK'S TIMELINE AND MAP BUTTONS, ON THE WEBSITE TOO (Levi, 4 Dec 2026: "on the story of the night ... as you turn all
   the pages ... a little icon ... it will take you right to the timeline to show you where it's at on the timeline. Then ...
   an icon ... it will open right up into the map and show you where it took place ... on all of the nightly stories"; "I don't
   want them covering any words or pictures"; "Everything I add to the app needs to be on the website"): the same two round
   buttons as the app's (www/index.html bookPlaceSync), in the book's own row after Back and the start-over button, on
   story.html (the night's book in its frame, js/lst-open.js) and read.html (a shelf story). A tap opens the World Timeline
   flown to that night (timeline-explore.html?night=<id>), or its map on the night's own place (&show=map). Nothing loads
   until a tap. */
(function () {
  var TL = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="5.5"/><ellipse cx="12" cy="8.5" rx="2.4" ry="5.5"/><path d="M6.5 8.5h11"/><path d="M3 19.5h18"/><circle cx="7" cy="19.5" r="1.4" class="ig" stroke="none"/><circle cx="12" cy="19.5" r="1.6" class="ig"/><circle cx="17" cy="19.5" r="1.4" class="ig" stroke="none"/></svg>';
  var MAP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 6.5 9 4.5l6 2 5.5-2v13l-5.5 2-6-2-5.5 2z"/><path d="M9 4.5v13M15 6.5v13"/><circle cx="12" cy="11.5" r="1.5" class="ig" stroke="none"/></svg>';
  function norm(x) { return String(x || "").toLowerCase().replace(/&#39;|’/g, "'").replace(/[^a-z0-9]/g, ""); }
  /* the library's id for a story (b9-w4-n6): its id when the page has one, else its title */
  function idFor(id, title) {
    var lib = window.LST_LIBRARY;
    var st = lib && lib.stories || [];
    if (id) { for (var i = 0; i < st.length; i++) if (st[i].id === id) return id; }
    var t = norm(title); if (!t) return "";
    for (var j = 0; j < st.length; j++) if (norm(st[j].title) === t) return st[j].id;
    return "";
  }
  /* the page the family is on (story.html?date=..., read.html?id=...), so the timeline's "Back to the story" button can return to it
     (Levi, 4 Dec 2026); the map opens at once, over the timeline (&show=map, lst-map-first in timeline-explore.html) */
  function here() { try { var f = location.pathname.split("/").pop(); return /^[a-z0-9_-]+\.html$/i.test(f) ? f + location.search.replace(/#.*$/, "") : ""; } catch (e) { return ""; } }
  function url(id, map) { var b = here(); return "timeline-explore.html?night=" + encodeURIComponent(id) + (map ? "&show=map" : "") + (b ? "&back=" + encodeURIComponent(b) : ""); }
  function add(doc, id, opts) {
    try {
      if (!doc || !id) return false;
      var row = doc.querySelector(".controls"); if (!row || doc.getElementById("lstPlace")) return !!row;
      var go = (opts && opts.go) || function (u) { window.location.href = u; };
      if (!doc.getElementById("lstPlaceCss")) {
        var st = doc.createElement("style"); st.id = "lstPlaceCss";
        st.textContent = ".controls #dots{min-width:0;flex-shrink:1;overflow:hidden}#lstPlace{display:flex;gap:.45rem;align-items:center;flex-shrink:0}" +
          "#lstPlace .pill.icon{display:inline-flex;align-items:center;justify-content:center}" +
          "#lstPlace svg{width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}" +
          "#lstPlace svg .ig{fill:#F5C518;stroke:none}#lstPlace svg .igs{stroke:#F5C518}";
        (doc.head || doc.documentElement).appendChild(st);
      }
      var w = doc.createElement("span"); w.id = "lstPlace";
      w.innerHTML = '<button class="pill icon" id="bookTlBtn" type="button" aria-label="See this story on the World Timeline" title="See it on the timeline">' + TL + "</button>" +
        '<button class="pill icon" id="bookMapBtn" type="button" aria-label="See where this story happened on the map" title="See where it happened">' + MAP + "</button>";
      var rs = doc.getElementById("restartBtn");
      if (rs && rs.parentNode === row) rs.parentNode.insertBefore(w, rs.nextSibling); else row.appendChild(w);
      w.querySelector("#bookTlBtn").addEventListener("click", function (e) { e.stopPropagation(); e.preventDefault(); go(url(id, false)); });
      w.querySelector("#bookMapBtn").addEventListener("click", function (e) { e.stopPropagation(); e.preventDefault(); go(url(id, true)); });
      ["pointerdown", "touchstart", "touchend", "mousedown"].forEach(function (t) { w.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true }); });
      return true;
    } catch (e) { return false; }
  }
  window.LSTBookPlace = { idFor: idFor, add: add, url: url };
})();
