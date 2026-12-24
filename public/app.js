import { buildSteps, Session, streakOf, dayKey } from './workout.js';
import { MOVE_NAMES } from './lines.js';
import { mountFigure } from './figure.js';
import { Voice } from './voice.js';

const $ = id => document.getElementById(id);
const demo = new URLSearchParams(location.search).has('demo'); // ?demo: a one-minute workout for showing the app
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('josh.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('josh.' + k, JSON.stringify(v)); } catch {} }
};
let lang = store.get('lang', 'hi'), days = store.get('days', []), voice, session, timer, lastIdx, lastLeft, pushes = 0, wake, ringer, call = 0;
const homeFig = mountFigure($('homeFig')); homeFig.set('plank');
const fig = mountFigure($('workFig'));

function show(id) { for (const s of document.querySelectorAll('section')) s.hidden = s.id !== id; scrollTo(0, 0); }
const visible = id => !$(id).hidden;

function home() {
  stopAll(); show('home');
  const n = streakOf(days), today = days.includes(dayKey());
  $('streak').textContent = n;
  $('streakText').textContent = n === 1 ? 'day in a row' : n ? 'days in a row' : 'Start your streak today';
  $('todayTitle').textContent = today ? 'Done for today' : 'Today: 10-minute abs';
  $('todayText').textContent = today ? 'Josh is proud. Go again if you like.' : 'Five moves, two rounds, no equipment.';
  const d = new Date(); d.setHours(12); d.setDate(d.getDate() - (d.getDay() + 6) % 7);
  $('week').replaceChildren(...['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(name => {
    const box = document.createElement('div'), i = document.createElement('i'), k = dayKey(d);
    i.className = (days.includes(k) ? 'on ' : '') + (k === dayKey() ? 'today' : '');
    box.append(i, name); d.setDate(d.getDate() + 1); return box;
  }));
  for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', b.dataset.lang === lang);
}

function makeVoice() {
  if (voice) return voice;
  return voice = new Voice(lang, {
    caption: t => { for (const id of ['caption', 'callCaption', 'doneCaption']) $(id).textContent = t; },
    ears: (on, why) => { if (on) tellServer(); ears(on ? (visible('ring') ? 'Listening. Just talk to Josh.' : 'Listening. Say "pause", "next" or "I\'m tired".') : why || ''); },
    heard: (text, cmd) => {
      ears(`Heard: "${text}"`);
      if (!cmd) return;
      if (visible('ring') && !$('talking').hidden) return answerWith(cmd.action, cmd.hurt);
      if (visible('work')) act(cmd.action);
    }
  });
}
const ears = t => { $('ears').textContent = $('callEars').textContent = t; };
function stopAll() {
  clearInterval(timer); clearInterval(ringer); timer = null; session = null; call++;
  voice?.hush(); voice?.deafen(); voice = null; wake?.release().catch(() => {}); wake = null;
}

async function begin(kind) {
  const v = makeVoice(); clearInterval(ringer); clearInterval(timer);
  show('work'); ears(''); lastIdx = -1; lastLeft = null; pushes = 0;
  session = new Session(buildSteps(demo ? 'demo' : kind)); fig.set(session.steps[0].move); fig.freeze(false);
  timer = setInterval(tick, 100); tick();
  await v.open(); v.say(kind === 'short' || demo ? 'start_short' : 'start'); v.listen('workout');
  for (const id of new Set([...session.steps.map(s => s.move), 'paused', 'resumed', 'push1', 'push2', 'push3', 'done'])) v.load(id).catch(() => {});
  navigator.wakeLock?.request('screen').then(w => { if (session) wake = w; else w.release(); }).catch(() => {});
}

function tick() {
  const p = session.pos(), steps = session.steps, s = steps[p.idx], isRest = s.move === 'rest';
  if (p.done) return finish();
  if (p.countIn) { $('move').textContent = 'Get ready'; $('count').textContent = p.countIn; $('round').textContent = MOVE_NAMES[s.move]; $('moveNo').textContent = ''; return; }
  $('count').textContent = p.left;
  if (p.idx !== lastIdx) {
    lastIdx = p.idx; lastLeft = null;
    const next = steps[p.idx + 1], rounds = Math.max(...steps.map(x => x.round || 0));
    $('move').textContent = isRest && next ? `Rest, then ${MOVE_NAMES[next.move].toLowerCase()}` : MOVE_NAMES[s.move];
    $('round').textContent = s.round ? `Round ${s.round} of ${rounds}` : p.idx ? 'Stretch' : 'Warm-up';
    $('moveNo').textContent = s.n ? `Move ${s.n} of 5` : '';
    fig.set(isRest && next ? next.move : s.move);
    voice.beep(true); tellServer();
    voice.say(isRest && next?.round > s.round ? 'round2' : s.move);
  }
  if (p.left !== lastLeft && session.paused === null) {
    lastLeft = p.left;
    if (p.left <= 3) voice.beep(false);
    if (s.round && !isRest && s.secs >= 25 && p.left === Math.floor(s.secs / 2)) voice.say(['halfway', 'push1', 'push2', 'push3'][pushes++ % 4]);
  }
}

// So that "how many are left?" gets a true answer.
function tellServer() {
  if (!session) return;
  const p = session.pos(), later = session.steps.slice(p.idx + 1);
  voice.send({ t: 'move', move: session.steps[p.idx].move, movesLeft: later.filter(s => s.move !== 'rest').length, minutesLeft: Math.ceil((p.left + later.reduce((a, s) => a + s.secs, 0)) / 60) });
}

function act(action) {
  if (!session) return;
  const move = session.steps[session.pos().idx].move;
  if (action === 'pause' && session.pause()) { tick(); voice.say('paused'); paused(true); }
  if (action === 'resume' && session.resume()) { voice.say('resumed'); paused(false); }
  if (action === 'next' && session.next()) tick();
  if (action === 'easier') voice.say('easy_' + move);
  if (action === 'hurt') { session.pause(); tick(); voice.say('hurt'); paused(true); }
}
function paused(on) { $('pause').textContent = on ? 'Start again' : 'Pause'; fig.freeze(on); }

function finish() {
  clearInterval(timer); timer = null; session = null; paused(false); voice.deafen();
  if (!days.includes(dayKey())) { days.push(dayKey()); store.set('days', days); }
  const n = streakOf(days); $('doneStreak').textContent = n; $('doneText').textContent = n === 1 ? 'day. The streak starts here.' : 'days in a row';
  show('done'); voice.say('done');
}

function ring() {
  if (!visible('home')) return;
  show('ring'); $('ringing').hidden = false; $('talking').hidden = true; $('callState').textContent = 'is calling you'; ears(''); $('callCaption').textContent = 'Ten minutes. No equipment.';
  const v = makeVoice(); let rings = 0; v.open().catch(() => {});
  const buzz = () => { if (++rings > 10) return home(); v.beep(true); setTimeout(() => v.beep(false), 220); navigator.vibrate?.([300, 200, 300]); };
  buzz(); ringer = setInterval(buzz, 2500);
}
async function answer() {
  clearInterval(ringer); navigator.vibrate?.(0); $('ringing').hidden = true; $('talking').hidden = false; $('callState').textContent = 'is on the line';
  const v = makeVoice(); await v.open(); v.listen('call'); v.say('call');
}
async function answerWith(action, hurt) {
  const mine = ++call, v = voice; $('talking').hidden = true;
  if (action === 'accept') return begin('full');
  await v.say(action === 'short' ? 'offer_short' : hurt ? 'decline_hurt' : 'decline');
  if (mine === call) action === 'short' ? begin('short') : home();
}

$('goFull').onclick = () => begin('full'); $('goShort').onclick = () => begin('short');
$('callNow').onclick = ring; $('answer').onclick = answer; $('later').onclick = home;
$('yes').onclick = () => answerWith('accept'); $('short').onclick = () => answerWith('short'); $('no').onclick = () => answerWith('decline');
$('pause').onclick = () => act(session?.paused === null ? 'pause' : 'resume');
$('easier').onclick = () => act('easier'); $('next').onclick = () => act('next'); $('quit').onclick = home; $('home2').onclick = home;
for (const b of document.querySelectorAll('[data-lang]')) b.onclick = () => { lang = b.dataset.lang; store.set('lang', lang); home(); };
$('callTime').value = store.get('time', '19:00'); $('callTime').onchange = e => { if (e.target.value) store.set('time', e.target.value); };

// Josh rings at the chosen time while the app is open, once a day, unless today is already done.
setInterval(() => {
  const now = new Date(), hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  if (hm === store.get('time', '19:00') && store.get('rang') !== dayKey() && !days.includes(dayKey()) && visible('home')) { store.set('rang', dayKey()); ring(); }
}, 5000);
home();
