import { LINES } from './lines.js';
import { translated } from './langs.js';
import { soundsLike } from './smalltalk.js';
const plain = s => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim();

// Josh's mouth and ears. Everything still works by touch if either is missing.
export class Voice {
  static times = { roll: 270000, tail: 6000, most: 30 * 60000 }; // Vercel cuts a line after 5 minutes, so a new one starts before that
  // extra goes along when the microphone opens, so that the server knows which physio session this is.
  constructor(lang, on, extra = () => ({})) { this.lang = lang; this.on = on; this.extra = extra; this.clips = new Map(); this.lines = new Map(); this.saying = ''; this.until = 0; this.replying = 0; this.turns = false; }
  async open() { this.ctx ??= new AudioContext(); if (this.ctx.state !== 'running') await this.ctx.resume(); }
  // Josh's line in the user's language. If the translation can't be had, English is better than nothing.
  words(id) {
    if (!this.lines.has(id)) this.lines.set(id, fetch(`/api/line?line=${id}&lang=${this.lang}`).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); }).catch(() => { this.lines.delete(id); return LINES[id].en; }));
    return this.lines.get(id);
  }
  load(id, headers) {
    if (LINES[id] && !LINES[id][this.lang]) this.words(id);
    if (!this.clips.has(id)) {
      const p = fetch(id.startsWith('/') ? id : `/api/say?line=${id}&lang=${this.lang}`, { headers }).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(b => this.ctx.decodeAudioData(b));
      p.catch(() => this.clips.delete(id)); this.clips.set(id, p);
    }
    return this.clips.get(id);
  }
  // own is for a physio's words, which are not in LINES: { text, headers }, with id as the address of the audio.
  async say(id, own) {
    const turn = this.turn = Symbol(), text = own?.text ?? LINES[id][this.lang] ?? await this.words(id);
    if (this.turn !== turn) return;
    this.on.caption(text);
    try { const clip = await this.load(id, own?.headers); if (this.turn === turn) await this.play(clip, text); }
    catch { if (this.turn === turn) await new Promise(r => setTimeout(r, 1500)); } // no audio: leave time to read the caption
  }
  // An answer waits for the cue Josh is in the middle of, and is dropped if the microphone has closed since.
  async sayAudio(text, b64) {
    if (!this.turns) { for (let i = 0; i < 60 && this.talking(); i++) await new Promise(r => setTimeout(r, 100)); if (!this.ear) return; }
    this.on.caption(text); const turn = this.turn = Symbol();
    const clip = await this.ctx.decodeAudioData(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer);
    if (this.turn === turn) { this.replying = performance.now() + clip.duration * 1000; await this.play(clip, text); }
  }
  play(clip, text) {
    this.src?.stop();
    const src = this.src = this.ctx.createBufferSource(); src.buffer = clip; src.connect(this.ctx.destination); src.start();
    this.saying = plain(text); this.until = performance.now() + clip.duration * 1000 + 900;
    return new Promise(r => { src.onended = r; });
  }
  beep(high) {
    if (this.ctx?.state !== 'running') return;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain(), t = this.ctx.currentTime;
    o.frequency.value = high ? 880 : 520; g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(g).connect(this.ctx.destination); o.start(); o.stop(t + 0.2);
  }
  // While Josh is speaking in a conversation, or in a language that is heard as English, he sends silence, or he would answer his own voice.
  talking() { return performance.now() < this.until - 600; }
  hush() { this.turn = null; this.until = this.replying = 0; this.src?.stop(); this.src = null; }
  // The speaker can leak into the microphone, so Josh ignores his own words.
  isEcho(text) { return performance.now() < this.until && this.saying.includes(plain(text)); }

  // For chat, where a slightly misheard echo would make him answer himself.
  isLeak(text) { return performance.now() < this.until + 600 && soundsLike(text, this.saying); }

  async listen(mode) {
    if (this.ear && this.mode !== mode) this.pending = '';
    if (this.ws || this.node) { this.mode = mode; this.send({ t: 'mode', mode, ...this.extra() }); if (this.ws?.readyState === 1) this.on.ears(true); return; }
    const mine = this.ear = Symbol();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      if (this.ear !== mine) return stream.getTracks().forEach(t => t.stop());
      this.stream = stream;
      await this.ctx.audioWorklet.addModule('/mic.js');
      if (this.ear !== mine) return;
      this.mode = mode; this.said = []; this.pending = ''; this.offered = false; this.since = performance.now(); this.drops = 0; this.old = null;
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
      this.send({ t: 'hello', lang: this.lang, mode: this.mode, ...known, ...this.extra() });
      if (!this.node) {
        const src = this.ctx.createMediaStreamSource(this.stream); this.node = new AudioWorkletNode(this.ctx, 'mic');
        this.node.port.onmessage = e => {
          const quiet = new ArrayBuffer(e.data.byteLength);
          if (this.old?.readyState === 1) this.old.send(quiet); // silence lets it finish the last sentence
          if (this.ws?.readyState === 1) this.ws.send((this.turns || translated(this.lang)) && this.talking() ? quiet : e.data);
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
      if (m.t === 'off') { if (this.ws !== ws) return; refused = true; this.on.ears(false, m.why); }
      if (m.t === 'heard' && !this.isEcho(m.text)) { this.drops = 0; if (m.cmd) this.pending = m.cmd.action === 'ask' ? m.cmd.text : ''; else if (this.mode !== 'workout') this.keep(m.text); this.on.heard(m.text, m.cmd); }
      if (m.t === 'reply' && 'offer' in m) { // a conversation, kept only while the microphone is on
        if (this.pending) this.said = [...this.said, { role: 'user', content: this.pending }, { role: 'assistant', content: m.text }].slice(-12);
        this.pending = ''; this.offered ||= m.offer;
      }
      if (m.t === 'reply') this.sayAudio(m.text, m.audio).catch(() => {}).then(() => { this.on.replied?.(); if (m.offer) this.on.offer?.(); });
      if (m.t === 'reply_failed') this.on.failed?.(m.offer);
      if (m.t === 'crisis') this.on.crisis?.();
      if (m.t === 'hearing') this.on.hearing?.();
      if (m.t === 'talked_out') this.on.talkedOut?.();
    };
    ws.onclose = () => {
      if (this.ws !== ws) { if (this.next === ws && this.ws) this.next = null; return; } // a spare line failed: the drop below tries again
      if (!refused && this.node && this.drops < 3 && performance.now() - this.since < Voice.times.most) {
        this.ws = null; const mine = this.ear; this.drops++;
        setTimeout(() => { if (this.ear === mine && !this.ws) this.connect(); }, 300 * this.drops); return;
      }
      this.deafen(); this.on.ears(false);
    };
  }
  keep(text) { this.pending = `${this.pending} ${text}`.trim().slice(-1500); }
  chat(text) { this.keep(text); this.send({ t: 'chat', text }); }
  send(m) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }
  deafen() {
    this.ear = null; clearTimeout(this.roll); const lines = [this.ws, this.old, this.next]; this.ws = this.old = this.next = null; this.said = []; for (const l of lines) l?.close();
    this.node?.disconnect(); this.node = null; this.stream?.getTracks().forEach(t => t.stop()); this.stream = null;
  }
}
