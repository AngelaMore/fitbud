// Every exercise FitBud knows. Daily routines and the physio's exercise picker both read from here.
// The wording is general guidance and has not been checked by a physiotherapist.
// kind and amount are starting values for a physio plan: reps, or seconds to hold. fig is false where there is no drawing yet.
const x = (area, kind, amount, en, hi, how, howHi, more = {}) => ({ area, kind, amount, name: { en, hi }, how: { en: how, hi: howHi }, gentle: false, fig: true, ...more });
const gentle = { gentle: true, fig: false };

export const AREAS = { neck: 'Neck', shoulder: 'Shoulders', arm: 'Elbows and hands', chest: 'Chest', back: 'Back', core: 'Tummy', hip: 'Hips', knee: 'Knees', ankle: 'Ankles', balance: 'Balance', whole: 'Whole body' };

export const LIBRARY = {
  march: x('whole', 'hold', 30, 'March on the spot', 'कदमताल', 'March on the spot. Swing your arms.', 'अपनी जगह पर कदमताल करो। हाथ भी हिलाओ।', { gentle: true }),
  jumpingjacks: x('whole', 'reps', 15, 'Jumping jacks', 'जंपिंग जैक', 'Jump your feet apart and swing your arms up. Then back.', 'कूदकर पैर खोलो और हाथ ऊपर ले जाओ। फिर वापस।'),
  highknees: x('whole', 'hold', 20, 'High knees', 'हाई नीज़', 'Run on the spot. Bring your knees up high.', 'अपनी जगह पर दौड़ो। घुटने ऊपर तक लाओ।'),
  armcircles: x('shoulder', 'reps', 10, 'Arm circles', 'आर्म सर्कल', 'Arms out to the sides. Draw slow circles.', 'हाथ बगल में फैलाओ। धीरे-धीरे गोल घुमाओ।', { gentle: true }),
  sidebends: x('back', 'reps', 10, 'Standing side bends', 'साइड बेंड', 'Bend slowly to one side, then the other.', 'धीरे से एक तरफ झुको, फिर दूसरी तरफ।', { gentle: true }),
  deadbug: x('core', 'reps', 10, 'Dead bug', 'डेड बग', 'On your back. Lower the opposite arm and leg, then switch.', 'पीठ के बल लेटो। उल्टा हाथ और सीधा पैर नीचे लाओ, फिर बदलो।'),
  crunches: x('core', 'reps', 10, 'Crunches', 'क्रंचेस', "Lift your shoulders, then lower slowly. Don't pull your neck.", 'कंधे उठाओ, फिर धीरे से नीचे आओ। गर्दन मत खींचो।'),
  heeltaps: x('core', 'reps', 12, 'Heel taps', 'हील टैप', 'Knees bent. Reach for one heel, then the other.', 'घुटने मोड़ो। एक एड़ी छुओ, फिर दूसरी।'),
  plank: x('core', 'hold', 20, 'Forearm plank', 'प्लैंक', 'Elbows under shoulders. Body in one straight line.', 'कोहनियाँ कंधों के नीचे। शरीर एक सीध में।'),
  climbers: x('core', 'reps', 12, 'Slow mountain climbers', 'माउंटेन क्लाइंबर', 'Bring one knee in, then the other. Slow and steady.', 'एक घुटना आगे लाओ, फिर दूसरा। आराम से।'),
  cobra: x('back', 'hold', 15, 'Cobra stretch', 'कोबरा स्ट्रेच', 'On your front. Gently lift your chest.', 'पेट के बल लेटो। छाती धीरे से उठाओ।', { gentle: true }),
  kneestochest: x('back', 'hold', 20, 'Knees to chest', 'घुटने छाती तक', 'On your back. Hug your knees in.', 'पीठ के बल लेटो। घुटनों को छाती से लगाओ।', { gentle: true }),
  childspose: x('back', 'hold', 30, "Child's pose", 'बालासन', 'Sit back on your heels, arms forward. Breathe.', 'एड़ियों पर बैठो, हाथ आगे। साँस लो।', { gentle: true }),
  pushups: x('chest', 'reps', 8, 'Push-ups', 'पुश-अप', 'Hands under shoulders. Lower your chest, then push up.', 'हाथ कंधों के नीचे। छाती नीचे लाओ, फिर ऊपर धकेलो।'),
  widepushups: x('chest', 'reps', 8, 'Wide push-ups', 'वाइड पुश-अप', 'Hands wider than your shoulders. Lower slowly, push up.', 'हाथ कंधों से चौड़े रखो। धीरे नीचे जाओ, ऊपर आओ।'),
  shouldertaps: x('chest', 'reps', 10, 'Shoulder taps', 'शोल्डर टैप', 'Hold the top of a push-up. Tap one shoulder, then the other.', 'पुश-अप की ऊपर वाली पोज़ीशन। एक कंधा छुओ, फिर दूसरा।'),
  floorangels: x('shoulder', 'reps', 10, 'Floor angels', 'फ्लोर एंजल', 'On your back. Slide your arms up past your head, then down.', 'पीठ के बल लेटो। हाथ सिर के ऊपर ले जाओ, फिर नीचे लाओ।', { gentle: true }),
  squats: x('knee', 'reps', 10, 'Squats', 'स्क्वाट', 'Feet apart. Sit back as if into a chair, then stand.', 'पैर खोलो। जैसे कुर्सी पर बैठते हो वैसे नीचे जाओ, फिर उठो।'),
  squathold: x('knee', 'hold', 20, 'Squat hold', 'स्क्वाट होल्ड', 'Sit halfway down and hold. Keep breathing.', 'आधा नीचे बैठो और रुके रहो। साँस लेते रहो।'),
  reverselunges: x('hip', 'reps', 10, 'Reverse lunges', 'रिवर्स लंज', 'Step one foot back and bend both knees. Then switch.', 'एक पैर पीछे रखो और दोनों घुटने मोड़ो। फिर बदलो।'),
  bridge: x('hip', 'reps', 10, 'Bridge', 'ब्रिज', 'On your back, knees bent. Lift your hips, then lower slowly.', 'पीठ के बल लेटो, घुटने मोड़ो। कूल्हे उठाओ, फिर धीरे से नीचे।', { gentle: true }),
  calfraises: x('ankle', 'reps', 12, 'Calf raises', 'एड़ी उठाना', 'Rise onto your toes, then lower slowly.', 'पंजों पर उठो, फिर धीरे से नीचे आओ।', { gentle: true }),
  superman: x('back', 'reps', 8, 'Superman', 'सुपरमैन', 'On your front. Lift your arms and legs a little, then lower.', 'पेट के बल लेटो। हाथ और पैर थोड़ा उठाओ, फिर नीचे लाओ।'),
  birddog: x('back', 'reps', 10, 'Bird dog', 'बर्ड डॉग', 'On hands and knees. Reach the opposite arm and leg, then switch.', 'हाथों और घुटनों पर आओ। उल्टा हाथ और सीधा पैर फैलाओ, फिर बदलो।'),
  catcow: x('back', 'reps', 10, 'Cat and cow', 'कैट-काउ', 'On hands and knees. Round your back, then let it sink.', 'हाथों और घुटनों पर आओ। पीठ गोल करो, फिर ढीली छोड़ो।', { gentle: true }),
  hipflexor: x('hip', 'hold', 20, 'Kneeling hip stretch', 'हिप स्ट्रेच', 'One knee down, one foot in front. Ease your hips forward.', 'एक घुटना नीचे, एक पैर आगे। कूल्हे धीरे से आगे लाओ।'),

  chintucks: x('neck', 'reps', 10, 'Chin tucks', 'चिन टक', 'Sit tall. Slide your chin straight back, then relax.', 'सीधे बैठो। ठुड्डी सीधे पीछे खींचो, फिर ढीला छोड़ो।', gentle),
  neckturns: x('neck', 'reps', 8, 'Neck turns', 'गर्दन घुमाना', 'Sit tall. Look slowly over one shoulder, then the other.', 'सीधे बैठो। धीरे से एक कंधे की तरफ देखो, फिर दूसरे की।', gentle),
  necktilts: x('neck', 'hold', 15, 'Neck side stretch', 'गर्दन स्ट्रेच', 'Let your ear drop towards your shoulder. Hold gently.', 'कान को कंधे की तरफ झुकाओ। आराम से रोको।', gentle),
  shoulderrolls: x('shoulder', 'reps', 10, 'Shoulder rolls', 'कंधे घुमाना', 'Roll your shoulders up, back and down.', 'कंधे ऊपर, पीछे और नीचे घुमाओ।', gentle),
  bladesqueeze: x('shoulder', 'reps', 10, 'Shoulder blade squeeze', 'शोल्डर ब्लेड स्क्वीज़', 'Sit tall. Draw your shoulder blades together, then relax.', 'सीधे बैठो। पीठ के दोनों पंखों को पास लाओ, फिर ढीला छोड़ो।', gentle),
  pendulum: x('shoulder', 'hold', 30, 'Pendulum swing', 'पेंडुलम स्विंग', 'Lean on a table. Let the other arm hang and swing gently.', 'मेज़ का सहारा लो। दूसरा हाथ लटकाओ और आराम से झुलाओ।', gentle),
  wallwalk: x('shoulder', 'reps', 8, 'Finger walk up the wall', 'दीवार पर उँगलियाँ चलाना', 'Face a wall. Walk your fingers up, then back down.', 'दीवार की तरफ खड़े हो। उँगलियाँ ऊपर चलाओ, फिर नीचे लाओ।', gentle),
  wallpushups: x('chest', 'reps', 10, 'Wall push-ups', 'दीवार पुश-अप', 'Hands on a wall. Bend your elbows, then push away.', 'हाथ दीवार पर रखो। कोहनियाँ मोड़ो, फिर धकेलो।', gentle),
  wristbends: x('arm', 'reps', 10, 'Wrist bends', 'कलाई मोड़ना', 'Rest your forearm on a table. Bend your wrist up, then down.', 'बाँह मेज़ पर रखो। कलाई ऊपर मोड़ो, फिर नीचे।', gentle),
  fistopen: x('arm', 'reps', 10, 'Open and close your fist', 'मुट्ठी खोलना-बंद करना', 'Make a soft fist, then spread your fingers wide.', 'हल्की मुट्ठी बनाओ, फिर उँगलियाँ पूरी फैलाओ।', gentle),
  elbowbends: x('arm', 'reps', 10, 'Elbow bends', 'कोहनी मोड़ना', 'Bend your elbow all the way, then straighten it slowly.', 'कोहनी पूरी मोड़ो, फिर धीरे से सीधी करो।', gentle),
  pelvictilts: x('back', 'reps', 10, 'Pelvic tilts', 'पेल्विक टिल्ट', 'On your back, knees bent. Press your lower back down, then relax.', 'पीठ के बल लेटो, घुटने मोड़ो। कमर ज़मीन पर दबाओ, फिर ढीला छोड़ो।', gentle),
  kneerolls: x('back', 'reps', 10, 'Knee rolls', 'घुटने घुमाना', 'On your back, knees bent. Let your knees roll side to side.', 'पीठ के बल लेटो, घुटने मोड़ो। घुटने एक तरफ, फिर दूसरी तरफ ले जाओ।', gentle),
  clamshells: x('hip', 'reps', 10, 'Clamshells', 'क्लैमशेल', 'On your side, knees bent. Lift the top knee, keep feet together.', 'करवट लेटो, घुटने मोड़ो। ऊपर वाला घुटना उठाओ, पैर साथ रखो।', gentle),
  sidelegraise: x('hip', 'reps', 10, 'Side leg raise', 'साइड लेग रेज़', 'Hold a chair. Lift one leg out to the side, then lower.', 'कुर्सी पकड़ो। एक पैर बगल में उठाओ, फिर नीचे लाओ।', gentle),
  backlegraise: x('hip', 'reps', 10, 'Back leg raise', 'बैक लेग रेज़', 'Hold a chair. Move one straight leg back, then return.', 'कुर्सी पकड़ो। एक सीधा पैर पीछे ले जाओ, फिर वापस लाओ।', gentle),
  heelslides: x('knee', 'reps', 10, 'Heel slides', 'हील स्लाइड', 'On your back. Slide your heel towards you, then back out.', 'पीठ के बल लेटो। एड़ी अपनी तरफ सरकाओ, फिर वापस ले जाओ।', gentle),
  quadsets: x('knee', 'hold', 5, 'Thigh squeeze', 'जाँघ कसना', 'Leg straight. Press the back of your knee down and hold.', 'पैर सीधा रखो। घुटने का पिछला हिस्सा नीचे दबाओ और रोको।', gentle),
  straightleg: x('knee', 'reps', 10, 'Straight leg raise', 'सीधा पैर उठाना', 'On your back, one knee bent. Lift the straight leg, then lower.', 'पीठ के बल लेटो, एक घुटना मोड़ो। सीधा पैर उठाओ, फिर नीचे लाओ।', gentle),
  kneeextension: x('knee', 'reps', 10, 'Seated knee straightening', 'बैठकर घुटना सीधा करना', 'Sit on a chair. Straighten one knee, then lower slowly.', 'कुर्सी पर बैठो। एक घुटना सीधा करो, फिर धीरे से नीचे लाओ।', gentle),
  minisquats: x('knee', 'reps', 8, 'Mini squats with a chair', 'कुर्सी के साथ मिनी स्क्वाट', 'Hold a chair back. Bend your knees a little, then stand tall.', 'कुर्सी की पीठ पकड़ो। घुटने थोड़े मोड़ो, फिर सीधे खड़े हो।', gentle),
  anklepumps: x('ankle', 'reps', 15, 'Ankle pumps', 'एंकल पंप', 'Point your toes away, then pull them towards you.', 'पंजे आगे की तरफ करो, फिर अपनी तरफ खींचो।', gentle),
  anklecircles: x('ankle', 'reps', 10, 'Ankle circles', 'टखने घुमाना', 'Lift one foot. Draw slow circles with your toes.', 'एक पैर उठाओ। पंजे से धीरे-धीरे गोल घुमाओ।', gentle),
  calfstretch: x('ankle', 'hold', 20, 'Calf stretch at a wall', 'दीवार पर पिंडली स्ट्रेच', 'Hands on a wall, one foot back. Press that heel down.', 'हाथ दीवार पर, एक पैर पीछे। पीछे वाली एड़ी नीचे दबाओ।', gentle),
  sittostand: x('balance', 'reps', 8, 'Sit to stand', 'बैठना और खड़े होना', 'Sit on a steady chair. Stand up, then sit down slowly.', 'मज़बूत कुर्सी पर बैठो। खड़े हो, फिर धीरे से बैठो।', gentle),
  onelegstand: x('balance', 'hold', 10, 'Stand on one leg', 'एक पैर पर खड़े होना', 'Hold a chair or counter. Lift one foot and stay tall.', 'कुर्सी या काउंटर पकड़ो। एक पैर उठाओ और सीधे रहो।', gentle),
  tandemstand: x('balance', 'hold', 15, 'Heel to toe stand', 'एड़ी से पंजा खड़े होना', 'Hold something steady. Stand with one foot right in front of the other.', 'कुछ मज़बूत पकड़ो। एक पैर ठीक दूसरे के आगे रखकर खड़े हो।', gentle),
  seatedmarch: x('balance', 'reps', 12, 'Seated march', 'बैठकर कदमताल', 'Sit tall on a chair. Lift one knee, then the other.', 'कुर्सी पर सीधे बैठो। एक घुटना उठाओ, फिर दूसरा।', gentle),
  seatedtoetaps: x('balance', 'reps', 12, 'Seated toe taps', 'बैठकर पंजे उठाना', 'Sit on a chair, heels down. Lift your toes, then lower.', 'कुर्सी पर बैठो, एड़ियाँ नीचे। पंजे उठाओ, फिर नीचे लाओ।', gentle)
};

// Marathi names and instructions, for the moves the daily workouts use. The physio's screens don't show them.
const MARATHI = {
  march: ['जागेवर चालणे', 'जागेवरच चाला. हातही हलवा.'],
  jumpingjacks: ['जंपिंग जॅक', 'उडी मारून पाय लांब करा आणि हात वर न्या. मग परत.'],
  highknees: ['हाय नीज', 'जागेवरच धावा. गुडघे वरपर्यंत आणा.'],
  armcircles: ['आर्म सर्कल', 'हात बाजूला पसरा. हळूहळू गोल फिरवा.'],
  sidebends: ['साइड बेंड', 'हळूच एका बाजूला वाका, मग दुसऱ्या बाजूला.'],
  deadbug: ['डेड बग', 'पाठीवर झोपा. एक हात आणि विरुद्ध पाय खाली आणा, मग बदला.'],
  crunches: ['क्रंचेस', 'खांदे उचला, मग हळूच खाली या. मान ओढू नका.'],
  heeltaps: ['हील टॅप', 'गुडघे वाकवा. एका टाचेला हात लावा, मग दुसरीला.'],
  plank: ['प्लँक', 'कोपर खांद्यांच्या खाली. शरीर एका सरळ रेषेत.'],
  climbers: ['माउंटन क्लाइंबर', 'एक गुडघा पुढे आणा, मग दुसरा. सावकाश.'],
  cobra: ['कोब्रा स्ट्रेच', 'पोटावर झोपा. छाती हळूच वर उचला.'],
  kneestochest: ['गुडघे छातीकडे', 'पाठीवर झोपा. गुडघे छातीशी धरा.'],
  childspose: ['बालासन', 'टाचांवर बसा, हात पुढे. श्वास घ्या.'],
  pushups: ['पुश-अप', 'हात खांद्यांच्या खाली. छाती खाली न्या, मग वर ढकला.'],
  widepushups: ['वाइड पुश-अप', 'हात खांद्यांपेक्षा लांब ठेवा. हळू खाली जा, वर या.'],
  shouldertaps: ['शोल्डर टॅप', 'पुश-अपच्या वरच्या स्थितीत राहा. एका खांद्याला हात लावा, मग दुसऱ्याला.'],
  floorangels: ['फ्लोअर एंजल', 'पाठीवर झोपा. हात डोक्याच्या वर सरकवा, मग खाली आणा.'],
  squats: ['स्क्वॉट', 'पाय थोडे लांब ठेवा. खुर्चीवर बसल्यासारखे खाली जा, मग उठा.'],
  squathold: ['स्क्वॉट होल्ड', 'अर्धे खाली बसा आणि थांबा. श्वास घेत राहा.'],
  reverselunges: ['रिव्हर्स लंज', 'एक पाय मागे ठेवा आणि दोन्ही गुडघे वाकवा. मग बदला.'],
  bridge: ['ब्रिज', 'पाठीवर झोपा, गुडघे वाकवा. कंबर उचला, मग हळूच खाली.'],
  calfraises: ['टाचा उचलणे', 'चवड्यांवर उठा, मग हळूच खाली या.'],
  superman: ['सुपरमॅन', 'पोटावर झोपा. हात आणि पाय थोडे उचला, मग खाली आणा.'],
  birddog: ['बर्ड डॉग', 'हात आणि गुडघ्यांवर या. एक हात आणि विरुद्ध पाय लांब करा, मग बदला.'],
  catcow: ['कॅट-काउ', 'हात आणि गुडघ्यांवर या. पाठ गोल करा, मग सैल सोडा.'],
  hipflexor: ['हिप स्ट्रेच', 'एक गुडघा खाली, एक पाय पुढे. कंबर हळूच पुढे आणा.']
};
for (const [id, [name, how]] of Object.entries(MARATHI)) { LIBRARY[id].name.mr = name; LIBRARY[id].how.mr = how; }

export function searchLibrary(text = '', area = '', gentleOnly = false) {
  const words = text.toLowerCase().normalize('NFC').split(/\s+/).filter(Boolean);
  return Object.entries(LIBRARY).filter(([, e]) => (!area || e.area === area) && (!gentleOnly || e.gentle) &&
    words.every(w => [e.name.en, e.name.hi, e.how.en, AREAS[e.area]].some(s => s.toLowerCase().normalize('NFC').includes(w)))).map(([id]) => id);
}
