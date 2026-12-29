// Accounts, goals and BMI. The online database is a small stand-in.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Accounts, FileKeep, OnlineKeep, cleanData } from '../accounts.js';
import { GOALS, bmiOf, goalWord, readBody, toCm, within } from '../public/goals.js';
import { CAP, WEEK, goalWeek, length, routine } from '../public/routines.js';
import { Session } from '../public/workout.js';
import { LIBRARY } from '../public/library.js';
import { hasFigure } from '../public/figure.js';

const keys = new Map(), db = http.createServer(async (q, r) => {
  let b = ''; for await (const c of q) b += c; const [name, k, ...rest] = JSON.parse(b);
  const run = { GET: () => keys.get(k) ?? null, DEL: () => keys.delete(k) ? 1 : 0, SET: () => rest.includes('NX') && keys.has(k) ? null : (keys.set(k, rest[0]), 'OK'), EVAL: () => { const key = rest[1], n = (keys.get(key) ?? 0) + 1; keys.set(key, n); return n; } };
  r.end(JSON.stringify({ result: run[name]() }));
});
await new Promise(r => db.listen(0, r)); const dir = mkdtempSync(path.join(tmpdir(), 'fitbud-')); after(() => { db.close(); db.closeAllConnections(); rmSync(dir, { recursive: true, force: true }); });
const file = path.join(dir, 'accounts.json'), asha = { email: ' Asha@Example.com', password: 'long enough' };

for (const [where, make] of [['a file', () => new FileKeep(file).load()], ['the online database', async () => new OnlineKeep(`http://localhost:${db.address().port}`, 'x')]]) test(`an account works when kept in ${where}`, async () => {
  const a = new Accounts(await make()), who = 'phone', one = await a.join(who, { ...asha, data: { days: ['2026-12-24'], name: 'Asha', body: { gender: 'female', height: 165, weight: 60, age: 30, note: 'x' } } });
  assert.equal(one.email, 'asha@example.com'); assert.match(one.token, /^[0-9a-f]{64}$/); assert.deepEqual(one.data.body, { gender: 'female', height: 165, weight: 60 });
  await assert.rejects(a.join(who, asha), { status: 409 }); await assert.rejects(a.enter(who, { ...asha, password: 'wrong password' }), { status: 401 }); await assert.rejects(a.enter(who, { email: 'no@example.com', password: 'wrong password' }), { status: 401 });
  const two = await new Accounts(await make()).enter(who, asha); assert.deepEqual(two.data.days, ['2026-12-24']); assert.notEqual(two.token, one.token);
  const saved = await a.save(one.token, { days: ['2026-12-25'], goal: 'gain', name: 'Asha' }); assert.deepEqual(saved.data.days, ['2026-12-24', '2026-12-25']);
  assert.deepEqual((await a.save(one.token, { days: [] })).data.days, ['2026-12-24', '2026-12-25'], 'an old phone shortened the streak');
  assert.equal((await a.me(one.token)).data.goal, 'gain'); await a.leave(one.token); await assert.rejects(a.me(one.token), { status: 401 }); for (const bad of ['', null, 'x']) await assert.rejects(a.me(bad), { status: 401 });
  const kept = where === 'a file' ? readFileSync(file, 'utf8') : JSON.stringify([...keys]); for (const secret of [asha.password, one.token, two.token]) assert.ok(!kept.includes(secret), 'a secret was kept as it is');
});
test('guessing passwords soon stops, for that email only', async () => {
  const a = new Accounts(new FileKeep('')); await a.join('home', asha);
  for (let i = 0; i < 9; i++) await assert.rejects(a.enter('stranger' + i, { ...asha, password: 'guess number ' + i }), { status: 401 });
  await assert.rejects(a.enter('another', asha), { status: 429 }); await a.join('home', { ...asha, email: 'b@example.com' });
});
test('only known things get into an account', () => {
  const d = cleanData({ days: ['2026-12-24', '2026-12-24', '<b>', 5], week: ['legs'], goal: '__proto__', lang: 'constructor', time: 'now', name: 'A<b>', extra: 1, body: { gender: 'x', height: '165', weight: 60 } });
  assert.deepEqual(d, { days: ['2026-12-24'], rested: [], name: 'Ab' }); assert.deepEqual(cleanData(null), { days: [], rested: [], name: '' });
});
for (const [id, g] of Object.entries(GOALS)) test(`${g.name}: ten different exercises in exactly 20 minutes`, () => {
  const steps = routine(id); assert.equal(length(steps), CAP); assert.equal(new Set(g.moves).size, 10); for (const m of g.moves) assert.ok(LIBRARY[m] && hasFigure(m) && hasFigure('easy_' + m), m);
  assert.notEqual(steps.at(-1).move, 'rest');
  for (const n of [1, 2, 3, 10]) assert.equal(length(steps.filter(s => s.n === n)), 120);
  let now = 0; const s = new Session(steps, () => now); now = 5000; assert.equal(steps[s.pos().idx].n, 1); s.next(); assert.equal(steps[s.pos().idx].n, 2, 'skipping an exercise skips both sets');
  now += 46000; assert.equal(steps[s.pos().idx].move, 'rest'); s.next(); assert.deepEqual([steps[s.pos().idx].n, steps[s.pos().idx].set], [2, 2], 'skipping a rest goes to the next set');
  for (let i = 0; i < 8; i++) assert.ok(s.next()); assert.equal(s.next(), false);
});
test('a goal fills the week but keeps rest days', () => { assert.deepEqual(goalWeek('loss', WEEK), [...Array(6).fill('loss'), 'rest']); assert.ok(goalWeek('fit', Array(7).fill('rest')).includes('fit')); });
test('BMI and what Josh says about it', () => {
  assert.equal(bmiOf(170, 65), 22.5); assert.equal(Math.round(toCm(5, 6)), 168); const at = (age, height, weight) => readBody({ age, height, weight });
  assert.deepEqual([at(30, 170, 50), at(30, 170, 65), at(30, 170, 69), at(30, 170, 90)].map(b => [b.band, b.goal]), [['low', 'gain'], ['good', 'fit'], ['over', 'loss'], ['high', 'loss']]);
  assert.deepEqual(at(30, 170, 65).kilos, [54, 66]); for (const kg of at(30, 170, 65).kilos) assert.equal(at(30, 170, kg).band, 'good');
  const teen = at(15, 160, 80); assert.equal(teen.band, 'young'); assert.equal(teen.kilos, undefined); assert.match(goalWord('loss', teen), /growing/);
  assert.match(goalWord('loss', at(30, 170, 50)), /doctor/); assert.match(at(30, 170, 44).text, /doctor/); assert.match(at(30, 170, 110).text, /doctor/);
  assert.ok(within('height', 100) && !within('height', 99) && !within('weight', NaN)); assert.match(at(undefined, 170, 65).title, /healthy range/);
});
