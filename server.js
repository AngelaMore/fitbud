import http from 'node:http';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { LINES, MOVE_NAMES } from './public/lines.js';
import { CHAT, chatLine, cleanName, cleanSecs } from './public/chat-lines.js';
import { cleanLang, translated } from './public/langs.js';
import { isCrisis, parseCommand, parseCall, parseWalk } from './commands.js';
import * as sarvam from './sarvam.js';
import { Talk } from './talk.js';
import { meaning, questions } from './understand.js';
import { RULES, clipSeconds, understood } from './said.js';
import { INSTRUCTIONS, SCHEMA, fromPaper, pictureType } from './paper.js';
import { openPlans } from './store.js';
import { openAccounts } from './accounts.js';
import { allowed, gate } from './gate.js';
import { budget, visitor } from './budget.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(ROOT, 'public');
const DATA = process.env.DATA_DIR || (process.env.VERCEL ? '/tmp/fitbud' : path.join(ROOT, 'data')); // Vercel can only write to /tmp
const CACHE = path.join(DATA, 'voice'), WORDS = path.join(DATA, 'words');
const plans = await openPlans(path.join(DATA, 'plans.json')).load();
const accounts = await openAccounts(path.join(DATA, 'accounts.json'));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const HEADERS = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'permissions-policy': 'microphone=(self), camera=(self), geolocation=()' };

// Limits so that a stranger with the link can't burn through the Sarvam credits.
const MAX_LISTENERS = Number(process.env.MAX_LISTENERS || 20);
const MAX_MINUTES = 30; // a 20-minute routine plus pauses
const MAX_ASKS = 10;
const METER_MS = Number(process.env.METER_MS || 5000);
const MAX_CUSTOM = Number(process.env.MAX_CUSTOM_LINES || 100); // new pieces of physio text spoken per day

async function readJson(req, most = 64 * 1024) {
  if (!/^application\/json\b/.test(req.headers['content-type'] || '')) throw Object.assign(new Error('Send JSON.'), { status: 415 });
  const parts = []; let size = 0;
  for await (const c of req) { if ((size += c.length) > most) throw Object.assign(new Error('That is too long.'), { status: 413 }); parts.push(c); }
  try { return JSON.parse(Buffer.concat(parts)); } catch { throw Object.assign(new Error('That is not JSON.'), { status: 400 }); }
}

// A photo of a paper plan. Vercel takes at most 4.5 MB, and the page makes photos smaller than that before sending them.
const MAX_PHOTO = 4 * 1024 * 1024, MAX_READING = 4;
let reading = 0;
async function readPhoto(req) {
  if (!/^image\/(jpeg|png)$/.test(req.headers['content-type'] || '')) throw Object.assign(new Error('Choose a JPEG or PNG photo.'), { status: 415 });
  const parts = []; let size = 0;
  for await (const c of req) { if ((size += c.length) > MAX_PHOTO) throw Object.assign(new Error('That photo is too big. Choose a smaller one.'), { status: 413 }); parts.push(c); }
  const photo = Buffer.concat(parts), type = pictureType(photo);
  if (!type) throw Object.assign(new Error('Choose a JPEG or PNG photo.'), { status: 415 });
  return { photo, type };
}
async function paperPlan(req, url, res, pay) {
  const no = (why, status) => Object.assign(new Error(why), { status });
  if (!sarvam.enabled()) throw no("Reading photos isn't set up here yet. Add the exercises by hand.", 503);
  if (reading >= MAX_READING) throw no('Too many plans are being read right now. Try again in a minute.', 429);
  reading++;
  try {
    const { photo, type } = await readPhoto(req);
    try { pay(sarvam.PRICE.page); } catch { throw no("Today's limit for reading photos is used up. Add the exercises by hand, or try again tomorrow.", 429); }
    let read; try { read = await sarvam.readPaper(photo, type, SCHEMA, INSTRUCTIONS, url.searchParams.get('lang') === 'hi' ? 'hi' : 'en', () => res.destroyed); }
    catch (e) { console.error(e.message); throw no("The photo couldn't be read just now. Try again, or add the exercises by hand.", 502); }
    const plan = fromPaper(read?.result, read?.annotations);
    if (!plan.items.length) throw no('No exercises were found in that photo. Try a sharper one, taken straight from above in good light.', 422);
    return plan;
  } finally { reading--; }
}

// "3 sets of 10 squats": the page sends a clip of up to 15 seconds and gets back numbers for the workout log. The clip is not kept.
let saying = 0;
async function dictated(req, pay) {
  const no = (why, status) => Object.assign(new Error(why), { status });
  if (!sarvam.enabled()) throw no("Speaking to the log isn't set up here yet. Type it in.", 503);
  if (!/^audio\/wav$/.test(req.headers['content-type'] || '')) throw no('Send a WAV clip.', 415);
  if (saying >= MAX_READING) throw no('Too many people are speaking right now. Try again in a minute.', 429);
  saying++;
  try {
    const parts = []; let size = 0;
    for await (const c of req) { if ((size += c.length) > 44 + 32000 * 17) throw no('That was too long. Keep it under 15 seconds.', 413); parts.push(c); }
    const clip = Buffer.concat(parts), secs = clipSeconds(clip); if (!secs) throw no('That was too short, or not a WAV clip.', 415);
    try { pay(secs * sarvam.PRICE.dictate); } catch { throw no("Today's limit for speaking is used up. Type it in instead.", 429); }
    let said; try { said = await sarvam.dictate(clip, RULES); } catch (e) { console.error(e.message); throw no("That didn't work just now. Try again, or type it in.", 502); }
    const got = understood(said); if (!got) throw no("I didn't catch an exercise or a weight. Try again, or type it in.", 422);
    return got;
  } finally { saying--; }
}

let customDay = '', customSaid = new Set();
function mayCustomSay(text) {
  const day = new Date().toDateString(); if (day !== customDay) { customDay = day; customSaid = new Set(); }
  if (!customSaid.has(text) && customSaid.size >= MAX_CUSTOM) return false;
  customSaid.add(text); return true;
}

// A line with someone's name in it is made fresh and never kept, so names don't pile up on the server. The body keeps them out of logs too.
// After MAX_NAMED of them in a day Josh leaves the name out, and those lines are kept and cost nothing to repeat.
const MAX_NAMED = Number(process.env.MAX_NAMED_LINES || 500);
let namedDay = '', named = 0;
async function chatSay(req, send, pay) {
  const m = await readJson(req), id = m?.line, lang = cleanLang(m?.lang), secs = cleanSecs(m?.secs);
  if (!Object.hasOwn(CHAT, id ?? '')) return send(404, 'text/plain', 'No such line');
  if (!sarvam.enabled()) return send(503, 'text/plain', 'Voice is not set up');
  const day = new Date().toDateString(); if (day !== namedDay) { namedDay = day; named = 0; }
  let name = translated(lang) || !CHAT[id].en.includes('{name}') ? '' : cleanName(m.name); // a translator would change the name
  if (name && ++named > MAX_NAMED) name = '';
  const say = l => chatLine(id, l, { name, secs }), text = await sarvam.lineIn({ en: say('en'), hi: say('hi') }, lang, WORDS, pay);
  if (name) pay(sarvam.PRICE.letter * text.length);
  const audio = name ? await sarvam.speak(text, lang) : await sarvam.speakCached(text, lang, CACHE, pay);
  send(200, 'application/json', JSON.stringify({ text, audio: audio.toString('base64') }), { 'cache-control': 'no-store' });
}

const LOG = 1024 * 1024; // an account carries years of workouts
// The login lives in a cookie that scripts can't read. Other sites can't send it, and every change has to be JSON.
async function accountApi(req, url, send) {
  if (!accounts) throw Object.assign(new Error("Accounts aren't switched on here yet. You can still use FitBud without one."), { status: 503 });
  const token = (req.headers.cookie || '').match(/(?:^|;\s*)fitbud_in=([0-9a-f]{64})(?:;|$)/)?.[1] ?? '', route = `${req.method} ${url.pathname}`;
  const cookie = (value, age) => ({ 'set-cookie': `fitbud_in=${value}; Path=/; Max-Age=${age}; HttpOnly; SameSite=Lax${req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''}` });
  const json = (body, code = 200, extra = {}) => send(code, 'application/json', JSON.stringify(body), { 'cache-control': 'no-store', ...extra });
  if (route === 'POST /api/account/join' || route === 'POST /api/account/login') {
    const joining = url.pathname.endsWith('join'), { token: fresh, ...me } = await accounts[joining ? 'join' : 'enter'](visitor(req), await readJson(req, LOG));
    return json(me, joining ? 201 : 200, cookie(fresh, 90 * 86400));
  }
  if (route === 'POST /api/account/logout') { await readJson(req); await accounts.leave(token); return json({}, 200, cookie('', 0)); }
  if (route === 'GET /api/account') return json(await accounts.me(token));
  if (route === 'PUT /api/account') return json(await accounts.save(token, await readJson(req, LOG)));
  send(404, 'text/plain', 'Not found');
}

// Keys travel in a header, never in an address, so they stay out of logs.
async function planApi(req, url, send, res, pay) {
  const key = String(req.headers['x-key'] || ''), route = `${req.method} ${url.pathname}`;
  const json = (body, code = 200) => send(code, 'application/json', JSON.stringify(body), { 'cache-control': 'no-store' });
  let m;
  if (route === 'POST /api/physio') { await readJson(req); return json({ key: await plans.createPhysio() }, 201); }
  if (route === 'GET /api/physio') return json({ people: await plans.list(key) });
  if (route === 'POST /api/physio/read') { await plans.list(key); return json(await paperPlan(req, url, res, pay)); }
  if (route === 'POST /api/physio/people') return json(await plans.addPerson(key, await readJson(req)), 201);
  if (route === 'GET /api/physio/live') {
    const stop = await plans.watch(key, news => res.write(JSON.stringify(news) + '\n'));
    if (res.destroyed) return stop();
    res.writeHead(200, { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store', 'x-accel-buffering': 'no', ...HEADERS }); res.write('{}\n');
    const beat = setInterval(() => res.write('{}\n'), 15000);
    const end = setTimeout(() => res.end(), 280000); // Vercel cuts every answer at 5 minutes. The page opens a new one.
    return res.on('close', () => { clearTimeout(end); clearInterval(beat); stop(); });
  }
  if ((m = url.pathname.match(/^\/api\/physio\/people\/([0-9a-f]{16})$/))) {
    if (req.method === 'PUT') return json(await plans.changePerson(key, m[1], await readJson(req)));
    if (req.method === 'DELETE') { await plans.removePerson(key, m[1]); return json({}); }
  }
  if (route === 'GET /api/plan') return json(await plans.planFor(key));
  if (route === 'POST /api/plan/sessions') { await readJson(req); return json(await plans.start(key), 201); }
  if (req.method === 'POST' && (m = url.pathname.match(/^\/api\/plan\/sessions\/([0-9a-f]{16})\/events$/))) { const s = await plans.event(key, m[1], await readJson(req)); return json({ n: s.n, status: s.status }); }
  // Josh reads out the physio's own words. Only text that is in this person's session can be spoken.
  if (route === 'GET /api/plan/say') {
    const it = (await plans.session(key, url.searchParams.get('session'))).items[Number(url.searchParams.get('item'))];
    const text = !it ? '' : { how: it.ex ? '' : `${it.name}. ${it.how}`, note: it.note, name: it.name }[url.searchParams.get('part')];
    if (!text) return send(404, 'text/plain', 'No such line');
    if (!sarvam.enabled()) return send(503, 'text/plain', 'Voice is not set up');
    if (!mayCustomSay(text)) return send(429, 'text/plain', 'Too many new lines today');
    return send(200, 'audio/mpeg', await sarvam.speakCached(text, /[\u0900-\u097f]/.test(text) ? 'hi' : 'en', CACHE, pay), { 'cache-control': 'private, no-store' });
  }
  send(404, 'text/plain', 'Not found');
}

const server = http.createServer(async (req, res) => {
  const send = (code, type, body, extra = {}) => { res.writeHead(code, { 'content-type': type, ...HEADERS, ...extra }); res.end(body); };
  try {
    if (await gate(req, res)) return;
    const url = new URL(req.url, 'http://x'), who = visitor(req), pay = rupees => budget.pay(who, rupees);
    if (/\/(say|line|chat-line|read|dictate)$/.test(url.pathname)) { await budget.refresh(who); res.on('finish', () => budget.later(who)); }
    if (/^\/api\/(physio|plan)(\/|$)/.test(url.pathname)) return await planApi(req, url, send, res, pay);
    if (/^\/api\/account(\/|$)/.test(url.pathname)) return await accountApi(req, url, send);
    if (url.pathname === '/api/chat-line' && req.method === 'POST') return await chatSay(req, send, pay);
    if (url.pathname === '/api/dictate' && req.method === 'POST') return send(200, 'application/json', JSON.stringify(await dictated(req, pay)), { 'cache-control': 'no-store' });
    if (req.method !== 'GET') return send(405, 'text/plain', 'Not allowed');
    if (url.pathname === '/api/status') return send(200, 'application/json', JSON.stringify({ voice: sarvam.enabled(), locked: !allowed(req) }), { 'cache-control': 'no-store' });
    if (url.pathname === '/api/say' || url.pathname === '/api/line') {
      const id = url.searchParams.get('line'), lang = cleanLang(url.searchParams.get('lang'));
      if (!Object.hasOwn(LINES, id ?? '')) return send(404, 'text/plain', 'No such line');
      if (!sarvam.enabled()) return send(503, 'text/plain', 'Voice is not set up');
      const text = await sarvam.lineIn(LINES[id], lang, WORDS, pay), keep = { 'cache-control': 'public, max-age=3600, s-maxage=2592000' };
      if (url.pathname === '/api/line') return send(200, 'text/plain; charset=utf-8', text, keep);
      return send(200, 'audio/mpeg', await sarvam.speakCached(text, lang, CACHE, pay), keep);
    }
    const file = path.normalize(path.join(PUBLIC, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname)));
    if (!file.startsWith(PUBLIC + path.sep)) return send(404, 'text/plain', 'Not found');
    send(200, TYPES[path.extname(file)] || 'application/octet-stream', await readFile(file), { 'cache-control': 'no-cache' });
  } catch (e) {
    if (res.headersSent) return res.end();
    if (e.status) return send(e.status, 'application/json', JSON.stringify({ error: e.message }), { 'cache-control': 'no-store', ...(e.status === 413 ? { connection: 'close' } : {}) });
    if (e.code === 'ENOENT' || e.code === 'EISDIR' || e instanceof URIError) return send(404, 'text/plain', 'Not found');
    console.error(e.message); send(502, 'text/plain', 'Something went wrong');
  }
});

const wss = new WebSocketServer({ server, maxPayload: 32 * 1024, verifyClient: ({ origin, req }) => {
  if (!['/listen', '/api/server'].includes(req.url.split('?')[0]) || !allowed(req)) return false; // Vercel may give the second name
  try { return !origin || new URL(origin).host === req.headers.host; } catch { return false; }
} });
wss.on('connection', (ws, req) => {
  const who = visitor(req), pay = rupees => budget.pay(who, rupees), known = budget.refresh(who);
  let ear = null, lang = 'hi', mode = 'workout', now = { move: 'Rest', movesLeft: 0, minutesLeft: 0 }, asks = 0, asking = false, physio = null;
  const modeOf = m => ['call', 'vent', 'walk'].includes(m) ? m : 'workout', talking = () => mode === 'vent' || mode === 'walk';
  let planned = false; // a physio session was named, even if it is still being looked up
  // In a workout Josh chats too, but never during a physio's plan: there he only repeats the plan.
  const chatty = () => mode === 'workout' && !planned, setTalk = () => talking() || chatty() ? talk.setMode(mode) : talk.drop();
  const tell = m => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
  // What people tell Josh is held in memory for this connection only, and never logged.
  const talk = new Talk({ tell, think: async o => { pay(sarvam.PRICE.answer); return sarvam.chat({ ...o, now }, lang); }, voice: async text => { pay(sarvam.PRICE.letter * text.length); return sarvam.speak(text, lang); } });
  if (!sarvam.enabled()) { tell({ t: 'off', why: 'Voice is not set up on the server.' }); return ws.close(); }
  if (wss.clients.size > MAX_LISTENERS) { tell({ t: 'off', why: 'Too many people are talking to Josh right now.' }); return ws.close(); }
  const spent = () => { tell({ t: 'off', why: "Josh has used up today's talking time. Use the buttons, and talk to him again tomorrow." }); ws.close(); };
  // Listening is paid by the second, or by the sound sent if that is more.
  let heardBytes = 0, meter = null;
  const listenFor = () => {
    let last = Date.now();
    meter = setInterval(() => {
      const seconds = Math.max((Date.now() - last) / 1000, heardBytes / 32000); last = Date.now(); heardBytes = 0;
      budget.add(who, seconds * sarvam.PRICE.second); if (!budget.left(who)) spent();
    }, METER_MS);
  };
  const saver = setInterval(() => budget.save(who), 15000);
  known.then(() => { if (!budget.left(who)) spent(); });
  const limit = setTimeout(() => { tell({ t: 'off', why: 'Josh has stopped listening. Use the buttons.' }); ws.close(); }, MAX_MINUTES * 60000);

  // For words that no list knows. Josh gets ready to chat meanwhile, so nobody waits longer. Never during a physio's plan.
  async function understand(text) {
    const at = mode; if (planned || !text.trim()) return;
    try {
      pay(sarvam.PRICE.meaning);
      const m = meaning(at, await sarvam.decide(text.slice(0, 500), questions(at)));
      if (!m || planned || at !== mode || talk.over) return;
      if (m.crisis) return talk.crisis();
      if (at === 'workout' && !talk.pending && m.cmd.action !== 'hurt') return; // Josh is already answering
      if (at !== 'call') talk.drop();
      tell({ t: 'heard', text, cmd: m.cmd, guess: true });
    } catch (e) { if (e.status !== 429) console.error(e.message); }
  }

  async function heard(text) {
    if (!text.trim()) return;
    if (talking()) { const known = isCrisis(text) || (mode === 'walk' && parseWalk(text)); talk.heard(text); return known ? undefined : understand(text); }
    if (!physio && isCrisis(text)) return talk.crisis();
    let cmd = mode === 'call' ? parseCall(text) : parseCommand(text);
    if (planned && cmd?.action === 'time') cmd = { action: 'ask', text: cmd.text }; // a physio's plan has no such order, so Josh answers from the plan
    tell({ t: 'heard', text, cmd });
    if (mode === 'call' && !cmd) return understand(text);
    if (chatty()) return cmd?.action === 'ask' ? talk.ask(cmd.text) : cmd && talk.drop();
    if (!physio || cmd?.action !== 'ask' || asking || asks >= MAX_ASKS) return;
    asking = true; asks++;
    try {
      pay(sarvam.PRICE.answer);
      const reply = await sarvam.askPhysio(cmd.text, lang, await plans.session(physio.key, physio.session));
      pay(sarvam.PRICE.letter * reply.length);
      tell({ t: 'reply', text: reply, audio: (await sarvam.speak(reply, lang)).toString('base64') });
    } catch (e) { console.error(e.message); tell({ t: 'reply_failed' }); }
    asking = false;
  }

  ws.on('message', (data, binary) => {
    if (binary) { if (ear && heardBytes < 32000 * 20) { heardBytes += data.length; ear.audio(data); } return; } // a phone sends one second a second
    let m; try { m = JSON.parse(data); } catch { return; }
    // A physio session is looked up here, so Josh's facts come from the saved plan and not from the phone.
    if (typeof m.key === 'string' && typeof m.session === 'string') { planned = true; (async () => { await plans.session(m.key, m.session); physio = { key: m.key, session: m.session }; })().catch(() => {}); }
    if (m.t === 'mode') { mode = modeOf(m.mode); setTalk(); }
    // The phone knows what Josh is saying right now, so it leaves out his own echo before passing chat on.
    if (m.t === 'chat' && chatty() && typeof m.text === 'string') { const said = m.text.slice(0, 500); talk.heard(said); if (!talk.over) understand(said); }
    if (m.t === 'walk') talk.minutesLeft = Math.max(0, Math.trunc(Number(m.minutesLeft)) || 0);
    if (m.t === 'move' && Object.hasOwn(MOVE_NAMES, m.move ?? '')) now = { move: MOVE_NAMES[m.move], movesLeft: Math.trunc(Number(m.movesLeft)) || 0, minutesLeft: Math.trunc(Number(m.minutesLeft)) || 0, easier: m.easier === true, paused: m.paused === true, resting: m.move === 'rest', name: cleanName(m.name) };
    if (m.t === 'hello' && !ear && budget.left(who)) {
      lang = cleanLang(m.lang); mode = modeOf(m.mode); setTalk(); if (m.before) talk.recall(m.before);
      ear = sarvam.listen(lang, { onFinal: heard, onPartial: () => { if (talking()) talk.hearing(); else if (chatty()) { tell({ t: 'hearing' }); talk.nudge(); } }, onClose: () => { tell({ t: 'off', why: "Josh can't hear you right now. Use the buttons." }); ws.close(); } });
      listenFor();
    }
  });
  ws.on('close', () => { clearTimeout(limit); clearInterval(meter); clearInterval(saver); budget.later(who); talk.stop(); ear?.end(); });
  ws.on('error', () => {});
});

const port = Number(process.env.PORT || 3000);
if (!process.env.VERCEL) server.listen(port, () => console.log(`FitBud on http://localhost:${port}, voice ${sarvam.enabled() ? 'on' : 'off (set SARVAM_API_KEY)'}`));
export default server; // Vercel opens the port itself, see api/server.js
