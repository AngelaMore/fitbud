// The calendar's rules: muscles, rest between hard days, the log, and target weights.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DAYS, SHORT, WEEK, clashes, hardOn, length, nextFor, routine, spaceOut, tooMuch } from '../public/routines.js';
import { MUSCLES, SIDES, WORKS, bodyMap, setsFor, sideOf } from '../public/muscles.js';
import { aimDay, aimOn, aimRange, cleanEntry, joinLogs, suggestAim, tooFast, weighDue } from '../public/log.js';
import { bmiOf } from '../public/goals.js';

test('every move in every workout has its muscles, and every muscle is drawn', () => {
  for (const [id, d] of Object.entries(DAYS)) { assert.ok(SHORT[id], id); if (id !== 'rest') for (const { move } of routine(id)) if (move !== 'rest') assert.ok(WORKS[move], move); }
  for (const [move, w] of Object.entries(WORKS)) for (const m of [...w.main, ...w.also]) assert.ok(MUSCLES[m], `${move}: ${m}`);
  for (const m of Object.keys(MUSCLES)) assert.ok([...SIDES.front, ...SIDES.back].includes(m), m);
  assert.equal(sideOf(WORKS.superman), 'back'); assert.equal(sideOf(WORKS.pushups), 'front'); assert.match(bodyMap('front', id => id === 'chest' && 'main'), /mus main/);
});
test('no muscle works hard two days running', () => {
  assert.deepEqual(hardOn('legs'), ['quads', 'glutes']); assert.deepEqual(hardOn('chest'), ['chest']); assert.deepEqual(hardOn('stretch'), []); assert.deepEqual(hardOn('rest'), []);
  assert.deepEqual(clashes(WEEK), []); assert.deepEqual(clashes(['legs', 'full', 'rest', 'rest', 'rest', 'rest', 'cardio']).map(c => [c.before, c.day]), [[6, 0], [0, 1]]);
  for (const id of Object.keys(DAYS)) { const w = spaceOut(Array(7).fill(id)); assert.deepEqual(clashes(w), [], w.join()); assert.equal(w.includes('rest'), id === 'rest'); }
  const mixed = ['legs', 'cardio', 'loss', 'gain', 'rest', 'abs', 'quick']; assert.equal(spaceOut(mixed)[4], 'rest'); assert.deepEqual(clashes(spaceOut(mixed)), []); assert.deepEqual(spaceOut(WEEK), WEEK);
});
test('Josh asks before a second workout, or the same muscles again', () => {
  const legs = [{ move: 'squats', sets: 3 }, { move: 'reverselunges', sets: 3 }];
  assert.equal(tooMuch('chest', legs, [])?.why, 'today'); assert.deepEqual(tooMuch('cardio', [], legs), { why: 'yesterday', muscles: ['quads', 'glutes'] });
  assert.equal(tooMuch('chest', [], legs), null); assert.equal(tooMuch('stretch', legs, legs), null); assert.equal(tooMuch('legs', [], [{ move: 'squats', sets: 1 }]), null);
});
test('sets are added up, with half a set for helping', () => { const n = setsFor([{ move: 'squats', sets: 3 }, { move: 'cobra', sets: 3 }, { name: 'Curls', sets: 3 }]); assert.equal(n.quads, 3); assert.equal(n.hamstrings, 1.5); assert.equal(n.abs, 0); assert.equal(n.biceps, 0); });
test('the next day for a muscle', () => { const mon = new Date(2026, 11, 28); assert.deepEqual(nextFor('quads', WEEK, mon), { away: 1, id: 'legs' }); assert.deepEqual(nextFor('chest', WEEK, new Date(2026, 11, 29)), { away: 3, id: 'full' }); assert.equal(nextFor('biceps', WEEK, mon), null); });
test('the first workouts are shorter', () => { assert.ok(length(routine('legs', 'full', true)) < length(routine('legs'))); assert.equal(length(routine('loss', 'full', true)), length(routine('loss'))); });
test('only real entries get into the log', () => {
  assert.equal(cleanEntry({ id: 'x', day: '2026-12-29' }), null); assert.equal(cleanEntry({ id: 'x y', day: '2026-12-29', name: 'a' }), null); assert.equal(cleanEntry({ id: 'x', day: 'today', name: 'a' }), null);
  assert.deepEqual(cleanEntry({ id: 'x', day: '2026-12-29', at: '25:00', name: ' <b>Rows</b> ', sets: -1, reps: NaN, kg: 7.46, by: 'x', more: 1 }), { id: 'x', day: '2026-12-29', name: 'b Rows /b', kg: 7.5, by: 'hand' });
  const e = { id: 'x', day: '2026-12-29', name: 'Rows', by: 'hand' }; assert.equal(joinLogs([e], [{ ...e, gone: true }], [e])[0].gone, true);
});
test('target weights are slow, healthy, and stop at the target', () => {
  const down = { day: '2026-12-01', from: 80, kg: 78 }, up = { day: '2026-12-01', from: 50, kg: 51 };
  assert.deepEqual(['2026-11-30', '2026-12-01', '2026-12-08', '2026-12-29', '2027-03-01'].map(d => aimOn(down, d)), [null, 80, 79.5, 78, 78]); assert.equal(aimOn(up, '2026-12-15'), 50.5);
  for (const a of [down, up]) { assert.equal(aimDay(a), '2026-12-29'); assert.equal(aimOn(a, aimDay(a)), a.kg); }
  const b = { height: 170 }; assert.equal(suggestAim(b, 76, 'loss'), 68.5); assert.equal(suggestAim(b, 60, 'loss'), 60); assert.equal(suggestAim(b, 110, 'loss'), 99); assert.equal(suggestAim(b, 45, 'loss'), 54); assert.equal(suggestAim({ ...b, age: 15 }, 80, 'loss'), null);
  for (let h = 140; h <= 200; h += 5) for (let kg = 35; kg <= 150; kg += 5) for (const g of ['loss', 'gain', 'fit']) { const [lo, hi] = aimRange({ height: h }, kg), s = suggestAim({ height: h }, kg, g); assert.ok(bmiOf(h, lo) >= 18.5); assert.ok(s >= lo && s <= hi, `${h} ${kg} ${g}: ${s} not in ${lo} to ${hi}`); }
});
test('one weight reminder a week, and never every day', () => {
  const s = { '2026-12-20': [70, 1] }; assert.ok(!weighDue({}, null, undefined, '2026-12-29')); assert.ok(!weighDue(s, null, undefined, '2026-12-26')); assert.ok(weighDue(s, null, undefined, '2026-12-27')); assert.ok(!weighDue(s, null, '2026-12-27', '2026-12-29')); assert.ok(weighDue(s, null, '2026-12-27', '2027-01-03'));
  assert.ok(!weighDue({}, { day: '2026-12-29' }, undefined, '2026-12-29'));
});
test('losing weight too fast is noticed', () => { assert.ok(tooFast({ '2026-12-01': [80, 1], '2026-12-15': [77, 1] }, '2026-12-29')); assert.ok(!tooFast({ '2026-12-01': [80, 1], '2026-12-15': [79, 1] }, '2026-12-29')); assert.ok(!tooFast({ '2026-12-14': [80, 1], '2026-12-15': [77, 1] }, '2026-12-29')); });
