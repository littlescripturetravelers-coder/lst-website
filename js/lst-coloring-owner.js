/* COLORING PAGE PROMPTS, THE OWNER'S, ON THE WEBSITE (Levi, 4 Dec 2026: "the prompt for the coloring pages for the next day
   should go under owner in the hamburger menu or account"; the app's is menu, Owner, Coloring Page Prompts, www/js/coloring-owner.js).
   My Account, Owner (loaded only for the owner): Tonight or Tomorrow; each page's own book picture to save and attach in
   ChatGPT, its prompt to copy, and Add the pages (made clean black and white here, kept by night-coloring). */
(function () {
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function iso(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function sb() { return window.LSTAuth.client(); }
  function fn(body) { return sb().functions.invoke("night-coloring", { body: body }).then(function (r) { var d = r && r.data; if (!d || !d.ok) throw new Error((d && d.error) || (r.error && r.error.message) || "no answer"); return d; }); }
  function row(date) { return sb().from("night_coloring").select("title,scenes,prompt,pages,words").eq("publish_date", date).maybeSingle().then(function (r) { return (r && r.data) || null; }, function () { return null; }); }
  var host, DATE, DATA, PICS, BUSY = false, TONIGHT_N = null;
  function clean(file) { return new Promise(function (res, rej) { var img = new Image(), u = URL.createObjectURL(file);
    img.onload = function () { var k = Math.min(1, 1700 / Math.max(img.width, img.height)), w = Math.round(img.width * k), h = Math.round(img.height * k);
      var c = document.createElement("canvas"); c.width = w; c.height = h; var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0, w, h);
      var d = x.getImageData(0, 0, w, h), p = d.data; for (var j = 0; j < p.length; j += 4) { var l = p[j] * 0.299 + p[j + 1] * 0.587 + p[j + 2] * 0.114, v = l < 165 ? 0 : 255; p[j] = p[j + 1] = p[j + 2] = v; p[j + 3] = 255; }
      x.putImageData(d, 0, 0); URL.revokeObjectURL(u); res(c.toDataURL("image/png")); };
    img.onerror = function () { URL.revokeObjectURL(u); rej(new Error("that file is not a picture")); }; img.src = u; }); }
  function draw(msg) {
    var sc = (DATA && DATA.scenes) || [], pages = (DATA && DATA.pages) || [], now = new Date(), tm = new Date(now.getTime() + 864e5);
    var tab = function (d, l) { return '<button type="button" class="mp-btn' + (DATE === d ? " mp-btn-gold" : "") + '" data-d="' + d + '">' + l + "</button>"; };
    host.innerHTML = '<div style="display:flex;gap:.5rem;flex-wrap:wrap">' + tab(iso(now), "Tonight") + tab(iso(tm), "Tomorrow") + "</div>" +
      '<p style="margin:.5rem 0 0"><b>' + (DATE === iso(now) ? "For tonight" : DATE === iso(tm) ? "For tomorrow night" : esc(DATE)) + "</b></p>" +
      (DATE !== iso(now) && TONIGHT_N === 0 ? '<p style="margin:.5rem 0;padding:.6rem .8rem;border-radius:12px;background:#F5C518;color:#1B2D5F;font-weight:700">Tonight has no coloring pages yet, so the Kids page shows none tonight. Tap <b>Tonight</b> to add them.</p>' : "") +
      (msg ? '<p style="margin:.6rem 0">' + esc(msg) + "</p>" : "") +
      (DATA && DATA.prompt ? '<ol style="margin:.6rem 0 .4rem 1.1rem;padding:0;line-height:1.55"><li>Save the picture under a page.</li><li>Copy its prompt.</li><li>In ChatGPT, attach the picture, paste the prompt and send.</li><li>Save the page it makes; then tap <b>Add the pages</b>.</li></ol>' +
        sc.map(function (s, i) { var p = PICS && PICS[i]; return '<div style="margin:.6rem 0;padding:.7rem;border-radius:12px;background:var(--fill-06)"><b>Page ' + (i + 1) + ": " + esc(s.title) + "</b>" +
          (p && p.img ? '<div style="display:flex;gap:.6rem;align-items:center;margin:.4rem 0"><img src="' + p.img + '" alt="" style="width:96px;height:72px;object-fit:cover;border-radius:8px"><a class="mp-btn" href="' + p.img + '" download="coloring-' + DATE + "-page-" + (i + 1) + '.jpg">Save the picture</a></div>' : "") +
          '<textarea readonly rows="5" style="width:100%;box-sizing:border-box;border-radius:10px;padding:8px;font:13px/1.45 Nunito,sans-serif" id="co-p' + i + '">' + esc(s.prompt || "") + "</textarea>" +
          '<button type="button" class="mp-btn mp-btn-gold" data-copy="' + i + '">Copy the prompt</button></div>'; }).join("") : "") +
      '<div style="margin-top:.6rem"><b>The pages you added (' + pages.length + ")</b>" +
        (pages.length ? '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:.5rem;margin:.4rem 0">' + pages.map(function (p, i) { return '<figure style="margin:0;position:relative;background:#fff;border-radius:8px;overflow:hidden;aspect-ratio:3/4"><img src="' + esc(p.url) + '" alt="" style="width:100%;height:100%;object-fit:contain"><button type="button" data-rm="' + i + '" aria-label="Take it away" style="position:absolute;top:4px;right:4px;border:0;border-radius:50%;width:26px;height:26px;background:#1B2D5F;color:#fff;cursor:pointer">&times;</button></figure>'; }).join("") + "</div>" : "") +
        '<button type="button" class="mp-btn mp-btn-gold" id="co-add"' + (BUSY ? " disabled" : "") + ">" + (BUSY ? "Adding&hellip;" : "Add the pages") + '</button><input type="file" id="co-file" accept="image/*" multiple hidden></div>';
  }
  function load(date) {
    DATE = date; DATA = null; PICS = null; draw("Opening…");
    row(date).then(function (d) {
      if (d && d.prompt) return d;
      draw("Making the prompts from that night’s story… (about half a minute)");
      return fn({ date: date, stage: "prompt" }).then(function () { return row(date); });
    }).then(function (d) { DATA = d || {}; draw(); return fn({ date: date, stage: "pictures" }); })
      .then(function (r) { PICS = r.pictures || []; draw(); }, function (e) { if (!DATA) { DATA = {}; draw("The prompts could not be made: " + (e.message || e)); } });
  }
  function mount(h) {
    host = h; if (!host || !window.LSTAuth || !(window.LSTAuth.isAdmin && window.LSTAuth.isAdmin())) return;
    host.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("button"); if (!b) return;
      if (b.getAttribute("data-d")) return load(b.getAttribute("data-d"));
      if (b.getAttribute("data-copy") != null) { var ta = document.getElementById("co-p" + b.getAttribute("data-copy")); (navigator.clipboard ? navigator.clipboard.writeText(ta.value) : Promise.reject()).catch(function () { ta.select(); document.execCommand("copy"); }); b.textContent = "Copied"; return; }
      if (b.id === "co-add") return document.getElementById("co-file").click();
      if (b.getAttribute("data-rm") != null) { if (!confirm("Take this page away?")) return; fn({ date: DATE, remove: +b.getAttribute("data-rm") }).then(function (r) { DATA.pages = r.pages; draw(); }, function (e2) { draw(e2.message); }); }
    });
    host.addEventListener("change", function (e) {
      if (e.target.id !== "co-file") return; var files = [].slice.call(e.target.files || []); e.target.value = ""; if (!files.length) return;
      BUSY = true; draw("Adding the pages…");
      files.reduce(function (p, f) { return p.then(function () { return clean(f).then(function (u) { return fn({ date: DATE, page: u }); }).then(function (r) { DATA.pages = r.pages; }); }); }, Promise.resolve())
        .then(function () { BUSY = false; var today = iso(new Date()); if (DATE === today) TONIGHT_N = (DATA.pages || []).length; draw(files.length + " page" + (files.length === 1 ? "" : "s") + " added. Families see " + (files.length === 1 ? "it " : "them ") + (DATE === today ? "tonight" : DATE === iso(new Date(Date.now() + 864e5)) ? "tomorrow night" : "on " + DATE) + "."); }, function (e2) { BUSY = false; draw("A page was not added: " + (e2.message || e2)); });
    });
    /* tonight first while tonight has no pages (Levi, 16 Dec 2026: the 15th's pages went to the 16th) */
    var tm = new Date(Date.now() + 864e5);
    row(iso(new Date())).then(function (t) { TONIGHT_N = ((t && t.pages) || []).length; return TONIGHT_N ? row(iso(tm)) : null; })
      .then(function (d) { load(d && d.prompt ? iso(tm) : iso(new Date())); });
  }
  window.LSTColoringOwner = { mount: mount };
})();
