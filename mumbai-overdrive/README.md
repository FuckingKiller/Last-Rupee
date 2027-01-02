# Mumbai Overdrive 0.5.1 · Thirty Days

**A game by Abhishek Gupta · Killer Abhi Gaming**

Veer Salvi has ₹1, his father’s auto and thirty days to take a hotel contract from the man who offered him a valet job at his ex’s wedding. Then a relief bus checks in at a shelter eight minutes before it arrives. The same fleet is taking bookings at the hotel.

[Play Mumbai Overdrive](https://last-rupee.vercel.app/) · [Release tests](qa/23-release-051.md) · [Development checkpoints](RESUME.md)

## Play

Check for **0.5.1** beside Abhishek Gupta on the title screen. Use **How to play → Watch opening** to see the prologue without resetting progress. Continue loads the autosave on the same device, site and browser profile. A new story replaces that autosave. Three manual slots stay separate.

1. Start Story mode. Follow bus 27 in Basanti across the Sea Link. If steering is new to you, use Cruise to reach the first stop.
2. After the rescue, tap the minimap. The letters **M**, **B** and **A** lead to Meher, Bunty and Asha. Each card explains how the person fits into the case. You can follow any of them.
3. Open **Map → Story → Salvi Motors** for the case summary, business goals and bid. Own a business, earn 50 rep and put down ₹15,000 by day 30 and before entering the hotel conference. Bunty’s counter costs ₹2,500. Jobs started from 22:00 to 06:00 pay 25% extra. Businesses pay at midnight.
4. Visit **Phone → Crew** after meeting someone. Complete a first outing, pick a personal photo invitation, go to the chosen location together and take a portrait. A private print earns up to 12 trust. A fleet poster adds 4 rep. The album preserves the original look and lets you compare later changes.
5. Use **Map → Places → City views** between missions to look around 17 landmarks and set GPS. Previewing a location keeps Veer where he is.

**Pause → Playtest notes** collects your objective, street position, vehicle health, graphics mode, viewport and approximate frame rate. Add a comment and copy the details before closing the panel. This stays on your device.

| Input | Action |
| --- | --- |
| WASD or arrows | Move, drive or reverse |
| Mouse or swipe | Look around. Click the street on foot to punch. Use C to recenter and zoom. |
| Q or Tab | Phone for repairs, jobs, crew and log |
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

Auto uses WebGL 2 when available. High and Ultra increase resolution and enable shadows on WebGL. CPU 3D rasterizes the same scene and character models with a shorter view distance, lower resolution and simpler lighting. The slower a device is, the more noticeable the CPU load may be. The cast has 365 recorded lines for twelve original synthetic voices. The game tries device speech if a recording fails. Subtitles remain visible if speech is unavailable. Use Replay to repeat a line. Open Settings to toggle recorded dialogue and music separately.

### Progress and activities

- 50 story missions unlock by prerequisites. The choices you make affect later routes, the inquiry and the epilogue.
- Retry the current checkpoint after a failure. Restart returns to the original mission start. Manual saves require six hours of rest at an owned safehouse outside a mission or a police pursuit. Sleep restores health and 20 points of vehicle condition. An engine failure during a mission offers a free roadside patch. Roxy offers paid repairs.
- Bid timing affects the hotel contract. Missing the bid leaves the main investigation open. The hotel meeting returns a filed deposit and adds a permanent 30% bonus on paid jobs. The game asks before advancing to the meeting.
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

Vercel builds from the repository root using `../vercel.json` and serves `mumbai-overdrive/dist`. No database or secret keys are required for the solo game.

## Project guide

- `src/drive/night.js` contains the story and branching decisions. `campaign.js` contains date dialogue, activities and properties.
- `src/drive/wedding.js` holds case summaries, the bid, trust and personal choices. `portraits.js` contains the six location shoots. `briefings.js` contains mission introductions and tutorials.
- `src/drive/blocks.js` and `landmarks.js` assign architectural styles and build the street models used by both renderers.
- `src/drive/engine.js` runs driving, police, scoring, mission transitions, checkpoints, time and the save system.
- `src/drive/world.js`, `map.js` and `scenery.js` share the compressed street graph, A* routes, named stops, landmark geometry and navigation.
- `src/drive/scene.js` builds a shared Three.js scene. The software triangle rasterizer is in `raster.js`. The skyline and near-street geometry are split between `scene.js` and `streetscape.js`. The original character, animation, vehicle, material, audio and input systems are under `src/game`.
- `src/drive/stage.js` directs the opening, dialogue and closing shots. The dialogue index is `cast.json`. `voices.js` decodes clips from the twelve `src/assets/drive/dialogue*.bin` banks and drives the speaking actor’s facial animation.
- `src/drive/main.jsx` and `style.css` contain the menu, HUD and phone. The three peer modes are in `convoy.js`.

## What the tests cover

- `tools/verify.mjs` checks routes between all 38 destinations, drives both opening legs with cruise, then simulates arrivals and challenge inputs across the 50 missions, 18 outings, 10 standard jobs and a post-show shift.
- `tools/geometry.mjs` builds the city and poses 35 character variants with a stub canvas.
- `tools/drive.mjs` uses steering, throttle and brake inputs on 142 legs, including all five story races. Individual legs outside races start at their fixtures. It also checks collision recovery, escaping the police, walking, running, jumping and getting in and out.
- `tools/night-run.mjs` starts a new story, uses cruise between normal markers, drives all pursuits and races, fights, walks to evidence and aims and reloads the final autosave. A second run reverses mission priority and all 13 decisions.
- `tools/rooms.mjs` checks four clients over a local channel using scripted positions. It does not exercise internet signalling or NAT traversal.
- `tools/render.mjs` draws real frames with the CPU renderer and the supplied assets. After npm test, `node tools/reel.mjs` optionally records excerpts in `.playtest/Overdrive.mp4` using FFmpeg with libx264 and AAC. The capture has its own captions and music mix, with the game HUD hidden.
- `tools/streets.mjs` exercises pavement clearance, collisions, rescue from a disabled car, previous saves and an interrupted field task.
- After `npm test` and `npm run portable`, run `node tools/browser.cjs` and `node tools/phone.cjs` with Playwright available and CHROME_PATH pointing to Chromium. The former plays the intro, checks five sizes and tests the first reward and Continue. WEBGL=1 selects SwiftShader. QUICK=1 skips the long drive. The latter uses a dedicated starting fixture at Rangrez and checks all six lines, controls and playtest notes. Tests use temporary browser storage.
- Automated checks do not establish physical phone performance, GPU compatibility or separate-network play.

## Map and scope

The playable strip runs roughly from Andheri to Colaba. The road graph and shoreline come from geographic data. Distances are compressed by about five times. The compiler selects and simplifies connected roads and lays out fictional buildings clear of the driveable area. This version has roughly 38.1 km of road and 6,824 building volumes. Ten distinct location sets appear in conversations or tasks. Some venues and purchases use menus. Buildings are not all enterable. The world is stylised and many smaller streets are omitted.

See [SOURCES.md](SOURCES.md) for attribution and licences. To regenerate the playable streets and building plots, run `python tools/arteries.py` in the project root using Python 3.10 or newer with Shapely 2 and NetworkX. It reads the two intermediate datasets under `tools/data` and the coastline in `src/drive/shore.json`. The earlier `tools/mumbai.py` takes the original roads and ward downloads and writes the intermediate game map. Its output must be copied to `tools/data/roads.json` and `tools/data/blocks.json` before running the second pass if you change the inputs. Updating the input road network may require revising the selected node indices in `arteries.py`. Run `python tools/surfaces.py` to regenerate the paved surface and collision rails. Run the route tests after any change. The map download in Settings contains all three compilers, intermediate inputs, output datasets and attribution.

## Campaign scope

Fifty missions include 167 objectives, 13 main decisions, nine bouts and five races. The portraits, 18 personal outings and ten repeatable jobs are optional. Learn to guard and counter at the Akhara. Use Basanti on Roxy’s first run and install her nitro kit in the workshop. One partner can change the ending. The city stays open after the final run.

All six relationship characters are fictional adults. Veer’s relationship depends on personal choices, trust, reputation, shared activities and, for some first invitations, cash on hand. A cash requirement checks your balance without deducting a fee.

See [the checkpoint guide](RESUME.md) and [test evidence](qa/). Previous releases remain in the test folder for comparison.
