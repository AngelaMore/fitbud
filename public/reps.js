// Counts reps and times holds from the joints that watch.js finds. No camera and no page in here, so it can be tested with made-up bodies.
// The limits are starting values from how each move is described in library.js. They have not been checked by a physiotherapist.
const [LS, RS, LE, RE, LW, RW, LH, RH, LK, RK, LA, RA] = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
const mid = (a, b) => a.map((v, i) => (v + b[i]) / 2), sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = v => Math.hypot(...v), gap = (a, b) => len(sub(a, b));
const angle = (a, b, c) => { const u = sub(a, b), v = sub(c, b), m = len(u) * len(v); return m ? Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / m))) * 180 / Math.PI : 180; };
const part = (v, from, to) => (v - from) / (to - from); // 0 at from, 1 at to, either way round

// The few numbers that every move is judged by. Down is positive, as on a screen.
export function measure({ flat, real, wide }) {
  const r = real, s = mid(r[LS], r[RS]), h = mid(r[LH], r[RH]), back = gap(s, h) || 1, thigh = [gap(r[LH], r[LK]), gap(r[RH], r[RK])], leg = (thigh[0] + thigh[1] + gap(r[LK], r[LA]) + gap(r[RK], r[RA])) / 2 || 1;
  const fs = mid(flat[LS], flat[RS]), fh = mid(flat[LH], flat[RH]), fa = mid(flat[LA], flat[RA]);
  return {
    knee: (angle(r[LH], r[LK], r[LA]) + angle(r[RH], r[RK], r[RA])) / 2, elbow: (angle(r[LS], r[LE], r[LW]) + angle(r[RS], r[RE], r[RW])) / 2,
    hips: [angle(r[LS], r[LH], r[LK]), angle(r[RS], r[RH], r[RK])],
    lean: angle([s[0], s[1], s[2]], h, [h[0], h[1] - 1, h[2]]), // 0 is upright, 90 is lying or a plank
    side: Math.atan2((fs[0] - fh[0]) * wide, Math.max(0.01, fh[1] - fs[1])) * 180 / Math.PI,
    stand: (r[LA][1] + r[RA][1]) / 2 - h[1], leg, standFlat: fa[1] - fh[1],
    lift: [part(r[LK][1] - r[LH][1], thigh[0], 0), part(r[RK][1] - r[RH][1], thigh[1], 0)], // 0 is a straight leg, 1 is a level thigh
    kneesApart: Math.abs(r[LK][1] - r[RK][1]) / ((thigh[0] + thigh[1]) / 2 || 1),
    feet: Math.hypot(r[LA][0] - r[RA][0], r[LA][2] - r[RA][2]) / (gap(r[LS], r[RS]) || 1),
    hands: (s[1] - (r[LW][1] + r[RW][1]) / 2) / back, under: Math.max(r[LW][1], r[RW][1]) > s[1] + back * 0.2
  };
}

// For each move: which joints must be in the picture, which way up the body is, and how far into the move it is.
// depth is 0 at rest and 1 when it is deep enough to count. A pair counts each side by itself. e is true for the easier version.
const LEGS = [LH, LK, LA], ARMS = [LS, LE, LW], up = m => m.lean < 65, tall = m => m.lean < 40, floor = m => m.lean > 45, face = m => floor(m) && m.under;
const knees = (e, top) => m => m.lift.map(l => part(l, 0.06, e ? 0.3 : top));
const RULES = {
  squats: { need: LEGS, pose: up, slow: 1300, depth: (m, e) => Math.min(part(m.height, 0.95, e ? 0.84 : 0.72), m.feet > 2 || m.kneesApart > 0.6 ? 0.4 : 9, part(m.knee, 175, e ? 150 : 135)) },
  reverselunges: { need: LEGS, pose: up, slow: 1300, depth: (m, e) => Math.min(part(m.height, 0.95, e ? 0.88 : 0.82), m.feet < (e ? 1.3 : 1.6) && m.kneesApart < 0.3 ? 0.4 : 9) },
  jumpingjacks: { need: [LS, LW, LH, LA], pose: tall, depth: (m, e) => Math.min(part(m.feet, 0.95, e ? 1.3 : 1.55), part(m.hands, -0.55, e ? -0.15 : 0.15)) },
  highknees: { need: LEGS, pose: tall, steps: true, depth: (m, e) => knees(e, 0.6)(m) },
  march: { need: LEGS, pose: tall, steps: true, depth: (m, e) => knees(e, 0.3)(m) },
  sidebends: { need: [LS, LH], pose: up, depth: (m, e) => [m.side, -m.side].map(a => part(a, 4, e ? 10 : 16)) },
  pushups: { need: ARMS, pose: face, slow: 1200, depth: (m, e) => part(m.elbow, 155, e ? 125 : 105) },
  climbers: { need: [LS, LH, LK], pose: face, steps: true, depth: (m, e) => m.hips.map(a => part(a, 155, e ? 120 : 105)) },
  crunches: { need: [LS, LH, LK], pose: m => floor(m) && m.knee < 140, slow: 1200, depth: (m, e, r) => part(r.most('hip', (m.hips[0] + m.hips[1]) / 2) - (m.hips[0] + m.hips[1]) / 2, 3, e ? 8 : 13) },
  bridge: { need: [LS, LH, LK], pose: m => floor(m) && m.knee < 140, slow: 1200, depth: (m, e, r) => part(-r.most('hip', -(m.hips[0] + m.hips[1]) / 2) - (m.hips[0] + m.hips[1]) / 2, -5, e ? -14 : -24) },
  squathold: { need: LEGS, pose: up, hold: true, depth: (m, e) => part(m.height, 0.95, e ? 0.88 : 0.8) },
  plank: { need: [LS, LH, LK], pose: face, hold: true, depth: m => part((m.hips[0] + m.hips[1]) / 2, 115, 148) }
};
RULES.widepushups = RULES.pushups;
export const counts = move => Object.hasOwn(RULES, move) && !RULES[move].hold, holds = move => Boolean(RULES[move]?.hold), steps = move => Boolean(RULES[move]?.steps);
// How many make a set, with a camera: about as many as fit in the planned time at a calm pace, and a third fewer of the easier version.
// Seconds for each one. General guidance: a physiotherapist hasn't checked it.
const PACE = { squats: 3, reverselunges: 4, jumpingjacks: 1.6, highknees: 0.8, march: 1, sidebends: 2.5, pushups: 4, widepushups: 4, climbers: 1, crunches: 3, bridge: 4 };
export function target(move, secs, easier = false) {
  if (!counts(move)) return null;
  const n = secs / PACE[move] * (easier ? 2 / 3 : 1); return Math.max(3, n < 9 ? Math.round(n) : Math.round(n / 5) * 5);
}
// Moves he can't count, but where standing still means that someone has stopped. In the stretches, still is right.
const BUSY = new Set(['armcircles', 'shouldertaps', 'deadbug', 'heeltaps', 'calfraises', 'superman', 'birddog', 'floorangels']);
export const busy = move => counts(move) || BUSY.has(move);

// Whether the joints a move needs are in the picture. One side is enough, because the other is often hidden behind it.
export const inView = (body, need = [LS, LH, LK, LA]) => Boolean(body) && need.every(j => [j, j + 1].some(i => { const [x, y, , sure] = body.flat[i]; return sure > 0.5 && x > -0.02 && x < 1.02 && y > -0.02 && y < 1.03; }));

// One exercise, from its start to its end.
export class Reps {
  constructor(move, easier = false, now = 0) {
    this.move = move; this.rule = RULES[move]; this.easier = easier; this.count = 0; this.held = 0; this.short = 0; this.times = []; this.sides = [0, 0].map(() => ({ peak: 0, open: false }));
    this.seenAt = this.movedAt = this.doneAt = this.shortAt = now; this.seen = false; this.last = null; this.kept = {}; this.best = {}; this.met = false;
  }
  // After a pause, the wait starts over.
  again(now) { this.seenAt = this.movedAt = this.doneAt = this.shortAt = now; this.last = null; this.at = now; this.times = []; for (const s of this.sides) { s.open = false; s.peak = 0; } }
  // The largest value lately. It fades slowly, so that one odd picture doesn't stay.
  most(name, v) { const was = this.kept[name]; return this.kept[name] = was === undefined ? v : Math.max(v, was - Math.abs(was) * 0.0008); }
  // Gives 'rep' when one is finished, 'short' when one didn't go far enough to count, or null.
  see(body, now) {
    this.seen = inView(body, this.rule?.need);
    if (!this.seen) { this.last = null; this.inIt = false; this.at = now; return null; }
    this.seenAt = now; this.met = true; this.stir(body, now);
    if (!this.rule) return null;
    const m = measure(body), k = 0.6; for (const [key, v] of Object.entries(m)) { const w = this.best[key]; if (typeof v === 'number') m[key] = w === undefined ? v : w + (v - w) * k; else if (Array.isArray(v)) m[key] = v.map((x, i) => w ? w[i] + (x - w[i]) * k : x); }
    this.best = m; m.height = (m.stand / this.most('leg', m.leg) + m.standFlat / Math.max(0.01, this.most('flat', m.standFlat))) / 2;
    const gapped = Math.min(400, now - (this.at ?? now)); this.at = now;
    if (!this.rule.pose(m)) { for (const s of this.sides) { s.open = false; s.peak = 0; } this.inIt = false; return null; }
    const depths = [this.rule.depth(m, this.easier, this)].flat(); this.depth = Math.max(...depths);
    if (this.rule.hold) { this.inIt = this.depth >= 1; if (this.inIt) { this.held += gapped; this.doneAt = now; } return null; }
    let said = null;
    depths.forEach((d, i) => {
      const s = this.sides[i]; s.peak = Math.max(s.peak, d); if (d >= 1) s.open = true;
      if (d > 0.35) return;
      // A rep counts on the way back, once the body is almost where it began.
      if (s.open) { this.count++; this.times.push(now - this.doneAt); this.doneAt = now; said = 'rep'; }
      else if (s.peak > 0.55 && !said) { this.short++; this.shortAt = now; said = 'short'; }
      s.open = false; s.peak = 0;
    });
    return said;
  }
  // Whether anything moves, in a way that a shaky picture does not.
  stir(body, now) {
    const pts = [LS, RS, LW, RW, LK, RK, LA, RA].map(i => body.flat[i]), hip = mid(body.flat[LH], body.flat[RH]), size = Math.max(0.12, gap(mid(body.flat[LS], body.flat[RS]), hip));
    if (!this.last) { this.last = pts; this.lastAt = now; this.movedAt = Math.max(this.movedAt, now - 1500); return; }
    if (now - this.lastAt < 500) return;
    if (pts.filter((p, i) => p[3] > 0.5 && Math.hypot(p[0] - this.last[i][0], p[1] - this.last[i][1]) / size > 0.12).length) this.movedAt = now;
    this.last = pts; this.lastAt = now;
  }
  // Four reps in a row faster than is safe for this move.
  get rushing() { const t = this.times.slice(-4); return Boolean(this.rule?.slow) && this.times.length >= 5 && t.every(x => x < this.rule.slow); }
  // Reps that take much longer than the first ones, or stop going all the way, after a good start.
  get tiring() {
    if (!this.rule || this.rule.hold || this.count < 5) return false;
    const start = [...this.times.slice(1, 4)].sort((a, b) => a - b)[1], end = this.times.slice(-2);
    return Boolean(this.rule.slow) && end.every(x => x > start * 1.8) && this.times.length >= 6 || this.short >= 2 && this.shortAt > this.doneAt;
  }
}
