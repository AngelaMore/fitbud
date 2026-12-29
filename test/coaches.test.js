// Shanti says what Josh says, about herself, in every language written by hand.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { COACHES, SAYS_HER, aboutCoach, cleanCoach, lineBy } from '../public/coaches.js';
import { LINES } from '../public/lines.js';
import { CHAT, chatLine } from '../public/chat-lines.js';
import { WORDS } from '../public/words.js';
import { cleanData } from '../accounts.js';
import { parseCommand } from '../public/commands.js';
import { VOICES, isSoft } from '../sarvam.js';

const JOSH = /josh|जोश/i, MALE = /(रहा|ता) हूँ|ूँगा|[\u0900-\u097f]तोय/, parts = s => (s.match(/\{\w+\}/g) ?? []).sort().join();
test('no line or screen of hers names Josh, shouts, or speaks as a man', () => {
  for (const [id, line] of [...Object.entries(LINES), ...Object.entries(CHAT)]) {
    const hers = lineBy(id, line, 'her'); assert.equal(lineBy(id, line, 'josh'), line);
    for (const l of ['en', 'hi', 'mr']) { if (!line[l]) continue; assert.ok(hers[l], `${id} ${l}`); assert.doesNotMatch(hers[l], JOSH, id); assert.doesNotMatch(hers[l], MALE, id); assert.equal(parts(hers[l]), parts(line[l]), id); }
    if (CHAT[id] || /^(meet|start|call|push|done|cheer)/.test(id)) assert.ok(!Object.values(hers).join('').includes('!'), id);
  }
  for (const [en, [hi, mr]] of Object.entries(WORDS)) for (const [s, l] of [[en, 'en'], [hi, 'hi'], [mr, 'mr']]) { if (/भरपूर/.test(s) || !JOSH.test(s) || s === 'जोशीला') continue; const hers = aboutCoach(s, l, 'her'); assert.doesNotMatch(hers, JOSH); assert.equal(parts(hers), parts(s)); assert.equal(aboutCoach(s, l, 'josh'), s); }
});
test('verbs follow the speaker, and the listener stays as they were', () => {
  assert.equal(aboutCoach('Josh calls. He waits.', 'en', 'her'), 'Shanti calls. He waits.');
  assert.equal(aboutCoach(WORDS['Josh calls. You move.'][0], 'hi', 'her'), 'शांति कॉल करती है। आप कसरत करते हैं।');
  assert.match(lineBy('vent_offer', LINES.vent_offer, 'her').hi, /चलूँगी/); assert.match(lineBy('vent_deaf', LINES.vent_deaf, 'her').mr, /शकते/);
  assert.equal(chatLine('small1', 'hi', { name: 'आशा' }, 'her'), 'सुन रही हूँ, आशा। मैं यहीं साथ हूँ।');
  assert.equal(lineBy('help', LINES.help, 'her').en, LINES.help.en); assert.equal(chatLine('back', 'en', { name: 'Josh' }, 'her'), "Welcome back, Josh. Let's go on, gently.");
});
test('two voices, both quieter on bad days', () => {
  assert.deepEqual(Object.keys(VOICES), Object.keys(COACHES)); assert.notEqual(VOICES.josh.speaker, VOICES.her.speaker); assert.ok(VOICES.josh.bright.pace > 1 && VOICES.her.bright.pace < 1);
  assert.ok(isSoft('vent_open') && isSoft('help') && !isSoft('push1')); assert.equal(cleanCoach('__proto__'), 'josh'); assert.equal(cleanCoach('her'), 'her');
});
test('the choice follows the account, and both names are heard', () => {
  assert.equal(cleanData({ coach: 'her' }).coach, 'her'); assert.equal(cleanData({ coach: 'x' }).coach, undefined);
  for (const s of ['Shanti, how many are left?', 'शांति कितने बचे हैं', 'Josh, how many are left?']) assert.equal(parseCommand(s)?.action, 'ask', s);
});
test('every language with screens of its own can name Shanti', async () => {
  for (const f of readdirSync(new URL('../public/words/', import.meta.url))) {
    const lang = f.slice(0, 2), book = (await import('../public/words/' + f)).default; assert.ok(SAYS_HER.includes(lang), `${lang} is missing from coaches.js`);
    const josh = book.Josh, her = aboutCoach(josh, lang, 'her'); assert.notEqual(her, josh);
    for (const [en, s] of Object.entries(book)) if (/\bJosh\b/.test(en)) assert.ok(!aboutCoach(s, lang, 'her').includes(josh.slice(0, 3)), s);
  }
});
