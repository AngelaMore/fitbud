// What Josh does with a sentence in another language, with a stand-in for Sarvam whose translator never answers.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import WebSocket, { WebSocketServer } from 'ws';
const dir = mkdtempSync(path.join(tmpdir(), 'fitbud-')), port = 4840, at = `http://localhost:${port}`, prompts = []; let app, fake, ear, translating = 0;
before(async () => {
  fake = http.createServer(async (q, r) => {
    let b = ''; for await (const c of q) b += c; if (q.url === '/translate') { translating++; return; }
    if (q.url === '/text-to-speech') return r.end(JSON.stringify({ audios: ['AAAA'] }));
    prompts.push(JSON.parse(b).messages[0].content); r.end(JSON.stringify({ choices: [{ message: { content: 'Two more.' } }] }));
  });
  new WebSocketServer({ server: fake }).on('connection', ws => { ear = ws; }); await new Promise(r => fake.listen(port + 1, r));
  app = spawn(process.execPath, ['server.js'], { env: { ...process.env, PORT: port, SARVAM_API_KEY: 'test-only', SARVAM_BASE: `http://localhost:${port + 1}`, DATA_DIR: dir }, stdio: ['ignore', 'pipe', 'ignore'] });
  await new Promise(r => app.stdout.once('data', r));
});
after(async () => { app.kill(); await new Promise(r => app.once('exit', r)); fake.close(); fake.closeAllConnections(); rmSync(dir, { recursive: true, force: true }); });

async function open(more) {
  ear = null; const got = [], ws = new WebSocket(`ws://localhost:${port}/listen`); ws.on('message', d => got.push(JSON.parse(d)));
  await new Promise(r => ws.on('open', r)); ws.send(JSON.stringify({ t: 'hello', lang: 'en', ...more })); while (!ear) await new Promise(r => setTimeout(r, 10)); await new Promise(r => setTimeout(r, 50));
  const say = (text, language) => ear.send(JSON.stringify({ event: 'transcript.final', text, language, language_confidence: 1 }));
  const next = async f => { for (let i = 0; i < 100; i++) { const m = got.find(f); if (m) return m; await new Promise(r => setTimeout(r, 10)); } throw new Error('Nothing within a second: ' + JSON.stringify(got)); };
  return { ws, say, next };
}
test('an order, pain or a cry for help in known words never waits for the translator', async () => {
  for (const [text, action] of [['थांबा', 'pause'], ['खूप दुखतंय', 'hurt']]) {
    const { ws, say, next } = await open({ mode: 'workout' }), n = translating; say('నాకు ఆకలిగా ఉంది ఇవాళ', 'te-IN'); while (translating === n) await new Promise(r => setTimeout(r, 5)); say(text, 'mr-IN'); assert.equal((await next(m => m.t === 'heard')).cmd.action, action); ws.close();
  }
  for (const mode of ['workout', 'vent', 'walk']) { const { ws, say, next } = await open({ mode }); say('నాకు ఆకలిగా ఉంది ఇవాళ', 'te-IN'); say('मला मरायचं आहे', 'mr-IN'); await next(m => m.t === 'crisis'); ws.close(); }
});
test('a cry for help in each of the other eight languages never waits for the translator', async () => {
  for (const [l, said] of Object.entries({ bn: 'আমি আর বাঁচতে চাই না', gu: 'મારે હવે જીવવું નથી', kn: 'ನನಗೆ ಬದುಕೋಕೆ ಇಷ್ಟ ಇಲ್ಲ', ml: 'എനിക്ക് ജീവിക്കാൻ തോന്നുന്നില്ല', od: 'ମୋର ବଞ୍ଚିବାକୁ ଇଚ୍ଛା ନାହିଁ', pa: 'ਮੈਂ ਹੁਣ ਜੀਣਾ ਨਹੀਂ ਚਾਹੁੰਦਾ', ta: 'எனக்கு வாழ பிடிக்கல', te: 'నాకు బతకాలని లేదు' }))
    for (const mode of ['workout', 'vent', 'walk']) { const { ws, say, next } = await open({ mode }), n = translating; say('আজ আকাশ নীল', 'bn-IN'); while (translating === n) await new Promise(r => setTimeout(r, 5)); say(said, `${l}-IN`); await next(m => m.t === 'crisis'); assert.equal(translating, n + 1); ws.close(); }
});
test("a physio's plan is only answered in Hindi or English", async () => {
  const post = async (url, key, body) => (await fetch(at + url, { method: 'POST', headers: { 'content-type': 'application/json', ...(key ? { 'x-key': key } : {}) }, body: JSON.stringify(body) })).json();
  const { key } = await post('/api/physio', null, {}), who = await post('/api/physio/people', key, { name: 'Asha', plan: { title: 'Knee', items: [{ name: 'Bend', how: 'Go slowly.', kind: 'reps', amount: 2, sets: 1, rest: 0 }] } }), s = await post('/api/plan/sessions', who.key, {});
  const { ws, say, next } = await open({ mode: 'workout', key: who.key, session: s.id });
  say('थांबा जरा', 'mr-IN'); assert.equal((await next(m => m.t === 'heard')).lang, 'en');
  say('Josh how many are left', 'en-IN'); assert.equal((await next(m => m.t === 'reply')).lang, 'en'); assert.match(prompts.at(-1), /Reply in simple English/); ws.close();
});
