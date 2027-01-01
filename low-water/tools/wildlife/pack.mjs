// node tools/wildlife/pack.mjs workdir name...  ->  assets/pack/wildlife.bin (meshopt) from the raw dumps of body.py
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { MeshoptEncoder as enc, MeshoptSimplifier as sim } from "meshoptimizer";
await enc.ready; await sim.ready;
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "../.."), [, , dir, ...names] = process.argv;
const F = 16, out = [], head = {};
let at = 0;
const push = (b) => { const o = at; out.push(b); at += b.length; const p = (4 - (at % 4)) % 4; out.push(new Uint8Array(p)); at += p; return [o, b.length]; };
for (const name of names) {
  const rd = (e) => { const b = fs.readFileSync(`${dir}/${name}.${e}`); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
  const V = new Float32Array(rd("v")), I = new Uint32Array(rd("i")), n = V.length / F, meta = JSON.parse(fs.readFileSync(`${dir}/${name}.json`));
  let size = 0;
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) size = Math.max(size, Math.abs(V[i * F + k]));
  const B = new Uint8Array(n * 20), D = new DataView(B.buffer), u8 = (x) => Math.max(0, Math.min(255, Math.round(x * 255)));
  for (let i = 0; i < n; i++) {
    const v = V.subarray(i * F, i * F + F), o = i * 20;
    for (let k = 0; k < 3; k++) D.setInt16(o + k * 2, Math.round((v[k] / size) * 32767), true);
    let [x, y, z] = v.subarray(3, 6); const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= s; y /= s;
    if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)];
    D.setInt8(o + 6, Math.round(x * 127)); D.setInt8(o + 7, Math.round(y * 127));
    D.setUint16(o + 8, Math.round(v[6] * 65535), true); D.setUint16(o + 10, Math.round(v[7] * 65535), true);
    B[o + 12] = v[8]; B[o + 13] = v[9]; B[o + 14] = u8(v[10]); B[o + 15] = u8(v[11]);
    for (let k = 0; k < 3; k++) B[o + 16 + k] = u8(Math.sqrt(Math.max(0, v[12 + k])));
    B[o + 19] = u8(v[15]);
  }
  // far version: no loose tufts, a fifth of the triangles, same vertices (appended after the full index list)
  let far = new Uint32Array(0);
  if (I.length > 15000) {
    const P = new Float32Array(n * 3); for (let i = 0; i < n; i++) P.set(V.subarray(i * F, i * F + 3), i * 3);
    const keep = []; for (let i = 0; i < I.length; i += 3) if (V[I[i] * F + 11] > 0.01) keep.push(I[i], I[i + 1], I[i + 2]);
    [far] = sim.simplify(new Uint32Array(keep), P, 3, Math.floor(keep.length * 0.2 / 3) * 3, 0.02);
  }
  const near = I.length, [map, uniq] = enc.reorderMesh(I, true, true), A = new Uint32Array(near + far.length);
  A.set(I); A.set(far.map((i) => map[i]), near); // reorderMesh has renumbered I in place
  const R = new Uint8Array(uniq * 20);
  for (let i = 0; i < n; i++) if (map[i] !== 0xffffffff) R.set(B.subarray(i * 20, i * 20 + 20), map[i] * 20);
  head[name] = { ...meta, size, n: uniq, v: push(enc.encodeVertexBuffer(R, uniq, 20)), k: A.length, near, i: push(enc.encodeIndexBuffer(new Uint8Array(A.buffer), A.length, 4)) };
  console.log(name, uniq, "verts", near / 3, "tris, far", far.length / 3);
}
const h = Buffer.from(JSON.stringify(head)), pad = Buffer.alloc((4 - ((h.length + 4) % 4)) % 4, 32), len = Buffer.alloc(4);
len.writeUInt32LE(h.length + pad.length);
const file = Buffer.concat([len, h, pad, ...out]);
fs.writeFileSync(path.join(root, "assets/pack/wildlife.bin"), file);
console.log("wildlife.bin", file.length);
