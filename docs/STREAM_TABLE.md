# The stream table

A stream table is the sand-and-water box geology classes use: run water over it and watch a creek make itself. Here it is one short reach
of creek, 240 m wide and 360 m long (about 790 by 1,180 feet), cut out of the valley like a block of cake. A year goes by in a few seconds.

It is separate from the ranch: its own canvas, its own engine (the same code, `src/sim.js`), its own clock. Nothing done here changes the ranch.

| File | What |
|---|---|
| `src/bench-world.js` | the four reaches as plain numbers (`Creek.benchWorld`, `Creek.BENCH.setups`) |
| `src/bench-core.js` | `Creek.BenchRun`: the clock, the floods, working the land, measuring, the task of each reach. No screen. |
| `src/bench-view.js` | `Creek.BenchView`: draws the block in 3D. No game rules. |
| `src/mod-bench.js` | the screen: buttons, tools, cross-section, task, notes. No physics, no drawing of the land. |
| `tools/flume.js`, `tools/creek-test.js` | the same reaches run in the tests |

## The reaches

| id | What it shows | Task |
|---|---|---|
| `bends` | a healthy winding creek: the outside of a bend wears back, a gravel bar grows on the inside, the creek slides sideways and keeps its width | build new land inside the bends |
| `ditch` | a creek that was straightened: deep, narrow, no room to flood, so it digs and its banks fall in | bring the banks down |
| `step` | the creek below has cut down, leaving a step in the bed that eats its way upstream (a headcut) | keep it below the dashed line |
| `bare` | gravel and no plants: the water splits into braids. Roots are what knit it into one channel | knit it together |

Doing nothing wins only the first reach: that one is there to be watched. The ditch must be healed within 25 years (left alone it only gets deeper),
the step is lost once it has dug its way past the dashed line, 100 m above where it starts. Left alone that takes about five years. A log step nobody looks after holds for more than twenty and then the creek cuts
around its end, so the task asks for 15: well done wins clearly, and luck does not decide it. The bare gravel stays split into about two streams for as long as nobody works on it. Ground the player moves by hand is never counted as the creek's work (`run.byHand`), a flood plain dug
lower counts as lower banks, and digging by hand above the drop is not the step climbing. Whether a task is lost is judged once a year, from what the creek did.
The numbers live in `GOALS` in `src/bench-core.js`.

**Undo goes back in time.** `run.undo()` puts back the land, the year, the floods still to come and everything the task has counted, to just before the last stroke.
Giving the land back and keeping the years would be a free repair every time. `run.undoInfo()` says how far back it would go.

**Log steps** can be built up: a new stroke that begins on a log step puts one more log (45 cm) on top. Digging takes them out. On the screen a tap on a step does it (`run.tool('raise', …)` on the step's own squares, then
`'step'` to reach further into the banks), and it stops when the step is as high as the banks.

**Known flaw:** on 2 m squares the edge between gravel and bank starts out in small teeth. The floods wear them away within a few years.

Every reach starts with low water standing in its channel (`world.water`), so the creek is running from the first moment.

## How the view is used (the contract between `mod-bench.js` and `bench-view.js`)

```
const view = new Creek.BenchView(gl, run, { quality: 'auto' });   // gl: the stream table's own WebGL2 context
view.setRun(run)                       // another reach
view.resize(cssW, cssH, dpr)           // after the canvas changed size
view.draw({ time, dt, lens, brush: {x, y, r, on, tool}, slice: {y, on, x, half}, line: {y, on, label} })
      // lens: 'land' (as it looks) | 'moved' (red cut, blue built since the start) | 'push' (how hard the current pushes on the bed)
      // slice: the cross-section line shown on the block; with x and half, only x - half .. x + half is drawn bright.  line: a line across the block the task cares about
      // plants grow, trees fall and the camera glides by `time`. `dt` only tells the view how fast the device is: send 0 while nothing moves
view.pick(px, py) -> {x, y} | null     // canvas CSS px -> metres on the table
view.project(x, y) -> {x, y, visible}  // metres -> canvas CSS px
view.orbit(dx, dy)   view.pan(dx, dy)  // drag distances in CSS px
view.zoom(factor, px, py)              // factor > 1 = closer
view.fit()                             // the whole block, framed for this screen shape
view.setInsets({top, right, bottom, left})   // CSS px covered by buttons; fit() keeps the block clear of them
view.dispose()
```
