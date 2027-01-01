// Turns Poly Haven rock scans into small meshes: node tools/stones.mjs <folder with <id>/<id>.gltf and 1k textures> <forest_leaves_03 diffuse jpg>
// stones.bin   all levels of all stones (int16 position, uint16 uv, uint16 index), described by src/stones.json
// st_alb.webp  colours, st_nrm.webp object-space normals baked from the full scans, 2 x 2 scans each
// st_leaf.webp single leaves cut from the leaf-litter scan
import fs from "fs";
import sharp from "sharp";
import { MeshoptSimplifier as S } from "meshoptimizer";
await S.ready;
S.useExperimentalFeatures = true;
const dir = process.argv[2], Q = 768, OUT = "assets/pack/";
const sets = [
  { id: "namaqualand_stones_01", kind: "creek", sat: 0.5, mean: [150, 141, 124], lods: [260, 90, 32] },
  { id: "namaqualand_boulder_05", kind: "lime", sat: 0.45, mean: [170, 160, 140], lods: [500, 160, 50] },
  { id: "namaqualand_boulders_01", kind: "rip", sat: 0.35, mean: [124, 117, 107], lods: [300, 90, 28] },
  { id: "namaqualand_rocks_01", kind: "rip", sat: 0.3, mean: [128, 120, 109], lods: [260, 80, 28] },
];
const alb = Buffer.alloc(Q * 2 * Q * 2 * 3, 90), nrm = Buffer.alloc(Q * 2 * Q * 2 * 3, 128), W = Q * 2;
const bins = [], info = [];
let off = 0;
const push = (a) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), o = off; bins.push(b); off += b.length; if (off & 3) { const p = 4 - (off & 3); bins.push(Buffer.alloc(p)); off += p; } return o; };
for (const [si, set] of sets.entries()) {
  const d = `${dir}/${set.id}/`, j = JSON.parse(fs.readFileSync(d + set.id + ".gltf")), bin = fs.readFileSync(d + j.buffers[0].uri);
  const get = (i) => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[a.componentType];
    const o = (v.byteOffset || 0) + (a.byteOffset || 0); return new T(bin.buffer.slice(bin.byteOffset + o, bin.byteOffset + o + a.count * n * T.BYTES_PER_ELEMENT));
  };
  const raw = (f) => sharp(d + "textures/" + set.id + f).resize(Q, Q).removeAlpha().raw().toBuffer();
  const [c, tn] = await Promise.all([raw("_diff_1k.jpg"), raw("_nor_gl_1k.jpg")]);
  const X = (si & 1) * Q, Y = (si >> 1) * Q, cover = new Uint8Array(Q * Q), on = new Float32Array(Q * Q * 3);
  for (const mesh of j.meshes) for (const p of mesh.primitives) {
    const P = get(p.attributes.POSITION), N = get(p.attributes.NORMAL), T = get(p.attributes.TEXCOORD_0), I = Uint32Array.from(get(p.indices)), n = P.length / 3;
    for (let t = 0; t < I.length; t += 3) { // bake
      const k = [I[t], I[t + 1], I[t + 2]], u = k.map((i) => T[i * 2] * Q), v = k.map((i) => T[i * 2 + 1] * Q);
      const e1 = [0, 1, 2].map((a) => P[k[1] * 3 + a] - P[k[0] * 3 + a]), e2 = [0, 1, 2].map((a) => P[k[2] * 3 + a] - P[k[0] * 3 + a]);
      const du1 = u[1] - u[0], du2 = u[2] - u[0], dv1 = v[1] - v[0], dv2 = v[2] - v[0], det = du1 * dv2 - du2 * dv1;
      if (Math.abs(det) < 1e-9) continue;
      const tx = e1.map((e, a) => (e * dv2 - e2[a] * dv1) / det), by = e1.map((e, a) => -(e2[a] * du1 - e * du2) / det);
      const nt = Math.hypot(...tx) || 1, nb = Math.hypot(...by) || 1;
      for (let y = Math.max(0, Math.floor(Math.min(...v) - 1)); y <= Math.min(Q - 1, Math.max(...v) + 1); y++)
        for (let x = Math.max(0, Math.floor(Math.min(...u) - 1)); x <= Math.min(Q - 1, Math.max(...u) + 1); x++) {
          const px = x + 0.5 - u[0], py = y + 0.5 - v[0], b = (px * dv2 - du2 * py) / det, g = (du1 * py - dv1 * px) / det, a = 1 - b - g, tol = -0.02 - 0.5 / Math.sqrt(Math.abs(det));
          if (a < tol || b < tol || g < tol) continue;
          const inside = a >= 0 && b >= 0 && g >= 0 ? 2 : 1, o = y * Q + x;
          if (cover[o] >= 2 || cover[o] > inside) continue;
          cover[o] = inside;
          const m = [0, 1, 2].map((q) => tn[o * 3 + q] / 127.5 - 1);
          for (let q = 0; q < 3; q++) on[o * 3 + q] = (tx[q] / nt) * m[0] + (by[q] / nb) * m[1] + (N[k[0] * 3 + q] * a + N[k[1] * 3 + q] * b + N[k[2] * 3 + q] * g) * m[2];
        }
    }
    // size: longest horizontal side becomes 1, origin at the centre of mass of the box, slightly above the bottom
    const lo = [9, 9, 9], hi = [-9, -9, -9];
    for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], P[i * 3 + a]); hi[a] = Math.max(hi[a], P[i * 3 + a]); }
    const s = 1 / Math.max(hi[0] - lo[0], hi[2] - lo[2]), c0 = [0, 1, 2].map((a) => (lo[a] + hi[a]) / 2), U = Float32Array.from(P, (v, i) => (v - c0[i % 3]) * s);
    const lods = [];
    for (const target of set.lods) {
      let [ix, err] = S.simplifyWithAttributes(I, U, 3, T, 2, [0.25, 0.25], null, target * 3, 0.5);
      if (ix.length > target * 3.6) [ix, err] = S.simplifySloppy ? S.simplifySloppy(I, U, 3, null, target * 3, 0.5) : [ix, err];
      const map = new Map(), pos = [], uv = [], idx = [];
      for (const i of ix) {
        if (!map.has(i)) { map.set(i, map.size); pos.push(...[0, 1, 2].map((a) => Math.round(U[i * 3 + a] * 30000)), 0); uv.push(Math.round((X + T[i * 2] * Q) / W * 65535), Math.round((Y + T[i * 2 + 1] * Q) / W * 65535)); }
        idx.push(map.get(i));
      }
      lods.push([map.size, idx.length, push(Int16Array.from(pos)), push(Uint16Array.from(uv)), push(Uint16Array.from(idx))]);
    }
    info.push({ kind: set.kind, size: +(1 / s).toFixed(3), h: +((hi[1] - lo[1]) * s).toFixed(3), lods });
    console.log(set.id, mesh.name, lods.map((l) => l[1] / 3).join(" "));
  }
  for (let r = 0; r < 12; r++) { // grow the edges so that small mip levels stay clean
    const was = cover.slice();
    for (let y = 1; y < Q - 1; y++) for (let x = 1; x < Q - 1; x++) { const o = y * Q + x; if (was[o]) continue; for (const q of [o - 1, o + 1, o - Q, o + Q]) if (was[q]) { cover[o] = 1; for (let a = 0; a < 3; a++) { on[o * 3 + a] = on[q * 3 + a]; c[o * 3 + a] = c[q * 3 + a]; } break; } }
  }
  const lin = (v) => (v / 255) ** 2.2, m = [0, 0, 0]; let k = 0;
  const F = new Float32Array(Q * Q * 3);
  for (let o = 0; o < Q * Q; o++) { if (!cover[o]) continue; const q = [0, 1, 2].map((a) => lin(c[o * 3 + a])), g = q[0] * 0.21 + q[1] * 0.72 + q[2] * 0.07; for (let a = 0; a < 3; a++) m[a] += F[o * 3 + a] = g + (q[a] - g) * set.sat; k++; }
  for (let o = 0; o < Q * Q; o++) {
    const l = Math.hypot(on[o * 3], on[o * 3 + 1], on[o * 3 + 2]) || 1, w = ((Y + ((o / Q) | 0)) * W + X + (o % Q)) * 3;
    for (let a = 0; a < 3; a++) {
      alb[w + a] = cover[o] ? Math.min(255, 255 * (F[o * 3 + a] * lin(set.mean[a]) / (m[a] / k)) ** (1 / 2.2)) : set.mean[a];
      nrm[w + a] = cover[o] ? 127.5 + 127.5 * on[o * 3 + a] / l : 128;
    }
  }
}
fs.writeFileSync(OUT + "stones.bin", Buffer.concat(bins));
fs.writeFileSync("src/stones.json", JSON.stringify(info));
await sharp(alb, { raw: { width: W, height: W, channels: 3 } }).webp({ quality: 66, effort: 6 }).toFile(OUT + "st_alb.webp");
await sharp(nrm, { raw: { width: W, height: W, channels: 3 } }).webp({ quality: 72, effort: 6, smartSubsample: true }).toFile(OUT + "st_nrm.webp");

// leaves: base point, tip point, width in pixels of the 2k scan
if (process.argv[3]) {
  const L = [[349, 289, 321, 218, 38], [237, 532, 259, 476, 34], [418, 551, 470, 487, 34], [541, 230, 598, 236, 29], [356, 92, 428, 66, 38], [194, 350, 254, 342, 28], [501, 124, 505, 67, 36], [379, 228, 427, 221, 32], [50, 282, 94, 333, 44], [567, 540, 616, 491, 28]];
  const im = sharp(process.argv[3]), { width } = await im.metadata(), k = width / 2048, { data } = await im.removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = 96, h = 192, o = Buffer.alloc(w * 5 * h * 2 * 3);
  L.forEach(([x0, y0, x1, y1, wd], n) => {
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), ox = -dy / l, oy = dx / l, hue = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const t = (y + 0.5) / h, s = ((x + 0.5) / w - 0.5) * wd, px = (x0 + dx * t + ox * s) * k, py = (y0 + dy * t + oy * s) * k, i = (Math.round(py) * width + Math.round(px)) * 3, q = (((n / 5) | 0) * h + y) * w * 5 * 3 + ((n % 5) * w + x) * 3;
      const r = data[i], g = data[i + 1], b = data[i + 2], lu = 0.3 * r + 0.59 * g + 0.11 * b, gr = Math.min(1, Math.max(0, (g - r * 0.9) / 12));
      const T = [1.2, 0.97, 0.72];
      [r, g, b].forEach((v, a) => (o[q + a] = Math.min(255, 1.25 * (v * (1 - gr) + lu * T[a] * gr))));
    }
  });
  await sharp(o, { raw: { width: w * 5, height: h * 2, channels: 3 } }).webp({ quality: 78, effort: 6 }).toFile(OUT + "st_leaf.webp");
}
