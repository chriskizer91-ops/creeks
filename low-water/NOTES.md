# Low Water — Buffalo Creek, photoreal edition

A walkable 3D creek (Waxahachie Creek / Buffalo Creek Wetland, Texas) on New Year's morning. One self-contained html file.

- `npm i && node tools/build.mjs [out.html]` packs `src/` + `assets/` into `dist/low-water.html`. Everything in `assets/pack/` is embedded: `x.webp` becomes texture `qa.x` and GLSL uniform `low_x`; other files become bytes in `T1["name"]`.
- `node tools/shots.mjs page.html prefix view,view` renders reference views headlessly (`VIEWS` in that file; any other string is run as JS with `L = window.__lw`).
- `src/shell.html` page + css, `src/game.js` world, rules and UI (recovered from the released bundle, so short names), `src/light.js` lighting contract + camera pipeline.
- Units are metres. `ae` = 1.52 m per terrain cell. `rt` = terrain bytes, 6 per cell: height (2 bytes), distance from creek `b/5-13` m, tree cover, trail distance `b/16-5` m, wetness/pond.
- Creek coordinates: `An(t, off)` -> [x,z]; `Mt(x,z)` ground height; water surface is `St.water.value`.

## Look
Ground truth is the winter photographs inside the atlas: bare grey-brown trees, tan grass, brown leaf litter, olive water, clear low sun. Muted colours, no painted look.

## Grass and understory (`src/plants.js`, `src/finds.js`)
- `makePlants()` builds the `lay` map (ground height, grass height, density, greenness per terrain cell) and the rings of tiles that follow the walker: blades, fallen mat, cards, scattered dead plants. All placement is hashed from the tile number in the vertex shader. To clear or thin the grass somewhere, change `layMap()`.
- Kinds are meshes from `KINDS`; `ALIAS` maps the old placement names to them. Cards are pictures of the same blades and kinds, taken at start-up.
- Blade layers use render layers 1 (near, main camera only) and 2 (cards, also in the water reflection). Layer 0 plants also cast shadows.
- `buildFind()` makes the burhead, sedge and aster patches at the photographed spots.
- `assets/pack/understory.webp` comes from `python3 tools/understory.py <dir with the 2k scan maps> <out.webp> tools/understory.json`.
- `shots.mjs --count` prints submitted triangles per group.

## Asset credits (all CC0)
Blades, seed heads and leaves (understory.webp): Poly Haven "grass_medium_01", "grass_medium_02", "weed_plant_02", "dandelion_01", "periwinkle_plant", "shrub_04"; burhead leaf drawn by tools/understory.py.
Sky: Poly Haven "Autumn Field (Pure Sky)".
