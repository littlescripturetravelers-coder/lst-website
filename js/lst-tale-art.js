/* THE PICTURE PROMPT, THE OWNER'S, IN MY ACCOUNT (Levi, 4 Dec 2026: "it has the image prompt for tonight's story in the
   morning lantern. I don't want that there. Please have it under Owner in the Hamburger Menu"; the app's is menu, Owner,
   Tonight's Picture Prompt, openTaleArt in www/index.html). Only the owner's My Account loads this file. It shows tonight's
   animal story's ChatGPT prompt (night_tales.image_prompt, made by night-tale the day before), Copy the prompt and Add the
   picture (sent to night-tale, kept as night_tales.image_url, shown in the player); tomorrow's too once it is written. */
(function () {
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function iso(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function nice(date) { try { return new Date(date + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }); } catch (e) { return date; } }
  function tale(date) {
    return window.LSTAuth.client().from("night_tales").select("publish_date,title,image_url,status").eq("publish_date", date).maybeSingle()
      .then(function (r) { return r && r.data && r.data.title ? r.data : null; }, function () { return null; });
  }
  function mount(host) {
    if (!host || !window.LSTAuth || !(window.LSTAuth.isAdmin && window.LSTAuth.isAdmin())) return;
    var now = new Date(), tm = new Date(now.getTime() + 864e5), days = [iso(now), iso(tm)];
    host.innerHTML = "<p style=\"margin:0;color:var(--ink-55)\">Looking for tonight&rsquo;s animal story&hellip;</p>";
    Promise.all(days.map(tale)).then(function (ts) {
      var have = [], when = [];
      ts.forEach(function (t, i) { if (t) { have.push(t); when.push(i ? "Tomorrow" : "Tonight"); } });
      if (!have.length) { host.innerHTML = "<p style=\"margin:0\">Tonight&rsquo;s animal story is not written yet. Look again a little later.</p>"; return; }
      host.innerHTML = '<div class="tl-artpick" style="display:flex;gap:.5rem;flex-wrap:wrap">' + have.map(function (t, i) {
        return '<button type="button" class="mp-btn' + (i ? "" : " mp-btn-gold") + '" data-d="' + esc(t.publish_date) + '">' + when[i] + ": " + esc(t.title) + "</button>";
      }).join("") + '</div><div class="tl-artbox"></div>';
      var box = host.querySelector(".tl-artbox");
      function show(t) { box.setAttribute("data-date", t.publish_date); artPanel(box, t);
        var cap = document.createElement("p"); cap.style.cssText = "margin:.2rem 4px 0;color:var(--ink-55);font-size:.9rem"; cap.textContent = "The animal story for " + nice(t.publish_date) + ": " + t.title; box.insertBefore(cap, box.firstChild); }
      [].forEach.call(host.querySelectorAll(".tl-artpick button"), function (bt, i) {
        bt.addEventListener("click", function () { [].forEach.call(host.querySelectorAll(".tl-artpick button"), function (x) { x.classList.toggle("mp-btn-gold", x === bt); }); show(have[i]); });
      });
      show(have[0]);
      /* another night: the stories are written a month ahead (27 Dec 2026), so any night up to then can be picked */
      var pick = document.createElement("label"); pick.style.cssText = "display:block;margin:10px 4px 0;font-size:.9rem";
      pick.innerHTML = 'Another night (the stories are written a month ahead): <input type="date" class="tl-artday" style="font:inherit;border-radius:8px;padding:3px 6px">';
      host.appendChild(pick);
      pick.querySelector("input").addEventListener("change", function (e) { var v = e.target.value; if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return;
        tale(v).then(function (t) { if (!t) { box.innerHTML = "<p style=\"margin:.4rem 4px\">That night&rsquo;s animal story is not written yet.</p>"; return; }
          [].forEach.call(host.querySelectorAll(".tl-artpick button"), function (x) { x.classList.remove("mp-btn-gold"); }); show(t); }); });
    });
  }
  function artPanel(p, t) {
    if (!p) return;
    var sb = window.LSTAuth.client();
    p.hidden = false;
    p.innerHTML = '<div style="display:flex;gap:14px;align-items:flex-start;flex-wrap:wrap;padding:10px 4px">' +
      '<div class="tl-artpic" style="width:120px;aspect-ratio:1;border-radius:14px;background:#1B2D5F center/cover no-repeat;flex:none' + (t.image_url ? ";background-image:url('" + esc(t.image_url) + "')" : "") + '"></div>' +
      '<div style="flex:1;min-width:220px"><ol style="margin:0 0 8px 1.1rem;padding:0;line-height:1.5"><li>Tap <b>Copy the prompt</b>.</li><li>Paste it into ChatGPT and send.</li>' +
      '<li>Save the picture it makes.</li><li>Tap <b>Add the picture</b> and choose it.</li></ol>' +
      '<textarea class="tl-artprompt" readonly rows="6" style="width:100%;box-sizing:border-box;border-radius:10px;padding:8px;font:13px/1.45 Nunito,sans-serif">Getting the prompt…</textarea>' +
      '<div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap"><button type="button" class="btn btn-gold tl-artcopy">Copy the prompt</button>' +
      '<button type="button" class="btn tl-artadd">' + (t.image_url ? "Change the picture" : "Add the picture") + '</button><input type="file" accept="image/*" hidden class="tl-artfile"></div></div></div>';
    var ta = p.querySelector(".tl-artprompt");
    sb.from("night_tales").select("image_prompt").eq("publish_date", t.publish_date).maybeSingle().then(function (r) {
      if (r && r.data && r.data.image_prompt) return r.data.image_prompt;
      return sb.functions.invoke("night-tale", { body: { date: t.publish_date, stage: "prompt" } }).then(function (x) { return (x && x.data && x.data.prompt) || ""; });
    }).then(function (pr) { ta.value = pr || "The prompt could not be made just now. Try again in a moment."; }, function () { ta.value = "The prompt could not be made just now."; });
    p.querySelector(".tl-artcopy").addEventListener("click", function () {
      var v = ta.value; if (!v || /^Getting/.test(v)) return;
      (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).catch(function () { ta.select(); document.execCommand("copy"); })
        .then(function () { this_say(p, "Prompt copied. Paste it into ChatGPT."); });
    });
    var f = p.querySelector(".tl-artfile"), add = p.querySelector(".tl-artadd");
    add.addEventListener("click", function () { f.click(); });
    f.addEventListener("change", function () {
      var file = f.files && f.files[0]; if (!file) return;
      add.disabled = true; add.textContent = "Adding the picture…";
      shrink(file).then(function (url) { return sb.functions.invoke("night-tale", { body: { date: t.publish_date, image: url } }); }).then(function (r) {
        var d = r && r.data; if (!d || !d.image_url) throw new Error((d && d.error) || "not kept");
        t.image_url = d.image_url; p.querySelector(".tl-artpic").style.backgroundImage = "url('" + d.image_url + "')";
        add.textContent = "Change the picture"; this_say(p, "Picture added. It shows in the player.");
      }).catch(function (e) { add.textContent = "Add the picture"; this_say(p, "The picture was not added: " + (e.message || e)); })
        .then(function () { add.disabled = false; f.value = ""; });
    });
  }
  function this_say(p, m) { var s = p.querySelector(".tl-artsay"); if (!s) { s = document.createElement("p"); s.className = "tl-artsay"; s.style.cssText = "margin:6px 4px;font-weight:700"; p.appendChild(s); } s.textContent = m; }
  /* square, from the middle, 1024 px, a JPEG (as the app's taleArtShrink) */
  function shrink(file) {
    return new Promise(function (res, rej) { var img = new Image(), u = URL.createObjectURL(file);
      img.onload = function () { var side = Math.min(img.width, img.height), n = Math.min(1024, side), c = document.createElement("canvas"); c.width = c.height = n;
        c.getContext("2d").drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, n, n); URL.revokeObjectURL(u); res(c.toDataURL("image/jpeg", 0.86)); };
      img.onerror = function () { URL.revokeObjectURL(u); rej(new Error("that file is not a picture")); }; img.src = u; });
  }

  window.LSTTaleArt = { mount: mount };
})();
