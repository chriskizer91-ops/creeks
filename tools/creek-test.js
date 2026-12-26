/* Does the creek behave like a creek? Runs the real engine on the stream table's reaches (tools/flume.js) and checks what it does
   against what real creeks do. Each check says in words what it expects.

     node tools/creek-test.js              everything (about 3 minutes on 4 cores without a graphics card)
     node tools/creek-test.js bends step   only these groups: balance bends step bare roots stones spill pond undo ranch tools

   Groups run side by side, two at a time. Exit code 1 if anything fails. */
'use strict';
const path = require('path'), F = require('./flume.js');
const results = [];
const check = (group, name, ok, detail) => { results.push({ group, name, ok }); console.log((ok ? 'PASS ' : 'FAIL ') + group + ': ' + name + (detail ? '   (' + detail + ')' : '')); };
const f1 = (v) => (+v).toFixed(1), f2 = (v) => (+v).toFixed(2), mean = (a, k) => a.reduce((s, x) => s + x[k], 0) / Math.max(1, a.length);
async function run(o, years, fn) {
  const f = await F.open(Object.assign({ dx: 2 }, o));
  try { for (let y = 0; y < years; y++) await f.year(); const m = await f.measure(), b = await f.bends(); if (fn) await fn(f, m, b); return { m, b, errors: f.errors.slice() }; } finally { await f.close(); }
}
/** Nothing impossible in the numbers: checked in every run. */
const sane = (g, r) => check(g, 'numbers stay sane', r.m.bad === 0 && r.m.neg === 0 && r.m.vmax < 6 && !r.errors.length, 'fastest water ' + f1(r.m.vmax) + ' m/s, bad cells ' + r.m.bad + ', layer errors ' + r.m.neg + (r.errors.length ? ', ' + r.errors[0] : ''));

const GROUPS = {
  /** Ground is never made or lost inside the engine: close both ends and everything cut must be lying or floating somewhere.
   *  (The wall at the bottom slumps too; that is left out of "moved".) */
  async balance() {
    const f = await F.open({ setup: 'bends', dx: 2, phys: { feed: 0, srcMud: 0 } });
    try {
      const r = await f.eval(() => {
        const { sim, w } = F, n = w.nx * w.ny, a = w.dx * w.dx, fac = sim.phys.fac;
        const T = F.T0.slice(); for (let i = 0; i < w.nx; i++) for (let j = w.ny - 4; j < w.ny; j++) T[(j * w.nx + i) * 4] += 3;       // a wall across the bottom
        sim.restore(T, null, null);
        const tot = () => { const t = sim.readTerrain(), W = sim.readWater(); let s = 0; for (let i = 0; i < n; i++) s += (t[i * 4] - T[i * 4]) + W[i * 4 + 1] * fac; return s * a; };
        const src = w.meta.sources.main; sim.setSources([{ x0: src.x0, x1: src.x1, y0: src.y0, y1: src.y1, rate: 24 / ((src.x1 - src.x0) * (src.y1 - src.y0)) }]); sim.setDtFromFlow(24);
        sim.step(900); const net = tot(), t = sim.readTerrain(); let moved = 0; for (let i = 0; i < (w.ny - 14) * w.nx; i++) moved += Math.abs(t[i * 4] - T[i * 4]); return { net, moved: moved * a, wall: 1 };
      });
      check('balance', 'soil is neither made nor lost', Math.abs(r.net) < 0.005 * r.moved && r.moved > 30, 'moved ' + f1(r.moved) + ' m3, books out by ' + f2(r.net) + ' m3');
    } finally { await f.close(); }
  },
  /** A healthy winding creek: cuts outside, builds inside, moves sideways, keeps its width and its bed. The same reach without bend currents does not. */
  async bends() {
    const [r, still] = await Promise.all([run({ setup: 'bends' }, 5), run({ setup: 'bends', phys: { bend: 0, bankBend: 0 } }, 5)]), b = r.b, m = r.m; sane('bends', r);
    check('bends', 'gravel bars grow on the inside of the bends', b.every((x) => x.inside > 0.1), 'inside half of the bed: ' + b.map((x) => (x.inside >= 0 ? '+' : '') + f2(x.inside)).join(', ') + ' m');
    check('bends', 'the bed is deeper on the outside than on the inside at every bend', b.every((x) => x.inside - x.outside > 0.2), 'difference ' + b.map((x) => f2(x.inside - x.outside)).join(', ') + ' m');
    check('bends', 'bend currents are what does it: without them the difference mostly goes', mean(still.b, 'inside') - mean(still.b, 'outside') < 0.5 * (mean(b, 'inside') - mean(b, 'outside')), 'with ' + f2(mean(b, 'inside') - mean(b, 'outside')) + ' m, without ' + f2(mean(still.b, 'inside') - mean(still.b, 'outside')) + ' m');
    check('bends', 'outside banks wear back', mean(b, 'retreat') > 0.5, 'mean ' + f1(mean(b, 'retreat')) + ' m');
    check('bends', 'the creek gives land back as well as taking it', m.given > 0.25 * m.taken, 'took ' + f1(m.taken) + ' m2, gave ' + f1(m.given) + ' m2');
    check('bends', 'it keeps its width', Math.abs(m.width / m.width0 - 1) < 0.2, f1(m.width0) + ' to ' + f1(m.width) + ' m');
    check('bends', 'no sawtooth noise from cell to cell', m.saw < 0.12, 'share of cells ' + f2(m.saw));
  },
  /** A step in the bed eats its way upstream and what it digs out settles below it. */
  async step() {
    const reach = []; const r = await run({ setup: 'step' }, 0, async (f) => { for (let y = 1; y <= 4; y++) { await f.year(); reach.push(await f.eval(() => {
      const { sim, w, run } = F, T = sim.readTerrain(), dy = []; for (let j = 0; j < w.ny; j++) { const c = run.setup.line((j + 0.5) * w.dx); let s = 0, n = 0; for (let x = c - run.setup.half; x <= c + run.setup.half; x += w.dx) { const k = (j * w.nx + Math.floor(x / w.dx)) * 4; s += F.T0[k] - T[k]; n++; } dy.push(s / n); }
      const at = (y) => { const j = Math.round(y / w.dx); return (dy[j - 3] + dy[j] + dy[j + 3] + dy[j - 6] + dy[j + 6]) / 5; }; return { near: at(292), mid: at(240), below: at(330) };
    })); } });
    const a = reach[0], z = reach[3]; r.m = r.m || {};
    check('step', 'the bed just above the step drops first', a.near > 0.25 && a.near > a.mid, 'after a year: ' + f2(a.near) + ' m down just above, ' + f2(a.mid) + ' m down 50 m further up');
    check('step', 'the digging works its way upstream', z.mid > a.mid + 0.1, '50 m up: ' + f2(a.mid) + ' m down after 1 year, ' + f2(z.mid) + ' m after 4');
    check('step', 'what it digs out fills the hole below', z.below < -0.2, 'below the step the bed came up ' + f2(-z.below) + ' m');
  },
  /** Gravel without plants stays split into several streams; block the side streams, plant willow, and it draws together. */
  async bare() {
    const plant = async (f, pile) => f.eval((pile) => { const { run } = F; if (pile) for (const s of [-1, 1]) for (let y = 8; y < 345; y += 4) for (let o = 13; o < 24; o += 4) for (let n = 0; n < 8; n++) run.tool('pile', run.setup.line(y) + s * o, y, 4, 0.05); for (const s of [-1, 1]) for (let y = 5; y < 355; y += 4) for (let o = 11; o < 44; o += 4) run.tool(o < 28 ? 'willow' : 'grass', run.setup.line(y) + s * o, y, 4, 0.05); }, pile);
    const go = async (planted) => { const f = await F.open({ setup: 'bare', dx: 2, settings: { weather: 'normal' } }); try { const t = []; if (planted) await plant(f, true); for (let y = 0; y < 6; y++) { if (planted && (y === 1 || y === 3)) await plant(f, false); await f.year(); t.push((await f.measure()).threads); } return { t, m: await f.measure(), errors: f.errors.slice() }; } finally { await f.close(); } };
    const [no, yes] = await Promise.all([go(false), go(true)]), late = (r) => r.t.slice(2).reduce((a, b) => a + b, 0) / 4; sane('bare', no); sane('bare', yes);
    check('bare', 'left alone, bare gravel stays split into several streams', late(no) > 1.5, 'streams each year: ' + no.t.map(f2).join(', '));
    check('bare', 'with the side streams blocked and willows planted, it draws together', late(yes) < 1.4 && late(yes) < late(no) - 0.3, 'streams each year: ' + yes.t.map(f2).join(', '));
    check('bare', 'without plants it takes more land from its banks', no.m.taken > 2 * yes.m.taken, f1(no.m.taken) + ' m2 bare, ' + f1(yes.m.taken) + ' m2 planted');
  },
  /** Roots hold a bank: willows all along the banks against none. */
  async roots() {
    const go = (veg) => F.open({ setup: 'bends', dx: 2, settings: { weather: 'steady', seeds: false } }).then(async (f) => { try {
      await f.eval((v) => { const { sim, w, run } = F, T = sim.readTerrain(); for (let j = 0; j < w.ny; j++) for (let i = 0; i < w.nx; i++) { const k = (j * w.nx + i) * 4, d = Math.abs((i + 0.5) * w.dx - run.setup.line((j + 0.5) * w.dx)); if (d > run.setup.half + 0.5 && d < 26) { T[k + 2] = v ? 6 : 0; T[k + 3] = v ? 1 : 0; } } sim.restore(T, null, sim.readLoose()); }, veg);
      for (let y = 0; y < 3; y++) await f.year(); return await f.measure(); } finally { await f.close(); } });
    const [willow, none] = await Promise.all([go(true), go(false)]);
    check('roots', 'willows cut bank loss by more than half', willow.taken < 0.5 * none.taken, 'land taken: ' + f1(none.taken) + ' m2 bare, ' + f1(willow.taken) + ' m2 with willows');
  },
  /** Stop the stones arriving (a dam upstream) and the clear, hungry water digs. */
  async stones() {
    const top = (r) => r.top; const go = (stones) => { let t; return run({ setup: 'bends', settings: { weather: 'steady', stones } }, 5, async (f) => { t = await f.eval(() => { const { sim, w, run } = F, T = sim.readTerrain(); let s = 0, n = 0; for (let y = 4; y < 70; y += w.dx) { const c = run.setup.line(y); for (let x = c - 4; x <= c + 4; x += w.dx) { const k = (Math.floor(y / w.dx) * w.nx + Math.floor(x / w.dx)) * 4; s += T[k] - F.T0[k]; n++; } } return s / n; }); }).then((r) => Object.assign(r, { top: t })); };
    const [fed, starved] = await Promise.all([go(true), go(false)]);
    check('stones', 'with no stones arriving the upper bed digs down', top(starved) < top(fed) - 0.1, 'bed change near the top: ' + f2(top(fed)) + ' m fed, ' + f2(top(starved)) + ' m starved');
  },
  /** Log steps fill a ditch until floods spill over the valley floor: what they leave there is a smooth sheet, not a checkerboard. */
  async spill() {
    const f = await F.open({ setup: 'ditch', dx: 2 });
    try {
      await f.eval(() => { const { run, sim } = F, L = run.setup.line; for (let y = 45; y < 345; y += 30) for (let n = 0; n < 3; n++) for (let x = L(y) - 8; x <= L(y) + 8; x += 2) if (10 + run.setup.fall * (360 - y) - sim.probe(x, y).h > 0.35) run.tool('step', x, y, 1.5, 0.05); });
      await f.year(); await f.year(); const m = await f.measure();
      check('spill', 'log steps fill the ditch behind them', m.bedChange > 0.15, 'bed up ' + f2(m.bedChange) + ' m in two years');
      check('spill', 'mud settles in sheets, not in a checkerboard', m.checker < 10, m.checker + ' odd cells');
    } finally { await f.close(); }
  },
  /** Deep, still water while the creek runs low (a pond behind a log step or a dam): the surface must go flat and stay flat. Once it did not:
   *  the time step is chosen from the flow, and it was too long for deep ponds, so the water jumped from cell to cell and stirred up the mud. */
  async pond() {
    const f = await F.open({ setup: 'ditch', dx: 1, phys: { feed: 0, srcMud: 0 } });
    try {
      const r = await f.eval(() => {
        const { sim, w } = F, nx = w.nx, T = F.T0.slice(), x0 = 80, x1 = 160, y0 = 120, y1 = 200;                       // a square pond 3.5 m deep, no way out
        for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) { const k = (j * nx + i) * 4; T[k] = 5; T[k + 1] = 4; T[k + 2] = 0; }
        w.water.fill(0); for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) w.water[j * nx + i] = 3.5 + 0.2 * Math.sin(i / 6);
        sim.reset(); sim.restore(T, null, null); sim.setSources([]); sim.setDtFromFlow(0.5); sim.step(1500);
        const a = sim.readTerrain(), W = sim.readWater(); const H = (k) => a[k] + W[k]; let lo = 99, hi = -99, v = 0, jag = 0; for (let j = y0 + 2; j < y1 - 2; j++) for (let i = x0 + 2; i < x1 - 2; i++) { const k = (j * nx + i) * 4, h = H(k); jag = Math.max(jag, Math.abs(h - (H(k - 4) + H(k + 4) + H(k - nx * 4) + H(k + nx * 4)) / 4)); lo = Math.min(lo, h); hi = Math.max(hi, h); v = Math.max(v, Math.hypot(W[k + 2], W[k + 3])); } return { rough: hi - lo, jag, v };
      });
      check('pond', 'a deep pond stays smooth at low flow (only a long, dying slosh is left)', r.jag < 0.05 && r.rough < 0.25 && r.v < 0.3, 'jumps from cell to cell ' + (100 * r.jag).toFixed(2) + ' cm, slosh ' + (100 * r.rough).toFixed(0) + ' cm (it began with 40), fastest water ' + f2(r.v) + ' m/s');
    } finally { await f.close(); }
  },
  /** Undo on the stream table goes back in time: the land, the years and the weather to come. (Once it gave the old land back and kept the years, a free win.)
   *  Digging by hand above the drop is not the creek's digging, and gravel laid by hand does not hide what the creek does. */
  async undo() {
    const f = await F.open({ setup: 'step', dx: 3 });
    try {
      await f.year(); await f.eval(() => { F.wet = () => { const W = F.sim.readWater(); let v = 0; for (let i = 0; i < W.length; i += 4) v += W[i]; return v * F.w.dx * F.w.dx; }; while (F.run.t % 450 < 130) F.run.advance(8); });      // in the middle of a flood
      const a = await f.eval(() => { const r = F.run; r.mark(); r.tool('willow', 60, 180, 6, 0.05); return { y: r.year, peak: r.peak, n: r.history.length, step: r.measure().stepY, taken: r.last.taken, wet: F.wet() }; });
      await f.year(); const p2 = await f.eval(() => F.run.peak); await f.year(); await f.year(); const b = await f.eval(() => { const r = F.run, m = r.measure(); return { y: r.year, step: m.stepY, taken: m.taken, info: r.undoInfo() }; });
      const c = await f.eval(() => { const r = F.run, back = r.undo(), m = r.measure(); return { back, y: r.year, peak: r.peak, n: r.history.length, step: m.stepY, taken: m.taken, wet: F.wet(), more: r.undoInfo() }; }); await f.year(); const p3 = await f.eval(() => F.run.peak);
      check('undo', 'undo turns the clock back with the land', Math.abs(c.y - a.y) < 1e-6 && c.n === a.n && c.peak === a.peak && Math.abs(c.taken - a.taken) < 1 && c.back.gone > 2.5 && b.info.gone === c.back.gone && c.more === null, 'year ' + f1(b.y) + ' back to ' + f1(c.y) + ', land taken ' + b.taken + ' back to ' + c.taken + ' m2');
      check('undo', 'the water goes back too', Math.abs(c.wet / a.wet - 1) < 0.001 && a.wet > 1000, f1(a.wet) + ' m3 on the table, ' + f1(c.wet) + ' after undo');
      check('undo', 'the same weather comes again afterwards', p2 === p3, f1(p2) + ' and ' + f1(p3) + ' m3/s');
      const d = await f.eval(() => { const r = F.run, L = r.setup.line; r.reset(); r.mark(); for (let q = 0; q < 60; q++) for (let y = 150; y <= 180; y += 3) r.tool('dig', L(y), y, 7.6, 0.05); const s = r.measure().stepY; r.undo(); return { s, lost: r.goal().lost, deep: 1 }; });
      check('undo', 'digging by hand above the drop does not lose the task', d.s === null && !d.lost, 'step at ' + d.s);
      const g = await f.eval(() => { const r = F.run, L = r.setup.line; r.reset(); r.mark(); for (let y = 100; y <= 312; y += 4) r.tool('gravel', L(y), y, 7, 0.02); return 1; }); for (let y = 0; y < 5; y++) await f.year();
      const h = await f.eval(() => F.run.measure().stepY); check('undo', 'a skin of gravel over the bed does not hide the creek digging', g && h !== null && h < 300, 'step at ' + h + ' m');
    } finally { await f.close(); }
  },
  /** The same water on every size of cell; plants smothered alike; and on the ranch: no mud out of nowhere, ploughed fields survive a winter storm, what was dug at the top of the creek stays dug. */
  async ranch() {
    const f = await F.open({ setup: 'step', dx: 2 }); let r;
    try {
      const share = await f.eval(() => { const { run, sim } = F, s = run.world.meta.sources.main; const out = []; for (const dx of [1, 2, 3]) { const w = Creek.benchWorld('step', dx), x = new Creek.Sim(sim.gl, w); x.phys.fac = 0; x.sim = 1; x._clear(x.tex.W[0]);
        x.setSources([{ x0: s.x0, x1: s.x1, y0: s.y0, y1: s.y1, rate: 10 / ((s.x1 - s.x0) * (s.y1 - s.y0)) }]); x.setDtFromFlow(10); x.step(1); const W = x.readWater(); let v = 0; for (let i = 0; i < W.length; i += 4) v += W[i]; out.push(v * dx * dx / (10 * x.dt)); x.dispose(); } return out; });
      check('ranch', 'all of the water asked for arrives, on every size of cell', share.every((v) => Math.abs(v - 1) < 0.02), 'share at 1, 2 and 3 m: ' + share.map(f2).join(', '));
      const bury = await f.eval(() => { const out = []; for (const [dx, fac, sec] of [[1, 20, 230], [2, 20, 230], [2, 1, 2400]]) { const w = Creek.benchWorld('bends', dx), n = w.nx * w.ny; for (let i = 0; i < n; i++) { w.T[i * 4] = 10; w.T[i * 4 + 1] = 5; w.T[i * 4 + 2] = 1; w.T[i * 4 + 3] = 0.6; } if (w.gravel) w.gravel.fill(0);
        w.water = new Float32Array(n).fill(1); const x = new Creek.Sim(F.sim.gl, w); x.phys.fac = fac; x.phys.feed = 0; x.setDtFromFlow(24); const steps = Math.round(sec / x.dt / 2);       // mud rains down evenly: 0.6 m of it over a flood
        for (let q = 0; q < 8; q++) { const W = x.readWater(); for (let i = 0; i < n; i++) W[i * 4 + 1] = 0.6 / fac / 8; const g = x.gl; g.bindTexture(g.TEXTURE_2D, x._cur('W')); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, x.nx, x.ny, g.RGBA, g.FLOAT, W); x.step(Math.max(2, Math.round(2 * steps / 8))); }
        const T = x.readTerrain(), k = (Math.floor(x.ny / 2) * x.nx + Math.floor(x.nx / 2)) * 4; out.push([T[k] - 10, T[k + 2] === 1 ? T[k + 3] : 0]); x.dispose(); } return out; });
      check('ranch', 'a foot of mud in one flood smothers grass, on every size of cell and at both speeds', bury.every((b) => b[0] > 0.3 && b[1] < 0.15), bury.map((b) => 'mud ' + f2(b[0]) + ' m, grass ' + f2(b[1])).join('; '));
      await f.page.addScriptTag({ path: path.join(__dirname, '..', 'src', 'world.js') });
      r = await f.eval(() => {
        const w = Creek.generateWorld(4), n = w.nx * w.ny, o = {}; for (let j = w.ny - 4; j < w.ny; j++) for (let i = 0; i < w.nx; i++) w.T[(j * w.nx + i) * 4] += 8;                       // a wall across the bottom keeps everything in
        const s = new Creek.Sim(F.sim.gl, w), R = w.meta.sources.main, crop = (a) => { let c = 0; for (let i = 2; i < a.length; i += 4) if (a[i] === 9) c++; return c; }, A = 16;
        s.advanceSeason({ grow: 0, cropTill: 0, cropCover: 0.45, tgt1: new Array(32).fill(0.6), tgt2: new Array(32).fill(0.8) });                       // winter
        const top = s.readTerrain(), dig = top.slice(); let dug = 0; for (let j = 0; j < 40; j++) for (let i = Math.floor(R.x0 / 4) - 3; i < R.x1 / 4 + 3; i++) { const k = (j * w.nx + i) * 4; if (dig[k + 1] < dig[k] - 0.01) { dug += 0.2; dig[k] -= 0.2; } } s.restore(dig, null, null);
        s.phys.feed = 0; const T0 = s.readTerrain(); o.crop0 = crop(T0); s.setRain(2.4 * 0.0254 / 1500); s.setSources([{ x0: R.x0, x1: R.x1, y0: R.y0, y1: R.y1, rate: 40 / ((R.x1 - R.x0) * (R.y1 - R.y0)) }]); s.setDtFromFlow(40);
        for (let t = 0; t < 200; t += 10 * s.dt) s.step(10); let T = s.readTerrain(), W = s.readWater(), g = 0, m = 0; for (let i = 0; i < n; i++) { g += T[i * 4] - T0[i * 4]; m += W[i * 4 + 1]; } o.net = (g + m) * A; o.mud = m * A; o.crop1 = crop(T);
        s.dryOut(0.1, 0); const mud = () => { const G = s.readLoose(); let a = 0; T = s.readTerrain(); for (let i = 0; i < n; i++) if (T[i * 4 + 2] === 9) a += G[i * 4 + 1]; return a * A; }; o.fieldMud = mud(); s.advanceSeason({ grow: 1, cropTill: 0.25, cropCover: 0.7, tgt1: new Array(32).fill(0.6), tgt2: new Array(32).fill(0.8) }); o.fieldMud2 = mud();
        const T1 = s.readTerrain(), G1 = s.readLoose(); s.phys.feed = 1; s.markStorm(); s.setRain(0); s.setSources([{ x0: R.x0, x1: R.x1, y0: R.y0, y1: R.y1, rate: 5 / ((R.x1 - R.x0) * (R.y1 - R.y0)) }]); s.setDtFromFlow(5); s.step(60);
        const G2 = s.readLoose(); let add = 0; for (let j = 0; j < 6; j++) for (let i = 0; i < w.nx; i++) add += G2[(j * w.nx + i) * 4] - G1[(j * w.nx + i) * 4]; o.plug = add * A; o.dug = dug * A; o.t = T1.length; s.dispose(); return o;
      });
      check('ranch', 'mud in the water comes off the ground, not out of nowhere', Math.abs(r.net) < 0.03 * r.mud && r.mud > 20, f1(r.mud) + ' m3 in the water, books out by ' + f2(r.net) + ' m3');
      check('ranch', 'a winter storm does not kill the ploughed fields', r.crop0 > 1000 && r.crop1 === r.crop0, r.crop0 + ' cells before, ' + r.crop1 + ' after');
      check('ranch', 'mud on a ploughed field is soil again next season', r.fieldMud > 1 && r.fieldMud2 === 0, f1(r.fieldMud) + ' m3, then ' + f1(r.fieldMud2));
      check('ranch', 'stones from upstream do not fill in what was dug at the top of the creek', r.dug > 500 && r.plug < 5, 'dug ' + f1(r.dug) + ' m3, ' + f1(r.plug) + ' m3 of gravel arrived');
    } finally { await f.close(); }
  },
  /** The player's tools do what they say, and undo takes them back, stones and all. */
  async tools() {
    const f = await F.open({ setup: 'bends', dx: 2 });
    try {
      const r = await f.eval(() => {
        const { run, sim } = F, o = {}, P = (x, y) => sim.probe(x, y), x = 60, y = 180, h0 = P(x, y).h;
        run.mark(); for (let i = 0; i < 20; i++) run.tool('gravel', x, y, 6, 0.05); const a = P(x, y); o.gravelUp = a.h - h0; o.gravel = a.gravel;
        run.undo(); const b = P(x, y); o.back = Math.abs(b.h - h0); o.gravelBack = b.gravel;
        run.mark(); for (let i = 0; i < 20; i++) run.tool('dig', x, y, 6, 0.05); o.dug = h0 - P(x, y).h; run.undo();
        // scoring: ground moved by hand is neither the creek's credit nor its blame, and a flood plain dug lower down counts as lower banks
        const m0 = run.measure(); run.mark(); for (let q = 150; q < 200; q += 7) { const c = run.setup.line(q); for (let i = 0; i < 34; i++) run.tool('pile', c, q, 11, 0.05); } const m1 = run.measure(); run.undo(); o.cheat = m1.given - m0.given;
        run.mark(); for (let q = 0; q <= 360; q += 9) for (const s of [-1, 1]) for (let i = 0; i < 14; i++) run.tool('dig', run.setup.line(q) + s * 17, q, 13, 0.05); const m2 = run.measure(); run.undo(); const m3 = run.measure();
        o.bank0 = m0.bankHeight; o.bankDug = m2.bankHeight; o.blame = m2.taken; o.dugArea = m2.dug; o.bankBack = m3.bankHeight; o.dugBack = m3.dug;
        run.mark(); run.tool('willow', x, y, 6, 0.05); o.willow = P(x, y).cover; run.undo(); o.undone = P(x, y).cover;
        run.tool('step', 120, 100, 3, 0.05); run.tool('step', 120, 100, 3, 0.05); o.step = P(120, 100).cover;
        // a log step can be built up by a new stroke (not by staying on it), and dug out again
        const h1 = P(120, 100).h; run.mark(); for (let i = 0; i < 5; i++) run.tool('step', 120, 100, 3, 0.05); o.higher = P(120, 100).h - h1; run.mark(); run.tool('dig', 120, 100, 3, 0.05); o.dugOut = P(120, 100).cover;
        // seedlings: bare the whole table and let a 1% chance fall on it five times
        const T = sim.readTerrain(), bare = (a) => { let n = 0; for (let i = 2; i < a.length; i += 4) if (a[i] === 0) n++; return n; }; for (let i = 0; i < T.length; i += 4) if (T[i + 2] !== 8) T[i + 2] = 0;
        sim.restore(T, null, null); const n0 = bare(T); for (let i = 0; i < 5; i++) sim.sprout(0.01, 0, 1.1); o.seeds = 1 - bare(sim.readTerrain()) / n0; return o;
      });
      check('tools', 'gravel goes down as gravel and undo takes it back', r.gravelUp > 0.3 && Math.abs(r.gravel - r.gravelUp) < 0.02 && r.back < 1e-4 && r.gravelBack < 1e-3, 'laid ' + f2(r.gravel) + ' m, left after undo ' + f2(r.gravelBack));
      check('tools', 'dig digs, willow plants, log step builds', r.dug > 0.3 && r.willow === 6 && r.undone !== 6 && r.step === 8, 'dug ' + f2(r.dug) + ' m');
      check('tools', 'filling the creek by hand does not count as land it built', Math.abs(r.cheat) < 1, 'counted ' + f1(r.cheat) + ' m2');
      check('tools', 'a flood plain dug lower down counts as lower banks, and is not blamed on the creek', r.bankDug < r.bank0 - 0.4 && r.blame < 1 && r.dugArea > 1000 && Math.abs(r.bankBack - r.bank0) < 0.01 && r.dugBack === 0, 'banks ' + f2(r.bank0) + ' to ' + f2(r.bankDug) + ' m, ' + f2(r.bankBack) + ' after undo');
      check('tools', 'a second stroke builds a log step one log higher, and digging takes it out', Math.abs(r.higher - 0.45) < 0.01 && r.dugOut !== 8, 'raised ' + f2(r.higher) + ' m');
      check('tools', 'the dice for seedlings are fair', r.seeds > 0.035 && r.seeds < 0.055, 'five throws at 1% each: ' + (100 * r.seeds).toFixed(1) + '% came up');
      check('tools', 'no errors', !f.errors.length, f.errors[0]);
    } finally { await f.close(); }
  }
};

(async () => {
  const want = process.argv.slice(2).filter((a) => GROUPS[a]), list = want.length ? want : Object.keys(GROUPS), t0 = Date.now();
  const next = async () => { while (list.length) { const g = list.shift(), t = Date.now(); try { await GROUPS[g](); } catch (e) { check(g, 'ran without crashing', false, e.message.split('\n')[0]); } console.log('     ' + g + ' took ' + Math.round((Date.now() - t) / 1000) + ' s'); } };
  await Promise.all([next(), next()]);
  const bad = results.filter((r) => !r.ok).length; console.log((results.length - bad) + ' of ' + results.length + ' passed in ' + Math.round((Date.now() - t0) / 1000) + ' s'); process.exit(bad ? 1 : 0);
})();
