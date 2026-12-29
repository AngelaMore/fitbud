import './door.js';
import { PlanRun, count, isOpen, planMinutes } from './plan.js';
import { LIBRARY } from './library.js';
import { dayKey } from './workout.js';
import { mountFigure } from './figure.js';
import { drawJosh, setBars, setBig, setCaption, setEars } from './josh.js';
import { Voice } from './voice.js';
import { coach, setCoach, t } from './i18n.js';
import { aboutCoach } from './coaches.js';

const $ = id => document.getElementById(id);
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('josh.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('josh.' + k, JSON.stringify(v)); } catch {} }
};
// The key sits after the # so that it is never sent as part of an address.
if (location.hash.length > 1) store.set('plan', location.hash.slice(1));
const key = store.get('plan', '');
// A physio's plan stays in Hindi or English: nobody has checked machine translations of it.
const planLang = l => l === 'hi' ? 'hi' : 'en';
let lang = planLang(store.get('lang', 'hi')), plan, run, voice, timer, wake, shown = '', turn = 0, lastLeft = null;
// The coach is the one chosen at home. This page is in English, so its few sentences about Josh only need the name changed.
setCoach(store.get('coach')); document.title = aboutCoach(document.title, 'en', coach());
for (const walk = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT); walk.nextNode();) walk.currentNode.data = aboutCoach(walk.currentNode.data, 'en', coach());
const fig = mountFigure($('workFig'));

function show(id) { for (const s of document.querySelectorAll('section')) s.hidden = s.id !== id; scrollTo(0, 0); }
const visible = id => !$(id).hidden;
async function api(method, path, body, more = {}) {
  const r = await fetch('/api/plan' + path, { method, headers: { 'x-key': key, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body && JSON.stringify(body), ...more });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'Something went wrong. Try again.'), { status: r.status });
  return j;
}
const amount = it => it.kind === 'hold' ? `${it.amount} second hold` : count(it.amount, 'rep');

// ---- Sending progress to the physio, in order, trying again when the connection drops ----
let outbox = [], sending = false;
function linkText(t) { $('link').textContent = $('endLink').textContent = t; }
async function send() {
  if (sending) return; sending = true;
  while (outbox.length) {
    const [id, ev] = outbox[0];
    try { await api('POST', `/sessions/${id}/events`, ev, { signal: AbortSignal.timeout(8000) }); outbox.shift(); linkText('Your physio can see this live.'); }
    catch (e) {
      if (e.status >= 400 && e.status < 500) { outbox = outbox.filter(o => o[0] !== id); linkText("Your physio can't see this session. It may be open on another phone, or the plan was removed."); }
      else { linkText('No connection. Your physio will see this when you are back online.'); await new Promise(r => setTimeout(r, 2000)); }
    }
  }
  sending = false;
}

function home() {
  stop(); show('plan');
  for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', b.dataset.lang === lang);
  $('planCaption').hidden = true; $('planEars').textContent = ''; $('start').disabled = false;
  if (!plan) return;
  $('title').textContent = plan.plan.title;
  $('hello').textContent = `Hello ${plan.name}. About ${count(planMinutes(plan.plan.items), 'minute')}.`;
  $('note').textContent = plan.plan.note; $('note').hidden = !plan.plan.note;
  $('items').replaceChildren(...plan.plan.items.map(it => {
    const li = document.createElement('li'), b = document.createElement('b'), p = document.createElement('p'), how = document.createElement('p');
    b.textContent = it.name; p.textContent = `${count(it.sets, 'set')} of ${amount(it)}` + (it.rest && it.sets > 1 ? `, rest ${it.rest} seconds` : '');
    how.textContent = it.ex ? LIBRARY[it.ex].how[lang] : it.how; how.className = 'small'; li.append(b, p, how);
    if (it.note) { const n = document.createElement('p'); n.className = 'small'; n.textContent = `From your physio: ${it.note}`; li.append(n); }
    return li;
  }));
  $('sheet').hidden = false;
}

async function open() {
  if (!key) { $('hello').textContent = 'Open the private link your physio sent you.'; return; }
  $('loading').hidden = false;
  try { plan = await api('GET', ''); home(); }
  catch (e) { $('hello').textContent = e.status ? e.message : t("Josh can't reach FitBud. Check your internet, then reload this page."); }
  $('loading').hidden = true;
}

function makeVoice() {
  return voice ??= new Voice(lang, { coach: coach(),
    caption: t => { $('planCaption').hidden = false; setCaption(['caption', 'planCaption', 'endCaption', 'helpCaption'].map($), t); },
    ears: (on, why) => ears(on ? (run ? 'Listening. Say "done", "pause", "what\'s next" or "it hurts".' : 'Listening. Say "start", or "not today".') : why || ''),
    crisis: help,
    heard: (text, cmd) => {
      ears(`Heard: "${text}"`); if (!cmd) return;
      if (run) return act(cmd.action, cmd.skip);
      if (!visible('plan')) return;
      if (cmd.action === 'accept') begin();
      else if (cmd.hurt) hurtBefore();
      else later(); // no shorter version here: only the physio changes this plan
    }
  }, () => run ? { key, session: run.s.id } : {});
}
const ears = t => setEars([$('ears'), $('planEars')], t);
function stop() {
  turn++; clearInterval(timer); timer = null; run = null;
  voice?.hush(); voice?.deafen(); voice = null; wake?.release().catch(() => {}); wake = null;
}
async function later() { const mine = turn; voice.deafen(); await voice.say('plan_later'); if (mine === turn) home(); }
async function talk() { const v = makeVoice(); await v.open(); v.listen('call'); v.say('plan_call'); }

const starting = async () => {
  const session = await api('POST', '/sessions', {});
  linkText('Your physio can see this live.');
  return new PlanRun(session, (ev, s) => { outbox.push([s.id, ev]); send(); });
};
async function begin() {
  if (run || $('start').disabled) return;
  $('start').disabled = true; const v = makeVoice(), mine = turn;
  try { await v.open(); const r = await starting(); if (mine !== turn) return r.quit(); run = r; }
  catch (e) { $('start').disabled = false; ears(e.status ? e.message : "Josh can't reach FitBud. Check your internet, then start again."); return; }
  shown = ''; lastLeft = null; paused(false); show('work'); ears('');
  v.say('plan_start'); v.listen('workout');
  for (const id of ['plan_rest', 'plan_hurt', 'plan_done', 'paused', 'resumed']) v.load(id).catch(() => {});
  timer = setInterval(tick, 100); tick();
  navigator.wakeLock?.request('screen').then(w => { if (run) wake = w; else w.release(); }).catch(() => {});
}
// Pain before the first exercise still reaches the physio.
async function hurtBefore() {
  if (run) return;
  try { run = await starting(); act('hurt'); } catch { linkText('Your physio has not been told. Please contact them yourself.'); finish('pain'); }
}

// Someone is in more trouble than a plan can help with. The session ends, and a person takes over.
// The physio sees that it ended early, or the pain if they may be injured, but not what was said.
function help(hurt) {
  if (hurt) run?.pain(); else run?.quit();
  const v = voice; voice = null; stop(); v?.hush(); v?.deafen(); show('help'); voice = v; voice?.say('help');
}

const sayOwn = (part, text, item) => voice.say(`/api/plan/say?session=${run.s.id}&item=${item}&part=${part}&coach=${coach()}`, { text, headers: { 'x-key': key } });
async function sayItem(i) {
  const it = run.s.items[i], mine = shown, v = voice;
  await (it.ex ? v.say(it.ex) : sayOwn('how', `${it.name}. ${it.how}`, i));
  if (it.note && run && shown === mine && v === voice && run.s.status === 'active') await sayOwn('note', it.note, i);
}

function tick() {
  if (!run) return;
  run.tick(); const s = run.s;
  if (!isOpen(s)) return finish(s.status);
  const it = s.items[s.item], rest = s.phase === 'rest', wait = run.countIn(), now = `${s.item}/${s.set}/${s.phase}`;
  if (now !== shown && !(wait && !shown)) {
    const newMove = shown.split('/')[0] !== String(s.item) || shown.endsWith('rest') && s.set === 1; shown = now; lastLeft = null;
    voice.beep(true);
    if (rest) voice.say('plan_rest'); else if (newMove) sayItem(s.item);
  }
  $('where').textContent = `Exercise ${s.item + 1} of ${s.items.length}`;
  $('setNo').textContent = `, set ${s.set} of ${it.sets}`;
  const held = s.status === 'paused'; $('work').dataset.look = held ? 'paused' : rest ? 'rest' : '';
  setBars($('bars'), s.items.map((x, i) => i < s.item ? 1 : i > s.item ? 0 : Math.min(1, s.results[i].sets.length / x.sets)));
  $('move').textContent = (held ? 'Paused: ' : '') + (rest ? `Rest, then ${it.name}` : it.name);
  $('target').textContent = wait ? 'Get ready' : rest ? 'Breathe' : it.kind === 'hold' ? 'Hold' : `of ${it.amount} reps`;
  const left = run.left();
  setBig($('count'), wait || (left ?? s.reps));
  if (left !== null && left <= 3 && left > 0 && left !== lastLeft && !wait && s.status === 'active') voice.beep(false);
  lastLeft = left;
  $('itemNote').textContent = it.note ? `From your physio: ${it.note}` : ''; $('itemNote').hidden = !it.note;
  const drawn = it.ex && LIBRARY[it.ex].fig; $('workFig').style.display = drawn ? '' : 'none'; if (drawn) fig.set(it.ex);
  $('rep').hidden = rest || it.kind !== 'reps'; $('done').hidden = rest;
  $('rep').disabled = $('done').disabled = s.status === 'paused' || wait > 0;
  $('done').textContent = it.kind === 'hold' ? 'Stop the hold' : s.reps ? `Stop at ${s.reps}` : `Did all ${it.amount}`;
  $('skip').textContent = rest ? 'End rest' : 'Skip exercise'; $('skip').disabled = s.status === 'paused';
}

function act(action, skip) {
  if (!run) return;
  if (action === 'pause' && run.pause()) { voice.say('paused'); paused(true); }
  if (action === 'resume' && run.resume()) { voice.say('resumed'); paused(false); }
  if (action === 'done') run.done();
  // "Next" often means "I finished", so only a clear "skip" leaves an exercise out.
  if (action === 'next') { if (skip || run.s.phase === 'rest') run.skip(); else voice.say('plan_next'); }
  if (action === 'whatnext') {
    const n = run.upNext(), i = run.s.items.indexOf(n);
    if (!n) voice.say('last_move'); else if (n.ex) voice.say('upnext_' + n.ex); else sayOwn('name', n.name, i);
  }
  if (action === 'easier') voice.say('plan_easier');
  if (action === 'hurt') run.pain();
  tick();
}
function paused(on) { $('pause').textContent = on ? 'Start again' : 'Pause'; fig.freeze(on); }

function finish(status) {
  const skipped = run?.s.results.filter(r => r.skipped).length || 0, v = makeVoice();
  clearInterval(timer); timer = null; run = null; v.deafen(); wake?.release().catch(() => {}); wake = null;
  if (status === 'quit') return home();
  if (status === 'done') { const days = store.get('days', []); if (!days.includes(dayKey())) store.set('days', [...days, dayKey()]); }
  drawJosh($('endJosh'), status === 'pain' ? 'gentle' : 'cheer');
  $('endTitle').textContent = status === 'pain' ? 'Stop here' : 'You did it';
  $('endText').textContent = status === 'pain' ? 'Please contact your physio before you exercise again. If it is severe, get medical help now.' : skipped ? `Plan finished, ${skipped} skipped.` : 'You finished the whole plan.';
  show('end'); v.say(status === 'pain' ? 'plan_hurt' : 'plan_done');
}

$('start').onclick = begin; $('talk').onclick = talk; $('back').onclick = $('helpHome').onclick = home;
$('rep').onclick = () => { if (run?.rep()) tick(); };
$('done').onclick = () => act('done'); $('skip').onclick = () => act('next', true); $('hurt').onclick = () => act('hurt');
$('pause').onclick = () => act(run?.s.status === 'paused' ? 'resume' : 'pause');
$('quit').onclick = () => { run?.quit(); tick(); };
$('forget').onclick = () => { if (confirm("Remove this plan from this phone? You will need your physio's link to open it again.")) { localStorage.removeItem('josh.plan'); location.replace('/'); } };
for (const b of document.querySelectorAll('[data-lang]')) b.onclick = () => { lang = b.dataset.lang; store.set('lang', lang); home(); };
// Closing the page ends the session, so the physio is not left watching a frozen screen.
addEventListener('pagehide', () => { if (run?.quit()) { const [id, ev] = outbox.at(-1); api('POST', `/sessions/${id}/events`, ev, { keepalive: true }).catch(() => {}); stop(); show('plan'); } });
addEventListener('hashchange', () => location.reload());
open();
