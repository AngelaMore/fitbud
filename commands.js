// Turns a transcript into an action. Deliberately strict: grunts, counting and chatter must not trigger anything.
const strip = s => s.toLowerCase().normalize('NFC').replace(/़/g, '').replace(/[.,!?।"'’\-–—:;]/g, ' ').replace(/\s+/g, ' ').trim();
const has = (text, phrases) => phrases.some(p => (' ' + text + ' ').includes(' ' + strip(p) + ' '));

const HURT = ['hurts', 'hurting', 'pain', 'injured', 'dizzy', 'hurt', 'paining', 'दर्द', 'चोट', 'चक्कर', 'दुख रहा', 'दुख रही', 'तकलीफ', 'dard', 'chot', 'chakkar', 'dukh raha', 'dukh rahi', 'takleef'];
const NO_HURT = ['no pain', 'not hurting', "doesn't hurt", "didn't hurt", 'does not hurt', 'दर्द नहीं', 'dard nahi'];
const NEGATED = ["don't", 'dont', 'do not', 'not', 'मत', 'नहीं', 'mat', 'nahi', 'nahin'];
const SKIP = ['skip', 'स्किप', 'छोड़ो', 'छोड़ दो', 'chhodo', 'chhod do', 'chodo', 'chod do'];
const GROUPS = [
  // Before 'next', so that asking what comes next never skips anything.
  ['whatnext', ["what's next", 'whats next', 'what is next', 'what comes next', 'what next', 'आगे क्या', 'अगला क्या', 'अब क्या', 'इसके बाद क्या', 'नेक्स्ट क्या', 'क्या है आगे', 'aage kya', 'agla kya', 'ab kya', 'iske baad kya', 'next kya']],
  ['done', ['done', 'finished', 'complete', 'completed', 'हो गया', 'हो गए', 'पूरा हुआ', 'पूरा हो गया', 'डन', 'ho gaya', 'ho gaye', 'pura hua']],
  ['easier', ['easier', 'easy', 'tired', 'too hard', "can't do", 'थक', 'थक गया', 'थक गई', 'आसान', 'मुश्किल', 'thak', 'thak gaya', 'thak gayi', 'aasan', 'mushkil', 'नहीं हो रहा', 'nahi ho raha']],
  ['pause', ['pause', 'stop', 'wait', 'hold on', 'पॉज', 'स्टॉप', 'रुको', 'रुक जाओ', 'रोको', 'रोक दो', 'ruko', 'ruk jao', 'roko', 'rok do']],
  ['next', ['next', 'नेक्स्ट', 'अगला', 'आगे', 'agla', 'aage', ...SKIP]],
  ['resume', ['resume', 'start', 'continue', 'go', 'स्टार्ट', 'शुरू', 'शुरू करो', 'चलो', 'चालू', 'shuru', 'chalo', 'chalu']]
];
const COACH = /^(?:hey |hi |हे )?(?:coach|josh|कोच|जोश)\s+(.+)/;

// On the coach's call the same words mean something different: "I'm tired" is a reason to offer the short version.
const NO = ['not today', 'no', 'nope', 'नहीं', 'आज नहीं', 'nahi', 'aaj nahi'];
const SHORT = ['tired', 'busy', 'no time', 'short', 'three minutes', '3 minutes', 'थक', 'थका', 'थकी', 'थक गया', 'थक गई', 'टाइम नहीं', 'समय नहीं', 'बिज़ी', 'व्यस्त', 'तीन मिनट', '3 मिनट', 'छोटा', 'thak', 'thaka', 'thaki', 'time nahi', 'teen minute'];
const YES = ['yes', 'yeah', 'ok', 'okay', 'sure', "let's go", 'start', 'ready', 'हाँ', 'हां', 'ओके', 'ठीक है', 'चलो', 'शुरू', 'शुरू करो', 'तैयार', 'haan', 'theek hai', 'chalo', 'shuru'];
export function parseCall(raw) {
  const text = strip(raw);
  if (has(text, HURT) && !has(text, NO_HURT)) return { action: 'decline', hurt: true };
  if (has(text, SHORT)) return { action: 'short' };
  if (has(text, NO)) return { action: 'decline' };
  if (has(text, YES)) return { action: 'accept' };
  return null;
}

export function parseCommand(raw) {
  let text = strip(raw);
  if (!text) return null;
  if (has(text, HURT) && !has(text, NO_HURT)) return { action: 'hurt' };
  const coach = text.match(COACH);
  if (coach) text = coach[1];
  if (text.split(' ').length <= 6) {
    for (const [action, phrases] of GROUPS) {
      if (!has(text, phrases)) continue;
      if (action !== 'easier' && has(text, NEGATED)) return null;
      // A physio's plan needs to know "skip this" from "next", which people also say after finishing.
      return action === 'next' && has(text, SKIP) ? { action, skip: true } : { action };
    }
  }
  return coach ? { action: 'ask', text: text.slice(0, 200) } : null;
}
