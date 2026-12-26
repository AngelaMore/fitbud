// A daily limit on what Josh may cost, so that an open demo can't use up the Sarvam credits.
// DAY_RUPEES is for everyone together, DAY_RUPEES_EACH for one internet connection. Off the web there is no limit unless you set one.
import { createHash } from 'node:crypto';

const online = Boolean(process.env.VERCEL);
const amount = (value, normal) => value !== undefined && value !== '' && Number(value) >= 0 ? Number(value) : normal;
const DAY = 24 * 60 * 60, day = () => new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10); // days start at midnight in India

export class Budget {
  // shared() gives a place that every copy of the server can read, with get(key) and set(key, value, options), or nothing.
  constructor({ all = Infinity, each = Infinity, shared = async () => null } = {}) { Object.assign(this, { all, each, shared, date: '', sums: new Map() }); }
  // seen is what every copy had spent when we last looked, mine is what this copy has spent since.
  sum(name) {
    if (this.date !== day()) { this.date = day(); this.sums = new Map(); }
    if (!this.sums.has(name)) this.sums.set(name, { seen: 0, mine: 0 });
    return this.sums.get(name);
  }
  spent(name) { const s = this.sum(name); return s.seen + s.mine; }
  left(who) { return this.spent('all') < this.all && this.spent(who) < this.each; }
  add(who, rupees) { this.sum('all').mine += rupees; this.sum(who).mine += rupees; }
  pay(who, rupees) {
    if (!this.left(who)) throw Object.assign(new Error("Josh has used up today's talking time."), { status: 429 });
    this.add(who, rupees);
  }
  // A page asks for many lines at once, so one look is good for ten seconds.
  async refresh(who) { const s = this.sum(who); if (Date.now() - (s.at ?? 0) < 10000) return this.busy; s.at = Date.now(); await this.sync(who, false); }
  async save(who) { if (this.sum(who).mine) await this.sync(who, true); }
  // One at a time, so that two saves here can't count the same money twice.
  sync(who, write) { return this.busy = (this.busy ?? Promise.resolve()).then(() => this.exchange(who, write)).catch(e => console.error('The daily limit could not be shared:', e.message)); }
  async exchange(who, write) {
    const place = await this.shared(); if (!place) return;
    await Promise.all(['all', who].map(async name => {
      const s = this.sum(name), key = `${this.date}:${name}`, there = Number(await place.get(key)) || 0;
      s.seen = Math.max(s.seen, there);
      if (!write || !s.mine) return;
      const mine = s.mine; await place.set(key, s.seen + mine, { ttl: DAY }); s.seen += mine; s.mine -= mine;
    }));
  }
  later(who) { const saving = this.save(who); this.after?.(saving); return saving; }
}

export const budget = new Budget({ all: amount(process.env.DAY_RUPEES, online ? 150 : Infinity), each: amount(process.env.DAY_RUPEES_EACH, online ? 50 : Infinity) });
if (online) {
  const { getCache, waitUntil } = await import('@vercel/functions');
  budget.shared = async () => getCache({ namespace: 'fitbud-budget' });
  budget.after = saving => { try { waitUntil(saving.then(() => console.log(`Josh has used about ₹${budget.spent('all').toFixed(2)} today.`))); } catch {} };
}

// One internet connection, as a short code instead of its address. Vercel sets this header itself, so it can't be faked there.
export function visitor(req) {
  let ip = String((online && req.headers['x-real-ip']) || req.socket.remoteAddress || '');
  if (ip.includes(':') && !ip.includes('.')) ip = ip.split(':').slice(0, 4).join(':'); // one home has many IPv6 addresses
  return createHash('sha256').update(day() + ip).digest('hex').slice(0, 16);
}
