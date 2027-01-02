# Low Water — Buffalo Creek, photoreal edition

A walkable 3D creek (Waxahachie Creek / Buffalo Creek Wetland, Texas) on New Year's morning. One self-contained html file.

- `npm i && node tools/build.mjs [out.html]` packs `src/` + `assets/` into `dist/low-water.html`. Everything in `assets/pack/` is embedded: `x.webp` becomes texture `qa.x` and GLSL uniform `low_x`; other files become bytes in `T1["name"]`.
- `node tools/shots.mjs page.html prefix view,view` renders reference views headlessly (`VIEWS` in that file; any other string is run as JS with `L = window.__lw`).
- `src/shell.html` page + css, `src/game.js` world, rules and UI (recovered from the released bundle, so short names), `src/light.js` lighting contract + camera pipeline.
- Units are metres. `ae` = 1.52 m per terrain cell. `rt` = terrain bytes, 6 per cell: height (2 bytes), distance from creek `b/5-13` m, tree cover, trail distance `b/16-5` m, wetness/pond.
- Creek coordinates: `An(t, off)` -> [x,z]; `Mt(x,z)` ground height; water surface is `St.water.value`.

- Ground (`src/ground.js`): `groundY(x,z)` (= `Mt`) is the one height function: B-spline over the 1.52 m grid plus small relief near the creek. `GROUND_Y` is the same function in GLSL; keep the two in step. Drawn as 8 nested grids around the viewer, `updateGround(x,z)` every frame. `zones()` decides what lies where, `looseAt()` is its short JS copy for loose leaves and pebbles. `WET` has wet margin, light loss under water and warm bounce light; stones use it too.
- Loose things (`src/stones.js`): placed stones (creek, limestone, riprap, dam face) with 3 levels of detail, and fields of leaves, twigs and pebbles recycled around the viewer.
- Rebuild ground assets: `python3 tools/ground.py <2k jpgs> <aerial>` and `node tools/stones.mjs <gltf folder> <forest_leaves_03 8k jpg>`.
- `src/water.js` all water (creek, Heron Lake, spillway pool, Bardwell Lake) in one shader: animated slope tile with slope variance in its mips, one HDR mirror pass that serves the nearest sheet, ground heights from a texture sampled with `Mt()`. Output is premultiplied (`alpha = 1 - T*(1-F)`), so the drowned ground shows through.
- `src/built.js` bridge, gauge, outlet, intake tower, spillway, blinds, trailhead. `Kit` makes bevelled boxes, tubes, walls and sheets; materials are `concrete`, `wood`, `metal`, `asphalt` with rain streaks, rust, splash dirt and a high-water line. `tools/water_tex.py` makes the `s_*` and `w_*` textures.
## Trees and dead wood
- `src/grow.js` grows winter skeletons per species (`SPECIES`) and turns them into meshes: tubes for thick wood, camera-facing ribbons for twigs (never thinner than about a pixel; opacity carries the missing width), cards for cedar sprays, dead oak leaves and mistletoe.
- `src/trees.js` `makeTrees()`: three mesh ranges (`FADE`), then lit impostors baked at start-up (8 directions per tree, albedo + normal), plus separate shadow casters. `T.add(kind, x, y, z, height, yaw)`, `T.finish()`, `T.update(x, z, hidden)`, `T.snag(sticks)` for hand-placed branches (nest tree, kingfisher perch). Which mesh is drawn in which pass (picture, reflection, near shadow, wide shadow) is decided in `put()`.
- `src/woods.js` places undergrowth, bank thickets, upland cedars, hedgerows and the tree line beyond the map edge.
- `src/thicket.js` the closed wood. `woodCover()` makes one byte per cell (survey tree cover closed over the path, plus a wooded corridor along the loop, trail points 80-700 and 796-1010); ground, grass, loose leaves and trees all read it, so open or close a place there. `thicket()` adds the big leaning trees and returns `sow()`, which works out brush, greenbrier, coralberry and fallen branches chunk by chunk around the walker (nothing stored). `blocked()` keeps finds, animals and the view from the blinds clear; trees stay 0.95 m off the path edge.
- Lean: `T.add(..., yaw, lx, lz)` shears a tree sideways (share of its height) in every range, impostor and shadow. Sets with `near` are small growth: fewer metres per range, no mirror, dropped beyond `reach`.
- Views for the woods: hike (the composition of this morning's photographs), hikeDown, hikeA-E, grove, trail. `tools/shots.mjs` specE/specF show the undergrowth specimens, vine the wrapped trunk.
- `src/wood.js` scanned logs, root wads, stumps and sticks; `W.log(p, q, name, top)` lays a log in the creek whose upper side passes through `top` (the turtle).
- `tools/bark.mjs` and `tools/wood.mjs` make `bark_*`, `w_*` and `wood.bin` from Poly Haven downloads. In shots.mjs `specA..D`, `barkA/B`, `cedarN` show specimens.

## Tests
- `node tools/playtest.mjs page.html [controls,finds,map,atlas,water,walk,sight,leaks,phone,loading] [--lanes 2] [--out dir]` plays the built page through its own buttons, keys and touches. Parts are independent browsers of about a minute each (software rendering). Pictures of every find, map spot and phone panel land in `--out`. In the rules-only parts drawing is switched off (`T.blind()`), so a step costs a millisecond.
- `node tools/pace.test.mjs` runs `src/pace.js` (adaptive resolution) against simulated 60, 90 and 120 Hz screens, 30 fps caps, hitches and pauses.
- `window.__lw` (open with `#lw`): `info()` gives the whole state, `waterAt`, `stoneTop`, `onBridge` the things the eye may not enter.

## Start-up, view and graphics loss
- `av()` builds the world in stages; `stage(text, share)` writes the progress on the start button and lets the browser draw. `warm()` uploads textures and compiles every shader before the first frame.
- `SIGHT` / `keepOut()` in game.js: lines of sight from each viewing spot to its subject, and the views on the map, where no tree is planted. Add a line there when a view gets blocked.
- After `webglcontextlost` the page says so; on `webglcontextrestored` `Trees.rebake()` and `plants.rebake()` redraw the pictures baked at start-up. Anything new that is drawn once into a render target needs the same.
- The creek bed of the soundscape is drops only on low water; its noise rises with the flow. The wind bed is never started.
## Close-ups (`src/lichen.js`, `src/nest.js`)
- Golden-eye lichen (Teloschistes chrysophthalmus), photographed on the hike of January 1, 2027, grows with shield lichen (Parmotrema, Punctelia) and strap lichen (Ramalina) on three leaning limbs: beside the trail at point 866, and near cells (741,676) and (624,660). `LIMBS` places them, `cluster()` builds the model in three levels of detail. All of it is generated, no photograph is used. It is scenery, not a journal find.
- `ROSETTES` paints shield lichen on all bark but cedar and sycamore. How much a tree carries comes from its seed; the last but one argument of `T.snag()` sets it for a hand-placed limb.
- `buildNest()` weaves the hanging nest. It and the close lichen model are made just after the title appears.
- `T.finish([[x, z, length]])`: trees standing between such a spot and the sun throw no shade, so the sedge, burhead and aster patches are lit as in their photographs.
- Near bark is shaded with its height map (furrows, sun blocked inside them). Derivatives for bumps use camera-relative positions (`vRel`): world coordinates are too coarse for a 3x close-up.
- Fish are drawn after the water sheet with the depth of the surface above them, and carry their own share of murk.
- Views: `lichen`, `lichenN`, `lichenW`, `lichenB`, `lichenC`, `lichenD`, `nestC`, `barkC`, `barkD`.

## Look
Ground truth is the winter photographs inside the atlas: bare grey-brown trees, tan grass, brown leaf litter, olive water, broken white cloud with blue gaps and a veiled sun that comes and goes (`passingClouds()`), as it was on the morning of January 1, 2027. Muted colours, no painted look. The dam crest is windy: you see it, you never hear it, because synthetic wind sounds like static (`mix.wind = 0`).

## Wind, lake and the view from above
- One wind, from Bardwell Lake over the crest (`WIND`, towards +z). `gustAt(p, t)` in `src/light.js` exists in GLSL (`GUST`) and JS: the same gust fronts bend the grass (`wind()`, `laid()` in plants), lighten the turf bands in the ground shader, lift leaves and spray, ruffle the lake and push the camera (`buffet()`, a damped spring).
- Cloud shadows: `cloudLit()` inside `sunshade` and `sunFarShade`. It is the curve of `passingClouds()` shifted in time by the distance upwind, relative to the light at the viewer, so values above 1 mean "sunlit over there while it is veiled here".
- `src/reservoir.js`: Bardwell Lake's own shader (chop tile with crest height in the 4th channel, whitecaps, windrows, swash) and `makeGale()` (spray on the riprap, leaves, straw and down over the crest; two draw calls, nothing uploaded per frame). It mirrors only the sky, so the dam views save the mirrored scene pass.
- `src/far.js`: everything outside the 1519 x 1701 m terrain grid. `bakeFar()` paints fields, hedgerows, woods and the lake's far shores into a colour and a height texture at start-up; `landY()` and the fragment shader in ground.js blend into it, `farTrees()` stands real trees on the nearest woods. Ground levels 8 to 10 reach 7 km and are drawn only above y = 8.
- Haze from high places fades into `horizonColor()` (fitted to the sky picture just over the horizon); in the creek bottom it is as before.
- `__lw.later(s)` skips time. Views `crest crestW lakeN lakeT slopeG rip ridgeT p08T aerial aerialN` look at all this.

## Grass and understory (`src/plants.js`, `src/finds.js`)
- `makePlants()` builds the `lay` map (ground height, grass height, density, greenness per terrain cell) and the rings of tiles that follow the walker: blades, fallen mat, cards, scattered dead plants. All placement is hashed from the tile number in the vertex shader. To clear or thin the grass somewhere, change `layMap()`.
- Kinds are meshes from `KINDS`; `ALIAS` maps the old placement names to them. Cards are pictures of the same blades and kinds, taken at start-up.
- Blade layers use render layers 1 (near, main camera only) and 2 (cards, also in the water reflection). Layer 0 plants also cast shadows.
- `buildFind()` makes the burhead, sedge and aster patches at the photographed spots.
- `assets/pack/understory.webp` comes from `python3 tools/understory.py <dir with the 2k scan maps> <out.webp> tools/understory.json`.
- `shots.mjs --count` prints submitted triangles per group.

## Asset credits (all CC0)
Blades, seed heads and leaves (understory.webp): Poly Haven "grass_medium_01", "grass_medium_02", "weed_plant_02", "dandelion_01", "periwinkle_plant", "shrub_04"; burhead leaf drawn by tools/understory.py.
Sky: Poly Haven "Aristea Wreck (Pure Sky)".
Ground (Poly Haven): ganges_river_pebbles, brown_mud_03, forest_leaves_03, leaves_forest_ground, withered_grass, gravel_floor_02, river_small_rocks.
Stones (Poly Haven): namaqualand_stones_01, namaqualand_boulder_05, namaqualand_boulders_01, namaqualand_rocks_01. Single leaves are cut from forest_leaves_03.
Public domain: aerial photograph of the site, USDA NAIP 2024 (g_air.webp, recoloured for winter).
Water and built things: Poly Haven "Concrete Layers 02", "Rough Wood", "Asphalt 02", "Rusty Metal 02" (`s_*`), "Forest Floor" (leaves cut out and browned, `w_leaves`); `w_film` is generated.
Animals (`a_*.webp`, `wildlife.bin`): skins baked from iNaturalist photographs released CC0, photo ids 729941218 and 729941224 (great blue heron), 757703067 (belted kingfisher), 120834277 and 64270279 (red-eared slider): inaturalist.org/photos/<id>.

## Animals
`src/wildlife.js` draws them; `tools/wildlife/` builds them. Each bird is a set of lofts traced over a side-on photograph (`heron.py`, `kingfisher.py`, `turtle.py` on top of `body.py`): the photo is the skin, near the outline its detail is mirrored inward so nothing smears, and loose feathers are bent cards with baked filaments. Sources go in `work/src/<animal>_<photo id>.jpg` with a cut-out matte `work/heron_m.png`, `work/king_m.png` (`mattes.py`). Then `python3 heron.py work`, copy `work/a_heron.webp` to `assets/pack`, and `node tools/wildlife/pack.mjs work heron kingfisher turtle deer vulture sunfish minnow`. Fish and deer meshes are the sculpts of the first release (`sculpts.mjs`, from `animals.bin` in git history).
Bark: Poly Haven "Bark Brown 02", "Bark Willow 02", "Chinese Hackberry Bark", "Chinese Cedar Bark" (regraded).
Dead wood: Poly Haven "Dead Tree Trunk", "Dead Tree Trunk 02", "Root Cluster 01", "Tree Stump 01", "Dry Branches Medium 01" (decimated).
Cedar sprays, oak leaves, mistletoe, greenbrier and coralberry leaves, brush and fallen branches are drawn by the game itself.
