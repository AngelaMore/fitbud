// The original ten minutes of abs. Other days live in routines.js.
export const ABS = { warm: ['march', 'sidebends'], moves: ['deadbug', 'crunches', 'heeltaps', 'plank', 'climbers'], rounds: 2, work: 35, rest: 10, cool: ['cobra', 'kneestochest', 'childspose'] };

// kind: 'full' (the whole day), 'short' (3:00) or 'demo' (about a minute, for showing the app)
export function buildSteps(kind = 'full', day = ABS) {
  if (day.sets) { if (kind === 'full') return bySets(day); day = { ...day, warm: [day.moves[0]], moves: day.moves.slice(1, -1), cool: [day.moves.at(-1)] }; }
  const steps = [];
  const add = (move, secs, round, n) => steps.push({ move, secs, round, n });
  const t = { full: day, short: { rounds: 1, work: 25, rest: 5 }, demo: { rounds: 1, work: 8, rest: 4 } }[kind];
  if (kind === 'full') for (const m of day.warm) add(m, 30); else add(day.warm[0], kind === 'short' ? 20 : 6);
  for (let round = 1; round <= t.rounds; round++)
    (kind === 'full' ? day.moves : day.moves.slice(0, 5)).forEach((move, i) => { add(move, t.work, round, i + 1); add('rest', t.rest, round, i + 1); });
  if (kind === 'full') for (const m of day.cool) add(m, 30); else add(day.cool.at(-1), kind === 'short' ? 10 : 5);
  return steps;
}

// A goal's workout does all the sets of one exercise before the next. The last rest is given to the last stretch.
function bySets({ moves, sets, work, rest }) {
  const steps = moves.flatMap((move, i) => Array.from({ length: sets }, (_, s) => ['work', 'rest'].map(k => ({ move: k === 'rest' ? 'rest' : move, secs: k === 'rest' ? rest : work, round: 1, n: i + 1, set: s + 1, sets }))).flat());
  steps.pop(); steps.at(-1).secs += rest; return steps;
}

// Works from the clock rather than counting ticks, so a phone that slows down in the background still ends on time.
export class Session {
  constructor(steps, clock = () => performance.now()) {
    this.steps = steps; this.clock = clock; this.idx = 0; this.at = clock() + 4000; this.paused = null; this.open = null;
  }
  pos() {
    let ms = (this.paused ?? this.clock()) - this.at;
    if (ms < 0) return { idx: this.idx, countIn: Math.ceil(-ms / 1000), left: this.steps[this.idx].secs, done: false };
    for (let i = this.idx; i < this.steps.length; i++) {
      const len = this.steps[i].secs * 1000, into = Math.floor(ms / 1000);
      if (ms < len || this.open === i) return { idx: i, countIn: 0, left: Math.max(0, Math.ceil((len - ms) / 1000)), into, over: ms >= len, done: false };
      ms -= len;
    }
    return { idx: this.steps.length - 1, countIn: 0, left: 0, done: true };
  }
  pause() { if (this.paused !== null || this.pos().done) return false; this.paused = this.clock(); return true; }
  resume() { if (this.paused === null) return false; this.at += this.clock() - this.paused; this.paused = null; return true; }
  // A step that is open waits for reps, not for the clock. Closing it hands it back to the clock: if its time is up, the next step starts now.
  close() { const p = this.pos(); this.open = null; if (p.over) this.end(p.idx); }
  end(i = this.pos().idx) { this.open = null; const last = i + 1 >= this.steps.length; this.idx = last ? i : i + 1; this.at = this.clock() - (last ? this.steps[i].secs * 1000 : 0); }
  next() {
    const p = this.pos(); if (this.paused !== null || p.countIn || p.done) return false;
    const here = this.steps[p.idx];
    let i = p.idx + 1; while (this.steps[i]?.move === 'rest' || here.set && here.move !== 'rest' && this.steps[i]?.n === here.n) i++; // skipping an exercise skips all its sets
    if (i >= this.steps.length) return false;
    this.idx = i; this.at = this.clock(); this.open = null; return true;
  }
}

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// Counts back from today. A day that is still open does not break the streak, and neither does a planned rest day.
export function streakOf(days, today = new Date(), isRest = () => false) {
  const set = new Set(days), d = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12);
  let n = 0;
  if (!set.has(dayKey(d))) d.setDate(d.getDate() - 1);
  for (let rests = 0; ; d.setDate(d.getDate() - 1)) {
    if (set.has(dayKey(d))) { n++; rests = 0; } else if (!isRest(d) || ++rests > 7) break; // a whole week of rest does end it
  }
  return n;
}
