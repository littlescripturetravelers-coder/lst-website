/* THE THREE THEMES — Traditional, Dark, Light.

   The app has offered these since it shipped. This is the same three, and it
   is deliberately the SAME CONTRACT so the two never disagree:

       stored as   lst_theme          (localStorage, same key as the app)
       values      blue | dark | light
       applied as  data-theme on <html>; 'blue' carries NO attribute, because
                   it is the built-in look
       chrome      <meta name="theme-color"> follows, so the phone's own bar
                   matches the page

   ⚠️ THIS FILE GOES IN <head>, NOT AT THE FOOT.
   It has to paint the theme before the body is drawn. Loaded at the bottom, a
   family who chose Light gets a flash of navy on every page, which looks like
   a fault.

   WHERE THE CONTROL IS: My Account only (Dec 2026, Levi's call), wherever a
   page carries [data-theme-picker]. Not in the header or phone menu.

   ⚠️ Colours are tokens now (see the top of style.css). If you add a rule with
   a literal `color: rgba(255,255,255,…)` or `color: #fff`, it will be right in
   two themes and invisible in the third.
*/
(function () {
  "use strict";

  var KEY = "lst_theme";
  var THEMES = ["blue", "dark", "light"];
  var LABEL = { blue: "Traditional", dark: "Dark", light: "Light" };
  var BAR   = { blue: "#1B2D5F", dark: "#14171F", light: "#FFFFFF" };

  /* A page may lock itself to one look with
         <meta name="lst:theme-lock" content="blue">
     The Sacred World Timeline does. It is a night sky drawn on a canvas with
     its own stars and its own hand-placed colours; on paper it would be a
     white square with white writing on it. A locked page still stores nothing
     and changes nothing — the family's choice is untouched everywhere else. */
  function locked() {
    var m = document.querySelector('meta[name="lst:theme-lock"]');
    var v = m && m.content;
    return THEMES.indexOf(v) === -1 ? null : v;
  }

  function saved() {
    var l = locked();
    if (l) return l;
    try {
      var v = localStorage.getItem(KEY);
      return THEMES.indexOf(v) === -1 ? "blue" : v;
    } catch (e) { return "blue"; }
  }

  function apply(name) {
    if (THEMES.indexOf(name) === -1) name = "blue";
    var h = document.documentElement;
    if (name === "blue") h.removeAttribute("data-theme");
    else h.setAttribute("data-theme", name);

    var meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "theme-color";
      (document.head || h).appendChild(meta);
    }
    meta.content = BAR[name];
    return name;
  }

  function set(name) {
    if (locked()) return locked();
    var n = apply(name);
    try { localStorage.setItem(KEY, n); } catch (e) {}
    paintControls(n);
    /* Anything that drew itself from a token can redraw if it wants to. */
    try {
      document.dispatchEvent(new CustomEvent("lst:theme", { detail: { theme: n } }));
    } catch (e) {}
    return n;
  }

  /* Painted before anything else runs. */
  var current = apply(saved());

  /* ------------------------------------------------------------ the control */
  function group(id, withLabels) {
    var g = document.createElement("div");
    g.className = "th" + (withLabels ? " th-wide" : "");
    g.id = id;
    g.setAttribute("role", "group");
    g.setAttribute("aria-label", "Colour theme");
    THEMES.forEach(function (t) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "th-b th-" + t;
      b.setAttribute("data-theme-set", t);
      b.setAttribute("aria-label", LABEL[t]);
      b.title = LABEL[t];
      b.innerHTML = '<span class="th-dot" aria-hidden="true"></span>' +
                    (withLabels ? '<span class="th-txt">' + LABEL[t] + "</span>" : "");
      b.addEventListener("click", function () { set(t); });
      g.appendChild(b);
    });
    return g;
  }

  function paintControls(name) {
    var all = document.querySelectorAll("[data-theme-set]");
    for (var i = 0; i < all.length; i++) {
      var on = all[i].getAttribute("data-theme-set") === name;
      all[i].classList.toggle("on", on);
      all[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
  }

  function place() {
    if (locked()) return;
    /* Dec 2026 (Levi): the theme control lives on My Account ONLY.
       It used to be added to the header and the phone menu as well; those
       were taken out so the header holds navigation and the one gold button.
       The saved choice still applies on every page from <head>. */
    /* and spelled out wherever a page asks for it */
    var slots = document.querySelectorAll("[data-theme-picker]");
    for (var i = 0; i < slots.length; i++) {
      if (slots[i].firstChild) continue;
      slots[i].appendChild(group("", true));
    }
    paintControls(current);
  }

  /* ------------------------------------------------------ the page margin
     Levi, 1 Dec 2026: "in the account area under settings ... choose how wide or
     narrow the margin is on the web page". Kept on this device as lst_margin:
     narrow | standard | wide; applied as data-margin on <html> ('standard' carries
     no attribute). style.css "PAGE MARGIN" does the rest, on every page. */
  var MKEY = "lst_margin", MARGINS = ["narrow", "standard", "wide"];
  var MLABEL = { narrow: "Narrow", standard: "Standard", wide: "Wide" };
  function mSaved() {
    try { var v = localStorage.getItem(MKEY); return MARGINS.indexOf(v) >= 0 ? v : "standard"; } catch (e) { return "standard"; }
  }
  function mApply(m) {
    if (m === "standard") document.documentElement.removeAttribute("data-margin");
    else document.documentElement.setAttribute("data-margin", m);
  }
  mApply(mSaved());
  function mPaint(m) {
    var all = document.querySelectorAll("[data-margin-set]");
    for (var i = 0; i < all.length; i++) {
      var on = all[i].getAttribute("data-margin-set") === m;
      all[i].classList.toggle("on", on);
      all[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
  }
  function mSet(m) {
    try { localStorage.setItem(MKEY, m); } catch (e) {}
    mApply(m); mPaint(m);
  }
  function mGroup() {
    var g = document.createElement("div");
    g.className = "th th-wide mg";
    g.setAttribute("role", "group");
    g.setAttribute("aria-label", "Page margins");
    MARGINS.forEach(function (m) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "th-b mg-" + m;
      b.setAttribute("data-margin-set", m);
      b.innerHTML = '<span class="mg-ico" aria-hidden="true"><i></i></span><span class="th-txt">' + MLABEL[m] + "</span>";
      b.addEventListener("click", function () { mSet(m); });
      g.appendChild(b);
    });
    return g;
  }
  function mPlace() {
    var slots = document.querySelectorAll("[data-margin-picker]");
    for (var i = 0; i < slots.length; i++) if (!slots[i].firstChild) slots[i].appendChild(mGroup());
    mPaint(mSaved());
  }
  var placeTheme = place;
  place = function () { placeTheme(); mPlace(); };

  if (document.readyState !== "loading") place();
  else document.addEventListener("DOMContentLoaded", place);

  window.LSTTheme = {
    get: function () { return saved(); },
    set: set,
    /* Anything that draws itself after the page has loaded — My Account draws
       once the sign-in has come back — calls this so its [data-theme-picker]
       slot gets filled. Safe to call as often as you like. */
    place: function () { place(); },
    themes: THEMES,
    margin: { get: mSaved, set: mSet },
    label: function (t) { return LABEL[t] || t; }
  };
})();
