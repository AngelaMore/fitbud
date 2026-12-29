import test from 'node:test';
import assert from 'node:assert/strict';
import { MOODS, heardIn, saidIn, sound, tongue, untag, writtenIn } from '../tongue.js';
import { Talk } from '../talk.js';
import { parseCommand } from '../commands.js';
import { worthAnswering } from '../public/smalltalk.js';

test('every code Sarvam may give finds a voice, or none', () => {
  for (const [code, want] of [['ta-IN', 'ta'], ['or-IN', 'od'], ['od-IN', 'od'], ['ur-IN', 'hi'], ['kok-IN', 'mr'], ['sat-IN', null], [undefined, null], ['constructor', null]]) assert.equal(tongue(code), want, code);
});
test('a sentence changes the language, but one English word or a doubtful guess does not', () => {
  const say = (language, text, confidence) => heardIn({ language, text, confidence }, 'en');
  assert.equal(say('ta-IN', 'எனக்கு சோர்வா இருக்கு', 0.9), 'ta'); assert.equal(say('ta-IN', 'சரி', 0.9), 'ta'); assert.equal(say('hi-IN', 'Pause.', 0.9), 'en'); assert.equal(say('ta-IN', 'சோர்வா இருக்கு', 0.3), 'en'); assert.equal(say(undefined, 'hello there'), 'en'); assert.equal(say('sat-IN', 'one two three'), 'en');
});
test('three words in their own letters settle it, whatever Sarvam guessed', () => {
  const say = (language, text, confidence, now = 'en') => heardIn({ language, text, confidence }, now), ta = 'எனக்கு சோர்வா இருக்கு', hi = 'आज बहुत थक गया';
  for (const guess of ['ta-IN', 'en-IN', 'sat-IN']) assert.equal(say(guess, ta, 0.2), 'ta', guess);
  assert.equal(say('hi-IN', hi, 0.2), 'hi'); assert.equal(say('en-IN', hi, 0.2, 'mr'), 'mr'); assert.equal(say('hi-IN', hi, 0.2, 'mr'), 'mr'); assert.equal(say('hi-IN', hi, 0.9, 'mr'), 'hi');
  assert.equal(say('en-IN', 'I am so tired', 0.2, 'ta'), 'ta'); assert.equal(say('en-IN', 'I am so tired', 0.9, 'ta'), 'en');
  assert.equal(saidIn('en-IN', 'சாகணும்'), 'ta'); assert.equal(saidIn('ta-IN', 'I am tired'), 'ta');
});
test('the letters decide which voice reads an answer', () => {
  for (const [text, meant, want] of [['ரொம்ப நல்லா பண்றீங்க!', 'en', 'ta'], ['Nice one, keep going.', 'ta', 'en'], ['छान चाललंय!', 'mr', 'mr'], ['बहुत बढ़िया!', 'ta', 'hi'], ['आज का workout बढ़िया था, keep going!', 'hi', 'hi'], ['50!', 'bn', 'bn']]) assert.equal(writtenIn(text, meant), want, text);
});
test('the mood is taken off the answer and only nudges the voice', () => {
  assert.deepEqual(untag('[gentle] That sounds hard.'), { text: 'That sounds hard.', mood: 'gentle' }); assert.deepEqual(untag('[mood: bright]\nYes!'), { text: 'Yes!', mood: 'bright' });
  assert.deepEqual(untag('[sings] La.'), { text: 'La.', mood: 'warm' }); assert.equal(untag('[calm] oh no.').text, 'Oh no.'); assert.deepEqual(untag('Plain.'), { text: 'Plain.', mood: 'warm' }); assert.equal(untag('[gentle] HELP').text, 'HELP');
  assert.deepEqual(untag('[bright] [warm] hi'), { text: 'Hi', mood: 'bright' }); assert.deepEqual(untag('Sure. [warm] hi'), { text: 'Sure. hi', mood: 'warm' });
  assert.deepEqual(sound('warm'), { pace: 1, temperature: 0.6 }); const slow = { pace: 0.85, temperature: 0.4, speaker: 'x' };
  for (const m of Object.keys(MOODS)) { const s = sound(m, slow); assert.equal(s.speaker, 'x'); assert.ok(s.pace >= 0.7 && s.pace <= 1 && s.temperature > 0 && s.temperature <= 1, m); }
  assert.ok(sound('gentle').pace < sound('warm').pace && sound('bright').pace > sound('warm').pace);
});
test('someone in danger is noticed in a language the word list does not know', () => {
  const sent = [], t = new Talk({ think: async () => 'Hi', voice: async () => Buffer.from('x'), tell: m => sent.push(m), wait: 10 });
  t.heard('நான் சாகணும்', 'I want to die', 'ta'); assert.equal(sent.at(-1).t, 'crisis');
});
test('two words are enough to talk to Josh in languages that say more in a word', () => { assert.ok(worthAnswering('சோர்வா இருக்கு', false)); assert.ok(!worthAnswering('so tired', false)); });
test('asking for rest stops the clock, in the words a translation uses', () => { for (const x of ['I need some rest.', 'मला थोडी विश्रांती हवी आहे.', 'मुझे थोड़ा आराम चाहिए']) assert.equal(parseCommand(x)?.action, 'pause', x); assert.equal(parseCommand("I don't need a rest"), null); });
