# FitBud

Meet Josh, a workout coach you can talk to. A different workout each day, 20 minutes at most, no equipment. *Josh* (जोश) means energy.

You can also just chat: he answers while you exercise, and asks how you are on some rests. See [Talk with Josh](#talk-with-josh).

Mid-plank your hands are busy and your phone is on the floor, so you talk: say "pause", "next", "I'm tired" or "Josh, how many are left?" in Hindi or English. Skip a day and Josh calls you inside the app. Say you're tired and he offers three minutes instead.

## Two coaches

Pick a coach on the first page or at home. **Josh** (जोश, energy) is quick and lively. **Shanti** (शांति, peace) is calm and soothing. The voice, the words, the picture and the way they answer all follow the choice, and it is saved to the account. Both are gentler on bad days, on walks and when something hurts.

- Voices: `VOICES` in `sarvam.js`, with Sarvam's `shubh_enhi_companion` for Josh and `ishita_enhi_companion` for Shanti. Set `SARVAM_SPEAKER` or `SARVAM_SPEAKER_HER` to try others.
- Words: `public/coaches.js`. The app is written for Josh; Shanti's version changes the name, the Hindi and Marathi verb endings and the exclamation marks, and has its own wording for the lines where the tone matters.

## Talk with Josh

The first pages come in this order:

1. **Opening:** get started, log in, or try without an account.
2. **Step 1:** name, email and a password. The account carries your details, streak, week and goal to another phone.
3. **Step 2:** gender, weight and height (cm or feet). Your BMI, the range it falls in and the healthy weight for your height show on the same page as you type. The ranges are the ones for Indian adults, 18 and over: healthy from 18.5, overweight from 23, obese from 25.
4. **Home:** the calendar first, then the exercise of the day and everything else.

"Pick a goal" on the home screen offers weight loss, weight gain or general fitness, and Josh suggests one from the BMI. Each goal has 10 exercises: two sets of 45 seconds each with 15 seconds of rest, exactly 20 minutes. Picking a goal puts its workout on every other day, with other muscles or a stretch in between, and keeps your rest days.

Step 2 can be skipped. Before the first workout there's a camera check, so that [Josh can count your reps](#josh-watches). You can start without it.

In a workout the microphone is on until you tap the mic button. What you can say:

| Say | What Josh does |
| --- | --- |
| "Too hard", "modify this", "I'm tired" | Swaps the move for a gentler one (`public/easier.js`) for the rest of the workout. On a rest, he eases the next move |
| "Need a break", "pause" | Stops the clock and checks in. "Ready" or Resume starts it again |
| "How much time left?" | Tells you the seconds left in this move |
| "Skip this", "next" | Goes to the next move |
| Anything else | Chats, in one or two short sentences |

- The phrases above the Pause button do the same by tap, with no microphone.
- **Talking never moves the clock.** Only pausing, skipping, pain or a crisis does. `test/josh.browser.js` runs two workouts side by side, one silent and one full of talk, and compares them.
- His face shows whether he is waiting, listening (blue) or speaking (his mouth follows the sound). The words he is saying run beside it, one line at a time.
- Chimes get quieter while anyone talks. There's no music yet; connect it to `voice.back` and it will do the same.
- Edit what he says in `public/chat-lines.js`.

**Backup voice.** If Sarvam can't be reached in a workout, or the day's credits are used up, the browser listens and speaks through the Web Speech API. Orders work as usual, but chat gets simple set replies. Not every browser can listen; the phrases always work. Add `?voice=browser` to try it.

## Josh watches

With the camera on, Josh counts what you do and talks about it as it happens. At the start of every set he says how to do the move and how to hold your posture.

| What happens | What Josh does |
| --- | --- |
| You do the reps | A click and a number for each one. He speaks up at 1, 5, 10, 15, 20 and 30, and the rest starts with your count |
| You stop | Asks if you need a rest, then offers an easier version, then leaves you be |
| You do something else | Says that isn't the move yet. It doesn't count |
| You don't go far enough | One tip for that move. It doesn't count |
| You rush, slow right down or start cutting reps short | Tells you to slow down or rest. After "you're getting tired" he stops cheering for that set |
| You say it hurts | Pauses, switches to the easier version, and neither cheers nor nudges again in that workout |
| You leave the picture | "Step back" shows on the picture, and he says so |

- **Counted:** squats, reverse lunges, jumping jacks, high knees, marching, side bends, push-ups, wide push-ups, mountain climbers, crunches and bridges. **Timed:** plank and squat hold. For the other moves he only notices whether you're moving. In stretches he leaves you alone.
- **The picture stays on the device.** [MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) runs in the browser (`public/watch-worker.js`) and gives 33 joints. `public/reps.js` counts from those, and `public/coach.js` picks what Josh says. Only the count goes to the server, so that he can answer questions about it.
- The model and its code are in `public/vendor/pose` (17 MB, about 9 MB to download, once). It is version 0.10.35 on purpose: version 1.5.0 sends usage figures to Google.
- **Not yet tried on many real people.** It was tuned on made-up bodies and on FitBud's own 3D figure. Floor moves and dark rooms will be the hardest. The limits are at the top of `RULES` in `public/reps.js`, and a physiotherapist hasn't checked them or the posture lines.
- **Reps end the set, not the clock.** For a move he can count, the camera sets a number to reach, such as "Squats × 15" in a 40-second set. The big number counts up, the time taken shows on your picture, and the rest starts when you get there, early or late. The easier version asks for a third fewer. The numbers are `PACE` in `public/reps.js`.
- **Nobody is held there.** The clock takes over if you're hurt or tired, out of the picture for 15 seconds, still for 25 seconds after the planned time, or at two and a half times the planned time. A whole workout can run at most about 6 minutes over. "Next" after half of the reps ends the set. Holds, uncounted moves and workouts without the camera go by the clock.
- **The camera button** beside the microphone turns the camera on and off during a workout. The choice is remembered. If the browser blocks the camera, the app says so.
- Without a camera he follows the clock: halfway, ten seconds left, more than half done, the last five minutes. "Motivate me" and "How many reps?" work any time.

## 3D

Josh, the exercises, the big numbers, the walk and the things that float around them are drawn with [Three.js](https://threejs.org) in `public/scene3d.js`; every pose is in `public/body3d.js`, and the coaches' bodies, hair and faces are in `public/human.js`. The exercises come from the same two drawings per move as before, in `public/figure.js`, so a new move there gets its 3D version by itself.

- **The flat drawings are still there.** They carry the labels for screen readers, and they show when 3D can't: no graphics chip, high-contrast colours, data saver, very little memory, or a phone that turns out too slow (it first draws less sharply, then goes flat). "Turn off 3D" on the home screen does the same.
- **The coaches' bodies.** `public/josh.bin` and `public/her.bin` hold the shapes, with a skin picture and a bump picture next to each. A coach is about 1 MB, comes after the page works, and is fetched only when chosen. The flat drawing stays until then, and for good if a file can't be fetched. `data-coach` on the page (`josh` or `her`) picks the body, and a `coach` event swaps it.
- **Where the bodies come from.** `tools/josh/build.py` makes them from the [MakeHuman](https://github.com/makehumancommunity/makehuman) base mesh, body and face shapes, rig and eye picture, and the masks for lips, eyelids and nails from [MPFB](https://github.com/makehumancommunity/mpfb2). Those assets are released under CC0. The skin pictures, clothes, shoes and hair are made by the scripts here. No real person was copied.
- **Working muscles light up** on the moving body, from the `data-main` and `data-also` lists on the exercise drawing.
- **Movement:** loose things come to rest after five seconds until you touch the page, and nothing sways if the device asks for reduced motion. Text, forms and buttons are ordinary page elements.
- `public/vendor/three.js` holds only the parts in `tools/three-entry.js`, which says how to rebuild it. It is about 150 KB to download, and comes after the page works.
- Computers without a graphics chip stay flat. Add `?3d` to see 3D there anyway, slowly.

## Daily routines

Each weekday has its own workout: chest, legs, abs, back, full body, stretch or rest. You can also pick a cardio day or one of the three goal workouts (`public/goals.js`). The moves for each goal are general guidance and have not been checked by a physiotherapist. Workouts take 15 to 20 minutes with rests, and `public/routines.js` enforces the 20-minute cap. Change any day under "Change my week". "Quick abs day" is the original ten minutes. Planned rest days don't break a streak.

## Calendar, muscles and rest

The home screen opens on a calendar. Each coming day shows its workout, and "Weight" shows the target for each day instead. Tap a day to see which exercises were done and when, and to add an exercise or a body weight by hand.

- **The log** (`public/log.js`): workouts and walks with Josh are saved by themselves. An exercise is saved once half of one set is done. Entries say whether they came from the timer, the camera or by hand.
- **Target weight:** a straight line from today's weight to the target, at half a kilo a week down or a quarter up. It never goes under the healthy range for the height, and there is none for anyone known to be under 18. A first target is suggested from the BMI and goal. The reminder to weigh in comes once a week, and "Hide weight" removes all of it.
- **Muscles** (`public/muscles.js`): each move shows the muscles it works. The info button pauses the clock and shows the rest of the body, the day each muscle is due, and how muscles grow, with sources.
- **Not too much:** no muscle is worked hard two days running. If a changed week does that, the home screen offers to space it out. A second full workout in a day, or one for muscles worked hard yesterday, gets a warning first. The first three workouts have two rounds instead of three. "Sore or in pain?" tells soreness from a strain.

The muscles and advice are general information, and a physiotherapist or doctor should check them.

## Bad days and walks

"Bad day? Tell Josh" is for an ordinary bad day. You talk, he waits for you to pause, answers in a sentence or two, and on his second answer suggests a 15-minute walk together. Three minutes of exercise is the other choice. Saying "bad day" on his call works too.

"Walk with Josh" is the same walk on any day:

- The clock starts with your first steps and waits after about 20 seconds without any. Josh then asks if you're still with him.
- If the phone has no motion sensor, refuses access or misses your steps, the clock simply runs. "I am walking" switches to that by hand.
- Talk to Josh about anything, or press "Quiet": the microphone goes off and he speaks only at halfway, at the end or if you stop.
- A finished walk counts as that day, once, just like a workout.

Steps are an estimate from the motion sensor (`public/walk.js`). Phones share it only over https, and only while the screen is on.

**Josh is not a counsellor.** If someone mentions self-harm, in a physio's plan too, he stops, and the app shows [Tele MANAS](https://pib.gov.in/PressReleasePage.aspx?PRID=1866498) (14416) and 112. Word lists in `public/commands.js` (English, Hindi, Marathi) and `public/crisis.js` (the other eight languages) and the language model all watch for this, and all of them can miss things.

## Languages

The whole app is in **eleven languages**: English, Hindi, Marathi, Bengali, Gujarati, Kannada, Malayalam, Odia, Punjabi, Tamil and Telugu. That means every screen, Josh's voice and his captions. Pick one on the opening page, or change it at the top of the home screen. Until someone picks, FitBud follows the phone's language, or uses English.

**People can switch language whenever they like.** Sarvam works out the language of each sentence, and the coach answers in it, in all eleven languages. The screens, cues and check-ins stay in the chosen language. Urdu, Maithili and Dogri get an answer in Hindi, and Konkani in Marathi. A single English word such as "next" doesn't switch it. For other languages spoken to an English or Hindi app, each sentence is also translated to English, so that spoken orders and the self-harm check still work. A physio's plan is only answered in Hindi or English. The backup voice listens only in the chosen language.

**The answer fits the mood.** The model picks one of five moods from the person's words, and `tongue.js` makes the voice slower and softer or quicker and livelier to match. It goes by what they say, not by how their voice sounds.

- Screen text is in `public/words.js` for Hindi and Marathi, and in `public/words/` for the other eight, one file each, fetched when someone picks that language. The English is the key. A missing translation shows in English, and `test/words.test.js` finds it.
- Josh's lines are in `public/lines.js` and `public/chat-lines.js`, and the exercises in `public/library.js`.
- In Marathi, Saaras turns speech into English before the app reads it, so spoken commands and the self-harm check work the same way. The backup voice listens in Marathi itself.
- None of the ten translations has been checked by a native speaker yet. **Someone should read each one, starting with the helpline page.**

In Bengali, Gujarati, Kannada, Malayalam, Odia, Punjabi, Tamil and Telugu, what the coach says is translated by Sarvam Translate, one line at a time as needed, and kept in `data/words` so each is paid for once. To correct one, edit its file there and delete the matching audio in `data/voice`.

The physio's page is in English, and physio plans are in Hindi or English, because nobody has checked translations of them.

## Physio plans

1. The physio opens http://localhost:3000/physio.html and creates a private page.
2. They add a person and build a plan from the library in `public/library.js`, or write their own exercises.
3. "Copy their link" gives a link to send to that person. They open it and start, by button or by voice.
4. The physio watches exercises, sets, reps, skips and pain stops as they happen. The last 100 sessions are kept.

Josh follows the plan and has no way to add an exercise. Saying "it hurts" or "dard ho raha hai" ends the session and tells the person to contact their physio. Say "done" to finish a set, "skip" to leave an exercise out, "what's next" to hear what follows. Reps are tapped or spoken: there is no camera counting.

**This is demo-level access, not real accounts.** Anyone who holds a private link can use it, and links don't expire. Plans and progress sit unencrypted in `data/plans.json` on the server. Add sign-in, encryption and consent before using it with real patients, and have a physiotherapist check the library's wording.

## Run it

Needs Node 22 or later and a [Sarvam](https://indus.sarvam.ai/key-management) API key.

    npm install
    npm start   # reads SARVAM_API_KEY from a file named .env

Open http://localhost:3000. Add `?demo` for a one-minute workout. Without a key the app still runs with buttons and captions, but no voice. On a phone the microphone needs an https address.

## Put it online

Works on [Vercel](https://vercel.com) as it is, with `vercel.json`. Set `SARVAM_API_KEY`, and share the address.

Anyone with the address can talk to Josh, so there is a daily limit on Sarvam credits: about ₹150 for everyone together and ₹50 for one internet connection. Change them with `DAY_RUPEES` and `DAY_RUPEES_EACH`. After that Josh stops using Sarvam until midnight in India. Workouts go on with the backup voice, and the buttons and captions go on working everywhere. The count is kept in Vercel's shared cache, so it is close but not exact. Credits are prepaid, so your balance is the final limit.

To let in only people you choose, also set `DEMO_CODE`, a code you make up (8 or more letters, numbers or dashes), and share `https://your-address/api/enter?code=THE-CODE`.

Physio plans and accounts need a database there, because Vercel keeps no files. Add Upstash Redis from Vercel's Storage page and the app finds it by itself.

## Sarvam products used

| Product | What it does here |
| --- | --- |
| Saaras v4, realtime | Hears commands during calls and workouts |
| Bulbul v4 Flash | Josh's voice |
| Sarvam Translate v1 | Puts Josh's lines and the workout instructions into eight more languages |
| Sarvam 105B | Answers questions that start with "Josh", and talks with you on bad days and walks |

## Interface

Dark with one blue light. Colours are at the top of `public/style.css`. Text has a contrast of at least 4.5:1 (3:1 when large), every control has a name, a visible focus and is at least 44 pixels tall, and the focus moves to the heading of each new screen. `test/access.browser.js` measures contrast on the real pixels and walks the screens with Tab. A machine can't check all of WCAG 2.2 AA, so try a screen reader too.

The app fits any screen. Phones get one column. Upright tablets get the same column with larger pictures. On laptops, and on phones or tablets held sideways, Josh or the clock fills one half and the words and buttons fill the other. `test/fit.browser.js` checks every screen at 15 sizes, from 320 to 2560 pixels wide; run it with `SHOTS=folder` to keep pictures.

The week picker, progress ring, pop-up messages, fold-out, listening badges, loading placeholders and opening text are modelled on free web components from [Uilora](https://www.uilora.com), rebuilt in plain HTML, CSS and JavaScript.

## Privacy

The microphone is on only during calls, talks, walks and workouts. Your name stays in your browser and is sent only for Josh to say; lines with a name in them are not kept on the server. The camera picture never leaves the device: the body finder runs in the browser, and only the number of reps goes to this server. If the backup voice is used, your browser may send your speech to its maker, such as Google or Apple. What you tell Josh on a bad day or a walk goes to Sarvam to be answered, stays in this server's memory only until you hang up, and is not logged. Step counting happens on the phone. Audio goes through this server to Sarvam and is not saved by this app. Your streak, week, workout log and weights stay in your browser, and also on this server if you make an account: it keeps your email, name, gender, height, weights, target weight, workout log, streak, week, goal, language and call time, and your password only as a salted scrypt hash. Without an account, your gender, height, weights and workout log never leave the device. Emails are not checked, and there is no way to reset a forgotten password yet. Physio plans and progress are kept on this server until the physio deletes that person. Exercise text a physio writes is sent to Sarvam to be spoken, and the audio is kept in `data/voice`, so it should never contain personal details.

## Tests

    npm test               # timing, streaks, commands, plans, progress, server
    npm run test:browser   # the whole app in Chrome, with a stand-in for Sarvam (no credits)
    npm run test:voice     # real Sarvam recognition over breathing and music (uses credits)
