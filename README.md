# FitBud

Meet Josh, a workout coach you can talk to. Ten minutes of abs a day, no equipment. *Josh* (जोश) means energy.

Mid-plank your hands are busy and your phone is on the floor, so you talk: say "pause", "next", "I'm tired" or "Josh, how many are left?" in Hindi or English. Skip a day and Josh calls you inside the app. Say you're tired and he offers three minutes instead.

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

The microphone is on only during calls and workouts. Audio goes through this server to Sarvam and is not saved by this app. Your streak stays in your browser.

## Tests

    npm test               # timing, streaks, command matching
    npm run test:browser   # the whole app in Chrome, with a stand-in for Sarvam
    npm run test:voice     # real Sarvam recognition over breathing and music (uses credits)
