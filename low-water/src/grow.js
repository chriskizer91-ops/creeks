// Winter tree growth: species habits -> branch skeletons -> light meshes.
// A skeleton is a list of shoots { P: [x,y,z...], R: [radius...], n, lvl }. Levels: 0 trunk, 1 limb, 2 branch, 3 branchlet, 4 twig.
// Thick wood becomes tubes; thin wood becomes ribbons that the vertex shader turns to the camera and keeps about a pixel wide.
export const rng = (s) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const { PI, sin, cos, sqrt, min, max, abs, pow, hypot, floor, round, exp } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const mix = (a, b, t) => a + (b - a) * t;

// seg: segment length, w: wander, up: turn toward the sky per metre (negative droops), d: children per metre,
// a: child angle range, k: child length relative to the parent, t0: first child, flat: 1 = sprays in a plane
const L2 = (o) => ({ seg: 0.3, w: 0.15, up: 0.05, d: 3.1, a: [0.65, 1.15], k: 0.44, min: 0.45, t0: 0.1, flat: 0.45, ...o });
const L3 = (o) => ({ seg: 0.19, w: 0.16, up: 0.06, d: 6.6, a: [0.6, 1.1], k: 0.42, min: 0.13, t0: 0.08, flat: 0.6, ...o });
const L4 = (o) => ({ seg: 0.11, w: 0.14, up: 0.1, d: 0, ...o });
export const SPECIES = {
  pecan: {
    H: 17, r: 0.29, trunk: 0.38, taper: 0.76, fork: 4, forkA: [0.25, 0.7], limb: 0.56, low: 6, lowA: [0.75, 1.15], lowT: 0.58, lowL: 0.36, sides: 12,
    1: { seg: 0.5, w: 0.11, up: 0.045, d: 1.5, a: [0.65, 1.1], k: 0.5, min: 1, t0: 0.12, flat: 0.2 }, 2: L2({ up: 0.03 }), 3: L3({ up: 0.09 }), 4: L4({ up: 0.25 }),
  },
  elm: {
    H: 15, r: 0.25, trunk: 0.27, taper: 0.84, fork: 6, forkA: [0.15, 0.62], limb: 0.72, arch: 0.045, low: 3, lowA: [0.7, 1.1], lowT: 0.66, lowL: 0.36, sides: 12,
    1: { seg: 0.48, w: 0.11, up: 0.02, d: 1.6, a: [0.5, 1.05], k: 0.43, min: 0.9, t0: 0.16, flat: 0.25 }, 2: L2({ up: -0.06, d: 3.4, flat: 0.7 }), 3: L3({ up: -0.07, d: 7.5, flat: 0.8 }), 4: L4({ up: -0.1 }),
  },
  hackberry: {
    H: 13, r: 0.22, trunk: 0.34, taper: 0.82, fork: 5, forkA: [0.3, 0.95], limb: 0.55, low: 5, lowA: [0.9, 1.35], lowT: 0.55, lowL: 0.4, sides: 12,
    1: { seg: 0.4, w: 0.2, up: 0.06, d: 1.75, a: [0.65, 1.25], k: 0.45, min: 0.8, t0: 0.12, flat: 0.25 }, 2: L2({ w: 0.22, up: -0.03, d: 3.4 }), 3: L3({ w: 0.22, d: 7.5, up: -0.02 }), 4: L4({ w: 0.2 }),
  },
  oak: {
    H: 15, r: 0.31, trunk: 0.28, taper: 0.84, fork: 5, forkA: [0.35, 1.1], limb: 0.58, low: 5, lowA: [1.05, 1.45], lowT: 0.5, lowL: 0.48, sides: 14,
    1: { seg: 0.4, w: 0.27, up: 0.11, d: 1.55, a: [0.7, 1.3], k: 0.44, min: 0.9, t0: 0.14, flat: 0.12 }, 2: L2({ w: 0.28, up: 0.08 }), 3: L3({ w: 0.27, up: 0.12 }), 4: L4({ w: 0.2, up: 0.2 }),
  },
  sycamore: {
    H: 19, r: 0.26, trunk: 0.94, taper: 0.1, fork: 0, low: 19, lowA: [0.75, 1.2], lowT: 0.25, lowL: 0.34, sides: 12, syc: 1,
    1: { seg: 0.48, w: 0.15, up: 0.07, d: 1.5, a: [0.65, 1.15], k: 0.48, min: 0.9, t0: 0.12, flat: 0.3 }, 2: L2({ w: 0.19, up: 0.05, d: 2.7 }), 3: L3({ w: 0.22, d: 5.8 }), 4: L4({}),
  },
  willow: {
    H: 12, r: 0.17, trunk: 0.36, taper: 0.84, lean: 0.3, fork: 5, forkA: [0.2, 0.75], limb: 0.62, low: 4, lowA: [0.6, 1.1], lowT: 0.42, lowL: 0.42, sides: 10,
    1: { seg: 0.4, w: 0.16, up: 0.09, d: 1.8, a: [0.45, 0.95], k: 0.44, min: 0.8, t0: 0.12, flat: 0.15 }, 2: L2({ d: 3.5, a: [0.4, 0.9], up: 0.03, k: 0.46 }), 3: L3({ d: 6.5, a: [0.4, 0.85], up: -0.05, k: 0.44 }), 4: L4({ up: -0.15 }),
  },
  clump: { // many leaning stems from one root, like the willow on the lake shore
    H: 10.5, r: 0.11, trunk: 0.52, taper: 0.62, stems: 5, splay: 0.3, fork: 3, forkA: [0.15, 0.5], limb: 0.5, low: 4, lowA: [0.5, 1], lowT: 0.4, lowL: 0.3, sides: 8,
    1: { seg: 0.4, w: 0.13, up: 0.09, d: 1.6, a: [0.45, 0.95], k: 0.43, min: 0.7, t0: 0.12, flat: 0.2 }, 2: L2({ d: 2.9, a: [0.45, 0.95], up: 0.05 }), 3: L3({ d: 5.5, a: [0.45, 0.95] }), 4: L4({}),
  },
  sapling: {
    H: 5, r: 0.034, trunk: 0.95, taper: 0.1, fork: 0, low: 22, lowA: [0.65, 1.15], lowT: 0.14, lowL: 0.32, sides: 6,
    1: { seg: 0.2, w: 0.16, up: 0.12, d: 5, a: [0.5, 1.05], k: 0.42, min: 0.22, t0: 0.12, flat: 0.4 }, 2: L2({ seg: 0.15, d: 8, k: 0.42, min: 0.1 }), 3: L3({ d: 0 }), 4: L4({}),
  },
  dogwood: { // roughleaf dogwood / possumhaw thicket
    H: 4, r: 0.022, trunk: 0.72, taper: 0.45, stems: 9, splay: 0.45, fork: 3, forkA: [0.15, 0.7], limb: 0.42, low: 6, lowA: [0.55, 1.1], lowT: 0.22, lowL: 0.34, sides: 5,
    1: { seg: 0.18, w: 0.18, up: 0.1, d: 5.4, a: [0.5, 1.1], k: 0.44, min: 0.18, t0: 0.12, flat: 0.3 }, 2: L2({ seg: 0.13, d: 8, k: 0.42, min: 0.08 }), 3: L3({ d: 0 }), 4: L4({}),
  },
  brush: { // knee to chest high tangle on the forest floor
    H: 1.7, r: 0.007, trunk: 0.8, taper: 0.5, stems: 15, splay: 0.8, fork: 2, forkA: [0.2, 0.8], limb: 0.4, low: 6, lowA: [0.5, 1.2], lowT: 0.2, lowL: 0.38, sides: 4, spread: 0.55,
    1: { seg: 0.12, w: 0.24, up: 0.05, d: 9, a: [0.5, 1.2], k: 0.45, min: 0.08, t0: 0.12, flat: 0.15 }, 2: L2({ d: 0, seg: 0.1 }), 3: L3({ d: 0 }), 4: L4({}),
  },
  // head-high tangle: thin whips, canes arching back to the ground, vines hanging in loops
  bramble: { H: 3.5, whips: 24, canes: 11, vines: 8, wide: 1.35, dark: 1,
    1: { seg: 0.16, w: 0.24, up: 0.06, d: 6, a: [0.5, 1.25], k: 0.3, min: 0.16, t0: 0.12, flat: 0.15 }, 2: L2({ seg: 0.12, d: 7, k: 0.4, min: 0.07, w: 0.24 }), 3: L3({ d: 0 }), 4: L4({ w: 0.22 }) },
  greenbrier: { H: 3.3, whips: 14, canes: 19, vines: 13, wide: 1.4, dark: 1,
    1: { seg: 0.16, w: 0.24, up: 0.04, d: 3.6, a: [0.5, 1.25], k: 0.26, min: 0.14, t0: 0.12, flat: 0.15 }, 2: L2({ seg: 0.12, d: 6, k: 0.4, min: 0.07, w: 0.24 }), 3: L3({ d: 0 }), 4: L4({ w: 0.22 }) },
  coralberry: { // knee high, wiry, small leaves hanging on into winter
    H: 0.95, r: 0.0034, trunk: 0.72, taper: 0.5, stems: 17, splay: 0.75, spread: 0.3, fork: 2, forkA: [0.2, 0.7], limb: 0.42, low: 5, lowA: [0.5, 1.1], lowT: 0.25, lowL: 0.34, sides: 4, dark: 1,
    1: { seg: 0.09, w: 0.24, up: 0.02, d: 9, a: [0.5, 1.2], k: 0.42, min: 0.05, t0: 0.12, flat: 0.15 }, 2: L2({ d: 0, seg: 0.07 }), 3: L3({ d: 0 }), 4: L4({ seg: 0.06 }),
  },
  deadfall: { H: 0.5, pile: 13, 1: { seg: 0.2, w: 0.3, up: 0, d: 2.4, a: [0.5, 1.1], k: 0.36, min: 0.25, t0: 0.25, flat: 0.8 }, 2: L2({ d: 3, up: 0, min: 0.12 }), 3: L3({ d: 0 }), 4: L4({ up: 0 }), sides: 6 },
  lichen: { // small understory tree, grey with lichen
    H: 7, r: 0.085, trunk: 0.72, taper: 0.4, fork: 3, forkA: [0.2, 0.7], limb: 0.5, low: 7, lowA: [0.7, 1.25], lowT: 0.3, lowL: 0.36, sides: 9,
    1: { seg: 0.25, w: 0.2, up: 0.06, d: 3, a: [0.5, 1.1], k: 0.42, min: 0.4, t0: 0.12, flat: 0.35 }, 2: L2({ seg: 0.18, d: 5, k: 0.42, min: 0.14, w: 0.2 }), 3: L3({ d: 0 }), 4: L4({ w: 0.2 }),
  },
  cedar: {
    H: 7, r: 0.1, trunk: 0.97, taper: 0.06, fork: 0, low: 96, lowA: [0.75, 1.15], lowT: 0.02, lowL: 0.27, sides: 9, conifer: 1,
    1: { seg: 0.22, w: 0.14, up: 0.22, d: 3.6, a: [0.5, 0.95], k: 0.45, min: 0.25, t0: 0.15, flat: 0.3 }, 2: L2({ seg: 0.2, d: 0, up: 0.14 }), 3: L3({ d: 0 }), 4: L4({}),
  },
};
const thick = (L, lvl) => max(lvl > 3 ? 0.0026 : 0.003, 0.0054 * pow(L, 1.45)); // radius of a shoot of length L at its base

export function grow(S, seed) {
  const R = rng(seed), out = [], r2 = (a, b) => a + (b - a) * R();
  let spin = R() * 6.28, parentR = 1; // radius of the wood the next shoot grows out of
  function shoot(x, y, z, dx, dy, dz, L, lvl, r0, rEnd, px, py, pz, arch = 0) {
    const q = lvl ? S[lvl] : { seg: S.H < 6 ? 0.3 : 0.45, w: S.H < 6 ? 0.06 : 0.055, up: 0.06 };
    const n = max(3, min(26, round(L / q.seg) + 1)), st = L / (n - 1);
    const P = new Float32Array(n * 3), Q = new Float32Array(n), D = new Float32Array(n * 3);
    // leave along the parent's grain, then turn outward: no stuck-on branches
    const turn = lvl && lvl < 4 ? 0.45 : 0;
    let ax = mix(dx, px, turn), ay = mix(dy, py, turn), az = mix(dz, pz, turn), wx = 0, wz = 0, wy = 0;
    const out0 = hypot(dx, dz) + 1e-6, w = q.w * sqrt(st / 0.3), zig = lvl === 4 ? 0.16 : 0;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z;
      D[i * 3] = ax; D[i * 3 + 1] = ay; D[i * 3 + 2] = az;
      Q[i] = mix(r0, rEnd, lvl ? pow(t, 0.8) : t);
      if (i === 0) { ax = mix(ax, dx, 0.55); ay = mix(ay, dy, 0.55); az = mix(az, dz, 0.55); }
      else if (i === 1) { ax = mix(ax, dx, 0.6); ay = mix(ay, dy, 0.6); az = mix(az, dz, 0.6); }
      wx = wx * 0.6 + (R() - 0.5) * 2 * w; wy = wy * 0.6 + (R() - 0.5) * 1.5 * w; wz = wz * 0.6 + (R() - 0.5) * 2 * w;
      const s = zig * (i & 1 ? 1 : -1);
      ax += wx + (dx / out0) * arch * st * t * 2 - dz * s; ay += wy + q.up * st - arch * st * t; az += wz + (dz / out0) * arch * st * t * 2 + dx * s;
      const back = lvl ? 0.05 : 0.22;
      ax += (dx - ax) * back; ay += (dy - ay) * back; az += (dz - az) * back;
      const l = 1 / hypot(ax, ay, az);
      ax *= l; ay *= l; az *= l;
      x += ax * st; y += ay * st; z += az * st;
      if (lvl > 0 && y < 0.12) { y = 0.12; ay = abs(ay); }
    }
    const s = { P, R: Q, D, n, lvl, L, r0, rp: parentR };
    out.push(s);
    return s;
  }
  // child direction: angle a away from the parent, turned by phi round it
  const V = [0, 0, 0];
  function aim(ax, ay, az, a, phi) {
    let ux = -az, uz = ax, l = hypot(ux, uz);
    if (l < 0.05) { ux = 1; uz = 0; l = 1; }
    ux /= l; uz /= l;
    const vx = ay * uz, vy = az * ux - ax * uz, vz = -ay * ux, c = cos(a), s = sin(a), p = cos(phi) * s, q = sin(phi) * s;
    V[0] = ax * c + ux * p + vx * q; V[1] = ay * c + vy * q; V[2] = az * c + uz * p + vz * q;
    return V;
  }
  function kids(s, lvl) {
    const q = S[lvl];
    if (!q.d || lvl > 3) return;
    const count = q.d * s.L * (1 - q.t0), off = R();
    let side = R() < 0.5 ? 0 : 1;
    for (let i = 0; i < count; i++) {
      const t = q.t0 + (1 - q.t0) * ((i + 0.3 + 0.5 * R()) / count) * 0.99, f = t * (s.n - 1), k = min(s.n - 2, floor(f)), u = f - k, j = k * 3;
      const prof = lvl === 1 ? (1.1 - 0.72 * t) * (t < 0.3 ? 0.75 + t : 1) : 1.1 - 0.7 * t;
      const L = max(q.min * (0.7 + 0.6 * R()), s.L * q.k * prof * r2(0.45, 1.35));
      side ^= 1; spin += 2.399963;
      const phi = R() < q.flat ? side * PI + (R() - 0.5) * 0.9 : spin + (R() - 0.5);
      const ax = mix(s.D[j], s.D[j + 3], u), ay = mix(s.D[j + 1], s.D[j + 4], u), az = mix(s.D[j + 2], s.D[j + 5], u);
      aim(ax, ay, az, r2(q.a[0], q.a[1]) * (1 - 0.25 * t), phi);
      if (lvl === 1 && V[1] < -0.25) V[1] *= 0.35;
      const next = L < 0.34 && lvl < 3 ? 4 : lvl + 1;
      const r = min(thick(L, next), mix(s.R[k], s.R[k + 1], u) * 0.72), e = next > 3 ? 0.0014 : 0.0019;
      parentR = mix(s.R[k], s.R[k + 1], u);
      const c = shoot(mix(s.P[j], s.P[j + 3], u), mix(s.P[j + 1], s.P[j + 4], u), mix(s.P[j + 2], s.P[j + 5], u), V[0], V[1], V[2], L, next, r, min(e, r), ax, ay, az);
      if (next < 4) kids(c, next);
    }
  }
  const limb = (s, t, a, phi, L, fork) => {
    const f = t * (s.n - 1), k = min(s.n - 2, floor(f)), u = f - k, j = k * 3;
    const ax = mix(s.D[j], s.D[j + 3], u), ay = mix(s.D[j + 1], s.D[j + 4], u), az = mix(s.D[j + 2], s.D[j + 5], u);
    // limbs are spread by compass direction, whatever the trunk does
    V[0] = sin(a) * cos(phi) + ax * 0.5; V[1] = cos(a) + (ay - 1) * 0.5; V[2] = sin(a) * sin(phi) + az * 0.5;
    const vl = 1 / hypot(V[0], V[1], V[2]);
    V[0] *= vl; V[1] *= vl; V[2] *= vl;
    const here = mix(s.R[k], s.R[k + 1], u), r = fork ? min(here * 0.9, max(here * (t > 0.999 ? 0.78 : 0.6), thick(L, 1))) : min(here * 0.66, thick(L, 1) * (S.conifer ? 0.6 : 1));
    parentR = here;
    const c = shoot(mix(s.P[j], s.P[j + 3], u), mix(s.P[j + 1], s.P[j + 4], u), mix(s.P[j + 2], s.P[j + 5], u), V[0], V[1], V[2], L, 1, r, 0.0024, ax, ay, az, fork ? S.arch || 0 : 0);
    c.seedT = t;
    kids(c, 1);
  };
  // a shoot laid through given points
  const through = (pts, r0, r1, lvl) => {
    const n = pts.length, P = new Float32Array(n * 3), D = new Float32Array(n * 3), Q = new Float32Array(n);
    let L = 0;
    pts.forEach((p, i) => {
      const a = pts[max(0, i - 1)], b = pts[min(n - 1, i + 1)], l = 1 / (hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1);
      P.set(p, i * 3); D.set([(b[0] - a[0]) * l, (b[1] - a[1]) * l, (b[2] - a[2]) * l], i * 3); Q[i] = mix(r0, r1, i / (n - 1));
      if (i) L += hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]);
    });
    const s = { P, R: Q, D, n, lvl, L, r0, rp: r0 };
    out.push(s);
    return s;
  };
  for (let i = 0; i < (S.whips || 0); i++) {
    const a = R() * 6.28, q = sqrt(R()) * S.wide, h = S.H * r2(0.4, 1), n = 11, pts = [];
    let x = cos(a) * q, z = sin(a) * q, vx = cos(a) * r2(-0.1, 0.35), vz = sin(a) * r2(-0.1, 0.35);
    for (let k = 0; k < n; k++) { pts.push([x, (h * k) / (n - 1) - 0.03, z]); vx += (R() - 0.5) * 0.28; vz += (R() - 0.5) * 0.28; x += (vx * h) / n; z += (vz * h) / n; }
    kids(through(pts, 0.0032 + 0.0026 * h * r2(0.5, 1.2), 0.0016, 1), 1);
  }
  for (let i = 0; i < (S.canes || 0); i++) {
    const a = R() * 6.28, b = R() * 6.28, q = sqrt(R()) * S.wide, h = S.H * r2(0.25, 0.8), span = r2(0.9, 2.3), n = 15, pts = [], e = r2(0.75, 1);
    let wx = 0, wz = 0;
    for (let k = 0; k < n; k++) { const t = k / (n - 1); wx += (R() - 0.5) * 0.13; wz += (R() - 0.5) * 0.13; pts.push([cos(a) * q + cos(b) * span * t * t + wx, h * sin(PI * e * pow(t, 0.7)) + 0.02, sin(a) * q + sin(b) * span * t * t + wz]); }
    const s = through(pts, r2(0.0026, 0.0048), 0.0014, 1);
    s.cane = 1; if (i % 2) kids(s, 1);
  }
  for (let i = 0; i < (S.vines || 0); i++) { // down from the crowns, looping
    const a = R() * 6.28, b = R() * 6.28, q = R() * S.wide, n = 17, pts = [], y1 = S.H * r2(0.85, 1.12), lo = r2(0.4, 1.4);
    let wx = 0, wz = 0;
    for (let k = 0; k < n; k++) { const t = k / (n - 1); wx += (R() - 0.5) * 0.3; wz += (R() - 0.5) * 0.3; pts.push([cos(a) * q + cos(b) * lo * sin(t * PI) + wx, mix(y1, 0, t) - 0.35 * lo * sin(t * PI * 2), sin(a) * q + sin(b) * lo * sin(t * PI) + wz]); }
    through(pts, r2(0.003, 0.0085), 0.0026, 1).cane = 1;
  }
  for (let i = 0; i < (S.pile || 0); i++) { // fallen branches across each other
    const a = R() * PI + 0.4 * i, c = r2(-0.45, 0.45), L = i < 4 ? r2(1.6, 2.8) : r2(0.6, 1.5), r = i < 4 ? r2(0.013, 0.026) : r2(0.005, 0.012), n = 10, pts = [], y = r * 0.6 + R() * 0.11, tip = R() * 0.14;
    let w = a, x = -cos(a) * L * 0.5 - sin(a) * c * 1.6, z = -sin(a) * L * 0.5 + cos(a) * c * 1.6;
    for (let k = 0; k < n; k++) { const t = k / (n - 1); pts.push([x, y + tip * t * t + 0.03 * sin(t * 7 + i), z]); w += (R() - 0.5) * 0.34; x += (cos(w) * L) / (n - 1); z += (sin(w) * L) / (n - 1); }
    kids(through(pts, r, r * 0.35, 1), 1);
  }
  if (S.pile) for (const s of out) for (let k = 1; k < s.P.length; k += 3) s.P[k] = clamp(s.P[k], 0.008, 0.34);
  const stems = S.whips || S.pile ? 0 : S.stems || 1;
  for (let m = 0; m < stems; m++) {
    const a = spin + (m * 2 * PI) / stems + R() * 0.5, sp = stems > 1 ? S.splay * r2(0.45, 1.15) : (S.lean || 0.05) * r2(0.6, 1.2);
    const H = S.H * (stems > 1 ? r2(0.74, 1.02) : 1), L = H * S.trunk, r = S.r * (stems > 1 ? r2(0.6, 1.1) : 1), b = stems > 1 ? (S.spread || S.r * 1.5) * r2(0.5, 1.2) : 0;
    const s = shoot(cos(a) * b, -0.25, sin(a) * b, sin(sp) * cos(a), cos(sp), sin(sp) * sin(a), L + 0.25, 0, r, max(0.002, r * S.taper), 0, 1, 0);
    s.trunk = 1;
    const low = S.low;
    for (let i = 0; i < low; i++) {
      const u = (i + 0.5 * R() + 0.2) / low, t = mix(S.lowT, 0.98, u);
      spin += 2.399963;
      // excurrent trees taper to a point, others carry a few short lower limbs
      const prof = S.conifer ? (1 - t) * 1.05 + 0.07 : S.fork ? 1 : sin(PI * min(1, 0.22 + 0.82 * t)) * 1.1 + 0.12;
      limb(s, t, r2(S.lowA[0], S.lowA[1]) * (S.fork || S.conifer ? 1 : 1.1 - 0.45 * t), spin + (R() - 0.5) * 0.7, H * S.lowL * prof * r2(0.75, 1.2), 0);
    }
    for (let i = 0; i < S.fork; i++) {
      const lead = i === 0;
      spin += (2 * PI) / S.fork + (R() - 0.5) * 0.8;
      limb(s, 1 - (lead ? 0 : 0.14 * R()), lead ? S.forkA[0] * 0.5 : r2(S.forkA[0], S.forkA[1]), spin, (H - L) * (S.limb / (1 - S.trunk)) * (lead ? 1.05 : r2(0.8, 1.05)), 1);
    }
  }
  return out;
}

// ---- meshes ----
class Buf {
  constructor(T, n) { this.a = new T(n); this.n = 0; }
  need(k) { if (this.n + k > this.a.length) { const b = new this.a.constructor(max(this.a.length * 2, this.n + k)); b.set(this.a); this.a = b; } }
  push3(a, b, c) { this.need(3); const v = this.a; v[this.n++] = a; v[this.n++] = b; v[this.n++] = c; }
  push4(a, b, c, d) { this.need(4); const v = this.a; v[this.n++] = a; v[this.n++] = b; v[this.n++] = c; v[this.n++] = d; }
  done() { return this.a.slice(0, this.n); }
}
const i8 = (x) => round(clamp(x, -1, 1) * 127), u8 = (x) => round(clamp(x) * 255);

// centre-line strips: axis = tangent + side, prop = sqrt radius, hue, sway, openness
export class Ribbons {
  constructor() { this.P = new Buf(Float32Array, 3e4); this.A = new Buf(Int8Array, 4e4); this.B = new Buf(Uint8Array, 4e4); this.I = new Buf(Uint32Array, 6e4); this.v = 0; }
  // idx: indices of the points used; wide: radius factor; point: end in a single vertex
  add(s, i0, i1, step, hue, sway0, sway1, ao, wide = 1, point = true) {
    const P = s.P, D = s.D, last = s.n - 1;
    let prev = -1;
    for (let i = i0; ; i = min(i1, i + step)) {
      const j = i * 3, end = i >= i1, tip = end && point, x = P[j], y = P[j + 1], z = P[j + 2], r = Math.sqrt((s.R[i] * wide) / 0.06), t = last ? i / last : 0;
      const o = ao(x, y, z), sw = mix(sway0, sway1, t);
      for (let k = tip ? 0 : -1; k <= 1; k += tip ? 2 : 2) {
        const side = tip ? 0 : k;
        this.P.push3(x, y, z); this.A.push4(i8(D[j]), i8(D[j + 1]), i8(D[j + 2]), side * 127); this.B.push4(u8(r), u8(hue), u8(sw), u8(o));
        if (tip) break;
      }
      const v = this.v;
      if (prev >= 0) { if (tip) this.I.push3(prev, prev + 1, v); else { this.I.push3(prev, prev + 1, v); this.I.push3(v, prev + 1, v + 1); } }
      prev = v; this.v += tip ? 1 : 2;
      if (end) break;
    }
  }
}
// tubes: uv in metres (mirrored round the stem, so there is no seam), info = openness, thickness, height, hue
export class Tubes {
  constructor() { this.P = new Buf(Float32Array, 2e4); this.N = new Buf(Int8Array, 3e4); this.U = new Buf(Float32Array, 2e4); this.B = new Buf(Uint8Array, 3e4); this.I = new Buf(Uint32Array, 6e4); this.v = 0; }
  add(s, i0, i1, step, sides, hue, sway0, sway1, ao, flare, rnd) {
    const P = s.P, D = s.D, n = s.n, base = this.v, v0 = rnd() * 9, ph = rnd() * 6.28, lob = flare ? 3 + floor(rnd() * 3) : 0;
    let ux = 1, uy = 0, uz = 0, len = 0, rings = 0, px = 0, py = 0, pz = 0;
    if (abs(D[i0 * 3]) > 0.8) { ux = 0; uz = 1; }
    for (let i = i0; ; i = min(i1, i + step)) {
      const j = i * 3, tx = D[j], ty = D[j + 1], tz = D[j + 2], x = P[j], y = P[j + 1], z = P[j + 2];
      const d = ux * tx + uy * ty + uz * tz;
      ux -= d * tx; uy -= d * ty; uz -= d * tz;
      const l = 1 / (hypot(ux, uy, uz) || 1);
      ux *= l; uy *= l; uz *= l;
      const vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux;
      if (rings) len += hypot(x - px, y - py, z - pz);
      px = x; py = y; pz = z;
      const t = i / (n - 1), swell = s.lvl && s.lvl < 4 ? 1 + 0.55 * exp((-t * s.L) / (s.r0 * 2.2)) : 1, R = s.rp ? min(s.R[i], i ? 9 : s.rp * 0.9 / swell) : s.R[i], o = ao(x, y, z), sw = mix(sway0, sway1, t);
      const fl = flare ? exp(-max(0, y) / (R * 1.5)) : 0, gn = R > 0.03 ? 0.07 : 0.03;
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * 2 * PI, c = cos(a), q = sin(a);
        const lobes = flare ? pow(0.5 + 0.5 * cos(a * lob + ph), 1.6) : 0;
        const r = R * swell * (1 + fl * (0.35 + 1.15 * lobes) + gn * sin(a * 2 + len * 1.7 / max(0.2, R * 5) + ph) + gn * 0.7 * sin(a * 3 - len * 2.9 + ph * 2));
        const nx = ux * c + vx * q, ny = uy * c + vy * q, nz = uz * c + vz * q;
        this.P.push3(x + nx * r, y + ny * r, z + nz * r);
        this.N.push4(i8(nx), i8(ny + fl * 0.35), i8(nz), u8(sw) >> 1);
        this.U.need(2); this.U.a[this.U.n++] = abs(a - PI) * R * (1 + fl * 0.6) + ph; this.U.a[this.U.n++] = len + v0;
        this.B.push4(u8(o * (1 - 0.35 * fl * (1 - lobes)) * (s.lvl && t * s.L < s.r0 * 2 ? 0.8 : 1)), u8(R / 0.12), u8(y / 4), u8(hue));
      }
      if (rings) for (let k = 0; k < sides; k++) {
        const a = this.v - sides + k, b = this.v - sides + ((k + 1) % sides), c = this.v + k, e = this.v + ((k + 1) % sides);
        this.I.push3(a, b, c); this.I.push3(c, b, e);
      }
      this.v += sides; rings++;
      if (i >= i1) {
        if (s.trunk && R > 0.03) { // round off a forked trunk
          this.P.push3(x + tx * R * 0.8, y + ty * R * 0.8, z + tz * R * 0.8); this.N.push4(i8(tx), i8(ty), i8(tz), 0);
          this.U.need(2); this.U.a[this.U.n++] = ph; this.U.a[this.U.n++] = len + v0 + R; this.B.push4(u8(o * 0.7), u8(R / 0.12), u8(y / 4), u8(hue));
          for (let k = 0; k < sides; k++) this.I.push3(this.v - sides + k, this.v - sides + ((k + 1) % sides), this.v);
          this.v++;
        }
        break;
      }
    }
    return base;
  }
}
// flat cards: uv into the spray sheet, normal is the crown's outward direction
export class Cards {
  constructor() { this.P = new Buf(Float32Array, 2e4); this.N = new Buf(Int8Array, 3e4); this.U = new Buf(Float32Array, 2e4); this.B = new Buf(Uint8Array, 3e4); this.I = new Buf(Uint32Array, 3e4); this.v = 0; }
  // corner + two edge vectors
  add(x, y, z, ax, ay, az, bx, by, bz, nx, ny, nz, uv, hue, sway, ao) {
    const l = 1 / (hypot(nx, ny, nz) || 1);
    nx *= l; ny *= l; nz *= l;
    for (let k = 0; k < 4; k++) {
      const s = (k & 1) - 0.5, t = k >> 1;
      this.P.push3(x + bx * s + ax * t, y + by * s + ay * t, z + bz * s + az * t);
      this.N.push4(i8(nx), i8(ny), i8(nz), u8(sway * (0.5 + t * 0.5)) >> 1);
      this.U.need(2); this.U.a[this.U.n++] = uv[0] + uv[2] * (s + 0.5); this.U.a[this.U.n++] = uv[1] + uv[3] * t;
      this.B.push4(u8(ao), u8(hue), u8(t), 255);
    }
    const v = this.v;
    this.I.push3(v, v + 1, v + 2); this.I.push3(v + 2, v + 1, v + 3); this.v += 4;
  }
}

// Turns a skeleton into meshes for the three ranges and the shadow caster.
// opt: leaves (dead oak leaves), mistletoe, vines
export function meshes(S, sk, seed, opt = {}) {
  const R = rng(seed ^ 0x5bd1), H = S.H, lods = [0, 1, 2, 3].map(() => ({ rib: new Ribbons(), tube: new Tubes(), card: new Cards() }));
  let hw = 0.3, top = 1;
  for (const s of sk) { const j = (s.n - 1) * 3; hw = max(hw, hypot(s.P[j], s.P[j + 2])); top = max(top, s.P[j + 1]); }
  const cy = S.conifer ? top * 0.45 : top * 0.62, ao = (x, y, z) => {
    const e = hypot(x / hw, (y - cy) / (top - cy + 0.01) * (y > cy ? 1 : 0.55), z / hw);
    if (S.dark) return 0.22 + 0.78 * clamp(0.75 * (y / top) + 0.45 * (e - 0.25));
    return (S.conifer ? 0.22 : 0.5) + (S.conifer ? 0.78 : 0.5) * clamp((e - 0.1) / 0.8);
  };
  const big = H > 6, [m0, m1, m2, m3] = lods;
  // thresholds: radius above which wood is a tube
  const th = S.dark ? [0.02, 9, 9, 9] : big ? [0.011, 0.03, 0.055, 0.016] : [0.006, 0.014, 0.02, 0.008];
  let twig = 0, leaf = 0;
  const sides = [(r) => (r > 0.1 ? S.sides : r > 0.045 ? 8 : r > 0.02 ? 6 : 5), (r) => (r > 0.1 ? 9 : r > 0.05 ? 6 : 4), (r) => (r > 0.1 ? 6 : 4), (r) => (r > 0.08 ? 6 : 3)];
  const stride = [1, 2, 3, 2];
  for (const s of sk) {
    const hue = R(), y1 = s.P[(s.n - 1) * 3 + 1] / top, sb = s.lvl === 0 ? 0 : 0.35 * clamp(s.P[1] / top) * (s.lvl / 4 + 0.3), se = s.lvl === 0 ? 0.25 : clamp(0.25 + 0.2 * s.lvl) * (0.5 + 0.5 * clamp(y1));
    if (s.lvl === 4 || (s.lvl === 3 && s.L < 0.3)) {
      const e = s.n - 1;
      twig++;
      if (!S.conifer) {
        m0.rib.add(s, 0, e, s.n > 4 ? 2 : 1, hue, se * 0.8, se, ao, 1.25);
        if (twig % 3 < 2) m1.rib.add(s, 0, e, e, hue, se * 0.8, se, ao, 2.5);
        if (twig % 4 === 0) m2.rib.add(s, 0, e, e, hue, se * 0.8, se, ao, 5.5);
        if (twig % 7 === 0) m3.rib.add(s, 0, e, e, hue, 0, 0, ao, 5);
      }
    } else {
      for (let k = 0; k < 4; k++) {
        const m = lods[k], t = th[k];
        let c = 0;
        while (c < s.n && s.R[c] > t) c++;
        const st = s.lvl === 0 && k === 0 ? 1 : min(stride[k], max(1, s.n >> 1));
        if (c > 1) m.tube.add(s, 0, min(s.n - 1, c), st, sides[k](s.R[0]), hue, sb, mix(sb, se, c / s.n), ao, s.trunk && (big || !S.stems) ? 1 : 0, R);
        if (c < s.n - 1 && (k < 2 || s.lvl < 3 || (k === 2 ? twig % 2 : twig % 3 === 0))) {
          const a = c > 1 ? c : 0, left = s.n - 1 - a;
          m.rib.add(s, a, s.n - 1, k === 0 ? 1 : max(1, Math.ceil(left / (k === 1 ? (s.lvl < 3 ? 4 : 2) : s.lvl < 3 ? 2 : 1))), hue, mix(sb, se, a / s.n), se, ao, s.lvl > 2 ? [1.1, 1.3, 2, 1.5][k] : 1);
        }
      }
    }
  }
  // roots breaking the soil
  for (const s of sk) if (s.trunk && big && !S.stems) {
    const n = S.conifer ? 3 : 5, r = s.R[0];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.28 + R(), L = r * (3.5 + 4 * R()), k = 7, q = { P: new Float32Array(k * 3), D: new Float32Array(k * 3), R: new Float32Array(k), n: k, lvl: 5, L, r0: r * 0.4 };
      let w = a;
      for (let j = 0, x = s.P[0] + cos(a) * r * 0.5, z = s.P[2] + sin(a) * r * 0.5; j < k; j++) {
        const t = j / (k - 1);
        q.P.set([x, r * 0.95 * pow(1 - t, 2.2) - 0.03 - t * r * 0.75, z], j * 3);
        w += (R() - 0.5) * 0.5; x += (cos(w) * L) / (k - 1); z += (sin(w) * L) / (k - 1);
        q.R[j] = r * mix(0.46, 0.12, t);
      }
      for (let j = 0; j < k; j++) { const a = max(0, j - 1) * 3, b = min(k - 1, j + 1) * 3, x = q.P[b] - q.P[a], y = q.P[b + 1] - q.P[a + 1], z = q.P[b + 2] - q.P[a + 2], l = 1 / hypot(x, y, z); q.D.set([x * l, y * l, z * l], j * 3); }
      m0.tube.add(q, 0, k - 1, 1, 7, R(), 0, 0, () => 0.75, 0, R);
      m1.tube.add(q, 0, k - 1, 3, 5, R(), 0, 0, () => 0.75, 0, R);
    }
  }
  const curve = (pts, r0, r1, lvl = 5) => {
    const n = pts.length, q = { P: new Float32Array(n * 3), D: new Float32Array(n * 3), R: new Float32Array(n), n, lvl, L: 1, r0 };
    pts.forEach((p, i) => { q.P.set(p, i * 3); q.R[i] = mix(r0, r1, i / (n - 1)); });
    for (let j = 0; j < n; j++) { const a = pts[max(0, j - 1)], b = pts[min(n - 1, j + 1)], x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], l = 1 / (hypot(x, y, z) || 1); q.D.set([x * l, y * l, z * l], j * 3); }
    return q;
  };
  // grape and greenbrier vines: up from the ground, over a limb, hanging
  const limbs = sk.filter((s) => s.lvl === 1 && s.L > 2);
  for (let v = 0; v < (opt.vines || 0) && limbs.length; v++) {
    const l = limbs[floor(R() * limbs.length)], k = floor(l.n * (0.2 + 0.4 * R())) * 3, e = [l.P[k], l.P[k + 1], l.P[k + 2]], a = R() * 6.28, b = [e[0] * 0.22 + cos(a) * (0.25 + 0.5 * R()), -0.1, e[2] * 0.22 + sin(a) * (0.25 + 0.5 * R())], pts = [], n = 26, big = R() < 0.35, r = big ? 0.014 + 0.012 * R() : 0.004;
    let wx = 0, wz = 0;
    for (let i = 0; i < n; i++) { const t = i / (n - 1); wx += (R() - 0.5) * 0.2 + 0.05 * sin(i * 0.9 + a); wz += (R() - 0.5) * 0.2 + 0.05 * cos(i * 0.7 + a); const k = sin(t * PI); pts.push([mix(b[0], e[0], t * t) + wx * k, mix(b[1], e[1], t) + 0.1 * sin(i * 0.8) * k, mix(b[2], e[2], t * t) + wz * k]); }
    const q = curve(pts, r, r * 0.6);
    if (big) { m0.tube.add(q, 0, n - 1, 1, 5, 0.2, 0, 0.2, () => 0.7, 0, R); for (const m of [m1, m3]) m.rib.add(q, 0, n - 1, 3, 0.2, 0, 0.2, () => 0.7); }
    else for (const m of [m0, m1]) m.rib.add(q, 0, n - 1, m === m0 ? 1 : 3, 0.9, 0.1, 0.3, () => 0.7);
    for (let i = 0; i < (big ? 2 : 1); i++) { // side strands
      const p = pts[3 + floor(R() * (n - 5))], c = [], L = 0.4 + R() * 0.7, u = R() * 6.28;
      for (let j = 0; j < 13; j++) { const t = j / 12; c.push([p[0] + cos(u + t) * L * t, p[1] + 0.3 * L * sin(t * 2.4) - 0.7 * L * t * t, p[2] + sin(u + t) * L * t]); }
      const q = curve(c, 0.0028, 0.0015);
      m0.rib.add(q, 0, 12, 1, 0.95, 0.3, 0.6, () => 0.75); m1.rib.add(q, 0, 12, 4, 0.95, 0.3, 0.6, () => 0.75);
    }
  }
  // old grape vines, arm thick, hugging the trunk
  const bole = sk.find((s) => s.trunk);
  for (let v = 0; v < (opt.wraps || 0) && bole; v++) {
    const a0 = v ? R() * 1.6 : 2, turn = (R() < 0.5 ? -1 : 1) * (0.6 + 1.3 * R()), r = v === 0 ? 0.034 : 0.012 + 0.014 * R(), n = 26, pts = [], top1 = v === 0 ? 1 : 0.6 + 0.4 * R();
    for (let i = 0; i < n; i++) {
      const t = (i / (n - 1)) * top1, f = t * (bole.n - 1), k = min(bole.n - 2, floor(f)), u = f - k, j = k * 3, y = mix(bole.P[j + 1], bole.P[j + 4], u), b = mix(bole.R[k], bole.R[k + 1], u);
      const a = a0 + turn * t * 2.2 + 0.35 * sin(i * 0.8 + v) + 0.15 * (R() - 0.5), q = b * (1.02 + 0.75 * exp(-max(0, y) / (b * 1.3))) + r * (0.5 + 0.6 * R());
      pts.push([mix(bole.P[j], bole.P[j + 3], u) + cos(a) * q, y, mix(bole.P[j + 2], bole.P[j + 5], u) + sin(a) * q]);
    }
    const s = curve(pts, r, r * 0.75);
    m0.tube.add(s, 0, n - 1, 1, 6, 1, 0, 0.1, () => 0.7, 0, R); m1.tube.add(s, 0, n - 1, 2, 4, 1, 0, 0.1, () => 0.7, 0, R); m2.rib.add(s, 0, n - 1, 5, 0.9, 0, 0.1, () => 0.55, 1.1);
    for (let i = 0; i < 9; i++) { // shreds and side strands
      const k = 2 + floor(R() * (n - 4)), p = pts[k], c = [], L = 0.15 + R() * 0.5, e = R() * 6.28;
      for (let j = 0; j < 7; j++) { const t = j / 6; c.push([p[0] + cos(e + t) * L * t * 0.5, p[1] - L * 0.9 * t * t + 0.1 * t, p[2] + sin(e + t) * L * t * 0.5]); }
      const q = curve(c, 0.003, 0.0012); m0.rib.add(q, 0, 6, 1, 0.4, 0.05, 0.2, () => 0.7); m1.rib.add(q, 0, 6, 3, 0.4, 0.05, 0.2, () => 0.7, 1.5);
    }
  }
  // small live and dead leaves: pick(random) -> [cell, size], step = metres between them
  if (opt.sprigs) for (const s of sk) {
    const o = opt.sprigs; if (o.canes ? !s.cane : s.lvl === 0) continue;
    for (let d = R() * o.step * 2; d < s.L; d += o.step * (0.3 + 1.4 * R())) {
      const t = d / s.L, f = t * (s.n - 1), k = min(s.n - 2, floor(f)), u = f - k, j = k * 3, x = mix(s.P[j], s.P[j + 3], u), y = mix(s.P[j + 1], s.P[j + 4], u), z = mix(s.P[j + 2], s.P[j + 5], u);
      if (y < 0.05 || y > top * o.top) continue;
      const a = R() * 6.28, q = o.size * (0.65 + 0.7 * R()), c = o.cells[floor(R() * o.cells.length)], uv = [0.25 + (c & 1) * 0.125, 0.5 + (c >> 1) * 0.25, 0.125, 0.25], dy = o.canes ? -0.2 - 0.7 * R() : 0.5 - R(), h = sqrt(1 - dy * dy), b = R() * 3.14, e = ao(x, y, z), hu = R();
      const dx = cos(a) * h * q, dz = sin(a) * h * q, v = [-sin(a) * cos(b) * q, sin(b) * q * 0.8, cos(a) * cos(b) * q];
      leaf++;
      for (let m = 0; m < 3; m++) if (leaf % [1, 2, 6][m] === 0) { const g = [1, 1.35, 2.1][m]; lods[m].card.add(x, y, z, dx * g, dy * q * g, dz * g, v[0] * g, v[1] * g, v[2] * g, v[1] * dz - v[2] * dy * q, v[2] * dx - v[0] * dz, v[0] * dy * q - v[1] * dx, uv, hu, 0.8, e); }
    }
  }
  for (let v = 0; v < (opt.mistletoe || 0) && limbs.length; v++) {
    const l = limbs[floor(R() * limbs.length)], k = floor(l.n * (0.45 + 0.4 * R())) * 3, x = l.P[k], y = l.P[k + 1] + 0.1, z = l.P[k + 2], rad = 0.2 + 0.2 * R();
    for (let i = 0; i < 46; i++) {
      const u = R() * 2 - 1, a = R() * 6.28, s = sqrt(1 - u * u), nx = s * cos(a), ny = u, nz = s * sin(a), q = 0.16 + 0.1 * R();
      const bx = -sin(a) * q, bz = cos(a) * q;
      for (let m = 0; m < 4; m++) if (m === 0 || i % (m === 1 ? 2 : 4) === 0) { const g = m === 0 ? 1 : m === 1 ? 1.3 : 1.7; lods[m].card.add(x + nx * rad * 0.35, y + ny * rad * 0.35, z + nz * rad * 0.35, nx * rad * 0.8 * g, ny * rad * 0.8 * g, nz * rad * 0.8 * g, bx * g, 0, bz * g, nx, ny, nz, [0.5, 0.5, 0.25, 0.5], 0.6 + 0.4 * R(), 0.4, 0.55 + 0.45 * clamp(ny + 0.5)); }
    }
  }
  const spray = [0, 1, 2, 3].map((i) => [i * 0.25 + 0.003, 0.002, 0.244, 0.496]);
  if (S.conifer) for (const s of sk) if (s.lvl > 0) {
    // foliage sprays along the outer part of every branch
    const k0 = s.lvl === 1 ? 0.14 : 0.06, n = max(3, round(s.L * 24));
    for (let i = 0; i <= n; i++) {
      const t = min(0.999, k0 + (1 - k0) * ((i + R() * 0.5) / n)), f = t * (s.n - 1), k = min(s.n - 2, floor(f)), u = f - k, j = k * 3;
      const x = mix(s.P[j], s.P[j + 3], u), y = mix(s.P[j + 1], s.P[j + 4], u), z = mix(s.P[j + 2], s.P[j + 5], u);
      let dx = s.D[j] + (R() - 0.5) * 1.3, dy = s.D[j + 1] + (R() - 0.35) * 1, dz = s.D[j + 2] + (R() - 0.5) * 1.3, l = (0.15 + 0.14 * R()) * (1.1 - 0.25 * t) / hypot(dx, dy, dz);
      dx *= l; dy *= l; dz *= l;
      let bx = -dz + (R() - 0.5) * 0.12, by = (R() - 0.5) * 0.45, bz = dx + (R() - 0.5) * 0.12, g = hypot(dx, dy, dz) * 0.95, m = g / hypot(bx, by, bz);
      bx *= m; by *= m; bz *= m;
      const o = hypot(x, z) || 1, e = ao(x + dx, y + dy, z + dz), h = R(), uv = spray[floor(R() * 4)], no = [(x / o) * 0.9 + dx * 1.2, 0.45 + dy * 1.2, (z / o) * 0.9 + dz * 1.2];
      leaf++;
      m0.card.add(x, y, z, dx, dy, dz, bx, by, bz, no[0], no[1], no[2], uv, h, 0.35 + 0.4 * t, e);
      if (leaf % 2 === 0) m1.card.add(x, y, z, dx * 1.35, dy * 1.35, dz * 1.35, bx * 1.4, by * 1.4, bz * 1.4, no[0], no[1], no[2], uv, h, 0.35 + 0.4 * t, e);
      if (leaf % 7 === 0) { m2.card.add(x, y, z, dx * 2.1, dy * 2.1, dz * 2.1, bx * 2.3, by * 2.3, bz * 2.3, no[0], no[1], no[2], uv, h, 0.4, e); m3.card.add(x, y, z, dx * 2.3, dy * 2.3, dz * 2.3, bx * 2.4, by * 2.4, bz * 2.4, no[0], no[1], no[2], uv, h, 0, e); }
    }
  }
  if (opt.leaves) for (const s of sk) if (s.lvl === 4 && R() < opt.leaves && s.P[1] < top * (opt.leafTop || 0.8)) {
    for (let i = 0; i < 2; i++) {
      const k = (s.n - 1 - (i && s.n > 2 ? 1 : 0)) * 3, x = s.P[k], y = s.P[k + 1], z = s.P[k + 2], a = R() * 6.28, q = 0.065 + 0.045 * R(), dy = -0.35 - 0.6 * R(), h = sqrt(1 - dy * dy);
      const dx = cos(a) * h * q, dz = sin(a) * h * q, b = R() * 3.14, bx = -sin(a) * cos(b) * q * 0.72, bz = cos(a) * cos(b) * q * 0.72, by = sin(b) * q * 0.72 * 0.7, c = floor(R() * 4), uv = [(c & 1) * 0.125, 0.5 + (c >> 1) * 0.25, 0.125, 0.25], e = ao(x, y, z), hu = R();
      leaf++;
      for (let m = 0; m < 4; m++) if (m === 0 || leaf % [1, 2, 7, 4][m] === 0) { const g = [1, 1.35, 2.3, 1.8][m]; lods[m].card.add(x, y, z, dx * g, dy * q * g, dz * g, bx * g, by * g, bz * g, by * dz - bz * dy, bz * dx - bx * dz, bx * dy * q - by * dx, uv, hu, 0.9, e); }
    }
  }
  return { lods, hw: hw + 0.15, top: top + 0.15 };
}
