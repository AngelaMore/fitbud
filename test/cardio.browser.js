// Chatting with Josh during a cardio workout, in Chrome. Sarvam is a stand-in, so this uses no credits.
import assert from 'node:assert/strict';
import { launch } from './harness.js';
const t = await launch(4870), { shots, wait } = t; let step = '';
try {
  const errors = [], c = await t.browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone'] }); await c.route(/fonts\.g/, r => r.abort());
  await c.addInitScript(() => { window.lines = []; const WS = WebSocket; window.WebSocket = class extends WS { constructor(...a) { super(...a); window.lines.push(this); } }; localStorage['josh.lang'] = '"en"'; localStorage['josh.week'] = JSON.stringify(Array(7).fill('cardio')); });
  const page = await c.newPage(); page.on('pageerror', e => errors.push(e.message)); await page.goto('http://localhost:4870/');
  const sees = (id, re) => t.until(page, id, re), quietly = () => wait(1700), text = id => page.locator('#' + id).innerText();
  step = 'cardio day'; await sees('todayTitle', 'cardio day'); await page.click('[data-tab=tabToday]'); await page.click('#goShort'); await sees('ears', 'Chat with Josh'); await sees('move', 'March'); await quietly();
  step = 'plain talk gets an answer'; t.answer = 'Boring meetings, but look at you now.'; t.say('my office was so boring today'); await sees('caption', 'Boring meetings'); assert.equal(t.asked.at(-1), 'my office was so boring today');
  await sees('ears', 'Chat with Josh'); assert.match(t.prompts.at(-1), /while they exercise.*Right now: March on the spot/s); assert.ok(!(await page.locator('#work').innerText()).includes('office was'));
  step = 'he remembers when the line is replaced'; const old = t.ear; await page.evaluate(async () => { const { Voice } = await import('/voice.js'); Object.assign(Voice.times, { tail: 500 }); window.lines.at(-1).close(); }); for (let i = 0; i < 50 && t.ear === old; i++) await wait(100); assert.notEqual(t.ear, old); await quietly();
  t.answer = 'Your boring office.'; t.say('do you remember what I said'); await sees('caption', 'Your boring office'); assert.deepEqual(t.histories.at(-1).map(m => m.content), ['my office was so boring today', 'Boring meetings, but look at you now.', 'do you remember what I said']); assert.match(t.prompts.at(-1), /Right now: March on the spot/);
  step = 'noise does not'; await quietly(); const n = t.asked.length; t.say('one two three four'); t.say('hmm'); await wait(1300); assert.equal(t.asked.length, n);
  step = 'orders still work'; await page.waitForTimeout(200); t.say('next'); await sees('move', '^Jumping jacks'); await sees('caption', 'Jump your feet apart');
  step = 'his own voice does not'; t.say('jump your feet part and swing your arms'); await wait(1300); assert.equal(t.asked.length, n);
  step = 'question by name'; await quietly(); t.answer = 'Four more after this.'; t.say('Josh how many are left'); await sees('caption', 'Four more'); assert.equal(t.asked.at(-1), 'how many are left'); await page.screenshot({ path: shots + '/cardio-1.png' });
  step = 'he asks on a rest, and a short answer counts'; await page.waitForFunction(() => document.querySelector('#work').dataset.look === 'rest', null, { timeout: 30000 }); await sees('caption', 'how was your day'); await quietly(); t.answer = 'Love it. Keep that up.'; t.say('good'); await sees('caption', 'Love it'); assert.equal(t.asked.at(-1), 'good');
  step = 'the next cue still comes'; await sees('caption', 'Feet apart'); assert.match(await text('move'), /^Squats/); await page.screenshot({ path: shots + '/cardio-2.png' });
  step = 'pause'; await quietly(); t.say('stop'); await sees('move', '^Paused'); await quietly(); t.say('start'); await sees('pause', '^Pause');
  step = 'helpline'; await quietly(); const before = t.asked.length; t.say('I want to die'); await page.waitForSelector('#help:not([hidden])'); assert.equal(t.asked.length, before);
  assert.deepEqual(errors, []); console.log(`PASS (cardio chat). Screens: ${shots}`);
} catch (e) { console.error(`FAIL at "${step}":`, e.message); process.exitCode = 1; }
finally { await t.close(); }
