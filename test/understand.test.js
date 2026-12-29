import test from 'node:test';
import assert from 'node:assert/strict';
import { meaning, questions } from '../understand.js';
import { fromPaper, pictureType } from '../paper.js';
import { checkPlan } from '../public/plan.js';

const a = (choice, p, crisis = 0) => ({ crisis: { noul: crisis }, meaning: { choice, probabilities: { [choice]: p } } });
test('only a sure answer counts as an order', () => {
  assert.deepEqual(meaning('workout', a('easier', 0.95)), { cmd: { action: 'easier' } }); assert.equal(meaning('workout', a('easier', 0.6)), null);
  assert.deepEqual(meaning('workout', a('hurt', 0.75)), { cmd: { action: 'hurt' } }); assert.deepEqual(meaning('call', a('hurt', 0.9)), { cmd: { action: 'decline', hurt: true } });
  for (const bad of [a('other', 1), a('format_disk', 1), a('constructor', 1), {}, undefined, { meaning: { choice: 'pause' } }]) assert.equal(meaning('workout', bad), null);
  assert.deepEqual(meaning('vent', a('pause', 1, 0.9)), { crisis: true }); assert.equal(meaning('vent', a('pause', 1)), null);
});
test('every choice leaves room for "none of these"', () => { for (const m of ['workout', 'call', 'walk']) assert.ok(questions(m).meaning.criteria.other); assert.equal(questions('vent').meaning, undefined); });

test('a paper plan keeps the physio\'s words and never makes up numbers', () => {
  const p = fromPaper({ title: 'Knee', exercises: [{ name: 'Squat', reps: 10, sets: 3 }, { name: 'Squats', instructions: 'Only a quarter of the way.', reps: 8, sets: 2, rest_seconds: 20 }, { name: 'Towel squeeze', instructions: 'Squeeze.', hold_seconds: 5, reps: 10 }, { name: 'Plank', hold_seconds: 20 }, { reps: 4 }, null] },
    { exercises: [{}, { reps: { confidence: 0.4, sources: [{}] } }] });
  assert.equal(p.items.length, 4);
  assert.equal(p.items[0].ex, 'squats'); assert.equal(p.items[0].rest, null);
  assert.equal(p.items[1].ex, null); assert.equal(p.items[1].how, 'Only a quarter of the way.'); assert.equal(p.items[1].unsure, true);
  assert.deepEqual([p.items[2].kind, p.items[2].amount, p.items[2].sets, p.items[2].note], ['reps', 10, null, 'Hold each one for 5 seconds.']);
  assert.deepEqual([p.items[3].kind, p.items[3].amount], ['hold', 20]);
  assert.throws(() => checkPlan({ title: 'x', items: [p.items[2]] }), /sets/);
  for (const bad of [null, {}, { exercises: 'x' }]) assert.deepEqual(fromPaper(bad).items, []);
});
test('only real photos are taken', () => { assert.equal(pictureType(Buffer.from([0xff, 0xd8, 0xff, 0xe0])), 'jpeg'); assert.equal(pictureType(Buffer.from('%PDF-1.7')), null); assert.equal(pictureType(Buffer.alloc(0)), null); });
