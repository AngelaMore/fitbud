// Josh watching through the camera, in Chrome. Made-up bodies stand in for the body finder, except in the last step, which starts the real one.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { launch } from './harness.js';
const port = 5010 + 4 * (process.env.PART || 0), url = `http://localhost:${port}`, t = await launch(port), { shots, wait } = t, errors = [], outside = []; let step = '';
const people = await readFile(new URL('./people.js', import.meta.url), 'utf8');
const open = async (o = {}, real = false) => {
  const c = await t.browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone', 'camera'], ...o }); await c.route(/fonts\.g/, r => r.abort()); await c.route('**/people.js', r => r.fulfill({ contentType: 'text/javascript', body: people }));
  await c.addInitScript(real => {
    localStorage['josh.lang'] = '"en"'; localStorage['josh.name'] = '"Asha"'; localStorage['josh.week'] = JSON.stringify(Array(7).fill('legs'));
    if (real) return; const real1 = window.Worker; window.doing = null;
    window.Worker = class { constructor(u) { if (!u.endsWith('watch-worker.js')) return new real1(u); setTimeout(() => this.onmessage({ data: { t: 'ready' } }), 300); }
      postMessage({ frame, now }) { const wide = frame.width / frame.height; frame.close(); setTimeout(() => this.onmessage?.({ data: { t: 'body', body: window.doing ? { ...window.doing(now), wide } : null, now } }), 15); } terminate() { this.onmessage = null; window.letGo = (window.letGo || 0) + 1; } };
  }, real);
  const p = await c.newPage(); p.on('pageerror', e => errors.push(e.message)); p.on('request', r => { if (!r.url().startsWith(url) && !/fonts\.g|^data:|^blob:/.test(r.url())) outside.push(r.url()); }); return p;
};
const does = (p, pose, each = 1900, o = {}) => p.evaluate(async ([pose, each, o]) => { const { POSES, PAIRED, seen } = await import('/people.js'); window.doing = pose && (now => seen(POSES[pose](PAIRED.has(pose) ? Math.sin(now / each * Math.PI) : (1 - Math.cos(now / each * 2 * Math.PI)) / 2), { yaw: 45, shake: 0.006, ...o })); }, [pose, each, o]);
const sees = (p, id, re, ms = 25000) => p.waitForFunction(([i, r]) => new RegExp(r, 'i').test(document.getElementById(i).textContent), [id, re], { timeout: ms });
const tally = async p => Number(await p.textContent('#count')), record = p => p.evaluate(() => { window.captions = []; new MutationObserver(() => window.captions.push(document.getElementById('caption').textContent)).observe(document.getElementById('caption'), { childList: true, characterData: true, subtree: true }); });
const one = async () => {
  step = 'camera check'; const p = await open(); await p.goto(url); await p.click('[data-tab=tabWorkouts]'); await p.click('#camCheck'); await does(p, null); await p.click('#camGo'); await sees(p, 'camHint', 'Step back until I can see your feet'); await does(p, 'still'); await sees(p, 'camHint', 'I can see all of you'); await wait(1500); await p.screenshot({ path: shots + '/watch-1-check.png' }); await p.click('#cam #camGo');
  step = 'posture first'; await record(p); await sees(p, 'caption', 'March on the spot'); await sees(p, 'caption', '^Stand tall');
  step = 'marching is counted'; await does(p, 'march', 700); await sees(p, 'move', 'March'); await sees(p, 'move', 'March on the spot × 30'); await sees(p, 'count', '^[4-9]$'); assert.match(await p.textContent('#tallyNo'), /^0:\d\d$/); assert.ok(await p.isVisible('#bones'));
  step = 'squats are counted'; await p.click('#next'); await p.click('#next'); await sees(p, 'move', '^Squats × 15'); assert.ok(await tally(p) <= 1, 'a new exercise starts at nought'); await does(p, 'squats'); await sees(p, 'caption', "^Let's do 15"); await sees(p, 'count', '^4$'); await p.screenshot({ path: shots + '/watch-2-squats.png' }); await sees(p, 'caption', 'Five done');
  step = 'the pause stops the count'; await p.click('#pause'); const held = await tally(p); await wait(2500); assert.equal(await tally(p), held); await p.click('#pause'); await sees(p, 'count', `^${held + 1}$`);
  step = 'asking for the count'; t.say('how many reps'); await sees(p, 'caption', '^\\d+ so far, Asha'); await wait(1500); t.say('motivate me'); await sees(p, 'caption', 'Asha.*(move at a time|do it well|Slow and strong)');
  t.answer = 'Nice.'; await wait(2500); t.say('my office was boring today'); await sees(p, 'caption', '^Nice'); assert.match(t.prompts.at(-1), /camera has counted \d+ of 15 of this move.*not by the clock/);
  step = 'the rest starts with the number'; await sees(p, 'count', '^14$', 40000); await p.waitForFunction(() => document.getElementById('work').dataset.look === 'rest', null, { timeout: 8000 }); const got = await p.evaluate(() => window.captions.length); await wait(1500); assert.ok((await p.evaluate(n => window.captions.slice(n - 1), got)).length); assert.ok(await p.isHidden('#tally'));
  step = 'the sum at the end'; for (let i = 0; i < 80 && await p.isHidden('#done'); i++) { await p.click('#next', { timeout: 1500 }).catch(() => {}); await wait(150); }
  await p.waitForSelector('#done:not([hidden])', { timeout: 45000 }); assert.match(await p.innerText('#counted'), /Reps\s*\d+/i); assert.match(await p.innerText('#counted'), /Steps\s*\d+/i); assert.ok(await p.evaluate(() => window.letGo) >= 1, 'the body finder is let go'); const log = await p.evaluate(() => JSON.parse(localStorage['josh.log'])), of = m => log.find(e => e.move === m); assert.ok(of('squats')?.reps === 15 && of('squats').by === 'camera', JSON.stringify(log)); assert.ok(of('march')?.reps >= 4, JSON.stringify(log)); await wait(1800); await p.screenshot({ path: shots + '/watch-3-done.png' }); for (const [width, height] of [[320, 568], [844, 390]]) { await p.setViewportSize({ width, height }); await wait(300); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await p.screenshot({ path: `${shots}/watch-3-done-${width}.png` }); } await p.context().close();
};
const two = async () => {
  step = 'standing around'; const p = await open(); await p.goto(url); await p.evaluate(() => { localStorage['josh.cam'] = '"on"'; }); await does(p, 'still'); await p.click('#goFull'); await record(p); await sees(p, 'move', 'March'); await sees(p, 'caption', "You've stopped. If you need a rest"); assert.equal(await tally(p), 0);
  step = 'and joining in'; await does(p, 'march', 700); await sees(p, 'caption', 'That one counts');
  step = 'something else than squats'; await p.click('#next'); await p.click('#next'); await sees(p, 'move', '^Squats'); await does(p, 'wave'); await sees(p, 'caption', "isn't the move yet"); assert.equal(await tally(p), 0);
  step = 'walking off'; await does(p, null); await sees(p, 'tallyWhat', 'Step back'); await p.screenshot({ path: shots + '/watch-4-lost.png' }); await sees(p, 'caption', "can't see all of you");
  step = 'pain'; await wait(1500); t.say('my knee hurts'); await sees(p, 'pause', 'Resume'); await does(p, 'still'); await wait(1200); await p.click('#pause'); await sees(p, 'caption', 'Only if the pain is gone'); await sees(p, 'move', '^Half squats');
  const n = await p.evaluate(() => window.captions.length); await wait(14000); const later = (await p.evaluate(n => window.captions.slice(n), n)).join(' | '); assert.ok(!/stopped|move yet|No rush|Halfway|Strong|Ten seconds/.test(later), later); await p.context().close();
};
const four = async () => {
  step = 'the clock waits for the reps'; const p = await open(); await p.goto(url); await p.evaluate(() => { localStorage['josh.cam'] = '"on"'; }); await does(p, 'still'); await p.evaluate(() => goFull.click()); await sees(p, 'move', 'March'); await p.click('#next'); await p.click('#next'); await does(p, 'squats', 3300); await sees(p, 'move', '^Squats × 15');
  await sees(p, 'tallyNo', '^0:4[2-9]$', 60000); assert.equal(await p.evaluate(() => work.dataset.look), '', 'still going after the 40 planned seconds'); await sees(p, 'move', '^Squats × 15'); assert.ok(await tally(p) >= 11); await p.screenshot({ path: shots + '/goal-over.png' });
  t.say('how much time left'); await sees(p, 'caption', 'to go, Asha');
  step = 'next ends a set that is mostly done'; await wait(1200); await p.click('#next'); await p.waitForFunction(() => work.dataset.look === 'rest', null, { timeout: 3000 });
  step = 'easier means fewer'; await p.waitForFunction(() => work.dataset.look === '', null, { timeout: 25000 }); await sees(p, 'move', '^Reverse lunges × 10'); await p.click('#easier'); await sees(p, 'move', '× 5$|× 7$');
  step = 'pain gives the set back to the clock'; await wait(1000); t.say('my knee hurts'); await sees(p, 'pause', 'Resume'); await wait(800); await p.click('#pause'); await wait(600); assert.doesNotMatch(await p.textContent('#move'), /×/); await p.context().close();
};
const three = async () => {
  step = 'the camera button'; const b = await open({ viewport: { width: 1366, height: 650 } }); await b.addInitScript(() => { localStorage['josh.cam'] ??= '"off"'; const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); navigator.mediaDevices.getUserMedia = o => o.video && window.blocked ? Promise.reject(new DOMException('no', 'NotAllowedError')) : real(o); });
  await b.goto(url); await b.evaluate(() => goFull.click()); await sees(b, 'move', 'March'); assert.ok(await b.isHidden('#eye')); assert.equal(await b.getAttribute('#camToggle', 'aria-pressed'), 'false');
  await b.evaluate(() => { window.blocked = true; }); await b.click('#camToggle'); await b.getByText("I can't reach the camera").last().waitFor({ timeout: 4000 }); await b.screenshot({ path: shots + '/cam-blocked.png' }); assert.equal(await b.evaluate(() => localStorage['josh.cam']), '"off"');
  await b.evaluate(() => { window.blocked = false; }); await does(b, 'march', 700); await b.click('#camToggle'); await b.waitForSelector('#mirror:not([hidden])'); await sees(b, 'count', '^[2-9]$'); await sees(b, 'move', '×'); assert.equal(await b.evaluate(() => localStorage['josh.cam']), '"on"'); assert.ok(await b.evaluate(() => mirror.videoWidth > 0)); await b.screenshot({ path: shots + '/cam-on.png' });
  await b.click('#camToggle'); assert.ok(await b.isHidden('#eye')); await b.click('#camToggle'); await b.waitForSelector('#mirror:not([hidden])'); await b.setViewportSize({ width: 360, height: 740 }); await wait(400); await b.screenshot({ path: shots + '/cam-phone.png' }); await b.context().close();
  step = 'the real body finder'; const p = await open({}, true); await p.goto(url); await p.click('[data-tab=tabWorkouts]'); await p.click('#camCheck'); await p.click('#camGo'); await sees(p, 'camHint', 'Step back until', 30000); await wait(1500); await p.click('#camGo'); await p.waitForSelector('#eye:not([hidden])'); await sees(p, 'move', 'March'); await sees(p, 'tallyWhat', 'Step back'); await p.context().close(); // Chrome's test picture has nobody in it
};
try { const run = { 1: one, 2: two, 3: three, 4: four }; for (const k of (process.env.PART ?? '4321')) await run[k](); assert.deepEqual(errors, []); assert.deepEqual(outside, [], 'nothing goes to another site'); console.log(`PASS (Josh watching). Screens: ${shots}`); }
catch (e) { console.error(`FAIL at "${step}":`, e.message); process.exitCode = 1; }
finally { await t.close(); }
