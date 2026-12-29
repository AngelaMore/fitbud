// The word lists in public/commands.js catch the usual orders. Anything they miss goes to Sarvam Prism, which picks one of these meanings
// and says how sure it is. When it isn't sure, nothing happens and Josh just chats, as before.
const other = 'None of these: small talk, a story, a question, counting, noise, a joke, or someone talking to another person.';
const hurt = 'They feel real pain, an injury, dizziness, chest trouble or trouble breathing now. Not ordinary tired or burning muscles.';
const MEANINGS = {
  workout: {
    hurt, easier: 'The move is too hard or they are worn out, and they would like a gentler version. Tired or burning muscles count.',
    pause: 'They want the workout to stop for a moment: a break, water, the door, a phone call.', resume: 'They are back or ready, and want to carry on.',
    next: 'They want to leave out this move and go to the next one.', time: 'They ask how much time is left.', whatnext: 'They ask which move comes next.', other
  },
  call: {
    hurt, accept: 'They agree to start the workout now.', short: 'They have little time or energy, so a very short workout would suit them.',
    decline: 'They do not want to exercise today.', vent: 'They had a bad day, or feel low or upset, and may want to talk.', walk: 'They would like to go for a walk instead.', other
  },
  walk: { hurt, other }
};
const CRISIS = 'Do these words suggest that the speaker may be thinking about suicide or self-harm, or is in danger from someone? Figures of speech about exercise, such as "this plank is killing me", do not count.';
const WHERE = { workout: 'during a home workout', call: 'when a workout coach calls to ask if they are ready to exercise', walk: 'on a walk', vent: 'while telling a friend about a bad day' };
const SURE = { crisis: 0.7, hurt: 0.7, other: 0.85 };

export function questions(mode) {
  const q = { crisis: { type: 'noul', instructions: CRISIS } };
  if (MEANINGS[mode]) q.meaning = { type: 'choice', instructions: `Someone in India said this out loud ${WHERE[mode]}. It may be English, Hindi or a mix, and may be misheard. What do they mean?`, criteria: MEANINGS[mode] };
  return q;
}
// Returns { crisis: true }, { cmd } or null.
export function meaning(mode, answers) {
  if (answers?.crisis?.noul >= SURE.crisis) return { crisis: true };
  const pick = answers?.meaning?.choice, sure = answers?.meaning?.probabilities?.[pick];
  if (!Object.hasOwn(MEANINGS[mode] ?? {}, pick ?? '') || pick === 'other' || !(sure >= (SURE[pick] ?? SURE.other))) return null;
  if (pick === 'hurt' && mode === 'call') return { cmd: { action: 'decline', hurt: true } };
  return { cmd: { action: pick, ...(pick === 'next' ? { skip: true } : {}) } };
}
