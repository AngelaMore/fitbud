// Keeps physio plans and progress in one file on this server. Demo level: whoever holds a private link has access, there are no accounts.
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { applyEvent, checkPlan, isOpen, newSession, personName } from './public/plan.js';

const MAX_PHYSIOS = 500, MAX_PEOPLE = 50, MAX_SESSIONS = 100;
export const oops = (status, message) => Object.assign(new Error(message), { status });
const newKey = () => randomBytes(24).toString('base64url'); // 192 random bits: cannot be guessed

export class Plans {
  constructor(file = null, clock = Date.now) { this.file = file; this.clock = clock; this.physios = new Map(); this.people = new Map(); this.watchers = new Map(); this.saving = Promise.resolve(); }

  async load() {
    let raw; try { raw = await readFile(this.file, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return this; throw e; }
    let list; try { list = JSON.parse(raw); } catch { throw new Error(`${this.file} is damaged. Move it aside to start with no plans.`); }
    this.fill(list); return this;
  }
  fill(list) {
    for (const ph of list) {
      this.physios.set(ph.key, { key: ph.key, people: new Map(ph.people.map(p => [p.id, p])) });
      for (const p of ph.people) this.people.set(p.key, { physio: ph.key, person: p });
    }
  }
  dump() { return [...this.physios.values()].map(p => ({ key: p.key, people: [...p.people.values()] })); }
  // Writes are bunched together, and swapped in whole so that a crash cannot leave half a file.
  save() {
    if (!this.file || this.dirty) return;
    this.dirty = true;
    this.saving = this.saving.then(() => new Promise(r => setTimeout(r, 200))).then(async () => {
      this.dirty = false;
      const body = JSON.stringify(this.dump());
      await mkdir(path.dirname(this.file), { recursive: true });
      await writeFile(this.file + '.tmp', body, { mode: 0o600 }); await rename(this.file + '.tmp', this.file);
    }).catch(e => console.error('Could not save plans:', e.message));
  }

  // ---- The physio's side ----
  createPhysio() {
    if (this.physios.size >= MAX_PHYSIOS) throw oops(503, 'This server has no room for more physios.');
    const key = newKey(); this.physios.set(key, { key, people: new Map() }); this.save(); return key;
  }
  physio(key) { const p = this.physios.get(key); if (!p) throw oops(404, 'This private link does not work.'); return p; }
  list(key) { return [...this.physio(key).people.values()]; }
  find(key, id) { const p = this.physio(key).people.get(id); if (!p) throw oops(404, 'This person is no longer here.'); return p; }
  addPerson(key, input) {
    const ph = this.physio(key), name = personName(input?.name), plan = checkPlan(input?.plan);
    if (ph.people.size >= MAX_PEOPLE) throw oops(400, `You can have ${MAX_PEOPLE} people at most.`);
    const person = { id: randomBytes(8).toString('hex'), key: newKey(), name, plan, sessions: [] };
    ph.people.set(person.id, person); this.people.set(person.key, { physio: key, person }); this.save(); return person;
  }
  // Someone in the middle of a session keeps the plan they started with.
  changePerson(key, id, input) { const p = this.find(key, id), name = personName(input?.name), plan = checkPlan(input?.plan); Object.assign(p, { name, plan }); this.save(); return p; }
  removePerson(key, id) { const p = this.find(key, id); this.physio(key).people.delete(id); this.people.delete(p.key); this.save(); }
  watch(key, tell) {
    this.physio(key); if (!this.watchers.has(key)) this.watchers.set(key, new Set());
    const set = this.watchers.get(key); set.add(tell); return () => { set.delete(tell); if (!set.size) this.watchers.delete(key); };
  }

  // ---- The user's side ----
  user(key) { const u = this.people.get(key); if (!u) throw oops(404, 'This plan link does not work any more. Ask your physio for a new one.'); return u; }
  planFor(key) { const { person } = this.user(key); return { name: person.name, plan: person.plan }; }
  session(key, id) { const s = this.user(key).person.sessions.find(s => s.id === id); if (!s) throw oops(404, 'This session is no longer here.'); return s; }
  start(key) {
    const u = this.user(key), list = u.person.sessions, now = this.clock();
    for (const s of list.filter(isOpen)) this.put(u, applyEvent(s, { type: 'quit' }, now)); // one at a time
    const s = newSession(randomBytes(8).toString('hex'), u.person.plan, now);
    list.push(s); if (list.length > MAX_SESSIONS) list.shift();
    this.put(u, s); return s;
  }
  // n numbers the events, so one that is sent twice over a bad connection counts once.
  event(key, id, ev) {
    const s = this.session(key, id);
    if (!Number.isInteger(ev?.n)) throw oops(400, 'The event has no number.');
    if (ev.n <= s.n) return s;
    if (ev.n !== s.n + 1) throw oops(409, 'An earlier event is missing.');
    const next = applyEvent(s, ev, this.clock()); this.put(this.user(key), next); return next;
  }
  put(u, s) {
    const i = u.person.sessions.findIndex(x => x.id === s.id); u.person.sessions[i] = s; this.save();
    for (const tell of this.watchers.get(u.physio) ?? []) tell({ person: u.person.id, session: s });
  }
}
