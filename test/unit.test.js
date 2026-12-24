import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSteps, Session, streakOf } from '../public/workout.js';
import { LINES, MOVE_NAMES } from '../public/lines.js';
import { parseCommand, parseCall } from '../commands.js';

const total = k => buildSteps(k).reduce((a, s) => a + s.secs, 0);
test('workouts last as long as promised', () => { assert.equal(total('full'), 600); assert.equal(total('short'), 180); });
test('every move has a name, a line and an easier option in both languages', () => {
  for (const m of new Set(buildSteps().map(s => s.move))) for (const id of [m, 'easy_' + m]) { assert.ok(MOVE_NAMES[m]); assert.ok(LINES[id].en && LINES[id].hi, id); }
});
test('pause, resume and next keep the clock right', () => {
  let t = 0; const s = new Session(buildSteps(), () => t);
  assert.equal(s.pos().countIn, 4); assert.equal(s.next(), false);
  t = 4000 + 10000; assert.deepEqual([s.pos().idx, s.pos().left], [0, 20]);
  s.pause(); t += 60000; assert.equal(s.pos().left, 20); assert.equal(s.next(), false);
  s.resume(); t += 5000; assert.equal(s.pos().left, 15);
  s.next(); s.next(); assert.equal(s.steps[s.pos().idx].move, 'deadbug');
  t += 36000; assert.equal(s.steps[s.pos().idx].move, 'rest'); s.next(); assert.equal(s.steps[s.pos().idx].move, 'crunches');
  t += 600000; assert.ok(s.pos().done);
});
test('streak survives an open day and breaks on a missed one', () => {
  const now = new Date(2026, 11, 26, 8);
  assert.equal(streakOf(['2026-12-24', '2026-12-25'], now), 2);
  assert.equal(streakOf(['2026-12-25', '2026-12-26'], now), 2);
  assert.equal(streakOf(['2026-12-23', '2026-12-24'], now), 0);
});
const cases = [
  ['Pause', 'pause'], ['रुको!', 'pause'], ['ruko ruko', 'pause'], ['please stop', 'pause'], ['Josh, pause', 'pause'],
  ['next', 'next'], ['अगला', 'next'], ['skip this one', 'next'], ['शुरू करो', 'resume'], ['start', 'resume'], ['चलो', 'resume'],
  ["I'm tired", 'easier'], ['मैं थक गया', 'easier'], ['मैं थक गई हूँ', 'easier'], ['this is too hard', 'easier'], ['नहीं हो रहा', 'easier'],
  ['मेरी पीठ में दर्द हो रहा है', 'hurt'], ['ouch my back hurts', 'hurt'], ['Josh how many are left', 'ask'], ['जोश कितना बचा है', 'ask']
];
for (const [said, want] of cases) test(`"${said}" means ${want}`, () => assert.equal(parseCommand(said)?.action, want));
for (const said of ['', 'huh', 'one two three', 'एक दो तीन', "don't stop", 'मत रुको', 'हम्म', 'I went to the shop and then I had to stop for some milk'])
  test(`"${said}" does nothing`, () => assert.equal(parseCommand(said), null));
for (const [said, want] of [["Yes let's go", 'accept'], ['हाँ चलो', 'accept'], ["I'm too tired", 'short'], ['आज बहुत थका हूँ', 'short'], ['टाइम नहीं है', 'short'], ['not today', 'decline'], ['आज नहीं', 'decline'], ['okay but only three minutes', 'short']])
  test(`on a call, "${said}" means ${want}`, () => assert.equal(parseCall(said)?.action, want));
