# Last Rupee

Open-world story game for desktop and phone browsers. React, Three.js, TypeScript.

She left you on the hotel steps, he threw you one rupee, and eleven million people watched. You have thirty days to walk back in through the front door.

## Run it
1. Install Node.js 20 or newer.
2. `npm install`
3. `npm run dev` for development, `npm run build` for one self-contained file at `dist/index.html`.

## Change it
- `src/game/story.ts`: every line of dialogue, the cast, chapters, dates, choices, makeovers, prices, ranks, jobs, calendar.
- `src/game/missions.ts`: what you do in each mission.
- `src/game/game.ts`: main loop, saving, conversations, cutscene camera, relationships, shops.
- `src/game/humans.ts`: what everybody wears, how they stand, their expressions. `src/game/motion.ts`: movement, reaching, ragdoll.
- `src/game/people.ts`: builds bodies, clothes, hair, eyes and tattoos from `src/assets/people/`.
- `src/game/fight.ts`, `crowd.ts`, `cars.ts`, `ai.ts`, `traffic.ts`: fighting, strangers, vehicles, police, traffic.
- `src/game/score.ts`: points, city levels and difficulty.
- `src/ui/`: all screens.

## New dialogue needs a voice
A line without a recording still plays, as a subtitle. To record it:
1. `node tools/lines.mjs` lists every line in the story.
2. `python3 tools/voices.py` records the missing ones. Each character's voice is a blend set at the top of that file.
3. `python3 tools/voicepack.py .` packs them into `src/assets/voice/`.

## New faces and clothes
`tools/faces/` holds the reference portraits. `tools/people/fitface.py` bends a 3D head to match each one; `pack.py` and `pack.mjs` pack bodies, clothes, hair and motion. They need the MakeHuman data listed in `forge.py`.

## Let it play itself
`tools/bot.ts` plays the whole story with the normal controls, much faster than real time, and reports anything odd. In `npm run dev`, press Play, then run this in the browser console:
`(await import('/tools/bot.ts')).run({ secs: 300 })`

## Credits
- Bodies, clothes, hair: MakeHuman and its community asset packs, CC0.
- Movement: Mixamo clips from the three.js examples, and the CMU Graphics Lab Motion Capture Database.
- Voices: Kokoro-82M, Apache 2.0. Portrait references are AI-generated.
- Music by Kevin MacLeod (incompetech.com), Creative Commons Attribution 4.0: Eastern Thought, Dreamy Flashback, Funkorama, Mystery Bazaar, Backbay Lounge, Voltaic. Excerpted. Keep this credit if you publish.
