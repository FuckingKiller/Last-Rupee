# Browser playtest · Night Service 0.3

The release checks in this directory run against the source and the bundled models. Separate from them, Chrome loaded the development application and a temporary responsive test frame. The test frame selected scenes and viewport sizes. It is excluded from distribution.

| Check | Observed result |
| --- | --- |
| Returning-player menu, 393 × 852 and 360 × 720 | All six actions including Settings visible above the creator credit after correcting an overlapping top and bottom rule |
| Returning-player menu, 844 × 390 | Six options, logo and credits fit in landscape |
| Meher at Rangrez, 360 × 720 | Face and text visible. Replay kept line 1 of 6. Next continued to Veer on 2 of 6. Skip scene opened the boarding step. |
| Portrait controls, 393 × 852 | Pressing GO accelerated Basanti from rest to 46 km/h. Cruise and tutorial clear the vehicle. |
| Map at full extent | Fit shows the connected routes, the current marker and district labels together. Zoom, centre and location search remain available. |
| Akhara | Two live 3D fighters and health bars rendered at 360 × 720 with Punch, Block and Jump. |
| Watch opening | After timeout fix Chrome displayed the first dispatch, the time discrepancy, the final radio instruction and the returning menu in about 55 seconds. |

## Limits

The browser check used desktop Chrome and phone-sized frames. It does not establish physical Android multi-touch performance, phone speaker output, native speech voice quality, sustained frame rate on a specific GPU or public WebRTC connectivity. Device speech and recorded clip callbacks were simulated in the automated tests. The five real clips were also decoded with FFmpeg. Multiplayer used four local clients.

The two end-to-end simulations use the normal start, mission actions, timing inputs, combat, cruise between ordinary stops and steering, throttle and brake for special driving. Their frames are game simulation ticks, not GPU renders. The separate driving suite exercises individual route legs and races with manual inputs. The 516 rail cases apply a 108 km/h approach velocity to the collision solver, not a claim of a real-world vehicle test. Earlier reports in this folder document intermediate builds.
