// Saying a workout into the log, from the microphone to the saved entry, with the stand-in for Sarvam.
import assert from 'node:assert/strict';
import { launch } from './harness.js';
const t = await launch(5140), url = 'http://localhost:5140', errors = []; let step = '';
try {
  const c = await t.browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone'], reducedMotion: 'reduce' }); await c.route(/fonts\.g/, r => r.abort());
  await c.addInitScript(() => { localStorage['josh.lang'] ??= '"en"'; localStorage['josh.body'] ??= JSON.stringify({ gender: 'female', height: 160, weight: 62, shared: true }); });
  const p = await c.newPage(); p.on('pageerror', e => errors.push(e.message)); await p.goto(url); await p.click('.date.today');
  const speak = async ms => { await p.click('#sayIt'); await t.until(p, 'sayStatus', 'Listening'); await p.waitForTimeout(ms); await p.click('#sayIt'); }, log = () => p.evaluate(() => JSON.parse(localStorage['josh.log'] ?? '[]'));
  step = 'two exercises and a weight'; t.dictated = JSON.stringify({ exercises: [{ move: 'squats', name: 'Squats', sets: 3, reps: 10 }, { move: '', name: 'Wall hang', sets: 2, seconds: 40 }], body_weight_kg: 61 });
  await speak(1500); await t.until(p, 'sayStatus', 'Heard: Squats.*1 more exercise.*61 kg'); assert.deepEqual(await log(), [], 'nothing is saved yet');
  assert.equal(await p.inputValue('#addMove'), 'squats'); assert.equal(await p.inputValue('#addReps'), '10'); assert.equal(await p.inputValue('#weighKg'), '61'); assert.match(t.clips[0].toString('latin1'), /output_rules/);
  await p.screenshot({ path: `${t.shots}/dictate.png` });
  await p.click('#addForm .main'); await t.until(p, 'sayStatus', 'Heard: Wall hang'); assert.equal(await p.inputValue('#addSecs'), '40'); await p.click('#addForm .main'); assert.ok(await p.isHidden('#addSecsAsk'));
  const saved = await log(); assert.deepEqual(saved.map(e => [e.move ?? e.name, e.sets, e.reps, e.secs, e.by]).sort(), [['Wall hang', 2, undefined, 80, 'hand'], ['squats', 3, 30, undefined, 'hand']]);
  step = 'not understood'; t.dictated = 'null'; await speak(1200); await t.until(p, 'sayError', "didn't catch");
  step = 'too short'; const n = t.clips.length; await speak(50); await t.until(p, 'sayError', 'too short'); assert.equal(t.clips.length, n);
  step = 'closing stops it'; await p.click('#sayIt'); await t.until(p, 'sayStatus', 'Listening'); await p.click('#daySheet [data-close]'); await p.waitForTimeout(400); assert.equal(t.clips.length, n); await p.click('.date.today'); assert.equal(await p.innerText('#sayIt'), 'Say what you did');
  step = 'server checks'; assert.equal((await fetch(url + '/api/dictate', { method: 'POST', headers: { 'content-type': 'audio/wav' }, body: 'nope' })).status, 415); assert.equal((await fetch(url + '/api/dictate', { method: 'POST', body: 'x' })).status, 415);
  assert.deepEqual(errors, []); console.log('PASS (dictate). Screens:', t.shots);
} catch (e) { console.error(`FAIL at "${step}":`, e.message); process.exitCode = 1; }
await t.close();
