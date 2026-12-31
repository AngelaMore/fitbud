import test from 'node:test';
import assert from 'node:assert/strict';
import { Reps, busy, counts, holds, inView, target } from '../public/reps.js';
import { Coach } from '../public/coach.js';
import { Session } from '../public/workout.js';
import { DAYS, routine } from '../public/routines.js';
import { LINES } from '../public/lines.js';
import { parseCommand } from '../commands.js';
import { PAIRED, POSES, act, seen } from './people.js';

const FEET = ['squats', 'reverselunges', 'jumpingjacks', 'highknees', 'march'], FLOOR = ['pushups', 'widepushups', 'climbers', 'crunches', 'bridge'];
for (const move of [...FEET, ...FLOOR, 'sidebends']) for (const yaw of move === 'sidebends' ? [0, 20] : FLOOR.includes(move) ? [0, 35, -35] : [0, 45, 90])
  test(`counts ten ${move}, turned by ${yaw}`, () => { const s = new Reps(move); act(s, move, { yaw, shake: 0.012 }); assert.ok(Math.abs(s.count - 10) <= 1, `counted ${s.count}`); });
test('standing still, waving or bowing counts nothing', () => { for (const move of [...FEET, ...FLOOR]) for (const other of ['still', 'wave', 'hinge']) for (const yaw of [0, 90]) { const s = new Reps(move); act(s, other, { yaw, shake: 0.015 }); assert.ok(s.count <= 0, `${other} counted ${s.count} ${move} at ${yaw}`); } });
test('another exercise does not count as a squat', () => { for (const other of ['jumpingjacks', 'highknees', 'march', 'reverselunges', 'pushups', 'bridge']) { const s = new Reps('squats'); act(s, other, { yaw: 30, shake: 0.01 }); assert.equal(s.count, 0, `${other} counted ${s.count}`); } });
test('a shallow squat does not count, but the easier version does', () => {
  const s = new Reps('squats'); act(s, 'squats', { deep: 0.62, yaw: 45 }); assert.equal(s.count, 0); assert.ok(s.short >= 5, `${s.short} short`);
  const e = new Reps('squats', true); act(e, 'squats', { deep: 0.75, yaw: 45 }); assert.ok(e.count >= 9, `${e.count}`);
});
test('holds are timed only while they are held', () => { for (const move of ['plank', 'squathold']) { const s = new Reps(move), see = (k, a, b) => { for (let t = a; t < b; t += 90) s.see(seen(POSES[move](k), { yaw: move === 'plank' ? 0 : 60 }), t); }; see(1, 0, 8000); see(0, 8000, 14000); see(1, 14000, 18000); assert.ok(Math.abs(s.held - 12000) < 1200, `${move} ${s.held}`); } });
test('out of the picture', () => { assert.equal(inView(null), false); assert.equal(inView(seen(POSES.still(), { y: 1.4 })), false); assert.equal(inView(seen(POSES.still())), true); });
test('rushing and tiring are noticed, steady reps are neither', () => {
  const quick = new Reps('squats'); act(quick, 'squats', { each: 900, yaw: 45 }); assert.ok(quick.rushing);
  const ok = new Reps('squats'); let { now } = act(ok, 'squats', { reps: 7, each: 2200, yaw: 45 }); assert.ok(!ok.rushing && !ok.tiring); act(ok, 'squats', { reps: 3, each: 5200, from: now, yaw: 45 }); assert.ok(ok.tiring);
  const jacks = new Reps('jumpingjacks'); act(jacks, 'jumpingjacks', { each: 1000 }); assert.ok(!jacks.rushing, 'jumping jacks are meant to be quick');
});

// Plays one exercise through the coach, with nothing else being said. people(t) gives a pose, or null for nobody.
function coached(move, people, { secs = 45, hurt = false, view = { yaw: 45, shake: 0.008 } } = {}) {
  const steps = [{ move, secs, round: 1, n: 1 }, { move: 'rest', secs: 15, round: 1, n: 1 }, { move: 'squats', secs: 600, round: 1, n: 2 }], c = new Coach(steps), s = people ? new Reps(move) : null, said = []; c.hurt = hurt; let last = -9999;
  for (let t = 0; t < secs * 1000; t += 90) { const b = people?.(t); if (s) s.see(b ? seen(b, view) : null, t); if (t - last > 5000 && t > 5000) { const l = c.next({ left: Math.ceil(secs - t / 1000), now: t, set: s }); if (l) { said.push(l); last = t; } } }
  return said;
}
const doing = (move, each = 2200, deep = 1) => t => POSES[move]((PAIRED.has(move) ? Math.sin(t / each * Math.PI) : (1 - Math.cos(t / each * 2 * Math.PI)) / 2) * deep);
test('someone who does the squats is counted along', () => { const said = coached('squats', doing('squats')); assert.ok(said.includes('count_5') || said.includes('count_10'), said.join()); assert.ok(!said.some(l => /nudge|fix|safe|lost/.test(l)), said.join()); });
test('someone who stands around is asked, offered something easier, and then left alone', () => { const said = coached('squats', () => POSES.still()); assert.deepEqual(said, ['nudge_still', 'nudge_rest']); });
test('someone doing something else is told so, and never praised', () => { const said = coached('squats', doing('wave')); assert.equal(said[0], 'nudge_wrong'); assert.ok(!said.some(l => /count|push|halfway/.test(l)), said.join()); });
test('squats that are too shallow get a tip', () => assert.equal(coached('squats', doing('squats', 2200, 0.62))[0], 'fix_squats'));
test('coming back after a nudge is welcomed', () => { const said = coached('squats', t => t < 17000 ? POSES.still() : doing('squats')(t)); assert.equal(said[0], 'nudge_still'); assert.ok(said.includes('back_on'), said.join()); });
test('a person who has left the picture is told once', () => assert.deepEqual(coached('squats', () => null), ['see_lost']));
test('fast squats are slowed down', () => assert.ok(coached('squats', doing('squats', 900)).includes('safe_slow')));
test('someone who tires is offered rest, and nothing pushes them after that', () => { let phase = 0, was = 0; const said = coached('squats', t => { const each = t < 14000 ? 2000 : 5500; phase += (t - was) / each; was = t; return POSES.squats((1 - Math.cos(phase * 2 * Math.PI)) / 2); }); assert.equal(said.at(-1), 'safe_tired', said.join()); });
test('after pain he neither cheers nor nudges', () => { assert.deepEqual(coached('squats', () => POSES.still(), { hurt: true }), []); assert.deepEqual(coached('squats', doing('squats'), { hurt: true }), []); });
test('stretches are never called stopping', () => assert.ok(!coached('childspose', () => POSES.still()).some(l => /nudge|fix/.test(l))));
test('without a camera he follows the clock alone', () => { const said = coached('squats', null); assert.ok(said.length >= 1 && said.length <= 2 && said.includes('last10'), said.join()); assert.ok(!said.some(l => /count|nudge|see/.test(l))); });
test('a whole workout without a camera gets its milestones once each', () => {
  const steps = routine('legs'), c = new Coach(steps), said = []; let last = -9; steps.forEach((s, i) => { c.begin(i); for (let left = s.secs; left > 0; left--) { const l = left < s.secs - 4 && c.next({ left, now: 0 }); if (l) said.push(l); } });
  for (const l of ['go_half', 'go_five']) assert.equal(said.filter(x => x === l).length, 1, l); assert.ok(said.every(l => LINES[l]?.en && LINES[l]?.hi));
});
test('every line the coach can say exists in both languages and is short', () => {
  const ids = Object.keys(LINES).filter(l => /^(form|go|count|hold|nudge|safe|fix|see)_|^(last10|back_on|hurt_back|rest_none)$/.test(l)); assert.ok(ids.length > 30);
  for (const l of ids) for (const lang of ['en', 'hi']) assert.ok(LINES[l][lang].split(' ').length <= 17, `${l} ${lang}`);
  for (const m of new Set(Object.values(DAYS).flatMap(d => d.moves ?? []))) if (counts(m) || holds(m)) assert.ok(LINES['fix_' + m], m); for (const d of Object.values(DAYS)) for (const m of [...(d.warm ?? []), ...(d.moves ?? []), ...(d.cool ?? [])]) assert.ok(LINES['form_' + m], `no posture for ${m}`); assert.ok(busy('deadbug') && !busy('cobra'));
});
for (const [said, want] of [['Motivate me', 'cheer'], ['Josh motivate me', 'cheer'], ['मुझे मोटिवेट करो', 'cheer'], ['How many reps', 'reps'], ['कितने हुए', 'reps'], ['Josh how many are left', 'ask']]) test(`"${said}" means ${want}`, () => assert.equal(parseCommand(said)?.action, want));

test('a set has a number to reach, lower for the easier version', () => {
  assert.equal(target('squats', 40), 15); assert.equal(target('squats', 60), 20); assert.equal(target('squats', 45, true), 10); assert.equal(target('plank', 40), null); assert.equal(target('cobra', 30), null);
  for (const id of Object.keys(DAYS)) if (id !== 'rest') for (const s of routine(id)) if (counts(s.move)) for (const e of [false, true]) { const n = target(s.move, s.secs, e); assert.ok(n >= 3 && n <= 60, `${s.move} ${n}`); }
});
test('an open step waits, and hands over to the next one when it ends or closes', () => {
  let now = 0; const steps = [{ move: 'squats', secs: 40 }, { move: 'rest', secs: 15 }, { move: 'plank', secs: 40 }], s = new Session(steps, () => now), at = () => { const p = s.pos(); return [p.idx, p.left]; };
  s.open = 0; now = 74000; assert.deepEqual(at(), [0, 0]); assert.equal(s.pos().into, 70); assert.ok(s.pos().over); s.pause(); now += 60000; s.resume(); assert.equal(s.pos().into, 70);
  s.end(); assert.deepEqual(at(), [1, 15]); now += 15000; assert.deepEqual(at(), [2, 40]);
  s.open = 2; now += 10000; s.close(); assert.deepEqual(at(), [2, 30], 'closed in time, the clock goes on'); s.open = 2; now += 60000; s.close(); assert.ok(s.pos().done);
  now = 0; const early = new Session(steps, () => now); now = 14000; early.open = 0; early.end(); assert.deepEqual([early.pos().idx, early.pos().left], [1, 15], 'done early, the rest comes early');
});
test('with a number to reach he counts down the end, and keeps slowing down people who hurry', () => {
  const play = each => { const c = new Coach([{ move: 'squats', secs: 40, round: 1 }, { move: 'rest', secs: 15, round: 1 }, { move: 'plank', secs: 600, round: 1 }]), s = new Reps('squats'), said = []; let last = 0;
    for (let t = 0; t < 90000 && s.count < 15; t += 90) { s.see(seen(POSES.squats((1 - Math.cos(t / each * 2 * Math.PI)) / 2), { yaw: 45 }), t); if (t - last > 5000) { const l = c.next({ left: Math.max(0, 40 - t / 1000), into: t / 1000, now: t, set: s, goal: 15 }); if (l) { said.push(l); last = t; } } } return said; };
  const calm = play(3200); assert.ok(calm.includes('goal_3'), calm.join()); assert.ok(!calm.some(l => /last10|nudge|safe/.test(l)), calm.join()); assert.ok(play(1000).filter(l => l === 'safe_slow').length >= 1);
});
