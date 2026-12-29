// Nonsense sent over the microphone's connection must not stop the server.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';

test('a message that makes no sense is ignored, and the server goes on', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'fitbud-')), app = spawn(process.execPath, ['server.js'], { env: { ...process.env, PORT: 4812, SARVAM_API_KEY: 'test-only', SARVAM_BASE: 'http://localhost:9', DATA_DIR: dir }, stdio: ['ignore', 'pipe', 'ignore'] });
  try {
    await new Promise(r => app.stdout.once('data', r));
    const ws = new WebSocket('ws://localhost:4812/listen'), odd = '{"toString":1,"valueOf":1}'; await new Promise((r, no) => ws.once('open', r).once('error', no));
    for (const m of ['null', '7', '"x"', '[]', '{nope', `{"t":"move","move":"plank","name":${odd}}`, `{"t":"move","move":${odd}}`, `{"t":"walk","minutesLeft":${odd}}`, `{"t":"mode","mode":${odd}}`, `{"t":"chat","text":${odd}}`]) ws.send(m);
    ws.ping(); await new Promise((r, no) => ws.once('pong', r).once('close', () => no(new Error('the server stopped')))); // everything before it has been read by now
    assert.equal(ws.readyState, WebSocket.OPEN); assert.equal((await fetch('http://localhost:4812/api/status')).status, 200); assert.equal(app.exitCode, null); ws.close();
  } finally { app.kill(); await new Promise(r => app.exitCode !== null || app.signalCode ? r() : app.once('exit', r)); rmSync(dir, { recursive: true, force: true }); }
});
