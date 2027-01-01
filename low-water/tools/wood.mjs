// Dead wood from Poly Haven scans: decimates to two ranges, packs to wood.bin (meshopt) + w_*.webp, writes src/wood.json.
// node tools/wood.mjs <folder with one sub-folder per model: m.gltf, *.bin, textures/>
import fs from "fs";
import path from "path";
import sharp from "sharp";
import { MeshoptSimplifier, MeshoptEncoder } from "meshoptimizer";
await MeshoptSimplifier.ready; MeshoptSimplifier.useExperimentalFeatures = true; await MeshoptEncoder.ready;
const dir = process.argv[2], root = path.join(import.meta.dirname, ".."), out = root + "/assets/pack/";
const MODELS = { log: ["dead_tree_trunk", [3600, 700]], snag: ["dead_tree_trunk_02", [5200, 900]], roots: ["root_cluster_01", [9000, 1600]], stump: ["tree_stump_01", [3200, 600]], sticks: ["dry_branches_medium_01", [3000, 600]] };
const index = {}, chunks = [];
let at = 0;
const put = (b) => { const o = at; chunks.push(Buffer.from(b)); at += b.length; return [o, b.length]; };
for (const [name, [id, goals]] of Object.entries(MODELS)) {
  const g = JSON.parse(fs.readFileSync(`${dir}/${id}/m.gltf`)), bin = fs.readFileSync(`${dir}/${id}/${g.buffers[0].uri}`);
  const P = [], N = [], U = [], I = [];
  const read = (i) => { const a = g.accessors[i], v = g.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[a.componentType], o = (v.byteOffset || 0) + (a.byteOffset || 0); return new T(bin.buffer.slice(bin.byteOffset + o, bin.byteOffset + o + a.count * n * T.BYTES_PER_ELEMENT)); };
  for (const nd of g.nodes) {
    const t = nd.translation || [0, 0, 0];
    for (const p of g.meshes[nd.mesh].primitives) {
      const base = P.length / 3, q = read(p.attributes.POSITION), n = read(p.attributes.NORMAL), u = read(p.attributes.TEXCOORD_0), ix = read(p.indices);
      for (let i = 0; i < q.length; i++) { P.push(q[i] + t[i % 3]); N.push(n[i]); }
      for (const x of u) U.push(x);
      for (const x of ix) I.push(x + base);
    }
  }
  const pos = new Float32Array(P), nor = new Float32Array(N), uv = new Float32Array(U), idx = new Uint32Array(I);
  let R = 0, mn = [9, 9, 9], mx = [-9, -9, -9];
  for (let i = 0; i < pos.length; i++) { R = Math.max(R, Math.abs(pos[i])); mn[i % 3] = Math.min(mn[i % 3], pos[i]); mx[i % 3] = Math.max(mx[i % 3], pos[i]); }
  const lods = [], attr = new Float32Array(uv.length / 2 * 5);
  for (let i = 0; i < uv.length / 2; i++) attr.set([nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2], uv[i * 2], uv[i * 2 + 1]], i * 5);
  for (const goal of goals) {
    const [r, err] = MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, attr, 5, [0.15, 0.15, 0.15, 0.3, 0.3], null, goal * 3, 0.2, []);
    const map = new Map(), ni = new Uint32Array(r.length);
    r.forEach((v, i) => { if (!map.has(v)) map.set(v, map.size); ni[i] = map.get(v); });
    const n = map.size, vb = Buffer.alloc(n * 16);
    for (const [v, k] of map) {
      for (let c = 0; c < 3; c++) { vb.writeInt16LE(Math.round(pos[v * 3 + c] / R * 32767), k * 16 + c * 2); vb.writeInt8(Math.round(nor[v * 3 + c] * 127), k * 16 + 8 + c); }
      vb.writeUInt16LE(Math.round(Math.min(1, Math.max(0, uv[v * 2])) * 65535), k * 16 + 12); vb.writeUInt16LE(Math.round(Math.min(1, Math.max(0, uv[v * 2 + 1])) * 65535), k * 16 + 14);
    }
    const [ri, count] = (() => { const c = ni.slice(); const [remap, u] = MeshoptEncoder.reorderMesh(c, true, true); return [[c, remap], u]; })();
    const vb2 = Buffer.alloc(count * 16);
    for (let k = 0; k < n; k++) if (ri[1][k] !== 0xffffffff) vb.copy(vb2, ri[1][k] * 16, k * 16, k * 16 + 16);
    lods.push([count, ...put(MeshoptEncoder.encodeVertexBuffer(new Uint8Array(vb2), count, 16)), ri[0].length, ...put(MeshoptEncoder.encodeIndexBuffer(new Uint8Array(ri[0].buffer), ri[0].length, 4))]);
    console.log(name, "tris", r.length / 3, "verts", count, "err", err?.toFixed?.(4));
  }
  index[name] = { s: R, min: mn.map((x) => +x.toFixed(3)), max: mx.map((x) => +x.toFixed(3)), l: lods };
  const tx = `${dir}/${id}/textures/${id}_`;
  // one picture: albedo left, normal right; occlusion multiplied lightly into the albedo
  const S = name === "roots" || name === "snag" || name === "log" ? 1024 : 768;
  const ao = await sharp(tx + "arm_1k.jpg").resize(S, S).extractChannel(0).raw().toBuffer(), d = await sharp(tx + "diff_1k.jpg").resize(S, S).removeAlpha().raw().toBuffer();
  for (let i = 0; i < S * S; i++) for (let c = 0; c < 3; c++) d[i * 3 + c] *= 0.45 + 0.55 * (ao[i] / 255);
  const a = await sharp(d, { raw: { width: S, height: S, channels: 3 } }).webp({ quality: 64, smartSubsample: true }).toFile(`${out}w_${name}.webp`);
  const b = await sharp(tx + "nor_gl_1k.jpg").resize(S / 2, S / 2).webp({ quality: 74, smartSubsample: true }).toFile(`${out}w_${name}_n.webp`);
  console.log("  textures", a.size, b.size);
}
fs.writeFileSync(out + "wood.bin", Buffer.concat(chunks));
fs.writeFileSync(root + "/src/wood.json", JSON.stringify(index));
console.log("wood.bin", at, JSON.stringify(Object.fromEntries(Object.entries(index).map(([k, v]) => [k, [v.min, v.max]]))));
