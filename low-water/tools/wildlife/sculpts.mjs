// node tools/wildlife/sculpts.mjs workdir : sculpted fish and deer of the first release (animals.bin, see git history)
// -> raw vertex dumps for pack.mjs. Needs a meshoptimizer decoder that reads codec version 1.
import fs from "fs";
import path from "path";
const dir = process.argv[2];
const { MeshoptDecoder: qi } = await import(path.resolve(dir, "qi_mod.js"));
await qi.ready;
const bin = new Uint8Array(fs.readFileSync(dir + "/animals.bin"));
const T = {
  sunfish: [0.076124635528028, [896, 98959, 10466, 3750, 109425, 1365]],
  minnow: [0.025002500372566284, [107, 115006, 1257, 420, 116263, 170]],
  deer: [1.2685983265638352, [5310, 314600, 64686, 24138, 379286, 8969]],
};
const F = 16, mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t), st = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = (t) => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k); let o = 0; for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) o += hash(i + a, j + b, k + c) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w); return o; }
for (const [name, [A, [E, M, w, R, H, O]]] of Object.entries(T)) {
  const V = new Uint8Array(E * 24), B = new Uint32Array(R), z = new DataView(V.buffer), out = new Float32Array(E * F);
  qi.decodeVertexBuffer(V, E, 24, bin.subarray(M, M + w));
  qi.decodeIndexBuffer(new Uint8Array(B.buffer), R, 4, bin.subarray(H, H + O));
  for (let i = 0; i < E; i++) {
    const k = i * 24, o = i * F, p = [0, 2, 4].map((q) => (z.getInt16(k + q, true) * A) / 32767);
    let x = z.getInt8(k + 6) / 127, y = z.getInt8(k + 7) / 127, j = 1 - Math.abs(x) - Math.abs(y);
    const t = Math.max(-j, 0); x += x < 0 ? t : -t; y += y < 0 ? t : -t; const l = Math.hypot(x, y, j); let n = [x / l, y / l, j / l];
    let col = [1, 1, 1], ao = 1, kind = 0.15, bone = [0, 1, V[k + 12] / 255], uv = [z.getUint16(k + 8, true) / 65535, z.getUint16(k + 10, true) / 65535];
    if (name === "deer") {
      const q = [-p[2], p[1], p[0]]; n = [-n[2], n[1], n[0]]; p.splice(0, 3, ...q);
      // winter coat: grey-brown, paler below, white throat, muzzle ring, belly and inner legs, dark nose, brow and hooves
      const [X, Y, Z] = p, head = st(0.42, 0.56, X) * st(0.86, 0.98, Y), g = 0.75 + 0.5 * noise(X * 26, Y * 26, Z * 26) * (0.6 + 0.8 * noise(X * 7, Y * 9, Z * 7));
      col = mix([0.088, 0.066, 0.048], [0.052, 0.040, 0.030], st(0.3, 1, n[1]));
      col = mix(col, [0.115, 0.088, 0.064], st(0.62, 0.42, Y) * 0.7);
      col = mix(col, [0.34, 0.31, 0.27], st(-0.55, -0.95, n[1]) * st(0.45, 0.55, Y) * st(0.8, 0.7, Y));
      col = mix(col, [0.34, 0.31, 0.27], st(0.02, 0.05, Math.abs(Z) < 0.09 && X > 0.3 ? 0.05 : 0) * st(-0.2, -0.7, n[1]) * st(0.8, 0.9, Y));
      col = mix(col, [0.05, 0.04, 0.032], head * st(0.2, 0.8, n[1]) * 0.7);
      if (X > 0.795) col = mix(col, [0.02, 0.017, 0.015], st(0.795, 0.805, X)); else if (X > 0.755) col = mix(col, [0.42, 0.39, 0.34], 0.6);
      if (Y < 0.045) col = [0.022, 0.018, 0.014];
      col = col.map((c) => c * g); ao = 0.6 + 0.4 * st(0.35, 0.7, Y);
      if (Y > 1.1 && Math.abs(Z) > 0.045) col = mix([0.045, 0.036, 0.03], [0.30, 0.26, 0.23], n[0] > 0.2 ? 0.8 : 0);
      bone = [1, 2, st(0.28, 0.62, X) * st(0.72, 0.95, Y)]; uv = [0.5, 0.5];
    } else p[1] -= name === "sunfish" ? 0.038 : 0.006;
    out.set([...p, ...n, ...uv, ...bone, kind, ...col, ao], o);
  }
  fs.writeFileSync(`${dir}/${name}.v`, Buffer.from(out.buffer)); fs.writeFileSync(`${dir}/${name}.i`, Buffer.from(B.buffer));
  fs.writeFileSync(`${dir}/${name}.json`, JSON.stringify(name === "deer" ? { pivots: [[0, 0.7, 0], [0.33, 0.85, 0]] } : { pivots: [] }));
}
