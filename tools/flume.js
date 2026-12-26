/* The bench for the creek-bed physics: runs the real engine (src/sim.js) on a short reach (src/bench-world.js) without the game
   around it, and measures what the creek did. Fast enough for software GL.

     node tools/flume.js bends --years 6 --dx 2 --out /tmp/flume        run one set-up, print numbers, save pictures
     node tools/flume.js bends --years 6 --set feed=0,bend=0            change sim.phys for the run ("what if")

   As a library: const F = require('./flume.js'); const f = await F.open({setup, dx, phys}); await f.year({peak}); await f.measure();
   await f.picture(file); await f.close(); */
'use strict';
const fs = require('fs'), path = require('path');
const T = require('./testlib.js');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const ROOT = path.resolve(__dirname, '..');

/** Everything here runs inside the page. */
function pageSetup(o) {
  const cv = document.createElement('canvas'), gl = cv.getContext('webgl2'); gl.getExtension('EXT_color_buffer_float');
  const w = Creek.benchWorld(o.setup, o.dx), sim = new Creek.Sim(gl, w); Object.assign(sim.phys, o.phys || {});
  const n = w.nx * w.ny, src = w.meta.sources.main, F = window.F = { sim, w, year: 0, simT: 0, outMud: 0 };
  F.T0 = sim.readTerrain(); F.G0 = sim.readLoose();
  F.flow = (Q, secs) => {
    sim.setSources([{ x0: src.x0, x1: src.x1, y0: src.y0, y1: src.y1, rate: Q / ((src.x1 - src.x0) * (src.y1 - src.y0)) }]); sim.setDtFromFlow(Q);
    const k = Math.max(1, Math.round(secs / sim.dt)); sim.step(k); F.simT += k * sim.dt; F.steps = (F.steps || 0) + k;
  };
  F.wet = () => F.flow(w.flow.base, 60);
  /** One year = one flood: up to the peak, hold, and down again. Then seeds take. */
  F.runYear = (y) => {
    const base = w.flow.base, pk = y.peak || w.flow.bank, secs = y.secs || 420, N = 12, t0 = performance.now();
    for (let i = 0; i < N; i++) { const u = (i + 0.5) / N; F.flow(base + (pk - base) * Math.min(1, u / 0.2, (1 - u) / 0.45), secs / N); }
    F.flow(base, 40);
    if (y.sprout !== 0) sim.sprout(y.sprout == null ? 0.10 : y.sprout, 0.3);
    F.year++; sim.probe(1, 1); return performance.now() - t0;
  };
  F.measure = () => {
    const A = F.T0, Tn = sim.readTerrain(), G = sim.readLoose(), W = sim.readWater(), a = w.dx * w.dx, nx = w.nx, ny = w.ny, r = {};
    let cut = 0, fill = 0, dv = 0, sus = 0, grav = 0, mud = 0, bad = 0, vmax = 0, neg = 0, rough = 0, rn = 0, wet = 0;
    for (let i = 0; i < n; i++) {
      const d = Tn[i * 4] - A[i * 4]; if (!isFinite(d) || !isFinite(W[i * 4])) { bad++; continue; }
      if (d < 0) cut -= d; else fill += d; dv += d; sus += W[i * 4 + 1]; grav += G[i * 4]; mud += G[i * 4 + 1];
      if (G[i * 4] + G[i * 4 + 1] > Tn[i * 4] - Tn[i * 4 + 1] + 1e-3) neg++;
      if (Tn[i * 4] < Tn[i * 4 + 1] - 1e-3) neg++;
      if (W[i * 4] > 0.1) { vmax = Math.max(vmax, Math.hypot(W[i * 4 + 2], W[i * 4 + 3])); }
      const x = i % nx, y = (i / nx) | 0;
      if (x > 1 && x < nx - 2 && y > 1 && y < ny - 2 && Math.abs(d) > 0.05) {     // sawtooth: how much a cell differs from the mean of its neighbours
        const z = (k) => Tn[k * 4] - A[k * 4]; rough += Math.abs(z(i) - (z(i - 1) + z(i + 1) + z(i - nx) + z(i + nx)) / 4); rn++;
      }
      if (W[i * 4] > 0.08) wet++;
    }
    Object.assign(r, { year: F.year, cut: cut * a, fill: fill * a, net: dv * a, sus: sus * a * sim.phys.fac, gravel: grav * a, mud: mud * a, bad, neg, vmax, saw: rn ? rough / rn : 0, wetWidth: wet * a / Creek.BENCH.H });
    // thalweg: the lowest wet cell in each row; the wet edges either side of it
    const th = [], width = [];
    for (let j = 0; j < ny; j++) { let b = 1e9, bi = -1; for (let i = 0; i < nx; i++) { const k = (j * nx + i) * 4; if (W[k] > 0.05 && Tn[k] < b) { b = Tn[k]; bi = i; } } th.push(bi); }
    let L = 0, m = 0, lx = null, ly = 0; const step = Math.max(1, Math.round(6 / w.dx));
    for (let j = 0; j < ny; j += step) if (th[j] >= 0) { let s = 0, c = 0; for (let q = Math.max(0, j - step); q <= Math.min(ny - 1, j + step); q++) if (th[q] >= 0) { s += th[q]; c++; } const x = s / c * w.dx, y = j * w.dx; if (lx != null) { L += Math.hypot(x - lx, y - ly); m += y - ly; } lx = x; ly = y; }
    r.sinuosity = m ? L / m : 0; r.thalweg = th.filter((_, j) => j % step === 0).map((v) => +(v * w.dx).toFixed(0));
    return r;
  };
  /** Ground change across the creek at each bend's sharpest point: + is the inside. */
  F.bends = () => {
    const Tn = sim.readTerrain(), G = sim.readLoose(), out = [], line = w.meta.streams[0].pts, P = Creek.BENCH.setups[o.setup];
    const at = (a, x, y, c) => { const i = Math.min(w.nx - 1, Math.max(0, Math.floor(x / w.dx))), j = Math.min(w.ny - 1, Math.max(0, Math.floor(y / w.dx))); return a[(j * w.nx + i) * 4 + (c || 0)]; };
    for (let y = 60; y < Creek.BENCH.H - 50; y++) {
      const x0 = P.line(y - 1), x1 = P.line(y), x2 = P.line(y + 1); if (!((x1 > x0 && x1 >= x2) || (x1 < x0 && x1 <= x2))) continue;
      const ins = x1 > x0 ? -1 : 1; let bar = 0, outer = 0, nb = 0, no = 0, retreat = 0, gb = 0;       // the inside of the bend is the side the line curves toward
      for (let yy = y - 14; yy <= y + 26; yy += w.dx) { const c = P.line(yy);
        for (let s = 1; s <= P.half + 1; s += w.dx) { bar += at(Tn, c + ins * s, yy) - at(F.T0, c + ins * s, yy); gb += at(G, c + ins * s, yy); nb++; outer += at(Tn, c - ins * s, yy) - at(F.T0, c - ins * s, yy); no++; }
        for (let s = P.half; s <= P.half + P.run + 25; s += w.dx) if (at(Tn, c - ins * s, yy) - at(F.T0, c - ins * s, yy) < -0.3) retreat += w.dx; }
      out.push({ y, inside: +(bar / nb).toFixed(2), outside: +(outer / no).toFixed(2), retreat: +(retreat / (40 / w.dx + 1)).toFixed(1), gravelInside: +(gb / nb).toFixed(2) });
    }
    return out;
  };
  F.across = (y) => { const l = sim.sampleLine(0, y, Creek.BENCH.W, y, Math.round(Creek.BENCH.W / w.dx)), j = Math.floor(y / w.dx); return { h: Array.from(l.h), h0: Array.from(l.h, (_, i) => F.T0[(j * w.nx + Math.min(i, w.nx - 1)) * 4]), d: Array.from(l.depth), g: Array.from(l.gravel), rock: Array.from(l.bed) }; };
  F.pic = (scale) => {
    const Tn = sim.readTerrain(), G = sim.readLoose(), W = sim.readWater(), nx = w.nx, ny = w.ny, c = document.createElement('canvas'), s = scale; c.width = nx * s * 2 + 10; c.height = ny * s;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); const im = g.createImageData(nx * s, ny * s), i2 = g.createImageData(nx * s, ny * s);
    for (let y = 0; y < ny * s; y++) for (let x = 0; x < nx * s; x++) {
      const i = Math.floor(x / s), j = Math.floor(y / s), k = (j * nx + i) * 4, q = (y * nx * s + x) * 4;
      const zx = Tn[(j * nx + Math.min(nx - 1, i + 1)) * 4] - Tn[(j * nx + Math.max(0, i - 1)) * 4], zy = Tn[(Math.min(ny - 1, j + 1) * nx + i) * 4] - Tn[(Math.max(0, j - 1) * nx + i) * 4];
      const sh = Math.max(0.35, Math.min(1.35, 1 - (zx + zy) / (4 * w.dx) * 1.2)), cov = Math.round(Tn[k + 2]), a = Tn[k + 3];
      let col = cov === 0 ? [168, 128, 88] : cov === 3 ? [58, 92, 50] : cov === 6 ? [120, 150, 60] : cov === 2 ? [170, 160, 90] : [128, 148, 80];
      if (cov !== 0) col = col.map((v, u) => v * Math.min(1, 0.3 + a) + [168, 128, 88][u] * (1 - Math.min(1, 0.3 + a)));
      if (cov === 0 || a < 0.2) { const gr = Math.min(1, G[k] / 0.12), mu = Math.min(1, G[k + 1] / 0.05) * 0.8; col = col.map((v, u) => v * (1 - gr) + [205, 200, 188][u] * gr); col = col.map((v, u) => v * (1 - mu) + [142, 112, 82][u] * mu); }
      col = col.map((v) => v * sh); const d = W[k]; if (d > 0.04) { const u = Math.min(0.85, 0.35 + d * 0.5); col = col.map((v, z) => v * (1 - u) + [40, 105, 140][z] * u); }
      im.data[q] = col[0]; im.data[q + 1] = col[1]; im.data[q + 2] = col[2]; im.data[q + 3] = 255;
      const dz = Math.max(-1, Math.min(1, (Tn[k] - F.T0[k]) / 1.2)), t = Math.abs(dz) ** 0.7, bg = 236 * Math.min(1.05, sh); const e = dz < 0 ? [190, 30, 20] : [20, 80, 175];
      for (let z = 0; z < 3; z++) i2.data[q + z] = bg * (1 - t) + e[z] * t; i2.data[q + 3] = 255;
    }
    g.putImageData(im, 0, 0); g.putImageData(i2, nx * s + 10, 0); return c.toDataURL('image/png');
  };
  F.wet();
}

async function open(o) {
  o = Object.assign({ setup: 'bends', dx: 2 }, o);
  const b = await chromium.launch({ executablePath: T.CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-dev-shm-usage'] });
  try {
    const p = await b.newPage(), errors = [];
    p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await p.setContent('<title>flume</title>');
    for (const f of ['config.js', 'core.js', 'sim.js', 'bench-world.js']) await p.addScriptTag({ content: fs.readFileSync(path.join(o.root || ROOT, 'src', f), 'utf8') });
    await p.evaluate(pageSetup, o);
    return {
      page: p, errors,
      year: (y) => p.evaluate((v) => F.runYear(v), y || {}), flow: (Q, s) => p.evaluate(([q, t]) => F.flow(q, t), [Q, s]),
      measure: () => p.evaluate(() => F.measure()), bends: () => p.evaluate(() => F.bends()), across: (y) => p.evaluate((v) => F.across(v), y),
      picture: async (file, scale) => { const u = await p.evaluate((s) => F.pic(s), scale || 3); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, Buffer.from(u.split(',')[1], 'base64')); return file; },
      eval: (fn, a) => p.evaluate(fn, a), close: () => b.close()
    };
  } catch (e) { await b.close(); throw e; }
}
module.exports = { open };

if (require.main === module) (async () => {
  const a = process.argv.slice(2), get = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, setup = a[0] && !a[0].startsWith('--') ? a[0] : 'bends';
  const phys = {}; (get('set', '') || '').split(',').filter(Boolean).forEach((s) => { const [k, v] = s.split('='); phys[k] = +v; });
  const years = +get('years', 4), out = get('out', '/tmp/creek-work/flume'), tag = get('tag', setup), every = +get('every', years), secs = +get('secs', 0) || undefined, t0 = Date.now();
  const f = await open({ setup, dx: +get('dx', 2), phys });
  try {
    const show = (m) => console.log(JSON.stringify(m, (k, v) => typeof v === 'number' ? +v.toFixed(3) : v));
    for (let y = 1; y <= years; y++) {
      const ms = await f.year({ peak: +get('peak', 0) || undefined, secs, sprout: get('sprout') == null ? undefined : +get('sprout') });
      if (y % every === 0 || y === years) { const m = await f.measure(); m.msYear = Math.round(ms); show(m); await f.picture(path.join(out, tag + '-y' + y + '.png')); }
    }
    show(await f.bends()); console.log('errors', f.errors, 'wall', Math.round((Date.now() - t0) / 1000) + 's');
  } finally { await f.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
