// Every screen at every size, from a small phone to a big monitor: nothing scrolls sideways or gets cut off, the main buttons are
// in reach, and the app fills the window. No Sarvam key is needed. SHOTS=folder keeps a picture of each.
import assert from 'node:assert/strict';
import { launch } from './harness.js';
import { WORDS } from '../public/words.js';
import { FONTS } from '../public/langs.js';
import { LIBRARY } from '../public/library.js';

// SPEAK=hi, or any other language, checks the app in that language. The physio's pages are left out there.
const SPEAK = process.env.SPEAK || 'en', book = FONTS[SPEAK] && (await import(`../public/words/${SPEAK}.js`)).default, say = en => SPEAK === 'en' ? en : book ? book[en] : WORDS[en][SPEAK === 'hi' ? 0 : 1], moves = ['march', 'armcircles'].map(m => LIBRARY[m].name[SPEAK] ?? say(LIBRARY[m].name.en)).join('|');

const SIZES = [[320, 568], [360, 640], [390, 844], [568, 320], [667, 375], [844, 390], [768, 1024], [820, 700], [1024, 768], [1024, 1366], [1280, 720], [1366, 650], [1440, 900], [1920, 1080], [2560, 1440]].filter((_, i) => !process.env.PART || i % 3 === Number(process.env.PART)); // PART=0, 1 or 2 runs a third of them, so three can run side by side
const port = 4900 + 20 * (Number(process.env.PART) || 0), url = `http://localhost:${port}`, t = await launch(port, { voice: false }), problems = [], errors = []; let step = '', checks = 0;
const open = async (o = {}) => {
  const c = await t.browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', permissions: ['camera'], ...o }); if (!process.env.FONTS) await c.route(/fonts\.g/, r => r.abort());
  await c.addInitScript(speak => { localStorage['josh.lang'] ??= JSON.stringify(speak); localStorage['josh.week'] = JSON.stringify(Array(7).fill('abs')); }, SPEAK);
  const p = await c.newPage(); p.on('pageerror', e => errors.push(e.message)); return p;
};

// reach: the button that must be on screen without scrolling.
async function fits(page, name, reach) {
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height }); await page.evaluate(() => { scrollTo(0, 0); return new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); });
    const found = await page.evaluate(reach => {
      const out = [], W = innerWidth, H = innerHeight, seen = e => e.checkVisibility() && e.getClientRects().length;
      if (document.documentElement.scrollWidth > W) out.push(`scrolls sideways (${document.documentElement.scrollWidth})`);
      const main = document.querySelector('main').getBoundingClientRect(); if (main.width < W - 1) out.push(`fills only ${Math.round(main.width)}px of the width`);
      for (const e of document.querySelectorAll('main :is(button,a.button,select,input,summary,h1,h2,p,b)')) {
        if (!seen(e)) continue; const r = e.getBoundingClientRect(), who = e.id || e.textContent.trim().slice(0, 25);
        if (!e.closest('.quick') && r.width && (r.left < -7 || r.right > W + 1)) out.push(`"${who}" is cut off`);
        if (e.scrollWidth > e.clientWidth + 2 && e.clientWidth && !/INPUT|SELECT/.test(e.tagName)) out.push(`text spills out of "${who}"`);
        if (e.matches('button,a.button,select,summary') && r.height < 43.5) out.push(`"${who}" is only ${Math.round(r.height)}px tall`);
      }
      // Josh's half of the screen tucks under the panel beside it, so words there must stop before the edge.
      for (const e of document.querySelectorAll(':is(.stage,.move,.hero) :is(h1,h2,p,button)')) {
        if (!seen(e) || !e.textContent.trim()) continue; const side = e.closest('section').querySelector('.panel, .sheet:not([hidden])')?.getBoundingClientRect(); if (!side || side.left < 1) continue;
        const words = document.createRange(); words.selectNodeContents(e); const r = words.getBoundingClientRect();
        if (r.right > side.left + 1 && r.bottom > side.top + 1 && r.left < side.right) out.push(`"${e.id || e.textContent.trim().slice(0, 25)}" runs under the panel`);
      }
      const b = reach && document.getElementById(reach)?.getBoundingClientRect(); if (b && b.bottom > H + 1) out.push(`"${reach}" is ${Math.round(b.bottom - H)}px below the screen`);
      return out;
    }, reach);
    checks++; problems.push(...found.map(f => `${name} at ${width}x${height}: ${f}`));
    if (process.env.SHOTS) await page.screenshot({ path: `${t.shots}/${name}-${width}x${height}.png` });
  }
  await page.setViewportSize({ width: 390, height: 844 });
}

try {
  const page = await open(), sees = (id, re) => t.until(page, id, re);
  step = 'first time'; const fresh = await open({ first: true }); await fresh.goto(url); await fresh.waitForSelector('#hi:not([hidden])'); await fits(fresh, 'hi', 'hiLogin');
  await fresh.click('#hiGo'); await fits(fresh, 'login', 'loginGo'); await fresh.click('#loginGo'); await fits(fresh, 'login-wrong'); await fresh.click('#loginBack'); await fresh.click('#hiGuest'); await fits(fresh, 'about', 'aboutGo');
  await fresh.selectOption('#unit', 'ft'); await fresh.fill('#height', '5'); await fresh.fill('#inches', '11'); await fresh.fill('#weight', '150'); await fits(fresh, 'about-feet', 'aboutGo');
  await fresh.selectOption('#unit', 'cm'); await fresh.fill('#weight', '43'); await t.until(fresh, 'bandTitle', say('In the underweight range')); await fits(fresh, 'bmi', 'aboutGo'); await fresh.click('#aboutGo'); await fresh.click('[data-tab=tabCoach]'); await fresh.fill('#myName', 'Venkatanarasimharajuvari'); await fresh.locator('#myName').blur(); await fits(fresh, 'home-first'); await fresh.click('[data-tab=tabWorkouts]'); await fresh.click('#goMoves'); await fits(fresh, 'goal', 'goalGo'); await fresh.click('#goalGo'); await fits(fresh, 'moves', 'movesGo'); await fresh.click('#movesHome'); await fits(fresh, 'home-name'); await fresh.click('[data-tab=tabToday]'); await fresh.click('#goFull'); await fits(fresh, 'cam', 'camGo'); await fresh.click('#camGo'); await fresh.waitForSelector('#camView:not([hidden])'); await fits(fresh, 'cam-on', 'camGo');
  await fresh.click('#camGo'); await t.until(fresh, 'move', moves); await fits(fresh, 'work-camera', 'pause'); await fresh.context().close();
  step = 'home'; await page.goto(url); await fits(page, 'home'); await page.click('#monthMore'); await fits(page, 'home-month'); await page.click('#monthLess'); for (const id of ['tabWorkouts', 'tabCoach', 'tabMe']) { await page.click(`[data-tab=${id}]`); await fits(page, 'home-' + id, 'tabs'); }
  await page.click('[data-tab=tabWorkouts]'); await page.click('#myWeek summary'); await fits(page, 'home-week'); await page.click('[data-tab=tabWorkouts]'); await page.click('#myWeek summary');
  step = 'call'; await page.click('[data-tab=tabCoach]'); await page.click('#callNow'); await fits(page, 'ring', 'answer');
  await page.click('#answer'); await t.wait(300); await fits(page, 'call', 'yes');
  // Without a voice this one passes too quickly to measure, so it is held still.
  await page.evaluate(() => { const r = document.getElementById('ring'); r.dataset.look = 'short'; document.getElementById('talking').hidden = true; document.getElementById('offer').hidden = false; }); await fits(page, 'offer', 'startShort');
  await page.click('#notToday');
  step = 'workout'; await page.click('[data-tab=tabToday]'); await page.click('#goFull'); await sees('move', moves); await fits(page, 'work', 'pause');
  await page.click('#pause'); await fits(page, 'work-paused', 'pause'); await page.click('#quit');
  step = 'bad day'; await page.click('[data-tab=tabCoach]'); await page.click('#badDay'); await t.wait(300); await fits(page, 'vent', 'ventWalk'); await page.click('#ventBye');
  step = 'walk'; await page.click('[data-tab=tabWorkouts]'); await page.click('#goWalk'); await t.wait(300); await fits(page, 'walk', 'walkPause'); await page.click('#walkQuit');
  step = 'helpline'; await page.evaluate(() => { for (const s of document.querySelectorAll('section')) s.hidden = s.id !== 'help'; }); await fits(page, 'help');
  step = 'done'; await page.evaluate(() => { const d = new Date(), days = []; for (let i = 1; i < 12; i++) { d.setDate(d.getDate() - 1); days.push([d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')); } localStorage['josh.days'] = JSON.stringify(days); });
  await page.goto(url + '/?demo'); assert.equal(await page.locator('#streak').innerText(), '11'); await page.click('[data-tab=tabToday]'); await page.click('#goFull');
  for (let i = 0; i < 60 && await page.isVisible('#work'); i++) { await page.click('#next', { timeout: 1000 }).catch(() => {}); await t.wait(200); }
  await page.waitForSelector('#done:not([hidden])', { timeout: 15000 }); await fits(page, 'done', 'home2');
  await page.click('#home2'); await fits(page, 'home-streak');

  if (SPEAK === 'en') {
  step = 'physio'; const desk = await open(); await desk.goto(url + '/physio.html'); await desk.waitForSelector('#welcome:not([hidden])'); await fits(desk, 'physio-welcome');
  await desk.click('#create'); await desk.click('#add'); await desk.fill('#name', 'Asha'); await desk.fill('#planTitle', 'Knee week 1'); await desk.fill('#planNote', 'Go slowly on the stairs this week.');
  for (const i of [0, 1, 2]) await desk.locator('#library button').nth(i).click();
  await fits(desk, 'physio-edit'); await desk.click('#save'); await desk.waitForSelector('#person:not([hidden])'); await fits(desk, 'physio-person');
  const key = await desk.evaluate(async () => (await (await fetch('/api/physio', { headers: { 'x-key': location.hash.slice(1) } })).json()).people[0].key);
  await desk.click('#toPeople'); await fits(desk, 'physio-people');
  step = 'plan'; await page.goto(`${url}/plan.html#${key}`); await sees('hello', 'Asha'); await fits(page, 'plan');
  await page.click('#start'); await sees('target', 'of|Hold'); await fits(page, 'plan-work', 'pause'); 
  await page.click('#hurt'); await page.waitForSelector('#end:not([hidden])'); await fits(page, 'plan-end', 'back');
  const other = await open(); await other.goto(url + '/plan.html'); await t.until(other, 'hello', 'private link'); await fits(other, 'plan-none');
  }

  assert.deepEqual(errors, []); assert.ok(!problems.length, `${problems.length} problems\n  ${problems.join('\n  ')}`);
  console.log(`PASS: ${checks} screens fit, at ${SIZES.length} sizes.`);
} catch (e) { console.error(`FAIL at "${step}":`, e.message); process.exitCode = 1; }
finally { await t.close(); }
