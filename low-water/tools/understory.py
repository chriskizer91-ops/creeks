#!/usr/bin/env python3
"""Builds assets/pack/understory.webp: grass-blade strips, seed heads and leaves cut from Poly Haven scans (CC0).
usage: understory.py <dir with <model>_<map>.jpg/png at 2k> <out.webp>
Every cell is divided by its own mean colour (mean = mid grey) so that the shader decides the colour and the scan gives the detail.
Layout 1024x1024: 16 blade strips of 32x512 top left; 4x2 seed heads 128x256 top right; 8x2 leaves 128x256 below."""
import sys
import numpy as np
from PIL import Image
D, out = sys.argv[1], sys.argv[2]

def load(k, col, alpha):
    a = np.array(Image.open(f"{D}/{k}_{alpha}.png")).astype(float)
    a /= a.max()
    if a.ndim == 3: a = a[..., 0]
    c = np.array(Image.open(f"{D}/{k}_{col}.jpg").convert("RGB")).astype(float)
    return np.dstack([c, np.clip((a - .35) / .3, 0, 1) * 255])

def flat(c, m):
    """brightness detail around mid grey, with a little of the colour variation"""
    w = m[..., None]
    mean = (c * w).sum((0, 1)) / max(w.sum(), 1e-6)
    k = np.array([.2126, .7152, .0722]); L = (c @ k) / (mean @ k)
    hue = np.clip(c / np.maximum(mean, 20) / np.maximum(L, .05)[..., None], .75, 1.33) ** .32
    return np.clip(np.clip(L, .3, 1.9)[..., None] * hue * 127, 0, 255)

def box(a, r):
    for ax in (0, 1):
        q = np.cumsum(np.pad(a, [(r + 1, r) if i == ax else (0, 0) for i in range(a.ndim)], mode="edge"), axis=ax)
        n = a.shape[ax]; a = (np.take(q, range(2 * r + 1, n + 2 * r + 1), ax) - np.take(q, range(n), ax)) / (2 * r + 1)
    return a

def bleed(c, m):
    """push the edge colour outward so that small mips have no dark rim"""
    im = c * m[..., None]; w = m.copy(); res = im.copy(); ww = w.copy()
    for r in (1, 2, 4, 8, 16, 32):
        b, bw = box(im, r), box(w, r)
        fill = (ww < .02) & (bw > 1e-3)
        res[fill] = (b / np.maximum(bw, 1e-6)[..., None])[fill]; ww[fill] = 1
    k = m > .02
    res[k] = c[k]
    res[ww < .02] = 127
    return res

atlas = np.zeros((1024, 1024, 4)); atlas[..., :3] = 127

def sample(img, px, py):
    h, w = img.shape[:2]
    px = np.clip(px, 0, w - 1.01); py = np.clip(py, 0, h - 1.01)
    x, y = px.astype(int), py.astype(int); fx, fy = (px - x)[..., None], (py - y)[..., None]
    return (img[y, x] * (1 - fx) + img[y, x + 1] * fx) * (1 - fy) + (img[y + 1, x] * (1 - fx) + img[y + 1, x + 1] * fx) * fy

# ---- blade strips: follow a blade row by row, stretch its width to the cell
g1, g2 = load("grass_medium_01", "dry_diff", "Alpha"), load("grass_medium_02", "dry_diff", "Alpha")
def strip(img, x0, y0, y1, slot, flip=False):
    n = 512; cell = np.zeros((n, 32, 3)); cx = x0
    a = img[..., 3]
    rows = np.linspace(y0, y1, n); L = []; R = []; miss = 0
    for y in rows:
        r = a[int(y)]; x = int(round(cx))
        near = [k for d in range(14) for k in (x - d, x + d) if r[k] > 128]
        if not near:
            miss += 1
            L.append(L[-1] if L else cx - 8); R.append(R[-1] if R else cx + 8); continue
        x = near[0]; l = x
        while r[l - 1] > 128 and x - l < 46: l -= 1
        q = x
        while r[q + 1] > 128 and q - x < 46: q += 1
        L.append(l); R.append(q); cx = (l + q) / 2
    if miss > 8 or np.std(np.array(R) - np.array(L)) > 9: return False
    sm = lambda v: np.convolve(np.pad(v, 12, mode="edge"), np.ones(25) / 25, "valid")
    L, R = sm(np.array(L, float)), sm(np.array(R, float)); m = (L + R) / 2; h = np.clip((R - L) / 2 - 1.5, 3, 44)
    for i in range(n):
        u = np.linspace(-1, 1, 32); cell[i] = sample(img, m[i] + u * h[i], np.full(32, rows[i]))[:, :3]
    if flip: cell = cell[::-1]
    atlas[:512, slot * 32:slot * 32 + 32] = np.dstack([flat(cell, np.ones((n, 32))), np.full((n, 32), 255)])
    return True
src = []
# blades in the second scan stand almost upright: find their columns at mid height
runs = []
for y in (1200, 700):
    r = g2[y, :, 3] > 128; e = np.flatnonzero(np.diff(r.astype(int)))
    for i in range(0, len(e) - 1, 2):
        if 8 < e[i + 1] - e[i] < 70: runs.append(((e[i] + e[i + 1]) / 2, y))
for x, y in runs:
    for d in (300, -300, 500): src.append((g2, x, y, y + d))
slot = k = 0
while slot < 16:
    if strip(*src[k % len(src)], slot, slot % 2 == 1): slot += 1
    k += 1
print("strips from", k, "tries of", len(src))

# ---- leaves and seed heads: cut a box, turn it upright
def cut(img, box, deg, cx, cy, w, h, keep=.96):
    x0, y0, x1, y1 = box
    c = img[y0:y1, x0:x1]
    # keep the biggest connected blob: drop slivers of neighbours
    from collections import deque
    m = c[..., 3] > 100; lab = np.zeros(m.shape, int); best = (0, 0); k = 0
    for sy, sx in zip(*np.nonzero(m[::6, ::6])):
        sy *= 6; sx *= 6
        if lab[sy, sx]: continue
        k += 1; q = deque([(sy, sx)]); lab[sy, sx] = k; n = 0
        while q:
            y, x = q.popleft(); n += 1
            for yy, xx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= yy < m.shape[0] and 0 <= xx < m.shape[1] and m[yy, xx] and not lab[yy, xx]: lab[yy, xx] = k; q.append((yy, xx))
        if n > best[0]: best = (n, k)
    al = np.where(lab == best[1], c[..., 3], 0)
    col = bleed(c[..., :3], al / 255)
    im = Image.fromarray(np.dstack([col, al]).clip(0, 255).astype(np.uint8), "RGBA")
    P = Image.merge("RGBA", im.split()).rotate(deg, expand=True, resample=Image.BICUBIC)
    a = np.array(P)[..., 3] > 60; ys, xs = np.nonzero(a)
    P = P.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    print("cell", cx, cy, "aspect %.2f" % (P.width / P.height))
    P = P.resize((int(w * keep), int(h * keep)), Image.LANCZOS)
    full = np.zeros((h, w, 4)); oy, ox = (h - P.height) // 2, (w - P.width) // 2
    full[oy:oy + P.height, ox:ox + P.width] = np.array(P)
    m2 = full[..., 3] / 255
    full[..., :3] = bleed(flat(full[..., :3], m2), m2)
    atlas[cy:cy + h, cx:cx + w] = full

jobs = __import__("json").load(open(sys.argv[3]))
S = {}
for j in jobs:
    k = j["src"]
    if k not in S: S[k] = load(k, *j["maps"])
    cut(S[k], j["box"], j["deg"], j["x"], j["y"], 128, 256)

# ---- creeping burhead leaf, drawn: heart-shaped, arching veins, browned margin (cell 4 of the leaves)
def burhead(w, h):
    rng = np.random.default_rng(4)
    def noise(n):
        return np.array(Image.fromarray(rng.random((n * 2, n)).astype(np.float32)).resize((w, h), Image.BICUBIC))
    y, x = np.mgrid[0:h, 0:w]; u = (x + .5) / w * 2 - 1; t = 1 - (y + .5) / h
    half = .96 * np.where(t < .36, np.clip(1 - ((.36 - t) / .36) ** 2.2, 0, 1) ** .5, np.clip(np.cos(np.pi / 2 * np.clip((t - .36) / .64, 0, 1)), 0, 1) ** .8)
    notch = .1 * np.clip(1 - np.abs(u) / .3, 0, 1) ** .7
    edge = half - np.abs(u) + .03 * (noise(9) - .5)
    al = np.clip(edge * w * .5, 0, 1) * np.clip((t - notch) * h * .5, 0, 1)
    s = np.abs(u) / np.maximum(half, .02)
    vein = np.zeros((h, w))
    for k, q in enumerate((0, .24, .47, .69, .88)):
        vein = np.maximum(vein, np.exp(-((s - q) * half * w * .5 / (1.5 if k == 0 else .8)) ** 2) * (1 if k == 0 else .6))
    cross = np.clip(np.sin(t * 210 + s * 9 + noise(12) * 5), .75, 1) * 4 - 3
    L = 1 + .05 * (noise(6) - .5) + .09 * (noise(40) - .5) + .34 * vein + .10 * cross * (1 - vein) - .05 * np.sin(s * np.pi * 9) * (1 - vein)
    c = np.dstack([L * 127 * f for f in (1, 1, .95)])
    brown = np.clip((.16 - edge) / .1 + (noise(7) - .62) * 4, 0, 1) * np.clip(noise(5) * 2.6 - .6, 0, 1)
    spots = np.clip((noise(34) - .86) * 12, 0, 1) * .7
    b = np.maximum(brown, spots)[..., None]
    c = c * (1 - b) + c * np.array([.78, .5, .75]) * b
    return np.dstack([bleed(c.clip(0, 255), al), al * 255])
atlas[512:768, 512:640] = burhead(128, 256)
Image.fromarray(atlas.clip(0, 255).astype(np.uint8), "RGBA").save(out, quality=88, alpha_quality=90, method=6, exact=True)
v = atlas.copy(); v[..., :3] = v[..., :3] * (v[..., 3:] / 255) + np.array([40, 60, 120]) * (1 - v[..., 3:] / 255)
Image.fromarray(v[..., :3].clip(0, 255).astype(np.uint8)).save(out + ".jpg")
