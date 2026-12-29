// The Marathi is for the browser's backup ears: Saaras hands Marathi over in English.
// Turns a transcript into an action. Deliberately strict: grunts, counting and chatter must not trigger anything.
const strip = s => s.toLowerCase().normalize('NFC').replace(/़/g, '').replace(/[.,!?।"'’\-–—:;]/g, ' ').replace(/\s+/g, ' ').trim();
const has = (text, phrases) => phrases.some(p => (' ' + text + ' ').includes(' ' + strip(p) + ' '));

const HURT = ['hurts', 'hurting', 'pain', 'injured', 'dizzy', 'hurt', 'paining', 'दर्द', 'चोट', 'चक्कर', 'दुख रहा', 'दुख रही', 'तकलीफ', 'dard', 'chot', 'chakkar', 'dukh raha', 'dukh rahi', 'takleef', 'दुखतंय', 'दुखतय', 'दुखते', 'दुखतं', 'दुखत आहे', 'दुखापत', 'त्रास होतोय'];
const NO_HURT = ['no pain', 'not hurting', "doesn't hurt", "didn't hurt", 'does not hurt', 'दर्द नहीं', 'dard nahi', 'दुखत नाही'];
const NEGATED = ["don't", 'dont', 'do not', 'not', 'मत', 'नहीं', 'mat', 'nahi', 'nahin', 'नको', 'नका', 'नाही'];
const SKIP = ['skip', 'स्किप', 'छोड़ो', 'छोड़ दो', 'chhodo', 'chhod do', 'chodo', 'chod do'];
const GROUPS = [
  // Before 'next', so that asking what comes next never skips anything.
  ['whatnext', ["what's next", 'whats next', 'what is next', 'what comes next', 'what next', 'आगे क्या', 'अगला क्या', 'अब क्या', 'इसके बाद क्या', 'नेक्स्ट क्या', 'क्या है आगे', 'aage kya', 'agla kya', 'ab kya', 'iske baad kya', 'next kya', 'पुढे काय', 'पुढचं काय', 'यानंतर काय']],
  ['done', ['done', 'finished', 'complete', 'completed', 'हो गया', 'हो गए', 'पूरा हुआ', 'पूरा हो गया', 'डन', 'ho gaya', 'ho gaye', 'pura hua']],
  ['easier', ['easier', 'easy', 'tired', 'too hard', 'so hard', "can't do", 'modify', 'low impact', 'थक', 'थक गया', 'थक गई', 'आसान', 'मुश्किल', 'thak', 'thak gaya', 'thak gayi', 'aasan', 'mushkil', 'नहीं हो रहा', 'nahi ho raha', 'दमलो', 'दमले', 'थकलो', 'थकले', 'थकवा', 'सोपं', 'सोपा', 'सोपे', 'अवघड', 'कठीण', 'जमत नाही', 'होत नाही']],
  ['pause', ['pause', 'stop', 'wait', 'hold on', 'पॉज', 'स्टॉप', 'रुको', 'रुक जाओ', 'रोको', 'रोक दो', 'ruko', 'ruk jao', 'roko', 'rok do', 'थांब', 'थांबा', 'थांबव', 'थांबवा']],
  ['next', ['next', 'नेक्स्ट', 'अगला', 'आगे', 'agla', 'aage', 'पुढे', 'पुढचा', 'पुढचं', 'पुढचे', ...SKIP]],
  ['resume', ['resume', 'ready', 'तैयार', 'रेडी', 'taiyar', 'tayyar', 'start', 'begin', 'continue', 'go', 'स्टार्ट', 'शुरू', 'शुरू करो', 'चलो', 'चालू', 'shuru', 'chalo', 'chalu', 'तयार', 'सुरू', 'सुरु', 'चला']]
];
// A question about the clock can be longer than an order.
const TIME = ['how much time', 'how much longer', 'time left', 'time is left', 'how long left', 'how long is left', 'how long to go', 'how many seconds', 'कितना समय', 'कितना टाइम', 'कितनी देर', 'कितने सेकंड', 'kitna samay', 'kitna time', 'kitni der', 'kitne second', 'किती वेळ', 'किती सेकंद'];
const REPS = ['how many reps', 'how many have i done', 'how many did i do', 'what is my count', "what's my count", 'कितने रेप', 'कितने हुए', 'कितने कर लिए', 'kitne rep', 'kitne hue', 'kitne kar liye', 'किती झाले', 'किती रेप'];
const CHEER = ['motivate me', 'motivation', 'cheer me', 'encourage me', 'push me', 'मोटिवेट', 'मोटिवेशन', 'हौसला', 'हिम्मत दो', 'motivate karo', 'hausla', 'himmat do', 'प्रोत्साहन', 'हिंमत द्या'];
// Checked before 'easier', so that "I'm tired, I need a break" stops the clock.
const BREAK = ['need a break', 'need break', 'take a break', 'a quick break', 'a short break', 'break please', 'ब्रेक चाहिए', 'ब्रेक लेना', 'ब्रेक दो', 'break chahiye', 'break do', 'ब्रेक हवा', 'ब्रेक पाहिजे', 'ब्रेक घेऊ',
  'need some rest', 'need a rest', 'need a little rest', 'need to rest', 'want to rest', 'आराम चाहिए', 'विश्रांती हवी', 'विश्रांती पाहिजे'];
const COACH = /^(?:hey |hi |हे )?(?:coach|josh|shanti|shanthi|कोच|जोश|शांति|शान्ति|शांती)\s+(.+)/;

// On the coach's call the same words mean something different: "I'm tired" is a reason to offer the short version.
const NO = ['not today', 'no', 'nope', 'नहीं', 'आज नहीं', 'nahi', 'aaj nahi'];
const SHORT = ['tired', 'busy', 'no time', 'short', 'three minutes', '3 minutes', 'थक', 'थका', 'थकी', 'थक गया', 'थक गई', 'टाइम नहीं', 'समय नहीं', 'बिज़ी', 'व्यस्त', 'तीन मिनट', '3 मिनट', 'छोटा', 'thak', 'thaka', 'thaki', 'time nahi', 'teen minute'];
const YES = ['yes', 'yeah', 'ok', 'okay', 'sure', "let's go", 'start', 'ready', 'हाँ', 'हां', 'ओके', 'ठीक है', 'चलो', 'शुरू', 'शुरू करो', 'तैयार', 'haan', 'theek hai', 'chalo', 'shuru'];
export function parseCall(raw) {
  const text = strip(raw);
  if (has(text, HURT) && !has(text, NO_HURT)) return { action: 'decline', hurt: true };
  if (BAD_DAY.test(text)) return { action: 'vent' };
  if (wantsWalk(text)) return { action: 'walk' };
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
  if (text.split(' ').length <= 9 && has(text, TIME)) return { action: 'time', text: text.slice(0, 200) };
  if (text.split(' ').length <= 9 && has(text, REPS)) return { action: 'reps', text: text.slice(0, 200) };
  if (text.split(' ').length <= 6 && has(text, CHEER) && !has(text, NEGATED)) return { action: 'cheer', text: text.slice(0, 200) };
  if (text.split(' ').length <= 9 && has(text, BREAK) && !has(text, NEGATED)) return { action: 'pause' };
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

// Bad days and walks. Words that point to self-harm are checked before anything else, and match from the start of a word.
const CRISIS = ['kill myself', 'killing myself', 'end my life', 'ending my life', 'take my life', 'take my own life', 'suicid', 'want to die', 'wanna die', 'wish i was dead', 'wish i were dead', 'better off dead', 'hurt myself', 'hurting myself', 'harm myself', 'harming myself', 'self harm', 'cutting myself', "don't want to live", "don't want to be alive", 'no reason to live', 'end it all',
  'आत्महत्या', 'खुदकुशी', 'सुसाइड', 'मरना चाहत', 'मर जाना चाहत', 'मरने का मन', 'जीना नहीं', 'जीने का मन नहीं', 'जीने की इच्छा नहीं', 'खुद को मार', 'खुद को नुकसान', 'खुद को चोट', 'अपनी जान ले', 'जान दे दूं', 'जान देना चाहत', 'मरना है', 'मर जाना है', 'मर जाऊं',
  'aatmahatya', 'atmahatya', 'khudkushi', 'marna chaht', 'mar jana chaht', 'marne ka man', 'jeena nahi', 'jina nahi', 'jeene ka man nahi', 'khud ko maar', 'khud ko nuksan', 'apni jaan le', 'jaan de du', 'marna hai', 'mar jana hai', 'mar jau', 'marayche', 'maraycha',
  'आत्महत्त्या', 'मरायचं', 'मरायचंय', 'मरावंसं', 'मरून जावंसं', 'मरण्याची इच्छा', 'जगायचं नाही', 'जगायचंच नाही', 'जगावंसं वाटत नाही', 'जगण्याची इच्छा नाही', 'जगण्यात अर्थ नाही', 'जीव द्याव', 'जीव द्यायचा', 'जीव देणार', 'स्वतःला संपव', 'स्वतःला मार', 'स्वतःला इजा', 'स्वत:ला संपव', 'स्वत:ला इजा', 'आयुष्य संपव',
  // The other languages, so that the helpline never waits for a translation. No native speaker has checked these yet: add what is missing, because an extra helpline does less harm than a missed one.
  'தற்கொலை', 'சாக விரும்பு', 'சாகணும்', 'சாக வேண்டும்', 'சாகப் போறேன்', 'சாகப் போகிறேன்', 'செத்துப் போகணும்', 'செத்துப்போகணும்', 'செத்துடலாம்', 'செத்துவிடலாம்', 'வாழ விரும்பவில்லை', 'வாழ விரும்பல', 'வாழப் பிடிக்க', 'வாழ பிடிக்க', 'உயிரோட இருக்க விரும்பல', 'உயிரை மாய்த்து', 'என்னை நானே காயப்படுத்த',
  'ఆత్మహత్య', 'చనిపోవాలని', 'చనిపోవాలి', 'చచ్చిపోవాలని', 'చచ్చిపోవాలి', 'చావాలని', 'బతకాలని లేదు', 'బతకాలని అనిపించ', 'బ్రతకాలని లేదు', 'బ్రతకాలని అనిపించ', 'నన్ను నేను గాయ', 'ప్రాణం తీసుకో', 'ప్రాణాలు తీసుకో',
  'ಆತ್ಮಹತ್ಯೆ', 'ಸಾಯಬೇಕು', 'ಸಾಯಲು ಬಯಸ', 'ಸತ್ತು ಹೋಗಬೇಕು', 'ಸತ್ತುಹೋಗಬೇಕು', 'ಬದುಕಲು ಇಷ್ಟವಿಲ್ಲ', 'ಬದುಕಲು ಇಷ್ಟ ಇಲ್ಲ', 'ಬದುಕೋಕೆ ಇಷ್ಟ ಇಲ್ಲ', 'ಬದುಕಬೇಕು ಅನಿಸುತ್ತಿಲ್ಲ', 'ಪ್ರಾಣ ಕಳೆದುಕೊಳ್ಳಬೇಕು', 'ನನಗೆ ನಾನೇ ಹಾನಿ',
  'ആത്മഹത്യ', 'മരിക്കണം', 'മരിക്കാൻ ആഗ്രഹ', 'മരിക്കാൻ തോന്ന', 'ചാകണം', 'ചാവണം', 'ജീവിക്കണ്ട', 'ജീവിക്കേണ്ട', 'ജീവിക്കാൻ ആഗ്രഹമില്ല', 'ജീവിക്കാൻ തോന്നുന്നില്ല', 'ജീവനൊടുക്ക', 'സ്വയം മുറിവേൽപ്പ',
  'আত্মহত্যা', 'মরতে চাই', 'মরে যেতে চাই', 'মরে যেতে ইচ্ছে', 'মরতে ইচ্ছে', 'মরতে ইচ্ছা', 'বাঁচতে চাই না', 'বাঁচতে ইচ্ছে করে না', 'বাঁচতে ইচ্ছে করছে না', 'নিজেকে শেষ করে', 'নিজেকে মেরে', 'নিজের জীবন শেষ', 'নিজের ক্ষতি কর', 'নিজেকে আঘাত',
  'આત્મહત્યા', 'આપઘાત', 'મરવું છે', 'મરી જવું', 'મરવાનું મન', 'મરવા માંગ', 'જીવવું નથી', 'જીવવાનું મન નથી', 'જીવવા નથી માંગ', 'જીવવાની ઇચ્છા નથી', 'જીવ આપી દ', 'મારી જાતને નુકસાન', 'મારી જાતને ઈજા',
  'ਖੁਦਕੁਸ਼ੀ', 'ਖ਼ੁਦਕੁਸ਼ੀ', 'ਆਤਮ ਹੱਤਿਆ', 'ਆਤਮਹੱਤਿਆ', 'ਮਰਨਾ ਚਾਹੁੰ', 'ਮਰਨਾ ਹੈ', 'ਮਰ ਜਾਣਾ ਚਾਹੁੰ', 'ਮਰ ਜਾਣਾ ਹੈ', 'ਮਰਨ ਨੂੰ ਦਿਲ', 'ਮਰਨ ਦਾ ਮਨ', 'ਜੀਣਾ ਨਹੀਂ', 'ਜਿਉਣਾ ਨਹੀਂ', 'ਜੀਉਣਾ ਨਹੀਂ', 'ਜਿਊਣਾ ਨਹੀਂ', 'ਆਪਣੀ ਜਾਨ ਲੈ', 'ਆਪਣੇ ਆਪ ਨੂੰ ਨੁਕਸਾਨ', 'ਆਪਣੇ ਆਪ ਨੂੰ ਮਾਰ', 'ਆਪਣੇ ਆਪ ਨੂੰ ਸੱਟ',
  'ଆତ୍ମହତ୍ୟା', 'ମରିବାକୁ ଚାହୁଁ', 'ମରିବାକୁ ଇଚ୍ଛା', 'ମରିବାକୁ ମନ', 'ମରିଯିବାକୁ ଚାହୁଁ', 'ମରିଯିବାକୁ ଇଚ୍ଛା', 'ବଞ୍ଚିବାକୁ ଚାହୁଁନି', 'ବଞ୍ଚିବାକୁ ଚାହେଁ ନାହିଁ', 'ବଞ୍ଚିବାକୁ ଇଚ୍ଛା ନାହିଁ', 'ବଞ୍ଚିବାକୁ ଇଚ୍ଛା ହେଉନି', 'ନିଜକୁ ଶେଷ କରି', 'ନିଜକୁ ମାରି', 'ନିଜକୁ କ୍ଷତି'];
const flat = s => strip(s.normalize('NFC').replace(/ന്\u200d/g, 'ൻ').replace(/[\u200b-\u200d]/g, '')).replace(/ँ/g, 'ं'); // the same word can be typed with different characters
export const isCrisis = raw => { const text = ' ' + flat(raw); return CRISIS.some(p => text.includes(' ' + flat(p))); };

const WALK = ["let's walk", 'lets walk', 'go for a walk', 'take a walk', 'start walking', 'start the walk', 'short walk', 'वॉक पर', 'वॉक करते', 'वॉक करें', 'वॉक चलें', 'टहलने चलो', 'टहलने चलते', 'टहलने चलें', 'घूमने चलो', 'घूमने चलते', 'घूमने चलें', 'चलो वॉक', 'walk pe', 'walk par', 'chalo walk', 'walk karte', 'tehelne chalo', 'ghoomne chalo'];
const wantsWalk = text => text.split(' ').length <= 8 && !has(text, NEGATED) && (has(text, WALK) || text === 'walk' || text === 'वॉक');
const BAD_DAY = /\b(bad|rough|terrible|awful|horrible) day\b|दिन.*(खराब|बुरा)|(खराब|बुरा).*दिन|\bdin\b.*\b(kharab|bura)\b|\b(kharab|bura)\b.*\bdin\b/;

// Until Josh has suggested the walk, "yes" and "no" are just part of the story.
export function parseVent(raw, offered) {
  const text = strip(raw);
  if (wantsWalk(text)) return { action: 'walk' };
  if (!offered || text.split(' ').length > 6) return null;
  if (has(text, ['three minutes', '3 minutes', 'workout', 'तीन मिनट', '3 मिनट', 'वर्कआउट', 'teen minute']) && !has(text, NEGATED)) return { action: 'short' };
  if (has(text, NO) || has(text, NEGATED)) return { action: 'decline' };
  return has(text, YES) ? { action: 'walk' } : null;
}

// On a walk people chat, so only very short orders count, and "he hurt me" is not an injury.
const BODY = ['my leg', 'my legs', 'my knee', 'my knees', 'my foot', 'my feet', 'my ankle', 'my back', 'my chest', 'my hip', 'पैर', 'घुटने', 'घुटना', 'टखने', 'कमर', 'पीठ', 'सीने', 'छाती', 'pair', 'ghutne', 'kamar', 'seene'];
const FAINT = ['dizzy', "can't breathe", 'चक्कर', 'chakkar', 'साँस नहीं आ', 'सांस नहीं आ'];
export function parseWalk(raw) {
  const text = strip(raw);
  if (has(text, FAINT) || (has(text, BODY) && has(text, HURT) && !has(text, NO_HURT))) return { action: 'hurt' };
  if (text.split(' ').length > 3 || has(text, NEGATED)) return null;
  if (has(text, ['quiet', 'quiet mode', 'चुप', 'शांत', 'chup'])) return { action: 'quiet' };
  for (const [action, phrases] of GROUPS) if ((action === 'pause' || action === 'resume') && has(text, phrases)) return { action };
  return null;
}
