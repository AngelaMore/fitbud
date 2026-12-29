// The first pages: the opening page, step 1 (name, email and password) and step 2 (gender, weight and height, with the BMI). Then comes home.
// The goal and its ten exercises open from home.
import { BANDS, GOALS, LIMITS, goalWord, readBody, toCm, within } from './goals.js';
import { cleanName } from './chat-lines.js';
import { LIBRARY } from './library.js';
import { moveName } from './easier.js';
import { onLang, screen, t } from './i18n.js';
import { LANGS, SCREEN } from './langs.js';
import { hasFigure, mountFigure } from './figure.js';
import { pill } from './ui.js';
import { setBig } from './josh.js';

const $ = id => document.getElementById(id);
const make = (tag, cls, ...kids) => { const e = document.createElement(tag); e.className = cls; e.append(...kids); return e; };
export const picture = move => { const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('aria-hidden', 'true'); mountFigure(svg, { still: true }).set(move); return svg; };

export function mountStart({ store, account, show, home, toast, reread, lang, go, pick }) {
  const bad = (box, input, text, vals) => { box.textContent = t(text, vals); input?.setAttribute('aria-invalid', 'true'); return false; };
  const fine = (box, ...inputs) => { box.textContent = ''; for (const i of inputs) i.removeAttribute('aria-invalid'); return true; };
  const number = id => { const t = $(id).value.trim().replace(',', '.'); return t === '' ? NaN : Number(t); };

  // ---- Log in ----
  const who = $('meetName'), email = $('email'), password = $('password'), wrong = $('loginError'); let joining = true, busy = false;
  function mode(join) {
    joining = join; fine(wrong, who, email, password); $('nameAsk').hidden = !join; for (const s of document.querySelectorAll('#login .steps')) s.hidden = !join || !!store.get('met');
    $('loginTitle').textContent = t(join ? 'Create your account' : 'Welcome back'); $('loginGo').textContent = t(join ? 'Create account' : 'Log in');
    $('loginSwap').textContent = t(join ? 'I have an account' : 'Create an account'); $('passwordLabel').textContent = t(join ? 'Password, 8 characters or more' : 'Password');
    password.autocomplete = join ? 'new-password' : 'current-password';
  }
  const emailOk = () => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()) || bad(wrong, email, 'Check the email address. It should look like name@example.com.');
  const passwordOk = () => password.value.length >= 8 || bad(wrong, password, 'Passwords have 8 characters or more.');
  // Not on the way to the button: a message there could move it from under the finger.
  const leaving = e => e.relatedTarget?.type === 'submit';
  email.onblur = e => { if (!leaving(e) && email.value) emailOk(); }; password.onblur = e => { if (!leaving(e) && password.value && !email.hasAttribute('aria-invalid')) passwordOk(); };
  const nameOk = () => !!cleanName(who.value) || bad(wrong, who, 'Enter your name, so Josh knows what to call you.');
  for (const i of [who, email, password]) i.oninput = () => { if (i.hasAttribute('aria-invalid')) fine(wrong, i); };
  $('peek').onclick = () => { const on = password.type === 'password'; password.type = on ? 'text' : 'password'; $('peek').textContent = t(on ? 'Hide' : 'Show'); $('peek').setAttribute('aria-pressed', on); };
  $('loginSwap').onclick = () => mode(!joining);
  $('loginForm').onsubmit = async e => {
    e.preventDefault(); if (busy) return; fine(wrong, who, email, password);
    if (joining && !nameOk()) return who.focus(); if (!emailOk()) return email.focus(); if (!passwordOk()) return password.focus();
    const join = joining, label = $('loginGo').textContent; busy = true; $('loginGo').textContent = t(join ? 'Creating your account' : 'Logging in'); $('loginGo').setAttribute('aria-busy', 'true');
    try {
      if (join) store.set('name', cleanName(who.value));
      const data = await account[join ? 'join' : 'login'](email.value.trim(), password.value);
      password.value = ''; reread(); if ($('login').hidden) return;
      // Someone who has been here before goes straight to today.
      if (store.get('met') || data?.body || data?.goal || data?.days?.length) { store.set('met', true); home(); toast(t(join ? 'Your account is ready.' : 'Welcome back.')); } else { store.set('hello', true); about(); }
    } catch (err) { bad(wrong, err.status === 400 || err.status === 401 || err.status === 409 ? email : null, err.message); if (err.status === 409) { const said = err.message; mode(false); bad(wrong, null, said); password.focus(); } else $('loginGo').textContent = label; }
    finally { busy = false; $('loginGo').removeAttribute('aria-busy'); }
  };
  $('meetLang').onchange = () => { lang($('meetLang').value); mode(joining); }; // and lang() with nothing gives the current one
  const first = () => { const met = !!store.get('met'); for (const s of document.querySelectorAll('.steps')) s.hidden = met; return !met; };
  let setHi; onLang(() => { $('hiLang').replaceChildren(); setHi = pill($('hiLang'), 'hiLang', SCREEN.map(id => [id, LANGS[id][1]]), v => lang(v)); setHi(screen()); $('hiLang').querySelectorAll('span').forEach((s, i) => { s.lang = SCREEN[i]; }); });
  function hi() { setHi(screen()); show('hi'); }
  $('hiGo').onclick = () => login(true); $('hiLogin').onclick = () => login(false); $('hiGuest').onclick = () => { store.set('hello', true); about(); };
  $('loginBack').onclick = () => store.get('met') ? home() : hi();
  function login(join = false) { first(); who.value = store.get('name', ''); mode(join); $('meetLang').value = lang(); show('login'); }

  // ---- About you ----
  // The BMI and the healthy range for this height follow along as the numbers are typed.
  const oops = $('aboutError'), fields = ['height', 'inches', 'weight'].map($);
  let gender = '', telling;
  let setGender; onLang(() => { $('gender').replaceChildren(); setGender = pill($('gender'), 'gender', [['male', t('Male')], ['female', t('Female')]], v => { gender = v; }); setGender(gender); });
  const body = () => { const b = store.get('body'); return b && ['height', 'weight'].every(k => within(k, b[k])) ? b : null; };
  function heightWords(ft) { $('heightLabel').textContent = t(ft ? 'Height, feet and inches' : 'Height'); $('height').setAttribute('aria-label', t(ft ? 'Height, feet' : 'Height, centimetres')); }
  function unit(ft) {
    const cm = ft ? number('height') : toCm(number('height'), number('inches') || 0);
    $('unit').value = ft ? 'ft' : 'cm'; $('inches').hidden = !ft; heightWords(ft);
    if (!Number.isFinite(cm)) { $('height').value = $('inches').value = ''; return; }
    if (ft) { const all = Math.round(cm / 2.54); $('height').value = Math.floor(all / 12); $('inches').value = all % 12; } else $('height').value = Math.round(cm);
  }
  $('unit').onchange = () => { fine(oops, ...fields); unit($('unit').value === 'ft'); paint(); $('height').focus(); };
  const height = () => $('unit').value === 'cm' ? number('height') : $('inches').value.trim() && !(number('inches') >= 0 && number('inches') < 12) ? NaN : toCm(number('height'), number('inches') || 0);
  const range = { height: () => $('unit').value === 'cm' ? 'Enter a height from {low} to {high} cm.' : 'Enter a height like 5 feet 6 inches.', weight: () => 'Enter a weight from {low} to {high} kg.' };
  const values = { height, weight: () => number('weight') };
  const check = what => within(what, values[what]()) || bad(oops, $(what), range[what](), { low: LIMITS[what][0], high: LIMITS[what][1] });
  for (const f of fields) {
    f.oninput = () => { if (oops.textContent) fine(oops, ...fields); paint(); };
    // Feet are only complete with the inches, so that field waits until both are left.
    f.onblur = e => { if (!leaving(e) && f.value && !oops.textContent && !(f.id === 'height' && $('unit').value === 'ft')) check(f.id === 'inches' ? 'height' : f.id); };
  }
  function paint(now = false) {
    const h = height(), w = number('weight'), ok = within('height', h) && within('weight', w), r = ok && readBody({ ...body(), height: Math.round(h), weight: w });
    $('bmi').hidden = !ok; $('about').classList.toggle('result', ok); $('aboutHint').hidden = ok; $('aboutTitle').textContent = t(ok ? 'Your BMI' : 'About you'); $('range').classList.toggle('empty', !ok);
    if (ok) {
      setBig($('bmi'), r.bmi.toFixed(1));
      // Four equal parts, so that the narrow ranges can still be seen.
      const ends = [15, ...BANDS, 35], n = Math.max(15, Math.min(34.9, r.bmi)), i = ends.findIndex((e, j) => n < ends[j + 1]);
      $('scale').hidden = !r.kilos; $('scale').style.setProperty('--at', (i + (n - ends[i]) / (ends[i + 1] - ends[i])) / 4);
    }
    // The words wait for a pause in the typing, so that a screen reader doesn't read out every step.
    const say = () => { $('bandTitle').textContent = ok ? r.title : t('Your healthy range'); $('bandText').textContent = ok ? (r.kilos ? t('Healthy for your height: {low} to {high} kg.', { low: r.kilos[0], high: r.kilos[1] }) + ' ' : '') + r.text : t('Fill in your weight and height to see it here.'); };
    clearTimeout(telling); if (now || !ok) say(); else telling = setTimeout(say, 500);
  }
  $('aboutForm').onsubmit = e => {
    e.preventDefault(); fine(oops, ...fields); for (const what of ['weight', 'height']) if (!check(what)) return $(what).focus();
    // shared: saved on this page, which says that the account keeps it. Numbers from before that stay on the phone.
    store.set('body', { ...(body()?.age ? { age: body().age } : {}), ...(gender ? { gender } : {}), height: Math.round(height()), weight: number('weight'), shared: true });
    const first = !store.get('met'); store.set('met', true); home(); if (!first) toast(t('Your details are saved.'));
  };
  $('aboutSkip').onclick = () => { store.set('met', true); home(); };
  function about() {
    const met = !first(), b = body(), ft = $('unit').value === 'ft'; heightWords(ft); fine(oops, ...fields); gender = b?.gender ?? ''; setGender(gender);
    if (b) { $('weight').value = b.weight; $('unit').value = 'cm'; $('height').value = b.height; unit(ft); }
    $('aboutGo').textContent = t(met ? 'Save my details' : 'Save and go to home'); $('aboutSkip').textContent = t(met ? 'Go back' : 'Skip this');
    $('aboutSmall').textContent = `${t("Ranges are for Indian adults, 18 and over. BMI can't tell muscle from fat, and it isn't a diagnosis.")} ${t(account.email ? 'Your details are saved to your account.' : 'Without an account, your details stay on this device.')}`;
    paint(true); show('about');
  }

  // ---- The goal ----
  let chosen = 'fit';
  let inputs = []; onLang(() => { $('goals').replaceChildren(); inputs = Object.entries(GOALS).map(([id, g]) => {
    const input = document.createElement('input'); input.type = 'radio'; input.name = 'goal'; input.value = id; input.onchange = () => choose(id);
    $('goals').append(make('label', '', input, make('span', '', make('b', '', t(g.name)), t(g.short)), picture(g.icon))); return input;
  }); });
  function choose(id) { chosen = id; for (const i of inputs) i.checked = i.value === id; const b = body(); $('goalWord').textContent = goalWord(id, b && readBody(b)); }
  function goal() { const b = body(), had = store.get('goal'); choose(Object.hasOwn(GOALS, had ?? '') ? had : b ? readBody(b).goal : 'fit'); show('goal'); }
  $('goalForm').onsubmit = e => { e.preventDefault(); pick(chosen); store.set('met', true); moves(); };
  $('goalSkip').onclick = () => { store.set('met', true); home(); };

  // ---- The ten exercises ----
  const fig = mountFigure($('movesFig')); let turn;
  function moves() {
    const id = store.get('goal'), g = GOALS[id]; if (!g) return goal();
    $('movesTitle').textContent = t(g.title); $('movesNote').textContent = t(g.note);
    $('ten').replaceChildren(...g.moves.map(m => make('li', '', picture(m), make('div', '', make('b', '', moveName(m)), LIBRARY[m].how[screen()]))));
    let at = 1; fig.set(g.moves[at]); clearInterval(turn);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) turn = setInterval(() => { if ($('moves').hidden) return clearInterval(turn); at = (at + 1) % g.moves.length; if (hasFigure(g.moves[at])) fig.set(g.moves[at]); }, 3900);
    show('moves');
  }
  $('movesGo').onclick = () => go(store.get('goal')); $('movesGoal').onclick = goal; $('movesHome').onclick = home;
  return { hi, login, about, goal, moves };
}
