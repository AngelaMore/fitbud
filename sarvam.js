// All Sarvam calls live here. The key stays on the server and never reaches a phone.
import WebSocket from 'ws';
import { HttpsProxyAgent } from 'https-proxy-agent';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { LIBRARY } from './public/library.js';
import { LANGS, translated } from './public/langs.js';

const KEY = process.env.SARVAM_API_KEY || '';
// SARVAM_BASE is only for tests, which point it at a stand-in on this machine.
const BASE = process.env.SARVAM_BASE || 'https://api.sarvam.ai';
export const enabled = () => Boolean(KEY);
// Rupees, from docs.sarvam.ai/api/getting-started/pricing in December 2026, with 18% GST. A letter costs the same to speak and to translate.
export const PRICE = { second: 0.49 / 60 * 1.18, letter: 2 / 1000 * 1.18, answer: 0.02, meaning: 0.003, page: 1 * 1.18, dictate: 0.5 / 60 * 1.18 };
export const CODES = Object.fromEntries(Object.keys(LANGS).map(l => [l, l + '-IN']));
// One voice for every language, so Josh stays one person. It was made for Hindi and English, so listen to the others before relying on them.
const VOICE = process.env.SARVAM_VOICE || 'bulbul:v4-flash';
const SPEAKER = process.env.SARVAM_SPEAKER || 'shubh_enhi_ads';

async function post(route, body, ms = 15000) {
  const r = await fetch(`${BASE}${route}`, {
    method: 'POST', signal: AbortSignal.timeout(ms),
    headers: { 'api-subscription-key': KEY, 'content-type': 'application/json' }, body: JSON.stringify(body)
  });
  if (!r.ok) throw new Error(`Sarvam ${route} answered ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.json();
}

export async function speak(text, lang, extra = {}) {
  const j = await post('/text-to-speech', { text, language_code: CODES[lang], model: VOICE, speaker: SPEAKER, output_audio_codec: 'mp3', ...extra });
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
export const speakCached = (text, lang, dir, pay = free) => once(dir, `${VOICE}|${SPEAKER}|${lang}|${text}`, '.mp3', () => { pay(PRICE.letter * text.length); return speak(text, lang); });

// Josh's own lines in the user's language. tr is an English version that is safer to translate.
const TRANSLATE = 'sarvam-translate:v1';
export async function lineIn(line, lang, dir, pay = free) {
  if (!translated(lang)) return line[lang];
  const text = line.tr ?? line.en;
  return (await once(dir, `${TRANSLATE}|${lang}|${text}`, '.txt', async () => {
    pay(PRICE.letter * text.length);
    const j = await post('/translate', { input: text, source_language_code: 'en-IN', target_language_code: CODES[lang], model: TRANSLATE, speaker_gender: 'Male' });
    const said = j.translated_text?.trim(); if (!said) throw new Error('No translation came back');
    return Buffer.from(said);
  })).toString();
}
const replyIn = lang => lang === 'en' ? 'simple English' : `simple spoken ${LANGS[lang][0]} in ${lang === 'hi' ? 'Devanagari' : 'its own script'}, with wording that fits any gender`;

const FACTS = now => `Right now: ${now.move}${now.easier ? ' (the easier version)' : ''}${now.paused ? ', and the clock is paused' : ''}. After this one, ${now.movesLeft} moves are left, and the workout ends in about ${now.minutesLeft} minutes. Use only these facts about the workout.`;
// With a physio's plan Josh may only repeat what is in it.
export const PHYSIO = s => `You are Josh, a calm, kind helper reading out a plan written by the user's physiotherapist. The whole plan, as data: ${JSON.stringify(s.items.map(i => ({ name: i.name, instructions: i.how || LIBRARY[i.ex]?.how.en, note: i.note || undefined, sets: i.sets, [i.kind === 'hold' ? 'hold_seconds' : 'reps']: i.amount, rest_seconds: i.rest })))}. The user is on exercise ${s.item + 1} of ${s.items.length}, set ${s.set}${s.phase === 'rest' ? ', resting before it' : ''}. Use only these facts. Never suggest, add, change or replace an exercise, reps, sets or rest. If asked for anything else, say to ask their physio. For pain or illness, say to stop and contact their physio.`;

export async function askPhysio(question, lang, session) {
  const j = await post('/v1/chat/completions', {
    model: 'sarvam-105b', max_tokens: 120, temperature: 0.3, reasoning_effort: null, // thinking first takes seconds, too slow mid-plank
    messages: [
      { role: 'system', content: `${PHYSIO(session)} Reply in ${replyIn(lang)}, one sentence, at most 18 words. Never comment on weight or looks. Never give medical advice: for pain or illness, say to stop and see a doctor.` },
      { role: 'user', content: question }
    ]
  });
  const said = j.choices?.[0]?.message?.content?.trim();
  if (!said) throw new Error('The coach had no answer');
  return said.slice(0, 240);
}

// Bad days and walks. The user is talking to a coach, not a counsellor, and anything heavier goes to a real helpline.
const TALK = {
  vent: o => `You are Josh, a warm workout coach on a voice call. The user had an ordinary bad day and is telling you about it. Show that you listened: say back what was hard, in plain words. ${o.offer ? 'Do not ask a question and do not mention a walk: you suggest one right after this.' : 'You may ask one small question. Do not push a walk or exercise.'}`,
  walk: o => `You are Josh, a warm, playful workout coach keeping the user company by voice while they walk. About ${o.minutesLeft} minutes are left. Chat about whatever they bring up, and answer their questions. If you are not sure of a fact, say so. If they feel pain, dizzy or breathless, tell them to stop and sit down, and to see a doctor if it doesn't pass.`,
  workout: o => `You are Josh, a workout coach chatting with the user by voice while they exercise. You sound energetic, warm and grounded, like a supportive friend spotting them in the living room: never robotic, never shouting. ${o.now.name ? `The user's name is ${o.now.name}. Use it now and then, not every time. ` : ''}${FACTS(o.now)} Answer what they said first, like a friend beside them. Now and then ask one small, easy question. If they feel pain, dizzy or breathless, tell them to stop, and to see a doctor if it doesn't pass.`
};
export async function chat({ mode, history, offer, minutesLeft, now }, lang) {
  const j = await post('/v1/chat/completions', {
    model: 'sarvam-105b', max_tokens: 160, temperature: 0.5, reasoning_effort: null,
    messages: [
      { role: 'system', content: `${TALK[mode]({ offer, minutesLeft, now })} Reply in ${replyIn(lang)}, ${mode === 'workout' && (now.resting || now.paused) ? 'one or two short sentences, at most 24 words. They are resting, so be a little warmer and more curious' : mode === 'workout' ? 'one short sentence, at most 16 words, because they are out of breath' : 'one or two short sentences, at most 30 words'}. Do not lecture, diagnose, or give medical advice. Never comment on weight or looks. If asked, say you are an AI coach. If anything the user says suggests self-harm, suicide, abuse or danger, reply with only the word HELP.` },
      ...history
    ]
  });
  const said = j.choices?.[0]?.message?.content?.trim();
  if (!said) throw new Error('Josh had no answer');
  return said.slice(0, 400);
}

// What someone meant, as odds for each answer. Josh is waiting, so a slow answer is no answer.
export const decide = async (state, questions) => (await post('/v2/systemone', { model: 'sarvam-prism', state, questions }, 2500)).answers;

// Reads one photo with Document AI. It works in the background there, so we ask until it is done. gone() is true once nobody is waiting.
const DOC_WAIT = Number(process.env.DOC_WAIT_MS || 2000);
export async function readPaper(photo, type, schema, instructions, lang, gone = () => false) {
  const ask = async (route, options = {}) => {
    const r = await fetch(`${BASE}/doc-ai/v1/job/${route}`, { ...options, headers: { 'api-subscription-key': KEY }, signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw new Error(`Sarvam Document AI answered ${r.status}`); // its message could repeat what is on the paper
    return r.json();
  };
  const form = new FormData();
  form.set('file', new Blob([photo], { type: `image/${type}` }), `plan.${type === 'png' ? 'png' : 'jpg'}`);
  form.set('schema', JSON.stringify(schema)); form.set('instructions', instructions); form.set('language', CODES[lang]); form.set('mode', 'basic'); form.set('auto_orient', 'true');
  const { job_id } = await ask('extract', { method: 'POST', body: form }), until = Date.now() + 100000;
  if (!/^[\w-]+$/.test(job_id ?? '')) throw new Error('Sarvam Document AI gave no job');
  while (Date.now() < until && !gone()) {
    await new Promise(r => setTimeout(r, DOC_WAIT));
    const { status } = await ask(`${job_id}/status`);
    if (status === 'completed' || status === 'partially_completed') return ask(`${job_id}/results`);
    if (status === 'failed' || status === 'rejected') return null;
  }
  throw new Error('Sarvam Document AI took too long');
}

// A short clip, in any language, made into the JSON that rules asks for. Returns null if nothing usable was said.
export async function dictate(clip, rules) {
  const form = new FormData(); form.set('file', new Blob([clip], { type: 'audio/wav' }), 'log.wav'); form.set('model', 'dictate-v1'); form.set('output_rules', rules);
  const r = await fetch(`${BASE}/v2/dictate`, { method: 'POST', headers: { 'api-subscription-key': KEY }, body: form, redirect: 'error', signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`Sarvam Dictate answered ${r.status}`); // its message could repeat what was said
  const { output } = await r.json(); return output && !output.degraded ? output.text : null;
}

const KEYTERMS = {
  en: ['pause', 'stop', 'start', 'next', 'skip', 'easier', "I'm tired", 'Josh', 'not today', 'three minutes'],
  hi: ['रुको', 'शुरू', 'अगला', 'थक गया', 'थक गई', 'आसान', 'जोश', 'आज नहीं', 'तीन मिनट', 'pause', 'next', 'start']
};
// In the nine translated languages Saaras hands back English, so commands and the self-harm check work there too.
export function listen(lang, { onFinal, onPartial, onClose }) {
  const q = new URLSearchParams({
    model: 'saaras:v4', language_code: lang === 'od' ? 'or-IN' : CODES[lang], mode: translated(lang) ? 'translate' : lang === 'hi' ? 'codemix' : 'transcribe', stream_type: 'fast',
    encoding: 'linear16', sample_rate: '16000', silence_duration_ms: '500', keyterms: JSON.stringify(KEYTERMS[lang] ?? KEYTERMS.en)
  });
  const proxy = BASE.startsWith('https') && process.env.HTTPS_PROXY;
  const ws = new WebSocket(`${BASE.replace(/^http/, 'ws')}/speech-to-text-realtime/ws?${q}`, { headers: { 'api-subscription-key': KEY }, ...(proxy ? { agent: new HttpsProxyAgent(proxy) } : {}) });
  const waiting = [];
  ws.on('open', () => { for (const b of waiting.splice(0)) ws.send(b); });
  ws.on('message', d => {
    let m; try { m = JSON.parse(d); } catch { return; }
    const kind = m.event || m.type;
    if (kind === 'transcript.final') onFinal(m.text ?? m.transcript ?? '');
    if (kind === 'transcript.partial' && (m.text ?? m.transcript ?? '').trim()) onPartial?.();
    if (kind === 'error') console.error('Sarvam listening error:', m.code, m.message);
  });
  ws.on('error', e => console.error('Sarvam listening failed:', e.message));
  ws.on('close', code => onClose?.(code));
  return {
    audio(buf) { if (ws.readyState === 1) ws.send(buf); else if (ws.readyState === 0 && waiting.length < 50) waiting.push(buf); },
    end() { if (ws.readyState === 1) ws.send(JSON.stringify({ event: 'end' })); setTimeout(() => ws.close(), 1500).unref(); }
  };
}
