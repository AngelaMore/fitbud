// All Sarvam calls live here. The key stays on the server and never reaches a phone.
import WebSocket from 'ws';
import { HttpsProxyAgent } from 'https-proxy-agent';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { LIBRARY } from './public/library.js';
import { LANGS, translated } from './public/langs.js';
import { untag, writtenIn } from './tongue.js';

const KEY = process.env.SARVAM_API_KEY || '';
// SARVAM_BASE is only for tests, which point it at a stand-in on this machine.
const BASE = process.env.SARVAM_BASE || 'https://api.sarvam.ai';
export const enabled = () => Boolean(KEY);
// Rupees, from docs.sarvam.ai/api/getting-started/pricing in December 2026, with 18% GST. A letter costs the same to speak and to translate.
export const PRICE = { second: 0.49 / 60 * 1.18, letter: 2 / 1000 * 1.18, answer: 0.02 };
export const CODES = Object.fromEntries(Object.keys(LANGS).map(l => [l, l + '-IN']));
// Each coach has one voice for every language, so they stay one person. Both are companion voices, made for talking with someone: the ads voice Josh had before sounded like an announcer. The voices were made for Hindi and English, so listen to the others before relying on them.
const VOICE = process.env.SARVAM_VOICE || 'bulbul:v4-flash';
// pace is 0.5 to 2 and temperature, how lively it is, 0.01 to 1. soft is for bad days, walks and pain, where nobody wants to be cheered at.
export const VOICES = {
  josh: { speaker: process.env.SARVAM_SPEAKER || 'shubh_enhi_companion', bright: { pace: 1.12, temperature: 0.9 }, soft: { pace: 1, temperature: 0.7 } },
  her: { speaker: process.env.SARVAM_SPEAKER_HER || 'ishita_enhi_companion', bright: { pace: 0.93, temperature: 0.7 }, soft: { pace: 0.88, temperature: 0.6 } }
};
export const manner = ({ coach = 'josh', soft = false } = {}) => { const v = VOICES[coach]; return { speaker: v.speaker, ...v[soft ? 'soft' : 'bright'] }; };
export const isSoft = id => /^(vent|walk|help|hurt|decline|plan)/.test(id);

async function post(route, body, patience = 15000) {
  const r = await fetch(`${BASE}${route}`, {
    method: 'POST', signal: AbortSignal.timeout(patience),
    headers: { 'api-subscription-key': KEY, 'content-type': 'application/json' }, body: JSON.stringify(body)
  });
  if (!r.ok) throw new Error(`Sarvam ${route} answered ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.json();
}

// how is { coach, soft }.
export async function speak(text, lang, how, extra = {}) {
  const j = await post('/text-to-speech', { text, language_code: CODES[lang], model: VOICE, ...manner(how), output_audio_codec: 'mp3', ...extra });
  return Buffer.from(j.audios[0], 'base64');
}

// Everything made by Sarvam is kept on disk under a name taken from its words, so nothing is paid for twice.
const making = new Map();
async function once(dir, key, ending, make) {
  const file = path.join(dir, createHash('sha256').update(key).digest('hex') + ending);
  try { return await readFile(file); } catch {}
  if (!making.has(file)) making.set(file, (async () => {
    const made = await make();
    await mkdir(dir, { recursive: true });
    await writeFile(file, made);
    return made;
  })().finally(() => making.delete(file)));
  return making.get(file);
}
// pay(rupees) is told what each new piece costs, before it is made, and may refuse by throwing.
const free = () => {};
export const speakCached = (text, lang, dir, pay = free, how) => once(dir, `${VOICE}|${Object.values(manner(how)).join('|')}|${lang}|${text}`, '.mp3', () => { pay(PRICE.letter * text.length); return speak(text, lang, how); });

// Josh's own lines in the user's language: written by hand if there is one, otherwise translated and kept. tr is an English version that is safer to translate.
const TRANSLATE = 'sarvam-translate:v1';
export async function lineIn(line, lang, dir, pay = free, coach = 'josh') {
  if (line[lang]) return line[lang];
  const text = line.tr ?? line.en;
  return (await once(dir, `${TRANSLATE}|${lang}|${coach === 'her' ? 'her|' : ''}${text}`, '.txt', async () => {
    pay(PRICE.letter * text.length);
    const j = await post('/translate', { input: text, source_language_code: 'en-IN', target_language_code: CODES[lang], model: TRANSLATE, speaker_gender: coach === 'her' ? 'Female' : 'Male' });
    const said = j.translated_text?.trim(); if (!said) throw new Error('No translation came back');
    return Buffer.from(said);
  })).toString();
}
// What someone said, in English, so that orders and the self-harm check work in every language. Never kept on disk, unlike Josh's own lines.
export async function inEnglish(text, code) {
  const j = await post('/translate', { input: text.slice(0, 1500), source_language_code: code, target_language_code: 'en-IN', model: TRANSLATE }, 4000); // someone is waiting
  const said = j.translated_text?.trim(); if (!said) throw new Error('No translation came back');
  return said;
}
const replyIn = (lang, coach = 'josh') => lang === 'en' ? 'simple English' : `simple spoken ${LANGS[lang][0]} in ${lang === 'hi' ? 'Devanagari' : 'its own script'}, with wording about the user that fits any gender, and ${coach === 'her' ? "a woman's" : "a man's"} verb forms about yourself`;
// Who is talking, and how. On bad days both are gentle.
const WHO = { josh: 'Josh', her: 'Shanti' };
const MANNER = {
  josh: 'You are full of energy: upbeat, quick and playful, like a friend cheering beside them in the living room. Never robotic, never shouting, and never pushing through pain.',
  her: 'You are calm and soothing: soft, unhurried words, like a kind yoga teacher. Speak of breath and ease. Never use exclamation marks, slang or hype.'
};

const FACTS = now => `Right now: ${now.move}${now.easier ? ' (the easier version)' : ''}${now.paused ? ', and the clock is paused' : ''}. After this one, ${now.movesLeft} moves are left, and the workout ends in about ${now.minutesLeft} minutes.${now.reps == null ? '' : ` Their camera has counted ${now.reps}${now.goal ? ` of ${now.goal}` : ''} of this move so far.${now.goal ? ' This set ends at that number, not by the clock, so there is no hurry.' : ''} You only get that number, not the picture.`} Use only these facts about the workout.`;
// With a physio's plan Josh may only repeat what is in it.
export const PHYSIO = (s, coach = 'josh') => `You are ${WHO[coach]}, a calm, kind helper reading out a plan written by the user's physiotherapist. The whole plan, as data: ${JSON.stringify(s.items.map(i => ({ name: i.name, instructions: i.how || LIBRARY[i.ex]?.how.en, note: i.note || undefined, sets: i.sets, [i.kind === 'hold' ? 'hold_seconds' : 'reps']: i.amount, rest_seconds: i.rest })))}. The user is on exercise ${s.item + 1} of ${s.items.length}, set ${s.set}${s.phase === 'rest' ? ', resting before it' : ''}. Use only these facts. Never suggest, add, change or replace an exercise, reps, sets or rest. If asked for anything else, say to ask their physio. For pain or illness, say to stop and contact their physio.`;

export async function askPhysio(question, lang, session, coach = 'josh') {
  const j = await post('/v1/chat/completions', {
    model: 'sarvam-105b', max_tokens: 120, temperature: 0.3, reasoning_effort: null, // thinking first takes seconds, too slow mid-plank
    messages: [
      { role: 'system', content: `${PHYSIO(session, coach)} Reply in ${replyIn(lang, coach)}, one sentence, at most 18 words. Never comment on weight or looks. Never give medical advice: for pain or illness, say to stop and see a doctor.` },
      { role: 'user', content: question }
    ]
  });
  const said = j.choices?.[0]?.message?.content?.trim();
  if (!said) throw new Error('The coach had no answer');
  return said.slice(0, 240);
}

// Bad days and walks. The user is talking to a coach, not a counsellor, and anything heavier goes to a real helpline.
const TALK = {
  vent: o => `You are ${WHO[o.coach]}, a warm${o.coach === 'her' ? ', calm' : ''} workout coach on a voice call. The user had an ordinary bad day and is telling you about it. Show that you listened: say back what was hard, in plain words. ${o.offer ? 'Do not ask a question and do not mention a walk: you suggest one right after this.' : 'You may ask one small question. Do not push a walk or exercise.'}`,
  walk: o => `You are ${WHO[o.coach]}, a warm, ${o.coach === 'her' ? 'calm and soothing' : 'playful'} workout coach keeping the user company by voice while they walk. About ${o.minutesLeft} minutes are left. Chat about whatever they bring up, and answer their questions. If you are not sure of a fact, say so. If they feel pain, dizzy or breathless, tell them to stop and sit down, and to see a doctor if it doesn't pass.`,
  workout: o => `You are ${WHO[o.coach]}, a workout coach chatting with the user by voice while they exercise. ${MANNER[o.coach]} ${o.now.name ? `The user's name is ${o.now.name}. Use it now and then, not every time. ` : ''}${FACTS(o.now)} Answer what they said first, like a friend beside them. Never push them to go on through pain or tiredness: rest is always fine. Now and then ask one small, easy question. If they feel pain, dizzy or breathless, tell them to stop, and to see a doctor if it doesn't pass.`
};
// The coach follows people from one language to another, and the mood follows theirs.
const FOLLOW = (lang, coach) => `They just spoke ${LANGS[lang][0]}. Answer in ${replyIn(lang, coach)}, even if earlier messages were in another language, unless this last message asks you to speak a different one. Match how they feel, going by their words: be happy with them when they are happy, and soft with them when they are low. Never sound cheerful about something that hurts them, and keep your own manner of speaking. First judge how their last message feels and write it as one tag: [gentle] sad, hurt or lonely; [calm] angry, stressed or worried; [steady] tired, sleepy or struggling; [bright] happy, proud or excited; [warm] only if none of these fits. Then answer in that mood. Example of the form: [calm] Your answer here.`;
// Gives { text, lang, mood }.
export async function chat({ mode, history, offer, minutesLeft, now }, lang, coach = 'josh') {
  const j = await post('/v1/chat/completions', {
    model: 'sarvam-105b', max_tokens: 200, temperature: 0.5, reasoning_effort: null,
    messages: [
      { role: 'system', content: `${TALK[mode]({ offer, minutesLeft, now, coach })} ${FOLLOW(lang, coach)} Keep the answer to ${mode === 'workout' && (now.resting || now.paused) ? 'one or two short sentences, at most 24 words. They are resting, so be a little warmer and more curious' : mode === 'workout' ? 'one short sentence, at most 16 words, because they are out of breath' : 'one or two short sentences, at most 30 words'}. Your answer is read aloud, so write the way people really talk: everyday words, contractions, commas where you would pause, and a small "oh" or "hmm" when it comes naturally, not every time, in the same script as the rest. No emoji, lists or stage directions. Do not lecture, diagnose, or give medical advice. Never comment on weight or looks. If asked, say you are an AI coach. If anything the user says suggests self-harm, suicide, abuse or danger, reply with only the word HELP.` },
      ...history
    ]
  });
  const said = j.choices?.[0]?.message?.content?.trim();
  const { text, mood } = untag(said ?? '');
  if (!text) throw new Error('The coach had no answer');
  return { text: text.slice(0, 400), lang: writtenIn(text, lang), mood };
}

const KEYTERMS = {
  en: ['pause', 'stop', 'start', 'next', 'skip', 'easier', "I'm tired", 'Josh', 'Shanti', 'not today', 'three minutes'],
  hi: ['रुको', 'शुरू', 'अगला', 'थक गया', 'थक गई', 'आसान', 'जोश', 'शांति', 'आज नहीं', 'तीन मिनट', 'pause', 'next', 'start']
};
// Saaras works out the language of every sentence by itself, so people can switch at any moment. lang is the one they chose.
// For the nine translated languages it hands back English, so commands and the self-harm check work there too.
// onFinal gets the words and { language, confidence }.
export function listen(lang, { onFinal, onPartial, onClose }) {
  const q = new URLSearchParams({
    model: 'saaras:v4', language_code: 'auto', mode: translated(lang) ? 'translate' : 'codemix', stream_type: 'fast',
    encoding: 'linear16', sample_rate: '16000', silence_duration_ms: '500', keyterms: JSON.stringify(translated(lang) ? KEYTERMS.en : [...new Set([...KEYTERMS.en, ...KEYTERMS.hi])])
  });
  const proxy = BASE.startsWith('https') && process.env.HTTPS_PROXY;
  const ws = new WebSocket(`${BASE.replace(/^http/, 'ws')}/speech-to-text-realtime/ws?${q}`, { headers: { 'api-subscription-key': KEY }, ...(proxy ? { agent: new HttpsProxyAgent(proxy) } : {}) });
  const waiting = []; let spoken = null; // a partial is always in the language that was spoken, a final may be the translation
  ws.on('open', () => { for (const b of waiting.splice(0)) ws.send(b); });
  ws.on('message', d => {
    let m; try { m = JSON.parse(d); } catch { return; }
    const kind = m.event || m.type;
    const text = m.text ?? m.transcript ?? '';
    if (kind === 'transcript.final') { const language = translated(lang) && /^en/i.test(m.language ?? 'en') ? spoken ?? m.language : m.language; spoken = null; onFinal(text, { language, confidence: m.language_confidence }); }
    if (kind === 'transcript.partial' && text.trim()) { spoken = m.language ?? spoken; onPartial?.(); }
    if (kind === 'error') console.error('Sarvam listening error:', m.code, m.message);
  });
  ws.on('error', e => console.error('Sarvam listening failed:', e.message));
  ws.on('close', code => onClose?.(code));
  return {
    audio(buf) { if (ws.readyState === 1) ws.send(buf); else if (ws.readyState === 0 && waiting.length < 50) waiting.push(buf); },
    end() { if (ws.readyState === 1) ws.send(JSON.stringify({ event: 'end' })); setTimeout(() => ws.close(), 1500).unref(); }
  };
}
