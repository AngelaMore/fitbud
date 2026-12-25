// The same plans, kept in a small online database (Upstash Redis) instead of a file. For hosts such as Vercel,
// where several copies of this server can run at once and none of them keeps its memory or its files.
import { Plans, oops } from './plans.js';

const POLL = Number(process.env.LIVE_POLL_MS || 2000);
// Saves only if nobody else has saved since we read, so two phones can't undo each other's progress.
const SAVE = `local v = redis.call('HGET', KEYS[1], 'v') or '0'
if v ~= ARGV[1] then return 0 end
redis.call('HSET', KEYS[1], 'v', ARGV[1] + 1, 'doc', ARGV[2])
if ARGV[3] == 'add' then redis.call('SET', KEYS[2], ARGV[4]) end
if ARGV[3] == 'remove' then redis.call('DEL', KEYS[2]) end
return 1`;

export class OnlinePlans {
  constructor(url, token) { this.url = url; this.token = token; }
  async load() { return this; }
  async ask(...command) {
    const r = await fetch(this.url, { method: 'POST', signal: AbortSignal.timeout(8000), headers: { authorization: `Bearer ${this.token}`, 'content-type': 'application/json' }, body: JSON.stringify(command) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.error) throw new Error(`The plans database answered ${r.status}: ${String(j.error).slice(0, 200)}`);
    return j.result;
  }
  // Reads one physio's people, lets the ordinary Plans code do the work, and saves what it changed.
  async run(key, work, link = () => []) {
    for (let i = 0; i < 6; i++) {
      const [v, doc] = await this.ask('HMGET', `fitbud:physio:${key}`, 'v', 'doc');
      const plans = new Plans(); let changed = false;
      plans.save = () => { changed = true; }; if (doc) plans.fill([JSON.parse(doc)]);
      const out = work(plans); if (!changed) return out;
      const [how = '', person = ''] = link(out);
      const body = JSON.stringify(plans.dump().find(p => p.key === key) ?? plans.dump()[0]);
      if (await this.ask('EVAL', SAVE, '2', `fitbud:physio:${key}`, `fitbud:person:${person}`, v ?? '0', body, how, key)) return out;
      await new Promise(r => setTimeout(r, 30 + Math.random() * 120));
    }
    throw oops(503, 'FitBud is busy. Try again.');
  }
  async byPerson(key, work) { return this.run(await this.ask('GET', `fitbud:person:${key}`) ?? '', work); }

  async createPhysio() {
    const plans = new Plans(), key = plans.createPhysio();
    await this.ask('HSET', `fitbud:physio:${key}`, 'v', '1', 'doc', JSON.stringify(plans.dump()[0])); return key;
  }
  list(key) { return this.run(key, p => p.list(key)); }
  addPerson(key, input) { return this.run(key, p => p.addPerson(key, input), who => ['add', who.key]); }
  changePerson(key, id, input) { return this.run(key, p => p.changePerson(key, id, input)); }
  async removePerson(key, id) { let gone; await this.run(key, p => { gone = p.find(key, id).key; p.removePerson(key, id); }, () => ['remove', gone]); }
  planFor(key) { return this.byPerson(key, p => p.planFor(key)); }
  session(key, id) { return this.byPerson(key, p => p.session(key, id)); }
  start(key) { return this.byPerson(key, p => p.start(key)); }
  event(key, id, ev) { return this.byPerson(key, p => p.event(key, id, ev)); }

  // The person's phone may be talking to another copy of the server, so look for changes instead of waiting to be told.
  async watch(key, tell) {
    const read = async () => new Map((await this.list(key)).flatMap(p => p.sessions.map(s => [s.id, { person: p.id, session: s, seen: `${s.n} ${s.status}` }])));
    const version = () => this.ask('HGET', `fitbud:physio:${key}`, 'v');
    let v = await version(), known = await read(), timer, over = false;
    const look = async () => {
      try {
        const now = await version();
        if (now !== v) {
          const next = await read(); v = now;
          if (!over) for (const [id, s] of next) if (known.get(id)?.seen !== s.seen) tell({ person: s.person, session: s.session });
          known = next;
        }
      } catch (e) { console.error(e.message); }
      if (!over) timer = setTimeout(look, POLL);
    };
    timer = setTimeout(look, POLL);
    return () => { over = true; clearTimeout(timer); };
  }
}

// Vercel's Upstash integration sets these names.
export function openPlans(file) {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL, token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) return new OnlinePlans(url, token);
  if (process.env.VERCEL) console.error('No plans database is connected, so physio plans will not be kept.');
  return new Plans(file);
}
