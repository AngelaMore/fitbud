// Decides what Josh says while someone is exercising, from the clock, the pauses and what the camera counted. It only picks a line: app.js says it.
// Safety comes first: he slows people down, offers rest, and never pushes anyone who is hurt, tired or not keeping up.
import { busy, counts, holds, steps } from './reps.js';

export const GAP = 5000; // quiet between two of these lines
const PUSH = ['push1', 'push2', 'push3'], FLOOR = new Set(['pushups', 'widepushups', 'shouldertaps', 'climbers', 'crunches', 'bridge', 'plank', 'deadbug', 'heeltaps', 'superman', 'birddog', 'floorangels']);
const MARKS = [1, 5, 10, 15, 20, 30], STEP_MARKS = [20, 40, 60];
export class Coach {
  constructor(all) { this.total = all.reduce((a, s) => a + s.secs, 0); this.all = all; this.once = new Set(); this.pushes = 0; this.lost = 0; this.hurt = false; this.paused = 0; this.begin(0); }
  begin(idx) { this.idx = idx; this.step = this.all[idx]; this.told = new Set(); this.nudges = 0; this.nudgedAt = -Infinity; this.mark = 0; this.tired = false; this.waiting = false; }
  after(left) { return this.all.slice(this.idx + 1).reduce((a, s) => a + s.secs, left); }
  first(line, where = this.told) { return where.has(line) ? null : (where.add(line), line); }

  // set is what the camera sees of this exercise (Reps in reps.js), or null without a camera.
  // goal is how many reps end the set, if the reps decide and not the clock. into is how long it has taken so far.
  next({ left, now, set = null, eased = false, goal = null, into = this.step.secs - left }) {
    const s = this.step, more = goal && set ? goal - set.count : null;
    if (s.move === 'rest' || this.hurt) return null;
    const seen = set && this.watched({ into, left: goal ? Infinity : left, now, set, goal });
    if (seen?.line) return seen.line;
    if (seen?.hush || this.tired) return null;
    if (goal) {
      if (goal >= 8 && more === 3 && !steps(s.move) && this.first('goal_3')) return 'goal_3';
      if (goal >= 8 && set.count >= goal / 2 && more > 3 && !this.told.has('mid')) { this.told.add('mid'); return this.middle(left, eased); }
      return null;
    }
    // Praise at half time and near the end is for people who are really moving, as far as he can tell.
    if (s.secs >= 25 && left <= Math.floor(s.secs / 2) && left > Math.floor(s.secs / 2) - 4 && !this.told.has('mid')) { this.told.add('mid'); return this.middle(left, eased); }
    if (s.secs >= 35 && left <= 10 && left >= 9 && busy(s.move)) return this.first('last10');
    return null;
  }
  middle(left, eased) {
    const rest = this.after(left);
    if (this.idx === this.all.length - 1) return 'go_last';
    if (rest < 300 && this.total > 480 && this.first('go_five', this.once)) return 'go_five';
    if (rest < this.total / 2 && this.first('go_half', this.once)) return 'go_half';
    if (this.paused && this.first('go_back', this.once)) return 'go_back';
    if (eased && this.first('go_easy', this.once)) return 'go_easy';
    return ['halfway', ...PUSH][this.pushes++ % 4];
  }

  watched({ into, left, now, set, goal }) {
    const s = this.step, late = into >= (FLOOR.has(s.move) ? 14 : 9), nudge = line => { this.nudges++; this.nudgedAt = now; this.waiting = true; return { line }; };
    if (now - set.seenAt > 5000) return into >= 7 && this.lost < 3 && this.first('lost') ? (this.lost++, { line: 'see_lost' }) : { hush: true };
    if (this.waiting && (set.doneAt > this.nudgedAt)) { this.waiting = false; if (this.first('back_on')) return { line: 'back_on' }; }
    // A number to reach makes people hurry, so then he says it more than once.
    if (set.rushing && (this.first('safe_slow') || goal && now - this.slowAt > 12000)) { this.slowAt = now; return { line: 'safe_slow' }; }
    if (set.tiring && !this.tired) { this.tired = true; return { line: 'safe_tired' }; }
    if (this.tired) return { hush: true };

    if (set.count > this.mark) {
      const at = (steps(s.move) ? STEP_MARKS : MARKS).findLast(m => m <= set.count && m > this.mark && set.count - m < (steps(s.move) ? 6 : 2)); this.mark = set.count;
      if (at && !(goal && goal - set.count <= 3)) return { line: 'count_' + at };
    }
    if (holds(s.move)) { const at = [30, 20, 10].find(m => set.held >= m * 1000); if (at && set.inIt && this.first('hold_' + at)) { for (const m of [10, 20]) if (m < at) this.told.add('hold_' + m); return { line: 'hold_' + at }; } }

    const still = busy(s.move) && now - set.movedAt > 6500 || holds(s.move) && !set.inIt && now - set.doneAt > 5000, none = (counts(s.move) || holds(s.move)) && now - set.doneAt > 9000 && !set.inIt;
    if (!late || !(still || none)) return null;
    // Two nudges for each exercise, well apart. After that he leaves people be.
    if (this.nudges >= 2 || now - this.nudgedAt < 9000 || left < 6) return { hush: true };
    if (this.nudges) return nudge('nudge_rest');
    if (holds(s.move)) return nudge(set.held > 4000 ? 'hold_drop' : 'fix_' + s.move);
    if (still) return nudge('nudge_still');
    return nudge(set.short && now - set.shortAt < 9000 ? 'fix_' + s.move : 'nudge_wrong');
  }
}
