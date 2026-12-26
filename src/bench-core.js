/* The stream table's clock and measuring stick. No screen in here: src/mod-bench.js is the screen, src/bench-view.js draws it,
   tools/flume.js and tools/creek-test.js run it in the tests. Everybody uses this one file, so the tests test the game.

   run = new Creek.BenchRun(gl, setupId, {dx, seed})
     run.sim, run.world, run.setup (from Creek.BENCH.setups), run.id, run.mapW, run.mapH (metres)
     run.advance(n)      n engine steps. One year = one flood and the low water after it (YEAR seconds of engine time)
     run.year            years gone by (a fraction while a year runs)    run.phase  'low' | 'rising' | 'flood' | 'falling'
     run.flow            m3/s arriving right now                         run.peak   this year's flood (m3/s)
     run.settings        {stones, seeds, weather}: stones from upstream? seeds landing? 'gentle' | 'normal' | 'wild' floods, 'steady' for tests
     run.callFlood()     the next flood is the big one (starts right away if the water is low)
     run.tool(id, x, y, r, dt, st)   work the land: 'dig' | 'pile' | 'gravel' | 'willow' | 'grass' | 'tree' | 'step' (a log and rock step)
                         call run.mark() once before a stroke, so run.undo() can take it back
     run.measure()       reads the land back and returns numbers (a few ms; not every frame)
     run.history         one measure() per finished year (thinned to 240)
     run.goal()          {text, value, unit, want, done, share}: how the reach's own task is going
     run.on(name, fn)    'year' (measure) | 'flood' (peak) | 'goal' (goal, the first time it is met) | 'reset'
     run.reset(), run.dispose() */
(function () {
  const YEAR = 450;                    // seconds of engine time in one year
  const FT = 3.281;

  function rng(seed) { let a = seed | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function BenchRun(gl, id, o) {
    o = o || {};
    this.gl = gl; this.id = Creek.BENCH.setups[id] ? id : 'bends'; this.setup = Creek.BENCH.setups[this.id]; this.dx = o.dx || 1; this.seed = o.seed || 7;
    this.mapW = Creek.BENCH.W; this.mapH = Creek.BENCH.H;
    this.world = Creek.benchWorld(this.id, this.dx); this.sim = new Creek.Sim(gl, this.world);
    if (o.phys) Object.assign(this.sim.phys, o.phys);
    this.settings = { stones: true, seeds: true, weather: 'normal' };
    this._feed = this.sim.phys.feed; this._ev = {}; this._begin();
  }
  const P = BenchRun.prototype;

  P._begin = function () {
    this.rand = rng(this.seed); this.t = 0; this.year = 0; this.history = []; this.phase = 'low'; this.flow = this.setup.flow.base; this.big = false; this.met = false; this.last = null;
    this.T0 = this.sim.readTerrain(); this._m0 = null; this.peak = this._pickPeak(); this._qIn = this.flow;
    this.sim.setDtFromFlow(this.flow);
  };
  P.on = function (n, f) { (this._ev[n] = this._ev[n] || []).push(f); return this; };
  P._emit = function (n, a) { (this._ev[n] || []).forEach((f) => { try { f(a); } catch (e) { console.error('[stream table] ' + n, e); } }); };

  /** This year's flood. Most years fill the channel to the brim or nearly; now and then a big one comes. */
  P._pickPeak = function () {
    const f = this.setup.flow, w = this.settings.weather, u = this.rand();
    if (this.big) { this.big = false; return f.flood; }
    if (w === 'steady') return f.bank;
    const x = f.bank * (0.70 + 0.55 * u + 0.75 * Math.pow(u, 8)) * (w === 'gentle' ? 0.75 : w === 'wild' ? 1.3 : 1);
    return Math.min(x, f.flood * 1.1);
  };
  /** Water arriving at time u (0..1) of the year: low, a quick rise, a while at the top, a slower fall. */
  P._flowAt = function (u) {
    const b = this.setup.flow.base, p = this.peak;
    const k = u < 0.06 ? 0 : u < 0.16 ? (u - 0.06) / 0.10 : u < 0.50 ? 1 : u < 0.78 ? 1 - (u - 0.50) / 0.28 : 0;
    this.phase = k === 0 ? 'low' : u < 0.16 ? 'rising' : u < 0.50 ? 'flood' : 'falling';
    return b + (p - b) * k * k * (3 - 2 * k);
  };
  P.callFlood = function () {
    const u = (this.t % YEAR) / YEAR;
    if (u >= 0.78 || u < 0.06) { this.peak = this.setup.flow.flood; if (u >= 0.78) this._endYear(); this.peak = this.setup.flow.flood; this.t = Math.floor(this.t / YEAR) * YEAR + 0.06 * YEAR; this._emit('flood', this.peak); return true; }
    this.big = true; return false;                         // a flood is already running: the big one is next
  };

  P.advance = function (n) {
    const src = this.world.meta.sources.main, area = (src.x1 - src.x0) * (src.y1 - src.y0), sim = this.sim; let left = Math.max(1, Math.round(n));
    sim.phys.feed = this.settings.stones ? this._feed : 0;
    while (left > 0) {
      const k = Math.min(left, 16), was = this.phase;
      this.flow = this._flowAt((this.t % YEAR) / YEAR);
      if (was === 'low' && this.phase === 'rising') { sim.clearRecord(); this._emit('flood', this.peak); }
      sim.setSources([{ x0: src.x0, x1: src.x1, y0: src.y0, y1: src.y1, rate: this.flow / area }]);
      this._qIn += (this.flow - this._qIn) * 0.05; sim.setDtFromFlow(Math.max(this.flow, this._qIn));     // the crest is still on the table after the inflow drops
      sim.step(k); left -= k;
      const y0 = Math.floor(this.t / YEAR); this.t += k * sim.dt; this.year = this.t / YEAR;
      if (Math.floor(this.t / YEAR) > y0) this._endYear(true);
    }
  };
  P._endYear = function (natural) {
    if (!natural) { this.t = (Math.floor(this.t / YEAR) + 1) * YEAR; this.year = this.t / YEAR; }
    this.sim.sprout(this.settings.seeds ? 0.07 : 0, 0.22, 1.1);
    const m = this.measure(); m.peak = this.peak; this.history.push(m); if (this.history.length > 240) this.history = this.history.filter((_, i) => i % 2 === 0);
    this.peak = this._pickPeak(); this._emit('year', m);
    const g = this.goal(); if (g.done && !this.met) { this.met = true; this._emit('goal', g); }
  };

  // ---------------------------------------------------------------- working the land
  const GL = { dig: 0, pile: 1, grass: 2, tree: 3, willow: 4, step: 6 };
  P.mark = function () { this.sim.saveUndo(); };
  P.undo = function () { return this.sim.undo(); };
  P.tool = function (id, x, y, r, dt, st) {
    const s = this.sim, amt = 1.2 * Math.min(dt || 0.016, 0.05);
    if (id === 'gravel') s.layGravel(x, y, r, amt);
    else if (id === 'dig' || id === 'pile') s.applyTool(GL[id], x, y, r, amt, 0, 0);
    else if (id === 'step') s.applyTool(6, x, y, Math.max(1.5, this.dx * 1.1), 0.45, 0, 0);
    else if (GL[id] != null) s.applyTool(GL[id], x, y, r, 0, 0, 0);
    this.last = null;
  };

  // ---------------------------------------------------------------- measuring
  /** What the creek has done. Lengths in metres, volumes in m3.
      width, depth (mean, below the valley floor), bankHeight (valley floor to the low part of the bed), bedChange (since the start),
      cut, built (m3 since the start), left (m3 gone off the bottom end; less than 0 if more came in than left), taken / given (m2 of land the creek
      took from its banks / gave back), threads (how many streams the water splits into), stepY (how far up the table digging has reached, m from the
      top; null if it has not started), gravel, mud (m3 lying loose), plants (share of the creek corridor under willows, grass or trees) */
  P.measure = function () {
    const sim = this.sim, T = sim.readTerrain(), T0 = this.T0, W = sim.readWater(), G = sim.readLoose(), nx = sim.nx, ny = sim.ny, dx = sim.dx, a = dx * dx, S = this.setup;
    const floor = (j) => 10 + S.fall * this.mapH - S.fall * (j + 0.5) * dx, i0 = Math.round(34 / dx), i1 = nx - i0, j0 = Math.round(24 / dx), j1 = ny - Math.round(24 / dx);
    let cut = 0, built = 0, gravel = 0, mud = 0, n = 0, n0 = 0, dp = 0, taken = 0, given = 0, bed = 0, bed0 = 0, rows = 0, threads = 0, veg = 0, land = 0, stepY = null, wetN = 0, bad = 0, sus = 0;
    const low = (A, j) => {                                // mean of the lowest third of the channel cells in a row
      const r = []; for (let i = i0; i < i1; i++) { const z = A[(j * nx + i) * 4]; if (floor(j) - z > 0.35) r.push(z); }
      if (!r.length) return floor(j) - 0.35; r.sort((p, q) => p - q); const k = Math.max(1, Math.round(r.length / 3)); let s = 0; for (let q = 0; q < k; q++) s += r[q]; return s / k;
    };
    const drop = [];
    for (let j = 0; j < ny; j++) {
      const inside = j >= j0 && j < j1, f = floor(j); let run = 0, th = 0, dry = 9, dn = 0, ds = 0;
      for (let i = 0; i < nx; i++) {
        const k = (j * nx + i) * 4, z = T[k], z0 = T0[k], d = z - z0;
        if (!isFinite(z) || !isFinite(W[k])) { bad++; continue; }
        if (d < 0) cut -= d; else built += d; gravel += G[k]; mud += G[k + 1]; sus += W[k + 1];
        if (!inside || i < i0 || i >= i1) continue;
        const c = f - z > 0.35, c0 = f - z0 > 0.35; if (c) { n++; dp += f - z; } if (c0) { n0++; dn++; ds -= d; } if (c && !c0) taken += a; else if (c0 && !c) given += a;
        if (W[k] > 0.07) { run++; wetN++; if (run * dx >= 2 && dry * dx >= 4) { th++; dry = 0; } } else { if (run) { run = 0; dry = 0; } dry++; }
        if (T[k + 2] !== 0 && T[k + 3] > 0.1) veg++; land++;
      }
      if (inside) { rows++; threads += Math.max(th, 1); const l = low(T, j), l0 = low(T0, j); bed += l - f; bed0 += l0 - f; drop.push(dn ? ds / dn : 0); }
    }
    // how far up digging has reached: the highest place where the whole old bed is down 0.5 m on average over a 20 m stretch
    const w = Math.max(1, Math.round(20 / dx)); let s = 0;
    for (let q = 0; q < drop.length; q++) { s += drop[q]; if (q >= w) s -= drop[q - w]; if (q >= w - 1 && s / w > 0.5) { stepY = (j0 + q - w + 1) * dx; break; } }
    const L = rows * dx, m = {
      year: Math.round(this.year), width: n * a / L, width0: n0 * a / L, depth: n ? dp / n : 0, bankHeight: -bed / rows, bankHeight0: -bed0 / rows, bedChange: (bed - bed0) / rows,
      cut: cut * a, built: built * a, left: (cut - built) * a - sus * a * sim.phys.fac, inWater: sus * a * sim.phys.fac, taken, given, threads: threads / rows, stepY, gravel: gravel * a, mud: mud * a, plants: veg / Math.max(land, 1), wetWidth: wetN * a / L, bad
    };
    this.last = m; return m;
  };

  // ---------------------------------------------------------------- one task per reach
  const GOALS = {
    bends: { text: 'Let the creek wander: build 10,000 square feet of new land on the inside of its bends', unit: 'sq ft', want: 10000, get: (m) => m.given * FT * FT, up: true },
    ditch: { text: 'Heal the ditch: bring the banks down to 5 feet or less, and keep them there 5 years', unit: 'ft', want: 5, get: (m) => m.bankHeight * FT, up: false, hold: 5 },
    step:  { text: 'Hold the line: keep the step from cutting into the top half of the creek for 25 years', unit: 'years', want: 25, get: (m, r) => (m.stepY != null && m.stepY < Creek.BENCH.H / 2 ? 0 : Math.floor(r.year)), up: true, lost: (m) => m.stepY != null && m.stepY < Creek.BENCH.H / 2 },
    bare:  { text: 'Knit the braids: get the water into one channel (fewer than 1.3 threads) for 5 years', unit: 'threads', want: 1.3, get: (m) => m.threads, up: false, hold: 5 }
  };
  P.goal = function () {
    const g = GOALS[this.id], m = this.last || this.measure(), v = g.get(m, this), ok = (x) => (g.up ? x >= g.want : x <= g.want);
    let held = 0; if (g.hold) for (let i = this.history.length - 1; i >= 0 && ok(g.get(this.history[i], this)); i--) held++;
    const start = this.history.length ? g.get(this.history[0], this) : v;
    const share = g.hold ? Math.min(1, held / g.hold) : g.up ? Math.min(1, v / g.want) : Math.min(1, Math.max(0, (start - v) / Math.max(start - g.want, 1e-3)));
    return { text: g.text, value: v, unit: g.unit, want: g.want, held, hold: g.hold || 0, share, lost: !!(g.lost && g.lost(m)), done: g.hold ? held >= g.hold : ok(v) };
  };

  P.reset = function () { this.sim.reset(); this._begin(); this._emit('reset'); };
  P.dispose = function () { this.sim.dispose(); this._ev = {}; };

  BenchRun.YEAR = YEAR;
  Creek.BenchRun = BenchRun;
})();
