import { LINES } from './lines.js';
import { lineBy } from './coaches.js';
import { translated } from './langs.js';
import { soundsLike } from './smalltalk.js';
import { CHAT, chatLine } from './chat-lines.js';
import { isCrisis, parseCommand } from './commands.js';
import { WebEars, canHear, hushMouth, wakeMouth, webLang, webSay } from './webvoice.js';
const plain = s => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim();

// Josh's mouth and ears. Everything still works by touch if either is missing.
export class Voice {
  static times = { roll: 270000, tail: 6000, most: 30 * 60000 }; // Vercel cuts a line after 5 minutes, so a new one starts before that
  // extra goes along when the microphone opens, so that the server knows which physio session this is.
  constructor(lang, on, extra = () => ({})) { this.lang = lang; this.on = on; this.extra = extra; this.clips = new Map(); this.lines = new Map(); this.saying = ''; this.until = 0; this.replying = 0; this.turns = false; this.webEars = null; this.spoken = lang; this.answering = false; this.saidIn = lang; }
  // The language for the next line: the one they last spoke while Josh is answering them, or else the one they chose. A bad day or a walk is one long answer.
  get tongue() { return this.answering || this.turns ? this.spoken : this.lang; }
  // Everything do() has him say straight away is an answer to what they just said.
  answer(run) { this.answering = true; try { return run(); } finally { this.answering = false; } }
  // on.backup: 'spare' uses the browser's own ears and mouth when Sarvam can't be reached, 'only' never asks Sarvam. Without it there is no backup.
  // on.coach: which of the two coaches is talking.
  get coach() { return this.on.coach ?? 'josh'; }
  line(id) { return lineBy(id, LINES[id], this.coach); }
  get hears() { return Boolean(this.ws || this.webEars?.live); }
  async open() {
    if (!this.ctx) {
      this.ctx = new AudioContext(); if (this.on.backup) wakeMouth();
      this.meter = this.ctx.createAnalyser(); this.meter.fftSize = 512; this.meter.connect(this.ctx.destination); this.wave = new Uint8Array(512);
      // Chimes now, and any music later, play through here.
      this.back = this.ctx.createGain(); this.back.connect(this.ctx.destination);
      const awake = new ConstantSourceNode(this.ctx, { offset: 0 }); awake.connect(this.back); awake.start(); // silence, because browsers put a volume knob with no sound to sleep 
    }
    if (this.ctx.state !== 'running') await this.ctx.resume();
  }
  // Turns the background down while someone talks.
  duck(on) { this.ducked = on; if (this.back) this.back.gain.setTargetAtTime(on ? 0.2 : 1, this.ctx.currentTime, on ? 0.05 : 0.25); }
  // How loud Josh is right now, from 0 to 1, for his mouth. A browser's voice can't be measured, so there it follows the words.
  level() {
    if (this.webTalk) return Math.max(0.15, Math.abs(Math.sin(performance.now() / 85)) * (1 - Math.min(0.6, (performance.now() - this.webTalk) / 900)));
    if (!this.src) return 0;
    this.meter.getByteTimeDomainData(this.wave); let sum = 0; for (const v of this.wave) sum += ((v - 128) / 128) ** 2;
    return Math.min(1, Math.sqrt(sum / this.wave.length) * 5);
  }
  // Josh's line in the user's language. If the translation can't be had, English is better than nothing.
  words(id, lang = this.lang) {
    const key = lang + id;
    if (!this.lines.has(key)) this.lines.set(key, fetch(`/api/line?line=${id}&lang=${lang}&coach=${this.coach}`).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); }).catch(() => { this.lines.delete(key); return this.line(id).en; }));
    return this.lines.get(key);
  }
  load(id, headers, lang = this.lang) {
    if (LINES[id] && !LINES[id][lang]) this.words(id, lang);
    const key = lang + id;
    if (!this.clips.has(key)) {
      const p = fetch(id.startsWith('/') ? id : `/api/say?line=${id}&lang=${lang}&coach=${this.coach}`, { headers }).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(b => this.ctx.decodeAudioData(b));
      p.catch(() => this.clips.delete(key)); this.clips.set(key, p);
    }
    return this.clips.get(key);
  }
  // own is for a physio's words, which are not in LINES: { text, headers }, with id as the address of the audio.
  // Resolves true if he got to the end without something else being said.
  async say(id, own) {
    const turn = this.start(), lang = this.saidIn = id === 'help' ? this.lang : this.tongue, text = own?.text ?? this.line(id)[lang] ?? await this.words(id, lang); // the helpline page is in the language they chose
    if (this.turn !== turn) return false;
    this.on.caption(text);
    try { if (this.on.backup === 'only') throw new Error('browser voice'); const clip = await this.load(id, own?.headers, lang); if (this.turn === turn) await this.play(clip, text); }
    catch { if (this.turn === turn) await this.spare(text, own ? null : this.line(id), turn, lang); }
    return this.turn === turn;
  }
  start() { if (this.webTalk) { this.webTalk = 0; hushMouth(); this.on.speaking?.(false); } this.replying = 0; return this.turn = Symbol(); }
  // No audio from Sarvam: the browser's voice if it may, or else just time to read the caption.
  async spare(text, line, turn, lang = this.lang) {
    const said = this.on.backup && await webSay(text, line ? webLang(text, line, lang) : lang, {
      coach: this.coach,
      started: secs => { if (this.turn !== turn) return; this.src?.stop(); this.src = null; this.webTalk = performance.now(); this.saying = plain(text); this.until = performance.now() + secs * 1500 + 900; this.on.speaking?.(true, secs); },
      word: () => { if (this.turn === turn) this.webTalk = performance.now(); }
    });
    if (this.turn !== turn) return;
    if (this.webTalk) { this.webTalk = 0; this.until = performance.now() + 700; this.on.speaking?.(false); }
    if (!said) await new Promise(r => setTimeout(r, 1500));
  }
  // A line from chat-lines.js. The words show straight away, because the audio for a new name or number takes a moment.
  // answer: the next cue waits for it, as it does for his other answers.
  async tell(id, vals = {}, answer = false) {
    const turn = this.start(), line = CHAT[id], lang = this.saidIn = this.tongue; if (answer) this.replying = performance.now() + 6000;
    if (line[lang]) this.on.caption(chatLine(id, lang, vals, this.coach));
    const early = this.early; this.early = null;
    const got = await (early?.id === id && early.name === vals.name && lang === this.lang ? early.made : this.make(id, vals, lang));
    if (this.turn !== turn) return false;
    const text = got?.text ?? chatLine(id, lang, vals, this.coach); this.on.caption(text);
    if (got) { if (answer) this.replying = performance.now() + got.clip.duration * 1000; await this.play(got.clip, text); }
    else { await this.spare(text, { en: chatLine(id, 'en', vals, this.coach) }, turn, lang); }
    if (this.turn !== turn) return false;
    if (answer) this.replying = 0; return true;
  }
  // null when Sarvam can't make it.
  async make(id, vals, lang = this.lang) {
    if (this.on.backup === 'only') return null;
    try {
      const r = await fetch('/api/chat-line', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ line: id, lang, coach: this.coach, ...vals }), signal: AbortSignal.timeout(7000) });
      if (!r.ok) throw new Error(r.status); const m = await r.json(); return { text: m.text, clip: await this.decode(m.audio) };
    } catch { return null; }
  }
  // Has the next rest's line made while they are still working, so that he speaks as soon as the rest starts.
  prepare(id, vals) { this.early = { id, name: vals.name, made: this.make(id, vals) }; }
  decode(b64) { return this.ctx.decodeAudioData(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer); }
  // An answer waits for the cue Josh is in the middle of, and is dropped if the microphone has closed since.
  async sayAudio(text, b64, lang = this.lang) {
    if (!this.turns) { for (let i = 0; i < 60 && this.talking(); i++) await new Promise(r => setTimeout(r, 100)); if (!this.ear) return; }
    this.on.caption(text); const turn = this.start(); this.saidIn = lang;
    const clip = await this.decode(b64);
    if (this.turn === turn) { this.replying = performance.now() + clip.duration * 1000; await this.play(clip, text); }
  }
  play(clip, text) {
    this.src?.stop();
    const src = this.src = this.ctx.createBufferSource(); src.buffer = clip; src.connect(this.meter); src.start();
    this.on.speaking?.(true, clip.duration);
    this.saying = plain(text); this.until = performance.now() + clip.duration * 1000 + 900;
    return new Promise(r => { src.onended = () => { if (this.src === src) { this.src = null; this.on.speaking?.(false); } r(); }; });
  }
  beep(high) {
    if (this.ctx?.state !== 'running') return;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain(), t = this.ctx.currentTime;
    o.frequency.value = high ? 880 : 520; g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(g).connect(this.back); o.start(); o.stop(t + 0.2);
  }
  // A small click for each rep he counts.
  tap() {
    if (this.ctx?.state !== 'running') return;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain(), t = this.ctx.currentTime;
    o.frequency.value = 1180; g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.07); o.connect(g).connect(this.back); o.start(); o.stop(t + 0.08);
  }
  // While Josh is speaking in a conversation, or in a language that is heard as English, he sends silence, or he would answer his own voice.
  talking() { return performance.now() < this.until - 600; }
  hush() { this.turn = null; this.until = this.replying = 0; this.src?.stop(); this.src = null; if (this.webTalk) { this.webTalk = 0; hushMouth(); } this.on.speaking?.(false); }
  // The speaker can leak into the microphone, so Josh ignores his own words.
  isEcho(text) { return performance.now() < this.until && this.saying.includes(plain(text)); }

  // For chat, where a slightly misheard echo would make him answer himself.
  isLeak(text) { return performance.now() < this.until + 600 && soundsLike(text, this.saying); }

  // The browser listens by itself. Only in workouts: talks and walks need Sarvam to answer.
  listenHere() {
    if (!this.on.backup || this.mode !== 'workout' || !canHear()) return false;
    this.deafen(); this.ear = Symbol();
    this.webEars = new WebEars(this.lang, {
      open: () => this.on.ears(true), hearing: () => { if (!this.talking()) this.on.hearing?.(); }, lost: why => { this.deafen(); this.on.ears(false, why); },
      text: text => {
        const cmd = parseCommand(text); if (this.isEcho(text) || (this.talking() && (!cmd || this.isLeak(text)))) return; // orders may interrupt him
        if (isCrisis(text)) return this.on.crisis?.(); this.on.heard(text, cmd);
      }
    });
    return true;
  }
  async listen(mode) {
    if (this.webEars) return;
    if (this.on.backup === 'only' && mode === 'workout') { this.mode = mode; if (!this.listenHere()) this.on.ears(false, "This browser can't listen. Tap a phrase instead."); return; }
    if (this.ear && this.mode !== mode) this.pending = '';
    if (this.ws || this.node) { this.mode = mode; this.send({ t: 'mode', mode, ...this.extra() }); if (this.ws?.readyState === 1) this.on.ears(true); return; }
    const mine = this.ear = Symbol();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      if (this.ear !== mine) return stream.getTracks().forEach(t => t.stop());
      this.stream = stream;
      await this.ctx.audioWorklet.addModule('/mic.js');
      if (this.ear !== mine) return;
      this.mode = mode; this.said = []; this.spoken = this.lang; this.pending = ''; this.offered = false; this.since = performance.now(); this.drops = 0; this.old = null;
      this.connect();
    } catch (e) { this.deafen(); this.on.ears(false, e.name === 'NotAllowedError' ? 'Microphone is off. Use the buttons.' : "Josh can't hear you right now. Use the buttons."); }
  }
  // Opens a line to the server. After a few minutes a new one takes over, before the old one can be cut off.
  connect() {
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/listen`), before = this.ws;
    let refused = false;
    ws.binaryType = 'arraybuffer'; if (!before) this.ws = ws; this.next = ws;
    ws.onopen = () => {
      if (this.next !== ws) return ws.close();
      this.ws = ws;
      const known = this.said.length ? { before: { history: this.said, offered: this.offered } } : {};
      this.send({ t: 'hello', lang: this.lang, spoken: this.spoken, coach: this.coach, mode: this.mode, ...known, ...this.extra() });
      if (!this.node) {
        const src = this.ctx.createMediaStreamSource(this.stream); this.node = new AudioWorkletNode(this.ctx, 'mic');
        this.node.port.onmessage = e => {
          const quiet = new ArrayBuffer(e.data.byteLength);
          if (this.old?.readyState === 1) this.old.send(quiet); // silence lets it finish the last sentence
          if (this.ws?.readyState === 1) this.ws.send((this.turns || translated(this.lang) || translated(this.saidIn)) && this.talking() ? quiet : e.data);
        };
        src.connect(this.node);
      }
      if (before) { this.old = before; setTimeout(() => { before.close(); if (this.old === before) this.old = null; }, Voice.times.tail); }
      this.on.ears(true);
      clearTimeout(this.roll); this.roll = setTimeout(() => {
        if (this.ws !== ws) return;
        if (performance.now() - this.since < Voice.times.most) return this.connect();
        this.deafen(); this.on.ears(false, 'Josh has stopped listening. Use the buttons.');
      }, Voice.times.roll);
    };
    ws.onmessage = e => {
      const m = JSON.parse(e.data);
      if (this.ws !== ws && this.old !== ws) return;
      if (m.t === 'off') { if (this.ws !== ws) return; refused = true; if (this.listenHere()) return; this.on.ears(false, m.why); }
      if (m.t === 'heard' && !this.isEcho(m.text)) { this.drops = 0; if (m.cmd) this.pending = m.cmd.action === 'ask' ? m.cmd.text : ''; else if (this.mode !== 'workout') this.keep(m.text); this.spoken = m.lang ?? this.lang; this.answer(() => this.on.heard(m.text, m.cmd)); }
      if (m.t === 'reply' && 'offer' in m) { // a conversation, kept only while the microphone is on
        if (this.pending) this.said = [...this.said, { role: 'user', content: this.pending }, { role: 'assistant', content: m.text }].slice(-12);
        this.pending = ''; this.offered ||= m.offer;
      }
      if (m.t === 'reply') this.sayAudio(m.text, m.audio, m.lang).catch(() => {}).then(() => { this.on.replied?.(); if (m.offer) this.on.offer?.(); });
      if (m.t === 'reply_failed') this.answer(() => this.on.failed?.(m.offer));
      if (m.t === 'crisis') this.on.crisis?.(m.hurt);
      if (m.t === 'hearing' && !(this.mode === 'workout' && performance.now() < this.until)) this.on.hearing?.(); // not when it may be his own voice
      if (m.t === 'talked_out') this.on.talkedOut?.();
    };
    ws.onclose = () => {
      if (this.ws !== ws) { if (this.next === ws && this.ws) this.next = null; return; } // a spare line failed: the drop below tries again
      if (!refused && this.node && this.drops < 3 && performance.now() - this.since < Voice.times.most) {
        this.ws = null; const mine = this.ear; this.drops++;
        setTimeout(() => { if (this.ear === mine && !this.ws) this.connect(); }, 300 * this.drops); return;
      }
      if (!refused && this.listenHere()) return;
      this.deafen(); this.on.ears(false);
    };
  }
  keep(text) { this.pending = `${this.pending} ${text}`.trim().slice(-1500); }
  chat(text) { this.keep(text); this.send({ t: 'chat', text }); }
  send(m) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }
  deafen() {
    this.ear = null; this.webEars?.stop(); this.webEars = null; clearTimeout(this.roll); const lines = [this.ws, this.old, this.next]; this.ws = this.old = this.next = null; this.said = []; for (const l of lines) l?.close();
    this.node?.disconnect(); this.node = null; this.stream?.getTracks().forEach(t => t.stop()); this.stream = null;
  }
}
