// WCAG 2.2 AA checks that a machine can make, on every screen: text contrast on the real pixels behind it, names, labels, and a visible focus.
import assert from 'node:assert/strict';
import { launch } from './harness.js';
const port = 4970, url = `http://localhost:${port}`, t = await launch(port, { voice: false }), problems = []; let step = '', words = 0;
const c = await t.browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', first: true, permissions: ['camera'] }); await c.route(/fonts\.g/, r => r.abort());
await c.addInitScript(() => { localStorage['josh.lang'] ??= '"en"'; }); const p = await c.newPage();
const STILL = '.still :is(.dock,.tabs){position:static!important}';

async function look(name) {
  step = name; await p.waitForTimeout(process.env.LOOK === '3d' ? 900 : 150); // 3D takes a moment to draw a new page
  await p.addStyleTag({ content: STILL }); const found = await p.evaluate(() => {
    scrollTo(0, 0); document.documentElement.classList.add('still'); const out = [], seen = e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    for (const e of document.querySelectorAll('button,a[href],input,select,textarea,summary,[role=radiogroup],[role=img]')) if (seen(e) && !e.closest('[aria-hidden=true]') && !(e.getAttribute('aria-label') || e.labels?.[0]?.textContent.trim() || e.textContent.trim())) out.push(`"${e.id || e.outerHTML.slice(0, 60)}" has no name`);
    if (document.querySelectorAll('main section:not([hidden]) h1').length !== 1) out.push('not exactly one h1');
    const spots = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = walk.nextNode());) {
      const e = n.parentElement; if (!n.data.trim() || !seen(e) || e.closest('script,style,option,.unseen,:disabled,svg')) continue;
      const r = document.createRange(); r.selectNodeContents(n); const s = getComputedStyle(e), big = parseFloat(s.fontSize) >= 24 || parseFloat(s.fontSize) >= 18.66 && s.fontWeight >= 700;
      const box = e.closest('.pick,.quick')?.getBoundingClientRect(); // lists that scroll inside themselves cut words off
      for (const b of r.getClientRects()) if ((!box || b.top >= box.top && b.bottom <= box.bottom && b.left >= box.left && b.right <= box.right) && b.width > 1 && b.left >= 0 && b.right <= innerWidth) spots.push({ text: n.data.trim().slice(0, 30), color: s.color, need: big ? 3 : 4.5, x: b.x, y: b.y + scrollY, w: b.width, h: b.height });
    }
    return { out, spots };
  });
  // The same screen without its letters, so that only what is behind them is measured.
  const hide = await p.addStyleTag({ content: '*{color:transparent!important;text-shadow:none!important;text-decoration-color:transparent!important}.josh,.hero>svg{visibility:hidden}' });
  const png = (await p.screenshot({ fullPage: true })).toString('base64'); await hide.evaluate(e => { e.remove(); document.documentElement.classList.remove('still'); });
  const low = await p.evaluate(async ({ png, spots }) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + png; await img.decode(); const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
    const lum = c => { const [r, g, b] = c.map(v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    return spots.flatMap(s => {
      const ink = lum(s.color.match(/[\d.]+/g).slice(0, 3).map(Number)), d = g.getImageData(s.x, s.y + s.h * 0.2, Math.max(1, s.w), Math.max(1, s.h * 0.6)).data; let worst = 21;
      for (let i = 0; i < d.length; i += 28) { const b = lum([d[i], d[i + 1], d[i + 2]]); worst = Math.min(worst, (Math.max(ink, b) + 0.05) / (Math.min(ink, b) + 0.05)); }
      return worst < s.need ? [`"${s.text}" has a contrast of ${worst.toFixed(2)}, and needs ${s.need}`] : [];
    });
  }, { png, spots: found.spots });
  words += found.spots.length; problems.push(...[...found.out, ...low].map(x => `${name}: ${x}`));
}
// Every control is reached with Tab, shows a ring, and isn't covered.
async function tabs(name, least) {
  step = name + ' by keyboard'; await p.evaluate(() => { document.body.tabIndex = -1; document.body.focus(); document.body.removeAttribute('tabindex'); scrollTo(0, 0); }); const got = new Set(); let last;
  for (let i = 0; i < 60; i++) {
    await p.keyboard.press('Tab');
    const f = await p.evaluate(() => { const e = document.activeElement; if (e === document.body) return null; const box = e.matches('[type=radio]') ? e.closest('label') : e, r = box.getBoundingClientRect(), s = getComputedStyle(box), at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { who: (e.id || e.value || e.textContent).slice(0, 30), ring: s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2, clear: !!at && (box.contains(at) || at.contains(box)) }; });
    if (!f || got.has(f.who) && f.who !== last) break; got.add(last = f.who); // a time field takes a few Tabs
    if (!f.ring) problems.push(`${name}: "${f.who}" shows no focus`); if (!f.clear) problems.push(`${name}: "${f.who}" is hidden when it has the focus`);
  }
  if (got.size < least) problems.push(`${name}: Tab reached only ${[...got].join(', ')}`);
}
try {
  await p.goto(url); await look('opening'); await tabs('opening', 3); await p.click('#hiGo'); await look('login'); await p.click('#loginGo'); await look('login, wrong'); await tabs('login', 8);
  await p.click('#loginBack'); await p.click('#hiGuest'); await look('about'); await tabs('about', 5); await p.fill('#height', '165'); await p.fill('#weight', '60'); await p.click('#gender label'); await p.waitForTimeout(600); await look('BMI');
  await p.click('#aboutGo'); await look('new home'); await p.click('[data-tab=tabWorkouts]'); await p.click('#goMoves'); await look('goal'); await tabs('goal', 3); await p.click('#goalGo'); await look('exercises'); await tabs('exercises', 3);
  await p.click('#movesGo'); await look('camera check'); await p.click('#camSkip'); await t.until(p, 'move', 'March'); await look('workout'); await tabs('workout', 8);
  await p.evaluate(() => { document.getElementById('work').dataset.look = 'rest'; }); await look('rest'); await p.click('#pause'); await look('paused'); await p.click('#quit');
  await p.evaluate(() => { const d = new Date(); localStorage['josh.days'] = JSON.stringify([1, 2, 3].map(() => { d.setDate(d.getDate() - 1); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); })); }); await p.reload(); await p.waitForTimeout(900);
  await p.click('[data-tab=tabWorkouts]'); await p.click('#myWeek summary'); await look('home'); await tabs('home', 13); await p.click('[data-tab=tabCoach]'); await look('coach section'); await tabs('coach section', 11); await p.click('[data-tab=tabMe]'); await look('me section'); await tabs('me section', 8); await p.click('[data-tab=tabToday]'); await tabs('today section', 15); await p.click('#monthMore'); await look('full month'); await tabs('full month', 20); await p.click('#monthLess'); await p.click('[data-tab=tabCoach]'); await p.click('#callNow'); await look('call'); await p.click('#answer'); await look('on the line'); await p.evaluate(() => document.getElementById('no').click()); await p.reload(); await p.waitForTimeout(900);
  await p.click('[data-tab=tabCoach]'); await p.click('#badDay'); await look('bad day'); await p.click('#ventBye'); await p.click('[data-tab=tabWorkouts]'); await p.click('#goWalk'); await look('walk'); await p.click('#walkQuit');
  for (const id of ['help', 'done']) { await p.evaluate(id => { for (const s of document.querySelectorAll('section')) s.hidden = s.id !== id; }, id); await look(id); }
  await p.goto(url + '/physio.html'); await p.waitForSelector('#welcome:not([hidden])'); await look('physio'); await p.click('#create'); await look('physio people'); await p.click('#add'); await p.fill('#name', 'Asha'); await p.fill('#planTitle', 'Knee'); await p.locator('#library button').first().click(); await look('physio plan'); await p.click('#save'); await p.waitForSelector('#person:not([hidden])'); await look('physio person');
  const key = await p.evaluate(async () => (await (await fetch('/api/physio', { headers: { 'x-key': location.hash.slice(1) } })).json()).people[0].key); await p.goto(`${url}/plan.html#${key}`); await t.until(p, 'hello', 'Asha'); await look('plan'); await p.click('#start'); await t.until(p, 'target', 'of|Hold'); await look('plan workout'); await p.click('#hurt'); await look('plan end');
  assert.ok(!problems.length, `${problems.length} problems\n  ${[...new Set(problems)].join('\n  ')}`); console.log(`PASS: ${words} pieces of text have enough contrast, and every control has a name and a visible focus.`);
} catch (e) { console.error(`FAIL at "${step}":`, e.message, problems.length ? '\n  ' + [...new Set(problems)].join('\n  ') : ''); process.exitCode = 1; } finally { await t.close(); }
