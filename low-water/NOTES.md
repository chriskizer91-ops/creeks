# Low Water — Buffalo Creek, photoreal edition

A walkable 3D creek (Waxahachie Creek / Buffalo Creek Wetland, Texas) on New Year's morning. One self-contained html file.

- `npm i && node tools/build.mjs [out.html]` packs `src/` + `assets/` into `dist/low-water.html`. Everything in `assets/pack/` is embedded: `x.webp` becomes texture `qa.x` and GLSL uniform `low_x`; other files become bytes in `T1["name"]`.
- `node tools/shots.mjs page.html prefix view,view` renders reference views headlessly (`VIEWS` in that file; any other string is run as JS with `L = window.__lw`).
- `src/shell.html` page + css, `src/game.js` world, rules and UI (recovered from the released bundle, so short names), `src/light.js` lighting contract + camera pipeline.
- Units are metres. `ae` = 1.52 m per terrain cell. `rt` = terrain bytes, 6 per cell: height (2 bytes), distance from creek `b/5-13` m, tree cover, trail distance `b/16-5` m, wetness/pond.
- Creek coordinates: `An(t, off)` -> [x,z]; `Mt(x,z)` ground height; water surface is `St.water.value`.

- `src/water.js` all water (creek, Heron Lake, spillway pool, Bardwell Lake) in one shader: animated slope tile with slope variance in its mips, one HDR mirror pass that serves the nearest sheet, ground heights from a texture sampled with `Mt()`. Output is premultiplied (`alpha = 1 - T*(1-F)`), so the drowned ground shows through.
- `src/built.js` bridge, gauge, outlet, intake tower, spillway, blinds, trailhead. `Kit` makes bevelled boxes, tubes, walls and sheets; materials are `concrete`, `wood`, `metal`, `asphalt` with rain streaks, rust, splash dirt and a high-water line. `tools/water_tex.py` makes the `s_*` and `w_*` textures.

## Look
Ground truth is the winter photographs inside the atlas: bare grey-brown trees, tan grass, brown leaf litter, olive water, clear low sun. Muted colours, no painted look.

## Asset credits (all CC0)
Sky: Poly Haven "Autumn Field (Pure Sky)".
Water and built things: Poly Haven "Concrete Layers 02", "Rough Wood", "Asphalt 02", "Rusty Metal 02" (`s_*`), "Forest Floor" (leaves cut out and browned, `w_leaves`); `w_film` is generated.
