// Where the extra trees stand: undergrowth inside the woods, cedars in the grassland, hedgerows, and the tree line on the horizon.
import { rng } from "./grow.js";

const CLEAR = [[917, 936], [1184, 1198], [1400, 1416]]; // heron, turtle and kingfisher stay in plain view

// add(kind, x, z, height, sink) obeys the clearings around the finds; T.add is direct
export function plantWoods({ T, add, along, rt, cell, ground, trees, spots, canopy }) {
  const put = add;
  add = (k, x, z, h, s) => { if (!spots.some(([a, b]) => Math.hypot(a - x, b + 0.7 - z) < 2.6)) put(k, x, z, h, s); };
  const R = rng(777), r2 = (a, b) => a + (b - a) * R(), pick = (a) => a[Math.floor(R() * a.length)];
  const at = (x, z) => (Math.min(1119, Math.max(0, Math.floor(z / cell))) * 1000 + Math.min(999, Math.max(0, Math.floor(x / cell)))) * 6;
  const open = (x, z) => { const i = at(x, z); return rt[i + 4] < 112 || rt[i + 5] > 120 || rt[i + 2] / 5 - 13 < 5; };
  for (const t of trees) {
    for (let k = 0; k < 2; k++) {
      const a = R() * 6.28, d = r2(1.4, 4.2), x = t.x + Math.cos(a) * d, z = t.z + Math.sin(a) * d;
      if (!open(x, z) && R() < 0.62) add("brush", x, z, r2(0.9, 2.4), 0.05);
    }
    if (R() < 0.1) { const x = t.x + r2(-5, 5), z = t.z + r2(-5, 5); if (!open(x, z)) add(pick(["stump", "driftlog", "driftlog"]), x, z, r2(0.6, 1.5), 0.08); }
    if (R() < 0.5) { const x = t.x + r2(-4, 4), z = t.z + r2(-4, 4); if (!open(x, z)) add("sticks", x, z, r2(0.8, 1.5), 0.01); }
    if (R() < 0.3) { const x = t.x + r2(-3, 3), z = t.z + r2(-3, 3); if (!open(x, z)) add(pick(["sapling", "dogwood", "dogwood"]), x, z, r2(2.4, 6), 0.08); }
  }
  // pole-size trees and brush fill the woods between the big crowns
  for (let x = 165; x < 1512; x += 4.6) for (let z = 620; z < 1698; z += 4.6) {
    const px = x + r2(-2.3, 2.3), pz = z + r2(-2.3, 2.3), i = at(px, pz), c = rt[i + 3] / 255;
    if (c < 0.3 || open(px, pz)) continue;
    if (R() < c * 0.34) add(pick(["elm", "elm", "pecan", "redoak", "willow", "sapling", "sapling", "clump"]), px, pz, r2(4, 9.5), 0.15);
    else if (R() < c * 0.34) add(pick(["brush", "brush", "dogwood"]), px, pz, r2(1.1, 3.1), 0.06);
  }
  // both banks of the creek: thickets, leaning willows, brush; gaps are left where people look at the water
  for (let t = 24; t < 1735; t += 1.5) for (const s of [-1, 1]) {
    if (CLEAR.some(([a, b]) => t > a && t < b)) continue;
    const gap = 0.5 + 0.5 * Math.sin(t * 0.09 + s * 1.7) + 0.35 * Math.sin(t * 0.031 + s), off = s * r2(6.6, 15), [x, z] = along(t, off), i = at(x, z);
    if (R() > 0.2 + 0.5 * gap || rt[i + 4] < 118 || ground(x, z) < 0.35) continue;
    const far = Math.abs(off) > 9.5;
    add(pick(far ? ["elm", "elm", "clump", "willow", "dogwood", "brush", "pecan", "sapling"] : ["brush", "brush", "brush", "dogwood", "sapling", "willow"]), x, z, far ? r2(3, 12) : r2(1, 4.2), 0.15);
  }
  // thin edge growth wherever the cover map is half open
  for (let x = 170; x < 1510; x += 9) for (let z = 620; z < 1700; z += 9) {
    const px = x + r2(-4.5, 4.5), pz = z + r2(-4.5, 4.5), i = at(px, pz), c = rt[i + 3] / 255;
    if (open(px, pz)) continue;
    if (c > 0.12 && c < 0.75 && R() < 0.5) add(pick(["brush", "brush", "dogwood", "sapling", "clump"]), px, pz, r2(1.2, 5.5), 0.08);
  }
  // upland: scattered red cedars and old hedgerows
  for (let k = 0; k < 420; k++) {
    const x = r2(10, 1500), z = r2(640, 1690), i = at(x, z), h = (rt[i] * 256 + rt[i + 1]) * 0.02 - 5;
    if (h > 7.5 && h < 24 && rt[i + 3] < 30 && rt[i + 4] > 130) T.add(pick(["cedar", "cedar", "elm", "redoak"]), x, ground(x, z) - 0.15, z, r2(3.5, 9), R() * 6.28);
  }
  for (const [x0, z0, x1, z1] of [[20, 1180, 420, 1500], [40, 1420, 330, 1660], [60, 900, 300, 1190], [250, 1690, 560, 1430]]) {
    const n = Math.hypot(x1 - x0, z1 - z0) / 4.2;
    for (let k = 0; k < n; k++) { const u = k / n, x = x0 + (x1 - x0) * u + r2(-5, 5) + 18 * Math.sin(u * 9), z = z0 + (z1 - z0) * u + r2(-5, 5); if (!open(x, z) && R() < 0.85) T.add(pick(["elm", "elm", "redoak", "pecan", "cedar", "clump"]), x, ground(x, z) - 0.2, z, r2(5, 12), R() * 6.28); }
  }
  // beyond the map: a closed belt of woods for the horizon
  const W = 1519, H = 1701;
  for (let s = 0; s < 4; s++) for (let row = 0; row < 4; row++) for (let u = 0; u < 1; u += 6.5 / (s & 1 ? H : W)) {
    const o = -9 + row * 12 + r2(-5, 5), v = u + r2(-0.002, 0.002);
    const x = s === 0 || s === 2 ? v * W : s === 1 ? W + o : -o, z = s === 0 ? -o : s === 2 ? H + o : v * H;
    const g = ground(x, z);
    if (z < 600 && Math.abs(g - 13.12) < 0.6) continue; // open reservoir
    if (canopy && R() > (canopy(x - (s === 3 ? 60 : s === 1 ? -60 : 0), z + (s === 2 ? 60 : 0)) > 3 || rt[at(x, z) + 3] > 90 ? 1 : row ? 0.06 : 0.45)) continue; // open fields keep a thin hedge
    T.add(pick(["elm", "redoak", "pecan", "clump", "cedar", "sycamore"]), x, g - 0.3, z, r2(8, 15), R() * 6.28);
  }
}
