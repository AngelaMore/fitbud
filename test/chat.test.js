import test from 'node:test';
import assert from 'node:assert/strict';
import { soundsLike, worthAnswering } from '../public/smalltalk.js';
import { DAYS, CAP, length, routine } from '../public/routines.js';
import { LINES } from '../public/lines.js';
import { Talk } from '../talk.js';

for (const [s, open, want] of [['my office was boring today', false, true], ['आज ऑफिस में बोर हो गया', false, true], ['one two three four', false, false], ['एक दो तीन', true, false], ['हम्म', true, false], ['uh huh', false, false], ['good', false, false], ['good', true, true], ['ठीक है', true, true], ['12 13 14', true, false], ['', true, false]])
  test(`in a workout, "${s}" ${want ? 'gets an answer' : 'is left alone'}${open ? ' after Josh asks' : ''}`, () => assert.equal(worthAnswering(s, open), want));
test('Josh knows his own voice when it leaks back slightly misheard', () => {
  const said = 'Jump your feet apart and swing your arms up. Then back.';
  assert.ok(soundsLike('jump your feet part and swing your arms', said)); assert.ok(!soundsLike('my feet are so tired from yesterday', said)); assert.ok(!soundsLike('', said));
});
test('cardio day is within the time limit, and every move has words', () => {
  assert.ok(length(routine('cardio')) <= CAP); for (const m of DAYS.cardio.moves) for (const id of [m, 'easy_' + m, 'upnext_' + m]) assert.ok(LINES[id].en && LINES[id].hi, id);
});
const wait = ms => new Promise(r => setTimeout(r, ms));
test('workout chat remembers what was said, never offers a walk, and stops for self-harm', async () => {
  const sent = [], asked = [], t = new Talk({ think: async o => { asked.push(o); return 'Nice!'; }, voice: async () => Buffer.from('x'), tell: m => sent.push(m), wait: 40 });
  t.setMode('workout'); t.heard('my office was boring'); await wait(100); await t.ask('what did I just say');
  assert.deepEqual(asked.map(a => a.history.length), [1, 3]); assert.ok(sent.every(m => m.t === 'reply' && !m.offer)); t.heard('and the bus was late'); await wait(100); assert.equal(asked[2].offer, false);
  t.heard('I want to die'); assert.equal(sent.at(-1).t, 'crisis');
});
