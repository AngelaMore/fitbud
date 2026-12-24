// All Sarvam calls live here. The key stays on the server and never reaches a phone.
import WebSocket from 'ws';
import { HttpsProxyAgent } from 'https-proxy-agent';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const KEY = process.env.SARVAM_API_KEY || '';
// SARVAM_BASE is only for tests, which point it at a stand-in on this machine.
const BASE = process.env.SARVAM_BASE || 'https://api.sarvam.ai';
export const enabled = () => Boolean(KEY);
export const CODES = { en: 'en-IN', hi: 'hi-IN' };
// shubh_enhi_ads speaks both Hindi and English, so Josh sounds like one person in either.
const VOICE = process.env.SARVAM_VOICE || 'bulbul:v4-flash';
const SPEAKER = process.env.SARVAM_SPEAKER || 'shubh_enhi_ads';

async function post(route, body) {
  const r = await fetch(`${BASE}${route}`, {
    method: 'POST', signal: AbortSignal.timeout(15000),
    headers: { 'api-subscription-key': KEY, 'content-type': 'application/json' }, body: JSON.stringify(body)
  });
  if (!r.ok) throw new Error(`Sarvam ${route} answered ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.json();
}

export async function speak(text, lang, extra = {}) {
  const j = await post('/text-to-speech', { text, language_code: CODES[lang], model: VOICE, speaker: SPEAKER, output_audio_codec: 'mp3', ...extra });
  return Buffer.from(j.audios[0], 'base64');
}

const making = new Map();
export async function speakCached(text, lang, dir) {
  const file = path.join(dir, createHash('sha256').update(`${VOICE}|${SPEAKER}|${lang}|${text}`).digest('hex') + '.mp3');
  try { return await readFile(file); } catch {}
  if (!making.has(file)) making.set(file, (async () => {
    const audio = await speak(text, lang);
    await mkdir(dir, { recursive: true });
    await writeFile(file, audio);
    return audio;
  })().finally(() => making.delete(file)));
  return making.get(file);
}

export async function askCoach(question, lang, now) {
  const j = await post('/v1/chat/completions', {
    model: 'sarvam-105b', max_tokens: 120, temperature: 0.3, reasoning_effort: null, // thinking first takes seconds, too slow mid-plank
    messages: [
      { role: 'system', content: `You are Josh, a warm, playful workout coach speaking aloud mid-exercise. Right now: ${now.move}. After this one, ${now.movesLeft} moves are left, and the workout ends in about ${now.minutesLeft} minutes. Use only these facts about the workout. Reply in ${lang === 'hi' ? 'simple spoken Hindi in Devanagari' : 'simple English'}, one sentence, at most 18 words. Never comment on weight or looks. Never give medical advice: for pain or illness, say to stop and see a doctor.` },
      { role: 'user', content: question }
    ]
  });
  const said = j.choices?.[0]?.message?.content?.trim();
  if (!said) throw new Error('The coach had no answer');
  return said.slice(0, 240);
}

const KEYTERMS = {
  en: ['pause', 'stop', 'start', 'next', 'skip', 'easier', "I'm tired", 'Josh', 'not today', 'three minutes'],
  hi: ['रुको', 'शुरू', 'अगला', 'थक गया', 'थक गई', 'आसान', 'जोश', 'आज नहीं', 'तीन मिनट', 'pause', 'next', 'start']
};
export function listen(lang, { onFinal, onClose }) {
  const q = new URLSearchParams({
    model: 'saaras:v4', language_code: CODES[lang], mode: lang === 'hi' ? 'codemix' : 'transcribe', stream_type: 'fast',
    encoding: 'linear16', sample_rate: '16000', silence_duration_ms: '500', keyterms: JSON.stringify(KEYTERMS[lang])
  });
  const proxy = BASE.startsWith('https') && process.env.HTTPS_PROXY;
  const ws = new WebSocket(`${BASE.replace(/^http/, 'ws')}/speech-to-text-realtime/ws?${q}`, { headers: { 'api-subscription-key': KEY }, ...(proxy ? { agent: new HttpsProxyAgent(proxy) } : {}) });
  const waiting = [];
  ws.on('open', () => { for (const b of waiting.splice(0)) ws.send(b); });
  ws.on('message', d => {
    let m; try { m = JSON.parse(d); } catch { return; }
    const kind = m.event || m.type;
    if (kind === 'transcript.final') onFinal(m.text ?? m.transcript ?? '');
    if (kind === 'error') console.error('Sarvam listening error:', m.code, m.message);
  });
  ws.on('error', e => console.error('Sarvam listening failed:', e.message));
  ws.on('close', code => onClose?.(code));
  return {
    audio(buf) { if (ws.readyState === 1) ws.send(buf); else if (ws.readyState === 0 && waiting.length < 50) waiting.push(buf); },
    end() { if (ws.readyState === 1) ws.send(JSON.stringify({ event: 'end' })); setTimeout(() => ws.close(), 1500).unref(); }
  };
}
