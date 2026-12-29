// The calendar on the home screen, the sheet that opens for each day, the muscles, and the advice against overdoing it.
import { DAYS, SHORT, WEEKDAYS, clashes, dayFor, hardOn, nextFor, spaceOut } from './routines.js';
import { MOVE_NAMES } from './lines.js';
import { LIBRARY } from './library.js';
import { CARE_SOURCES, GROWTH, MUSCLES, SOURCES, WEEK_SETS, bodyMap, nameList, setsFor, sideOf, worksOf } from './muscles.js';
import { aimDay, aimOn, aimRange, cleanAim, cleanEntry, dateOf, joinLogs, kgOn, lastWeight, shift, suggestAim, tooFast, weighDue } from './log.js';
import { within } from './goals.js';
import { dayKey } from './workout.js';
import { pill } from './ui.js';
import { mountDictate } from './dictate.js';

const $ = id => document.getElementById(id);
const make = (tag, cls = '', ...kids) => { const e = document.createElement(tag); e.className = cls; e.append(...kids); return e; };
const long = key => dateOf(key).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }), brief = key => dateOf(key).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const number = input => { const t = input.value.trim().replace(',', '.'); return t === '' ? NaN : Number(t); };
const draw = (svg, side, level) => { svg.setAttribute('viewBox', '8 2 84 214'); svg.innerHTML = bodyMap(side, level); return svg; };
const map = (side, level) => { const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'bodymap'); svg.setAttribute('aria-hidden', 'true'); return draw(svg, side, level); };
const links = list => make('p', 'small sources', 'Read more: ', ...list.flatMap(([name, href], i) => { const a = make('a', '', name); a.href = href; a.target = '_blank'; a.rel = 'noopener'; return i ? [', ', a] : [a]; }), '.');
// What the button and the sheet say about a move.
export const workingLine = (move, isNext) => { const w = worksOf(move); return !w ? '' : `${w.easy === 'stretch' ? 'Stretches' : w.easy === 'warm' ? 'Warms up' : isNext ? 'Next, works' : 'Works'} your ${nameList(w.main)}`; };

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

  // ---- The month ----
  let month = 0, view = 'plan'; // 0 is this month, -1 the one before
  const setView = pill($('monthView'), 'monthview', [['plan', 'Workouts'], ['kg', 'Weight']], v => { view = v; drawMonth(); }); setView('plan');
  $('monthDays').append(...WEEKDAYS.map(w => { const th = make('th', '', w.slice(0, 3)); th.scope = 'col'; th.abbr = w; return th; }));
  $('monthBack').onclick = () => { month--; drawMonth(); }; $('monthOn').onclick = () => { month++; drawMonth(); };
  function drawMonth() {
    if (!weighing()) view = 'plan'; $('monthView').hidden = !weighing(); setView(view);
    const now = new Date(), first = new Date(now.getFullYear(), now.getMonth() + month, 1, 12), many = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate(), rows = [], did = new Set(days()), t = today(), a = aim(), s = scale(), kinds = week();
    for (const e of log()) if (!e.gone) did.add(e.day);
    $('monthName').textContent = first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }); $('monthOn').disabled = month >= 12; $('monthBack').disabled = month <= -24;
    for (let d = 1 - (first.getDay() + 6) % 7; d <= many;) {
      const row = make('tr');
      for (let i = 0; i < 7; i++, d++) {
        const cell = row.insertCell(); if (d < 1 || d > many) continue;
        const k = dayKey(new Date(first.getFullYear(), first.getMonth(), d, 12)), done = did.has(k), later = k >= t, kind = DAYS[kinds[i]], kg = kgOn(s, k), target = later ? aimOn(a, k) : null;
        const word = view === 'kg' ? kg ? String(kg) : target ? String(target) : '' : later && !done ? SHORT[kinds[i]] : '';
        const b = make('button', ['date', done && 'on', k === t && 'today', view === 'kg' && kg && 'weighed', later && kinds[i] === 'rest' && 'off'].filter(Boolean).join(' '), make('b', '', String(d)), make('span', '', word));
        const say = [long(k)]; if (done) say.push('workout done'); else if (later) say.push(kind.name); if (kg) say.push(`weighed ${kg} kilos`); else if (target && view === 'kg') say.push(`target ${target} kilos`);
        b.type = 'button'; b.dataset.day = k; b.setAttribute('aria-label', say.join(', ')); if (k === t) cell.setAttribute('aria-current', 'date'); b.onclick = () => openDay(k); cell.append(b);
      }
      rows.push(row);
    }
    $('monthBody').replaceChildren(...rows);
    $('monthKey').textContent = view === 'kg' ? a ? 'Bright numbers are what you weighed. The rest are your targets, in kg.' : 'Tap a day to add your weight.' : 'Tap a day to see or add workouts.';
  }

  // ---- One day ----
  let day = today();
  function openDay(key, focus) {
    day = key; const t = today(), later = key > t, id = dayFor(week(), dateOf(key)), hard = hardOn(id);
    $('dayName').textContent = long(key); $('dayStart').hidden = key !== t; $('dayStart').textContent = id === 'rest' ? 'Start a stretch' : `Start ${DAYS[id].name.toLowerCase()}`;
    $('dayPlan').hidden = key < t; $('dayPlan').replaceChildren(make('b', '', DAYS[id].name), id === 'rest' ? 'Your muscles grow while you rest.' : hard.length ? `Works your ${nameList(hard)}.` : 'Easy on every muscle.');
    $('dayMoves').hidden = !later || id === 'rest'; $('dayMoves').textContent = later && id !== 'rest' ? DAYS[id].moves.map(m => MOVE_NAMES[m]).join(', ') : '';
    $('dayChange').hidden = key < t; $('dayChange').textContent = `Change every ${WEEKDAYS[(dateOf(key).getDay() + 6) % 7]}`;
    dictate.stop(); $('dayLog').hidden = later; $('dayAdd').open = false; $('addForm').reset(); $('addNameAsk').hidden = true; $('addSaid').textContent = ''; $('weighSaid').textContent = ''; wrong($('weighError'), $('weighKg')); wrong($('aimError'), $('aimKg')); wrong($('addError'), $('addName'));
    const now = new Date(); $('addAt').value = key === t ? `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}` : '18:00';
    $('aimForm').hidden = true; drawDid(); drawWeight(); open($('daySheet')); if (focus) $(focus).focus();
  }
  const wrong = (box, input, text = '') => { box.textContent = text; text ? input.setAttribute('aria-invalid', 'true') : input.removeAttribute('aria-invalid'); if (text) input.focus(); return false; };

  function drawDid() {
    const list = on(day), hand = days().includes(day);
    $('dayNone').hidden = !!list.length; $('dayNone').textContent = hand ? 'Workout done. The exercises were not saved for this day.' : 'Nothing here yet. Workouts with Josh are added by themselves.';
    $('dayDid').replaceChildren(...list.map(e => {
      const name = e.move ? MOVE_NAMES[e.move] : e.name, facts = [e.sets && `${e.sets} ${e.sets === 1 ? 'set' : 'sets'}`, e.reps && `${e.reps} reps`, !e.reps && e.secs && (e.secs < 90 ? `${e.secs} seconds` : `${Math.round(e.secs / 60)} min`), e.kg && `${e.kg} kg`].filter(Boolean).join(', ');
      const x = make('button', 'round bin'); x.type = 'button'; x.setAttribute('aria-label', `Remove ${name}${e.at ? ` at ${e.at}` : ''}`);
      x.onclick = () => { store.set('log', joinLogs(log(), [{ id: e.id, day: e.day, gone: true }])); drawDid(); home(); $('addSaid').textContent = `${name} is removed.`; $('dayName').focus(); };
      return make('li', '', make('time', '', e.at ?? ''), make('div', '', make('b', '', name), facts, ...(e.by === 'camera' ? [make('span', 'by', 'Counted by the camera')] : [])), x);
    }));
  }
  const other = 'other', worked = Object.entries(LIBRARY).filter(([m]) => worksOf(m)), rest = Object.entries(LIBRARY).filter(([m]) => !worksOf(m));
  $('addMove').append(new Option('Something else', other), ...[['FitBud moves', worked], ['More exercises', rest]].map(([label, all]) => { const g = make('optgroup'); g.label = label; g.append(...all.map(([id, e]) => new Option(e.name.en, id))); return g; })); $('addMove').value = 'pushups';
  for (const o of $('addMove').options) o.defaultSelected = o.value === 'pushups';
  $('addMove').onchange = () => { $('addNameAsk').hidden = $('addMove').value !== other; };
  const dictate = mountDictate(); $('daySheet').addEventListener('close', () => dictate.stop());
  $('addForm').onsubmit = e => {
    e.preventDefault(); wrong($('addError'), $('addName')); for (const id of ['addSets', 'addReps', 'addKg', 'addSecs']) $(id).removeAttribute('aria-invalid');
    const mine = $('addMove').value === other; if (mine && !$('addName').value.trim()) return wrong($('addError'), $('addName'), 'Enter a name for the exercise.');
    for (const [id, max, what] of [['addSets', 100, 'sets'], ['addReps', 1000, 'reps'], ['addKg', 500, 'kilos'], ['addSecs', 3600, 'seconds']]) { const n = number($(id)); if ($(id).value.trim() && !(n > 0 && n <= max)) return wrong($('addError'), $(id), `Enter ${what} from 1 to ${max}, or leave it empty.`); }
    const sets = Math.round(number($('addSets'))) || 1, each = Math.round(number($('addReps')));
    const entry = cleanEntry({ id: `h${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, day, at: $('addAt').value, ...(mine ? { name: $('addName').value } : { move: $('addMove').value }), sets, reps: each * sets, secs: Math.round(number($('addSecs'))) * sets, kg: number($('addKg')), by: 'hand' }); if (!entry) return wrong($('addError'), $('addName'), 'Use letters or numbers for the name.');
    store.set('log', joinLogs(log(), [entry])); finished(day); drawDid(); home(); $('addSaid').textContent = `${entry.move ? MOVE_NAMES[entry.move] : entry.name} is added.`;
    for (const id of ['addSets', 'addReps', 'addKg', 'addName']) $(id).value = ''; $('addMove').focus(); dictate.next();
  };
  // A mistake stops being marked as soon as it is being mended.
  for (const id of ['addName', 'addSets', 'addReps', 'addKg', 'addSecs', 'weighKg', 'aimKg']) $(id).oninput = () => { $(id).removeAttribute('aria-invalid'); $({ weighKg: 'weighError', aimKg: 'aimError' }[id] ?? 'addError').textContent = ''; };
  $('dayStart').onclick = () => { $('daySheet').close(); start(); };
  $('dayChange').onclick = () => { $('daySheet').close(); editWeek((dateOf(day).getDay() + 6) % 7); };

  // ---- Weight ----
  function drawWeight() {
    const t = today(), later = day > t, a = aim(), kg = kgOn(scale(), day), target = aimOn(a, day), b = body(), range = b && aimRange(b, nowKg());
    $('dayWeigh').hidden = !weighing(); $('weighForm').hidden = later; $('weighKg').value = kg ?? ''; $('weighLabel').textContent = day === t ? "Today's weight, kg" : 'Weight on this day, kg';
    $('dayAim').textContent = target ? later || !kg ? `Target for this day: ${target} kg.` : `Target ${target} kg, weighed ${kg} kg.` : later ? 'No target weight yet.' : ''; $('dayAim').hidden = !$('dayAim').textContent;
    $('aimPlan').textContent = !a ? '' : a.kg === a.from ? `The plan is to stay around ${a.kg} kg.` : `The plan is ${a.kg} kg by ${brief(aimDay(a))}, at ${a.kg < a.from ? 'half a kilo' : 'a quarter of a kilo'} a week.`;
    $('setAim').hidden = !range; $('setAim').textContent = a ? 'Change my target' : 'Set a target weight';
  }
  $('weighForm').onsubmit = e => {
    e.preventDefault(); const input = $('weighKg'), kg = number(input), had = kgOn(scale(), day); wrong($('weighError'), input); $('weighSaid').textContent = '';
    if (!input.value.trim() && had) { store.set('scale', { ...scale(), [day]: [0, Date.now()] }); drawWeight(); home(); $('weighSaid').textContent = 'The weight for this day is removed.'; return; }
    if (!within('weight', kg)) return wrong($('weighError'), input, 'Enter a weight from 25 to 250 kg.');
    store.set('scale', joinScales1(kg)); const b = body(); if (b && lastWeight(scale(), today()).day === day) store.set('body', { ...b, weight: kgOn(scale(), day) });
    drawWeight(); home(); $('weighSaid').textContent = word();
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
    $('aimNote').textContent = `Pick from ${lo} to ${hi} kg. Below ${lo} kg isn't healthy for your height, so FitBud won't plan for it.`; wrong($('aimError'), $('aimKg')); $('aimKg').focus();
  };
  $('aimForm').onsubmit = e => {
    e.preventDefault(); const [lo, hi] = aimRange(body(), nowKg()), kg = Math.round(number($('aimKg')) * 10) / 10; wrong($('aimError'), $('aimKg'));
    if (!(kg >= lo && kg <= hi)) return wrong($('aimError'), $('aimKg'), `Enter a target from ${lo} to ${hi} kg.`);
    store.set('aim', { day: today(), from: nowKg(), kg, own: true }); $('aimForm').hidden = true; drawWeight(); home(); $('weighSaid').textContent = 'Your target is saved.'; $('setAim').focus();
  };
  $('noScale').onclick = () => { store.set('noscale', true); $('daySheet').close(); home(); toast('Weight is hidden. You can turn it on again on the home screen.'); };
  $('scaleOn').onclick = () => { store.set('noscale', false); home(); toast('Weight is back in your calendar.'); };
  $('weighNow').onclick = () => openDay(today(), 'weighKg'); $('weighLater').onclick = () => { store.set('snoozed', today()); drawHome(); $('monthName').tabIndex = -1; $('monthName').focus({ preventScroll: true }); };

  // ---- Muscles ----
  const lastWeek = () => { const t = today(), from = shift(t, -6); return log().filter(e => !e.gone && e.day >= from && e.day <= t); };
  const sets = n => `${Number.isInteger(n) ? n : n.toFixed(1)} of ${WEEK_SETS} sets`;
  function when(id) { const n = nextFor(id, week()); return !n ? "Not in your week. FitBud's moves need no equipment, and this muscle needs something to pull." : `Next: ${DAYS[n.id].name.toLowerCase()}, ${n.away === 0 ? 'today' : n.away === 1 ? 'tomorrow' : dateOf(shift(today(), n.away)).toLocaleDateString('en-GB', { weekday: 'long' })}.`; }
  const about = (id, had, note = '') => make('details', 'muscle', make('summary', '', make('span', '', make('b', '', MUSCLES[id].name), note || `${sets(had[id])} in the last 7 days`)), make('p', '', make('i', '', MUSCLES[id].latin), `. ${MUSCLES[id].does}`), make('p', '', make('b', '', 'To grow it: '), MUSCLES[id].grow), make('p', 'next', when(id)));
  // move: what is being done now, or nothing for the whole week.
  function openMuscles(move) {
    const had = setsFor(lastWeek()), w = worksOf(move), ids = Object.keys(MUSCLES), level = w ? id => w.main.includes(id) ? 'main' : w.also.includes(id) ? 'also' : '' : id => had[id] >= WEEK_SETS / 2 ? 'main' : had[id] > 0 ? 'also' : '';
    const busy = w ? [...w.main, ...w.also] : ids.filter(id => had[id] > 0), idle = ids.filter(id => !busy.includes(id));
    $('muscleTitle').textContent = w ? MOVE_NAMES[move] : 'Your muscles this week';
    $('muscleBody').replaceChildren(
      make('div', 'maps', make('figure', '', map('front', level), make('figcaption', '', 'Front')), make('figure', '', map('back', level), make('figcaption', '', 'Back')), make('ul', 'key', make('li', 'main', w ? 'Does most of the work' : '5 sets or more'), make('li', 'also', w ? 'Helps' : 'Under 5 sets'), make('li', '', w ? 'Not working' : 'Not worked yet'))),
      ...(busy.length ? [make('h3', '', w ? w.easy === 'stretch' ? 'Stretching now' : 'Working now' : 'Worked in the last 7 days'), ...busy.map(id => about(id, had, w ? w.main.includes(id) ? 'Does most of the work' : 'Helps' : ''))] : []),
      ...(idle.length ? [make('h3', '', w ? 'Not worked by this move' : 'Not worked yet'), ...idle.map(id => about(id, had, when(id)))] : []),
      make('h3', '', 'How a muscle grows'), make('ul', 'science', ...GROWTH.map(([title, text]) => make('li', '', make('b', '', title), text))), links(SOURCES),
      make('p', 'small', 'General information, not medical advice.'));
    open($('muscleSheet'));
  }
  $('muscleMore').onclick = () => openMuscles();

  // ---- Not too much ----
  function care(title, kids, choices) { $('careTitle').textContent = title; $('careBody').replaceChildren(...kids); $('careChoices').replaceChildren(...choices.map(([text, cls, act]) => { const b = make('button', cls, text); b.type = 'button'; b.onclick = () => { $('careSheet').close(); act?.(); }; return b; })); open($('careSheet')); }
  function warn({ why, muscles }, stretch, go) {
    care(why === 'today' ? "You've trained today" : 'Give those muscles a day', [make('p', '', why === 'today' ? 'Muscles grow while they rest, and most strains come from doing too much, too soon. A gentle stretch is plenty now.' : `You worked your ${nameList(muscles)} hard yesterday, and this workout does it again. One full day off helps them grow and keeps you from a strain.`)],
      [['Do a gentle stretch', 'main', stretch], ['Start it anyway', 'line', go], ['Not now', 'text']]);
  }
  function sore(stretch) {
    const list = (...items) => make('ul', 'science', ...items.map(i => make('li', '', i)));
    care('Sore or in pain?', [
      make('h3', '', 'Normal soreness'), make('p', '', 'A dull ache on both sides, a day or two after new exercise. Move gently, and let that muscle rest until it fades.'),
      make('h3', '', 'Stop, it may be a strain'), list('Sudden or sharp pain in one spot', 'Swelling, bruising or cramping', "Weakness, or you can't use it normally"), make('p', '', "Rest it for two or three days, with ice for up to 20 minutes at a time and no heat or massage. See a doctor if it's very painful, getting worse or not improving."),
      make('h3', '', 'Get medical help now'), list('Dark urine, the colour of tea or cola', 'Muscle pain or weakness far worse than you expected', 'You heard a crack, or the part looks out of shape, numb or blue'), links(CARE_SOURCES)],
    [["It's only soreness, stretch gently", 'line', stretch], ['Rest today', 'text']]);
  }

  // ---- The rest of the home screen ----
  function drawHome() {
    drawMonth();
    $('weighNudge').hidden = !weighing() || !weighDue(scale(), aim(), store.get('snoozed'), today()); $('scaleOn').hidden = weighing();
    const clash = clashes(week())[0]; $('clash').hidden = !clash; if (clash) $('clashText').textContent = `${WEEKDAYS[clash.before]} and ${WEEKDAYS[clash.day]} both work your ${nameList(clash.muscles)} hard. A day off in between helps them grow and avoids strains.`;
    const had = setsFor(lastWeek()), level = id => had[id] >= WEEK_SETS / 2 ? 'main' : had[id] > 0 ? 'also' : '', none = Object.keys(MUSCLES).filter(id => !had[id] && nextFor(id, week()));
    draw($('mapFront'), 'front', level); draw($('mapBack'), 'back', level);
    $('muscleText').textContent = none.length === 0 ? 'Every muscle in your plan has had some work in the last 7 days.' : none.length > 8 ? 'Your muscles light up here as you work them.' : `Not worked in the last 7 days: ${nameList(none)}.`;
  }
  $('spaceOut').onclick = () => { setWeek(spaceOut(week())); home(); toast('Your week now has a day off between hard days.'); };
  return { draw: drawHome, openDay, openMuscles, warn, sore, on, mini: (svg, move) => { const w = worksOf(move); if (w) draw(svg, sideOf(w), id => w.main.includes(id) ? 'main' : w.also.includes(id) ? 'also' : ''); } };
}
