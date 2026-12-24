// Runs the real app in Chrome against a local stand-in for Sarvam. This proves the plumbing, not how well Sarvam hears.
import http from 'node:http';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import { chromium } from 'playwright-core';

const dir = mkdtempSync(path.join(tmpdir(), 'josh-')), shots = process.env.SHOTS || path.join(dir, 'shots'); mkdirSync(shots, { recursive: true });
const wav = path.join(dir, 'mic.wav'), mp3 = path.join(dir, 'say.mp3');
execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=440:d=5:r=48000', '-ac', '1', wav]);
execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=300:d=0.4', mp3]);
let ear, bytes = 0, firstAt = 0, lastAt = 0, sizes = new Set(), query, header, spoken = [], samples = [];
const fake = http.createServer(async (q, r) => {
  let b = ''; for await (const c of q) b += c; const j = JSON.parse(b);
  r.setHeader('content-type', 'application/json');
  if (q.url === '/text-to-speech') { spoken.push(j.text); return r.end(JSON.stringify({ audios: [readFileSync(mp3).toString('base64')] })); }
  r.end(JSON.stringify({ choices: [{ message: { content: 'Four moves left. You can do this.' } }] }));
});
new WebSocketServer({ server: fake }).on('connection', (ws, q) => {
  ear = ws; query = new URL(q.url, 'http://x').searchParams; header = q.headers['api-subscription-key'];
  ws.on('message', (d, bin) => { if (!bin) return; firstAt ||= performance.now(); lastAt = performance.now(); bytes += d.length; sizes.add(d.length); samples.push(new Int16Array(d.buffer.slice(d.byteOffset, d.byteOffset + d.length))); });
});
await new Promise(r => fake.listen(4801, r));
const app = spawn('node', ['server.js'], { env: { ...process.env, PORT: 4800, SARVAM_API_KEY: 'test-only', SARVAM_BASE: 'http://localhost:4801', DATA_DIR: dir }, stdio: 'inherit' });
await new Promise(r => setTimeout(r, 900));
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`] });
const said = t => ear.send(JSON.stringify({ event: 'transcript.final', text: t }));
const wait = ms => new Promise(r => setTimeout(r, ms));
let step = '';
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone'] });
  await ctx.route(/fonts\.g/, r => r.abort());
  const page = await ctx.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
  const text = id => page.locator('#' + id).innerText();
  const until = (id, re) => page.waitForFunction(([i, r]) => new RegExp(r, 'i').test(document.getElementById(i).textContent), [id, re], { timeout: 8000 });
  step = 'home'; await page.goto('http://localhost:4800/?demo'); await wait(300); await page.screenshot({ path: shots + '/1-home.png', fullPage: true });
  assert.equal(await text('streak'), '0');
  step = 'ring'; await page.click('#callNow'); await wait(300); await page.screenshot({ path: shots + '/2-ring.png' });
  step = 'answer'; await page.click('#answer'); await until('callEars', 'Listening'); await wait(1500);
  await page.screenshot({ path: shots + '/3-call.png' });
  step = 'say yes'; said('हाँ चलो'); await page.waitForSelector('#work:not([hidden])', { timeout: 4000 });
  step = 'first move'; await until('move', 'March'); 
  step = 'next'; await wait(1600); said('next'); await until('move', '^Dead bug');
  step = 'easier'; await wait(1500); said('मैं थक गया'); await until('caption', 'सिर्फ़ पैर');
  step = 'pause'; await wait(1500); said('रुको'); await until('pause', 'Start again');
  const c = await text('count'); await wait(1600); assert.equal(await text('count'), c, 'clock moved while paused');
  step = 'chatter'; said('one two three'); await wait(300); assert.match(await text('pause'), /Start again/i);
  step = 'resume'; await wait(800); said('शुरू करो'); await until('pause', '^Pause');
  step = 'ask'; await wait(1500); said('Josh how many are left'); await until('caption', 'Four moves left');
  await page.screenshot({ path: shots + '/4-work.png' });
  step = 'finish'; for (let i = 0; i < 6 && await page.isVisible('#work'); i++) { await page.click('#next', { timeout: 1000 }).catch(() => {}); await wait(250); }
  await page.waitForSelector('#done:not([hidden])', { timeout: 15000 }); await wait(300); await page.screenshot({ path: shots + '/5-done.png' });
  assert.equal(await text('doneStreak'), '1');
  step = 'reload'; await page.reload(); assert.equal(await text('streak'), '1');
  step = 'small phone'; await page.setViewportSize({ width: 360, height: 640 }); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
  step = 'audio'; assert.deepEqual([...sizes], [3200]); const rate = bytes / 2 / ((lastAt - firstAt) / 1000);
  const mid = samples.slice(5, 15).flatMap(a => [...a]); let cross = 0; for (let i = 1; i < mid.length; i++) if ((mid[i - 1] < 0) !== (mid[i] < 0)) cross++;
  const hz = cross / 2 / (mid.length / 16000);
  assert.equal(header, 'test-only'); assert.equal(query.get('sample_rate'), '16000'); assert.equal(query.get('language_code'), 'hi-IN');
  assert.ok(Math.abs(hz - 440) < 15, `a 440 Hz tone arrived as ${hz} Hz`);
  assert.deepEqual(errors, []);
  assert.equal(new Set(spoken).size, spoken.length, 'a line was paid for twice');
  console.log(`PASS: tone arrived at ${hz.toFixed(0)} Hz, ${Math.round(rate)} samples/s over the whole run, ${spoken.length} clips made. Screens: ${shots}`);
} catch (e) { console.error(`FAIL at "${step}":`, e.message); process.exitCode = 1; }
finally { await browser.close(); app.kill(); fake.close(); fake.closeAllConnections(); setTimeout(() => process.exit(), 300); }
