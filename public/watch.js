// Josh's eyes. Takes a few small pictures a second from the camera, and gives the joints a worker found in them. The pictures stay on this device.
const EVERY = 80, WIDE = 384;
export class Watcher {
  // on.body(body or null, time), on.state('loading', 'ready' or 'failed')
  constructor(on) { this.on = on; this.state = 'off'; this.video = null; this.busy = false; }
  // Can be called early: the first time there are about 9 MB to fetch.
  open() {
    if (this.worker || this.state === 'failed') return;
    this.set('loading');
    try { this.worker = new Worker('/watch-worker.js'); } catch { return this.fail(); }
    this.worker.onerror = e => { console.warn('Josh cannot watch:', e.message); if (this.state === 'loading') this.fail(); };
    this.worker.onmessage = ({ data: m }) => {
      if (m.t === 'ready') this.set('ready'); if (m.t === 'failed') { console.warn('Josh cannot watch:', m.why); this.fail(); }
      if (m.t === 'body') { this.busy = false; if (this.video) this.on.body(m.body, m.now); }
    };
  }
  fail() { this.worker?.terminate(); this.worker = null; this.set('failed'); }
  set(s) { this.state = s; this.on.state?.(s); }
  watch(video) { this.open(); this.video = video; if (!this.timer) this.timer = setInterval(() => this.look(), EVERY); }
  async look() {
    const v = this.video; if (this.busy || this.state !== 'ready' || !v || v.readyState < 2 || !v.videoWidth || document.hidden) return;
    this.busy = true;
    try { const now = performance.now(), frame = await createImageBitmap(v, { resizeWidth: WIDE, resizeHeight: Math.round(WIDE * v.videoHeight / v.videoWidth) }); if (!this.worker) return frame.close(); this.worker.postMessage({ frame, now }, [frame]); }
    catch { this.busy = false; }
  }
  // The worker is let go too, because the model holds a lot of memory.
  close() { clearInterval(this.timer); this.timer = null; this.video = null; this.busy = false; this.worker?.terminate(); this.worker = null; if (this.state !== 'failed') this.state = 'off'; }
}
