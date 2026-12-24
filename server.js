import http from 'node:http';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { LINES, MOVE_NAMES } from './public/lines.js';
import { parseCommand, parseCall } from './commands.js';
import * as sarvam from './sarvam.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(ROOT, 'public');
const CACHE = path.join(process.env.DATA_DIR || path.join(ROOT, 'data'), 'voice');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const HEADERS = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'permissions-policy': 'microphone=(self), camera=(), geolocation=()' };

// Limits so that a stranger with the link can't burn through the Sarvam credits.
const MAX_LISTENERS = Number(process.env.MAX_LISTENERS || 20);
const MAX_MINUTES = 15;
const MAX_ASKS = 10;

const server = http.createServer(async (req, res) => {
  const send = (code, type, body, extra = {}) => { res.writeHead(code, { 'content-type': type, ...HEADERS, ...extra }); res.end(body); };
  try {
    if (req.method !== 'GET') return send(405, 'text/plain', 'Not allowed');
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/api/status') return send(200, 'application/json', JSON.stringify({ voice: sarvam.enabled() }), { 'cache-control': 'no-store' });
    if (url.pathname === '/api/say') {
      const id = url.searchParams.get('line'), lang = url.searchParams.get('lang') === 'en' ? 'en' : 'hi';
      if (!Object.hasOwn(LINES, id ?? '')) return send(404, 'text/plain', 'No such line');
      if (!sarvam.enabled()) return send(503, 'text/plain', 'Voice is not set up');
      return send(200, 'audio/mpeg', await sarvam.speakCached(LINES[id][lang], lang, CACHE), { 'cache-control': 'public, max-age=3600' });
    }
    const file = path.normalize(path.join(PUBLIC, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname)));
    if (!file.startsWith(PUBLIC + path.sep)) return send(404, 'text/plain', 'Not found');
    send(200, TYPES[path.extname(file)] || 'application/octet-stream', await readFile(file), { 'cache-control': 'no-cache' });
  } catch (e) {
    if (e.code === 'ENOENT' || e.code === 'EISDIR' || e instanceof URIError) return send(404, 'text/plain', 'Not found');
    console.error(e.message); send(502, 'text/plain', 'Something went wrong');
  }
});

const wss = new WebSocketServer({ server, path: '/listen', maxPayload: 32 * 1024, verifyClient: ({ origin, req }) => {
  try { return !origin || new URL(origin).host === req.headers.host; } catch { return false; }
} });
wss.on('connection', ws => {
  let ear = null, lang = 'hi', mode = 'workout', now = { move: 'Rest', movesLeft: 0, minutesLeft: 0 }, asks = 0, asking = false;
  const tell = m => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
  if (!sarvam.enabled()) { tell({ t: 'off', why: 'Voice is not set up on the server.' }); return ws.close(); }
  if (wss.clients.size > MAX_LISTENERS) { tell({ t: 'off', why: 'Too many people are talking to Josh right now.' }); return ws.close(); }
  const limit = setTimeout(() => ws.close(), MAX_MINUTES * 60000);

  async function heard(text) {
    if (!text.trim()) return;
    const cmd = mode === 'call' ? parseCall(text) : parseCommand(text);
    tell({ t: 'heard', text, cmd });
    if (cmd?.action !== 'ask' || asking || asks >= MAX_ASKS) return;
    asking = true; asks++;
    try {
      const reply = await sarvam.askCoach(cmd.text, lang, now);
      tell({ t: 'reply', text: reply, audio: (await sarvam.speak(reply, lang)).toString('base64') });
    } catch (e) { console.error(e.message); tell({ t: 'reply_failed' }); }
    asking = false;
  }

  ws.on('message', (data, binary) => {
    if (binary) return ear?.audio(data);
    let m; try { m = JSON.parse(data); } catch { return; }
    if (m.t === 'mode') { mode = m.mode === 'call' ? 'call' : 'workout'; }
    if (m.t === 'move' && Object.hasOwn(MOVE_NAMES, m.move ?? '')) now = { move: MOVE_NAMES[m.move], movesLeft: Math.trunc(Number(m.movesLeft)) || 0, minutesLeft: Math.trunc(Number(m.minutesLeft)) || 0 };
    if (m.t === 'hello' && !ear) {
      lang = m.lang === 'en' ? 'en' : 'hi'; mode = m.mode === 'call' ? 'call' : 'workout';
      ear = sarvam.listen(lang, { onFinal: heard, onClose: () => { tell({ t: 'off', why: "Josh can't hear you right now. Use the buttons." }); ws.close(); } });
    }
  });
  ws.on('close', () => { clearTimeout(limit); ear?.end(); });
  ws.on('error', () => {});
});

const port = Number(process.env.PORT || 3000);
server.listen(port, () => console.log(`FitBud on http://localhost:${port}, voice ${sarvam.enabled() ? 'on' : 'off (set SARVAM_API_KEY)'}`));
