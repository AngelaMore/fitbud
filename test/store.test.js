// Plans kept online: a small stand-in for the Upstash database, and two copies of the plans that share it.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
process.env.LIVE_POLL_MS = '20';
const { OnlinePlans } = await import('../store.js');

const hashes = new Map(), keys = new Map();
const commands = {
  GET: k => keys.get(k) ?? null, HGET: (k, f) => hashes.get(k)?.[f] ?? null, HMGET: (k, ...f) => f.map(x => hashes.get(k)?.[x] ?? null),
  HSET: (k, ...kv) => { const h = hashes.get(k) ?? {}; for (let i = 0; i < kv.length; i += 2) h[kv[i]] = kv[i + 1]; hashes.set(k, h); return 1; },
  EVAL: (script, n, k1, k2, v, doc, how, owner) => {
    if ((hashes.get(k1)?.v ?? '0') !== v) return 0;
    commands.HSET(k1, 'v', String(Number(v) + 1), 'doc', doc); if (how === 'add') keys.set(k2, owner); if (how === 'remove') keys.delete(k2); return 1;
  }
};
const db = http.createServer(async (q, r) => {
  let b = ''; for await (const c of q) b += c; const [name, ...rest] = JSON.parse(b);
  if (q.headers.authorization !== 'Bearer secret') { r.statusCode = 401; return r.end('{"error":"no"}'); }
  r.end(JSON.stringify({ result: commands[name](...rest) }));
});
await new Promise(r => db.listen(0, r)); after(() => { db.close(); db.closeAllConnections(); });
// REAL_DB=http://... runs the same checks against a real database behind the same kind of address.
const url = process.env.REAL_DB || `http://localhost:${db.address().port}`, a = new OnlinePlans(url, 'secret'), b = new OnlinePlans(url, 'secret');
const plan = { title: 'Knee', items: [{ name: 'Bend', how: 'Slowly.', kind: 'reps', amount: 50, sets: 1, rest: 0 }] }, gone = { status: 404 };

test('one copy of the server sees what another copy saved, live', async () => {
  const key = await a.createPhysio(), who = await a.addPerson(key, { name: 'Asha', plan });
  assert.equal((await b.planFor(who.key)).name, 'Asha'); assert.equal((await b.list(key)).length, 1);
  const news = [], stop = await a.watch(key, m => news.push(m));
  const s = await b.start(who.key); await b.event(who.key, s.id, { n: 1, type: 'rep' });
  for (let i = 0; i < 100 && news.at(-1)?.session.n !== 1; i++) await new Promise(r => setTimeout(r, 20));
  stop(); assert.equal(news.at(-1).person, who.id); assert.equal(news.at(-1).session.reps, 1);
  await assert.rejects(b.planFor('wrong'), gone); await assert.rejects(b.list('wrong'), gone); await assert.rejects(b.list(who.key), gone); await assert.rejects(b.watch('wrong', () => {}), gone);
  await a.removePerson(key, who.id); await assert.rejects(b.planFor(who.key), gone); assert.deepEqual(await b.list(key), []);
});
test('two people working at the same moment both keep their progress', async () => {
  const key = await a.createPhysio(), x = await a.addPerson(key, { name: 'X', plan }), y = await a.addPerson(key, { name: 'Y', plan });
  const [sx, sy] = await Promise.all([a.start(x.key), b.start(y.key)]);
  for (let n = 1; n <= 5; n++) await Promise.all([a.event(x.key, sx.id, { n, type: 'rep' }), b.event(y.key, sy.id, { n, type: 'rep' })]);
  assert.deepEqual((await a.list(key)).map(p => p.sessions[0].reps), [5, 5]);
});
test('a wrong password is reported', { skip: Boolean(process.env.REAL_DB) }, async () => { await assert.rejects(new OnlinePlans(url, 'x').createPhysio(), /database answered 401/); });
