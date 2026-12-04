/* Draw each card page in Levi's card maker's look (lantern/builder/cards/maker) and photograph it.
   node lantern/builder/cards/shoot.js <folder of NN-front.html / NN-back.html>  ->  NN-front.png / NN-back.png (822 x 1122).
   Words that would spill past the card's safe area are shrunk first (the maker's own FIT_JS). */
const fs = require('fs'), path = require('path');
function pw(){ for (const t of ['playwright', '/opt/node22/lib/node_modules/playwright', path.join(process.cwd(), 'node_modules', 'playwright')]) { try { return require(t); } catch (e) {} } throw new Error('no playwright'); }
const FIT = fs.readFileSync(path.join(__dirname, 'fit.js'), 'utf8');
(async () => {
  const dir = process.argv[2]; const files = fs.readdirSync(dir).filter(f => /\.html$/.test(f)).sort();
  const b = await pw().chromium.launch(); const pg = await b.newPage({ viewport: { width: 822, height: 1122 } });
  let bad = 0;
  for (const f of files) {
    await pg.setContent(fs.readFileSync(path.join(dir, f), 'utf8'), { waitUntil: 'load' });
    await pg.evaluate(() => document.fonts.ready);
    const over = await pg.evaluate(new Function('return (' + FIT + ')()'));
    if (over) { console.log('OVERFLOW ' + f); bad++; }
    await pg.screenshot({ path: path.join(dir, f.replace(/\.html$/, '.png')) });
  }
  await b.close(); process.exit(bad ? 3 : 0);
})().catch(e => { console.log('shoot: ' + e.message); process.exit(1); });
