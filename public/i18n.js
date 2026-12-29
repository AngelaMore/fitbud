// The words on the screen, in the languages in words.js. The English text is the key, so a missing translation simply stays in English.
// Josh's spoken lines are not here: they are in lines.js and chat-lines.js.
import { WORDS } from './words.js';
import { FONTS, HELD, LANGS, cleanLang, code } from './langs.js';
import { aboutCoach, cleanCoach } from './coaches.js';

let at = 'en', who = 'josh';
export const screen = () => at;
// Hindi and Marathi come with words.js. The other eight have a file each in words/, fetched the first time someone picks that language.
const TWO = ['hi', 'mr'], books = {};
export async function ready(lang) {
  if (!FONTS[lang] || HELD.includes(lang) || books[lang]) return;
  if (globalThis.document) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = `https://fonts.googleapis.com/css2?family=${FONTS[lang].replaceAll(' ', '+')}:wght@500;600;700;800&display=swap`; document.head.append(l); }
  try { books[lang] = (await import(`./words/${lang}.js`)).default; } catch { /* no connection: the screens stay in English */ }
}
export const coach = () => who;
export const screenLang = lang => TWO.includes(lang) || books[lang] ? lang : 'en';
const word = text => at === 'en' || !text ? text : books[at] ? Object.hasOwn(books[at], text) ? books[at][text] : text : Object.hasOwn(WORDS, text) ? WORDS[text][TWO.indexOf(at)] : text;
// Either coach's name in the screen's letters, whoever is chosen.
export const coachName = id => aboutCoach(word('Josh'), at, id);
// t('Move {n} of {all}', { n: 2, all: 5 }). Values are put in as they are, so translate them first if they are words.
export function t(text, vals) {
  const said = aboutCoach(word(text), at, who);
  return vals ? said.replace(/\{(\w+)\}/g, (all, k) => Object.hasOwn(vals, k) ? String(vals[k]) : all) : said;
}
// Dates and lists in the screen's language. The digits stay 0 to 9, like every other number in the app.
const place = () => at === 'en' ? 'en-GB' : `${code(at)}-IN-u-nu-latn`;
// Chrome has no Odia dates or lists of its own, and would show them in English.
const MONTHS = 'ଜାନୁଆରୀ ଫେବୃଆରୀ ମାର୍ଚ୍ଚ ଅପ୍ରେଲ ମଇ ଜୁନ ଜୁଲାଇ ଅଗଷ୍ଟ ସେପ୍ଟେମ୍ବର ଅକ୍ଟୋବର ନଭେମ୍ବର ଡିସେମ୍ବର'.split(' '), DAYS = 'ରବିବାର ସୋମବାର ମଙ୍ଗଳବାର ବୁଧବାର ଗୁରୁବାର ଶୁକ୍ରବାର ଶନିବାର'.split(' ');
export const dateText = (date, how) => at !== 'od' ? date.toLocaleDateString(place(), how)
  : [how.weekday && `${DAYS[date.getDay()]},`, how.day && date.getDate(), how.month && MONTHS[date.getMonth()], how.year && date.getFullYear()].filter(Boolean).join(' ');
export const listOf = words => at !== 'od' ? new Intl.ListFormat(place()).format(words) : [words.slice(0, -1).join(', '), words.at(-1)].filter(Boolean).join(' ଓ ');

// The language of someone who hasn't chosen yet: their phone's, if FitBud has it, or else English.
export function firstLang(chosen, phone = globalThis.navigator?.languages ?? []) {
  if (chosen) return cleanLang(chosen);
  return phone.map(l => String(l).toLowerCase().split('-')[0].replace(/^or$/, 'od')).find(l => Object.hasOwn(LANGS, l)) ?? 'en';
}

// Text written in the page itself. Its English is remembered the first time, so that the language can change back and forth.
// Text the app has replaced since then is no longer in the page, so changing the old piece does nothing.
let pieces = null; const after = [];
export const onLang = f => { after.push(f); };
function collect(root) {
  const found = [], walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) { const key = n.data.trim().replace(/\s+/g, ' '); if (Object.hasOwn(WORDS, key) && !n.parentElement.closest('[translate=no]')) { const [, a, b] = n.data.match(/^(\s*)[\s\S]*?(\s*)$/); found.push(() => { n.data = a + t(key) + b; }); } }
  for (const e of root.querySelectorAll('[aria-label],[placeholder],[title]')) for (const name of ['aria-label', 'placeholder', 'title']) { const key = e.getAttribute(name); if (Object.hasOwn(WORDS, key ?? '')) found.push(() => e.setAttribute(name, t(key))); }
  return found;
}
// The attributes the app changes later (the mic button, Josh's picture, the height field) are set again by onLang or by their page.
// Call ready(lang) first, or the screens stay in English.
export function setScreen(lang) {
  const next = screenLang(lang); if (pieces && next === at) return; // nothing to redraw, such as in the middle of a workout
  pieces ??= collect(document.body); at = next;
  document.documentElement.lang = code(at); redraw();
}
function redraw() { for (const f of pieces) f(); for (const f of after) f(); }
// Every sentence about the coach follows the choice. The 3D layer reads data-coach, and hears about a change from the 'coach' event.
export function setCoach(id) {
  const next = cleanCoach(id), changed = next !== who; who = document.documentElement.dataset.coach = next;
  if (changed && pieces) redraw(); if (changed) document.dispatchEvent(new Event('coach'));
}
