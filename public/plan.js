import { LIBRARY } from './library.js';

// A physio's plan and one person's progress through it. The server and both screens share these rules.
export const LIMITS = { items: 20, sets: 10, reps: 50, hold: 180, rest: 180, minutes: 60 };
const SECS_PER_REP = 4;

const text = (v, max) => typeof v === 'string' ? v.normalize('NFC').replace(/[\p{Cc}\p{Cf}]+/gu, c => /[\u200c\u200d]/.test(c) ? c : ' ').replace(/ {2,}/g, ' ').trim().slice(0, max + 1) : '';
const whole = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;

// Returns a clean copy, or throws with words the physio can act on. Nothing outside these fields is kept.
export function checkPlan(input) {
  const fail = why => { throw Object.assign(new Error(why), { status: 400 }); };
  const field = (v, max, label, needed) => {
    const t = text(v, max);
    if (needed && !t) fail(`${label} is missing.`);
    if (t.length > max) fail(`${label} is too long. Keep it under ${max} letters.`);
    return t;
  };
  if (!input || typeof input !== 'object') fail('The plan is missing.');
  const plan = { title: field(input.title, 60, 'The plan name', true), note: field(input.note, 300, 'The note', false), items: [] };
  if (!Array.isArray(input.items) || !input.items.length) fail('Add at least one exercise.');
  if (input.items.length > LIMITS.items) fail(`A plan can have ${LIMITS.items} exercises at most.`);
  for (const [i, it] of input.items.entries()) {
    const at = `Exercise ${i + 1}`;
    if (!it || typeof it !== 'object') fail(`${at} is empty.`);
    const item = { ex: null, name: '', how: '', kind: it.kind, amount: it.amount, sets: it.sets, rest: it.rest, note: field(it.note, 200, `${at}: the note`, false) };
    if (it.ex != null) {
      if (typeof it.ex !== 'string' || !Object.hasOwn(LIBRARY, it.ex)) fail(`${at} is not in the library.`);
      item.ex = it.ex; item.name = LIBRARY[it.ex].name.en;
    } else {
      item.name = field(it.name, 60, `${at}: the name`, true);
      item.how = field(it.how, 300, `${at}: the instructions`, true);
    }
    if (item.kind !== 'reps' && item.kind !== 'hold') fail(`${at}: choose reps or hold.`);
    if (item.kind === 'reps' && !whole(item.amount, 1, LIMITS.reps)) fail(`${at}: reps must be a whole number from 1 to ${LIMITS.reps}.`);
    if (item.kind === 'hold' && !whole(item.amount, 3, LIMITS.hold)) fail(`${at}: the hold must be 3 to ${LIMITS.hold} seconds.`);
    if (!whole(item.sets, 1, LIMITS.sets)) fail(`${at}: sets must be 1 to ${LIMITS.sets}.`);
    if (!whole(item.rest, 0, LIMITS.rest)) fail(`${at}: rest must be 0 to ${LIMITS.rest} seconds.`);
    plan.items.push(item);
  }
  if (planSecs(plan.items) > LIMITS.minutes * 60) fail(`This plan takes about ${planMinutes(plan.items)} minutes. Keep it under ${LIMITS.minutes}.`);
  return plan;
}
export const personName = v => { const t = text(v, 40); if (!t || t.length > 40) throw Object.assign(new Error('Give this person a name of 1 to 40 letters.'), { status: 400 }); return t; };

// An estimate: 4 seconds a rep. There is no rest after the very last set.
export const planSecs = items => items.reduce((a, i) => a + i.sets * ((i.kind === 'hold' ? i.amount : i.amount * SECS_PER_REP) + i.rest), 0) - (items.at(-1)?.rest || 0);
export const planMinutes = items => Math.ceil(planSecs(items) / 60);
export const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// ---- Progress ----
export const newSession = (id, plan, now) => ({ id, title: plan.title, items: plan.items, status: 'active', phase: 'work', item: 0, set: 1, reps: 0, results: plan.items.map(() => ({ sets: [], skipped: false })), n: 0, startedAt: now, updatedAt: now, endedAt: null });
export const isOpen = s => s.status === 'active' || s.status === 'paused';

// Applies one thing that happened and returns the new session. Refuses anything that makes no sense at this point.
export function applyEvent(old, ev, now) {
  const bad = () => { throw Object.assign(new Error('That does not fit where this session is.'), { status: 409 }); };
  if (!isOpen(old) || !ev || typeof ev !== 'object') bad();
  const s = structuredClone(old), it = s.items[s.item], working = s.status === 'active' && s.phase === 'work';
  const end = status => { s.status = status; s.endedAt = now; };
  const nextItem = () => { if (s.item + 1 >= s.items.length) return end('done'); s.item++; s.set = 1; s.phase = it.rest ? 'rest' : 'work'; };
  const finishSet = amount => {
    s.results[s.item].sets.push(amount); s.reps = 0;
    if (s.set >= it.sets) return nextItem();
    s.set++; s.phase = it.rest ? 'rest' : 'work';
  };
  switch (ev.type) {
    case 'rep': if (!working || it.kind !== 'reps') bad(); if (++s.reps >= it.amount) finishSet(it.amount); break;
    case 'set': if (!working || !whole(ev.amount, 0, it.amount)) bad(); finishSet(ev.amount); break;
    case 'skip': if (!working) bad(); if (s.reps) s.results[s.item].sets.push(s.reps); s.reps = 0; s.results[s.item].skipped = true; nextItem(); s.phase = 'work'; break;
    case 'go': if (s.status !== 'active' || s.phase !== 'rest') bad(); s.phase = 'work'; break;
    case 'pause': if (s.status !== 'active') bad(); s.status = 'paused'; break;
    case 'resume': if (s.status !== 'paused') bad(); s.status = 'active'; break;
    case 'pain': case 'quit': if (s.reps) s.results[s.item].sets.push(s.reps); s.reps = 0; end(ev.type); break;
    default: bad();
  }
  s.n++; s.updatedAt = now;
  return s;
}

// Drives a session on the user's phone: keeps the hold and rest clocks and reports every event it makes.
export class PlanRun {
  constructor(session, onEvent = () => {}, clock = () => performance.now()) {
    this.s = session; this.onEvent = onEvent; this.clock = clock; this.stopped = null; this.setClock(4000);
  }
  // countIn is the "get ready" before a hold or the first exercise.
  setClock(countIn = 0) {
    const it = this.s.items[this.s.item];
    this.startAt = this.clock() + countIn;
    this.secs = this.s.phase === 'rest' ? this.restSecs() : it.kind === 'hold' ? it.amount : null;
  }
  // The rest belongs to the set just finished, which may be the exercise before this one.
  restSecs() { return this.s.items[this.s.set === 1 ? this.s.item - 1 : this.s.item].rest; }
  emit(type, more = {}) {
    let next; try { next = applyEvent(this.s, { type, ...more }, Date.now()); } catch { return false; }
    const moved = next.phase !== this.s.phase || next.item !== this.s.item || next.set !== this.s.set;
    this.s = next; if (moved && isOpen(next)) this.setClock(next.phase === 'work' && type !== 'go' ? 3000 : 0);
    this.onEvent({ type, ...more, n: next.n }, next); return true;
  }
  now() { return this.stopped ?? this.clock(); }
  countIn() { return Math.max(0, Math.ceil((this.startAt - this.now()) / 1000)); }
  left() { return this.secs === null ? null : Math.max(0, Math.ceil(this.secs - Math.max(0, this.now() - this.startAt) / 1000)); }
  // Call often. Ends holds and rests when their time is up.
  tick() {
    if (this.s.status !== 'active' || this.countIn() || this.secs === null || this.left() > 0) return;
    if (this.s.phase === 'rest') this.emit('go'); else this.emit('set', { amount: this.s.items[this.s.item].amount });
  }
  rep() { return !this.countIn() && this.emit('rep'); }
  // "Done": the reps tapped so far, or all of them if none were tapped. For a hold, the seconds held.
  done() {
    if (this.countIn() || this.s.phase !== 'work') return false;
    const it = this.s.items[this.s.item];
    return this.emit('set', { amount: it.kind === 'reps' ? this.s.reps || it.amount : it.amount - this.left() });
  }
  skip() { return this.emit(this.s.phase === 'rest' ? 'go' : 'skip'); }
  pause() { if (!this.emit('pause')) return false; this.stopped = this.clock(); return true; }
  resume() { if (!this.emit('resume')) return false; this.startAt += this.clock() - this.stopped; this.stopped = null; return true; }
  pain() { return this.emit('pain'); }
  quit() { return this.emit('quit'); }
  // The exercise after the one on screen, or null.
  upNext() { return this.s.phase === 'rest' ? this.s.items[this.s.item] : this.s.items[this.s.item + 1] ?? null; }
}
