// The open demo: no code needed, and Josh stops when the day's credits are used up.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import WebSocket, { WebSocketServer } from 'ws';
import { Budget } from '../budget.js';
import { CHAT } from '../public/chat-lines.js';

test('each connection has its own share of the day, and together they have a limit', () => {
  const b = new Budget({ all: 10, each: 6 });
  b.pay('a', 5); b.pay('a', 2); assert.equal(b.left('a'), false); assert.throws(() => b.pay('a', 1), { status: 429 });
  b.pay('b', 4); assert.equal(b.left('b'), false, 'everyone together has reached the limit'); assert.equal(b.left('c'), false);
});
test('without a limit nothing is refused', () => { const b = new Budget(); b.pay('a', 1e6); assert.ok(b.left('a')); });
test('two copies of the server share one count, and a new copy picks it up', async () => {
  const kept = new Map(), shared = async () => ({ get: async k => kept.get(k), set: async (k, v) => { kept.set(k, v); } }), make = () => new Budget({ all: 10, each: 6, shared });
  const a = make(), b = make(); a.pay('x', 4); await a.save('x'); b.pay('y', 3); await b.save('y');
  const c = make(); await c.refresh('x'); assert.equal(c.spent('all'), 7); assert.equal(c.spent('x'), 4); c.pay('x', 2); assert.equal(c.left('x'), false); await c.save('x'); await c.save('x');
  const d = make(); await d.refresh('y'); assert.equal(d.spent('all'), 9); assert.ok(d.left('y'));
});
test('Josh goes on when the shared count is out of reach', async () => {
  const b = new Budget({ all: 5, each: 5, shared: async () => { throw new Error('down'); } }), log = console.error; console.error = () => {};
  await b.refresh('a'); b.pay('a', 5); await b.save('a'); console.error = log; assert.equal(b.left('a'), false);
});

const dir = mkdtempSync(path.join(tmpdir(), 'fitbud-')), port = 4830, at = `http://localhost:${port}`; let app, fake, asked = 0;
before(async () => {
  fake = http.createServer(async (q, r) => { for await (const _ of q); asked++; r.end(JSON.stringify(q.url === '/text-to-speech' ? { audios: ['AAAA'] } : { choices: [{ message: { content: 'Nice work today, my friend.' } }] })); });
  new WebSocketServer({ server: fake }); await new Promise(r => fake.listen(port + 1, r));
  app = spawn(process.execPath, ['server.js'], { env: { ...process.env, PORT: port, SARVAM_API_KEY: 'test-only', SARVAM_BASE: `http://localhost:${port + 1}`, DATA_DIR: dir, DEMO_CODE: '', DAY_RUPEES_EACH: '0.3', METER_MS: '100' }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => app.stdout.once('data', r));
});
after(async () => { app.kill(); await new Promise(r => app.once('exit', r)); fake.close(); fake.closeAllConnections(); rmSync(dir, { recursive: true, force: true }); });

test('without a code the demo opens, and so do links with an old code', async () => {
  assert.equal((await fetch(at)).status, 200); assert.equal((await (await fetch(at + '/api/status')).json()).locked, false);
  const old = await fetch(at + '/api/enter?code=an-old-code&demo=1', { redirect: 'manual' }); assert.equal(old.status, 302); assert.equal(old.headers.get('location'), '/?demo=1');
  assert.equal((await fetch(at + '/api/enter?to=//evil.example', { redirect: 'manual' })).headers.get('location'), '/');
});
test('sending a lot of sound ends the talk, and then nothing more is bought', async () => {
  const first = await fetch(at + '/api/say?line=start&lang=en'); assert.equal(first.status, 200);
  const off = m => new Promise(r => { const ws = new WebSocket(`ws://localhost:${port}/listen`); let why; ws.on('open', () => { ws.send(JSON.stringify({ t: 'hello', lang: 'en', mode: 'vent' })); for (let i = 0; i < m; i++) ws.send(Buffer.alloc(32000)); }); ws.on('message', d => { why = JSON.parse(d).why ?? why; }); ws.on('close', () => r(why)); });
  assert.match(await off(60), /used up today's talking time/); assert.match(await off(0), /used up/);
  const before = asked;
  assert.equal((await fetch(at + '/api/say?line=easy_march&lang=en')).status, 429); assert.equal(asked, before);
  assert.equal((await fetch(at + '/api/say?line=start&lang=en')).status, 200, 'what is already made can still be heard');
});
test("Josh's workout chat lines count too, with or without a name", async () => {
  const kept = mkdtempSync(path.join(tmpdir(), 'fitbud-')), ask = (port, line, more) => fetch(`http://localhost:${port}/api/chat-line`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ line, lang: 'en', ...more }) });
  const named = Object.keys(CHAT).find(k => CHAT[k].en.includes('{name}')), plain = Object.keys(CHAT).filter(k => !CHAT[k].en.includes('{name}'));
  for (const [i, [line, more]] of [[named, { name: 'Asha' }], [plain[0], {}]].entries()) {
    const own = port + 2 + i, one = spawn(process.execPath, ['server.js'], { env: { ...process.env, PORT: own, SARVAM_API_KEY: 'test-only', SARVAM_BASE: `http://localhost:${port + 1}`, DATA_DIR: path.join(kept, String(i)), DEMO_CODE: '', DAY_RUPEES_EACH: '0.01' }, stdio: ['ignore', 'pipe', 'inherit'] });
    try {
      await new Promise(r => one.stdout.once('data', r));
      assert.equal((await ask(own, line, more)).status, 200, line); const before = asked; // one line uses up this small limit
      assert.equal((await ask(own, named, { name: 'Ravi' })).status, 429); assert.equal((await ask(own, plain[1], {})).status, 429); assert.equal(asked, before, 'nothing more is bought');
    } finally { one.kill(); await new Promise(r => one.once('exit', r)); }
  }
  rmSync(kept, { recursive: true, force: true });
});
