// The login, and the copy of the streak and plan that goes with it. The browser stays the first place everything is kept,
// so FitBud works the same without an account or without a connection.
import { joinLogs, joinScales } from './log.js';
const SHARED = ['days', 'rested', 'name', 'week', 'goal', 'lang', 'time', 'body', 'coach', 'log', 'scale', 'aim', 'noscale'], MINE = [...SHARED, 'account', 'rang', 'cam', 'snoozed', 'skipped'];

export function mountAccount(store, changed) {
  let timer, quiet = false;
  const mine = () => Object.fromEntries(SHARED.map(k => [k, store.get(k)]).filter(([k, v]) => v != null && (k !== 'body' || v.shared))); // see start.js
  async function ask(method, path, body) {
    let r; try { r = await fetch('/api/account' + path, { method, signal: AbortSignal.timeout(15000), ...(body ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}) }); }
    catch { throw Object.assign(new Error("I can't reach FitBud. Check your connection and try again."), { status: 0 }); }
    const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || 'Something went wrong. Try again.'), { status: r.status });
    return j;
  }
  // The days, workouts and weights of both places count. For the rest, the account wins.
  function take(data) {
    quiet = true;
    for (const k of SHARED) if (data[k] != null && data[k] !== '') store.set(k, k === 'body' ? { ...data[k], shared: true } : k === 'log' ? joinLogs(data[k], store.get(k)) : k === 'scale' ? joinScales(store.get(k), data[k]) : k === 'days' || k === 'rested' ? [...new Set([...store.get(k, []), ...data[k]])].sort() : data[k]);
    quiet = false;
  }
  async function push() { clearTimeout(timer); timer = null; if (api.email) await ask('PUT', '', mine()); }
  const lost = e => { if (e.status === 401) { store.drop('account'); api.email = ''; changed(); } };
  const api = {
    email: store.get('account', ''),
    touch(k) { if (quiet || !api.email || !SHARED.includes(k)) return; clearTimeout(timer); timer = setTimeout(() => push().catch(lost), 800); },
    async join(email, password) { const r = await ask('POST', '/join', { email, password, data: mine() }); api.email = r.email; store.set('account', r.email); },
    async login(email, password) { const r = await ask('POST', '/login', { email, password }); api.email = r.email; store.set('account', r.email); take(r.data); push().catch(() => {}); return r.data; },
    // The next person on this phone starts clean, so what is here goes to the account first and then leaves the phone.
    async leave() {
      try { await push().catch(e => { if (e.status !== 401) throw e; }); await ask('POST', '/logout', {}); } catch { return false; }
      for (const k of MINE) store.drop(k); api.email = ''; return true;
    }
  };
  if (api.email) ask('GET', '').then(async r => { take(r.data); changed(); await push(); }).catch(lost);
  return api;
}
