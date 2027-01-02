// The three plants people photographed here, built for a close look: creeping burhead, ravenfoot sedge, Whitehouse's aster.
// Everything is merged into one mesh per patch, in metres relative to (x, ground 0, z).
import { Sheaf, V, R, C, tint, pick, mixc, disc } from "./plants.js";
const TAU = Math.PI * 2, { sin, cos, PI, floor } = Math, UP = V(0, 1, 0);
const BROWN = [[0.5, 0.39, 0.27], [0.43, 0.33, 0.23], [0.57, 0.47, 0.34], [0.33, 0.25, 0.18], [0.55, 0.49, 0.39], [0.47, 0.34, 0.22], [0.4, 0.3, 0.21]];

// curled leaves as they lie, thick under the plants and thinner outward
// light: leaves on a slope that faces away from the sun are made paler, as a camera would expose them
function carpet(m, g, n, rad, z0 = 0, light = 1) {
  for (let i = 0; i < n; i++) {
    const p = disc(rad), a = R(0, TAU), L = R(0.05, 0.125) * (R() < 0.2 ? 1.25 : 1); p.z += z0; p.y = g(p) + R(0.004, 0.028);
    m.leaf(p, V(cos(a), R(-0.05, 0.16), sin(a)), V(R(-0.4, 0.4), 1, R(-0.4, 0.4)), L, L * R(0.4, 0.62), pick([0, 2, 3, 8, 11, 12, 14]), tint(pick(BROWN).map((x) => Math.min(0.85, x * light)), 0.18),
      { curl: R(-0.5, 1.1), hook: R() < 0.3 ? R(0, 2.5) : 0, fold: R(-0.3, 1), twist: R(-0.7, 0.7), wave: R(0, 0.5), ny: 4, nx: 3, ao: R(0.5, 1), sway: 0, thin: 0.35 });
  }
  for (let i = 0; i < n / 14; i++) {
    const p = disc(rad), a = R(0, TAU), L = R(0.2, 0.7); p.z += z0;
    const at = (t) => { const q = p.clone().add(V(cos(a) * (t - 0.5) * L, 0, sin(a) * (t - 0.5) * L + 0.03 * sin(t * 6 + i))); q.y = g(q) + 0.02 + 0.01 * sin(t * 11 + i); return q; };
    m.stem([0, 0.25, 0.5, 0.75, 1].map(at), (t) => 0.0045 - 0.003 * t, tint(mixc(C.grey, C.dark, R(0, 0.7))), { sides: 5, sway: 0, ao: 0.9 });
  }
}

function burhead(m, g) {
  carpet(m, g, 1750, 1.8, 0.15);
  const LEAF = [0.45, 0.5, 0.225], OLD = [0.6, 0.54, 0.26], bur = (p, r, n) => {
    const S = 10, T = 7, c = tint([0.56, 0.62, 0.27]);
    for (let j = 0; j <= T; j++) for (let k = 0; k <= S; k++) {
      const a = (k / S) * TAU, b = (j / T) * PI, d = V(cos(a) * sin(b), cos(b), sin(a) * sin(b));
      m.v(p.clone().addScaledVector(d, r * 0.84), d, mixc(c, [0.3, 0.34, 0.1], 0.25), 1, 0.234, 0.1, p.y, 0.3);
      if (j && k) { const e = m.p.length / 3 - 1, w = S + 1; m.i.push(e - w - 1, e - w, e, e - w - 1, e, e - 1); }
    }
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n, q = Math.sqrt(1 - y * y), d = V(cos(i * 2.4) * q, y, sin(i * 2.4) * q), s = d.clone().cross(V(0.3, 0.8, 0.5)).normalize();
      const b = p.clone().addScaledVector(d, r * 0.8), t = p.clone().addScaledVector(d, r * 1.24).addScaledVector(UP, r * 0.1);
      for (const u of [s, s.clone().cross(d)]) m.ribbon([b, b.clone().lerp(t, 0.45), t], (w) => r * 0.17 * (1 - w * 0.93), () => u, (w) => mixc(c, [0.62, 0.66, 0.34], w), { thin: 0.5, ao: () => 1, round: 0.8 });
    }
  };
  const leaf = (base, a, L, up, old) => {
    const d = V(cos(a), up, sin(a)).normalize(), P = R(0.05, 0.13), e = base.clone().addScaledVector(d, P); e.y = Math.max(e.y, g(e) + 0.035);
    const mid = base.clone().lerp(e, 0.5).add(V(0, 0.012, 0));
    m.stem([base, mid, e], 0.0017, tint(mixc(LEAF, OLD, 0.4)), { sides: 5, ao: 0.9 });
    const c = old ? tint(OLD, 0.08) : tint(LEAF, 0.1);
    m.leaf(e.clone().addScaledVector(d, -L * 0.08), V(cos(a), R(-0.1, 0.3), sin(a)), V(-cos(a) * R(0, 0.5), 1, -sin(a) * R(0, 0.5)), L, L * R(0.58, 0.7), 4, (t, u) => mixc(c, OLD, Math.max(0, Math.abs(u) * 0.5 + t * 0.3 - 0.3)), { curl: R(-0.3, 0.7), fold: R(0.1, 0.45), wave: 0.1, ny: 9, nx: 6, ao: 1, thin: 1 });
  };
  // arching stems that creep and root: leaves and whorls of burs at the nodes
  for (const [x, z, a, L] of [[-0.42, -0.3, 0.85, 1.05], [0.5, 0.35, 3.5, 0.95], [0.1, 0.55, -1.2, 0.8], [-0.75, 0.25, 0.1, 0.75]]) {
    const at = (t) => { const q = V(x + cos(a + t * 0.35) * L * t, 0, z + sin(a + t * 0.35) * L * t); q.y = g(q) + 0.022 + 0.05 * Math.abs(sin(t * PI * 2.5)); return q; };
    const pts = []; for (let i = 0; i <= 14; i++) pts.push(at(i / 14));
    m.stem(pts, (t) => 0.0027 - 0.0012 * t, (t) => mixc([0.56, 0.6, 0.25], [0.62, 0.5, 0.25], t * 0.6), { sides: 6, ao: 0.95, sway: 0 });
    for (const t of [0.02, 0.38, 0.72, 0.98]) {
      const n = at(t), big = t < 0.1 ? 3 : t < 0.5 ? 2 : 1;
      for (let i = 0; i < big; i++) leaf(n, a + R(-1.9, 1.9), R(0.1, 0.165) * (t < 0.5 ? 1.1 : 0.8), R(0.3, 1), R() < 0.35);
      if (t > 0.1) for (let i = 0, k = floor(R(5, 8)); i < k; i++) {
        const b = (i / k) * TAU + R(-0.2, 0.2), l = R(0.03, 0.055), e = n.clone().add(V(cos(b) * l, R(0.008, 0.03), sin(b) * l)); e.y = Math.max(e.y, g(e) + 0.02);
        m.stem([n, n.clone().lerp(e, 0.5).add(V(0, 0.004, 0)), e], 0.00085, [0.53, 0.58, 0.24], { sides: 4, ao: 1 });
        bur(e, R(0.006, 0.0085), 80);
      }
    }
  }
}

function sedge(m, g) {
  carpet(m, g, 1700, 1.9, 0.2, 1.3);
  for (const [x, z, n, s] of [[0, 0, 74, 1], [0.62, 0.52, 46, 0.85], [-0.78, 0.38, 42, 0.8], [0.2, 1.15, 34, 0.75]]) {
    const o = V(x, 0, z); o.y = g(o) - 0.01;
    for (let i = 0; i < n; i++) {
      const dead = R() < 0.24, c = tint(dead ? pick([C.straw, C.pale, [0.62, 0.5, 0.34]]) : mixc([0.47, 0.52, 0.27], [0.54, 0.575, 0.42], R()), 0.1), y = R(0.72, 1.1);
      m.blade(o.clone().add(disc(0.05)), R(0, TAU), { len: R(0.32, 0.72) * s * (dead ? 0.7 : 1), th: dead ? R(0.5, 1.2) : R(0.04, 0.5), droop: R(0.25, 1.35), w: R(0.0025, 0.005), seg: 13, strip: dead ? undefined : pick([6, 7, 10]), kt: R() < 0.16 ? R(0.45, 0.8) : 2, kink: R(0.5, 1.5), thin: dead ? 0.5 : 0.8, round: 0.9, ao: (h, t) => 0.45 + 0.55 * Math.min(1, t * 2.5), col: dead ? c : (t) => mixc(mixc([0.66, 0.62, 0.4], c, Math.min(1, t * 6)), C.straw, t > y ? (t - y) * 5 : 0) });
    }
    for (let i = 0; i < (s === 1 ? 4 : 2); i++) {
      const a = R(-0.6, 3.7), L = R(0.42, 0.6) * s, pts = m.blade(o.clone().add(disc(0.03)), a, { len: L, th: R(0.15, 0.4), droop: R(0.1, 0.4), w: 0.0011, seg: 7, taper: 0, col: [0.45, 0.54, 0.27], curl: 0.1, twist: 0 });
      const e = pts[7], d = e.clone().sub(pts[6]).normalize(), H = R(0.085, 0.13), x1 = d.clone().cross(UP).normalize(), y1 = d.clone().cross(x1);
      m.stem([0, 0.15, 0.5, 0.85, 1].map((t) => e.clone().addScaledVector(d, t * H).addScaledVector(UP, -t * t * 0.012)), (t) => 0.0016 + 0.0042 * sin(Math.min(1, t * 1.1 + 0.1) * PI), [0.5, 0.5, 0.26], { sides: 7, ao: 0.6 });
      for (let k = 0; k < 34; k++) {
        const t = k / 34, b = e.clone().addScaledVector(d, t * H).addScaledVector(UP, -t * t * 0.012), h = k * 2.4, r = (0.0045 + 0.007 * sin(Math.min(1, t * 1.25 + 0.12) * PI)) * (0.85 + 0.3 * sin(t * 26));
        const c = tint(mixc([0.58, 0.6, 0.3], [0.69, 0.6, 0.36], R()), 0.14);
        for (let q = 0; q < 8; q++) {
          const g2 = h + (q / 8) * TAU, out = x1.clone().multiplyScalar(cos(g2)).addScaledVector(y1, sin(g2)), v = out.clone().addScaledVector(d, R(0.4, 1.5)).normalize(), l = r * R(0.75, 1.2), st = b.clone().addScaledVector(out, r * 0.25);
          m.ribbon([st, st.clone().addScaledVector(v, l * 0.4), st.clone().addScaledVector(v, l)], (w) => 0.0019 * (w < 0.2 ? 0.8 : w < 0.7 ? 1 : 0.1), () => d.clone().cross(out).normalize(), (w) => mixc(c, [0.8, 0.73, 0.52], w), { thin: 0.5, ao: (yy, w) => 0.45 + 0.55 * w, round: 0.9 });
        }
      }
    }
  }
}

function aster(m, g) {
  carpet(m, g, 330, 1.7, 0.1);
  // broad fallen straw across the patch
  for (let i = 0; i < 46; i++) { const p = disc(1.5); p.y = g(p) + 0.012; m.blade(p, R(0, TAU), { len: R(0.35, 1), th: R(1.25, 1.5), droop: R(0, 0.25), w: R(0.002, 0.0075), seg: 9, curl: R(-0.8, 0.8), twist: R(-2, 2), col: tint(pick([C.straw, C.pale, C.pale, C.grey])), ao: () => 0.85, sway: 0 }); }
  const flower = (p, n, r, age) => {
    const a = n.clone().cross(Math.abs(n.x) > 0.8 ? UP : V(1, 0, 0)).normalize(), b = n.clone().cross(a), N = floor(R(20, 27)), at = (g, q, h) => p.clone().addScaledVector(a, cos(g) * q).addScaledVector(b, sin(g) * q).addScaledVector(n, h);
    for (let i = 0; i < N; i++) {
      if (R() < age * 0.3) continue;
      const g0 = (i / N) * TAU + R(-0.07, 0.07), L = r * R(0.82, 1.08) * (1 - age * R(0, 0.35)), dr = R(-0.1, 0.22) + age * R(0, 0.9), k = R(-0.12, 0.12), c = tint([0.95, 0.94, 0.97], 0.03);
      const pts = [0, 0.3, 0.62, 0.88, 1].map((t) => at(g0 + k * t, 0.0035 + (L - 0.0035) * t, 0.001 + 0.0025 * sin(t * 2.2) - dr * L * t * t));
      m.ribbon(pts, (t) => 0.00145 * (t < 0.1 ? 0.55 : t < 0.95 ? 1 : 0.35), (t, T) => T.clone().cross(n).normalize(), () => c, { thin: 0.9, ao: (y, t) => 0.72 + 0.28 * t, round: 0.35, strip: 6 });
    }
    for (let i = 0; i < 46; i++) {
      const q = Math.sqrt((i + 0.3) / 46), g0 = i * 2.4, e = at(g0, 0.0044 * q, 0.0012 + 0.0016 * (1 - q * q)), u = n.clone().addScaledVector(a, cos(g0) * q * 0.5).addScaledVector(b, sin(g0) * q * 0.5).normalize(), h = R(0.0012, 0.0026);
      m.stem([e, e.clone().addScaledVector(u, h)], (t) => 0.00042 + 0.0002 * t, tint(mixc([0.87, 0.68, 0.14], [0.66, 0.42, 0.14], q < 0.5 ? 0 : R(0, 0.5 + age * 0.5))), { ao: 0.75 + 0.25 * (1 - q) });
    }
    for (let i = 0; i < 16; i++) { const g0 = (i / 16) * TAU; m.ribbon([at(g0, 0.001, -0.006), at(g0, 0.0036, -0.003), at(g0, 0.0052, 0.0006)], (t) => 0.0009 * (1.2 - t), (t, T) => T.clone().cross(n).normalize(), () => tint([0.34, 0.42, 0.18]), { ao: () => 0.8 }); }
  };
  const GR = [0.37, 0.44, 0.2];
  for (const [x, z, a, L, n] of [[0, 0, -1.25, 0.46, 4], [0.1, 0.05, -2.4, 0.38, 3], [-0.07, 0.06, 2.7, 0.33, 1], [0.05, 0.1, 0.5, 0.36, 1], [-0.62, 0.55, 1.2, 0.33, 1], [0.66, 0.42, -0.9, 0.36, 1]]) {
    const o = V(x, 0, z); o.y = g(o) - 0.01;
    const c = mixc(C.brown, C.dark, R(0.1, 0.5)), at = (t) => o.clone().add(V(cos(a) * L * 0.62 * t ** 1.3, L * (0.95 * t - 0.25 * t * t), sin(a) * L * 0.62 * t ** 1.3)).add(V(0.012 * sin(t * 9), 0, 0.012 * cos(t * 7)));
    m.stem([0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1].map(at), (t) => 0.0021 - 0.0011 * t, (t) => mixc(c, [0.42, 0.44, 0.22], t * t), { sides: 6, ao: 0.95 });
    for (let k = 0; k < 15; k++) {
      const t = R(0.06, 0.95), p = at(t), q = k * 2.4 + a, dead = R() < 0.4, l = dead ? R(0.03, 0.06) : R(0.028, 0.072) * (1.2 - t * 0.7);
      m.leaf(p, V(cos(q), dead ? -0.9 : R(0.1, 0.7), sin(q)), V(-cos(q) * 0.3, 1, -sin(q) * 0.3), l, l * (dead ? 0.24 : R(0.24, 0.32)), pick([1, 9, 10]), dead ? tint([0.24, 0.18, 0.15]) : tint(mixc(GR, C.lime, R(0, 0.35))), { curl: dead ? R(1.5, 3) : R(0.1, 0.9), hook: dead ? 2.5 : 0, fold: dead ? 1 : 0.35, twist: dead ? R(-2, 2) : 0, ny: 6, nx: 2, ao: 0.9, thin: 0.8 });
    }
    for (let k = 0; k < n; k++) {
      const t = 1 - k * 0.17, p = at(t), q = a + (k ? (k % 2 ? 1.3 : -1.3) : 0), e = k ? p.clone().add(V(cos(q) * 0.05, 0.055, sin(q) * 0.05)) : p.clone().add(V(cos(a) * 0.01, 0.02, sin(a) * 0.01));
      m.stem([p, p.clone().lerp(e, 0.6).add(V(0, 0.006, 0)), e], 0.0008, GR, { sides: 4, ao: 1 });
      for (let j = 0; j < 4; j++) { const b = R(0, TAU), l = R(0.012, 0.022); m.leaf(p.clone().lerp(e, R(0.3, 0.9)), V(cos(b), 0.5, sin(b)), UP, l, l * 0.3, 1, tint(GR), { ny: 3, nx: 1, ao: 1, thin: 0.8 }); }
      // the walker looks down from the north
      flower(e.add(V(0, 0.004, 0)), V(cos(q) * R(0.1, 0.5), 1, -R(0.25, 0.75)).normalize(), R(0.0155, 0.02), k ? R(0.1, 0.9) : R(0, 0.35));
    }
  }
}
// which: 0 burhead, 1 sedge, 2 aster. ground(x, z) in world metres
export function buildFind(which, x, z, ground) {
  const m = new Sheaf(), y0 = ground(x, z), g = (p) => ground(x + p.x, z + p.z) - y0;
  [burhead, sedge, aster][which](m, g);
  return { geometry: m.geometry(), y: y0 };
}
