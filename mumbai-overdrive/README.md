# Mumbai Overdrive 0.3 · Night Service

**A game by Abhishek Gupta · Killer Abhi Gaming**

At 2:06 am, a Mumbai relief bus signs in at a shelter eight minutes in the future. A dispatcher, a driver and a tailor have three pieces of the same story. Veer Salvi, 25, has an auto, one rupee and the wrong radio. Follow the evidence from Bandra to Sewri and decide who controls the night service.

This is an independent browser prototype based on the creator’s Last Rupee project. It uses a different campaign and local save format. You can keep both games.

## Play

To try the opening or the controls without replacing a save, choose **How to play** and select **Watch opening**, **Practice drive** or **Practice escape**.

Choose **Story mode** for a new campaign. Follow the red relief bus across the Sea Link in Basanti. After the first rescue, tap **Open phone** and choose any of the three leads. The gold route points to the selected stop. Go there, slow down and use the action prompt. Some gates check you in automatically. You can take repeatable work and visit shops between runs. Story leads have no calendar deadlines.

| Input | Action |
| --- | --- |
| WASD or arrows | Move, drive or reverse |
| Mouse or swipe | Look around. Click the street on foot to punch. Use C to recenter and zoom. |
| Q or Tab | Phone with leads, jobs, crew and log |
| M | Search the city, set a waypoint or track a mission |
| E or Enter | Interact, confirm dialogue or time a single-button action |
| A or D | Hit the lit side during a rhythm challenge when the line enters the gold zone |
| V | Cruise to the next normal waypoint. Steer or brake to take over. |
| F | Exit a stopped vehicle or get back in. Use the phone to call it. |
| Shift | Run on foot or use installed nitro |
| Space | Jump or handbrake |
| J or X / K | Punch or hold guard on foot. Block, release and punch to counter. |
| H or R | Horn or toggle music. R resets to the previous gate during Coast Run. |
| P or Escape | Pause or return |

On mobile, use the floating left stick to walk or steer. Hold GO to accelerate and BRAKE to stop or reverse. The separate pedals let you steer with one hand and control your speed with the other. Swipe the street to look. Tap the map, phone or gold action to interact. Enable touch controls in Settings to use them on a hybrid laptop.

Auto uses WebGL 2 when available. High and Ultra increase resolution and enable shadows on WebGL. CPU 3D rasterizes the same scene and character models with a shorter view distance, lower resolution and simpler lighting. The slower a device is, the more noticeable the CPU load may be. Five matching recordings from the original voice bank are combined with device speech for new dialogue. Voice availability and pronunciation depend on the browser and installed languages. Subtitles remain visible if speech is unavailable. Use Replay to repeat a line. Open Settings to toggle recorded dialogue and music separately.

### Progress and activities

- 40 story missions unlock by prerequisites. The choices you make affect later routes, the inquiry and the epilogue.
- Use the phone to restart or abandon a run from its original start. Manual saving requires an owned home and a six-hour rest outside missions and police pursuits. There are three manual slots and a separate autosave. Saves belong to the current browser and origin. Keep a local HTML copy at a stable path. Saving from local files depends on browser storage permissions.
- Build reputation, then visit the Crew tab for six adult characters and 18 personal outings. After an outing, invite that friend on a shopping trip. Get training, beach and evening gear at the mall and Juhu shop. Visit Mirror for hair and Needle & Thread for body art. One partner can share your ending.
- Try ten repeatable jobs. At the Akhara you can start a bout directly. The Reel shoot rewards drifts, near misses, collisions and cones. Trouble builds gradually, making later police searches wider. Higher levels tighten timers, add traffic and raise payouts. Difficulty tops out at level 10.
- Basanti is required on the opening runs. Win Roxy’s first test in the auto, then install the boost at her garage. Borrowed Nitro has its own boost, including on retries. Buy two more homes and six businesses as you earn money. Businesses pay at midnight. Roaming, jobs and the crew stay available after the last story mission.

### Multiplayer

The host selects Multiplayer, enters a nickname, creates a room and shares its six-character code. Each guest opens their own copy or the same hosted game, enters the code and joins. Once 2–8 players have joined, the host can start the selected mode. Keep the host tab active. Story saves are separate.

- **City nights** lets friends walk and drive through the city, send crew calls and share meeting spots.
- **Last local** gives everyone seven minutes to reach eight stranded passengers. Split up to cover more ground. The whole crew shares the result.
- **Coast Run** takes drivers through six gates from Bandra to Apollo Bunder.

Friends need access to the game. For a private hosted copy, others can run their own copy of the portable HTML file or use a shared HTTPS deployment of the build.

Online mode uses PeerJS cloud signalling and direct WebRTC data channels. Use an HTTPS host for the most reliable browser support. Networks that block WebRTC or require a dedicated relay may fail to connect. Same-origin browser tabs can also use a local channel. The lobby reports which connection the guest is using. Times and positions are client-reported. Sessions have no persistent server, public matchmaking or shared story state.

## Develop and build

Use Node.js 22.12 or later and npm. Run these commands in this folder.

```sh
npm ci
npm run dev
```

| Command | Result |
| --- | --- |
| npm run typecheck | Type-check the TypeScript engine files |
| npm test | Test routing, progression, saves, mesh generation, driving, collisions, police, rooms and CPU rendering |
| npm run build | Create the static production site in dist |
| npm run portable | Create a self-contained game at ../portable/index.html |
| npm run preview | Serve the built static site locally |

For a new Vercel preview, use the Vite preset, the build command above and output directory `dist`. The included game does not need a database or secret keys.

## Project guide

- `src/drive/night.js` contains the story and branching decisions. `campaign.js` contains date dialogue, activities and properties.
- `src/drive/engine.js` runs driving, police, scoring, mission transitions, checkpoints, time and the save system.
- `src/drive/world.js`, `map.js` and `scenery.js` share the compressed street graph, A* routes, named stops, landmark geometry and navigation.
- `src/drive/scene.js` builds a shared Three.js scene. The software triangle rasterizer is in `raster.js`. The skyline and near-street geometry are split between `scene.js` and `streetscape.js`. The original character, animation, vehicle, material, audio and input systems are under `src/game`.
- `src/drive/stage.js` directs the opening, dialogue and closing shots. The dialogue index is `cast.json`. `voices.js` decodes clips from `src/assets/drive/dialogue.bin` and drives the speaking actor’s facial animation.
- `src/drive/main.jsx` and `style.css` contain the menu, HUD and phone. The three peer modes are in `convoy.js`.

## What the tests cover

- `tools/verify.mjs` checks routes between all 37 destinations, drives both opening legs with cruise, then simulates arrivals and challenge inputs across the 40 missions, 18 outings and 10 jobs.
- `tools/geometry.mjs` builds the city and poses 31 character variants with a stub canvas.
- `tools/drive.mjs` uses steering, throttle and brake inputs on 121 legs, including all five story races. Individual legs outside races start at their fixtures. It also checks collision recovery, escaping the police, walking, running, jumping and getting in and out.
- `tools/night-run.mjs` starts a new story, uses cruise between normal markers, drives all pursuits and races, fights, times interactions and reloads the final autosave. A second run reverses mission priority and all eight choices.
- `tools/rooms.mjs` checks four clients over a local channel using scripted positions. It does not exercise internet signalling or NAT traversal.
- `tools/render.mjs` draws real frames with the CPU renderer and the supplied assets. After npm test, `node tools/reel.mjs` optionally records excerpts in `.playtest/Overdrive.mp4` using FFmpeg with libx264 and AAC. The capture has its own captions and music mix, with the game HUD hidden.
- The automated tests do not certify GPU output, physical phone controls or separate-network gameplay.

## Map and scope

The playable strip runs roughly from Andheri to Colaba. The road graph and shoreline come from geographic data. Distances are compressed by about five times. The compiler selects and simplifies connected roads and lays out fictional buildings clear of the driveable area. This version has roughly 38 km of road and 6,710 building volumes. Shops and indoor activities use interaction screens. The world is stylised and many smaller streets are omitted.

See [SOURCES.md](SOURCES.md) for attribution and licences. To regenerate the playable streets and building plots, run `python tools/arteries.py` in the project root using Python 3.10 or newer with Shapely 2 and NetworkX. It reads the two intermediate datasets under `tools/data` and the coastline in `src/drive/shore.json`. The earlier `tools/mumbai.py` takes the original roads and ward downloads and writes the intermediate game map. Its output must be copied to `tools/data/roads.json` and `tools/data/blocks.json` before running the second pass if you change the inputs. Updating the input road network may require revising the selected node indices in `arteries.py`. Run `python tools/surfaces.py` to regenerate the paved surface and collision rails. Run the route tests after any change. The map download in Settings contains all three compilers, intermediate inputs, output datasets and attribution.

## Release 0.3

The introduction runs for roughly a minute. The campaign offers 135 objectives, eight decisions, eleven closing scenes and several paths to the final ride. The phone journal lets you revisit the closing conversations. The city uses a compressed playable network. Time is simulated, with no real-world dates or mandatory waiting between missions.

The release adds rest-mesh shaping and rigged accessories in `src/game/roles.ts`, a paced relief bus in `src/drive/relief.js` and a shared geometry solver in `src/drive/roadside.js`. The previous rigs and recordings remain the basis of the cast. The dialogue player falls back to subtitles when device speech is unavailable. A browser's device speech service may require installed language data.

See [release checks](qa/07-release-checks.txt), [browser playtest](qa/08-browser.md) and [resume notes](RESUME.md).
