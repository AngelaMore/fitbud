// Measures how well real Sarvam speech recognition hears commands over breathing and music. Uses credits (a few rupees).
// The voices are Sarvam's own, so treat the result as a first check: real people out of breath are harder.
import { speak, listen, enabled } from '../sarvam.js';
import { parseCommand } from '../commands.js';
if (!enabled()) { console.error('Set SARVAM_API_KEY first.'); process.exit(1); }
const SAY = { hi: [['रुको', 'pause'], ['शुरू करो', 'resume'], ['अगला', 'next'], ['मैं थक गया', 'easier'], ['बहुत दर्द हो रहा है', 'hurt'], ['एक दो तीन चार', undefined]], en: [['pause', 'pause'], ['start', 'resume'], ['next', 'next'], ["I'm tired", 'easier'], ['my back hurts', 'hurt'], ['one two three four', undefined]] };
const RATE = 16000, rms = a => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length);
const NOISE = {
  quiet: () => 0,
  breathing: (() => { let y = 0; return i => { y = 0.6 * y + 0.4 * (Math.random() * 2 - 1); return y * Math.max(0, Math.sin(2 * Math.PI * i / (RATE * 1.6))); }; })(),
  music: i => { const t = i / RATE, b = t % 0.5; return 0.7 * Math.sin(2 * Math.PI * 60 * t) * Math.exp(-b * 9) + 0.25 * Math.sin(2 * Math.PI * [220, 262, 330, 392][Math.floor(t * 2) % 4] * t) + 0.15 * (Math.random() * 2 - 1) * Math.exp(-((t + 0.25) % 0.5) * 30); }
};
async function one(lang, pcm, noise, gapDb) {
  const pad = RATE * 0.8, n = pad + pcm.length + RATE * 1.6, bed = Float64Array.from({ length: n }, (_, i) => NOISE[noise](i));
  const gain = noise === 'quiet' ? 0 : rms(pcm) / rms(bed) / 10 ** (gapDb / 20);
  const mix = Int16Array.from(bed, (v, i) => Math.max(-32768, Math.min(32767, v * gain + (pcm[i - pad] ?? 0))));
  const heard = []; let at = 0;
  const ear = listen(lang, { onFinal: t => { if (t) { heard.push(t); at ||= performance.now(); } } });
  const t0 = performance.now(), spoke = t0 + (pad + pcm.length) / RATE * 1000;
  for (let i = 0; i < n; i += 1600) { ear.audio(Buffer.from(mix.slice(i, i + 1600).buffer)); await new Promise(r => setTimeout(r, Math.max(0, t0 + (i + 1600) / 16 - performance.now()))); }
  ear.end(); await new Promise(r => setTimeout(r, 1600));
  return { heard: heard.join(' | '), action: heard.map(parseCommand).find(Boolean)?.action, ms: at ? Math.round(at - spoke) : null };
}
const jobs = [];
for (const lang of ['hi', 'en']) for (const [say, want] of SAY[lang]) {
  const pcm = await speak(say, lang, {}, { output_audio_codec: 'linear16', speech_sample_rate: 16000 }).then(b => new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~1))));
  for (const [noise, db] of [['quiet', 0], ['breathing', 5], ['music', 10], ['music', 3]]) jobs.push({ lang, say, want, noise, db, pcm });
}
const rows = [];
await Promise.all(Array.from({ length: 4 }, async () => { for (let j; (j = jobs.shift());) { const r = await one(j.lang, j.pcm, j.noise, j.db); rows.push({ lang: j.lang, noise: j.noise === 'quiet' ? 'quiet' : `${j.noise} (${j.db} dB below voice)`, said: j.say, heard: r.heard, want: j.want ?? 'nothing', got: r.action ?? 'nothing', ok: r.action === j.want, ms: r.ms }); } }));
console.table(rows.sort((a, b) => a.noise.localeCompare(b.noise)));
for (const n of new Set(rows.map(r => r.noise))) { const x = rows.filter(r => r.noise === n); console.log(`${n}: ${x.filter(r => r.ok).length} of ${x.length} right`); }
const ms = rows.map(r => r.ms).filter(x => x !== null).sort((a, b) => a - b); console.log(`Typical wait after speaking: ${ms[ms.length >> 1]} ms`);
process.exit(0);
