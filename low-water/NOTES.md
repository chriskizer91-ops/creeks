# Low Water — Buffalo Creek, photoreal edition

A walkable 3D creek (Waxahachie Creek / Buffalo Creek Wetland, Texas) on New Year's morning. One self-contained html file.

- `npm i && node tools/build.mjs [out.html]` packs `src/` + `assets/` into `dist/low-water.html`. Everything in `assets/pack/` is embedded: `x.webp` becomes texture `qa.x` and GLSL uniform `low_x`; other files become bytes in `T1["name"]`.
- `node tools/shots.mjs page.html prefix view,view` renders reference views headlessly (`VIEWS` in that file; any other string is run as JS with `L = window.__lw`).
- `src/shell.html` page + css, `src/game.js` world, rules and UI (recovered from the released bundle, so short names), `src/light.js` lighting contract + camera pipeline.
- Units are metres. `ae` = 1.52 m per terrain cell. `rt` = terrain bytes, 6 per cell: height (2 bytes), distance from creek `b/5-13` m, tree cover, trail distance `b/16-5` m, wetness/pond.
- Creek coordinates: `An(t, off)` -> [x,z]; `Mt(x,z)` ground height; water surface is `St.water.value`.

## Trees and dead wood
- `src/grow.js` grows winter skeletons per species (`SPECIES`) and turns them into meshes: tubes for thick wood, camera-facing ribbons for twigs (never thinner than about a pixel; opacity carries the missing width), cards for cedar sprays, dead oak leaves and mistletoe.
- `src/trees.js` `makeTrees()`: three mesh ranges (`FADE`), then lit impostors baked at start-up (8 directions per tree, albedo + normal), plus separate shadow casters. `T.add(kind, x, y, z, height, yaw)`, `T.finish()`, `T.update(x, z, hidden)`, `T.snag(sticks)` for hand-placed branches (nest tree, kingfisher perch). Which mesh is drawn in which pass (picture, reflection, near shadow, wide shadow) is decided in `put()`.
- `src/woods.js` places undergrowth, bank thickets, upland cedars, hedgerows and the tree line beyond the map edge.
- `src/wood.js` scanned logs, root wads, stumps and sticks; `W.log(p, q, name, top)` lays a log in the creek whose upper side passes through `top` (the turtle).
- `tools/bark.mjs` and `tools/wood.mjs` make `bark_*`, `w_*` and `wood.bin` from Poly Haven downloads. In shots.mjs `specA..D`, `barkA/B`, `cedarN` show specimens.

## Look
Ground truth is the winter photographs inside the atlas: bare grey-brown trees, tan grass, brown leaf litter, olive water, clear low sun. Muted colours, no painted look.

## Asset credits (all CC0)
Sky: Poly Haven "Autumn Field (Pure Sky)".
Bark: Poly Haven "Bark Brown 02", "Bark Willow 02", "Chinese Hackberry Bark", "Chinese Cedar Bark" (regraded).
Dead wood: Poly Haven "Dead Tree Trunk", "Dead Tree Trunk 02", "Root Cluster 01", "Tree Stump 01", "Dry Branches Medium 01" (decimated).
Cedar sprays, oak leaves and mistletoe are drawn by the game itself.
