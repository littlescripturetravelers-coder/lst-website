/* THE ANIMAL STORY BOOKS SHELF (Levi, 15 Dec 2026: "on my website spots for the nightly animal stories to buy the paperbacks,
   the hardbacks, and the ebooks on Amazon"; "whatever would be the best way to have those organized"): every animal story book
   the owner has put Amazon links on (Animal Story Books, On Amazon; lst_tale_book_shelf(), migration 0061), grouped under the
   monthly Little Scripture Travelers book its nights belong to (the calendar of lst-website lantern/NIGHTLY-RUN.md), newest month
   first; in each month the month's book (every story of that monthly book; Levi, 28 Dec 2026) comes first, then the week's books
   (seven stories), then the night's books,
   each saying which scripture story it goes with. One file for the app's Books page and the website's books.html (the website
   keeps a copy byte for byte); loaded only with that page, one small database call, and nothing shows until a book has a link.
   LSTAnimalShelf.mount(host, {client}) */
(function () {
  'use strict';
  var BOOKS = [
    { t: 'A Heart That Follows the Lord', m: 'June 2026', s: '2026-06-01', e: '2026-06-30' },
    { t: 'There Is a Prophet in Israel', m: 'July 2026', s: '2026-07-01', e: '2026-07-31' },
    { t: 'I Will Trust and Sing', m: 'August 2026', s: '2026-08-01', e: '2026-08-31' },
    { t: 'Wonderful Is His Way', m: 'September 2026', s: '2026-09-01', e: '2026-09-30' },
    { t: 'He Gathers the Lambs', m: 'October 2026', s: '2026-10-01', e: '2026-10-28' },
    { t: 'Morning by Morning', m: 'November 2026', s: '2026-10-29', e: '2026-12-02' },
    { t: 'We Have Waited for Him', m: 'December 2026', s: '2026-12-03', e: '2026-12-30' },
    { t: 'Come and See!', m: 'January 2027', s: '2026-12-31', e: '2027-02-03' },
    { t: 'Let Your Light Shine!', m: 'February 2027', s: '2027-02-04', e: '2027-03-03' },
    { t: 'Come unto Me', m: 'March 2027', s: '2027-03-04', e: '2027-03-31' }
  ];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function E(x) { return String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function addDays(d, n) { var x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
  function nice(d) { var x = new Date(d + 'T12:00:00Z'); return MONTHS[x.getUTCMonth()].slice(0, 3) + ' ' + x.getUTCDate(); }
  /* the monthly book a night belongs to; a month the calendar does not know yet is named by its month */
  function bookFor(d) {
    for (var i = 0; i < BOOKS.length; i++) if (d >= BOOKS[i].s && d <= BOOKS[i].e) return { key: BOOKS[i].s, title: BOOKS[i].t, month: BOOKS[i].m };
    var x = new Date(d + 'T12:00:00Z'), m = MONTHS[x.getUTCMonth()] + ' ' + x.getUTCFullYear();
    return { key: d.slice(0, 7), title: '', month: m };
  }
  function group(rows) {
    var by = {}, order = [];
    (rows || []).forEach(function (r) {
      if (!r || !r.date || !r.links) return;
      var b = bookFor(String(r.date).slice(0, 10));
      if (!by[b.key]) { by[b.key] = { book: b, months: [], weeks: [], nights: [] }; order.push(b.key); }
      (r.kind === 'month' ? by[b.key].months : r.kind === 'week' ? by[b.key].weeks : by[b.key].nights).push(r);
    });
    order.sort(function (a, b) { return a < b ? 1 : a > b ? -1 : 0; });
    return order.map(function (k) {
      var g = by[k], newest = function (a, b) { return a.date < b.date ? 1 : -1; };
      g.weeks.sort(newest); g.nights.sort(newest); return g;
    });
  }
  function buttons(r) {
    var L = r.links || {}, h = '';
    if (L.paperback) h += '<a class="as-btn paper" href="' + E(L.paperback) + '" target="_blank" rel="noopener">Paperback</a>';
    if (L.hardcover && r.kind !== 'night') h += '<a class="as-btn hard" href="' + E(L.hardcover) + '" target="_blank" rel="noopener">Hardcover</a>';
    if (L.kindle) h += '<a class="as-btn kindle" href="' + E(L.kindle) + '" target="_blank" rel="noopener">Kindle</a>';
    return h;
  }
  function card(r) {
    var d = String(r.date).slice(0, 10), week = r.kind === 'week' || r.kind === 'month', bk = bookFor(d);
    var when = r.kind === 'month' ? 'Every story of the month' + (bk.title ? ' · ' + bk.title : '') : week ? 'Seven stories · the week of ' + nice(d) + ' to ' + nice(addDays(d, 6)) : 'One story · ' + nice(d);
    return '<div class="as-card' + (week ? ' week' : '') + (r.kind === 'month' ? ' month' : '') + '">' +
      (r.cover ? '<img class="as-cov" src="' + E(r.cover) + '" alt="" loading="lazy">' : '<div class="as-cov as-nocov">✦</div>') +
      '<div class="as-info"><div class="as-when">' + E(when) + '</div><div class="as-t">' + E(r.title || '') + '</div>' +
      (r.scripture && !week ? '<div class="as-goes">Goes with: ' + E(r.scripture) + '</div>' : '') +
      '<div class="as-btns">' + buttons(r) + '</div></div></div>';
  }
  function html(rows) {
    var G = group(rows); if (!G.length) return '';
    return '<div class="as-head"><span class="as-kick">✦ Animal Story Books</span>' +
      '<h2 class="as-h">A little animal story for every scripture story</h2>' +
      '<p class="as-p">Each night’s scripture story has a cozy animal story that teaches the same lesson. Here they are as picture books, ' +
      'by the monthly Little Scripture Travelers book they go with: a book of the whole month’s stories, a book of each week’s seven stories, and a little book for each night.</p></div>' +
      G.map(function (g) {
        var name = g.book.title ? E(g.book.title) + ' <small>· ' + E(g.book.month) + '</small>' : E(g.book.month);
        return '<div class="as-group" id="as-' + E(g.book.key) + '" data-as-book="' + E(g.book.title) + '"><h3 class="as-g">Goes with ' + name + '</h3>' +
          '<div class="as-grid">' + g.months.concat(g.weeks, g.nights).map(card).join('') + '</div></div>';
      }).join('');
  }
  function css() {
    if (document.getElementById('asCss')) return;
    var s = document.createElement('style'); s.id = 'asCss';
    s.textContent = '.as-wrap{margin:18px 0}.as-head{text-align:center;margin:0 0 10px}' +
      '.as-kick{font:800 12px Anton,Nunito,sans-serif;letter-spacing:.12em;color:#D9A227;text-transform:uppercase}' +
      '.as-h{font-family:Fredoka,Nunito,sans-serif;font-weight:600;font-size:22px;margin:4px 0 6px}' +
      '.as-p{font:15px/1.55 Nunito,sans-serif;max-width:640px;margin:0 auto;opacity:.88}' +
      '.as-g{font-family:Fredoka,Nunito,sans-serif;font-weight:600;font-size:18px;margin:16px 0 8px}.as-g small{font-weight:400;opacity:.7}' +
      '.as-grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(250px,1fr))}' +
      '.as-card{display:flex;gap:12px;background:var(--cardg,var(--card,rgba(255,255,255,.06)));border-radius:14px;padding:10px;box-shadow:var(--box,0 4px 16px rgba(0,0,0,.14))}' +
      '.as-card.week{border-top:3px solid #F5C518}.as-card.month{border-top:4px solid #5BD3DC}' +
      '.as-cov{flex:none;width:86px;height:129px;object-fit:cover;border-radius:6px;box-shadow:0 2px 8px rgba(0,0,0,.25)}' +
      '.as-nocov{display:flex;align-items:center;justify-content:center;font-size:34px;background:#1B2D5F}' +
      '.as-info{min-width:0;display:flex;flex-direction:column;gap:4px}' +
      '.as-when{font:800 11.5px Nunito,sans-serif;letter-spacing:.04em;opacity:.7;text-transform:uppercase}' +
      '.as-t{font-family:Fredoka,Nunito,sans-serif;font-weight:600;font-size:16px;line-height:1.25}' +
      '.as-goes{font:13px/1.4 Nunito,sans-serif;opacity:.85}' +
      '.as-btns{display:flex;flex-wrap:wrap;gap:6px;margin-top:auto;padding-top:4px}' +
      '.as-btn{display:inline-block;padding:7px 12px;border-radius:999px;font:800 13px Nunito,sans-serif;color:#1B2D5F !important;text-decoration:none}' +
      '.as-btn.paper{background:#D9A227}.as-btn.hard{background:#F5C518}.as-btn.kindle{background:#5BD3DC}' +
      '.as-more{display:inline-block;margin-top:6px;font:800 13px Nunito,sans-serif;color:#D9A227;cursor:pointer;background:none;border:0;padding:0}';
    document.head.appendChild(s);
  }
  /* each monthly book card that wears data-bk-title gets "Its animal story books" when that month has some */
  function linkMonths(rows) {
    var G = group(rows);
    G.forEach(function (g) {
      if (!g.book.title) return;
      var cards = document.querySelectorAll('[data-bk-title]');
      for (var i = 0; i < cards.length; i++) {
        var c = cards[i]; if (c.getAttribute('data-bk-title') !== g.book.title || c.querySelector('.as-more')) continue;
        var b = document.createElement('button'); b.className = 'as-more'; b.type = 'button'; b.textContent = 'Its animal story books ›';
        b.onclick = (function (id) { return function () { var t = document.getElementById(id); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }; })('as-' + g.book.key);
        c.appendChild(b);
      }
    });
  }
  async function mount(host, o) {
    if (!host) return 0;
    var client = o && o.client; if (!client) return 0;
    var rows = [];
    try { var r = await client.rpc('lst_tale_book_shelf'); rows = (r && r.data) || []; } catch (e) { rows = []; }
    var h = html(rows); if (!h) { host.innerHTML = ''; host.hidden = true; return 0; }
    css(); host.hidden = false; host.classList.add('as-wrap'); host.innerHTML = h; linkMonths(rows);
    return rows.length;
  }
  window.LSTAnimalShelf = { mount: mount, html: html, group: group, bookFor: bookFor };
})();
