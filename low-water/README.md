# Low Water

A first-person walk up a North Texas creek, late October, looking for fossils and lost things. One offline .html file.
By Noise Productions (Christopher). Code and models by Claude. Built Dec 24 2026.

**Play:** open `Low-Water.html` (in this folder) in Chrome. It picks phone or laptop quality by itself. That file is the exact one Christopher has,
sent December 24 at 2:20 PM.

**Start here if you are a new session**
1. Low Water is its own game. It shares this repo with Creek Care but none of its code. Everything is inside `low-water/`.
2. Build: `cd node && npm ci && cd .. && python3 build.py` writes `dist/Low-Water.html` (about 51 MB, git ignores it). Needs Python 3 and Node.
3. Check: `mkdir -p shots && python3 tests/playtest.py` (23 checks). Needs Playwright for Python, Pillow, numpy and Chrome at `/usr/bin/google-chrome`.
4. Copy `dist/Low-Water.html` over `Low-Water.html` only for a version worth keeping. Each copy adds about 38 MB to the repo for good.
5. **Open question:** the ground did not draw on his Pixel 7a. A fix is in (last section below), and it has not been confirmed on the phone.

## What is in the walk (bridge to falls, about 435 m of creek)
Old stone bridge -> first gravel bar -> chalk steps -> Sycamore Hole (log, turtles, heron) -> tree tunnel -> white bluff (the long neck
in the wall, about 246 m up) -> red oak bend (doe) -> boulder garden -> the falls. 23 finds, plus Libonectes. Flat stones turn over. Any small stone
can be picked up and skipped.

## Rules that hold (the owner's)
- The look: his own creek paintings (this repo, `../assets/`). "Really beautiful, stylized, extremely realistic."
- Explain in plain words and prove it with pictures and simple numbers. Phone screen stays uncluttered. One .html file at the end.
- Animals: a little cute, never weird, treated with dignity.
- Facts on the cards must be true. Sources are in assets/finds/finds.json. Heron feathers and the skeleton are looked at and left.

## Files
| Where | What |
|---|---|
| `src/play.js` | walking, touching, the hand, the tin, place names, automatic picture quality |
| `src/things.js` | finds, mud rubbing, turning stones, skipping stones |
| `src/neck.js` | the skeleton in the wall and rubbing it clear |
| `src/life.js` | all animals and their habits, falls, drifting leaves, light specks |
| `src/world.js`, `veg.js`, `render.js`, `light.js`, `gl.js` | land and stones, plants, drawing one frame, all the light and water, WebGL2 toolkit |
| `src/places.js` | where every find, turning stone and place name is: **the easiest file to change** |
| `src/sound.js`, `nature.js` | footsteps and notes; nature.js is his valley sound engine from What the Water Brings, unchanged |
| `gen/` | makes the land: `maps.py` (shape of the creek), `world.c` (ledges, bluff), `sim.c` (real water run until it settles), `scatter.py` (what grows where), `ground.c` (gravel, chalk, shale...), `build_world.sh` (all of it in order) |
| `assets/pack`, `assets/world`, `assets/ground` | what goes in the page |
| `tests/` | `playtest.py` (23 checks with simulated thumbs), `walk.py` (can it all be walked?), `play.py` and `shot.py` (pictures), `snd.py` (sound levels) |

Changing `src/` only needs `build.py`. Changing the land, water or planting means running `cd gen && sh build_world.sh` (about 15 minutes on 2 cores; also needs gcc,
scipy and opencv). Work files go in `/tmp/w`. `gen/trees/barks.py` reads bark pictures from his `Altars-of-thariea-` repo, expected at `refs/Altars-of-thariea-`;
it is only needed to repaint bark, and the finished bark is already in `assets/trees`.
**Heads-up:** the trees and plants in `assets/trees` and `assets/plants` got a last round of touch-ups after they were packed for the game. Running `packveg.py`, `scatter.py` or
`build_world.sh` brings those in, so some trees change shape and plants move. That is expected. It builds and looks fine at three spots; the play checks have not been run on it.

## Jobs that can go to separate conversations (they don't touch each other)
1. **A second creek.** `gen/path.py` (its line), `gen/maps.py` (bed, banks, ledges), `gen/scatter.py` (plants), `src/places.js`, and LOOK in `src/render.js` (sun, sky, haze).
   Ideas: the Paluxy with dinosaur tracks in the bed; a night creek on Thariea with aether crystal in the banks.
2. **More finds.** One sculpt each, same format as `assets/finds` (see BRIEF.md), then `gen/findpack.py`, `tests/thumbs.py`, a line in `src/places.js`.
3. **Time of day.** Morning mist and dusk with fireflies: sun and sky in `src/render.js`, bug sounds already in nature.js.
4. **More animals:** raccoon, armadillo, water snake, wood ducks. Rig format in BRIEF.md and `assets/animals/manifest.json`.
5. **Phone speed.** Only a real phone can say. In the console: `LW.R.ms` is milliseconds a frame, `LW.R.scale` the sharpness it settled on.

## Known weak spots
- Run on a real phone only by the owner; speed and heat there have not been measured. Never run on a real laptop graphics card yet. Sound was measured, not listened to.
- Ferns on the shale look a bit stuck on. The blue bottle looks like glazed clay, not glass. Far trees (over 45 m) are chunky if you look for it.
- The dirt on the log's roots borrows a bark picture.

## Other people's work
Alegreya fonts (SIL Open Font License 1.1). meshoptimizer decoder by Arseny Kapoulkine (MIT). ACES colour curve fit by Stephen Hill.

## Fixed on December 24, afternoon
- The shore looked white. Four causes: bare pale chalk along the first bank (now gravel and sand), riffle foam drawn as one solid white sheet (now threads with gaps), sun glare on shallow water as one big patch (now small glints), and limestone too pale in full sun (now tan).
- The shadow picture was never wiped between updates (`shadows()` in `src/render.js`: the depth mask must be on before the clear). Old shadows piled up as you walked, so the creek got darker than it should. Test pictures taken after the first one were too dark because of this.
- Picture reads are now full precision (`HEAD` in `src/gl.js`). Phone chips round them off otherwise, and the water's edge breaks up.
- `tests/white.py out.jpg phone` looks six ways at 16 stops and measures how much ground is washed out.
- **The ground did not draw at all on his Pixel 7a** (his screenshot, December 24): that was the "white shore". Everything else drew. It could not be reproduced on two software drivers. The land was the only thing reading shader arrays with a changing index (`w[i]`, `TS[m]`); both are gone. In case that wasn't it, `checkLand()` in `src/render.js` draws the land at start and looks at the result, `watchLand()` compares the live picture with the floor map, and either one steps down through `LANDS` (six versions, plainest last). When a backup is in use, a small note on the start screen says which and why: ask him for a picture of it. `tests/backups.py` forces each case.
