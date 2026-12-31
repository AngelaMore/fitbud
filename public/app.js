import './door.js';
import { Session, streakOf, dayKey } from './workout.js';
import { DAYS, FIRST, WEEKDAYS, cleanWeek, dayFor, goalWeek, minutes, pastDates, routine, tooMuch } from './routines.js';
import { mountCalendar, workingLine } from './calendar.js';
import { joinLogs, shift } from './log.js';
import { CHAT, cleanName } from './chat-lines.js';
import { easyName, moveName } from './easier.js';
import { coach, coachName, firstLang, onLang, ready, screen, setCoach, setScreen, t } from './i18n.js';
import { COACHES } from './coaches.js';
import { parseCommand } from './commands.js';
import { mountAvatar } from './avatar.js';
import { LANGS, code, translated } from './langs.js';
import { hasFigure, mountFigure } from './figure.js';
import { drawJosh, portrait, setBars, setBig, setCaption, setEars } from './josh.js';
import { cards, pill, toast, untoast } from './ui.js';
import { Voice } from './voice.js';
import { worthAnswering } from './smalltalk.js';
import { mountAccount } from './account.js';
import { mountStart, picture } from './start.js';
import { GOALS } from './goals.js';
import { Coach, GAP } from './coach.js';
import { Reps, counts, holds, inView, steps as inSteps, target } from './reps.js';
import { Watcher } from './watch.js';
import { StepCounter, WALK_SECS, Walk, clockText } from './walk.js';

const $ = id => document.getElementById(id);
const demo = new URLSearchParams(location.search).has('demo'); // ?demo: a one-minute workout for showing the app
const backup = new URLSearchParams(location.search).get('voice') === 'browser' ? 'only' : 'spare'; // ?voice=browser: never use Sarvam in workouts, to try the backup
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('josh.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('josh.' + k, JSON.stringify(v)); } catch {} account?.touch(k); },
  drop(k) { try { localStorage.removeItem('josh.' + k); } catch {} }
};
let account = null;
let lang = firstLang(store.get('lang')), days = store.get('days', []), voice, session, timer, lastIdx, lastLeft, wake, ringer, call = 0;
const fig = mountFigure($('workFig'), { muscles: true }), walkFig = mountFigure($('walkFig')); walkFig.set('march');
const avatar = mountAvatar($('face'), $('caption'), $('sub'), () => voice?.level() ?? 0);
const me = () => ({ name: store.get('name', '') });
// Two sentences, for with and without a name, because a name sits in a different place in each language.
const named = (plain, withName) => me().name ? t(withName, me()) : t(plain);

// The week, and past dates that were rest days when they went by.
let week = cleanWeek(store.get('week')), rested = store.get('rested', []);
const streak = () => streakOf(days, new Date(), d => rested.includes(dayKey(d)) || dayFor(week, d) === 'rest');
// On a rest day the big button offers a stretch instead.
const todayId = () => { const id = dayFor(week); return id === 'rest' ? 'stretch' : id; };

let shown = '';
function show(id) { for (const s of document.querySelectorAll('section')) s.hidden = s.id !== id; if (id !== shown) { scrollTo(0, 0); untoast(); } if (shown && id !== shown) land($(id)); shown = id; titled(); }
const titled = () => { document.title = TITLES[shown] ? `${t(TITLES[shown])} - FitBud` : t('FitBud, with coach Josh'); };
const TITLES = { login: 'Log in', about: 'About you', goal: 'Your goal', moves: 'Your 10 exercises', cam: 'Camera check', ring: 'Josh is calling', vent: 'Bad day', walk: 'Walk', help: 'Talk to a real person', work: 'Workout', done: 'Workout done' };
// Keyboards and screen readers start at the top of the new screen, not where a button used to be.
function land(section) { const h = section.querySelector('h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
const visible = id => !$(id).hidden;

// The longest run of days so far, ending on any day that was done.
const best = () => Math.max(0, ...days.slice(-400).map(k => { const [y, m, d] = k.split('-').map(Number); return streakOf(days, new Date(y, m - 1, d, 12), d => rested.includes(dayKey(d)) || dayFor(week, d) === 'rest'); }));
// The first few workouts have two rounds instead of three, so that nobody starts with too much.
const todays = (id, kind) => routine(id, kind, days.length < FIRST);
const shortDay = w => t(w.slice(0, 3)); // cutting a Hindi word short would break its letters

// Home has four sections, one at a time. Coming back from a screen leads to the section it was opened from.
const tabs = [...$('tabs').children];
function openTab(id) { for (const b of tabs) { const on = b.dataset.tab === id; on ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'); $(b.dataset.tab).hidden = !on; } }
for (const b of tabs) b.onclick = () => { openTab(b.dataset.tab); scrollTo(0, 0); };

function home() {
  stopAll(); show('home');
  const n = streak(), today = days.includes(dayKey()), id = todayId(), steps = todays(id, demo ? 'demo' : 'full'), resting = dayFor(week) === 'rest';
  setBig($('streak'), n);
  $('streakText').textContent = t(n === 1 ? 'day in a row' : n ? 'days in a row' : 'Start your streak today');
  $('ready').textContent = today ? named('Nice work!', 'Nice work, {name}!') : resting ? named('Easy day. Josh is around.', 'Easy day, {name}. Josh is around.') : named('Ready to move with Josh?', 'Ready to move with Josh, {name}?');
  $('todayTitle').textContent = t(today ? 'Done for today' : DAYS[dayFor(week)].name);
  $('todayText').textContent = today ? t('Josh is proud. Go again if you like.') : resting ? t('Your streak is safe. Stretch if you feel like it.') : DAYS[id].sets ? t('{n} exercises, {sets} sets of each. No equipment.', { n: DAYS[id].moves.length, sets: DAYS[id].sets }) : t('{moves}. No equipment.', { moves: DAYS[id].moves.map(moveName).join(', ') });
  $('todayPic').replaceChildren(picture(steps.find(s => s.move !== 'rest' && !['march', 'armcircles', 'sidebends'].includes(s.move)).move));
  $('goFull').textContent = resting ? t('Start a stretch, {min} min', { min: minutes(steps) }) : t('Start {what}, {min} min', { what: t((GOALS[id] ?? DAYS[id]).name.toLowerCase()), min: minutes(steps) });
  $('planLink').hidden = !store.get('plan');
  const d = new Date(); d.setHours(12); d.setDate(d.getDate() - (d.getDay() + 6) % 7);
  let doneThisWeek = 0;
  for (let i = 0; i < 7; i++) { if (days.includes(dayKey(d))) doneThisWeek++; d.setDate(d.getDate() + 1); }
  $('statWeek').textContent = `${doneThisWeek}/${week.filter(d => d !== 'rest').length}`; $('statBest').textContent = Math.max(n, best()); $('statDays').textContent = days.length;
  $('tip').textContent = t(today ? 'Your streak is safe until tomorrow.' : resting ? "Rest days don't break your streak." : n ? "Do today's workout to keep your streak. Three minutes counts." : 'One workout starts your streak. Three minutes counts.');
  calendar.draw();
  $('lang').value = lang; $('myName').value = me().name; $('callTime').value = store.get('time', '19:00');
  const goal = GOALS[store.get('goal')]; $('goMovesTitle').textContent = t(goal ? 'My 10 exercises' : 'Pick a goal'); $('goMovesText').textContent = goal ? t('{goal}, 20 min', { goal: t(goal.name) }) : t('Get 10 exercises for it');
  $('inOut').textContent = t(account?.email ? 'Log out' : 'Log in');
}

// One choice for the screens and for Josh.
for (const box of [$('hiLang'), $('lang'), $('meetLang')]) box.append(...Object.entries(LANGS).map(([id, [, name]]) => { const o = new Option(name, id); o.lang = code(id); return o; })), box.value = lang;
async function speakIn(id) { lang = id; store.set('lang', id); await ready(id); setScreen(lang); titled(); }
let editing = (new Date().getDay() + 6) % 7;
let setPlan, setDay;
onLang(() => {
$('dayPlans').replaceChildren(); $('dayPills').replaceChildren();
setPlan = cards($('dayPlans'), 'plan', Object.entries(DAYS).map(([id, d]) => [id, t(d.name), id === 'rest' ? t('Keeps your streak') : t('{min} min', { min: minutes(routine(id)) })]), id => {
  if (week[editing] === 'rest') { rested = [...new Set([...rested, ...pastDates(editing)])]; store.set('rested', rested); }
  week[editing] = id; store.set('week', week); home(); toast(t('{day} is now {what}.', { day: t(WEEKDAYS[editing]), what: t(DAYS[id].name).toLowerCase() }));
});
setDay = pill($('dayPills'), 'day', WEEKDAYS.map((name, i) => [i, shortDay(name)]), i => { editing = Number(i); setPlan(week[editing]); });
setDay(editing); setPlan(week[editing]);
});

// The choice of coach, on the opening page and at home. Whoever is picked says hello, so that people hear the voice they are choosing.
const quietNow = () => { voice?.hush(); voice?.deafen(); voice = null; };
async function pickCoach(id) {
  store.set('coach', id); quietNow(); setCoach(id); if (visible('home')) { home(); toast(t('Josh is your coach now.')); }
  const v = makeVoice(); await v.open(); if (v === voice && (visible('home') || visible('hi'))) v.say('meet');
}
onLang(() => {
  const all = Object.entries(COACHES), name = coachName;
  $('coaches').replaceChildren(); cards($('coaches'), 'coach', all.map(([id, c]) => [id, name(id), t(c.note)]), pickCoach)(coach());
  $('coaches').querySelectorAll('label').forEach((l, i) => l.append(portrait(all[i][0])));
  $('hiCoach').replaceChildren(); pill($('hiCoach'), 'hiCoach', all.map(([id, c]) => [id, `${name(id)}, ${t(c.short)}`]), pickCoach)(coach());
});

function makeVoice() {
  if (voice) return voice;
  return voice = new Voice(lang, {
    backup, speaking, coach: coach(),
    caption: t => setCaption(['caption', 'callCaption', 'doneCaption', 'ventCaption', 'walkCaption', 'helpCaption'].map($), t),
    ears: (on, why) => { if (on) tellServer(); if (!on) deaf(); if (visible('work')) { micLook(on); if (!on) settle(); } on ? listening() : ears(why || (visible('work') ? DEAF : '')); },
    hearing: () => { if (visible('work')) hearing(); else lastTalk = performance.now(); },
    offer: () => { if (visible('vent')) voice.say('vent_offer'); },
    failed: async offer => { heardOut(); if (visible('work')) return voice?.tell('small1', me(), true); if (!visible('vent') && !visible('walk')) return; await voice?.say('vent_heard'); if (offer && visible('vent')) voice.say('vent_offer'); },
    talkedOut: () => { if (visible('walk')) quiet(true); else if (visible('vent')) voice.say('vent_offer'); },
    replied: () => { heardOut(); lastTalk = lastAsked = performance.now(); },
    crisis: help,
    heard: (text, cmd) => {
      if (visible('vent') || visible('walk')) {
        lastTalk = performance.now(); ears('Josh heard you.'); // their words stay off the screen, where others could read them
        if (cmd) visible('vent') ? ventAnswer(cmd.action) : walkAct(cmd.action);
        return;
      }
      if (visible('work')) return hear(text, cmd);
      earsHeard(text);
      if (!cmd) return;
      if (visible('ring') && !$('talking').hidden) return answerWith(cmd.action, cmd.hurt);
    }
  });
}
const listening = () => ears(visible('work') ? 'Mic is on. Chat with Josh any time.' : 'Listening. Just talk to Josh.');
// "Josh heard you" shows while he thinks. Once he has answered, it is their turn again.
function heardOut() { settle(); if (voice?.hears && /^Josh heard/.test(earsSay)) listening(); }
let earsSay = ''; // in English, whatever the screen shows
const ears = (text, vals) => { earsSay = text; setEars(['ears', 'callEars', 'ventEars', 'walkEars'].map($), text, vals); };
// In most languages their words come back in English, which would look odd in the middle of a Marathi page.
const earsHeard = text => screen() !== 'en' && translated(lang) ? ears('Heard you.') : ears('Heard: "{text}"', { text });
function stopAll() {
  endSet(); saveWork(); $('muscleSheet').close();
  clearInterval(timer); clearInterval(ringer); timer = null; session = null; call++; stopWalk(); cameraOff();
  voice?.hush(); voice?.deafen(); voice = null; wake?.release().catch(() => {}); wake = null;
}

let doing = 'quick'; // the workout of this session, which isn't always today's
async function begin(kind, id = todayId()) {
  doing = id;
  const v = makeVoice(); v.turns = false; clearInterval(ringer); clearInterval(timer);
  show('work'); ears(''); lastIdx = -1; lastLeft = null; rests = skips = 0; endSet(); saveWork(); run = 'w' + Date.now().toString(36); spent = new Map(); counted = {}; heldFor = {}; lastTick = null; eased = new Set(); restLine = null; hurtNow = false; goal = null; spare = SPARE; micLook(true); face('idle'); lastTalk = lastAsked = -Infinity;
  session = new Session(todays(doing, demo ? 'demo' : kind)); pacer = new Coach(session.steps); coachAt = -Infinity; totals = {}; fig.set(session.steps[0].move); paused(false);
  if (store.get('cam') === 'on') watchMe();
  timer = setInterval(tick, 100); tick();
  await v.open(); v.say(demo ? 'start_routine' : kind === 'short' ? 'start_short' : doing === 'quick' ? 'start' : 'start_routine'); v.listen('workout');
  for (const id of new Set([...session.steps.flatMap(s => s.move === 'rest' ? ['rest'] : [s.move, 'form_' + s.move]), 'push1', 'push2', 'push3', 'last10', 'done'])) v.load(id).catch(() => {});
  navigator.wakeLock?.request('screen').then(w => { if (session) wake = w; else w.release(); }).catch(() => {});
}

// What was really done, for the calendar: seconds spent on each step, and what the camera counted, if it was on.
let run = '', spent = new Map(), counted = {}, heldFor = {}, lastTick = null;
const countReps = (move, n) => { counted[move] = (counted[move] ?? 0) + n; }, countHold = (move, secs) => { heldFor[move] = (heldFor[move] ?? 0) + secs; };
function clockIn(p) {
  const now = performance.now(), gap = lastTick === null ? 0 : Math.min(2000, now - lastTick); lastTick = session.paused === null && !p.countIn && !p.done ? now : null;
  if (lastTick === null || session.steps[p.idx].move === 'rest' || !session.steps[p.idx].round) return;
  const had = spent.get(p.idx) ?? { ms: 0, at: new Date() }; had.ms += gap; spent.set(p.idx, had);
}
// Saves this workout to the calendar. Saving twice is fine: each move has one entry in each workout. Half a set or more counts as a set.
function saveWork() {
  if (!session || !spent.size) return; const moves = new Map();
  for (const [i, { ms, at, full }] of spent) { const s = session.steps[i]; if (ms < s.secs * 500 && !full) continue; const e = moves.get(s.move) ?? { at, sets: 0, secs: 0 }; e.sets++; e.secs += Math.round(ms / 1000); if (at < e.at) e.at = at; moves.set(s.move, e); }
  for (const move of [...Object.keys(counted), ...Object.keys(heldFor)]) if (!moves.has(move) && (counted[move] > 0 || heldFor[move] > 0)) moves.set(move, { at: new Date(), sets: 1, secs: 0 });
  if (moves.size) store.set('log', joinLogs(store.get('log', []), [...moves].map(([move, e]) => ({ id: `${run}-${move}`, day: dayKey(e.at), at: hm(e.at), move, sets: e.sets, reps: counted[move], secs: heldFor[move] ?? e.secs, by: move in counted || move in heldFor ? 'camera' : 'timer' }))));
}
const hm = d => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
addEventListener('pagehide', () => { endSet(); saveWork(); });

// With the camera on, a set of a move he can count ends at a number of reps, and the clock only shows how long it took.
// The clock takes over again when that would keep someone at it for too long: hurt, tired, stopped, out of the picture, or far over the planned time.
const LOST = 15000, STUCK = 25000, LONGEST = 2.5, SPARE = 6 * 60; // milliseconds, milliseconds, times the plan, and extra seconds in a whole workout
let goal = null, spare = SPARE;
function steer() {
  const p = session.pos(), s = session.steps[p.idx], now = performance.now();
  if (p.idx !== lastIdx) goal = null;
  if (session.paused !== null || p.countIn || p.done || p.idx !== lastIdx || !set) return p;
  const n = target(s.move, s.secs, eased.has(s.move)), over = p.into - s.secs;
  const on = n && camera && set.met && now - set.seenAt < LOST && !pacer.hurt && !pacer.tired && over < Math.min(spare, s.secs * (LONGEST - 1)) && !(p.over && now - set.doneAt > STUCK);
  if (on && set.count < n) { goal = n; session.open = p.idx; return p; }
  if (on) finishSet(p); else if (goal) { goal = null; if (p.over) spare -= over; session.close(); }
  return session.pos();
}
function finishSet(p) { const had = spent.get(p.idx); if (had) had.full = true; if (p.over) spare -= p.into - session.steps[p.idx].secs; goal = null; session.end(p.idx); }

function tick() {
  const p = steer(), steps = session.steps, s = steps[p.idx], isRest = s.move === 'rest'; clockIn(p);
  if (p.done) return finish();
  const held = session.paused !== null; $('work').dataset.look = held ? 'paused' : isRest ? 'rest' : '';
  setBars($('bars'), progress(steps, goal ? { ...p, left: s.secs * (1 - set.count / goal) } : p)); setBig($('count'), p.countIn || (goal ? set.count : p.left)); $('count').classList.toggle('reps', Boolean(goal)); if (goal) drawTally();
  if (p.countIn) { $('move').textContent = t(held ? 'Paused' : 'Get ready'); $('round').textContent = nameOf(s.move); $('moveNo').textContent = ''; showWorks(s.move); return; }
  const after = steps[p.idx + 1], name = isRest && after ? t('Rest, then {move}', { move: nameOf(after.move).toLowerCase() }) : nameOf(s.move) + (goal ? ` × ${goal}` : '');
  $('move').textContent = held ? t('Paused: {move}', { move: name.toLowerCase() }) : name;
  if (p.idx !== lastIdx) {
    endSet(); lastIdx = p.idx; lastLeft = null; pacer.begin(p.idx); coachAt = performance.now(); set = isRest ? null : new Reps(s.move, eased.has(s.move), performance.now()); drawTally();
    const next = steps[p.idx + 1], rounds = Math.max(...steps.map(x => x.round || 0)), moves = Math.max(...steps.map(x => x.n || 0));
    $('round').textContent = s.set ? t('Move {n} of {all}', { n: s.n, all: moves }) : s.round ? t('Round {n} of {all}', { n: s.round, all: rounds }) : t(p.idx ? 'Stretch' : 'Warm-up');
    $('moveNo').textContent = s.set ? t(', set {n} of {all}', { n: s.set, all: s.sets }) : s.n ? t(', move {n} of {all}', { n: s.n, all: moves }) : '';
    fig.set(figOf(isRest && next ? next.move : s.move)); showWorks(isRest && next ? next.move : s.move, isRest);
    voice.beep(true); tellServer();
    // Rests are for a word between friends, unless they are already talking.
    const line = isRest ? performance.now() - lastTalk > 8000 ? restCount(restLine ?? restTalk(s)) : 'rest' : s.set > 1 ? 'set_next' : eased.has(s.move) ? 'easy_' + s.move : s.move, lead = skipped; skipped = null; restLine = null;
    cue(isRest && next?.round > s.round ? (next.round < rounds ? 'round_next' : doing === 'quick' ? 'round2' : 'round_last') : line, lead);
  }
  if (p.left !== lastLeft && session.paused === null) {
    lastLeft = p.left;
    if (p.left <= 3 && !goal) voice.beep(false);
  }
  if (session.paused === null) {
    if (!restLine && after?.move === 'rest' && !(steps[p.idx + 2]?.round > s.round) && (goal ? goal - set.count <= 2 : p.left === Math.min(6, s.secs - 1))) { restLine = restTalk(after); voice.prepare(restLine, me()); }
  }
  // What the coach picks is said only into a silence: never over a cue, an answer or someone who is talking.
  const now = performance.now();
  if (!isRest && session.paused === null && !voice.talking() && now > voice.replying && now - lastTalk > 6000 && now - coachAt > GAP) {
    const line = pacer.next({ left: p.left, now, set: seeing(now) ? set : null, eased: eased.has(s.move), ...(goal ? { goal, into: p.into } : {}) });
    if (line) { coachAt = now; voice.say(line); }
  }
}

// What the camera sees. watch.js finds the joints, reps.js counts, coach.js decides what Josh says about it.
const WATCHED = ['goal_3', 'count_1', 'count_5', 'count_10', 'back_on', 'nudge_still', 'nudge_wrong', 'see_lost', 'safe_slow'];
let watcher = null, pacer = null, coachAt = 0, set = null, setOf = null, bodyAt = -Infinity, totals = {};
const eyes = () => watcher ??= new Watcher({ body: seen, state: s => { if (visible('cam')) camWords(); if (s === 'failed') drawTally(); } });
const seeing = now => now - bodyAt < 2500;
function seen(body, now) {
  bodyAt = performance.now(); drawBones(body);
  if (visible('cam')) return camWords(body);
  if (!session || !set || session.paused !== null || session.pos().countIn || session.pos().idx !== lastIdx) return;
  setOf ??= set; set.easier = eased.has(set.move);
  const got = set.see(body, now); if (got === 'rep') { voice.tap(); $('eye').classList.add('hit'); setTimeout(() => $('eye').classList.remove('hit'), 200); if (set.count % 5 === 0) tellServer(); }
  drawTally();
}
function drawTally() {
  if (goal && set) { // the big number is the count, so the time goes here
    const { into } = session.pos(); $('eye').classList.toggle('lost', !set.seen); $('tally').hidden = false; $('tally').className = 'time';
    $('tallyNo').textContent = `${Math.floor(into / 60)}:${String(into % 60).padStart(2, '0')}`; $('tallyWhat').textContent = set.seen ? '' : t('Step back'); return;
  }
  const on = Boolean(set) && seeing(performance.now()), hold = on && holds(set.move), no = !on ? '' : hold ? Math.floor(set.held / 1000) : counts(set.move) ? set.count : '';
  $('eye').classList.toggle('lost', on && !set.seen); $('tally').className = ''; $('tally').hidden = !on || (no === '' && set.seen); $('tallyNo').textContent = no;
  $('tallyWhat').textContent = !on ? '' : t(!set.seen ? 'Step back' : hold ? 'seconds' : inSteps(set.move) ? 'steps' : 'reps');
}
// Every set ends here once: by the clock, by a skip, or because the workout stopped.
function endSet() {
  if (set && setOf === set && (set.count || set.held >= 1000)) tallied(set.move, { reps: set.count, secs: Math.round(set.held / 1000) });
  if (set) lastSet = { move: set.move, count: set.count, watched: setOf === set && seeing(performance.now()) && performance.now() - set.seenAt < 8000 }; set = setOf = null;
}
let lastSet = null;
function tallied(move, { reps, secs }) {
  if (holds(move)) countHold(move, secs); else countReps(move, reps); // for the calendar
  const kind = holds(move) ? 'held' : inSteps(move) ? 'steps' : 'reps'; totals[kind] = (totals[kind] ?? 0) + (holds(move) ? secs : reps);
}
// After a set he counted, the rest starts with the number. Asking how they are still comes first when it is time for that.
function restCount(line) {
  if (!lastSet?.watched || !counts(lastSet.move) || line.startsWith('ask')) return line;
  return lastSet.count >= 3 ? 'reps' + (rests % 2 + 1) : lastSet.count ? line : 'rest_none';
}
const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
function drawBones(body) {
  const v = $('mirror'), c = $('bones'), w = c.clientWidth, h = c.clientHeight; if (!w || !v.videoWidth) return;
  const k = Math.min(3, devicePixelRatio || 1); if (c.width !== Math.round(w * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); }
  const g = c.getContext('2d'), size = Math.max(c.width / v.videoWidth, c.height / v.videoHeight), at = ([x, y]) => [x * v.videoWidth * size + (c.width - v.videoWidth * size) / 2, y * v.videoHeight * size + (c.height - v.videoHeight * size) / 2];
  g.clearRect(0, 0, c.width, c.height); if (!body) return; g.lineWidth = 2.5 * k; g.lineCap = 'round'; g.strokeStyle = inView(body) ? '#4aa6ff' : '#ffc24b';
  for (const [a, b] of BONES) if (body.flat[a][3] > 0.5 && body.flat[b][3] > 0.5) { g.beginPath(); g.moveTo(...at(body.flat[a])); g.lineTo(...at(body.flat[b])); g.stroke(); }
}

// The muscles of this move, or of the next one during a rest. The clock waits while someone reads about them.
let shownWorks = '', waiting = null;
function showWorks(move, isNext) {
  const now = screen() + move + !!isNext; if (shownWorks === now) return; shownWorks = now; const line = workingLine(move, isNext); $('works').hidden = !line; if (!line) return;
  $('worksText').textContent = line; $('works').dataset.move = move; calendar.mini($('workMap'), move);
}
$('works').onclick = () => { if (session?.pause()) { waiting = session; tick(); paused(true); tellServer(); } calendar.openMuscles($('works').dataset.move); };
$('muscleSheet').addEventListener('close', () => { const s = waiting; waiting = null; if (s && s === session && session.resume()) { set?.again(performance.now()); tick(); paused(false); tellServer(); } });

// Josh waits for the end of his own answer before the next cue, unless the move has changed again by then.
// lead is a quick word before it, such as after a skip.
async function cue(line, lead) {
  const v = voice, at = lastIdx;
  for (let i = 0; i < 60 && v.replying > performance.now(); i++) await new Promise(r => setTimeout(r, 100));
  if (!session || v !== voice || at !== lastIdx) return;
  if (lead && !(await v.tell(lead)) || !session || v !== voice || at !== lastIdx) return;
  if (line.startsWith('ask')) lastAsked = performance.now() + 3000;
  const done = await (CHAT[line] ? v.tell(line, me()) : v.say(line)), step = session?.steps[at];
  if (done && goal && v === voice && at === lastIdx && session.paused === null && performance.now() - lastTalk > 3000) { coachAt = performance.now(); if (!(await v.tell('goal', { secs: goal }))) return; }
  // Then how to hold themselves, at every start, unless the move has changed or they have begun to talk.
  if (!done || v !== voice || at !== lastIdx || !step || step.move === 'rest' || step.secs < 20 || session.paused !== null || performance.now() - lastTalk < 3000) return;
  coachAt = performance.now(); v.say('form_' + step.move);
}
// Anything in a workout that isn't a command but sounds like talk goes to Josh. Their words stay off the screen.
let lastAsked = -Infinity, rests = 0, restLine = null, small = 0;
// He asks on every other rest, if he can hear the answer. In a very short rest only the shortest lines fit.
function restTalk(rest) {
  const n = rests++, ask = voice.hears && n % 2 === 0;
  return ask ? 'ask' + (rest.secs < 10 ? 2 : (n >> 1) % 4 + 1) : 'praise' + (rest.secs < 10 ? 1 : (n >> 1) % 3 + 1);
}
function chat(text) {
  if (!session || voice.isLeak(text) || !worthAnswering(text, performance.now() - lastAsked < 15000)) return;
  lastTalk = performance.now(); ears('Josh heard you.'); face('thinking');
  if (!voice.webEars) return voice.chat(text);
  // Without Sarvam nobody works out an answer, so he only shows that he listened.
  voice.tell('small' + (small++ % 3 + 1), me(), true).then(() => { heardOut(); lastTalk = lastAsked = performance.now(); });
}

// Everything said in a workout comes through here, by voice or by a tap on a phrase. Only pausing, skipping or being hurt touches the clock.
function hear(text, cmd) {
  if (!session) return;
  clearTimeout(quietly); settle();
  if (!cmd) { if (voice.hears) listening(); return chat(text); }
  if (cmd.action !== 'ask') { lastTalk = performance.now(); earsHeard(text); return act(cmd.action); }
  lastTalk = performance.now(); ears('Josh heard you.'); face('thinking');
}

// Josh's face: idle, listening, thinking or speaking. The chimes go down while anyone is talking.
let quietly, talkingNow = false, looks = 'idle';
function face(state) { looks = state; avatar.state(state); voice?.duck(state === 'listening' || state === 'speaking'); }
const settle = () => face(talkingNow ? 'speaking' : 'idle');
function hearing() {
  face('listening'); ears('Listening...');
  clearTimeout(quietly); quietly = setTimeout(() => { if (looks !== 'listening') return; settle(); voice?.hears ? listening() : ears(DEAF); }, 1800);
}
function speaking(on, secs) {
  talkingNow = on; if (!visible('work')) return voice?.duck(on);
  if (on) { face('speaking'); avatar.speak(secs); } else { avatar.stop(); if (looks === 'speaking') face('idle'); }
}

const DEAF = 'Mic is off. Tap a phrase instead.';
function micLook(on) { $('mic').setAttribute('aria-pressed', on); $('mic').title = t(on ? 'Mute your mic' : 'Talk to Josh'); }
$('mic').onclick = () => {
  if (!session) return;
  if ($('mic').getAttribute('aria-pressed') === 'true') { clearTimeout(quietly); voice.deafen(); micLook(false); settle(); ears(DEAF); }
  else { micLook(true); ears(''); voice.listen('workout'); }
};
// Phrases to tap, for trying Josh without a microphone. They go the same way as spoken words, in English, whatever the button says.
const QUICK = ['Too hard', 'How much time left?', 'Pause', "I'm tired", 'Motivate me', 'Skip this'];
$('quick').addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) e.target.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'instant' }); }); // for Tab only: a chip that moves under a finger misses the tap
onLang(() => $('quick').replaceChildren(...QUICK.map(text => {
  const b = document.createElement('button'); b.type = 'button'; b.dataset.say = text; b.textContent = t(text); if (text === 'Pause') b.id = 'quickPause';
  b.onclick = () => { const s = session, said = b.dataset.say; hearing(); setTimeout(() => { if (session === s) hear(said, parseCommand(said)); }, 450); };
  return b;
})));

// "Too hard" swaps the move for a gentler one, for the rest of this workout. The time slot stays the same.
let eased = new Set(), skips = 0, skipped = null;
const nameOf = m => eased.has(m) ? easyName(m) : moveName(m), figOf = m => eased.has(m) && hasFigure('easy_' + m) ? 'easy_' + m : m;
function ease() {
  const p = session.pos(), here = session.steps[p.idx].move, move = here === 'rest' ? session.steps[p.idx + 1]?.move : here;
  if (!move) return voice.say('easy_rest');
  if (eased.has(move)) return voice.tell('easiest', {}, true);
  eased.add(move); fig.set(figOf(move)); tick(); tellServer();
  here === 'rest' ? voice.tell('easier_next', {}, true) : voice.say('easy_' + move);
}

// A mirror, and nothing more: the picture goes from the camera to the screen and nowhere else.
let camera = null, camTry = 0;
async function cameraOn(view) {
  const mine = ++camTry;
  try {
    const stream = camera ?? await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 } } });
    if (mine !== camTry) { if (stream !== camera) stream.getTracks().forEach(t => t.stop()); return false; }
    camera = stream; view.srcObject = stream; view.hidden = false; $('eye').hidden = view !== $('mirror'); $('work').classList.toggle('mirrored', view === $('mirror')); $('camToggle').setAttribute('aria-pressed', 'true'); return true;
  } catch { return false; }
}
function cameraOff() {
  camTry++; watcher?.close(); bodyAt = -Infinity; $('eye').hidden = true; camera?.getTracks().forEach(t => t.stop()); camera = null; $('work').classList.remove('mirrored'); $('camToggle').setAttribute('aria-pressed', 'false');
  for (const v of [$('camView'), $('mirror')]) { v.srcObject = null; v.hidden = true; }
}
// The camera inside a workout: by itself if it was on last time, or with the button beside the microphone.
async function watchMe() {
  const mine = session, on = await cameraOn($('mirror')); if (!session || session !== mine) return;
  if (!on) return camera || toast(t("I can't reach the camera. Allow it in your browser, or start without it."));
  document.getElementById('toast')?.replaceChildren(); // it may still say that the camera can't be reached
  eyes().watch($('mirror')); for (const id of WATCHED) voice.load(id).catch(() => {});
}
$('camToggle').onclick = async () => {
  if (camera) { store.set('cam', 'off'); cameraOff(); return drawTally(); }
  $('camToggle').disabled = true; await watchMe(); $('camToggle').disabled = false; if (camera) store.set('cam', 'on');
};
let camKind = 'full', camDay;
function camCheck(kind, id) {
  camKind = kind; camDay = id; show('cam'); $('camGo').textContent = t('Turn on the camera'); $('camGo').disabled = false;
  $('camHint').textContent = t('Prop your phone up and step back'); $('camCaption').textContent = named('Ready to move with Josh?', 'Ready to move with Josh, {name}?');
}
$('camGo').onclick = async () => {
  if (camera) { store.set('cam', 'on'); $('camView').hidden = true; return begin(camKind, camDay); }
  $('camGo').disabled = true; const ok = await cameraOn($('camView')); if (!visible('cam')) return ok && !session && cameraOff();
  $('camGo').disabled = false; $('camGo').textContent = t(ok ? 'Start with Josh' : 'Try the camera again');
  if (ok) eyes().watch($('camView')); camWords();
  $('camCaption').textContent = ok ? named('Looking good. Josh is ready when you are.', 'Looking good, {name}. Josh is ready when you are.') : t("I can't reach the camera. Allow it in your browser, or start without it.");
};
// Before the workout he says whether he can see enough of them to count.
function camWords(body) {
  if (!camera) { $('camHint').textContent = t('Prop your phone up and step back'); return; }
  const say = t({ loading: 'Getting ready to count your reps', failed: "I can't count on this device, but you can still see yourself" }[watcher?.state] ?? (body && inView(body) ? 'I can see all of you' : 'Step back until I can see your feet'));
  if ($('camHint').textContent !== say) $('camHint').textContent = say;
}
$('camSkip').onclick = () => { store.set('cam', 'off'); cameraOff(); begin(camKind, camDay); };
$('camCheck').onclick = () => camCheck('full');
// The check comes once, before the first workout started by hand. Answering Josh's call goes straight in.
// A full workout for muscles that are still recovering gets a word of care first.
const go = (kind, id) => {
  const ready = (k, i) => store.get('cam') ? begin(k, i) : camCheck(k, i), t = dayKey(), much = kind === 'full' && !demo && tooMuch(id ?? todayId(), calendar.on(t), calendar.on(shift(t, -1)));
  much ? calendar.warn(much, () => ready('full', 'stretch'), () => ready(kind, id)) : ready(kind, id);
};

$('myName').onchange = () => { store.set('name', cleanName($('myName').value)); home(); if (me().name) toast(t('Josh will call you {name}.', me())); };

// The bars show this round, the warm-up or the stretch, one segment for each move.
function progress(steps, p) {
  const first = steps.findIndex(s => s.round), part = i => steps[i].round ?? (i < first ? 'warm-up' : 'stretch');
  // A goal's workout has one segment for each exercise, and its sets fill it together.
  if (steps[p.idx].set) return [...new Set(steps.map(s => s.n))].map(n => { const all = steps.filter(s => s.n === n), now = steps[p.idx], before = all.filter(s => steps.indexOf(s) < p.idx).reduce((a, s) => a + s.secs, 0); return n < now.n ? 1 : n > now.n || p.countIn ? 0 : (before + now.secs - p.left) / all.reduce((a, s) => a + s.secs, 0); });
  return steps.map((s, i) => i).filter(i => steps[i].move !== 'rest' && part(i) === part(p.idx)).map(i => i < p.idx ? 1 : i > p.idx || p.countIn ? 0 : 1 - p.left / steps[i].secs);
}

// So that "how many are left?" gets a true answer.
function tellServer() {
  if (walk) return voice.send({ t: 'walk', minutesLeft: Math.ceil(walk.pos().left / 60) });
  if (!session) return;
  const p = session.pos(), later = session.steps.slice(p.idx + 1);
  voice.send({ t: 'move', move: session.steps[p.idx].move, easier: eased.has(session.steps[p.idx].move), paused: session.paused !== null, reps: seeing(performance.now()) && set && counts(set.move) ? set.count : null, goal, ...me(), movesLeft: session.steps[p.idx].set ? new Set(later.filter(s => s.n > session.steps[p.idx].n).map(s => s.n)).size : later.filter(s => s.move !== 'rest').length, minutesLeft: Math.ceil((p.left + later.reduce((a, s) => a + s.secs, 0)) / 60) });
}

let hurtNow = false, cheers = 0;
function act(action) {
  if (!session) return;
  const p = session.pos(), move = session.steps[p.idx].move;
  if (action === 'pause' && session.pause()) { pacer.paused++; tick(); voice.tell('break', me(), true); paused(true); tellServer(); }
  if (action === 'resume' && session.resume()) { set?.again(performance.now()); hurtNow ? voice.say('hurt_back') : voice.tell('back', me(), true); hurtNow = false; paused(false); tellServer(); }
  // After half of the reps or more, "next" means that this set is done: the rest comes, and a count that missed a few can't hold anyone.
  if (action === 'next' && goal && set.count >= goal / 2 && session.paused === null) { finishSet(p); return tick(); }
  if (action === 'next' && session.paused === null && !p.countIn) { if (session.next()) { skipped = 'skip' + (skips++ % 2 + 1); tick(); } else voice.say('last_move'); }
  if (action === 'time' && goal && session.paused === null) return voice.tell('goal_left', { ...me(), secs: goal - set.count }, true);
  if (action === 'time') voice.tell(session.paused !== null ? 'time_paused' : move === 'rest' ? 'time_rest' : 'time', { ...me(), secs: p.left }, true);
  if (action === 'whatnext') { const n = session.steps.slice(session.pos().idx + 1).find(s => s.move !== 'rest' && !(s.set && s.n === session.steps[session.pos().idx].n)); voice.say(n ? 'upnext_' + n.move : 'last_move'); }
  if (action === 'easier') ease();
  if (action === 'cheer') voice.tell('cheer' + (cheers++ % 3 + 1), me(), true);
  if (action === 'reps') seeing(performance.now()) && set && counts(set.move) ? voice.tell('reps_now', { ...me(), secs: set.count }, true) : voice.tell('reps_off', {}, true);
  // After pain he stops cheering and nudging for good, and the move is the easier one if they go on.
  if (action === 'hurt') { session.pause(); pacer.hurt = hurtNow = true; const m = move === 'rest' ? session.steps[p.idx + 1]?.move : move; if (m && !eased.has(m)) { eased.add(m); fig.set(figOf(m)); } tick(); voice.say('hurt'); paused(true); }
}
function paused(on) { $('pause').textContent = t(on ? 'Resume' : 'Pause'); const q = $('quickPause'); q.dataset.say = on ? "I'm ready" : 'Pause'; q.textContent = t(q.dataset.say); $('next').disabled = on; fig.freeze(on); }

function finish() {
  endSet(); saveWork(); $('muscleSheet').close(); clearInterval(timer); timer = null; session = null; paused(false); voice.deafen(); cameraOff();
  celebrate('done');
}
const finished = day => { if (!days.includes(day)) { days.push(day); days.sort(); store.set('days', days); } };
// Workouts and walks end here alike. A day counts once, however much is done in it.
function celebrate(line) {
  finished(dayKey());
  const n = streak(); setBig($('doneStreak'), n); $('doneText').textContent = t(n === 1 ? 'day. The streak starts here.' : 'days in a row');
  const sums = line === 'done' ? [['Reps', totals.reps], ['Steps', totals.steps], ['Seconds held', totals.held]].filter(([, x]) => x) : [];
  $('counted').hidden = !sums.length; $('counted').style.gridTemplateColumns = `repeat(${sums.length}, 1fr)`;
  $('counted').replaceChildren(...sums.map(([name, x]) => { const box = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = t(name); dd.textContent = x; box.append(dt, dd); return box; }));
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
  const p = walk.pos(); if (p.done) { const at = new Date(); store.set('log', joinLogs(store.get('log', []), [{ id: 'k' + at.getTime().toString(36), day: dayKey(at), at: hm(at), name: 'Walk with Josh', secs: demo ? 60 : WALK_SECS, by: 'timer' }])); stopWalk(); clearInterval(timer); timer = null; wake?.release().catch(() => {}); wake = null; voice.deafen(); return celebrate('walk_done'); }
  $('walkLeft').textContent = clockText(p.left); setBars($('walkBar'), [p.part]);
  $('walk').dataset.look = { walking: '', paused: 'paused' }[p.state] ?? 'rest';
  $('walkSteps').textContent = walk.tracking ? t('About {n} steps', { n: walk.steps }) : t('Not counting steps');
  $('walkState').textContent = t({ waiting: 'Start walking to begin', walking: 'Walking', stopped: 'Waiting for your steps', paused: 'Paused' }[p.state]);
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
function walkPaused(on) { $('walkPause').textContent = t(on ? 'Start again' : 'Pause'); }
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
  show('ring'); callLook('calling'); $('callState').textContent = t('is calling you'); ears(''); setCaption([$('callCaption')], t('{what}, {min} minutes. No equipment.', { what: t(DAYS[todayId()].name), min: minutes(todays(todayId(), 'full')) }));
  const v = makeVoice(); let rings = 0; v.open().catch(() => {});
  const buzz = () => { if (++rings > 10) return home(); v.beep(true); setTimeout(() => v.beep(false), 220); navigator.vibrate?.([300, 200, 300]); };
  buzz(); ringer = setInterval(buzz, 2500);
}
async function answer() {
  clearInterval(ringer); navigator.vibrate?.(0); callLook('line'); $('callState').textContent = t('is on the line');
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

$('goFull').onclick = () => go('full'); $('goShort').onclick = () => go('short');
$('badDay').onclick = vent; $('goWalk').onclick = () => { askMotion(); startWalk(); };
$('ventWalk').onclick = () => { askMotion(); startWalk(); }; $('ventShort').onclick = () => begin('short'); $('ventBye').onclick = $('helpHome').onclick = $('walkQuit').onclick = home;
$('walkPause').onclick = () => walkAct(walk?.paused ? 'resume' : 'pause'); $('walkQuiet').onclick = () => quiet(!isQuiet()); $('amWalking').onclick = () => { if (walk) { walk.byHand = true; walk.untrack(); } };
$('callNow').onclick = ring; $('talk').onclick = () => { show('ring'); ears(''); setCaption([$('callCaption')], ''); answer(); }; $('answer').onclick = answer; $('later').onclick = home;
$('yes').onclick = () => answerWith('accept'); $('short').onclick = () => answerWith('short'); $('no').onclick = () => answerWith('decline');
$('startShort').onclick = () => { call++; begin('short'); }; $('notToday').onclick = home;
$('pause').onclick = () => act(session?.paused === null ? 'pause' : 'resume');
$('easier').onclick = () => act('easier'); $('next').onclick = () => act('next'); $('quit').onclick = home; $('home2').onclick = () => { openTab('tabToday'); home(); };
$('lang').onchange = async () => { await speakIn($('lang').value); if (visible('home')) home(); };
$('callTime').onchange = e => { if (e.target.value) { store.set('time', e.target.value); toast(t('Josh will call at {time} if FitBud is open.', { time: e.target.value })); } };

// Josh rings at the chosen time while the app is open, once a day, unless today is already done.
setInterval(() => {
  const now = new Date(), hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  if (hm === store.get('time', '19:00') && store.get('rang') !== dayKey() && !days.includes(dayKey()) && dayFor(week) !== 'rest' && visible('home')) { store.set('rang', dayKey()); ring(); }
}, 5000);
// Everything kept in this browser, read again after someone logs in or out.
async function reread() { lang = firstLang(store.get('lang')); setCoach(store.get('coach')); days = store.get('days', []); week = cleanWeek(store.get('week')); rested = store.get('rested', []); setPlan(week[editing]); await ready(lang); setScreen(lang); }
account = mountAccount(store, async () => { await reread(); if (visible('home')) start.due() ? start.about(true) : home(); });
const calendar = mountCalendar({ store, days: () => days, week: () => week, setWeek: w => { week = w; store.set('week', week); setPlan(week[editing]); }, finished, home: () => { if (visible('home')) home(); }, toast, start: () => go('full'),
  editWeek: i => { openTab('tabWorkouts'); $('myWeek').open = true; editing = i; setDay(i); setPlan(week[i]); $('myWeek').scrollIntoView({ block: 'center' }); $('myWeek').querySelector('summary').focus({ preventScroll: true }); } });
$('sore').onclick = () => calendar.sore(() => begin('full', 'stretch'));
const start = mountStart({ store, account, show, home, toast, reread, lang: v => v ? speakIn(v) : lang, go: id => go('full', id), pick: goal => { store.set('goal', goal); week = goalWeek(goal, week); store.set('week', week); setPlan(week[editing]); } });
$('goMoves').onclick = () => GOALS[store.get('goal')] ? start.moves() : start.goal(); $('myBody').onclick = () => start.about();
// Moving 3D pictures use more battery, and some people would rather not have them.
onLang(() => { $('flat').textContent = t(store.get('flat') ? 'Turn on 3D' : 'Turn off 3D'); }); $('flat').onclick = () => { store.set('flat', !store.get('flat')); try { sessionStorage.removeItem('josh.slow'); } catch { /* private window */ } location.reload(); };
$('inOut').onclick = async () => { if (!account.email) return start.login(); await account.leave(); await reread(); home(); toast(t(account.email ? "I can't reach FitBud right now, so you're still logged in." : 'You are logged out.')); };
setCoach(store.get('coach')); await ready(lang); setScreen(lang);
const known = store.get('met') || days.length; $('splash').hidden = !known; // the first time, the opening page says the same and stays
known ? home() : store.get('hello') ? start.about() : start.hi();
