# Mumbai Overdrive development

Start in the mumbai-overdrive folder of FuckingKiller/Last-Rupee. Check the latest branch head before editing. The original game remains recoverable at commit 0df4912824c341195ba05109b23f6e753248debf.

Read package.json and qa, then run npm ci and npm test from this folder. Source is in src/drive and src/game. Models, dialogue and music are versioned under src/assets. No private keys are needed. Each accepted milestone is committed together with its latest checks. Never regenerate the model pack or replace this folder with the previous application to resume.

## Work in progress

The road surface was rebuilt around the connected Mumbai graph. Bridge walls now follow the merged surface and use the same line segments for drawing and impact response. Rebuild with python tools/surfaces.py after any graph edit. The baseline bot has covered the legacy campaign. Next is Night Service, a fresh Mumbai story, a full 3D fight mode, the original controls, new shots and speech completion checks. Keep the title panorama, branding and multiplayer.
