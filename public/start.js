// The first pages, in order: log in, about you and your BMI, your goal, and the ten exercises for it. Before them comes the opening page.
import { BANDS, GOALS, LIMITS, goalWord, readBody, toCm, within } from './goals.js';
import { cleanName } from './chat-lines.js';
import { LIBRARY } from './library.js';
import { hasFigure, mountFigure } from './figure.js';
import { setBig } from './josh.js';

const $ = id => document.getElementById(id);
const make = (tag, cls, ...kids) => { const e = document.createElement(tag); e.className = cls; e.append(...kids); return e; };
const picture = move => { const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('aria-hidden', 'true'); mountFigure(svg, { still: true }).set(move); return svg; };

export function mountStart({ store, account, show, home, toast, reread, lang, go, pick }) {
  const bad = (box, input, text) => { box.textContent = text; input?.setAttribute('aria-invalid', 'true'); return false; };
  const fine = (box, ...inputs) => { box.textContent = ''; for (const i of inputs) i.removeAttribute('aria-invalid'); return true; };
  const number = id => { const t = $(id).value.trim().replace(',', '.'); return t === '' ? NaN : Number(t); };

  // ---- Log in ----
  const email = $('email'), password = $('password'), wrong = $('loginError'); let joining = true, busy = false;
  function mode(join) {
    joining = join; fine(wrong, email, password);
    $('loginTitle').textContent = join ? 'Create your account' : 'Welcome back'; $('loginGo').textContent = join ? 'Create account' : 'Log in';
    $('loginSwap').textContent = join ? 'I have an account' : 'Create an account'; $('passwordLabel').textContent = join ? 'Password, 8 characters or more' : 'Password';
    password.autocomplete = join ? 'new-password' : 'current-password';
  }
  const emailOk = () => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()) || bad(wrong, email, 'Check the email address. It should look like name@example.com.');
  const passwordOk = () => password.value.length >= 8 || bad(wrong, password, 'Passwords have 8 characters or more.');
  email.onblur = () => { if (email.value) emailOk(); }; password.onblur = () => { if (password.value && !email.hasAttribute('aria-invalid')) passwordOk(); };
  for (const i of [email, password]) i.oninput = () => { if (i.hasAttribute('aria-invalid')) fine(wrong, i); };
  $('peek').onclick = () => { const on = password.type === 'password'; password.type = on ? 'text' : 'password'; $('peek').textContent = on ? 'Hide' : 'Show'; $('peek').setAttribute('aria-pressed', on); };
  $('loginSwap').onclick = () => mode(!joining);
  $('loginForm').onsubmit = async e => {
    e.preventDefault(); if (busy) return; fine(wrong, email, password);
    if (!emailOk()) return email.focus(); if (!passwordOk()) return password.focus();
    const join = joining, label = $('loginGo').textContent; busy = true; $('loginGo').textContent = join ? 'Creating your account' : 'Logging in'; $('loginGo').setAttribute('aria-busy', 'true');
    try {
      const data = await account[join ? 'join' : 'login'](email.value.trim(), password.value);
      password.value = ''; reread(); if ($('login').hidden) return;
      // Someone who has been here before goes straight to today.
      if (store.get('met') || data?.goal || data?.days?.length) { store.set('met', true); home(); toast(join ? 'Your account is ready.' : 'Welcome back.'); } else { store.set('hello', true); about(); }
    } catch (err) { bad(wrong, err.status === 400 || err.status === 401 || err.status === 409 ? email : null, err.message); if (err.status === 409) { const said = err.message; mode(false); bad(wrong, null, said); password.focus(); } else $('loginGo').textContent = label; }
    finally { busy = false; $('loginGo').removeAttribute('aria-busy'); }
  };
  $('meetLang').onchange = () => lang($('meetLang').value); // and lang() with nothing gives the current one
  const first = () => { const met = !!store.get('met'); for (const s of document.querySelectorAll('.steps')) s.hidden = met; return !met; };
  function hi() { show('hi'); }
  $('hiGo').onclick = () => login(true); $('hiLogin').onclick = () => login(false); $('hiGuest').onclick = () => { store.set('hello', true); about(); };
  $('loginBack').onclick = () => store.get('met') ? home() : hi();
  function login(join = false) { first(); mode(join); $('meetLang').value = lang(); show('login'); }

  // ---- About you ----
  const oops = $('aboutError'), fields = ['age', 'height', 'inches', 'weight'].map($);
  let result = null;
  const body = () => { const b = store.get('body'); return b && ['age', 'height', 'weight'].every(k => within(k, b[k])) ? b : null; };
  function unit(ft) {
    const cm = ft ? number('height') : toCm(number('height'), number('inches') || 0);
    $('unit').value = ft ? 'ft' : 'cm'; $('inches').hidden = !ft; $('heightLabel').textContent = ft ? 'Height, feet and inches' : 'Height';
    $('height').setAttribute('aria-label', ft ? 'Height, feet' : 'Height, centimetres');
    if (!Number.isFinite(cm)) { $('height').value = $('inches').value = ''; return; }
    if (ft) { const all = Math.round(cm / 2.54); $('height').value = Math.floor(all / 12); $('inches').value = all % 12; } else $('height').value = Math.round(cm);
  }
  $('unit').onchange = () => { fine(oops, ...fields); const ft = $('unit').value === 'ft'; unit(ft); $('height').focus(); };
  const height = () => $('unit').value === 'cm' ? number('height') : $('inches').value.trim() && !(number('inches') >= 0 && number('inches') < 12) ? NaN : toCm(number('height'), number('inches') || 0);
  const range = { age: `an age from ${LIMITS.age.join(' to ')}`, height: () => $('unit').value === 'cm' ? `a height from ${LIMITS.height.join(' to ')} cm` : 'a height like 5 feet 6 inches', weight: `a weight from ${LIMITS.weight.join(' to ')} kg` };
  const check = (what, value) => within(what, value) || bad(oops, $(what), `Enter ${typeof range[what] === 'function' ? range[what]() : range[what]}.`);
  const values = { age: () => number('age'), height, weight: () => number('weight') };
  for (const f of fields) {
    f.oninput = () => { if (oops.textContent) fine(oops, ...fields); };
    // Feet are only complete with the inches, so that field waits until both are left.
    f.onblur = () => { const what = f.id === 'inches' ? 'height' : f.id; if (f.value && !oops.textContent && !(f.id === 'height' && $('unit').value === 'ft')) check(what, values[what]()); };
  }
  function paint() {
    const said = !!result; $('aboutAsk').hidden = said; $('aboutSay').hidden = !said; $('bmi').hidden = !said; $('about').classList.toggle('result', said); $('aboutHint').hidden = said;
    $('aboutTitle').textContent = said ? 'Your BMI' : 'About you'; $('aboutGo').textContent = said ? 'Pick my goal' : 'Work out my BMI'; $('aboutSkip').textContent = said ? 'Change my numbers' : 'Skip this';
    $('aboutSmall').textContent = said ? `BMI compares weight with height. It can't tell muscle from fat, and it isn't a diagnosis.${result.kilos ? ' Ranges are for Indian adults.' : ''}` : 'Your age, height and weight stay on this device. Josh says your name through Sarvam AI.';
    if (!said) return;
    setBig($('bmi'), result.bmi.toFixed(1)); $('bandTitle').textContent = result.title;
    $('bandText').textContent = result.text + (result.kilos && result.band !== 'good' ? ` For your height, the healthy range is ${result.kilos.join(' to ')} kg.` : '');
    // Four equal parts, so that the narrow ranges can still be seen.
    const ends = [15, ...BANDS, 35], n = Math.max(15, Math.min(34.9, result.bmi)), i = ends.findIndex((e, j) => n < ends[j + 1]);
    $('scale').hidden = !result.kilos; $('scale').style.setProperty('--at', (i + (n - ends[i]) / (ends[i + 1] - ends[i])) / 4);
  }
  $('aboutForm').onsubmit = e => {
    e.preventDefault(); if (result) return goal();
    fine(oops, ...fields); for (const what of ['age', 'height', 'weight']) if (!check(what, values[what]())) return $(what).focus();
    const b = { age: Math.floor(number('age')), height: Math.round(height()), weight: number('weight') };
    saveName(); store.set('body', b); result = readBody(b); paint(); scrollTo(0, 0); $('aboutGo').focus({ preventScroll: true });
  };
  const saveName = () => store.set('name', cleanName($('meetName').value));
  $('aboutSkip').onclick = () => { if (result) { result = null; paint(); return $('weight').focus(); } saveName(); store.get('met') ? home() : goal(); };
  function about() {
    first();
    const b = body(), ft = $('unit').value === 'ft'; $('meetName').value = store.get('name', ''); result = null; fine(oops, ...fields);
    if (b) { $('age').value = b.age; $('weight').value = b.weight; $('unit').value = 'cm'; $('height').value = b.height; unit(ft); result = readBody(b); }
    paint(); show('about');
  }

  // ---- The goal ----
  let chosen = 'fit';
  const inputs = Object.entries(GOALS).map(([id, g]) => {
    const input = document.createElement('input'); input.type = 'radio'; input.name = 'goal'; input.value = id; input.onchange = () => choose(id);
    $('goals').append(make('label', '', input, make('span', '', make('b', '', g.name), g.short), picture(g.icon))); return input;
  });
  function choose(id) { chosen = id; for (const i of inputs) i.checked = i.value === id; const b = body(); $('goalWord').textContent = goalWord(id, b && readBody(b)); }
  function goal() { first(); const b = body(), had = store.get('goal'); choose(Object.hasOwn(GOALS, had ?? '') ? had : b ? readBody(b).goal : 'fit'); show('goal'); }
  $('goalForm').onsubmit = e => { e.preventDefault(); pick(chosen); store.set('met', true); moves(); };
  $('goalSkip').onclick = () => { store.set('met', true); home(); };

  // ---- The ten exercises ----
  const fig = mountFigure($('movesFig')); let turn;
  function moves() {
    const id = store.get('goal'), g = GOALS[id]; if (!g) return goal();
    $('movesTitle').textContent = g.title; $('movesNote').textContent = g.note;
    $('ten').replaceChildren(...g.moves.map(m => make('li', '', picture(m), make('div', '', make('b', '', LIBRARY[m].name.en), LIBRARY[m].how.en))));
    let at = 1; fig.set(g.moves[at]); clearInterval(turn);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) turn = setInterval(() => { if ($('moves').hidden) return clearInterval(turn); at = (at + 1) % g.moves.length; if (hasFigure(g.moves[at])) fig.set(g.moves[at]); }, 3900);
    show('moves');
  }
  $('movesGo').onclick = () => go(store.get('goal')); $('movesGoal').onclick = goal; $('movesHome').onclick = home;
  return { hi, login, about, goal, moves };
}
