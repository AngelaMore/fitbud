// Keeps strangers out of the online demo, if you want that. Without DEMO_CODE anyone can use it, up to the daily limit in budget.js.
// Set DEMO_CODE to turn it on. The link /api/enter?code=THE-CODE opens the app straight away, and the phone is remembered for 30 days.
import { createHash, timingSafeEqual } from 'node:crypto';

const CODE = process.env.DEMO_CODE || '';
if (CODE && !/^[\w-]{8,}$/.test(CODE)) throw new Error('DEMO_CODE needs at least 8 letters, numbers or dashes.');

const hash = s => createHash('sha256').update('fitbud:' + s).digest();
const PASS = hash(CODE).toString('hex');
const same = (a, b) => timingSafeEqual(hash(a), hash(b));
const OPEN = ['/api/status', '/icon.svg', '/app.webmanifest'], PAGES = ['/', '/plan.html', '/physio.html'];

export const allowed = req => !CODE || (req.headers.cookie || '').split(/;\s*/).some(c => c.startsWith('fitbud=') && same(c.slice(7), PASS));

const PAGE = wrong => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>FitBud</title><link rel="icon" href="/icon.svg">
<style>body{font:18px/1.5 system-ui,sans-serif;max-width:22rem;margin:15vh auto;padding:0 1rem}input,button{font:inherit;width:100%;box-sizing:border-box;padding:.7rem;margin-top:.5rem}</style>
<h1>FitBud</h1><form><label for="code">Enter the demo code</label><input id="code" name="code" autocomplete="off" autocapitalize="none" required autofocus>${wrong ? '<p role="alert">That code did not work. Check it and try again.</p>' : ''}<button>Open FitBud</button></form>
<script>document.querySelector('form').onsubmit=e=>{e.preventDefault();const u=new URL(location);u.searchParams.set('code',document.getElementById('code').value.trim());location.href=u}</script></html>`;

// Returns true when it has answered the request itself.
export async function gate(req, res) {
  const url = new URL(req.url, 'http://x');
  if (!CODE) { // links with an old code still open the app
    if (url.pathname !== '/api/enter') return false;
    const page = PAGES.find(p => p === url.searchParams.get('to')) ?? '/'; url.searchParams.delete('code'); url.searchParams.delete('to');
    res.writeHead(302, { location: page + url.search, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' }); res.end(); return true;
  }
  const tried = url.searchParams.get('code');
  // Vercel serves the pages itself, so public/door.js sends people here, with the page they wanted.
  const enter = url.pathname === '/api/enter', to = enter ? PAGES.find(p => p === url.searchParams.get('to')) ?? '/' : url.pathname.replace(/^\/+/, '/');
  if (tried !== null && req.method === 'GET' && (enter || !url.pathname.startsWith('/api/'))) {
    if (same(tried, CODE)) {
      url.searchParams.delete('code'); if (enter) url.searchParams.delete('to');
      const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
      // A private plan link keeps its key: browsers carry the part after # through a redirect.
      res.writeHead(302, { location: to + url.search, 'set-cookie': `fitbud=${PASS}; Path=/; Max-Age=2592000; HttpOnly; SameSite=Lax${secure}`, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' });
      res.end(); return true;
    }
    await new Promise(r => setTimeout(r, 500)); // slows down guessing
  } else if (!enter && (allowed(req) || OPEN.includes(url.pathname))) return false;
  if (!enter && url.pathname.startsWith('/api/')) { res.writeHead(401, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end('{"error":"Open FitBud again and enter the demo code."}'); return true; }
  res.writeHead(401, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff' });
  res.end(PAGE(tried !== null)); return true;
}
