import { ABS, buildSteps, dayKey } from './workout.js';
import { GOALS } from './goals.js';

export const CAP = 20 * 60; // no daily routine may run longer than this, rests included
const warm = ['march', 'armcircles'];
// What each kind of day holds. work and rest are seconds.
export const DAYS = {
  chest: { name: 'Chest day', warm, moves: ['pushups', 'shouldertaps', 'widepushups', 'floorangels', 'plank'], rounds: 3, work: 40, rest: 15, cool: ['cobra', 'catcow', 'childspose'] },
  legs: { name: 'Leg day', warm, moves: ['squats', 'reverselunges', 'bridge', 'calfraises', 'squathold'], rounds: 3, work: 40, rest: 15, cool: ['hipflexor', 'kneestochest', 'childspose'] },
  abs: { name: 'Abs day', warm: ['march', 'sidebends'], moves: ['deadbug', 'crunches', 'heeltaps', 'plank', 'climbers'], rounds: 3, work: 40, rest: 15, cool: ['cobra', 'kneestochest', 'childspose'] },
  back: { name: 'Back day', warm, moves: ['superman', 'birddog', 'bridge', 'floorangels', 'plank'], rounds: 3, work: 40, rest: 15, cool: ['catcow', 'kneestochest', 'childspose'] },
  full: { name: 'Full body day', warm, moves: ['squats', 'pushups', 'bridge', 'climbers', 'superman'], rounds: 3, work: 40, rest: 15, cool: ['hipflexor', 'cobra', 'childspose'] },
  cardio: { name: 'Cardio day', warm, moves: ['jumpingjacks', 'squats', 'highknees', 'climbers', 'reverselunges'], rounds: 3, work: 40, rest: 15, cool: ['hipflexor', 'kneestochest', 'childspose'] },
  stretch: { name: 'Stretch day', warm, moves: ['catcow', 'hipflexor', 'cobra', 'kneestochest', 'sidebends'], rounds: 3, work: 45, rest: 10, cool: ['childspose'] },
  quick: { name: 'Quick abs day', ...ABS },
  ...Object.fromEntries(Object.entries(GOALS).map(([id, { title, moves, sets, work, rest }]) => [id, { name: title, moves, sets, work, rest }])),
  rest: { name: 'Rest day' }
};
export const WEEK = ['chest', 'legs', 'abs', 'back', 'full', 'stretch', 'rest']; // Monday first
// Picking a goal fills the week with its workout. Rest days stay, as long as a day is left to work out on.
export const goalWeek = (goal, week) => (week.some(d => d !== 'rest') ? week : WEEK).map(d => d === 'rest' ? d : goal);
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
export const routine = (id, kind = 'full') => buildSteps(kind, fitDay(DAYS[id]));

const mondayFirst = d => (d.getDay() + 6) % 7;
export const cleanWeek = w => WEEK.map((d, i) => Array.isArray(w) && Object.hasOwn(DAYS, w[i] ?? '') ? w[i] : d);
export const dayFor = (week, date = new Date()) => week[mondayFirst(date)];

// Changing a rest day into a workout must not break a streak that already passed over it, so those past dates are remembered.
export function pastDates(weekday, today = new Date(), weeks = 60) {
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((mondayFirst(today) - weekday + 7) % 7 || 7), 12);
  return Array.from({ length: weeks }, () => { const k = dayKey(d); d.setDate(d.getDate() - 7); return k; });
}
