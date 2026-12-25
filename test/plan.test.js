import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { buildSteps, streakOf } from '../public/workout.js';
import { CAP, DAYS, WEEK, cleanWeek, dayFor, fitDay, length, pastDates, routine } from '../public/routines.js';
import { AREAS, LIBRARY, searchLibrary } from '../public/library.js';
import { LINES, MOVE_NAMES } from '../public/lines.js';
import { PlanRun, applyEvent, checkPlan, newSession, planSecs } from '../public/plan.js';
import { parseCall, parseCommand } from '../commands.js';
import { PHYSIO } from '../sarvam.js';
import { Plans } from '../plans.js';

// ---- Daily routines ----
const kinds = Object.keys(DAYS).filter(d => d !== 'rest');
for (const d of kinds) test(`${DAYS[d].name} fits in 20 minutes, rests included`, () => {
  const secs = length(routine(d)); assert.ok(secs <= CAP, `${secs}`); if (d !== 'quick') assert.ok(secs >= 15 * 60, `${secs}`);
  assert.equal(length(routine(d, 'short')), 180); assert.ok(length(routine(d, 'demo')) < 90);
});
test('a routine that is too long is cut down to the cap', () => {
  const huge = { ...DAYS.chest, rounds: 9, work: 60 };
  assert.ok(length(buildSteps('full', huge)) > CAP);
  const cut = fitDay(huge); assert.ok(length(buildSteps('full', cut)) <= CAP); assert.ok(cut.rounds < 9);
  const long = fitDay({ ...DAYS.chest, rounds: 1, work: 500 }); assert.ok(length(buildSteps('full', long)) <= CAP); assert.ok(long.moves.length < 5);
  assert.throws(() => fitDay({ ...DAYS.chest, rounds: 1, work: 5000 }));
});
test('every routine move has a name, a drawing, and words in both languages', () => {
  for (const d of kinds) for (const { move } of routine(d)) {
    assert.ok(MOVE_NAMES[move], move); if (move !== 'rest') assert.ok(LIBRARY[move].fig, move);
    for (const id of [move, 'easy_' + move]) assert.ok(LINES[id]?.en && LINES[id].hi, id);
  }
});
test('the week starts on Monday and bad saved weeks are repaired', () => {
  assert.equal(dayFor(WEEK, new Date(2026, 11, 28)), 'chest'); assert.equal(dayFor(WEEK, new Date(2026, 11, 27)), 'rest');
  assert.deepEqual(cleanWeek(null), WEEK); assert.deepEqual(cleanWeek(['legs', 'nope', '__proto__']), ['legs', ...WEEK.slice(1)]);
});
test('a rest day keeps the streak, a missed workout ends it', () => {
  const rest = d => dayFor(WEEK, d) === 'rest', mon = new Date(2026, 11, 28, 8); // 27 December is a Sunday
  assert.equal(streakOf(['2026-12-25', '2026-12-26'], mon, rest), 2);
  assert.equal(streakOf(['2026-12-25', '2026-12-26', '2026-12-28'], mon, rest), 3);
  assert.equal(streakOf(['2026-12-25'], mon, rest), 0);
  assert.equal(streakOf([], mon, () => true), 0);
  assert.deepEqual(pastDates(6, mon, 2), ['2026-12-27', '2026-12-20']); assert.deepEqual(pastDates(0, mon, 1), ['2026-12-21']);
});

// ---- Library ----
test('every library exercise is complete, in both languages', () => {
  for (const [id, e] of Object.entries(LIBRARY)) {
    assert.ok(AREAS[e.area], id); assert.ok(e.name.en && e.name.hi && e.how.en && e.how.hi, id); assert.match(e.how.hi, /[\u0900-\u097f]/, id);
    checkPlan({ title: 'x', items: [{ ex: id, kind: e.kind, amount: e.amount, sets: 1, rest: 0 }] });
    assert.ok(LINES['upnext_' + id].hi, id);
  }
});
test('the library can be searched by word, area and gentleness', () => {
  assert.ok(searchLibrary('heel slide').includes('heelslides')); assert.ok(searchLibrary('पुश').includes('pushups'));
  assert.ok(searchLibrary('', 'knee').every(i => LIBRARY[i].area === 'knee')); assert.ok(!searchLibrary('', '', true).includes('pushups')); assert.deepEqual(searchLibrary('zzz'), []);
});

// ---- Plans ----
const slides = { ex: 'heelslides', kind: 'reps', amount: 3, sets: 2, rest: 20 }, towel = { name: 'Towel squeeze', how: 'Squeeze the towel.', kind: 'hold', amount: 5, sets: 1, rest: 0 };
const good = (more = {}) => ({ title: 'Knee plan', items: [slides, towel], ...more });
test('a good plan is kept, and nothing else is', () => {
  const p = checkPlan({ ...good(), evil: 1, items: [{ ...slides, name: 'Fake name', how: 'fake', extra: 1 }, towel] });
  assert.deepEqual(Object.keys(p), ['title', 'note', 'items']); assert.equal(p.items[0].name, 'Heel slides'); assert.equal(p.items[0].how, ''); assert.equal(p.items[0].extra, undefined);
  assert.equal(planSecs(p.items), 2 * (12 + 20) + 5);
  assert.equal(checkPlan(good({ title: ' a\u0000\n b ' })).title, 'a b');
});
for (const [what, plan] of [
  ['no plan', null], ['no name', good({ title: ' ' })], ['long name', good({ title: 'x'.repeat(61) })], ['no exercises', good({ items: [] })], ['too many', good({ items: Array(21).fill(slides) })],
  ['unknown exercise', good({ items: [{ ...slides, ex: 'nope' }] })], ['a built-in property as exercise', good({ items: [{ ...slides, ex: 'constructor' }] })],
  ['custom without instructions', good({ items: [{ ...towel, how: '' }] })], ['custom without a name', good({ items: [{ ...towel, name: {} }] })], ['odd kind', good({ items: [{ ...slides, kind: 'jump' }] })],
  ['zero reps', good({ items: [{ ...slides, amount: 0 }] })], ['reps as text', good({ items: [{ ...slides, amount: '5' }] })], ['part of a rep', good({ items: [{ ...slides, amount: 1.5 }] })], ['NaN sets', good({ items: [{ ...slides, sets: NaN }] })],
  ['too much rest', good({ items: [{ ...slides, rest: 999 }] })], ['over an hour', good({ items: Array(20).fill({ ...slides, amount: 50, sets: 10 }) })]
]) test(`refuses a plan with ${what}`, () => assert.throws(() => checkPlan(plan), { status: 400 }));

// ---- Live progress ----
const run = (types, plan = checkPlan(good())) => types.reduce((s, t) => applyEvent(s, typeof t === 'string' ? { type: t } : t, 5), newSession('s', plan, 1));
test('reps, sets and rests move through the plan in order', () => {
  let s = run(['rep', 'rep']); assert.equal(s.reps, 2);
  s = run(['rep', 'rep', 'rep']); assert.deepEqual([s.phase, s.set, s.reps, s.results[0].sets], ['rest', 2, 0, [3]]);
  s = run(['rep', 'rep', 'rep', 'go', { type: 'set', amount: 2 }]); assert.deepEqual([s.item, s.set, s.phase, s.results[0].sets], [1, 1, 'rest', [3, 2]]);
  s = run([{ type: 'set', amount: 3 }, 'go', { type: 'set', amount: 3 }, 'go', { type: 'set', amount: 5 }]); assert.equal(s.status, 'done'); assert.equal(s.endedAt, 5); assert.equal(s.n, 5);
});
test('skips and pain stops are recorded with what was done before them', () => {
  const s = run(['rep', 'skip']); assert.deepEqual([s.item, s.results[0]], [1, { sets: [1], skipped: true }]);
  assert.equal(run(['skip', 'skip']).status, 'done');
  const p = run(['rep', 'pain']); assert.deepEqual([p.status, p.item, p.results[0].sets, p.endedAt], ['pain', 0, [1], 5]);
  assert.equal(run(['pause', 'pain']).status, 'pain');
  assert.throws(() => applyEvent(p, { type: 'resume' }, 9), { status: 409 }); // pain really ends it
});
test('impossible events are refused', () => {
  for (const list of [['go'], ['resume'], ['pause', 'rep'], [{ type: 'set', amount: 4 }], [{ type: 'set', amount: -1 }], [{ type: 'set' }], ['nope'], ['skip', 'rep']]) assert.throws(() => run(list), { status: 409 }, JSON.stringify(list));
});
test('the phone keeps the hold and rest clocks, through a pause', () => {
  let t = 0; const seen = [], r = new PlanRun(newSession('s', checkPlan(good()), 0), e => seen.push(e), () => t);
  assert.equal(r.countIn(), 4); assert.equal(r.rep(), false); t = 4000; assert.ok(r.rep()); assert.ok(r.done()); // stops at the 1 tapped
  assert.equal(r.s.results[0].sets[0], 1); assert.equal(r.left(), 20); assert.equal(r.upNext().name, 'Heel slides');
  t += 5000; r.pause(); t += 99000; r.tick(); assert.equal(r.left(), 15); r.resume(); assert.equal(r.left(), 15);
  t += 15000; r.tick(); assert.equal(r.s.phase, 'work'); assert.equal(r.upNext().name, 'Towel squeeze');
  assert.ok(r.done()); assert.equal(r.s.results[0].sets[1], 3); assert.equal(r.left(), 20); r.skip(); // ends the rest early
  assert.equal(r.s.item, 1); t += 2000; assert.equal(r.left(), 3); assert.equal(r.upNext(), null); t += 3000; r.tick(); assert.equal(r.s.status, 'done');
  assert.deepEqual(seen.map(e => e.n), [1, 2, 3, 4, 5, 6, 7, 8]);
});

// ---- Storage and access ----
test('progress reaches only the right physio, and repeats count once', () => {
  const p = new Plans(), a = p.createPhysio(), b = p.createPhysio(), news = [], other = [];
  p.watch(a, m => news.push(m)); p.watch(b, m => other.push(m));
  const who = p.addPerson(a, { name: 'Asha', plan: good() }), s = p.start(who.key);
  p.event(who.key, s.id, { n: 1, type: 'rep' }); p.event(who.key, s.id, { n: 1, type: 'rep' });
  assert.equal(p.session(who.key, s.id).reps, 1); assert.equal(news.length, 2); assert.equal(other.length, 0);
  assert.throws(() => p.event(who.key, s.id, { n: 5, type: 'rep' }), { status: 409 });
  assert.throws(() => p.list('guess'), { status: 404 }); assert.throws(() => p.planFor(who.id), { status: 404 }); assert.throws(() => p.planFor(a), { status: 404 }); assert.throws(() => p.list(who.key), { status: 404 });
  assert.throws(() => p.changePerson(b, who.id, { name: 'x', plan: good() }), { status: 404 }); assert.throws(() => p.removePerson(b, who.id), { status: 404 });
  assert.deepEqual(Object.keys(p.planFor(who.key)), ['name', 'plan']); assert.ok(who.key.length >= 32);
  p.changePerson(a, who.id, { name: 'Asha', plan: good({ items: [towel] }) }); assert.equal(p.session(who.key, s.id).items.length, 2); // a running session keeps its plan
  p.start(who.key); assert.equal(p.session(who.key, s.id).status, 'quit');
  p.removePerson(a, who.id); assert.throws(() => p.planFor(who.key), { status: 404 });
});
test('plans and past sessions survive a restart', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'fitbud-')), file = path.join(dir, 'plans.json'), p = await new Plans(file).load(), k = p.createPhysio(), who = p.addPerson(k, { name: 'आशा', plan: good() });
  p.event(who.key, p.start(who.key).id, { n: 1, type: 'pain' }); await p.saving;
  const q = await new Plans(file).load(); assert.equal(q.list(k)[0].sessions[0].status, 'pain'); assert.equal(q.planFor(who.key).name, 'आशा'); assert.ok(!existsSync(file + '.tmp'));
  rmSync(dir, { recursive: true });
});

// ---- What Josh hears and says ----
for (const [said, want] of [["what's next", 'whatnext'], ['Josh, what is next?', 'whatnext'], ['आगे क्या है', 'whatnext'], ['aage kya hai', 'whatnext'], ['done', 'done'], ['हो गया', 'done'], ['ho gaya', 'done'], ['it hurts', 'hurt'], ['dard ho raha hai', 'hurt'], ['दर्द हो रहा है', 'hurt'], ['घुटना दुख रहा है', 'hurt'], ['skip', 'next'], ['इसे छोड़ दो', 'next']])
  test(`"${said}" means ${want}`, () => assert.equal(parseCommand(said)?.action, want));
test('"skip" is told apart from "next"', () => { assert.equal(parseCommand('skip this').skip, true); assert.equal(parseCommand('next').skip, undefined); assert.equal(parseCommand("don't skip"), null); });
for (const said of ["Start today's routine", 'आज का रूटीन शुरू करो', 'aaj ka routine shuru karo']) test(`on a call, "${said}" starts it`, () => assert.equal(parseCall(said)?.action, 'accept'));
test('Josh is told the whole physio plan and to add nothing', () => {
  const t = PHYSIO(run(['skip'])); assert.match(t, /Towel squeeze/); assert.match(t, /exercise 2 of 2/); assert.match(t, /Never suggest, add, change or replace/); assert.match(t, /contact their physio/);
});
