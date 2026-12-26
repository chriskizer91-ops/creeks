// Everything the game carries sits inside the page itself. This unpacks it, a bit at a time so the loading line keeps moving.
import { MeshoptDecoder } from 'meshoptimizer';
let index = null, blob = null;
export async function openPack(progress) {
  await MeshoptDecoder.ready; const parts = [...document.querySelectorAll('script[data-pack]')]; index = JSON.parse(document.getElementById('packindex').textContent); blob = new Uint8Array(index.size); let o = 0;
  for (let i = 0; i < parts.length; i++) {
    const t = parts[i].textContent; parts[i].remove();
    if (Uint8Array.fromBase64) { const u = Uint8Array.fromBase64(t); blob.set(u, o); o += u.length; } else { const n = 1 << 20; for (let k = 0; k < t.length; k += n) { const b = atob(t.substr(k, n)); for (let j = 0; j < b.length; j++) blob[o++] = b.charCodeAt(j); } }
    progress((i + 1) / parts.length * .45); await new Promise(r => setTimeout(r, 0));
  }
}
export const has = n => !!index.files[n];
export const names = re => Object.keys(index.files).filter(n => re.test(n));
export const raw = n => { const f = index.files[n]; if (!f) throw new Error('missing ' + n); return blob.subarray(f[0], f[0] + f[1]); };
export async function bytes(n) { const f = index.files[n]; if (!f) throw new Error('missing ' + n); if (!f[2]) return blob.slice(f[0], f[0] + f[1]); const s = new Blob([raw(n)]).stream().pipeThrough(new DecompressionStream('gzip')); return new Uint8Array(await new Response(s).arrayBuffer()); }
export async function json(n) { return JSON.parse(new TextDecoder().decode(await bytes(n))); }
export async function image(n) { return createImageBitmap(new Blob([raw(n)], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); }
let ctx; export async function pixels(n) { const im = await image(n); const c = ctx && ctx.canvas.width === im.width && ctx.canvas.height === im.height ? ctx.canvas : Object.assign(document.createElement('canvas'), { width: im.width, height: im.height }); if (!ctx || ctx.canvas !== c) ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(im, 0, 0); im.close(); return { w: c.width, h: c.height, d: ctx.getImageData(0, 0, c.width, c.height).data }; }
export function vbuf(b, off, len, n, stride) { const o = new Uint8Array(n * stride); MeshoptDecoder.decodeVertexBuffer(o, n, stride, b.subarray(off, off + len)); return o; }
export function ibuf(b, off, len, n) { const o = new Uint8Array(n * 4); MeshoptDecoder.decodeIndexBuffer(o, n, 4, b.subarray(off, off + len)); return new Uint32Array(o.buffer); }
export const free = () => { blob = null; };
