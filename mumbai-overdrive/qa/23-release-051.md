# Mumbai Overdrive 0.5.1 · Release walkthrough

[Play the game](https://last-rupee.vercel.app/) · [Engine and browser output](22-runtime-051.txt) · [Road checks](21-roads-051.txt) · [Source checkpoint](https://github.com/FuckingKiller/Last-Rupee/commit/e344feb5892de7fce23c040e8d13e5d832e15d41)

## What to try

- Choose **Story mode** to see Veer arrive at Hotel Samudra. If you have a save, **How to play → Watch opening** returns to the menu without replacing it.
- Stay with the relief bus across the Sea Link. Check the first payout. Open the map and select M, B or A. The driver log and the Salvi Motors card describe what is known so far.
- Follow Bunty to the tea counter, buy a stake and work night shifts. You need a business, 50 reputation and ₹15,000 for the day 30 transport bid. Check the case summary before you enter the hotel.
- Try Gauri’s ring. Watch the wind-up, guard and counter. Race Roxy in Basanti before installing boost. Use Retry checkpoint after a failure and Restart for a full restart.
- Take Meher on her first outing. Open Phone → Crew → Meher → Photo invitation and meet at Bandra Station. Frame her portrait. Choose a private print for trust or a fleet poster for reputation. Compare the saved look after a visit to the salon or a fitting.
- Open Map → Places → City views while off duty. Cycle through 17 locations and set GPS to one. These are small 3D interpretations of Mumbai buildings and story locations.

| Colaba in City views | On location at Bandra | Meher at Rangrez |
| --- | --- | --- |
| ![Colaba](colaba-051.png) | ![Photo shoot](bandra-print-051.png) | ![Meher](cutscene-051.png) |

## Automated evidence

The game engine ran two complete campaigns from a fresh save. One selected the first available mission and the first decisions. The second reversed the priority and selected the other decisions. These bots used the game's cruise control between ordinary objectives. They steered races and pursuits and handled the fighting, walking and field actions. They advanced dialogue through game actions. The separate browser check let the recorded opening and shelter scene play by themselves.

| Check | Result |
| --- | --- |
| Campaign A | 50 missions, 167 objectives, 279,025 simulated metres, 71,550 points, 0 retries |
| Campaign B | 50 missions, 167 objectives, 275,004 simulated metres, 72,200 points, 0 retries |
| Per campaign | 13 decisions, 13 inspections, 9 bouts, 26 field checks and 5 police escapes. The final autosave reloaded. |
| Separate input runs | 142 legs, 188,540 m using steering, throttle and brake. This test places the driver at each fixture. All five races included. |
| Routing | All 1,406 ordered pairs of distinct named destinations connected. No dead ends in the generated 1,562-node graph. 14 intermediate race gates checked for workable exits. |
| Contact | 510 high-speed rail approaches, 75 bridge midpoints, tree impacts, taxi contact and recovery, pedestrian knockdown, health and repairs. |
| Side content | Scripted progression for 18 outings and 10 jobs. Six photo invitations checked for eligibility, replay, reward and saved wardrobe. Hotel deposit, expiry, rollback and payout checked separately. |
| Dialogue | 365 unique recordings across 12 original synthetic voices. FFmpeg decoded all to non-silent PCM. The script matcher checked 426 references. |
| Local multiplayer | Four simulated clients synchronized in City nights, Last local and Coast Run over a local channel. |

The full story runs do not cover every possible combination of choices. The Chromium checks use emulated viewports, CPU 3D and software WebGL. Real phone thermals, touch reach, accents, every street corner and four people on separate networks still need human testing.

## Reproduce

In the game folder, use Node 22.12 or newer, npm, Python and FFmpeg. The browser checks additionally need Playwright and a compatible Chromium executable.

```sh
npm ci
npm run typecheck
npm test
npm run build
python3 -m http.server 4148 --bind 127.0.0.1 --directory dist
```

With the server running, use a second terminal in the same folder. Set CHROME_PATH to the installed Chromium binary or use Playwright's browser.

```sh
export GAME_URL=http://127.0.0.1:4148/
node tools/browser.cjs
node tools/map.cjs
node tools/phone.cjs
node tools/album.cjs
WEBGL=1 QUICK=1 node tools/browser.cjs
```

Use **Pause → Playtest notes** to copy a report. Include which turn, control or line triggered the issue. Saved games stay in local browser storage. The GitHub checkpoint preserves the project, code and assets.

### Tutorial follow-up

After deployment, a Chrome walkthrough confirmed that Watch opening advanced from Veer’s ring to Hotel Samudra automatically. The help panel still referred to an old exclamation point. The follow-up corrects that instruction, identifies the M, B and A destinations, and explains the bid and photo invitations. It changes help text and page metadata only. Build, type checking, five viewport checks and the mobile guide and map scenario were rerun. See the end of the [test output](22-runtime-051.txt).
