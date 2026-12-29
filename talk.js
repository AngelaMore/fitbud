// Open conversation, for bad days, walks and workouts. People pause while they talk, so Josh waits for a real silence before he answers.
import { isCrisis, parseVent, parseWalk } from './commands.js';

const MAX_TALKS = 40; // answers per connection, so an open microphone can't use up the credits
export class Talk {
  // think({ mode, history, offer, minutesLeft }) gives Josh's words, or { text, lang, mood }, voice(text, { lang, mood }) gives their audio, tell(message) reaches the phone.
  constructor({ think, voice, tell, wait = 1500, clock = Date.now }) {
    Object.assign(this, { think, voice, tell, wait, clock });
    this.mode = 'vent'; this.minutesLeft = 15; this.history = []; this.pending = ''; this.offered = false; this.over = false;
    this.busy = false; this.count = 0; this.moved = 0; this.retried = false; this.began = null; this.timer = null;
  }
  setMode(mode) { if (mode !== this.mode) { this.mode = mode; this.drop(); } }
  // In a workout people have less breath and less time, so Josh answers sooner.
  arm() { clearTimeout(this.timer); this.timer = setTimeout(() => this.answer(), this.mode === 'workout' ? this.wait / 2 : this.wait); this.timer.unref?.(); }
  drop() { clearTimeout(this.timer); this.timer = null; this.pending = ''; this.moved++; }
  // The phone opens a new line every few minutes, and passes on what was said so that Josh doesn't lose the thread.
  recall({ history, offered }) {
    if (!Array.isArray(history) || history.length > 12 || history.length % 2) return;
    if (!history.every((h, i) => h?.role === (i % 2 ? 'assistant' : 'user') && typeof h.content === 'string' && h.content.trim())) return;
    this.history = history.map(h => ({ role: h.role, content: h.content.slice(0, 1500) })); this.offered = offered === true;
  }
  stop() { this.over = true; this.drop(); }

  // Someone is in the middle of a sentence.
  hearing() { if (this.over) return; this.moved++; this.tell({ t: 'hearing' }); if (this.pending) this.arm(); }
  // Someone said "Josh" and then a question: no need to wait for more.
  ask(text) { if (this.over) return; this.moved++; this.pending = `${this.pending} ${text}`.trim().slice(-1500); clearTimeout(this.timer); return this.answer(); }
  nudge() { if (this.pending && !this.over) this.arm(); }
  // plain is the same in English, for the checks, when text is in a language they don't know.
  heard(text, plain = text, lang) {
    if (this.over || !text.trim()) return;
    this.began ??= this.clock();
    if (isCrisis(text) || isCrisis(plain)) return this.crisis();
    if (this.mode !== 'workout') { // workout commands were already taken out before this
      const cmd = this.mode === 'walk' ? parseWalk(plain) : parseVent(plain, this.offered);
      this.tell({ t: 'heard', text, cmd, lang });
      if (cmd) return this.drop();
    }
    this.moved++; this.pending = `${this.pending} ${text}`.trim().slice(-1500); this.arm();
  }
  crisis(hurt = false) { this.stop(); this.history = []; this.tell({ t: 'crisis', ...(hurt && { hurt }) }); }

  async answer() {
    if (this.over || this.busy || !this.pending) return;
    if (this.count >= MAX_TALKS) { this.pending = ''; return this.tell({ t: 'talked_out' }); }
    const text = this.pending, mode = this.mode; this.pending = ''; this.busy = true; this.count++;
    const moved = this.moved, turns = this.history.length / 2;
    // The second answer, or the first after a minute and a half, leads into the walk.
    const offer = mode === 'vent' && !this.offered && (turns >= 1 || this.clock() - this.began > 90000);
    const history = [...this.history, { role: 'user', content: text }];
    let said = null, audio = null, how = {};
    try {
      const got = await this.think({ mode, history, offer, minutesLeft: this.minutesLeft }); said = got.text ?? got; if (got.text) how = { lang: got.lang, mood: got.mood };
      if (/^\W*help\W*$/i.test(said)) { this.busy = false; if (!this.over) this.crisis(); return; }
      audio = (await this.voice(said, how)).toString('base64');
    } catch (e) { console.error(e.message); }
    this.busy = false;
    if (this.over || mode !== this.mode) return;
    // They went on talking meanwhile: listen to the rest first, but don't put the answer off forever.
    if (moved !== this.moved && !this.retried) { this.retried = true; this.pending = `${text} ${this.pending}`.trim(); return this.arm(); }
    this.retried = false;
    if (offer) this.offered = true;
    if (said) { this.history = [...history, { role: 'assistant', content: said }].slice(-12); this.tell({ t: 'reply', text: said, audio, offer, ...how }); }
    else this.tell({ t: 'reply_failed', offer });
    if (this.pending) this.arm();
  }
}
