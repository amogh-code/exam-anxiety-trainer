// Takes every picture on the site by really playing the visit. Nothing is drawn by hand.
//   python3 -m http.server 8123 &   then   node tools/pictures.mjs [worst|pressures|views] [laptop|phone]
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const require = createRequire(process.env.TOOLS || import.meta.url), { chromium } = require(process.env.TOOLS ? 'playwright-core' : 'playwright');
const [what = 'worst', size = 'laptop'] = process.argv.slice(2), phone = size === 'phone', tag = phone ? '-p' : '', BASE = process.env.BASE || 'http://localhost:8123/';
const OUT = new URL('../pic/', import.meta.url).pathname, TMP = `/tmp/pic-${what}-${size}`; mkdirSync(OUT, { recursive: true }); mkdirSync(TMP, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: phone ? { width: 420, height: 720 } : { width: 1200, height: 750 }, deviceScaleFactor: phone ? 1.7 : 1, isMobile: phone, hasTouch: phone })).newPage();
page.on('pageerror', e => console.log('PAGE ERROR', e.message));
await page.route('**/signature.js', r => r.abort());
const open = async hash => {
  await page.goto('about:blank'); await page.goto(`${BASE}play.html#lab${hash}`); await page.waitForFunction(() => window.hall?.advance && !document.querySelector('.plain'), null, { timeout: 60000 });
  await page.evaluate(() => { hall.start = () => {}; hall.stop(); hall.advance(2, false); });
  await page.addStyleTag({ content: '#tabs,#nudge,.keys{display:none!important}:focus-visible{outline:0!important}' });
};
const shot = async (name, seconds = 1.2) => { await page.evaluate(s => { hall.advance(s, false); hall.advance(0.03); }, seconds); await page.screenshot({ path: `${TMP}/${name}.png` }); execFileSync('convert', [`${TMP}/${name}.png`, '-quality', '82', `${OUT}${name}${tag}.webp`]); console.log(name + tag); };
const at = (n, of) => page.waitForFunction(([n, of]) => document.querySelector('.count')?.getAttribute('aria-label') === `Question ${n} of ${of}`, [n, of], { timeout: 60000 });
const answer = right => page.evaluate(right => { const a = sheet.asked.answer, i = right ? a : (a + 1) % 4; document.querySelectorAll('.options .choice')[i].click(); }, right);
const rate = n => page.evaluate(n => document.querySelectorAll('.scale .choice')[n].click(), n);

if (what === 'worst') {
  await open(''); await page.evaluate(() => hall.strike(1)); await page.evaluate(() => hall.advance(0.6));
  for (let i = 1; i <= 6; i++) { await at(i, 6); await page.waitForTimeout(250); await answer(true); }
  await page.waitForSelector('.scale'); await rate(2); await page.waitForFunction(() => document.querySelectorAll('.scale .choice').length === 9); await page.waitForTimeout(300); await rate(2); await page.waitForTimeout(1300);
  await page.evaluate(() => { hall.strike(1); hall.advance(0.6); });
  for (let i = 1; i <= 8; i++) { await at(i, 8); if (i === 2 || i === 5) await page.evaluate(() => hall.advance(5, false)); await page.waitForTimeout(i === 7 || i === 8 ? 350 : 900); await shot(`worst-${i}`, 1.6); await answer(![3, 6, 7].includes(i)); if (i === 5) { await page.waitForTimeout(300); await answer(true); } }
}
if (what === 'pressures') {
  for (const [id, right] of [['clock', 1], ['eyes', 1], ['rivals', 1], ['stakes', 0], ['racket', 1]]) {
    await open(''); page.evaluate(id => { go(id); }, id);
    if (id === 'racket') { await page.getByText('Keep it silent').waitFor(); await page.waitForTimeout(300); await page.getByText('Keep it silent').evaluate(e => (e.closest('button') || e).click()); }
    for (let i = 1; i <= 10; i++) {                                // the first plain sum from question 7 on, so the hall shows too
      await at(i, 10); await page.waitForTimeout(250);
      if (i > 6 && (i === 10 || !(await page.evaluate(() => sheet.asked.art || sheet.asked.drawn)))) {
        if (id === 'eyes') await page.evaluate(() => { hall.state.stare = 1; hall.advance(4, false); });
        if (id === 'racket') await page.waitForFunction(() => document.querySelectorAll('#shouts span').length > 1, null, { timeout: 20000 }).catch(() => {}); else await page.waitForTimeout(500);
        await shot(id, 1.5); break;
      }
      await answer(i <= 4 || right || i % 2);
    }
  }
}
if (what === 'views') {
  // The same seat and the same words wall, once at its calmest and once at its worst.
  await open(''); await page.evaluate(() => { window.stepped = true; hall.bell(false); hall.seats.forEach(s => { s.in = true; s.drop.set(0); }); hall.state.exam = false; });
  const both = async (name, set) => { await page.evaluate(set); await shot(name, 6); };
  await page.addStyleTag({ content: '#sheet,#dark,#shouts,#opening{display:none!important}' });
  await both('calm', () => say(['Calm down.'], ['Calm', 'down.']));
  await both('storm', () => { say(['Let it go wrong.'], ['Let it', 'go wrong.']); hall.state.stare = 1; hall.sun.goal = 0.2; hall.tube.goal = 0.55; hall.guard('desk'); for (let i = 0; i < 12; i++) hall.hand(i); board((g, w, h) => { g.textAlign = 'center'; g.font = '700 170px Khand'; g.fillText('43rd of 56', w / 2, h * 0.5); }); });
  await page.evaluate(() => { hall.handsDown(); hall.guard('away'); board(null); hall.state.stare = 0; say(' '); });
  await both('light-sun', () => { hall.sun.goal = 1; hall.tube.goal = 0; });
  await both('light-tube', () => { hall.sun.goal = 0; hall.tube.goal = 0.8; });
  await both('light-both', () => { hall.sun.goal = 1; hall.tube.goal = 0.5; });
  await both('light-off', () => { hall.sun.goal = 0.022; hall.tube.goal = 0; });
}
await browser.close();
