// Every language Josh speaks, in Chrome, with a stand-in for Sarvam: this checks what is sent, not how good the translations are.
import assert from 'node:assert/strict';
import { launch } from './harness.js';
import { LANGS } from '../public/langs.js';
const t = await launch(4860), at = 'http://localhost:4860'; let step = '';
try {
  const c = await t.browser.newContext({ viewport: { width: 360, height: 740 }, permissions: ['microphone'] }); await c.route(/fonts\.g/, r => r.abort());
  const page = await c.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message)); const sees = (id, re) => t.until(page, id, re);
  step = 'pick Tamil'; await page.goto(at + '/?demo'); assert.equal(await page.locator('#lang option').count(), 11); await page.selectOption('#lang', 'ta'); await page.reload(); assert.equal(await page.locator('#lang').inputValue(), 'ta');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360); await page.screenshot({ path: t.shots + '/lang-home.png' });
  step = 'talk'; await page.click('#badDay'); await sees('ventCaption', '^\\[ta-IN\\] Bad day'); await sees('ventEars', 'Listening'); await t.wait(500);
  assert.equal(t.query.get('mode'), 'translate'); assert.equal(t.query.get('language_code'), 'ta-IN'); assert.deepEqual([t.last.language_code, t.last.speaker], ['ta-IN', 'shubh_enhi_ads']);
  await t.wait(1500); t.say('my boss shouted at me'); await t.wait(2200); assert.match(t.prompts.at(-1), /simple spoken Tamil/);
  step = 'helpline'; await t.wait(1200); t.say('I want to die'); await page.waitForSelector('#help:not([hidden])'); await sees('helpCaption', 'number is on your screen'); assert.ok(!t.translated.some(x => /one four four/.test(x.input))); await page.click('#helpHome');
  step = 'workout'; await page.click('#goFull'); await sees('caption', '^\\[ta-IN\\]'); await sees('move', '^(?!Get ready)'); await page.click('#pause'); await sees('caption', 'Paused'); await page.click('#quit');
  step = 'paid once'; const keys = t.translated.map(x => x.target_language_code + x.input); assert.equal(new Set(keys).size, keys.length); assert.ok(t.translated.every(x => x.model === 'sarvam-translate:v1' && x.source_language_code === 'en-IN'));
  step = 'all eleven'; for (const l of Object.keys(LANGS)) { const r = await fetch(`${at}/api/line?line=paused&lang=${l}`), s = await r.text(); assert.equal(r.status, 200); assert.equal(s.startsWith(`[${l}-IN]`), !['hi', 'en'].includes(l), l); }
  assert.match(await (await fetch(`${at}/api/line?line=paused&lang=__proto__`)).text(), /रोक दिया/); assert.equal((await fetch(`${at}/api/line?line=constructor&lang=ta`)).status, 404);
  step = 'Odia'; await page.selectOption('#lang', 'od'); await page.click('#talk'); await sees('callEars', 'Listening'); await t.wait(500); assert.equal(t.query.get('language_code'), 'or-IN'); assert.equal(t.last.language_code, 'od-IN');
  step = 'no translation'; const off = await launch(4880, { voice: false }), p = await off.browser.newPage(); await p.addInitScript(() => { localStorage['josh.lang'] = '"ta"'; }); await p.goto('http://localhost:4880/?demo'); await p.click('#goWalk'); await off.until(p, 'walkCaption', "^Let's walk"); await off.browser.close(); await off.close().catch(() => {});
  assert.deepEqual(errors, []); console.log(`PASS: ${t.translated.length} lines translated, each once. Screens: ${t.shots}`);
} catch (e) { console.error(`FAIL at "${step}":`, e.message); process.exitCode = 1; }
finally { await t.close(); }
