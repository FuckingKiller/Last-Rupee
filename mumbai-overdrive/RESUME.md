# Continue Mumbai Overdrive

Start from the newest verified commit in FuckingKiller/Last-Rupee. Read the history on main and mumbai-overdrive. When one branch is ahead, inspect the changes before choosing the base. Work in mumbai-overdrive/. Keep legacy/last-rupee separate. Its source is identical to commit 0df4912824c341195ba05109b23f6e753248debf.

## Night Service · 0.3

The 40-mission story lives in src/drive/night.js. Runtime, original touch pad, sparring, cutscenes and audio are in engine.js, Touch.tsx, fight.js, stage.js and voices.js. Models, animations, voices and the music are versioned under src/assets. Use the recorded lines as indexed in cast.json and device speech for other lines. The creator approved 12 original private voices for 0.4. Reuse those profiles. Only rendered game clips belong in this repository. Story progress belongs to the browser, separate from development history and older save slots.

Read qa/ and run npm ci, npm run typecheck, npm test and npm run build. Regenerate merged road paving and exposed bridge barriers with python tools/surfaces.py after graph changes. Save source, assets and updated test results in each milestone commit. Check the GitHub branch head before deploying and compare the Vercel source SHA to it. Do not resume from a blank starter or regenerate the original model pack.

## Further verification

Test sustained WebGL gameplay and speech with real devices in portrait and landscape. Verify multi-device play across networks with and without relay restrictions. The automated tests cover scripted, local multiplayer clients. They cannot measure these conditions.

## Release checkpoint

The closing scenes and the restored controls are implemented. The red relief bus now leads the first drive. All 40 missions were completed in two continuous simulation runs with opposing choices. See qa/07-release-checks.txt and qa/08-browser.md for scope and remaining device checks. The earlier 24-mission and 120-line reports are retained for history. The latest application is the folder containing this file. A fresh session should read GitHub history before editing any source.

## 0.4 development branch
Start on mumbai-overdrive, using this folder as the application root. Keep production on 0.3 until an explicit release. Second billing adds six leads, a 36-year-old stage manager named Sunita, a custom-fitted wardrobe and the Monsoon Room. Continue testing and replacing temporary audio, activities and health rules in the next checkpoints. Do not reset earlier saves.

Checkpoint 11 implements the 0.4 main story audio pack, health and day cycle, campaign routes and on-foot work. Six dialogue banks are indexed by cast.json. The same opening and campaign scripts are exercised by tools/voices.mjs. The original standalone 0.3 save keys still work. Field tasks use field.js and equipment.js. See qa/11-city-and-dialogue.txt for run details. Release remains on hold.

Checkpoint 12 adds 122 social and work lines and seven location sets. There are now ten voice banks with 333 original lines across twelve speakers. Use this branch for development. Read qa/12-cast.txt and qa/13-mobile.txt for the dialogue and portable Chromium test results.

The next milestone adds playable rooms, corrects street furniture and light placement, and tests interrupted saves. Read qa/14-venue-playthroughs.txt. Two campaign runs with opposite choices completed after these changes. The WebGL2 test uses headless Chromium with SwiftShader and checks the HUD at five viewport sizes.
