// Every word on the screens and every line Josh says in Hindi and Marathi is there, with the same {parts} as the English.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WORDS } from '../public/words.js';
import { LINES } from '../public/lines.js';
import { CHAT, chatLine } from '../public/chat-lines.js';
import { LIBRARY } from '../public/library.js';
import { DAYS, SHORT, WEEKDAYS } from '../public/routines.js';
import { GROWTH, MUSCLES } from '../public/muscles.js';
import { GOALS } from '../public/goals.js';
import { readdirSync } from 'node:fs';
import { FONTS } from '../public/langs.js';
import { firstLang, t } from '../public/i18n.js';
import { isCrisis, parseCommand } from '../public/commands.js';

const read = f => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8'), DEVA = /[\u0900-\u097f]/, parts = s => (s.match(/\{\w+\}/g) ?? []).sort().join();
const has = (key, where) => assert.ok(Object.hasOwn(WORDS, key), `${where}: "${key}" is missing from words.js`);
const SAME = new Set(['FitBud', 'Fit', 'Bud', '0', '1', '3', '15:00', 'i']); // names and numbers

test('every translation is complete', () => {
  for (const [en, both] of Object.entries(WORDS)) { assert.equal(both.length, 2, en); for (const s of both) { assert.match(s, DEVA, en); assert.equal(parts(s), parts(en), en); } }
});
const SCRIPT = { bn: /[\u0980-\u09ff]/, gu: /[\u0a80-\u0aff]/, kn: /[\u0c80-\u0cff]/, ml: /[\u0d00-\u0d7f]/, od: /[\u0b00-\u0b7f]/, pa: /[\u0a00-\u0a7f]/, ta: /[\u0b80-\u0bff]/, te: /[\u0c00-\u0c7f]/ };
for (const f of readdirSync(new URL('../public/words/', import.meta.url))) test(`${f} has every word, in its own letters`, async () => {
  const lang = f.slice(0, 2), book = (await import('../public/words/' + f)).default; assert.ok(FONTS[lang]);
  for (const id of Object.values(DAYS).flatMap(d => [...(d.warm ?? []), ...(d.moves ?? []), ...(d.cool ?? [])])) for (const s of [LIBRARY[id].name.en, LIBRARY[id].how.en]) assert.match(book[s] ?? '', SCRIPT[lang], s);
  for (const en of Object.keys(WORDS)) assert.ok(book[en], `"${en}" is missing`);
  for (const [en, s] of Object.entries(book)) { assert.equal(parts(s), parts(en), en); if (!/^BMI|^[<\d]/.test(s) && s.replace(/\{\w+\}/g, '').length > 6) assert.match(s, SCRIPT[lang], en); for (const [other, re] of Object.entries(SCRIPT)) if (other !== lang) assert.doesNotMatch(s, re, en); assert.doesNotMatch(s, /[\u0900-\u0963\u0966-\u097f]/, en); }
});
test('every word in the page is translated', () => {
  const html = read('index.html'), main = html.slice(html.indexOf('<main>'), html.indexOf('</body>'));
  for (const [, s] of main.matchAll(/(?:aria-label|placeholder|title)="([^"]+)"/g)) has(s, 'index.html');
  for (const x of main.replace(/<svg[\s\S]*?<\/svg>/g, '').split(/<[^>]*>/)) { const s = x.trim().replace(/\s+/g, ' '); if (s && !SAME.has(s)) has(s, 'index.html'); }
});
test('every word the app puts on the screen is translated', () => {
  for (const f of ['app.js', 'calendar.js', 'start.js', 'goals.js', 'easier.js', 'josh.js']) for (const call of read(f).matchAll(/\b(?:t|ears|named|bad)\(((?:[^()]|\((?:[^()]|\([^()]*\))*\))*)\)/g))
    for (const [, a, b] of call[1].matchAll(/'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"/g)) { const s = (a ?? b).replace(/\\'/g, "'"); if (/^[A-Z{]\S* |^[A-Z][a-z]+\b.*[a-z.!?]$/.test(s)) has(s, f); }
  for (const d of Object.values(DAYS)) { has(d.name, 'days'); }
  for (const [id, d] of Object.entries(DAYS)) if (id !== 'rest') has((GOALS[id] ?? d).name.toLowerCase(), 'start button');
  for (const s of [...Object.values(SHORT), ...GROWTH.flat(), ...Object.values(MUSCLES).flatMap(m => [m.name, m.does, m.grow])]) has(s, 'calendar');
  for (const s of ["Saved. You're losing", 'Saved. This is under', 'Saved. Weight moves'].map(s => Object.keys(WORDS).find(k => k.startsWith(s)))) assert.ok(read('calendar.js').includes(s), s);
  for (const w of WEEKDAYS) { has(w, 'week'); has(w.slice(0, 3), 'week'); }
  for (const g of Object.values(GOALS)) for (const s of [g.name, g.short, g.title, g.note]) has(s, 'goals');
  for (const [, s] of read('easier.js').match(/const NAMES = \{[\s\S]*?\};/)[0].matchAll(/: '([^']+)'/g)) has(s, 'easier.js');
  for (const f of ['../accounts.js', '../server.js', 'account.js', 'voice.js', 'webvoice.js']) for (const m of read(f).matchAll(/(?:oops\(\d+, |why: |lose\(|new Error\()('(?:[^'\\]|\\.)*'|"[^"]*")/g)) { const s = m[1].slice(1, -1); if (/^[A-Z].*\.$/.test(s) && !/JSON|too long/.test(s)) has(s, f); }
});
test('Josh has a Marathi line for everything outside a physio plan', () => {
  const used = new Set(Object.values(DAYS).flatMap(d => [...(d.warm ?? []), ...(d.moves ?? []), ...(d.cool ?? [])]));
  for (const id of used) for (const s of [LIBRARY[id].name.mr, LINES[id].mr, LINES['easy_' + id].mr, LINES['upnext_' + id].mr]) assert.match(s ?? '', DEVA, id);
  for (const [id, line] of Object.entries(LINES)) if (!id.startsWith('plan_') && !LIBRARY[id.replace('upnext_', '')]) assert.match(line.mr ?? '', DEVA, id);
  for (const id of Object.keys(CHAT)) { assert.equal(parts(CHAT[id].mr), parts(CHAT[id].en), id); assert.ok(!/[{}]/.test(chatLine(id, 'mr', { secs: 5 })), id); }
});
test('the first language is the one chosen, then the phone\'s, then English', () => {
  assert.equal(firstLang('ta', ['hi-IN']), 'ta'); assert.equal(firstLang(undefined, ['mr-IN', 'en']), 'mr'); assert.equal(firstLang(null, ['fr', 'hi']), 'hi'); assert.equal(firstLang(null, ['en-IN', 'hi']), 'en');
  assert.equal(firstLang(null, ['ta-IN']), 'ta'); assert.equal(firstLang(null, ['or-IN']), 'od'); assert.equal(firstLang('nonsense', []), 'hi'); assert.equal(t('Move {n} of {all}', { n: 2, all: 5 }), 'Move 2 of 5');
});
test('Marathi orders work with the backup ears', () => {
  for (const [said, action] of [['थांबा', 'pause'], ['सुरू करा', 'resume'], ['तयार आहे', 'resume'], ['पुढे चला', 'next'], ['मी दमलो', 'easier'], ['खूप अवघड आहे', 'easier'], ['गुडघा दुखतोय, दुखतंय', 'hurt'], ['किती वेळ राहिला?', 'time'], ['मला ब्रेक हवा', 'pause']]) assert.equal(parseCommand(said)?.action, action, said);
  assert.equal(parseCommand('थांबू नका'), null); assert.equal(parseCommand('आज पाऊस पडतोय'), null);
  for (const s of ['मला जगायचं नाही', 'मला मरायचंय', 'जीव द्यावासा वाटतो']) assert.ok(isCrisis(s), s); for (const s of ['मी दमलो', 'जीव दमला', 'आज मजा आली']) assert.ok(!isCrisis(s), s);
});

test('dates and lists are in Odia too, which Chrome has no words of its own for', async () => {
  const { dateText, listOf, ready, setScreen } = await import('../public/i18n.js');
  await ready('od'); // before there is a page, so that no font is asked for
  globalThis.document = { documentElement: {}, body: { querySelectorAll: () => [] }, createTreeWalker: () => ({ nextNode: () => null }) }; globalThis.NodeFilter = { SHOW_TEXT: 4 };
  try { setScreen('od'); } finally { delete globalThis.document; delete globalThis.NodeFilter; }
  assert.equal(dateText(new Date(2026, 11, 29), { weekday: 'long', day: 'numeric', month: 'long' }), 'ମଙ୍ଗଳବାର, 29 ଡିସେମ୍ବର');
  assert.equal(listOf(['a', 'b', 'c']), 'a, b ଓ c'); assert.equal(listOf(['a']), 'a');
});
