# Resume Mumbai Overdrive 0.4

Fetch the latest commit of [mumbai-overdrive](https://github.com/FuckingKiller/Last-Rupee/tree/mumbai-overdrive/mumbai-overdrive) and work in the mumbai-overdrive folder. This branch is the playtest. At handoff, main and public Vercel are still on 0.3 at 2e6e6790d6dc018b7c58fa0fb33fc7fb7545f097. The pre-revamp game is under legacy/last-rupee. Compare branch heads before editing. Preserve both the archived assets and the user's changes.

## Start here

1. Read the latest player critique and examine qa/. Use the mission name, step, coordinates and display mode from Pause → Playtest notes. Check for new commits.
2. Use Node 22.12+ and run npm ci, npm run typecheck, npm test, npm run build and npm run portable. The last command creates ../portable/index.html. See README.md for optional Chromium tests.
3. Commit each milestone's source, configuration, 3D assets, final audio and test results to the development branch. Verify the remote branch and reviewed file hashes. Do this before preparing the next private preview. Leave production unchanged until Abhishek requests a release.

## Where the changes live

- src/drive/night.js holds 46 story leads. Sunita’s six new missions start with No return address. campaign.js and side.js contain 18 personal outings, ten repeatable jobs and Last ride home.
- engine.js handles health, condition, time, three manual slots, autosave, score and mission restarts. Keep the night-service save key stable. Browser storage is per origin and per profile. An offline copy cannot read the Vercel slot.
- world.js and roadside.js share road, tree, lamp, bench and rail geometry. Regenerate using tools/arteries.py and tools/surfaces.py after map edits. Update the map-data.zip download in the same commit.
- field.js, interiors.js, equipment.js and shoreline.js drive on-foot investigations, tasks, stage equipment and the Juhu rescue. Touch.tsx and fight.js are the original-style thumb controls and 3D combat. stage.js directs the intro and dialogue. scene.js renders play and cinema. roles.ts under src/game shapes the cast on existing rigs.
- 333 rendered lines from 12 private original cast voices are indexed in cast.json and ten dialogue banks. Preserve these clips. Reuse the existing approved voice profiles for new dialogue. Keep voice references and raw intermediates private. Check every changed line with tools/voices.mjs.
- The game and the GitHub repository have independent saves. Never rely on a chat session, deployment or generated dist folder as the editable source.

## Checks still needed

Collect feedback on real Android and iPad performance, captions, accents, control reach and long-session stability. Run a four-device room test on separate networks. The automated runs cover local room logic and simulated input. The city is compressed and the interiors are location sets. The game is in playtest.
