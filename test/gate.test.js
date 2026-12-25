// The demo code: without it nobody can reach the app or spend credits.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';
const dir = mkdtempSync(path.join(tmpdir(), 'fitbud-')), port = 4820, at = `http://localhost:${port}`; let app;
const env = more => ({ ...process.env, PORT: port, SARVAM_API_KEY: '', DATA_DIR: dir, ...more });
before(async () => {
  app = spawn(process.execPath, ['server.js'], { env: env({ DEMO_CODE: 'josh-demo-2026' }), stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => app.stdout.once('data', r));
});
after(async () => { app.kill(); await new Promise(r => app.once('exit', r)); rmSync(dir, { recursive: true, force: true }); });
const get = (url, headers = {}, more = {}) => fetch(at + url, { redirect: 'manual', headers, ...more });
const listen = headers => new Promise(r => { const ws = new WebSocket(`ws://localhost:${port}/listen`, { headers }); ws.on('open', () => { ws.close(); r('open'); }); ws.on('error', () => r('refused')); });

test('without the code only the status and icon answer', async () => {
  for (const p of ['/', '/app.js', '/plan.html', '/api/say?line=start', '/api/plan', '/api/say?line=start&code=josh-demo-2026', '/?code=wrong-code']) assert.equal((await get(p)).status, 401, p);
  assert.equal((await get('/api/physio', { 'content-type': 'application/json' }, { method: 'POST', body: '{}' })).status, 401);
  assert.equal((await get('/', { cookie: 'fitbud=josh-demo-2026' })).status, 401);
  assert.equal((await get('/api/status')).status, 200); assert.equal((await get('/icon.svg')).status, 200);
  assert.equal(await listen({}), 'refused');
});
test('the link with the code opens the app and the microphone', async () => {
  const r = await get('/?demo=1&code=josh-demo-2026', { 'x-forwarded-proto': 'https' });
  assert.equal(r.status, 302); assert.equal(r.headers.get('location'), '/?demo=1'); assert.match(r.headers.get('set-cookie'), /HttpOnly; SameSite=Lax; Secure$/);
  assert.equal((await get('//evil.example/?code=josh-demo-2026')).headers.get('location')?.startsWith('//') ?? false, false);
  const viaVercel = await get('/api/enter?to=/plan.html&demo=1&code=josh-demo-2026'); assert.equal(viaVercel.headers.get('location'), '/plan.html?demo=1'); assert.ok(viaVercel.headers.get('set-cookie'));
  assert.equal((await get('/api/enter?to=//evil.example&code=josh-demo-2026')).headers.get('location'), '/');
  const ask = await get('/api/enter?to=/'); assert.equal(ask.status, 401); assert.match(await ask.text(), /Enter the demo code/);
  const cookie = r.headers.get('set-cookie').split(';')[0];
  assert.equal((await get('/', { cookie })).status, 200); assert.equal((await get('/api/plan', { cookie })).status, 404);
  assert.equal(await listen({ cookie }), 'open');
});
test('it will not start online without a good code', () => {
  for (const more of [{ VERCEL: '1', DEMO_CODE: '' }, { DEMO_CODE: 'short' }]) {
    const r = spawnSync(process.execPath, ['server.js'], { env: env({ PORT: 4821, ...more }), timeout: 5000, encoding: 'utf8' });
    assert.equal(r.status, 1); assert.match(r.stderr, /DEMO_CODE/);
  }
});
