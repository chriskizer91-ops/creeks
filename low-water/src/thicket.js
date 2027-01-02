// The closed bottomland wood: where it stands (`woodCover`), and what fills it between the big trees (`sowThicket`).
// Cover is one byte per terrain cell. Ground, grass, loose leaves and trees all read it, so the leaf floor and the brush agree.
import { rng } from "./grow.js";

const AE = 1.52, W = 1000, H = 1120;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ss = (a, b, x) => ((x = clamp((x - a) / (b - a))), x * x * (3 - 2 * x));
const hash = (i, j) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export function noise(x, z) { // smooth, 0..1, one cell per unit
  const i = Math.floor(x), j = Math.floor(z); let u = x - i, v = z - j;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const a = hash(i, j), b = hash(i, j + 1);
  return (a + (hash(i + 1, j) - a) * u) * (1 - v) + (b + (hash(i + 1, j + 1) - b) * u) * v;
}

// rt: terrain bytes; trail: points of the loop in metres; spurs: [[x, z], ...] polylines to the blinds
// leafy: [[x, z], ...] in cells, where the photographs of the finds show a leaf floor
export function woodCover({ rt, trail, spurs, leafy }) {
  const n = W * H, a = new Float32Array(n), b = new Float32Array(n), out = new Uint8Array(n);
  for (let i = 0; i < n; i++) a[i] = rt[i * 6 + 5] > 120 ? 0 : rt[i * 6 + 3];
  const r = 3, k = 1 / (2 * r + 1);
  const run = (s, d, n1, n2, s1, s2) => { // running mean along one axis
    for (let j = 0; j < n2; j++) {
      let sum = 0; const o = j * s2;
      for (let i = -r; i <= r; i++) sum += s[o + Math.max(0, i) * s1];
      for (let i = 0; i < n1; i++) { d[o + i * s1] = sum * k; sum += s[o + Math.min(n1 - 1, i + r + 1) * s1] - s[o + Math.max(0, i - r) * s1]; }
    }
  };
  run(a, b, W, H, 1, W); run(b, a, H, W, W, 1);
  // the walked path runs under closed trees, whatever the survey says about the path itself
  const way = new Float32Array(n), near = new Uint8Array(n), stamp = (x, z, s, R) => {
    const cx = x / AE, cz = z / AE, q = Math.ceil(R / AE);
    for (let j = Math.floor(cz) - q; j <= cz + q; j++) for (let i = Math.floor(cx) - q; i <= cx + q; i++) {
      const d = Math.hypot(i - cx, j - cz) * AE, o = j * W + i;
      way[o] = Math.max(way[o], s * (1 - ss(R * 0.5, R, d)));
      if (d < 3.4) near[o] = 1;
    }
  };
  trail.forEach(([x, z], i) => {
    const s = 0.95 * ss(62, 80, i) * (1 - ss(700, 716, i)) + 0.95 * ss(778, 796, i) * (1 - ss(1010, 1040, i));
    if (i % 3 === 0) stamp(x, z, s, 20);
  });
  for (const p of spurs) for (let i = 1; i < p.length; i++) for (let t = 0; t <= 1; t += 0.1) stamp(p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t, 0.8, 9);
  for (let i = 0; i < n; i++) {
    const q = i * 6, T = rt[q + 2] / 5 - 13, S = rt[q + 4] / 16 - 5, h = (rt[q] * 256 + rt[q + 1]) * 0.02 - 5;
    if (T < 4 || h > 9 || (h > 6 && i < 660 * W) || (S < 0.2 && !near[i])) continue;
    const c = Math.max(ss(30, 120, a[i]), way[i]) * ss(4, 6.5, T) * (1 - ss(40, 110, rt[q + 5]));
    out[i] = 255 * c;
  }
  for (const [x, z] of leafy) for (let j = Math.floor(z) - 5; j < z + 6; j++) for (let i = Math.floor(x) - 5; i < x + 6; i++) out[j * W + i] = Math.max(out[j * W + i], 240 * (1 - ss(1.8, 5, Math.hypot(i - x, j - z - 1))));
  return out;
}

const CLEAR = [[912, 942], [1180, 1202], [1396, 1420]]; // heron, turtle and kingfisher stay in plain view

// Returns { sow(x0, z0, size, put), tree grid pass }. put(kind, x, y, z, height, yaw, leanX, leanZ)
export function thicket({ T, rt, cover, ground, along, trees, spots, views, trail }) {
  const at = (x, z) => clamp(Math.round(z / AE), 0, H - 1) * W + clamp(Math.round(x / AE), 0, W - 1);
  const bank = (i) => rt[i * 6 + 2] / 5 - 13, side = (i) => rt[i * 6 + 4] / 16 - 5;
  const windows = [];
  for (const [a, b] of CLEAR) for (let t = a; t <= b; t += 4) for (let o = -16; o <= 16; o += 4) windows.push(along(t, o));
  // what nobody may block: the finds, the creek in front of the animals, the view out of the blinds
  const blocked = (x, z, r) => {
    for (const [a, b] of spots) if (Math.abs(x - a) < 2.4 + r && z > b - 1 - r && z < b + 3.4 + r) return true;
    for (const [a, b] of windows) if (Math.abs(x - a) < 2.6 && Math.abs(z - b) < 2.6) return true;
    for (const [x0, z0, x1, z1] of views) {
      const l = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / l, dz = (z1 - z0) / l, f = (x - x0) * dx + (z - z0) * dz;
      if (f > -3.6 && f < 55 && Math.abs((x - x0) * dz - (z - z0) * dx) < 2.6 + r + Math.max(0, f) * 0.35) return true;
    }
    return false;
  };
  // trees of the closed wood stand 4-6 m apart and lean for the light over the path
  const R = rng(5309), r2 = (a, b) => a + (b - a) * R(), pick = (a) => a[Math.floor(R() * a.length)];
  const taken = new Set(), key = (x, z) => Math.floor(x / 2.6) * 4096 + Math.floor(z / 2.6);
  for (const t of trees) taken.add(key(t.x, t.z));
  const light = (i) => { // direction toward the path, for what stands beside it
    const gx = rt[(i - 2) * 6 + 4] - rt[(i + 2) * 6 + 4], gz = rt[(i - 2 * W) * 6 + 4] - rt[(i + 2 * W) * 6 + 4], l = Math.hypot(gx, gz);
    return l < 1 ? [0, 0] : [gx / l, gz / l];
  };
  for (let gz = 620; gz < 1696; gz += 4.4) for (let gx = 168; gx < 1508; gx += 4.4) {
    const x = gx + r2(-1.9, 1.9), z = gz + r2(-1.9, 1.9), i = at(x, z), c = cover[i] / 255, a = R(), b = R();
    if (c < 0.35 || a > c * 0.82) continue;
    const S = side(i), t = bank(i);
    if (S < 0.95 || t < 5.5 || taken.has(key(x, z)) || blocked(x, z, 1)) continue;
    const edge = S < 6, [lx, lz] = edge ? light(i) : [0, 0], w = r2(0, 6.28), big = b < (edge ? 0.62 : 0.4) && S > 1.3;
    if (big) {
      const k = edge ? r2(0.02, 0.34) : 0, q = r2(0.02, 0.2);
      T.add(pick(["elm", "elm", "elm", "pecan", "redoak", "redoak"]), x, ground(x, z) - 0.3, z, r2(9.5, 16), r2(0, 6.28), lx * k + Math.cos(w) * q, lz * k + Math.sin(w) * q);
    } else if (b > 0.965) { // pale with lichen, half fallen
      const k = r2(0.55, 0.95); if (S > 2.2) T.add("lichen", x, ground(x, z) - 0.15, z, r2(4.5, 7), r2(0, 6.28), (edge ? lx : Math.cos(w)) * k, (edge ? lz : Math.sin(w)) * k);
    } else {
      const q = r2(0.03, 0.28);
      T.add(pick(["sapling", "sapling", "clump", "elm", "dogwood"]), x, ground(x, z) - 0.15, z, r2(3.6, 8.5), r2(0, 6.28), Math.cos(w) * q + lx * 0.1, Math.sin(w) * q + lz * 0.1);
    }
  }
  // the lichen trees that reach right across the path, well over head height
  for (const k of [176, 237, 402, 452, 573, 620, 812, 893, 948]) {
    const [x0, z0] = trail[k], [x1, z1] = trail[k + 2], l = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / l, nz = (x1 - x0) / l;
    const s = bank(at(x0 + nx * 5, z0 + nz * 5)) >= bank(at(x0 - nx * 5, z0 - nz * 5)) ? 1 : -1, x = x0 + nx * s * 2.9, z = z0 + nz * s * 2.9;
    if (!blocked(x, z, 0.5)) T.add("lichen", x, ground(x, z) - 0.12, z, r2(5.6, 7), r2(0, 6.28), -nx * s * 0.84, -nz * s * 0.84);
  }
  // Brush, low shrubs and fallen branches, worked out chunk by chunk around the walker
  return function sow(x0, z0, size, put) {
    const Q = rng(Math.imul(x0 | 0, 7919) ^ Math.imul(z0 | 0, 104729)), q2 = (a, b) => a + (b - a) * Q();
    for (let gz = 0; gz < size; gz += 1.85) for (let gx = 0; gx < size; gx += 1.85) {
      const x = x0 + gx + q2(0, 2.1), z = z0 + gz + q2(0, 2.1), i = at(x, z), c = cover[i] / 255, a = Q(), h = 1.3 + 3 * Q() ** 1.6, w = q2(0, 6.28), u = Q(), yaw = q2(0, 6.28);
      if (c < 0.2) continue;
      const S = side(i), t = bank(i), m = ss(0.28, 0.62, noise(x / 7.3, z / 7.3));
      if (S < 1.25 || t < 5.6 || a > c * (0.3 + 0.62 * m) * (t < 9 ? 0.5 : 1) || blocked(x, z, 1.2)) continue;
      put(u < 0.55 ? "bramble" : "greenbrier", x, ground(x, z) - 0.06, z, Math.min(h * (t < 9 ? 0.6 : 1), 0.95 + S * 0.62), yaw, Math.cos(w) * 0.15, Math.sin(w) * 0.15);
    }
    for (let gz = 0; gz < size; gz += 1.15) for (let gx = 0; gx < size; gx += 1.15) {
      const x = x0 + gx + q2(0, 1.1), z = z0 + gz + q2(0, 1.1), i = at(x, z), c = cover[i] / 255, a = Q(), h = q2(0.55, 1.15), u = Q(), yaw = q2(0, 6.28);
      if (c < 0.2) continue;
      const S = side(i), m = ss(0.34, 0.6, noise(x / 4.1 + 90, z / 4.1));
      if (S < 0.3 || bank(i) < 5 || a > c * (S < 4.5 ? 0.5 + 0.5 * m : 0.12 + 0.5 * m) || blocked(x, z, 0.3)) continue;
      put("coralberry", x, ground(x, z) - 0.03, z, h * (0.55 + 0.45 * ss(0.3, 1.8, S)), yaw, 0, 0);
    }
    for (let gz = 0; gz < size; gz += 3.3) for (let gx = 0; gx < size; gx += 3.3) {
      const x = x0 + gx + q2(0, 3.2), z = z0 + gz + q2(0, 3.2), i = at(x, z), a = Q(), h = q2(0.75, 1.5), yaw = q2(0, 6.28), S = side(i);
      if (cover[i] < 90 || S < -0.95 || bank(i) < 5 || a > (S < 0.5 ? 0.4 : S < 5 ? 0.5 : 0.22) || blocked(x, z, 0.8)) continue;
      put("deadfall", x, ground(x, z), z, h * (S < 0.5 ? 0.34 : S < 5 ? 0.66 : 0.5), yaw, 0, 0); // on the path itself only thin sticks
    }
  };
}
