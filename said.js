// Someone says what they did, and Sarvam Dictate turns it into numbers for the workout log. They check it in the form before it is saved.
import { LIBRARY } from './public/library.js';
import { cleanText } from './public/log.js';
import { within } from './public/goals.js';
import { knownMove } from './paper.js';

export const RULES = `Return only JSON, with no other words: {"exercises":[{"move":"","name":"","sets":0,"reps":0,"seconds":0,"kg":0}],"body_weight_kg":0}
One entry for each exercise the speaker says they did, in order. move is the matching id from the list below, or "" if none clearly matches. name is the exercise in English, at most 40 letters.
reps and seconds are for one set. kg is a weight they held or lifted. body_weight_kg is what they themselves weigh. Use null for anything they did not say. Never guess a number, and never convert from pounds: use null.
Ids: ${Object.entries(LIBRARY).map(([id, e]) => `${id}=${e.name.en}`).join('; ')}`;

const count = (v, max) => Number.isFinite(v) && v >= 1 && v <= max ? Math.round(v) : null;
export function understood(text) {
  let j; try { j = JSON.parse(String(text ?? '').replace(/^\s*```(?:json)?|```\s*$/g, '')); } catch { return null; }
  const exercises = (Array.isArray(j?.exercises) ? j.exercises : []).slice(0, 10).map(e => {
    const name = cleanText(e?.name), move = typeof e?.move === 'string' && Object.hasOwn(LIBRARY, e.move) ? e.move : knownMove(name) ?? null;
    return move || name ? { move, name: move ? LIBRARY[move].name.en : name, sets: count(e.sets, 100), reps: count(e.reps, 1000), secs: count(e.seconds, 3600), kg: Number.isFinite(e.kg) && e.kg > 0 && e.kg <= 500 ? Math.round(e.kg * 10) / 10 : null } : null;
  }).filter(Boolean);
  const weight = within('weight', j?.body_weight_kg) ? Math.round(j.body_weight_kg * 10) / 10 : null;
  return exercises.length || weight ? { exercises, weight } : null;
}
// The page sends 16 kHz mono 16-bit WAV, so its length gives its time. Returns seconds, or null for anything else.
export function clipSeconds(b) {
  if (b.length < 44 + 8000 || b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 16) !== 'WAVEfmt ' || b.readUInt16LE(20) !== 1 || b.readUInt16LE(22) !== 1 || b.readUInt32LE(24) !== 16000 || b.readUInt16LE(34) !== 16 || b.toString('latin1', 36, 40) !== 'data') return null;
  return (b.length - 44) / 32000;
}
