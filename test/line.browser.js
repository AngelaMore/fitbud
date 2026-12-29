// A long conversation in Chrome while the line to the server is replaced and cut, as it is on Vercel. No credits are used.
import assert from 'node:assert/strict';
import { launch } from './harness.js';
const port = 4890, t = await launch(port), { wait } = t; let step = '';
try {
  const errors = [], c = await t.browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone'] }); await c.route(/fonts\.g/, r => r.abort());
  await c.addInitScript(() => {
    localStorage['josh.lang'] = '"en"'; window.lines = []; window.mics = 0;
    const WS = WebSocket; window.WebSocket = class extends WS { constructor(...a) { super(...a); window.lines.push(this); } };
    const ask = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); navigator.mediaDevices.getUserMedia = o => { window.mics++; return ask(o); };
  });
  const page = await c.newPage(); page.on('pageerror', e => errors.push(e.message)); await page.goto(`http://localhost:${port}/?demo`);
  const open = () => page.evaluate(() => window.lines.filter(l => l.readyState === 1).length), made = () => page.evaluate(() => window.lines.length);
  await page.evaluate(async () => { const { Voice } = await import('/voice.js'); Object.assign(Voice.times, { roll: 6000, tail: 800 }); });
  step = 'talk'; await page.click('[data-tab=tabCoach]'); await page.click('#badDay'); await t.until(page, 'ventEars', 'Listening'); await wait(1500);
  t.answer = 'That sounds rough.'; t.say('my boss shouted at me'); await t.until(page, 'ventCaption', 'rough');
  step = 'a new line takes over'; const first = t.ear; await page.waitForFunction(() => window.lines.length === 2, null, { timeout: 9000 }); await wait(1500);
  assert.equal(await open(), 1); assert.notEqual(t.ear, first); assert.equal(await page.evaluate(() => window.mics), 1);
  let heard = 0; t.onAudio = d => { if (d.some(b => b)) heard++; }; await wait(1000); assert.ok(heard > 5, `${heard} pieces of sound after the change`);
  step = 'he still remembers'; const seen = t.histories.length; t.answer = 'And then the bus.'; t.say('then I missed my bus'); await t.until(page, 'ventCaption', 'bus|walk');
  assert.deepEqual(t.histories[seen].map(m => m.content), ['my boss shouted at me', 'That sounds rough.', 'then I missed my bus']);
  step = 'the line is cut'; const before = await made(); await page.evaluate(() => window.lines.at(-1).close()); await page.waitForFunction(n => window.lines.length > n && window.lines.at(-1).readyState === 1, before, { timeout: 5000 });
  await wait(500); assert.equal(await open(), 1); assert.equal(await page.evaluate(() => window.mics), 1); assert.match(await page.locator('#ventEars').innerText(), /Listening/);
  step = 'leaving'; await page.click('#ventBye'); await wait(500); assert.equal(await open(), 0); const n = await made(); await wait(7000); assert.equal(await made(), n);
  assert.deepEqual(errors, []); console.log('PASS (replaced and cut lines)');
} catch (e) { console.error(`FAIL at "${step}":`, e.message); process.exitCode = 1; }
finally { await t.close(); }
