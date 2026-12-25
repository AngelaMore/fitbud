// The real server, without a Sarvam key: who can read what, and live updates.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
const dir = mkdtempSync(path.join(tmpdir(), 'fitbud-')), at = 'http://localhost:4810'; let app;
before(async () => {
  app = spawn(process.execPath, ['server.js'], { env: { ...process.env, PORT: 4810, SARVAM_API_KEY: '', DATA_DIR: dir }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => app.stdout.once('data', r));
});
after(async () => { app.kill(); await new Promise(r => app.once('exit', r)); rmSync(dir, { recursive: true, force: true }); });
const call = async (method, url, key, body, type = 'application/json') => { const r = await fetch(at + url, { method, headers: { ...(key ? { 'x-key': key } : {}), ...(body === undefined ? {} : { 'content-type': type }) }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) }); return { code: r.status, r, body: await r.json().catch(() => null) }; };
const plan = { title: 'Knee', items: [{ name: '<img src=x>', how: 'Go slowly.', kind: 'reps', amount: 2, sets: 1, rest: 0 }] };

test('a plan can only be reached with its key, and progress arrives live', async () => {
  const { key } = (await call('POST', '/api/physio', null, {})).body, who = (await call('POST', '/api/physio/people', key, { name: 'Asha', plan })).body;
  for (const k of [null, 'wrong', who.id]) { assert.equal((await call('GET', '/api/plan', k)).code, 404); assert.equal((await call('GET', '/api/physio', k)).code, 404); assert.equal((await fetch(at + '/api/physio/live', { headers: { 'x-key': k ?? '' } })).status, 404); }
  const mine = await call('GET', '/api/plan', who.key); assert.equal(mine.body.plan.items[0].name, '<img src=x>'); assert.equal(mine.r.headers.get('cache-control'), 'no-store'); assert.equal(mine.body.key, undefined);
  const stop = new AbortController(), live = await fetch(at + '/api/physio/live', { headers: { 'x-key': key }, signal: stop.signal }), reader = live.body.pipeThrough(new TextDecoderStream()).getReader(); let got = '';
  const until = async re => { while (!re.test(got)) got += (await reader.read()).value; };
  const s = (await call('POST', '/api/plan/sessions', who.key, {})).body; await until(/"status":"active"/);
  assert.equal((await call('POST', `/api/plan/sessions/${s.id}/events`, who.key, { n: 1, type: 'rep' })).code, 200); await until(/"reps":1/);
  assert.equal((await call('POST', `/api/plan/sessions/${s.id}/events`, key, { n: 2, type: 'rep' })).code, 404);
  assert.equal((await call('POST', `/api/plan/sessions/${s.id}/events`, who.key, { n: 2, type: 'pain' })).body.status, 'pain'); await until(/"status":"pain"/); stop.abort();
  assert.equal((await call('GET', `/api/plan/say?session=${s.id}&item=0&part=how`, who.key)).code, 503); // no voice key, so nothing is spoken
  assert.equal((await call('GET', `/api/plan/say?session=${s.id}&item=length&part=how`, who.key)).code, 404);
  assert.equal((await call('DELETE', '/api/physio/people/' + who.id, key)).code, 200); assert.equal((await call('GET', '/api/plan', who.key)).code, 404);
});
test('bad input is refused without breaking the server', async () => {
  const { key } = (await call('POST', '/api/physio', null, {})).body;
  assert.equal((await call('POST', '/api/physio', null, 'a=1', 'application/x-www-form-urlencoded')).code, 415);
  assert.equal((await call('POST', '/api/physio/people', key, '{nope')).code, 400); assert.equal((await call('POST', '/api/physio/people', key, 'null')).code, 400);
  assert.equal((await call('POST', '/api/physio/people', key, { name: 'A', plan: { title: 'x', items: [] } })).code, 400);
  assert.equal((await call('POST', '/api/physio/people', key, 'x'.repeat(70000)).catch(() => ({ code: 413 }))).code, 413);
  assert.equal((await call('POST', '/api/status', null, {})).code, 405);
  for (const p of ['/data/plans.json', '/..%2fdata%2fplans.json', '/..%2f.env']) assert.equal((await fetch(at + p)).status, 404, p);
  assert.equal((await fetch(at + '/')).status, 200);
});
