// Walk mode: a step counter and a clock that only runs while someone is walking. No browser parts, so it can be tested.
export const WALK_SECS = 15 * 60;
export const IDLE = 20000; // this long without a step and the clock waits

// Finds steps in the phone's motion readings: a bump above the running average, in a walking rhythm.
// One knock or a phone being picked up is not a walk, so the first four steps only count once the fourth arrives.
export class StepCounter {
  constructor() { this.avg = null; this.smooth = 0; this.up = false; this.last = -Infinity; this.run = 0; this.at = null; }
  // size is the strength of the acceleration in m/s², gravity included; t is in ms. Returns how many steps to add.
  add(size, t) {
    if (this.avg === null) { this.avg = size; this.at = t; return 0; }
    const dt = Math.min(200, Math.max(1, t - this.at)); this.at = t;
    this.avg += (size - this.avg) * (1 - Math.exp(-dt / 1000));
    this.smooth += (size - this.avg - this.smooth) * (1 - Math.exp(-dt / 60));
    if (this.smooth < 0.1) this.up = false;
    if (this.up || this.smooth < 0.6) return 0;
    this.up = true;
    const gap = t - this.last; if (gap < 280) return 0;
    this.last = t; this.run = gap <= 1500 ? this.run + 1 : 1;
    return this.run < 4 ? 0 : this.run === 4 ? 4 : 1;
  }
}

export class Walk {
  constructor(secs = WALK_SECS, clock = () => performance.now()) {
    this.total = secs * 1000; this.clock = clock; this.walked = 0; this.at = clock(); this.steps = 0;
    this.tracking = true; this.lastStep = null; this.paused = false;
  }
  step(n = 1) { this.pos(); this.steps += n; if (!this.paused) this.lastStep = this.clock(); }
  // Without a motion sensor, or when it misses someone's steps, the clock simply runs.
  untrack() { this.pos(); this.tracking = false; }
  // The sensor woke up late: go back to counting, and give credit for the time so far.
  track() { this.pos(); this.tracking = true; this.lastStep = this.clock(); }
  pause() { if (this.paused) return false; this.pos(); this.paused = true; return true; }
  resume() { if (!this.paused) return false; this.pos(); this.paused = false; if (this.lastStep !== null) this.lastStep = this.clock(); return true; }
  pos() {
    const now = this.clock(), until = this.tracking ? (this.lastStep === null ? -Infinity : this.lastStep + IDLE) : Infinity;
    if (!this.paused) this.walked = Math.min(this.total, this.walked + Math.max(0, Math.min(now, until) - this.at));
    this.at = now;
    const state = this.paused ? 'paused' : now < until ? 'walking' : this.lastStep === null ? 'waiting' : 'stopped';
    return { state, left: Math.ceil((this.total - this.walked) / 1000), part: this.walked / this.total, done: this.walked >= this.total };
  }
}
export const clockText = secs => `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
