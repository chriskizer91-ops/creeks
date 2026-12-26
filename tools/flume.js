/* The bench for the creek-bed physics: runs the real engine (src/sim.js) on a short reach (src/bench-world.js) without the game
   around it, and measures what the creek did. Fast enough for software GL.

     node tools/flume.js bends --years 6 --dx 2 --out /tmp/flume        run one set-up, print numbers, save pictures
     node tools/flume.js bends --years 6 --set bend=0,bankBend=0        change sim.phys for the run ("what if")
     other switches: --weather normal|gentle|wild|steady  --seed 7  --noseeds  --nostones  --every 5 (numbers every 5 years)

   As a library: const F = require('./flume.js'); const f = await F.open({setup, dx, phys}); await f.year(); await f.measure();
   await f.picture(file); await f.close(); */
'use strict';
const fs = require('fs'), path = require('path');
const T = require('./testlib.js');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const ROOT = path.resolve(__dirname, '..');

/** Everything here runs inside the page. */
function pageSetup(o) {
  const cv = document.createElement('canvas'), gl = cv.getContext('webgl2'); gl.getExtension('EXT_color_buffer_float');
  const run = new Creek.BenchRun(gl, o.setup, { dx: o.dx, seed: o.seed, phys: o.phys }), sim = run.sim, w = run.world;
  Object.assign(run.settings, { weather: 'steady' }, o.settings || {});
  const F = window.F = { run, sim, w, T0: run.T0 };
  F.runYear = () => { const t0 = performance.now(), y = Math.floor(run.year + 1e-6); run.sim.setDtFromFlow(run.setup.flow.bank); while (Math.floor(run.year + 1e-6) === y) run.advance(16); return performance.now() - t0; };
  /** Everything run.measure() knows, and a few checks on the numbers themselves. */
  F.measure = () => {
    const r = run.measure(), Tn = sim.readTerrain(), G = sim.readLoose(), W = sim.readWater(), nx = w.nx, ny = w.ny; let neg = 0, vmax = 0, saw = 0, sn = 0;
    const D = (k) => Tn[k * 4] - F.T0[k * 4];
    for (let i = 0; i < nx * ny; i++) {
      if (G[i * 4] + G[i * 4 + 1] > Tn[i * 4] - Tn[i * 4 + 1] + 2e-3 || Tn[i * 4] < Tn[i * 4 + 1] - 1e-3) neg++;
      if (W[i * 4] > 0.1) vmax = Math.max(vmax, Math.hypot(W[i * 4 + 2], W[i * 4 + 3]));
      const x = i % nx, y = (i / nx) | 0;      // sawtooth: neighbours flipping up, down, up, down across three steps in a row
      if (x > 1 && x < nx - 2 && y > 2 && y < ny - 3 && Math.abs(D(i)) > 0.05) { sn++; const a = D(i) - D(i - 1), b = D(i + 1) - D(i), c = D(i + 2) - D(i + 1); if (a * b < 0 && b * c < 0 && Math.min(Math.abs(a), Math.abs(b), Math.abs(c)) > 0.12) saw++; }
    }
    // checkerboard: a cell that went one way while its four neighbours went the other, and the four on its corners went with it
    // (without the corners a bank running slantwise over the cells would count)
    const lap = (k) => D(k) - (D(k - 1) + D(k + 1) + D(k - nx) + D(k + nx)) / 4; let checker = 0;
    for (let j = 3; j < ny - 3; j++) for (let i = 3; i < nx - 3; i++) { const k = j * nx + i, a = lap(k); if (Math.abs(a) > 0.05 && Tn[k * 4 + 2] !== 8 && [k - 1, k + 1, k - nx, k + nx].every((q) => { const b = lap(q); return b * a < 0 && Math.abs(b) > 0.03; }) && [k - nx - 1, k - nx + 1, k + nx - 1, k + nx + 1].every((q) => lap(q) * a > 0)) checker++; }
    return Object.assign(r, { neg, vmax, saw: sn ? saw / sn : 0, checker });
  };
  /** At each bend's sharpest point (and just below it, where the push is hardest): how the bed changed on the inside and the outside half
      of the channel, and how far the outside bank has moved back (m). */
  F.bends = () => {
    const Tn = sim.readTerrain(), G = sim.readLoose(), out = [], P = run.setup;
    const at = (a, x, y, c) => { const i = Math.min(w.nx - 1, Math.max(0, Math.floor(x / w.dx))), j = Math.min(w.ny - 1, Math.max(0, Math.floor(y / w.dx))); return a[(j * w.nx + i) * 4 + (c || 0)]; };
    for (let y = 50; y < run.mapH - 50; y++) {
      const x0 = P.line(y - 1), x1 = P.line(y), x2 = P.line(y + 1); if (!((x1 > x0 && x1 >= x2) || (x1 < x0 && x1 <= x2))) continue;
      const ins = x1 > x0 ? -1 : 1; let bar = 0, outer = 0, nb = 0, retreat = 0, rows = 0;
      for (let yy = y - 14; yy <= y + 26; yy += w.dx) { const c = P.line(yy); rows++;
        for (let s = 1; s <= P.half + 1; s += w.dx) { bar += at(Tn, c + ins * s, yy) - at(F.T0, c + ins * s, yy); nb++; outer += at(Tn, c - ins * s, yy) - at(F.T0, c - ins * s, yy); }
        for (let s = P.half + P.run; s <= P.half + P.run + 40; s += w.dx) if (at(Tn, c - ins * s, yy) - at(F.T0, c - ins * s, yy) < -0.3) retreat += w.dx; }
      out.push({ y, inside: +(bar / nb).toFixed(3), outside: +(outer / nb).toFixed(3), retreat: +(retreat / rows).toFixed(2) });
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
}

async function open(o) {
  o = Object.assign({ setup: 'bends', dx: 2 }, o);
  const b = await chromium.launch({ executablePath: T.CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-dev-shm-usage'] });
  try {
    const p = await b.newPage(), errors = [];
    p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await p.setContent('<title>flume</title>');
    for (const f of ['config.js', 'core.js', 'sim.js', 'bench-world.js', 'bench-core.js']) await p.addScriptTag({ content: fs.readFileSync(path.join(o.root || ROOT, 'src', f), 'utf8') });
    await p.evaluate(pageSetup, o);
    return {
      page: p, errors,
      year: () => p.evaluate(() => F.runYear()),
      measure: () => p.evaluate(() => F.measure()), bends: () => p.evaluate(() => F.bends()), across: (y) => p.evaluate((v) => F.across(v), y),
      picture: async (file, scale) => { const u = await p.evaluate((s) => F.pic(s), scale || 3); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, Buffer.from(u.split(',')[1], 'base64')); return file; },
      eval: (fn, a) => p.evaluate(fn, a), close: () => b.close()
    };
  } catch (e) { await b.close(); throw e; }
}
module.exports = { open };

if (require.main === module) (async () => {
  const a = process.argv.slice(2), has = (k) => a.includes('--' + k), get = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, setup = a[0] && !a[0].startsWith('--') ? a[0] : 'bends';
  const phys = {}; (get('set', '') || '').split(',').filter(Boolean).forEach((s) => { const [k, v] = s.split('='); phys[k] = +v; });
  const years = +get('years', 4), out = get('out', '/tmp/creek-work/flume'), tag = get('tag', setup), every = +get('every', years), t0 = Date.now();
  const f = await open({ setup, dx: +get('dx', 2), phys, seed: +get('seed', 7), settings: { weather: get('weather', 'steady'), seeds: !has('noseeds'), stones: !has('nostones') } });
  try {
    const show = (m) => { console.log(JSON.stringify(m, (k, v) => typeof v === 'number' ? +v.toFixed(3) : v)); };
    for (let y = 1; y <= years; y++) {
      const ms = await f.year();
      if (y % every === 0 || y === years) { const m = await f.measure(); m.msYear = Math.round(ms); show(m); await f.picture(path.join(out, tag + '-y' + y + '.png')); }
    }
    show(await f.bends()); console.log('errors', f.errors, 'wall', Math.round((Date.now() - t0) / 1000) + 's');
  } finally { await f.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
