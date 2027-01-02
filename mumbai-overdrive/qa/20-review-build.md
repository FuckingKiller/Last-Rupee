# Mumbai Overdrive 0.4 playtest

Run against the source in commit ccc877565bf83d5f097887a23fd9bb13988d1b6a on the mumbai-overdrive branch. No release to public Vercel.

The portable build is a single 28,036,804-byte HTML file. The SHA-256 digest of this tested export is `10081b758a0af9889512061491845c1df8146570c81a0b433f1dd6a4e30d9933`. Rebuilding with another compiler version may change the bytes.

## What ran

- npm run typecheck, npm test, npm run build and npm run portable exited successfully. The build reports a large entry bundle. The portable build embeds the map, models, music, dialogue and textures and needs more memory than the normal web page.
- The two complete engine runs each finished all 155 objectives and loaded a completed autosave. They used opposite priorities and decisions, cruise on normal legs and simulated controls for races, escapes, equipment, walking and combat. They skipped spoken dialogue. The separate driving test used steering, throttle and braking across 139 legs. Other tests used fixture arrivals to isolate individual objectives, pursuits and side jobs.
- The local four-client room simulation covered all three modes. It does not test real internet signalling or relay conditions.
- All 333 distinct clips decoded to audible samples. The dialogue harness includes repeated and alternate lines. It matched every one of its 386 scripted requests. This checks the playback plumbing. Voice consistency and pronunciation need human review.
- Chromium opened the portable file with CPU rendering. All eleven intro lines reached their audio end events. The HUD passed the overlap checks at five sizes. The browser then used Cruise twice, skipped the rest of the shelter conversation, received the first mission reward and reloaded Continue.
- A separate browser test used a saved start point at Rangrez. The six lines with Meher played to completion without scrolling at 360 × 800. The driver exited, the three foot controls appeared, and the notes test recorded the current objective and a manual comment. The earlier WebGL2 smoke test used SwiftShader. No physical phone was involved.

## Review prompts

Check whether the first objective and phone are easy to find. Try a bridge merge, tree impact and on-foot exit. Try the portrait conversation at Rangrez and retry a race. Look for changes after six hours of sleep. If anything feels wrong, use Pause → Playtest notes to copy the exact game location and objective, then add what you expected and what you saw. Record the device separately if useful. No telemetry or automatic reporting is enabled.
