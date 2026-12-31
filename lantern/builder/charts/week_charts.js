#!/usr/bin/env node
/* THIS WEEK'S STORY CHART, EVERY WEEK (Levi, 4 Dec 2026: "I also need story charts created for each week like Week 4 · Hosea &
   Joel that is in the character card section of the app and the story chart for the week should also be included in the
   tonight's resources for every night. These should automatically be made every week", with his LST_Story_Chart_november_Week4.pdf).

   MONDAY TO SUNDAY, ON THE COME, FOLLOW ME WEEKS (Levi, 22 Dec 2026: "I want the scripture stories to cover from Monday to
   Sunday and line up with the come, follow me weeks. Please make that edit to the Story Week printouts"): a chart is one
   calendar week, Monday to Sunday, the week of Come, Follow Me for Home and Church (come-follow-me.json, the Church's
   schedule for 2026 and 2027, read from churchofjesuschrist.org), holding the nights published that week from whichever
   book they come (a week can end one book and start the next). The Latter-day Saint edition names the week's Come, Follow Me
   reading; the Christian edition's copy (-c) names the week by its dates only. Files are lantern/charts/weeks/week-<monday>.*;
   the old charts by a book's own weeks (lantern/charts/<book>/week-N.*) were taken out.
   Once, one US Letter page per week of a month's book, drawn like his Week 4 chart: the logo, WEEK N · <dates>, "Our Story Week",
   the week's books and the book's name; a card for every night (its picture, NIGHT n, the day and date, the title, the
   scripture, the child's own "Remember This" line from the book, and the Traveler of the Night with a star to color), and
   "Color a star each night!" with a star for every day. Everything comes from the book itself (the app's stories/<month>.html
   and its night pages), so nothing is asked of any paid service, and a week is drawn before its first night is published.
   The Christian edition (-c) says "Heavenly Father" as the book does, for weeks from 4 Jan 2027 on (Levi, 30 Dec 2026);
   the weeks before that read "God" there.

   Writes lantern/charts/<book>/week-N.pdf, week-N.jpg (1224 x 1584), week-N-thumb.jpg (and -c for the Christian edition),
   and data/charts.json, the list the app's cards page, Tonight's Resources and the website read. A chart already made is
   never drawn again (--force does).

   node lantern/builder/charts/week_charts.js [--book november,december] [--all] [--force]
     with no --book: every book with a night from 45 days ago to 10 days ahead (the nightly job's way).
   APP_DIR=<lst-app/www> reads the book from a checkout; otherwise from https://app.littlescripturetravelers.com. */
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..', '..');
const OUT = path.join(ROOT, 'lantern', 'charts'), INDEX = path.join(ROOT, 'data', 'charts.json');
const APP_BASE = (process.env.APP_BASE || 'https://app.littlescripturetravelers.com').replace(/\/$/, '');
const APP_DIR = process.env.APP_DIR || '';
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
/* the nights' calendar (lantern/NIGHTLY-RUN.md): Night N of a book publishes on start + N days. A book not here takes its
   start from a published night of it (lantern/<slug>/night.json: book, night, publish_date). */
const START = { november: '2026-10-28', december: '2026-12-02', 'nt-january': '2026-12-30', 'nt-february': '2027-02-03', 'nt-march': '2027-03-03' };
const TRAV = { beau: ['Beau the Brave', '#8B5A2B'], scout: ['Scout the Seeker', '#2E9E52'], willow: ['Willow the Warm', '#8E5BC9'], wren: ['Wren the Wonderer', '#E0604F'] };
const DAY = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'], MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const STAR2 = { SUN: 'SU', MON: 'MO', TUE: 'TU', WED: 'WE', THU: 'TH', FRI: 'FR', SAT: 'SA' };

function arg(n) { const i = process.argv.indexOf('--' + n); return i < 0 ? null : (process.argv[i + 1] && !/^--/.test(process.argv[i + 1]) ? process.argv[i + 1] : true); }
function playwright() { for (const t of [process.env.PLAYWRIGHT, 'playwright', '/opt/node22/lib/node_modules/playwright'].filter(Boolean)) { try { return require(t); } catch (e) {} } throw new Error('Playwright is not installed'); }
async function get(rel) {
  if (APP_DIR) { const f = path.join(APP_DIR, rel); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''; }
  for (let i = 0; i < 3; i++) { try { const r = await fetch(APP_BASE + '/' + rel); if (r.ok) return await r.text(); if (r.status === 404) return ''; } catch (e) {} await new Promise(r => setTimeout(r, 1500 * (i + 1))); }
  throw new Error('could not read ' + rel);
}
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const strip = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/&middot;/g, '·').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&rsquo;|&#39;/g, '’').replace(/&[a-z#0-9]+;/g, ' ').replace(/\s+/g, ' ').trim();
const iso = d => d.toISOString().slice(0, 10);
const addDays = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
function bookKey(n) { n = +n; return n >= 13 ? 'nt-' + MONTHS[n - 13] : MONTHS[n - 1]; }
function bookNum(k) { return /^nt-/.test(k) ? 13 + MONTHS.indexOf(k.slice(3)) : MONTHS.indexOf(k) + 1; }
/* "Hosea 1–6; 10–14; Joel" -> "Hosea & Joel" */
function bookNames(ref) {
  const out = [];
  String(ref || '').split(';').forEach(p => { const m = p.trim().match(/^((?:[1-4]\s)?[A-Za-z][A-Za-z .’']*?)(?=\s+\d|$)/); if (m && !out.includes(m[1].trim())) out.push(m[1].trim()); });
  return out.length < 2 ? out.join('') : out.slice(0, -1).join(', ') + ' & ' + out[out.length - 1];
}
function starts() {
  const s = Object.assign({}, START);
  const lan = path.join(ROOT, 'lantern');
  for (const d of fs.readdirSync(lan)) {
    const f = path.join(lan, d, 'night.json'); if (!fs.existsSync(f)) continue;
    try { const j = JSON.parse(fs.readFileSync(f, 'utf8')); if (j.book && j.night && j.publish_date) { const k = bookKey(j.book); if (!s[k]) s[k] = addDays(j.publish_date, -j.night); } } catch (e) {}
  }
  return s;
}

async function readBook(key) {
  const html = await get('stories/' + key + '.html'); if (!html) return null;
  const title = strip((html.match(/<title>([^<]*)<\/title>/) || [])[1] || '');
  const weeks = [];
  const re = /<section class="week">([\s\S]*?)<\/section>/g; let m;
  while ((m = re.exec(html))) {
    const w = m[1], n = +((w.match(/<div class="wk">Week (\d+)<\/div>/) || [])[1] || 0); if (!n) continue;
    const nights = [...w.matchAll(/class="night"[^>]*href="([^"]+)"[\s\S]*?<span class="num">(\d+)<\/span>/g)].map(x => ({ href: x[1], n: +x[2] }));
    weeks.push({ week: n, title: strip((w.match(/<h2>([\s\S]*?)<\/h2>/) || [])[1]), ref: strip((w.match(/<p class="ref">([\s\S]*?)<\/p>/) || [])[1]), nights });
  }
  return { title, weeks };
}
/* the June books' Remember This is a whole paragraph: a card keeps its first sentences, about 130 letters */
function shortLine(t) {
  if (t.length <= 150) return t;
  const ss = t.match(/[^.!?]+[.!?]+["”’]?\s*/g) || [t]; let out = '';
  for (const x of ss) { if (out && (out + x).length > 130) break; out += x; }
  return out.trim() || t.slice(0, 130).replace(/\s+\S*$/, '') + '…';
}
async function readNight(href) {
  const html = await get('stories/' + href); const m = html.match(/const STORY = (\{.*?\});\n/s); if (!m) return null;
  const st = JSON.parse(m[1]), beats = st.beats || [];
  const pic = (beats.find(b => b.type === 'story' && b.img) || beats.find(b => b.type === 'cover' && b.img) || beats.find(b => b.img) || {}).img || '';
  /* the 2027 book's nights keep their Remember This line and Traveler in the STORY itself (no pages for them) */
  const rem = beats.find(b => /Remember This/i.test(b.heading || '')) || (st.remember ? { text: [st.remember] } : null);
  const trav = beats.find(b => /Traveler of the Night/i.test(b.eyebrow || '')) || (st.traveler ? { heading: st.traveler } : null);
  const tk = trav && Object.keys(TRAV).find(k => new RegExp('^' + k, 'i').test(strip(trav.heading)));
  return { title: st.title || '', ref: st.reference || '', bookTitle: st.bookTitle || '', pic, line: rem ? shortLine(strip((rem.text || [])[0])) : '', trav: tk || '' };
}

function pageHtml(wk, nights, edition) {
  const fx = s => edition === 'c' && wk.from < '2027-01-04' ? String(s).replace(/Heavenly Father/g, 'God') : s;
  const d0 = wk.from, d1 = wk.to;
  const D = s => new Date(s + 'T12:00:00Z');
  const span = (a, b) => { const x = D(a), y = D(b); return MON[x.getUTCMonth()] + ' ' + x.getUTCDate() + '–' + (x.getUTCMonth() === y.getUTCMonth() ? '' : MON[y.getUTCMonth()] + ' ') + y.getUTCDate(); };
  const img = f => { const p = path.join(ROOT, 'images', f); return fs.existsSync(p) ? 'data:image/jpeg;base64,' + fs.readFileSync(p).toString('base64') : ''; };
  /* the newest logo, with no background (Levi, 21 Dec 2026: "whenever it shows the little scripture travelers logo it needs to be the most recent one ... With no background behind the logo") */
  const logo = img('logo-badge-print.png').replace('data:image/jpeg', 'data:image/png');
  const star = (c = '#F5C518', s = '#1B2D5F') => `<svg viewBox="0 0 24 24" class="st"><path d="M12 2.8l2.75 5.6 6.15.9-4.45 4.33 1.05 6.12L12 16.87l-5.5 2.88 1.05-6.12L3.1 9.3l6.15-.9z" fill="${c}" stroke="${s}" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
  const card = x => {
    const t = TRAV[x.trav] || ['', '#D9A227'], d = D(x.date);
    return `<div class="nc"><div class="pic" style="border-bottom-color:${t[1]}">${x.pic ? `<img src="${x.pic}" alt="">` : x.trav ? `<img class="trav" src="${img(x.trav + '.jpg')}" alt="">` : `<div class="nopic">${star('#F5C518', '#F5C518')}</div>`}</div>
      <div class="hd"><div class="nn"><small>NIGHT</small><b>${x.n}</b></div><div class="dd"><b>${DAY[d.getUTCDay()]}</b><span>${MON[d.getUTCMonth()]} ${d.getUTCDate()}</span></div></div>
      <h3>${esc(x.title)}</h3><div class="ref">${esc(x.ref)}</div><p>${esc(fx(x.line))}</p>
      <div class="ft">${t[0] ? `<img class="av" src="${img(x.trav + '.jpg')}" alt=""><span style="color:${t[1]}">${esc(t[0])}</span>` : '<span></span>'}${star('#fff', '#F5C518')}</div></div>`;
  };
  const stars = nights.map(x => `<div class="ss">${star('none', '#F5C518')}<small>${STAR2[DAY[D(x.date).getUTCDay()]]}</small></div>`).join('');
  const avs = ['beau', 'scout', 'willow', 'wren'].map(k => `<img class="av" src="${img(k + '.jpg')}" alt="">`).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Fredoka;font-weight:600;src:url(../printables/fonts/fredoka-latin-600-normal.woff2)}
@font-face{font-family:Fredoka;font-weight:700;src:url(../printables/fonts/fredoka-latin-700-normal.woff2)}
@font-face{font-family:Nunito;font-weight:400;src:url(../printables/fonts/nunito-latin-400-normal.woff2)}
@font-face{font-family:Nunito;font-weight:700;src:url(../printables/fonts/nunito-latin-700-normal.woff2)}
@font-face{font-family:Nunito;font-weight:800;src:url(../printables/fonts/nunito-latin-800-normal.woff2)}
@page{size:612px 792px;margin:0}*{box-sizing:border-box}html,body{margin:0;width:612px;height:792px;background:#FFF9EA;font-family:Nunito,sans-serif;color:#1B2D5F;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.pg{position:absolute;inset:10px;border:2.5px solid #E3A82B;border-radius:18px;padding:12px 18px 0}
.top{display:flex;align-items:center;gap:12px;min-height:84px}.logo{width:84px;height:84px;border-radius:50%;object-fit:cover}
.pill{display:inline-block;background:#F5C518;border-radius:8px;padding:2px 9px;font:700 11px Fredoka;letter-spacing:.06em}
h1{font:700 30px/1.05 Fredoka;margin:3px 0 2px}.tx{min-width:0;flex:1}.sub{font:800 7.2px/1.3 Nunito;letter-spacing:.08em;color:#D9A227;text-transform:uppercase}.sub.cfm{color:#1B2D5F}
.deco{margin-left:auto;align-self:flex-start;margin-top:12px}.deco .st{width:18px;height:18px}
.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:10px}
.nc{background:#fff;border:1.5px solid #1B2D5F;border-radius:12px;height:318px;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 2px 0 rgba(27,45,95,.08)}
.pic{flex:none;height:124px;margin:5px 5px 0;border-radius:8px 8px 0 0;overflow:hidden;border-bottom:3px solid #D9A227;background:#1B2D5F}.pic img{width:100%;height:100%;object-fit:cover;display:block}
.pic img.trav{object-position:50% 22%}.nopic{height:100%;display:flex;align-items:center;justify-content:center}.nopic .st{width:40px;height:40px}
.hd{display:flex;align-items:center;gap:6px;padding:6px 8px 0}.nn{width:32px;height:32px;border-radius:50%;background:#1B2D5F;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1}
.nn small{font:800 4.5px Nunito;letter-spacing:.08em}.nn b{font:700 12px Fredoka}.dd{display:flex;flex-direction:column;font:800 8px Nunito;color:#D9A227;letter-spacing:.06em;line-height:1.25}
h3{font:700 14px/1.12 Fredoka;margin:7px 8px 4px}.ref{margin:0 8px;align-self:flex-start;background:#E4F6F7;border-radius:5px;padding:1px 6px;font:700 7.5px Nunito}
.nc p{margin:6px 8px 4px;font:400 9px/1.38 Nunito;flex:1}.ft{display:flex;align-items:center;gap:5px;padding:0 8px 7px}.ft span{font:800 7.6px/1.15 Nunito;flex:1}
.av{width:22px;height:22px;border-radius:50%;object-fit:cover;box-shadow:0 1px 3px rgba(0,0,0,.25)}.ft .st{width:22px;height:22px}
.sc{background:#1B2D5F;color:#fff;border-radius:12px;height:318px;display:flex;flex-direction:column;align-items:center;text-align:center;padding:18px 10px 12px}
.sc h4{font:700 15px/1.2 Fredoka;color:#F5C518;margin:0 0 6px}.sc p{font:400 8.5px/1.4 Nunito;margin:0 0 8px}
.stars{display:flex;flex-wrap:wrap;justify-content:center;gap:4px 8px;width:100%}.ss{width:28%;display:flex;flex-direction:column;align-items:center}.ss .st{width:28px;height:28px}.ss small{font:800 5.5px Nunito;letter-spacing:.1em}
.avs{display:flex;gap:4px;margin-top:auto}.avs .av{width:22px;height:22px}
.foot{position:absolute;left:0;right:0;bottom:6px;text-align:center;font:800 6px Nunito;letter-spacing:.28em;color:#D9A227}
.foot i{display:inline-block;width:5px;height:5px;border-radius:50%;margin:0 1.5px;vertical-align:1px}
</style></head><body><div class="pg">
<div class="top">${logo ? `<img class="logo" src="${logo}" alt="">` : ''}<div class="tx"><span class="pill">${edition === 'c' ? 'WEEK OF ' + span(d0, d1) : 'COME, FOLLOW ME · ' + span(d0, d1)}</span><h1>Our Story Week</h1>
${edition !== 'c' && wk.cfm ? `<div class="sub cfm">Come, Follow Me: ${esc(wk.cfm.ref)}${wk.cfm.title ? ' · “' + esc(wk.cfm.title) + '”' : ''}</div>` : ''}<div class="sub">Our stories: ${esc(wk.storyBooks)} · From ${wk.ourBooks.length > 1 ? 'the books ' : 'the book '}${wk.ourBooks.map(b => '“' + esc(b) + '”').join(' and ')}</div></div><div class="deco">${star()}${star('#5BD3DC', '#5BD3DC')}</div></div>
<div class="grid">${nights.map(card).join('')}<div class="sc"><h4>Color a star each night!</h4><p>When you read the story, color the star on its card and the star for that day below.</p><div class="stars">${stars}</div><div class="avs">${avs}</div></div></div>
<div class="foot"><i style="background:#8B5A2B"></i><i style="background:#2E9E52"></i><i style="background:#8E5BC9"></i><i style="background:#E0604F"></i> &nbsp;LITTLE SCRIPTURE TRAVELERS · BEDTIME STORIES&nbsp; <i style="background:#8B5A2B"></i><i style="background:#2E9E52"></i><i style="background:#8E5BC9"></i><i style="background:#E0604F"></i></div>
</div><script>
/* the book's pictures are large: each is redrawn at the size it is printed, so the page stays small */
/* a card whose words would spill is fitted: its words a little smaller, then its title (so the Traveler always shows) */
function fitCards(){ document.querySelectorAll('.nc').forEach(c=>{ const p=c.querySelector('p'), h=c.querySelector('h3'); let ps=9, hs=14;
  while(c.scrollHeight>c.clientHeight+1 && ps>7){ ps-=.25; p.style.fontSize=ps+'px'; }
  while(c.scrollHeight>c.clientHeight+1 && hs>11){ hs-=.5; h.style.fontSize=hs+'px'; } }); }
window.__ready=Promise.all([...document.querySelectorAll('.pic img,img.av')].map(im=>new Promise(r=>{const go=()=>{try{const w=im.classList.contains('av')?96:520,h=Math.round(w*im.naturalHeight/im.naturalWidth),c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(im,0,0,w,h);const u=c.toDataURL('image/jpeg',.82);im.onload=()=>r();im.src=u;}catch(e){r();}};im.complete?go():im.onload=go;}))).then(()=>document.fonts.ready).then(fitCards);
</script></body></html>`;
}

(async () => {
  const st = starts(), today = iso(new Date());
  const CFM = JSON.parse(fs.readFileSync(path.join(__dirname, 'come-follow-me.json'), 'utf8')).weeks;
  const monday = s => { const d = new Date(s + 'T12:00:00Z'); return addDays(s, -((d.getUTCDay() + 6) % 7)); };
  let books = arg('book') && arg('book') !== true ? String(arg('book')).split(',') : Object.keys(st);
  const all = !!arg('all') || (arg('book') && arg('book') !== true), force = !!arg('force');
  /* every night of every book with a calendar: its date, its book and its page */
  const byDate = {}, bookTitles = {};
  for (const key of books) {
    if (!st[key]) { console.log(key + ': no calendar for this book yet (lantern/NIGHTLY-RUN.md), skipped'); continue; }
    const bk = await readBook(key); if (!bk || !bk.weeks.length) { console.log(key + ': no book contents page yet'); continue; }
    bookTitles[key] = bk.title;
    for (const wk of bk.weeks) for (const n of wk.nights) { const d = addDays(st[key], n.n); if (!byDate[d]) byDate[d] = { key, href: n.href, n: n.n, date: d }; }
  }
  /* the weeks to draw: the nightly job's from 45 days ago to 10 days ahead, --all or --book every week with a night */
  let mondays = [...new Set(Object.keys(byDate).map(monday))].sort();
  if (!all) mondays = mondays.filter(m => addDays(m, 6) >= addDays(today, -45) && m <= addDays(today, 10));
  let index = { updated: today, charts: [] }; try { index = JSON.parse(fs.readFileSync(INDEX, 'utf8')); } catch (e) {}
  /* the charts by a book's own weeks are gone (Levi, 22 Dec 2026): their list entries and files */
  const oldOnes = index.charts.filter(c => !c.id);
  if (oldOnes.length) {
    for (const c of oldOnes) for (const f of [c.pdf, c.img, c.thumb, c.pdf_c, c.img_c, c.thumb_c]) { if (f && fs.existsSync(path.join(ROOT, f))) fs.unlinkSync(path.join(ROOT, f)); }
    for (const d of fs.readdirSync(OUT)) { const p = path.join(OUT, d); if (d !== 'weeks' && fs.statSync(p).isDirectory() && !fs.readdirSync(p).length) fs.rmdirSync(p); }
    index.charts = index.charts.filter(c => c.id); console.log(`took out ${oldOnes.length} chart(s) made by a book's own weeks`);
  }
  const pw = playwright(); let browser = null, made = 0;
  const dir = path.join(OUT, 'weeks');
  for (const mon of mondays) {
    const sun = addDays(mon, 6), base = 'week-' + mon, id = 'w-' + mon;
    const days = [0, 1, 2, 3, 4, 5, 6].map(i => byDate[addDays(mon, i)]).filter(Boolean);
    if (!days.length) continue;
    const cfm = CFM.find(w => w.from === mon) || null;
    const manual = cfm ? cfm.manual : (mon >= '2026-12-28' ? 'nt-2027' : 'ot-2026');
    const old = index.charts.find(c => c.id === id);
    const sameNights = old && JSON.stringify(old.dates) === JSON.stringify(days.map(x => x.date));
    let have = !!old && sameNights && fs.existsSync(path.join(ROOT, old.pdf)) && fs.existsSync(path.join(ROOT, old.pdf_c));
    if (have && !force && old.pics !== false) continue;
    const nights = [];
    for (const x of days) { const r = await readNight(x.href); if (r) nights.push(Object.assign(r, { n: x.n, date: x.date, key: x.key, bookTitle: r.bookTitle || bookTitles[x.key] })); }
    if (!nights.length) { console.log('week of ' + mon + ': no nights read'); continue; }
    /* a week drawn before its book had pictures is drawn again once they come */
    if (have && !force && !nights.some(x => x.pic)) continue;
    const ntYear = manual === 'nt-2027';
    const ourBooks = [...new Set(nights.map(x => x.bookTitle).filter(Boolean))];
    const storyBooks = bookNames(nights.map(x => x.ref).join('; '));
    const entry = { id, book: 'cfm-' + manual, bookNum: ntYear ? 2027 : 2026,
      bookTitle: ntYear ? 'Come, Follow Me 2027 · New Testament' : 'Come, Follow Me 2026 · Old Testament',
      bookTitle_c: ntYear ? '2027 · New Testament stories' : '2026 · Old Testament stories',
      week: cfm ? CFM.filter(w => w.manual === manual).indexOf(cfm) + 1 : 0,
      title: cfm ? cfm.title : '', cfm: cfm ? cfm.ref : '', books: cfm ? cfm.ref : storyBooks, books_c: storyBooks, ourBooks,
      from: mon, to: sun, dates: nights.map(x => x.date),
      pdf: `lantern/charts/weeks/${base}.pdf`, img: `lantern/charts/weeks/${base}.jpg`, thumb: `lantern/charts/weeks/${base}-thumb.jpg`,
      pdf_c: `lantern/charts/weeks/${base}-c.pdf`, img_c: `lantern/charts/weeks/${base}-c.jpg`, thumb_c: `lantern/charts/weeks/${base}-c-thumb.jpg`,
      pics: nights.every(x => !!x.pic) };
    fs.mkdirSync(dir, { recursive: true });
    if (!browser) browser = await pw.chromium.launch();
    for (const ed of ['', 'c']) {
      const tmp = path.join(__dirname, '.chart-' + base + (ed ? '-c' : '') + '.html');
      fs.writeFileSync(tmp, pageHtml({ from: mon, to: sun, cfm, storyBooks, ourBooks }, nights, ed));
      const pg = await browser.newPage({ viewport: { width: 612, height: 792 }, deviceScaleFactor: 2 });
      await pg.goto('file://' + tmp, { waitUntil: 'load' }); await pg.evaluate(() => window.__ready);
      const over = await pg.evaluate(() => [...document.querySelectorAll('.nc')].filter(c => c.scrollHeight > c.clientHeight + 1).length + (document.querySelector('.grid').getBoundingClientRect().bottom > document.querySelector('.foot').getBoundingClientRect().top + 1 ? 1 : 0));
      if (over) console.log(`week of ${mon}${ed ? ' (Christian)' : ''}: ${over} part(s) too full`);
      const sfx = ed ? '-c' : '';
      await pg.pdf({ path: path.join(dir, base + sfx + '.pdf'), width: '612px', height: '792px', printBackground: true });
      await pg.screenshot({ path: path.join(dir, base + sfx + '.jpg'), type: 'jpeg', quality: 82 });
      const tp = await browser.newPage({ viewport: { width: 612, height: 792 }, deviceScaleFactor: 0.5 });
      await tp.goto('file://' + tmp, { waitUntil: 'load' }); await tp.evaluate(() => window.__ready);
      await tp.screenshot({ path: path.join(dir, base + sfx + '-thumb.jpg'), type: 'jpeg', quality: 78 }); await tp.close();
      await pg.close(); fs.unlinkSync(tmp);
    }
    made++; console.log(`week of ${mon}: made (${nights.length} night(s)${cfm ? ', Come, Follow Me: ' + cfm.ref : ''})`);
    index.charts = index.charts.filter(c => c.id !== id).concat([entry]);
  }
  if (browser) await browser.close();
  index.charts.sort((a, b) => a.from < b.from ? -1 : a.from > b.from ? 1 : 0); index.updated = today;
  fs.mkdirSync(path.dirname(INDEX), { recursive: true }); fs.writeFileSync(INDEX, JSON.stringify(index, null, 1) + '\n');
  console.log(`story charts: ${made} made, ${index.charts.length} listed`);
})().catch(e => { console.log('week_charts: ' + (e.stack || e)); process.exit(1); });
