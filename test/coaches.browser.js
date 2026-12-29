// Choosing a coach in Chrome, with a stand-in for Sarvam: the voice, the words, the picture and the answers all follow the choice.
import assert from 'node:assert/strict';
import { launch } from './harness.js';
const port = 5000, at = `http://localhost:${port}`, t = await launch(port), errors = []; let step = '';
const text = (p, id) => p.locator('#' + id).innerText();
try {
  const c = await t.browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone'], first: true }); await c.route(/fonts\.g/, r => r.abort());
  const p = await c.newPage(); p.on('pageerror', e => errors.push(e.message)); const sees = (id, re) => t.until(p, id, re), coach = () => p.evaluate(() => document.documentElement.dataset.coach);
  step = 'first page'; await p.goto(at); assert.equal(await coach(), 'josh'); await p.locator('#hiCoach label').nth(1).click(); assert.equal(await coach(), 'her'); assert.match(await text(p, 'hi'), /Shanti calls/); await t.wait(500);
  assert.equal(t.last.speaker, 'ishita_enhi_companion'); assert.ok(t.last.pace < 1); assert.match(t.last.text, /I'm Shanti/); assert.match(await p.getAttribute('#hi .josh', 'aria-label'), /^Shanti/);
  step = 'names in a language of its own'; await p.selectOption('#hiLang', 'bn'); await sees('hiCoach', 'জোশ[^]*শান্তি'); await p.selectOption('#hiLang', 'en'); await sees('hiCoach', 'Josh[^]*Shanti');
  step = 'kept'; await p.click('#hiGuest'); await p.click('#aboutSkip'); await p.reload(); assert.equal(await coach(), 'her'); assert.match(await text(p, 'ready'), /Shanti/); assert.ok(await p.isChecked('#coaches input[value=her]'));
  step = 'chat'; await p.click('[data-tab=tabToday]'); await p.click('#goFull'); await p.click('#camSkip'); await sees('caption', 'March|Shanti'); await sees('ears', 'Chat with Shanti'); await t.wait(1200); t.answer = 'Four left. Breathe.'; t.say('Shanti, how many are left?'); await sees('caption', 'Four left');
  assert.match(t.prompts.at(-1), /^You are Shanti/); assert.match(t.prompts.at(-1), /calm and soothing/); assert.equal(t.last.speaker, 'ishita_enhi_companion'); await p.click('#quit');
  step = 'Hindi'; await p.selectOption('#lang', 'hi'); assert.match(await text(p, 'ready'), /शांति/); await p.click('[data-tab=tabCoach]'); await p.click('#badDay'); await sees('ventCaption', 'सुन रही हूँ'); await p.click('#ventBye');
  step = 'back to Josh'; await p.selectOption('#lang', 'en'); await p.locator('#coaches label').first().click(); await sees('ready', 'Josh'); await t.wait(500); assert.equal(t.last.speaker, 'shubh_enhi_companion'); assert.ok(t.last.pace > 1); assert.match(t.last.text, /I'm Josh!/);
  await p.click('[data-tab=tabToday]'); await p.click('#goFull'); await sees('ears', 'Chat with Josh'); await t.wait(1200); t.say('Josh, how many are left?'); await sees('caption', 'Four left'); assert.match(t.prompts.at(-1), /^You are Josh/); await p.click('#quit');
  step = 'one voice each'; assert.ok(!t.translated.length); const line = async who => (await fetch(`${at}/api/line?line=vent_open&lang=hi&coach=${who}`)).text(); assert.match(await line('her'), /रही/); assert.match(await line('josh'), /रहा/); assert.match(await line('nobody'), /रहा/);
  assert.deepEqual(errors, []); console.log('PASS: both coaches, from the first page to an answer.');
} catch (e) { console.error(`FAIL at "${step}":`, e.message); process.exitCode = 1; } finally { await t.close(); }
