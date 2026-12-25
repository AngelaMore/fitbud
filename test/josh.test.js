import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCommand } from '../commands.js';
import { CHAT, chatLine, cleanName, cleanSecs } from '../public/chat-lines.js';
import { easyName } from '../public/easier.js';
import { DAYS } from '../public/routines.js';
import { LINES } from '../public/lines.js';
import { hasFigure } from '../public/figure.js';
import { lines } from '../public/subtitle.js';

for (const [said, want] of [['Too hard', 'easier'], ['Modify this', 'easier'], ["I'm tired", 'easier'], ['Need a break', 'pause'], ["I'm tired, I need a break", 'pause'], ['Pause', 'pause'], ['ब्रेक चाहिए', 'pause'], ['Ready', 'resume'], ["I'm ready", 'resume'], ['मैं तैयार हूँ', 'resume'],
  ['How much time left?', 'time'], ['how much time do I have left', 'time'], ['Josh how much longer', 'time'], ['कितना टाइम बचा है', 'time'], ['Skip this', 'next'], ['Josh how many are left', 'ask']])
  test(`"${said}" means ${want}`, () => assert.equal(parseCommand(said)?.action, want));
for (const said of ["I'm not ready", 'my office was boring', 'I spent a long time cooking']) test(`"${said}" is not an order`, () => assert.equal(parseCommand(said), null));
test('every line works with and without a name, in both languages, and stays short', () => {
  for (const id of Object.keys(CHAT)) for (const lang of ['en', 'hi']) {
    const bare = chatLine(id, lang, { secs: 18 }), named = chatLine(id, lang, { secs: 18, name: 'Asha' });
    for (const s of [bare, named]) { assert.ok(!/[{}]|undefined|, [.?!।]/.test(s), s); assert.ok(s.split(' ').length <= 20, s); }
  }
  assert.equal(chatLine('time', 'en', { secs: 18, name: 'Asha' }), 'Just 18 seconds left, Asha. Hang in there!'); assert.equal(chatLine('time', 'en', { secs: 1 }), 'Just 1 second left. Hang in there!');
});
test('names and numbers are cleaned', () => { assert.equal(cleanName(' Asha <b>1 {secs}\n'), 'Asha b secs'); assert.equal(cleanName('आशा'), 'आशा'); assert.ok(cleanName('x'.repeat(99)).length <= 24); assert.equal(cleanName(null), ''); assert.equal(cleanSecs('1e9'), 600); assert.equal(cleanSecs('no'), 0); });
test('every move in a daily routine has a gentler version', () => {
  for (const m of new Set(Object.values(DAYS).flatMap(d => [...(d.warm ?? []), ...(d.moves ?? []), ...(d.cool ?? [])]))) { assert.ok(easyName(m)); assert.ok(LINES['easy_' + m], m); assert.ok(hasFigure('easy_' + m), m); }
});
test('the subtitle keeps every word, a line at a time', () => { const s = "I've got you, Asha, clock's paused. How are you holding up?"; assert.equal(lines(s, 24).join(' '), s); assert.ok(lines(s, 24).every(l => l.length <= 24)); });
