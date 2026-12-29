// The real app in Chrome, talking to a local stand-in for Sarvam, so no credits are spent.
import http from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import { chromium } from 'playwright-core';

// A plain tone as a WAV file, used both as the microphone and as Josh's voice.
function tone(hz, secs, rate) {
  const n = Math.round(secs * rate), b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(4096 * Math.sin(2 * Math.PI * hz * i / rate)), 44 + i * 2);
  return b;
}
const CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync);

// voice: false starts the app without a Sarvam key, so only buttons and captions work.
export async function launch(port, { voice = true } = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), 'josh-')), shots = process.env.SHOTS || path.join(dir, 'shots'); mkdirSync(shots, { recursive: true });
  const wav = path.join(dir, 'mic.wav'), clip = tone(300, 0.4, 24000); writeFileSync(wav, tone(440, 5, 48000));
  const t = { shots, spoken: [], prompts: [], asked: [], histories: [], translated: [], heardIn: [], papers: [], clips: [], dictated: '', polls: 0, paper: {}, sorted: [], sort: () => ({ crisis: { noul: 0 }, meaning: { choice: 'other', probabilities: { other: 1 } } }), answer: 'Four moves left. You can do this.', onAudio: () => {}, wait: ms => new Promise(r => setTimeout(r, ms)) };
  const fake = http.createServer(async (q, r) => {
    const parts = []; for await (const c of q) parts.push(c); const b = Buffer.concat(parts);
    r.setHeader('content-type', 'application/json');
    if (q.url === '/doc-ai/v1/job/extract') { t.papers.push(b.toString('latin1')); return r.end('{"job_id":"job-1","status":"pending"}'); }
    if (q.url === '/doc-ai/v1/job/job-1/status') return r.end(JSON.stringify({ status: t.polls++ ? 'completed' : 'running' }));
    if (q.url === '/doc-ai/v1/job/job-1/results') return r.end(JSON.stringify(t.paper));
    if (q.url === '/v2/dictate') { t.clips.push(b); return r.end(JSON.stringify({ transcript: 'x', text: 'x', degraded: null, output: { text: t.dictated, degraded: null } })); }
    const j = JSON.parse(b);
    if (q.url === '/v2/systemone') { t.sorted.push(j); return r.end(JSON.stringify({ answers: t.sort(j) })); }
    if (q.url === '/text-to-speech') { t.spoken.push(j.text); t.last = j; return r.end(JSON.stringify({ audios: [clip.toString('base64')] })); }
    if (q.url === '/translate') { t.translated.push(j); return r.end(JSON.stringify({ translated_text: `[${j.target_language_code}] ${j.input}` })); }
    t.prompts.push(j.messages[0].content); t.asked.push(j.messages.at(-1).content); t.histories.push(j.messages.slice(1)); r.end(JSON.stringify({ choices: [{ message: { content: t.answer } }] }));
  });
  new WebSocketServer({ server: fake }).on('connection', (ws, q) => {
    t.ear = ws; t.query = new URL(q.url, 'http://x').searchParams; t.heardIn.push(t.query); t.header = q.headers['api-subscription-key'];
    ws.on('message', (d, bin) => { if (bin) t.onAudio(d); });
  });
  await new Promise(r => fake.listen(port + 1, r));
  const app = spawn(process.execPath, ['server.js'], { env: { ...process.env, PORT: port, SARVAM_API_KEY: voice ? 'test-only' : '', SARVAM_BASE: `http://localhost:${port + 1}`, DATA_DIR: dir, DOC_WAIT_MS: 50 }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => app.stdout.once('data', r));
  t.browser = await chromium.launch({ executablePath: CHROME, args: [...(process.env.LOOK === '3d' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : []), '--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`] });
  // Someone who has met Josh and passed the camera check, unless a test says otherwise. first: true keeps the first-time screens.
  const make = t.browser.newContext.bind(t.browser);
  t.browser.newContext = async ({ first, ...o } = {}) => { const c = await make(o); if (process.env.LOOK === '3d') await c.addInitScript(() => { localStorage['josh.3d'] = 'true'; }); if (!first) await c.addInitScript(() => { localStorage['josh.met'] ??= 'true'; localStorage['josh.cam'] ??= '"off"'; }); return c; };
  t.browser.newPage = async o => (await t.browser.newContext(o)).newPage();
  t.say = text => t.ear.send(JSON.stringify({ event: 'transcript.final', text }));
  t.until = (page, id, re) => page.waitForFunction(([i, r]) => new RegExp(r, 'i').test(document.getElementById(i).textContent), [id, re], { timeout: 8000 });
  t.close = async () => { await t.browser.close(); app.kill(); fake.close(); fake.closeAllConnections(); setTimeout(() => process.exit(), 300); };
  return t;
}
