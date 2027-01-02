# Resume Mumbai Overdrive 0.5.1

Current game source lives in [mumbai-overdrive](https://github.com/FuckingKiller/Last-Rupee/tree/mumbai-overdrive/mumbai-overdrive). Check both Git refs and the live production deployment before editing. Use the newest verified development checkpoint and preserve any newer user commits. The archived Last Rupee tree remains under legacy/last-rupee.

## Start here

1. Read [the release report](qa/23-release-051.md) and the latest player feedback. The player can copy mission, objective, coordinates and controls from Pause → Playtest notes.
2. Use Node 22.12 or newer. From this folder run `npm ci`, `npm run typecheck`, `npm test` and `npm run build`. FFmpeg checks the audio banks. Serve dist over localhost, then run the Chromium scripts described in the release report.
3. Commit source, config, assets, finished audio and test evidence to the development branch at each milestone. Confirm the remote tree before moving to the next stage. Vercel ignores pushes to the development branch. Production builds from main in the repository root.

## Milestones in this release

- `7c474bc` through `c9685cf` cover checkpoints, traffic, controls, automatic opening, map-based mission selection and early road changes.
- `bcaa3e8` connects Veer’s wedding and the bus investigation. The 30-day transport bid, personal choices and role summaries live in wedding.js. Test with tools/terms.mjs.
- `8530294` smooths turns and reorders race gates. Use tools/drive.mjs, tools/race-gates.mjs and both night-run passes before changing the graph again.
- `3b84c6d` adds 17 3D street landmarks, City views and district storefronts.
- `e344feb` connects each date path to a location and a saved style snapshot. Use tools/album.cjs to test the complete mobile flow.

## Where the changes live

- src/drive/night.js holds 50 story missions. Sunita’s six new missions start with No return address. campaign.js and side.js contain 18 personal outings, ten repeatable jobs and Last ride home.
- engine.js handles health, condition, time, three manual slots, autosave, score and mission restarts. Keep the night-service save key stable. Browser storage is per origin and per profile. An offline copy cannot read the Vercel slot.
- world.js and roadside.js share road, tree, lamp, bench and rail geometry. Regenerate using tools/arteries.py and tools/surfaces.py after map edits. Update the map-data.zip download in the same commit.
- field.js, interiors.js, equipment.js and shoreline.js drive on-foot investigations, tasks, stage equipment and the Juhu rescue. Touch.tsx and fight.js are the original-style thumb controls and 3D combat. stage.js directs the intro and dialogue. scene.js renders play and cinema. roles.ts under src/game shapes the cast on existing rigs.
- 365 rendered lines from 12 private original cast voices are indexed in cast.json and twelve dialogue banks. Preserve these clips. Reuse the existing approved voice profiles for new dialogue. Keep voice references and raw intermediates private. Check every changed line with tools/voices.mjs.
- The game and the GitHub repository have independent saves. Never rely on a chat session, deployment or generated dist folder as the editable source.

## Checks still needed

Collect feedback on real Android and iPad performance, captions, accents, control reach and long-session stability. Run a four-device room test on separate networks. The automated runs cover local room logic and simulated input. The city is compressed and the interiors are location sets. The game is in playtest.
