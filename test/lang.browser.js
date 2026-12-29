// Every language Josh speaks, in Chrome, with a stand-in for Sarvam: this checks what is sent, not how good the translations are.
import assert from 'node:assert/strict';
import { launch } from './harness.js';
import { HELD, LANGS } from '../public/langs.js';
import { existsSync } from 'node:fs';
// The screen's words in that language, once it has a file of its own.
const book = async l => !HELD.includes(l) && existsSync(new URL(`../public/words/${l}.js`, import.meta.url)) ? (await import(`../public/words/${l}.js`)).default : {}, TA = await book('ta'), OD = await book('od'), LISTEN = 'Listening. Just talk to Josh.';
const t = await launch(4860), at = 'http://localhost:4860'; let step = '';
try {
  const c = await t.browser.newContext({ viewport: { width: 360, height: 740 }, permissions: ['microphone'] }); await c.route(/fonts\.g/, r => r.abort());
  const page = await c.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message)); const sees = (id, re) => t.until(page, id, re);
  step = 'pick Tamil'; await page.goto(at + '/?demo'); assert.equal(await page.locator('#lang option').count(), 11); await page.selectOption('#lang', 'ta'); await page.reload(); assert.equal(await page.locator('#lang').inputValue(), 'ta');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360); await page.screenshot({ path: t.shots + '/lang-home.png' });
  step = 'talk'; await page.click('[data-tab=tabCoach]'); await page.click('#badDay'); await sees('ventCaption', '^\\[ta-IN\\] Bad day'); await sees('ventEars', TA[LISTEN] ?? LISTEN); await t.wait(500);
  assert.equal(t.query.get('mode'), 'translate'); assert.equal(t.query.get('language_code'), 'auto'); assert.deepEqual([t.last.language_code, t.last.speaker], ['ta-IN', 'shubh_enhi_ads']);
  await t.wait(1500); t.say('my boss shouted at me'); await t.wait(2200); assert.match(t.prompts.at(-1), /simple spoken Tamil/);
  step = 'helpline'; await t.wait(1200); t.say('I want to die'); await page.waitForSelector('#help:not([hidden])'); await sees('helpCaption', 'number is on your screen'); assert.ok(!t.translated.some(x => /one four four/.test(x.input))); await page.click('#helpHome');
  step = 'workout'; await page.click('[data-tab=tabToday]'); await page.click('#goFull'); await sees('caption', '^\\[ta-IN\\]'); await sees('move', `^(?!${TA['Get ready'] ?? 'Get ready'}|Get ready)`); await page.click('#pause'); await sees('caption', 'Paused'); await page.click('#quit');
  step = 'paid once'; const keys = t.translated.map(x => x.target_language_code + x.input); assert.equal(new Set(keys).size, keys.length); assert.ok(t.translated.every(x => x.model === 'sarvam-translate:v1' && x.source_language_code === 'en-IN'));
  step = 'all eleven'; for (const l of Object.keys(LANGS)) { const r = await fetch(`${at}/api/line?line=paused&lang=${l}`), s = await r.text(); assert.equal(r.status, 200); assert.equal(s.startsWith(`[${l}-IN]`), !['hi', 'en', 'mr'].includes(l), l); }
  assert.match(await (await fetch(`${at}/api/line?line=paused&lang=__proto__`)).text(), /रोक दिया/); assert.equal((await fetch(`${at}/api/line?line=constructor&lang=ta`)).status, 404);
  step = 'Odia'; await page.selectOption('#lang', 'od'); await page.click('[data-tab=tabCoach]'); await page.click('#talk'); await sees('callEars', OD[LISTEN] ?? LISTEN); await t.wait(500); assert.equal(t.query.get('language_code'), 'auto'); assert.equal(t.last.language_code, 'od-IN');
  step = 'screens in Marathi and Hindi'; const n = await t.browser.newContext({ first: true, locale: 'mr-IN', viewport: { width: 390, height: 844 }, permissions: ['microphone'] }); await n.route(/fonts\.g/, r => r.abort()); const m = await n.newPage(); m.on('pageerror', e => errors.push(e.message));
  await m.goto(at + '/?demo'); await t.until(m, 'hiGo', '^सुरू करा$'); assert.equal(await m.evaluate(() => document.documentElement.lang), 'mr'); // a phone set to Marathi starts in Marathi
  assert.equal(await m.locator('#hiLang option').count(), 11); await m.selectOption('#hiLang', 'ta'); await t.until(m, 'hiGo', `^${TA['Get started'] ?? 'Get started'}$`); assert.equal(await m.inputValue('#hiLang'), 'ta'); await m.selectOption('#hiLang', 'hi'); await t.until(m, 'hiGo', '^शुरू करें$');
  await m.click('#hiGo'); await m.fill('#meetName', 'आशा'); await m.selectOption('#meetLang', 'mr'); await t.until(m, 'loginTitle', 'तुमचे अकाउंट'); assert.equal(await m.inputValue('#meetName'), 'आशा');
  await m.fill('#email', 'nobody'); await m.click('#loginGo'); await t.until(m, 'loginError', 'ईमेल पत्ता तपासा'); await m.fill('#email', 'asha@example.com'); await m.fill('#password', 'long enough'); await m.click('#loginGo'); await m.waitForSelector('#about:not([hidden])'); await m.click('#aboutSkip'); await t.until(m, 'ready', 'आशा');
  await m.reload(); await t.until(m, 'todayText', 'साहित्य नको'); const left = await m.evaluate(() => [...document.querySelectorAll('#home :is(button,h2,p,b,dt,label,summary)')].map(e => e.textContent.trim()).filter(s => s && !/[\u0900-\u097f]/.test(s) && !/^(FitBud|[\d/:]*)$/.test(s))); assert.deepEqual(left, []);
  await m.evaluate(() => { localStorage['josh.cam'] = '"off"'; }); await m.click('[data-tab=tabToday]'); await m.click('#goFull'); await t.until(m, 'caption', '[\u0900-\u097f]'); await t.until(m, 'ears', 'माइक सुरू'); await t.wait(500); assert.equal(t.query.get('language_code'), 'auto'); assert.equal(t.last.language_code, 'mr-IN'); await t.wait(4500);
  t.say('I need a break'); await t.until(m, 'caption', 'काही हरकत नाही, आशा'); await t.until(m, 'quickPause', 'मी तयार आहे'); await m.click('#quickPause'); await t.until(m, 'pause', '^थांबा$'); await m.click('#quit'); assert.ok(!t.translated.some(x => x.target_language_code === 'mr-IN')); await n.close();
  step = 'no translation'; const off = await launch(4880, { voice: false }), p = await off.browser.newPage(); await p.addInitScript(() => { localStorage['josh.lang'] = '"ta"'; }); await p.goto('http://localhost:4880/?demo'); await p.click('[data-tab=tabWorkouts]'); await p.click('#goWalk'); await off.until(p, 'walkCaption', "^Let's walk"); await off.browser.close(); await off.close().catch(() => {});
  assert.deepEqual(errors, []); console.log(`PASS: ${t.translated.length} lines translated, each once. Screens: ${t.shots}`);
} catch (e) { console.error(`FAIL at "${step}":`, e.message); process.exitCode = 1; }
finally { await t.close(); }
