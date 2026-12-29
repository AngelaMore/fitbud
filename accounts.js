// Accounts: an email and a password, and a copy of the streak, week, plan, workout log, gender, height and weights, so they follow someone to another phone.
// Kept in the Upstash database when there is one, otherwise in a file.
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { oops } from './plans.js';
import { DAYS } from './public/routines.js';
import { GOALS, within } from './public/goals.js';
import { LANGS } from './public/langs.js';
import { COACHES } from './public/coaches.js';
import { cleanName } from './public/chat-lines.js';
import { cleanAim, joinLogs, joinScales } from './public/log.js';

const STAY = 90 * 86400, WINDOW = 15 * 60, MAX_FILE_KEYS = 5000;
const hash = s => createHash('sha256').update('fitbud:' + s).digest('hex'), crypt = promisify(scrypt);
export const cleanEmail = s => { const e = typeof s === 'string' ? s.trim().toLowerCase() : ''; return e.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : ''; };

// Two places to keep things, with the same four orders: get, set, remove and count.
export class FileKeep {
  constructor(file) { this.file = file; this.all = new Map(); this.counts = new Map(); this.saving = Promise.resolve(); }
  async load() { try { this.all = new Map(JSON.parse(await readFile(this.file, 'utf8'))); } catch (e) { if (e.code !== 'ENOENT') throw new Error(`${this.file} can't be read.`); } return this; }
  live(map, key) { const v = map.get(key); if (v && v.until && v.until < Date.now()) { map.delete(key); return; } return v; }
  async get(key) { return this.live(this.all, key)?.value ?? null; }
  async set(key, value, { secs = 0, fresh = false } = {}) {
    const had = this.live(this.all, key); if (had && fresh) return false;
    if (!had && this.all.size >= MAX_FILE_KEYS) throw oops(503, 'This server has no room for more accounts.');
    this.all.set(key, { value, until: secs && Date.now() + secs * 1000 }); await this.save(); return true;
  }
  async remove(key) { this.all.delete(key); await this.save(); }
  async count(key, secs) { const c = this.live(this.counts, key) ?? { value: 0, until: Date.now() + secs * 1000 }; c.value++; this.counts.set(key, c); return c.value; }
  save() {
    this.saving = this.saving.then(async () => {
      if (!this.file) return;
      await mkdir(path.dirname(this.file), { recursive: true });
      await writeFile(this.file + '.tmp', JSON.stringify([...this.all]), { mode: 0o600 }); await rename(this.file + '.tmp', this.file);
    }).catch(e => console.error('Could not save accounts:', e.message));
    return this.saving;
  }
}
export class OnlineKeep {
  constructor(url, token) { this.url = url; this.token = token; }
  async ask(...command) {
    const r = await fetch(this.url, { method: 'POST', signal: AbortSignal.timeout(8000), headers: { authorization: `Bearer ${this.token}`, 'content-type': 'application/json' }, body: JSON.stringify(command) });
    const j = await r.json().catch(() => ({})); if (!r.ok || j.error) throw new Error(`The accounts database answered ${r.status}.`);
    return j.result;
  }
  async get(key) { const v = await this.ask('GET', `fitbud:${key}`); return v === null ? null : JSON.parse(v); }
  async set(key, value, { secs = 0, fresh = false } = {}) { return await this.ask('SET', `fitbud:${key}`, JSON.stringify(value), ...(secs ? ['EX', String(secs)] : []), ...(fresh ? ['NX'] : [])) === 'OK'; }
  async remove(key) { await this.ask('DEL', `fitbud:${key}`); }
  async count(key, secs) { return this.ask('EVAL', "local n = redis.call('INCR', KEYS[1]) if n == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end return n", '1', `fitbud:${key}`, String(secs)); }
}

// Only what the app itself would save gets in, whatever a phone sends.
const dates = list => [...new Set((Array.isArray(list) ? list : []).filter(d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d)))].sort().slice(-2000);
export function cleanData(d) {
  const out = { days: dates(d?.days), rested: dates(d?.rested), name: cleanName(typeof d?.name === 'string' ? d.name : '') };
  if (Array.isArray(d?.week) && d.week.length === 7 && d.week.every(x => typeof x === 'string' && Object.hasOwn(DAYS, x))) out.week = d.week;
  if (typeof d?.goal === 'string' && Object.hasOwn(GOALS, d.goal)) out.goal = d.goal;
  if (typeof d?.lang === 'string' && Object.hasOwn(LANGS, d.lang)) out.lang = d.lang;
  if (typeof d?.coach === 'string' && Object.hasOwn(COACHES, d.coach)) out.coach = d.coach;
  if (typeof d?.time === 'string' && /^\d\d:\d\d$/.test(d.time)) out.time = d.time;
  const b = d?.body; if (b && within('height', b.height) && within('weight', b.weight)) out.body = { ...(b.gender === 'male' || b.gender === 'female' ? { gender: b.gender } : {}), height: b.height, weight: b.weight };
  const log = joinLogs(d?.log), scale = joinScales(d?.scale), aim = cleanAim(d?.aim);
  if (log.length) out.log = log; if (Object.keys(scale).length) out.scale = scale; if (aim) out.aim = aim; if (typeof d?.noscale === 'boolean') out.noscale = d.noscale;
  return out;
}

export class Accounts {
  constructor(keep) { this.keep = keep; }
  // Slows down anyone guessing passwords, by connection and by email.
  async limit(who, email) {
    if (await this.keep.count(`tries:${who}`, WINDOW) > 30 || await this.keep.count(`tries:${hash(email)}`, WINDOW) > 10) throw oops(429, 'Too many tries. Wait 15 minutes, then try again.');
  }
  read(input) {
    const email = cleanEmail(input?.email), password = typeof input?.password === 'string' ? input.password : '';
    if (!email) throw oops(400, 'Check the email address. It should look like name@example.com.');
    if (password.length < 8 || password.length > 200) throw oops(400, 'Passwords have 8 characters or more.');
    return { email, password };
  }
  async open(id) { const token = randomBytes(32).toString('hex'); await this.keep.set(`login:${hash(token)}`, id, { secs: STAY }); return token; }
  async join(who, input) {
    const { email, password } = this.read(input); await this.limit(who, email);
    const id = hash(email), salt = randomBytes(16).toString('hex'), lock = (await crypt(password, salt, 32)).toString('hex'), data = cleanData(input.data);
    if (!await this.keep.set(`account:${id}`, { email, salt, lock, data }, { fresh: true })) throw oops(409, 'That email already has an account. Log in instead.');
    return { token: await this.open(id), email, data };
  }
  async enter(who, input) {
    const { email, password } = this.read(input); await this.limit(who, email);
    const id = hash(email), a = await this.keep.get(`account:${id}`);
    const lock = await crypt(password, a?.salt ?? 'nobody', 32); // takes as long when there is no such account
    if (!a || !timingSafeEqual(lock, Buffer.from(a.lock, 'hex'))) throw oops(401, "That email and password don't match. Try again, or create an account.");
    return { token: await this.open(id), email, data: a.data };
  }
  async find(token) {
    const id = token && await this.keep.get(`login:${hash(token)}`), a = id && await this.keep.get(`account:${id}`);
    if (!a) throw oops(401, 'Log in again.');
    return { id, a };
  }
  async me(token) { const { a } = await this.find(token); return { email: a.email, data: a.data }; }
  // A day once finished stays finished, so an old phone can never shorten a streak.
  async save(token, input) {
    const { id, a } = await this.find(token), next = cleanData(input);
    next.days = dates([...a.data.days, ...next.days]); next.rested = dates([...a.data.rested, ...next.rested]);
    if (next.log) next.log = joinLogs(a.data.log, next.log); if (next.scale) next.scale = joinScales(a.data.scale, next.scale);
    a.data = { ...a.data, ...next }; await this.keep.set(`account:${id}`, a); return { data: a.data };
  }
  async leave(token) { if (token) await this.keep.remove(`login:${hash(token)}`); }
}

export async function openAccounts(file) {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL, token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) return new Accounts(new OnlineKeep(url, token));
  return process.env.VERCEL ? null : new Accounts(await new FileKeep(file).load()); // Vercel forgets its files, so without a database there are no accounts there
}
