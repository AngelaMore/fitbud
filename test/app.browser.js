// Runs the real app in Chrome against a local stand-in for Sarvam. This proves the plumbing, not how well Sarvam hears.
import assert from 'node:assert/strict';
import { launch } from './harness.js';

const t = await launch(4800), { shots, spoken, wait, browser, say: said } = t;
let bytes = 0, firstAt = 0, lastAt = 0, sizes = new Set(), samples = [];
t.onAudio = d => { firstAt ||= performance.now(); lastAt = performance.now(); bytes += d.length; sizes.add(d.length); samples.push(new Int16Array(d.buffer.slice(d.byteOffset, d.byteOffset + d.length))); };
let step = '';
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone'] });
  await ctx.route(/fonts\.g/, r => r.abort());
  await ctx.addInitScript(() => localStorage.setItem('josh.week', JSON.stringify(Array(7).fill('abs')))); // the same day, whenever this runs
  const page = await ctx.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
  const text = id => page.locator('#' + id).innerText();
  const until = (id, re) => t.until(page, id, re);
  step = 'home'; await page.goto('http://localhost:4800/?demo'); await wait(300); await page.screenshot({ path: shots + '/1-home.png', fullPage: true });
  assert.equal(await text('streak'), '0');
  step = 'ring'; await page.click('[data-tab=tabCoach]'); await page.click('#callNow'); await wait(300); await page.screenshot({ path: shots + '/2-ring.png' });
  step = 'answer'; await page.click('#answer'); await until('callEars', 'Listening'); await wait(1500);
  await page.screenshot({ path: shots + '/3-call.png' });
  step = 'say yes'; said('हाँ चलो'); await page.waitForSelector('#work:not([hidden])', { timeout: 4000 });
  step = 'first move'; await until('move', 'March'); 
  step = 'next'; await wait(1600); said('next'); await until('move', '^Dead bug');
  step = 'what is next'; await wait(1500); said("what's next"); await until('caption', 'Next is Crunches'); assert.match(await text('move'), /^Dead bug/);
  step = 'easier'; await wait(1500); said('मैं थक गया'); await until('caption', 'Move only your legs');
  step = 'pause'; await wait(1500); said('रुको'); await until('pause', 'Resume');
  const c = await text('count'); await wait(1600); assert.equal(await text('count'), c, 'clock moved while paused');
  step = 'chatter'; said('one two three'); await wait(300); assert.match(await text('pause'), /Resume/i);
  step = 'resume'; await wait(800); said('शुरू करो'); await until('pause', '^Pause');
  step = 'ask'; await wait(1500); said('Josh how many are left'); await until('caption', 'Four moves left');
  await page.screenshot({ path: shots + '/4-work.png' });
  step = 'finish'; for (let i = 0; i < 6 && await page.isVisible('#work'); i++) { await page.click('#next', { timeout: 1000 }).catch(() => {}); await wait(250); }
  await page.waitForSelector('#done:not([hidden])', { timeout: 15000 }); await wait(300); await page.screenshot({ path: shots + '/5-done.png' });
  assert.equal(await text('doneStreak'), '1');
  step = 'reload'; await page.reload(); assert.equal(await text('streak'), '1');
  step = 'small phone'; await page.setViewportSize({ width: 360, height: 640 }); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
  step = 'audio'; assert.deepEqual([...sizes], [3200]); const rate = bytes / 2 / ((lastAt - firstAt) / 1000);
  const mid = samples.slice(5, 15).flatMap(a => [...a]); let cross = 0; for (let i = 1; i < mid.length; i++) if ((mid[i - 1] < 0) !== (mid[i] < 0)) cross++;
  const hz = cross / 2 / (mid.length / 16000);
  assert.equal(t.header, 'test-only'); assert.equal(t.query.get('sample_rate'), '16000'); assert.equal(t.query.get('language_code'), 'en-IN');
  assert.ok(Math.abs(hz - 440) < 15, `a 440 Hz tone arrived as ${hz} Hz`);
  assert.deepEqual(errors, []);
  assert.equal(new Set(spoken).size, spoken.length, 'a line was paid for twice');
  console.log(`PASS: tone arrived at ${hz.toFixed(0)} Hz, ${Math.round(rate)} samples/s over the whole run, ${spoken.length} clips made. Screens: ${shots}`);
} catch (e) { console.error(`FAIL at "${step}":`, e.message); process.exitCode = 1; }
finally { await t.close(); }
