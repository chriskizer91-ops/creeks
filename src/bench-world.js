/* The creek bench ("stream table"): one short reach of creek, small enough to run for decades. Plain numbers, no drawing, no GPU.
   Creek.benchWorld(id, dx) returns the same kind of world as generateWorld() in world.js ({nx, ny, dx, T, M, meta}) plus
     gravel  metres of loose stones lying on the bed, one number per cell
     water   the low water already standing in the channel, metres deep, one number per cell
     phys    how this reach behaves (goes into sim.phys: see Sim in sim.js)
     flow    {base, bank, flood}: m3/s at low water, brim-full, and in a big flood
   Creek.BENCH.setups lists the reaches. Water comes in at the top (north) and leaves at the bottom. */
(function () {
  const CV = Creek.CONFIG.COVER, W = 240, H = 360, LEDGE = 18;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  function hash(ix, iy) { let h = (ix * 374761393 + iy * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
  function noise(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }

  // phys = what is different about this reach's ground and water. soft = how easily bare soil washes, srcMud = how muddy the water arrives (share by
  // volume). The ditch and the step have softer ground and clearer, hungrier water. The bare reach has a clear, stony creek: with more mud the water
  // plasters its bars and closes itself into one channel within ten years, plants or no plants.
  // seeds = share of seedlings that live (on the bare reach cattle eat most of them)
  // bars = height of the long gravel bars the bed starts with (m): a wide, bare bed is never flat, and its low water runs in several streams
  // half = half the bed's width, run = how far the bank slopes back, deep = bed to bank top, fall = slope of the valley floor (m)
  const SETUPS = {
    bends: { half: 5, run: 2.5, deep: 1.35, fall: 0.0060, gravel: 0.40, plants: 1, line: (y) => 120 + 26 * sstep(0, 60, y) * Math.sin((y - 20) / 150 * 2 * Math.PI), flow: { base: 0.6, bank: 24, flood: 46 } },
    ditch: { half: 3.5, run: 2.2, deep: 2.3, fall: 0.0070, gravel: 0.15, plants: 0.7, line: (y) => 120 + 3 * Math.sin(y / 70), flow: { base: 0.5, bank: 24, flood: 46 }, phys: { soft: 0.10, srcMud: 0.007 } },
    step:  { half: 4.5, run: 2.4, deep: 1.25, fall: 0.0045, gravel: 0.20, plants: 1, drop: 1.7, line: (y) => 120 + 15 * sstep(0, 60, y) * Math.sin((y - 10) / 170 * 2 * Math.PI), flow: { base: 0.5, bank: 20, flood: 38 }, phys: { soft: 0.10, srcMud: 0.004 } },
    bare:  { half: 21, run: 2.5, deep: 0.8, bars: 0.6, fall: 0.0095, gravel: 0.70, plants: 0, seeds: 0.04, line: (y) => 120 + 5 * Math.sin(y / 45), flow: { base: 0.9, bank: 24, flood: 40 }, phys: { srcMud: 0.003 } }
  };

  function benchWorld(id, dx) {
    const P = SETUPS[id] || SETUPS.bends, nx = Math.round(W / dx), ny = Math.round(H / dx), n = nx * ny;
    const T = new Float32Array(n * 4), M = new Float32Array(n * 4), gravel = new Float32Array(n), water = new Float32Array(n);
    const lowDepth = Math.pow(P.flow.base / (2 * P.half) * 0.035 / Math.sqrt(P.fall), 0.6);        // how deep the low water runs over the bed (Manning)
    // the creek line, one point a metre, running a little past both ends of the map
    const pts = []; for (let y = -30; y <= H + 30; y += 1) pts.push([P.line(y), y]);
    const arc = [0]; for (let i = 1; i < pts.length; i++) arc[i] = arc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const zTop = 10 + P.fall * H, bedAt = (i) => zTop - P.deep - P.fall * (H + 60) * arc[i] / arc[arc.length - 1] + P.fall * 30;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = (i + 0.5) * dx, y = (j + 0.5) * dx, c = j * nx + i, k = c * 4;
      let d = 1e9, at = 0;
      for (let q = Math.max(0, Math.round(y + 30) - 60), qe = Math.min(pts.length - 1, Math.round(y + 30) + 60); q <= qe; q++) {
        const dd = Math.hypot(x - pts[q][0], y - pts[q][1]); if (dd < d) { d = dd; at = q; }
      }
      const side = Math.min(x, W - x), bluff = 4.5 * (1 - sstep(4, 30, side + 8 * (noise(y / 40, x < W / 2 ? 1.5 : 7.5) - 0.5)));
      const land = zTop - P.fall * y + 0.0025 * Math.max(d - P.half - P.run, 0) + bluff + (noise(x / 14, y / 14) - 0.5) * 0.14;
      let bed = bedAt(at) + (noise(x / 3, y / 3) - 0.5) * 0.10;
      const low = P.drop ? P.drop * sstep(H - 52, H - 44, y) : 0;          // a step in the bed: the creek below has already cut down
      bed -= low; if (P.bars) bed += P.bars * (noise(x / 6 + 3, y / 26) + 0.4 * noise(x / 3, y / 13 + 5) - 0.7) * sstep(0, 14, y);
      const t = clamp((d - P.half) / P.run, 0, 1), z = d < P.half ? bed : bed + (land - bed) * (t * t * (3 - 2 * t));
      const chan = d < P.half + P.run * 0.8, rockFlat = bedAt(at) - (P.drop || 0) - 1.6 + 0.5 * (noise(x / 40, y / 40) - 0.5);
      let rock = Math.min(rockFlat + (bluff > 0.1 ? bluff * 0.7 : 0), z - 0.3);
      if (y > H - LEDGE && chan) rock = Math.max(rock, Math.min(z, bed) - 0.05 - 0.25 * (1 - sstep(H - LEDGE, H - LEDGE + 8, y)));   // a limestone ledge across the bottom end holds the way out, as a riffle does
      let cover = CV.PASTURE, grow = 0.6; const nz = noise(x / 22 + 4, y / 22), nz2 = noise(x / 7, y / 7 + 9);
      if (P.plants === 0) { cover = CV.BARE; grow = 0; if (bluff > 0.6) { cover = CV.PRAIRIE; grow = 0.7; } }
      else if (nz > 0.66 && nz2 > 0.35) { cover = CV.TREE; grow = 0.9; }
      else if (nz < 0.42) { cover = CV.PRAIRIE; grow = 0.8 * P.plants; }
      if (chan) { cover = CV.BARE; grow = 0; } else if (d < P.half + P.run + 4 && P.plants && nz2 > 0.62) { cover = CV.WILLOW; grow = 0.6 * P.plants; }
      T[k] = z; T[k + 1] = rock; T[k + 2] = cover; T[k + 3] = grow;
      M[k] = 0.5; M[k + 1] = bluff > 0.8 ? 0 : 1; M[k + 2] = chan ? 0.12 : 0.35; M[k + 3] = 0;
      if (d < P.half + P.run) water[c] = Math.max(0, bedAt(at) - low + lowDepth - z);
      gravel[c] = d < P.half + 0.5 ? Math.min(P.gravel, z - rock) : (P.plants === 0 && bluff < 0.3 ? 0.25 : 0);
    }
    const line = pts.filter((p, i) => i % 6 === 0).map((p) => p.slice()), x0 = pts[31][0], samples = [];
    for (let i = 4; i < line.length - 4; i += 3) {
      const a = line[i - 1], b = line[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (line[i][1] > 15 && line[i][1] < H - 15) samples.push({ s: 0, x: line[i][0], y: line[i][1], nx: -(b[1] - a[1]) / l, ny: (b[0] - a[0]) / l, wb: P.half, run: P.run });
    }
    return {
      nx, ny, dx, T, M, gravel, water, flow: P.flow,
      phys: Object.assign({ fac: 20, soft: 0.04, gravel: 6, bend: 9, bankK: 1.4e-5, feed: 1, feedTo: 20, srcMud: 0.009, outSlope: P.fall * 0.85 }, P.phys),
      meta: {
        mapW: W, mapH: H, streams: [{ id: 'main', name: 'The creek', pts: line, wbed: P.half, run: P.run }], fields: [], farm: null, samples, rects: {},
        sources: { main: { x0: x0 - P.half, x1: x0 + P.half, y0: 0, y1: 5 } }
      }
    };
  }

  Creek.benchWorld = benchWorld;
  Creek.BENCH = { W, H, setups: SETUPS };
})();
