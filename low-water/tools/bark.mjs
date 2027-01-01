// Grades Poly Haven bark scans to grey winter bark and writes assets/pack/bark_*.webp (albedo) and bark_*_n.webp (OpenGL normal + height in blue).
// node tools/bark.mjs <folder with <id>_Diffuse_1k.jpg, _nor_gl_1k.jpg, _Displacement_1k.jpg>
import sharp from "sharp";
import path from "path";
const dir = process.argv[2], out = path.join(import.meta.dirname, "../assets/pack");
// keep: how much of the scan's own colour stays; to: sRGB mean; moss: fade of green parts; con: contrast
const SETS = {
  bark_ridge: { id: "bark_brown_02", keep: 0.55, to: [122, 110, 97], moss: 1, con: 1.05 },
  bark_plate: { id: "bark_willow_02", keep: 0.6, to: [132, 120, 107], moss: 0.5, con: 1.1 },
  bark_smooth: { id: "chinese_hackberry_bark", keep: 0.6, to: [122, 114, 101], moss: 0.8, con: 1.5 },
  bark_cedar: { id: "chinese_cedar_bark", keep: 0.8, to: [121, 98, 82], moss: 1, con: 1.15 },
};
for (const [name, s] of Object.entries(SETS)) {
  const N = 1024;
  const load = (m) => sharp(`${dir}/${s.id}_${m}_1k.jpg`).extract({ left: 0, top: 0, width: 1024, height: 1024 }).removeAlpha().toColourspace("srgb").raw().toBuffer();
  const [d, n, h] = await Promise.all(["Diffuse", "nor_gl", "Displacement"].map(load));
  const hc = h.length / (N * N);
  // large light/dark patches of the scan would repeat visibly: flatten them
  const low = await sharp(d, { raw: { width: N, height: N, channels: 3 } }).resize(24, 24, { fit: "fill" }).blur(1.2).resize(N, N, { fit: "fill", kernel: "cubic" }).raw().toBuffer();
  const o = Buffer.alloc(d.length), q = Buffer.alloc(d.length);
  let lo = 255, hi = 0;
  for (let i = 0; i < N * N; i++) { lo = Math.min(lo, h[i * hc]); hi = Math.max(hi, h[i * hc]); }
  for (let i = 0; i < N * N; i++) {
    const c = [d[i * 3], d[i * 3 + 1], d[i * 3 + 2]], b = [low[i * 3], low[i * 3 + 1], low[i * 3 + 2]];
    const l = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11, bl = b[0] * 0.3 + b[1] * 0.59 + b[2] * 0.11;
    const green = Math.max(0, c[1] - (c[0] + c[2]) / 2) / (l + 8);
    const keep = s.keep * (1 - Math.min(1, green * 4) * s.moss);
    const rel = (l + 6) / (bl * 0.75 + 0.25 * 105 + 6);
    for (let k = 0; k < 3; k++) {
      const tint = ((c[k] + 6) / (l + 6)) * keep + (1 - keep);
      const mean = b[k] * 0 + s.to[k];
      o[i * 3 + k] = Math.max(0, Math.min(255, mean * Math.pow(rel, s.con) * (tint * 0.6 + 0.4)));
    }
    q[i * 3] = n[i * 3]; q[i * 3 + 1] = n[i * 3 + 1]; q[i * 3 + 2] = ((h[i * hc] - lo) / (hi - lo)) * 255;
  }
  const raw = { raw: { width: N, height: N, channels: 3 } };
  const a = await sharp(o, raw).webp({ quality: 72, smartSubsample: true }).toFile(`${out}/${name}.webp`);
  const b = await sharp(q, raw).webp({ quality: 70, smartSubsample: true }).toFile(`${out}/${name}_n.webp`);
  console.log(name, a.size, b.size);
}
