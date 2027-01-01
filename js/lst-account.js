/* THE ACCOUNT PAGE — who you are, what you have, and the way out.

   Every fact here comes from the same account the app uses. Nothing is
   decided in this file: the tier comes from js/lst-auth.js, which reads the
   subscriptions table, and cancelling is a link to cancel.html.

   Mount with: LSTAccount.mount("lst-account")
*/
(function () {
  var root = null;
  function auth() { return window.LSTAuth; }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function signedOutView() {
    return '' +
      '<div class="mp-empty">' +
        '<div class="mp-empty-i">&#10022;</div>' +
        '<h3>Sign in to see your account</h3>' +
        '<p>Use the same email and password as the Little Scripture Travelers app. One account covers both &mdash; your journal, your family stories and your subscription are the same on either.</p>' +
        '<button type="button" class="mp-btn mp-btn-gold" id="ac-signin">Sign in</button>' +
      '</div>' +
      /* The theme is a setting of the device, not of the account, so it is
         offered here whether anybody is signed in or not. */
      (window.LSTTheme
        ? '<div class="mp-card" style="margin-top:1.25rem;">' +
            row("Colour theme", themePicker()) +
            row("Page margins", marginPicker()) +
            (window.LSTScrLinks ? row("Scripture links", window.LSTScrLinks.pickerHtml()) : "") +
          "</div>"
        : "");
  }

  function row(label, value, extra) {
    return '<div style="display:flex;flex-wrap:wrap;gap:.5rem;align-items:baseline;padding:.85rem 0;' +
      'border-bottom:1px solid var(--edge-08);">' +
      '<span style="font-size:.8rem;font-weight:800;text-transform:uppercase;letter-spacing:.06em;' +
      'color:var(--ink-55);min-width:9rem;">' + label + "</span>" +
      '<span style="color:var(--ink);font-size:1rem;flex:1;">' + value + "</span>" +
      (extra || "") + "</div>";
  }

  /* WHICH EDITION OF THE LANTERN THIS FAMILY GETS.

     Asked at signup, changeable here — because a family who answered in a
     hurry, or joined before there were two editions, should not be stuck with
     the wrong voice. It changes what arrives tomorrow morning, nothing else:
     not the price, not what they may read. */
  function faithPicker() {
    var list = window.LST_FAITHS || [];
    if (!list.length || !window.LSTData || !window.LSTData.faith) {
      return "The Morning Lantern, every morning.";
    }
    var mine = window.LSTData.faith.now();
    return '<select id="ac-faith" style="background:var(--fill-08);color:var(--ink);' +
      'border:1px solid var(--edge-22);border-radius:8px;padding:.45rem .6rem;' +
      "font-family:var(--font-body);font-size:.95rem;\">" +
      list.map(function (f) {
        return '<option value="' + f.id + '"' + (f.id === mine ? " selected" : "") + ">" +
          esc(f.name) + "</option>";
      }).join("") + "</select>" +
      '<span id="ac-faith-said" style="color:var(--gold-ink);font-size:.85rem;margin-left:.6rem;"></span>' +
      '<p style="color:var(--ink-55);font-size:.85rem;line-height:1.6;margin:.45rem 0 0;">' +
      "The story is the same for every family. This chooses whose Bible is quoted " +
      "and whose teachers are heard. It takes effect with tomorrow&rsquo;s Lantern.</p>";
  }

  /* The same three themes the app has. The header carries them as dots; here
     they are written out, because this is where somebody goes looking. */
  function themePicker() {
    if (!window.LSTTheme) return "Traditional.";
    return '<span data-theme-picker></span>' +
      '<p style="color:var(--ink-55);font-size:.85rem;line-height:1.6;margin:.45rem 0 0;">' +
      "Kept on this device, the same as in the app.</p>";
  }

  /* PAGE MARGINS (Levi, 1 Dec 2026): how much room on each side of the words, every page. */
  function marginPicker() {
    if (!window.LSTTheme || !window.LSTTheme.margin) return "Standard.";
    return '<span data-margin-picker></span>' +
      '<p style="color:var(--ink-55);font-size:.85rem;line-height:1.6;margin:.45rem 0 0;">' +
      "Narrow gives the words more of the screen; Wide keeps them in a slimmer column. Kept on this device.</p>";
  }

  /* GIFT CODES (Levi, 1 Nov 2026): type the code you were given and everything opens, here and in
     the app, for this email. */
  function giftBox() {
    return '<div style="display:flex;gap:.5rem;flex-wrap:wrap;align-items:center;">' +
      '<input id="ac-gift" type="text" autocomplete="off" autocapitalize="characters" placeholder="Gift code" ' +
        'style="text-transform:uppercase;padding:.6rem .8rem;border-radius:10px;border:1px solid var(--edge-22);background:var(--fill-06);color:var(--ink);font-size:1rem;min-width:10rem;flex:1;">' +
      '<button type="button" class="mp-btn mp-btn-gold" id="ac-gift-go">Use code</button></div>' +
      '<p id="ac-gift-said" style="margin:.4rem 0 0;font-size:.9rem;color:var(--ink-55);">Typed it? Everything opens on the website and in the app when you sign in with this email.</p>';
  }

  function signedInView() {
    var a = auth();
    var isAdmin = a.isAdmin && a.isAdmin();
    var open = a.isSubscriber();

    var gifted = a.hasGift && a.hasGift();
    var status = isAdmin
      ? '<span class="mp-badge mp-badge-w">Admin</span> Full access, no subscription needed'
      : gifted
        ? '<span class="mp-badge mp-badge-w">Gift</span> Free with a gift code &mdash; the whole library is unlocked'
      : open
        ? '<span class="mp-badge mp-badge-w">Open</span> The whole library is unlocked'
        : '<span class="mp-badge">Free</span> Sample stories only';

    return '' +
      '<div class="mp-card">' +
        row("Signed in as", esc(a.email() || "")) +
        row("Subscription", status) +
        row("Your things", "Journal, family stories and subscription are shared with the app &mdash; " +
            "sign in there with this same email and everything is already waiting.") +
        (!open && !isAdmin ? row("Have a gift code?", giftBox()) : "") +
        row("Your Lantern", faithPicker()) +
        row("Colour theme", themePicker()) +
            row("Page margins", marginPicker()) +
        (window.LSTScrLinks ? row("Scripture links", window.LSTScrLinks.pickerHtml()) : "") +
        (isAdmin ? row("Owner &middot; Tonight&rsquo;s Picture Prompt", '<div id="ac-tale-art"></div>') : "") +
        (isAdmin ? row("Owner &middot; Coloring Page Prompts", '<div id="ac-coloring"></div>') : "") +
        (isAdmin ? row("Owner &middot; Story Pictures", '<p style="margin:0 0 8px">Put your full-size pictures into a night\'s scripture story. Families see them in the Morning Lantern, a past night, the Books page and here on the website.</p><div id="ac-storypics"><button type="button" class="mp-btn mp-btn-gold" id="ac-sp-open">Open Story Pictures</button></div>') : "") +
        (isAdmin ? row("Owner &middot; Scripture Traveler Adventure Books", '<p style="margin:0 0 8px">Every month of the New Testament year: each night\'s adventure, its parent questions, the batch picture prompts with a place for each picture, and the Amazon inside and cover PDFs.</p><a class="mp-btn mp-btn-gold" href="adventure-books.html?m=njan">Open the month books</a>') : "") +
        (isAdmin ? row("Owner &middot; Animal Story Books", '<div id="ac-tale-books"><button type="button" class="mp-btn mp-btn-gold" id="ac-tb-open">Open Animal Story Books</button></div>') : "") +
      "</div>" +

      '<div class="mp-bar" style="margin-top:1.25rem;">' +
        '<a class="mp-btn" href="journal.html" style="text-decoration:none;">&#128366; My Journal</a>' +
        '<a class="mp-btn" href="archive.html" style="text-decoration:none;">&#128218; The Lantern Archive</a>' +
        '<a class="mp-btn" href="virtue-library.html#family-stories" style="text-decoration:none;">&#128106; Family Stories</a>' +
      "</div>" +

      (open && !isAdmin && !gifted
        ? '<p style="color:var(--ink-55);font-size:.92rem;line-height:1.7;margin:1.5rem 0 0;">' +
          'Need to stop? <a href="cancel.html" style="color:var(--gold-ink);">Here is exactly how to cancel</a> ' +
          '&mdash; it takes about a minute and you do it yourself.</p>'
        : "") +

      '<p style="margin:1.5rem 0 0;"><button type="button" class="mp-link" id="ac-out">Sign out</button></p>';
  }

  /* When the account service cannot be reached. Never leave the page empty:
     say what happened, offer a way to try again, and still give the theme
     picker, which needs nothing from the network. */
  function noConnectionView() {
    return '' +
      '<div class="mp-empty">' +
        '<div class="mp-empty-i">&#10022;</div>' +
        '<h3>We couldn&rsquo;t reach your account</h3>' +
        '<p>The website is fine &mdash; it just could not get through to the account service. ' +
        'That is usually a slow or patchy connection. Your journal, your family stories and your ' +
        'subscription are all safe.</p>' +
        '<button type="button" class="mp-btn mp-btn-gold" id="ac-retry">Try again</button>' +
      '</div>' +
      (window.LSTTheme
        ? '<div class="mp-card" style="margin-top:1.25rem;">' +
            row("Colour theme", themePicker()) +
            row("Page margins", marginPicker()) +
          "</div>"
        : "");
  }

  function render() {
    if (!root) return;

    /* ⚠️ Check this BEFORE signedIn(). With no answer from the service,
       signedIn() is false, and showing "sign in" to somebody who is already
       signed in sends them round in circles. */
    if (!auth() || (auth().offline && auth().offline())) {
      root.innerHTML = noConnectionView();
      var again = document.getElementById("ac-retry");
      if (again) {
        again.addEventListener("click", function () {
          again.disabled = true;
          again.textContent = "Trying\u2026";
          if (auth() && auth().refresh) auth().refresh().then(render);
          else location.reload();
        });
      }
      if (window.LSTTheme && window.LSTTheme.place) window.LSTTheme.place();
      return;
    }

    if (!auth().signedIn()) {
      root.innerHTML = signedOutView();
      var si = document.getElementById("ac-signin");
      if (si) si.addEventListener("click", function () { auth().openSignIn(); });
      if (window.LSTTheme && window.LSTTheme.place) window.LSTTheme.place();
      return;
    }
    root.innerHTML = signedInView();
    if (window.LSTTheme && window.LSTTheme.place) window.LSTTheme.place();
    var out = document.getElementById("ac-out");
    if (out) out.addEventListener("click", function () { auth().signOut(); });
    /* the owner's picture prompt (Levi, 4 Dec 2026): its file is fetched only for the owner */
    var ta = document.getElementById("ac-tale-art");
    if (ta) { if (window.LSTTaleArt) window.LSTTaleArt.mount(ta); else { var s = document.createElement("script"); s.src = "js/lst-tale-art.js"; s.onload = function () { var h = document.getElementById("ac-tale-art"); if (h && window.LSTTaleArt) window.LSTTaleArt.mount(h); }; document.head.appendChild(s); } }
    /* ANIMAL STORY BOOKS (Levi, 14 Dec 2026): the app's own screen (app.littlescripturetravelers.com/js/tale-books.js), fetched only
       when the owner taps Open; it reads the account through this site's sign-in and makes the Amazon files here in the browser */
    var tb = document.getElementById("ac-tb-open");
    if (tb) tb.addEventListener("click", function () {
      var host = document.getElementById("ac-tale-books"); if (!host) return;
      var APP = "https://app.littlescripturetravelers.com/";
      window.LST_APP_BASE = window.LST_APP_BASE || APP;
      window.TB_API = { client: function () { return window.LSTAuth.client(); }, tonight: function () { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); } };
      host.innerHTML = "<p style=\"margin:0\">Opening&hellip;</p>";
      if (window.LSTTaleBooks) { window.LSTTaleBooks.mount(host); return; }
      var s3 = document.createElement("script"); s3.src = APP + "js/tale-books.js";
      s3.onload = function () { window.LSTTaleBooks.mount(host); };
      s3.onerror = function () { host.innerHTML = "<p style=\"margin:0\">Animal Story Books could not open. Check the connection.</p>"; };
      document.head.appendChild(s3);
    });
    /* THE BOOK STUDIO (Levi, 15 Dec 2026: "access these under my admin account on the website"): the app's own screen
       (app.littlescripturetravelers.com/js/book-studio.js), fetched only when the owner taps Open */
    /* STORY PICTURES (Levi, 1 Jan 2027: "Build the upload button"): the app's own screen (app.littlescripturetravelers.com/js/story-pics.js),
       fetched only when the owner taps Open; it reads the account through this site's sign-in */
    var sp = document.getElementById("ac-sp-open");
    if (sp) sp.addEventListener("click", function () {
      var host = document.getElementById("ac-storypics"); if (!host) return;
      var APP = "https://app.littlescripturetravelers.com/";
      window.LST_APP_BASE = window.LST_APP_BASE || APP;
      window.SP_CLIENT = function () { return window.LSTAuth.client(); };
      host.innerHTML = "<p style=\"margin:0\">Opening&hellip;</p>";
      if (window.viewStoryPics) { window.viewStoryPics("", host); return; }
      var s5 = document.createElement("script"); s5.src = APP + "js/story-pics.js";
      s5.onload = function () { window.viewStoryPics("", host); };
      s5.onerror = function () { host.innerHTML = "<p style=\"margin:0\">Story Pictures could not open. Check the connection.</p>"; };
      document.head.appendChild(s5);
    });
    var bs = document.getElementById("ac-bs-open");
    if (bs) bs.addEventListener("click", function () {
      var host = document.getElementById("ac-studio"); if (!host) return;
      var APP = "https://app.littlescripturetravelers.com/";
      window.BS_API = { client: function () { return window.LSTAuth.client(); } };
      host.innerHTML = "<p style=\"margin:0\">Opening&hellip;</p>";
      if (window.LSTBookStudio) { window.LSTBookStudio.mount(host); return; }
      var s4 = document.createElement("script"); s4.src = APP + "js/book-studio.js";
      s4.onload = function () { window.LSTBookStudio.mount(host); };
      s4.onerror = function () { host.innerHTML = "<p style=\"margin:0\">The Book Studio could not open. Check the connection.</p>"; };
      document.head.appendChild(s4);
    });
    /* the owner's coloring page prompts (Levi, 4 Dec 2026), the same way */
    var co = document.getElementById("ac-coloring");
    if (co) { if (window.LSTColoringOwner) window.LSTColoringOwner.mount(co); else { var s2 = document.createElement("script"); s2.src = "js/lst-coloring-owner.js"; s2.onload = function () { var h = document.getElementById("ac-coloring"); if (h && window.LSTColoringOwner) window.LSTColoringOwner.mount(h); }; document.head.appendChild(s2); } }

    var gg = document.getElementById("ac-gift-go");
    if (gg && auth().redeemGift) {
      gg.addEventListener("click", function () {
        var box = document.getElementById("ac-gift"), said = document.getElementById("ac-gift-said");
        var code = box ? box.value.trim() : "";
        if (!code) { if (said) said.textContent = "Type your gift code first."; return; }
        gg.disabled = true; if (said) said.textContent = "Checking\u2026";
        auth().redeemGift(code).then(function (r) {
          gg.disabled = false;
          if (!r.ok && said) said.textContent = r.error;
        });
      });
    }

    var fs = document.getElementById("ac-faith");
    if (fs && window.LSTData && window.LSTData.faith) {
      /* Read what the database actually has before offering to change it, so a
         family is never shown the wrong answer as if it were theirs. */
      window.LSTData.faith.load().then(function (v) { if (fs.value !== v) fs.value = v; });
      fs.addEventListener("change", function () {
        var said = document.getElementById("ac-faith-said");
        if (said) said.textContent = "Saving\u2026";
        window.LSTData.faith.set(fs.value).then(function () {
          if (said) said.textContent = "\u2713 Saved";
        });
      });
    }
  }

  window.LSTAccount = {
    mount: function (elm) {
      root = typeof elm === "string" ? document.getElementById(elm) : elm;
      if (!root) return;

      /* ⚠️ PAINT SOMETHING NOW. Whatever happens next, and however long the
         account service takes, this page is never blank for a single second.
         An empty screen tells a parent the website is broken. */
      root.innerHTML =
        '<div class="mp-empty">' +
          '<div class="mp-empty-i">&#10022;</div>' +
          "<h3>Checking your account&hellip;</h3>" +
          "<p>One moment.</p>" +
        "</div>";

      /* No LSTAuth at all (its script failed to load) is still not a reason to
         show an empty page. Draw the "could not reach" card instead. */
      if (!auth()) { render(); return; }
      auth().ready(render);
      auth().onChange(render);
    }
  };
})();
