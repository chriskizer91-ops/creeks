# How the creek bed works

The water, mud and stones are all worked out on the graphics card in `src/sim.js`, one square of ground at a time. This page says in plain
words what the bed does, which numbers come from books, and which are settings chosen so the creek behaves well. The same code runs the
ranch and the stream table (`docs/STREAM_TABLE.md`).

## What moves, and why

| What | In plain words | Where (`sim.js`) |
|---|---|---|
| **The current near the bed** | The speed is averaged over a few squares, and the engine works out how sharply the water is turning. That is carried a little way downstream, because the swirl in a bend takes time to start and to stop. | `shear` |
| **Mud** | Fast water picks soil up, slow water drops it. In deep water it takes longer to sink, so it travels further. Where a flood climbs out of the creek it slows down and drops most of its mud right beside the bank, which is how the low ridges along real creeks (natural levees) are made. Mud that has just settled washes out again more easily than old soil. A skin of gravel shields the soil below it. | `erode` |
| **Wash on slopes** | Rain running off a hillside in a thin sheet takes soil with it, more on steeper ground. This counts only while the water is thin (it fades out between 8 and 24 cm deep). In deeper water the push comes from how steeply the water's own surface runs downhill, not from the bumps under it. | `erode`, `capSheet`, `level` |
| **Gravel** | Stones do not float along, they roll. Below a certain push nothing moves; above it they roll faster and faster. | `bed`, `rolls` |
| **Bends** | In a bend the water turns over like a corkscrew: fast at the top toward the outside, and along the bed toward the inside. It sweeps stones to the inside, so a bar builds there and the outside gets deep. | `bed`, `rolls` |
| **Banks** | The current eats at the foot of a bank, hardest on the outside of a bend. Roots hold it, but only as deep as they reach: a bank taller than its roots is eaten from under them. | `bed`, `eats` |
| **Falling in** | Ground too steep to stand slides down. Wet ground stands less steeply than dry, clay more steeply than loam, rooted ground more steeply than bare. | `bed`, `slump` |
| **Stones from soil** | A little of every bank is stones. When the soil washes away the stones stay behind, and that is what new bars are made of. | `erode`, `eats` |
| **Plants** | Plants are torn out when the ground goes from under them, and smothered when mud lands on them faster than they can grow through it (about 5 inches an hour) and too much piles up. A ploughed field is left alone, because the farmer sows it again. Seeds sprout on bare, damp ground: willows low by the water, grass higher up. | `hurtPlants`, `sprout` |
| **Old mud** | On the ranch, last season's mud turns into soil: at once under the plough, slowly elsewhere. Mud lying on stones stays mud. | `season` |
| **Stones from upstream** | The creek brings in as many stones at the top as it can carry, and keeps the top of the bed where it lay when the storm began. Turned off, it is like having a dam upstream: the water arrives hungry, and digs. | `u_feed` |

Ground is only ever moved from one square to its neighbour, or in and out of the water, so none is made or lost.
`node tools/creek-test.js balance` checks this with both ends closed.

## Numbers from books

| Number | Value | From |
|---|---|---|
| How fast gravel rolls | 8 x (push - threshold)^1.5 | Meyer-Peter and Müller, 1948 |
| Push where stones start to roll (Shields number) | 0.047 | the same |
| How strongly a bend sweeps the bed inward | bed angle = 7 x depth / bend radius | Engelund, 1974 |
| Loose gravel's resting slope | about 32 degrees | common range 30 to 40 |

The stones are 40 mm across (`bed.grain`).

## Numbers that are choices

These were set by running the four stream-table reaches and looking at the result. They are **not measured from a real creek**.

- **Speed-up** (`phys.fac`). A real creek moves its bed in a few hours of flood a year. The engine makes the ground change several times faster
  than the water does, so a year is a few seconds of play. The usual name for this is a morphological factor.
- **How fast banks go** (`bed.bankK`, `bed.bankTau`, `bed.bankBend`). The form is standard (nothing below a threshold, then in step with the extra push),
  the numbers are guesses. So "3 feet a year" in the game means "fast", not a prediction.
- **How fast the mud sinks** (`sim.fall`, 3 cm a second). That is about right for fine sand; real clay sinks far more slowly and mostly leaves with the flood.
- **How tough the soil under the stones is** (`phys.soft`).
- **Seeds and growth** (`sprout`).

So the game can be trusted for **which way things go and why**: outside bends retreat, bars build inside, steps climb upstream, roots slow it down,
hungry water digs. It cannot be trusted for how many feet a real bank will lose.

## What it does not do

- Squares are 1 to 4 m. A cut bank thinner than that is drawn steeper than the numbers know.
- There is one size of stone. Real beds sort themselves, coarse on top.
- Bends slide and grow, but a loop pinching itself off (an oxbow) has not been seen in the tests.
- Banks do not know about seepage, frost, or cattle on foot.

## Faults worth remembering

Each of these once broke the ground up into a checkerboard (every other square high, the ones between low) or bent the results. The tests watch for them.

- **Wash under deep water.** The hillside wash used to look only at the steepness of the ground. Under a pond that ate the sides of every small ridge
  and dropped the soil on its crest. Hence the depth limit above. (`creek-test spill`)
- **Ponds too deep for the time step.** The step is chosen from the flow, so a deep pond while the creek ran low was too deep for it, and its surface
  broke up by metres. Waves are now slowed, only there, to what the step can follow. (`creek-test pond`)
- **Loaded dice.** Seeds sprouted on about 6% of the bare squares a year whatever chance was asked for, because the random numbers came out in sixteenths.
  They are whole-number dice now. (`creek-test tools`)
- **Mud out of nowhere.** Heights are stored to about 4 thousandths of a millimetre. A thin sheet of water takes less than that in one step, so the ground stayed as it was
  while the water filled with mud: more than half of the mud in a ranch storm had never been soil. The ground now changes in whole grains of that size, and dice
  decide about the part of a grain left over. (`creek-test ranch`)
- **Less water on big squares.** Water comes in through a small box at the top, and only squares whose middle lay in the box got any. With 2 m squares that was
  71 to 91% of the flow. `sim.setSources` now makes up the difference, so the whole flow arrives on every size of square. (`creek-test ranch`)

One more habit: the shaders do not read lists of numbers with a changing index (`tab()` in `sim.js` writes them as plain if-chains). Some phones get
those lists wrong, and that is the suspected reason why the ground did not draw on the Pixel 7a in Low Water.

## Checking it

```
node tools/creek-test.js                 all checks
node tools/creek-test.js bends step      some of them
node tools/flume.js bends --years 6      run one reach, print numbers, save pictures
node tools/flume.js bends --years 6 --set bend=0,bankBend=0     the same without bend currents
```
