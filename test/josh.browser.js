// Talk with Josh, in Chrome: the first screens, the phrases to tap, his face, the mic button, and a clock that talking never moves.
// Sarvam is a stand-in, so this uses no credits. The browser's own speech is a stand-in too.
import assert from 'node:assert/strict';
import { launch } from './harness.js';
const port = 4910, url = `http://localhost:${port}`, t = await launch(port), { shots, wait } = t; let step = '';
const errors = [], open = async (o = {}, init) => {
  const c = await t.browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone', 'camera'], ...o }); await c.route(/fonts\.g/, r => r.abort());
  await c.addInitScript(() => { localStorage['josh.week'] = JSON.stringify(Array(7).fill('cardio')); localStorage['josh.lang'] ??= '"en"'; const G = AudioContext.prototype.createGain; window.gains = []; AudioContext.prototype.createGain = function () { const g = G.call(this); window.gains.push(g); return g; }; });
  if (init) await c.addInitScript(init); const p = await c.newPage(); p.on('pageerror', e => errors.push(e.message)); return p;
};
const chip = (p, text) => p.click(`#quick button:has-text("${text}")`), face = (p, s) => p.waitForFunction(s => document.getElementById('face').dataset.state === s, s, { timeout: 8000 });
const state = p => p.getAttribute('#work', 'data-look'), count = async p => Number(await p.innerText('#count'));
try {
  step = 'hello'; let p = await open({ first: true }); await p.goto(url); await p.click('#hiGuest'); await p.waitForSelector('#about:not([hidden])'); await wait(1300); await p.screenshot({ path: shots + '/josh-1-meet.png' });
  await p.click('#aboutSkip'); await p.click('[data-tab=tabCoach]'); await p.fill('#myName', 'Asha<3 '); await p.locator('#myName').blur(); await p.reload(); await t.until(p, 'ready', '^Ready to move with Josh, Asha\\?$'); await p.screenshot({ path: shots + '/josh-2-today.png' });
  step = 'camera check'; await p.click('[data-tab=tabToday]'); await p.click('#goFull'); await p.waitForSelector('#cam:not([hidden])'); await t.until(p, 'camCaption', 'Ready to move with Josh, Asha'); await p.click('#camGo'); await p.waitForSelector('#camView:not([hidden])'); await t.until(p, 'camGo', 'Start with Josh'); await wait(500); await p.screenshot({ path: shots + '/josh-3-camera.png' });
  await p.click('#camGo'); await p.waitForSelector('#work:not([hidden])'); await p.waitForSelector('#mirror:not([hidden])'); assert.equal(await p.getAttribute('#mic', 'aria-pressed'), 'true'); await t.until(p, 'move', 'March'); await t.until(p, 'ears', 'Mic is on');

  step = 'time left, by name'; await wait(1500); const secs = t.spoken.length; await chip(p, 'How much time left?'); await face(p, 'listening'); await t.until(p, 'ears', '^Listening'); await wait(150); assert.ok(await p.evaluate(() => window.gains[0].gain.value) < 0.5, 'the chimes go down'); await p.screenshot({ path: shots + '/josh-4-listening.png' });
  await t.until(p, 'caption', '^Just \\d+ seconds left, Asha\\. Hang in there!$'); await face(p, 'speaking'); assert.ok(await p.isVisible('#sub')); await p.screenshot({ path: shots + '/josh-5-speaking.png' }); await face(p, 'idle'); assert.ok(!(await p.isVisible('#sub')));
  const said = Number(t.spoken.slice(secs).find(s => /seconds left/.test(s)).match(/\d+/)[0]); assert.ok(Math.abs(said - await count(p)) <= 3, `said ${said}`); await wait(700); assert.ok(await p.evaluate(() => window.gains[0].gain.value) > 0.8, 'and come back');

  step = 'too hard'; await chip(p, 'Too hard'); await t.until(p, 'caption', 'smaller steps'); await t.until(p, 'move', '^Gentle march'); await wait(1500); await chip(p, "I'm tired"); await t.until(p, 'caption', 'gentle version already');
  step = 'skip this'; await wait(1500); await p.evaluate(() => { window.captions = []; new MutationObserver(() => window.captions.push(document.getElementById('caption').textContent)).observe(document.getElementById('caption'), { childList: true }); });
  t.say('skip this'); await t.until(p, 'move', '^Arm circles'); await t.until(p, 'caption', 'circles'); assert.ok((await p.evaluate(() => window.captions)).some(c => /on to the next one/.test(c)));
  await wait(1500); await p.click('#next'); await t.until(p, 'move', '^Jumping jacks'); await wait(1800); t.say('modify this'); await t.until(p, 'move', '^Step-out jacks'); await wait(300); await p.screenshot({ path: shots + '/josh-6-easier.png' });
  step = 'a break'; await wait(1500); t.say('I need a break'); await t.until(p, 'pause', 'Resume'); await t.until(p, 'caption', "clock's paused"); const held = await count(p); await wait(2200); assert.equal(await count(p), held); await p.screenshot({ path: shots + '/josh-7-paused.png' });
  await chip(p, 'How much time left?'); await t.until(p, 'caption', `paused, Asha\\. ${held} seconds`); assert.equal(await state(p), 'paused'); await wait(1500); t.answer = 'Take all the time you need.'; t.say('my legs are like jelly today'); await t.until(p, 'caption', 'all the time'); assert.match(t.prompts.at(-1), /name is Asha.*easier version.*clock is paused/s); assert.equal(await count(p), held);
  await wait(1500); t.say('ready'); await t.until(p, 'pause', '^Pause'); await t.until(p, 'caption', "There you are, Asha");

  step = 'mute'; await wait(1000); await p.click('#mic'); assert.equal(await p.getAttribute('#mic', 'aria-pressed'), 'false'); await t.until(p, 'ears', 'Mic is off'); await wait(300); let bytes = 0; t.onAudio = d => { if (d.some(Boolean)) bytes++; }; await wait(600); assert.equal(bytes, 0);
  await chip(p, 'How much time left?'); await t.until(p, 'caption', 'seconds left, Asha'); await p.click('#mic'); await t.until(p, 'ears', 'Mic is on'); await wait(600); assert.ok(bytes > 2, 'he hears again');
  step = 'leaving'; await p.evaluate(() => { window.cam = document.getElementById('mirror').srcObject; }); await p.click('#quit'); assert.ok(await p.evaluate(() => window.cam.getTracks().every(x => x.readyState === 'ended')), 'the camera is off');
  await p.reload(); await p.waitForSelector('#home:not([hidden])'); await p.click('[data-tab=tabToday]'); await p.click('#goShort'); await p.waitForSelector('#work:not([hidden])'); await p.context().close();

  step = 'talking never moves the clock'; const [quiet, chatty] = await Promise.all([open(), open()]); await Promise.all([quiet, chatty].map(q => q.goto(url)));
  const at = q => q.evaluate(() => { document.getElementById('goShort').click(); return performance.now(); }), tr = q => q.evaluate(() => { window.log = []; let last = ''; setInterval(() => { const m = document.getElementById('move').textContent + document.getElementById('work').dataset.look; if (m !== last) { last = m; window.log.push(performance.now()); } }, 20); });
  await Promise.all([tr(quiet), tr(chatty)]); const starts = await Promise.all([at(quiet), at(chatty)]); await t.until(chatty, 'move', 'March'); t.answer = 'Ha, tell me more.';
  for (let i = 0; i < 9; i++) { await chip(chatty, 'How much time left?'); await wait(900); t.say('what a long day it was at work'); await wait(2500); }
  await chatty.waitForFunction(() => window.log.length >= 5, null, { timeout: 60000 }); await quiet.waitForFunction(() => window.log.length >= 5, null, { timeout: 60000 });
  const logs = await Promise.all([quiet, chatty].map(q => q.evaluate(() => window.log.slice(1, 5)))), when = logs.map((l, i) => l.map(x => x - starts[i]));
  when[0].forEach((x, i) => assert.ok(Math.abs(x - when[1][i]) < 300, `change ${i}: ${x} and ${when[1][i]}`)); console.log('clock, quiet and chatty (ms):', when.map(w => w.map(Math.round)));
  await quiet.context().close(); await chatty.context().close();

  step = "the browser's own voice"; const web = () => {
    window.uttered = []; Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => [{ name: 'Ravi', lang: 'en-IN' }], cancel() { clearTimeout(this.t); }, speak(u) { if (!u.text) return; window.uttered.push(u.text); u.onstart?.(); this.t = setTimeout(() => u.onend?.(), 700); } } });
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
    window.SpeechRecognition = class { start() { window.ear = this; window.starts = (window.starts || 0) + 1; setTimeout(() => this.onstart?.(), 20); } abort() { setTimeout(() => this.onend?.(), 5); } };
    window.hears = (text, isFinal = true) => window.ear.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal })] });
  };
  p = await open({}, web); await p.goto(url + '/?voice=browser'); const paid = t.spoken.length; await p.click('[data-tab=tabToday]'); await p.click('#goFull'); await t.until(p, 'move', 'March'); await t.until(p, 'ears', 'Mic is on'); await wait(1500);
  await p.evaluate(() => window.hears('how much', false)); await face(p, 'listening'); await p.evaluate(() => window.hears('how much time is left')); await face(p, 'speaking'); await t.until(p, 'caption', '^Just \\d+ seconds left\\. Hang'); await wait(1600);
  await p.evaluate(() => window.hears('the neighbours are so loud today')); await t.until(p, 'caption', 'I hear you'); await wait(1600);
  await p.evaluate(() => window.ear.onend()); await p.waitForFunction(() => window.starts === 2); await p.evaluate(() => window.hears('pause')); await t.until(p, 'pause', 'Resume'); await wait(1600); await p.evaluate(() => window.hears('ready')); await t.until(p, 'pause', '^Pause');
  assert.equal(t.spoken.length, paid, 'Sarvam was used'); await wait(1600); await p.evaluate(() => window.hears('I want to die')); await p.waitForSelector('#help:not([hidden])'); await p.context().close();

  step = 'no microphone at all'; p = await open({ permissions: [] }, () => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('no', 'NotAllowedError'); }; }); await p.goto(url); await p.click('[data-tab=tabToday]'); await p.click('#goFull'); await t.until(p, 'move', 'March'); await t.until(p, 'ears', 'Microphone is off'); assert.equal(await p.getAttribute('#mic', 'aria-pressed'), 'false');
  await chip(p, 'Pause'); await t.until(p, 'pause', 'Resume'); await chip(p, "I'm ready"); await t.until(p, 'pause', '^Pause'); await p.context().close();
  assert.deepEqual(errors, []); console.log(`PASS (talk with Josh). Screens: ${shots}`);
} catch (e) { console.error(`FAIL at "${step}":`, e.message); process.exitCode = 1; }
finally { await t.close(); }
