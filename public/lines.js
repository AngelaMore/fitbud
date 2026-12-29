import { LIBRARY } from './library.js';

// Everything the coach says. Edit freely: audio is made from these words.
// A line without mr is translated from the English, like the other eight languages.
export const LINES = {
  // Said when someone picks a coach. Shanti's words, here and below, are in coaches.js.
  meet: { en: "I'm Josh! Let's move, let's sweat, let's go!", hi: 'मैं जोश! चलो, पसीना बहाते हैं, मज़ा आएगा!', mr: 'मी जोश! चला, घाम गाळूया, मजा येईल!' },
  start: { en: "Josh here. Ten minutes, you and me. Let's go!", hi: 'मैं जोश! बस दस मिनट, आप और मैं। चलो शुरू करें!', mr: 'मी जोश! फक्त दहा मिनिटं, तुम्ही आणि मी. चला, सुरू करूया!' },
  start_short: { en: "Josh here. Just three minutes. Let's go!", hi: 'मैं जोश! बस तीन मिनट। चलो शुरू करें!', mr: 'मी जोश! फक्त तीन मिनिटं. चला, सुरू करूया!' },
  call: { en: "It's Josh! Ten minutes of abs. Are you in?", hi: 'मैं जोश बोल रहा हूँ! दस मिनट एब्स। चलें?', mr: 'मी जोश बोलतोय! दहा मिनिटं पोटाचा व्यायाम. करूया का?' },
  offer_short: { en: "Long day? Three minutes still counts. Let's do that.", hi: 'थकान है? तीन मिनट भी गिने जाते हैं। चलो, वही करते हैं।', mr: 'खूप दमलात का? तीन मिनिटंही मोजली जातात. चला, तेवढंच करूया.' },
  decline: { en: "Okay, rest today. I'll call you tomorrow.", hi: 'ठीक है, आज आराम करो। कल फिर कॉल करूँगा।', mr: 'ठीक आहे, आज आराम करा. मी उद्या पुन्हा कॉल करेन.' },
  decline_hurt: { en: 'Then rest. If it keeps hurting, please see a doctor.', hi: 'तो आराम करो। दर्द बना रहे तो डॉक्टर को दिखाओ।', mr: 'मग आराम करा. दुखणं थांबलं नाही तर डॉक्टरांना दाखवा.' },
  halfway: { en: 'Halfway through this one. Stay with me.', hi: 'आधा हो गया। मेरे साथ बने रहो।', mr: 'अर्धं झालं. माझ्यासोबत राहा.' },
  push1: { en: 'Strong! Keep breathing.', hi: 'बहुत बढ़िया! साँस लेते रहो।', mr: 'जबरदस्त! श्वास घेत राहा.' },
  push2: { en: 'You showed up today. That matters.', hi: 'आज आप आए, यही सबसे बड़ी बात है।', mr: 'आज तुम्ही आलात, हेच महत्त्वाचं आहे.' },
  push3: { en: 'Slow is fine. Stopping is not the plan!', hi: 'धीरे चलेगा, रुकना प्लान में नहीं है!', mr: 'हळू चालेल, पण थांबायचं नाही!' },
  round2: { en: 'Round one is done. Same five moves, one more time.', hi: 'पहला राउंड पूरा। वही पाँच मूव, बस एक बार और।', mr: 'पहिला राउंड पूर्ण. तेच पाच मूव्ह, अजून एकदा.' },
  rest: { en: 'Rest. Breathe.', hi: 'आराम करो। साँस लो।', mr: 'विश्रांती घ्या. श्वास घ्या.' },
  // Said on some rests when Josh can hear, to start a chat.
  rest_talk1: { en: 'Rest. How is it going? Tell me.', hi: 'आराम करो। कैसा लग रहा है? बताओ।', mr: 'विश्रांती घ्या. कसं वाटतंय? सांगा.' },
  rest_talk2: { en: 'Breathe. So, how was your day?', hi: 'साँस लो। और बताओ, आज का दिन कैसा रहा?', mr: 'श्वास घ्या. मग, आजचा दिवस कसा गेला?' },
  rest_talk3: { en: 'Rest. Which song would you play right now?', hi: 'आराम करो। अभी कौन सा गाना चलाओगे?', mr: 'विश्रांती घ्या. आत्ता कोणतं गाणं लावाल?' },
  done: { en: 'Done! Your streak is alive. Proud of you.', hi: 'हो गया! आपकी स्ट्रीक ज़िंदा है। शाबाश!', mr: 'झालं! तुमची स्ट्रीक टिकली. शाब्बास!' },
  paused: { en: 'Paused. Say "start" when you\'re ready.', hi: 'रोक दिया। तैयार हो तो "शुरू" बोलो।', mr: 'थांबलो. तयार झालात की "सुरू" म्हणा.' },
  resumed: { en: 'And we go again.', hi: 'चलो, फिर से।', mr: 'चला, पुन्हा सुरू.' },
  hurt: { en: "Stop there. If it still hurts, don't continue today.", hi: 'यहीं रुक जाओ। दर्द बना रहे तो आज आगे मत करो।', mr: 'इथेच थांबा. अजून दुखत असेल तर आज पुढे करू नका.' },
  easy_march: { en: 'Take smaller steps.', hi: 'छोटे कदम लो।', mr: 'छोटी पावलं टाका.' },
  easy_sidebends: { en: 'Make the bends smaller.', hi: 'थोड़ा कम झुको।', mr: 'थोडं कमी वाका.' },
  easy_deadbug: { en: 'Move only your legs.', hi: 'सिर्फ़ पैर चलाओ।', mr: 'फक्त पाय हलवा.' },
  easy_crunches: { en: 'Lift only your head and shoulders.', hi: 'सिर्फ़ सिर और कंधे उठाओ।', mr: 'फक्त डोकं आणि खांदे उचला.' },
  easy_heeltaps: { en: 'Keep your head down.', hi: 'सिर ज़मीन पर रखो।', mr: 'डोकं जमिनीवर ठेवा.' },
  easy_plank: { en: 'Put your knees on the floor.', hi: 'घुटने ज़मीन पर रख लो।', mr: 'गुडघे जमिनीवर टेकवा.' },
  easy_climbers: { en: 'Step one foot in at a time.', hi: 'एक-एक पैर आगे रखो।', mr: 'एकेक पाय पुढे ठेवा.' },
  easy_rest: { en: 'Keep breathing. You have time.', hi: 'साँस लेते रहो। अभी समय है।', mr: 'श्वास घेत राहा. अजून वेळ आहे.' },
  easy_cobra: { en: 'Stay low on your forearms.', hi: 'कोहनियों पर नीचे ही रहो।', mr: 'कोपरांवर खालीच राहा.' },
  easy_kneestochest: { en: 'Do one knee at a time.', hi: 'एक-एक घुटना लाओ।', mr: 'एका वेळी एकच गुडघा घ्या.' },
  easy_childspose: { en: 'Open your knees wider.', hi: 'घुटने थोड़े और खोलो।', mr: 'गुडघे थोडे अजून लांब ठेवा.' },
  easy_jumpingjacks: { en: "Don't jump. Step out one foot at a time.", hi: 'कूदो मत। एक-एक पैर बाहर रखो।', mr: 'उडी मारू नका. एकेक पाय बाहेर ठेवा.' },
  easy_highknees: { en: 'Just march on the spot instead.', hi: 'दौड़ो मत, बस कदमताल करो।', mr: 'धावू नका, फक्त जागेवर चाला.' },
  easy_armcircles: { en: 'Make the circles smaller.', hi: 'गोले छोटे कर लो।', mr: 'गोल छोटे करा.' },
  easy_pushups: { en: 'Put your knees on the floor.', hi: 'घुटने ज़मीन पर रख लो।', mr: 'गुडघे जमिनीवर टेकवा.' },
  easy_widepushups: { en: 'Put your knees down and go halfway.', hi: 'घुटने नीचे रखो और आधा ही नीचे जाओ।', mr: 'गुडघे टेकवा आणि अर्धंच खाली जा.' },
  easy_shouldertaps: { en: 'Do it with your knees down.', hi: 'घुटने नीचे रखकर करो।', mr: 'गुडघे टेकवून करा.' },
  easy_floorangels: { en: 'Go only as far as feels easy.', hi: 'जितना आराम से हो, उतना ही करो।', mr: 'जेवढं सहज होईल तेवढंच करा.' },
  easy_squats: { en: 'Go only halfway down.', hi: 'सिर्फ़ आधा नीचे जाओ।', mr: 'फक्त अर्धंच खाली जा.' },
  easy_squathold: { en: 'Stand a little taller.', hi: 'थोड़ा ऊपर उठ जाओ।', mr: 'थोडं वर उठा.' },
  easy_reverselunges: { en: 'Take a smaller step. Hold a wall if you like.', hi: 'छोटा कदम लो। चाहो तो दीवार पकड़ लो।', mr: 'छोटं पाऊल घ्या. हवं तर भिंतीचा आधार घ्या.' },
  easy_bridge: { en: 'Lift your hips just a little.', hi: 'कूल्हे थोड़े ही उठाओ।', mr: 'कंबर थोडीच उचला.' },
  easy_calfraises: { en: 'Hold a wall and rise a little.', hi: 'दीवार पकड़ो और थोड़ा ही उठो।', mr: 'भिंतीचा आधार घ्या आणि थोडंच वर उठा.' },
  easy_superman: { en: 'Lift only your arms.', hi: 'सिर्फ़ हाथ उठाओ।', mr: 'फक्त हात उचला.' },
  easy_birddog: { en: 'Move only your leg.', hi: 'सिर्फ़ पैर चलाओ।', mr: 'फक्त पाय हलवा.' },
  easy_catcow: { en: 'Make the movement smaller.', hi: 'थोड़ा कम हिलाओ।', mr: 'हालचाल थोडी कमी करा.' },
  easy_hipflexor: { en: 'Put a cushion under your knee.', hi: 'घुटने के नीचे तकिया रख लो।', mr: 'गुडघ्याखाली उशी ठेवा.' },
  start_routine: { en: "Josh here. Today's workout is ready. Let's go!", hi: 'मैं जोश! आज का वर्कआउट तैयार है। चलो शुरू करें!', mr: 'मी जोश! आजचा वर्कआउट तयार आहे. चला, सुरू करूया!' },
  call_routine: { en: "It's Josh! Today's workout is ready. Are you in?", hi: 'मैं जोश बोल रहा हूँ! आज का वर्कआउट तैयार है। चलें?', mr: 'मी जोश बोलतोय! आजचा वर्कआउट तयार आहे. करूया का?' },
  round_next: { en: 'That round is done. Same moves again.', hi: 'यह राउंड पूरा। वही मूव, फिर से।', mr: 'हा राउंड पूर्ण. तेच मूव्ह, पुन्हा एकदा.' },
  round_last: { en: 'Last round. Same moves, one more time.', hi: 'आखिरी राउंड। वही मूव, बस एक बार और।', mr: 'शेवटचा राउंड. तेच मूव्ह, अजून एकदा.' },
  set_next: { en: 'Same move, one more time.', hi: 'वही मूव, बस एक बार और।', mr: 'तोच मूव्ह, अजून एकदा.' },
  last_move: { en: 'This is the last one.', hi: 'यह आखिरी है।', mr: 'हा शेवटचा आहे.' },
  // Bad days and walks.
  vent_open: { en: "Bad day? Tell me. I'm listening.", hi: 'दिन खराब गया? बताओ, मैं सुन रहा हूँ।', mr: 'दिवस वाईट गेला का? सांगा, मी ऐकतोय.' },
  vent_heard: { en: "I'm with you. That sounds like a lot.", hi: 'मैं साथ हूँ। यह आसान नहीं रहा होगा।', mr: 'मी सोबत आहे. हे सोपं नसणार.' },
  vent_offer: { en: "Let's take a short walk, fifteen minutes. I'll come with you. Shall we?", hi: 'चलो, थोड़ा टहलते हैं, बस पंद्रह मिनट। मैं साथ चलूँगा। चलें?', mr: 'चला, थोडं चालून येऊया, फक्त पंधरा मिनिटं. मी सोबत येतो. जाऊया का?' },
  vent_stay: { en: "That's fine. No walk. I'm still here if you want to talk.", hi: 'कोई बात नहीं। वॉक रहने दो। बात करनी हो तो मैं यहीं हूँ।', mr: 'काही हरकत नाही. वॉक नको. बोलावंसं वाटलं तर मी इथेच आहे.' },
  vent_deaf: { en: "I can't hear you right now, but I can still walk with you. Shall we?", hi: 'अभी आपकी आवाज़ नहीं आ रही, पर मैं साथ चल सकता हूँ। चलें?', mr: 'आत्ता तुमचा आवाज येत नाही, पण मी सोबत चालू शकतो. जाऊया का?' },
  // tr is what gets translated: the number itself stays on the screen, where no translation can change it.
  help: { tr: 'This sounds bigger than a bad day. Please talk to a real person now. The free number is on your screen.', en: 'This sounds bigger than a bad day. Please talk to a real person now. Call Tele MANAS on one four four one six. It is free, day and night.', hi: 'यह सिर्फ़ एक बुरे दिन से बड़ी बात लगती है। अभी किसी इंसान से बात करो। टेली मानस को एक चार चार एक छह पर कॉल करो। यह मुफ़्त है, दिन रात।', mr: 'ही गोष्ट एका वाईट दिवसापेक्षा मोठी वाटते. कृपया आत्ताच खऱ्या माणसाशी बोला. टेली मानसला एक चार चार एक सहा वर कॉल करा. ते मोफत आहे, दिवसरात्र.' },
  walk_start: { en: "Let's walk, easy pace. Outside or around the house. Watch the road, and talk to me about anything.", hi: 'चलो, आराम से चलते हैं। बाहर या घर में ही। रास्ता देखते रहना, और जो मन हो मुझसे बात करना।', mr: 'चला, आरामात चालूया. बाहेर किंवा घरातच. रस्त्याकडे लक्ष ठेवा, आणि माझ्याशी काहीही बोला.' },
  walk_look: { en: 'Drop your shoulders. Take one slow breath.', hi: 'कंधे ढीले छोड़ो। एक लंबी साँस लो।', mr: 'खांदे सैल सोडा. एक दीर्घ श्वास घ्या.' },
  walk_ask: { en: "What's one small thing that went okay today?", hi: 'आज की एक छोटी सी अच्छी बात क्या थी?', mr: 'आजची एक छोटी चांगली गोष्ट कोणती?' },
  walk_half: { en: 'Halfway. If you went out, this is a good place to turn back.', hi: 'आधा हो गया। बाहर हो तो अब वापस मुड़ सकते हो।', mr: 'अर्धं झालं. बाहेर असाल तर आता परत फिरू शकता.' },
  walk_nearly: { en: 'Nearly there. Just a little more.', hi: 'बस थोड़ा सा और। पहुँचने वाले हैं।', mr: 'जवळजवळ झालंच. अजून थोडंसं.' },
  walk_stopped: { en: 'Still with me? The clock is waiting for you.', hi: 'साथ हो ना? घड़ी आपका इंतज़ार कर रही है।', mr: 'सोबत आहात ना? घड्याळ तुमची वाट पाहतंय.' },
  walk_quiet: { en: "Okay, I'll be quiet. I'm still walking with you.", hi: 'ठीक है, मैं चुप रहूँगा। साथ चल रहा हूँ।', mr: 'ठीक आहे, मी शांत राहतो. सोबत चालतोय.' },
  walk_hurt: { en: "Stop and sit down. If it doesn't pass, please see a doctor.", hi: 'रुको और बैठ जाओ। ठीक न लगे तो डॉक्टर को दिखाओ।', mr: 'थांबा आणि खाली बसा. बरं वाटलं नाही तर डॉक्टरांना दाखवा.' },
  walk_done: { en: "That's our walk done. I'm proud of you.", hi: 'हमारी वॉक पूरी हुई। शाबाश!', mr: 'आपला वॉक पूर्ण झाला. शाब्बास!' },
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
  LINES['upnext_' + id] = { en: `Next is ${e.name.en}.`, hi: `इसके बाद ${e.name.hi}।`, ...(e.name.mr ? { mr: `यानंतर ${e.name.mr}.` } : {}) };
}
