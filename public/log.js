// What someone did and weighed, day by day. Kept in the browser, and in the account if there is one.
// One entry is one exercise at one time: { id, day: 'YYYY-MM-DD', at: 'HH:MM', move or name, sets, reps, secs, kg, by }.
//   move is an id from library.js; name is used for something typed in. reps and secs are totals over all sets, and kg is a weight held.
//   by is 'camera', 'timer' or 'hand'. gone: true marks an entry that was removed, so that another phone doesn't bring it back.
// Body weights are { 'YYYY-MM-DD': [kg, when it was typed in] }, and 0 kg means removed.
import { LIBRARY } from './library.js';
import { BANDS, readBody, within } from './goals.js';
import { dayKey } from './workout.js';

const MOST = 3000, DAY = /^\d{4}-(0\d|1[0-2])-([0-2]\d|3[01])$/;
const num = (v, max, whole = true) => Number.isFinite(v) && v > 0 && v <= max ? whole ? Math.round(v) : Math.round(v * 10) / 10 : undefined;
export const cleanText = s => typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40).trim() : '';

export function cleanEntry(e) {
  if (!e || typeof e.id !== 'string' || !/^[\w-]{1,60}$/.test(e.id) || !DAY.test(e.day ?? '')) return null;
  if (e.gone === true) return { id: e.id, day: e.day, gone: true };
  const move = typeof e.move === 'string' && Object.hasOwn(LIBRARY, e.move) ? e.move : undefined, name = move ? undefined : cleanText(e.name); if (!move && !name) return null;
  const out = { id: e.id, day: e.day, at: /^([01]\d|2[0-3]):[0-5]\d$/.test(e.at ?? '') ? e.at : undefined, move, name, sets: num(e.sets, 100), reps: num(e.reps, 10000), secs: num(e.secs, 86400), kg: num(e.kg, 500, false), by: ['camera', 'timer', 'hand'].includes(e.by) ? e.by : 'hand' };
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined));
}
const inOrder = (a, b) => a.day < b.day ? -1 : a.day > b.day ? 1 : (a.at ?? '') < (b.at ?? '') ? -1 : (a.at ?? '') > (b.at ?? '') ? 1 : 0;
// Joins lists of entries. A later list wins, except that a removed entry stays removed.
export function joinLogs(...lists) {
  const all = new Map(); for (const l of lists) for (const raw of Array.isArray(l) ? l : []) { const e = cleanEntry(raw); if (e && !all.get(e.id)?.gone) all.set(e.id, e); }
  return [...all.values()].sort(inOrder).slice(-MOST);
}
// Joins body weights. For each day the one typed in last wins.
export function joinScales(...all) {
  const out = {};
  for (const s of all) for (const [day, v] of Object.entries(s && typeof s === 'object' && !Array.isArray(s) ? s : {})) {
    if (!DAY.test(day) || !Array.isArray(v) || !(v[0] === 0 || within('weight', v[0])) || !Number.isFinite(v[1])) continue;
    if (!Object.hasOwn(out, day) || v[1] >= out[day][1]) out[day] = [Math.round(v[0] * 10) / 10, Math.round(v[1])];
  }
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a < b ? -1 : 1).slice(-2000));
}
export const kgOn = (scale, day) => scale[day]?.[0] || null;
export function lastWeight(scale, upTo = '9999') { let last = null; for (const [day, [kg]] of Object.entries(scale)) if (kg && day <= upTo && (!last || day > last.day)) last = { day, kg }; return last; }

// ---- Days ----
export const dateOf = key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const daysBetween = (a, b) => Math.round((dateOf(b) - dateOf(a)) / 86400000);
export const shift = (key, n) => { const d = dateOf(key); d.setDate(d.getDate() + n); return dayKey(d); };

// ---- The target weight for each day ----
// Half a kilo a week down is the gentle end of the CDC's 1 to 2 pounds. Going up is slower still, so that more of it is muscle; that number is our own choice.
export const PACE = { down: 0.5, up: 0.25 };
// The weights someone may aim for: never under the healthy range, and never above both that range and today's weight. Nobody known to be under 18 gets one.
export function aimRange(body, now) { const r = readBody({ ...body, weight: now }); return r.kilos ? [r.kilos[0], Math.max(r.kilos[1], Math.floor(now * 10) / 10)] : null; }
// A first target. From far above the range that is a tenth lighter, not the whole way.
export function suggestAim(body, now, goal) {
  const r = readBody({ ...body, weight: now }); if (!r.kilos) return null; const half = kg => Math.round(kg * 2) / 2;
  if (r.bmi < BANDS[0]) return r.kilos[0];
  if (goal === 'loss' && r.bmi >= BANDS[1]) return Math.max(r.kilos[1], half(now * 0.9));
  if (goal === 'gain' && r.bmi < BANDS[1]) return Math.min(Math.max(r.kilos[1], now), half(now + 2));
  return now;
}
export const cleanAim = a => a && DAY.test(a.day ?? '') && within('weight', a.from) && within('weight', a.kg) ? { day: a.day, from: a.from, kg: a.kg, ...(a.own === true ? { own: true } : {}), ...(typeof a.goal === 'string' && /^[a-z]{1,10}$/.test(a.goal) ? { goal: a.goal } : {}) } : null;
export function aimOn(aim, day) {
  if (!aim || day < aim.day) return null; const gap = aim.kg - aim.from, weeks = daysBetween(aim.day, day) / 7;
  const moved = Math.min(Math.abs(gap), weeks * (gap < 0 ? PACE.down : PACE.up)); return Math.round((aim.from + Math.sign(gap) * moved) * 10) / 10;
}
export const aimDay = aim => shift(aim.day, Math.ceil(Math.abs(aim.kg - aim.from) / (aim.kg < aim.from ? PACE.down : PACE.up) * 7 - 1e-6));
// One reminder a week, counted from the last weight (or the start of the target, before there is one) or from the last "Not now". Never every day.
export function weighDue(scale, aim, snoozed, today) {
  const last = [lastWeight(scale, today)?.day ?? aim?.day, snoozed].filter(d => d && d <= today).sort().at(-1); return !!last && daysBetween(last, today) >= 7;
}
// Going down by more than a kilo a week, for two weeks or longer.
export function tooFast(scale, today) {
  const now = lastWeight(scale, today), before = now && lastWeight(scale, shift(now.day, -14)); if (!before || daysBetween(before.day, now.day) > 35) return false;
  return (before.kg - now.kg) / (daysBetween(before.day, now.day) / 7) > 1;
}
