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
Animals (`a_*.webp`, `wildlife.bin`): skins baked from iNaturalist photographs released CC0, photo ids 729941218 and 729941224 (great blue heron), 757703067 (belted kingfisher), 120834277 and 64270279 (red-eared slider): inaturalist.org/photos/<id>.

## Animals
`src/wildlife.js` draws them; `tools/wildlife/` builds them. Each bird is a set of lofts traced over a side-on photograph (`heron.py`, `kingfisher.py`, `turtle.py` on top of `body.py`): the photo is the skin, near the outline its detail is mirrored inward so nothing smears, and loose feathers are bent cards with baked filaments. Sources go in `work/src/<animal>_<photo id>.jpg` with a cut-out matte `work/heron_m.png`, `work/king_m.png` (`mattes.py`). Then `python3 heron.py work`, copy `work/a_heron.webp` to `assets/pack`, and `node tools/wildlife/pack.mjs work heron kingfisher turtle deer vulture sunfish minnow`. Fish and deer meshes are the sculpts of the first release (`sculpts.mjs`, from `animals.bin` in git history).
