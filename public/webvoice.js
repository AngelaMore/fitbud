// The browser's own ears and mouth (Web Speech API), for when Sarvam can't be reached. In Chrome the speech is sent to Google.
import { translated } from './langs.js';
const Ears = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
export const canHear = () => Boolean(Ears);
// The orders are written in English, Hindi and Marathi. In the other languages it hears English.
const code = lang => lang === 'hi' || lang === 'mr' ? `${lang}-IN` : 'en-IN';

export class WebEars {
  // on: { open, hearing, text, lost(why) }
  constructor(lang, on) { this.lang = lang; this.on = on; this.fails = 0; this.live = true; this.start(); }
  start() {
    const r = this.r = new Ears(); r.lang = code(this.lang); r.continuous = true; r.interimResults = true;
    r.onstart = () => { this.began = performance.now(); if (this.live) this.on.open(); };
    r.onresult = e => {
      if (!this.live) return; this.fails = 0;
      for (let i = e.resultIndex; i < e.results.length; i++) { const text = e.results[i][0].transcript.trim(); if (!text) continue; e.results[i].isFinal ? this.on.text(text) : this.on.hearing(); }
    };
    r.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') this.lose('Microphone is off. Tap a phrase instead.'); else if (e.error !== 'no-speech' && e.error !== 'aborted') this.fails++; };
    // Browsers stop listening after a silence, so it starts again until it is told to stop.
    r.onend = () => { if (!this.live) return; if (this.fails > 3) return this.lose("Josh can't hear you right now. Tap a phrase instead."); setTimeout(() => { if (this.live) this.start(); }, 250 * (this.fails + 1)); };
    try { r.start(); } catch { this.lose("Josh can't hear you right now. Tap a phrase instead."); }
  }
  lose(why) { if (!this.live) return; this.stop(); this.on.lost(why); }
  stop() { this.live = false; try { this.r.abort(); } catch {} }
}

const mouth = globalThis.speechSynthesis;
// Some phones only let a page speak if the first time follows a tap. This also makes the browser load its voices.
export function wakeMouth() { try { mouth?.getVoices(); mouth?.speak(new SpeechSynthesisUtterance('')); } catch {} }
export function hushMouth() { try { mouth?.cancel(); } catch {} }
const MAN = /\bmale|ravi|prabhat|madhur|hemant|rishi|aaron|daniel/i, WOMAN = /female|heera|neerja|kalpana|swara|aarohi|lekha|veena|kiyara|isha|samantha|zira|google हिन्दी/i;
function voiceFor(lang, coach) {
  const fit = (mouth?.getVoices() ?? []).filter(v => v.lang.replace('_', '-').toLowerCase().startsWith(lang === 'od' ? 'or' : lang));
  const score = v => (/-IN$/i.test(v.lang.replace('_', '-')) ? 2 : 0) + ((coach === 'her' ? WOMAN : MAN).test(v.name) ? 3 : 0);
  return fit.sort((a, b) => score(b) - score(a))[0];
}
// Speaks, and resolves true once it is over. False means the browser has no voice for this language.
export function webSay(text, lang, { started, word, coach } = {}) {
  const voice = voiceFor(lang, coach); if (!voice) return Promise.resolve(false);
  return new Promise(done => {
    const u = new SpeechSynthesisUtterance(text), secs = text.length / (coach === 'her' ? 11.5 : 14) + 0.6; let began = false;
    u.voice = voice; u.lang = voice.lang; u.rate = coach === 'her' ? 0.9 : 1.1; u.pitch = coach === 'her' ? 1 : 1.02; u.volume = 1;
    const end = ok => { clearTimeout(limit); done(ok); };
    const limit = setTimeout(() => { mouth.cancel(); end(began); }, (secs * 2 + 3) * 1000); // some browsers never say that they have finished
    u.onstart = () => { began = true; started?.(secs); }; u.onboundary = () => word?.();
    u.onend = () => end(true); u.onerror = () => end(began);
    mouth.cancel(); mouth.speak(u);
  });
}
export const webLang = (text, line, lang) => translated(lang) && text === line.en ? 'en' : lang;
