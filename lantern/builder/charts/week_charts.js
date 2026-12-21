#!/usr/bin/env node
/* THIS WEEK'S STORY CHART, EVERY WEEK (Levi, 4 Dec 2026: "I also need story charts created for each week like Week 4 · Hosea &
   Joel that is in the character card section of the app and the story chart for the week should also be included in the
   tonight's resources for every night. These should automatically be made every week", with his LST_Story_Chart_november_Week4.pdf).

   One US Letter page per week of a month's book, drawn like his Week 4 chart: the logo, WEEK N · <dates>, "Our Story Week",
   the week's books and the book's name; a card for every night (its picture, NIGHT n, the day and date, the title, the
   scripture, the child's own "Remember This" line from the book, and the Traveler of the Night with a star to color), and
   "Color a star each night!" with a star for every day. Everything comes from the book itself (the app's stories/<month>.html
   and its night pages), so nothing is asked of any paid service, and a week is drawn before its first night is published.
   The Christian edition reads "God" where the book says "Heavenly Father" (week-N-c.*).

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
const START = { november: '2026-10-28', december: '2026-12-02', 'nt-january': '2026-12-30' };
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
async function readNight(href) {
  const html = await get('stories/' + href); const m = html.match(/const STORY = (\{.*?\});\n/s); if (!m) return null;
  const st = JSON.parse(m[1]), beats = st.beats || [];
  const pic = (beats.find(b => b.type === 'story' && b.img) || beats.find(b => b.type === 'cover' && b.img) || beats.find(b => b.img) || {}).img || '';
  const rem = beats.find(b => /Remember This/i.test(b.heading || ''));
  const trav = beats.find(b => /Traveler of the Night/i.test(b.eyebrow || ''));
  const tk = trav && Object.keys(TRAV).find(k => new RegExp('^' + k, 'i').test(strip(trav.heading)));
  return { title: st.title || '', ref: st.reference || '', bookTitle: st.bookTitle || '', pic, line: rem ? strip((rem.text || [])[0]) : '', trav: tk || '' };
}

function pageHtml(wk, nights, edition, book) {
  const fx = s => edition === 'c' ? String(s).replace(/Heavenly Father/g, 'God') : s;
  const d0 = nights[0].date, d1 = nights[nights.length - 1].date;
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
.top{display:flex;align-items:center;gap:12px;height:84px}.logo{width:84px;height:84px;border-radius:50%;object-fit:cover}
.pill{display:inline-block;background:#F5C518;border-radius:8px;padding:2px 9px;font:700 11px Fredoka;letter-spacing:.06em}
h1{font:700 30px/1.05 Fredoka;margin:3px 0 2px}.sub{font:800 7.5px Nunito;letter-spacing:.1em;color:#D9A227;text-transform:uppercase}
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
<div class="top">${logo ? `<img class="logo" src="${logo}" alt="">` : ''}<div><span class="pill">WEEK ${wk.week} · ${span(d0, d1)}</span><h1>Our Story Week</h1>
<div class="sub">${esc(bookNames(wk.ref) || wk.title)} · From the book “${esc(book)}”</div></div><div class="deco">${star()}${star('#5BD3DC', '#5BD3DC')}</div></div>
<div class="grid">${nights.map(card).join('')}<div class="sc"><h4>Color a star each night!</h4><p>When you read the story, color the star on its card and the star for that day below.</p><div class="stars">${stars}</div><div class="avs">${avs}</div></div></div>
<div class="foot"><i style="background:#8B5A2B"></i><i style="background:#2E9E52"></i><i style="background:#8E5BC9"></i><i style="background:#E0604F"></i> &nbsp;LITTLE SCRIPTURE TRAVELERS · BEDTIME STORIES&nbsp; <i style="background:#8B5A2B"></i><i style="background:#2E9E52"></i><i style="background:#8E5BC9"></i><i style="background:#E0604F"></i></div>
</div><script>
/* the book's pictures are large: each is redrawn at the size it is printed, so the page stays small */
window.__ready=Promise.all([...document.querySelectorAll('.pic img,img.av')].map(im=>new Promise(r=>{const go=()=>{try{const w=im.classList.contains('av')?96:520,h=Math.round(w*im.naturalHeight/im.naturalWidth),c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(im,0,0,w,h);const u=c.toDataURL('image/jpeg',.82);im.onload=()=>r();im.src=u;}catch(e){r();}};im.complete?go():im.onload=go;}))).then(()=>document.fonts.ready);
</script></body></html>`;
}

(async () => {
  const st = starts(), today = iso(new Date());
  let books = arg('book') && arg('book') !== true ? String(arg('book')).split(',') : null;
  if (!books) books = Object.keys(st).filter(k => { const s = st[k]; return addDays(s, 1) <= addDays(today, 10) && addDays(s, 36) >= addDays(today, -45); });
  const force = !!arg('force');
  let index = { updated: today, charts: [] }; try { index = JSON.parse(fs.readFileSync(INDEX, 'utf8')); } catch (e) {}
  const pw = playwright(); let browser = null, made = 0;
  for (const key of books) {
    if (!st[key]) { console.log(key + ': no calendar for this book yet (lantern/NIGHTLY-RUN.md), skipped'); continue; }
    const bk = await readBook(key); if (!bk || !bk.weeks.length) { console.log(key + ': no book contents page yet'); continue; }
    for (const wk of bk.weeks) {
      const dir = path.join(OUT, key), base = 'week-' + wk.week;
      const old = index.charts.find(c => c.book === key && c.week === wk.week);
      /* a week drawn before its book had pictures is drawn again once they come */
      let have = fs.existsSync(path.join(dir, base + '.pdf')) && !!old && fs.existsSync(path.join(ROOT, old.pdf_c));
      const nights = [];
      if (!have || force || (old && old.pics === false)) {
        for (const n of wk.nights) { const x = await readNight(n.href); if (x) nights.push(Object.assign(x, { n: n.n, date: addDays(st[key], n.n) })); }
        if (have && old && old.pics === false && nights.some(x => x.pic)) have = false;
      }
      if (!nights.length && have) continue;
      if (!nights.length) { console.log(key + ' week ' + wk.week + ': no nights read'); continue; }
      const bookTitle = nights[0].bookTitle || bk.title;
      const entry = { book: key, bookNum: bookNum(key), bookTitle, week: wk.week, title: wk.title, books: bookNames(wk.ref), from: nights[0].date, to: nights[nights.length - 1].date,
        dates: nights.map(x => x.date), pdf: `lantern/charts/${key}/${base}.pdf`, img: `lantern/charts/${key}/${base}.jpg`, thumb: `lantern/charts/${key}/${base}-thumb.jpg`,
        pics: nights.every(x => !!x.pic) };
      /* the Christian edition's own copy only when the words differ ("God" for "Heavenly Father") */
      const differs = nights.some(x => /Heavenly Father/.test(x.line));
      const C = differs ? '-c' : '';
      Object.assign(entry, { pdf_c: `lantern/charts/${key}/${base}${C}.pdf`, img_c: `lantern/charts/${key}/${base}${C}.jpg`, thumb_c: `lantern/charts/${key}/${base}${C}-thumb.jpg` });
      if (!have || force) {
        fs.mkdirSync(dir, { recursive: true });
        if (!browser) browser = await pw.chromium.launch();
        for (const f of fs.readdirSync(dir).filter(f => f.startsWith(base + '-c'))) fs.unlinkSync(path.join(dir, f));
        for (const ed of differs ? ['', 'c'] : ['']) {
          const tmp = path.join(__dirname, '.chart-' + key + '-' + base + (ed ? '-c' : '') + '.html');
          fs.writeFileSync(tmp, pageHtml(wk, nights, ed, bookTitle));
          const pg = await browser.newPage({ viewport: { width: 612, height: 792 }, deviceScaleFactor: 2 });
          await pg.goto('file://' + tmp, { waitUntil: 'load' }); await pg.evaluate(() => window.__ready);
          const over = await pg.evaluate(() => [...document.querySelectorAll('.nc')].filter(c => c.scrollHeight > c.clientHeight + 1).length);
          if (over) console.log(`${key} week ${wk.week}${ed ? ' (Christian)' : ''}: ${over} card(s) too full`);
          const sfx = ed ? '-c' : '';
          await pg.pdf({ path: path.join(dir, base + sfx + '.pdf'), width: '612px', height: '792px', printBackground: true });
          await pg.screenshot({ path: path.join(dir, base + sfx + '.jpg'), type: 'jpeg', quality: 82 });
          await pg.setViewportSize({ width: 612, height: 792 });
          const tp = await browser.newPage({ viewport: { width: 612, height: 792 }, deviceScaleFactor: 0.5 });
          await tp.goto('file://' + tmp, { waitUntil: 'load' }); await tp.evaluate(() => window.__ready);
          await tp.screenshot({ path: path.join(dir, base + sfx + '-thumb.jpg'), type: 'jpeg', quality: 78 }); await tp.close();
          await pg.close(); fs.unlinkSync(tmp);
        }
        made++; console.log(`${key} week ${wk.week}: made (${entry.from} to ${entry.to})`);
      }
      index.charts = index.charts.filter(c => !(c.book === key && c.week === wk.week)).concat([entry]);
    }
  }
  if (browser) await browser.close();
  index.charts.sort((a, b) => a.from < b.from ? -1 : a.from > b.from ? 1 : 0); index.updated = today;
  fs.mkdirSync(path.dirname(INDEX), { recursive: true }); fs.writeFileSync(INDEX, JSON.stringify(index, null, 1) + '\n');
  console.log(`story charts: ${made} made, ${index.charts.length} listed`);
})().catch(e => { console.log('week_charts: ' + (e.stack || e)); process.exit(1); });
