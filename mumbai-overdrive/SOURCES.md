# Mumbai Overdrive

Created by Abhishek Gupta · Killer Abhi Gaming

This new game build adapts the creator’s [Last Rupee repository](https://github.com/FuckingKiller/Last-Rupee/tree/0df4912824c341195ba05109b23f6e753248debf). The story, neighbourhood businesses and characters are fictional. Street layouts have been shortened and altered for play.

## Map downloads and reuse

- Streets and building placement data in `src/drive/streets.json` , `buildings.json` and `surfaces.json` incorporate [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) via [UrbanPlan’s Mumbai roads](https://urbanplan-seven.vercel.app/data/mumbai-main-roads.geojson). The adapted databases are offered under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The road compiler clips, compresses, snaps and simplifies centrelines, selects a connected graph and assigns simulated road widths. The 0.5.1 compiler straightens continuous streets while holding intersections, bridge decks and stops in place. Building heights follow local skyline profiles. Generated buildings are fictional.
- The separate land outline in `src/drive/shore.json` is adapted from [DataMeet](https://github.com/datameet/Municipal_Spatial_Data) via [Urbanmorph’s Mumbai wards](https://raw.githubusercontent.com/urbanmorph/notf/main/website/public/assets/data/boundaries/mumbai-wards.geojson). It is simplified, merged, scaled and clipped, and is shared under [CC BY-SA 2.5 India](https://creativecommons.org/licenses/by-sa/2.5/in/).
- The compiler and machine-readable game map are included in the source and also available in the game under Settings → Credits & map data. The above licences apply to their respective datasets.

## Other credits

The base characters, wardrobe and animation assets were supplied with Last Rupee. Its original credits identify MakeHuman and community packs (CC0), Mixamo clips from the Three.js examples and the CMU Graphics Lab Motion Capture Database. The supplied facial reference images are used for fitted character face textures. The main menu panorama, two original instrumental tracks and the short mission completion fanfare were generated for Mumbai Overdrive. The city, cars, pedestrians and cinematic actors are rendered from 3D geometry. The 0.5.1 cast uses twelve original synthetic character voices. The speaker, text, audio bank number and byte range of each rendered line are in `src/drive/cast.json`. The game contains rendered audio only. Private voice profiles and intermediate recording files stay outside the project. Device speech is a fallback. Subtitles remain available.

React, Three.js, PeerJS, Lucide, Vite and the other packages are listed in package-lock.json. See each package for its licence. Typefaces include Barlow Condensed, Anton, Archivo and Permanent Marker via Fontsource. See the font packages for their SIL Open Font License files.
