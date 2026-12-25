# FitBud

Meet Josh, a workout coach you can talk to. A different workout each day, 20 minutes at most, no equipment. *Josh* (जोश) means energy.

Mid-plank your hands are busy and your phone is on the floor, so you talk: say "pause", "next", "I'm tired" or "Josh, how many are left?" in Hindi or English. Skip a day and Josh calls you inside the app. Say you're tired and he offers three minutes instead.

## Daily routines

Each weekday has its own workout: chest, legs, abs, back, full body, stretch or rest. Workouts take 15 to 20 minutes with rests, and `public/routines.js` enforces the 20-minute cap. Change any day under "Change my week". "Quick abs day" is the original ten minutes. Planned rest days don't break a streak.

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
    SARVAM_API_KEY=your-key npm start

Open http://localhost:3000. Add `?demo` for a one-minute workout. Without a key the app still runs with buttons and captions, but no voice. On a phone the microphone needs an https address.

## Sarvam products used

| Product | What it does here |
| --- | --- |
| Saaras v4, realtime | Hears commands during calls and workouts |
| Bulbul v4 Flash | Josh's voice |
| Sarvam 105B | Answers questions that start with "Josh" |

## Privacy

The microphone is on only during calls and workouts. Audio goes through this server to Sarvam and is not saved by this app. Your streak and week stay in your browser. Physio plans and progress are kept on this server until the physio deletes that person. Exercise text a physio writes is sent to Sarvam to be spoken, and the audio is kept in `data/voice`, so it should never contain personal details.

## Tests

    npm test               # timing, streaks, commands, plans, progress, server
    npm run test:browser   # the whole app in Chrome, with a stand-in for Sarvam (no credits)
    npm run test:voice     # real Sarvam recognition over breathing and music (uses credits)
