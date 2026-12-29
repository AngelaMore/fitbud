import './door.js';
import { hasFigure, mountFigure } from './figure.js';
import { AREAS, LIBRARY, searchLibrary } from './library.js';
import { LIMITS, checkPlan, count, isOpen, personName, planMinutes } from './plan.js';

const $ = id => document.getElementById(id);
// Text always goes in as text, never as HTML, so nothing typed into a plan can run as code.
function el(tag, props = {}, ...kids) { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k !== null && k !== '')); return e; }
let saved = ''; try { saved = localStorage.getItem('physio.key') || ''; } catch {}
let key = location.hash.slice(1) || saved, people = [], openId = null, editing = null, items = [], connected = false;

function show(id) { for (const s of document.querySelectorAll('section')) s.hidden = s.id !== id; scrollTo(0, 0); }
async function api(method, path = '', body) {
  let r; try { r = await fetch('/api/physio' + path, { method, headers: { 'x-key': key, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body && JSON.stringify(body) }); }
  catch { throw new Error("Can't reach FitBud. Check your internet, then try again."); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'Something went wrong. Try again.'), { status: r.status });
  return j;
}
const amount = i => i.kind === 'hold' ? `${i.amount} s hold` : count(i.amount, 'rep');
const when = t => new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
const STATUS = { active: 'Exercising now', paused: 'Paused', done: 'Finished', pain: 'Stopped: pain', quit: 'Ended early' };
const latest = p => p.sessions.at(-1);
const quiet = s => isOpen(s) && Date.now() - s.updatedAt > 4 * 60000;
async function copy(text, where) { try { await navigator.clipboard.writeText(text); where.textContent = 'Copied.'; } catch { where.textContent = text; } }

// ---- People ----
function tag(s) { return s ? el('span', { className: 'tag' + (s.status === 'pain' ? ' pain' : ''), textContent: quiet(s) ? 'No updates for a while' : STATUS[s.status] }) : el('span', { textContent: 'No sessions yet' }); }
function drawPeople() {
  $('list').replaceChildren(...people.map(p => el('li', {}, el('b', { textContent: p.name }), el('p', { textContent: `${p.plan.title}, about ${count(planMinutes(p.plan.items), 'minute')}` }), tag(latest(p)),
    el('div', { className: 'tools' }, el('button', { className: 'mini', textContent: `Open ${p.name}`, onclick: () => openPerson(p.id) })))));
  $('peopleStatus').textContent = people.length ? '' : 'Nobody here yet. Add a person to build their first plan.';
}
function showPeople() { openId = null; drawPeople(); show('people'); }

// ---- One person ----
const person = () => people.find(p => p.id === openId);
function openPerson(id) { openId = id; $('copied').textContent = ''; drawPerson(); show('person'); }
function describe(s, i) {
  const it = s.items[i], r = s.results[i], sets = r.sets.length ? r.sets.map(n => it.kind === 'hold' ? `${n} s` : n).join(', ') : 'nothing';
  const at = (s.status === 'pain' || s.status === 'quit') && s.item === i;
  return el('li', {}, el('b', { textContent: it.name }), el('p', { textContent: `Did ${sets}. Plan: ${it.sets} × ${amount(it)}.` }),
    r.skipped ? el('span', { className: 'tag', textContent: 'Skipped' }) : '', at && s.status === 'pain' ? el('span', { className: 'tag pain', textContent: 'Pain here' }) : '');
}
function drawPerson() {
  const p = person(); if (!p) return showPeople();
  $('personName').textContent = p.name; $('planName').textContent = p.plan.title;
  $('planItems').replaceChildren(...p.plan.items.map(i => el('li', {}, el('b', { textContent: i.name }), el('p', { textContent: `${i.sets} × ${amount(i)}, rest ${i.rest} s` }), i.how ? el('p', { textContent: i.how }) : '', i.note ? el('p', { textContent: `Note: ${i.note}` }) : '')));
  drawLive(); drawHistory();
}
function drawLive() {
  const s = latest(person()), box = $('live'); box.className = 'live' + (s?.status === 'pain' ? ' pain' : '');
  const lost = connected ? '' : el('p', { textContent: 'Live view is reconnecting. This may be out of date.' });
  if (!s) return box.replaceChildren(el('p', { textContent: 'No sessions yet. Send this person their link.' }), lost);
  const it = s.items[s.item], doneSets = s.results.reduce((a, r) => a + r.sets.length, 0), all = s.items.reduce((a, i) => a + i.sets, 0), skipped = s.results.filter(r => r.skipped).length;
  const rows = [el('b', { textContent: STATUS[s.status] })];
  if (isOpen(s)) rows.push(el('div', { className: 'n', textContent: it.name }),
    el('p', { className: 'big', textContent: s.phase === 'rest' ? `Resting before set ${s.set} of ${it.sets}` : `Set ${s.set} of ${it.sets}` + (it.kind === 'hold' ? `, holding ${it.amount} seconds` : `, rep ${s.reps} of ${it.amount}`) }));
  else if (s.status === 'pain') rows.push(el('div', { className: 'n', textContent: it.name }), el('p', { textContent: `Said it hurts during set ${s.set}. Josh stopped the session and asked them to contact you.` }));
  rows.push(el('p', { textContent: `${doneSets} of ${all} sets logged, ${skipped} skipped. Last update ${when(s.updatedAt)}.` }));
  if (quiet(s)) rows.push(el('p', { textContent: 'No updates for a few minutes. They may have lost their connection or put the phone away.' }));
  box.replaceChildren(...rows, lost);
}
function drawHistory() {
  const past = person().sessions.filter(s => !isOpen(s)).reverse(), wasOpen = new Set([...$('history').querySelectorAll('details[open]')].map(d => d.dataset.id));
  $('history').replaceChildren(...(past.length ? past.map(s => {
    const d = el('details', { open: wasOpen.has(s.id) }, el('summary', {}, `${when(s.startedAt)} `, tag(s)), el('p', { textContent: `${s.title}, ${Math.max(1, Math.round((s.endedAt - s.startedAt) / 60000))} min` }), el('ol', { className: 'cards' }, ...s.items.map((_, i) => describe(s, i))));
    d.dataset.id = s.id; return el('li', {}, d);
  }) : [el('li', { textContent: 'Finished sessions will be kept here.' })]));
}

// ---- Live updates: one long answer that the server keeps adding lines to ----
async function follow() {
  for (;;) {
    try {
      const r = await fetch('/api/physio/live', { headers: { 'x-key': key } }); if (!r.ok) throw new Error(r.status);
      ({ people } = await api('GET')); connected = true; refresh(); // catch up on anything missed while away
      const reader = r.body.pipeThrough(new TextDecoderStream()).getReader(); let rest = '';
      for (;;) {
        const { value, done } = await reader.read(); if (done) break;
        const lines = (rest + value).split('\n'); rest = lines.pop();
        for (const line of lines) { const m = JSON.parse(line); if (m.session) hear(m); }
      }
    } catch {}
    connected = false; refresh(); await new Promise(r => setTimeout(r, 2000));
  }
}
function hear({ person: id, session }) {
  const p = people.find(p => p.id === id); if (!p) return;
  const i = p.sessions.findIndex(s => s.id === session.id);
  if (i < 0) p.sessions.push(session); else if (session.n >= p.sessions[i].n) p.sessions[i] = session;
  if (!$('person').hidden && openId === id) { drawLive(); if (!isOpen(session)) drawHistory(); } else refresh();
}
function refresh() { if (!$('people').hidden) drawPeople(); if (!$('person').hidden && person()) drawPerson(); }
setInterval(() => { if (!$('people').hidden) drawPeople(); if (!$('person').hidden && person()) drawLive(); }, 30000);

// ---- Building a plan ----
function edit(p) {
  editing = p?.id ?? null; items = structuredClone(p?.plan.items ?? []);
  $('editTitle').textContent = p ? 'Change plan' : 'New plan'; $('name').value = p?.name ?? ''; $('planTitle').value = p?.plan.title ?? ''; $('planNote').value = p?.plan.note ?? '';
  for (const id of ['search', 'ownName', 'ownHow']) $(id).value = ''; $('editError').textContent = $('ownError').textContent = $('paperStatus').textContent = $('paperError').textContent = '';
  reading++; $('pickPhoto').disabled = false; $('checkedRow').hidden = true; $('checked').checked = false;
  drawLibrary(); drawChosen(); show('edit');
}
function drawLibrary() {
  const ids = searchLibrary($('search').value, $('area').value, $('gentle').checked);
  $('found').textContent = ids.length ? count(ids.length, 'exercise') : 'No match. Try another word, or add your own exercise below.';
  const picture = id => { const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('aria-hidden', 'true'); svg.classList.add('pose'); mountFigure(svg, { still: true }).set(id); return svg; };
  $('library').replaceChildren(...ids.map(id => { const e = LIBRARY[id]; return el('li', {}, ...(hasFigure(id) ? [picture(id)] : []), el('div', {}, el('b', { textContent: e.name.en }), el('p', { className: 'small', textContent: `${AREAS[e.area]}${e.gentle ? ', gentle' : ''}. ${e.how.en}` })),
    el('button', { className: 'mini', textContent: 'Add', ariaLabel: `Add ${e.name.en}`, onclick: () => put({ ex: id, name: e.name.en, how: '', kind: e.kind, amount: e.amount }) })); }));
}
function put(it) { if (items.length >= LIMITS.items) { $('editError').textContent = `A plan can have ${LIMITS.items} exercises at most.`; return; } items.push({ sets: 2, rest: 30, note: '', ...it }); drawChosen(); }
// A photo of a paper plan. It is made smaller here first. Numbers that the paper doesn't give stay empty for the physio to fill in.
let reading = 0;
async function smaller(file) {
  let pic; try { pic = await createImageBitmap(file); } catch { throw new Error("That file isn't a photo this browser can open. Choose a JPEG or PNG."); }
  const by = Math.min(1, 2200 / Math.max(pic.width, pic.height)), c = el('canvas', { width: Math.max(1, Math.round(pic.width * by)), height: Math.max(1, Math.round(pic.height * by)) }), g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(pic, 0, 0, c.width, c.height); pic.close();
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error("That photo couldn't be opened. Try another one.")), 'image/jpeg', 0.85));
}
$('pickPhoto').onclick = () => $('photo').click();
$('photo').onchange = async () => {
  const file = $('photo').files[0]; $('photo').value = ''; if (!file) return;
  const mine = ++reading, current = () => mine === reading && !$('edit').hidden;
  $('paperError').textContent = ''; $('paperStatus').textContent = 'Reading the plan. This can take up to a minute.'; $('pickPhoto').disabled = true;
  try {
    const body = await smaller(file);
    let r; try { r = await fetch('/api/physio/read?lang=' + $('paperLang').value, { method: 'POST', headers: { 'x-key': key, 'content-type': 'image/jpeg' }, body }); } catch { throw new Error("Can't reach FitBud. Check your internet, then try again."); }
    const plan = await r.json().catch(() => ({})); if (!r.ok) throw new Error(plan.error || "The photo couldn't be read. Try again.");
    if (!current()) return;
    const room = LIMITS.items - items.length, added = plan.items.slice(0, room), left = plan.more + plan.items.length - added.length;
    items.push(...added.map(i => ({ ...i, amount: i.amount ?? NaN, sets: i.sets ?? NaN, rest: i.rest ?? 30, paper: true })));
    if (!$('planTitle').value) $('planTitle').value = plan.title; if (!$('planNote').value) $('planNote').value = plan.note;
    $('checkedRow').hidden = false; $('checked').checked = false; drawChosen();
    $('paperStatus').textContent = `Found ${count(added.length, 'exercise')}. Check each one against the paper and fill in anything empty. Rest is set to 30 seconds where the paper doesn't say.${left ? ` ${count(left, 'exercise')} didn't fit, because a plan can have ${LIMITS.items}.` : ''}`;
  } catch (e) { if (current()) { $('paperStatus').textContent = ''; $('paperError').textContent = e.message; } }
  if (mine === reading) $('pickPhoto').disabled = false;
};
function drawTime() {
  $('editError').textContent = '';
  const ok = items.length && items.every(i => [i.amount, i.sets, i.rest].every(Number.isFinite));
  $('time').textContent = !items.length ? 'Add exercises from the library, or write your own.' : ok ? `${count(items.length, 'exercise')}, about ${count(planMinutes(items), 'minute')} with rests.` : 'Fill in every number to see the time.';
}
function drawChosen() {
  drawTime();
  $('chosen').replaceChildren(...items.map((it, i) => {
    const number = (label, field, min, max) => el('label', { className: 'field' }, label, el('input', { type: 'number', inputMode: 'numeric', min, max, value: Number.isFinite(it[field]) ? it[field] : '', oninput: e => { it[field] = e.target.value === '' ? NaN : Number(e.target.value); drawTime(); } }));
    const kind = el('select', { onchange: e => { it.kind = e.target.value; it.amount = it.kind === 'hold' ? 20 : 10; drawChosen(); } }, new Option('Reps', 'reps', false, it.kind === 'reps'), new Option('Hold', 'hold', false, it.kind === 'hold'));
    const move = by => { [items[i], items[i + by]] = [items[i + by], items[i]]; drawChosen(); };
    return el('li', {}, el('b', { textContent: it.name }), it.unsure ? el('p', { className: 'small', textContent: 'Hard to read in the photo. Check this one carefully.' }) : '',
      it.paper && !it.ex ? el('label', { className: 'field' }, 'Instructions, read aloud by Josh', el('textarea', { value: it.how, maxLength: 300, oninput: e => { it.how = e.target.value; } })) : it.how ? el('p', { className: 'small', textContent: it.how }) : '',
      el('div', { className: 'fields' }, el('label', { className: 'field' }, 'Count by', kind), it.kind === 'hold' ? number('Seconds to hold', 'amount', 3, LIMITS.hold) : number('Reps', 'amount', 1, LIMITS.reps), number('Sets', 'sets', 1, LIMITS.sets), number('Rest, seconds', 'rest', 0, LIMITS.rest)),
      el('label', { className: 'field' }, 'Note, read aloud (optional)', el('input', { value: it.note, maxLength: 200, oninput: e => { it.note = e.target.value; } })),
      el('div', { className: 'tools' }, el('button', { className: 'mini', textContent: 'Move up', disabled: !i, onclick: () => move(-1) }), el('button', { className: 'mini', textContent: 'Move down', disabled: i === items.length - 1, onclick: () => move(1) }), el('button', { className: 'mini', textContent: 'Take out', onclick: () => { items.splice(i, 1); drawChosen(); } })));
  }));
}
$('addOwn').onclick = () => {
  const name = $('ownName').value.trim(), how = $('ownHow').value.trim();
  $('ownError').textContent = !name ? 'Give your exercise a name.' : !how ? 'Write the instructions Josh should read out.' : '';
  if (!name || !how) return;
  put({ ex: null, name, how, kind: 'reps', amount: 10 }); $('ownName').value = $('ownHow').value = '';
};
$('save').onclick = async () => {
  $('editError').textContent = '';
  try {
    const body = { name: personName($('name').value), plan: checkPlan({ title: $('planTitle').value, note: $('planNote').value, items }) };
    if (!$('checkedRow').hidden && items.some(i => i.paper) && !$('checked').checked) throw new Error('Check the exercises against the paper, then tick the box above.');
    $('save').disabled = true;
    const p = await api(editing ? 'PUT' : 'POST', '/people' + (editing ? '/' + editing : ''), body);
    people = editing ? people.map(x => x.id === p.id ? p : x) : [...people.filter(x => x.id !== p.id), p]; openPerson(p.id);
  } catch (e) { $('editError').textContent = e.message; }
  $('save').disabled = false;
};

// ---- Buttons ----
$('area').append(...Object.entries(AREAS).map(([id, n]) => new Option(n, id)));
$('search').oninput = $('area').onchange = $('gentle').onchange = drawLibrary;
$('add').onclick = () => edit(); $('change').onclick = () => edit(person()); $('cancel').onclick = () => editing ? openPerson(editing) : showPeople(); $('toPeople').onclick = showPeople;
$('copyMine').onclick = () => copy(`${location.origin}/physio.html#${key}`, $('peopleStatus'));
$('copyTheirs').onclick = () => copy(`${location.origin}/plan.html#${person().key}`, $('copied'));
$('remove').onclick = async () => {
  const p = person(); if (!confirm(`Delete ${p.name}, their plan and all their past sessions? This can't be undone.`)) return;
  try { await api('DELETE', '/people/' + p.id); people = people.filter(x => x.id !== p.id); showPeople(); } catch (e) { $('copied').textContent = e.message; }
};
$('create').onclick = async () => { try { ({ key } = await api('POST', '', {})); enter(); } catch (e) { $('welcomeError').textContent = e.message; } };
addEventListener('hashchange', () => { if (location.hash.slice(1) !== key) location.reload(); });

async function enter() {
  try { ({ people } = await api('GET')); }
  catch (e) { $('welcomeError').textContent = e.message + (e.status === 404 ? ' You can create a new page.' : ''); return show('welcome'); }
  try { localStorage.setItem('physio.key', key); } catch {}
  history.replaceState(null, '', '#' + key); showPeople(); follow();
}
if (key) enter(); else show('welcome');
