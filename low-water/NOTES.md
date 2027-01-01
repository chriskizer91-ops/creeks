# Low Water — Buffalo Creek, photoreal edition

A walkable 3D creek (Waxahachie Creek / Buffalo Creek Wetland, Texas) on New Year's morning. One self-contained html file.

- `npm i && node tools/build.mjs [out.html]` packs `src/` + `assets/` into `dist/low-water.html`. Everything in `assets/pack/` is embedded: `x.webp` becomes texture `qa.x` and GLSL uniform `low_x`; other files become bytes in `T1["name"]`.
- `node tools/shots.mjs page.html prefix view,view` renders reference views headlessly (`VIEWS` in that file; any other string is run as JS with `L = window.__lw`).
- `src/shell.html` page + css, `src/game.js` world, rules and UI (recovered from the released bundle, so short names), `src/light.js` lighting contract + camera pipeline.
- Units are metres. `ae` = 1.52 m per terrain cell. `rt` = terrain bytes, 6 per cell: height (2 bytes), distance from creek `b/5-13` m, tree cover, trail distance `b/16-5` m, wetness/pond.
- Creek coordinates: `An(t, off)` -> [x,z]; `Mt(x,z)` ground height; water surface is `St.water.value`.

## Look
Ground truth is the winter photographs inside the atlas: bare grey-brown trees, tan grass, brown leaf litter, olive water, clear low sun. Muted colours, no painted look.

## Asset credits (all CC0)
Sky: Poly Haven "Autumn Field (Pure Sky)".
