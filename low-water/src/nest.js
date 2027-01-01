// The hanging nest as photographed: a deep ragged pouch slung under a fork, woven of grass, bark strips and dead leaf,
// bound to the twigs with grey spider silk, half open toward the path. Origin = nest centre, the fork runs along x at y = 0.08.
import * as ye from "three";
import { rng } from "./grow.js";
const { sin, cos, PI, min, max, pow, sqrt, hypot } = Math, TAU = PI * 2;

// sRGB
const STRAW = [0.66, 0.58, 0.44], TAN = [0.54, 0.47, 0.37], BROWN = [0.4, 0.33, 0.26], DARK = [0.25, 0.21, 0.175], GREY = [0.58, 0.55, 0.49], PAPER = [0.74, 0.71, 0.64], SILK = [0.78, 0.77, 0.73];

export function buildNest() {
  const R = rng(2027), r2 = (a, b) => a + (b - a) * R(), pick = (a) => a[(R() * a.length) | 0], P = [], H = [], U = [], I = [], V = (x, y, z) => new ye.Vector3(x, y, z);
  const v = (p, c, u, w) => (P.push(p.x, p.y, p.z), H.push(c[0], c[1], c[2]), U.push(u, w), P.length / 3 - 1);
  const shade = (c, k) => c.map((x) => x * k);
  // open[0..1]: how far the front wall is torn down; the front looks to -z
  const gap = (g) => pow(max(0, cos(g + PI / 2 + 0.25)), 1.6);
  // wall: g round it, s 0 bottom .. 1 rim, out = distance from the wall
  const wall = (g, s, out = 0) => {
    const q = 1 - min(1, max(0, s)), top = 0.076 - 0.06 * gap(g) - 0.012 * sin(g * 2 + 1) ** 2 + 0.006 * sin(g * 7 + 2), y = -0.078 + (top + 0.078) * (1 - q);
    const r = 0.052 * sqrt(max(0, 1 - pow(q, 2.7))) * (1 + 0.07 * sin(g * 2 + 0.6) + 0.05 * sin(g * 3 + s * 5) + 0.035 * sin(g * 8 + s * 17)) * (1 - 0.12 * max(0, s - 0.75) * 4 * 0.5);
    return V(cos(g) * (r * 1.02 + out) + 0.018, y - (s < 0.15 ? out * (1 - s / 0.15) : 0), sin(g) * (r + out));
  };
  const rod = (pts, rad, c, n = 3) => {
    const t = V(), a = V(), b = V(), ref = V(0.3, 0.85, 0.42);
    let at = -1, len = 0;
    const u0 = R() * 9;
    pts.forEach((p, i) => {
      t.subVectors(pts[min(pts.length - 1, i + 1)], pts[max(0, i - 1)]).normalize(); a.crossVectors(t, ref).normalize(); b.crossVectors(t, a);
      if (i) len += p.distanceTo(pts[i - 1]);
      const r = rad * (i === pts.length - 1 ? 0.25 : i === 0 ? 0.5 : 1), k0 = P.length / 3;
      for (let k = 0; k < n; k++) { const g = (k / n) * TAU; v(p.clone().addScaledVector(a, cos(g) * r).addScaledVector(b, sin(g) * r), c, u0 + k / n * 0.01, len); }
      if (at >= 0) for (let k = 0; k < n; k++) { const q = (k + 1) % n; I.push(at + k, at + q, k0 + k, k0 + k, at + q, k0 + q); }
      at = k0;
    });
  };
  // torn scrap: bark strip, leaf piece or paper
  const scrap = (p, along, nor, L, W, c, curl) => {
    const s = along.clone().cross(nor).normalize(), k0 = P.length / 3, u0 = R() * 9, nn = 4, ph = R() * 6;
    for (let i = 0; i <= nn; i++) {
      const t = i / nn - 0.5, bend = curl * t * t * L * 2, w = W * (0.55 + 0.45 * sin((t + 0.5) * PI * 0.85 + 0.3)) * (1 + 0.35 * sin(i * 2.7 + ph));
      for (let j = -1; j <= 1; j++) v(p.clone().addScaledVector(along, t * L).addScaledVector(nor, bend + (j ? 0 : W * 0.16) + 0.0015 * sin(i * 1.9 + ph)).addScaledVector(s, j * w * 0.5 * (1 + 0.2 * sin(i * 3.1 + j + ph))), shade(c, j ? 1 : 0.86), u0 + j * 0.01, t * L);
      if (i) for (let j = 0; j < 2; j++) { const a = k0 + (i - 1) * 3 + j, b = k0 + i * 3 + j; I.push(a, a + 1, b, b, a + 1, b + 1); }
    }
  };
  // dark felt behind everything, so that no light comes through the weave
  const G = 30, S = 9;
  for (let j = 0; j <= S; j++) for (let i = 0; i <= G; i++) {
    const g = (i / G) * TAU, e = v(wall(g, j / S * 0.97, -0.005 + 0.0015 * sin(i * 5.1 + j * 3.3)), shade(mixc(DARK, GREY, R() * 0.45), 0.8 + 0.3 * R()), i * 0.01, j * 0.012);
    if (i && j) I.push(e - G - 2, e - G - 1, e - 1, e - 1, e - G - 1, e);
  }
  // weave: fibres running round and slantwise, many with an end that has sprung loose
  for (let k = 0; k < 360; k++) {
    const g0 = R() * TAU, s0 = pow(R(), 0.8) * 1.04, dg = r2(0.5, 1.7) * (R() < 0.5 ? -1 : 1), ds = r2(-0.28, 0.28) + (R() < 0.18 ? r2(-0.6, 0.6) : 0), o = r2(-0.002, 0.005), spring = R() < 0.3 ? r2(0.004, 0.022) : 0, pts = [], n = 6;
    for (let i = 0; i < n; i++) { const t = i / (n - 1), g = g0 + dg * t; pts.push(wall(g, s0 + ds * t, o + 0.0022 * sin(k + i * 2.1) + spring * t * t * t).add(V(0, spring * (k % 3 ? -0.5 : 0.6) * t * t, 0))); }
    rod(pts, r2(0.00028, 0.00085), shade(pick([STRAW, TAN, TAN, GREY, GREY, BROWN, DARK, PAPER]), r2(0.75, 1.12)));
  }
  // scraps laid over the outside, thickest at the bottom; some stand off like shingles
  for (let k = 0; k < 250; k++) {
    const g = R() * TAU, s = pow(R(), 1.15) * 1.02, p = wall(g, s, r2(0.002, 0.007)), c = V(0.018, -0.012, 0), nor = p.clone().sub(c).normalize().add(V(r2(-0.45, 0.45), r2(-0.35, 0.35), r2(-0.45, 0.45))).normalize();
    const al = V(-sin(g), r2(-0.9, 0.9), cos(g)).addScaledVector(nor, 0).projectOnPlane(nor).normalize(), leaf = R() < 0.4;
    scrap(p, al, nor, leaf ? r2(0.01, 0.024) : r2(0.012, 0.036), leaf ? r2(0.007, 0.015) : r2(0.002, 0.0055), shade(pick(leaf ? [BROWN, TAN, GREY, PAPER] : [GREY, PAPER, TAN, STRAW, BROWN]), r2(0.72, 1.1)), r2(-0.9, 1.2));
  }
  // lining seen through the torn front: fine grass curled round the bowl
  for (let k = 0; k < 90; k++) { const g0 = R() * TAU, s = r2(0.12, 0.7), dg = r2(0.8, 2), pts = []; for (let i = 0; i < 6; i++) pts.push(wall(g0 + (dg * i) / 5, s + 0.1 * sin(i + k), -r2(0.007, 0.015))); rod(pts, r2(0.0003, 0.0007), shade(pick([STRAW, TAN, GREY]), r2(0.6, 0.95))); }
  // torn lip of the front: stems sticking out across the opening
  for (let k = 0; k < 26; k++) { const g = -PI / 2 - 0.25 + r2(-0.8, 0.8), a = wall(g, r2(0.8, 1), 0), d = V(r2(-1, 1), r2(-0.2, 0.9), r2(-0.35, 0.5)).normalize(), L = r2(0.015, 0.04), pts = [0, 0.33, 0.66, 1].map((t) => a.clone().addScaledVector(d, L * t).add(V(0, -0.006 * t * t, 0))); rod(pts, r2(0.0004, 0.001), shade(pick([STRAW, TAN, GREY, BROWN]), r2(0.8, 1.1))); }
  // bindings: silk and bast pulled over both prongs of the fork, and slack webs between rim and twig
  for (const z of [-1, 1]) for (let k = 0; k < 30; k++) {
    const x = z > 0 ? r2(-0.045, 0.085) : k & 1 ? -0.05 + 0.035 * R() * R() : 0.088 - 0.045 * R() * R(), zz = (0.057 + (x + 0.05) * 0.24) * z, y = 0.0745, a = wall(Math.atan2(zz, x - 0.018), r2(0.86, 1), 0.002), w = r2(-0.006, 0.006), r = r2(0.009, 0.0125);
    rod([a, V(x + w, y - 0.006, zz + z * r), V(x + w, y + r * 0.95, zz + z * 0.002), V(x + w * 2, y - 0.002, zz - z * r), a.clone().add(V(r2(-0.012, 0.012), r2(-0.02, 0.004), -z * 0.006))], R() < 0.5 ? r2(0.00015, 0.0004) : r2(0.0006, 0.0013), shade(R() < 0.35 ? SILK : pick([GREY, TAN, BROWN, PAPER, STRAW]), r2(0.7, 1)));
  }
  for (let k = 0; k < 26; k++) { const z = k & 1 ? 1 : -1, x = r2(-0.04, 0.08); scrap(V(x, 0.06 + r2(-0.03, 0.014), (0.054 + (x + 0.05) * 0.2) * z + r2(-0.004, 0.006)), V(r2(-1, 1), r2(-0.5, 0.5), 0).normalize(), V(0, 0.2, z).normalize(), r2(0.018, 0.035), r2(0.006, 0.012), shade(pick([GREY, PAPER]), r2(0.8, 1)), r2(-1, 1)); }
  // what has come loose hangs below
  for (let k = 0; k < 16; k++) { const a = wall(R() * TAU, r2(0, 0.35), 0.001), L = r2(0.015, 0.055), d = V(r2(-0.5, 0.5), -1, r2(-0.5, 0.5)).normalize(), pts = [0, 0.3, 0.6, 1].map((t) => a.clone().addScaledVector(d, L * t).add(V(0.006 * sin(t * 4 + k), 0, 0.006 * cos(t * 3 + k)))); rod(pts, r2(0.0003, 0.0009), shade(pick([STRAW, GREY, TAN]), r2(0.8, 1.1))); }
  const o = new ye.BufferGeometry();
  o.setAttribute("position", new ye.Float32BufferAttribute(P, 3)); o.setAttribute("hue", new ye.Float32BufferAttribute(H, 3)); o.setAttribute("uv", new ye.Float32BufferAttribute(U, 2)); o.setIndex(I); o.computeVertexNormals();
  return o;
}
const mixc = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
