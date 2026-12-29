import test from 'node:test';
import assert from 'node:assert/strict';
import { RULES, clipSeconds, understood } from '../said.js';
test('the rules fit in what Dictate takes', () => assert.ok(RULES.length <= 4000, String(RULES.length)));
test('what was said becomes numbers, and nothing is made up', () => {
  const g = understood('```json\n{"exercises":[{"move":"squats","name":"Squat","sets":3,"reps":10,"seconds":null,"kg":null},{"move":"made_up","name":"Dumbbell <b>curls","sets":-2,"reps":"12","kg":7.55},{"move":"","name":""},{"move":"constructor","name":"Planks","seconds":40}],"body_weight_kg":61}\n```');
  assert.equal(g.weight, 61); assert.equal(g.exercises.length, 3); assert.deepEqual(g.exercises[0], { move: 'squats', name: 'Squats', sets: 3, reps: 10, secs: null, kg: null });
  assert.equal(g.exercises[1].move, null); assert.ok(!/[<>]/.test(g.exercises[1].name)); assert.deepEqual([g.exercises[1].sets, g.exercises[1].reps, g.exercises[1].kg], [null, null, 7.6]); assert.equal(g.exercises[2].secs, 40);
  for (const bad of [null, '', 'hello', '[]', '{"exercises":"x"}', '{"exercises":[],"body_weight_kg":6100}']) assert.equal(understood(bad), null, String(bad));
});
test('only our own kind of clip is taken', () => { assert.equal(clipSeconds(Buffer.alloc(0)), null); assert.equal(clipSeconds(Buffer.alloc(20000)), null); });
