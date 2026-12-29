// What Josh says when you talk to him in a workout. One or two short sentences: people are out of breath.
// {name} is left out when he doesn't know it. {secs} is always filled in.
export const CHAT = {
  time: { en: 'Just {secs} seconds left, {name}. Hang in there!', hi: 'बस {secs} सेकंड बाकी हैं, {name}। लगे रहो!' },
  time_rest: { en: '{secs} more seconds to rest, {name}. Enjoy them.', hi: '{secs} सेकंड का आराम और है, {name}। मज़े से।' },
  time_paused: { en: "The clock is paused, {name}. {secs} seconds are left when you're ready.", hi: 'घड़ी रुकी हुई है, {name}। तैयार हो तो {secs} सेकंड बाकी हैं।' },
  break: { en: 'I\'ve got you, {name}, clock\'s paused. How are you holding up? Say "ready" to go on.', hi: 'कोई बात नहीं, {name}, घड़ी रोक दी। सब ठीक? तैयार हो तो "रेडी" बोलो।' },
  back: { en: "There you are, {name}. Let's go!", hi: 'ये हुई ना बात, {name}। चलो!' },
  skip1: { en: 'No problem, on to the next one.', hi: 'कोई बात नहीं, अगला करते हैं।' },
  skip2: { en: 'Good call. Fresh start here.', hi: 'ठीक है। यहाँ से नई शुरुआत।' },
  easier_next: { en: "Okay, I'll make the next one easier.", hi: 'ठीक है, अगला वाला आसान कर देता हूँ।' },
  easiest: { en: 'This is the gentle version already. Go slower, or say "pause".', hi: 'यह आसान वाला ही है। धीरे करो, या "रुको" बोलो।' },
  // On rests: ask is said when he can hear the answer, praise when he can't or when he asked last time.
  ask1: { en: 'Nice job, {name}. Shake your arms out. How are you feeling today?', hi: 'बहुत अच्छे, {name}। हाथ ढीले छोड़ो। आज कैसा लग रहा है?' },
  ask2: { en: 'Breathe, {name}. So, how was your day?', hi: 'साँस लो, {name}। और बताओ, आज का दिन कैसा रहा?' },
  ask3: { en: 'You crushed that set, {name}! Feeling the burn?', hi: 'कमाल का सेट, {name}! असर महसूस हो रहा है?' },
  ask4: { en: 'Easy now, {name}. Which song would you play right now?', hi: 'आराम से, {name}। अभी कौन सा गाना चलाओगे?' },
  praise1: { en: 'You crushed that one, {name}. Breathe.', hi: 'कमाल कर दिया, {name}। साँस लो।' },
  praise2: { en: "Good work, {name}. Drop your shoulders, I'm right here.", hi: 'बढ़िया, {name}। कंधे ढीले छोड़ो, मैं यहीं हूँ।' },
  praise3: { en: 'That was solid, {name}. Sip some water.', hi: 'ज़बरदस्त, {name}। थोड़ा पानी पी लो।' },
  // What the camera counted. {secs} is the number here.
  reps1: { en: "That's {secs}, {name}. Good work, now breathe.", hi: 'पूरे {secs} हुए, {name}। बढ़िया, अब साँस लो।' },
  reps2: { en: 'I counted {secs}, {name}. Shake it out and rest.', hi: 'मैंने {secs} गिने, {name}। शरीर ढीला छोड़ो, आराम करो।' },
  reps_now: { en: '{secs} so far, {name}. Nice and steady.', hi: 'अब तक {secs} हुए, {name}। ऐसे ही, आराम से।' },
  reps_off: { en: "I'm not counting right now. Follow the clock with me.", hi: 'अभी मैं गिन नहीं रहा। मेरे साथ घड़ी देखकर करो।' },
  // When someone asks for a push.
  cheer1: { en: 'You chose to be here, {name}. One breath, one move at a time.', hi: 'आप आज यहाँ हैं, {name}, यही बड़ी बात है। एक साँस, एक मूव।' },
  cheer2: { en: "I'm right here, {name}. Do what you can, and do it well.", hi: 'मैं यहीं हूँ, {name}। जितना हो सके, अच्छे से करो।' },
  cheer3: { en: 'Every bit counts, {name}. Slow and strong.', hi: 'थोड़ा थोड़ा भी गिना जाता है, {name}। धीरे और मज़बूती से।' },
  // Small talk for when Sarvam can't be reached and the browser is doing the listening.
  small1: { en: "I hear you, {name}. I'm right here with you.", hi: 'सुन रहा हूँ, {name}। मैं यहीं साथ हूँ।' },
  small2: { en: "Ha, fair enough! Keep breathing, you're doing well.", hi: 'हाहा, सही बात! साँस लेते रहो, बढ़िया चल रहा है।' },
  small3: { en: 'Thanks for telling me, {name}. One move at a time.', hi: 'अच्छा किया जो बताया, {name}। एक बार में एक मूव।' }
};

// A name is only letters, so that it can't carry anything else into what Josh is asked to say.
export const cleanName = s => String(s ?? '').normalize('NFC').replace(/[^\p{L}\p{M} '.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24).trim();
export const cleanSecs = n => Math.min(600, Math.max(0, Math.trunc(Number(n)) || 0));
export function fill(line, { name = '', secs = 0 } = {}) {
  let text = name ? line.replaceAll('{name}', () => name) : line.replace(/, \{name\}/g, '');
  if (secs === 1) text = text.replace('{secs} seconds are', '{secs} second is').replace('{secs} seconds', '{secs} second').replace('{secs} more seconds', '{secs} more second').replace('Enjoy them', 'Enjoy it');
  return text.replaceAll('{secs}', String(secs));
}
// Leaves out the parts with a name or a number, for lines that need neither.
export const chatLine = (id, lang, vals) => fill(CHAT[id][lang] ?? CHAT[id].en, vals);
