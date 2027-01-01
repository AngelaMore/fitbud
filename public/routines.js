import { ABS, buildSteps, dayKey } from './workout.js';
import { GOALS } from './goals.js';
import { setsFor, worksOf } from './muscles.js';

export const CAP = 20 * 60; // no daily routine may run longer than this, rests included
const warm = ['march', 'armcircles'];
// What each kind of day holds. work, rest and ends are seconds; ends is for each warm-up and cool-down move. Every kind but quick lasts exactly 20 minutes.
export const DAYS = {
  chest: { name: 'Chest day', warm, moves: ['pushups', 'shouldertaps', 'widepushups', 'floorangels', 'plank'], rounds: 3, work: 45, rest: 20, ends: 45, cool: ['cobra', 'catcow', 'childspose'] },
  legs: { name: 'Leg day', warm, moves: ['squats', 'reverselunges', 'bridge', 'calfraises', 'squathold'], rounds: 3, work: 45, rest: 20, ends: 45, cool: ['hipflexor', 'kneestochest', 'childspose'] },
  abs: { name: 'Abs day', warm: ['march', 'sidebends'], moves: ['deadbug', 'crunches', 'heeltaps', 'plank', 'climbers'], rounds: 3, work: 45, rest: 20, ends: 45, cool: ['cobra', 'kneestochest', 'childspose'] },
  back: { name: 'Back day', warm, moves: ['superman', 'birddog', 'bridge', 'floorangels', 'plank'], rounds: 3, work: 45, rest: 20, ends: 45, cool: ['catcow', 'kneestochest', 'childspose'] },
  full: { name: 'Full body day', warm, moves: ['squats', 'pushups', 'bridge', 'climbers', 'superman'], rounds: 3, work: 45, rest: 20, ends: 45, cool: ['hipflexor', 'cobra', 'childspose'] },
  cardio: { name: 'Cardio day', warm, moves: ['jumpingjacks', 'squats', 'highknees', 'climbers', 'reverselunges'], rounds: 3, work: 45, rest: 20, ends: 45, cool: ['hipflexor', 'kneestochest', 'childspose'] },
  stretch: { name: 'Stretch day', warm, moves: ['catcow', 'hipflexor', 'cobra', 'kneestochest', 'sidebends'], rounds: 3, work: 60, rest: 10, ends: 50, cool: ['childspose'] },
  quick: { name: 'Quick abs day', ...ABS },
  ...Object.fromEntries(Object.entries(GOALS).map(([id, { title, moves, sets, work, rest }]) => [id, { name: title, moves, sets, work, rest }])),
  rest: { name: 'Rest day' }
};
export const WEEK = ['chest', 'legs', 'abs', 'back', 'full', 'stretch', 'rest']; // Monday first

// The muscles a day works hard: the main ones in at least two of its moves. They need a full day off afterwards.
export const hardOn = id => { const n = {}; for (const move of DAYS[id]?.moves ?? []) { const w = worksOf(move); if (w && !w.easy) for (const m of w.main) n[m] = (n[m] ?? 0) + 1; } return Object.keys(n).filter(m => n[m] > 1); };
const both = (a, b) => { const other = hardOn(b); return hardOn(a).filter(m => other.includes(m)); };
// Days that work the same muscle hard as the day before. Sunday comes before Monday.
export const clashes = week => week.map((id, i) => ({ day: i, before: (i + 6) % 7, muscles: both(week[(i + 6) % 7], id) })).filter(c => c.muscles.length);
// Picking a goal puts its workout on every other day, with other muscles or a stretch in between. Rest days stay, as long as a day is left to work out on.
const BETWEEN = { loss: ['chest', 'back', 'stretch'], gain: ['abs', 'back', 'stretch'], fit: ['chest', 'stretch', 'chest'] };
export function goalWeek(goal, week) {
  const days = week.some(d => d !== 'rest') ? week : WEEK, first = Math.max(0, days.indexOf('rest')), out = [...days]; let n = 0;
  for (let i = 0; i < 7; i++) { const at = (first + i) % 7; if (days[at] === 'rest') { n = 0; continue; } out[at] = n === 6 ? 'stretch' : n % 2 ? BETWEEN[goal][(n - 1) / 2] : goal; n++; }
  return out;
}
// The next day that works a muscle, from today on: { away, id }, or nothing.
export function nextFor(muscle, week, date = new Date()) {
  for (const part of ['main', 'also']) for (let away = 0; away < 7; away++) { const id = week[(mondayFirst(date) + away) % 7]; if (DAYS[id].moves?.some(m => { const w = worksOf(m); return w && !w.easy && w[part].includes(muscle); })) return { away, id }; }
  return null;
}
// Why a full workout may be too much right now, from what the log says: { why: 'today' } or { why: 'yesterday', muscles }, or nothing.
export function tooMuch(id, today, yesterday) {
  const hard = hardOn(id); if (!hard.length) return null;
  if (Object.values(setsFor(today)).some(n => n >= 6)) return { why: 'today', muscles: hard };
  const had = setsFor(yesterday), again = hard.filter(m => had[m] >= 4); return again.length ? { why: 'yesterday', muscles: again } : null;
}
// The word in a calendar square.
export const SHORT = { chest: 'Chest', legs: 'Legs', abs: 'Abs', back: 'Back', full: 'Full', cardio: 'Cardio', stretch: 'Stretch', quick: 'Abs', loss: 'Burn', gain: 'Build', fit: 'Fit', rest: 'Rest' };
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const length = steps => steps.reduce((a, s) => a + s.secs, 0);
export const minutes = steps => Math.ceil(length(steps) / 60);

// Drops rounds, then moves, until the routine fits under the cap.
export function fitDay(day, cap = CAP) {
  const d = { ...day, moves: [...day.moves] };
  while (length(buildSteps('full', d)) > cap) {
    if (d.sets) throw new Error('This routine cannot fit in the time limit');
    if (d.rounds > 1) d.rounds--;
    else if (d.moves.length > 1) d.moves.pop();
    else throw new Error('This routine cannot fit in the time limit');
  }
  return d;
}
// gentle: 15 seconds less work and 15 more of rest in every set, for someone's first workouts. The length stays the same.
export const FIRST = 3;
export const routine = (id, kind = 'full', gentle = false) => { const d = DAYS[id]; return buildSteps(kind, fitDay(gentle && d.rounds > 2 ? { ...d, work: d.work - 15, rest: d.rest + 15 } : d)); };

const mondayFirst = d => (d.getDay() + 6) % 7;
export const cleanWeek = w => WEEK.map((d, i) => Array.isArray(w) && Object.hasOwn(DAYS, w[i] ?? '') ? w[i] : d);
export const dayFor = (week, date = new Date()) => week[mondayFirst(date)];

// Changing a rest day into a workout must not break a streak that already passed over it, so those past dates are remembered.
export function pastDates(weekday, today = new Date(), weeks = 60) {
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((mondayFirst(today) - weekday + 7) % 7 || 7), 12);
  return Array.from({ length: weeks }, () => { const k = dayKey(d); d.setDate(d.getDate() - 7); return k; });
}
