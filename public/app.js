import './door.js';
import { Session, streakOf, dayKey } from './workout.js';
import { DAYS, WEEKDAYS, cleanWeek, dayFor, minutes, pastDates, routine } from './routines.js';
import { MOVE_NAMES } from './lines.js';
import { LANGS, cleanLang } from './langs.js';
import { mountFigure } from './figure.js';
import { drawJosh, setBars, setBig, setCaption, setEars } from './josh.js';
import { cards, pill, ring as fillRing, toast, untoast } from './ui.js';
import { Voice } from './voice.js';
import { worthAnswering } from './smalltalk.js';
import { StepCounter, WALK_SECS, Walk, clockText } from './walk.js';

const $ = id => document.getElementById(id);
const demo = new URLSearchParams(location.search).has('demo'); // ?demo: a one-minute workout for showing the app
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('josh.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('josh.' + k, JSON.stringify(v)); } catch {} }
};
let lang = cleanLang(store.get('lang')), days = store.get('days', []), voice, session, timer, lastIdx, lastLeft, pushes = 0, wake, ringer, call = 0;
const fig = mountFigure($('workFig')), walkFig = mountFigure($('walkFig')); walkFig.set('march');

// The week, and past dates that were rest days when they went by.
let week = cleanWeek(store.get('week')), rested = store.get('rested', []);
const streak = () => streakOf(days, new Date(), d => rested.includes(dayKey(d)) || dayFor(week, d) === 'rest');
// On a rest day the big button offers a stretch instead.
const todayId = () => { const id = dayFor(week); return id === 'rest' ? 'stretch' : id; };

let shown = '';
function show(id) { for (const s of document.querySelectorAll('section')) s.hidden = s.id !== id; if (id !== shown) { scrollTo(0, 0); untoast(); } shown = id; }
const visible = id => !$(id).hidden;

function home() {
  stopAll(); show('home');
  const n = streak(), today = days.includes(dayKey()), id = todayId(), steps = routine(id, demo ? 'demo' : 'full'), resting = dayFor(week) === 'rest';
  setBig($('streak'), n);
  $('streakText').textContent = n === 1 ? 'day in a row' : n ? 'days in a row' : 'Start your streak today';
  $('todayTitle').textContent = today ? 'Done for today' : 'Today: ' + DAYS[dayFor(week)].name.toLowerCase();
  $('todayText').textContent = today ? 'Josh is proud. Go again if you like.' : resting ? 'Your streak is safe. Stretch if you feel like it.' : DAYS[id].moves.map(m => MOVE_NAMES[m]).join(', ') + '. No equipment.';
  $('goFull').textContent = `Start ${resting ? 'a stretch' : DAYS[id].name.toLowerCase()}, ${minutes(steps)} min`;
  $('planLink').hidden = !store.get('plan');
  const d = new Date(); d.setHours(12); d.setDate(d.getDate() - (d.getDay() + 6) % 7);
  let doneThisWeek = 0;
  $('week').replaceChildren(...WEEKDAYS.map(w => w.slice(0, 3)).map(name => {
    const box = document.createElement('div'), i = document.createElement('i'), k = dayKey(d);
    i.className = (days.includes(k) ? 'on ' : dayFor(week, d) === 'rest' ? 'off ' : '') + (k === dayKey() ? 'today' : '');
    if (k === dayKey()) box.className = 'now'; if (days.includes(k)) doneThisWeek++;
    box.append(i, name); d.setDate(d.getDate() + 1); return box;
  }));
  fillRing($('weekRing'), doneThisWeek, week.filter(d => d !== 'rest').length);
  $('lang').value = lang;
}

$('lang').append(...Object.entries(LANGS).map(([id, [, name]]) => { const o = new Option(name, id); o.lang = id === 'od' ? 'or' : id; return o; }));
let editing = (new Date().getDay() + 6) % 7;
const setPlan = cards($('dayPlans'), 'plan', Object.entries(DAYS).map(([id, d]) => [id, d.name, id === 'rest' ? 'Keeps your streak' : minutes(routine(id)) + ' min']), id => {
  if (week[editing] === 'rest') { rested = [...new Set([...rested, ...pastDates(editing)])]; store.set('rested', rested); }
  week[editing] = id; store.set('week', week); home(); toast(`${WEEKDAYS[editing]} is now ${DAYS[id].name.toLowerCase()}.`);
});
const setDay = pill($('dayPills'), 'day', WEEKDAYS.map((name, i) => [i, name.slice(0, 3)]), i => { editing = Number(i); setPlan(week[editing]); });
setDay(editing); setPlan(week[editing]);

function makeVoice() {
  if (voice) return voice;
  return voice = new Voice(lang, {
    caption: t => setCaption(['caption', 'callCaption', 'doneCaption', 'ventCaption', 'walkCaption', 'helpCaption'].map($), t),
    ears: (on, why) => { if (on) tellServer(); if (!on) deaf(); on ? listening() : ears(why || ''); },
    hearing: () => { lastTalk = performance.now(); },
    offer: () => { if (visible('vent')) voice.say('vent_offer'); },
    failed: async offer => { heardOut(); if (!visible('vent') && !visible('walk')) return; await voice?.say('vent_heard'); if (offer && visible('vent')) voice.say('vent_offer'); },
    talkedOut: () => { if (visible('walk')) quiet(true); else if (visible('vent')) voice.say('vent_offer'); },
    replied: () => { heardOut(); lastTalk = lastAsked = performance.now(); },
    crisis: help,
    heard: (text, cmd) => {
      if (visible('vent') || visible('walk')) {
        lastTalk = performance.now(); ears('Josh heard you.'); // their words stay off the screen, where others could read them
        if (cmd) visible('vent') ? ventAnswer(cmd.action) : walkAct(cmd.action);
        return;
      }
      if (!cmd && visible('work')) return chat(text);
      ears(`Heard: "${text}"`);
      if (!cmd) return;
      if (visible('ring') && !$('talking').hidden) return answerWith(cmd.action, cmd.hurt);
      if (visible('work')) act(cmd.action);
    }
  });
}
const listening = () => ears(visible('work') ? 'Listening. Chat with Josh any time.' : 'Listening. Just talk to Josh.');
// "Josh heard you" shows while he thinks. Once he has answered, it is their turn again.
function heardOut() { if (voice?.ws && /^Josh heard/.test($('ears').textContent)) listening(); }
const ears = t => setEars(['ears', 'callEars', 'ventEars', 'walkEars'].map($), t);
function stopAll() {
  clearInterval(timer); clearInterval(ringer); timer = null; session = null; call++; stopWalk();
  voice?.hush(); voice?.deafen(); voice = null; wake?.release().catch(() => {}); wake = null;
}

async function begin(kind) {
  const v = makeVoice(); v.turns = false; clearInterval(ringer); clearInterval(timer);
  show('work'); ears(''); lastIdx = -1; lastLeft = null; pushes = rests = 0; lastTalk = lastAsked = -Infinity;
  session = new Session(routine(todayId(), demo ? 'demo' : kind)); fig.set(session.steps[0].move); paused(false);
  timer = setInterval(tick, 100); tick();
  await v.open(); v.say(demo ? 'start_routine' : kind === 'short' ? 'start_short' : todayId() === 'quick' ? 'start' : 'start_routine'); v.listen('workout');
  for (const id of new Set([...session.steps.map(s => s.move), 'paused', 'resumed', 'push1', 'push2', 'push3', 'rest_talk1', 'rest_talk2', 'rest_talk3', 'done'])) v.load(id).catch(() => {});
  navigator.wakeLock?.request('screen').then(w => { if (session) wake = w; else w.release(); }).catch(() => {});
}

function tick() {
  const p = session.pos(), steps = session.steps, s = steps[p.idx], isRest = s.move === 'rest';
  if (p.done) return finish();
  const held = session.paused !== null; $('work').dataset.look = held ? 'paused' : isRest ? 'rest' : '';
  setBars($('bars'), progress(steps, p)); setBig($('count'), p.countIn || p.left);
  if (p.countIn) { $('move').textContent = held ? 'Paused' : 'Get ready'; $('round').textContent = MOVE_NAMES[s.move]; $('moveNo').textContent = ''; return; }
  const after = steps[p.idx + 1], name = isRest && after ? `Rest, then ${MOVE_NAMES[after.move].toLowerCase()}` : MOVE_NAMES[s.move];
  $('move').textContent = held ? `Paused: ${name.toLowerCase()}` : name;
  if (p.idx !== lastIdx) {
    lastIdx = p.idx; lastLeft = null;
    const next = steps[p.idx + 1], rounds = Math.max(...steps.map(x => x.round || 0)), moves = Math.max(...steps.map(x => x.n || 0));
    $('round').textContent = s.round ? `Round ${s.round} of ${rounds}` : p.idx ? 'Stretch' : 'Warm-up';
    $('moveNo').textContent = s.n ? `, move ${s.n} of ${moves}` : '';
    fig.set(isRest && next ? next.move : s.move);
    voice.beep(true); tellServer();
    // On every other rest Josh asks something, if he can hear the answer and they are not already talking.
    const ask = isRest && voice.ws && performance.now() - lastTalk > 8000 && rests++ % 2 === 0 ? 'rest_talk' + ((rests >> 1) % 3 + 1) : s.move;
    cue(isRest && next?.round > s.round ? (next.round < rounds ? 'round_next' : todayId() === 'quick' ? 'round2' : 'round_last') : ask);
  }
  if (p.left !== lastLeft && session.paused === null) {
    lastLeft = p.left;
    if (p.left <= 3) voice.beep(false);
    if (s.round && !isRest && s.secs >= 25 && p.left === Math.floor(s.secs / 2) && !voice.talking() && performance.now() - lastTalk > 6000) voice.say(['halfway', 'push1', 'push2', 'push3'][pushes++ % 4]);
  }
}

// Josh waits for the end of his own answer before the next cue, unless the move has changed again by then.
async function cue(line) {
  const v = voice, at = lastIdx;
  for (let i = 0; i < 60 && v.replying > performance.now(); i++) await new Promise(r => setTimeout(r, 100));
  if (!session || v !== voice || at !== lastIdx) return;
  if (line.startsWith('rest_talk')) lastAsked = performance.now() + 3000;
  v.say(line);
}
// Anything in a workout that isn't a command but sounds like talk goes to Josh. Their words stay off the screen.
let lastAsked = -Infinity, rests = 0;
function chat(text) {
  if (!session || voice.isLeak(text) || !worthAnswering(text, performance.now() - lastAsked < 15000)) return;
  lastTalk = performance.now(); ears('Josh heard you.'); voice.chat(text);
}
// The bars show this round, the warm-up or the stretch, one segment for each move.
function progress(steps, p) {
  const first = steps.findIndex(s => s.round), part = i => steps[i].round ?? (i < first ? 'warm-up' : 'stretch');
  return steps.map((s, i) => i).filter(i => steps[i].move !== 'rest' && part(i) === part(p.idx)).map(i => i < p.idx ? 1 : i > p.idx || p.countIn ? 0 : 1 - p.left / steps[i].secs);
}

// So that "how many are left?" gets a true answer.
function tellServer() {
  if (walk) return voice.send({ t: 'walk', minutesLeft: Math.ceil(walk.pos().left / 60) });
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
  if (action === 'whatnext') { const n = session.steps.slice(session.pos().idx + 1).find(s => s.move !== 'rest'); voice.say(n ? 'upnext_' + n.move : 'last_move'); }
  if (action === 'easier') voice.say('easy_' + move);
  if (action === 'hurt') { session.pause(); tick(); voice.say('hurt'); paused(true); }
}
function paused(on) { $('pause').textContent = on ? 'Start again' : 'Pause'; $('next').disabled = on; fig.freeze(on); }

function finish() {
  clearInterval(timer); timer = null; session = null; paused(false); voice.deafen();
  celebrate('done');
}
// Workouts and walks end here alike. A day counts once, however much is done in it.
function celebrate(line) {
  if (!days.includes(dayKey())) { days.push(dayKey()); store.set('days', days); }
  const n = streak(); setBig($('doneStreak'), n); $('doneText').textContent = n === 1 ? 'day. The streak starts here.' : 'days in a row';
  show('done'); voice.say(line);
}

// A bad day: Josh listens, then suggests a walk.
let deafSaid = false, lastTalk = -Infinity;
async function vent() {
  askMotion(); // some phones only allow this straight after a tap, so it can't wait until someone says yes
  clearInterval(ringer); show('vent'); ears(''); deafSaid = false;
  const mine = ++call, v = makeVoice(); v.turns = true; await v.open(); if (mine !== call) return;
  v.say('vent_open'); v.listen('vent');
}
function deaf() { if (visible('vent') && !deafSaid) { deafSaid = true; voice.say('vent_deaf'); } }
function ventAnswer(action) {
  if (action === 'walk') startWalk();
  if (action === 'short') begin('short');
  if (action === 'decline') voice.say('vent_stay');
}
// Someone is in more trouble than a coach can help with. Josh stops, and a person takes over.
function help() { const v = voice; stopAll(); show('help'); voice = v; voice?.say('help'); }

// One walk for bad days and for any other day. The clock runs while the phone feels steps.
let walk = null, motion = null, asked = null, due = [], wasWalking = false;
function askMotion() {
  asked = typeof DeviceMotionEvent === 'undefined' ? Promise.resolve(false)
    : DeviceMotionEvent.requestPermission ? DeviceMotionEvent.requestPermission().then(a => a === 'granted', () => false) : Promise.resolve(true);
}
async function startWalk() {
  if (!asked) askMotion();
  const allowed = asked, v = makeVoice(), mine = ++call; asked = null; clearInterval(ringer); clearInterval(timer);
  show('walk'); ears(''); v.turns = true; lastTalk = -Infinity; wasWalking = false;
  const w = walk = new Walk(demo ? 60 : WALK_SECS), steps = new StepCounter(); let felt = false;
  due = [[0.15, 'walk_look'], [0.33, 'walk_ask'], [0.5, 'walk_half'], [0.87, 'walk_nearly']];
  $('walkQuiet').setAttribute('aria-pressed', 'false'); walkPaused(false);
  motion = e => { const a = e.accelerationIncludingGravity; if (a?.x == null) return; if (!felt) { felt = true; if (!w.tracking && !w.byHand) w.track(); } const n = steps.add(Math.hypot(a.x, a.y, a.z), e.timeStamp); if (n) w.step(n); };
  timer = setInterval(walkTick, 200); walkTick(); stayAwake();
  await v.open(); if (mine !== call) return;
  v.say('walk_start'); v.listen('walk');
  const ok = await allowed; if (mine !== call) return;
  if (ok) { addEventListener('devicemotion', motion); await new Promise(r => setTimeout(r, 3000)); }
  if (mine === call && !felt) w.untrack();
}
function stopWalk() { removeEventListener('devicemotion', motion); motion = null; walk = null; }
function walkTick() {
  const p = walk.pos(); if (p.done) { stopWalk(); clearInterval(timer); timer = null; wake?.release().catch(() => {}); wake = null; voice.deafen(); return celebrate('walk_done'); }
  $('walkLeft').textContent = clockText(p.left); setBars($('walkBar'), [p.part]);
  $('walk').dataset.look = { walking: '', paused: 'paused' }[p.state] ?? 'rest';
  $('walkSteps').textContent = walk.tracking ? `About ${walk.steps} steps` : 'Not counting steps';
  $('walkState').textContent = { waiting: 'Start walking to begin', walking: 'Walking', stopped: 'Waiting for your steps', paused: 'Paused' }[p.state];
  $('amWalking').hidden = p.state !== 'waiting' && p.state !== 'stopped'; walkFig.freeze(p.state !== 'walking');
  if (p.state === 'stopped' && wasWalking) voice.say('walk_stopped');
  if (p.state !== 'paused') wasWalking = p.state === 'walking';
  voice.minutes !== (voice.minutes = Math.ceil(p.left / 60)) && tellServer();
  // Josh fills the silences, but never talks over someone. Halfway is always said, because it is when to turn back.
  if (p.state === 'walking' && due.length && p.part >= due[0][0] && !voice.talking() && performance.now() - lastTalk > 8000) {
    const [, line] = due.shift();
    if (line === 'walk_half' || (!isQuiet() && performance.now() - lastTalk > 45000)) voice.say(line);
  }
}
const isQuiet = () => $('walkQuiet').getAttribute('aria-pressed') === 'true';
function quiet(on) {
  $('walkQuiet').setAttribute('aria-pressed', on);
  if (on) { voice.deafen(); ears('Quiet. The microphone is off.'); voice.say('walk_quiet'); } else { ears(''); voice.listen('walk'); }
}
function walkPaused(on) { $('walkPause').textContent = on ? 'Start again' : 'Pause'; }
function walkAct(action) {
  if (!walk) return;
  if (action === 'pause' && walk.pause()) { voice.say('paused'); walkPaused(true); }
  if (action === 'resume' && walk.resume()) { voice.say('resumed'); walkPaused(false); }
  if (action === 'quiet') quiet(true);
  if (action === 'hurt') { walk.pause(); walkPaused(true); voice.say('walk_hurt'); }
}
// Browsers drop the wake lock whenever the page is hidden, so ask again on the way back.
function stayAwake() { navigator.wakeLock?.request('screen').then(w => { if (walk) wake = w; else w.release(); }).catch(() => {}); }
document.addEventListener('visibilitychange', () => { if (walk && !document.hidden) stayAwake(); });

// The call has three pictures: ringing, talking, and the three-minute offer.
function callLook(look) {
  $('ring').dataset.look = look; drawJosh($('callJosh'), { calling: 'wave', line: 'talk', short: 'gentle' }[look]);
  $('ringing').hidden = look !== 'calling'; $('talking').hidden = look !== 'line'; $('offer').hidden = look !== 'short';
}
function ring() {
  if (!visible('home')) return;
  show('ring'); callLook('calling'); $('callState').textContent = 'is calling you'; ears(''); setCaption([$('callCaption')], `${DAYS[todayId()].name}, ${minutes(routine(todayId()))} minutes. No equipment.`);
  const v = makeVoice(); let rings = 0; v.open().catch(() => {});
  const buzz = () => { if (++rings > 10) return home(); v.beep(true); setTimeout(() => v.beep(false), 220); navigator.vibrate?.([300, 200, 300]); };
  buzz(); ringer = setInterval(buzz, 2500);
}
async function answer() {
  clearInterval(ringer); navigator.vibrate?.(0); callLook('line'); $('callState').textContent = 'is on the line';
  const v = makeVoice(); await v.open(); v.listen('call'); v.say(todayId() === 'quick' ? 'call' : 'call_routine');
}
async function answerWith(action, hurt) {
  const mine = ++call, v = voice; $('talking').hidden = true;
  if (action === 'accept') return begin('full');
  if (action === 'vent') return vent();
  if (action === 'walk') return startWalk();
  if (action === 'short') callLook('short');
  await v.say(action === 'short' ? 'offer_short' : hurt ? 'decline_hurt' : 'decline');
  if (mine === call) action === 'short' ? begin('short') : home();
}

$('goFull').onclick = () => begin('full'); $('goShort').onclick = () => begin('short');
$('badDay').onclick = vent; $('goWalk').onclick = () => { askMotion(); startWalk(); };
$('ventWalk').onclick = () => { askMotion(); startWalk(); }; $('ventShort').onclick = () => begin('short'); $('ventBye').onclick = $('helpHome').onclick = $('walkQuit').onclick = home;
$('walkPause').onclick = () => walkAct(walk?.paused ? 'resume' : 'pause'); $('walkQuiet').onclick = () => quiet(!isQuiet()); $('amWalking').onclick = () => { if (walk) { walk.byHand = true; walk.untrack(); } };
$('callNow').onclick = ring; $('talk').onclick = () => { show('ring'); ears(''); setCaption([$('callCaption')], ''); answer(); }; $('answer').onclick = answer; $('later').onclick = home;
$('yes').onclick = () => answerWith('accept'); $('short').onclick = () => answerWith('short'); $('no').onclick = () => answerWith('decline');
$('startShort').onclick = () => { call++; begin('short'); }; $('notToday').onclick = home;
$('pause').onclick = () => act(session?.paused === null ? 'pause' : 'resume');
$('easier').onclick = () => act('easier'); $('next').onclick = () => act('next'); $('quit').onclick = home; $('home2').onclick = home;
$('lang').onchange = () => { lang = $('lang').value; store.set('lang', lang); home(); };
$('callTime').value = store.get('time', '19:00'); $('callTime').onchange = e => { if (e.target.value) { store.set('time', e.target.value); toast(`Josh will call at ${e.target.value} if FitBud is open.`); } };

// Josh rings at the chosen time while the app is open, once a day, unless today is already done.
setInterval(() => {
  const now = new Date(), hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  if (hm === store.get('time', '19:00') && store.get('rang') !== dayKey() && !days.includes(dayKey()) && dayFor(week) !== 'rest' && visible('home')) { store.set('rang', dayKey()); ring(); }
}, 5000);
home();
