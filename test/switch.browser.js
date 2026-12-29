// People may change language in the middle of a conversation, in Chrome, with a stand-in for Sarvam: Josh answers in the language they just spoke, and the screens stay as they were.
import assert from 'node:assert/strict';
import { launch } from './harness.js';
import { HELD } from '../public/langs.js';
import WORDS_TA from '../public/words/ta.js';
const LISTEN = 'Listening. Just talk to Josh.', TA = HELD.includes('ta') ? { [LISTEN]: LISTEN } : WORDS_TA;
const t = await launch(4930), at = 'http://localhost:4930'; let step = '';
const voiceOf = text => t.heardAs.findLast(j => j.text === text);
try {
  t.heardAs = []; const push = t.spoken.push.bind(t.spoken); t.spoken.push = x => { queueMicrotask(() => t.heardAs.push(t.last)); return push(x); };
  const open = async lang => { const c = await t.browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone'] }); await c.route(/fonts\.g/, r => r.abort()); await c.addInitScript(l => { localStorage['josh.week'] = JSON.stringify(Array(7).fill('cardio')); localStorage['josh.lang'] ??= JSON.stringify(l); }, lang); const p = await c.newPage(); p.on('pageerror', e => errors.push(e.message)); return p; }, errors = [];
  let p = await open('en'); const sees = (id, re) => t.until(p, id, re);
  step = 'Tamil in an English workout'; await p.goto(at); await p.click('[data-tab=tabToday]'); await p.click('#goFull'); await sees('move', 'March'); await sees('ears', 'Mic is on'); await t.wait(1500); assert.equal(t.query.get('language_code'), 'auto');
  t.english = 'I am very tired today, my office was bad'; t.answer = '[gentle] பரவாயில்ல, மெதுவா பண்ணுங்க.'; t.say('இன்னைக்கு ரொம்ப சோர்வா இருக்கு', 'ta-IN'); await sees('caption', '^பரவாயில்ல');
  assert.match(t.prompts.at(-1), /just spoke Tamil/); assert.equal(t.asked.at(-1), 'இன்னைக்கு ரொம்ப சோர்வா இருக்கு'); const soft = voiceOf('பரவாயில்ல, மெதுவா பண்ணுங்க.'); assert.equal(soft.language_code, 'ta-IN'); assert.ok(soft.pace < 1);
  step = 'an order in Tamil'; await t.wait(1500); t.english = 'I need a break'; t.say('எனக்கு ஒரு இடைவேளை வேணும்', 'ta-IN'); await sees('pause', '^Resume'); await sees('caption', '^\\[ta-IN\\].*paused'); assert.equal(await p.getAttribute('html', 'lang'), 'en');
  step = 'then Hindi'; await t.wait(1500); const n = t.englished.length; t.answer = '[bright] वाह, मज़ा आ गया!'; t.say('आज मेरा जन्मदिन है और मैं बहुत खुश हूँ', 'hi-IN'); await sees('caption', '^वाह'); assert.equal(t.englished.length, n, 'Hindi needs no translating'); assert.match(t.prompts.at(-1), /just spoke Hindi/); assert.ok(voiceOf('वाह, मज़ा आ गया!').pace > 1); assert.equal(t.histories.at(-1).at(-3).content, 'இன்னைக்கு ரொம்ப சோர்வா இருக்கு');
  step = 'a tap answers in the chosen language'; await t.wait(1500); await p.click('#quickPause'); await sees('pause', '^Pause'); await sees('caption', 'There you are'); await p.context().close();
  step = 'English in a Tamil talk'; p = await open('ta'); await p.goto(at); await p.click('[data-tab=tabCoach]'); await p.click('#badDay'); await sees('ventCaption', '^\\[ta-IN\\]'); await sees('ventEars', TA['Listening. Just talk to Josh.']); await t.wait(1500);
  t.answer = '[calm] That sounds rough.'; t.say('my boss shouted at me today', 'en-IN'); await sees('ventCaption', '^That sounds rough'); assert.equal(voiceOf('That sounds rough.').language_code, 'en-IN'); assert.ok(voiceOf('That sounds rough.').pace < 1);
  step = 'help in any language'; await t.wait(1500); await p.context().close(); p = await open('en'); await p.goto(at); await p.click('[data-tab=tabCoach]'); await p.click('#badDay'); await sees('ventEars', 'Listening'); await t.wait(1500); t.english = 'I want to die'; t.say('నాకు చనిపోవాలని ఉంది', 'te-IN'); await p.waitForSelector('#help:not([hidden])'); await sees('helpCaption', '^This sounds bigger');
  assert.deepEqual(errors, []); console.log('PASS (switching language)');
} catch (e) { console.error(`FAIL at "${step}":`, e.message, t.prompts.at(-1)?.slice(-300), t.last); process.exitCode = 1; }
finally { await t.close(); }
