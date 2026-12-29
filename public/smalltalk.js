// In a workout the microphone also hears breathing, counting and the TV. This decides what sounds like someone talking to Josh.
const COUNTING = new Set('one two three four five six seven eight nine ten एक दो तीन चार पाँच पांच छह छः सात आठ नौ दस ek do teen char paanch panch chhe saat aath nau das दोन चार पाच सहा आठ नऊ दहा'.split(' '));
const GRUNTS = new Set('ah aah oh ooh uh um hm hmm huh haa ha phew ow oof हम्म अह आह ओह उफ हूँ हूं'.split(' '));
const words = s => s.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{M}\p{N}' ]/gu, ' ').split(/\s+/).filter(Boolean);
// open: Josh has just asked or said something to them, so a short answer counts too.
export const worthAnswering = (text, open) => words(text).filter(w => !COUNTING.has(w) && !GRUNTS.has(w) && !/^\d+$/.test(w)).length >= (open ? 1 : /[\u0980-\u0d7f]/.test(text) ? 2 : 3); // Tamil, Telugu and others say more in a word
// The speaker leaks into the microphone and comes back slightly misheard, so most words matching is enough.
export function soundsLike(text, said) {
  const a = words(text), b = new Set(words(said));
  return a.length > 0 && a.filter(w => b.has(w)).length / a.length >= 0.6;
}
