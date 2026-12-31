// The two coaches. Josh is the way the app is written: his words are in lines.js, chat-lines.js and words.js.
// Shanti (शांति, calm) says the same things in a softer way. Lines that need other words are in HER, by the same id.
// For everything else, only the name, the verb endings (Hindi and Marathi verbs follow the speaker) and the shouting change.
export const COACHES = {
  josh: { name: { en: 'Josh', hi: 'जोश', mr: 'जोश' }, note: 'Full of energy', short: 'lively' },
  her: { name: { en: 'Shanti', hi: 'शांति', mr: 'शांती' }, note: 'Calm and soothing', short: 'calm' }
};
export const cleanCoach = c => Object.hasOwn(COACHES, c ?? '') ? c : 'josh';

const HER = {
  meet: { en: "Hello, I'm Shanti. We'll go gently, one breath at a time.", hi: 'नमस्ते, मैं शांति। आराम से चलेंगे, एक-एक साँस के साथ।', mr: 'नमस्कार, मी शांती. आरामात करूया, एकेक श्वासासोबत.' },
  start: { en: "Hi, it's Shanti. Ten minutes, just you and me. Let's begin gently.", hi: 'मैं शांति। बस दस मिनट, आप और मैं। आराम से शुरू करते हैं।', mr: 'मी शांती. फक्त दहा मिनिटं, तुम्ही आणि मी. आरामात सुरू करूया.' },
  start_short: { en: "Hi, it's Shanti. Only three minutes. Let's ease into it.", hi: 'मैं शांति। बस तीन मिनट। धीरे-धीरे शुरू करते हैं।', mr: 'मी शांती. फक्त तीन मिनिटं. हळूहळू सुरू करूया.' },
  start_routine: { en: "Hi, it's Shanti. Today's workout is ready. Take a breath, and let's begin.", hi: 'मैं शांति। आज का वर्कआउट तैयार है। एक साँस लो, और शुरू करते हैं।', mr: 'मी शांती. आजचा वर्कआउट तयार आहे. एक श्वास घ्या, आणि सुरू करूया.' },
  call: { en: "Hi, it's Shanti. Ten quiet minutes for your abs. Shall we?", hi: 'मैं शांति बोल रही हूँ। आराम से, दस मिनट एब्स के लिए। चलें?', mr: 'मी शांती बोलतेय. आरामात, दहा मिनिटं पोटाचा व्यायाम. करूया का?' },
  call_routine: { en: "Hi, it's Shanti. Today's workout is ready when you are. Shall we?", hi: 'मैं शांति बोल रही हूँ। आज का वर्कआउट तैयार है। आराम से चलें?', mr: 'मी शांती बोलतेय. आजचा वर्कआउट तयार आहे. आरामात करूया का?' },
  halfway: { en: "You're halfway. Nice and steady.", hi: 'आधा हो गया। बस ऐसे ही, आराम से।', mr: 'अर्धं झालं. असंच, आरामात.' },
  push1: { en: "That's it. Keep your breath slow and easy.", hi: 'बस ऐसे ही। साँस धीमी और आराम से।', mr: 'असंच. श्वास हळू आणि आरामात.' },
  push3: { en: "Slow is fine. I'm right here with you.", hi: 'धीरे चलेगा। मैं यहीं साथ हूँ।', mr: 'हळू चालेल. मी इथेच सोबत आहे.' },
  resumed: { en: "Let's ease back in.", hi: 'आराम से, फिर शुरू करते हैं।', mr: 'आरामात, पुन्हा सुरू करूया.' },
  done: { en: 'All done. Your streak is safe. You did that beautifully.', hi: 'हो गया। आपकी स्ट्रीक सुरक्षित है। बहुत सुंदर किया।', mr: 'झालं. तुमची स्ट्रीक टिकली. खूप छान केलंत.' },
  time: { en: 'Only {secs} seconds left, {name}. Stay with your breath.', hi: 'बस {secs} सेकंड बाकी हैं, {name}। साँस पर ध्यान रखो।', mr: 'फक्त {secs} सेकंद राहिले, {name}. श्वासाकडे लक्ष ठेवा.' },
  back: { en: "Welcome back, {name}. Let's go on, gently.", hi: 'अच्छा लगा, {name}। चलो, आराम से आगे बढ़ते हैं।', mr: 'छान, {name}. चला, आरामात पुढे जाऊया.' },
  ask3: { en: 'That was lovely, {name}. How does your body feel?', hi: 'बहुत सुंदर, {name}। शरीर कैसा लग रहा है?', mr: 'खूप सुंदर, {name}. शरीर कसं वाटतंय?' },
  praise1: { en: 'Beautifully done, {name}. Let your breath settle.', hi: 'बहुत सुंदर, {name}। साँस को शांत होने दो।', mr: 'खूप सुंदर, {name}. श्वास शांत होऊ द्या.' },
  praise3: { en: 'That was strong and steady, {name}. Sip some water.', hi: 'बहुत अच्छा किया, {name}। थोड़ा पानी पी लो।', mr: 'खूप छान केलंत, {name}. थोडं पाणी प्या.' },
  small2: { en: "I like that. Keep breathing, you're doing well.", hi: 'अच्छी बात है। साँस लेते रहो, बढ़िया चल रहा है।', mr: 'छान वाटलं ऐकून. श्वास घेत राहा, छान चाललंय.' }
};

// The end of a word: \b doesn't know Devanagari, and its full stop (।) is not a letter.
const end = '(?![\\u0900-\\u0963\\u0966-\\u097f])', re = (s, flags = 'g') => new RegExp(s, flags);
const NAME = { en: s => s.replace(/\bJosh\b/g, 'Shanti'), hi: s => s.replace(/जोश/g, 'शांति'), mr: s => s.replace(/जोश/g, 'शांती') };
// What she says about herself.
const I = {
  en: s => s,
  hi: s => s.replace(re(`(ता|रहा)(?= हूँ${end})`), m => m.slice(0, -1) + 'ी').replace(re(`ूँगा${end}`), 'ूँगी'),
  mr: s => s.replace(re(`(?<=[\\u0900-\\u097f])तो(य?)${end}`), 'ते$1').replace(/थांबलो/g, 'थांबले')
};
// What the screens say about her. Only the sentences with the name in them are about the coach.
const SHE = {
  en: s => s.replace(/\bhe\b/g, 'she').replace(/\bhim\b/g, 'her').replace(/\bhis\b/g, 'her'),
  hi: s => s.replace(/सकता/g, 'सकती').replace(re(`(ता|रहा)(?= है${end})`), m => m.slice(0, -1) + 'ी').replace(re(`गा${end}`), 'गी').replace(/आपका कोच/g, 'आपकी कोच').replace(/का कोच है/g, 'की कोच है'),
  mr: s => s.replace(re(`(?<=[\\u0900-\\u097f])तो${end}`), 'ते').replace(/ तो /g, ' ती ').replace(/जोश हा /g, 'जोश ही ').replace(/तुमचा कोच/g, 'तुमची कोच')
};
// The languages with a file in words/: her name with its endings, and the verbs that change with it. Each needs an entry here, or her screens would say Josh.
const OTHER = {
  bn: [[/জোশের/g, 'শান্তির'], [/জোশ/g, 'শান্তি']],
  gu: [[/જોશે /g, 'શાંતિએ '], [/જોશ/g, 'શાંતિ'], [/તમારો કોચ/g, 'તમારી કોચ'], [/હલાવતો/g, 'હલાવતી'], [/હસતો/g, 'હસતી']],
  pa: [[/ਜੋਸ਼/g, 'ਸ਼ਾਂਤੀ'], [/ਤੁਹਾਡਾ ਕੋਚ/g, 'ਤੁਹਾਡੀ ਕੋਚ'], [/ਰਿਹਾ ਹੈ/g, 'ਰਹੀ ਹੈ'], [/ਦਾ (ਹੈ|ਹੋਇਆ)/g, (m, b) => 'ਦੀ ' + (b === 'ਹੈ' ? b : 'ਹੋਈ')], [/ੇਗਾ/g, 'ੇਗੀ']],
  ta: [[/ஜோஷுக்கு/g, 'சாந்திக்கு'], [/ஜோஷ்/g, 'சாந்தி'], [/ஜோஷ(?=[ாிு])/g, 'சாந்திய']],
  te: [[/జోష్\u200c?/g, 'శాంతి']],
  kn: [[/ಜೋಶ್\u200c?/g, 'ಶಾಂತಿ']],
  ml: [[/ജോഷിന്റെ/g, 'ശാന്തിയുടെ'], [/ജോഷിനോട്/g, 'ശാന്തിയോട്'], [/ജോഷിനൊപ്പ/g, 'ശാന്തിക്കൊപ്പ'], [/ജോഷിന്/g, 'ശാന്തിക്ക്'], [/ജോഷ്/g, 'ശാന്തി']],
  od: [[/ଜୋଶ/g, 'ଶାନ୍ତି']]
};
const HAS = { en: /\bJosh\b/, hi: /जोश/, mr: /जोश/, bn: /জোশ/, gu: /જોશ/, pa: /ਜੋਸ਼/, ta: /ஜோஷ/, te: /జోష్/, kn: /ಜೋಶ್/, ml: /ജോഷ/, od: /ଜୋଶ/ };
 export const SAYS_HER = Object.keys(HAS);
// A sentence on the screen. lang is the screen's language, but a missing translation leaves it in English.
export function aboutCoach(text, lang, coach) {
  if (coach !== 'her') return text;
  const l = HAS.en.test(text) ? 'en' : lang; if (!HAS[l]?.test(text)) return text;
  if (l === 'en') return NAME.en(SHE.en(text));
  if (OTHER[l]) return text.split(/(?<=[।.!?])(?=\s)/).map(s => HAS[l].test(s) ? OTHER[l].reduce((x, [re, to]) => x.replace(re, to), s) : s.replace(/^ਸੁਣ ਰਿਹਾ ਹੈ/, 'ਸੁਣ ਰਹੀ ਹੈ')).join('');
  return text.split(/(?<=[।.!?])(?=\s)/).map(s => HAS[l].test(s) ? NAME[l](SHE[l](s)) : s.replace(/^सुन रहा है/, 'सुन रही है')).join('');
}

// A spoken line, { en, hi, mr, tr }, as this coach says it. Instructions for the exercises are the same for both.
const softer = new Map();
export function lineBy(id, line, coach) {
  if (coach !== 'her' || !line) return line;
  if (HER[id]) return HER[id];
  if (!/^(meet|start|call|offer|decline|half|push|round|rest|done|paus|resum|hurt|vent|walk|plan|cheer|set|last|help|time|break|back|skip|easi|ask|praise|small|go_|goal|count_|hold_|nudge|see_|safe_|reps)/.test(id)) return line;
  if (!softer.has(line)) softer.set(line, Object.fromEntries(Object.entries(line).map(([l, s]) => { const k = NAME[l] ? l : 'en'; return [l, NAME[k](I[k](s)).replace(/!/g, k === 'hi' ? '।' : '.')]; })));
  return softer.get(line);
}
