// Averages the phone's microphone down to 16 kHz mono 16-bit, in 100 ms pieces.
class Mic extends AudioWorkletProcessor {
  constructor() { super(); this.step = sampleRate / 16000; this.sum = 0; this.n = 0; this.edge = this.step; this.pos = 0; this.out = new Int16Array(1600); this.len = 0; }
  process([[ch]]) {
    if (!ch) return true;
    for (const v of ch) {
      this.sum += v; this.n++; this.pos++;
      if (this.pos >= this.edge) {
        this.out[this.len++] = Math.max(-1, Math.min(1, this.sum / this.n)) * 32767;
        this.sum = this.n = 0; this.edge += this.step;
        if (this.len === 1600) { this.port.postMessage(this.out.buffer, [this.out.buffer]); this.out = new Int16Array(1600); this.len = 0; }
      }
    }
    return true;
  }
}
registerProcessor('mic', Mic);
