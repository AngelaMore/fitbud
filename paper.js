// Turns a photo of a physio's paper plan into exercises for the plan builder. Nothing is guessed: what the paper doesn't say stays empty.
import { LIBRARY } from './public/library.js';
import { LIMITS } from './public/plan.js';

const s = description => ({ type: 'string', description }), n = description => ({ type: 'integer', description });
export const SCHEMA = { type: 'object', properties: {
  title: s('Short name of the exercise plan, as printed. Never a person\'s name.'),
  note: s('General advice to the patient that is not about one exercise'),
  exercises: { type: 'array', description: 'One entry per exercise, in the order on the page', items: { type: 'object', properties: {
    name: s('Name of the exercise'), instructions: s('How to do it, in the words on the page'),
    reps: n('Repetitions in one set'), hold_seconds: n('Seconds to hold the position, if it is held'),
    sets: n('Number of sets'), rest_seconds: n('Seconds of rest between sets'), note: s('Any other limit or warning for this exercise, such as side, angle, weight or times a day')
  } } }
} };
export const INSTRUCTIONS = 'Copy only what is written on the page. Leave a field empty if the page does not say it. Never guess a number. If a number is a range such as 10-12, use the lower number and put the range in that exercise\'s note. If an exercise is both held and repeated, fill in both. Leave out names of people, phone numbers, addresses, dates and diagnoses.';

const text = (v, max) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '';
const number = v => Number.isInteger(v) && v >= 0 ? v : null;
const plain = v => v.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim().split(' ').map(w => w.replace(/(?<=[a-z]{3})s$/, '')).join(' ');
const KNOWN = new Map(Object.entries(LIBRARY).flatMap(([id, e]) => [[plain(e.name.en), id], [plain(e.name.hi), id]]));

export const knownMove = name => KNOWN.get(plain(name));

// How sure Sarvam was about the least certain thing it read for one exercise.
const surest = a => { const all = Object.values(a ?? {}).filter(x => x?.sources?.length && typeof x.confidence === 'number').map(x => x.confidence); return all.length ? Math.min(...all) : 1; };

export function fromPaper(result, annotations) {
  const list = Array.isArray(result?.exercises) ? result.exercises : [];
  const items = list.map((e, i) => {
    const name = text(e?.name, 60); if (!name) return null;
    const how = text(e.instructions, 300), known = KNOWN.get(plain(name)), reps = number(e.reps), hold = number(e.hold_seconds), both = reps > 1 && hold > 0;
    const note = [both ? `Hold each one for ${hold} seconds.` : '', text(e.note, 200)].filter(Boolean).join(' ').slice(0, 200);
    const kind = hold && !both ? 'hold' : 'reps', amount = kind === 'hold' ? hold : reps;
    // The physio's own words win. The library's wording is used only when the paper has none.
    const own = how || !known;
    return { ex: own ? null : known, name: own ? name : LIBRARY[known].name.en, how: own ? how : '', kind, amount, sets: number(e.sets), rest: number(e.rest_seconds), note, unsure: surest(annotations?.exercises?.[i]) < 0.7 };
  }).filter(Boolean);
  return { title: text(result?.title, 60), note: text(result?.note, 300), items: items.slice(0, LIMITS.items), more: Math.max(0, items.length - LIMITS.items) };
}
export const pictureType = b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? 'jpeg' : b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ? 'png' : null;
