// Which language someone just spoke, which one an answer is written in, and how that answer should sound.
import { LANGS } from './public/langs.js';

// Close enough to be understood, for languages people speak that Josh has no voice for.
const NEAR = { ur: 'hi', mai: 'hi', doi: 'hi', kok: 'mr', or: 'od' };
export function tongue(code) {
  const c = String(code ?? '').toLowerCase().split('-')[0], l = NEAR[c] ?? c;
  return Object.hasOwn(LANGS, l) ? l : null;
}
// The language of a sentence, going by Sarvam's guess and then by the letters: Tamil letters are Tamil, whatever the guess was.
export const saidIn = (language, text) => { const l = tongue(language), w = writtenIn(text, l); return !w || w === 'en' ? l : w; };
// The language to answer in. now is the one in use. One word in Latin letters is not enough to leave it, because "next" and "pause" are said in every language.
// Nor is a doubtful guess, unless there are three words or more in letters of their own. Letters can't tell Hindi from Marathi, so between those two the guess has to be a good one.
export function heardIn({ language, confidence, text }, now) {
  const l = saidIn(language, text); if (!language || !l || l === now || /^\W*[a-z]+\W*$/i.test(text)) return now;
  const alike = [l, now].every(x => x === 'hi' || x === 'mr'), sure = !alike && writtenIn(text, l) !== 'en' && text.trim().split(/\s+/).length >= 3;
  return sure || (tongue(language) === l && (confidence ?? 1) >= 0.6) ? l : now;
}

const SCRIPTS = { bn: /[\u0980-\u09ff]/g, pa: /[\u0a00-\u0a7f]/g, gu: /[\u0a80-\u0aff]/g, od: /[\u0b00-\u0b7f]/g, ta: /[\u0b80-\u0bff]/g, te: /[\u0c00-\u0c7f]/g, kn: /[\u0c80-\u0cff]/g, ml: /[\u0d00-\u0d7f]/g, hi: /[\u0900-\u097f]/g };
// The letters say which voice can read a text aloud, even if the model answered in another language than it was told to.
export function writtenIn(text, meant) {
  const count = Object.entries(SCRIPTS).map(([l, re]) => [text.match(re)?.length ?? 0, l]).sort((a, b) => b[0] - a[0])[0];
  if (count[0] <= (text.match(/[a-z]/gi)?.length ?? 0) / 2) return /[a-z]/i.test(text) ? 'en' : meant;
  return count[1] === 'hi' && meant === 'mr' ? 'mr' : count[1]; // Hindi and Marathi share their letters
}

// How an answer sounds, as small changes to the coach's own voice: [speed, liveliness].
export const MOODS = {
  gentle: [0.9, -0.15],  // sad, hurt or lonely
  calm: [0.92, -0.2],    // stressed, angry or worried
  steady: [0.97, 0],     // tired or struggling
  warm: [1, 0],          // nothing special
  bright: [1.07, 0.2]    // happy, proud or excited
};
const within = (n, low, high) => Math.round(Math.min(high, Math.max(low, n)) * 100) / 100;
export function sound(mood, { pace = 1, temperature = 0.6, ...rest } = {}) {
  const [speed, life] = MOODS[mood] ?? MOODS.warm;
  return { ...rest, pace: within(pace * speed, 0.5, 2), temperature: within(temperature + life, 0.01, 1) };
}
// The model starts with its mood, like "[gentle] That sounds hard.", and now and then adds more. Nothing short in brackets is shown or read aloud.
export function untag(said) {
  const TAG = /\[([^\]]{0,40})\]\s*/g, words = [...said.matchAll(TAG)].flatMap(m => m[1].toLowerCase().match(/[a-z]+/g) ?? []);
  return { text: said.replace(TAG, '').trim().replace(/^[a-z]/, c => c.toUpperCase()), mood: words.find(w => Object.hasOwn(MOODS, w)) ?? 'warm' };
}
