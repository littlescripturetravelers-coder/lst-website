/* THE SPECIALS' AMAZON LINKS (Levi, 24 Dec 2026): a special's buttons on books.html wait for the links in the app's
   specials/<id>/story.json (`amazon.paperback`, `amazon.kindle`); until Levi sends them they read "coming soon". */
(function () {
  var APP = "https://app.littlescripturetravelers.com/specials/";
  document.querySelectorAll("[data-special]").forEach(function (sec) {
    var id = sec.getAttribute("data-special");
    fetch(APP + id + "/story.json").then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      var az = (j && j.amazon) || {};
      sec.querySelectorAll("[data-special-link]").forEach(function (el) {
        var k = el.getAttribute("data-special-link"), u = az[k];
        if (!u || !/^https:\/\/(www\.)?(amazon\.[a-z.]+|amzn\.to|a\.co)\//.test(u)) return;
        var a = document.createElement("a"); a.className = el.className; a.href = u; a.target = "_blank"; a.rel = "noopener";
        a.textContent = k === "kindle" ? "Read on Kindle at Amazon" : "Paperback on Amazon";
        el.parentNode.replaceChild(a, el);
      });
    }).catch(function () {});
  });
})();
