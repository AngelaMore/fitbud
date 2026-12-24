const MOVES = ['deadbug', 'crunches', 'heeltaps', 'plank', 'climbers'];

// kind: 'full' (10:00), 'short' (3:00) or 'demo' (about a minute, for showing the app)
export function buildSteps(kind = 'full') {
  const steps = [];
  const add = (move, secs, round, n) => steps.push({ move, secs, round, n });
  const t = { full: { rounds: 2, work: 35, rest: 10 }, short: { rounds: 1, work: 25, rest: 5 }, demo: { rounds: 1, work: 8, rest: 4 } }[kind];
  if (kind === 'full') { add('march', 30); add('sidebends', 30); } else add('march', kind === 'short' ? 20 : 6);
  for (let round = 1; round <= t.rounds; round++)
    MOVES.forEach((move, i) => { add(move, t.work, round, i + 1); add('rest', t.rest, round, i + 1); });
  if (kind === 'full') { add('cobra', 30); add('kneestochest', 30); add('childspose', 30); } else add('childspose', kind === 'short' ? 10 : 5);
  return steps;
}

// Works from the clock rather than counting ticks, so a phone that slows down in the background still ends on time.
export class Session {
  constructor(steps, clock = () => performance.now()) {
    this.steps = steps; this.clock = clock; this.idx = 0; this.at = clock() + 4000; this.paused = null;
  }
  pos() {
    let ms = (this.paused ?? this.clock()) - this.at;
    if (ms < 0) return { idx: this.idx, countIn: Math.ceil(-ms / 1000), left: this.steps[this.idx].secs, done: false };
    for (let i = this.idx; i < this.steps.length; i++) {
      const len = this.steps[i].secs * 1000;
      if (ms < len) return { idx: i, countIn: 0, left: Math.ceil((len - ms) / 1000), done: false };
      ms -= len;
    }
    return { idx: this.steps.length - 1, countIn: 0, left: 0, done: true };
  }
  pause() { if (this.paused !== null || this.pos().done) return false; this.paused = this.clock(); return true; }
  resume() { if (this.paused === null) return false; this.at += this.clock() - this.paused; this.paused = null; return true; }
  next() {
    const p = this.pos(); if (this.paused !== null || p.countIn || p.done) return false;
    let i = p.idx + 1; while (this.steps[i]?.move === 'rest') i++;
    if (i >= this.steps.length) return false;
    this.idx = i; this.at = this.clock(); return true;
  }
}

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// Counts back from today. A day that is still open does not break the streak.
export function streakOf(days, today = new Date()) {
  const set = new Set(days), d = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12);
  let n = 0;
  if (!set.has(dayKey(d))) d.setDate(d.getDate() - 1);
  while (set.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
