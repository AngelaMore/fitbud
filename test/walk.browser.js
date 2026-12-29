// A bad day in Chrome: talk to Josh, walk with simulated steps, and the helpline. Sarvam is a stand-in, so this uses no credits.
import assert from 'node:assert/strict';
import { launch } from './harness.js';
const voice = process.env.VOICE !== 'off', port = voice ? 4840 : 4850, t = await launch(port, { voice }), { shots, wait } = t; let step = '';
try {
  const errors = [], open = async (lang, motion = true) => { const c = await t.browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone', ...(motion ? ['accelerometer', 'gyroscope'] : [])] }); await c.route(/fonts\.g/, r => r.abort()); await c.addInitScript(l => { localStorage['josh.lang'] = JSON.stringify(l); }, lang); const p = await c.newPage(); p.on('pageerror', e => errors.push(e.message)); await p.goto(`http://localhost:${port}/?demo`); return p; };
  const page = await open('en'), sees = (id, re) => t.until(page, id, re), shot = n => page.screenshot({ path: `${shots}/walk-${voice ? 'voice' : 'buttons'}-${n}.png` }), quietly = () => wait(1500);
  await page.screenshot({ path: `${shots}/walk-0-home.png`, fullPage: true });
  step = 'bad day'; await page.click('[data-tab=tabCoach]'); await page.click('#badDay'); await sees('ventCaption', voice ? 'listening' : 'still walk with you'); if (voice) await sees('ventEars', 'Listening'); await quietly(); await shot(1);
  if (voice) {
    step = 'listen'; t.answer = 'Being shouted at in public is rough.'; t.say('my boss shouted at me'); await wait(400); t.say('in front of everyone'); await sees('ventCaption', 'rough');
    assert.equal(t.asked.at(-1), 'my boss shouted at me in front of everyone'); assert.ok(!(await page.locator('#vent').innerText()).includes('boss'));
    step = 'offer'; await quietly(); t.answer = 'And then the bus. What a day.'; t.say('then I missed my bus'); await sees('ventCaption', 'fifteen minutes'); await quietly(); await shot(2); t.say('okay');
  } else await page.click('#ventWalk');
  step = 'walk'; await page.waitForSelector('#walk:not([hidden])'); await sees('walkState', 'Start walking'); await shot(3); assert.equal(await page.locator('#walkLeft').innerText(), '1:00');
  // 120 steps a minute, 50 readings a second.
  const start = () => page.evaluate(() => { const at = performance.now(); window.legs = setInterval(() => dispatchEvent(new DeviceMotionEvent('devicemotion', { accelerationIncludingGravity: { x: 0, y: 9.8 + 3 * Math.sin((performance.now() - at) / 1000 * 4 * Math.PI), z: 0 } })), 20); });
  await start(); await sees('walkState', '^Walking'); await wait(4000); await shot(4); const n = Number((await page.locator('#walkSteps').innerText()).match(/\d+/)[0]); assert.ok(n >= 6 && n <= 14, `${n} steps`);
  if (voice) { step = 'chat'; t.answer = 'Jaipur is called the Pink City.'; t.say('tell me about the city of Jaipur'); await sees('walkCaption', 'Pink City'); assert.match(t.prompts.at(-1), /while they walk/); assert.equal((t.asked.at(-1)), 'tell me about the city of Jaipur'); await quietly(); }
  step = 'pause'; if (voice) t.say('stop'); else await page.click('#walkPause'); await sees('walkPause', 'Start again'); const c = await page.locator('#walkLeft').innerText(); await wait(1500); assert.equal(await page.locator('#walkLeft').innerText(), c); await page.click('#walkPause');
  step = 'standing still'; await page.evaluate(() => clearInterval(window.legs)); await page.waitForFunction(() => /Waiting for your steps/.test(document.getElementById('walkState').textContent), null, { timeout: 25000 }); await sees('walkCaption', 'Still with me'); await shot(5);
  step = 'steps not noticed'; await page.click('#amWalking'); await sees('walkState', '^Walking'); await sees('walkSteps', 'Not counting');
  step = 'quiet'; await page.click('#walkQuiet'); await sees('walkEars', 'microphone is off');
  step = 'finish'; await page.waitForSelector('#done:not([hidden])', { timeout: 60000 }); await sees('doneCaption', 'walk done'); assert.equal(await page.locator('#doneStreak').innerText(), '1'); await shot(6);
  step = 'second walk, same day'; await page.reload(); assert.equal(await page.locator('#streak').innerText(), '1'); assert.equal(await page.evaluate(() => JSON.parse(localStorage['josh.days']).length), 1);
  step = 'no motion sensor'; await page.click('[data-tab=tabWorkouts]'); await page.click('#goWalk'); await sees('walkSteps', 'Not counting'); await sees('walkState', '^Walking'); await page.click('#walkQuit'); assert.ok(await page.isVisible('#home'));
  step = 'motion refused'; const no = await open('en', false); await no.click('[data-tab=tabWorkouts]'); await no.click('#goWalk'); await t.until(no, 'walkSteps', 'Not counting'); await t.until(no, 'walkState', '^Walking'); await no.close();
  if (voice) {
    step = 'helpline'; for (const [answer, said] of [['Oh no.', 'I want to die'], ['HELP', 'nobody would miss me']]) { await page.click('[data-tab=tabCoach]'); await page.click('#badDay'); await sees('ventEars', 'Listening'); await quietly(); t.answer = answer; const before = t.asked.length; t.say(said); await page.waitForSelector('#help:not([hidden])', { timeout: 6000 }); await sees('helpCaption', 'Tele MANAS'); if (answer !== 'HELP') assert.equal(t.asked.length, before); await shot(7); assert.equal(await page.locator('#help a.solid').getAttribute('href'), 'tel:14416'); await page.click('#helpHome'); }
    step = 'bad day on a call, in Hindi'; const hi = await open('hi'); await hi.click('[data-tab=tabCoach]'); await hi.click('#talk'); await t.until(hi, 'callEars', 'सुन रहा है'); await quietly(); t.say('आज दिन बहुत खराब था'); await hi.waitForSelector('#vent:not([hidden])'); await t.until(hi, 'ventCaption', 'सुन रहा'); await hi.click('#ventBye');
  }
  step = 'small phone'; await page.setViewportSize({ width: 360, height: 640 }); for (const b of ['#badDay', '#goWalk']) { await page.click(b === '#badDay' ? '[data-tab=tabCoach]' : '[data-tab=tabWorkouts]'); await page.click(b); await wait(300); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360); await shot('small-' + b.slice(1)); await page.click(b === '#badDay' ? '#ventBye' : '#walkQuit'); }
  assert.deepEqual(errors, []); console.log(`PASS (${voice ? 'voice' : 'buttons only'}). Screens: ${shots}`);
} catch (e) { console.error(`FAIL at "${step}":`, e.message); process.exitCode = 1; }
finally { await t.close(); }
