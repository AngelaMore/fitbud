import { LIBRARY } from './library.js';

// Everything the coach says. Edit freely: audio is made from these words.
export const LINES = {
  start: { en: "Josh here. Ten minutes, you and me. Let's go!", hi: 'मैं जोश! बस दस मिनट, आप और मैं। चलो शुरू करें!' },
  start_short: { en: "Josh here. Just three minutes. Let's go!", hi: 'मैं जोश! बस तीन मिनट। चलो शुरू करें!' },
  call: { en: "It's Josh! Ten minutes of abs. Are you in?", hi: 'मैं जोश बोल रहा हूँ! दस मिनट एब्स। चलें?' },
  offer_short: { en: "Long day? Three minutes still counts. Let's do that.", hi: 'थकान है? तीन मिनट भी गिने जाते हैं। चलो, वही करते हैं।' },
  decline: { en: "Okay, rest today. I'll call you tomorrow.", hi: 'ठीक है, आज आराम करो। कल फिर कॉल करूँगा।' },
  decline_hurt: { en: 'Then rest. If it keeps hurting, please see a doctor.', hi: 'तो आराम करो। दर्द बना रहे तो डॉक्टर को दिखाओ।' },
  halfway: { en: 'Halfway through this one. Stay with me.', hi: 'आधा हो गया। मेरे साथ बने रहो।' },
  push1: { en: 'Strong! Keep breathing.', hi: 'बहुत बढ़िया! साँस लेते रहो।' },
  push2: { en: 'You showed up today. That matters.', hi: 'आज आप आए, यही सबसे बड़ी बात है।' },
  push3: { en: 'Slow is fine. Stopping is not the plan!', hi: 'धीरे चलेगा, रुकना प्लान में नहीं है!' },
  round2: { en: 'Round one is done. Same five moves, one more time.', hi: 'पहला राउंड पूरा। वही पाँच मूव, बस एक बार और।' },
  rest: { en: 'Rest. Breathe.', hi: 'आराम करो। साँस लो।' },
  done: { en: 'Done! Your streak is alive. Proud of you.', hi: 'हो गया! आपकी स्ट्रीक ज़िंदा है। शाबाश!' },
  paused: { en: 'Paused. Say "start" when you\'re ready.', hi: 'रोक दिया। तैयार हो तो "शुरू" बोलो।' },
  resumed: { en: 'And we go again.', hi: 'चलो, फिर से।' },
  hurt: { en: "Stop there. If it still hurts, don't continue today.", hi: 'यहीं रुक जाओ। दर्द बना रहे तो आज आगे मत करो।' },
  easy_march: { en: 'Take smaller steps.', hi: 'छोटे कदम लो।' },
  easy_sidebends: { en: 'Make the bends smaller.', hi: 'थोड़ा कम झुको।' },
  easy_deadbug: { en: 'Move only your legs.', hi: 'सिर्फ़ पैर चलाओ।' },
  easy_crunches: { en: 'Lift only your head and shoulders.', hi: 'सिर्फ़ सिर और कंधे उठाओ।' },
  easy_heeltaps: { en: 'Keep your head down.', hi: 'सिर ज़मीन पर रखो।' },
  easy_plank: { en: 'Put your knees on the floor.', hi: 'घुटने ज़मीन पर रख लो।' },
  easy_climbers: { en: 'Step one foot in at a time.', hi: 'एक-एक पैर आगे रखो।' },
  easy_rest: { en: 'Keep breathing. You have time.', hi: 'साँस लेते रहो। अभी समय है।' },
  easy_cobra: { en: 'Stay low on your forearms.', hi: 'कोहनियों पर नीचे ही रहो।' },
  easy_kneestochest: { en: 'Do one knee at a time.', hi: 'एक-एक घुटना लाओ।' },
  easy_childspose: { en: 'Open your knees wider.', hi: 'घुटने थोड़े और खोलो।' },
  easy_armcircles: { en: 'Make the circles smaller.', hi: 'गोले छोटे कर लो।' },
  easy_pushups: { en: 'Put your knees on the floor.', hi: 'घुटने ज़मीन पर रख लो।' },
  easy_widepushups: { en: 'Put your knees down and go halfway.', hi: 'घुटने नीचे रखो और आधा ही नीचे जाओ।' },
  easy_shouldertaps: { en: 'Do it with your knees down.', hi: 'घुटने नीचे रखकर करो।' },
  easy_floorangels: { en: 'Go only as far as feels easy.', hi: 'जितना आराम से हो, उतना ही करो।' },
  easy_squats: { en: 'Go only halfway down.', hi: 'सिर्फ़ आधा नीचे जाओ।' },
  easy_squathold: { en: 'Stand a little taller.', hi: 'थोड़ा ऊपर उठ जाओ।' },
  easy_reverselunges: { en: 'Take a smaller step. Hold a wall if you like.', hi: 'छोटा कदम लो। चाहो तो दीवार पकड़ लो।' },
  easy_bridge: { en: 'Lift your hips just a little.', hi: 'कूल्हे थोड़े ही उठाओ।' },
  easy_calfraises: { en: 'Hold a wall and rise a little.', hi: 'दीवार पकड़ो और थोड़ा ही उठो।' },
  easy_superman: { en: 'Lift only your arms.', hi: 'सिर्फ़ हाथ उठाओ।' },
  easy_birddog: { en: 'Move only your leg.', hi: 'सिर्फ़ पैर चलाओ।' },
  easy_catcow: { en: 'Make the movement smaller.', hi: 'थोड़ा कम हिलाओ।' },
  easy_hipflexor: { en: 'Put a cushion under your knee.', hi: 'घुटने के नीचे तकिया रख लो।' },
  start_routine: { en: "Josh here. Today's workout is ready. Let's go!", hi: 'मैं जोश! आज का वर्कआउट तैयार है। चलो शुरू करें!' },
  call_routine: { en: "It's Josh! Today's workout is ready. Are you in?", hi: 'मैं जोश बोल रहा हूँ! आज का वर्कआउट तैयार है। चलें?' },
  round_next: { en: 'That round is done. Same moves again.', hi: 'यह राउंड पूरा। वही मूव, फिर से।' },
  round_last: { en: 'Last round. Same moves, one more time.', hi: 'आखिरी राउंड। वही मूव, बस एक बार और।' },
  last_move: { en: 'This is the last one.', hi: 'यह आखिरी है।' },
  // With a physio's plan Josh only says these, the exercises in the plan, and the physio's own words.
  plan_call: { en: "It's Josh. Your physio's plan is ready. Shall we start?", hi: 'मैं जोश। आपके फ़िज़ियो का प्लान तैयार है। शुरू करें?' },
  plan_start: { en: "Josh here. We'll follow your physio's plan, step by step.", hi: 'मैं जोश। हम आपके फ़िज़ियो का प्लान एक-एक करके करेंगे।' },
  plan_rest: { en: 'Set done. Rest now.', hi: 'सेट पूरा। अब आराम करो।' },
  plan_easier: { en: 'Your physio chose this. Go slower, or skip it and tell them.', hi: 'यह आपके फ़िज़ियो ने चुना है। धीरे करो, या छोड़ दो और उन्हें बताओ।' },
  plan_next: { en: 'Say "done" if you finished this set, or "skip" to leave this exercise.', hi: 'सेट पूरा हुआ तो "हो गया" बोलो। छोड़ना है तो "स्किप" बोलो।' },
  plan_later: { en: 'Okay. Your plan will be here when you are ready.', hi: 'ठीक है। जब तैयार हो, प्लान यहीं मिलेगा।' },
  plan_hurt: { en: "Stop here. We're done for today. Please contact your physio before you exercise again.", hi: 'यहीं रुक जाओ। आज के लिए बस। दोबारा करने से पहले अपने फ़िज़ियो से बात करो।' },
  plan_done: { en: "That's the whole plan. Well done!", hi: 'पूरा प्लान हो गया। शाबाश!' }
};
export const MOVE_NAMES = { rest: 'Rest' };
for (const [id, e] of Object.entries(LIBRARY)) {
  MOVE_NAMES[id] = e.name.en;
  LINES[id] = e.how;
  LINES['upnext_' + id] = { en: `Next is ${e.name.en}.`, hi: `इसके बाद ${e.name.hi}।` };
}
