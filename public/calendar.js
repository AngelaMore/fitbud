// The calendar on the home screen, the sheet that opens for each day, the muscles, and the advice against overdoing it.
import { DAYS, SHORT, WEEKDAYS, clashes, dayFor, hardOn, nextFor, spaceOut } from './routines.js';
import { LIBRARY } from './library.js';
import { moveName } from './easier.js';
import { dateText, onLang, t } from './i18n.js';
import { CARE_SOURCES, GROWTH, MUSCLES, SOURCES, WEEK_SETS, bodyMap, nameList, setsFor, sideOf, worksOf } from './muscles.js';
import { aimDay, aimOn, aimRange, cleanAim, cleanEntry, dateOf, joinLogs, kgOn, lastWeight, shift, suggestAim, tooFast, weighDue } from './log.js';
import { within } from './goals.js';
import { dayKey } from './workout.js';
import { pill } from './ui.js';

const $ = id => document.getElementById(id);
const make = (tag, cls = '', ...kids) => { const e = document.createElement(tag); e.className = cls; e.append(...kids); return e; };
const long = key => dateText(dateOf(key), { weekday: 'long', day: 'numeric', month: 'long' }), brief = key => dateText(dateOf(key), { day: 'numeric', month: 'long', year: 'numeric' });
const number = input => { const typed = input.value.trim().replace(',', '.'); return typed === '' ? NaN : Number(typed); };
const draw = (svg, side, level) => { svg.setAttribute('viewBox', '8 2 84 214'); svg.innerHTML = bodyMap(side, level); return svg; };
const map = (side, level) => { const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'bodymap'); svg.setAttribute('aria-hidden', 'true'); return draw(svg, side, level); };
const links = list => make('p', 'small sources', t('Read more:') + ' ', ...list.flatMap(([name, href], i) => { const a = make('a', '', name); a.href = href; a.lang = a.hreflang = 'en'; a.target = '_blank'; a.rel = 'noopener'; return i ? [', ', a] : [a]; }), '.');
// What the button and the sheet say about a move.
export const workingLine = (move, isNext) => { const w = worksOf(move); return !w ? '' : t(w.easy === 'stretch' ? 'Stretches your {muscles}' : w.easy === 'warm' ? 'Warms up your {muscles}' : isNext ? 'Next, works your {muscles}' : 'Works your {muscles}', { muscles: nameList(w.main) }); };

for (const d of document.querySelectorAll('dialog')) {
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
}
const open = d => { if (!d.open) d.showModal(); d.scrollTop = 0; };

export function mountCalendar({ store, days, week, setWeek, finished, home, toast, start, editWeek }) {
  const today = () => dayKey(), log = () => store.get('log', []), on = key => log().filter(e => e.day === key && !e.gone), scale = () => store.get('scale', {});
  const weighing = () => !store.get('noscale'), body = () => { const b = store.get('body'); return b && within('height', b.height) && within('weight', b.weight) ? b : null; };
  const nowKg = () => lastWeight(scale(), today())?.kg ?? body()?.weight;

  // The first target comes by itself, from the numbers typed at sign-up and the goal. Once someone sets their own, it stays.
  function aim() {
    const a = cleanAim(store.get('aim')), b = body(); if (a?.own || !b?.shared || !weighing()) return a;
    const goal = store.get('goal', 'fit'); if (a && a.goal === goal && !(a.day === today() && a.from !== nowKg())) return a;
    const kg = suggestAim(b, nowKg(), goal); if (!kg) return a;
    const fresh = { day: today(), from: nowKg(), kg, goal }; store.set('aim', fresh); return fresh;
  }

  // ---- The calendar: this week, or a whole month after a tap ----
  let month = 0, view = 'plan', full = false; // 0 is this month, -1 the one before
  let setView;
  onLang(() => {
    $('monthView').replaceChildren(); setView = pill($('monthView'), 'monthview', [['plan', t('Workouts')], ['kg', t('Weight')]], v => { view = v; drawMonth(); }); setView(view);
    $('monthDays').replaceChildren(...WEEKDAYS.map(w => { const th = make('th', '', t(w.slice(0, 3))); th.scope = 'col'; th.abbr = t(w); return th; }));
  });
  $('monthBack').onclick = () => { month--; drawMonth(); }; $('monthOn').onclick = () => { month++; drawMonth(); };
  $('monthMore').onclick = () => { full = true; drawMonth(); $('monthLess').focus({ preventScroll: true }); };
  $('monthLess').onclick = () => { full = false; month = 0; view = 'plan'; drawMonth(); $('monthMore').focus(); };
  function drawMonth() {
    if (!weighing()) view = 'plan'; $('monthView').hidden = !full || !weighing(); setView(view);
    for (const id of ['monthBack', 'monthOn', 'monthLess']) $(id).hidden = !full; $('monthMore').hidden = full;
    const now = new Date(), first = full ? new Date(now.getFullYear(), now.getMonth() + month, 1, 12) : new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getDay() + 6) % 7, 12), many = full ? new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate() : 7, rows = [], did = new Set(days()), todayKey = today(), a = aim(), s = scale(), kinds = week();
    for (const e of log()) if (!e.gone) did.add(e.day);
    $('monthName').textContent = full ? dateText(first, { month: 'long', year: 'numeric' }) : t('This week'); $('monthOn').disabled = month >= 12; $('monthBack').disabled = month <= -24;
    for (let d = 1 - (first.getDay() + 6) % 7; d <= many;) {
      const row = make('tr');
      for (let i = 0; i < 7; i++, d++) {
        const cell = row.insertCell(); if (d < 1 || d > many) continue;
        const k = dayKey(new Date(first.getFullYear(), first.getMonth(), first.getDate() - 1 + d, 12)), done = did.has(k), later = k >= todayKey, kind = DAYS[kinds[i]], kg = kgOn(s, k), target = later ? aimOn(a, k) : null;
        const word = view === 'kg' ? kg ? String(kg) : target ? String(target) : '' : later && !done ? t(SHORT[kinds[i]]) : '';
        const b = make('button', ['date', done && 'on', k === todayKey && 'today', view === 'kg' && kg && 'weighed', later && kinds[i] === 'rest' && 'off'].filter(Boolean).join(' '), make('b', '', String(dateOf(k).getDate())), make('span', '', word));
        const say = [long(k)]; if (done) say.push(t('workout done')); else if (later) say.push(t(kind.name)); if (kg) say.push(t('weighed {kg} kilos', { kg })); else if (target && view === 'kg') say.push(t('target {kg} kilos', { kg: target }));
        b.type = 'button'; b.dataset.day = k; b.setAttribute('aria-label', say.join(', ')); if (k === todayKey) cell.setAttribute('aria-current', 'date'); b.onclick = () => openDay(k); cell.append(b);
      }
      rows.push(row);
    }
    $('monthBody').replaceChildren(...rows);
    $('monthKey').textContent = t(view === 'kg' ? a ? 'Bright numbers are what you weighed. The rest are your targets, in kg.' : 'Tap a day to add your weight.' : 'Tap a day to see or add workouts.');
  }

  // ---- One day ----
  let day = today();
  function openDay(key, focus) {
    day = key; const is = today(), later = key > is, id = dayFor(week(), dateOf(key)), hard = hardOn(id);
    $('dayName').textContent = long(key); $('dayStart').hidden = key !== is; $('dayStart').textContent = id === 'rest' ? t('Start a stretch') : t('Start {what}', { what: t(DAYS[id].name).toLowerCase() });
    $('dayPlan').hidden = key < is; $('dayPlan').replaceChildren(make('b', '', t(DAYS[id].name)), id === 'rest' ? t('Your muscles grow while you rest.') : hard.length ? t('Works your {muscles}.', { muscles: nameList(hard) }) : t('Easy on every muscle.'));
    $('dayMoves').hidden = !later || id === 'rest'; $('dayMoves').textContent = later && id !== 'rest' ? DAYS[id].moves.map(moveName).join(', ') : '';
    $('dayChange').hidden = key < is; $('dayChange').textContent = t('Change every {day}', { day: t(WEEKDAYS[(dateOf(key).getDay() + 6) % 7]) });
    $('dayLog').hidden = later; $('dayAdd').open = false; $('addForm').reset(); $('addNameAsk').hidden = true; $('addSaid').textContent = ''; $('weighSaid').textContent = ''; wrong($('weighError'), $('weighKg')); wrong($('aimError'), $('aimKg')); wrong($('addError'), $('addName'));
    const now = new Date(); $('addAt').value = key === is ? `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}` : '18:00';
    $('aimForm').hidden = true; drawDid(); drawWeight(); open($('daySheet')); if (focus) $(focus).focus();
  }
  const wrong = (box, input, text = '') => { box.textContent = text; text ? input.setAttribute('aria-invalid', 'true') : input.removeAttribute('aria-invalid'); if (text) input.focus(); return false; };

  const titleOf = e => e.move ? moveName(e.move) : e.name === 'Walk with Josh' ? t('Walk with Josh') : e.name;
  function drawDid() {
    const list = on(day), hand = days().includes(day);
    $('dayNone').hidden = !!list.length; $('dayNone').textContent = t(hand ? 'Workout done. The exercises were not saved for this day.' : 'Nothing here yet. Workouts with Josh are added by themselves.');
    $('dayDid').replaceChildren(...list.map(e => {
      const name = titleOf(e), facts = [e.sets && t(e.sets === 1 ? '{n} set' : '{n} sets', { n: e.sets }), e.reps && t('{n} reps', { n: e.reps }), !e.reps && e.secs && (e.secs < 90 ? t('{n} seconds', { n: e.secs }) : t('{min} min', { min: Math.round(e.secs / 60) })), e.kg && t('{kg} kg', { kg: e.kg })].filter(Boolean).join(', ');
      const x = make('button', 'round bin'); x.type = 'button'; x.setAttribute('aria-label', e.at ? t('Remove {name} at {time}', { name, time: e.at }) : t('Remove {name}', { name }));
      x.onclick = () => { store.set('log', joinLogs(log(), [{ id: e.id, day: e.day, gone: true }])); drawDid(); home(); $('addSaid').textContent = t('{name} is removed.', { name }); $('dayName').focus(); };
      return make('li', '', make('time', '', e.at ?? ''), make('div', '', make('b', '', name), facts, ...(e.by === 'camera' ? [make('span', 'by', t('Counted by the camera'))] : [])), x);
    }));
  }
  const other = 'other', worked = Object.entries(LIBRARY).filter(([m]) => worksOf(m)), rest = Object.entries(LIBRARY).filter(([m]) => !worksOf(m));
  onLang(() => {
  $('addMove').replaceChildren(new Option(t('Something else'), other), ...[['FitBud moves', worked], ['More exercises', rest]].map(([label, all]) => { const g = make('optgroup'); g.label = t(label); g.append(...all.map(([id]) => new Option(moveName(id), id))); return g; })); $('addMove').value = 'pushups';
  for (const o of $('addMove').options) o.defaultSelected = o.value === 'pushups';
  });
  $('addMove').onchange = () => { $('addNameAsk').hidden = $('addMove').value !== other; };
  $('addForm').onsubmit = e => {
    e.preventDefault(); wrong($('addError'), $('addName')); for (const id of ['addSets', 'addReps', 'addKg']) $(id).removeAttribute('aria-invalid');
    const mine = $('addMove').value === other; if (mine && !$('addName').value.trim()) return wrong($('addError'), $('addName'), t('Enter a name for the exercise.'));
    for (const [id, max, ask] of [['addSets', 100, 'Enter sets from 1 to {max}, or leave it empty.'], ['addReps', 1000, 'Enter reps from 1 to {max}, or leave it empty.'], ['addKg', 500, 'Enter kilos from 1 to {max}, or leave it empty.']]) { const n = number($(id)); if ($(id).value.trim() && !(n > 0 && n <= max)) return wrong($('addError'), $(id), t(ask, { max })); }
    const sets = Math.round(number($('addSets'))) || 1, each = Math.round(number($('addReps')));
    const entry = cleanEntry({ id: `h${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, day, at: $('addAt').value, ...(mine ? { name: $('addName').value } : { move: $('addMove').value }), sets, reps: each * sets, kg: number($('addKg')), by: 'hand' }); if (!entry) return wrong($('addError'), $('addName'), t('Use letters or numbers for the name.'));
    store.set('log', joinLogs(log(), [entry])); finished(day); drawDid(); home(); $('addSaid').textContent = t('{name} is added.', { name: titleOf(entry) });
    for (const id of ['addSets', 'addReps', 'addKg', 'addName']) $(id).value = ''; $('addMove').focus();
  };
  // A mistake stops being marked as soon as it is being mended.
  for (const id of ['addName', 'addSets', 'addReps', 'addKg', 'weighKg', 'aimKg']) $(id).oninput = () => { $(id).removeAttribute('aria-invalid'); $({ weighKg: 'weighError', aimKg: 'aimError' }[id] ?? 'addError').textContent = ''; };
  $('dayStart').onclick = () => { $('daySheet').close(); start(); };
  $('dayChange').onclick = () => { $('daySheet').close(); editWeek((dateOf(day).getDay() + 6) % 7); };

  // ---- Weight ----
  function drawWeight() {
    const is = today(), later = day > is, a = aim(), kg = kgOn(scale(), day), target = aimOn(a, day), b = body(), range = b && aimRange(b, nowKg());
    $('dayWeigh').hidden = !weighing(); $('weighForm').hidden = later; $('weighKg').value = kg ?? ''; $('weighLabel').textContent = t(day === is ? "Today's weight, kg" : 'Weight on this day, kg');
    $('dayAim').textContent = target ? later || !kg ? t('Target for this day: {target} kg.', { target }) : t('Target {target} kg, weighed {kg} kg.', { target, kg }) : later ? t('No target weight yet.') : ''; $('dayAim').hidden = !$('dayAim').textContent;
    $('aimPlan').textContent = !a ? '' : a.kg === a.from ? t('The plan is to stay around {kg} kg.', { kg: a.kg }) : t(a.kg < a.from ? 'The plan is {kg} kg by {date}, at half a kilo a week.' : 'The plan is {kg} kg by {date}, at a quarter of a kilo a week.', { kg: a.kg, date: brief(aimDay(a)) });
    $('setAim').hidden = !range; $('setAim').textContent = t(a ? 'Change my target' : 'Set a target weight');
  }
  $('weighForm').onsubmit = e => {
    e.preventDefault(); const input = $('weighKg'), kg = number(input), had = kgOn(scale(), day); wrong($('weighError'), input); $('weighSaid').textContent = '';
    if (!input.value.trim() && had) { store.set('scale', { ...scale(), [day]: [0, Date.now()] }); drawWeight(); home(); $('weighSaid').textContent = t('The weight for this day is removed.'); return; }
    if (!within('weight', kg)) return wrong($('weighError'), input, t('Enter a weight from 25 to 250 kg.'));
    store.set('scale', joinScales1(kg)); const b = body(); if (b && lastWeight(scale(), today()).day === day) store.set('body', { ...b, weight: kgOn(scale(), day) });
    drawWeight(); home(); $('weighSaid').textContent = t(word());
  };
  const joinScales1 = kg => ({ ...scale(), [day]: [Math.round(kg * 10) / 10, Date.now()] });
  // Kind and calm: one number means little, so only a real pattern gets a warning.
  function word() {
    const b = body(), kg = kgOn(scale(), day), target = aimOn(aim(), day);
    if (tooFast(scale(), today())) return "Saved. You're losing more than a kilo a week, which is fast. Eat enough, and talk to a doctor if you didn't plan it.";
    if (b && !(b.age < 18) && kg < aimRange({ height: b.height }, kg)[0] && !(kg >= nowKg() + 0.1)) return 'Saved. This is under the healthy range for your height. Please talk to a doctor before you lose more.';
    return target && Math.abs(kg - target) >= 1 ? 'Saved. Weight moves a kilo or two with water and food, so look at the month and not at one day.' : 'Saved.';
  }
  $('setAim').onclick = () => {
    const [lo, hi] = aimRange(body(), nowKg()); $('aimForm').hidden = false; $('aimKg').value = aim()?.kg ?? suggestAim(body(), nowKg(), store.get('goal', 'fit'));
    $('aimNote').textContent = t("Pick from {lo} to {hi} kg. Below {lo} kg isn't healthy for your height, so FitBud won't plan for it.", { lo, hi }); wrong($('aimError'), $('aimKg')); $('aimKg').focus();
  };
  $('aimForm').onsubmit = e => {
    e.preventDefault(); const [lo, hi] = aimRange(body(), nowKg()), kg = Math.round(number($('aimKg')) * 10) / 10; wrong($('aimError'), $('aimKg'));
    if (!(kg >= lo && kg <= hi)) return wrong($('aimError'), $('aimKg'), t('Enter a target from {lo} to {hi} kg.', { lo, hi }));
    store.set('aim', { day: today(), from: nowKg(), kg, own: true }); $('aimForm').hidden = true; drawWeight(); home(); $('weighSaid').textContent = t('Your target is saved.'); $('setAim').focus();
  };
  $('noScale').onclick = () => { store.set('noscale', true); $('daySheet').close(); home(); toast(t('Weight is hidden. You can turn it on again under Me.')); };
  $('scaleOn').onclick = () => { store.set('noscale', false); home(); toast(t('Weight is back in your calendar.')); };
  $('weighNow').onclick = () => openDay(today(), 'weighKg'); $('weighLater').onclick = () => { store.set('snoozed', today()); drawHome(); $('monthName').tabIndex = -1; $('monthName').focus({ preventScroll: true }); };

  // ---- Muscles ----
  const lastWeek = () => { const to = today(), from = shift(to, -6); return log().filter(e => !e.gone && e.day >= from && e.day <= to); };
  const sets = n => t('{n} of {all} sets in the last 7 days', { n: Number.isInteger(n) ? n : n.toFixed(1), all: WEEK_SETS });
  function when(id) { const n = nextFor(id, week()); return !n && id !== 'biceps' ? t('Not in your week. You can add it by changing a day in the calendar.') : !n ? t("Not in your week. FitBud's moves need no equipment, and this muscle needs something to pull.") : t('Next: {what}, {day}.', { what: t(DAYS[n.id].name).toLowerCase(), day: n.away === 0 ? t('today') : n.away === 1 ? t('tomorrow') : dateText(dateOf(shift(today(), n.away)), { weekday: 'long' }) }); }
  const about = (id, had, note = '') => make('details', 'muscle', make('summary', '', make('span', '', make('b', '', t(MUSCLES[id].name)), note || sets(had[id]))), make('p', '', make('i', '', MUSCLES[id].latin), `. ${t(MUSCLES[id].does)}`), make('p', '', make('b', '', t('To grow it:') + ' '), t(MUSCLES[id].grow)), make('p', 'next', when(id)));
  // move: what is being done now, or nothing for the whole week.
  function openMuscles(move) {
    const had = setsFor(lastWeek()), w = worksOf(move), ids = Object.keys(MUSCLES), level = w ? id => w.main.includes(id) ? 'main' : w.also.includes(id) ? 'also' : '' : id => had[id] >= WEEK_SETS / 2 ? 'main' : had[id] > 0 ? 'also' : '';
    const busy = w ? [...w.main, ...w.also] : ids.filter(id => had[id] > 0), idle = ids.filter(id => !busy.includes(id));
    $('muscleTitle').textContent = w ? moveName(move) : t('Your muscles this week');
    $('muscleBody').replaceChildren(
      make('div', 'maps', make('figure', '', map('front', level), make('figcaption', '', t('Front view'))), make('figure', '', map('back', level), make('figcaption', '', t('Back view'))), make('ul', 'key', make('li', 'main', t(w ? 'Does most of the work' : '5 sets or more')), make('li', 'also', t(w ? 'Helps' : 'Under 5 sets')), make('li', '', t(w ? 'Not working' : 'Not worked yet')))),
      ...(busy.length ? [make('h3', '', t(w ? w.easy === 'stretch' ? 'Stretching now' : 'Working now' : 'Worked in the last 7 days')), ...busy.map(id => about(id, had, w ? t(w.main.includes(id) ? 'Does most of the work' : 'Helps') : ''))] : []),
      ...(idle.length ? [make('h3', '', t(w ? 'Not worked by this move' : 'Not worked yet')), ...idle.map(id => about(id, had, when(id)))] : []),
      make('h3', '', t('How a muscle grows')), make('ul', 'science', ...GROWTH.map(([title, text]) => make('li', '', make('b', '', t(title)), t(text)))), links(SOURCES),
      make('p', 'small', t('General information, not medical advice.')));
    open($('muscleSheet'));
  }
  $('muscleMore').onclick = () => openMuscles();

  // ---- Not too much ----
  function care(title, kids, choices) { $('careTitle').textContent = title; $('careBody').replaceChildren(...kids); $('careChoices').replaceChildren(...choices.map(([text, cls, act]) => { const b = make('button', cls, text); b.type = 'button'; b.onclick = () => { $('careSheet').close(); act?.(); }; return b; })); open($('careSheet')); }
  function warn({ why, muscles }, stretch, go) {
    care(t(why === 'today' ? "You've trained today" : 'Give those muscles a day'), [make('p', '', why === 'today' ? t('Muscles grow while they rest, and most strains come from doing too much, too soon. A gentle stretch is plenty now.') : t('You worked your {muscles} hard yesterday, and this workout does it again. One full day off helps them grow and keeps you from a strain.', { muscles: nameList(muscles) }))],
      [[t('Do a gentle stretch'), 'main', stretch], [t('Start it anyway'), 'line', go], [t('Not now'), 'text']]);
  }
  function sore(stretch) {
    const list = (...items) => make('ul', 'science', ...items.map(i => make('li', '', t(i))));
    care(t('Sore or in pain?'), [
      make('h3', '', t('Normal soreness')), make('p', '', t('A dull ache on both sides, a day or two after new exercise. Move gently, and let that muscle rest until it fades.')),
      make('h3', '', t('Stop, it may be a strain')), list('Sudden or sharp pain in one spot', 'Swelling, bruising or cramping', "Weakness, or you can't use it normally"), make('p', '', t("Rest it for two or three days, with ice for up to 20 minutes at a time and no heat or massage. See a doctor if it's very painful, getting worse or not improving.")),
      make('h3', '', t('Get medical help now')), list('Dark urine, the colour of tea or cola', 'Muscle pain or weakness far worse than you expected', 'You heard a crack, or the part looks out of shape, numb or blue'), links(CARE_SOURCES)],
    [[t("It's only soreness, stretch gently"), 'line', stretch], [t('Rest today'), 'text']]);
  }

  // ---- The rest of the home screen ----
  function drawHome() {
    drawMonth();
    $('weighNudge').hidden = !weighing() || !weighDue(scale(), aim(), store.get('snoozed'), today()); $('scaleOn').hidden = weighing();
    const clash = clashes(week())[0]; $('clash').hidden = !clash; if (clash) $('clashText').textContent = t('{day} and {next} both work your {muscles} hard. A day off in between helps them grow and avoids strains.', { day: t(WEEKDAYS[clash.before]), next: t(WEEKDAYS[clash.day]), muscles: nameList(clash.muscles) });
    const had = setsFor(lastWeek()), level = id => had[id] >= WEEK_SETS / 2 ? 'main' : had[id] > 0 ? 'also' : '', none = Object.keys(MUSCLES).filter(id => !had[id] && nextFor(id, week()));
    draw($('mapFront'), 'front', level); draw($('mapBack'), 'back', level);
    $('muscleText').textContent = none.length === 0 ? t('Every muscle in your plan has had some work in the last 7 days.') : none.length > 8 ? t('Your muscles light up here as you work them.') : t('Not worked in the last 7 days: {muscles}.', { muscles: nameList(none) });
  }
  $('spaceOut').onclick = () => { setWeek(spaceOut(week())); home(); toast(t('Your week now has a day off between hard days.')); };
  return { draw: drawHome, openDay, openMuscles, warn, sore, on, mini: (svg, move) => { const w = worksOf(move); if (w) draw(svg, sideOf(w), id => w.main.includes(id) ? 'main' : w.also.includes(id) ? 'also' : ''); } };
}
