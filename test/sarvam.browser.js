// Prism and Document AI, from the screen to the stand-in for Sarvam and back.
import assert from 'node:assert/strict';
import { launch } from './harness.js';
const t = await launch(4840), url = 'http://localhost:4840'; let step = '';
try {
  const errors = [], c = await t.browser.newContext({ viewport: { width: 1200, height: 900 }, permissions: ['microphone'] });
  await c.route(/fonts\.g/, r => r.abort()); await c.addInitScript(() => { localStorage['josh.lang'] ??= '"en"'; });
  const p = await c.newPage(); p.on('pageerror', e => errors.push(e.message));
  const sees = (id, re) => t.until(p, id, re), means = (choice, sure = 0.97, crisis = 0) => { t.sort = () => ({ crisis: { noul: crisis }, meaning: { choice, probabilities: { [choice]: sure } } }); };

  step = 'photo'; await p.goto(url + '/physio.html'); await p.click('#create'); await p.click('#add'); await p.fill('#name', 'Asha');
  t.paper = { result: { title: 'Knee week 1', note: 'Stop if it hurts.', exercises: [{ name: 'Heel slides', reps: 10, sets: 2 }, { name: 'Towel <b>squeeze</b>', instructions: null, hold_seconds: 5, sets: null }] }, annotations: { exercises: [{}, { name: { confidence: 0.3, sources: [{}] } }] } };
  const png = Buffer.from(await p.evaluate(() => { const k = document.createElement('canvas'); k.width = 3000; k.height = 2000; return k.toDataURL('image/png').split(',')[1]; }), 'base64');
  await p.setInputFiles('#photo', { name: 'plan.png', mimeType: 'image/png', buffer: png }); await sees('paperStatus', 'Found 2 exercises');
  assert.match(t.papers[0], /image\/jpeg/); assert.match(t.papers[0], /"exercises"/); assert.equal(await p.inputValue('#planTitle'), 'Knee week 1');
  const second = p.locator('#chosen > li').nth(1); assert.match(await second.innerText(), /Hard to read/); assert.equal(await second.getByRole('spinbutton', { name: 'Sets' }).inputValue(), '');
  await p.screenshot({ path: `${t.shots}/paper.png`, fullPage: true });
  step = 'nothing is saved unchecked'; await p.click('#save'); await sees('editError', 'instructions is missing|instructions.*missing');
  await second.getByLabel('Instructions, read aloud by Josh').fill('Squeeze the towel.'); await p.click('#save'); await sees('editError', 'sets must be'); await second.getByRole('spinbutton', { name: 'Sets' }).fill('2');
  await p.click('#save'); await sees('editError', 'tick the box'); await p.check('#checked'); await p.click('#save'); await p.waitForSelector('#person:not([hidden])'); assert.match(await p.innerText('#planItems'), /Towel <b>squeeze/);
  step = 'not a photo'; await p.click('#change'); await p.setInputFiles('#photo', { name: 'x.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('nope') }); await sees('paperError', "isn't a photo");
  step = 'empty photo'; t.paper = { result: {} }; await p.setInputFiles('#photo', { name: 'plan.png', mimeType: 'image/png', buffer: png }); await sees('paperError', 'No exercises');
  step = 'only with a key'; for (const [k, type, code] of [['wrong', 'image/png', 404], [await p.evaluate(() => location.hash.slice(1)), 'application/pdf', 415]]) assert.equal((await fetch(url + '/api/physio/read', { method: 'POST', headers: { 'x-key': k, 'content-type': type }, body: '%PDF' })).status, code);

  step = 'a loose phrase'; await p.goto(url + '/'); await p.click('#goFull'); await sees('ears', 'Mic is on'); await sees('move', 'March'); await t.wait(2500);
  const say = async s => { await t.wait(1500); t.say(s); };
  means('pause'); await say('someone is at my door right now'); await sees('move', 'Paused'); assert.equal(t.sorted.at(-1).state, 'someone is at my door right now');
  const talks = t.asked.length; await t.wait(1500); assert.equal(t.asked.length, talks, 'an order is not also chat');
  means('resume'); await say('alright I am back in the room'); await p.waitForFunction(() => !/Paused/.test(document.getElementById('move').textContent));
  step = 'unsure means chat'; means('pause', 0.5); await say('my brother came over for dinner last night'); await p.waitForFunction(() => /Four moves/.test(document.getElementById('caption').textContent)); assert.ok(!/Paused/.test(await p.innerText('#move')));
  step = 'crisis'; await t.wait(2500); means('other', 1, 0.95); await say('I cannot see any point in going on anymore'); await p.waitForSelector('#help:not([hidden])');
  assert.deepEqual(errors, []); console.log('ok, pictures in', t.shots);
} catch (e) { console.error('Failed at:', step, e); process.exitCode = 1; }
await t.close();
