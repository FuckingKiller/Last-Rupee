# Mumbai Overdrive 0.4 · Night Service

**A game by Abhishek Gupta · Killer Abhi Gaming**

At 2:06 am, a Mumbai relief bus signs in at a shelter eight minutes in the future. A dispatcher, a driver and a tailor have three pieces of the same story. Veer Salvi, 25, has an auto, one rupee and the wrong radio. Follow the evidence from Bandra to Sewri and decide who controls the night service.

This is an independent browser prototype based on the creator’s Last Rupee project. It uses a different campaign and local save format. You can keep both games. This is the playtest on the **mumbai-overdrive** branch. The public Vercel game remains on 0.3.

In this update, Sunita Sawant returns to the Monsoon Room with a bag of clothes and a ledger. Twenty-four performers appear on the books. Only six fit in the dressing room. Her six leads intersect the relief bus investigation and give you a choice about the women named on a recording.

## Play

Open the private playtest link in your browser or open the portable HTML file in a browser with JavaScript enabled. The 0.4 label sits beside the creator credit. **Pause → Playtest notes** collects the current mission, objective, in-game coordinates, health, current graphics mode, viewport and an approximate frame rate. Add a comment and copy the details before closing the panel. This action never uploads a report.

To try the opening or the controls without replacing a save, choose **How to play** and select **Watch opening**, **Practice drive** or **Practice escape**.

Choose **Story mode** for a new campaign. Follow the red relief bus across the Sea Link in Basanti. After the first rescue, tap **Open phone** and choose any of the three leads. The gold route points to the selected stop. Go there, slow down and use the action prompt. Some gates check you in automatically. You can take repeatable work and visit shops between runs. Story leads have no calendar deadlines.

| Input | Action |
| --- | --- |
| WASD or arrows | Move, drive or reverse |
| Mouse or swipe | Look around. Click the street on foot to punch. Use C to recenter and zoom. |
| Q or Tab | Phone with leads, jobs, crew and log |
| M | Search the city, set a waypoint or track a mission |
| E or Enter | Interact, confirm dialogue, collect an item or take the shot |
| A or D | Turn to aim during a photo, audio task or rescue. Swipe or use the mouse to rotate the view. |
| V | Cruise to the next normal waypoint. Steer or brake to take over. |
| F | Exit a stopped vehicle or get back in. Use the phone to call it. |
| Shift | Run on foot or use installed nitro |
| Space | Jump or handbrake |
| J or X / K | Punch or hold guard on foot. Block, release and punch to counter. |
| H or R | Horn or toggle music. R resets to the previous gate during Coast Run. |
| P or Escape | Pause or return |

On mobile, use the floating left stick to walk or steer. Hold GO to accelerate and BRAKE to stop or reverse. The separate pedals let you steer with one hand and control your speed with the other. Swipe the street to look. Tap the map, phone or gold action to interact. Enable touch controls in Settings to use them on a hybrid laptop.

Auto uses WebGL 2 when available. High and Ultra increase resolution and enable shadows on WebGL. CPU 3D rasterizes the same scene and character models with a shorter view distance, lower resolution and simpler lighting. The slower a device is, the more noticeable the CPU load may be. The cast has 333 recorded lines for twelve original synthetic voices. The game tries device speech if a recording fails. Subtitles remain visible if speech is unavailable. Use Replay to repeat a line. Open Settings to toggle recorded dialogue and music separately.

### Progress and activities

- 46 story missions unlock by prerequisites. The choices you make affect later routes, the inquiry and the epilogue.
- Use the phone to restart or abandon a run from its original start. Manual saving requires an owned home and a six-hour rest outside missions and police pursuits. There are three manual slots and a separate autosave. Sleep restores health and 20 points of vehicle condition. Roxy offers paid repairs. A disabled vehicle gets a free tow in free roam. Missions restart from their original location. Check the save confirmation on the HUD or results sheet. Saves belong to the current browser and origin. Private preview, downloaded file and Vercel have separate storage. Keep a local HTML copy at a stable path. Saving from local files depends on browser storage permissions.
- Build reputation, then visit the Crew tab for six adult characters and 18 personal outings. After an outing, invite that friend on a shopping trip. Get training, beach and evening gear at the mall and Juhu shop. Visit Mirror for hair and Needle & Thread for body art. One partner can share your ending.
- Try ten repeatable jobs. After Sunita’s show, visit the Monsoon Room for a late ride to CSMT and Bandra. At the Akhara you can start a bout directly. The Reel shoot counts drifts, near misses, collisions and cones toward its own target. Only finished work banks score. Protection of passengers, reputation and route length can add bonuses. Trouble builds gradually, making later police searches wider. Higher levels tighten timers, add traffic and raise payouts. Difficulty tops out at level 10.
- Basanti is required on the opening runs. Win Roxy’s first test in the auto, then install the boost at her garage. Borrowed Nitro has its own boost, including on retries. Buy two more homes and seven businesses as you earn money. Businesses pay at midnight. Roaming, jobs and the crew stay available after the last story mission.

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
- `src/drive/stage.js` directs the opening, dialogue and closing shots. The dialogue index is `cast.json`. `voices.js` decodes clips from the ten `src/assets/drive/dialogue*.bin` banks and drives the speaking actor’s facial animation.
- `src/drive/main.jsx` and `style.css` contain the menu, HUD and phone. The three peer modes are in `convoy.js`.

## What the tests cover

- `tools/verify.mjs` checks routes between all 38 destinations, drives both opening legs with cruise, then simulates arrivals and challenge inputs across the 46 missions, 18 outings, 10 standard jobs and a post-show shift.
- `tools/geometry.mjs` builds the city and poses 35 character variants with a stub canvas.
- `tools/drive.mjs` uses steering, throttle and brake inputs on 139 legs, including all five story races. Individual legs outside races start at their fixtures. It also checks collision recovery, escaping the police, walking, running, jumping and getting in and out.
- `tools/night-run.mjs` starts a new story, uses cruise between normal markers, drives all pursuits and races, fights, walks to evidence and aims and reloads the final autosave. A second run reverses mission priority and all nine choices.
- `tools/rooms.mjs` checks four clients over a local channel using scripted positions. It does not exercise internet signalling or NAT traversal.
- `tools/render.mjs` draws real frames with the CPU renderer and the supplied assets. After npm test, `node tools/reel.mjs` optionally records excerpts in `.playtest/Overdrive.mp4` using FFmpeg with libx264 and AAC. The capture has its own captions and music mix, with the game HUD hidden.
- `tools/streets.mjs` exercises pavement clearance, collisions, rescue from a disabled car, previous saves and an interrupted field task.
- After `npm test` and `npm run portable`, run `node tools/browser.cjs` and `node tools/phone.cjs` with Playwright available and CHROME_PATH pointing to Chromium. The former plays the intro, checks five sizes and tests the first reward and Continue. WEBGL=1 selects SwiftShader. QUICK=1 skips the long drive. The latter uses a dedicated starting fixture at Rangrez and checks all six lines, controls and playtest notes. Tests use temporary browser storage.
- Automated checks do not establish physical phone performance, GPU compatibility or separate-network play.

## Map and scope

The playable strip runs roughly from Andheri to Colaba. The road graph and shoreline come from geographic data. Distances are compressed by about five times. The compiler selects and simplifies connected roads and lays out fictional buildings clear of the driveable area. This version has roughly 39.2 km of road and 6,764 building volumes. Ten distinct location sets appear in conversations or tasks. Some venues and purchases use menus. Buildings are not all enterable. The world is stylised and many smaller streets are omitted.

See [SOURCES.md](SOURCES.md) for attribution and licences. To regenerate the playable streets and building plots, run `python tools/arteries.py` in the project root using Python 3.10 or newer with Shapely 2 and NetworkX. It reads the two intermediate datasets under `tools/data` and the coastline in `src/drive/shore.json`. The earlier `tools/mumbai.py` takes the original roads and ward downloads and writes the intermediate game map. Its output must be copied to `tools/data/roads.json` and `tools/data/blocks.json` before running the second pass if you change the inputs. Updating the input road network may require revising the selected node indices in `arteries.py`. Run `python tools/surfaces.py` to regenerate the paved surface and collision rails. Run the route tests after any change. The map download in Settings contains all three compilers, intermediate inputs, output datasets and attribution.

## Playtest scope

Night Service contains 155 objectives and nine decisions. The opening follows a bus with a suspicious arrival slip. Use the phone to revisit closing conversations. The city clock advances through day and night. Story leads remain available across sleep. The first drive, shirt purchase, workshop, ring, cabaret, beach, losing a chase and returning to a save are useful review points.

See [the checkpoint guide](RESUME.md) and [test evidence](qa/). Results from previous versions are retained as historical records.
